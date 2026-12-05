import { useEffect, useId, useRef, type CSSProperties, type ReactNode } from 'react';
import { VIEW_H, VIEW_W } from './Logo';
import { GlobeInline } from './GlobeMark';

/**
 * 『행성·탈출』 로고 — 3D로 도는 판(2026-11-13 미리보기).
 * 원본 SVG(Logo.tsx LOGO_PATH)는 원·고리·화살이 한 윤곽선으로 합쳐져 있어 그대로는 나눌 수 없다 — 원본에 맞춰 3D로 다시 세웠다:
 *  - 행성: 구(화면 중심 345,429 · 반지름 244). 어느 쪽에서 봐도 같은 원이라 움직이지 않는다.
 *  - 고리 A·B: 행성 중심에 놓인 같은 반지름(368)의 3D 원. 처음 자세에서 원본 타원(긴 지름 방향·폭 비율)과 같게 기울였다.
 *    반지름이 같아 두 고리는 3D에서 정확히 두 점(행성 반대편끼리)에서 만난다.
 *  - 화살: 한 교점(처음 자세에서 행성 뒤)에서 출발해 행성 뒤로 돌아 왼쪽 아래에서 원본처럼 갈고리를 그리고, 다른 교점(앞)을 지나 곧게 뻗어 나간다(탈출) — 끝에 원본 모양의 화살촉.
 *    화살의 모든 점은 행성 중심에서 행성 반지름보다 멀리 있어 화살이 행성을 뚫지 않는다.
 * 모두 한 덩어리로 행성의 세로축을 중심으로 돈다(턴테이블). 프레임마다 3D 점을 화면에 투영해 그린다.
 * 선은 하나로 이어 그리고(이음매 없음), 마스크로만 가린다 — 뒤쪽(화면 안쪽)으로 간 부분은 행성 원판 안에서 사라지고,
 * 앞쪽 부분은 아래에 있는 선(행성 선·뒤쪽 선·아래 순위 선)을 끊는다. 앞쪽끼리 겹치면 화살 > 고리 A > 고리 B 순서로 위에 온다.
 * `angle`을 주면 그 각도(도)로 멈춘 그림(미리보기 비교용). 주지 않으면 계속 돈다(matchMedia가 없는 환경이면 처음 자세로 멈춘다).
 */
const P = { x: 345, y: 429 };
const PLANET_R = 244;
const RING_R = 368;
const STROKE = 28;
/** 앞에 있는 선이 뒤 선을 끊는 틈(굵기 포함). */
const GAP = 42;
/** turn: 한 바퀴 시간(ms). */
const PERIOD = 20000;
/** swing: −15° ~ +45° 사이를 오가는 한 번 왕복 시간(ms). */
const SWING_PERIOD = 9000;
const SWING_MID = 15;
const SWING_DEG = 30;

type V3 = [number, number, number];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3) => mul(a, 1 / Math.hypot(...a));

/** 고리 면: 긴 지름 방향 u(화면 면)·면 안의 다른 축 w·법선. 원본에서 앞쪽(행성 앞을 지나는) 절반이 화면의 v 쪽이 되도록 고른 부호. */
function ringFrame(axisDeg: number, ratio: number) {
  const a = (axisDeg * Math.PI) / 180;
  const u: V3 = [Math.cos(a), Math.sin(a), 0];
  const k = Math.sqrt(1 - ratio * ratio);
  const normal: V3 = [k * u[1], -k * u[0], ratio]; // = (−k·v, ratio), v = (−u_y, u_x)
  return { u, w: cross(normal, u), normal };
}
/** 면 안의 두 축 e1·e2로 그린 원(반지름 RING_R) 위의 점들. */
const circle = (e1: V3, e2: V3, from: number, to: number, n: number) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = from + ((to - from) * i) / n;
    return add(mul(e1, RING_R * Math.cos(t)), mul(e2, RING_R * Math.sin(t)));
  });
