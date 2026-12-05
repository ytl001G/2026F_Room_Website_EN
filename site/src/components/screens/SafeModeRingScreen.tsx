import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { PEOPLE, PERSON_COLOR, PERSON_NAME, type PanelData, type Person } from '../../game/types';
import { FX_MS } from '../fx/timing';
import { VeaBadge } from '../ui/VeaBadge';
import { attachRopes } from '../ui/ropes';
import { Chain, linksAlong, PITCH, type LinkSpec, type Pt } from '../ui/Chain';
import { DbIcon, PadlockIcon } from './mainParts';
import { NOAH_RELEASE_STEP, NOAH_RELEASE_MS } from '../../game/defaults';

/** 링 연출 신호(서버 fx). `id`가 바뀔 때마다 다시 재생한다. */
export interface RingFx {
  id: number;
  name: 'approval-received' | 'chain-break';
  person?: Person;
}

export interface SafeModeRingScreenProps {
  /** safemode: 링·사슬 / db-ready: 사슬 해제·중앙 활성 / p2: 사슬 없음·모든 아이콘 활성, 중앙 비활성 */
  stage: string;
  panel: PanelData;
  /** 하단 한 줄(현재 목표). 게임에서는 쓰지 않는다(2026-11-10 플레이테스트 — 메인 1부에 "현재 목표" 문구를 띄우지 않는다). 쇼케이스용. */
  quest?: string;
  /** 노아 추가 잠금 중 노아 옆 메모의 내용. 없으면 기본 문구. */
  notice?: ReactNode;
  /** 2부: 좌상단 비아 상징(VeaBadge). */
  vea?: boolean;
  veaSpeaking?: boolean;
  /** 안전 모드 진입 연출(원과 사슬이 하나씩 나타나 감긴다). 마운트할 때 또는 false → true가 될 때 한 번. */
  intro?: boolean;
  /** 진입 연출을 이만큼 늦게 시작한다(그동안 이름표·사슬은 보이지 않는다) — 경고 → 안전 모드 전환(SafeModeTransition)이 화면을 연 뒤에 감기도록. */
  introDelayMs?: number;
  /** 서버 연출: approval-received(패킷이 이름표 → 중앙) / chain-break(남은 사슬이 모두 끊어지고 중앙이 빛남, awaited). */
  fx?: RingFx | null;
  onFxDone?: (id: number) => void;
  /** 중앙 메인 계정을 누를 때마다(GameApp이 판단: db-ready면 암호 없이 홈, 안전 모드 중이면 승인 안내 음성). */
  onEnter?: () => void;
  /** 1부 안전 모드에서 이름표를 누름(2026-11-14) — 지금 차례면 그 방으로 가라는 안내, 아니면 "현재 순서가 아닙니다."(GameApp이 띄운다). */
  onPerson?: (person: Person) => void;
  children?: ReactNode;
}

// 1280×720 좌표로 배치한다(디자인 PDF p5). 화면 폭이 달라도(StageFrame) 가운데가 맞도록 이름표·배지·패킷은 `calc(50% + …)`로,
// SVG(점선 링·사슬)는 1280 폭 그대로 가운데에 둔다(main.css .mm-ring__svg).
const CX = 640;
/** 다섯 원이 놓이는 점선 링의 중심·반지름. */
const RING_CY = 332;
/** 이름표가 가로로 길어 옆(릴리·오펠리아)이 중앙에 붙지 않도록 넉넉히 둔다(사슬이 길어 보이게). */
const R = 268;
/** 이름표(직사각형) 크기(테두리 포함). */
const TAG_W = 220;
const TAG_H = 64;
/** 이름 글자 크기와 이름이 차지하는 폭(글자 사이를 벌려 이 폭을 채운다 — 로그인 화면 이름처럼). */
const NAME_SIZE = 38;
const NAME_W = TAG_W - 26;
/** 세 글자 EVA는 폭을 다 채우면 너무 벌어지므로 노아와 같은 글자 사이로 줄인다(Orbitron 800 기준 NOAH 3.35em·EVA 2.59em). */
const NOAH_GAP = (NAME_W - 3.35 * NAME_SIZE) / 3;
const NAME_LEN: Partial<Record<Person, number>> = { eva: 2.59 * NAME_SIZE + 2 * NOAH_GAP };
/** 중앙 DB 원통의 중심. */
const DB_CY = 313;
/**
 * 이름표를 얼기설기 감는 사슬 세 줄: [기울기(도), 이름표 중심에서 가로 비킴, 세로 비킴] — 그 점을 지나는 직선.
 * 규칙적으로 보이지 않게 인물마다 각도·위치를 제각각 둔다(가파른 줄은 이름표의 일부만 비스듬히 가로지른다).
 * 이름을 가려도 된다(2026-11-13 — 묶여 있는 느낌이 우선).
 */
