import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { COMPONENTS, DIALOGS, SCREENS } from './registry';
import { ScreensPage } from './ScreensPage';
import { DialogsPage } from './DialogsPage';
import { ComponentsPage } from './ComponentsPage';
import { parseHash, toHash } from './router';

describe('registry', () => {
  it('화면·다이얼로그·컴포넌트 id가 겹치지 않는다', () => {
    const ids = [...SCREENS, ...DIALOGS, ...COMPONENTS].map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('모든 항목에 데모가 연결되어 있다', () => {
    for (const e of [...SCREENS, ...DIALOGS]) expect(e.demo, e.id).toBeDefined();
  });

  it('힌트폰 화면은 이 사이트에 없다', () => {
    expect(SCREENS.some((s) => s.frame === 'portrait')).toBe(false);
  });
});

describe('ScreensPage', () => {
  it('select로 화면을 바꾸면 onChange가 불리고 데모가 그려진다', async () => {
    let current = 't-desk-lily';
    const { rerender } = render(<ScreensPage screenId={current} onChange={(id) => (current = id)} />);
    expect(document.querySelector('[data-screen="home"]')).not.toBeNull();

    await userEvent.selectOptions(screen.getByLabelText('화면'), 'lily-alone');
    expect(current).toBe('lily-alone');
    rerender(<ScreensPage screenId={current} onChange={() => {}} />);
    expect(document.querySelector('[data-screen="alone"]')).not.toBeNull();
  });
  it('레버 연출 데모: 게임과 같은 연출 레이어로 freeze·주황 V·메모·도면·심장박동을 켜고 끈다', async () => {
    render(<ScreensPage screenId="lily-lever-fx" onChange={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'freeze' }));
    expect(screen.getByTestId('fx-freeze')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'orange-v' }));
    expect(screen.getByTestId('fx-vea')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '메모 스침' }));
    expect(screen.getByTestId('fx-flash')).toHaveTextContent('근데 만약 이게 실패하면?');
    await userEvent.click(screen.getByRole('button', { name: '심장박동 켜기' }));
    expect(screen.getByTestId('fx-heartbeat')).not.toHaveAttribute('data-slowing');
    await userEvent.click(screen.getByRole('button', { name: '심장박동 느리게' }));
    expect(screen.getByTestId('fx-heartbeat')).toHaveAttribute('data-slowing', 'true');
    await userEvent.click(screen.getByRole('button', { name: '심장박동 끄기' }));
    expect(screen.queryByTestId('fx-heartbeat')).toBeNull();
  });
});

describe('DialogsPage', () => {
  it('노아 메모 미리보기에서 재생 완료·가짜 입력 안내·서버 해제 상태를 확인할 수 있다', async () => {
    render(<DialogsPage openId="noah-memo" onOpen={() => {}} />);
    expect(screen.getByText('somewhere else')).toBeInTheDocument();
    expect(screen.queryByTestId('fake-input')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: '메모 재생 완료 (테스트)' }));
    expect(screen.queryByTestId('fake-input')).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Memo' }).querySelector('button')).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    await userEvent.selectOptions(screen.getByLabelText('노아 메모 미리보기 상태'), 'extra-cleared');
    expect(screen.queryByTestId('fake-input')).toBeNull();
    await userEvent.selectOptions(screen.getByLabelText('노아 메모 미리보기 상태'), 'open-early');
    expect(screen.getByText('…What? You already opened it?')).toBeInTheDocument();
    expect(screen.queryByTestId('fake-input')).toBeNull();
  });

  it('보고서 미리보기는 암호로 상태를 바꾸고 2부 공동 연구도 독립적으로 확인할 수 있다', async () => {
    const originalUrl = window.location.href;
    try {
      window.history.replaceState(null, '', '#/dialogs?open=doc-journal');
      const { rerender } = render(<DialogsPage openId="doc-journal" onOpen={() => {}} />);
      expect(screen.queryByLabelText('보고서 미리보기 상태')).toBeNull();
      expect(screen.queryByRole('button', { name: /정답 처리/ })).toBeNull();
      await userEvent.type(screen.getByLabelText('Report password'), 'ENDLESSRESEARCH{enter}');
      expect(screen.getByRole('heading', { name: 'Planet Day 31' })).toBeInTheDocument();
      window.history.replaceState(null, '', '#/dialogs?open=doc-journal&controls=1');
      rerender(<DialogsPage openId="doc-journal" onOpen={() => {}} />);
      await userEvent.selectOptions(screen.getByLabelText('보고서 미리보기 상태'), 'p2-joint-locked');
      await userEvent.type(screen.getByLabelText('Report password'), 'HEAL{enter}');
      expect(screen.getByRole('heading', { name: 'Planet Day 33 — Abnormal Response' })).toBeInTheDocument();
    } finally {
      window.history.replaceState(null, '', originalUrl);
    }
  });

  it('모든 다이얼로그 제목을 나열하고 열 수 있다', async () => {
    let openId: string | null = null;
    const { rerender } = render(<DialogsPage openId={openId} onOpen={(id) => (openId = id)} />);
    for (const d of DIALOGS) expect(screen.getByText(d.title)).toBeInTheDocument();

    const errorRow = screen.getByText('시스템 메시지 — 오류').closest('li')!;
    await userEvent.click(within(errorRow).getByRole('button', { name: '열기' }));
    expect(openId).toBe('system-error');
    rerender(<DialogsPage openId={openId} onOpen={() => {}} />);
    expect(screen.getByRole('dialog')).toHaveAttribute('data-variant', 'error');
  });
});

describe('ComponentsPage', () => {
  it('공용 컴포넌트를 모두 그린다', () => {
    render(<ComponentsPage />);
    for (const c of COMPONENTS) expect(document.querySelector(`[data-component="${c.id}"]`)).not.toBeNull();
  });
});

describe('router', () => {
  it('해시를 왕복 변환한다', () => {
    expect(parseHash('#/dialogs')).toEqual({ page: 'dialogs', open: null });
    expect(parseHash('#/dialogs?open=system-error')).toEqual({ page: 'dialogs', open: 'system-error' });
    expect(toHash({ page: 'dialogs', open: 'system-info' })).toBe('#/dialogs?open=system-info');
    expect(parseHash('#/screens?id=lily-love')).toEqual({ page: 'screens', screen: 'lily-love' });
    expect(parseHash('#/components')).toEqual({ page: 'components' });
    expect(toHash({ page: 'components' })).toBe('#/components');
    expect(parseHash('')).toEqual({ page: 'screens', screen: null });
  });
});
