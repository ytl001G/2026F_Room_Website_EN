import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';

/**
 * 릴리 1부 승인 코드(NONE) 단서 — 동심원 글자 원판(2026-11-15). 검은 바탕에 보라(--c-lily) 글자·삼각형, 영문 Orbitron(--font-cyber).
 * - 맨 안쪽 링: 똑바로 선 삼각형의 세 꼭짓점 칸에 L(위)·Y(오른쪽 아래)·I(왼쪽 아래). 이 링의 다른 칸에는 L·I·Y를 넣지 않는다.
 * - 바깥쪽 링(NOE_RING): L→N, I→O, Y→E가 120°씩, L·I·Y보다 NOE_OFFSET칸만큼 시계 방향으로 돌아간 자리.
 * - 나머지는 시드로 섞은 무작위 글자(같은 시드면 늘 같은 판). 바깥으로 갈수록 글자·간격이 커지고, 화면 모서리에서 잘릴 때까지 이어진다.
 * viewBox 1000×1000을 높이에 맞춰 그리고 그 밖(overflow visible)까지 링이 뻗는다 — 감싼 쪽이 overflow를 자른다.
 */
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const SIZE = 1000;
const C = SIZE / 2;

/** 안쪽 → 바깥. n = 칸 수, r = 반지름, fs = 글자 크기. */
/** 바깥으로 갈수록 글자가 이만큼씩 커진다(링 간격·글자 간격도 글자 크기에 비례). */
const GROW = 1.13;
function buildLayout() {
  const rings = [{ n: 12, r: 112, fs: 40 }]; // 맨 안쪽(삼각형 둘레)
  let r = 172;
  let fs = 18;
  // 화면 모서리에서 잘릴 때까지(16:9 화면에서 반대각선 ≈ 1020). 칸 수는 3의 배수 — 120° 간격이 칸에 딱 맞도록.
  while (r < 1080) {
    rings.push({ n: Math.round((2 * Math.PI * r) / (fs * 1.5) / 3) * 3, r, fs });
    const next = fs * GROW;
    r += ((fs + next) / 2) * 1.7;
    fs = next;
  }
  return rings;
}
export const RINGS = buildLayout();
const INNER = 0;
/** N·O·E가 들어가는 링(삼각형 둘레 링에서 일곱 번째 바깥 링, 51칸). */
const SECOND_OUTER = 7;
export const NOE_RING = SECOND_OUTER;
/** N·O·E가 L·I·Y보다 시계 방향으로 돌아간 칸 수. 22칸(약 155°) — 그 링의 …LFJFB… 중 J 자리에 N이 오게(2026-11-15, 화면에서 보이는 자리). E·O는 거기서 17칸(120°)씩. */
export const NOE_OFFSET = 22;
export const WHEEL_SEED = 20261115;

/** 삼각형 꼭짓점 각도(12시에서 시계 방향, 도). 똑바로 선 삼각형: 위(L)·오른쪽 아래(Y)·왼쪽 아래(I). */
const TIP = { L: 0, Y: 120, I: 240 } as const;
/** 대응: L→N, I→O, Y→E */
const PAIR = { L: 'N', I: 'O', Y: 'E' } as const;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildRings(seed: number, offsetSlots: number) {
  const rand = rng(seed);
  // 맨 안쪽 링은 정답 글자(L·I·Y)가 꼭짓점 칸에만 있도록 나머지 칸에서 뺀다.
  const pool = (ri: number) => (ri === INNER ? ABC.replace(/[LIY]/g, '') : ABC);
  const rings = RINGS.map((ring, ri) => {
    const p = pool(ri);
    return Array.from({ length: ring.n }, () => p[Math.floor(rand() * p.length)]);
  });
  const marks: { ring: number; slot: number }[] = [];
  const inner = RINGS[INNER];
  const outer = RINGS[SECOND_OUTER];
  (Object.keys(TIP) as (keyof typeof TIP)[]).forEach((ch) => {
    const a = TIP[ch];
    const si = Math.round((a / 360) * inner.n) % inner.n;
    rings[INNER][si] = ch;
    marks.push({ ring: INNER, slot: si });
    const so = (Math.round((a / 360) * outer.n) + offsetSlots + outer.n) % outer.n;
    rings[SECOND_OUTER][so] = PAIR[ch];
    marks.push({ ring: SECOND_OUTER, slot: so });
    // 2026-11-19: 정답 N(L 짝) 시계 방향 옆 글자도 N — FNF가 FNN으로(앞쪽 F는 그대로, 표식은 정답 N만).
    if (ch === 'L') rings[SECOND_OUTER][(so + 1) % outer.n] = 'N';
  });
  return { rings, marks };
}

