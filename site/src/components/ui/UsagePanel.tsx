import type { ReactNode } from 'react';

/** 자원 선 아이콘(24×24, 선 색은 currentColor). */
const RESOURCE_ICON: Record<'oxygen' | 'food' | 'water', ReactNode> = {
  // 산소: 폐
  oxygen: (
    <>
      <path d="M12 3v7.5M12 8.5 9 11M12 8.5 15 11" />
      <path d="M9.6 7.2C6.4 6.6 4 9.8 4 14.6c0 3 .8 4.9 2.6 4.9 2.3 0 3.6-1.7 3.6-4.4V9.4c0-1-.2-1.8-.6-2.2z" />
      <path d="M14.4 7.2c3.2-.6 5.6 2.6 5.6 7.4 0 3-.8 4.9-2.6 4.9-2.3 0-3.6-1.7-3.6-4.4V9.4c0-1 .2-1.8.6-2.2z" />
    </>
  ),
  // 식량: 포크와 나이프
  food: (
    <>
      <path d="M5.5 3v5.2a2.5 2.5 0 0 0 5 0V3M8 3v7.7M8 10.7V21" />
      <path d="M18 21V3c-2.3 1.5-3.5 4.3-3.5 8 0 1.4.9 2.3 2.2 2.3H18" />
    </>
  ),
  // 물: 물방울
  water: (
    <>
      <path d="M12 3.2c3.6 4.5 6 7.9 6 11.2a6 6 0 0 1-12 0c0-3.3 2.4-6.7 6-11.2z" />
      <path d="M9.2 15.2a3 3 0 0 0 2.4 2.6" />
    </>
  ),
};

const ROWS: { id: keyof typeof RESOURCE_ICON; label: string }[] = [
  { id: 'oxygen', label: 'Oxygen' },
  { id: 'food', label: 'Food' },
  { id: 'water', label: 'Water' },
];

/** 사람 한 명(채운 그림). */
function PersonGlyph() {
  return (
    <svg className="usage__person" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="7.6" r="4.2" />
      <path d="M3.8 21.2c0-4.9 3.7-8 8.2-8s8.2 3.1 8.2 8z" />
    </svg>
  );
}

/**
 * 알렉스 바탕화면의 '현재 소모량' 패널(파일이 아니라 바탕화면 위젯 — final_scenario §알렉스 1부, 2부에도 그대로 보인다).
 * 산소·식량·물 세 줄, 줄마다 다섯 칸 눈금 중 첫 칸에만 사람 하나 — "우주선의 소모량은 한 명 기준"이라는 단서. 설명 문구는 쓰지 않는다.
 * 눌러서 여는 것이 아니라 늘 보이는 그림이다(필독 항목이 아니다).
 */
export function UsagePanel() {
  return (
    <div className="usage" data-testid="usage-panel" role="img" aria-label="Consumption: oxygen, food, water">
      <span className="usage__head">
        <span className="usage__title">Usage</span>
        <span className="usage__rule" aria-hidden="true" />
      </span>
      <span className="usage__rows">
        {ROWS.map((r) => (
          <span key={r.id} className="usage__row" data-resource={r.id}>
            <span className="usage__res">
              <svg className="usage__icon" viewBox="0 0 24 24" aria-hidden="true">
                {RESOURCE_ICON[r.id]}
              </svg>
              <span className="usage__label">{r.label}</span>
            </span>
            <span className="usage__scale" data-testid="usage-scale">
              <span className="usage__slot" data-filled="true">
                <PersonGlyph />
              </span>
              {[2, 3, 4, 5].map((n) => (
                <span key={n} className="usage__slot" aria-hidden="true" />
              ))}
            </span>
          </span>
        ))}
      </span>
    </div>
  );
}
