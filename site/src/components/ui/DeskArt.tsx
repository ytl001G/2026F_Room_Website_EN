import { useId, type ReactNode } from 'react';
import type { Person } from '../../game/types';
import { Logo } from './Logo';
import { OrbitLogo } from './OrbitLogo';

/** 바탕화면·로그인에 쓰는 인물 영문 이름(큰 Didone 이름·"승인 코드 입력: ALEX"). */
export const PERSON_LATIN: Record<DeskPerson, string> = { alex: 'Alex', ophelia: 'Ophelia', noah: 'Noah', eva: 'Eva', lily: 'Lily', main: 'Main' };

/** 바탕화면의 주인: 다섯 인물 + 메인 컴퓨터의 메인 데이터베이스(인물색 없이 흰색). */
export type DeskPerson = Person | 'main';

/**
 * 장식 좌표계: tablet.pdf 한 장(1280×1024)을 높이 720으로 줄인 것. 논리 화면은 높이 720·폭 960~1560으로 바뀌므로
 * 점마다 기준을 둔다 — l: 왼쪽에 붙음, r: 오른쪽에 붙음, c: 가운데 기준. 기준이 다른 두 점 사이는 수평·수직 선으로만 이어서
 * 화면이 넓어지면 그 선만 늘어난다(사선의 각도는 그대로).
 */
const REF_W = 1280;
const S = 720 / 1024;
type Anchor = 'l' | 'c' | 'r';
type Pt = [number, number, Anchor?];

const mapX = (x: number, a: Anchor, w: number) => (a === 'l' ? x * S : a === 'r' ? w - (REF_W - x) * S : w / 2 + (x - REF_W / 2) * S);
const mapP = ([x, y, a = 'l']: Pt, w: number) => `${mapX(x, a, w).toFixed(1)},${(y * S).toFixed(1)}`;
const line = (pts: Pt[], w: number, close = false) => `M${pts.map((p) => mapP(p, w)).join(' L')}${close ? ' Z' : ''}`;
const dot = (p: Pt, r: number, w: number, key?: string | number) => {
  const [x, y, a = 'l'] = p;
  return <circle key={key} cx={mapX(x, a, w)} cy={y * S} r={r * S} />;
};

/** 평평한 위·아래 변의 정육각형(중심·반지름). */
const hex = (cx: number, cy: number, r: number, a: Anchor): Pt[] => {
  const h = (r * Math.sqrt(3)) / 2;
  return [[cx + r, cy, a], [cx + r / 2, cy + h, a], [cx - r / 2, cy + h, a], [cx - r, cy, a], [cx - r / 2, cy - h, a], [cx + r / 2, cy - h, a]];
};

/** 세로로 흐르는 물결선(노아). */
const wave = (base: number, amp: number, period: number, phase: number, w: number) => {
  const pts: string[] = [];
  for (let y = -40; y <= 1064; y += 8) pts.push(mapP([base + amp * Math.sin(((y + phase) / period) * Math.PI * 2), y, 'r'], w));
  return `M${pts.join(' L')}`;
};

/** 꼭짓점이 들쭉날쭉한 별(에바의 오른쪽 아래 터지는 별). */
const burst = (cx: number, cy: number, tips: [number, number][], inner: number, a: Anchor): Pt[] => {
  const out: Pt[] = [];
  tips.forEach(([deg, r], i) => {
    const t = (deg * Math.PI) / 180;
    out.push([cx + r * Math.cos(t), cy + r * Math.sin(t), a]);
    const next = tips[(i + 1) % tips.length][0];
    const mid = (((deg + (next < deg ? next + 360 : next)) / 2) * Math.PI) / 180;
    out.push([cx + inner * Math.cos(mid), cy + inner * Math.sin(mid), a]);
  });
  return out;
};

