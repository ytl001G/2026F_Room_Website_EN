import type { CSSProperties } from 'react';
import { GlitchOverlay } from './Glitch';

/** 본인 확인 실패 경고판의 문구(서버 대사 dlg.safemode 1·2번 줄과 같다). */
export const ACCESS_DENIED_LINES = ['Identity check failed.', 'Activating Safe Mode in accordance with security procedures.'];

/** 경고판: 붉은 테두리·윗줄, ACCESS DENIED와 두 줄. 경고 화면(AccessDeniedAlert)과 안전 모드 전환(SafeModeTransition)이 같이 쓴다. */
export function AlertPlate() {
  return (
    <div className="fx-alert__plate">
      <p className="fx-alert__kind">SECURITY</p>
      <p className="fx-alert__title">ACCESS DENIED</p>
      {ACCESS_DENIED_LINES.map((l) => (
        <p key={l} className="fx-alert__text">
          {l}
        </p>
      ))}
    </div>
  );
}

/** 화면을 천천히 흘러내리는 붉은 가로 띠(위치 %, 두께 px, 한 바퀴 시간, 시작 지연). */
const BARS = [
  { y: 12, h: 3, s: 3.4, d: 0 },
  { y: 38, h: 8, s: 4.2, d: 1.1 },
  { y: 63, h: 2, s: 2.9, d: 0.5 },
];

/**
 * 본인 확인 실패 경고(프롤로그 VerifyScreen, 경보음과 함께): 화면이 어둡게 가라앉고 가장자리가 붉게 물들어 천천히 숨쉰다(사각 비네트 — 방사형·동심원 무늬 없음).
 * 가로 주사선과 붉은 띠가 흐르고, 가운데 테두리 경고판이 처음 한 번 흔들린다. 시작할 때 짧은 글리치. 화면 전체가 깜박이지 않는다.
 */
export function AccessDeniedAlert({ testId = 'verify-alert' }: { testId?: string }) {
  return (
    <div className="fx-alert" data-testid={testId} role="alert">
      <div className="fx-alert__vignette" aria-hidden="true" />
      <div className="fx-alert__scan" aria-hidden="true" />
      {BARS.map((b, i) => (
        <span key={i} className="fx-alert__bar" aria-hidden="true" style={{ '--y': `${b.y}%`, '--h': `${b.h}px`, '--s': `${b.s}s`, '--d': `${b.d}s` } as CSSProperties} />
      ))}
      <GlitchOverlay durationMs={450} slices={4} />
      <AlertPlate />
    </div>
  );
}
