import { createContext, useContext, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useSoftKeyboardInfo } from './SoftKeyboard';

/**
 * 힌트 코드 배지(2026-11-12 미리보기): 문제마다 힌트폰에 넣는 영문 코드를, 그 문제의 입력칸·창·판 옆에 레트로 틀로 붙인다.
 * 어느 코드를 어디에 띄울지는 위(게임에서는 서버의 showHintCode — params.slot, 쇼케이스에서는 화면 id)가 정하고,
 * 각 화면은 자기 자리에 <HintCodeSlot name="…"/>만 둔다 — 이름이 맞을 때만 그려진다.
 * 틀 모양: Arwes FrameKranox(MIT, © Romel Perez — github.com/arwes/arwes)를 옮겨 그린 것.
 */
export interface HintCodeState { code: string; slot: string }
const HintCodeCtx = createContext<HintCodeState | null>(null);

export function HintCodeProvider({ value, children }: { value: HintCodeState | null; children: ReactNode }) {
  return <HintCodeCtx.Provider value={value}>{children}</HintCodeCtx.Provider>;
}

/**
 * 힌트폰에 넣어 본 코드(서버 `hint.seen` — 별칭 포함, 대문자). 이 목록에 없는 코드의 배지는 네온으로 빛난다(2026-11-16 — 아직 스토리카드를 안 본 문제를 눈에 띄게).
 * null이면 아직 모른다(서버가 보내기 전) — 반짝이지 않는다.
 */
const HintSeenCtx = createContext<ReadonlySet<string> | null>(null);
export function HintSeenProvider({ codes, children }: { codes: ReadonlySet<string> | null; children: ReactNode }) {
  return <HintSeenCtx.Provider value={codes}>{children}</HintSeenCtx.Provider>;
}
/** 서버 `hint.seen`의 codes(쉼표로) → 코드 집합. */
export const parseSeenCodes = (codes: unknown): ReadonlySet<string> =>
  new Set(String(codes ?? '').toUpperCase().split(',').map((c) => c.trim()).filter(Boolean));

/** 자리 표시: 지금 힌트 코드가 이 자리(name)에 걸려 있을 때만 배지를 그린다. */
export function HintCodeSlot({ name, className, tint }: { name: string; className?: string; /** 놓인 화면의 테마색을 물려받지 못하는 자리(창 밖 화면 우하단으로 빼낸 암호창 배지)의 색. */ tint?: string }) {
  const hc = useContext(HintCodeCtx);
  if (!hc || hc.slot !== name || !hc.code) return null;
  return <LiftableBadge code={hc.code} tint={tint} className={`hint-slot hint-slot--${name.replace(/[^a-z0-9-]/gi, '-')}${className ? ` ${className}` : ''}`} />;
}

/**
 * 화면 키보드가 올라와 있는 동안은 배지를 제자리에서 빼, 키보드 호스트에 직접 붙여 키보드 윗변 바로 위(오른쪽)에 둔다 —
 * 제자리(창·판·로그인 틀)는 키보드에 가리거나 화면과 함께 올라가 흐려지기 때문이다. 키보드가 내려가면 제자리로 돌아간다.
 * 놓인 화면의 테마색(--login-tint·--rt-tint)은 호스트에서는 보이지 않으니 제자리의 값을 읽어 넘긴다.
 */
export function LiftableBadge({ code, className, joint, tint: fixedTint }: { code: string; className: string; joint?: boolean; /** 정해 준 색(주면 제자리·키보드 위 모두 이 색). */ tint?: string }) {
  const skb = useSoftKeyboardInfo();
  const anchor = useRef<HTMLElement>(null);
  const [tint, setTint] = useState<string>();
  const lifted = Boolean(skb?.open && skb.host);
  useLayoutEffect(() => {
    if (!lifted || !anchor.current) { setTint(undefined); return; }
    const cs = getComputedStyle(anchor.current);
    setTint((anchor.current.closest('.login') ? cs.getPropertyValue('--login-tint') : cs.getPropertyValue('--rt-tint')).trim() || undefined);
  }, [lifted]);
  if (!lifted) return <HintCodeBadge code={code} className={className} joint={joint} tint={fixedTint} />;
  return (
    <>
      <i ref={anchor} hidden />
      {createPortal(<HintCodeBadge code={code} className={`${className} hint-slot--above-kb`} joint={joint} tint={fixedTint ?? tint} />, skb!.host!)}
    </>
  );
}