const WRAPS: [number, number, number][][] = [
  [[24, -40, -2], [-8, 30, 12], [41, 72, 0]], // alex
  [[-29, -58, 4], [5, 12, -12], [-13, 64, 13]], // ophelia
  [[34, 18, 2], [-21, -66, -6], [3, 40, 14]], // noah
  [[-6, -14, -12], [28, -72, 6], [-37, 56, -2]], // eva
  [[14, 52, -11], [-38, -28, 1], [9, -62, 13]], // lily
];
/** 중앙 원통(DbIcon 104px)의 몸통: 가운데 x, 반지름(사슬이 표면 위에 앉도록 선 두께만큼 더함), 원근 타원 세로 반지름. */
const DB_RX = 38;
const DB_RY = 16;
/** 원통을 감는 두 띠의 높이(옆 실루엣 기준 y). */
const DB_BANDS = [302, 331];

/** 1280 좌표의 x → 화면 가운데 기준 CSS 값. */
const centerX = (x: number) => `calc(50% + ${(x - CX).toFixed(2)}px)`;

const nodePos = (i: number) => {
  const a = -Math.PI / 2 + (i / PEOPLE.length) * Math.PI * 2;
  return { x: CX + Math.cos(a) * R, y: RING_CY + Math.sin(a) * R, a };
};

/**
 * 원통 앞면을 감는 띠: 타원(cx, cy, rx, ry)의 앞쪽 반(오른쪽 → 아래 → 왼쪽)을 따라 고리를 놓는다.
 * 뒤쪽 반은 원통에 가려 그리지 않는다. 양 끝(실루엣)으로 갈수록 고리가 짧아져 돌아 들어가는 것처럼 보인다.
 */
function linksAroundFront(cx: number, cy: number, rx: number, ry: number, count: number, phase = 0, z = 1): LinkSpec[] {
  return Array.from({ length: count }, (_, k) => {
    const t = (k / (count - 1)) * Math.PI;
    const dx = -rx * Math.sin(t);
    const dy = ry * Math.cos(t);
    return {
      x: cx + rx * Math.cos(t),
      y: cy + ry * Math.sin(t),
      deg: (Math.atan2(dy, dx) * 180) / Math.PI,
      edge: (k + phase) % 2 === 1,
      s: Math.max(0.3, Math.hypot(dx, dy) / rx),
      z,
    };
  });
}

/**
 * 인물 하나를 묶는 사슬.
 * - tether: 중앙 DB에서 이름표까지 당겨진 줄. 뒤 SVG에 그려 원통과 이름표 뒤로 들어간다(양 끝이 가려져 ‘뒤에서 감겨 있는’ 것처럼 보인다).
 * - band: 이름표 앞면을 가로로 감은 띠(이름 아래). 이름표 밖까지 늘였다가 이름표 모양으로 잘라 양 끝이 옆면에서 뒤로 넘어가는 것처럼 보인다.
 */
function personChain(i: number): { tether: LinkSpec[][]; band: LinkSpec[][]; tetherAway: Pt; bandAway: Pt } {
  const { x, y } = nodePos(i);
  const dx = x - CX;
  const dy = y - DB_CY;
  const d = Math.hypot(dx, dy);
  const u = { x: dx / d, y: dy / d };
  const tether = linksAlong({ x: CX + u.x * 30, y: DB_CY + u.y * 30 }, { x, y }, 0);
  // 이름표 밖까지 늘였다가 이름표 모양으로 잘라(clip) 양 끝이 옆면에서 뒤로 넘어가는 것처럼 보이게 한다.
  const over = TAG_W / 2 + 24;
  const band = WRAPS[i].map(([deg, ox, oy], j) => {
    const a = (deg * Math.PI) / 180;
    const c = { x: x + ox, y: y + oy };
    const r = (over + Math.abs(ox)) / Math.cos(a);
    return linksAlong({ x: c.x - Math.cos(a) * r, y: c.y - Math.sin(a) * r }, { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r }, j, PITCH, 1.05);
  });
  return { tether: [tether], band, tetherAway: { x: -u.y, y: u.x }, bandAway: { x: 0, y: 1 } };
}

