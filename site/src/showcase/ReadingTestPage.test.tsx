import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ReadingTestPage } from './ReadingTestPage';
import { readingScenarios } from './readingScenarios';
import { parseHash, toHash } from './router';

afterEach(() => vi.useRealTimers());
describe('dedicated reading rehearsal', () => {
  it('has a direct route and all cue fixtures refer to real, unlocked content', () => {
    expect(parseHash('#/reading-test')).toEqual({ page: 'reading-test' });
    expect(toHash({ page: 'reading-test' })).toBe('#/reading-test');
    for (const scene of readingScenarios) {
      const paragraphs = scene.doc.paragraphs ?? scene.doc.sections?.filter((s) => !s.locked).flatMap((s) => s.pages?.flatMap((p) => p.paragraphs) ?? s.paragraphs ?? []) ?? [];
      for (const cue of scene.cues) expect(paragraphs.some((p) => p.id === cue.id)).toBe(true);
    }
  });
  it('runs all 13 placements, then clears the highlight without changing game state', () => {
    vi.useFakeTimers();
    const { unmount } = render(<ReadingTestPage />);
    fireEvent.click(screen.getByRole('button', { name: '전체 자동 테스트' }));
    const expected = readingScenarios.flatMap((s) => s.cues.map((c) => c.id));
    for (const id of expected) {
      expect(document.querySelector('[data-highlight="true"]')).toHaveAttribute('data-paragraph', id);
      act(() => vi.advanceTimersByTime(2200));
    }
    expect(screen.getByRole('heading', { name: '배치 확인 13 / 13' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('재생 완료');
    expect(document.querySelector('[data-highlight="true"]')).toBeNull();
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
  it('pauses, steps, switches scenes, and closes/reopens without old playback continuing', () => {
    vi.useFakeTimers();
    render(<ReadingTestPage />);
    fireEvent.click(screen.getByRole('button', { name: '전체 자동 테스트' }));
    fireEvent.click(screen.getByRole('button', { name: '일시정지' }));
    act(() => vi.advanceTimersByTime(10000));
    expect(document.querySelector('[data-highlight="true"]')).toHaveAttribute('data-paragraph', 'j33-2');
    fireEvent.click(screen.getByRole('button', { name: '다음 구간' }));
    expect(document.querySelector('[data-highlight="true"]')).toHaveAttribute('data-paragraph', 'j41-2');
    fireEvent.change(screen.getByLabelText('테스트 화면'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: '이 화면 다시 시작' }));
    expect(document.querySelector('[data-highlight="true"]')).toHaveAttribute('data-paragraph', 'nm-1');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    act(() => vi.advanceTimersByTime(10000));
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '다시 열기' }));
    expect(document.querySelector('[data-highlight="true"]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '이 화면 다시 시작' }));
    fireEvent.click(screen.getByRole('button', { name: '중단·초기화' }));
    act(() => vi.advanceTimersByTime(10000));
    expect(document.querySelector('[data-highlight="true"]')).toBeNull();
  });
});
