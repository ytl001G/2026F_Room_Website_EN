import { useEffect, useState, type CSSProperties } from 'react';
import { AlertPlate } from './AccessDenied';
import { useTimeout } from './Glitch';
import { FX_MS } from './timing';

/** 전환 중 한 글자씩 찍히는 시스템 문구. 아래 줄은 서버 대사 dlg.safemode 2번 줄과 같다. */
export const SAFE_MODE_TITLE = 'SAFE MODE';
export const SAFE_MODE_SUB = 'Activating Safe Mode in accordance with security procedures.';
const NBSP = String.fromCharCode(0xa0);

/**
 * 본인 확인 실패 경고 → 안전 모드 링 전환(프롤로그 main.verify → home safemode, 메인). 링 화면 위에 겹친다.
 * 경고판이 CRT처럼 세로로 접혀 한 줄 → 점으로 사라지고(화면 암전), 흰 줄이 번쩍 꺼진 뒤 "SAFE MODE"가 한 글자씩 찍힌다 →
 * 검은 화면이 가운데에서 위아래로 갈라지며 흰 링 화면이 드러나고(`FX_MS.safeModeOpenAt`부터 — 링의 진입 연출이 이때 시작하도록 GameApp이 맞춘다),
 * 원과 사슬이 차례로 감긴다. `FX_MS.safeModeTransition` 뒤 `onDone`(GameApp이 걷는다). 움직임을 줄이면 페이드만.
 */
export function SafeModeTransition({ onDone, hold = false, openAtMs = FX_MS.safeModeOpenAt }: {
  onDone?: () => void;
  /** true면 경고판이 접히고 "SAFE MODE"가 찍힌 채 검은 화면에서 멈춘다(서버가 링으로 넘기는 순간 hold를 푼다 — 그때 바로 갈라진다). */
  hold?: boolean;
  /** hold가 아닐 때 검은 화면이 갈라지는 시각(기본 2.35초). 보류 뒤 풀면 0을 준다. */
  openAtMs?: number;
}) {
  // 갈라지는 연출이 끝나면 걷는다(hold 동안은 걷지 않는다).
  useTimeout(hold ? undefined : onDone, openAtMs + FX_MS.safeModeOpen, [hold]);
  // 찍힌 글자 수(커서가 마지막 글자 바로 뒤에 따라붙도록 글자를 실제로 하나씩 더한다).
  const [typed, setTyped] = useState(0);
  useEffect(() => {
    const timers = [...SAFE_MODE_TITLE].map((_, i) => window.setTimeout(() => setTyped(i + 1), FX_MS.safeModeTypeAt + i * FX_MS.safeModeTypeStep));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);
  const style = {
    '--fx-open-at': `${openAtMs}ms`,
    '--fx-open': `${FX_MS.safeModeOpen}ms`,
    '--fx-sub-at': `${FX_MS.safeModeSubAt}ms`,
  } as CSSProperties;
  return (
    <div className="fx-safemode" data-testid="safemode-transition" data-hold={hold || undefined} style={style} aria-hidden="true">
      <div className="fx-safemode__black">
        <div className="fx-safemode__half" data-half="top" />
        <div className="fx-safemode__half" data-half="bottom" />
        <div className="fx-safemode__text">
          <p className="fx-safemode__title" data-typed={typed}>
            {SAFE_MODE_TITLE.slice(0, typed).split(' ').join(NBSP)}
            <span className="fx-safemode__caret" />
          </p>
          <p className="fx-safemode__sub">{SAFE_MODE_SUB}</p>
        </div>
      </div>
      <div className="fx-safemode__alert">
        <AlertPlate />
      </div>
      <div className="fx-safemode__line" />
    </div>
  );
}
