import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  AloneScreen,
  BootScreen,
  DocumentDialog,
  HomeScreen,
  FakeInput,
  IdentityCheckScreen,
  LeverScreen,
  ARK_GAP_MS,
  LoginScreen,
  NameEntryScreen,
  PasswordDialog,
  PowerScreen,
  SafeModeRingScreen,
  StageFrame,
  STAGE_MAX_W,
  stageSize,
  TransmitScreen,
  VerifyScreen,
  AUTO_X_FILL, AUTO_X_MS,
  FX_MS,
  WRONG_BACK_MS,
} from '.';
import { roomContent } from '../game/content';
import { VERIFY } from '../game/triggers';
import { DEFAULT_PANEL } from '../game/types';
import { PW_CLEAR_MS } from './dialogs/PasswordDialog';
import { LOVE_STEP_MS, MORPH_FRAME_MS } from './screens/AloneScreen';
import { NoahMemoDialog } from './dialogs/NoahMemoDialog';
import { DesktopChains } from './ui/DesktopChains';
import { stepRope } from './ui/ropes';
import { ReportPasswordPanel } from './dialogs/ReportPasswordPanel';
import { HintCodeBadge, HintSeenProvider, parseSeenCodes } from './ui/HintCode';
import { ArkNoahContext, ARK_FLICKER_MS } from './ui/ArkWord';

