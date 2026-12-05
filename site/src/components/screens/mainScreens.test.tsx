import { describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MainDatabaseScreen, type MainDbItem } from './MainDatabaseScreen';
import { IdentityCheckScreen, AUTO_X_FILL, AUTO_X_MS, NO_INPUT_MS } from './IdentityCheckScreen';
import { NameEntryScreen } from './NameEntryScreen';
import { VerifyScreen } from './VerifyScreen';
import { SafeModeRingScreen } from './SafeModeRingScreen';
import { PowerScreen } from './PowerScreen';
import { VERIFY } from '../../game/triggers';
import { DEFAULT_PANEL } from '../../game/types';

const DB_ITEMS: MainDbItem[] = [
  { id: 'project', name: 'planet·escape', kind: 'file', tag: '실행' },
  { id: 'security', name: '진짜진짜 기밀정보', kind: 'file', tag: '실행', locked: true, badge: 'new', unread: true },
];

describe('메인 컴퓨터 화면(디자인 PDF)', () => {
  it('전원 로고 대기: 로고 + TEAM ALPHA', () => {
    render(<PowerScreen />);
    expect(document.querySelector('[data-screen="power"]')).toHaveTextContent('TEAM ALPHA');
    expect(screen.getByTestId('logo')).toBeInTheDocument();
  });

  it('메인 데이터베이스: 항목 타일(data-doc·data-doc-id), 잠긴 항목은 자물쇠·(잠김), NEW·확인 필요·주목 테두리, 잠긴 항목도 onOpen', async () => {
    const onOpen = vi.fn();
    render(<MainDatabaseScreen items={DB_ITEMS} selectedId="project" attentionId="security" vea veaSpeaking onOpen={onOpen} />);
    expect(document.querySelector('[data-screen="main-db"]')).toHaveAttribute('data-person', 'main'); // 다른 바탕화면과 같은 틀(흰색)
    const project = screen.getByRole('button', { name: 'planet·escape' });
    expect(project).toHaveAttribute('data-doc', 'project');
    expect(project).toHaveAttribute('data-selected', 'true');
    const security = screen.getByRole('button', { name: '진짜진짜 기밀정보 (locked)' });
    expect(security).toHaveAttribute('aria-disabled', 'true');
    expect(security).toHaveClass('is-attention');
    expect(screen.queryByTestId('tile-badge')).toBeNull(); // NEW 배지는 띄우지 않는다(비아 하이라이트는 주황 네온)
    expect(screen.getByTestId('unread')).toHaveTextContent('New'); // 점 + 화면 읽기용 글자
    expect(screen.getByTestId('vea-badge')).toHaveAttribute('data-speaking', 'true');
    expect(screen.queryByTestId('bar-ticker')).toBeNull(); // 비아 안내 띠는 없앴다
    await userEvent.click(security);
    expect(onOpen).toHaveBeenCalledWith(DB_ITEMS[1]);
  });

  it('이름 입력(프롤로그): 제목·화살표 없이 "이름을 입력하세요.", 화면 키보드 없이 실물 키보드, 오류면 입력칸이 빨갛게(다시 치면 걷힌다)', async () => {
    const { rerender } = render(<NameEntryScreen error="등록되지 않은 이름입니다." />);
    expect(screen.queryByText('Enter user name')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Submit' })).toBeNull();
    expect(screen.getByLabelText('Name')).toHaveAttribute('placeholder', 'Enter your name.');
    expect(screen.getByLabelText('Name')).not.toHaveAttribute('inputmode'); // 메인 컴퓨터는 실물 키보드(화면 키보드 없음)
    expect(screen.queryByTestId('name-keypad')).toBeNull();
    expect(screen.getByLabelText('Name').closest('form')).toHaveAttribute('data-state', 'wrong');
    await userEvent.type(screen.getByLabelText('Name'), 'a');
    expect(screen.getByLabelText('Name')).toHaveValue('A');
    expect(screen.getByLabelText('Name').closest('form')).not.toHaveAttribute('data-state');
    rerender(<NameEntryScreen />);
    expect(screen.queryByTestId('name-error')).toBeNull();
  });

  it('본인 확인: 머리글 없이 질문만(머리 "질문:" 없음), 칸 수는 화면에 쓰지 않는다, 실패하면 X·빨간 테두리', async () => {
    render(<VerifyScreen person="lily" question={VERIFY.lily.question} boxes={VERIFY.lily.boxes} />);
    expect(screen.queryByText('본인 확인 질문')).toBeNull(); // 머리글 없이 질문만
    expect(screen.getByRole('heading')).toHaveTextContent(/^What is Lily's favorite word\?$/);
    expect(screen.getByTestId('verify-boxes')).toHaveClass('np-sr-only');
    await userEvent.type(screen.getByLabelText('Answer'), 'abc{enter}');
    expect(screen.getByTestId('verify-x')).toBeInTheDocument();
    expect(screen.getByLabelText('Answer').closest('form')).toHaveAttribute('data-state', 'wrong');
  });

  it('신원 확인 auto-wrong: X가 다 찍히는 순간 onAutoWrong 한 번, 대사 중(paused)엔 멈춘다', () => {
    vi.useFakeTimers();
    const onAutoWrong = vi.fn();
    const { rerender } = render(<IdentityCheckScreen person="alex" branch="auto-wrong" paused onAutoWrong={onAutoWrong} />);
    act(() => vi.advanceTimersByTime(AUTO_X_MS * 5));
    expect(screen.getByLabelText('Answer')).toHaveValue('');
    rerender(<IdentityCheckScreen person="alex" branch="auto-wrong" onAutoWrong={onAutoWrong} />);
    for (let i = 0; i < AUTO_X_FILL; i++) act(() => vi.advanceTimersByTime(AUTO_X_MS));
    expect(screen.getByLabelText('Answer')).toHaveValue('X'.repeat(AUTO_X_FILL));
    expect(screen.getByTestId('identity-wrong')).toHaveTextContent('Incorrect.');
    expect(onAutoWrong).toHaveBeenCalledTimes(1);
    rerender(<IdentityCheckScreen person="alex" branch="auto-wrong" paused onAutoWrong={onAutoWrong} />);
    rerender(<IdentityCheckScreen person="alex" branch="auto-wrong" onAutoWrong={onAutoWrong} />);
    expect(onAutoWrong).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('신원 확인 no-input: 흐림(data-blur) + 깜박이는 커서, 아무것도 찍히지 않고 NO_INPUT_MS 뒤 onBack', () => {
    vi.useFakeTimers();
    const onBack = vi.fn();
    render(<IdentityCheckScreen person="ophelia" branch="no-input" onBack={onBack} />);
    expect(document.querySelector('[data-screen="identity-check"]')).toHaveAttribute('data-blur', 'true');
    expect(screen.getByTestId('identity-caret')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(NO_INPUT_MS));
    expect(screen.getByLabelText('Answer')).toHaveValue('');
    expect(onBack).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('안전 모드 링: 입력 차례만 NOW(순서 번호 배지는 없다), 승인되면 배지가 없고 사슬이 끊어진다, 중앙 원통은 사람 사슬과 따로', () => {
    const { rerender } = render(<SafeModeRingScreen stage="safemode" panel={DEFAULT_PANEL} quest="(현재 목표)" />);
    expect(document.querySelector('[data-person="alex"] .mm-badge')).toHaveTextContent('NOW');
    expect(document.querySelector('[data-person="alex"]')).toHaveAttribute('data-current', 'true');
    expect(document.querySelector('[data-person="lily"] .mm-badge')).toBeNull();
    expect(document.querySelectorAll('[data-chain]')).toHaveLength(5);
    expect(document.querySelector('[data-chain-center]')).not.toHaveAttribute('data-broken');
    rerender(<SafeModeRingScreen stage="safemode" panel={{ ...DEFAULT_PANEL, approved: { ...DEFAULT_PANEL.approved, alex: true }, current: 'ophelia' }} />);
    expect(document.querySelector('[data-person="alex"] .mm-badge')).toBeNull();
    expect(document.querySelector('[data-chain="alex"]')).toHaveAttribute('data-broken', 'true');
    expect(document.querySelector('[data-person="ophelia"] .mm-badge')).toHaveTextContent('NOW');
    rerender(<SafeModeRingScreen stage="db-ready" panel={{ approved: { alex: true, ophelia: true, noah: true, eva: true, lily: true } }} />);
    expect(document.querySelector('[data-chain-center]')).toHaveAttribute('data-broken', 'true');
    expect(screen.getByRole('button', { name: 'Main account' })).toHaveAttribute('data-glow', 'true');
  });
});
