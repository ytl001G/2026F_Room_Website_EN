import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ANSWERS } from '../../game/triggers';
import { BOOK_HEIGHTS, capitals, NOAH_BOOKS, NOAH_SHELF_START, NoahBookshelf, RAINBOW, swapBooks, titleLayout, labelBottom, minBookHeight, CAP_ROW1, CAP_ROW2, SPINE_END, LABEL_PAD } from './NoahBookshelf';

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

  it('처음 꽂힌 순서는 높이순도 색깔순도 아니다', () => {
    const start = NOAH_SHELF_START.map((id) => NOAH_BOOKS.find((b) => b.id === id)!);
    expect(read(start, 0)).not.toBe(ANSWERS.noah1.top);
    expect(read(start, 1)).not.toBe(ANSWERS.noah1.bottom);
  });

  it('책을 누르고 다른 책을 누르면 두 권의 자리가 바뀐다', () => {
    render(<NoahBookshelf />);
    const order = () => Array.from(document.querySelectorAll<HTMLElement>('[data-book]')).map((b) => b.dataset.book);
    expect(order()).toEqual(NOAH_SHELF_START);
    fireEvent.pointerDown(screen.getByLabelText('pride And Prejudice'));
    expect(screen.getByLabelText('pride And Prejudice')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.pointerDown(screen.getByLabelText('crime and PuniShment'));
    expect(order()).toEqual(swapBooks(NOAH_SHELF_START, 'pride', 'crime'));
    expect(screen.getByLabelText('pride And Prejudice')).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('노아 로그인 화면', () => {
  it('1부 승인 차례에만 「BOOKSHELF」 칸이 있고, 누르면 책장이 화면 전체로 펼쳐진다', async () => {
    const { LoginScreen } = await import('../screens/LoginScreen');
    const { rerender } = render(<LoginScreen room="noah" mode="password" code={{ answer: 'PLANET·ESCAPE', layout: 'noah-dual', maxLength: 6, onResult: () => {}, successMs: 0 }} />);
    expect(screen.queryByTestId('noah-shelf')).toBeNull();
    fireEvent.click(screen.getByTestId('noah-shelf-open'));
    expect(screen.getByTestId('noah-shelf-over')).toBeInTheDocument();
    fireEvent.pointerDown(screen.getByLabelText('pride And Prejudice'));
    fireEvent.pointerDown(screen.getByLabelText('crime and PuniShment'));
    const swapped = swapBooks(NOAH_SHELF_START, 'pride', 'crime');
    const order = () => Array.from(document.querySelectorAll<HTMLElement>('.noah-shelf [data-book]')).map((b) => b.dataset.book);
    expect(order()).toEqual(swapped);
    rerender(<LoginScreen room="noah" mode="direct" />);
    expect(screen.queryByTestId('noah-shelf-open')).toBeNull();
    rerender(<LoginScreen room="alex" mode="password" code={{ answer: 'STAR', onResult: () => {}, successMs: 0 }} />);
    expect(screen.queryByTestId('noah-shelf-open')).toBeNull();
  });
});
