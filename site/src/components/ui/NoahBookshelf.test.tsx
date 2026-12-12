import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ANSWERS } from '../../game/triggers';
import { BOOK_HEIGHTS, capitals, moveBook, NOAH_BOOKS, NOAH_DESK_START, NoahBookshelf, RAINBOW, shelfOrder, slotAt, titleLayout, labelBottom, minBookHeight, CAP_ROW1, CAP_ROW2, SPINE_END, LABEL_PAD, ROW_LEFT, PLANK_TOP, BOOK_W, SLOT_GAP } from './NoahBookshelf';

const read = (books: typeof NOAH_BOOKS, which: 0 | 1) => books.map((b) => capitals(b.title)[which]).join('');

describe('NoahBookshelf (문제 4 책장)', () => {
  it('높이 오름차순은 첫째 대문자로 정답 상단, 색깔순은 둘째 대문자로 정답 하단이 된다', () => {
    const byHeight = [...NOAH_BOOKS].sort((a, b) => a.height - b.height);
    const byColor = [...NOAH_BOOKS].sort((a, b) => RAINBOW.indexOf(a.color) - RAINBOW.indexOf(b.color));
    expect(read(byHeight, 0)).toBe(ANSWERS.noah1.top);
    expect(read(byColor, 1)).toBe(ANSWERS.noah1.bottom);
    for (const b of NOAH_BOOKS) expect(capitals(b.title)).toHaveLength(2);
  });

  it('책을 어떤 순서로 꽂아도 첫째 대문자끼리, 둘째 대문자끼리 같은 높이(한 줄)에 온다', () => {
    for (const b of NOAH_BOOKS) {
      const t = titleLayout(b.title);
      const bottom = labelBottom(b.title) + LABEL_PAD;
      expect(bottom + t.post).toBe(CAP_ROW2); // ESCAPE 줄: 둘째 대문자 아래끝
      expect(bottom + t.post + t.between).toBe(CAP_ROW1); // PLANET 줄: 첫째 대문자 위끝
      expect(labelBottom(b.title)).toBeGreaterThanOrEqual(SPINE_END);
    }
  });

  it('제목이 책 안에 들어가고, 높이 순위가 높을수록 확실히 더 크다', () => {
    for (const b of NOAH_BOOKS) expect(minBookHeight(b.title)).toBeLessThanOrEqual(BOOK_HEIGHTS[b.height - 1]);
    for (let i = 1; i < BOOK_HEIGHTS.length; i++) expect(BOOK_HEIGHTS[i] - BOOK_HEIGHTS[i - 1]).toBeGreaterThanOrEqual(20);
  });

  it('제목은 한 글자씩 세로로 쌓이고 대소문자는 그대로다', () => {
    render(<NoahBookshelf />);
    const chars = Array.from(screen.getByLabelText('thE grEat gatsby').querySelectorAll('.noah-shelf__ch')).map((c) => c.textContent).join('');
    expect(chars).toBe('thEgrEatgatsby');
  });

  it('처음에는 책장이 비어 있고 여섯 권 모두 책상에 흩어져 있다', () => {
    expect(NOAH_DESK_START.slots.every((x) => x === null)).toBe(true);
    expect(Object.keys(NOAH_DESK_START.desk).sort()).toEqual(NOAH_BOOKS.map((b) => b.id).sort());
    // 누워 있거나 비스듬하다 — 서 있는 책은 없다
    for (const spot of Object.values(NOAH_DESK_START.desk)) expect(Math.abs(spot.r)).toBeGreaterThan(20);
  });

  it('책을 칸에 넣고, 찬 칸에 넣으면 원래 책이 옮긴 책의 자리로 간다', () => {
    let s = moveBook(NOAH_DESK_START, 'pride', { slot: 0 });
    expect(s.slots[0]).toBe('pride');
    expect(s.desk.pride).toBeUndefined();
    s = moveBook(s, 'crime', { slot: 0 }); // 책상의 crime → 0번 칸, pride는 crime이 있던 책상 자리로
    expect(s.slots[0]).toBe('crime');
    expect(s.desk.pride).toEqual(NOAH_DESK_START.desk.crime);
    s = moveBook(s, 'gatsby', { slot: 3 });
    s = moveBook(s, 'gatsby', { slot: 0 }); // 칸끼리는 자리를 바꾼다
    expect(s.slots[0]).toBe('gatsby');
    expect(s.slots[3]).toBe('crime');
    expect(shelfOrder(s)).toEqual(['gatsby', 'crime']);
    s = moveBook(s, 'gatsby', { desk: { x: 500, y: 500, r: 10 } }); // 꺼내 책상에
    expect(s.slots[0]).toBeNull();
    expect(s.desk.gatsby).toEqual({ x: 500, y: 500, r: 10 });
  });

  it('책장 안을 가리키면 가장 가까운 칸, 밖이면 null', () => {
    expect(slotAt(ROW_LEFT + 5, PLANK_TOP - 100)).toBe(0);
    expect(slotAt(ROW_LEFT + 5 * (BOOK_W + SLOT_GAP) + 20, PLANK_TOP - 100)).toBe(5);
    expect(slotAt(300, 300)).toBeNull();
  });

  it('책을 누른 뒤 빈 칸을 누르면 꽂히고, 꽂힌 책을 누르면(다른 책을 고른 채) 자리를 바꾼다', () => {
    render(<NoahBookshelf />);
    const shelved = () => Array.from(document.querySelectorAll<HTMLElement>('[data-book][data-shelved]')).map((b) => b.dataset.book);
    expect(shelved()).toEqual([]);
    // 키보드(Enter): 다음 빈 칸에 꽂는다
    fireEvent.click(screen.getByLabelText('pride And Prejudice'), { detail: 0 });
    expect(shelved()).toEqual(['pride']);
    // 누르기: 책상 책을 고르고(눌렀다 뗌) 꽂힌 책을 누르면 서로 바꾼다
    const crime = screen.getByLabelText('crime and PuniShment');
    fireEvent.pointerDown(crime, { pointerId: 1 });
    fireEvent.pointerUp(crime, { pointerId: 1 });
    expect(crime).toHaveAttribute('aria-pressed', 'true');
    const pride = screen.getByLabelText('pride And Prejudice');
    fireEvent.pointerDown(pride, { pointerId: 1 });
    fireEvent.pointerUp(pride, { pointerId: 1 });
    expect(shelved()).toEqual(['crime']);
    expect(screen.getByLabelText('pride And Prejudice')).not.toHaveAttribute('data-shelved');
  });
});

