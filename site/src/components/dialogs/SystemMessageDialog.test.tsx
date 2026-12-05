import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SystemMessageDialog } from './SystemMessageDialog';

describe('SystemMessageDialog', () => {
  it('닫혀 있으면 아무것도 그리지 않는다', () => {
    render(<SystemMessageDialog open={false} message="숨김" />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('일반 변형은 SYSTEM 태그와 기본 제목을 쓴다', () => {
    render(<SystemMessageDialog open message="안녕" />);
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAttribute('data-variant', 'info');
    expect(screen.getByText('SYSTEM')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'System Message' })).toBeInTheDocument();
    expect(screen.getByText('안녕')).toBeInTheDocument();
  });

  it('오류 변형은 ERROR 태그와 오류 제목을 쓴다', () => {
    render(<SystemMessageDialog open variant="error" message="실패" />);
    expect(screen.getByRole('dialog')).toHaveAttribute('data-variant', 'error');
    expect(screen.getByText('ERROR')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Error' })).toBeInTheDocument();
  });

  it('확인 버튼이 onConfirm을 부르고 바깥 클릭은 아무 일도 하지 않는다', async () => {
    const onConfirm = vi.fn();
    render(<SystemMessageDialog open message="확인?" confirmLabel="진행" onConfirm={onConfirm} />);
    await userEvent.click(screen.getByTestId('dialog-overlay'));
    expect(onConfirm).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: '진행' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('열리면 확인 버튼에 포커스가 간다', () => {
    render(<SystemMessageDialog open message="포커스" />);
    expect(screen.getByRole('button', { name: 'OK' })).toHaveFocus();
  });
});
