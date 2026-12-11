import { useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';

/**
 * 노아 1부 책장(문제 4)을 화면으로 옮긴 것(2026-12-11 — 실물 책장을 만들 수 없어서). 노아 방 태블릿 로그인 화면의 「책장」 칸을 누르면
 * 릴리 글자 원판처럼 화면 전체로 펼쳐진다(LetterWheelOverlay). 제목은 책등 가운데에 한 글자씩 세로로 쌓는다(t / h / e …).
 * 규칙은 실물과 같다: 책 여섯 권, 책 제목의 대문자 두 글자 중 첫째는 높이 오름차순으로 읽으면 PLANET, 둘째는 색깔순(빨주노초파보)으로 읽으면 ESCAPE.
 * 책은 섞인 채 꽂혀 있고, 플레이어가 책을 눌러 집은 뒤 다른 책을 누르면(또는 끌어다 놓으면) 두 권의 자리가 바뀐다. 정답 판정은 여전히 승인 코드 칸이 한다.
 */
export interface Book {
  id: string;
  /** 책등 제목(대문자 두 글자가 단서 — 고치지 않는다). */
  title: string;
  /** 표지 색: 캐릭터 이름(SPINE_COLORS). 색깔순 = alex 빨강·vea 주황·ophelia 노랑·noah 초록·eva 파랑·lily 보라. */
  color: 'alex' | 'vea' | 'ophelia' | 'noah' | 'eva' | 'lily';
  /** 높이 순위(1 = 가장 낮다). */
  height: 1 | 2 | 3 | 4 | 5 | 6;
}

/** docs/problems.md 문제 4의 첫 번째 책 목록. */
export const NOAH_BOOKS: Book[] = [
  { id: 'crime', title: 'crime and PuniShment', color: 'vea', height: 1 },
  { id: 'scarlet', title: 'the scarlet LettEr', color: 'lily', height: 2 },
  { id: 'pride', title: 'pride And Prejudice', color: 'eva', height: 3 },
  { id: 'monte', title: 'the count of moNte Cristo', color: 'ophelia', height: 4 },
  { id: 'gatsby', title: 'thE grEat gatsby', color: 'alex', height: 5 },
  { id: 'sawyer', title: 'The Adventures of tom sawyer', color: 'noah', height: 6 },
];

/** 책등 색. 캐릭터 색(--c-*)은 화면용 네온이라, 책에는 빨주노초파보가 한눈에 보이는 진한 색을 쓴다. */
export const SPINE_COLORS: Record<Book['color'], string> = {
  alex: '#c8352b', vea: '#ee7a14', ophelia: '#f3c614', noah: '#2e9c55', eva: '#2c73c9', lily: '#7b4dc2',
};

/** 세로 글자 크기(px) — desk.css .noah-shelf와 같은 값.
 *  소문자 한 칸·대문자 한 칸·낱말 사이 틈·종이 라벨 위아래 여백·책등 끝(금박 띠) 자리. */
export const LETTER_LINE = 13;
export const CAP_LINE = 24;
export const WORD_GAP = 8;
export const LABEL_PAD = 4;
export const SPINE_END = 14;

type Piece = { ch: string; h: number } | { gap: true; h: number };

/** 제목을 세로로 쌓은 조각들과, 첫째 대문자 위(pre)·둘째 대문자 아래(post) 길이.
 *  두 대문자 사이의 낱말 틈은 소문자 한 칸으로 채워, 여섯 권 모두 두 대문자 사이 거리가 같다(2대문자 + 3칸). */
export function titleLayout(title: string) {
  const pieces: Piece[] = [];
  let caps = 0;
  let pre = 0;
  let post = 0;
  title.split(' ').forEach((word, w) => {
    if (w > 0) {
      const h = caps === 1 ? LETTER_LINE : WORD_GAP;
      pieces.push({ gap: true, h });
      if (caps === 0) pre += h;
      if (caps === 2) post += h;
    }
    for (const ch of word) {
      const cap = /[A-Z]/.test(ch);
      const h = cap ? CAP_LINE : LETTER_LINE;
      pieces.push({ ch, h });
      if (cap) caps++;
      else if (caps === 0) pre += h;
      else if (caps === 2) post += h;
    }
  });
  const total = pieces.reduce((n, p) => n + p.h, 0);
  return { pieces, pre, post, between: total - pre - post, total };
}

/** 책은 선반 바닥에 붙어 있으니, 대문자 줄은 바닥에서 잰 높이로 맞춘다.
 *  CAP_ROW2 = 둘째 대문자(ESCAPE 줄)의 아래끝, CAP_ROW1 = 첫째 대문자(PLANET 줄)의 위끝. */
export const CAP_ROW2 = SPINE_END + LABEL_PAD + Math.max(...NOAH_BOOKS.map((b) => titleLayout(b.title).post));
export const CAP_ROW1 = CAP_ROW2 + titleLayout(NOAH_BOOKS[0].title).between;
/** 라벨 아래끝의 바닥에서 높이. */
export const labelBottom = (title: string) => CAP_ROW2 - titleLayout(title).post - LABEL_PAD;
/** 이 제목이 대문자 줄에 맞춰 들어가려면 필요한 최소 책 높이. */
export const minBookHeight = (title: string) => CAP_ROW1 + titleLayout(title).pre + LABEL_PAD + SPINE_END;

/** 높이 순위 → 책 높이(px). 이웃한 두 권이 눈으로 구별되게(20px 이상) 벌리고, 각 책이 minBookHeight 이상이다(테스트). */
export const BOOK_HEIGHTS = [527, 553, 575, 597, 619, 641] as const;

export const RAINBOW: Book['color'][] = ['alex', 'vea', 'ophelia', 'noah', 'eva', 'lily'];

/** 처음 꽂힌 순서 — 높이순도 색깔순도 아니다. */
export const NOAH_SHELF_START = ['pride', 'gatsby', 'sawyer', 'crime', 'monte', 'scarlet'];

/** 제목의 대문자(앞에서부터). */
export const capitals = (title: string) => title.replace(/[^A-Z]/g, '');

/** i번째와 j번째 책 자리를 바꾼다. */
export const swapBooks = (order: string[], a: string, b: string) => {
  const next = [...order];
  const i = next.indexOf(a);
  const j = next.indexOf(b);
  if (i < 0 || j < 0 || i === j) return order;
  [next[i], next[j]] = [next[j], next[i]];
  return next;
};

const BY_ID = new Map(NOAH_BOOKS.map((b) => [b.id, b]));

/** 제목을 한 글자씩 세로로. 대문자·소문자는 원문 그대로, 대문자는 크게. */
function StackedTitle({ title }: { title: string }) {
  return (
    <span className="noah-shelf__title" aria-hidden="true" style={{ '--label-b': `${labelBottom(title)}px` } as CSSProperties}>
      {titleLayout(title).pieces.map((p, i) =>
        'gap' in p ? (
          <span key={i} className="noah-shelf__gap" style={{ height: p.h }} />
        ) : (
          <span key={i} className={/[A-Z]/.test(p.ch) ? 'noah-shelf__ch noah-shelf__ch--cap' : 'noah-shelf__ch'}>{p.ch}</span>
        ),
      )}
    </span>
  );
}

/** order·onChange를 주면 순서를 밖에서 쥔다(로그인 화면 — 책장을 닫았다 열어도 꽂아 둔 순서 그대로). */
export function NoahBookshelf({ initial = NOAH_SHELF_START, order: outer, onChange }: { initial?: string[]; order?: string[]; onChange?: (order: string[]) => void }) {
  const [inner, setInner] = useState(initial);
  const order = outer ?? inner;
  const setOrder = (f: (o: string[]) => string[]) => {
    const next = f(order);
    if (onChange) onChange(next);
    else setInner(next);
  };
  const [held, setHeld] = useState<string | null>(null);

  const bookAt = (x: number, y: number) => {
    const el = document.elementFromPoint?.(x, y);
    return el instanceof Element ? el.closest<HTMLElement>('[data-book]')?.dataset.book ?? null : null;
  };
  const down = (id: string) => (e: { preventDefault: () => void }) => {
    e.preventDefault();
    if (held && held !== id) {
      setOrder((o) => swapBooks(o, held, id));
      setHeld(null);
    } else {
      setHeld(id);
    }
  };
  // 끌어다 놓기: 집은 책을 다른 책 위에서 놓으면 바꾼다. 같은 책 위에서 놓으면 집은 채로(다음 책을 누르면 바뀐다).
  const up = (e: ReactPointerEvent) => {
    if (!held) return;
    const target = bookAt(e.clientX, e.clientY);
    if (target && target !== held) {
      setOrder((o) => swapBooks(o, held, target));
      setHeld(null);
    }
  };

  return (
    <div className="noah-shelf" data-testid="noah-shelf" onPointerUp={up} aria-label="Noah's bookshelf">
      <div className="noah-shelf__row">
        {order.map((id) => {
          const book = BY_ID.get(id)!;
          return (
            <button
              key={id}
              type="button"
              className="noah-shelf__book"
              data-book={id}
              data-held={held === id || undefined}
              aria-pressed={held === id}
              aria-label={book.title}
              style={{ '--book-h': `${BOOK_HEIGHTS[book.height - 1]}px`, '--book-c': SPINE_COLORS[book.color] } as CSSProperties}
              onPointerDown={down(id)}
              onClick={(e) => { if (e.detail === 0) down(id)(e); }} // 키보드(Enter·Space)
            >
              <StackedTitle title={book.title} />
            </button>
          );
        })}
      </div>
      <div className="noah-shelf__plank" aria-hidden="true" />
    </div>
  );
}
