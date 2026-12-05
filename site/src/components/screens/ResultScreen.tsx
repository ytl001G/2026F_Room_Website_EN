import type { ReactNode } from 'react';
import { Logo } from '../ui/Logo';

/** 기록 화면의 방탈출 이름. */
export const RESULT_TITLE = 'PLANET·ESCAPE';
export const RESULT_TIME_LABEL = 'Clear time';
export const RESULT_HINTS_LABEL = 'Hints used';

/** 걸린 시간(ms) → `H:MM:SS`(초 아래는 버린다). 값이 없거나 0 이하면 `-:--:--`. */
export function formatClearTime(ms: unknown): string {
  const n = numberOf(ms);
  if (!Number.isFinite(n) || n <= 0) return '-:--:--';
  const s = Math.floor(n / 1000);
  const two = (v: number) => String(v).padStart(2, '0');
  return `${Math.floor(s / 3600)}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}`;
}

/** 힌트 사용 횟수 — 0 이상의 정수가 아니면 null(화면에는 `-`). */
export function hintCount(hints: unknown): number | null {
  const n = numberOf(hints);
  return Number.isInteger(n) && n >= 0 ? n : null;
}
/** state 값은 숫자로 오지만, 글자로 온 숫자("5400000")도 받는다. */
const numberOf = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : Number.NaN);

/**
 * 행성 엔딩 기록 화면(main.result, 2026-11-17): 크레딧과 끝 카드 문구가 지난 뒤 메인 컴퓨터에 떠 있는 기념 사진용 화면.
 * 로고와 『행성·탈출』, 그 아래 클리어 시간·힌트 사용 횟수. 값은 서버가 정해 state로 내려보낸다(clearMs = 방탈출 시작부터 레버를 올릴 때까지,
 * hints = 힌트를 펼친 문제 수) — 화면은 받은 값을 그대로 적는다. 장식 없이 투명도만 쓴다.
 */
export function ResultScreen({ clearMs, hints, children }: { clearMs?: unknown; hints?: unknown; children?: ReactNode }) {
  const count = hintCount(hints);
  return (
    <section className="mm-screen mm-result" data-screen="result" aria-label="Clear record">
      <div className="mm-result__body">
        <Logo size={196} />
        <h1 className="mm-result__title">{RESULT_TITLE}</h1>
        <dl className="mm-result__stats">
          <div className="mm-result__stat">
            <dt>{RESULT_TIME_LABEL}</dt>
            <dd data-testid="result-time">{formatClearTime(clearMs)}</dd>
          </div>
          <div className="mm-result__stat">
            <dt>{RESULT_HINTS_LABEL}</dt>
            <dd data-testid="result-hints">
              {count ?? '-'}
              {count !== null && <span className="mm-result__unit">{count === 1 ? 'time' : 'times'}</span>}
            </dd>
          </div>
        </dl>
      </div>
      {children}
    </section>
  );
}
