import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { formatClearTime, RESULT_TITLE, ResultScreen } from './ResultScreen';

describe('ResultScreen — 행성 엔딩 기록 화면(2026-11-17)', () => {
  it('로고·방탈출 이름·클리어 시간·힌트 사용 횟수를 보인다', () => {
    render(<ResultScreen clearMs={4354000} hints={3} />);
    const el = document.querySelector('[data-screen="result"]');
    expect(screen.getByTestId('logo')).toBeInTheDocument();
    expect(el).toHaveTextContent(RESULT_TITLE);
    expect(el).toHaveTextContent('Clear time');
    expect(el).toHaveTextContent('Hints used');
    expect(screen.getByTestId('result-time')).toHaveTextContent('1:12:34');
    expect(screen.getByTestId('result-hints')).toHaveTextContent('3times');
  });

  it('힌트를 쓰지 않았으면 0회, 값이 없으면 자리만 둔다', () => {
    const { rerender } = render(<ResultScreen clearMs={3487999} hints={0} />);
    expect(screen.getByTestId('result-time')).toHaveTextContent('0:58:07');
    expect(screen.getByTestId('result-hints')).toHaveTextContent('0times');
    rerender(<ResultScreen />);
    expect(screen.getByTestId('result-time')).toHaveTextContent('-:--:--');
    expect(screen.getByTestId('result-hints')).toHaveTextContent(/^-$/);
  });

  it('formatClearTime: H:MM:SS, 글자로 온 숫자도 받고, 0·이상한 값은 빈 자리', () => {
    expect(formatClearTime(59_999)).toBe('0:00:59');
    expect(formatClearTime(7_425_000)).toBe('2:03:45');
    expect(formatClearTime('5400000')).toBe('1:30:00');
    expect(formatClearTime(0)).toBe('-:--:--');
    expect(formatClearTime(null)).toBe('-:--:--');
    expect(formatClearTime('abc')).toBe('-:--:--');
  });
});
