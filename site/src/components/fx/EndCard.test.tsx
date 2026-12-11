import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { END_CARD_RETRY, END_CARD_TITLE, EndCard } from './EndCard';
import { FX_MS } from './timing';

describe('EndCard', () => {
  it('행성 엔딩(retry 없음)은 끝 문구만 있고 질문이 없다', () => {
    render(<EndCard />);
    expect(screen.getByTestId('end-card')).toHaveTextContent(END_CARD_TITLE);
    expect(screen.queryByTestId('end-card-ask')).toBeNull();
  });

  it('탈출 엔딩: 잠시 뒤 질문이 열리고, 예는 onRetry를 부르고, 아니오는 질문만 거두고 onNo를 부른다', () => {
    vi.useFakeTimers();
    const onRetry = vi.fn();
    const onNo = vi.fn();
    const { unmount } = render(<EndCard retry onRetry={onRetry} onNo={onNo} />);
    const ask = screen.getByTestId('end-card-ask');
    expect(ask).not.toHaveAttribute('data-open'); // 자리는 잡혀 있지만 아직 열리지 않았다
    act(() => void vi.advanceTimersByTime(FX_MS.endCardPrompt));
    expect(ask).toHaveAttribute('data-open');
    expect(ask).toHaveTextContent(END_CARD_RETRY);
    fireEvent.click(screen.getByTestId('end-card-no'));
    expect(ask).not.toHaveAttribute('data-open');
    expect(screen.getByTestId('end-card')).toHaveTextContent(END_CARD_TITLE); // 카드는 그대로
    expect(onRetry).not.toHaveBeenCalled();
    expect(onNo).toHaveBeenCalledTimes(1);
    unmount();
    const again = render(<EndCard retry onRetry={onRetry} />);
    act(() => void vi.advanceTimersByTime(FX_MS.endCardPrompt));
    fireEvent.click(screen.getByTestId('end-card-yes'));
    expect(onRetry).toHaveBeenCalledTimes(1);
    again.unmount();
    vi.useRealTimers();
  });
});

describe('EndCard credits — 행성 엔딩 크레딧(2026-11-16)', () => {
  it('크레딧이 먼저 올라가고(명단·녹음 인물), rollMs 뒤 끝 카드 문구가 뜬다. 다시 시도 질문은 없다', () => {
    vi.useFakeTimers();
    try {
      render(<EndCard credits rollMs={5000} />);
      expect(screen.getByTestId('end-credits')).toBeInTheDocument();
      expect(screen.queryByText(END_CARD_TITLE)).not.toBeInTheDocument();
      expect(screen.getByText('NPC Lead')).toBeInTheDocument();
      expect(screen.getByText('조예린')).toBeInTheDocument();
      expect(screen.getByText('PUPLE members')).toBeInTheDocument();
      // 「Lever — 윤예준」 장이 두 번(2026-11-18): 둘 다 화면 한 장 전체, 뒤에 레버 그림
      const levers = screen.getAllByText('Lever').map((el) => el.closest('section'));
      expect(levers).toHaveLength(2);
      levers.forEach((sec) => expect(sec).toHaveTextContent('윤예준'));
      const arts = screen.getAllByTestId('end-credits-art');
      levers.forEach((sec, i) => { expect(sec).toHaveAttribute('data-page', 'true'); expect(sec).toContainElement(arts[i]); });
      expect(screen.getByText('NPC').closest('section')).not.toHaveAttribute('data-page');
      act(() => { vi.advanceTimersByTime(5000); });
      expect(screen.queryByTestId('end-credits')).not.toBeInTheDocument();
      expect(screen.getByText(END_CARD_TITLE)).toBeInTheDocument();
      expect(screen.getByTestId('end-card')).toHaveAttribute('data-after-credits', 'true');
      expect(screen.queryByTestId('end-card-ask')).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});