describe('최소 디자인 화면', () => {
  it('이름 입력은 제출 시 이름을 넘기고, project-id 모드는 실행자 신원 확인 문구가 한 줄 더, error를 보여 준다', async () => {
    const onSubmit = vi.fn();
    const { rerender } = render(<NameEntryScreen onSubmit={onSubmit} />);
    expect(screen.queryByRole('heading')).toBeNull();
    // 프롤로그: 영문 대문자만 들어가고(소문자는 대문자로, 숫자·공백은 버림) 실물 키보드 Enter로 제출한다.
    await userEvent.type(screen.getByLabelText('Name'), 'li 3ly');
    expect(screen.getByLabelText('Name')).toHaveValue('LILY');
    await userEvent.type(screen.getByLabelText('Name'), '{enter}');
    expect(onSubmit).toHaveBeenCalledWith('LILY');
    rerender(<NameEntryScreen mode="project-id" onSubmit={onSubmit} error="등록되지 않은 이름입니다." />);
    // 전환부도 영문 대문자만: 자판이 한글 상태여도 같은 키의 영문으로 받는다(ㄷㅍㅁ = E·V·A 키). 화살표로 제출.
    await userEvent.type(screen.getByLabelText('Name'), 'ㄷㅍㅁ');
    expect(screen.getByLabelText('Name')).toHaveValue('EVA');
    await userEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(onSubmit).toHaveBeenLastCalledWith('EVA');
    expect(screen.getByRole('heading')).toHaveTextContent('Verifying identity to run Project ESCAPE.');
    expect(screen.getByText('Enter user name')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('등록되지 않은 이름입니다.');
  });

  it('전원 화면: off·로고·암전, onWake는 첫 입력 한 번만', () => {
    const onWake = vi.fn();
    const { rerender } = render(<PowerScreen variant="off" onWake={onWake} />);
    fireEvent.keyDown(window, { key: 'x' });
    fireEvent.pointerDown(window);
    expect(onWake).toHaveBeenCalledTimes(1);
    rerender(<PowerScreen />);
    expect(document.querySelector('[data-screen="power"]')).toHaveAttribute('data-variant', 'logo');
    rerender(<PowerScreen variant="blackout" />);
    expect(document.querySelector('[data-screen="power"]')).toHaveAttribute('data-variant', 'blackout');
  });

  it('부팅 화면은 durationMs 뒤 onDone, 재부팅은 restarting', () => {
    vi.useFakeTimers();
    const onDone = vi.fn();
    const { rerender } = render(<BootScreen room="alex" onDone={onDone} durationMs={1500} />);
    expect(screen.getByTestId('boot-label')).toHaveTextContent('booting');
    rerender(<BootScreen room="alex" reboot onDone={onDone} durationMs={1500} />);
    expect(screen.getByTestId('boot-label')).toHaveTextContent('restarting');
    act(() => vi.advanceTimersByTime(1499));
    expect(onDone).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(onDone).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('로그인 화면: "승인 코드 입력: ALEX" + 글자 칸, 승인된 방은 로그인 버튼, disabled면 버튼 비활성 + 터치하면 onDisabledTouch, 릴리 2부는 비아 표시', async () => {
    const onLogin = vi.fn();
    const onResult = vi.fn();
    const { rerender } = render(<LoginScreen room="alex" mode="password" onLogin={onLogin} code={{ answer: 'STAR', onResult, successMs: 0 }} />);
    expect(screen.getByTestId('login-account')).toHaveTextContent(/^Enter approval code$/); // 칸 위에는 안내만
    expect(screen.getByTestId('login-name')).toHaveTextContent('ALEX'); // 이름은 로고 아래에 크게
    expect(screen.queryByRole('button', { name: 'Log in' })).toBeNull(); // 칸에 바로 넣는다
    expect(document.querySelectorAll('.code-boxes__cell')).toHaveLength(4); // 칸 수 = 정답 글자 수
    await userEvent.type(screen.getByLabelText('Password'), 'star{enter}');
    expect(onResult).toHaveBeenCalledWith('correct');
    expect(screen.getByTestId('login-account')).toHaveTextContent(/^Code entered$/); // 정답: 자물쇠 대신 제목이 "입력 완료"
    rerender(<LoginScreen room="alex" mode="direct" onLogin={onLogin} />);
    expect(screen.getByTestId('login-name')).toHaveTextContent('ALEX');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(onLogin).toHaveBeenCalledTimes(1);
    // 차례 아님: 칸 대신 순서 안내 상자. 누르면 onLogin(GameApp이 서버 순서 안내 음성을 요청)
    rerender(<LoginScreen room="ophelia" mode="not-turn" onLogin={onLogin} code={{ answer: 'REPORT', onResult }} />);
    expect(document.querySelectorAll('.code-boxes__cell')).toHaveLength(0);
    expect(screen.getByTestId('login-panel')).toHaveTextContent('It is not your turn for approval yet.Check the order on the main computer.');
    expect(screen.queryByLabelText('Password')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(onLogin).toHaveBeenCalledTimes(2);
    const onTouch = vi.fn();
    rerender(<LoginScreen room="lily" mode="disabled" part={2} vea onLogin={onLogin} onDisabledTouch={onTouch} />);
    expect(screen.getByRole('button', { name: 'Log in' })).toBeDisabled();
    await userEvent.click(screen.getByTestId('login-account'));
    expect(onTouch).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('vea-badge')).toBeNull(); // 차례가 아닌 방에는 비아가 떠 있지 않다(터치하면 날아온다)
  });

  it('밧줄 파동: 양 끝은 고정이고, 밀린 줄은 흔들리다 곧 곧게 돌아온다', () => {
    const d = Array.from({ length: 41 }, (_, i) => (i === 20 ? 24 : 0));
    const v = d.map(() => 0);
    for (let t = 0; t < 240; t++) stepRope(d, v);
    expect(d[0]).toBe(0);
    expect(d[40]).toBe(0);
    expect(Math.max(...d.map(Math.abs))).toBeLessThan(0.3);
  });

  it('노아 추가 잠금: 알렉스 바탕화면 사슬은 줄이 여러 개이고, 손가락 이벤트에 오류 없이 반응하며 정리된다', () => {
    const { unmount } = render(<DesktopChains />);
    const links = [...document.querySelectorAll<SVGGElement>('.desk-chains .mm-link')];
    expect(new Set(links.map((l) => l.dataset.rope)).size).toBeGreaterThan(1);
    const host = screen.getByTestId('desktop-chains');
    fireEvent.pointerDown(host, { clientX: 5, clientY: 5 });
    fireEvent.pointerMove(host, { clientX: 20, clientY: 20, buttons: 1 });
    fireEvent.pointerUp(host);
    unmount();
  });

  it('노아 추가 잠금: 칸 줄이 초록 사슬에 묶여 있고, 풀리면 사슬이 끊어진 뒤 승인 코드 칸으로 바뀐다', () => {
    vi.useFakeTimers();
    const code = { answer: 'ABCD', onResult: () => {}, successMs: 0 };
    const { rerender } = render(<LoginScreen room="eva" mode="extra-locked" code={code} />);
    const chain = document.querySelector('[data-testid="login-chains"] .mm-chain');
    expect(chain).not.toBeNull();
    expect(chain).not.toHaveAttribute('data-broken');
    expect(document.querySelectorAll('.code-boxes__cell')).toHaveLength(4); // 사슬 아래에 칸(그림) 네 개
    rerender(<LoginScreen room="eva" mode="password" code={code} />);
    // 풀리는 동안: 잠긴 칸 그대로, 사슬만 끊어진다
    expect(document.querySelector('[data-testid="login-chains"] .mm-chain')).toHaveAttribute('data-broken', 'true');
    expect(screen.queryByLabelText('Password')).toBeNull();
    act(() => { vi.advanceTimersByTime(1000); });
    expect(screen.queryByTestId('login-chains')).toBeNull();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
    // 차례 아님 화면에는 사슬이 없다
    rerender(<LoginScreen room="lily" mode="not-turn" />);
    expect(screen.queryByTestId('login-chains')).toBeNull();
    vi.useRealTimers();
  });

  it('릴리 로그인: LILY 칸을 누르면 글자 원판이 펼쳐지고, 원판을 열지 않은 채 한참 지나면 L 칸에 손가락 손짓 — 열면 걷힌다', () => {
    vi.useFakeTimers();
    const code = { answer: 'NONE', layout: 'lily-badge' as const, maxLength: 4, onResult: () => {}, successMs: 0 };
    render(<LoginScreen room="lily" mode="password" code={code} wheelHintMs={5000} />);
    expect(screen.queryByTestId('lily-tap-hint')).toBeNull();
    act(() => { vi.advanceTimersByTime(4900); });
    expect(screen.queryByTestId('lily-tap-hint')).toBeNull();
    act(() => { vi.advanceTimersByTime(200); });
    expect(screen.getByTestId('lily-tap-hint').closest('.login__lily-letter')).toHaveTextContent('L');
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Open the letter wheel' }));
    expect(screen.getByTestId('letter-wheel')).toBeInTheDocument();
    expect(screen.queryByTestId('lily-tap-hint')).toBeNull();
    // 우상단 X를 누르면 접히고(애니메이션 끝 또는 시간), 한 번 열었으니 손짓은 다시 뜨지 않는다
    fireEvent.pointerDown(screen.getByTestId('letter-wheel')); // 판을 눌러도 닫히지 않는다 — X만
    expect(screen.getByTestId('letter-wheel')).not.toHaveAttribute('data-closing');
    fireEvent.pointerDown(screen.getByTestId('letter-wheel-close'));
    act(() => { vi.advanceTimersByTime(1000); });
    expect(screen.queryByTestId('letter-wheel')).toBeNull();
    act(() => { vi.advanceTimersByTime(10000); });
    expect(screen.queryByTestId('lily-tap-hint')).toBeNull();
    vi.useRealTimers();
  });

  it('노아 로그인: BOOKSHELF 칸은 승인 코드 판 바깥에 있고, 책장을 열지 않은 채 한참 지나면 손가락 손짓 — 열면 걷히고 다시 뜨지 않는다', () => {
    vi.useFakeTimers();
    const code = { answer: 'APEPSC·ABEELO', layout: 'noah-dual' as const, maxLength: 12, onResult: () => {}, successMs: 0 };
    render(<LoginScreen room="noah" mode="password" code={code} wheelHintMs={5000} bookshelf />);
    const tile = screen.getByTestId('noah-shelf-open');
    expect(screen.getByTestId('login-panel')).not.toContainElement(tile);
    expect(screen.queryByTestId('noah-shelf-hint')).toBeNull();
    act(() => { vi.advanceTimersByTime(5100); });
    expect(tile).toContainElement(screen.getByTestId('noah-shelf-hint'));
    fireEvent.click(tile);
    expect(screen.getByTestId('noah-shelf-over')).toBeInTheDocument();
    expect(screen.queryByTestId('noah-shelf-hint')).toBeNull();
    act(() => { vi.advanceTimersByTime(10000); });
    expect(screen.queryByTestId('noah-shelf-hint')).toBeNull();
    vi.useRealTimers();
  });

  it('로그인 오답: 칸이 비워질 때까지 "승인 코드 입력: ALEX" 자리에 "틀렸습니다.", 그동안 입력을 거듭 눌러도 다시 내지 않는다', async () => {
    const onResult = vi.fn();
    render(<LoginScreen room="alex" mode="password" onLogin={() => {}} code={{ answer: 'STAR', onResult, successMs: 0 }} />);
    await userEvent.type(screen.getByLabelText('Password'), 'qqqq{enter}');
    expect(onResult).toHaveBeenCalledWith('wrong');
    expect(screen.getByTestId('login-account')).toHaveTextContent('Incorrect.');
    expect(screen.getByTestId('login-account')).not.toHaveTextContent('Enter approval code');
    await userEvent.keyboard('{Enter}{Enter}');
    expect(onResult).toHaveBeenCalledTimes(1); // 오답음(서버)도 한 번
    await act(() => new Promise((r) => setTimeout(r, PW_CLEAR_MS + 50)));
    expect(screen.getByTestId('login-account')).toHaveTextContent('Enter approval code');
    expect(screen.getByLabelText('Password')).toHaveValue('');
  });

  it('안전 모드 링: 순서 번호·승인 표시, 추가 잠금 안내, 중앙은 db-ready에서만', async () => {
    const onEnter = vi.fn();
    const { rerender } = render(
      <SafeModeRingScreen stage="safemode" panel={{ ...DEFAULT_PANEL, approved: { ...DEFAULT_PANEL.approved, alex: true, ophelia: true, noah: true }, current: 'noah', extra: 'ophelia' }} onEnter={onEnter} />,
    );
    expect(document.querySelector('[data-person="alex"]')).toHaveTextContent('1.');
    expect(document.querySelector('[data-person="lily"]')).toHaveTextContent('5.');
    expect(screen.getByTestId('ring-notice')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Main account' })).toBeDisabled();
    rerender(<SafeModeRingScreen stage="db-ready" panel={{ approved: { alex: true, ophelia: true, noah: true, eva: true, lily: true } }} onEnter={onEnter} />);
    await userEvent.click(screen.getByRole('button', { name: 'Main account' }));
    expect(onEnter).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('ring-notice')).toBeNull();
  });

  it('본인 확인은 제출하면 한 번 실패하고 잠긴다, 에바는 다섯 색 칸', async () => {
    const onFail = vi.fn();
    const { unmount } = render(<VerifyScreen person="noah" question={VERIFY.noah.question} boxes={VERIFY.noah.boxes} onFail={onFail} />);
    expect(screen.getByTestId('verify-boxes')).toHaveTextContent('4 letters');
    expect(screen.getByTestId('verify-timer')).toHaveTextContent('Time limit 10');
    await userEvent.type(screen.getByLabelText('Answer'), '사각형{enter}');
    expect(onFail).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Answer')).toBeDisabled();
    unmount();
    render(<VerifyScreen person="eva" question={VERIFY.eva.question} boxes="alone" />);
    expect(document.querySelectorAll('[data-box]')).toHaveLength(5);
  });

  it('전환부 다른 이름 확인: auto-wrong은 X가 입력칸을 빼곡히 채우고 틀렸습니다 뒤 onBack', () => {
    vi.useFakeTimers();
    const onBack = vi.fn();
    render(<IdentityCheckScreen person="noah" branch="auto-wrong" onBack={onBack} />);
    expect(screen.getByRole('heading')).toHaveTextContent("What is Noah's favorite word?");
    for (let i = 0; i < AUTO_X_FILL; i++) act(() => vi.advanceTimersByTime(AUTO_X_MS));
    expect(screen.getByLabelText('Answer')).toHaveValue('X'.repeat(AUTO_X_FILL));
    expect(screen.getByTestId('identity-wrong')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(WRONG_BACK_MS));
    expect(onBack).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('ALONE 화면은 love 모드에서 V가 준비되기 전엔 LOVE 완성이 비활성이다', async () => {
    const onLove = vi.fn();
    const { rerender } = render(<AloneScreen mode="love" stage="start" onLoveComplete={onLove} />);
    expect(screen.queryByRole('button', { name: 'LOVE 완성' })).toBeNull(); // 디버그 모드가 아니면 버튼이 없다
    rerender(<AloneScreen mode="love" stage="start" onLoveComplete={onLove} debug />);
    expect(screen.getByRole('button', { name: 'LOVE 완성' })).toBeDisabled();
    rerender(<AloneScreen mode="love" stage="v-available" onLoveComplete={onLove} debug />);
    await userEvent.click(screen.getByRole('button', { name: 'LOVE 완성' }));
    expect(onLove).toHaveBeenCalled();
  });

  it('ALONE 화면 질문 문구와 LOVE 글자 연출 단계(N은 회색, 사라지지 않음)', () => {
    const { rerender } = render(<AloneScreen mode="alone" />);
    expect(screen.getByRole('heading')).toHaveTextContent(/^What is Eva's favorite word\?$/);
    rerender(<AloneScreen mode="love" stage="start" fxStep="n-gray" />);
    expect(screen.getByTestId('love-fx')).toHaveTextContent('n-gray — N이 회색으로, 그 아래 밑줄이 주황색으로 바뀐다');
    expect(document.body).not.toHaveTextContent('vanish-n');
  });

  it('LOVE 글자 연출(서버 순서): V 등장 → V→VEA→EVA → EVA→VEA→V → A 소멸 → N 회색 → V 드래그, 단계마다 onFxDone 한 번', () => {
    vi.useFakeTimers();
    try {
      const done = vi.fn();
      const v = () => screen.getByTestId('love-v');
      const { rerender } = render(<AloneScreen mode="love" stage="start" inputLocked fxStep={null} onFxDone={done} />);
      expect(screen.queryByTestId('love-v')).toBeNull();
      rerender(<AloneScreen mode="love" stage="start" inputLocked fxStep="v-appear" onFxDone={done} />);
      expect(v()).toHaveTextContent(/^V$/);
      expect(document.querySelector('[data-letter="A"]')).toHaveAttribute('data-gone', 'false'); // A는 아직 남아 있다
      act(() => void vi.advanceTimersByTime(LOVE_STEP_MS['v-appear']));
      expect(done).toHaveBeenCalledTimes(1);

      // 15-16 뒤: V가 VEA로 펼쳐졌다가 EVA로(글자 V·E·A가 자리를 옮긴다).
      rerender(<AloneScreen mode="love" stage="start" inputLocked fxStep="morph-out" onFxDone={done} />);
      expect(v()).toHaveTextContent(/^V$/);
      act(() => void vi.advanceTimersByTime(MORPH_FRAME_MS));
      expect(v()).toHaveTextContent('VEA');
      expect(v().querySelector('[data-ch="E"]')).toHaveAttribute('data-shown', 'true');
      act(() => void vi.advanceTimersByTime(MORPH_FRAME_MS));
      expect(v()).toHaveTextContent('EVA');
      expect(v().querySelector('[data-ch="V"]')).toHaveStyle({ '--v-at': '1' });
      expect(done).toHaveBeenCalledTimes(1);
      act(() => void vi.advanceTimersByTime(MORPH_FRAME_MS));
      expect(done).toHaveBeenCalledTimes(2);

      // 15-19 뒤: EVA → VEA → V.
      rerender(<AloneScreen mode="love" stage="start" inputLocked fxStep="morph-back" onFxDone={done} />);
      expect(v()).toHaveTextContent('EVA');
      act(() => void vi.advanceTimersByTime(MORPH_FRAME_MS));
      expect(v()).toHaveTextContent('VEA');
      act(() => void vi.advanceTimersByTime(MORPH_FRAME_MS));
      expect(v()).toHaveTextContent(/^V$/);
      expect(v().querySelector('[data-ch="A"]')).toHaveAttribute('data-shown', 'false');
      act(() => void vi.advanceTimersByTime(MORPH_FRAME_MS));
      expect(done).toHaveBeenCalledTimes(3);

      rerender(<AloneScreen mode="love" stage="start" inputLocked fxStep="vanish-a" onFxDone={done} />);
      expect(document.querySelector('[data-letter="A"]')).toHaveAttribute('data-gone', 'true');
      expect(v()).toHaveTextContent(/^V$/); // 앞 단계(V)가 남아 있다
      act(() => void vi.advanceTimersByTime(LOVE_STEP_MS['vanish-a']));
      expect(done).toHaveBeenCalledTimes(4);

      rerender(<AloneScreen mode="love" stage="start" inputLocked fxStep="n-gray" onFxDone={done} />);
      expect(document.querySelector('[data-letter="N"]')).toHaveAttribute('data-gray', 'true');
      expect(v()).toHaveAttribute('data-ready', 'false');
      act(() => void vi.advanceTimersByTime(LOVE_STEP_MS['n-gray']));
      expect(done).toHaveBeenCalledTimes(5);
      rerender(<AloneScreen mode="love" stage="start" inputLocked fxStep="v-ready" onFxDone={done} />);
      expect(v()).toHaveAttribute('data-ready', 'true');
      act(() => void vi.advanceTimersByTime(LOVE_STEP_MS['v-ready']));
      expect(done).toHaveBeenCalledTimes(6);
      // 모르는 단계(옛 morph 등)는 바로 끝낸다 — 서버 시퀀스가 기다리지 않도록.
      rerender(<AloneScreen mode="love" stage="start" inputLocked fxStep="morph" onFxDone={done} />);
      act(() => void vi.advanceTimersByTime(0));
      expect(done).toHaveBeenCalledTimes(7);
    } finally {
      vi.useRealTimers();
    }
  });

  it('LOVE 글자 연출: 이름만 있는 love-letters(all)는 끝난 모습을 한 번에', () => {
    vi.useFakeTimers();
    try {
      const done = vi.fn();
      render(<AloneScreen mode="love" stage="start" fxStep="all" onFxDone={done} />);
      expect(document.querySelector('[data-letter="A"]')).toHaveAttribute('data-gone', 'true');
      expect(document.querySelector('[data-letter="N"]')).toHaveAttribute('data-gray', 'true');
      expect(screen.getByTestId('love-v')).toHaveTextContent(/^V$/);
      expect(screen.getByTestId('love-v')).toHaveAttribute('data-ready', 'true');
      act(() => void vi.advanceTimersByTime(0));
      expect(done).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('LOVE 글자 연출: v-available(durable state)로 다시 그리면 전부 끝난 모습이다', () => {
    render(<AloneScreen mode="love" stage="v-available" />);
    expect(document.querySelector('[data-letter="A"]')).toHaveAttribute('data-gone', 'true');
    expect(document.querySelector('[data-letter="N"]')).toHaveAttribute('data-gray', 'true');
    expect(screen.getByTestId('love-v')).toHaveAttribute('data-ready', 'true');
  });

  it('레버 안내 문구와 테스트 버튼(armed=false면 아래·위 비활성)', async () => {
    const onDown = vi.fn();
    const onDetach = vi.fn();
    const { rerender } = render(<LeverScreen armed stage="transition" />);
    expect(screen.getByText('ESCAPE ready — please pull the PLANET·ESCAPE lever down.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '레버 아래로' })).toBeNull(); // debug 없으면 버튼 없음
    rerender(<LeverScreen armed={false} stage="disabled" debug={{ onDown, onDetach }} />);
    expect(screen.getByText('The PLANET·ESCAPE lever has been deactivated.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '레버 아래로' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: '레버 연결 해제' }));
    expect(onDetach).toHaveBeenCalled();
    expect(screen.getByTestId('lever-link')).toHaveTextContent('Connected');
    rerender(<LeverScreen armed stage="final" attached={false} debug={{ onDown }} />);
    expect(screen.getByLabelText('ESCAPE ready — please pull the PLANET·ESCAPE lever down.')).toHaveTextContent('ESCAPE ready — please pull the PLANET·ESCAPE lever down.'); // 엔딩부도 같은 안내(흰색) — 지직일 때만 노아의 말투
    expect(screen.getByRole('heading', { name: 'PLANET·ESCAPE Lever' })).toBeInTheDocument();
    expect(screen.getByTestId('lever-ark')).toHaveTextContent("ESCAPENOAH'S ARK");
    expect(screen.getByTestId('lever-ark')).not.toHaveAttribute('data-noah');
    expect(screen.getByTestId('lever-link')).toHaveTextContent('Disconnected');
    expect(screen.getByTestId('lever-link')).toHaveAttribute('data-on', 'false'); // 빨강 점(minimal.css)
    await userEvent.click(screen.getByRole('button', { name: '레버 아래로' }));
    expect(onDown).toHaveBeenCalled();
  });

  it('레버 대기 단계 연출 중(quiet): 「노아의 방주」·『행성』 지직임이 쉰다 — 노아가 말하는 동안은 그대로', () => {
    vi.useFakeTimers();
    try {
      vi.spyOn(Math, 'random').mockReturnValue(0);
      const { rerender } = render(<LeverScreen armed stage="final" quiet />);
      act(() => void vi.advanceTimersByTime(ARK_GAP_MS[0] + 10));
      expect(screen.getByTestId('lever-state')).not.toHaveAttribute('data-noah');
      expect(screen.queryByTestId('lever-ark-glitch')).toBeNull();
      rerender(<LeverScreen armed stage="final" quiet noahSpeaking />);
      expect(screen.getByTestId('lever-state')).toHaveAttribute('data-noah', 'true');
    } finally {
      vi.useRealTimers();
      vi.restoreAllMocks();
    }
  });

  it('탈출 엔딩(escape): start는 에바 차례 없이 노아만, ark는 「노아의 방주」·「『노아의 방주』 프로젝트를 실행합니다.」 고정', () => {
    vi.useFakeTimers();
    try {
      vi.spyOn(Math, 'random').mockReturnValue(0);
      const { rerender } = render(<LeverScreen armed stage="final" escape="start" />);
      for (let i = 0; i < 5; i++) {
        act(() => void vi.advanceTimersByTime(ARK_GAP_MS[0]));
        expect(screen.getByTestId('lever-state')).not.toHaveAttribute('data-eva');
        act(() => void vi.advanceTimersByTime(ARK_FLICKER_MS[0]));
      }
      rerender(<LeverScreen armed stage="final" escape="ark" />);
      expect(screen.getByTestId('lever-state')).toHaveTextContent("Running Project NOAH'S ARK.");
      expect(screen.getByTestId('lever-state')).toHaveAttribute('data-noah', 'true');
      expect(screen.getByTestId('lever-ark')).toHaveAttribute('data-noah', 'true');
    } finally {
      vi.useRealTimers();
      vi.restoreAllMocks();
    }
  });

  it('다시 시도 뒤 레버 내림(evaHold): 에바 차례로 머문다 — 파란 지직거림 계속, 노아가 말해도 에바', () => {
    const { rerender } = render(<LeverScreen armed stage="final" evaHold noahSpeaking />);
    expect(screen.getByTestId('lever-state')).toHaveAttribute('data-eva', 'true');
    expect(screen.getByTestId('lever-state')).toHaveTextContent("There's always another way.");
    expect(screen.getByRole('heading', { name: 'PLANET·ESCAPE Lever' })).toHaveTextContent('PLANET Lever');
    expect(screen.getByTestId('lever-eva-hold')).toBeInTheDocument();
    rerender(<LeverScreen armed stage="final" />);
    expect(screen.queryByTestId('lever-eva-hold')).toBeNull();
    expect(screen.getByTestId('lever-state')).toHaveTextContent('ESCAPE ready');
  });

  it('엔딩부(final): 노아 지직임 세 번마다 그다음 한 번은 에바 — 파랑 「다른 방법은 언제나 있어.」, 제목은 『행성』 레버, 파란 지직', () => {
    vi.useFakeTimers();
    try {
      vi.spyOn(Math, 'random').mockReturnValue(0); // 간격 ARK_GAP_MS[0], 깜빡임 한 번(ARK_FLICKER_MS[0])
      render(<LeverScreen armed stage="final" />);
      const state = () => screen.getByTestId('lever-state');
      const next = () => act(() => void vi.advanceTimersByTime(ARK_GAP_MS[0])); // 다음 지직임 시작
      const end = () => act(() => void vi.advanceTimersByTime(ARK_FLICKER_MS[0])); // 그 지직임 끝
      for (let i = 0; i < 3; i++) {
        next();
        expect(state()).toHaveTextContent("NOAH'S ARK ready — pull the lever. Now.");
        expect(screen.getByTestId('lever-ark-glitch')).toBeInTheDocument();
        end();
      }
      next(); // 네 번째는 에바
      expect(state()).toHaveTextContent("There's always another way.");
      expect(state()).toHaveAttribute('data-eva', 'true');
      expect(screen.getByRole('heading', { name: 'PLANET·ESCAPE Lever' })).toHaveTextContent('PLANET Lever');
      expect(screen.getByTestId('lever-eva-glitch')).toBeInTheDocument();
      expect(screen.queryByTestId('lever-ark-glitch')).toBeNull();
      end();
      expect(state()).toHaveTextContent('ESCAPE ready — please pull the PLANET·ESCAPE lever down.');
      next(); // 다시 노아부터
      expect(state()).toHaveTextContent("NOAH'S ARK ready");
    } finally {
      vi.restoreAllMocks();
      vi.useRealTimers();
    }
  });
  it('엔딩부(final): 평소엔 가끔 「노아의 방주」로 잠깐 지직이고, 노아가 말하는 동안은 내내 「노아의 방주」', () => {
    vi.useFakeTimers();
    try {
      const { rerender } = render(<LeverScreen armed stage="transition" />);
      expect(document.querySelectorAll('.lever-ark')).toHaveLength(0); // 전환부는 지직이지 않는다
      act(() => void vi.advanceTimersByTime(20000));
      expect(screen.queryByText("NOAH'S ARK")).toBeNull();
      const arks = () => [...document.querySelectorAll('.lever-ark')];
      vi.spyOn(Math, 'random').mockReturnValue(0); // 간격은 가장 짧게(ARK_GAP_MS[0]), 깜빡임은 한 번(ARK_FLICKER_MS[0])
      rerender(<LeverScreen armed stage="final" />);
      expect(arks()).toHaveLength(2); // 영문 줄 1(ESCAPE) + 제목 1 — 안내는 줄째로 바뀐다
      const state = () => screen.getByTestId('lever-state');
      expect(state()).toHaveTextContent('ESCAPE ready — please pull the PLANET·ESCAPE lever down.');
      expect(screen.getByTestId('lever-ark-en')).toHaveTextContent("ESCAPENOAH'S ARK"); // ESCAPE ↔ NOAH'S ARK
      act(() => void vi.advanceTimersByTime(ARK_GAP_MS[0] - 1));
      expect(arks().some((el) => el.hasAttribute('data-flash'))).toBe(false); // 대부분은 「탈출」
      act(() => void vi.advanceTimersByTime(1));
      expect(arks().every((el) => el.getAttribute('data-flash') === 'true')).toBe(true); // 두 자리가 같이 잠깐 「노아의 방주」
      expect(state()).toHaveTextContent("NOAH'S ARK ready — pull the lever. Now."); // 안내는 노아의 말투(초록)
      expect(state()).toHaveAttribute('data-noah', 'true');
      expect(screen.getByTestId('lever-ark-glitch')).toBeInTheDocument(); // 그동안 화면도 노아 초록으로 지직
      act(() => void vi.advanceTimersByTime(ARK_FLICKER_MS[0] - 1));
      expect(arks().every((el) => el.getAttribute('data-flash') === 'true')).toBe(true); // 2026-11-16: 두 배로 길게
      act(() => void vi.advanceTimersByTime(1)); // 깜빡임이 끝나면 「탈출」로
      expect(arks().some((el) => el.hasAttribute('data-flash'))).toBe(false);
      expect(screen.queryByTestId('lever-ark-glitch')).toBeNull();
      expect(state()).not.toHaveAttribute('data-noah'); // 다시 흰 안내
      rerender(<LeverScreen armed stage="final" noahSpeaking />); // 노아가 말하는 동안
      expect(arks().every((el) => el.getAttribute('data-noah') === 'true')).toBe(true);
      act(() => void vi.advanceTimersByTime(20000)); // 내내 고정 — 깜빡임은 멈춘다
      expect(arks().every((el) => el.getAttribute('data-noah') === 'true' && !el.hasAttribute('data-flash'))).toBe(true);
      rerender(<LeverScreen armed stage="final" />);
      expect(arks().some((el) => el.hasAttribute('data-noah'))).toBe(false); // 말이 끝나면 다시 「탈출」
    } finally {
      vi.restoreAllMocks();
      vi.useRealTimers();
    }
  });
});

describe('화면 틀(StageFrame)', () => {
  it('논리 높이는 720, 폭은 뷰포트 비율(960–1560)이고 배율은 화면에 맞춘다', () => {
    expect(stageSize(1280, 720)).toEqual({ width: 1280, height: 720, scale: 1 });
    expect(stageSize(1920, 1080)).toEqual({ width: 1280, height: 720, scale: 1.5 });
    expect(stageSize(1024, 768)).toMatchObject({ width: 960, height: 720 }); // 4:3
    expect(stageSize(1024, 768).scale).toBeCloseTo(768 / 720);
    expect(stageSize(2560, 1600)).toMatchObject({ width: 1152 }); // 16:10
    expect(stageSize(3440, 1440)).toMatchObject({ width: STAGE_MAX_W, scale: 2 }); // 더 넓으면 좌우 여백
    expect(stageSize(800, 1280).scale).toBeCloseTo(800 / 960); // 세로로 세워도 깨지지 않는다(위아래 여백)
    expect(stageSize(0, 0)).toEqual({ width: 1280, height: 720, scale: 1 });
  });

  it('화면 키보드: 입력칸을 눌렀다가 다른 곳을 누르면 키보드가 내려간다', () => {
    render(<StageFrame><ReportPasswordPanel value="" /><p data-testid="elsewhere" onPointerDown={(e) => e.preventDefault()}>밖</p></StageFrame>);
    const input = screen.getByRole('textbox');
    const host = input.closest('.skb-host')!;
    act(() => input.focus());
    expect(host).toHaveAttribute('data-open');
    fireEvent.pointerDown(screen.getByTestId('elsewhere')); // 기본 동작을 막는 곳(보고서 드래그 등)이어도
    expect(input).not.toHaveFocus();
    expect(host).not.toHaveAttribute('data-open');
  });

  it('틀 루트에 --np-screen-w/h를 쓰고 창 크기가 바뀌면 다시 계산한다', () => {
    const size = { w: window.innerWidth, h: window.innerHeight };
    const resize = (w: number, h: number) => {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: w });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: h });
      act(() => void window.dispatchEvent(new Event('resize')));
    };
    render(<StageFrame><div data-testid="inside" /></StageFrame>);
    const frame = screen.getByTestId('stage-frame');
    resize(1920, 1200);
    expect(frame.style.getPropertyValue('--np-screen-w')).toBe('1152px');
    expect(frame.style.getPropertyValue('--np-screen-h')).toBe('720px');
    expect(screen.getByTestId('inside').closest('.stage-frame__canvas')).toHaveStyle({ width: '1152px', height: '720px' }); // 사이에 화면 키보드 호스트가 있다
    resize(1024, 768);
    expect(frame.style.getPropertyValue('--np-screen-w')).toBe('960px');
    resize(size.w, size.h);
  });
});

describe('다이얼로그', () => {
  it('암호 입력: 실제 입력을 matches로 검증(정답·오답), 정답 처리 버튼은 디버그 모드에서만', async () => {
    const onResult = vi.fn();
    const { rerender } = render(<PasswordDialog open answer="STAR" onResult={onResult} successMs={0} />);
    expect(screen.queryByTestId('password-prompt')).toBeNull();
    expect(screen.queryByRole('button', { name: /정답 처리|오답 처리/ })).toBeNull();
    rerender(<PasswordDialog open answer="STAR" onResult={onResult} successMs={0} debug />);
    expect(screen.queryByRole('button', { name: '오답 처리' })).toBeNull();
    await userEvent.type(screen.getByLabelText('Password'), 'sun{enter}');
    expect(screen.getByTestId('password-error')).toHaveTextContent('Incorrect');
    expect(screen.getByTestId('password-form')).toHaveAttribute('data-status', 'wrong'); // 빨간 테두리·흔들림(CSS)
    await userEvent.clear(screen.getByLabelText('Password'));
    await userEvent.type(screen.getByLabelText('Password'), ' s t a r {enter}');
    await userEvent.click(screen.getByRole('button', { name: '정답 처리' }));
    expect(onResult.mock.calls.map((c) => c[0])).toEqual(['wrong', 'correct', 'correct']);
  });

  it('암호 입력: 정답이면 잠금 해제 연출(successMs) 뒤에 결과를 넘긴다', () => {
    vi.useFakeTimers();
    const onResult = vi.fn();
    render(<PasswordDialog open answer="STAR" onResult={onResult} />);
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'star' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enter' }));
    expect(screen.getByTestId('password-form')).toHaveAttribute('data-status', 'ok');
    expect(screen.getByTestId('password-ok')).toHaveTextContent('Unlocked');
    expect(onResult).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(FX_MS.pwUnlock));
    expect(onResult).toHaveBeenCalledWith('correct');
    vi.useRealTimers();
  });

  it('암호 입력 배치: 노아 이중 칸(둘 다 맞아야), 보안 파일 그림·숫자만', async () => {
    const onResult = vi.fn();
    const { unmount } = render(<PasswordDialog open theme="noah" layout="noah-dual" answer="PLANET·ESCAPE" onResult={onResult} successMs={0} />);
    await userEvent.type(screen.getByLabelText('Upper password'), 'PLANET');
    await userEvent.type(screen.getByLabelText('Lower password'), 'ESCAPE{enter}');
    expect(onResult).toHaveBeenLastCalledWith('correct');
    expect(screen.getByTestId('password-form')).not.toHaveTextContent(/화살표|무지개|칸\)/); // 개발용 문구 없이 표식만
    unmount();
    render(<PasswordDialog open layout="security-image" numeric maxLength={4} answer="4610" part={2} onResult={onResult} />);
    expect(screen.getByTestId('password-image')).toHaveTextContent('Security procedure step'); // 그림 파일이 없으면 틀만
    expect(screen.getByTestId('password-form')).toHaveAttribute('data-part', '2');
    expect(screen.getByTestId('password-form')).not.toHaveTextContent('[2부]');
    await userEvent.type(screen.getByLabelText('Password'), '4a6');
    expect(screen.getByLabelText('Password')).toHaveValue('46');
  });

  it('문서 뷰어(알렉스 통신 기록 2부): 잠금 줄을 누르면 onRestoreLock, restoring이면 복구 문구', async () => {
    const doc = roomContent('alex', 'p2-locked')[0].docs[0];
    const onRestoreLock = vi.fn();
    const { rerender } = render(<DocumentDialog open doc={doc} onRestoreLock={onRestoreLock} />);
    // 문서 종류는 화면에 쓰지 않고(개발용 표기 제거) 창의 data-kind로만 남는다.
    expect(screen.getByRole('dialog', { name: 'Comm Log' })).toHaveAttribute('data-kind', 'doc-comm-log');
    expect(screen.queryByTestId('doc-type')).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Comm Log' })).not.toHaveTextContent('[Comm log]');
    expect(document.querySelector('[data-paragraph="c1-1"]')).toHaveTextContent(/^α :/);
    expect(document.querySelector('[data-paragraph="c1-2"]')).toHaveTextContent(/^Ω :/);
    // 화자 라벨에 이름은 쓰지 않는다
    expect(document.querySelector('[data-paragraph="c1-1"]')).not.toHaveTextContent('Alex');
    await userEvent.click(document.querySelector('[data-restore-lock="true"]') as HTMLElement);
    expect(onRestoreLock).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[data-restore-lock="true"]')).toHaveAttribute('data-paragraph', 'c1-19');
    rerender(<DocumentDialog open doc={doc} restoring />);
    expect(document.querySelector('[data-paragraph="c1-19"]')).toHaveTextContent('[Restoring the erased record]');
  });

  it('문서 뷰어(통신 기록 복구 뒤): 말소 줄은 복구된 기록이 대신하고(복구 연출 동안만 보인다), 숨긴 줄은 그리지 않으며, c2-1의 [더보기]는 누를 수 없는 원문 글자다', async () => {
    const doc = roomContent('alex', 'p2-open')[0].docs[0];
    const { rerender } = render(<DocumentDialog open doc={doc} restoring />);
    expect(document.querySelector('[data-paragraph="c1-19"]')).toHaveAttribute('data-restoring', 'true');
    rerender(<DocumentDialog open doc={doc} hiddenParagraphs={doc.paragraphs!.filter((p) => p.id.startsWith('c2-') && p.id !== 'c2-1').map((p) => p.id)} />);
    expect(document.querySelector('[data-paragraph="c1-19"]')).toHaveTextContent('[Subsequent replies erased]'); // 복구 뒤에도 말소 줄은 남는다
    expect(document.querySelector('[data-paragraph="c2-1"]')).toHaveTextContent('To synthesize it, you need…');
    expect(document.querySelector('[data-paragraph="c2-2"]')).toBeNull();
    expect(document.querySelector('[data-paragraph="c2-1"]')).toHaveTextContent(/To synthesize it, you need… \[See more\]$/); // 원문 글자 — 버튼이 아니다
    expect(screen.queryByRole('button', { name: '[See more]' })).toBeNull();
    expect(screen.queryByRole('button', { name: '[See more]' })).toBeNull();
    rerender(<DocumentDialog open doc={doc} />);
    expect(document.querySelectorAll('[data-paragraph^="c2-"]')).toHaveLength(18);
    expect(document.querySelector('[data-paragraph="c2-18"]')).toHaveTextContent('This is Alpha.');
  });

  it('문서 뷰어(오펠리아 기록집): 공개 구역 뒤 입력칸 하나, 잠긴 구역은 숨김, 결과 문구', async () => {
    const doc = roomContent('ophelia', 'public')[0].docs[0];
    const onReportInput = vi.fn((v: string) => (v === '끝없는탐구' ? ('ok' as const) : ('wrong' as const)));
    render(<DocumentDialog open doc={doc} initialSection="input" onReportInput={onReportInput} debugReportAnswers={['HEAL']} />);
    expect(screen.getByTestId('doc-type')).toHaveTextContent('Journal');
    expect(screen.getAllByTestId('report-input')).toHaveLength(1);
    // 페이지를 바꿔도 보고서 입력칸은 하나만 유지된다.
    const pub = document.querySelector('[data-section="public"]')!;
    expect(pub).toHaveAttribute('data-reveal-on-select', 'true');
    expect(document.querySelector('[data-section="joint"]')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: '정답 처리: HEAL' }));
    expect(screen.getByTestId('report-input-result')).toHaveTextContent('Incorrect');
    await userEvent.type(screen.getByLabelText('Report password'), '끝없는탐구{enter}');
    expect(onReportInput).toHaveBeenLastCalledWith('끝없는탐구');
    expect(screen.queryByTestId('report-input-result')).toBeNull();
    // 정답이면 포커스를 놓아 화면 키보드가 내려간다.
    expect(screen.getByLabelText('Report password')).not.toHaveFocus();
    // 실물 키보드 소문자도 대문자로 보인다.
    await userEvent.type(screen.getByLabelText('Report password'), 'heal');
    expect(screen.getByLabelText('Report password')).toHaveValue('HEAL');
  });

  it('암호 입력(칸 하나): 오답이면 흔들린 뒤 입력이 비워지고, 그 전에 고치면 남는다', () => {
    vi.useFakeTimers();
    try {
      render(<PasswordDialog open answer="STAR" onResult={vi.fn()} />);
      const box = screen.getByLabelText('Password');
      fireEvent.change(box, { target: { value: 'moon' } });
      fireEvent.click(screen.getByRole('button', { name: 'Enter' }));
      expect(screen.getByTestId('password-form')).toHaveAttribute('data-status', 'wrong');
      expect(box).toHaveValue('MOON'); // 흔들리는 동안은 남아 있다
      act(() => void vi.advanceTimersByTime(PW_CLEAR_MS));
      expect(box).toHaveValue('');
      fireEvent.change(box, { target: { value: 'sun' } });
      fireEvent.click(screen.getByRole('button', { name: 'Enter' }));
      fireEvent.change(box, { target: { value: 'suns' } }); // 비우기 전에 고쳐 입력하면 그대로 둔다
      act(() => void vi.advanceTimersByTime(PW_CLEAR_MS));
      expect(box).toHaveValue('SUNS');
    } finally {
      vi.useRealTimers();
    }
  });

  it('암호 입력(글자 칸): 칸이 다 차야 입력, 오답이면 빨간 칸으로 흔들린 뒤 비워지고(그 전에 고치면 남는다), 어두운 창의 X는 닫기', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onResult = vi.fn();
    const onClose = vi.fn();
    render(<PasswordDialog open title="보안 파일" theme="lily" layout="security-image" numeric maxLength={4} answer="4610" onResult={onResult} onClose={onClose} successMs={0} />);
    expect(screen.getByRole('dialog', { name: '보안 파일' })).toHaveClass('code-dialog');
    expect(document.querySelectorAll('.code-boxes__cell')).toHaveLength(4);
    const box = screen.getByLabelText('Password');
    fireEvent.change(box, { target: { value: '12' } });
    expect(screen.getByRole('button', { name: 'Enter' })).toBeDisabled(); // 칸이 덜 찼다
    fireEvent.change(box, { target: { value: '1234' } });
    fireEvent.submit(box.closest('form')!);
    expect(onResult).toHaveBeenLastCalledWith('wrong');
    expect(screen.getByTestId('password-error')).toHaveTextContent('Incorrect.');
    expect(document.querySelector('.code-boxes')).toHaveAttribute('data-status', 'wrong');
    act(() => vi.advanceTimersByTime(PW_CLEAR_MS));
    expect(box).toHaveValue(''); // 흔들림 뒤 비운다
    fireEvent.change(box, { target: { value: '4611' } });
    fireEvent.submit(box.closest('form')!);
    fireEvent.change(box, { target: { value: '4610' } }); // 비우기 전에 고치면 비우지 않는다
    act(() => vi.advanceTimersByTime(PW_CLEAR_MS));
    expect(box).toHaveValue('4610');
    fireEvent.submit(box.closest('form')!);
    expect(onResult).toHaveBeenLastCalledWith('correct');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('태블릿 문서 창(paper): 쓴 사람 글씨(data-face)·X 닫기·개발용 표기 없음, 노아 추가 잠금은 X가 꺼지고 시스템 안내 줄', async () => {
    const onClose = vi.fn();
    const memo = roomContent('eva', 'open')[0].docs.find((d) => d.id === 'memo')!;
    const { unmount } = render(<DocumentDialog open doc={memo} onClose={onClose} />);
    const dialog = screen.getByRole('dialog', { name: "Eva's Memo" });
    expect(dialog).toHaveClass('paper');
    expect(dialog).toHaveAttribute('data-face', 'eva-hand');
    expect(dialog).not.toHaveTextContent(/\[Memo \/ Letter\]|\[음성/);
    expect(dialog.querySelector('button')).toHaveAccessibleName('Close'); // 첫 버튼이 X
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    unmount();
    const last = roomContent('lily', 'open')[0].docs.find((d) => d.id === 'last-record')!;
    const { unmount: u2 } = render(<DocumentDialog open doc={last} />);
    expect(screen.getByRole('dialog', { name: 'Last Record' })).toHaveAttribute('data-face', 'ui');
    expect(document.querySelector('[data-paragraph="lr-sign"]')).toHaveAttribute('data-sign', 'true');
    u2();
    const noahMemo = roomContent('noah', 'extra-wait')[0].docs.find((d) => d.id === 'memo')!;
    render(<NoahMemoDialog doc={noahMemo} extraLocked onClose={onClose} />);
    expect(screen.getByRole('dialog', { name: 'Memo' })).toHaveAttribute('data-face', 'noah-hand');
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull(); // 추가 잠금 중에는 X 버튼이 없다(2026-11-14)
    expect(screen.queryByTestId('dialog-sys')).toBeNull(); // '추가 잠금' 표시는 없앴다(2026-11-14)
  });

  it('문서 뷰어는 메타 정보(작성자 등)를 실제 값으로 보여 준다', () => {
    const joint = roomContent('ophelia', 'p2-joint')[0].docs[0];
    render(<DocumentDialog open doc={joint} initialSection="joint" />);
    expect(document.querySelector('[data-section="joint"] [data-meta="Joint research"]')).toHaveTextContent('Ophelia Green, Eva Pelonor');
  });

  it('뇌파 전송 화면: 코드 단계는 시스템 테마 입력(오답도 알린다), ready는 버튼 없이 연결 안내, done은 전송이 완료되었습니다(X 닫기)', async () => {
    const transmit = roomContent('eva', 'p2-code')[0].docs.find((d) => d.id === 'transmit')!;
    const onCode = vi.fn();
    const { rerender } = render(<TransmitScreen step="code" lock={transmit.lock} onCode={onCode} successMs={0} />);
    expect(screen.getByTestId('transmit-prompt')).toHaveTextContent('To proceed with recovery, enter the code on the back of the device.');
    await userEvent.type(screen.getByLabelText('Password'), 'abc{enter}');
    expect(onCode).toHaveBeenLastCalledWith('wrong');
    await userEvent.clear(screen.getByLabelText('Password'));
    await userEvent.type(screen.getByLabelText('Password'), 'revive{enter}');
    expect(onCode).toHaveBeenLastCalledWith('correct');
    rerender(<TransmitScreen step="ready" />);
    expect(screen.queryByRole('button', { name: '뇌파 전송' })).toBeNull(); // 서버가 fx brainwave start로 시작한다
    expect(screen.getByTestId('transmit-status')).toHaveTextContent('Device connection confirmed.');
    rerender(<TransmitScreen step="running" brainwave="start" />);
    expect(screen.getByTestId('transmit-sys')).toHaveTextContent('Starting brainwave transfer.');
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull(); // 전송 중에는 닫을 수 없다
    rerender(<TransmitScreen step="done" onClose={() => {}} />);
    expect(screen.getByTestId('transmit-done')).toHaveTextContent('Transfer complete.');
    expect(screen.queryByRole('button', { name: 'Close' })?.textContent).toBe(''); // 닫기는 X 그림만(글자 없음)
  });

  it('가짜 입력창: 키를 누르면 onKey, 값은 들어가지 않는다', () => {
    const onKey = vi.fn();
    render(<FakeInput onKey={onKey} />);
    fireEvent.keyDown(screen.getByLabelText('Extra lock input'), { key: 'a' });
    expect(onKey).toHaveBeenCalled();
    expect(screen.getByLabelText('Extra lock input')).toHaveValue('');
  });
});

  it('LOVE 완성(탭·탭): V를 눌러 고른 뒤 N을 누르면 LOVE가 되고, 잠시 뒤 onLoveComplete를 한 번 부른다', () => {
    vi.useFakeTimers();
    try {
      const onLove = vi.fn();
      const onLoveSubmit = vi.fn();
      const { rerender } = render(<AloneScreen mode="love" stage="v-available" onLoveComplete={onLove} onLoveSubmit={onLoveSubmit} />);
      const n = document.querySelector('[data-letter="N"]')!;
      fireEvent.click(n); // V를 고르기 전에는 아무 일도 없다
      expect(n).toHaveAttribute('data-placed', 'false');
      fireEvent.click(screen.getByTestId('love-v'));
      expect(screen.getByTestId('love-v')).toHaveAttribute('data-held', 'true');
      fireEvent.click(document.querySelector('[data-letter="O"]')!); // 다른 글자를 누르면 선택이 풀린다
      expect(screen.getByTestId('love-v')).toHaveAttribute('data-held', 'false');
      fireEvent.click(screen.getByTestId('love-v'));
      fireEvent.click(n);
      expect(n).toHaveTextContent('V');
      expect(n).toHaveAttribute('data-placed', 'true');
      expect(screen.queryByTestId('love-v')).toBeNull();
      expect(onLove).not.toHaveBeenCalled(); // 빛나는 동안은 아직
      act(() => void vi.advanceTimersByTime(900));
      expect(onLove).toHaveBeenCalledTimes(1);
      // V를 넣었으면 엔터 없이: 서버가 love-ready를 알리는 즉시 한 번 제출하고, 뒤이은 엔터는 다시 보내지 않는다(2026-11-15)
      expect(onLoveSubmit).not.toHaveBeenCalled();
      rerender(<AloneScreen mode="love" stage="love-ready" onLoveComplete={onLove} onLoveSubmit={onLoveSubmit} />);
      expect(onLoveSubmit).toHaveBeenCalledTimes(1);
      fireEvent.keyDown(window, { key: 'Enter' });
      expect(onLoveSubmit).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('LOVE 완성 뒤(love-ready): LOVE가 켜져 있고, 엔터(입력)를 눌러야 onLoveSubmit을 한 번 부른다 — "정답입니다." 글자는 띄우지 않는다(2026-11-14)', () => {
    const onSubmit = vi.fn();
    const onLoveSubmit = vi.fn();
    const { rerender } = render(<AloneScreen mode="love" stage="love-ready" onSubmit={onSubmit} onLoveSubmit={onLoveSubmit} />);
    expect(document.querySelector('[data-letter="N"]')).toHaveTextContent('V');
    expect(screen.queryByTestId('love-v')).toBeNull();
    expect(screen.queryByTestId('love-correct')).toBeNull();
    fireEvent.keyDown(screen.getByTestId('love-letters'), { key: 'Enter' });
    fireEvent.click(screen.getByTestId('alone-submit')); // 한 번 눌렀으면 더 보내지 않는다
    expect(onLoveSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
    rerender(<AloneScreen mode="love" stage="love-ready" fxStep="correct" onSubmit={onSubmit} onLoveSubmit={onLoveSubmit} />);
    expect(screen.queryByTestId('love-correct')).toBeNull();
    expect(screen.queryByText('정답입니다.')).toBeNull();
  });

  it('LOVE 완성: 서버가 v-available을 보내기 전에는 V를 만질 수 없다', () => {
    render(<AloneScreen mode="love" stage="start" fxStep="all" />);
    expect(screen.getByTestId('love-v')).toBeDisabled();
  });
describe('스토리 코드 배지 — 힌트폰에 아직 안 넣은 코드는 반짝인다(2026-11-16)', () => {
  it('넣어 본 코드 목록(hint.seen)에 없으면 data-unseen, 있으면(별칭·소문자 무관) 평소, 목록을 모르면 반짝이지 않는다', () => {
    const { rerender } = render(<HintCodeBadge code="ALEX" />);
    expect(screen.getByTestId('hint-code')).not.toHaveAttribute('data-unseen');
    rerender(<HintSeenProvider codes={parseSeenCodes('NAME,SELF')}><HintCodeBadge code="ALEX" /></HintSeenProvider>);
    expect(screen.getByTestId('hint-code')).toHaveAttribute('data-unseen', 'true');
    rerender(<HintSeenProvider codes={parseSeenCodes('name, alex')}><HintCodeBadge code="ALEX" /></HintSeenProvider>);
    expect(screen.getByTestId('hint-code')).not.toHaveAttribute('data-unseen');
  });
});

describe('엔딩 레버 대기(2026-11-16): 네 방은 USER 카드, 에바는 『행성·탈출』 프로젝트 설계도', () => {
  it('idle planet: 잠금 화면 USER 카드 — 액자(USER)·3D 행성 로고·그 방 이름, 버튼 없음', () => {
    const { container } = render(<PowerScreen variant="planet" room="alex" />);
    const screenEl = container.querySelector('[data-screen="power"]')!;
    expect(screenEl).toHaveAttribute('data-variant', 'planet');
    expect(screenEl).toHaveAttribute('data-person', 'alex');
    expect(screenEl.querySelector('.hud-frame--l')).toHaveTextContent('USER');
    expect(screenEl.querySelector('svg.orbit-logo')).not.toBeNull();
    expect(screenEl.querySelector('.login__person')).toHaveTextContent('ALEX');
    expect(screenEl.querySelectorAll('button')).toHaveLength(0);
  });
  it('엔딩 설계도 안: 노아가 말하는 동안(「노아의 방주」)은 레버 그림에 링·지구가 없다', () => {
    const design = roomContent('eva', 'end-design')[0].docs.find((d) => d.id === 'design')!;
    const { rerender } = render(<ArkNoahContext.Provider value={false}><DocumentDialog open doc={design} /></ArkNoahContext.Provider>);
    expect(screen.getByTestId('lever-rig')).toHaveAttribute('data-ring', 'true');
    rerender(<ArkNoahContext.Provider value><DocumentDialog open doc={design} /></ArkNoahContext.Provider>);
    expect(screen.getByTestId('lever-rig')).toHaveAttribute('data-ring', 'false');
  });

  it('엔딩 설계도 바탕화면 타일(ark): 노아가 말하는 동안 이름의 「탈출」이 「노아의 방주」, 아이콘은 지구 없이 초록(data-ark-on)', () => {
    const items = [{ id: 'design', name: '행성·탈출 프로젝트 설계도', kind: 'file' as const, icon: 'planet' as const, ark: true }];
    const { rerender } = render(<ArkNoahContext.Provider value={false}><HomeScreen person="eva" items={items} /></ArkNoahContext.Provider>);
    expect(screen.getByTestId('desk-ark')).not.toHaveAttribute('data-noah');
    expect(screen.getByRole('button', { name: '행성·탈출 프로젝트 설계도' })).not.toHaveAttribute('data-ark-on');
    rerender(<ArkNoahContext.Provider value><HomeScreen person="eva" items={items} /></ArkNoahContext.Provider>);
    expect(screen.getByTestId('desk-ark')).toHaveAttribute('data-noah', 'true');
    expect(screen.getByRole('button', { name: '행성·탈출 프로젝트 설계도' })).toHaveAttribute('data-ark-on', 'true');
  });

  it('에바 end-design 설계도: 맨 위 「프로젝트 『탈출』」의 탈출 자리가 노아의 방주와 번갈아 쓰이고, 그림 아래에 「프로젝트 『행성』」', () => {
    const design = roomContent('eva', 'end-design')[0].docs.find((d) => d.id === 'design')!;
    expect(design.title).toBe('Project PLANET·ESCAPE Design');
    expect(design.ark).toBe(true);
    render(<DocumentDialog open doc={design} />);
    expect(screen.getByTestId('design-ark')).toHaveTextContent("ESCAPENOAH'S ARK");
    expect(screen.getByLabelText('Project ESCAPE')).toBeInTheDocument();
    expect(screen.getByText('And...')).toBeInTheDocument();
    expect(screen.getByText('Project PLANET')).toBeInTheDocument();
  });
  it('노아가 말하는 동안(ark-noah)은 설계도의 『탈출』이 내내 「노아의 방주」', () => {
    const design = roomContent('eva', 'end-design')[0].docs.find((d) => d.id === 'design')!;
    const { rerender } = render(<ArkNoahContext.Provider value={false}><DocumentDialog open doc={design} /></ArkNoahContext.Provider>);
    expect(screen.getByTestId('design-ark')).not.toHaveAttribute('data-noah');
    rerender(<ArkNoahContext.Provider value={true}><DocumentDialog open doc={design} /></ArkNoahContext.Provider>);
    expect(screen.getByTestId('design-ark')).toHaveAttribute('data-noah', 'true');
  });
  it('뇌파 전송 뒤(p2-done)부터 엔딩과 같은 설계도 — 지직임·「프로젝트 『행성』」, 전송 전(p2-button)에는 없다', () => {
    const after = roomContent('eva', 'p2-done')[0].docs.find((d) => d.id === 'design')!;
    expect(after).toEqual(roomContent('eva', 'end-design')[0].docs.find((d) => d.id === 'design'));
    const before = roomContent('eva', 'p2-button')[0].docs.find((d) => d.id === 'design')!;
    render(<DocumentDialog open doc={before} />);
    expect(screen.queryByTestId('design-ark')).toBeNull();
    expect(screen.queryByText('Project PLANET')).toBeNull();
  });
});
