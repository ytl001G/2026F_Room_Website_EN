import { act, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { describe, expect, it } from 'vitest';
import { HintCodeProvider, HintCodeSlot } from './HintCode';
import { SoftKeyboardHost, useSoftKeyboard } from './SoftKeyboard';

function Field() {
  const ref = useRef<HTMLInputElement>(null);
  const soft = useSoftKeyboard(ref, 'code', () => {});
  return <input ref={ref} aria-label="칸" {...soft} />;
}

describe('힌트 코드 배지와 화면 키보드', () => {
  it('키보드가 올라오면 배지가 키보드 호스트로 옮겨 가 보이고, 내려가면 제자리로 돌아온다', () => {
    render(
      <HintCodeProvider value={{ code: 'MIND', slot: 'dlg-password' }}>
        <SoftKeyboardHost><div data-testid="window"><Field /><HintCodeSlot name="dlg-password" /></div></SoftKeyboardHost>
      </HintCodeProvider>,
    );
    expect(screen.getByTestId('hint-code').closest('[data-testid=window]')).not.toBeNull();
    act(() => { screen.getByLabelText('칸').focus(); });
    const badge = screen.getByTestId('hint-code');
    expect(badge.getAttribute('class')).toContain('hint-slot--above-kb');
    expect(badge.parentElement?.classList.contains('skb-host')).toBe(true);
    expect(screen.getAllByTestId('hint-code')).toHaveLength(1);
    act(() => { screen.getByLabelText('칸').blur(); });
    expect(screen.getByTestId('hint-code').closest('[data-testid=window]')).not.toBeNull();
  });
});
