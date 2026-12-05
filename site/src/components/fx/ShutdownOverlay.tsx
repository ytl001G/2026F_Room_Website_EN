import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { FX_MS } from './timing';

/** 탈출 엔딩 시스템 종료 로그 — 대본의 시스템 안내 문장(lines.md 17-05·17-07·17-11·17-13)을 그대로 쓴다. 머리줄은 17-01. */
export const SHUTDOWN_LINES = [
  '> Preparing to detach the escape pod.',
  '> Checking propulsion fuel.',
  '> No fuel detected.',
  "> Switching to Project Noah's Ark.",
  '> Starting shipwide power shutdown.',
  '> Shutting down the oxygen supply. Oxygen levels on board are dropping.',
];

/**
 * 탈출 엔딩 셧다운(fx shutdown, awaited): "탈출 절차를 시작합니다." 아래로 종료 로그가 한 줄씩 출력되고, 줄마다 화면이 한 단계씩 어두워지다
 * 완전히 검게 된 뒤 `onDone`. 그 뒤 서버가 모든 기기를 암전(idle blackout) state로 바꾼다.
 */
export function ShutdownOverlay({ onDone, lineMs = FX_MS.shutdownLine, lines = SHUTDOWN_LINES }: { onDone?: () => void; lineMs?: number; lines?: string[] }) {
  const [shown, setShown] = useState(0);
  const [black, setBlack] = useState(false);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    if (shown < lines.length) {
      const t = window.setTimeout(() => setShown((n) => n + 1), lineMs);
      return () => window.clearTimeout(t);
    }
    const t1 = window.setTimeout(() => setBlack(true), lineMs);
    const t2 = window.setTimeout(() => doneRef.current?.(), lineMs * 2);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [shown, lines.length, lineMs]);
  const dim = Math.min(0.92, (shown / lines.length) * 0.92);
  return (
    <div className="fx-shutdown" data-testid="fx-shutdown" data-black={black || undefined} style={{ '--fx-dim': dim } as CSSProperties}>
      <p className="fx-shutdown__head">Starting the escape procedure.</p>
      {lines.slice(0, shown).map((l, i) => (
        <div key={i} className="fx-shutdown__line" data-off={i < shown - 1 || undefined}>
          {l}
        </div>
      ))}
    </div>
  );
}