/**
 * P0 → P1을 아래로 처진 곡선(2차 베지어, 가운데가 sag만큼 내려감)으로 잇고 그 위에 고리를 같은 간격으로 놓는다.
 * 노아 추가 잠금: 노아에게서 다른 모든 곳으로 걸린 사슬.
 */
function linksSagging(p0: Pt, p1: Pt, sag: number, phase = 0, pitch = PITCH, z = 1): LinkSpec[] {
  const c = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 + sag * 2 };
  const at = (t: number) => ({
    x: (1 - t) * (1 - t) * p0.x + 2 * (1 - t) * t * c.x + t * t * p1.x,
    y: (1 - t) * (1 - t) * p0.y + 2 * (1 - t) * t * c.y + t * t * p1.y,
  });
  const N = 240;
  const pts = Array.from({ length: N + 1 }, (_, i) => at(i / N));
  const acc = [0];
  for (let i = 1; i <= N; i++) acc.push(acc[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const total = acc[N];
  const step = pitch * z;
  const count = Math.max(3, Math.round(total / step));
  const out: LinkSpec[] = [];
  let j = 0;
  for (let k = 0; k < count; k++) {
    const target = ((k + 0.5) / count) * total;
    while (j < N - 1 && acc[j + 1] < target) j++;
    const a = pts[j], b = pts[j + 1];
    const f = (target - acc[j]) / Math.max(1e-6, acc[j + 1] - acc[j]);
    out.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, deg: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI, edge: (k + phase) % 2 === 1, z });
  }
  return out;
}

/** 노아 추가 잠금 사슬: 노아 이름표에서 다른 네 이름표와 중앙 원통으로. 끝은 이름표·원통 뒤로 들어가 가려진다. */
function noahChains(): { to: Person | 'center'; lines: LinkSpec[][]; away: Pt }[] {
  const n = nodePos(PEOPLE.indexOf('noah'));
  const targets: { to: Person | 'center'; x: number; y: number; inset: number }[] = [
    ...PEOPLE.filter((p) => p !== 'noah').map((p) => ({ to: p, ...nodePos(PEOPLE.indexOf(p)), inset: 40 })),
    { to: 'center', x: CX, y: DB_CY + 6, inset: 30 },
  ];
  return targets.map(({ to, x, y, inset }, j) => {
    const d = Math.hypot(x - n.x, y - n.y);
    const u = { x: (x - n.x) / d, y: (y - n.y) / d };
    const p0 = { x: n.x + u.x * 40, y: n.y + u.y * 40 };
    const p1 = { x: x - u.x * inset, y: y - u.y * inset };
    return { to, lines: [linksSagging(p0, p1, Math.min(46, d * 0.08), j, PITCH, 1.05)], away: { x: -u.y, y: u.x } };
  });
}

/** 노아 사슬이 다른 이름표를 감는 띠: [기울기(도), 가로 비킴, 세로 비킴] — 회색 띠와 겹치지 않게 다른 각도. */
const NOAH_WRAPS: Partial<Record<Person, [number, number, number][]>> = {
  alex: [[-17, 8, 4], [12, -30, -10]],
  ophelia: [[19, -6, 2], [-9, 40, -12]],
  eva: [[-21, 10, 0], [8, -36, 12]],
  lily: [[16, -4, 6], [-11, 34, -12]],
};
function noahWrap(p: Person): LinkSpec[][] {
  const { x, y } = nodePos(PEOPLE.indexOf(p));
  const over = TAG_W / 2 + 24;
  return (NOAH_WRAPS[p] ?? []).map(([deg, ox, oy], j) => {
    const a = (deg * Math.PI) / 180;
    const c = { x: x + ox, y: y + oy };
    const r = (over + Math.abs(ox)) / Math.cos(a);
    return linksAlong({ x: c.x - Math.cos(a) * r, y: c.y - Math.sin(a) * r }, { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r }, j + 1, PITCH, 1.05);
  });
}
/** 노아 사슬이 중앙 원통을 감는 띠(회색 두 띠 사이와 위). */
const NOAH_CENTER_LINES: LinkSpec[][] = [292, 318, 342].map((cy, j) => linksAroundFront(CX, cy, DB_RX + 2, DB_RY, 8, j + 1, 0.85));

