import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { useReadingScroll } from './useReadingScroll';

afterEach(() => vi.restoreAllMocks());
function Fixture({ cue, ready }: { cue: string | null; ready: (id: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useReadingScroll(ref, cue, ready);
  return <div ref={ref} data-reading-scroll><p data-paragraph="first">first</p><p data-paragraph="last">last</p></div>;
}
describe('reading viewport', () => {
  it('positions within the scaled document, acknowledges afterward, and leaves manual scroll alone between cues', () => {
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400);
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(1400);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return { top: this.dataset.paragraph === 'last' ? 300 : 100, height: 200 } as DOMRect;
    });
    const browserScroll = vi.spyOn(window, 'scrollTo');
    const positions: number[] = [];
    const ready = vi.fn(() => positions.push(document.querySelector('[data-reading-scroll]')!.scrollTop));
    const { rerender, unmount } = render(<Fixture cue="last" ready={ready} />);
    const viewport = document.querySelector('[data-reading-scroll]')!;
    expect(positions).toEqual([320]); // 2x CSS scale, with a 20% reading margin
    viewport.scrollTop = 45;
    rerender(<Fixture cue="last" ready={ready} />);
    expect(viewport.scrollTop).toBe(45);
    expect(ready).toHaveBeenCalledOnce();
    rerender(<Fixture cue="missing" ready={ready} />);
    expect(ready).toHaveBeenCalledOnce();
    rerender(<Fixture cue={null} ready={ready} />);
    rerender(<Fixture cue="first" ready={ready} />);
    expect(viewport.scrollTop).toBe(0);
    expect(ready).toHaveBeenLastCalledWith('first');
    expect(browserScroll).not.toHaveBeenCalled();
    unmount();
  });
});
