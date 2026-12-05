import { describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ColorBoxes } from './ColorBoxes';

function Harness() {
  const [l, setL] = useState(['', '', '', '', '']);
  return <ColorBoxes letters={l} onChange={setL} autoFocus />;
}
const boxes = () => Array.from(document.querySelectorAll<HTMLInputElement>('.mn-letter'));

describe('ColorBoxes', () => {
  it('ALONE를 치면 글자마다 다음 칸으로 커서가 넘어간다', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(document.activeElement).toBe(boxes()[0]);
    for (const [i, ch] of [...'ALONE'].entries()) {
      await user.keyboard(ch);
      expect(boxes().map((b) => b.value)).toEqual([...'ALONE'].map((c, j) => (j <= i ? c : '')));
      expect(document.activeElement).toBe(boxes()[Math.min(i + 1, 4)]);
    }
  });
  it('소문자로 쳐도 대문자로 차고, 다섯 칸이 다 차면 더 쳐도·화살표를 눌러도 그대로다', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.keyboard('alone');
    expect(boxes().map((b) => b.value)).toEqual([...'ALONE']);
    await user.click(boxes()[1]);
    await user.keyboard('x{ArrowRight}{Tab}');
    expect(boxes().map((b) => b.value)).toEqual([...'ALONE']);
    expect(document.activeElement).toBe(boxes()[4]); // 칸을 눌러도 다음에 칠 칸(다 찼으면 마지막)에 그대로
  });
  it('다 찬 뒤 Backspace를 누르면 바로 비워지고, 이어 누르면 앞 칸도 지운다', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.keyboard('alone{Backspace}');
    expect(boxes().map((b) => b.value)).toEqual([...'ALON', '']);
    await user.keyboard('{Backspace}');
    expect(boxes().map((b) => b.value)).toEqual([...'ALO', '', '']);
    expect(document.activeElement).toBe(boxes()[3]);
  });
  it('한글 자판(조합)으로 ㅁㅣㅐㅜㄷ를 쳐도 한 글자마다 다음 칸으로 넘어간다 — Chrome처럼 blur()가 compositionend 뒤 포커스를 지우는 경우', async () => {
    render(<Harness />);
    const realBlur = HTMLElement.prototype.blur;
    // Chrome: blur() → compositionend(입력기가 조합을 끝냄) → 그 사이 옮긴 포커스까지 지워져 포커스가 body로.
    const blur = vi.spyOn(HTMLElement.prototype, 'blur').mockImplementation(function (this: HTMLElement) {
      fireEvent.compositionEnd(this);
      realBlur.call(document.activeElement as HTMLElement);
    });
    try {
      for (const [i, jamo] of [...'ㅁㅣㅐㅜㄷ'].entries()) {
        const el = boxes()[i];
        expect(document.activeElement).toBe(el);
        fireEvent.compositionStart(el);
        fireEvent.input(el, { target: { value: jamo }, isComposing: true });
        await waitFor(() => expect(document.activeElement).toBe(boxes()[Math.min(i + 1, 4)]));
      }
      expect(boxes().map((b) => b.value)).toEqual([...'ALONE']);
    } finally {
      blur.mockRestore();
    }
  });
});