export function LetterWheel({ seed = WHEEL_SEED, offsetSlots = NOE_OFFSET, showMarks, className }: { seed?: number; offsetSlots?: number; showMarks?: boolean; className?: string }) {
  const { rings, marks } = useMemo(() => buildRings(seed, offsetSlots), [seed, offsetSlots]);
  const triR = RINGS[INNER].r - RINGS[INNER].fs * 0.95;
  const tri = (Object.values(TIP) as number[])
    .map((deg) => {
      const rad = (deg * Math.PI) / 180;
      return `${C + triR * Math.sin(rad)},${C - triR * Math.cos(rad)}`;
    })
    .join(' ');
  const isMark = (ring: number, slot: number) => marks.some((m) => m.ring === ring && m.slot === slot);
  return (
    <svg className={className} viewBox={`0 0 ${SIZE} ${SIZE}`} overflow="visible" style={{ height: '100%', width: '100%', display: 'block', overflow: 'visible' }} aria-label="Letter wheel">
      <g fill="var(--c-lily)" style={{ fontFamily: 'var(--font-cyber)', fontWeight: 500 }} textAnchor="middle" dominantBaseline="central">
        {rings.map((letters, ri) =>
          letters.map((ch, si) => {
            const deg = (si / letters.length) * 360;
            const { r, fs } = RINGS[ri];
            const mark = showMarks && isMark(ri, si);
            return (
              <g key={`${ri}-${si}`} transform={`rotate(${deg} ${C} ${C})`}>
                {mark && <circle cx={C} cy={C - r} r={fs * 0.8} fill="none" stroke="#fff" strokeWidth={2} />}
                <text x={C} y={C - r} fontSize={fs}>{ch}</text>
              </g>
            );
          }),
        )}
        <polygon points={tri} />
      </g>
    </svg>
  );
}

/** 펼침 시작점(감싼 판 기준 px)과 판을 다 덮는 반지름(그 점에서 가장 먼 모서리까지). */
export interface WheelOrigin { x: number; y: number; r: number }

/** 터치에서 손가락이 닿는 순간 입력칸 포커스를 빼앗기지 않게(키보드가 열린 채 남도록) touchstart를 막는다 — SoftKeyboard 키 판과 같은 방법. */
export function useKeepFocusTouch<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const stop = (e: TouchEvent) => { if (e.cancelable) e.preventDefault(); };
    el.addEventListener('touchstart', stop, { passive: false });
    return () => el.removeEventListener('touchstart', stop);
  }, []);
  return ref;
}

/** 펼침·접힘 길이(ms) — desk.css .wheel-over와 맞춘다. */
export const WHEEL_OPEN_MS = 650;
export const WHEEL_CLOSE_MS = 560;

/**
 * 원판을 판 전체로 펼친다: origin에서 둥글게 열리며(clip-path) 원판이 돌아 들어온다. 우상단 X 상자를 누르면 거꾸로 접히고 onClosed
 * (2026-11-15: 아무 데나 누르면 닫히던 것을 X로만 — 원판을 보다 실수로 닫히지 않게).
 * 키보드가 열려 있어도 포커스를 빼앗지 않는다(data-skb-keep + 눌림 기본 동작 막기) — 접으면 키보드가 열린 그대로 돌아온다.
 */
/* children을 주면 원판 대신 그것을 펼친다(노아 책장, 2026-12-11). accent = 닫기 X·테두리 색(기본 릴리 보라 — 노아 책장은 노아 초록, 2026-12-13). */
export function LetterWheelOverlay({ origin, onClosed, children, testId = 'letter-wheel', accent }: { origin: WheelOrigin; onClosed: () => void; children?: ReactNode; testId?: string; accent?: string }) {
  const [closing, setClosing] = useState(false);
  const ref = useKeepFocusTouch<HTMLDivElement>();
  useEffect(() => {
    if (!closing) return;
    // animationend를 기다리되(jsdom·애니메이션 끔에서는 오지 않으니) 시간으로도 닫는다.
    const t = window.setTimeout(onClosed, WHEEL_CLOSE_MS + 200);
    return () => window.clearTimeout(t);
  }, [closing, onClosed]);
  return (
    <div
      ref={ref}
      className="wheel-over"
      data-closing={closing || undefined}
      data-skb-keep=""
      data-testid={testId}
      style={{ '--wx': `${origin.x}px`, '--wy': `${origin.y}px`, '--wr': `${Math.ceil(origin.r) + 2}px`, ...(accent ? { '--wheel-accent': accent } : {}) } as CSSProperties}
      // 접힘이 끝나는 순간 내린다(원판 그림의 애니메이션 끝은 무시 — 판 자신의 것만).
      onAnimationEnd={(e) => { if (closing && e.target === e.currentTarget) onClosed(); }}
      onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); }}
    >
      {children ?? <LetterWheel className="wheel-over__art" />}
      <button type="button" className="wheel-over__close" aria-label="Close" data-testid="letter-wheel-close" onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); setClosing(true); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6 L18 18 M18 6 L6 18" /></svg>
      </button>
    </div>
  );
}