const W = 900;
const H = 280;
/** Kranox 판(왼쪽 위·오른쪽 아래를 깎고 옆선에 홈 하나)과 그 두 모서리의 꺾쇠. */
function kranox(p: number, sw: number, bsw: number, ss: number, sll: number, lll: number) {
  const bso = bsw / 2;
  const so = sw / 2;
  const X = (v: number) => W - v;
  const Y = (v: number) => H - v;
  const q = p + bso;
  const lt: [number, number][] = [
    [q + 2 * ss, Y(q + 2 * sw)], [q + ss, Y(q + 2 * sw + ss)], [q + ss, q + 2 * sw + lll + 3 * ss + sll], [q, q + 2 * sw + lll + 2 * ss + sll],
    [q, q + 2 * sw + 2 * ss + sll], [q + ss, q + 2 * sw + sll + ss], [q + ss, q + sw + ss], [q + 2 * ss - sw, q + 2 * sw], [X(q + 2 * ss), q + 2 * sw],
  ];
  const rb: [number, number][] = [
    [X(q + ss), q + 2 * sw + ss], [X(q + ss), Y(q + 2 * sw + 3 * ss + sll + lll)], [X(q), Y(q + 2 * sw + 2 * ss + sll + lll)],
    [X(q), Y(q + 2 * sw + 2 * ss + sll)], [X(q + ss), Y(q + 2 * sw + ss + sll)], [X(q + ss), Y(q + sw + ss)], [X(q + 2 * ss - sw), Y(q + 2 * sw)], [q + 2 * ss, Y(q + 2 * sw)],
  ];
  const d1: [number, number][] = [[p + so - 2 * sw + ss, p + so + ss + sll], [p + so - 2 * sw + ss, p + so + ss], [p + so - 2 * sw + 2 * ss, p + so], [p + so - 2 * sw + 2 * ss + lll, p + so]];
  const d2: [number, number][] = [[X(p + so + ss) + 2 * sw, Y(p + so + ss + sll)], [X(p + so + ss) + 2 * sw, Y(p + so + ss)], [X(p + so + 2 * ss) + 2 * sw, Y(p + so)], [X(p + so + 2 * ss + lll) + 2 * sw, Y(p + so)]];
  const pts = (ps: [number, number][]) => ps.map(([x, y]) => `${x},${y}`).join(' ');
  return { plate: pts([...lt, ...rb]), d1: pts(d1), d2: pts(d2) };
}
const OUTER = kranox(20, 5, 3, 18, 22, 72);
const INNER = kranox(32, 5, 0, 14, 18, 72);
/** 윗 테두리 가운데를 끊고 'HINT'를 써넣는 자리(바깥·안쪽 윗선 모두 이 폭만큼 비운다). */
const LABEL_W = 260; // 2026-11-15: HINT → STORY(5자)로 넓힘
const LABEL_X = (W - LABEL_W) / 2;
const LABEL_Y = 37;

/** 레트로 힌트 코드 배지(영문 3~4자). 크기는 CSS(width)로 정한다 — 비율 900:280. */
export function HintCodeBadge({ code, className, joint = false, tint }: { code: string; className?: string; /** 키보드 위로 옮겨 그릴 때 제자리의 테마색을 넘긴다. */ tint?: string; /** 공동 연구(2026-11-15): 오펠리아 노랑 배지에 액자 이펙트(꺾쇠·눈금)와 HINT 글씨만 에바 파랑(hint-code.css [data-joint]). */ joint?: boolean }) {
  const letters = Array.from(code.toUpperCase()).slice(0, 4);
  const cw = 118;
  const ch = 112;
  const gap = 26;
  const x0 = (W - (letters.length * cw + (letters.length - 1) * gap)) / 2;
  const y0 = H / 2 - ch / 2;
  const uid = useId().replace(/:/g, '');
  const cut = `hc-cut-${uid}`;
  const tintStyle = !joint && tint ? ({ '--hc-tint': tint } as CSSProperties) : undefined;
  const seen = useContext(HintSeenCtx);
  const unseen = seen !== null && !seen.has(code.toUpperCase()); // 힌트폰에 아직 안 넣은 코드 → 네온(hint-code.css [data-unseen])
  return (
    <svg className={`hint-code${className ? ` ${className}` : ''}`} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Hint code ${code}`} data-testid="hint-code" data-joint={joint || undefined} data-unseen={unseen || undefined} style={tintStyle}>
      <defs>
        <mask id={cut} maskUnits="userSpaceOnUse" x={-20} y={-20} width={W + 40} height={H + 40}>
          <rect x={-20} y={-20} width={W + 40} height={H + 40} fill="#fff" />
          <rect x={LABEL_X} y={0} width={LABEL_W} height={60} fill="#000" />
        </mask>
        {unseen && (
          <>
            <clipPath id={`${cut}-plate`}><polygon points={OUTER.plate} /></clipPath>
            <linearGradient id={`${cut}-shine`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" style={{ stopColor: 'var(--hc-ink)', stopOpacity: 0 }} />
              <stop offset="0.5" style={{ stopColor: 'var(--hc-ink)', stopOpacity: 0.32 }} />
              <stop offset="1" style={{ stopColor: 'var(--hc-ink)', stopOpacity: 0 }} />
            </linearGradient>
          </>
        )}
      </defs>
      <polygon className="hint-code__plate" points={OUTER.plate} />
      <g mask={`url(#${cut})`}>
        <polygon className="hint-code__edge" points={OUTER.plate} />
        <polygon className="hint-code__inner" points={INNER.plate} />
      </g>
      {unseen && (
        // 아직 안 넣은 코드: 판을 비스듬히 훑는 빛줄기(hint-code.css hc-shine) — 판 모양으로 자른다.
        <g clipPath={`url(#${cut}-plate)`} aria-hidden="true">
          <rect className="hint-code__shine" x={-260} y={-40} width={220} height={H + 80} fill={`url(#${cut}-shine)`} />
        </g>
      )}
      <text className="hint-code__label" x={W / 2} y={LABEL_Y}>STORY</text>
      <polyline className="hint-code__bracket" points={OUTER.d1} />
      <polyline className="hint-code__bracket" points={OUTER.d2} />
      <path className="hint-code__tick" d={`M${W - 166} 68H${W - 66} M${W - 116} 80H${W - 66} M66 ${H - 80}H116 M66 ${H - 68}H166`} />
      {letters.map((c, i) => {
        const x = x0 + i * (cw + gap);
        return (
          <g key={i}>
            <rect className="hint-code__cell" x={x} y={y0} width={cw} height={ch} rx={8} />
            <text className="hint-code__ch" x={x + cw / 2} y={y0 + ch / 2}>{c}</text>
          </g>
        );
      })}
    </svg>
  );
}
