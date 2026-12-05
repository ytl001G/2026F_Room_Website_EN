import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { DIALOGS, SCREENS, type Frame } from './registry';
import { ScaledFrame } from './ScaledFrame';
import { HintCodeProvider, type HintCodeState } from '../components/ui/HintCode';

/**
 * 「힌트 자리」(2026-11-15): 힌트 코드 배지가 뜨는 모든 경우를 한 곳에서 보고, 배지를 끌어 자리·크기를 정한다.
 * - 경우마다 실제 쇼케이스 데모(SCREENS·DIALOGS)를 그대로 띄우고, 게임(GameApp hintCode)과 같은 코드·자리를 건다.
 * - 같은 CSS 자리(슬롯 + 키보드 위·밖·옆 키보드)는 한 묶음으로 같이 움직인다 — 오른쪽 목록의 「같은 자리」 참고.
 * - 끌어 옮긴 값(dx·dy·너비)은 tools/hint-lab/positions.json에 저장된다(개발 서버 플러그인 scripts/hint-lab.mjs).
 *   실제 CSS(design/hint-code.css·main.css)에는 그 값을 보고 옮겨 적는다.
 */
interface HintCase {
  id: string;
  device: string;
  title: string;
  /** 쇼케이스 데모 id(SCREENS·DIALOGS). */
  demo: string;
  /** 데모가 주소에서 읽는 인자(stage·view·kind 등). */
  params?: string;
  /** 배지 코드·자리(데모가 스스로 거는 경우 — 보고서 암호 칸·알렉스 바탕화면 — 에는 없다). */
  hint?: HintCodeState;
  /** 열리면 입력칸에 포커스를 줘 화면 키보드를 올린다. */
  keyboard?: boolean;
  /** 열리면 포커스를 놓아 키보드를 내린다(암호창은 열리자마자 키보드가 올라온다). */
  blur?: boolean;
  /** 열리면 이 글자의 버튼을 누른다(레버 단계 바꾸기 등). */
  click?: string;
  /** 자동으로 못 가는 상태: 화면에서 직접 할 일. */
  note?: string;
}

