import { LOGO_PATH } from './Logo';
import { GlobeInline } from './GlobeMark';
import { BASE_BACK, BASE_FRONT, HANDLE_LOW, HANDLE_TOP } from './leverRigParts';

export interface LeverRigProps {
  /** 손잡이에 링(로고 모양 부품)이 끼워져 있는지. */
  ring?: boolean;
  className?: string;
}

/**
 * 링(3D): 기둥에 수직인 판을 원본 도면과 같은 투영으로 그린다 — 판 위의 점 (u, v)는 화면 (x + u, y + v·flat).
 * flat은 기둥 윗면 타원(가로 반지름 46, 세로 17)에서 잰 납작함. 기둥은 이 높이에서 가운데 x≈208.7, 반지름≈42.
 */
const RING = { x: 208.7, y: 150, flat: 0.37, hole: 42, logo: 0.24, turn: 192, thick: 9 };
/** 기둥 오른쪽 앞에 튀어나온 키(원본 도면의 세로 돌기, 반지름 42→58, 폭 약 24)가 들어가는 링 안쪽 홈. 각도는 판 위 각도(+는 앞쪽). */
const NOTCH = { angle: 6, from: 34, to: 60, width: 28 };
/** 원본 로고(planet-escape.svg)의 행성 중심 — 링 구멍의 중심. */
const LOGO_CENTER = { x: 345, y: 429 };
/** 로고 선을 이만큼 두껍게 칠해 판 모양으로 만든다. 가운데 구멍은 마스크(기둥 굵기 + 키 홈)로 정확히 뚫는다. */
const PLATE_STROKE = 150;
const LOGO_T = `scale(${RING.logo}) rotate(${RING.turn}) translate(${-LOGO_CENTER.x} ${-LOGO_CENTER.y})`;
/** 원본 로고 화살촉 끝(로고 좌표, 행성 중심에서 가장 먼 점 — Chrome getPointAtLength로 잼). 지구 아이콘은 그 바깥 GLOBE_GAP에 선다. */
const ARROW_TIP = { x: 731.4, y: 0.5 };
const GLOBE_GAP = 330;
/** 지구 크기(그림 좌표, 폭 430) — 46이면 설계도에서 거의 안 보였다(2026-11-16). */
const GLOBE_PX = 112;
/** 지구 중심을 판 위 그 점에서 아래로 이만큼(지구 크기 비율). -0.3(위로)이면 링 높이에 떠 보여 내렸다(2026-11-16). */
const GLOBE_DROP = -0.05; // 0.2에서 지구 크기의 1/4만큼 다시 올렸다(2026-11-16)
/** 지구 아이콘이 서는 판 위 점(중심에서 반지름 r, 각도) — 로고 좌표 → 판 좌표(LOGO_T와 같은 변환). */
const GLOBE_START = (() => {
  const dx = ARROW_TIP.x - LOGO_CENTER.x, dy = ARROW_TIP.y - LOGO_CENTER.y, len = Math.hypot(dx, dy), k = (len + GLOBE_GAP) / len;
  const a = (RING.turn * Math.PI) / 180, x = dx * k, y = dy * k;
  return { r: RING.logo * Math.hypot(x, y), angle: Math.atan2(x * Math.sin(a) + y * Math.cos(a), x * Math.cos(a) - y * Math.sin(a)) };
})();
/** 화살촉 앞의 지구(링은 돌지 않는다, 2026-11-15): 판 위 그 점을 화면에 투영한 자리에 똑바로 선다. */
function OrbitGlobe() {
  const { r, angle } = GLOBE_START;
  return (
    <g transform={`translate(${(RING.x + r * Math.cos(angle)).toFixed(1)} ${(RING.y + r * RING.flat * Math.sin(angle) + GLOBE_PX * GLOBE_DROP).toFixed(1)})`} color="#429eff">
      <GlobeInline size={GLOBE_PX} />
    </g>
  );
}

/** 판 한 장(dy만큼 아래로). top이면 윗면(밝은 면 + 새긴 로고 선 + 구멍 둘레 홈), 아니면 옆면 색. */
function PlateLayer({ dy, top }: { dy: number; top?: boolean }) {
  // 꽂힌 링은 에바 파랑(2026-11-15) — 윗면 밝은 파랑, 옆면 짙은 파랑.
  const color = top ? '#7dbaff' : '#2363a8';
  return (
    <g transform={`translate(${RING.x} ${RING.y + dy}) scale(1 ${RING.flat})`}>
      <g mask="url(#lever-ring-hole)">
        <g transform={LOGO_T}>
          <path d={LOGO_PATH} fill={color} stroke={color} strokeWidth={PLATE_STROKE} strokeLinejoin="round" />
          {top && <path d={LOGO_PATH} fill="#429eff" />}
        </g>
        {top && <circle r={RING.hole + 9} fill="none" stroke="#3a8ae6" strokeWidth={2.2} />}
      </g>
    </g>
  );
}

/** 링 판 전체: 옆면(두께)을 아래부터 쌓고 윗면을 얹는다. */
function RingPlate({ clip }: { clip?: string }) {
  return (
    <g clipPath={clip}>
      {Array.from({ length: RING.thick }, (_, i) => (
        <PlateLayer key={i} dy={RING.thick - i} />
      ))}
      <PlateLayer dy={0} top />
    </g>
  );
}

/**
 * 최종 제어 레버 그림(디자이너 원본 레버 도면, 에바 『탈출』 설계). ring이면 기둥에 링이 끼워진 모습:
 * 링 판의 뒤쪽 반은 기둥 뒤에, 앞쪽 반(구멍 중심선 아래)은 기둥 앞에 그려 기둥이 구멍을, 기둥의 키가 링 안쪽 홈을 지나가 보인다.
 */
export function LeverRig({ ring = false, className }: LeverRigProps) {
  return (
    <svg className={className} data-testid="lever-rig" data-ring={ring} viewBox="0 0 430.68 735.5" role="img" aria-label={ring ? 'Final control lever with the ring fitted' : 'Final control lever'}>
      <defs>
        {/* 링 앞쪽 반(구멍 중심선 아래): 기둥 앞에 다시 그린다. */}
        <clipPath id="lever-rig-front" clipPathUnits="userSpaceOnUse">
          <rect x="0" y={RING.y} width="430.68" height="160" />
        </clipPath>
        {/* 판 좌표의 구멍: 기둥 굵기의 원 + 키가 지나가는 홈. */}
        <mask id="lever-ring-hole" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" x="-400" y="-400" width="800" height="800">
          <rect x="-400" y="-400" width="800" height="800" fill="#fff" />
          <circle r={RING.hole} fill="#000" />
          <rect x={NOTCH.from} y={-NOTCH.width / 2} width={NOTCH.to - NOTCH.from} height={NOTCH.width} fill="#000" transform={`rotate(${NOTCH.angle})`} />
        </mask>
      </defs>
      <g dangerouslySetInnerHTML={{ __html: BASE_BACK }} />
      <g dangerouslySetInnerHTML={{ __html: HANDLE_LOW }} />
      <g dangerouslySetInnerHTML={{ __html: BASE_FRONT }} />
      {ring && <RingPlate />}
      {ring && <OrbitGlobe />}
      <g dangerouslySetInnerHTML={{ __html: HANDLE_TOP }} />
      {ring && <RingPlate clip="url(#lever-rig-front)" />}
      {ring && <g clipPath="url(#lever-rig-front)"><OrbitGlobe /></g>}
    </svg>
  );
}