// 원본 타원에서 잰 방향·폭 비: 고리 A 81°·114/352, 고리 B 29.6°·125/383.
const FRAME_A = ringFrame(81, 114 / 352);
const FRAME_B = ringFrame(29.6, 125 / 383);
const RING_A = circle(FRAME_A.u, FRAME_A.w, 0, Math.PI * 2, 80).slice(0, -1);
const RING_B = circle(FRAME_B.u, FRAME_B.w, 0, Math.PI * 2, 80).slice(0, -1);

// 두 고리의 교점: 두 면이 만나는 선 위, 행성 반대편끼리. 처음 자세에서 앞쪽(z > 0)인 쪽을 '지나는 교점', 반대쪽을 '출발 교점'으로.
const meet = unit(cross(FRAME_A.normal, FRAME_B.normal));
const E_PASS = meet[2] > 0 ? meet : mul(meet, -1);
// 화살: 한 평면 위 매끈한 곡선. 출발 교점(t=−π)에서 행성을 왼쪽으로 돌아 지나는 교점(t=0)을 지나고, 그 뒤 반지름이 서서히 커지며 계속 휘다 끝난다(꺾임 없음).
const SHAFT_DEG = -42;
const DIR: V3 = [Math.cos((SHAFT_DEG * Math.PI) / 180), Math.sin((SHAFT_DEG * Math.PI) / 180), 0];
const E2 = unit(add(DIR, mul(E_PASS, -dot(DIR, E_PASS))));
const T_END = 1.2;
/** 끝 반지름. 지나는 교점(t=0)까지는 고리와 같은 반지름, 그 뒤로 (t/T_END)²만큼 커진다 — 이음매에서 꺾이지 않고 바깥으로 휘며 멀어진다. */
const ESCAPE_R = 470;
const radiusAt = (t: number) => (t <= 0 ? RING_R : RING_R + (ESCAPE_R - RING_R) * (t / T_END) ** 2);
const at = (t: number): V3 => mul(add(mul(E_PASS, Math.cos(t)), mul(E2, Math.sin(t))), radiusAt(t));
const ARROW: V3[] = Array.from({ length: 71 }, (_, i) => at(-Math.PI + ((T_END + Math.PI) * i) / 70));
const TIP = at(T_END);
const TAN = unit(add(at(T_END), mul(at(T_END - 0.01), -1)));
const PLANE_N = unit(cross(E_PASS, E2));
const SIDE = unit(cross(PLANE_N, TAN));
// 화살촉: 원뿔 — 밑면 중심은 화살 끝(TIP), 축은 끝 접선(TAN). 어느 쪽에서 봐도 두께가 있어 화살대와 자연스럽게 이어진다.
// 밑면 원 점들 + 꼭짓점을 투영해 볼록 껍질(원뿔의 윤곽)을 칠한다. 크기는 원본 화살촉(길이 약 160 · 폭 약 130)에 맞췄다.
const HEAD_LEN = 150;
const HEAD_R = 58;
/** 화살촉 위 지구 아이콘 크기(로고 좌표). */
const GLOBE_ON_HEAD = 340;
/** 화살촉 꼭짓점에서 지구 아이콘 중심까지 더 떨어진 거리(화살촉 끝에서 아이콘 반지름 + 틈). */
const GLOBE_GAP = 190;
const HEAD_3D: V3[] = [
  add(TIP, mul(TAN, HEAD_LEN)),
  ...Array.from({ length: 32 }, (_, i) => {
    const a = (i / 32) * Math.PI * 2;
    return add(TIP, add(mul(SIDE, HEAD_R * Math.cos(a)), mul(PLANE_N, HEAD_R * Math.sin(a))));
  }),
];
/** 2D 볼록 껍질(모노톤 체인). */
function hull(pts: readonly (readonly [number, number, number])[]) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const x = (o: typeof p[0], a: typeof p[0], b: typeof p[0]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: typeof p = [], up: typeof p = [];
  for (const q of p) { while (lo.length > 1 && x(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (up.length > 1 && x(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return [...lo.slice(0, -1), ...up.slice(0, -1)];
}


const r1 = (v: number) => Math.round(v * 10) / 10;
/** 자세(3×3 회전 행렬, 행 순서). */
type M3 = number[];
/** 축 k(단위) 둘레로 θ만큼 도는 행렬(로드리게스). */
function rot(k: V3, th: number): M3 {
  const c = Math.cos(th), s = Math.sin(th), t = 1 - c, [x, y, z] = k;
  return [c + x * x * t, x * y * t - z * s, x * z * t + y * s, y * x * t + z * s, c + y * y * t, y * z * t - x * s, z * x * t - y * s, z * y * t + x * s, c + z * z * t];
}
const mm = (a: M3, b: M3): M3 => [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]));
/** 오차가 쌓이지 않게 행을 다시 직교·정규화. */
function orthonormal(m: M3): M3 {
  const a = unit([m[0], m[1], m[2]]);
  const b = unit(add([m[3], m[4], m[5]], mul(a, -dot(a, [m[3], m[4], m[5]]))));
  return [...a, ...b, ...cross(a, b)];
}
/** 자세 m으로 돌려 화면에 투영: [x, y, z(앞이 +)]. */
function project(pts: V3[], m: M3) {
  return pts.map(([x, y, z]) => [r1(P.x + m[0] * x + m[1] * y + m[2] * z), r1(P.y + m[3] * x + m[4] * y + m[5] * z), m[6] * x + m[7] * y + m[8] * z] as const);
}
const VERTICAL: V3 = [0, -1, 0];
/** 구 위의 고른 무작위 방향. */
const randomAxis = (): V3 => { const z = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - z * z); return [r * Math.cos(a), r * Math.sin(a), z]; };
/** turn: 축이 무작위 목표 방향으로 천천히 옮겨 가고, 목표는 AXIS_HOLD_MIN~MAX마다 새로 뽑는다. AXIS_EASE(ms)는 목표에 가까워지는 빠르기. */
const AXIS_HOLD_MIN = 3000;
const AXIS_HOLD_MAX = 7000;
const AXIS_EASE = 1800;
/** 평소 회전 빠르기(rad/ms) — PERIOD에 한 바퀴. */
const BASE_SPIN = (Math.PI * 2) / PERIOD;
/** 잡고 돌리기: 로고 좌표로 DRAG_R만큼 끌면 1라디안. 놓은 뒤 관성은 최대 MAX_SPIN에서 SPIN_EASE(ms) 동안 평소 빠르기로 돌아온다. */
const DRAG_R = 260;
const MAX_SPIN = 0.012;
const SPIN_EASE = 1400;
type Proj = ReturnType<typeof project>;
const pathOf = (q: Proj, closed: boolean) => `M${q.map(([x, y]) => `${x} ${y}`).join('L')}${closed ? 'Z' : ''}`;
/** 앞쪽(z ≥ 0) 구간만 이어 그린 경로. 닫힌 고리는 끝과 처음을 잇는다. */
function frontOf(q: Proj, closed: boolean) {
  const runs: string[][] = [];
  let cur: string[] = [];
  const n = q.length;
  // 닫힌 고리는 뒤쪽 점에서 시작해 한 바퀴 돌아야 앞쪽 구간이 둘로 갈리지 않는다.
  const start = closed ? Math.max(0, q.findIndex(([, , z]) => z < 0)) : 0;
  for (let k = 0; k <= (closed ? n : n - 1); k++) {
    const [x, y, z] = q[(start + k) % n];
    if (z >= 0) cur.push(`${x} ${y}`);
    else if (cur.length) { runs.push(cur); cur = []; }
  }
  if (cur.length) runs.push(cur);
  return runs.filter((r) => r.length > 1).map((r) => `M${r.join('L')}`).join('') || 'M0 0';
}

export interface OrbitLogoProps {
  className?: string;
  /** 접근성 이름. 빈 문자열이면 장식(aria-hidden). */
  title?: string;
  /** 멈춘 그림: 처음 자세에서 이만큼(도) 돌린 모습. */
  angle?: number;
  /** turn: 한 바퀴씩 돈다 / swing: −15° ~ +45° 사이를 오간다. */
  motion?: 'turn' | 'swing';
  /** 화살이 가리키는 자리에 2D 지구 아이콘을 둔다(에바 잠금화면 미리보기). 3D로 돌아도 늘 정면으로 보이고, 화살 끝을 따라다닌다. */
  globe?: boolean;
  style?: CSSProperties;
}

export function OrbitLogo({ className, title = 'PLANET·ESCAPE logo', angle, motion = 'turn', globe = false, style }: OrbitLogoProps) {
  const id = useId().replace(/:/g, '');
  const root = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = root.current;
    if (!svg) return;
    // 조각 목록은 한 번만 찾는다(프레임마다 querySelectorAll 8번을 하지 않게). 마스크 조각은 마운트 뒤 바뀌지 않는다.
    // 값이 그대로면 건드리지 않는다(뒤로 간 화살촉 'M0 0' 등 — 마스크를 다시 그리지 않게).
    const parts = new Map<string, Element[]>();
    const lastValue = new Map<string, string>();
    const set = (key: string, attr: 'd' | 'points', value: string) => {
      if (lastValue.get(key) === value) return;
      lastValue.set(key, value);
      let els = parts.get(key);
      if (!els) parts.set(key, (els = [...svg.querySelectorAll(`[data-o='${key}']`)]));
      for (const el of els) el.setAttribute(attr, value);
    };
    const apply = (m: M3) => {
      const a = project(RING_A, m), b = project(RING_B, m), r = project(ARROW, m), h = project(HEAD_3D, m);
      const headFront = h.reduce((sum, [, , z]) => sum + z, 0) >= 0;
      const headD = `M${hull(h).map(([x, y]) => `${x} ${y}`).join('L')}Z`;
      set('a', 'd', pathOf(a, true));
      set('b', 'd', pathOf(b, true));
      set('arrow', 'd', pathOf(r, false));
      set('head', 'd', headD);
      set('a-front', 'd', frontOf(a, true));
      set('b-front', 'd', frontOf(b, true));
      set('arrow-front', 'd', frontOf(r, false));
      set('head-front', 'd', headFront ? headD : 'M0 0');
      // 화살이 가리키는 곳 — 화살촉 꼭짓점에서 진행 방향(TAN)으로 조금 떨어진 자리에 지구 아이콘을 둔다.
      const globeEl = svg.querySelector('[data-globe]');
      if (globeEl) {
        const [g] = project([add(TIP, mul(TAN, HEAD_LEN + GLOBE_GAP))], m);
        globeEl.setAttribute('transform', `translate(${g[0]} ${g[1]})`);
      }
    };
    const turnTo = (deg: number) => rot(VERTICAL, (-deg * Math.PI) / 180);
    apply(turnTo(angle ?? 0));
    // matchMedia가 없는 환경(테스트 등)에서는 처음 자세로 멈춘다 — 프레임 루프가 가짜 타이머를 붙잡지 않게. OS '동작 줄이기'는 따르지 않는다(연출이 게임 내용이다).
    const still = angle !== undefined || typeof window.matchMedia !== 'function';
    if (still || typeof requestAnimationFrame !== 'function') return;
    let raf = 0;
    const start = performance.now();
    // swing: 세로축으로 오간다. turn: 지난 자세에 지금 축으로 조금씩 더 돌린다 — 축은 무작위 목표로 천천히 옮겨 가 매끄럽게 굴러간다.
    let pose = turnTo(0), axis = VERTICAL, target = randomAxis(), retarget = start + AXIS_HOLD_MIN;
    let prev = start, frames = 0;
    // 잡고 돌리기(turn만): 끄는 방향에 수직인 화면 축으로 끈 거리만큼 돌린다. 놓으면 그 축·빠르기로 이어 돌다가 평소 빠르기로 돌아온다.
    let drag: { id: number; x: number; y: number; t: number } | null = null;
    // 끌어서 돌린 뒤에 따라오는 click은 삼킨다 — 바탕화면 타일 안에서는 끌었다고 파일이 열리면 안 된다(2026-11-14).
    let dragStart = { x: 0, y: 0 }, dragged = false;
    let spin = BASE_SPIN;
    const step = (now: number) => {
      if (motion === 'swing') return turnTo(SWING_MID + SWING_DEG * Math.sin(((now - start) / SWING_PERIOD) * Math.PI * 2));
      const dt = Math.min(100, now - prev); // 탭이 가려졌다 돌아와도 튀지 않게
      prev = now;
      if (drag) return pose;
      if (now >= retarget) { target = randomAxis(); retarget = now + AXIS_HOLD_MIN + Math.random() * (AXIS_HOLD_MAX - AXIS_HOLD_MIN); }
      axis = unit(add(axis, mul(add(target, mul(axis, -1)), Math.min(1, dt / AXIS_EASE))));
      spin += (BASE_SPIN - spin) * Math.min(1, dt / SPIN_EASE);
      pose = mm(rot(axis, spin * dt), pose);
      if (++frames % 120 === 0) pose = orthonormal(pose);
      return pose;
    };
    // 30fps로만 다시 그린다(마스크 다시 그리기가 무겁다). 그린 뒤 25ms는 타이머로 쉬고 다음 화면 갱신에 맞춰 그린다 —
    // 매 vsync마다 rAF를 걸면 그리지 않는 프레임에도 메인 프레임(스타일·커밋)이 144·120Hz로 돈다.
    let timer = 0;
    const tick = (now: number) => { apply(step(now)); timer = window.setTimeout(() => { raf = requestAnimationFrame(tick); }, 25); };
    raf = requestAnimationFrame(tick);

    const down = (e: PointerEvent) => {
      if (motion !== 'turn' || drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp };
      dragStart = { x: e.clientX, y: e.clientY }; dragged = false;
      spin = 0;
      svg.setPointerCapture?.(e.pointerId);
      svg.setAttribute('data-grabbing', '');
      e.preventDefault();
    };
    const move = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (Math.hypot(e.clientX - dragStart.x, e.clientY - dragStart.y) > 4) dragged = true;
      const units = VIEW_H / (svg.getBoundingClientRect().height || VIEW_H); // 화면 px → 로고 좌표
      const dx = (e.clientX - drag.x) * units, dy = (e.clientY - drag.y) * units;
      const d = Math.hypot(dx, dy);
      if (d < 0.5) return;
      const k = unit([-dy, dx, 0]), th = d / DRAG_R;
      pose = orthonormal(mm(rot(k, th), pose));
      axis = k; target = k;
      spin = Math.min(MAX_SPIN, th / Math.max(8, e.timeStamp - drag.t));
      drag = { ...drag, x: e.clientX, y: e.clientY, t: e.timeStamp };
      apply(pose);
    };
    const up = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (e.timeStamp - drag.t > 120) spin = 0; // 멈춘 채 놓으면 관성 없이 천천히 다시 돈다
      drag = null;
      prev = performance.now();
      retarget = prev + AXIS_HOLD_MIN;
      svg.removeAttribute('data-grabbing');
    };
    const swallowClick = (e: Event) => { if (!dragged) return; dragged = false; e.stopPropagation(); e.preventDefault(); };
    if (motion === 'turn') {
      svg.addEventListener('click', swallowClick);
      svg.addEventListener('pointerdown', down);
      svg.addEventListener('pointermove', move);
      svg.addEventListener('pointerup', up);
      svg.addEventListener('pointercancel', up);
    }
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      svg.removeEventListener('click', swallowClick);
      svg.removeEventListener('pointerdown', down);
      svg.removeEventListener('pointermove', move);
      svg.removeEventListener('pointerup', up);
      svg.removeEventListener('pointercancel', up);
    };
  }, [angle, motion]);

  // 마스크 조각: 앞쪽 구간을 끊는 선(검정, 틈 굵기) / 자기 앞쪽을 되살리는 선(흰색).
  const cutFront = (key: 'a' | 'b' | 'arrow') => (
    <>
      <path data-o={`${key}-front`} fill="none" stroke="#000" strokeWidth={GAP} strokeLinejoin="round" />
      {key === 'arrow' && <path data-o="head-front" fill="#000" stroke="#000" strokeWidth={GAP - STROKE} strokeLinejoin="round" />}
    </>
  );
  const keepFront = (key: 'a' | 'b' | 'arrow') => (
    <>
      <path data-o={`${key}-front`} fill="none" stroke="#fff" strokeWidth={STROKE + 4} strokeLinejoin="round" />
      {key === 'arrow' && <path data-o="head-front" fill="#fff" stroke="#fff" strokeWidth={16} strokeLinejoin="round" />}
    </>
  );
  const disk = <circle cx={P.x} cy={P.y} r={PLANET_R + GAP / 2} fill="#000" />;
  const mask = (name: string, children: ReactNode) => (
    // 화살 끝(중심에서 최대 약 620)이 어느 쪽으로 돌아가도 잘리지 않게 중심(345,429) 둘레 넉넉히.
    <mask id={`${id}${name}`} maskUnits="userSpaceOnUse" x={-320} y={-240} width={1330} height={1340}>
      <rect x={-320} y={-240} width={1330} height={1340} fill="#fff" />
      {children}
    </mask>
  );
  return (
    <svg
      ref={root}
      className={['orbit-logo', className ?? ''].filter(Boolean).join(' ')}
      data-testid="logo"
      data-motion={motion}
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role={title ? 'img' : undefined}
      aria-label={title || undefined}
      aria-hidden={title ? undefined : true}
      style={style}
    >
      <defs>
        {/* 행성 선: 앞쪽 선이 지나는 자리만 끊긴다. */}
        {mask('planet', <>{cutFront('a')}{cutFront('b')}{cutFront('arrow')}</>)}
        {/* 각 선: 뒤쪽은 행성 원판 안에서 사라지고 다른 앞쪽 선에 끊긴다. 자기 앞쪽은 되살리되 위 순위 앞쪽 선에는 끊긴다(화살 > A > B). */}
        {mask('b', <>{disk}{cutFront('a')}{cutFront('arrow')}{keepFront('b')}{cutFront('a')}{cutFront('arrow')}</>)}
        {mask('a', <>{disk}{cutFront('b')}{cutFront('arrow')}{keepFront('a')}{cutFront('arrow')}</>)}
        {mask('arrow', <>{disk}{cutFront('a')}{cutFront('b')}{keepFront('arrow')}</>)}
      </defs>
      <g fill="none" stroke="currentColor" strokeWidth={STROKE} strokeLinejoin="round">
        <circle cx={P.x} cy={P.y} r={PLANET_R} mask={`url(#${id}planet)`} />
        <path data-o="b" mask={`url(#${id}b)`} />
        <path data-o="a" mask={`url(#${id}a)`} />
        <g mask={`url(#${id}arrow)`}>
          <path data-o="arrow" />
          <path data-o="head" fill="currentColor" stroke="currentColor" strokeWidth={12} strokeLinejoin="round" />
        </g>
      </g>
      {globe && <g data-globe="" style={{ color: 'inherit' }}><GlobeInline size={GLOBE_ON_HEAD} /></g>}
    </svg>
  );
}