function alexArt(w: number) {
  return (
    <>
      <path className="desk-art__solid" d={line([[0, 0], [499, 0], [499, 13], [432, 32], [235, 32], [210, 65], [0, 65]], w, true)} />
      <path className="desk-art__line" d={line([[28, 310], [28, 910]], w)} />
      <path
        className="desk-art__line"
        d={line([[218, 64], [306, 64], [419, 177], [596, 177, 'c'], [790, 370, 'c'], [790, 390, 'c'], [903, 503, 'c'], [903, 512, 'c'], [1160, 512, 'r'], [1246, 598, 'r'], [1246, 910, 'r']], w)}
      />
      <path className="desk-art__solid" d={line([[625, 213, 'c'], [631, 207, 'c'], [674, 250, 'c'], [668, 256, 'c']], w, true)} />
      <path className="desk-art__solid" d={line([[1234, 672, 'r'], [1246, 660, 'r'], [1246, 832, 'r'], [1234, 820, 'r']], w, true)} />
      <g className="desk-art__dots">
        {dot([28, 910], 6, w)}
        {dot([1246, 910, 'r'], 6, w)}
      </g>
    </>
  );
}

function opheliaArt(w: number) {
  const r = 50;
  const cells: [number, number, Anchor][] = [
    [690, 82, 'c'], [765, 125, 'c'], [690, 168, 'c'],
    [922, 220, 'r'], [847, 263, 'r'], [922, 306, 'r'], [1010, 320, 'r'], [935, 363, 'r'], [1010, 407, 'r'],
    [1205, 220, 'r'], [1130, 263, 'r'],
    [285, 604, 'l'], [360, 648, 'l'], [285, 691, 'l'],
  ];
  return (
    <>
      {cells.map(([x, y, a], i) => (
        <path key={i} className="desk-art__line" d={line(hex(x, y, r, a), w, true)} />
      ))}
      <path className="desk-art__line" d={line(hex(170, 860, 200, 'l'), w, true)} />
      <path className="desk-art__solid" d={line([[1072, 0, 'r'], [1040, 30, 'r'], [1077, 170, 'r'], [1215, 207, 'r'], [1300, 125, 'r'], [1300, 0, 'r']], w, true)} />
      <path className="desk-art__line desk-art__line--bg" d={line([[1055, 32, 'r'], [1088, 158, 'r']], w)} />
      <g className="desk-art__dots">
        {dot([1060, 320, 'r'], 6, w)}
        {dot([70, 688], 6, w)}
      </g>
      <g className="desk-art__dots desk-art__dots--bg">{dot([1088, 158, 'r'], 6, w)}</g>
    </>
  );
}

function noahArt(w: number) {
  const bases = [1026, 1092, 1138, 1170, 1194, 1210, 1222];
  return (
    <>
      <circle className="desk-art__solid" cx={0} cy={0} r={348 * S} />
      {bases.map((b) => (
        <path key={b} className="desk-art__line" d={wave(b, 22, 330, 20, w)} />
      ))}
    </>
  );
}

function evaArt(w: number) {
  // 손으로 그린 별(꼭짓점 다섯, 살짝 비뚤게).
  const star: Pt[] = [[131, 265], [168, 304], [222, 285], [198, 337], [235, 392], [176, 372], [160, 418], [140, 365], [95, 356], [131, 324]];
  return (
    <>
      <path className="desk-art__line" d={`${line(star, w)} Z`} strokeLinejoin="round" />
      <path
        className="desk-art__line"
        d={`M${mapP([-10, 282], w)} C${mapP([70, 258], w)} ${mapP([160, 268], w)} ${mapP([212, 322], w)} C${mapP([262, 372], w)} ${mapP([276, 452], w)} ${mapP([300, 560], w)} C${mapP([330, 690], w)} ${mapP([468, 792], w)} ${mapP([505, 892], w)} C${mapP([522, 942], w)} ${mapP([530, 992], w)} ${mapP([532, 1060], w)}`}
      />
      <path
        className="desk-art__line"
        d={`M${mapP([1070, -6, 'r'], w)} C${mapP([1062, 56, 'r'], w)} ${mapP([1120, 96, 'r'], w)} ${mapP([1190, 110, 'r'], w)} S${mapP([1268, 124, 'r'], w)} ${mapP([1300, 128, 'r'], w)}`}
      />
      <circle className="desk-art__line" cx={mapX(1131, 'r', w)} cy={104 * S} r={17 * S} />
      <g className="desk-art__dots">{dot([1101, 86, 'r'], 6, w)}</g>
      <path
        className="desk-art__solid"
        d={line(burst(1180, 1000, [[-98, 330], [-62, 260], [-30, 300], [0, 250], [40, 280], [140, 280], [174, 320], [-164, 290], [-130, 250]], 118, 'r'), w, true)}
      />
    </>
  );
}