const CASES: HintCase[] = [
  // 메인 컴퓨터
  { id: 'm-name', device: '메인 컴퓨터', title: '0 NAME — 이름 입력', demo: 'lily-name', hint: { code: 'NAME', slot: 'name' } },
  { id: 'm-verify', device: '메인 컴퓨터', title: '1 SELF — 본인 확인 (글자 칸)', demo: 'lily-verify-lily', hint: { code: 'SELF', slot: 'verify' }, note: '10초 뒤 실패 상태로 바뀝니다 — 화면의 「(데모) 다시」로 되돌립니다.' },
  { id: 'm-verify-eva', device: '메인 컴퓨터', title: '1 SELF — 본인 확인 (에바 다섯 색 칸)', demo: 'lily-verify', hint: { code: 'SELF', slot: 'verify' } },
  { id: 'm-whou', device: '메인 컴퓨터', title: '8 WHOU — 신원 확인 (이름 재입력)', demo: 'lily-project-id', hint: { code: 'WHOU', slot: 'name' } },
  { id: 'm-none', device: '메인 컴퓨터', title: '9 NONE — ALONE', demo: 'lily-alone', hint: { code: 'NONE', slot: 'alone' } },
  { id: 'm-last', device: '메인 컴퓨터', title: '15 LAST — LOVE', demo: 'lily-love', hint: { code: 'LAST', slot: 'alone' } },
  { id: 'm-lever', device: '메인 컴퓨터', title: '16 LVER — 최종 레버 대기', demo: 'lily-lever', hint: { code: 'LVER', slot: 'lever' }, click: '엔딩 전으로', note: '레버를 내리면 배지가 사라집니다 — 「화면 다시」로 되돌립니다.' },
  { id: 'm-kybd-pw', device: '메인 컴퓨터', title: '14 SECU — 보안 파일 암호창', demo: 't-password', params: 'kind=security', hint: { code: 'SECU', slot: 'dlg-password' } },
  // 태블릿 로그인(1부 승인 코드)
  ...(['alex', 'ophelia', 'noah', 'eva', 'lily'] as const).flatMap((r) => {
    const code = { alex: 'ALEX', ophelia: 'OPHE', noah: 'NOAH', eva: 'EVA', lily: 'LILY' }[r];
    const name = { alex: '알렉스', ophelia: '오펠리아', noah: '노아', eva: '에바', lily: '릴리의 컴퓨터' }[r];
    const num = { alex: 2, ophelia: 3, noah: 4, eva: 6, lily: 7 }[r];
    const base = { device: '태블릿 로그인', demo: `t-login-${r}`, hint: { code, slot: 'login' } };
    return [
      { ...base, id: `l-${r}`, title: `${num} ${code} — ${name} 로그인` },
      { ...base, id: `l-${r}-kb`, title: `${num} ${code} — ${name} 로그인 + 키보드`, keyboard: true },
    ];
  }),
  // 알렉스 2부(문제 10 MIND)
  { id: 'a-comm', device: '알렉스', title: '10 MIND — 통신 기록 창', demo: 't-pop-comm', hint: { code: 'MIND', slot: 'dlg-doc-comm-log' } },
  { id: 'a-pw', device: '알렉스', title: '10 MIND — 복구 암호창 (키보드 내림)', demo: 't-password', params: 'kind=restore', hint: { code: 'MIND', slot: 'dlg-password' }, blur: true, note: '암호창은 열리자마자 키보드가 올라옵니다. 이 경우는 창 밖을 눌러 키보드를 내린 상태입니다.' },
  { id: 'a-pw-kb', device: '알렉스', title: '10 MIND — 복구 암호창 + 키보드', demo: 't-password', params: 'kind=restore', hint: { code: 'MIND', slot: 'dlg-password' }, keyboard: true },
  // 오펠리아(문제 3 OPHE · 5 HIDE · 11 SGMT)
  { id: 'o-report', device: '오펠리아', title: '3 OPHE — 보고서 암호 칸', demo: 'doc-journal', params: 'stage=public&view=input' },
  { id: 'o-report-kb', device: '오펠리아', title: '3 OPHE — 보고서 암호 칸 + 키보드', demo: 'doc-journal', params: 'stage=public&view=input', keyboard: true },
  { id: 'o-report-hide', device: '오펠리아', title: '5 HIDE — 보고서 암호 칸 (재방문)', demo: 'doc-journal', params: 'stage=hidden-available&view=input' },
  { id: 'o-report-hide-kb', device: '오펠리아', title: '5 HIDE — 보고서 암호 칸 + 키보드', demo: 'doc-journal', params: 'stage=hidden-available&view=input', keyboard: true },
  { id: 'o-report-sgmt', device: '오펠리아', title: '11 SGMT — 공동 연구 암호 칸', demo: 'doc-journal', params: 'stage=p2-joint-locked&view=joint', note: '암호 칸이 안 보이면 바인더를 공동 연구 잠금 장까지 넘깁니다.' },
  { id: 'o-report-sgmt-kb', device: '오펠리아', title: '11 SGMT — 공동 연구 암호 칸 + 키보드', demo: 'doc-journal', params: 'stage=p2-joint-locked&view=joint', keyboard: true },
  // 노아 2부(문제 12 CUBE)
  { id: 'n-cube', device: '노아', title: '12 CUBE — 큐브 프로그램', demo: 'noah-cube', hint: { code: 'CUBE', slot: 'dlg-cube-program' } },
  // 에바 2부(문제 13 BELL)
  { id: 'e-transmit', device: '에바', title: '13 BELL — 뇌파 장치 코드', demo: 'transmit', hint: { code: 'BELL', slot: 'dlg-transmit' } },
  { id: 'e-transmit-kb', device: '에바', title: '13 BELL — 뇌파 장치 코드 + 키보드', demo: 'transmit', hint: { code: 'BELL', slot: 'dlg-transmit' }, keyboard: true },
];

type Adj = { dx: number; dy: number; width?: number };
type Store = Record<string, Adj & { seen?: string[] }>;

