import { playSfx } from './sfx';
// (2026-11-13: 흔들림을 줄이려 장력·복원·마찰을 올리고 밀림·튕김을 줄였다.) 노아가 건 밧줄이 손에 반응하는 모양(사이트: 알렉스 바탕화면·에바·릴리 액자). 손가락이 밧줄을 가로지르면 밧줄이 손가락 앞에 밀려 휘고,
// 손가락이 떠나거나 미끄러져 지나가면 줄이 튕기듯 출렁이다 곧 다시 팽팽해진다(감쇠하는 줄의 파동).
// 힌트폰(phone/build/player-adapter.js lockRopes)에 같은 계산이 한 벌 더 있다 — 값을 바꾸면 양쪽을 같이 고친다.

/** 한 걸음(1/60초)의 줄 파동: 이웃과의 차이가 장력이고(SPRING), 곧게 돌아가려는 힘(PULL)과 마찰(DAMP)이 있다. 양 끝은 고정. */
export const ROPE = { SPRING: 0.45, PULL: 0.025, DAMP: 0.955, REACH: 6, SLIP: 20, SIGMA: 2.2, KICK: 3 } as const;

export function stepRope(d: number[], v: number[]) {
  const n = d.length;
  for (let i = 1; i < n - 1; i++) v[i] = (v[i] + ROPE.SPRING * (d[i - 1] + d[i + 1] - 2 * d[i]) - ROPE.PULL * d[i]) * ROPE.DAMP;
  for (let i = 1; i < n - 1; i++) d[i] += v[i];
}

interface Rope {
  els: SVGGElement[];
  cx: number; cy: number; // 첫 고리의 화면 좌표
  ux: number; uy: number; // 줄 방향(단위)
  step: number; // 고리 간격(화면 px)
  d: number[]; v: number[]; // 옆으로 밀린 거리(화면 px)·속도
  side: number; // 손가락이 처음 닿은 쪽(+1/-1), 0 = 안 닿음
  held: { i: number; to: number } | null; // 지금 손가락이 붙잡은 곳(고리 번호·밀린 거리)
  prevP: number;
}

const gauss = (x: number) => Math.exp(-(x * x) / (2 * ROPE.SIGMA * ROPE.SIGMA));

