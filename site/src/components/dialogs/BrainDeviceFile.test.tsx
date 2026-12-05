import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrainDeviceFile } from './BrainDeviceFile';

afterEach(() => vi.restoreAllMocks());

const next = () => userEvent.click(screen.getByRole('button', { name: 'Next page' }));

describe('에바 ‘뇌파 장치’ 파일(바인더)', () => {
  it('1·2장 = 공동연구 | 머리띠 화살표, 3·4장 = ‘나는 누구지?’ | 파형 + 실행 버튼(2026-11-16 기본 배치)', async () => {
    const onButton = vi.fn();
    const onClose = vi.fn();
    render(<BrainDeviceFile onButton={onButton} onClose={onClose} />);
    expect(screen.getByRole('heading', { name: 'Memo' })).toBeInTheDocument();
    // 1·2장: 공동연구 + 복구 실험 결과만, 가운데에 놓인다(두 장 어느 쪽 슬롯에도 글이 없다).
    const center = document.querySelector('.brain-file__center')!;
    expect(center.querySelector('.brain-file__wide')!.firstElementChild).toHaveTextContent('Ophelia Green, Eva Pelonor'); // 오펠리아 보고서 공동 연구 머리말과 같게(이름만 각자 색)
    for (const id of ['er-1', 'er-2', 'er-3']) expect(center.querySelectorAll(`[data-paragraph="${id}"]`)).toHaveLength(1);
    expect(document.querySelector('[data-slot] [data-paragraph]')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Planet Day 46' })).toBeInTheDocument();
    expect(document.querySelector('[data-paragraph="pm-1"]')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Run Brainwave Device' })).toBeNull();
    expect(screen.getByTestId('brain-hint')).toHaveTextContent('Next page'); // 오른쪽: 머리띠 그림 + 다음 장 화살표
    expect(screen.getByText('1 / 2')).toBeInTheDocument();

    await next();
    expect(screen.getByText('2 / 2')).toBeInTheDocument();
    // 3·4장: 왼쪽 ‘나는 누구지?’ 메모, 오른쪽 파형 + 실행 버튼.
    const memo = document.querySelector('.brain-file__center .brain-file__wide[data-sheet="memo"]')!;
    expect(screen.getByRole('heading', { name: 'Who am I?' })).toBeInTheDocument();
    for (const id of ['pm-1', 'pm-2', 'pm-3']) expect(memo.querySelectorAll(`[data-paragraph="${id}"]`)).toHaveLength(1);
    expect(document.querySelector('[data-paragraph="er-1"]')).toBeNull();
    expect(screen.getByRole('button', { name: 'Run Brainwave Device' }).closest('.brain-file__wide')).toBeNull();
    expect(screen.getByRole('button', { name: 'Run Brainwave Device' }).closest('.brain-file__hint')).not.toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Run Brainwave Device' }));
    expect(onButton).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.queryByRole('button', { name: '강제 실행' })).toBeNull();
  });

  it('버튼은 끌 수 있고, 하이라이트는 켜진 버튼에만, 누를 수 있으면 넘기기 화살표가 맥동하고, 디버그 버튼은 꺼져 있어도 실행한다', async () => {
    const onButton = vi.fn();
    const { rerender } = render(<BrainDeviceFile buttonDisabled buttonAttention onButton={onButton} />);
    expect(screen.getByRole('button', { name: 'Next page' })).not.toHaveAttribute('data-attention');
    await next();
    const run = screen.getByRole('button', { name: 'Run Brainwave Device' });
    expect(run).toBeDisabled();
    expect(run).not.toHaveClass('is-attention');
    rerender(<BrainDeviceFile buttonDisabled buttonAttention debug onButton={onButton} />);
    await userEvent.click(screen.getByRole('button', { name: '강제 실행' }));
    expect(onButton).toHaveBeenCalledOnce();
    rerender(<BrainDeviceFile buttonAttention onButton={onButton} />);
    expect(screen.getByRole('button', { name: 'Run Brainwave Device' })).toHaveClass('is-attention');
    await userEvent.click(screen.getByRole('button', { name: 'Previous page' }));
    expect(screen.getByRole('button', { name: 'Next page' })).toHaveAttribute('data-attention', 'true');
  });

  it('비아 낭독 강조를 따라 그 문단이 있는 펼침(er = 1·2장, pm = 3·4장)으로 가서 놓인 뒤 알린다(같은 신호가 수동 탐색을 되돌리지 않는다)', async () => {
    const ready = vi.fn();
    const { rerender } = render(<BrainDeviceFile highlightId="er-1" onReadingReady={ready} />);
    expect(document.querySelector('[data-paragraph="er-1"]')).toHaveAttribute('data-highlight', 'true');
    expect(ready).toHaveBeenLastCalledWith('er-1');
    rerender(<BrainDeviceFile highlightId="pm-3" onReadingReady={ready} />);
    expect(screen.getByText('2 / 2')).toBeInTheDocument();
    expect(document.querySelector('[data-paragraph="pm-3"]')).toHaveAttribute('data-highlight', 'true');
    expect(ready).toHaveBeenLastCalledWith('pm-3');
    await userEvent.click(screen.getByRole('button', { name: 'Previous page' }));
    rerender(<BrainDeviceFile highlightId="pm-3" onReadingReady={ready} />);
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
    expect(ready).toHaveBeenCalledTimes(2);
  });

  it('오펠리아 보고서와 같은 드래그 책: 가로로 밀어 넘기고(선택 상자 없음), 넘길 때 장이 넘어가며, 낭독 강조는 그 문단이 있는 장으로 돌아온다', () => {
    const ready = vi.fn();
    const { rerender } = render(<BrainDeviceFile onReadingReady={ready} />);
    const binder = document.querySelector<HTMLElement>('.report-binder')!;
    vi.spyOn(binder, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 600, 300));
    const touch = { pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0 };
    const swipe = (from: number, to: number) => {
      const sheet = document.querySelector('[data-slot="left"]')!;
      fireEvent.pointerDown(sheet, { ...touch, clientX: from, clientY: 150 });
      fireEvent.pointerMove(sheet, { ...touch, clientX: (from + to) / 2, clientY: 150 });
      expect(document.querySelector('.report-selection-box')).toBeNull();
      fireEvent.pointerUp(sheet, { ...touch, clientX: to, clientY: 150 });
    };
    swipe(400, 100);
    expect(screen.getByText('2 / 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Run Brainwave Device' })).toBeInTheDocument();
    // 넘김이 끝날 때까지 가운데 내용은 숨겨진다(장 두 개에 걸친 내용이라 넘기는 동안은 그리지 않는다).
    const turn = document.querySelector('.report-turn')!;
    expect(turn).toHaveAttribute('data-moving', 'right');
    expect(document.querySelector('.brain-file__center')).toHaveAttribute('data-turning', 'true');
    // 비아가 er-2를 짚으면 넘김 없이 그 문단이 있는 1·2장으로 돌아와 보인다.
    rerender(<BrainDeviceFile highlightId="er-2" onReadingReady={ready} />);
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
    // 비아가 읽으며 넘길 때도 넘김 애니메이션이 있고, 넘김이 끝난 뒤에야 놓였다고 알린다.
    expect(document.querySelector('.report-turn')).toHaveAttribute('data-moving', 'left');
    expect(ready).not.toHaveBeenCalledWith('er-2');
    // (jsdom은 animationend를 만들지 못해 넘김이 끝난 뒤의 알림은 여기서 확인하지 못한다.)
    expect(document.querySelector('[data-paragraph="er-2"]')).toHaveAttribute('data-highlight', 'true');
    // 끝에서 더 밀어도 넘기지 않고, 반대로 밀면 왼쪽 장이 넘어간다.
    swipe(100, 400);
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
    swipe(400, 100);
    swipe(100, 400);
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
  });

  it('대사 재생 중(.game[data-busy])에는 밀어도 넘기지 않는다', () => {
    const game = document.createElement('div');
    game.className = 'game';
    game.dataset.busy = 'true';
    document.body.append(game);
    render(<BrainDeviceFile />, { container: game });
    const sheet = document.querySelector('[data-slot="left"]')!;
    const touch = { pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0 };
    fireEvent.pointerDown(sheet, { ...touch, clientX: 400, clientY: 150 });
    fireEvent.pointerUp(sheet, { ...touch, clientX: 100, clientY: 150 });
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
    game.remove();
  });
});