/** 배지(svg.hint-code)가 어느 CSS 자리 묶음인지: 슬롯 + 키보드 위(kb)·옆 키보드(side)·창 밖(out). */
function keyOf(el: Element) {
  const cls = [...el.classList];
  const slot = cls.find((c) => c.startsWith('hint-slot--') && c !== 'hint-slot--above-kb' && c !== 'hint-slot--outside')?.slice('hint-slot--'.length) ?? '?';
  const kb = cls.includes('hint-slot--above-kb');
  const out = cls.includes('hint-slot--outside');
  const side = Boolean(el.closest('.skb-host')?.querySelector('[data-side-kb]'));
  return [slot, kb && 'kb', kb && side && 'side', out && 'out'].filter(Boolean).join('+');
}
function selectorOf(key: string) {
  const [slot, ...flags] = key.split('+');
  const kb = flags.includes('kb');
  const side = flags.includes('side');
  const out = flags.includes('out');
  const self = `.hint-code.hint-slot--${slot}${kb ? '.hint-slot--above-kb' : ':not(.hint-slot--above-kb)'}${out ? '.hint-slot--outside' : ':not(.hint-slot--outside)'}`;
  if (!kb) return `.hint-lab ${self}`;
  return `.hint-lab .skb-host${side ? ':has([data-side-kb])' : ':not(:has([data-side-kb]))'} > ${self}`;
}
const KEY_LABEL = (key: string) => {
  const [slot, ...f] = key.split('+');
  return `${slot}${f.includes('kb') ? ' · 키보드 위' : ''}${f.includes('side') ? '(옆 키보드)' : ''}${f.includes('out') ? ' · 창 밖' : ''}`;
};

const ALL_DEMOS: { id: string; demo?: ComponentType; frame?: Frame }[] = [...SCREENS, ...DIALOGS];

