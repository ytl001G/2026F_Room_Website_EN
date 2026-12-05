import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { FX_MS } from '../fx/timing';
import { PLANET_MEMO, SignalScreen } from './SignalScreen';

describe('SignalScreen', () => {
  afterEach(() => vi.useRealTimers());

  it('step이 없으면 타이머로 실행 문구 → 메모 → 송출을 진행한다(새로고침·건너뛰기 폴백)', () => {
    vi.useFakeTimers();
    const { container } = render(<SignalScreen />);
    const phase = () => container.querySelector('[data-screen="signal"]')?.getAttribute('data-phase');
    expect(phase()).toBe('intro');
    act(() => void vi.advanceTimersByTime(FX_MS.signalIntro + 10));
    expect(phase()).toBe('memo');
    for (let i = 0; i < PLANET_MEMO.length; i++) act(() => void vi.advanceTimersByTime(FX_MS.signalMemoLine + 10));
    expect(phase()).toBe('transmit');
  });

  it('step이 있으면 서버가 정한 단계만 보이고 타이머는 진행하지 않는다', () => {
    vi.useFakeTimers();
    const { container, rerender } = render(<SignalScreen step="intro" />);
    const phase = () => container.querySelector('[data-screen="signal"]')?.getAttribute('data-phase');
    act(() => void vi.advanceTimersByTime(FX_MS.signalIntro * 3));
    expect(phase()).toBe('intro');
    rerender(<SignalScreen step={0} />);
    expect(screen.getByTestId('signal-memo').querySelectorAll('p')).toHaveLength(1);
    act(() => void vi.advanceTimersByTime(FX_MS.signalMemoLine * 10));
    expect(screen.getByTestId('signal-memo').querySelectorAll('p')).toHaveLength(1);
    rerender(<SignalScreen step={3} />);
    expect(screen.getByTestId('signal-memo').querySelectorAll('p')).toHaveLength(4);
    rerender(<SignalScreen step="transmit" />);
    expect(phase()).toBe('transmit');
  });

  it('타이머로 진행 중에 step이 오면 남은 타이머가 취소된다', () => {
    vi.useFakeTimers();
    const { container, rerender } = render(<SignalScreen />);
    act(() => void vi.advanceTimersByTime(FX_MS.signalIntro + 10)); // memo 0
    rerender(<SignalScreen step={1} />);
    act(() => void vi.advanceTimersByTime(FX_MS.signalMemoLine * 10));
    expect(container.querySelector('[data-screen="signal"]')?.getAttribute('data-phase')).toBe('memo');
    expect(screen.getByTestId('signal-memo').querySelectorAll('p')).toHaveLength(2);
  });
});
