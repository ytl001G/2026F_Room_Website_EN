import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';

/**
 * 노아 1부 책장(문제 4)을 화면으로 옮긴 것(2026-12-11 — 실물 책장을 만들 수 없어서). 노아 방 태블릿 로그인 화면의 「BOOKSHELF」 칸을 누르면
 * 릴리 글자 원판처럼 화면 전체로 펼쳐진다(LetterWheelOverlay). 제목은 책등 가운데에 한 글자씩 세로로 쌓는다(t / h / e …).
 * 규칙은 실물과 같다: 책 여섯 권, 책 제목의 대문자 두 글자 중 첫째는 높이 오름차순으로 읽으면 PLANET, 둘째는 색깔순(빨주노초파보)으로 읽으면 ESCAPE.
 * 2026-12-13: 책장에 꽂힌 채 시작하면 너무 쉬워서, 책상 위에 작은 빈 책장이 놓여 있고 책 여섯 권은 책상에 이리저리 흩어져 있게 바꿨다.
 * 플레이어가 책을 한 권씩 집어(끌어서, 또는 눌러 고른 뒤 칸을 눌러) 책장 칸에 꽂는다. 꽂힌 책은 선반 바닥에 서므로 대문자 두 줄이 가로로 맞는다.
 * 찬 칸에 넣으면 원래 있던 책이 방금 책이 있던 자리로 간다. 꽂힌 책을 끌어내 책상에 놓을 수도 있다. 정답 판정은 여전히 승인 코드 칸이 한다.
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
  { id: 'alchemist', title: 'The Alchemist', color: 'noah', height: 6 },
];

/** 책등 색. 캐릭터 색(--c-*)은 화면용 네온이라, 책에는 빨주노초파보가 한눈에 보이는 진한 색을 쓴다. */
export const SPINE_COLORS: Record<Book['color'], string> = {
  alex: '#c8352b', vea: '#ee7a14', ophelia: '#f3c614', noah: '#2e9c55', eva: '#2c73c9', lily: '#7b4dc2',
};

/** 세로 글자 크기(px) — desk.css .noah-shelf와 같은 값.
 *  소문자 한 칸·대문자 한 칸·낱말 사이 틈·종이 라벨 위아래 여백·책등 끝(금박 띠) 자리. */
export const LETTER_LINE = 18;
export const CAP_LINE = 23;
export const WORD_GAP = 12;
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
export const BOOK_HEIGHTS = [470, 500, 530, 560, 590, 620] as const;

export const RAINBOW: Book['color'][] = ['alex', 'vea', 'ophelia', 'noah', 'eva', 'lily'];
/** 로그인 판 「BOOKSHELF」 칸의 작은 책장 그림 순서(장식 — 높이순도 색깔순도 아니다). */
export const NOAH_SHELF_START = ['pride', 'gatsby', 'alchemist', 'crime', 'monte', 'scarlet'];

/** 제목의 대문자(앞에서부터). */
export const capitals = (title: string) => title.replace(/[^A-Z]/g, '');

const BY_ID = new Map(NOAH_BOOKS.map((b) => [b.id, b]));
const bookH = (id: string) => BOOK_HEIGHTS[BY_ID.get(id)!.height - 1];

// ───────── 책상 무대(좌표는 무대 단위 — 책은 원래 px 크기 그대로, 무대 전체를 화면에 맞게 줄인다) ─────────
export const STAGE_W = 1828;
export const STAGE_H = 1028;
export const BOOK_W = 64;
export const SLOT_GAP = 6;
export const SLOT_COUNT = 6;
/** 책장(오른쪽, 책상 위에 선 앞모습 — 우상단 닫기 X와 우하단 STORY 힌트 칸을 피한다). 책이 서는 선반 바닥(PLANK_TOP)과 첫 칸 왼끝(ROW_LEFT). */
export const SHELF = { left: 1180, top: 106, width: 498, border: 14, pad: 18 } as const;
export const ROW_LEFT = SHELF.left + SHELF.border + SHELF.pad + 10;
export const PLANK_TOP = 780;
const SLOT_STEP = BOOK_W + SLOT_GAP;

/** 책상 위 책 자리: 가운데(x, y)와 기울기(도). */
export interface Spot { x: number; y: number; r: number }
/** 책장 칸(왼쪽부터, 빈 칸은 null)과 책상에 놓인 책. 한 책은 둘 중 한 곳에만 있다. */
export interface DeskState { slots: (string | null)[]; desk: Record<string, Spot> }
export type Place = { slot: number } | { desk: Spot };

