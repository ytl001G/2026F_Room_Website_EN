import { useEffect, useState, type CSSProperties } from 'react';
import { FX_MS } from './timing';
import { CREDITS } from './credits';
import { LeverRig } from '../ui/LeverRig';

/** 엔딩 끝 카드 문구(제안 — docs/lines.md에 끝 문구가 없어 새로 정했다). */
export const END_CARD_TITLE = 'This has been PLANET·ESCAPE.';
/** 탈출 엔딩에서만 끝 카드 아래에 묻는다. */
export const END_CARD_RETRY = 'Would you like to try again?';
/** 끝 문구 바로 아래 한 줄(2026-11-16). */
export const END_CARD_THANKS = 'Thank you.';

/**
 * 엔딩 끝 카드(fx end-card, 메인): 두 엔딩이 모두 끝난 뒤 화면 위에 어둡게 깔리며 "지금까지 『행성·탈출』이었습니다."와 그 아래 "감사합니다."를 띄운다.
 * `credits`(행성 엔딩 — 2026-11-16)이면 그 앞에 엔딩 크레딧(credits.ts)이 아래에서 위로 천천히 올라가고(rollMs), 다 올라가면 문구가 뜬다.
 * `retry`(탈출 엔딩)이면 잠시 뒤 카드 아래에 "다시 시도해 보겠습니까?"와 예·아니오가 나타난다 — 예는 `onRetry`(GameApp이 `main:retry`를 보낸다),
 * 아니오는 질문만 거두고 카드는 그대로 둔다(`onNo` — GameApp이 `main:retry-no`를 보내 서버가 게임 끝을 표시한다). 예를 누른 뒤에는 서버가 화면을 되돌리며(ui.reset) 카드를 걷는다.
 * 장식 없이 투명도·이동만 쓴다(블러·블렌드 없음).
 */
export function EndCard({ retry = false, credits = false, rollMs = FX_MS.creditsRoll, onRetry, onNo }: { retry?: boolean; credits?: boolean; rollMs?: number; onRetry?: () => void; onNo?: () => void }) {
  const [rolling, setRolling] = useState(credits);
  useEffect(() => {
    if (!credits) return;
    const t = window.setTimeout(() => setRolling(false), rollMs);
    return () => window.clearTimeout(t);
  }, [credits, rollMs]);
  if (rolling) return <EndCredits rollMs={rollMs} />;
  return <EndCardTitle retry={retry} afterCredits={credits} onRetry={onRetry} onNo={onNo} />;
}

/** 엔딩 크레딧: 역할(작게, 흐리게) 아래 이름. 녹음은 맡은 인물(인물색) — 이름. `page` 묶음은 화면 한 장을 혼자 차지하고, `art`가 있으면 그 뒤에 그림이 흐리게 깔린다. 화면 아래에서 위로 한 번 올라간다(fx.css fx-credits-roll). */
function EndCredits({ rollMs }: { rollMs: number }) {
  return (
    <div className="fx-endcard fx-credits" data-testid="end-credits" role="status" aria-label="Ending credits">
      <div className="fx-credits__roll" style={{ '--credits-ms': `${rollMs}ms` } as CSSProperties}>
        <p className="fx-credits__head">PLANET·ESCAPE</p>
        {CREDITS.map((sec, i) => (
          <section key={`${i}-${sec.role}`}className="fx-credits__sec" data-page={sec.page || undefined}>
            {sec.art === 'lever' && <div className="fx-credits__art" data-testid="end-credits-art" aria-hidden="true"><LeverRig ring /></div>}
            <h2 className="fx-credits__role">{sec.role}</h2>
            {sec.names && (
              <p className="fx-credits__names">
                {sec.names.map((n, i) => <span key={`${n}${i}`}>{n}</span>)}
              </p>
            )}
            {sec.cast && (
              <dl className="fx-credits__cast">
                {sec.cast.map(([part, name, color]) => (
                  <div key={part}>
                    <dt style={{ color }}>{part}</dt>
                    <dd>{name}</dd>
                  </div>
                ))}
              </dl>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}

function EndCardTitle({ retry, afterCredits, onRetry, onNo }: { retry: boolean; afterCredits: boolean; onRetry?: () => void; onNo?: () => void }) {
  const [ask, setAsk] = useState<'wait' | 'open' | 'done'>('wait');
  useEffect(() => {
    if (!retry) return;
    const t = window.setTimeout(() => setAsk((a) => (a === 'wait' ? 'open' : a)), FX_MS.endCardPrompt);
    return () => window.clearTimeout(t);
  }, [retry]);
  return (
    <div className="fx-endcard" data-testid="end-card" role="status" data-after-credits={afterCredits || undefined}>
      <div className="fx-endcard__head">
        <p className="fx-endcard__title">{END_CARD_TITLE}</p>
        <p className="fx-endcard__thanks">{END_CARD_THANKS}</p>
      </div>
      {/* 질문 자리는 처음부터 잡아 둔다(나타나거나 거둬져도 카드 문구가 움직이지 않게) — 열리기 전·아니오 뒤에는 보이지 않고 눌리지 않는다. */}
      {retry && (
        <div className="fx-endcard__ask" data-testid="end-card-ask" data-open={ask === 'open' || undefined} aria-hidden={ask !== 'open'}>
          <p className="fx-endcard__q">{END_CARD_RETRY}</p>
          <div className="fx-endcard__btns">
            <button type="button" className="fx-endcard__btn" data-testid="end-card-yes" onClick={() => { setAsk('done'); onRetry?.(); }}>Yes</button>
            <button type="button" className="fx-endcard__btn" data-testid="end-card-no" onClick={() => { setAsk('done'); onNo?.(); }}>No</button>
          </div>
        </div>
      )}
    </div>
  );
}
