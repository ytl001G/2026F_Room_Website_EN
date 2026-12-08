import { describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { EndingSubtitle, splitLine } from './EndingSubtitle';

const line = (text: string) => `<span class="sp sp-lily sp-end" data-name="릴리">${text}</span>`;

describe('EndingSubtitle', () => {
  it('대사 줄이 보이고(메모·쉼 줄은 빼고), 줄이 끝나면 글을 남긴 채 흐려지며, 다음 줄이 오면 다시 보인다', () => {
    const { rerender } = render(<EndingSubtitle html={null} css="" />);
    expect(screen.queryByTestId('ending-subtitle')).toBeNull(); // 아직 엔딩 자막이 없으면 아무것도 그리지 않는다
    rerender(<EndingSubtitle html={'<span class="sp sp-eva sp-memo">메모</span>'} css="" />);
    expect(screen.queryByTestId('ending-subtitle')).toBeNull(); // 화면에 글로 뜨는 메모는 띄우지 않는다
    rerender(<EndingSubtitle html={'<span class="sp sp-empty"></span>'} css="" />);
    expect(screen.queryByTestId('ending-subtitle')).toBeNull(); // 쉼 줄도
    rerender(<EndingSubtitle html={line('첫 줄')} css="" />);
    const box = screen.getByTestId('ending-subtitle');
    expect(box).toHaveAttribute('data-visible');
    expect(box).toHaveTextContent('첫 줄');
    rerender(<EndingSubtitle html={null} css="" />); // 줄이 끝남
    expect(box).not.toHaveAttribute('data-visible');
    expect(box).toHaveTextContent('첫 줄'); // 글은 남은 채 흐려진다
    rerender(<EndingSubtitle html={line('둘째 줄')} css="" />);
    expect(box).toHaveAttribute('data-visible');
    expect(box).toHaveTextContent('둘째 줄');
  });

  it('나눔 지점(params.splits)이 있는 줄은 앞부분을 먼저, ms 뒤에 뒷부분을 띄운다', () => {
    vi.useFakeTimers();
    const params = { splits: { '3': { at: 6, ms: 1200 } } };
    render(<EndingSubtitle html={line('첫 부분이고 뒷부분이다')} css="" params={params} lineIndex={3} />);
    const box = screen.getByTestId('ending-subtitle');
    expect(box).toHaveTextContent('첫 부분이고');
    expect(box).not.toHaveTextContent('뒷부분이다');
    act(() => vi.advanceTimersByTime(1200));
    expect(box).toHaveTextContent('뒷부분이다');
    expect(box).not.toHaveTextContent('첫 부분이고');
    vi.useRealTimers();
  });

  it('splitLine: 같은 span으로 둘로 나누고 사이 공백은 버린다(안에 다른 태그가 있거나 끝 지점이면 나누지 않는다)', () => {
    expect(splitLine(line('가나 다라'), 2)).toEqual([line('가나'), line('다라')]);
    expect(splitLine(line('가나'), 0)).toBeNull();
    expect(splitLine(line('가나'), 2)).toBeNull();
    expect(splitLine('<span class="sp sp-end">가<b>나</b></span>', 1)).toBeNull();
  });
});