/** 처음: 책장은 비었고 책은 책상 왼쪽에 이리저리 흩어져 있다(누워 있고, 몇 권은 거꾸로 — 제목 줄이 맞지 않는다). */
export const NOAH_DESK_START: DeskState = {
  slots: Array(SLOT_COUNT).fill(null),
  desk: {
    pride: { x: 360, y: 200, r: 84 },
    gatsby: { x: 800, y: 340, r: -97 },
    alchemist: { x: 420, y: 500, r: 93 },
    crime: { x: 1010, y: 590, r: 27 },
    monte: { x: 430, y: 790, r: -82 },
    scarlet: { x: 780, y: 900, r: 101 },
  },
};

/** 책이 지금 있는 곳. */
export const placeOf = (s: DeskState, id: string): Place | null => {
  const i = s.slots.indexOf(id);
  if (i >= 0) return { slot: i };
  return s.desk[id] ? { desk: s.desk[id] } : null;
};

/** 책 한 권을 옮긴다. 찬 칸에 넣으면 그 칸의 책이 옮긴 책이 있던 자리(칸이나 책상 자리)로 간다. */
export function moveBook(s: DeskState, id: string, to: Place): DeskState {
  const from = placeOf(s, id);
  if (!from) return s;
  const slots = [...s.slots];
  const desk = { ...s.desk };
  if ('slot' in from) slots[from.slot] = null;
  else delete desk[id];
  if ('slot' in to) {
    const other = slots[to.slot];
    if (other && other !== id) {
      if ('slot' in from) slots[from.slot] = other;
      else desk[other] = from.desk;
    }
    slots[to.slot] = id;
  } else {
    desk[id] = to.desk;
  }
  return { slots, desk };
}

/** 책장에 꽂힌 책을 왼쪽부터(빈 칸은 건너뛴다). */
export const shelfOrder = (s: DeskState) => s.slots.filter((id): id is string => !!id);

/** 무대 좌표가 책장 안이면 가장 가까운 칸 번호. */
export function slotAt(x: number, y: number): number | null {
  if (x < SHELF.left || x > SHELF.left + SHELF.width || y < SHELF.top || y > PLANK_TOP + 30) return null;
  return Math.max(0, Math.min(SLOT_COUNT - 1, Math.floor((x - ROW_LEFT + SLOT_GAP / 2) / SLOT_STEP)));
}

/** 칸에 선 책의 가운데. */
const slotCenter = (i: number, id: string) => ({ x: ROW_LEFT + i * SLOT_STEP + BOOK_W / 2, y: PLANK_TOP - bookH(id) / 2 });

/** 책장에서 꺼내 책상에 놓을 때의 기울기 — 책마다 조금씩 다르게(늘 같은 값). */
const tiltOf = (id: string) => [-14, 9, -6, 16, -11, 7][NOAH_BOOKS.findIndex((b) => b.id === id)] ?? 0;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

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

interface Drag { id: string; pointer: number; sx: number; sy: number; ox: number; oy: number; x: number; y: number; moved: boolean }

