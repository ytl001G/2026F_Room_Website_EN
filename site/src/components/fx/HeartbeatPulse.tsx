import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { FX_MS } from './timing';

export interface HeartbeatPulseProps {
  /** 기본 박자 간격(ms). */
  intervalMs?: number;
  /** true가 되면 박자가 점점 느려지다가 `slowTotalMs` 뒤 멈춘다(fx heartbeat-slow). */
  slowing?: boolean;
  slowTotalMs?: number;
  /** 바로 멈춤. */
  stopped?: boolean;
  /** 펄스 색(가장자리 비네트). */
  color?: string;
  onStopped?: () => void;
}

/**
 * 심장박동 펄스: 화면 가장자리가 박자에 맞춰 희미하게 밝아졌다 어두워진다. 클라이언트 타이머로 뛰며 BGM과 엄밀히 맞추지 않는다.
 * `slowing`이 켜지면 박자 간격이 점점 길어지다가(느려지는 심장 소리에 맞춰) 멈추고 `onStopped`.
 */
export function HeartbeatPulse({ intervalMs = FX_MS.heartbeat, slowing = false, slowTotalMs = FX_MS.heartbeatSlowTotal, stopped = false, color, onStopped }: HeartbeatPulseProps) {
  const [beat, setBeat] = useState(0);
  const [gap, setGap] = useState(intervalMs);
  const [ended, setEnded] = useState(false);
  const slowStart = useRef<number | null>(null);
  const stoppedCb = useRef(onStopped);
  stoppedCb.current = onStopped;

  useEffect(() => {
    if (!slowing) {
      slowStart.current = null;
      setGap(intervalMs);
      setEnded(false);
    } else if (slowStart.current === null) slowStart.current = Date.now();
  }, [slowing, intervalMs]);

  useEffect(() => {
    if (stopped || ended) return;
    const t = window.setTimeout(() => {
      if (slowing && slowStart.current !== null) {
        const p = Math.min(1, (Date.now() - slowStart.current) / slowTotalMs);
        if (p >= 1) {
          setEnded(true);
          stoppedCb.current?.();
          return;
        }
        // 0 → 1로 가며 간격이 기본의 약 3.5배까지 늘어난다.
        setGap(intervalMs * (1 + 2.5 * p * p));
      }
      setBeat((b) => b + 1);
    }, gap);
    return () => window.clearTimeout(t);
  }, [beat, gap, slowing, stopped, ended, intervalMs, slowTotalMs]);

  const off = stopped || ended;
  return (
    <div
      key={beat}
      className="fx-heartbeat"
      data-testid="fx-heartbeat"
      data-stopped={off || undefined}
      data-slowing={slowing || undefined}
      style={{ '--fx-beat': `${Math.min(gap, 1400)}ms`, animationIterationCount: 1, ...(color ? { '--fx-pulse-color': color } : {}) } as CSSProperties}
      aria-hidden="true"
    />
  );
}