/** 중앙 DB 원통의 몸통을 감는 띠 두 줄(앞쪽 반만 보인다). */
const CENTER_LINES: LinkSpec[][] = DB_BANDS.map((cy, j) => linksAroundFront(CX, cy, DB_RX, DB_RY, 8, j, 0.8));

/** 고리 배치는 고정이다 — 렌더마다 다시 계산하지 않게 한 번만 만든다(같은 객체라 memo된 Link가 건너뛴다). */
const PERSON_CHAINS = PEOPLE.map((_, i) => personChain(i));
const NOAH_CHAINS = noahChains();
const NOAH_WRAP_LINES = Object.fromEntries(PEOPLE.map((p) => [p, noahWrap(p)])) as Record<Person, LinkSpec[][]>;

/**
 * 메인 컴퓨터 로그인 = 안전 모드 링(§3.4, 디자인 PDF p5·p6). 점선 링 위 다섯 이름표(직사각형 — 알렉스 위·오펠리아 오른쪽 위·노아 오른쪽 아래·에바 왼쪽 아래·릴리 왼쪽 위),
 * 가운데 메인 데이터베이스 원통("main database"). 아래 한 줄은 서버 목표 문구(quest).
 * - 승인 전: 짙은 이름표 + 인물색 테두리·이름(위쪽). 중앙에서 이름표 뒤로 당겨진 사슬과, 이름표 아래쪽을 가로로 감은 띠에 묶여 있다.
 *   배지(자물쇠): 입력 차례는 NOW, 나머지는 승인 순서 번호(2~5). 기록 확인 중(pending)이면 이름표가 인물색으로 깜박이고 배지가 "기록 확인 중".
 * - 승인됨: 인물색으로 채워지고 그 사슬이 끊어지며 이름이 가운데로 내려온다. 배지 없음.
 * - 노아 추가 잠금(panel.current 노아·extra 오펠리아): 노아 이름표에서 다른 네 이름표와 중앙 원통으로 초록 사슬이 걸리고(노아가 모두를 묶었다),
 *   노아 오른쪽에 회색 메모(노아 손글씨, '다른 곳'은 겨자색). 중앙은 비활성.
 * - db-ready: 사슬이 모두 풀리고 중앙에 다섯 색 후광(누르면 `onEnter`). p2: 사슬 없이 모든 원이 채워진 채, 중앙은 비활성(회색) + 좌상단 비아 상징.
 * - fx approval-received: 이름표에서 중앙으로 패킷이 날아간다. fx chain-break(awaited): 남은 사슬이 모두 끊어지고 중앙이 빛난 뒤 `onFxDone`.
 */
