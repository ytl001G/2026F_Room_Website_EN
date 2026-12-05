import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { CubeProgramDialog } from './CubeProgramDialog';

afterEach(() => vi.useRealTimers());
describe('cube popup input isolation', () => {
  it('renders all physical stickers with no face text and ignores unrelated keys, held keys and disabled input', () => {
    vi.useFakeTimers();
    const { rerender, unmount } = render(<CubeProgramDialog inputEnabled={false} />);
    const input = screen.getByLabelText('Cube keyboard input');
    expect(document.querySelectorAll('[data-cubie]')).toHaveLength(26);
    expect(document.querySelectorAll('.cube-sticker')).toHaveLength(54);
    expect(new Set(Array.from(document.querySelectorAll('[data-color]')).map((e) => e.getAttribute('data-color'))).size).toBe(6);
    expect(document.querySelector('.cube-orbit')).toHaveTextContent('');
    fireEvent.keyDown(input, { key: 'a' });
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
    rerender(<CubeProgramDialog />);
    for (const key of ['Enter', 'Backspace', '한', '1']) fireEvent.keyDown(input, { key });
    fireEvent.keyDown(input, { key: 'a', repeat: true });
    fireEvent.keyDown(input, { key: 'v', ctrlKey: true });
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
    fireEvent.keyDown(input, { key: 'a' });
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
    expect(document.querySelectorAll('[data-turning="true"]').length).toBeGreaterThan(0);
    act(() => vi.runAllTimers());
    expect(input).toHaveAttribute('data-turns', '1');
    unmount(); expect(vi.getTimerCount()).toBe(0);
  });
  it('keyboard slides in only after the first Vea line (lock) ends; tapping the cube during the line does nothing', () => {
    const { rerender } = render(<CubeProgramDialog inputEnabled />);
    const scope = () => document.querySelector('.cube-key-scope')!;
    rerender(<CubeProgramDialog inputEnabled={false} />);
    fireEvent.pointerDown(document.querySelector('.cube-scene')!);
    expect(scope()).not.toHaveAttribute('data-keys');
    rerender(<CubeProgramDialog inputEnabled />);
    expect(scope()).toHaveAttribute('data-keys');
  });
  it('part 1 (displayOnly): only the rotating cube - no progress dots, status text, on-screen keyboard or key input', () => {
    render(<CubeProgramDialog displayOnly canSolve />);
    expect(document.querySelectorAll('[data-cubie]')).toHaveLength(26);
    expect(document.querySelector('.cube-progress')).toBeNull();
    expect(document.querySelector('.cube-status')).toBeNull();
    expect(screen.queryByTestId('cube-keys')).toBeNull();
    fireEvent.pointerDown(document.querySelector('.cube-scene')!);
    fireEvent.keyDown(screen.getByLabelText('Cube keyboard input'), { key: 'a' });
    expect(document.querySelectorAll('[data-turning="true"]')).toHaveLength(0);
    expect(screen.getByLabelText('Cube keyboard input')).toHaveAttribute('data-turns', '0');
  });
});
