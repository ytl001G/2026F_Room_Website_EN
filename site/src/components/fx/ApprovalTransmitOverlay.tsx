import { useEffect, useState, type CSSProperties } from 'react';
import { PERSON_COLOR, type Person } from '../../game/types';
import { FX_MS } from './timing';

/** 전체 길이(전송 중 + 전송 완료). */
export const APPROVAL_TRANSMIT_MS = FX_MS.approvalSend + FX_MS.approvalDone;
/** 전송 완료 뒤 다음 방으로 넘어갈 때의 안내(2026-11-16 — 다음 방 지도 대신). */
export const APPROVAL_READ_NOTICE = 'Please read the files carefully before moving on.';
/** 다음 방 안내 문구가 붙으면 그만큼 길어진다. */
export const approvalTotalMs = (next?: Person) => APPROVAL_TRANSMIT_MS + (next ? FX_MS.approvalMap : 0);

/**
 * 1부 승인 코드 전송 연출: 그 방의 기록 확인을 모두 끝낸 순간 "승인 코드 전송 중…" → "전송 완료"(약 2.2초) 뒤 `onDone`.
 * GameApp(finishFolder)이 `onDone`에서 완료 트리거(`<room>:p1-done`)를 보낸다 — 메인 링의 패킷·색칠은 그 뒤 서버 fx가 그린다.
 * 우상단 알림 카드라 떠 있는 동안에도 아래 화면을 계속 조작할 수 있다. `sendMs`·`doneMs`로 길이를 바꾼다.
 */
export function ApprovalTransmitOverlay({ person, next, sendMs = FX_MS.approvalSend, doneMs = FX_MS.approvalDone + (next ? FX_MS.approvalMap : 0), onDone }: { person: Person; /** 다음 승인 차례 방 — 있으면 전송 완료 뒤 APPROVAL_READ_NOTICE를 띄운다(지도는 뺐다, 2026-11-16). */ next?: Person; sendMs?: number; doneMs?: number; onDone?: () => void }) {
  const [phase, setPhase] = useState<'sending' | 'done'>('sending');
  // 진행 막대는 마운트 직후 0 → 100%로 sendMs 동안 찬다(CSS transition).
  const [filled, setFilled] = useState(false);
  useEffect(() => {
    const t0 = window.setTimeout(() => setFilled(true), 30);
    const t1 = window.setTimeout(() => setPhase('done'), sendMs);
    const t2 = window.setTimeout(() => onDone?.(), sendMs + doneMs);
    return () => [t0, t1, t2].forEach((t) => window.clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sendMs, doneMs]);
  const style = { '--fx-person': PERSON_COLOR[person], '--fx-dur': `${sendMs}ms` } as CSSProperties;
  return (
    <div className="fx-approval" data-testid="approval-transmit" data-phase={phase} data-person={person} role="status" aria-live="polite" style={style}>
      <div className="fx-approval__mark" aria-hidden="true">
        <svg viewBox="0 0 48 48">{phase === 'done' ? <path d="M10 25 L21 36 L39 14" /> : <path d="M24 38 V10 M12 22 L24 10 L36 22" />}</svg>
      </div>
      <p className="fx-approval__title" data-testid="approval-transmit-text">
        {phase === 'done' ? 'Transfer complete' : 'Sending approval code…'}
      </p>
      <div className="fx-progress" role="progressbar" aria-label="Sending approval code" aria-valuemin={0} aria-valuemax={100} aria-valuenow={phase === 'done' ? 100 : filled ? 90 : 0}>
        <div className="fx-progress__bar" style={{ width: phase === 'done' || filled ? '100%' : '0%' }} />
      </div>
      <p className="fx-approval__sub" aria-hidden="true">
        APPROVAL CODE → MAIN
      </p>
      {next && phase === 'done' && (
        <p className="fx-approval__notice" data-testid="approval-notice" data-target={next}>{APPROVAL_READ_NOTICE}</p>
      )}
    </div>
  );
}