function lilyArt(w: number) {
  return (
    <>
      <path className="desk-art__solid" d={line([[123, 0], [282, 0], [282, 75], [123, 168]], w, true)} />
      <path className="desk-art__line" d={line([[170, 150], [405, 58], [440, 135], [300, 325], [170, 330]], w, true)} />
      <path className="desk-art__line" d={line([[57, 260], [300, 275], [262, 578], [42, 393]], w, true)} />
      <path className="desk-art__line" d={line([[1052, 96, 'r'], [1186, 44, 'r'], [1244, 160, 'r'], [1128, 236, 'r']], w, true)} />
      <path className="desk-art__solid" d={line([[1240, 748, 'r'], [1300, 790, 'r'], [1300, 1060, 'r'], [990, 1060, 'r']], w, true)} />
    </>
  );
}

/** 메인 데이터베이스: 왼쪽 위 각진 띠, 오른쪽 위 궤도 원, 오른쪽 아래 꽉 찬 각진 조각. */
function mainArt(w: number) {
  return (
    <>
      <path className="desk-art__solid" d={line([[0, 0], [360, 0], [360, 44], [292, 100], [0, 100]], w, true)} />
      <path className="desk-art__line" d={line([[292, 100], [292, 250], [140, 250]], w)} />
      <path className="desk-art__line" d={line([[1010, 150, 'r'], [1130, 150, 'r'], [1190, 210, 'r'], [1190, 330, 'r']], w)} />
      {dot([1190, 330, 'r'], 6, w)}
      <path className="desk-art__solid" d={line([[1300, 800, 'r'], [1300, 1060, 'r'], [1010, 1060, 'r'], [1010, 990, 'r'], [1090, 920, 'r'], [1200, 920, 'r'], [1200, 800, 'r']], w, true)} />
    </>
  );
}

const ART: Record<DeskPerson, (w: number) => ReactNode> = { alex: alexArt, ophelia: opheliaArt, noah: noahArt, eva: evaArt, lily: lilyArt, main: mainArt };

/**
 * 인물별 바탕화면 장식(tablet.pdf p2·p4·p6·p8·p10): 알렉스 회로선·각진 조각 / 오펠리아 벌집 육각형·꽉 찬 육각 모서리 /
 * 노아 꽉 찬 사분원·오른쪽 물결선 / 에바 별·궤도 낙서·터지는 별 / 릴리 각진 다각형. 색은 CSS(--desk-ink).
 * `width`는 논리 화면 폭(px). 장식은 화면 가장자리에 붙어 있고 화면이 넓어지면 가운데 수평선만 늘어난다.
 */
export function DeskArt({ person, width }: { person: DeskPerson; width: number }) {
  return (
    <svg className="desk-art" data-person={person} viewBox={`0 0 ${width} 720`} width={width} height={720} aria-hidden="true" focusable="false">
      {ART[person](width)}
    </svg>
  );
}

/** 바탕화면 파일 아이콘 종류. */
export type FileIconKind = 'document' | 'messenger' | 'memo' | 'cube' | 'device' | 'project' | 'planet' | 'lock' | 'unlock' | 'folder';

/** 아이콘 겉모양(속을 채운 윤곽) — 빛이 아이콘 안쪽으로 번지지 않게 가린다. */
const ICON_BODY: Record<Exclude<FileIconKind, 'project' | 'planet'>, string> = {
  document: 'M18 5h20l13 13v37a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4z',
  messenger: 'M14 8h36a6 6 0 0 1 6 6v24a6 6 0 0 1-6 6H32L19 56V44h-5a6 6 0 0 1-6-6V14a6 6 0 0 1 6-6z',
  memo: 'M18 11h28a6 6 0 0 1 6 6v36a6 6 0 0 1-6 6H18a6 6 0 0 1-6-6V17a6 6 0 0 1 6-6z',
  cube: 'M32 5 55 18v28L32 59 9 46V18z',
  device: 'M12 8h40a4 4 0 0 1 4 4v40a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4V12a4 4 0 0 1 4-4z',
  lock: 'M21 28v-7a11 11 0 0 1 22 0v7h3a5 5 0 0 1 5 5v19a5 5 0 0 1-5 5H18a5 5 0 0 1-5-5V33a5 5 0 0 1 5-5z',
  unlock: 'M18 28h28a5 5 0 0 1 5 5v19a5 5 0 0 1-5 5H18a5 5 0 0 1-5-5V33a5 5 0 0 1 5-5z',
  folder: 'M7 17a5 5 0 0 1 5-5h13l6 7h21a5 5 0 0 1 5 5v24a5 5 0 0 1-5 5H12a5 5 0 0 1-5-5z',
};

