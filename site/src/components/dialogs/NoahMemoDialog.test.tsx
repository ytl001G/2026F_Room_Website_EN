import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { roomContent } from '../../game/content';
import { NoahMemoDialog } from './NoahMemoDialog';
import { FakeInput } from './FakeInput';
import { ReportPasswordPanel } from './ReportPasswordPanel';

const memo = (stage: string) => roomContent('noah', stage)[0].docs.find((d) => d.id === 'memo')!;

describe('노아 메모와 공통 입력창', () => {
  it('최신 추가 잠금은 메모를 유지하고 가짜 입력창 없이 닫기를 막는다', () => {
    render(<NoahMemoDialog doc={memo('extra-wait')} extraLocked onClose={vi.fn()} />);
    expect(screen.getByText('somewhere else')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByTestId('fake-input')).toBeNull();
  });
  it('일반·선입력 원문과 서버 문단 id를 구분하고 다른 곳만 노란 단서로 표시한다', () => {
    const { rerender } = render(<NoahMemoDialog doc={memo('open')} />);
    expect(document.querySelector('[data-paragraph="nm-1"]')).toHaveTextContent("I moved the information I have somewhere else. Don't bother looking for it.");
    expect(document.querySelector('[data-paragraph="nm-1"]')).toHaveClass('record-noah-font');
    expect(screen.getByText('somewhere else')).toHaveClass('noah-memo__clue');
    rerender(<NoahMemoDialog doc={memo('open-early')} />);
    expect(document.querySelectorAll('[data-paragraph]')).toHaveLength(3);
    expect(document.querySelector('[data-paragraph="nm-1"]')).toHaveTextContent('Everything I know is inside "the optimal solution". If you can\'t find that, this is where it ends.');
    expect(document.querySelector('[data-paragraph="nm-2"]')).toHaveTextContent("…What? You already opened it?");
    expect(screen.queryByText('somewhere else')).toBeNull();
  });

  it('가짜 입력창은 실제 보고서 입력창과 같은 클래스·폼 구성을 재사용한다', () => {
    const { container } = render(<><ReportPasswordPanel linked="noah" /><FakeInput /></>);
    const [real, fake] = Array.from(container.querySelectorAll('.report-password-panel'));
    expect(fake.className).toBe(real.className);
    expect(fake.querySelector('form')?.className).toBe(real.querySelector('form')?.className);
    expect(fake.querySelector('input')?.className).toBe(real.querySelector('input')?.className);
    expect(fake.querySelector('button')?.className).toBe(real.querySelector('button')?.className);
    expect(fake.textContent).toBe(real.textContent);
  });

  it('타이핑·붙여넣기·드롭·한글 조합·제출로 글자를 넣을 수 없고 시도 시 안내 콜백을 보낸다', async () => {
    const attempt = vi.fn();
    render(<FakeInput onKey={attempt} />);
    const input = screen.getByLabelText('Extra lock input');
    await userEvent.type(input, 'BRAIN{enter}');
    fireEvent.paste(input, { clipboardData: { getData: () => '최적해' } });
    fireEvent.drop(input, { dataTransfer: { getData: () => '최적해' } });
    fireEvent.compositionStart(input, { data: '최' });
    await userEvent.click(screen.getByRole('button', { name: 'Enter' }));
    expect(input).toHaveValue('');
    expect(input).toHaveAttribute('readonly');
    expect(attempt).toHaveBeenCalled();
    const before = attempt.mock.calls.length;
    fireEvent.keyDown(input, { key: 'Tab' });
    expect(attempt).toHaveBeenCalledTimes(before); // 키보드 포커스 이동은 가두지 않는다.
  });
});