export function SafeModeRingScreen({ stage, panel, quest, notice, vea = false, veaSpeaking = false, intro = false, introDelayMs = 0, fx = null, onFxDone, onEnter, onPerson, children }: SafeModeRingScreenProps) {
  const uid = useId().replace(/:/g, '');
  const part2 = stage === 'p2';
  const ready = stage === 'db-ready';
  const extra = !part2 && panel.current === 'noah' && panel.extra === 'ophelia';
  // 노아 추가 잠금이 풀리면(extra true → false) 초록 사슬을 바로 지우지 않고 잠시 남겨 끊어지는 연출을 보인다.
  // 같은 렌더에서 바꾼다(effect로 바꾸면 사슬이 한 프레임 사라졌다가 이미 끊어진 채 다시 붙어 전환이 안 보인다).
  const [noahRelease, setNoahRelease] = useState(false);
  const [prevExtra, setPrevExtra] = useState(extra);
  if (prevExtra !== extra) {
    setPrevExtra(extra);
    setNoahRelease(!extra);
  }
  useEffect(() => {
    if (!noahRelease) return;
    const t = window.setTimeout(() => setNoahRelease(false), NOAH_RELEASE_MS);
    return () => window.clearTimeout(t);
  }, [noahRelease]);
  const noahLock = extra || noahRelease;
  const [introOn, setIntroOn] = useState(intro);
  const [breakAll, setBreakAll] = useState(false);
  const [packet, setPacket] = useState<{ id: number; person: Person } | null>(null);
  const doneRef = useRef(onFxDone);
  doneRef.current = onFxDone;

  useEffect(() => {
    if (intro) setIntroOn(true);
  }, [intro]);
  useEffect(() => {
    if (!introOn) return;
    const t = window.setTimeout(() => setIntroOn(false), introDelayMs + FX_MS.ringIntroStep * (PEOPLE.length * 2 + 2) + 700);
    return () => window.clearTimeout(t);
  }, [introOn]); // eslint-disable-line react-hooks/exhaustive-deps
  // 서버 연출.
  useEffect(() => {
    if (!fx) return;
    if (fx.name === 'approval-received' && fx.person) {
      setPacket({ id: fx.id, person: fx.person });
      const t = window.setTimeout(() => {
        setPacket(null);
        doneRef.current?.(fx.id);
      }, FX_MS.packet);
      return () => window.clearTimeout(t);
    }
    if (fx.name === 'chain-break') {
      setBreakAll(true);
      const t = window.setTimeout(() => doneRef.current?.(fx.id), FX_MS.chainBreak);
      return () => window.clearTimeout(t);
    }
  }, [fx?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const glow = ready || breakAll;
  const centerDisabled = part2 || extra;
  const allApproved = PEOPLE.every((p) => panel.approved[p]);
  // 노아 추가 잠금 중: 화면 아무 데나 눌러도 모든 초록 사슬이 왼쪽·오른쪽으로 흔들리고 소리가 난다(2026-11-14). 줄 계산은 앞·뒤 svg에 각각 걸고 소리는 한 번만.
  const ringEl = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!extra || !ringEl.current) return;
    const [back, front] = Array.from(ringEl.current.querySelectorAll<SVGSVGElement>('svg.mm-ring__svg'));
    const offs = [back && attachRopes(back, ringEl.current, { sway: true }), front && attachRopes(front, ringEl.current, { sway: true, silent: true })];
    return () => offs.forEach((off) => off?.());
  }, [extra]);
  // 안전 모드(잠긴 메인 데이터베이스)에서 중앙을 누르면 사슬이 왼쪽·오른쪽으로 흔들리고 소리가 난다(2026-11-14 — 예전 "다섯 팀원의 승인이 필요합니다" 안내 띠 대신. 음성 안내는 서버가 그대로).
  const centerEl = useRef<HTMLButtonElement>(null);
  const locked = !part2 && !extra && !ready && !breakAll;
  useEffect(() => {
    if (!locked || !ringEl.current || !centerEl.current) return;
    const [back, front] = Array.from(ringEl.current.querySelectorAll<SVGSVGElement>('svg.mm-ring__svg'));
    const offs = [back && attachRopes(back, ringEl.current, { sway: true, swayOn: centerEl.current }), front && attachRopes(front, ringEl.current, { sway: true, silent: true, swayOn: centerEl.current })];
    return () => offs.forEach((off) => off?.());
  }, [locked]);
  const onCenter = () => {
    onEnter?.();
  };
  return (
    <section ref={ringEl} className="mm-ring" data-screen="safemode-ring" data-stage={stage} data-extra={extra || undefined} data-intro={introOn || undefined}
      style={introOn && introDelayMs ? ({ '--mm-intro-offset': `${introDelayMs}ms` } as CSSProperties) : undefined}>
      <h1 className="np-sr-only">{part2 ? 'Main Database' : ready ? 'Safe Mode unlocked' : 'Safe Mode'}</h1>
      {/* 뒤: 점선 링, 노아 추가 잠금 중이면 노아↔오펠리아 구간이 짙은 점선으로 흐른다. */}
      <svg className="mm-ring__svg mm-ring__svg--back" viewBox="0 0 1280 720" aria-hidden="true">
        <circle className="mm-ring__track" cx={CX} cy={RING_CY} r={R} />
        {!part2 &&
          PEOPLE.map((p, i) => {
            const { tether, tetherAway } = PERSON_CHAINS[i];
            const lit = !panel.approved[p] && (panel.pending === p || panel.current === p); // 지금 차례인 사람의 사슬만 그 사람 색(main.css)
            return <Chain key={p} id={p} tether fade lit={lit} lines={tether} away={tetherAway} broken={breakAll || ready || Boolean(panel.approved[p])} delay={FX_MS.ringIntroStep * (i * 2 + 1)} />;
          })}
        {/* 노아 추가 잠금: 노아에게서 다른 모든 곳(네 이름표·중앙)으로 초록 사슬이 걸린다. 이름표·원통 뒤로 들어가 끝이 가려진다. */}
        {noahLock && (
          <g className="mm-noah-lock" data-testid="ring-extra-link" data-releasing={noahRelease || undefined}>
            {NOAH_CHAINS.map((c, j) => (
              <g key={c.to} data-noah-chain={c.to}>
                <Chain id="noah" tether lines={c.lines} away={c.away} broken={noahRelease} delay={NOAH_RELEASE_STEP * j} />
              </g>
            ))}
          </g>
        )}
      </svg>
      <ol aria-label="Safe Mode ring" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {PEOPLE.map((p, i) => {
          const { x, y } = nodePos(i);
          const approved = part2 || Boolean(panel.approved[p]);
          const pending = !approved && panel.pending === p;
          const current = !part2 && !approved && !pending && panel.current === p;
          const extraNoah = extra && p === 'noah';
          const tag = pending ? 'checking records' : current ? (extra ? 'extra lock' : 'your turn') : extraNoah ? 'extra lock' : '';
          const badge = pending ? { kind: 'pending', text: 'CHECKING' } : current ? { kind: 'now', text: 'NOW' } : null;
          return (
            <li
              key={p}
              className="mm-node"
              data-person={p}
              data-approved={approved || undefined}
              data-pending={pending || undefined}
              data-current={current || extraNoah || undefined}
              data-tappable={(!part2 && onPerson) ? '' : undefined}
              onClick={!part2 && onPerson ? () => onPerson(p) : undefined}
              style={{ left: centerX(x), top: y, '--fx-person': PERSON_COLOR[p], '--fx-delay': `${FX_MS.ringIntroStep * i * 2}ms` } as CSSProperties}
            >
              <span className="np-sr-only">
                {i + 1}. {PERSON_NAME[p]}
                {approved ? ' — approved' : ''}
                {tag ? ` — ${tag}` : ''}
              </span>
              <span className="mm-node__tag" aria-hidden="true">
                {/* 이름(사슬 밑) + 지금 차례만 쓰는 두 층(사슬 위): 번진 빛(glow)과 또렷한 이름(over).
                    평소엔 이름이 사슬에 가려 있다가, 숨이 차오를 때 사슬 위로 빛나며 드러난다. 투명도만 바꾼다(필터를 다시 그리지 않는다). */}
                {['mm-node__name', 'mm-node__glow', 'mm-node__over'].map((cls) => (
                  <svg key={cls} className={cls} viewBox={`0 0 ${TAG_W} ${TAG_H}`}>
                    <text x={TAG_W / 2} y={TAG_H / 2 + NAME_SIZE * 0.36} fontSize={NAME_SIZE} textAnchor="middle" textLength={NAME_LEN[p] ?? NAME_W} lengthAdjust="spacing">
                      {p.toUpperCase()}
                    </text>
                  </svg>
                ))}
              </span>
              {badge && (
                <span className="mm-badge" data-kind={badge.kind} aria-hidden="true">
                  {badge.kind !== 'pending' && <PadlockIcon size={17} className="mm-badge__lock" />}
                  {badge.text}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <button ref={centerEl} type="button" className="mm-center" aria-label="Main account" data-glow={glow || undefined} disabled={centerDisabled} onClick={onCenter}>
        <span className="mm-center__halo" aria-hidden="true" />
        <DbIcon size={104} />
        <span className="mm-center__label" aria-hidden="true">
          main database
        </span>
      </button>
      {/* 앞: 사슬(이름표·중앙 위에 감긴다). 포인터는 통과한다. */}
      <svg className="mm-ring__svg mm-ring__svg--front" viewBox="0 0 1280 720" aria-hidden="true">
        {!part2 && (
          <>
            <defs>
              {PEOPLE.map((p, i) => {
                const { x, y } = nodePos(i);
                return (
                  <g key={p}>
                    {/* 이름표 테두리보다 조금 밖에서 끊는다 — 사슬이 테두리 위로 넘어가 뒤로 감기는 것처럼. */}
                    <clipPath id={`${uid}-wrap-${p}`}>
                      <rect x={x - TAG_W / 2 - 5} y={y - TAG_H / 2 - 5} width={TAG_W + 10} height={TAG_H + 10} rx={9} />
                    </clipPath>
                  </g>
                );
              })}
              <clipPath id={`${uid}-wrap-center`}>
                <rect x={CX - DB_RX} y={0} width={DB_RX * 2} height={720} />
              </clipPath>
            </defs>
            {PEOPLE.map((p, i) => {
              const { band, bandAway } = PERSON_CHAINS[i];
              // 지금 차례·기록 확인 중인 사람의 띠: 그 사람 색으로 칠한다(main.css, 2026-11-14). 아직 차례가 아닌 사람의 사슬은 원래 회색.
              const lit = !panel.approved[p] && (panel.pending === p || panel.current === p);
              return <Chain key={p} id={p} clip={`${uid}-wrap-${p}`} lit={lit} lines={band} away={bandAway} broken={breakAll || ready || Boolean(panel.approved[p])} delay={FX_MS.ringIntroStep * (i * 2 + 1)} />;
            })}
            <Chain id="center" clip={`${uid}-wrap-center`} lines={CENTER_LINES} away={{ x: 0, y: -1 }} broken={breakAll || ready || allApproved} delay={FX_MS.ringIntroStep * PEOPLE.length * 2} />
            {/* 노아 추가 잠금: 초록 사슬이 다른 네 이름표와 중앙 원통을 감는다(이름표 모양으로 잘라 옆면에서 뒤로 넘어가는 것처럼). */}
            {noahLock && (
              <g className="mm-noah-lock" data-testid="ring-noah-wraps" data-releasing={noahRelease || undefined}>
                {PEOPLE.filter((p) => p !== 'noah').map((p, j) => (
                  <g key={p} data-noah-wrap={p}>
                    <Chain id="noah" tether clip={`${uid}-wrap-${p}`} lines={NOAH_WRAP_LINES[p]} away={{ x: 0, y: 1 }} broken={noahRelease} delay={NOAH_RELEASE_STEP * j} />
                  </g>
                ))}
                <g data-noah-wrap="center">
                  <Chain id="noah" tether clip={`${uid}-wrap-center`} lines={NOAH_CENTER_LINES} away={{ x: 0, y: -1 }} broken={noahRelease} delay={NOAH_RELEASE_STEP * 4} />
                </g>
              </g>
            )}
          </>
        )}
      </svg>
      {packet && (
        <span
          key={packet.id}
          className="mm-packet"
          data-testid="ring-packet"
          style={{ '--fx-person': PERSON_COLOR[packet.person], '--fx-from-x': centerX(nodePos(PEOPLE.indexOf(packet.person)).x), '--fx-from-y': `${nodePos(PEOPLE.indexOf(packet.person)).y}px`, '--fx-dur': `${FX_MS.packet}ms` } as CSSProperties}
        />
      )}
      {extra && (
        // 노아 메모(PDF p6): 노아 오른쪽의 회색 쪽지. 추가 잠금 중에는 중앙 버튼이 비활성이라 따로 막지 않는다.
        <div className="mm-memo" data-testid="ring-notice" role="note" aria-label="Noah's memo">
          {notice ?? (
            <p className="mm-memo__text">
              I moved the information I have
              <br />
              <em>somewhere else</em>.
              <br />
              Don&apos;t bother looking for it.
            </p>
          )}
        </div>
      )}
      {quest && (
        <p className="mm-ring__quest" data-testid="ring-quest">
          {quest}
        </p>
      )}
      {vea && <VeaBadge speaking={veaSpeaking} bottom={16} />}
      {children}
    </section>
  );
}
