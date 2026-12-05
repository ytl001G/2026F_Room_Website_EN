import { useEffect, useId, useRef } from 'react';

export interface VeaBadgeProps {
  /** 비아가 말하는 중(2부 ui.lock): 곡선 파장이 출렁인다. */
  speaking?: boolean;
  /** 옛 배치(우하단)의 아래 거리. 지금은 좌상단에 고정이라 쓰지 않는다(호출부 호환용). */
  bottom?: number;
  /** 원 안 글씨(기본 V). LOVE 장면의 변형에서 V → VEA → EVA로 바뀐다(글자가 자리를 옮기며, 여러 글자면 원 안에 들어가게 줄어든다). */
  word?: string;
}

/** 원 둘레를 도는 곡선 파장 겹 수와 겹마다의 반지름·물결 수·속도. 안쪽 겹일수록 진하다. */
const LAYERS = [
  { r: 33, lobes: 5, speed: 1.3, amp: 6, op: 0.95 },
  { r: 40, lobes: 7, speed: -1.0, amp: 8, op: 0.65 },
  { r: 47, lobes: 4, speed: 0.8, amp: 10, op: 0.42 },
];
const STEPS = 96;
/** 말하는 동안의 출렁임 세기 배율·속도 배율(말하지 않을 때는 1). */
const SPEAK_GAIN = 1.9;
const SPEAK_SPEED = 2;
/** 말하지 않을 때의 출렁임 세기. */
const IDLE = 0.15;

/** 반지름이 각도에 따라 출렁이는 닫힌 곡선(부드럽게 — 사인 두 개를 겹친다). level 0이면 거의 둥근 원. */
function wavePath(r: number, lobes: number, amp: number, phase: number, level: number) {
  let d = '';
  for (let i = 0; i <= STEPS; i++) {
    const a = (i / STEPS) * Math.PI * 2;
    const w = Math.sin(a * lobes + phase) * 0.7 + Math.sin(a * (lobes + 2) - phase * 1.7) * 0.3;
    const rr = r + w * amp * level;
    d += `${i ? 'L' : 'M'}${(Math.cos(a) * rr).toFixed(2)} ${(Math.sin(a) * rr).toFixed(2)}`;
  }
  return d + 'Z';
}

/**
 * 비아 상징(2부): 화면 좌상단의 주황 테두리 원(안은 거의 비어 있음) 안 주황 V(LOVE 장면의 V와 같은 글씨). 비아가 말하는 동안 원을 감싼 곡선 파장 세 겹이 출렁인다(시리처럼).
 * 가운데로 갈수록 진한 주황(원 안·안쪽 파장), 바깥으로 갈수록 옅어진다. 말하지 않을 때는 파장이 잔잔히 원에 붙어 있다.
 * 실제 음량은 방 스피커에서 나므로 출렁임은 연출용(말소리처럼 세기가 오르내린다).
 */
export function VeaBadge({ speaking = false, word }: VeaBadgeProps) {
  const id = useId().replace(/:/g, '');
  const paths = useRef<(SVGPathElement | null)[]>([]);
  const level = useRef(speaking ? 1 : IDLE);
  useEffect(() => {
    // 테스트(가짜 타이머)에서는 그리지 않는다. 쉬는 중에는 잔잔해지면 멈춘다(프레임을 계속 돌리지 않는다).
    if (import.meta.env.MODE === 'test') return;
    let raf = 0;
    const start = performance.now();
    let last = start;
    const frame = (now: number) => {
      // 초당 30번만 그린다(화면 여러 대가 동시에 돌린다). 세기 보간은 지난 시간에 맞춰 60fps 때와 같은 빠르기로.
      if (now - last < 33) { raf = requestAnimationFrame(frame); return; }
      const dt = now - last;
      last = now;
      const t = (now - start) / 1000;
      // 말하는 동안은 음절처럼 세기가 오르내리고, 멈추면 잔잔해진다.
      // 2026-11-14: 말할 때는 파장이 훨씬 크고(세기 최대 1.9배) 빠르게(2배) 출렁인다.
      const target = speaking ? SPEAK_GAIN * (0.7 + 0.3 * Math.abs(Math.sin(t * 7.4) * Math.sin(t * 3.1 + 1))) : IDLE;
      level.current += (target - level.current) * (1 - 0.88 ** (dt / 16.7));
      LAYERS.forEach((l, i) => paths.current[i]?.setAttribute('d', wavePath(l.r, l.lobes, l.amp, t * l.speed * (speaking ? SPEAK_SPEED : 1) * 2.4, level.current)));
      if (speaking || Math.abs(level.current - IDLE) > 0.005) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [speaking]);
  return (
    <span className="vea-orb" data-testid="vea-badge" data-speaking={speaking} aria-hidden="true">
      <svg viewBox="-62 -62 124 124">
        <defs>
          {/* 가운데 진한 주황 → 바깥 옅은 주황 */}
          <radialGradient id={`${id}g`} cx="0" cy="0" r="58" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#ff6a00" stopOpacity="1" />
            <stop offset="0.5" stopColor="#ff8a00" stopOpacity="0.85" />
            <stop offset="0.8" stopColor="#ffb347" stopOpacity="0.35" />
            <stop offset="1" stopColor="#ffd08a" stopOpacity="0" />
          </radialGradient>
        </defs>
        {LAYERS.slice().reverse().map((l, ri) => {
          const i = LAYERS.length - 1 - ri;
          return (
            <path
              key={i}
              ref={(el) => {
                paths.current[i] = el;
              }}
              className="vea-orb__wave"
              d={wavePath(l.r, l.lobes, l.amp, 0, IDLE)}
              fill={`url(#${id}g)`}
              fillOpacity={l.op * 0.35}
              stroke={`url(#${id}g)`}
              strokeOpacity={l.op}
            />
          );
        })}
        {/* 원 안은 거의 비어 있고(어두운 바탕) 주황 V만 — ALONE→LOVE 장면의 주황 V와 같은 글씨(--np-font 900) */}
        <circle className="vea-orb__core" r="27" />
        {word === undefined ? (
          <text className="vea-orb__v" x="0" y="1.5" textAnchor="middle" dominantBaseline="central">V</text>
        ) : (
          <g className="vea-orb__word" style={{ transform: `scale(${word.length > 1 ? 0.5 : 1})` }}>
            {(['V', 'E', 'A'] as const).map((ch) => {
              const at = word.indexOf(ch);
              return (
                <text key={ch} className="vea-orb__v" x="0" y="1.5" textAnchor="middle" dominantBaseline="central"
                  style={{ transform: `translateX(${at < 0 ? 0 : (at - (word.length - 1) / 2) * 30}px)`, opacity: at < 0 ? 0 : 1 }}>{ch}</text>
              );
            })}
          </g>
        )}
      </svg>
    </span>
  );
}