/** state·onChange를 주면 자리를 밖에서 쥔다(로그인 화면 — 닫았다 열어도 놓아 둔 그대로). */
export function NoahBookshelf({ initial = NOAH_DESK_START, state: outer, onChange }: { initial?: DeskState; state?: DeskState; onChange?: (s: DeskState) => void }) {
  const [inner, setInner] = useState(initial);
  const state = outer ?? inner;
  const commit = (next: DeskState) => {
    if (onChange) onChange(next);
    else setInner(next);
  };
  const [held, setHeld] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  // 마지막으로 만진 책이 위에 온다.
  const [stack, setStack] = useState<string[]>(() => NOAH_BOOKS.map((b) => b.id));
  const raise = (id: string) => setStack((s) => [...s.filter((x) => x !== id), id]);

  // 무대 전체를 화면에 맞춘다(책 글자 크기는 무대와 함께 줄어든다).
  const box = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.7);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const fit = () => { if (el.offsetWidth && el.offsetHeight) setScale(Math.min(el.offsetWidth / STAGE_W, el.offsetHeight / STAGE_H)); };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const units = (e: { clientX: number; clientY: number }) => {
    const r = stage.current?.getBoundingClientRect();
    if (!r || !r.width) return { x: 0, y: 0 };
    return { x: ((e.clientX - r.left) * STAGE_W) / r.width, y: ((e.clientY - r.top) * STAGE_H) / r.height };
  };

  const centerOf = (id: string) => {
    const p = placeOf(state, id)!;
    return 'slot' in p ? { ...slotCenter(p.slot, id), r: 0 } : p.desk;
  };
  // 책상에 놓을 자리: 무대 안(책장 왼쪽)으로. 책장에서 꺼낸 책(기울기 0)은 조금 비스듬히 눕힌다.
  const deskSpot = (id: string, x: number, y: number, r: number): Spot =>
    ({ x: clamp(x, 60, SHELF.left - 40), y: clamp(y, 60, STAGE_H - 60), r: Math.abs(r) < 1 ? tiltOf(id) : r });

  const place = (id: string, to: Place) => { commit(moveBook(state, id, to)); raise(id); };

  const down = (id: string) => (e: ReactPointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const u = units(e);
    const c = centerOf(id);
    stage.current?.setPointerCapture?.(e.pointerId);
    setDrag({ id, pointer: e.pointerId, sx: u.x, sy: u.y, ox: u.x - c.x, oy: u.y - c.y, x: c.x, y: c.y, moved: false });
    raise(id);
  };
  const move = (e: ReactPointerEvent) => {
    if (!drag || e.pointerId !== drag.pointer) return;
    const u = units(e);
    const moved = drag.moved || Math.hypot(u.x - drag.sx, u.y - drag.sy) > 10;
    setDrag({ ...drag, x: u.x - drag.ox, y: u.y - drag.oy, moved });
  };
  const up = (e: ReactPointerEvent) => {
    if (!drag || e.pointerId !== drag.pointer) return;
    const { id } = drag;
    setDrag(null);
    if (drag.moved) {
      // 끌어다 놓기: 책장 위면 그 칸, 아니면 책상의 그 자리(기울기는 그대로 — 책장에서 꺼낸 책은 조금 비스듬히).
      const u = units(e);
      const slot = slotAt(u.x, u.y);
      if (slot !== null) place(id, { slot });
      else place(id, { desk: deskSpot(id, drag.x, drag.y, centerOf(id).r) });
      setHeld(null);
      return;
    }
    // 누르기: 고른 책이 없으면 고르고, 같은 책이면 내려놓고, 다른 책이면 — 책장 책이면 그 칸으로(자리 바꿈), 책상 책이면 그 책을 고른다.
    if (!held || held === id) { setHeld(held === id ? null : id); return; }
    const target = placeOf(state, id);
    if (target && 'slot' in target) { place(held, target); setHeld(null); }
    else setHeld(id);
  };
  // 고른 책이 있을 때 빈 칸이나 책상 빈 곳을 누르면 거기로.
  const tapEmpty = (e: ReactPointerEvent) => {
    if (!held || drag) return;
    const u = units(e);
    const slot = slotAt(u.x, u.y);
    if (slot !== null) place(held, { slot });
    else place(held, { desk: deskSpot(held, u.x, u.y, centerOf(held).r) });
    setHeld(null);
  };

  const hoverSlot = drag?.moved ? slotAt(drag.x + drag.ox, drag.y + drag.oy) : null;

  return (
    <div className="noah-desk" ref={box}>
      <div
        className="noah-desk__stage"
        ref={stage}
        data-testid="noah-shelf"
        aria-label="Noah's desk and bookshelf"
        style={{ width: STAGE_W, height: STAGE_H, '--desk-s': scale } as CSSProperties}
        onPointerDown={tapEmpty}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => setDrag(null)}
      >
        <div className="noah-desk__shelf" style={{ left: SHELF.left, top: SHELF.top, width: SHELF.width, height: PLANK_TOP - SHELF.top } as CSSProperties} aria-hidden="true">
          {state.slots.map((id, i) => (
            <span key={i} className="noah-desk__slot" data-slot={i} data-hover={hoverSlot === i || undefined} data-filled={!!id || undefined}
              style={{ left: ROW_LEFT - SHELF.left - SHELF.border + i * SLOT_STEP }} />
          ))}
          <span className="noah-desk__plank" />
        </div>
        {stack.map((id) => {
          const book = BY_ID.get(id)!;
          const dragging = drag?.id === id && drag.moved;
          const here = centerOf(id);
          const c = dragging ? { x: drag!.x, y: drag!.y, r: hoverSlot !== null ? 0 : here.r } : here;
          const h = bookH(id);
          const inShelf = state.slots.includes(id);
          return (
            <button
              key={id}
              type="button"
              className="noah-shelf__book noah-desk__book"
              data-book={id}
              data-shelved={inShelf || undefined}
              data-held={held === id || undefined}
              data-dragging={dragging || undefined}
              aria-pressed={held === id}
              aria-label={book.title}
              style={{ '--book-h': `${h}px`, '--book-c': SPINE_COLORS[book.color], left: c.x - BOOK_W / 2, top: c.y - h / 2, transform: `rotate(${c.r}deg)` } as CSSProperties}
              onPointerDown={down(id)}
              onClick={(e) => {
                // 키보드(Enter·Space): 고르기 → 다음 빈 칸에 꽂기
                if (e.detail !== 0) return;
                if (inShelf) return;
                const free = state.slots.indexOf(null);
                if (free >= 0) place(id, { slot: free });
              }}
            >
              <StackedTitle title={book.title} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
