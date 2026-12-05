import { describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PasswordDialog } from '../dialogs/PasswordDialog';
import { CodeBoxes, hangulToKeys, toCode } from './CodeBoxes';
import { SoftKeyboardHost } from './SoftKeyboard';

function Harness({ length = 4, numeric = false, onFull }: { length?: number; numeric?: boolean; onFull?: () => void }) {
  const [v, setV] = useState('');
  return <CodeBoxes label="암호" length={length} value={v} onChange={setV} numeric={numeric} onFull={onFull} />;
}

describe('CodeBoxes', () => {
  it('글자 수만큼 칸을 그리고, 입력은 대문자로 칸을 채운다(공백·기호는 버리고 칸 수에서 멈춘다)', async () => {
    const onFull = vi.fn();
    render(<Harness onFull={onFull} />);
    const cells = () => Array.from(document.querySelectorAll('.code-boxes__cell')).map((c) => c.textContent);
    expect(cells()).toEqual(['', '', '', '']);
    await userEvent.type(screen.getByLabelText('암호'), ' s-t ar x');
    expect(screen.getByLabelText('암호')).toHaveValue('STAR');
    expect(cells()).toEqual(['S', 'T', 'A', 'R']);
    expect(onFull).toHaveBeenCalledTimes(1);
    await userEvent.type(screen.getByLabelText('암호'), '{backspace}');
    expect(cells()).toEqual(['S', 'T', 'A', '']);
  });

  it('숫자 칸은 숫자만 받는다', async () => {
    render(<Harness numeric />);
    await userEvent.type(screen.getByLabelText('암호'), '4a6-1x0');
    expect(screen.getByLabelText('암호')).toHaveValue('4610');
  });

  it('한글 자판으로 친 글자는 두벌식 자리의 영문으로 바꾼다(태블릿 키보드가 한글 상태여도 코드가 들어간다)', () => {
    expect(hangulToKeys('ㄴㅅㅁㄱ')).toBe('star');
    expect(toCode('ㅔㅣ묻ㅅ', 6)).toBe('PLANET');
    expect(toCode('ㄷㄴㅊㅁㅔㄷ', 6)).toBe('ESCAPE');
    render(<Harness />);
    fireEvent.change(screen.getByLabelText('암호'), { target: { value: 'ㄴㅅㅁㄱ' } });
    expect(screen.getByLabelText('암호')).toHaveValue('STAR');
  });

  it('한글 자판 조합 중에도 칸에 영문을 그리고 밝은 칸이 바로 다음 칸으로 넘어간다(조합 글자는 건드리지 않는다)', () => {
    render(<Harness />);
    const input = screen.getByLabelText('암호');
    act(() => input.focus());
    fireEvent.compositionStart(input);
    fireEvent.input(input, { target: { value: 'ㄴ' }, isComposing: true });
    const cells = Array.from(document.querySelectorAll('.code-boxes__cell'));
    expect(cells.map((c) => c.textContent)).toEqual(['S', '', '', '']);
    expect(cells[1]).toHaveAttribute('data-active');
    expect(input).toHaveValue('ㄴ');
  });

  it('한글 자판으로 ㄷ 다음 ㄴ(E·S): 앞 글자가 확정되며 바로 새 조합이 시작돼도 E가 지워지지 않는다(2026-11-14 노아 둘째 줄 버그)', () => {
    render(<Harness length={6} />);
    const input = screen.getByLabelText('암호') as HTMLInputElement;
    act(() => input.focus());
    fireEvent.compositionStart(input);
    fireEvent.input(input, { target: { value: 'ㄷ' }, isComposing: true });
    // ㄴ은 ㄷ에 붙지 않는다: IME가 ㄷ을 확정(compositionend)하고 같은 키로 ㄴ 조합을 시작한다.
    fireEvent.compositionEnd(input, { target: { value: 'ㄷ' } });
    expect(input.value).toBe('ㄷ'); // 입력칸을 영문(E)으로 바꿔 쓰지 않는다 — 바꿔 쓰면 이어지는 조합이 앞 글자를 덮었다
    fireEvent.compositionStart(input);
    fireEvent.input(input, { target: { value: 'ㄷㄴ' }, isComposing: true });
    fireEvent.compositionEnd(input, { target: { value: 'ㄷㄴ' } });
    const cells = Array.from(document.querySelectorAll('.code-boxes__cell')).map((c) => c.textContent);
    expect(cells.slice(0, 3)).toEqual(['E', 'S', '']);
    fireEvent.blur(input);
    expect(input).toHaveValue('ES');
  });

  it('빈 칸에서 Backspace면 onEmptyBackspace(노아 이중 칸: 윗줄로)', () => {
    const back = vi.fn();
    render(<CodeBoxes label="하단 암호" length={6} value="" onChange={() => {}} onEmptyBackspace={back} />);
    fireEvent.keyDown(screen.getByLabelText('하단 암호'), { key: 'Backspace' });
    expect(back).toHaveBeenCalledTimes(1);
  });
});

describe('CodeBoxes 엔터', () => {
  it('노아 이중 칸: 제출 버튼이 없어도(화면 키보드) 엔터로 제출한다', async () => {
    const onResult = vi.fn();
    render(<SoftKeyboardHost><PasswordDialog open theme="noah" layout="noah-dual" answer="PLANET·ESCAPE" onResult={onResult} successMs={0} /></SoftKeyboardHost>);
    expect(document.querySelector('button[type=submit]')).toBeNull(); // 화면 키보드면 제출 버튼이 없다
    await userEvent.type(screen.getByLabelText('Upper password'), 'PLANET');
    await userEvent.type(screen.getByLabelText('Lower password'), 'ESCAPE{Enter}');
    expect(onResult).toHaveBeenCalled();
  });
});
