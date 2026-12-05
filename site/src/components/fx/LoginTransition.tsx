import type { CSSProperties } from 'react';
import type { Person } from '../../game/types';
import { PERSON_LATIN } from '../ui/DeskArt';
import { useTimeout } from './Glitch';
import { FX_MS } from './timing';

/**
 * 로그인 성공 → 바탕화면 전환 연출. 바탕화면 위에 겹쳐 그리고 끝나면 `onDone`(GameApp이 걷는다).
 * 로그인 화면과 같은 남색 바탕에서 시작해 사라지며 아래의 바탕화면이 드러난다.
 * unlock: 1부 승인 코드 통과 — 인물색 자물쇠가 풀리고 이름이 뜬다. welcome: 2부 로그인 — "WELCOME BACK"이 짧게 지나간다.
 */
export function LoginTransition({ variant, person, onDone }: { variant: 'unlock' | 'welcome'; person: Person; onDone?: () => void }) {
  const ms = variant === 'unlock' ? FX_MS.unlock : FX_MS.welcome;
  useTimeout(onDone, ms);
  const style = { '--fx-dur': `${ms}ms`, '--fx-person': `var(--desk-${person}-ink)` } as CSSProperties;
  return (
    <div className="fx-transition login-fx" data-testid="login-transition" data-variant={variant} style={style}>
      {variant === 'unlock' ? (
        <>
          <svg className="fx-lock" viewBox="0 0 120 140" aria-label="Unlocked" role="img">
            {/* 오른쪽 기둥은 몸통 안쪽(y=100)까지 길게 들어가 있어서, 고리가 들려도 몸통에 꽂힌 채 축이 된다. */}
            <path className="fx-lock__shackle" d="M30 64 V40 a30 30 0 0 1 60 0 V100" fill="none" stroke="currentColor" strokeWidth="12" strokeLinecap="round" />
            <rect x="14" y="62" width="92" height="70" rx="12" fill="currentColor" />
            <circle cx="60" cy="94" r="9" fill="#11141a" />
          </svg>
          <p className="login-fx__name">{PERSON_LATIN[person].toUpperCase()}</p>
        </>
      ) : (
        <p className="fx-welcome">WELCOME BACK</p>
      )}
    </div>
  );
}