export function HintLabPage() {
  // 처음 열 때 주소를 그 경우의 인자로 맞춰 둔다(데모가 첫 렌더에서 읽는다).
  const [caseId, setCaseId] = useState(() => {
    const id = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('case');
    const c = CASES.find((x) => x.id === id) ?? CASES[0];
    window.history.replaceState(null, '', `#/hint-lab?case=${c.id}${c.params ? `&${c.params}` : ''}`);
    return c.id;
  });
  const [store, setStore] = useState<Store>({});
  const [loaded, setLoaded] = useState(false);
  const [saved, setSaved] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [selected, setSelected] = useState<string | null>(null);
  const [baseWidth, setBaseWidth] = useState<Record<string, number>>({});
  const [present, setPresent] = useState<string[]>([]);
  const [nonce, setNonce] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const cur = CASES.find((c) => c.id === caseId) ?? CASES[0];
  const entry = ALL_DEMOS.find((d) => d.id === cur.demo);
  const Demo = entry?.demo;

  // 주소: #/hint-lab?case=…&<데모 인자> — 데모는 마운트 때 주소의 stage·view·kind를 읽는다.
  const pick = (id: string) => {
    const c = CASES.find((x) => x.id === id) ?? CASES[0];
    window.history.replaceState(null, '', `#/hint-lab?case=${c.id}${c.params ? `&${c.params}` : ''}`);
    setSelected(null);
    setCaseId(c.id);
  };

  useEffect(() => {
    fetch('/__hint-lab').then((r) => r.json()).then((d: Store) => { setStore(d ?? {}); setLoaded(true); }).catch(() => setLoaded(true));
  }, []);

  // 저장(끌기를 멈추고 0.5초 뒤).
  useEffect(() => {
    if (!loaded) return;
    setSaved('saving');
    const t = window.setTimeout(() => {
      fetch('/__hint-lab', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(store) })
        .then((r) => setSaved(r.ok ? 'saved' : 'error')).catch(() => setSaved('error'));
    }, 500);
    return () => window.clearTimeout(t);
  }, [store, loaded]);

  // 지금 화면에 떠 있는 배지 묶음(키보드를 올리고 내리면 바뀐다). 처음 보는 묶음의 원래 너비도 기억한다.
  useEffect(() => {
    const t = window.setInterval(() => {
      const els = [...(root.current?.querySelectorAll('.hint-code') ?? [])];
      const keys = [...new Set(els.map(keyOf))];
      setPresent((p) => (p.join() === keys.join() ? p : keys));
      for (const el of els) {
        const k = keyOf(el);
        if (baseWidth[k] === undefined && !store[k]?.width) {
          const w = parseFloat(getComputedStyle(el).width);
          if (w) setBaseWidth((b) => (b[k] === undefined ? { ...b, [k]: Math.round(w) } : b));
        }
        if (!store[k]?.seen?.includes(cur.id)) setStore((s) => ({ ...s, [k]: { dx: s[k]?.dx ?? 0, dy: s[k]?.dy ?? 0, width: s[k]?.width, seen: [...new Set([...(s[k]?.seen ?? []), cur.id])] } }));
      }
    }, 400);
    return () => window.clearInterval(t);
  }, [baseWidth, store, cur.id]);

  // 열리면: 키보드 올리기(보이는 첫 입력칸에 포커스) · 키보드 내리기 · 버튼 누르기.
  useEffect(() => {
    if (!cur.keyboard && !cur.blur && !cur.click) return;
    const t = window.setTimeout(() => {
      const scope = root.current;
      if (!scope) return;
      if (cur.click) [...scope.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === cur.click)?.click();
      if (cur.blur && document.activeElement instanceof HTMLElement && scope.contains(document.activeElement)) document.activeElement.blur();
      if (cur.keyboard) {
        const input = [...scope.querySelectorAll<HTMLElement>('input:not([disabled]):not([type=hidden]), textarea')].find((e) => e.offsetParent !== null);
        input?.focus();
        input?.click();
      }
    }, 900);
    return () => window.clearTimeout(t);
  }, [cur.id, cur.keyboard, cur.blur, cur.click, nonce]);

  // 끌기: 배지를 누르면 그 묶음을 옮긴다(데모의 클릭·포커스로 새지 않게 캡처에서 막는다).
  const drag = useRef<{ key: string; x: number; y: number; dx: number; dy: number; scale: number } | null>(null);
  const onDown = useCallback((e: PointerEvent) => {
    const el = (e.target as Element | null)?.closest?.('.hint-code');
    if (!el || !root.current?.contains(el)) return;
    e.preventDefault();
    e.stopPropagation();
    const key = keyOf(el);
    const r = el.getBoundingClientRect();
    const scale = r.width / parseFloat(getComputedStyle(el).width) || 1;
    const a = store[key] ?? { dx: 0, dy: 0 };
    drag.current = { key, x: e.clientX, y: e.clientY, dx: a.dx, dy: a.dy, scale };
    setSelected(key);
  }, [store]);
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      e.preventDefault();
      const dx = Math.round(d.dx + (e.clientX - d.x) / d.scale);
      const dy = Math.round(d.dy + (e.clientY - d.y) / d.scale);
      setStore((s) => ({ ...s, [d.key]: { ...s[d.key], dx, dy } }));
    };
    const up = (e: PointerEvent) => { if (drag.current) { e.stopPropagation(); drag.current = null; } };
    const swallow = (e: Event) => { if ((e.target as Element | null)?.closest?.('.hint-code')) { e.preventDefault(); e.stopPropagation(); } };
    node.addEventListener('pointerdown', onDown, true);
    node.addEventListener('mousedown', swallow, true);
    node.addEventListener('click', swallow, true);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up, true);
    return () => {
      node.removeEventListener('pointerdown', onDown, true);
      node.removeEventListener('mousedown', swallow, true);
      node.removeEventListener('click', swallow, true);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up, true);
    };
  }, [onDown]);

  const css = useMemo(() => [
    '.hint-lab .hint-code { pointer-events: auto !important; cursor: grab; }',
    '.hint-lab .hint-code:active { cursor: grabbing; }',
    ...Object.entries(store).filter(([, a]) => a.dx || a.dy || a.width).map(([k, a]) =>
      `${selectorOf(k)} { translate: ${a.dx}px ${a.dy}px !important;${a.width ? ` width: ${a.width}px !important;` : ''} }`),
    ...(selected ? [`${selectorOf(selected)} { outline: 2px dashed #ff3b6b; outline-offset: 4px; }`] : []),
  ].join('\n'), [store, selected]);

  const devices = [...new Set(CASES.map((c) => c.device))];
  const sel = selected ? store[selected] : undefined;
  const changed = Object.entries(store).filter(([, a]) => a.dx || a.dy || a.width);

  return (
    <div className="grid gap-4" style={{ gridTemplateColumns: '260px minmax(0, 1fr)' }}>
      <style>{css}</style>
      <aside className="space-y-3 text-sm">
        {devices.map((d) => (
          <section key={d}>
            <h3 className="mb-1 text-xs font-semibold text-neutral-500">{d}</h3>
            <ul className="space-y-0.5">
              {CASES.filter((c) => c.device === d).map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => pick(c.id)}
                    className={`w-full rounded px-2 py-1 text-left ${c.id === cur.id ? 'bg-neutral-900 text-white' : 'hover:bg-neutral-200'}`}>
                    {c.title}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </aside>
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <strong>{cur.title}</strong>
          <button type="button" className="rounded border border-neutral-300 bg-white px-2 py-1 hover:bg-neutral-100" onClick={() => { setNonce((n) => n + 1); pick(cur.id); }}>화면 다시</button>
          <span className="text-xs text-neutral-500">배지를 끌어서 옮기세요. 같은 자리 묶음은 다른 화면에서도 함께 움직입니다.</span>
          <span className="ml-auto text-xs text-neutral-500">{saved === 'saving' ? '저장 중…' : saved === 'saved' ? '저장됨 (tools/hint-lab/positions.json)' : saved === 'error' ? '저장 실패' : ''}</span>
        </div>
        {cur.note && <p className="rounded bg-amber-50 px-3 py-2 text-sm text-amber-900">{cur.note}</p>}
        <div ref={root} className="hint-lab">
          <ScaledFrame key={`${cur.id}-${nonce}`} frame={entry?.frame ?? 'landscape'} softKeyboard={cur.device !== '메인 컴퓨터'}>
            {cur.hint !== undefined ? (
              <HintCodeProvider value={cur.hint}>{Demo ? <Demo /> : null}</HintCodeProvider>
            ) : Demo ? <Demo /> : null}
          </ScaledFrame>
        </div>
        <div className="grid gap-3 text-sm md:grid-cols-2">
          <section className="rounded border border-neutral-300 bg-white p-3">
            <h3 className="mb-2 font-semibold">이 화면의 배지 자리</h3>
            {present.length === 0 && <p className="text-neutral-500">배지가 안 보입니다{cur.note ? ' — 위 안내대로 화면을 움직여 보세요' : ''}.</p>}
            <ul className="space-y-1">
              {present.map((k) => {
                const a = store[k];
                return (
                  <li key={k}>
                    <button type="button" className={`rounded px-2 py-0.5 ${selected === k ? 'bg-rose-100' : 'hover:bg-neutral-100'}`} onClick={() => setSelected(k)}>
                      {KEY_LABEL(k)}
                    </button>
                    <span className="ml-2 font-mono text-xs text-neutral-600">dx {a?.dx ?? 0} · dy {a?.dy ?? 0} · 너비 {a?.width ?? baseWidth[k] ?? '?'}</span>
                  </li>
                );
              })}
            </ul>
            {selected && (
              <div className="mt-3 space-y-2 border-t pt-2">
                <div className="font-medium">{KEY_LABEL(selected)}</div>
                <label className="flex items-center gap-2">
                  너비
                  <input type="range" min={100} max={420} step={5} value={sel?.width ?? baseWidth[selected] ?? 200}
                    onChange={(e) => setStore((s) => ({ ...s, [selected]: { ...(s[selected] ?? { dx: 0, dy: 0 }), width: Number(e.target.value) } }))} />
                  <span className="font-mono text-xs">{sel?.width ?? baseWidth[selected] ?? '?'}px</span>
                </label>
                <div className="flex gap-2">
                  <button type="button" className="rounded border border-neutral-300 px-2 py-0.5 hover:bg-neutral-100"
                    onClick={() => setStore((s) => ({ ...s, [selected]: { ...s[selected], dx: 0, dy: 0, width: undefined } }))}>원래대로</button>
                </div>
                <p className="text-xs text-neutral-500">이 자리가 쓰이는 화면: {(store[selected]?.seen ?? []).map((id) => CASES.find((c) => c.id === id)?.title ?? id).join(', ') || '—'} (열어 본 화면만)</p>
              </div>
            )}
          </section>
          <section className="rounded border border-neutral-300 bg-white p-3">
            <h3 className="mb-2 font-semibold">옮긴 자리 ({changed.length})</h3>
            {changed.length === 0 && <p className="text-neutral-500">아직 없음</p>}
            <ul className="space-y-1 font-mono text-xs">
              {changed.map(([k, a]) => (
                <li key={k}>
                  <button type="button" className="underline-offset-2 hover:underline" onClick={() => setSelected(k)}>{KEY_LABEL(k)}</button>
                  {`: dx ${a.dx} · dy ${a.dy}${a.width ? ` · 너비 ${a.width}` : ''}`}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