describe('노아 로그인 화면', () => {
  it('기본(게임)에서는 화면 책장을 쓰지 않는다 — 「BOOKSHELF」 칸이 없다(2026-12-13)', async () => {
    const { LoginScreen } = await import('../screens/LoginScreen');
    render(<LoginScreen room="noah" mode="password" code={{ answer: 'PLANET·ESCAPE', layout: 'noah-dual', maxLength: 6, onResult: () => {}, successMs: 0 }} />);
    expect(screen.queryByTestId('noah-shelf-open')).toBeNull();
  });

  it('(bookshelf를 켜면) 1부 승인 차례에만 「BOOKSHELF」 칸이 있고, 누르면 책장이 화면 전체로 펼쳐진다', async () => {
    const { LoginScreen } = await import('../screens/LoginScreen');
    const { rerender } = render(<LoginScreen room="noah" mode="password" bookshelf code={{ answer: 'PLANET·ESCAPE', layout: 'noah-dual', maxLength: 6, onResult: () => {}, successMs: 0 }} />);
    expect(screen.queryByTestId('noah-shelf')).toBeNull();
    fireEvent.click(screen.getByTestId('noah-shelf-open'));
    expect(screen.getByTestId('noah-shelf-over')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('pride And Prejudice'), { detail: 0 });
    expect(screen.getByLabelText('pride And Prejudice')).toHaveAttribute('data-shelved');
    rerender(<LoginScreen room="noah" mode="direct" />);
    expect(screen.queryByTestId('noah-shelf-open')).toBeNull();
    rerender(<LoginScreen room="alex" mode="password" code={{ answer: 'STAR', onResult: () => {}, successMs: 0 }} />);
    expect(screen.queryByTestId('noah-shelf-open')).toBeNull();
  });
});