function measure(svg: SVGSVGElement): Rope[] {
  // 줄은 (사슬 묶음 .mm-chain, 줄 번호) 쌍으로 가른다 — 한 svg에 사슬 묶음이 여럿이면(메인 링) 묶음마다 0번 줄이 따로 있다.
  const byRope = new Map<Element | null, Map<string, { k: number; el: SVGGElement }[]>>();
  for (const el of svg.querySelectorAll<SVGGElement>('.mm-link[data-rope]')) {
    const r = el.dataset.rope!;
    const chain = el.closest('.mm-chain');
    const m = byRope.get(chain) ?? byRope.set(chain, new Map()).get(chain)!;
    (m.get(r) ?? m.set(r, []).get(r)!).push({ k: Number(el.style.getPropertyValue('--k')) || 0, el });
  }
  const ropes: Rope[] = [];
  for (const list of [...byRope.values()].flatMap((m) => [...m.values()])) {
    list.sort((a, b) => a.k - b.k);
    // 한 줄은 사슬 반쪽 둘로 나뉘어 있다 — 순서(k)가 이어지도록 두 반쪽을 합친다.
    const els = list.map((x) => x.el);
    if (els.length < 4) continue;
    const pts = els.map((e) => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
    const [x0, y0] = pts[0];
    const [x1, y1] = pts[pts.length - 1];
    const len = Math.hypot(x1 - x0, y1 - y0) || 1;
    ropes.push({ els, cx: x0, cy: y0, ux: (x1 - x0) / len, uy: (y1 - y0) / len, step: len / (els.length - 1), d: els.map(() => 0), v: els.map(() => 0), side: 0, held: null, prevP: 0 });
  }
  return ropes;
}

/**
 * svg 안의 밧줄(.mm-link[data-rope])이 host 위의 손가락(포인터)에 반응하게 한다. 돌려주는 함수가 정리(구독 해제).
 * 손가락이 줄을 가로지르면 줄이 그 앞에 밀리고(최대 SLIP px), 손가락이 떠나거나 미끄러져 지나가면 출렁이다 팽팽해진다. 가만히 눌러도 줄이 한 번 튕긴다.
 */
// opts.swayOn: sway를 화면 아무 데나가 아니라 이 요소를 누를 때만(메인 데이터베이스 잠금 — 중앙을 누르면, 2026-11-14).
export function attachRopes(svg: SVGSVGElement, host: Element, opts: { sway?: boolean; silent?: boolean; swayOn?: Element | null } = {}): () => void {
  let ropes: Rope[] = [];
  let raf = 0;
  let last = 0;
  let active = false;

  const scale = () => (typeof svg.getScreenCTM === "function" ? svg.getScreenCTM()?.a : 0) || 1; // 화면 px / svg 단위

  const write = () => {
    const k = 1 / scale();
    for (const r of ropes) {
      const n = r.els.length;
      for (let i = 0; i < n; i++) {
        const d = r.d[i];
        const el = r.els[i];
        if (Math.abs(d) < 0.02 && !el.style.translate) continue;
        if (Math.abs(d) < 0.02) { el.style.translate = ''; el.style.rotate = ''; continue; }
        const slope = Math.atan2((r.d[Math.min(n - 1, i + 1)] - r.d[Math.max(0, i - 1)]) * k, 2 * r.step * k);
        el.style.translate = `0 ${(d * k).toFixed(2)}px`;
        el.style.rotate = `${slope.toFixed(3)}rad`;
      }
    }
  };

  const frame = (t: number) => {
    const steps = Math.min(4, Math.max(1, Math.round((t - last) / 16.7)));
    last = t;
    let energy = 0;
    for (const r of ropes) {
      for (let s = 0; s < steps; s++) {
        if (r.held) { // 손가락이 붙잡은 곳은 손가락 앞에 놓인다(주변은 가우스로 끌려온다)
          for (let i = 0; i < r.d.length; i++) { const w = gauss(i - r.held.i); if (w > 0.02) { r.d[i] += (r.held.to * w - r.d[i]) * 0.55 * w; r.v[i] *= 1 - w * 0.6; } }
        }
        stepRope(r.d, r.v);
      }
      for (let i = 0; i < r.d.length; i++) energy = Math.max(energy, Math.abs(r.d[i]), Math.abs(r.v[i]) * 4);
    }
    write();
    if (energy > 0.03 || ropes.some((r) => r.held)) raf = requestAnimationFrame(frame);
    else { raf = 0; active = false; for (const r of ropes) for (const el of r.els) { el.style.translate = ''; el.style.rotate = ''; } }
  };
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  /** 포인터 (x, y)에 대한 한 줄의 좌표: 줄 위 위치 s(px)·줄에서 옆으로 떨어진 거리 p(px, 부호 있음). */
  const local = (r: Rope, x: number, y: number) => ({ s: (x - r.cx) * r.ux + (y - r.cy) * r.uy, p: -(x - r.cx) * r.uy + (y - r.cy) * r.ux });
  const nodeAt = (r: Rope, s: number) => Math.max(1, Math.min(r.els.length - 2, Math.round(s / r.step)));

  const down = (e: Event) => {
    const ev = e as PointerEvent;
    if (!active) ropes = measure(svg);
    active = true;
    let hit = false;
    for (const r of ropes) {
      const { s, p } = local(r, ev.clientX, ev.clientY);
      r.prevP = p;
      if (Math.abs(p) > ROPE.REACH * 2 || s < 0 || s > r.step * (r.els.length - 1)) continue;
      const i = nodeAt(r, s);
      const dir = p === 0 ? 1 : -Math.sign(p); // 손가락 반대쪽으로 튕긴다
      for (let j = Math.max(1, i - 8); j < Math.min(r.els.length - 1, i + 9); j++) r.v[j] += dir * ROPE.KICK * gauss(j - i);
      r.side = Math.sign(p) || 1;
      hit = true;
    }
    if (hit && !opts.sway) playSfx('chain'); // 손가락이 줄을 건드려 흔들릴 때(sway 모드는 sway가 이미 소리를 낸다)
    wake();
  };

  const move = (e: Event) => {
    const ev = e as PointerEvent;
    if (!ropes.length || (ev.pointerType === 'mouse' && ev.buttons === 0)) return;
    for (const r of ropes) {
      const { s, p } = local(r, ev.clientX, ev.clientY);
      if (s < 0 || s > r.step * (r.els.length - 1)) { r.held = null; r.side = 0; r.prevP = p; continue; }
      if (r.side === 0 && Math.sign(r.prevP) !== Math.sign(p) && Math.abs(r.prevP) < 40) r.side = Math.sign(r.prevP) || 1; // 줄을 가로질러 간다
      if (r.side === 0 && Math.abs(p) <= ROPE.REACH) r.side = Math.sign(r.prevP || p) || 1;
      if (r.side !== 0) {
        const to = p - r.side * ROPE.REACH; // 손가락 앞(가는 쪽)에 줄이 놓인다
        if (r.side * to > 0 || Math.abs(to) > ROPE.SLIP) { r.held = null; r.side = 0; } // 손가락이 물러났거나 미끄러져 넘었다
        else r.held = { i: nodeAt(r, s), to };
      }
      r.prevP = p;
    }
    wake();
  };

  const up = () => { for (const r of ropes) { r.held = null; r.side = 0; } wake(); };

  // sway(노아 메모, 2026-11-14): 화면 어디를 눌러도(창 위 포함) 모든 줄이 양 끝을 잡은 채 왼쪽·오른쪽으로 크게 한 번씩 흔들린다(줄마다 방향·세기가 다르다).
  const sway = () => {
    if (!active) ropes = measure(svg);
    active = true;
    for (const r of ropes) {
      const n = r.els.length;
      const dir = Math.random() < 0.5 ? -1 : 1;
      const power = 1.7 + Math.random() * 1.1;
      for (let j = 1; j < n - 1; j++) r.v[j] += dir * power * Math.sin((Math.PI * j) / (n - 1));
    }
    if (!opts.silent) playSfx('chain');
    wake();
  };
  const swayTarget: EventTarget = opts.swayOn ?? host.ownerDocument;
  if (opts.sway) swayTarget.addEventListener('pointerdown', sway, true);
  host.addEventListener('pointerdown', down);
  host.addEventListener('pointermove', move);
  host.addEventListener('pointerup', up);
  host.addEventListener('pointercancel', up);
  host.addEventListener('pointerleave', up);
  return () => {
    if (opts.sway) swayTarget.removeEventListener('pointerdown', sway, true);
    host.removeEventListener('pointerdown', down);
    host.removeEventListener('pointermove', move);
    host.removeEventListener('pointerup', up);
    host.removeEventListener('pointercancel', up);
    host.removeEventListener('pointerleave', up);
    if (raf) cancelAnimationFrame(raf);
  };
}
