import { useEffect, useRef, type CSSProperties } from 'react';

export type WaveKind = 'voice' | 'brain' | 'ecg';

const W = 600;
const H = 100;

/** 심전도 한 박자(0~1 구간)의 높이: P파·QRS·T파. */
function ecgShape(x: number) {
  const g = (c: number, w: number, a: number) => a * Math.exp(-((x - c) ** 2) / (2 * w * w));
  return g(0.18, 0.025, 0.12) - g(0.36, 0.008, 0.18) + g(0.4, 0.012, 1) - g(0.44, 0.01, 0.3) + g(0.68, 0.05, 0.25);
}

function wavePath(kind: WaveKind, t: number, amplitude: number, flat: boolean, beatMs: number) {
  const n = 120;
  const mid = H / 2;
  const pts: string[] = [];
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * W;
    let y = 0;
    if (!flat) {
      const u = i / n;
      if (kind === 'voice') {
        const env = 0.45 + 0.55 * Math.abs(Math.sin(t / 380 + u * 3.1)) * Math.abs(Math.sin(t / 900 + u * 1.7));
        y = Math.sin(u * 38 + t / 70) * env * 0.8 + Math.sin(u * 91 + t / 45) * env * 0.25;
      } else if (kind === 'brain') {
        y = Math.sin(u * 22 + t / 160) * 0.5 + Math.sin(u * 57 - t / 95) * 0.3 + Math.sin(u * 131 + t / 41) * 0.2 * (0.6 + 0.4 * Math.sin(t / 300));
      } else {
        // ecg: 박자 간격(beatMs)으로 오른쪽에서 왼쪽으로 흐른다. 화면 폭 = 박자 2.5개.
        const phase = (u * 2.5 + t / beatMs) % 1;
        y = ecgShape(phase) * 1.6 - 0.2;
      }
    }
    pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${(mid - y * amplitude * (H * 0.45)).toFixed(1)}`);
  }
  return pts.join(' ');
}

export interface WaveformProps {
  /** voice: 음성 재생 / brain: 뇌파 / ecg: 심장 파형. */
  kind?: WaveKind;
  /** 0~1 진폭. */
  amplitude?: number;
  /** 평평한 일직선(뇌파 flatline, 정지). */
  flat?: boolean;
  /** false면 그 자리에서 멈춘다. */
  playing?: boolean;
  /** ecg 박자 간격. */
  beatMs?: number;
  className?: string;
  style?: CSSProperties;
  label?: string;
}

/** 파형(음성·뇌파·심장). 색은 currentColor — 감싼 요소의 color로 정한다. */
export function Waveform({ kind = 'voice', amplitude = 1, flat = false, playing = true, beatMs = 1000, className, style, label }: WaveformProps) {
  const running = playing && !flat;
  const path = useRef<SVGPathElement>(null);
  // 프레임마다 React를 다시 그리지 않고 path의 d만 바꾼다(초당 30번). 멈추면 마지막 모양(t)에서 그대로 선다.
  const t = useRef(0);
  const shape = useRef({ kind, amplitude, flat, beatMs });
  shape.current = { kind, amplitude, flat, beatMs };
  useEffect(() => {
    if (!running) return;
    let id = 0;
    let alive = true;
    let last = -Infinity;
    const start = performance.now() - t.current;
    const raf = typeof window.requestAnimationFrame === 'function';
    const loop = () => {
      if (!alive) return;
      const now = performance.now();
      if (now - last >= 33) {
        last = now;
        t.current = now - start;
        const o = shape.current;
        path.current?.setAttribute('d', wavePath(o.kind, t.current, o.amplitude, o.flat, o.beatMs));
      }
      id = raf ? window.requestAnimationFrame(loop) : window.setTimeout(loop, 33);
    };
    loop();
    return () => {
      alive = false;
      if (raf) window.cancelAnimationFrame(id);
      else window.clearTimeout(id);
    };
  }, [running]);
  return (
    <svg className={`fx-wave ${className ?? ''}`} style={style} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={label ?? kind} data-kind={kind} data-flat={flat || undefined}>
      <path ref={path} d={wavePath(kind, t.current, amplitude, flat, beatMs)} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** 진행 막대. value(0~1)가 없으면 계속 흐르는 막대. */
export function ProgressBar({ value, label = 'Progress' }: { value?: number; label?: string }) {
  const indeterminate = value === undefined;
  return (
    <div className="fx-progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={indeterminate ? undefined : Math.round(value * 100)} data-indeterminate={indeterminate || undefined}>
      <div className="fx-progress__bar" style={{ width: `${Math.round((value ?? 0) * 100)}%` }} />
    </div>
  );
}
