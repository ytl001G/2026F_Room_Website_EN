import { memo, type CSSProperties } from 'react';
import type { Person } from '../../game/types';
import { PITCH } from '../../game/defaults';
export { PITCH };

// 납작한 아이콘 사슬(메인 컴퓨터 안전 모드 링 — design/main.css .mm-chain·.mm-link). 로그인 화면의 노아 추가 잠금 사슬도 같은 고리를 쓴다.


export type Pt = { x: number; y: number };
export interface LinkSpec {
  x: number;
  y: number;
  deg: number;
  edge: boolean;
  /** 길이 방향 축소(감겨 돌아가는 곳의 원근). 기본 1. */
  s?: number;
  /** 고리 크기 배율. 기본 1. */
  z?: number;
}

/** P0 → P1 직선을 따라 고리를 번갈아(타원 고리 · 옆에서 본 막대) 놓는다. */
export function linksAlong(p0: Pt, p1: Pt, phase = 0, pitch = PITCH, z = 1): LinkSpec[] {
  const len = Math.hypot(p1.x - p0.x, p1.y - p0.y);
  const count = Math.max(3, Math.round(len / (pitch * z)));
  const deg = (Math.atan2(p1.y - p0.y, p1.x - p0.x) * 180) / Math.PI;
  return Array.from({ length: count }, (_, k) => {
    const t = (k + 0.5) / count;
    return { x: p0.x + (p1.x - p0.x) * t, y: p0.y + (p1.y - p0.y) * t, deg, edge: (k + phase) % 2 === 1, z };
  });
}

/** 납작한 아이콘 고리: 바탕색 테두리(겹친 고리를 떼어 보이게) 위에 고리 선. memo — 고리 배치는 모듈에서 한 번 만든 값이라 링이 다시 그려져도 수백 개 고리는 건너뛴다. */
/** mix: 줄 위 위치(0 = 시작, 1 = 끝) — 사슬이 회색에서 그 사람 색으로 번지는 정도(--mm-mix, main.css). */
const Link = memo(function Link({ l, k, rope, mix }: { l: LinkSpec; k: number; rope: number; mix?: number }) {
  const z = l.z ?? 1;
  const len = 24 * z * (l.s ?? 1);
  const h = 12 * z;
  return (
    <g transform={`translate(${l.x.toFixed(1)} ${l.y.toFixed(1)}) rotate(${l.deg.toFixed(1)})`}>
      <g className="mm-link" data-rope={rope} style={{ '--k': k, ...(mix !== undefined ? { '--mm-mix': mix.toFixed(3) } : {}) } as CSSProperties}>
        {l.edge ? (
          <>
            <line className="mm-link__halo" x1={-len / 2 + 2} y1={0} x2={len / 2 - 2} y2={0} />
            <line className="mm-link__edge" x1={-len / 2 + 2} y1={0} x2={len / 2 - 2} y2={0} />
          </>
        ) : (
          <>
            <rect className="mm-link__halo" x={-len / 2} y={-h / 2} width={len} height={h} rx={Math.min(h, len) / 2} />
            <rect className="mm-link__face" x={-len / 2} y={-h / 2} width={len} height={h} rx={Math.min(h, len) / 2} />
          </>
        )}
      </g>
    </g>
  );
});

/**
 * 가로 w × 세로 h 판을 얼기설기 가로지르는 사슬 줄 n개. 기울기·위치·고리 위상·크기를 무작위로 잡아 좌우·상하 대칭이 되지 않게 한다
 * (화면이 다시 그려져도 모양이 바뀌지 않도록 호출하는 쪽이 한 번만 만든다). 줄 길이는 판 대각선의 두 배라 어느 방향으로든 판 끝까지 이어진다.
 */
