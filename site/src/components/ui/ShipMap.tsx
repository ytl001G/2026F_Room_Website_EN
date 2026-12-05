import type { CSSProperties } from 'react';
import { PERSON_COLOR, PERSON_NAME, type Person } from '../../game/types';

/**
 * 우주선 지도(힌트폰 원본 지도와 같은 모양 — 힌트폰/힌트폰_논리도.html의 `D.map`·`mapSvg`).
 * 윗줄 알렉스·릴리·에바, 아랫줄 오펠리아·노아. `lit`에 든 방은 그 사람 색으로 칠하고 이름을 크게, 나머지는 회색 글자만.
 */
const ROOMS: [Person, number, number, number, number][] = [
  ['alex', 0, 0, 92, 88], ['lily', 96, 0, 92, 88], ['eva', 192, 0, 92, 88], ['ophelia', 54, 92, 92, 84], ['noah', 150, 92, 92, 84],
];
const HULL = 'M-6 6 Q-6 -6 6 -6 L278 -6 Q290 -6 290 6 L290 82 Q290 94 278 94 L260 94 Q248 94 248 106 L248 170 Q248 182 236 182 L60 182 Q48 182 48 170 L48 106 Q48 94 36 94 L6 94 Q-6 94 -6 82 Z';
const INSET = 6, RX = 16;

export function ShipMap({ lit = [], label = 'Ship map' }: { lit?: Person[]; label?: string }) {
  return (
    <svg className="mm-shipmap" viewBox="-10 -10 304 196" role="img" aria-label={label}>
      <path d={HULL} className="mm-shipmap__hull" />
      {ROOMS.map(([p, x, y, w, h], i) => {
        const on = lit.includes(p);
        return (
          <g key={p} className="mm-shipmap__room" data-person={p} data-lit={on || undefined} style={{ '--i': i, '--room': PERSON_COLOR[p] } as CSSProperties}>
            {on && <rect className="mm-shipmap__zone" x={x + INSET} y={y + INSET} width={w - 2 * INSET} height={h - 2 * INSET} rx={RX} />}
            <text x={x + w / 2} y={y + h / 2 + 5} textAnchor="middle" className="mm-shipmap__name">{PERSON_NAME[p]}</text>
          </g>
        );
      })}
    </svg>
  );
}

/** 안전 모드 안내 지도 화면: "각 팀원의 방으로 이동해 …" 대사 동안 다섯 방이 차례로 켜진다. */
export function ShipMapScreen({ lit }: { lit: Person[] }) {
  return (
    <section className="mm-screen mm-mapscreen" data-screen="ship-map">
      <div className="mm-mapscreen__frame"><ShipMap lit={lit} /></div>
    </section>
  );
}
