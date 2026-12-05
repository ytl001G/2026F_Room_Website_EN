import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useJoinedSubtitle, type SubtitleLine } from './joinedSubtitle';

const line = (lineIndex: number, html: string, joins?: unknown): SubtitleLine => ({ html, css: '', params: joins ? { joins } : {}, lineIndex, lineCount: 4 });
const JOINS = { '1': [{ ms: 500, line: 2, html: '<span class="sp sp-noah">B</span>', fx: [{ name: 'vea-mute', params: { on: true } }] }] };

describe('useJoinedSubtitle', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('앞 줄이 시작된 뒤 ms에 뒤 줄 자막으로 바꾸고 그 경계의 fx를 낸다', () => {
    const onFx = vi.fn();
    const { result } = renderHook(({ sub }) => useJoinedSubtitle(sub, onFx), { initialProps: { sub: line(1, '<span class="sp sp-vea">A</span>', JOINS) } });
    expect(result.current?.lineIndex).toBe(1);
    act(() => void vi.advanceTimersByTime(499));
    expect(onFx).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(1));
    expect(result.current).toMatchObject({ lineIndex: 2, html: '<span class="sp sp-noah">B</span>' });
    expect(onFx).toHaveBeenCalledWith({ name: 'vea-mute', params: { on: true } });
  });

  it('합친 줄이 없으면 그대로, 줄이 바뀌면 타이머를 버린다', () => {
    const onFx = vi.fn();
    const { result, rerender } = renderHook(({ sub }) => useJoinedSubtitle(sub, onFx), { initialProps: { sub: line(1, 'A', JOINS) as SubtitleLine | null } });
    rerender({ sub: line(3, 'C') });
    act(() => void vi.advanceTimersByTime(1000));
    expect(result.current?.html).toBe('C');
    expect(onFx).not.toHaveBeenCalled();
    rerender({ sub: null });
    expect(result.current).toBeNull();
  });
});