/**
 * 파일 아이콘(검정 굵은 선, 64×64). tablet.pdf의 문서·메모·큐브 아이콘을 따른다. project는 『행성·탈출』 로고.
 * `.file-icon__glow`는 안 읽은 항목의 하얀 네온 빛(평소엔 숨김, desk.css) — 겉모양 바깥에만 보인다.
 */
export function FileIcon({ kind }: { kind: FileIconKind }) {
  const uid = useId();
  if (kind === 'project') return <Logo className="file-icon file-icon--logo" title="" />;
  // 뇌파 전송이 끝난 뒤 에바의 『탈출』 설계 아이콘: 3D로 도는 로고 + 화살이 가리키는 지구(2026-11-14).
  if (kind === 'planet') return <OrbitLogo className="file-icon file-icon--planet" title="" globe />;
  const shapes = (
    <>
        {kind === 'document' && (
          <>
            <path d="M18 5h20l13 13v37a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4z" />
            <path d="M37 5v10a4 4 0 0 0 4 4h10" />
            <path d="M23 30h18M23 39h9M23 48h18" />
          </>
        )}
        {kind === 'messenger' && (
          <>
            <path d="M14 8h36a6 6 0 0 1 6 6v24a6 6 0 0 1-6 6H32L19 56V44h-5a6 6 0 0 1-6-6V14a6 6 0 0 1 6-6z" />
            <path d="M20 20h24M20 31h13" />
          </>
        )}
        {kind === 'memo' && (
          <>
            <path d="M20 11h-2a6 6 0 0 0-6 6v36a6 6 0 0 0 6 6h28a6 6 0 0 0 6-6V17a6 6 0 0 0-6-6H31" />
            <path d="M26 4v14" />
            <path d="M22 29h7M22 38h19M22 47h11" />
          </>
        )}
        {kind === 'cube' && (
          <>
            <path d="M32 5 55 18v28L32 59 9 46V18z" />
            <path d="M9 18l23 13 23-13M32 31v28" />
          </>
        )}
        {kind === 'device' && (
          <>
            <path d="M8 21V12a4 4 0 0 1 4-4h9M43 8h9a4 4 0 0 1 4 4v9M56 43v9a4 4 0 0 1-4 4h-9M21 56h-9a4 4 0 0 1-4-4v-9" />
            <path d="M16 33h8l4-9 7 18 4-9h9" />
          </>
        )}
        {kind === 'lock' && (
          <>
            <path d="M21 28v-7a11 11 0 0 1 22 0v7" />
            <rect x="13" y="28" width="38" height="29" rx="5" />
            <path d="M32 39v8" />
          </>
        )}
        {kind === 'unlock' && (
          <>
            <path d="M21 28v-7a11 11 0 0 1 21.4-3.6" />
            <rect x="13" y="28" width="38" height="29" rx="5" />
            <path d="M32 39v8" />
          </>
        )}
        {kind === 'folder' && <path d="M7 17a5 5 0 0 1 5-5h13l6 7h21a5 5 0 0 1 5 5v24a5 5 0 0 1-5 5H12a5 5 0 0 1-5-5z" />}
    </>
  );
  return (
    <svg className="file-icon" viewBox="0 0 64 64" aria-hidden="true" data-icon={kind}>
      <defs>
        <filter id={`${uid}f`} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="2.2" result="a" />
          <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="b" />
            <feMergeNode in="a" />
            <feMergeNode in="a" />
          </feMerge>
        </filter>
        <mask id={`${uid}m`} maskUnits="userSpaceOnUse" x="-40" y="-40" width="144" height="144">
          <rect x="-40" y="-40" width="144" height="144" fill="#fff" />
          <path d={ICON_BODY[kind]} fill="#000" />
        </mask>
      </defs>
      <g className="file-icon__glow" mask={`url(#${uid}m)`}>
        <g filter={`url(#${uid}f)`} fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
          {shapes}
        </g>
      </g>
      <g fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        {shapes}
      </g>
    </svg>
  );
}