export function scatterLines(w: number, h: number, n: number, seed = Math.floor(Math.random() * 2 ** 31)): LinkSpec[][] {
  let t = seed >>> 0;
  const rnd = () => { t = (t + 0x6d2b79f5) >>> 0; let x = Math.imul(t ^ (t >>> 15), 1 | t); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  const r = Math.hypot(w, h);
  return Array.from({ length: n }, () => {
    const a = ((rnd() < 0.5 ? -1 : 1) * (5 + rnd() * 68) * Math.PI) / 180;
    const c = { x: w * (0.18 + rnd() * 0.64), y: h * (0.12 + rnd() * 0.76) };
    return linksAlong({ x: c.x - Math.cos(a) * r, y: c.y - Math.sin(a) * r }, { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r }, rnd() < 0.5 ? 0 : 1, undefined, 1.04 + rnd() * 0.12);
  });
}

/**
 * 한 점(보통 판 가운데 = 창 자리)에서 사방으로 뻗는 사슬 줄 n개. 각도는 한 바퀴를 n등분한 칸 안에서 무작위로 흔들어 간격이 들쭉날쭉하다.
 * 줄 길이는 판 대각선이라 어느 방향이든 판 끝까지 이어진다(창 뒤에서 시작해 창 가장자리에서 뻗어 나오는 것처럼 보인다).
 */
export function radialLines(w: number, h: number, n: number, seed = Math.floor(Math.random() * 2 ** 31)): LinkSpec[][] {
  let t = seed >>> 0;
  const rnd = () => { t = (t + 0x6d2b79f5) >>> 0; let x = Math.imul(t ^ (t >>> 15), 1 | t); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  const r = Math.hypot(w, h) / 2 + 40;
  const o = { x: w / 2, y: h / 2 };
  const slot = (Math.PI * 2) / n;
  const start = rnd() * Math.PI * 2;
  return Array.from({ length: n }, (_, i) => {
    const a = start + i * slot + (rnd() - 0.5) * slot * 0.9;
    return linksAlong(o, { x: o.x + Math.cos(a) * r, y: o.y + Math.sin(a) * r }, rnd() < 0.5 ? 0 : 1, undefined, 1.04 + rnd() * 0.12);
  });
}

/**
 * 사슬 한 묶음(인물 하나 또는 중앙). 여러 줄을 받아 각 줄을 반으로 나눠 두 반쪽(a·b)에 담는다 — 끊어질 때 반쪽끼리 반대 방향으로 튕겨 나간다.
 * `away`는 튕겨 나가는 방향(단위 벡터의 수직). 인물 사슬은 `data-chain=<인물>`, 중앙 원통을 감는 사슬은 `data-chain-center`.
 */
export function Chain({ id, lines, broken, delay, away, tether = false, clip, lit = false, fade = false }: { id: Person | 'center'; lines: LinkSpec[][]; broken: boolean; delay: number; away: Pt; tether?: boolean; clip?: string; lit?: boolean; /** 줄 시작(0)에서 끝(1)으로 고리마다 --mm-mix를 싣는다 — 메인 링의 당겨진 줄: 데이터베이스 쪽 회색 → 이름표 쪽 상징색(2026-11-14). */ fade?: boolean }) {
  const halfA: { l: LinkSpec; k: number; r: number }[] = [];
  const halfB: { l: LinkSpec; k: number; r: number }[] = [];
  lines.forEach((line, r) => {
    const mid = Math.floor(line.length / 2);
    line.forEach((l, k) => (k < mid ? halfA : halfB).push({ l, k, r }));
  });
  const px = away.x * 28;
  const py = away.y * 28;
  const style = { '--fx-ax': `${px}px`, '--fx-ay': `${py}px`, '--fx-bx': `${-px}px`, '--fx-by': `${-py}px`, '--fx-delay': `${delay}ms` } as CSSProperties;
  return (
    <g
      className="mm-chain"
      data-chain={id === 'center' || tether ? undefined : id}
      data-chain-tether={tether ? id : undefined}
      data-chain-center={id === 'center' || undefined}
      data-broken={broken || undefined}
      data-lit={lit || undefined}
      style={style}
      clipPath={clip ? `url(#${clip})` : undefined}
    >
      <g className="mm-chain__half mm-chain__half--a">
        {halfA.map(({ l, k, r }, j) => (
          <Link key={j} l={l} k={k} rope={r} mix={fade ? k / Math.max(1, lines[r].length - 1) : undefined} />
        ))}
      </g>
      <g className="mm-chain__half mm-chain__half--b">
        {halfB.map(({ l, k, r }, j) => (
          <Link key={j} l={l} k={k} rope={r} mix={fade ? k / Math.max(1, lines[r].length - 1) : undefined} />
        ))}
      </g>
    </g>
  );
}
