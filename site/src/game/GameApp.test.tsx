import { afterEach, describe, expect, it, vi } from 'vitest';
import { WATCH_RELEASE_MS } from './defaults';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BUSY_WATCHDOG_MS, COMM_RESTORE_MS, FX_PLACEHOLDER_MS, GameApp, TEXT_READ_MS } from './GameApp';
import { debugEnabled, setLocalDebug, setServerDebug } from '../debug';
import { APPROVAL_TRANSMIT_MS, approvalTotalMs } from '../components/fx/ApprovalTransmitOverlay';
import { AUTO_X_FILL, AUTO_X_MS, FX_MS, NO_INPUT_MS, VEA_SPELL_MS, WRONG_BACK_MS } from '../components';
import { DEFAULT_PANEL, type Room } from './types';
import { roomFromSearch } from '../App';
import { FILM_END_MS } from '../components/fx/ConfessionFilm';
import { REPORT_GLITCH_MS } from '../components/dialogs/ReportBookViewer';
import { LOVE_STEP_MS, MORPH_FRAME_MS } from '../components/screens/AloneScreen';

const trigger = vi.fn();
// 1부 브금용 `<room>:touch`는 기기를 건드릴 때마다 나가는 신호라 진행 트리거(trigger)와 따로 모은다.
const touches = vi.fn();
// 화면 효과음(메인이 아닌 방 → 서버 → 메인 컴퓨터, `ui:sfx-<이름>`)도 진행 트리거와 따로 모은다.
const sfxSent = vi.fn();
const sendTrigger = (name: string, payload?: unknown) => (name.endsWith(':touch') ? touches(name) : name.startsWith('ui:sfx-') ? sfxSent(name) : payload === undefined ? trigger(name) : trigger(name, payload));
let state: { name: string; stateId: string | null; payload: Record<string, unknown> } = { name: 'default', stateId: null, payload: {} };
// 메시지 핸들러를 잡아 두고 테스트에서 직접 호출한다.
const handlers: Record<string, (p: Record<string, unknown>) => unknown> = {};

// Helper 연결 상태(rk.bridge). 기본은 없음 — 'connected'로 두면 GameApp이 client:sync를 한 번 보낸다.
let bridge: string | undefined;
// Helper 자막 슬롯(rk.subtitle) — 메인의 엔딩 자막이 읽는다.
let subtitle: { html: string; css: string } | undefined;

vi.mock('@roomkit/helper-react', () => ({
  useRoomKit: () => ({ state, trigger: sendTrigger, bridge, subtitle }),
  useRoomKitMessage: (name: string, h: (p: Record<string, unknown>) => unknown) => {
    handlers[name] = h;
  },
}));

const home = (room: string, stage: string, extra: Record<string, unknown> = {}) => ({ name: 'home', stateId: 's', payload: { room, stage, ...extra } });
const msg = (name: string, p: Record<string, unknown>) => act(async () => void handlers[name](p));
const calls = (name: string) => trigger.mock.calls.filter((c) => c[0] === name);
/** 부팅 연출 없이(bootMs 0), 클라이언트 연출(승인 전송 오버레이·암호 잠금 해제) 없이(instantFx) 그린다. */
const game = (room: Room) => <GameApp room={room} bootMs={0} instantFx />;
const start = (room: Room, s: typeof state) => {
  trigger.mockClear();
  touches.mockClear();
  sfxSent.mockClear();
  state = s;
  return render(game(room));
};
/** 로그인 버튼(승인된 방·2부·차례 아님의 잠긴 칸)을 누른다. 1부 승인 차례(password)는 로그인 화면에 글자 칸이 바로 있어 누를 버튼이 없다. */
const login = async () => {
  const button = screen.queryByRole('button', { name: 'Log in' });
  if (button) await userEvent.click(button);
};
const screenOf = (name: string) => document.querySelector(`[data-screen="${name}"]`);
/**
 * 바탕화면에서 문서를 열어 TEXT_READ_MS 동안 둔 뒤 닫는다(글 문서는 열어 둔 시간으로 읽음). 읽음 타이머가 가짜 시계에 걸리도록 열기 전에
 * 가짜 시계를 켜고(실제 시간도 흐르게 — userEvent), 닫은 뒤 실제 시계로 돌린다. `check`는 창이 열린 동안 확인할 것.
 */
const readDoc = async (title: string, check?: () => void) => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  await userEvent.click(screen.queryByText(title) ?? screen.getByRole('button', { name: title })); // 두 줄로 쓰는 이름(planet·escape)은 접근성 이름으로 찾는다
  check?.();
  act(() => { vi.advanceTimersByTime(TEXT_READ_MS); });
  await userEvent.click(screen.getByRole('button', { name: 'Close' }));
  vi.useRealTimers();
};
const confirm = () => userEvent.click(screen.getByRole('button', { name: 'OK' }));
/** 지금 게임 화면의 window.pe.snapshot(). */
const snapshot = () => window.pe!.snapshot() as import('./devtools').PeSnapshot;
/**
 * awaited fx를 보내고(그 자리에서 다시 그린 뒤) ack를 기다린다. 500ms 안에 ack되면 true —
 * 대상이 그려지지 않아 시간 초과(REVEAL_TIMEOUT_MS 3초)로 풀리는 경우는 false로 잡는다.
 */
const fxAck = async (p: Record<string, unknown>) => {
  let ack!: Promise<boolean>;
  act(() => { ack = (handlers.fx(p) as Promise<void>).then(() => true); });
  let result = false;
  await act(async () => { result = await Promise.race([ack, new Promise<boolean>((r) => setTimeout(() => r(false), 500))]); });
  return result;
};
/** 보고서 바인더를 'Next page'로 넘긴다 — 조건이 맞거나 마지막 장이면 멈춘다(한 번 누르면 두 장씩 넘어간다). */
const pageUntil = async (done: () => boolean) => {
  for (let i = 0; i < 40 && !done(); i++) {
    const next = screen.queryByRole<HTMLButtonElement>('button', { name: 'Next page' });
    if (!next || next.disabled) return;
    await userEvent.click(next);
  }
};
/** 지금 펼친 두 장(넘겨 둔 잠금 장 제외)에 보이는 구역. */
const shownSections = () => [...document.querySelectorAll('article.report-sheet:not(.report-sheet--offstage)')]
  .filter((a) => !a.closest('[inert]'))
  .map((a) => a.getAttribute('data-section'));

/** 서버에서 지워진 트리거 — 어떤 흐름에서도 보내면 안 된다(테스트마다 확인). */
const REMOVED_TRIGGERS = ['main:name-ok', 'main:verify-failed', 'main:approved', 'main:lily-done', 'main:past-opened', 'main:p2-done', 'alex:play-comm2', 'alex:p2-done', 'alex:activity', 'ophelia:activity', 'noah:activity', 'eva:activity', 'main:activity', 'main:run-project-2', 'eva:p2-done', 'eva:transmit'];
afterEach(() => {
  for (const t of REMOVED_TRIGGERS) expect(calls(t), t).toHaveLength(0);
  vi.useRealTimers();
  // 디버그 스토어는 모듈 전역이다 — 테스트마다 끈다.
  setServerDebug(false);
  setLocalDebug(null);
  subtitle = undefined;
});

describe('전원·부팅', () => {
  it('state가 없으면 로고 대기 화면을 그린다', () => {
    start('alex', { name: 'default', stateId: null, payload: {} });
    expect(document.querySelector('[data-screen="power"][data-variant="logo"]')).not.toBeNull();
  });

  it('idle(off)은 검정 화면이고, 홈으로 켜질 때 부팅 화면 뒤 로그인 화면이 된다', () => {
    vi.useFakeTimers();
    state = { name: 'idle', stateId: 's', payload: { variant: 'off' } };
    const { rerender } = render(<GameApp room="alex" />);
    expect(document.querySelector('[data-screen="power"][data-variant="off"]')).not.toBeNull();
    state = home('alex', 'locked', { current: 'alex' });
    rerender(<GameApp room="alex" />);
    expect(screenOf('boot')).not.toBeNull();
    expect(screenOf('login')).toBeNull();
    act(() => vi.advanceTimersByTime(1500));
    expect(screenOf('login')).not.toBeNull();
    // 2부 재부팅은 한 줄 더
    state = { name: 'idle', stateId: 's', payload: { variant: 'off' } };
    rerender(<GameApp room="alex" />);
    state = home('alex', 'p2-locked', { focus: 'alex' });
    rerender(<GameApp room="alex" />);
    expect(screenOf('boot')).toHaveAttribute('data-reboot', 'true');
  });

  it('프롤로그 메인(main.name)은 꺼진 채로 입력을 기다리고, 키 입력에 main:wake → 로고만 → 이름 안내 대사가 끝나면(잠금 해제) 이름 입력', async () => {
    start('main', { name: 'main.name', stateId: 's', payload: {} });
    expect(document.querySelector('[data-screen="power"][data-wake="true"]')).not.toBeNull();
    expect(screen.queryByLabelText('Name')).toBeNull();
    expect(trigger).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: 'a' });
    fireEvent.keyDown(window, { key: 'b' });
    expect(calls('main:wake')).toHaveLength(1);
    // 서버가 잠깐 쉬었다 "이름을 입력해 주세요."를 읽는 동안은 로고만
    expect(screenOf('name-entry')).toHaveAttribute('data-prompt', 'waiting');
    expect(screen.queryByLabelText('Name')).toBeNull();
    await msg('ui.lock', { locked: true });
    expect(screen.queryByLabelText('Name')).toBeNull();
    await msg('ui.lock', { locked: false });
    expect(screen.getByLabelText('Name')).toHaveAttribute('placeholder', 'Enter your name.');
    expect(snapshot().namePrompt).toBe('ready');
  });

  it('이름 칸: 대사를 건너뛰어 잠금을 받지 못해도 fx name-ready나 시간이 지나면 뜨고, ui.reset이면 바로 뜬다', async () => {
    vi.useFakeTimers();
    const { unmount } = start('main', { name: 'main.name', stateId: 's', payload: {} });
    fireEvent.pointerDown(window);
    expect(screen.queryByLabelText('Name')).toBeNull();
    act(() => vi.advanceTimersByTime(FX_MS.namePromptFallback + 10));
    expect(screen.getByLabelText('Name')).toBeInTheDocument(); // 잠금을 한 번도 받지 못함 → 대체 시간
    unmount();
    const r2 = start('main', { name: 'main.name', stateId: 's', payload: {} });
    fireEvent.pointerDown(window);
    act(() => void handlers.fx({ name: 'name-ready', params: {} }));
    expect(screen.getByLabelText('Name')).toBeInTheDocument();
    r2.unmount();
    start('main', { name: 'main.name', stateId: 's', payload: {} });
    fireEvent.pointerDown(window);
    act(() => void handlers['ui.lock']({ locked: true }));
    act(() => vi.advanceTimersByTime(FX_MS.namePromptFallback + 10));
    expect(screen.queryByLabelText('Name')).toBeNull(); // 대사 중에는 기다린다
    act(() => void handlers['ui.reset']({}));
    expect(screen.getByLabelText('Name')).toBeInTheDocument();
  });
});

describe('프롤로그·전환부(메인)', () => {
  it('이름(프롤로그 — 영문 대문자만, 실물 키보드 Enter): 등록된 이름이면 main:name:<인물>, 아니면 "That name is not registered."', async () => {
    start('main', { name: 'main.name', stateId: 's', payload: {} });
    fireEvent.pointerDown(window);
    await msg('fx', { name: 'name-ready', params: {} });
    expect(screen.queryByTestId('name-keypad')).toBeNull(); // 메인 컴퓨터는 화면 키보드 없음
    await userEvent.type(screen.getByLabelText('Name'), 'vea{enter}');
    expect(screen.getByTestId('name-error')).toHaveTextContent('That name is not registered.');
    expect(trigger.mock.calls.map((c) => c[0])).toEqual(['main:wake', 'main:name-unknown']);
    await userEvent.type(screen.getByLabelText('Name'), ' Alex{enter}'); // 실물 Enter도 된다(공백은 들어가지 않는다)
    expect(trigger).toHaveBeenCalledWith('main:name:alex');
    await userEvent.type(screen.getByLabelText('Name'), 'lily{enter}');
    expect(calls('main:name:lily')).toHaveLength(0); // 한 화면에 한 번만
  });

  it('본인 확인: 인물별 질문·칸 수, 10초가 지나면 main:verify-failed:<인물>(한 번)', () => {
    vi.useFakeTimers();
    start('main', { name: 'main.verify', stateId: 's', payload: { person: 'lily' } });
    expect(screen.getByRole('heading')).toHaveTextContent("What is Lily's favorite word?");
    expect(screen.getByTestId('verify-boxes')).toHaveTextContent('5 letters');
    expect(screen.getByTestId('verify-timer')).toHaveTextContent('Time limit 10');
    for (let i = 0; i < 9; i++) act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByTestId('verify-timer')).toHaveTextContent('Time limit 1');
    expect(calls('main:verify-failed:lily')).toHaveLength(0);
    act(() => vi.advanceTimersByTime(1000));
    expect(calls('main:verify-failed:lily')).toHaveLength(1);
    expect(screen.getByTestId('verify-x')).toBeInTheDocument();
    expect(screen.getByTestId('verify-timer')).toHaveAttribute('data-gone', 'true'); // 0초가 되면 시계가 사라진다(2026-11-14)
    expect(screen.getByLabelText('Answer')).toBeDisabled();
  });

  it('본인 확인(에바): 다섯 색 칸, 제출하면 바로 실패(한 번)', async () => {
    start('main', { name: 'main.verify', stateId: 's', payload: { person: 'eva' } });
    expect(document.querySelectorAll('[data-box]')).toHaveLength(5);
    await userEvent.type(screen.getByLabelText('Answer'), 'ALONE');
    await userEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(calls('main:verify-failed:eva')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  });

  it('실행자 신원 확인: 인물별 안내, 알렉스·노아는 저절로 X → 틀렸습니다 → 2초 뒤, 오펠리아·릴리는 5초 무입력 뒤 이름 입력으로', () => {
    vi.useFakeTimers();
    start('main', { name: 'main.project-id', stateId: 's', payload: {} });
    expect(screenOf('name-entry')).toHaveTextContent('Verifying identity to run Project ESCAPE.');
    const submit = (name: string) => {
      fireEvent.change(screen.getByLabelText('Name'), { target: { value: name } });
      fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    };
    submit('alex');
    expect(screenOf('identity-check')).toHaveAttribute('data-branch', 'auto-wrong');
    expect(screenOf('identity-check')).toHaveTextContent("What is Alex's favorite word?");
    for (let i = 0; i < AUTO_X_FILL; i++) act(() => vi.advanceTimersByTime(AUTO_X_MS));
    expect(screen.getByLabelText('Answer')).toHaveValue('X'.repeat(AUTO_X_FILL));
    expect(screen.getByTestId('identity-wrong')).toHaveTextContent('Incorrect.');
    act(() => vi.advanceTimersByTime(WRONG_BACK_MS));
    expect(screenOf('identity-check')).toBeNull();
    submit('OPHELIA');
    expect(screenOf('identity-check')).toHaveAttribute('data-blur', 'true');
    act(() => vi.advanceTimersByTime(NO_INPUT_MS - 1));
    expect(screenOf('identity-check')).not.toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(screenOf('identity-check')).toBeNull();
    submit('vea');
    expect(screen.getByTestId('name-error')).toHaveTextContent('That name is not registered.');
    expect(trigger.mock.calls.map(c => c[0])).toEqual(['main:project-wrong:alex', 'main:name-unknown']); // 인사·질문 음성(project-intro)은 더 내지 않는다(2026-11-14)
    submit('Eva');
    expect(trigger).toHaveBeenCalledWith('main:name2-ok');
  });

  it('ALONE은 5색 칸에 직접 입력해 엔터로 제출(오답은 화면에 틀렸습니다), LOVE는 미리 채운 ALONE을 엔터로만 제출(main:alone-wrong 한 번), lock-input이면 잠긴다', async () => {
    const { unmount } = start('main', { name: 'main.alone', stateId: 's', payload: { mode: 'alone', stage: 'start' } });
    expect(document.querySelectorAll('[data-box]')).toHaveLength(5);
    const badge = () => screen.queryAllByTestId('hint-code');
    expect(badge()).toHaveLength(0); // 스토리 코드(NONE)는 한 번 틀린 뒤에만
    const first = () => screen.getByLabelText('Letter 1');
    await userEvent.click(first());
    await userEvent.keyboard('XXXXX{Enter}'); // 한 글자마다 다음 칸으로 넘어간다
    expect(trigger.mock.calls.map((c) => c[0])).toEqual(['main:alone-wrong-tr']); // 서버 "Incorrect." 음성
    expect(screen.getByTestId('alone-wrong')).toHaveTextContent('Incorrect.');
    expect(badge()).toHaveLength(1);
    expect(first()).toHaveValue(''); // 오답이면 칸이 비워진다
    await userEvent.click(first());
    await userEvent.keyboard('alone{Enter}'); // 소문자도 대문자로
    expect(trigger).toHaveBeenCalledWith('main:alone-ok');
    expect(screen.getByTestId('alone-ok')).toHaveTextContent('Input confirmed.'); // 레버 화면 전 확인 문구
    unmount();
    const { rerender } = start('main', { name: 'main.alone', stateId: 's', payload: { mode: 'love', stage: 'start' } });
    const cells = screen.getByTestId('love-letters');
    expect(cells).toHaveTextContent('ALONE');
    expect(screen.queryByRole('button', { name: /ALONE 제출/ })).toBeNull(); // 버튼이 없다 — 엔터만
    expect(badge()).toHaveLength(0); // 클라이맥스 LAST는 V 드래그가 가능해진 뒤(stage v-available)에만
    cells.focus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard('{Enter}');
    expect(calls('main:alone-wrong')).toHaveLength(1);
    expect(badge()).toHaveLength(0); // 제출 직후(V 등장·변형·N 회색 연출 중)에는 아직 없다(2026-11-16)
    state = { name: 'main.alone', stateId: 's', payload: { mode: 'love', stage: 'v-available' } };
    rerender(game('main'));
    expect(badge()).toHaveLength(1);
    expect(badge()[0]).toHaveAccessibleName('Hint code LAST');
    screen.getByTestId('love-letters').focus();
    expect(screen.queryByRole('button', { name: /ALONE 제출/ })).toBeNull(); // 버튼이 없다 — 엔터만
    await userEvent.keyboard('{Enter}'); // 한 번 더 눌러도
    await userEvent.keyboard('{Enter}');
    expect(calls('main:alone-wrong')).toHaveLength(1); // 서버로는 한 번만 간다
    await msg('fx', { name: 'lock-input', params: {} });
    expect(screenOf('alone')).toHaveAttribute('data-locked', 'true');
  });

  it('레버 연결 표시: 서버 state(attached)를 따르고, 디버그 모드여도 레버 버튼은 없다(수동활성 ON이면 연결됨)', async () => {
    const { rerender } = start('main', { name: 'main.lever', stateId: 's', payload: { armed: true, stage: 'final', attached: false } });
    expect(screen.getByLabelText('ESCAPE ready — please pull the PLANET·ESCAPE lever down.')).toBeInTheDocument();
    expect(screen.getByTestId('lever-link')).toHaveTextContent('Disconnected');
    await msg('fx', { name: 'glitch', params: { on: true, who: 'noah' } }); // 노아 환청 동안 「탈출」 → 「노아의 방주」 고정
    expect(screen.getByTestId('lever-ark')).toHaveAttribute('data-noah', 'true');
    await msg('fx', { name: 'glitch', params: { on: false } });
    expect(screen.getByTestId('lever-ark')).not.toHaveAttribute('data-noah');
    await msg('debug.set', { on: true, text: '' });
    expect(screen.queryByRole('button', { name: /레버|올리기|내리기/ })).toBeNull(); // 디버그 모드는 레버 버튼과 상관없다
    // 서버가 state를 다시 보낸다(`{{vars.leverAttached}}` 보간이라 문자열로 올 수 있다).
    state = { name: 'main.lever', stateId: 's', payload: { armed: 'true', stage: 'final', attached: 'true' } };
    rerender(game('main'));
    expect(screen.getByTestId('lever-link')).toHaveTextContent('Connected');
    expect(screenOf('lever')).toHaveAttribute('data-armed', 'true');
    state = { name: 'main.lever', stateId: 's', payload: { armed: 'false', stage: 'disabled', attached: 'false' } };
    rerender(game('main'));
    expect(screen.getByTestId('lever-link')).toHaveTextContent('Disconnected');
    expect(screenOf('lever')).toHaveAttribute('data-armed', 'false');
    await msg('lever.buttons', { on: true }); // 수동활성 ON: 실물 레버가 없어도 연결됨으로 보인다
    expect(screen.getByTestId('lever-link')).toHaveTextContent('Connected');
  });

  it('레버 위치: 서버 state(pos)를 따른다(화면에는 그리지 않고 상태로만 둔다)', () => {
    const { rerender } = start('main', { name: 'main.lever', stateId: 's', payload: { armed: true, stage: 'transition', attached: true } });
    expect(screen.getByTestId('lever-position')).toHaveAttribute('data-position', 'mid'); // pos가 없으면(옛 서버) 중립
    for (const pos of ['down', 'up', 'mid']) {
      state = { name: 'main.lever', stateId: 's', payload: { armed: true, stage: 'transition', attached: true, pos } };
      rerender(game('main'));
      expect(screen.getByTestId('lever-position')).toHaveAttribute('data-position', pos);
    }
  });

  it('비아 소개 뒤 예·아니오: 서버 state(choice)가 켜져 있는 동안만 뜨고, 한 번 누르면 트리거 하나만 가고 둘 다 잠긴다', async () => {
    const lever = (choice: unknown) => ({ name: 'main.lever', stateId: 's', payload: { armed: false, stage: 'disabled', attached: true, choice } });
    const { rerender } = start('main', lever('false'));
    expect(screen.queryByTestId('vea-choice')).toBeNull();
    state = lever('true'); // 서버가 '{{vars.veaChoice}}'를 보간하므로 문자열로 온다
    rerender(game('main'));
    expect(screen.getByRole('button', { name: 'Yes' })).toBeEnabled();
    await userEvent.click(screen.getByRole('button', { name: 'No' }));
    await userEvent.click(screen.getByRole('button', { name: 'Yes' }));
    expect(trigger.mock.calls.map((c) => c[0])).toEqual(['main:vea-no']);
    expect(screen.getByRole('button', { name: 'Yes' })).toBeDisabled();
    state = lever('false'); // 서버가 다음으로 넘어가면 걷힌다
    rerender(game('main'));
    expect(screen.queryByTestId('vea-choice')).toBeNull();
  });

  it('비아 9-03 뒤 그래·다시 켜줘(choice restart) → 키보드로 다시 켜줘를 고르고 Enter → main:vea-again, 이어 explore면 예·아니요로 새로 뜬다', async () => {
    const lever = (choice: unknown) => ({ name: 'main.lever', stateId: 's', payload: { armed: false, stage: 'disabled', attached: true, choice } });
    const { rerender } = start('main', lever('restart'));
    expect(screen.getByRole('button', { name: 'Okay' })).toBeEnabled();
    await userEvent.keyboard('{ArrowDown}{ArrowUp}');
    expect(screen.getByRole('button', { name: 'Okay' })).toHaveAttribute('data-selected');
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(trigger.mock.calls.map((c) => c[0])).toEqual(['main:vea-again']);
    state = lever('explore');
    rerender(game('main'));
    expect(screen.getByRole('button', { name: 'Yes' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'No' })).toBeEnabled();
  });

  it('비아 9-09 뒤 찾았어·못 찾겠어(choice found) → 못 찾겠어는 main:vea-find-again, 찾았어는 main:vea-found', async () => {
    const lever = (choice: unknown) => ({ name: 'main.lever', stateId: 's', payload: { armed: false, stage: 'disabled', attached: true, choice } });
    const { rerender } = start('main', lever('found'));
    await userEvent.click(screen.getByRole('button', { name: "Can't find it. Tell me again" }));
    state = lever(''); // 서버가 받으면 선택지를 걷고 9-08부터 다시 → 다시 묻는다
    rerender(game('main'));
    state = lever('found');
    rerender(game('main'));
    await userEvent.click(screen.getByRole('button', { name: 'Found it' }));
    expect(trigger.mock.calls.map((c) => c[0])).toEqual(['main:vea-find-again', 'main:vea-found']);
  });

  it('레버 수동활성: 기본 꺼짐 → 서버 lever.buttons로 끌어 움직이는 레버를 켜고 끈다(ui.reset 뒤에도 유지)', async () => {
    start('main', { name: 'main.lever', stateId: 's', payload: { armed: true, stage: 'transition', attached: true } });
    expect(screen.queryByRole('slider', { name: 'Lever handle' })).toBeNull();
    await msg('lever.buttons', { on: 'true' }); // client:sync는 '{{vars.leverButtons}}' 보간이라 문자열로 올 수 있다
    const knob = screen.getByRole('slider', { name: 'Lever handle' });
    knob.focus();
    await userEvent.keyboard('{ArrowDown}'); // 중립 → 아래
    await userEvent.keyboard('{ArrowUp}'); // 서버가 아직 위치를 안 바꿨어도 화면은 아래에 있다 → 중립
    expect(trigger.mock.calls.map((c) => c[0])).toEqual(['lever:down', 'lever:mid']);
    await msg('ui.reset', {});
    expect(screen.getByRole('slider', { name: 'Lever handle' })).toBeInTheDocument();
    await msg('lever.buttons', { on: false });
    expect(screen.queryByRole('slider', { name: 'Lever handle' })).toBeNull();
  });
});

describe('로그인(§11.6)', () => {
  it('1부 차례: 로그인 → 그 인물의 암호 입력창(실제 입력 검증) → 정답 alex:approved → stage가 열리면 홈 + 자동 열기', async () => {
    const { rerender } = start('alex', home('alex', 'locked', { current: 'alex' }));
    expect(screenOf('login')).toHaveAttribute('data-mode', 'password');
    await login();
    expect(screen.getByTestId('password-form')).toHaveAttribute('data-theme', 'alex');
    await userEvent.type(screen.getByLabelText('Password'), 'moon');
    await userEvent.click(screen.getByRole('button', { name: 'Enter' }));
    expect(screen.getByTestId('password-error')).toHaveTextContent('Incorrect');
    expect(trigger.mock.calls.map((c) => c[0])).toEqual(['alex:wrong']);
    expect(sfxSent).toHaveBeenCalledWith('ui:sfx-wrong'); // 오답음은 기기가 아니라 메인 컴퓨터에서(서버 ev.ui-sfx.wrong)
    await userEvent.clear(screen.getByLabelText('Password'));
    await userEvent.type(screen.getByLabelText('Password'), ' star ');
    await userEvent.click(screen.getByRole('button', { name: 'Enter' }));
    expect(calls('alex:approved')).toHaveLength(1);
    expect(screen.queryByTestId('password-form')).toBeNull();
    expect(screenOf('login')).not.toBeNull(); // 서버가 stage를 바꾸기 전까지
    state = home('alex', 'open', { current: 'ophelia', autoOpen: { folder: 'alex', nonce: 1 } });
    rerender(game('alex'));
    expect(screenOf('home')).not.toBeNull();
    expect(document.querySelector('[data-doc="comm"]')).not.toBeNull(); // 파일이 바탕화면에 바로 뜬다
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('노아 승인 코드는 이중 칸(상단·하단) — 둘 다 맞아야 정답', async () => {
    start('noah', home('noah', 'locked', { current: 'noah' }));
    await login();
    expect(screen.getByTestId('password-form')).toHaveAttribute('data-layout', 'noah-dual');
    await userEvent.type(screen.getByLabelText('Upper password'), 'planet');
    await userEvent.type(screen.getByLabelText('Lower password'), 'rocket');
    await userEvent.click(screen.getByRole('button', { name: 'Enter' }));
    expect(screen.getByTestId('password-error')).toBeInTheDocument();
    expect(calls('noah:wrong')).toHaveLength(1);
    await userEvent.clear(screen.getByLabelText('Lower password'));
    await userEvent.type(screen.getByLabelText('Lower password'), 'escape');
    await userEvent.click(screen.getByRole('button', { name: 'Enter' }));
    expect(trigger).toHaveBeenCalledWith('noah:approved');
  });

  it('차례가 아니면 순서 안내(암호창 없음), 추가 잠금 중이면 태블릿이 반응하지 않는다(릴리의 컴퓨터도)', async () => {
    const { unmount } = start('ophelia', home('ophelia', 'locked', { current: 'alex' }));
    // 로그인 화면이 순서 안내를 띄운다(칸 없음). 누르면 창 없이 서버 순서 안내(음성)만 요청한다.
    expect(screen.getByTestId('login-panel')).toHaveTextContent('It is not your turn for approval yet.');
    await login();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByTestId('password-form')).toBeNull();
    expect(calls('approval:turn:ophelia:alex')).toHaveLength(1);
    unmount();
    for (const room of ['eva', 'lily'] as const) {
      const { unmount: off } = start(room, home(room, 'extra-locked', { current: 'noah' }));
      expect(screenOf('login')).toHaveAttribute('data-mode', 'extra-locked');
      await login();
      expect(screen.queryByRole('dialog')).toBeNull(); // final_scenario: 추가 잠금 중에는 터치해도 아무 반응이 없다
      expect(screen.queryByTestId('password-form')).toBeNull();
      expect(trigger).not.toHaveBeenCalled();
      off();
    }
  });

  it('승인된 방은 바로 홈. 추가 잠금이 걸리면 로그인 화면으로 돌아가고, 풀리면 다시 로그인된 홈', async () => {
    const { rerender } = start('alex', home('alex', 'done', { current: 'ophelia' }));
    await login();
    expect(screenOf('home')).not.toBeNull();
    state = home('alex', 'extra-locked', { current: 'noah' });
    rerender(game('alex'));
    expect(screenOf('login')).toHaveAttribute('data-mode', 'extra-locked');
    state = home('alex', 'done', { current: 'eva' });
    rerender(game('alex'));
    expect(screenOf('home')).not.toBeNull();
  });

  it('노아 추가 잠금(extraLock): 알렉스는 로그인 화면으로 가지 않고 바탕화면 전체가 사슬에 덮이며, 풀리면 걷힌다', async () => {
    const { rerender } = start('alex', home('alex', 'done', { current: 'noah', extraLock: true }));
    await login();
    expect(screenOf('home')).not.toBeNull();
    expect(screen.getByTestId('desktop-chains')).toBeInTheDocument();
    state = home('alex', 'done', { current: 'eva', extraLock: false });
    rerender(game('alex'));
    expect(screen.queryByTestId('desktop-chains')).toBeNull();
    expect(screenOf('home')).not.toBeNull();
  });

  it('1부 승인을 마쳐 차례가 넘어가도 보던 문서는 그대로 두고, 추가 잠금이 걸리면 닫고 바탕화면으로 돌아간다', async () => {
    const { rerender } = start('alex', home('alex', 'open', { current: 'alex' }));
    const pe = window.pe!;
    act(() => { pe.setLogin(true); pe.openDoc('comm'); });
    expect((pe.snapshot() as import('./devtools').PeSnapshot).doc).toBe('comm');
    state = home('alex', 'done', { current: 'ophelia' });
    rerender(game('alex'));
    expect((pe.snapshot() as import('./devtools').PeSnapshot).doc).toBe('comm'); // 승인되는 동안에도 계속 본다(2026-11-15)
    state = home('alex', 'done', { current: 'noah', extraLock: true });
    rerender(game('alex'));
    expect((pe.snapshot() as import('./devtools').PeSnapshot).doc).toBeNull();
    expect(screen.getByTestId('desktop-chains')).toBeInTheDocument();
    act(() => { pe.openDoc('comm'); });
    await msg('fx', { name: 'close-doc', params: {} }); // 2026-11-15: 서버가 닫으라고 해도 보던 문서는 그대로
    expect((pe.snapshot() as import('./devtools').PeSnapshot).doc).toBe('comm');
  });

  it('오펠리아도 1부 승인으로 차례가 노아에게 넘어가면(stage private-done) 보던 보고서를 닫지 않는다', () => {
    const { rerender } = start('ophelia', home('ophelia', 'private', { current: 'ophelia' }));
    const pe = window.pe!;
    act(() => { pe.setLogin(true); pe.openDoc('report'); });
    expect((pe.snapshot() as import('./devtools').PeSnapshot).doc).toBe('report');
    state = home('ophelia', 'private-done', { current: 'noah' });
    rerender(game('ophelia'));
    expect((pe.snapshot() as import('./devtools').PeSnapshot).doc).toBe('report');
  });

  it('다른 방이 연출 중이면(ui.lock watch) 이 화면은 투명 막으로 누름이 막히고(밝기 그대로), 끝나면 걷힌다 — 자기 잠금은 건드리지 않는다', async () => {
    start('alex', home('alex', 'done'));
    await login();
    expect(screen.queryByTestId('watch-overlay')).toBeNull();
    await msg('ui.lock', { locked: true, ms: 5000, watch: 'main' });
    expect(screen.getByTestId('watch-overlay')).toBeInTheDocument();
    await msg('ui.lock', { locked: true, ms: 5000, watch: 'eva' }); // 두 방이 겹쳐도
    await msg('ui.lock', { locked: false, watch: 'main' });
    await act(async () => { await new Promise((r) => setTimeout(r, WATCH_RELEASE_MS + 100)); });
    expect(screen.getByTestId('watch-overlay')).toBeInTheDocument(); // eva가 아직 연출 중
    await msg('ui.lock', { locked: false, watch: 'eva' });
    await act(async () => { await new Promise((r) => setTimeout(r, WATCH_RELEASE_MS + 100)); });
    expect(screen.queryByTestId('watch-overlay')).toBeNull();
  });

  it('홈이 아닌 state를 거쳐 홈으로 돌아오면(재부팅) 로그인이 풀린다', async () => {
    const { rerender } = start('alex', home('alex', 'done'));
    await login();
    expect(screenOf('home')).not.toBeNull();
    state = { name: 'idle', stateId: 's', payload: { variant: 'logo' } };
    rerender(game('alex'));
    state = home('alex', 'done');
    rerender(game('alex'));
    expect(screenOf('login')).not.toBeNull();
  });

  it('릴리의 방 태블릿: 보안 파일이 열린 뒤(p2-done — 고백·LOVE·레버·엔딩)에는 좌상단 비아를 띄우지 않는다', () => {
    const { rerender } = start('lily', home('lily', 'p2-locked', { focus: 'lily' }));
    expect(screen.getByTestId('vea-badge')).toBeInTheDocument(); // 릴리의 방 차례
    state = home('lily', 'p2-done', { focus: 'lily' });
    rerender(game('lily'));
    expect(screen.queryByTestId('vea-badge')).toBeNull();
  });

  it('2부: 조사 차례인 방만 로그인 버튼이 켜지고, 들어가면 <room>:enter(focus당 한 번), focus가 바뀌면 로그인 화면으로', async () => {
    const { rerender } = start('noah', home('noah', 'p2-locked', { focus: 'alex' }));
    expect(screen.getByRole('button', { name: 'Log in' })).toBeDisabled();
    expect(screen.queryByTestId('vea-badge')).toBeNull(); // 차례가 아닌 방에는 비아가 떠 있지 않다
    // 차례가 아닌 방을 터치하면 비아가 가운데로 날아와 말한다(말은 서버가 낸다 — noah:not-turn)
    fireEvent.pointerDown(screen.getByTestId('login-account'));
    expect(screen.getByTestId('vea-turn')).toBeInTheDocument();
    expect(calls('noah:not-turn')).toHaveLength(1);
    state = home('noah', 'p2-locked', { focus: 'noah' });
    rerender(game('noah'));
    expect(calls('noah:enter')).toHaveLength(0); // 로그인 전에는 입장이 아니다
    await login();
    expect(calls('noah:enter')).toHaveLength(1);
    // The record has no legacy password shortcut. Only the cube sends success.
    expect(screen.queryByText('???')).toBeNull();
    expect(screen.queryByTestId('password-form')).toBeNull();
    await userEvent.click(screen.getByText('Cube'));
    expect(calls('noah:cube-opened')).toHaveLength(1); // 비아 12-09의 기준(처음 한 번)
    vi.useFakeTimers();
    for (const key of 'BRAIN') fireEvent.keyDown(screen.getByLabelText('Cube keyboard input'), { key });
    expect(calls('noah:record2-opened')).toHaveLength(0);
    act(() => vi.runAllTimers());
    expect(calls('noah:record2-opened')).toHaveLength(1);
    for (const key of 'BRAIN') fireEvent.keyDown(screen.getByLabelText('Cube keyboard input'), { key });
    act(() => vi.runAllTimers());
    expect(calls('noah:record2-opened')).toHaveLength(1);
    // A trigger alone must not locally reveal the locked record.
    expect(document.querySelector('[data-doc="record2"]')).toBeNull();
    vi.useRealTimers();
    state = home('noah', 'p2-locked', { focus: 'eva' });
    rerender(game('noah'));
    expect(screenOf('login')).toHaveAttribute('data-mode', 'disabled');
    expect(calls('noah:enter')).toHaveLength(1);
    expect(calls('noah:cube-opened')).toHaveLength(1);
  });

  it('노아 2부: 큐브가 풀린 뒤(p2-open) 플레이어가 기록을 처음 열면 noah:record2-read 한 번(비아가 대신 열지 않는다)', async () => {
    start('noah', home('noah', 'p2-open', { focus: 'noah' }));
    await login();
    const tile = () => document.querySelector<HTMLElement>('[data-doc="record2"]')!;
    expect(tile()).not.toBeNull();
    expect(calls('noah:record2-read')).toHaveLength(0);
    await userEvent.click(tile());
    expect(calls('noah:record2-read')).toHaveLength(1);
    act(() => { window.pe!.closeDialogs(); });
    await userEvent.click(tile());
    expect(calls('noah:record2-read')).toHaveLength(1);
  });

  it('노아 2부: 큐브를 맞춰 stage가 p2-open이 되면 큐브 창을 닫는 단계 없이 곧바로 노아의 기록 창이 뜬다', async () => {
    const { rerender } = start('noah', home('noah', 'p2-locked', { focus: 'noah' }));
    await login();
    await userEvent.click(screen.getByText('Cube'));
    expect(screen.getByRole('dialog', { name: 'Cube Program' })).toBeInTheDocument();
    state = home('noah', 'p2-open', { focus: 'noah' });
    rerender(game('noah'));
    expect(screen.queryByRole('dialog', { name: 'Cube Program' })).toBeNull(); // 큐브 창을 닫아야 하는 단계 없음
    expect(screen.getByRole('dialog', { name: "Noah's Record" })).toBeInTheDocument();
    expect(calls('noah:record2-read')).toHaveLength(1);
  });

  it('2부 차례 아님: 비아 로고가 떠 있는 동안의 터치는 보내지 않고, 로고가 걷히면 다시 <room>:not-turn(횟수는 서버가 센다)', () => {
    vi.useFakeTimers();
    start('lily', home('lily', 'p2-locked', { focus: 'alex' }));
    fireEvent.pointerDown(screen.getByTestId('login-account'));
    fireEvent.pointerDown(screen.getByTestId('login-account'));
    expect(calls('lily:not-turn')).toHaveLength(1);
    expect(screen.getByTestId('vea-turn')).not.toHaveTextContent(/Not there|hint phone/i); // 문구는 서버 자막(로고만)
    act(() => vi.advanceTimersByTime(FX_MS.veaTurn + 10));
    expect(screen.queryByTestId('vea-turn')).toBeNull();
    for (let i = 0; i < 3; i++) {
      fireEvent.pointerDown(screen.getByTestId('login-account'));
      act(() => vi.advanceTimersByTime(FX_MS.veaTurn + 10));
    }
    expect(calls('lily:not-turn')).toHaveLength(4); // 네 번째부터 무음인 것은 서버 규칙
    expect(screen.queryByTestId('vea-turn')).toBeNull();
  });

  it('제한 시간 종료(fx time-up): 다이얼로그 위로 검은 덮개가 서서히 덮고 입력을 막으며, ui.reset이 걷는다', async () => {
    start('alex', home('alex', 'locked', { current: 'alex' }));
    await msg('sys.message', { variant: 'info', title: '안내', text: '본문', ack: '' });
    await msg('fx', { name: 'time-up' });
    const cover = screen.getByTestId('time-up');
    expect(cover).toHaveClass('game-timeup');
    expect(screen.getByTestId('game-root').lastElementChild).toBe(cover); // 다이얼로그·연출보다 위
    fireEvent.keyDown(screen.getByTestId('game-root'), { key: 'A' });
    fireEvent.pointerDown(cover);
    expect(touches).not.toHaveBeenCalled(); // 덮개가 없으면 첫 터치에 alex:touch가 나간다(아래)
    await msg('ui.reset', {});
    expect(screen.queryByTestId('time-up')).toBeNull();
    fireEvent.pointerDown(screen.getByTestId('game-root'));
    expect(touches).toHaveBeenCalledWith('alex:touch');
  });

  it('ALONE 글자: 자막 줄의 화자(sp-<인물>)가 말하는 동안 그 인물의 글자만 흔들린다(비아·시스템은 없음)', () => {
    const { rerender } = start('main', { name: 'main.alone', stateId: 's', payload: { mode: 'love', stage: 'start' } });
    const speaking = () => [...document.querySelectorAll('[data-speaking="true"]')].map((e) => e.getAttribute('data-letter'));
    expect(speaking()).toEqual([]);
    subtitle = { html: '<span class="sp sp-noah sp-echo sp-end" data-name="노아">맞아.</span>', css: '' };
    rerender(game('main'));
    expect(speaking()).toEqual(['N']);
    subtitle = { html: '<span class="sp sp-alex sp-echo sp-end" data-name="알렉스">그만하면 됐네.</span>', css: '' };
    rerender(game('main'));
    expect(speaking()).toEqual(['A']);
    subtitle = { html: '<span class="sp sp-vea sp-end" data-name="비아">어?</span>', css: '' };
    rerender(game('main'));
    expect(speaking()).toEqual([]);
    subtitle = undefined;
    rerender(game('main'));
    expect(speaking()).toEqual([]);
  });

  it('ui.reset(건너뛰기)은 메인의 고백 영상·엔딩 자막(흐려진 마지막 글 포함)·심장박동·입력 잠금·화면 안의 로컬 상태를 모두 비운다', async () => {
    const { rerender } = start('main', home('main', 'p2-security', { focus: 'main', panel: DEFAULT_PANEL }));
    await msg('fx', { name: 'film', params: { scene: 3, dim: false, burst: true } });
    await msg('fx', { name: 'heartbeat', params: { on: true } });
    await msg('fx', { name: 'lock-input', params: {} });
    subtitle = { html: '<span class="sp sp-lily sp-end">마지막 말</span>', css: '' };
    rerender(game('main'));
    subtitle = undefined; // 줄이 끝났다 — 글은 남은 채 흐려진다
    rerender(game('main'));
    expect(screen.getByTestId('ending-subtitle')).toHaveTextContent('마지막 말');
    expect(screen.getByTestId('confession-film')).toBeInTheDocument();
    expect(snapshot()).toMatchObject({ heartbeat: 'beat', inputLocked: true });
    const before = document.querySelector('[data-screen]');
    await msg('ui.reset', {});
    expect(screen.queryByTestId('confession-film')).toBeNull();
    expect(screen.queryByTestId('ending-subtitle')).toBeNull();
    expect(screen.queryByTestId('fx-heartbeat')).toBeNull();
    expect(snapshot()).toMatchObject({ heartbeat: 'off', inputLocked: false });
    expect(document.querySelector('[data-screen]')).not.toBe(before); // 화면을 새로 마운트했다
  });

  it('운영 ui.read: 보낸 파일만 읽음 표시하고, 필독을 다 채우면 평소처럼 완료 트리거를 보낸다', async () => {
    start('alex', home('alex', 'open'));
    await login();
    await msg('ui.read', { id: 'comm' });
    expect(screen.getAllByTestId('unread')).toHaveLength(1);
    expect(calls('alex:p1-done')).toHaveLength(0);
    await msg('ui.read', { id: 'alex-memo' });
    expect(calls('alex:p1-done')).toHaveLength(1);
  });

  it('ui.reset은 로그인·다이얼로그·메시지·읽음을 비우고, 다시 로그인하면 같은 체크포인트라도 자동 열기를 다시 한다', async () => {
    start('alex', home('alex', 'open', { autoOpen: { folder: 'alex', nonce: 2 } }));
    await login();
    await msg('audio.viz', { playing: false, doc: 'comm' });
    expect(calls('alex:p1-done')).toHaveLength(0); // 통신 기록만으로는 부족하다 — 메모까지
    await readDoc('Memo');
    expect(calls('alex:p1-done')).toHaveLength(1);
    await msg('sys.message', { variant: 'info', title: '승인 완료', text: '승인 코드 전송 완료.', ack: '' });
    await msg('ui.reset', {});
    expect(screen.queryByText('승인 완료')).toBeNull();
    expect(screenOf('login')).not.toBeNull();
    await login();
    expect(document.querySelector('[data-doc="comm"]')).not.toBeNull(); // 파일이 바탕화면에 바로 뜬다
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getAllByTestId('unread')).toHaveLength(2); // 읽음 초기화(필독은 통신 기록 하나 — 소모량은 패널)
    expect(screen.getByTestId('usage-panel')).toBeInTheDocument();
    await msg('audio.viz', { playing: false, doc: 'comm' });
    await readDoc('Memo');
    expect(calls('alex:p1-done')).toHaveLength(2);
  });
});

describe('메인 컴퓨터 — 안전 모드 링', () => {
  it('링: 승인됨·기록 확인 중·입력 차례 표시, 안전 모드에서 중앙을 누르면 음성 안내', async () => {
    const { rerender } = start('main', home('main', 'safemode', { quest: '(현재 목표)', panel: { ...DEFAULT_PANEL, approved: { ...DEFAULT_PANEL.approved, alex: true }, current: 'ophelia', pending: 'ophelia' } }));
    expect(document.querySelector('[data-person="alex"]')).toHaveAttribute('data-approved', 'true');
    expect(document.querySelector('[data-chain="alex"]')).toHaveAttribute('data-broken', 'true');
    expect(document.querySelector('[data-chain="ophelia"]')).not.toHaveAttribute('data-broken');
    expect(document.querySelector('[data-person="ophelia"]')).toHaveTextContent(/checking/i);
    // 안전 모드 중 중앙을 누르면 음성 안내만(들어가지 않는다). 안내 띠는 없고 사슬이 흔들린다(2026-11-14)
    await userEvent.click(screen.getByRole('button', { name: 'Main account' }));
    expect(screen.queryByTestId('ring-hint')).toBeNull();
    expect(screenOf('safemode-ring')).not.toBeNull();
    expect(calls('main:approvals-needed')).toHaveLength(1);
    // 이름표: 차례가 아닌 사람 → "It is not this member\'s turn yet.", 기록 확인 중인 오펠리아 → 그 방 안내, 이미 승인한 알렉스 → 아무것도(2026-11-14)
    fireEvent.click(document.querySelector('[data-person="noah"]')!);
    expect(screen.getByText('It is not this member\'s turn yet.')).toBeInTheDocument();
    expect(calls('main:ring-not-turn')).toHaveLength(1); // 음성 1-22는 서버
    expect(screen.queryByRole('button', { name: 'OK' })).toBeNull(); // 확인 버튼 없이 저절로 닫힌다(2026-11-15)
    await waitFor(() => expect(screen.queryByText('It is not this member\'s turn yet.')).toBeNull(), { timeout: 4000 });
    fireEvent.click(document.querySelector('[data-person="ophelia"]')!);
    expect(screen.getByText("Please check the records in Ophelia's room.")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("Please check the records in Ophelia's room.")).toBeNull(), { timeout: 4000 });
    fireEvent.click(document.querySelector('[data-person="alex"]')!);
    expect(screen.queryByRole('button', { name: 'OK' })).toBeNull();
    expect(screen.queryByTestId('ring-quest')).toBeNull(); // "현재 목표" 문구는 메인 1부에 띄우지 않는다(서버가 quest를 보내도)
    expect(screen.queryByTestId('home-aside')).toBeNull();
    // 노아 추가 잠금: 링 아래 노아 메모
    state = home('main', 'safemode', { panel: { ...DEFAULT_PANEL, approved: { ...DEFAULT_PANEL.approved, alex: true, ophelia: true, noah: true }, current: 'noah', extra: 'ophelia' } });
    rerender(game('main'));
    expect(screen.getByTestId('ring-notice')).toBeInTheDocument();
    expect(screen.getByTestId('ring-extra-link')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Main account' })).toBeDisabled();
    expect(document.querySelector('[data-person="eva"]')).not.toHaveAttribute('data-current');
  }, 15000); // 이름표 안내가 저절로 닫히길 기다린다(RING_NOTICE_MS ×2)

  it('db-ready: 중앙 → 바탕화면의 『행성·탈출』 실행(main:run-project 한 번). 2부는 링 없이 바탕화면·V·안내 띠, 실행은 "Not yet."', async () => {
    const { rerender } = start('main', home('main', 'db-ready', { panel: { ...DEFAULT_PANEL, approved: { alex: true, ophelia: true, noah: true, eva: true, lily: true }, current: '' } }));
    await userEvent.click(screen.getByRole('button', { name: 'Main account' }));
    const project = screen.getByRole('button', { name: 'planet·escape' }); // PDF p7의 파일 이름
    expect(screen.queryByText('Really Really Top Secret')).toBeNull(); // 보안 파일은 2부부터
    await userEvent.click(project);
    await userEvent.click(project);
    expect(calls('main:run-project')).toHaveLength(1);
    state = home('main', 'p2', { focus: 'alex', quest: '(비아의 안내)', panel: DEFAULT_PANEL });
    rerender(game('main'));
    expect(screenOf('safemode-ring')).toBeNull();
    expect(screenOf('main-db')).not.toBeNull(); // 메인 홈 = 메인 데이터베이스(PDF p7)
    expect(screen.getByTestId('vea-badge')).toBeInTheDocument();
    expect(screen.queryByTestId('bar-ticker')).toBeNull(); // 2부 비아 안내 띠([VEA] …)는 없앴다(2026-11-14)
    await userEvent.click(screen.getByRole('button', { name: 'planet·escape' }));
    expect(screen.getByText('Not yet.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'OK' })).toBeNull(); // 확인 버튼은 보이지 않는다
    await waitFor(() => expect(screen.queryByText('Not yet.')).toBeNull(), { timeout: 3500 }); // 확인 없이 저절로 꺼진다(2026-11-14)
    // 보안 파일도 2부 내내(릴리의 방 차례 전) 자물쇠 + "Not yet."
    expect(screen.getByRole('button', { name: 'Really Really Top Secret (locked)' })).toBeInTheDocument();
    await userEvent.click(screen.getByText('Really Really Top Secret'));
    expect(screen.getByText('Not yet.')).toBeInTheDocument();
    expect(screen.queryByTestId('password-form')).toBeNull();
    expect(calls('main:run-project')).toHaveLength(1); // 2부엔 실행 트리거가 나가지 않는다
    expect(calls('main:enter')).toHaveLength(0); // 메인이 차례(focus 'main')가 아니면 입장이 아니다
  });

  it('2부 릴리의 방 차례(p2-security-ready, focus main): 처음 만지면 main:enter, 보안 파일 → 보안 절차 단계 그림·4자리 → 오답 main:wrong / 닫으면 main:input-closed / vea-open으로 다시 / 4610 → main:security-ok', async () => {
    start('main', home('main', 'p2-security-ready', { focus: 'main', quest: '(비아의 안내)', panel: DEFAULT_PANEL }));
    expect(screenOf('main-db')).not.toBeNull();
    expect(calls('main:enter')).toHaveLength(0);
    await msg('fx', { name: 'attention', params: { target: 'security' } });
    expect(document.querySelector('[data-doc-id="security"]')).toHaveClass('is-attention');
    expect(screen.getByRole('button', { name: 'Really Really Top Secret (locked)' })).toBeInTheDocument();
    await userEvent.click(screen.getByText('Really Really Top Secret'));
    expect(calls('main:enter')).toHaveLength(1); // 첫 포인터 입력(focus당 한 번)
    expect(screen.getByTestId('game-root')).not.toHaveAttribute('data-attention'); // 열면 하이라이트가 풀린다
    expect(screen.getByTestId('password-form')).toHaveAttribute('data-layout', 'security-image');
    expect(screen.getByTestId('password-image').querySelector('img')).toHaveAttribute('alt', 'Security procedure step');
    await userEvent.type(screen.getByLabelText('Password'), 'ab12');
    expect(screen.getByLabelText('Password')).toHaveValue('AB12'); // 영어 글자도 칸에 들어간다
    await userEvent.keyboard('{Enter}');
    expect(calls('main:wrong')).toHaveLength(1); // 글자는 그냥 오답
    expect(calls('main:security-ok')).toHaveLength(0);
    await userEvent.click(within(screen.getByTestId('password-form').closest('[role="dialog"]') as HTMLElement).getByRole('button', { name: 'Close' }));
    expect(calls('main:input-closed')).toHaveLength(1);
    expect(screen.queryByTestId('password-form')).toBeNull();
    // 서버: 비아 한마디 뒤 vea-open {doc:'security'} — 암호 입력창을 다시 띄운 뒤 ack
    const acked = await fxAck({ name: 'vea-open', params: { doc: 'security' } });
    expect(acked).toBe(true);
    expect(screen.getByTestId('password-form')).toHaveAttribute('data-layout', 'security-image');
    await userEvent.type(screen.getByLabelText('Password'), '4610');
    await userEvent.keyboard('{Enter}');
    expect(calls('main:security-ok')).toHaveLength(1);
    expect(calls('lily:security-ok')).toHaveLength(0); // 별칭은 서버에만
    expect(calls('main:enter')).toHaveLength(1);    // 푼 뒤에 짚는 신호가 늦게 와도(릴리 방 입장 대사 중에 풀었을 때) 하이라이트는 남지 않는다
    await msg('fx', { name: 'attention', params: { target: 'security' } });
    expect(document.querySelector('[data-doc-id="security"]')).not.toHaveClass('is-attention');
  });
});

describe('방 기기 흐름', () => {
  it('알렉스 1부: 자동 열린 폴더, 음성 문서는 재생이 끝났을 때(audio.viz off) 읽음이 되어 완료 트리거가 나간다', async () => {
    start('alex', home('alex', 'open', { autoOpen: { folder: 'alex', nonce: 1 } }));
    await login();
    expect(document.querySelector('[data-doc="comm"]')).not.toBeNull(); // 파일이 바탕화면에 바로 뜬다
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getAllByTestId('unread')).toHaveLength(2); // 통신 기록(현재 소모량은 파일이 아니라 늘 보이는 패널)
    expect(screen.getByTestId('usage-panel')).toBeInTheDocument();
    expect(document.querySelector('[data-doc="usage"]')).toBeNull();
    expect(document.querySelector('[data-doc="comm"]')).toHaveAttribute('data-unread', 'true'); // 안 읽은 필독 항목은 제목 강조
    expect(calls('alex:p1-done')).toHaveLength(0);
    // 순서 없음: 통신 기록과 메모 둘 다 안 읽은 표시가 붙고 둘 다 열린다.
    expect(document.querySelector('[data-doc="alex-memo"]')).toHaveAttribute('data-unread', 'true');
    expect(document.querySelector('[data-doc="alex-memo"]')).not.toHaveAttribute('data-disabled');
    await userEvent.click(screen.getByText('Comm Log'));
    expect(trigger).toHaveBeenCalledWith('alex:play-comm1');
    await msg('audio.viz', { playing: true, doc: 'comm' });
    expect(screen.queryByRole('img', { name: '음성 재생 중' })).toBeNull(); // 파형은 그리지 않는다(낭독 강조만)
    // 음성 동안 줄은 강조가 올 때 하나씩 나타난다(2부 복구와 같다).
    expect(document.querySelector('[data-paragraph^="c1-"]')).toBeNull();
    await msg('fx', { name: 'read-highlight', params: { doc: 'comm', paragraph: 'c1-1' } });
    expect(document.querySelector('[data-heading="c1-1"]')).toHaveTextContent('Planet Day 17');
    expect(document.querySelector('[data-paragraph="c1-2"]')).toBeNull();
    await msg('fx', { name: 'read-highlight', params: { doc: 'comm', paragraph: 'c1-3' } });
    expect(document.querySelector('[data-paragraph="c1-2"]')).not.toBeNull();
    expect(document.querySelector('[data-paragraph="c1-3"]')).toHaveAttribute('data-highlight', 'true');
    expect(document.querySelector('[data-paragraph="c1-4"]')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(calls('alex:p1-done')).toHaveLength(0); // 닫는 것만으로는 읽음이 아니다
    await msg('audio.viz', { playing: false, doc: 'comm' });
    expect(calls('alex:p1-done')).toHaveLength(0);
    // 통신 기록을 읽어도 메모가 남아 있으면 승인되지 않는다.
    expect(screen.getAllByTestId('unread')).toHaveLength(1);
    expect(document.querySelector('[data-doc="comm"]')).not.toHaveAttribute('data-unread');
    expect(document.querySelector('[data-doc="alex-memo"]')).toHaveAttribute('data-unread', 'true');
    expect(document.querySelector('[data-doc="alex-memo"]')).not.toHaveAttribute('data-disabled');
    await readDoc('Memo');
    expect(trigger).toHaveBeenCalledWith('alex:p1-done');
    expect(screen.queryByTestId('unread')).toBeNull();
    await userEvent.click(screen.getByText('Comm Log'));
    expect(calls('alex:play-comm1')).toHaveLength(1); // 음성은 처음 한 번만 — 다시 열면 글만
    expect(document.querySelector('[data-paragraph="c1-19"]')).not.toBeNull(); // 다시 열면 기록 전부
  });

  it('알렉스 2부: 통신 기록을 열면 alex:comm-opened, 잠금 줄(c1-19) → 오답 alex:wrong → 자포자기 → alex:comm2-opened → comm-restore → 복구된 줄은 강조가 올 때 나타나고 [더보기]', async () => {
    const { rerender } = start('alex', home('alex', 'p2-locked', { focus: 'alex' }));
    await login();
    expect(calls('alex:enter')).toHaveLength(1);
    await msg('fx', { name: 'attention', params: { target: 'comm' } }); // 입장 대사 뒤 서버가 통신 기록을 짚는다(비아가 열지 않는다)
    const into = vi.fn();
    Element.prototype.scrollIntoView = into;
    await userEvent.click(screen.getByText('Comm Log'));
    expect(into.mock.contexts.some((el) => (el as HTMLElement).dataset.paragraph === 'c1-19')).toBe(true); // 열자마자 말소 줄이 보인다(서버 doc-reveal 전)
    expect(calls('alex:comm-opened')).toHaveLength(1);
    expect(calls('alex:play-comm1')).toHaveLength(0); // 2부(p2-locked)에는 playTrigger가 없다 — 글만
    // 서버 doc-reveal {paragraph:'c1-19'}: 말소 줄로 스크롤한 뒤 ack
    const revealed = await fxAck({ name: 'doc-reveal', params: { doc: 'comm', paragraph: 'c1-19' } });
    expect(revealed).toBe(true);
    expect(document.querySelector('[data-restore-lock="true"]')).toHaveAttribute('data-paragraph', 'c1-19');
    await userEvent.click(document.querySelector('[data-restore-lock="true"]') as HTMLElement);
    expect(screen.getByTestId('password-form')).toHaveAttribute('data-theme', 'alex');
    await userEvent.type(screen.getByLabelText('Password'), 'stop{enter}');
    expect(calls('alex:wrong')).toHaveLength(1);
    await userEvent.clear(screen.getByLabelText('Password'));
    await userEvent.type(screen.getByLabelText('Password'), 'quit');
    await userEvent.click(screen.getByRole('button', { name: 'Enter' }));
    expect(calls('alex:comm2-opened')).toHaveLength(1);
    // 서버 순서: GOTO p2-alex-opened(stage p2-open) → fx comm-restore(awaited) → PLAY(c2-n 강조) → audio.viz off
    state = home('alex', 'p2-open', { focus: 'alex', autoOpen: { folder: 'alex', doc: 'comm', nonce: 33 } });
    rerender(game('alex'));
    vi.useFakeTimers();
    let acked = false;
    act(() => {
      void (handlers.fx({ name: 'comm-restore', params: {} }) as Promise<void>).then(() => (acked = true));
    });
    expect(document.querySelector('[data-paragraph="c1-19"]')).toHaveAttribute('data-restoring', 'true');
    expect(document.querySelector('[data-paragraph="c2-1"]')).toBeNull(); // 복구된 줄은 아직
    await act(async () => vi.advanceTimersByTime(COMM_RESTORE_MS));
    expect(acked).toBe(true);
    vi.useRealTimers();
    expect(document.querySelector('[data-paragraph="c1-19"]')).toHaveTextContent('[Subsequent replies erased]'); // 말소 줄은 남고 그 아래로 복구된 기록이 이어진다
    await msg('audio.viz', { playing: true, doc: 'comm' });
    await msg('fx', { name: 'read-highlight', params: { doc: 'comm', paragraph: 'c2-1' } });
    expect(document.querySelector('[data-paragraph="c2-1"]')).toHaveAttribute('data-speaker', 'eva');
    expect(document.querySelector('[data-heading="c2-1"]')).toHaveTextContent('Planet Day 26');
    expect(document.querySelector('[data-paragraph="c2-2"]')).toBeNull();
    expect(document.querySelector('[data-paragraph="c2-1"]')).toHaveTextContent(/To synthesize it, you need… \[See more\]$/); // 원문 글자(버튼 아님)
    // 한 줄씩(2026-11-16): 음성 줄 글(upto)까지만 보이고 나머지는 자리를 지킨 채 숨는다(.voice-rest)
    await msg('fx', { name: 'read-highlight', params: { doc: 'comm', paragraph: 'c2-1', upto: 'This is Eva from Team Alpha.' } });
    const c21 = document.querySelector('[data-paragraph="c2-1"]')!;
    expect(c21).toHaveAttribute('data-voice', 'reading');
    expect(c21.querySelector('.voice-rest')).toHaveTextContent(/^I've discovered something critical about Xeon\. To synthesize it, you need… \[See more\]$/);
    await msg('fx', { name: 'read-highlight', params: { doc: 'comm', paragraph: 'c2-3', upto: '없는 글' } }); // 못 찾으면 그 문단은 다
    expect(c21).not.toHaveAttribute('data-voice');
    expect(document.querySelector('[data-paragraph="c2-3"] .voice-rest')).toBeNull();
    expect(document.querySelector('[data-paragraph="c2-3"]')).toHaveAttribute('data-highlight', 'true');
    expect(document.querySelector('[data-paragraph="c2-3"]')).toHaveAttribute('data-speaker', 'gov');
    expect(document.querySelector('[data-paragraph="c2-4"]')).toBeNull();
    await msg('audio.viz', { playing: false, doc: 'comm' });
    expect(document.querySelector('[data-voice]')).toBeNull(); // 낭독이 끝나면 숨긴 글이 없다
    expect(document.querySelectorAll('[data-paragraph^="c2-"]')).toHaveLength(18); // 음성이 끝나면 모두
    expect(calls('alex:play-comm2')).toHaveLength(0);
    // 닫았다 다시 열어도 모두 보인다.
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    await userEvent.click(screen.getByText('Comm Log'));
    expect(document.querySelectorAll('[data-paragraph^="c2-"]')).toHaveLength(18);
  });

  it('오펠리아 보고서 입력칸은 하나: stage에 따라 같은 값이 다른 트리거(최적해 먼저 → hidden-early), 1부 HEAL은 오답', async () => {
    start('ophelia', home('ophelia', 'public', { autoOpen: { folder: 'ophelia', nonce: 4 } }));
    await login();
    await userEvent.click(screen.getByText('Xeon Research Report'));
    expect(document.querySelector('[data-section="private"]')).toBeNull();
    expect(document.querySelector('[data-section="joint"]')).toBeNull();
    await pageUntil(() => shownSections().includes('input'));
    await userEvent.type(screen.getByLabelText('Report password'), 'HEAL');
    await userEvent.click(screen.getByRole('button', { name: 'Enter' }));
    expect(screen.getByTestId('report-input-result')).toHaveTextContent('Incorrect');
    expect(trigger.mock.calls.map((c) => c[0])).toEqual(['ophelia:wrong']); // 오답음만
    await userEvent.clear(screen.getByLabelText('Report password'));
    await userEvent.type(screen.getByLabelText('Report password'), 'optimalsolution{enter}');
    expect(trigger).toHaveBeenCalledWith('ophelia:hidden-early');
    expect(calls('ophelia:private-opened')).toHaveLength(0);
  });

  it('최적해는 트리거만 보내며 서버 해금 상태가 와야 글리치 후 기록이 열린다', async () => {
    const { rerender } = start('ophelia', home('ophelia', 'public', { autoOpen: { folder: 'ophelia', doc: 'report', nonce: 40 } }));
    await login();
    expect(screen.queryByRole('button', { name: /정답 처리/ })).toBeNull();
    await userEvent.type(screen.getByLabelText('Report password'), 'optimalsolution{enter}');
    expect(calls('ophelia:hidden-early')).toHaveLength(1);
    expect(screen.queryByTestId('report-glitch')).toBeNull();
    expect(document.querySelector('[data-paragraph="nh-1"]')).toBeNull();
    vi.useFakeTimers();
    state = home('ophelia', 'public-hidden', { autoOpen: { folder: 'ophelia', doc: 'report', nonce: 41 } });
    rerender(game('ophelia'));
    expect(screen.getByTestId('report-glitch')).toBeInTheDocument();
    expect(document.querySelector('[data-paragraph="nh-1"]')).toBeNull();
    act(() => vi.advanceTimersByTime(REPORT_GLITCH_MS));
    expect(document.querySelector('[data-paragraph="nh-1"]')).toBeInTheDocument();
    expect(calls('ophelia:p1-done')).toHaveLength(0);
  });

  it('오펠리아: 열린 구역의 값은 "Already unlocked", 2부 차례에 HEAL → ophelia:joint-opened(한 번)', async () => {
    const { unmount } = start('ophelia', home('ophelia', 'private', { autoOpen: { folder: 'ophelia', doc: 'report', nonce: 5 } }));
    await login();
    await userEvent.type(screen.getByLabelText('Report password'), 'endlessresearch{enter}');
    expect(screen.getByTestId('report-input-result')).toHaveTextContent('Already unlocked');
    expect(trigger).not.toHaveBeenCalled(); // 이미 해제됨은 오답이 아니다
    unmount();
    start('ophelia', home('ophelia', 'p2-joint-locked', { focus: 'ophelia' }));
    await login();
    expect(trigger.mock.calls.map((c) => c[0])).toEqual(['ophelia:enter']);
    await userEvent.click(screen.getByText('Xeon Research Report'));
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    await userEvent.click(screen.getByText('Xeon Research Report'));
    // 2부 차례에 처음 열 때 한 번(서버가 암호 칸 장으로 넘기게 한다). 풀지 않고 닫으면 입력창 닫힘.
    expect(trigger.mock.calls.map((c) => c[0])).toEqual(['ophelia:enter', 'ophelia:report-opened', 'ophelia:input-closed']);
    // 서버 doc-reveal {section:'input'}: 보고서가 암호 칸이 있는 장으로 저절로 넘어간 뒤 ack
    const revealed = await fxAck({ name: 'doc-reveal', params: { doc: 'report', section: 'input' } });
    expect(revealed).toBe(true);
    expect(shownSections()).toContain('input');
    expect(screen.getByRole('img', { name: 'Hint code SGMT' })).toBeInTheDocument();
    await msg('fx', { name: 'attention', params: { target: 'input' } });
    expect(document.querySelector('.report-password-panel__form')).toHaveClass('is-attention');
    await userEvent.type(screen.getByLabelText('Report password'), 'HEAL{enter}');
    await userEvent.type(screen.getByLabelText('Report password'), 'HEAL{enter}');
    expect(calls('ophelia:joint-opened')).toHaveLength(1);
  });

  it('힌트 코드: 바탕화면에는 어느 방도 배지를 띄우지 않는다(2026-11-15) — 문서·창을 열어야 그 안에 뜬다', async () => {
    const hints = () => screen.queryAllByTestId('hint-code').map((el) => el.getAttribute('aria-label'));
    const desks: [Room, string][] = [['ophelia', 'p2-joint-locked'], ['ophelia', 'public'], ['ophelia', 'hidden-available'], ['alex', 'p2-locked'], ['noah', 'p2-locked'], ['eva', 'p2-code']];
    for (const [room, stage] of desks) {
      const { unmount } = start(room, home(room, stage, { focus: room }));
      await login();
      expect(hints(), `${room} ${stage}`).toEqual([]);
      expect(document.querySelector('.desk > .hint-slot--desk')).toBeNull();
      unmount();
    }
  });

  it('오펠리아 재방문(hidden-available): 입력칸에 연결된 잠금 표시, 최적해 → hidden-opened', async () => {
    start('ophelia', home('ophelia', 'hidden-available', { autoOpen: { folder: 'ophelia', doc: 'report', section: 'noah-hidden', nonce: 9 } }));
    await login();
    expect(screen.queryByTestId('linked-lock')).toBeNull(); // '연결된 잠금: 노아 계정' 띠는 없앴다(2026-11-14)
    expect(document.querySelector('[data-section="noah-hidden"]')).toBeNull();
    expect(shownSections()).toEqual([]); // 노아 잠금으로 입력칸 장에 끌고 가지 않는다(2026-11-15) — 직접 연다
    act(() => { window.pe!.openDoc('report'); });
    expect(document.querySelector('.report-book')).toHaveAttribute('data-view', 'cover'); // 열면 입력칸 장이 아니라 표지부터(2026-11-21)
    expect(shownSections()).toEqual([]);
    await pageUntil(() => shownSections().includes('input'));
    expect(screen.getByRole('img', { name: 'Hint code HIDE' })).toBeInTheDocument(); // 보고서 암호 칸에는 HIDE(바탕화면에는 없다)
    await userEvent.type(screen.getByLabelText('Report password'), 'OPTIMALSOLUTION');
    await userEvent.click(screen.getByRole('button', { name: 'Enter' }));
    expect(trigger).toHaveBeenCalledWith('ophelia:hidden-opened');
  });

  it('노아의 숨겨진 기록은 음성 문서: 구역을 처음 펼치면 ophelia:play-hidden(한 번), 음성이 끝나야(audio.viz section) 추가 잠금 해제, reset은 읽음·재생을 지운다', async () => {
    start('ophelia', home('ophelia', 'hidden', { autoOpen: { folder: 'ophelia', doc: 'report', section: 'noah-hidden', nonce: 10 } }));
    await login();
    expect(shownSections()).toContain('noah-hidden');
    expect(calls('ophelia:play-hidden')).toHaveLength(1);
    // 장을 넘겨 끝까지 본 것만으로는 읽음이 아니다(음성 구역).
    await pageUntil(() => false);
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(calls('ophelia:hidden-done')).toHaveLength(0);
    await userEvent.click(screen.getByText('Xeon Research Report'));
    await userEvent.click(document.querySelector<HTMLButtonElement>('button[data-section="noah-hidden"]')!);
    expect(calls('ophelia:play-hidden')).toHaveLength(1); // 1회용
    // 서버 PLAY: doc-reveal(구역) → audio.viz on(section) → read-highlight nh-n(장 배치 뒤 ack) → audio.viz off(section)
    const revealed = await fxAck({ name: 'doc-reveal', params: { doc: 'report', section: 'noah-hidden' } });
    expect(revealed).toBe(true);
    await msg('audio.viz', { playing: true, doc: 'report', section: 'noah-hidden' });
    expect(document.querySelector('[data-paragraph="nh-9"]')).toBeNull();
    let read!: Promise<void>;
    act(() => { read = handlers.fx({ name: 'read-highlight', params: { doc: 'report', paragraph: 'nh-9' } }) as Promise<void>; });
    await act(async () => { await read; });
    expect(document.querySelector('[data-paragraph="nh-9"]')).toHaveAttribute('data-highlight', 'true');
    expect(calls('ophelia:hidden-done')).toHaveLength(0);
    await msg('audio.viz', { playing: false, doc: 'report', section: 'noah-hidden' });
    expect(calls('ophelia:hidden-done')).toHaveLength(1); // 음성 끝 = 구역 읽음 = 완료(닫지 않아도)
    expect(document.querySelector('[data-paragraph="nh-9"]')).toHaveAttribute('data-highlight', 'false');
    await msg('ui.reset', {});
    await login();
    expect(calls('ophelia:play-hidden')).toHaveLength(2); // 건너뛰기 뒤에는 다시 재생
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(calls('ophelia:hidden-done')).toHaveLength(1);
    await msg('audio.viz', { playing: false, doc: 'report', section: 'noah-hidden' });
    expect(calls('ophelia:hidden-done')).toHaveLength(2);
  });

  it('숨겨진 기록 음성은 대사 잠금(ui.lock)이 풀린 뒤에 시작하고, 2부에는 재생하지 않는다', async () => {
    const { unmount } = start('ophelia', home('ophelia', 'hidden-done'));
    await login();
    await userEvent.click(screen.getByText('Xeon Research Report'));
    await msg('ui.lock', { locked: true }); // 다른 대사가 나오는 중
    await userEvent.click(document.querySelector<HTMLButtonElement>('button[data-section="noah-hidden"]')!);
    expect(shownSections()).toContain('noah-hidden');
    expect(calls('ophelia:play-hidden')).toHaveLength(0);
    await msg('ui.lock', { locked: false });
    expect(calls('ophelia:play-hidden')).toHaveLength(1); // 늦은 분기: hidden-done이어도 아직 안 들었으면, 잠금이 풀린 뒤
    unmount();
    start('ophelia', home('ophelia', 'p2-joint-locked', { focus: 'ophelia' }));
    await login();
    await userEvent.click(screen.getByText('Xeon Research Report'));
    await userEvent.click(document.querySelector<HTMLButtonElement>('button[data-section="noah-hidden"]')!);
    expect(shownSections()).toContain('noah-hidden');
    expect(calls('ophelia:play-hidden')).toHaveLength(0);
  });

  it.each(['private', 'private-hidden'])('보고서 %s 승인에는 공개·비공개 마지막 페이지 열람이 모두 필요하다', async (stage) => {
    const { rerender } = start('ophelia', home('ophelia', stage, { autoOpen: { folder: 'ophelia', doc: 'report', nonce: 6 } }));
    await login();
    const done = stage === 'private' ? 'ophelia:p1-done' : 'ophelia:p1-done-early';
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(calls(done)).toHaveLength(0);
    // 공개 기록의 마지막 장까지(한 번 넘기면 두 장씩 — 공개 기록 뒤는 잠금 장)
    await userEvent.click(screen.getByText('Xeon Research Report'));
    await pageUntil(() => shownSections().includes('input'));
    expect(shownSections()).not.toContain('private');
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(calls(done)).toHaveLength(0);
    // 비공개 기록: 색인으로 가서 그 구역이 끝날 때까지 넘긴다
    await userEvent.click(screen.getByText('Xeon Research Report'));
    await userEvent.click(document.querySelector<HTMLButtonElement>('button[data-section="private"]')!);
    await pageUntil(() => !shownSections().includes('private'));
    expect(calls(done)).toHaveLength(0); // 마지막 장에 닿은 직후엔 읽을 시간을 준다
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(calls(done)).toHaveLength(1); // 일찍 닫아도 읽은 것으로 친다(닫기만 해도 한 번)
    state = home('ophelia', 'hidden-available', { autoOpen: { folder: 'ophelia', doc: 'report', section: 'noah-hidden', nonce: 7 } });
    rerender(game('ophelia'));
    state = home('ophelia', 'hidden', { autoOpen: { folder: 'ophelia', doc: 'report', section: 'noah-hidden', nonce: 8 } });
    rerender(game('ophelia'));
    expect(calls('ophelia:hidden-done')).toHaveLength(0); // The preceding stage's report read cannot release the new lock.
  });

  it('노아 승인 후 메모는 자동으로 열리지 않고, 플레이어가 열면 재생(시작되면 고정) → 음성 완료 → 서버 잠금·해제 상태를 순서대로 따른다', async () => {
    const { rerender } = start('noah', home('noah', 'locked', { current: 'noah' }));
    await login();
    await userEvent.type(screen.getByLabelText('Upper password'), 'PLANET');
    await userEvent.type(screen.getByLabelText('Lower password'), 'ESCAPE{enter}');
    expect(calls('noah:approved')).toHaveLength(1);
    state = home('noah', 'open', { autoOpen: { folder: 'noah', nonce: 8 } });
    rerender(game('noah'));
    // 로그인 뒤 바탕화면: 메모가 저절로 열리거나 재생되지 않는다(2026-11-10 플레이테스트)
    expect(screen.queryByRole('dialog', { name: 'Memo' })).toBeNull();
    expect(calls('noah:play-memo')).toHaveLength(0);
    await userEvent.click(screen.getByText('Memo'));
    expect(screen.getByRole('dialog', { name: 'Memo' })).toBeInTheDocument();
    expect(calls('noah:play-memo')).toHaveLength(1);
    expect(document.querySelector('[data-doc="record2"]')).toBeNull();
    expect(screen.queryByText('???')).toBeNull();
    await msg('audio.viz', { playing: true, doc: 'memo' });
    expect(screen.getByRole('button', { name: 'Close' })).toBeDisabled(); // 음성이 시작되면 메모가 고정된다
    await userEvent.click(screen.getByText('Cube'));
    expect(screen.queryByRole('dialog', { name: 'Cube Program' })).toBeNull();
    expect(calls('noah:p1-done')).toHaveLength(0);
    expect(screen.queryByTestId('fake-input')).toBeNull();
    await msg('audio.viz', { playing: false, doc: 'memo' });
    expect(calls('noah:p1-done')).toHaveLength(1);
    expect(screen.queryByTestId('fake-input')).toBeNull(); // 서버 상태가 오기 전에는 임의로 추가 잠금을 확정하지 않는다.
    state = home('noah', 'extra-wait'); rerender(game('noah'));
    expect(screen.queryByTestId('fake-input')).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    await userEvent.click(screen.getByText('Cube'));
    expect(screen.getByRole('dialog', { name: 'Memo' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Cube Program' })).toBeNull();
    expect(screen.queryByRole('dialog', { name: '???' })).toBeNull();
    state = home('noah', 'extra-cleared'); rerender(game('noah'));
    expect(screen.queryByTestId('fake-input')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    await userEvent.click(screen.getByText('Cube'));
    expect(screen.getByRole('img', { name: 'A 3×3 cube in six symbol colors' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByText('???')).toBeNull();
    await userEvent.click(screen.getByText('Memo'));
    expect(calls('noah:play-memo')).toHaveLength(1); // 재열람으로 음성을 다시 재생하지 않는다.
    expect(calls('noah:p1-done')).toHaveLength(1);
  });

  it('선입력 메모는 합류 후 재열람에도 유지되고(서버 home.memoBranch), 추가 잠금과 일반 완료 트리거를 사용하지 않는다', async () => {
    const { rerender } = start('noah', home('noah', 'open-early', { autoOpen: { folder: 'noah', nonce: 18 } }));
    expect(calls('noah:play-memo-early')).toHaveLength(0); // 로그인 전에는 음성을 시작하지 않는다.
    await login();
    expect(calls('noah:play-memo-early')).toHaveLength(0); // 로그인해도 저절로 열지 않는다
    await userEvent.click(screen.getByText('Memo'));
    expect(calls('noah:play-memo-early')).toHaveLength(1);
    expect(screen.getByText("…What? You already opened it?")).toBeInTheDocument();
    await msg('audio.viz', { playing: false, doc: 'memo' });
    expect(calls('noah:p1-done-early')).toHaveLength(1);
    expect(calls('noah:p1-done')).toHaveLength(0);
    state = home('noah', 'early-done'); rerender(game('noah'));
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    // 2부 stage에는 1부 분기가 없다 — 서버가 home.memoBranch로 보낸다(새로고침 뒤에도 같다).
    state = home('noah', 'extra-cleared', { memoBranch: 'early' }); rerender(game('noah'));
    await userEvent.click(screen.getByText('Memo'));
    expect(screen.getByText("…What? You already opened it?")).toBeInTheDocument();
    expect(screen.queryByTestId('fake-input')).toBeNull();
    expect(calls('noah:play-memo-early')).toHaveLength(1);
    await msg('ui.reset', {});
    state = home('noah', 'open', { autoOpen: { folder: 'noah', nonce: 19 } }); rerender(game('noah'));
    await login();
    await userEvent.click(screen.getByText('Memo'));
    expect(screen.queryByText("…What? You already opened it?")).toBeNull();
    expect(screen.getByText('somewhere else')).toBeInTheDocument();
  });

  it('1부 브금: 방 기기를 건드리면 stage·입력 차례마다 한 번 <room>:touch(차례인지는 서버가 판단), 2부·메인은 보내지 않는다', async () => {
    const { rerender } = start('ophelia', home('ophelia', 'locked', { current: 'alex' }));
    await act(async () => {});
    const touch = () => fireEvent.pointerDown(screen.getByTestId('game-root'));
    touch();
    touch();
    expect(touches.mock.calls.map(([t]) => t)).toEqual(['ophelia:touch']);
    state = home('ophelia', 'locked', { current: 'ophelia' }); // 입력 차례가 바뀌면 다시 한 번
    rerender(game('ophelia'));
    touch();
    touch();
    expect(touches).toHaveBeenCalledTimes(2);
    state = home('ophelia', 'p2-joint', { focus: 'ophelia' }); // 2부는 보내지 않는다(차례 아님은 <room>:not-turn)
    rerender(game('ophelia'));
    await act(async () => {});
    touch();
    expect(touches).toHaveBeenCalledTimes(2);
    expect(trigger.mock.calls.map(([t]) => t)).not.toContain('ophelia:touch');
    cleanup();
    start('main', home('main', 'safemode', { panel: DEFAULT_PANEL }));
    await act(async () => {});
    touch();
    expect(touches).not.toHaveBeenCalled();
  });

  it('잠금 상태에 직접 접속하면 입력창 없이 메모 고정을 복원하며 메모를 재생하거나 승인을 보내지 않는다', async () => {
    start('noah', home('noah', 'extra-wait'));
    await login();
    expect(screen.getByRole('dialog', { name: 'Memo' })).toBeInTheDocument();
    expect(screen.queryByTestId('fake-input')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull(); // 추가 잠금: X 버튼 없음
    await msg('fx', { name: 'vea-open', params: { doc: 'cube' } });
    expect(screen.queryByRole('dialog', { name: 'Cube Program' })).toBeNull();
    expect(trigger).not.toHaveBeenCalled();
  });

  it('노아 추가 잠금 중 키 입력은 가짜 입력이나 안내를 띄우지 않는다(서버가 autoOpen doc memo를 보내도 음성 문서는 자동으로 열지 않는다)', async () => {
    const { unmount } = start('noah', home('noah', 'open-early', { autoOpen: { folder: 'noah', doc: 'memo', nonce: 10 } }));
    await login();
    expect(calls('noah:play-memo-early')).toHaveLength(0);
    expect(screen.queryByRole('dialog', { name: 'Memo' })).toBeNull();
    unmount();
    start('noah', home('noah', 'extra-wait'));
    await login();
    const memo = screen.getByRole('dialog', { name: 'Memo' });
    fireEvent.keyDown(memo, { key: 'a' });
    fireEvent.keyDown(memo, { key: 'b' });
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('dialog', { name: '입력 불가' })).toBeNull();
    expect(trigger).not.toHaveBeenCalled();
  });

  it('에바 1부: 뇌파 장치는 "This can only be opened after Safe Mode is released."(안내 음성 재생), 메모(음성)·설계·흥미로운 생각을 확인하면 eva:p1-done', async () => {
    start('eva', home('eva', 'open', { autoOpen: { folder: 'eva', nonce: 16 } }));
    await login();
    expect(screen.getAllByTestId('unread')).toHaveLength(3); // 뇌파 전송은 필독이 아니다
    await userEvent.click(screen.getByText('Brainwave Device'));
    expect(screen.getByRole('dialog', { name: 'Brainwave Device' })).toHaveTextContent('This can only be opened after Safe Mode is released.');
    expect(calls('eva:device-locked')).toHaveLength(1);
    await confirm();
    await readDoc('Project ESCAPE Design', () => { // 『탈출』 프로젝트 설계(에바 바탕화면 파일 이름)
      expect(screen.getByRole('dialog', { name: 'Project ESCAPE Design' })).toBeInTheDocument();
      expect(screen.getByTestId('lever-rig')).toHaveAttribute('data-ring', 'false'); // 1부: 링 없는 레버
      expect(screen.queryByText('And...')).toBeNull();
    });
    await readDoc('An Interesting Thought', () => expect(screen.getByTestId('rainbow-underline')).toHaveTextContent('interesting word'));
    expect(calls('eva:p1-done')).toHaveLength(0);
    await userEvent.click(screen.getByText('Memo'));
    expect(trigger).toHaveBeenCalledWith('eva:play-memo');
    // 음성에 맞춰 문단 강조(read-highlight em-n)
    await msg('fx', { name: 'read-highlight', params: { doc: 'memo', paragraph: 'em-8' } });
    expect(document.querySelector('[data-paragraph="em-8"]')).toHaveAttribute('data-highlight', 'true');
    expect(document.querySelector('[data-paragraph="em-8"] strong')).toHaveTextContent("I'm going to put Project ESCAPE on the main computer.");
    await msg('audio.viz', { playing: false, doc: 'memo' });
    expect(calls('eva:p1-done')).toHaveLength(1);
  });

  it('에바 2부 입장(p2): 설계를 다시 열면 eva:design-opened(한 번), ‘뇌파 장치’는 아직 "Not yet."', async () => {
    start('eva', home('eva', 'p2', { focus: 'eva' }));
    await login();
    expect(calls('eva:enter')).toHaveLength(1);
    await readDoc('Project ESCAPE Design');
    await readDoc('Project ESCAPE Design');
    expect(calls('eva:design-opened')).toHaveLength(1);
    expect(document.querySelector('[data-doc="transmit"]')).not.toHaveAttribute('data-disabled'); // 흐리게 하지 않고 누르면 알림으로 막는다
    await userEvent.click(screen.getByText('Brainwave Device'));
    expect(screen.getByRole('dialog', { name: 'Brainwave Device' })).toHaveTextContent('Not yet.');
    expect(screen.queryByTestId('brain-device')).toBeNull();
    expect(calls('eva:device-locked')).toHaveLength(0); // 1부 전용 안내
    expect(calls('eva:device-opened')).toHaveLength(0);
  });

  it('에바 ‘뇌파 장치’: p2-device 열면 eva:device-opened·비아 낭독(er/pm, 장 배치 뒤 ack) → p2-button 버튼 → eva:device-button → p2-code 코드(오답 eva:wrong·닫으면 eva:input-closed·vea-open) → eva:device-ok', async () => {
    const { rerender } = start('eva', home('eva', 'p2-device', { focus: 'eva' }));
    await login();
    await msg('fx', { name: 'attention', params: { target: 'transmit' } });
    expect(document.querySelector('[data-doc-id="transmit"]')).toHaveClass('is-attention');
    await userEvent.click(screen.getByText('Brainwave Device'));
    expect(calls('eva:device-opened')).toHaveLength(1);
    expect(screen.getByTestId('brain-device')).toBeInTheDocument();
    expect(screen.getByTestId('game-root')).not.toHaveAttribute('data-attention');
    expect(screen.queryByTestId('transmit')).toBeNull(); // 코드 입력은 아직
    // 버튼은 3·4장(‘나는 누구지?’ 아래, 두 장 한가운데) — 첫 펼침(공동연구)에는 없다. 낭독이 끝나기 전에는 넘기기 화살표도 맥동하지 않는다.
    expect(screen.queryByRole('button', { name: 'Run Brainwave Device' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Next page' })).not.toHaveAttribute('data-attention');
    // 서버: doc-reveal {doc:'transmit'} → read-highlight er-1 → er-2 → pm-3(awaited) → 해제
    const revealed = await fxAck({ name: 'doc-reveal', params: { doc: 'transmit' } });
    expect(revealed).toBe(true);
    for (const id of ['er-1', 'er-2', 'pm-3']) {
      let p!: Promise<void>;
      act(() => { p = handlers.fx({ name: 'read-highlight', params: { doc: 'transmit', paragraph: id } }) as Promise<void>; });
      await act(async () => { await p; });
      expect(document.querySelector('[data-highlight="true"]')).toHaveAttribute('data-paragraph', id);
    }
    expect(await fxAck({ name: 'read-highlight', params: { doc: 'transmit', paragraph: null } })).toBe(true);
    expect(document.querySelector('[data-highlight="true"]')).toBeNull();
    // pm-3 낭독이 3·4장에 있으므로 낭독이 끝났을 때는 이미 버튼 펼침이다(넘길 필요 없음).
    expect(calls('eva:nabiya-show').length).toBeGreaterThan(0); // 3·4장이 보이면 알린다(나비야 여부는 서버가 가린다)
    expect(screen.getByRole('button', { name: 'Run Brainwave Device' })).toBeDisabled(); // 낭독이 끝나기 전
    await userEvent.click(screen.getByRole('button', { name: 'Run Brainwave Device' }));
    expect(calls('eva:device-button')).toHaveLength(0);
    state = home('eva', 'p2-button', { focus: 'eva' });
    rerender(game('eva'));
    await msg('fx', { name: 'attention', params: { target: 'button' } });
    expect(screen.getByRole('button', { name: 'Run Brainwave Device' })).toHaveClass('is-attention');
    // 나비야 일시정지/재생 단추: 서버 fx nabiya가 띄우고 바꾼다. 누르면 트리거만 보낸다.
    expect(screen.queryByTestId('nabiya-toggle')).toBeNull();
    await msg('fx', { name: 'nabiya', params: { state: 'playing' } });
    await userEvent.click(screen.getByRole('button', { name: 'Pause music' }));
    expect(calls('eva:nabiya-pause')).toHaveLength(1);
    await msg('fx', { name: 'nabiya', params: { state: 'paused' } });
    await userEvent.click(screen.getByRole('button', { name: 'Play music' }));
    expect(calls('eva:nabiya-play')).toHaveLength(1);
    await msg('fx', { name: 'nabiya', params: { state: null } });
    expect(screen.queryByTestId('nabiya-toggle')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Run Brainwave Device' }));
    await userEvent.click(screen.getByRole('button', { name: 'Run Brainwave Device' }));
    expect(calls('eva:device-button')).toHaveLength(1);
    expect(screen.getByTestId('game-root')).not.toHaveAttribute('data-attention');
    // 서버 GOTO p2-eva-code(자동 열기 transmit): 파일 위에 코드 입력창
    state = home('eva', 'p2-code', { focus: 'eva', autoOpen: { folder: 'eva', doc: 'transmit', nonce: 26 } });
    rerender(game('eva'));
    expect(screen.getByTestId('brain-device')).toBeInTheDocument();
    expect(screen.getByTestId('transmit')).toHaveAttribute('data-step', 'code');
    expect(screen.getByTestId('transmit-prompt')).toHaveTextContent('To proceed with recovery, enter the code on the back of the device.');
    expect(screen.getByTestId('password-form')).toHaveAttribute('data-theme', 'system');
    await userEvent.type(screen.getByLabelText('Password'), 'abc{enter}');
    expect(calls('eva:wrong')).toHaveLength(1);
    expect(calls('eva:device-ok')).toHaveLength(0);
    await userEvent.click(within(screen.getByTestId('transmit').closest('[role="dialog"]') as HTMLElement).getByRole('button', { name: 'Close' }));
    expect(calls('eva:input-closed')).toHaveLength(1);
    expect(screen.queryByTestId('brain-device')).toBeNull();
    // 서버: 비아 한마디 뒤 vea-open {doc:'transmit'} — 파일과 코드 입력창을 다시 띄운 뒤 ack
    const reopened = await fxAck({ name: 'vea-open', params: { doc: 'transmit' } });
    expect(reopened).toBe(true);
    expect(screen.getByTestId('transmit')).toHaveAttribute('data-step', 'code');
    await userEvent.type(screen.getByLabelText('Password'), 'revive{enter}');
    expect(calls('eva:device-ok')).toHaveLength(1);
    expect(calls('eva:device-opened')).toHaveLength(1);
  });

  it('에바 뇌파 전송(p2-transmit): 버튼 없이 서버 신호로 시작하고 완료', async () => {
    start('eva', home('eva', 'p2-transmit', { focus: 'eva', autoOpen: { folder: 'eva-private', doc: 'transmit', nonce: 25 } }));
    await login();
    expect(screen.getByTestId('transmit')).toHaveAttribute('data-step', 'ready');
    expect(screen.getByTestId('transmit-status')).toHaveTextContent('Device connection confirmed.');
    expect(screen.queryByRole('button', { name: '뇌파 전송' })).toBeNull();
    await msg('fx', { name: 'brainwave', params: { phase: 'start' } });
    expect(screen.getByTestId('transmit')).toHaveAttribute('data-step', 'running');
    await msg('fx', { name: 'brainwave', params: { phase: 'end' } });
    expect(screen.getByTestId('transmit')).toHaveAttribute('data-step', 'done');
    expect(screen.getByTestId('transmit-done')).toHaveTextContent('Transfer complete.');
    // 오펠리아 복귀 대사 중(stage는 아직 p2-transmit) 닫았다가 다시 열면: 착용 안내가 아니라 전송 뒤 문서(꺼진 실행 버튼)
    await userEvent.click(within(screen.getByTestId('transmit').closest('[role="dialog"]') as HTMLElement).getByRole('button', { name: 'Close' }));
    expect(screen.queryByTestId('brain-device')).toBeNull();
    await userEvent.click(screen.getByText('Brainwave Device'));
    expect(screen.queryByTestId('transmit')).toBeNull();
    expect(screen.getByTestId('brain-device')).toBeInTheDocument();
    expect(screen.getByTestId('brain-device').querySelector('[data-pages="true"]')).not.toBeNull(); // 1장 공동연구 | 화살표 → 2장(꺼진 실행 버튼)
  });

  it('릴리의 컴퓨터: 차례에 로그인 → 사원증 칸(오답 lily:wrong) NONE → lily:approved, 오래된 기억을 읽고 마지막 기록(음성)이 끝나면 lily:p1-done', async () => {
    const { rerender } = start('lily', home('lily', 'locked', { current: 'lily' }));
    expect(screenOf('login')?.querySelector('.login__lily-labels')).toHaveTextContent('LILY');
    expect(screen.queryByTestId('login-name')).toBeNull();
    await login();
    expect(screen.getByTestId('password-form')).toHaveAttribute('data-layout', 'lily-badge');
    await userEvent.type(screen.getByLabelText('Password'), 'nope{enter}');
    expect(calls('lily:wrong')).toHaveLength(1);
    await userEvent.clear(screen.getByLabelText('Password'));
    await userEvent.type(screen.getByLabelText('Password'), 'none');
    await userEvent.click(screen.getByRole('button', { name: 'Enter' }));
    expect(trigger).toHaveBeenCalledWith('lily:approved');
    state = home('lily', 'open', { current: 'lily', autoOpen: { folder: 'lily', nonce: 30 } });
    rerender(game('lily'));
    expect(screen.queryByRole('dialog')).toBeNull();
    await readDoc('Old Memories');
    expect(calls('lily:p1-done')).toHaveLength(0);
    await userEvent.click(screen.getByText('Last Record'));
    expect(calls('lily:play-last-record')).toHaveLength(1);
    await msg('audio.viz', { playing: true, doc: 'last-record' });
    expect(screen.queryByRole('img', { name: '음성 재생 중' })).toBeNull();
    await msg('fx', { name: 'read-highlight', params: { doc: 'last-record', paragraph: 'lr-4' } });
    expect(document.querySelector('[data-paragraph="lr-4"]')).toHaveAttribute('data-highlight', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(calls('lily:p1-done')).toHaveLength(0); // 닫는 것만으로는 읽음이 아니다
    await msg('audio.viz', { playing: false, doc: 'last-record' });
    expect(calls('lily:p1-done')).toHaveLength(1); // 음성이 끝나면 읽음
    await userEvent.click(screen.getByText('Last Record'));
    expect(calls('lily:play-last-record')).toHaveLength(1); // 1회용
  });

  it('릴리의 컴퓨터 2부: 차례에 들어가면 lily:enter, 오래된 기억·마지막 기록만(보안 파일은 메인)', async () => {
    start('lily', home('lily', 'p2-locked', { focus: 'lily', autoOpen: { folder: 'lily', nonce: 31 } }));
    await login();
    expect(calls('lily:enter')).toHaveLength(1);
    expect([...document.querySelectorAll('[data-doc]')].map((e) => e.getAttribute('data-doc'))).toEqual(['memory', 'last-record']);
    await userEvent.click(screen.getByText('Last Record'));
    expect(calls('lily:play-last-record')).toHaveLength(0);
  });

  it('ui.lock 메시지로 차단 오버레이를 켜고 다이얼로그 버튼을 숨기며, 확인 버튼은 ack 트리거를 보낸다(로그인 화면에서도)', async () => {
    start('noah', home('noah', 'locked', { current: 'alex' }));
    await msg('sys.message', { variant: 'info', title: '안내', text: '(대사 후 확인)', ack: 'main:ack:test', room: 'ophelia' });
    expect(screen.getByTestId('next-room')).toHaveAttribute('data-room', 'ophelia');
    await msg('ui.lock', { locked: true });
    expect(screen.getByTestId('busy-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('game-root')).toHaveAttribute('data-busy', 'true');
    expect(screen.queryByRole('button', { name: 'OK' })).toBeNull();
    await msg('ui.lock', { locked: false });
    await confirm();
    expect(trigger).toHaveBeenCalledWith('main:ack:test');
  });
});

describe('큐브 프로그램의 RoomKit 경계', () => {
  it('1부의 BRAIN은 해금하지 않고, 2부의 서버 조작 잠금 중 키 입력도 받지 않는다', async () => {
    const { unmount } = start('noah', home('noah', 'early-done'));
    await login();
    await userEvent.click(screen.getByText('Cube'));
    vi.useFakeTimers();
    for (const key of 'BRAIN') fireEvent.keyDown(screen.getByLabelText('Cube keyboard input'), { key });
    act(() => vi.runAllTimers());
    // 1부: 돌아가는 큐브만 — 진행 점·안내 글·화면 키보드 없음, 키 입력도 무시(큐브가 돌지 않는다).
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByTestId('cube-keys')).toBeNull();
    expect(screen.getByLabelText('Cube keyboard input')).toHaveAttribute('data-turns', '0');
    expect(calls('noah:record2-opened')).toHaveLength(0);
    vi.useRealTimers(); unmount();
    start('noah', home('noah', 'p2-locked', { focus: 'noah' }));
    await login();
    await userEvent.click(screen.getByText('Cube'));
    await msg('ui.lock', { locked: true });
    for (const key of 'BRAIN') fireEvent.keyDown(screen.getByLabelText('Cube keyboard input'), { key });
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
    await msg('ui.lock', { locked: false });
    fireEvent.keyDown(screen.getByLabelText('Cube keyboard input'), { key: 'B' });
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
  });
  it('완성 연출 중 닫기·ui.reset은 성공을 전송하지 않으며 서버가 연 기록은 재전송하지 않는다', async () => {
    const { rerender } = start('noah', home('noah', 'p2-locked', { focus: 'noah' }));
    await login();
    await userEvent.click(screen.getByText('Cube'));
    vi.useFakeTimers();
    for (const key of 'BRAIN') fireEvent.keyDown(screen.getByLabelText('Cube keyboard input'), { key });
    act(() => vi.advanceTimersByTime(1500));
    // 다섯 번째 회전으로 맞춰진 뒤 결과를 잠시 보여 주는 중(성공 전송 전).
    expect(screen.getByLabelText('Cube keyboard input')).toHaveAttribute('data-phase', 'complete');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    act(() => vi.runAllTimers());
    expect(calls('noah:record2-opened')).toHaveLength(0);
    fireEvent.click(screen.getByText('Cube'));
    for (const key of 'BRAIN') fireEvent.keyDown(screen.getByLabelText('Cube keyboard input'), { key });
    await msg('ui.reset', {});
    act(() => vi.runAllTimers());
    expect(calls('noah:record2-opened')).toHaveLength(0);
    vi.useRealTimers();
    state = home('noah', 'p2-open', { focus: 'noah' }); rerender(game('noah'));
    await login();
    await userEvent.click(screen.getByText('Cube'));
    expect(screen.getByLabelText('Cube keyboard input')).toHaveAttribute('data-phase', 'complete');
    fireEvent.keyDown(screen.getByLabelText('Cube keyboard input'), { key: 'B' });
    expect(calls('noah:record2-opened')).toHaveLength(0);
  });
});

describe('연출(fx)', () => {
  // fx 핸들러가 돌려주는 Promise(awaited 연출의 ack). doc-reveal은 React 상태를 바꾸지 않으므로 act 없이 부른다.
  const fxResult = (p: Record<string, unknown>) => handlers.fx(p) as Promise<void>;

  it('doc-reveal {section}은 열린 보고서를 그 구역(input이면 암호 칸 장)으로 넘긴 뒤 ack한다', async () => {
    start('ophelia', home('ophelia', 'p2-joint', { focus: 'ophelia', autoOpen: { folder: 'ophelia', doc: 'report', nonce: 21 } }));
    await login();
    expect(document.querySelector('.report-book')).toHaveAttribute('data-view', 'cover');
    let done = await fxAck({ name: 'doc-reveal', params: { doc: 'report', section: 'joint' } });
    expect(done).toBe(true);
    expect(shownSections()).toContain('joint');
    await userEvent.click(document.querySelector<HTMLButtonElement>('button[data-section="public"]')!);
    done = await fxAck({ name: 'doc-reveal', params: { doc: 'report', section: 'input' } });
    expect(done).toBe(true);
    expect(shownSections()).toContain('input');
    // 같은 곳을 다시 요청해도 다시 넘긴다(창 닫힘 뒤 다시 열기 — vea-open → doc-reveal input).
    await userEvent.click(document.querySelector<HTMLButtonElement>('button[data-section="joint"]')!);
    expect(shownSections()).not.toContain('input');
    expect(await fxAck({ name: 'doc-reveal', params: { doc: 'report', section: 'input' } })).toBe(true);
    expect(shownSections()).toContain('input');
  });

  it('vea-open은 2부 창 닫힘 뒤 통신 기록·보고서·큐브를 다시 열고(그려진 뒤 ack), 차례가 아니면 열지 않는다', async () => {
    const { unmount } = start('alex', home('alex', 'p2-locked', { focus: 'alex' }));
    await login();
    expect(await fxAck({ name: 'vea-open', params: { doc: 'comm' } })).toBe(true);
    expect(screen.getByRole('dialog', { name: 'Comm Log' })).toBeInTheDocument();
    unmount();
    const { unmount: off } = start('ophelia', home('ophelia', 'p2-joint-locked', { focus: 'ophelia' }));
    await login();
    expect(await fxAck({ name: 'vea-open', params: { doc: 'report' } })).toBe(true);
    expect(screen.getByRole('dialog', { name: 'Xeon Research Report' })).toBeInTheDocument();
    off();
    start('noah', home('noah', 'p2-locked', { focus: 'alex' }));
    vi.useFakeTimers();
    let acked = false;
    act(() => { void fxResult({ name: 'vea-open', params: { doc: 'cube' } }).then(() => { acked = true; }); });
    expect(screen.queryByRole('dialog', { name: 'Cube Program' })).toBeNull();
    await act(async () => vi.advanceTimersByTime(FX_PLACEHOLDER_MS)); // 열 수 없으면 자리 표시 뒤 ack(시퀀스가 멈추지 않게)
    expect(acked).toBe(true);
  });

  it('담당 태블릿의 개발용 FX 설명은 플레이어에게 숨기고 reset·언마운트 때 대기를 해제한다', async () => {
    vi.useFakeTimers();
    const { unmount } = start('noah', home('noah', 'p2-locked', { focus: 'noah' }));
    let pending!: Promise<void>;
    act(() => { pending = fxResult({ name: 'freeze' }); });
    expect(screen.queryByText(/연출:|freeze/)).toBeNull();
    await msg('ui.reset', {});
    await pending;
    let reveal!: Promise<void>;
    act(() => {
      pending = fxResult({ name: 'freeze' });
      reveal = fxResult({ name: 'doc-reveal', params: { doc: 'record2' } });
    });
    unmount();
    await Promise.all([pending, reveal]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('문단 배치 후 ack하며 노아 기록 5문단·중복·닫기·재진입·차례 변경을 처리한다', async () => {
    const { rerender } = start('noah', home('noah', 'p2-open', { focus: 'noah', autoOpen: { folder: 'noah', doc: 'record2', nonce: 21 } }));
    await login();
    const cue = async (paragraph: string | null) => {
      let p!: Promise<void>;
      act(() => { p = fxResult({ name: 'read-highlight', params: { doc: 'record2', paragraph } }); });
      await p;
    };
    let first!: Promise<void>, duplicate!: Promise<void>;
    act(() => {
      first = fxResult({ name: 'read-highlight', params: { doc: 'record2', paragraph: 'n2-1' } });
      duplicate = fxResult({ name: 'read-highlight', params: { doc: 'record2', paragraph: 'n2-1' } });
      expect(first).toBe(duplicate);
    });
    await Promise.all([first, duplicate]);
    for (const id of ['n2-1', 'n2-2', 'n2-3', 'n2-4', 'n2-5']) {
      await cue(id);
      expect(document.querySelectorAll('[data-highlight="true"]')).toHaveLength(1);
      expect(document.querySelector('[data-highlight="true"]')).toHaveAttribute('data-paragraph', id);
    }
    await cue('n2-5');
    await cue('n2-6'); // Old server cue is ignored, never creates a sixth paragraph.
    expect(document.querySelector('[data-highlight="true"]')).toHaveAttribute('data-paragraph', 'n2-5');
    await cue(null);
    expect(document.querySelector('[data-highlight="true"]')).toBeNull();
    await cue('n2-2');
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    await cue('n2-3'); // Late messages cannot reopen the document.
    expect(screen.queryByRole('dialog', { name: "Noah's Record" })).toBeNull();
    await userEvent.click(screen.getByText("Noah's Record"));
    expect(document.querySelector('[data-highlight="true"]')).toBeNull();
    await cue('n2-1');
    state = home('noah', 'p2-open', { focus: 'eva' }); rerender(game('noah'));
    await cue('n2-4');
    expect(document.querySelector('[data-highlight="true"]')).toBeNull();
    expect(calls('noah:record2-opened')).toHaveLength(0);
  });

  it.each(['open', 'open-early'])('노아 메모 %s의 실제 음성 구간을 따르고 종료·중단 후 강조를 정리한다', async (stage) => {
    start('noah', home('noah', stage, { autoOpen: { folder: 'noah', nonce: 8 } }));
    await login();
    await userEvent.click(screen.getByText('Memo')); // 메모는 플레이어가 직접 연다
    await msg('audio.viz', { playing: true, doc: 'memo' });
    for (const id of stage === 'open' ? ['nm-1'] : ['nm-1', 'nm-2', 'nm-3']) {
      let p!: Promise<void>;
      act(() => { p = fxResult({ name: 'read-highlight', params: { doc: 'memo', paragraph: id } }); });
      await p;
      expect(document.querySelector('[data-highlight="true"]')).toHaveAttribute('data-paragraph', id);
    }
    if (stage === 'open') expect(screen.getByText('somewhere else')).toHaveClass('noah-memo__clue');
    await msg('audio.viz', { playing: false, doc: 'memo' });
    await msg('fx', { name: 'read-highlight', params: { doc: 'memo', paragraph: 'nm-1' } });
    expect(document.querySelector('[data-highlight="true"]')).toBeNull();
    await msg('ui.reset', {});
    expect(document.querySelector('[data-highlight="true"]')).toBeNull();
  });

  it('doc-reveal은 대상 문서가 그려진 뒤에 ack한다(문서가 열리기 전에 오면 열릴 때까지 기다린다)', async () => {
    const { rerender } = start('noah', home('noah', 'p2-locked', { focus: 'noah' }));
    await login();
    let done = false;
    const p = fxResult({ name: 'doc-reveal', params: { doc: 'record2' } }).then(() => {
      done = true;
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(done).toBe(false);
    state = home('noah', 'p2-open', { focus: 'noah', autoOpen: { folder: 'noah', doc: 'record2', nonce: 21 } });
    rerender(game('noah'));
    await act(async () => {
      await p;
    });
    expect(done).toBe(true);
    expect(screen.getByRole('dialog', { name: "Noah's Record" })).toBeInTheDocument();
  });

  it('doc-reveal은 메인 화면(screen)도 대상으로 받고, 이미 그려져 있으면 바로 ack한다', async () => {
    start('main', { name: 'main.alone', stateId: 's', payload: { mode: 'love', stage: 'start' } });
    let done = false;
    const p = fxResult({ name: 'doc-reveal', params: { screen: 'alone' } }).then(() => {
      done = true;
    });
    await act(async () => {
      await p;
    });
    expect(done).toBe(true);
  });

  it('read-highlight는 낭독 중인 문단을 강조하고 paragraph가 null이면 해제한다', async () => {
    start('ophelia', home('ophelia', 'p2-joint', { focus: 'ophelia', autoOpen: { folder: 'ophelia', doc: 'report', nonce: 22 } }));
    await login();
    await userEvent.click(screen.getByRole('button', { name: /Xeon Joint Research Record/ })); // 33·41일 펼침(공동 연구 낭독은 장을 넘기지 않는다)
    await msg('fx', { name: 'read-highlight', params: { doc: 'report', paragraph: 'j41-2' } });
    expect(document.querySelector('[data-paragraph="j41-2"]')).toHaveAttribute('data-highlight', 'true');
    expect(document.querySelector('[data-paragraph="j41-1"]')).toHaveAttribute('data-highlight', 'false');
    await msg('fx', { name: 'read-highlight', params: { doc: 'report', paragraph: null } });
    expect(document.querySelector('[data-paragraph="j41-2"]')).toHaveAttribute('data-highlight', 'false');
  });

  it('공동 연구 낭독: 다음 문단이 다음 장이면 저절로 넘기지 않고, 플레이어가 그 장을 펴야 ack한다(같은 장이면 바로)', async () => {
    start('ophelia', home('ophelia', 'p2-joint', { focus: 'ophelia', autoOpen: { folder: 'ophelia', doc: 'report', nonce: 23 } }));
    await login();
    expect(await fxAck({ name: 'doc-reveal', params: { doc: 'report', section: 'joint' } })).toBe(true); // 서버: 공동 연구 구역을 편 뒤 낭독
    await msg('ui.lock', { locked: true, ms: 60000 });
    expect(await fxAck({ name: 'read-highlight', params: { doc: 'report', paragraph: 'j33-2' } })).toBe(true); // 펼친 첫 장
    expect(await fxAck({ name: 'read-highlight', params: { doc: 'report', paragraph: 'j41-2' } })).toBe(true); // 같은 장
    expect(screen.getByTestId('busy-overlay')).toBeInTheDocument();
    let acked = false;
    act(() => { void (handlers.fx({ name: 'read-highlight', params: { doc: 'report', paragraph: 'j45-2' } }) as Promise<void>).then(() => { acked = true; }); });
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    expect(acked).toBe(false);
    expect(document.querySelector('[data-paragraph="j45-2"]')).toBeNull(); // 넘기지 않았다
    expect(screen.queryByTestId('busy-overlay')).toBeNull(); // 넘길 수 있게 잠금 막을 걷는다
    expect(screen.getByRole('button', { name: 'Close' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next page' })).toHaveAttribute('data-attention', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    expect(acked).toBe(true);
    expect(document.querySelector('[data-paragraph="j45-2"]')).toHaveAttribute('data-highlight', 'true');
    expect(screen.getByTestId('busy-overlay')).toBeInTheDocument();
    expect(await fxAck({ name: 'read-highlight', params: { doc: 'report', paragraph: 'j-moved' } })).toBe(true); // 같은 장
  });

  it('love-letters:<step>은 서버 순서대로 ALONE 화면에 전달되고 화면 연출이 끝나면 ack, 화면을 떠나면 지운다', async () => {
    vi.useFakeTimers();
    const { rerender } = start('main', { name: 'main.alone', stateId: 's', payload: { mode: 'love', stage: 'start' } });
    act(() => void handlers.fx({ name: 'lock-input', params: {} }));
    const acks: string[] = [];
    for (const [step, ms] of [['v-appear', LOVE_STEP_MS['v-appear']], ['morph-out', LOVE_STEP_MS['morph-out']], ['morph-back', LOVE_STEP_MS['morph-back']],
      ['vanish-a', LOVE_STEP_MS['vanish-a']], ['n-gray', LOVE_STEP_MS['n-gray']], ['v-ready', LOVE_STEP_MS['v-ready']]] as const) {
      act(() => { void fxResult({ name: `love-letters:${step}`, params: {} }).then(() => acks.push(step)); });
      expect(screenOf('alone')).toHaveAttribute('data-fx', step);
      if (step === 'morph-out') {
        await act(async () => vi.advanceTimersByTime(2 * MORPH_FRAME_MS));
        expect(screen.getByTestId('love-v').querySelector('.np-sr-only')).toHaveTextContent(/^EVA$/);
        await act(async () => vi.advanceTimersByTime(ms - 2 * MORPH_FRAME_MS - 1));
      } else await act(async () => vi.advanceTimersByTime(ms - 1));
      expect(acks.at(-1), step).not.toBe(step); // 연출이 끝나기 전에는 ack하지 않는다
      await act(async () => vi.advanceTimersByTime(1));
      expect(acks.at(-1), step).toBe(step);
    }
    expect(acks).toEqual(['v-appear', 'morph-out', 'morph-back', 'vanish-a', 'n-gray', 'v-ready']);
    expect(screen.getByTestId('love-v').querySelector('.np-sr-only')).toHaveTextContent(/^V$/); // 로고(VeaBadge) 그림 글자는 늘 V·E·A를 둔다
    expect(screen.getByTestId('love-v')).toHaveAttribute('data-ready', 'true');
    expect(document.querySelector('[data-letter="A"]')).toHaveAttribute('data-gone', 'true');
    expect(document.querySelector('[data-letter="N"]')).toHaveAttribute('data-gray', 'true');
    act(() => void handlers.fx({ name: 'love-letters', params: {} })); // 건너뛰기 폴백: 끝난 모습을 한 번에
    expect(screen.getByTestId('love-fx')).toHaveTextContent('LONE + 회색 N');
    // LOVE 완성 → 엔터 대기(love-ready): ALONE 오답 때 건 입력 차단이 풀려 입력 단추가 켜진다(2026-11-15 실전에서 멈춤)
    state = { name: 'main.alone', stateId: 's', payload: { mode: 'love', stage: 'love-ready' } };
    rerender(game('main'));
    expect(screen.getByTestId('alone-submit')).toBeEnabled();
    (document.activeElement as HTMLElement | null)?.blur(); // 칸 밖을 눌러 포커스가 빠져도 엔터는 받는다
    act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })));
    expect(calls('main:love-submit')).toHaveLength(1);
    state = { name: 'main.lever', stateId: 's', payload: { armed: true, stage: 'final' } };
    rerender(game('main'));
    state = { name: 'main.alone', stateId: 's', payload: { mode: 'love', stage: 'start' } };
    rerender(game('main'));
    expect(screenOf('alone')).toHaveAttribute('data-fx', '');
  });

  it('뇌파 전송 fx brainwave: start는 기다리지 않고, flatline은 약 2초 뒤 ack', async () => {
    vi.useFakeTimers();
    start('eva', home('eva', 'p2-transmit', { focus: 'eva' }));
    let r: unknown;
    act(() => {
      r = handlers.fx({ name: 'brainwave', params: { phase: 'start' } });
    });
    expect(r).toBeUndefined();
    let acked = false;
    act(() => {
      void (handlers.fx({ name: 'brainwave', params: { phase: 'flatline' } }) as Promise<void>).then(() => (acked = true));
    });
    await act(async () => vi.advanceTimersByTime(1900));
    expect(acked).toBe(false);
    await act(async () => vi.advanceTimersByTime(100));
    expect(acked).toBe(true);
  });

  it('고백 영상: fx film이 줄마다 장면을 바꾸고(장면 사이는 crossfade, 자막은 띄우지 않는다), 정적은 어둡게, burst는 초록 지지직, film-end 뒤 걷힌다', () => {
    vi.useFakeTimers();
    start('main', home('main', 'p2-security', { focus: 'main', panel: DEFAULT_PANEL }));
    const film = () => screen.queryByTestId('confession-film');
    const cue = (params: Record<string, unknown>) => act(() => void handlers.fx({ name: 'film', params }));
    cue({ scene: 2, dim: false, burst: false });
    expect(film()).toHaveAttribute('data-scene', '2');
    expect(film()).toHaveTextContent(''); // 자막은 메인의 엔딩 자막이 맡는다
    cue({ scene: 2, dim: false, burst: false }); // 같은 장면의 다음 줄
    expect(film()!.querySelectorAll('.film__scene')).toHaveLength(1);
    cue({ scene: 3, dim: false, burst: false });
    const [prev, next] = film()!.querySelectorAll('.film__scene'); // crossfade: 앞 장면이 밑에 남고 새 장면이 떠오른다
    expect(next).toHaveClass('film__scene--in');
    expect(prev).not.toHaveClass('film__scene--in');
    act(() => vi.advanceTimersByTime(1400));
    expect(film()!.querySelectorAll('.film__scene')).toHaveLength(1);
    cue({ scene: 4, dim: true, burst: false });
    expect(film()).toHaveAttribute('data-dim', 'true');
    expect(screen.queryByTestId('film-static')).toBeNull();
    cue({ scene: 5, dim: false, burst: true });
    expect(film()).not.toHaveAttribute('data-dim');
    expect(screen.getByTestId('film-static')).toBeInTheDocument();
    act(() => void handlers.fx({ name: 'film-end', params: {} }));
    expect(film()).toHaveAttribute('data-ending', 'true');
    act(() => vi.advanceTimersByTime(FILM_END_MS));
    expect(film()).toBeNull();
    vi.useRealTimers();
  });

  it('고백 영상 방 그림: reveal 시각대로 벽 그림자가 하나씩 켜지고, 장면이 바뀌면 타이머와 그림자가 정리된다', () => {
    vi.useFakeTimers();
    start('main', home('main', 'p2-security', { focus: 'main', panel: DEFAULT_PANEL }));
    const src = () => { const all = screen.getByTestId('confession-film').querySelectorAll('.film__scene'); const el = all[all.length - 1]; return (el.querySelector('.film__stage-bg') ?? el).getAttribute('src'); };
    const cue = (params: Record<string, unknown>) => act(() => void handlers.fx({ name: 'film', params }));
    cue({ scene: 2, dim: false, burst: false });
    const alone = src();
    cue({ scene: 2, dim: false, burst: false, reveal: [[0, 'lily'], [2770, 'alex'], [4750, 'ophelia']] });
    const lily = src();
    expect(lily).not.toBe(alone);
    act(() => vi.advanceTimersByTime(2769));
    expect(src()).toBe(lily);
    act(() => vi.advanceTimersByTime(1));
    const alex = src();
    expect(new Set([alone, lily, alex]).size).toBe(3);
    act(() => vi.advanceTimersByTime(1980));
    const ophelia = src();
    expect(new Set([alone, lily, alex, ophelia]).size).toBe(4);
    cue({ scene: 2, dim: false, burst: false, reveal: [[0, 'noah']] }); // 다음 줄: 넷이 된다
    expect(new Set([alone, lily, alex, ophelia, src()]).size).toBe(5);
    cue({ scene: 2, dim: false, burst: false }); // 이후 줄은 그림자를 그대로 둔다
    const four = src();
    cue({ scene: 2, dim: false, burst: false, reveal: [[3000, 'lily']] }); // 이미 뜬 것은 무시
    act(() => vi.advanceTimersByTime(3000));
    expect(src()).toBe(four);
    // 타이머가 남은 채 장면이 바뀌면 정리된다
    cue({ scene: 3, dim: false, burst: false });
    const dawn = src();
    cue({ scene: 2, dim: false, burst: false, reveal: [[5000, 'lily']] });
    cue({ scene: 3, dim: false, burst: false });
    act(() => vi.advanceTimersByTime(6000));
    expect(src()).toBe(dawn);
    cue({ scene: 2, dim: false, burst: false }); // 다시 들어오면 벽이 빈 그림
    expect(src()).toBe(alone);
    vi.useRealTimers();
  });

  it('고백 영상: 새벽 그림은 cue의 recede 시간만큼 다섯이 손을 놓고 옆으로 멀어지고(떠날 때는 끝 상태로 crossfade), 릴리 그림은 bow 줄부터 고개를 떨군다', () => {
    vi.useFakeTimers();
    start('main', home('main', 'p2-security', { focus: 'main', panel: DEFAULT_PANEL }));
    const film = () => screen.getByTestId('confession-film');
    const cue = (params: Record<string, unknown>) => act(() => void handlers.fx({ name: 'film', params }));
    cue({ scene: 3, dim: false, burst: false, recede: 8200, hold: 3500 });
    const stage = () => screen.getByTestId('film-stage');
    expect(stage()).toHaveClass('film__stage--recede');
    expect(film().closest('[data-film]')).not.toBeNull(); // 영상이 떠 있는 동안 화면 루트에 data-film — CSS가 좌상단 비아 상징을 숨긴다
    expect(stage().style.getPropertyValue('--recede-ms')).toBe('8200ms');
    expect(stage().style.getPropertyValue('--recede-hold')).toBe('3500ms'); // 가만히 있다가 멀어진다
    expect(stage().querySelectorAll('img')).toHaveLength(15); // 배경 + 몸 다섯 + 팔 여덟 + 앞 언덕 층
    const parts = (kind: string) => [...stage().querySelectorAll<HTMLElement>(`.film__part[data-part="${kind}"]`)];
    const tx = (el: HTMLElement) => parseFloat(el.style.getPropertyValue('--tx'));
    const bodies = parts('body').map(tx);
    expect(bodies).toHaveLength(5);
    expect(bodies[2]).toBe(0); // 가운데 에바는 제자리, 바깥일수록 더 멀리 — 같은 간격으로 벌어진다
    expect(bodies.map((v, i) => Math.round((v - bodies[0]) / (bodies[1] - bodies[0])) - i)).toEqual([0, 0, 0, 0, 0]);
    expect(bodies[0]).toBeLessThan(0);
    const arms = parts('arm');
    expect(arms).toHaveLength(8); // 이웃 사이마다 두 팔 — 제 몸과 같은 거리만큼 옮겨 가(손이 떨어진다) 몸 쪽으로 내려온다
    expect([...new Set(arms.map(tx))].sort((a, b) => a - b)).toEqual(bodies);
    for (const arm of arms) expect(parseFloat(arm.style.getPropertyValue('--rot'))).not.toBe(0);
    for (const body of parts('body')) expect(body.style.getPropertyValue('--rot')).toBe(''); // 몸은 옮겨 가기만 한다(크기·기울기 그대로)
    cue({ scene: 4, dim: false, burst: false }); // 4번으로: 3번은 끝 상태로 밑에 남아 crossfade
    expect(screen.getByTestId('film-stage')).toHaveClass('film__stage--done');
    const before = film().querySelector('.film__scene--in')!.getAttribute('src');
    cue({ scene: 4, dim: false, burst: false, bow: true }); // 14-26: 고개를 떨군 판
    expect(film().querySelector('.film__scene--in')!.getAttribute('src')).not.toBe(before);
    cue({ scene: 4, dim: true, burst: false, bow: true }); // 14-27 뒤 정적: 판은 그대로
    expect(film()).toHaveAttribute('data-dim', 'true');
    act(() => vi.advanceTimersByTime(1400));
    expect(film().querySelectorAll('.film__scene')).toHaveLength(1);
    cue({ scene: 5, dim: false, burst: true });
    expect(film()).toHaveAttribute('data-scene', '5');
    cue({ scene: 3, dim: false, burst: false }); // recede 없이 들어오면 멈춘 그림
    expect(screen.getByTestId('film-stage')).not.toHaveClass('film__stage--recede');
    vi.useRealTimers();
  });

  it('rename-last-record·rename-all-records는 메인에서 전체 화면 몽타주(기다리는 연출), rename-applied 뒤 뷰어는 이름이 에바로(색 유지)', async () => {
    vi.useFakeTimers();
    const { unmount } = start('main', home('main', 'p2-security', { focus: 'main', panel: DEFAULT_PANEL }));
    for (const name of ['rename-last-record', 'rename-all-records']) {
      let acked = false;
      act(() => {
        void (handlers.fx({ name, params: {} }) as Promise<void>).then(() => (acked = true));
      });
      expect(screen.getByTestId('rename-montage'), name).toBeInTheDocument();
      await act(async () => vi.advanceTimersByTime(900));
      expect(acked, name).toBe(false);
      expect(document.querySelector('[data-name-state="glitching"], [data-name-state="renamed"]'), name).toBeNull(); // 뜬 뒤 1초는 가만히
      await act(async () => vi.advanceTimersByTime(600));
      if (name === 'rename-last-record') {
        expect(document.querySelector('[data-name-state="renamed"]')).not.toBeNull(); // 첫 이름은 이미 바뀌었다
        expect(document.querySelector('[data-name-state="original"]')).not.toBeNull(); // 나머지는 차례를 기다린다
      }
      for (let i = 0; i < 60; i++) await act(async () => vi.advanceTimersByTime(1000));
      expect(acked, name).toBe(true);
      expect(screen.queryByTestId('rename-montage')).toBeNull();
    }
    // 보안 파일은 실행 중(입력 없음)
    act(() => void fireEvent.click(screen.getByText('Really Really Top Secret')));
    expect(screen.queryByTestId('password-form')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    unmount();
    // 모든 방 기기: rename-applied 뒤 기록은 바뀐 이름으로
    start('lily', home('lily', 'p2-done', { focus: 'lily' }));
    act(() => void fireEvent.click(screen.getByRole('button', { name: 'Log in' })));
    act(() => void handlers.fx({ name: 'rename-applied', params: {} }));
    act(() => void fireEvent.click(screen.getByText('Last Record')));
    expect(screen.getByTestId('doc-renamed')).toBeInTheDocument();
    const dlg = screen.getByRole('dialog', { name: 'Last Record' });
    expect(dlg).toHaveTextContent('Eva was furious, saying he\'d "caught the traitor who tried to run away alone".');
    expect(dlg).not.toHaveTextContent('Noah');
    expect(dlg.querySelector('[data-person="noah"]')).toHaveAttribute('style', expect.stringContaining('var(--c-noah)'));
  });

  it('링 연출(패킷·chain-break)과 공통 연출(glitch·memo-flash·lever-ring)', async () => {
    vi.useFakeTimers();
    const { rerender } = start('main', home('main', 'safemode', { panel: DEFAULT_PANEL }));
    act(() => void handlers.fx({ name: 'approval-received', params: { person: 'alex' } }));
    expect(screen.getByTestId('ring-packet')).toBeInTheDocument();
    let acked = false;
    act(() => {
      void (handlers.fx({ name: 'chain-break', params: {} }) as Promise<void>).then(() => (acked = true));
    });
    await act(async () => vi.advanceTimersByTime(FX_MS.chainBreak - 100));
    expect(acked).toBe(false);
    expect(document.querySelectorAll('[data-chain][data-broken="true"]')).toHaveLength(5);
    await act(async () => vi.advanceTimersByTime(200));
    expect(acked).toBe(true);
    act(() => void handlers.fx({ name: 'glitch', params: {} }));
    expect(screen.getByTestId('fx-glitch')).toBeInTheDocument();
    state = { name: 'main.lever', stateId: 's', payload: { armed: true, stage: 'final' } };
    rerender(game('main'));
    act(() => void handlers.fx({ name: 'memo-flash', params: { text: '(메모 한 줄)' } }));
    expect(screen.getByTestId('fx-flash')).toHaveTextContent('(메모 한 줄)');
    await act(async () => vi.advanceTimersByTime(FX_MS.flash + 50));
    expect(screen.queryByTestId('fx-flash')).toBeNull();
    act(() => void handlers.fx({ name: 'lever-ring', params: {} }));
    expect(screen.getByTestId('fx-flash').querySelector('[data-testid="lever-rig"]')).toHaveAttribute('data-ring', 'true'); // 지금 레버 그림(링 끼움)
  });

  it('다시 시도 뒤 레버 내림 지지직(glitch hold): 환청 off·60초로는 안 꺼지고 hold off로만 꺼진다', async () => {
    vi.useFakeTimers();
    start('main', { name: 'main.lever', stateId: 's', payload: { armed: true, stage: 'final', attached: true } });
    act(() => void handlers.fx({ name: 'glitch', params: { on: true, hold: true } }));
    expect(screen.getByTestId('fx-glitch-loop')).toBeInTheDocument();
    act(() => void handlers.fx({ name: 'glitch', params: { on: true, who: 'noah' } })); // 대기 환청이 겹쳐도
    act(() => void handlers.fx({ name: 'glitch', params: { on: false } })); // 환청 끝의 평범한 off
    await act(async () => vi.advanceTimersByTime(61000)); // GlitchLoop 60초 안전장치도 없다
    expect(screen.getByTestId('fx-glitch-loop')).toBeInTheDocument();
    act(() => void handlers.fx({ name: 'glitch', params: { on: false, hold: true } })); // 레버를 올림(CUT_WAIT)
    expect(screen.queryByTestId('fx-glitch-loop')).toBeNull();
  });

  it('탈출 엔딩 암전(메인): 심장박동 펄스가 뛰고 heartbeat-slow면 느려지다 멈춘다', async () => {
    vi.useFakeTimers();
    start('main', { name: 'idle', stateId: 's', payload: { variant: 'blackout' } });
    expect(screen.getByTestId('fx-heartbeat')).not.toHaveAttribute('data-slowing');
    act(() => void handlers.fx({ name: 'heartbeat-slow', params: {} }));
    expect(screen.getByTestId('fx-heartbeat')).toHaveAttribute('data-slowing', 'true');
    for (let i = 0; i < 40; i++) await act(async () => vi.advanceTimersByTime(1000));
    expect(screen.getByTestId('fx-heartbeat')).toHaveAttribute('data-stopped', 'true');
  });

  it('행성 엔딩(메인): signal-step이 송출 화면 단계를 정하고 타이머는 멈춘다', async () => {
    vi.useFakeTimers();
    start('main', { name: 'main.signal', stateId: 's', payload: {} });
    act(() => void handlers.fx({ name: 'signal-step', params: { step: 'intro' } }));
    await act(async () => vi.advanceTimersByTime(FX_MS.signalIntro * 2));
    expect(document.querySelector('[data-screen="signal"]')).toHaveAttribute('data-phase', 'intro');
    act(() => void handlers.fx({ name: 'signal-step', params: { step: 'memo', i: 1 } }));
    expect(screen.getByTestId('signal-memo').querySelectorAll('p')).toHaveLength(2);
    act(() => void handlers.fx({ name: 'signal-step', params: { step: 'transmit' } }));
    expect(document.querySelector('[data-screen="signal"]')).toHaveAttribute('data-phase', 'transmit');
  });

  it('행성 엔딩(메인): 크레딧은 서버가 준 rollMs만큼 올라가고, main.result가 오면 끝 카드를 걷고 기록 화면(시간·힌트)만 남는다', async () => {
    vi.useFakeTimers();
    const { rerender } = start('main', { name: 'main.signal', stateId: 's', payload: {} });
    act(() => void handlers.fx({ name: 'end-card', params: { retry: false, credits: true, rollMs: 3000 } }));
    expect(screen.getByTestId('end-credits')).toBeInTheDocument();
    await act(async () => vi.advanceTimersByTime(3000));
    expect(screen.queryByTestId('end-credits')).toBeNull();
    expect(screen.getByTestId('end-card')).toBeInTheDocument();
    state = { name: 'main.result', stateId: 's', payload: { clearMs: 4354000, hints: 3 } };
    rerender(game('main'));
    expect(screen.queryByTestId('end-card')).toBeNull();
    expect(document.querySelector('[data-screen="result"]')).toBeInTheDocument();
    expect(screen.getByTestId('result-time')).toHaveTextContent('1:12:34');
    expect(screen.getByTestId('result-hints')).toHaveTextContent(/3\s*times/);
  });

  it('freeze·orange-v는 기다리는 연출', async () => {
    vi.useFakeTimers();
    start('main', { name: 'main.lever', stateId: 's', payload: { armed: true, stage: 'transition' } });
    for (const [name, ms, id] of [['freeze', FX_MS.freeze, 'fx-freeze'], ['orange-v', FX_MS.veaAppear, 'fx-vea']] as const) {
      let acked = false;
      act(() => {
        void (handlers.fx({ name, params: {} }) as Promise<void>).then(() => (acked = true));
      });
      expect(screen.getByTestId(id)).toBeInTheDocument();
      await act(async () => vi.advanceTimersByTime(ms + 10));
      expect(acked, name).toBe(true);
    }
  });

  it('셧다운은 fx로 재생했으면 암전 state에서 다시 재생하지 않고, fx 없이 암전되면 상태 변화 폴백을 띄운다', async () => {
    const lever = { name: 'main.lever', stateId: 's', payload: { armed: true, stage: 'final' } };
    const blackout = { name: 'idle', stateId: 's', payload: { variant: 'blackout' } };
    const { rerender } = start('main', lever);
    await msg('fx', { name: 'shutdown', params: {} });
    state = blackout;
    rerender(game('main'));
    expect(screen.queryByTestId('shutdown-fallback')).toBeNull();
    state = lever;
    rerender(game('main'));
    state = blackout;
    rerender(game('main'));
    expect(screen.getByTestId('shutdown-fallback')).toBeInTheDocument();
  });
});

describe('디버그 모드', () => {
  it('꺼져 있으면 테스트 버튼·배지가 없다 → debug.set으로 켜지고 ui.reset 뒤에도 유지된다(암호 입력창)', async () => {
    start('alex', home('alex', 'locked', { current: 'alex' }));
    await login();
    expect(screen.getByTestId('password-form')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /정답 처리|오답 처리/ })).toBeNull();
    expect(screen.queryByTestId('debug-badge')).toBeNull();
    await msg('debug.set', { on: true, text: '디버그 모드 켜짐' });
    expect(screen.getByTestId('debug-badge')).toHaveTextContent('DEBUG');
    expect(screen.getByTestId('toast')).toHaveTextContent('디버그 모드 켜짐');
    expect(screen.getByRole('button', { name: '정답 처리' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '오답 처리' })).toBeNull(); // 오답 처리 버튼은 없앴다
    await userEvent.type(screen.getByLabelText('Password'), 'ab');
    await msg('ui.reset', {});
    expect(debugEnabled()).toBe(true); // 건너뛰기(ui.reset)는 디버그를 끄지 않는다
    expect(screen.getByTestId('debug-badge')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toHaveValue(''); // 로그인 화면의 승인 코드 칸은 비워진다
    await login();
    await userEvent.click(screen.getByRole('button', { name: '정답 처리' }));
    expect(calls('alex:approved')).toHaveLength(1);
    // 서버가 보간한 문자열 'false'로도 꺼진다.
    await msg('debug.set', { on: 'false', text: '디버그 모드 꺼짐' });
    expect(screen.queryByTestId('debug-badge')).toBeNull();
    expect(debugEnabled()).toBe(false);
  });

  it('ALONE·LOVE 화면: 디버그가 꺼져 있으면 정답 처리·LOVE 완성 버튼이 없다', async () => {
    const { rerender } = start('main', { name: 'main.alone', stateId: 's', payload: { mode: 'alone' } });
    expect(screen.queryByRole('button', { name: /정답 처리|LOVE 완성/ })).toBeNull();
    state = { name: 'main.alone', stateId: 's', payload: { mode: 'love', stage: 'v-available' } };
    rerender(game('main'));
    expect(screen.queryByRole('button', { name: /정답 처리|LOVE 완성/ })).toBeNull();
    await msg('debug.set', { on: 'true' });
    await userEvent.click(screen.getByRole('button', { name: 'LOVE 완성' }));
    expect(calls('main:love-complete')).toHaveLength(1);
    state = { name: 'main.alone', stateId: 's2', payload: { mode: 'alone' } };
    rerender(game('main'));
    await userEvent.click(screen.getByRole('button', { name: 'ALONE 정답 처리' }));
    expect(calls('main:alone-ok')).toHaveLength(1);
  });

  it('이름 입력·본인 확인의 디버그 버튼: 릴리 정답 처리 / 넘기기', async () => {
    const { rerender } = start('main', { name: 'main.name', stateId: 's', payload: {} });
    fireEvent.pointerDown(window);
    expect(screen.queryByRole('button', { name: /정답 처리/ })).toBeNull();
    await msg('debug.set', { on: true });
    await userEvent.click(screen.getByRole('button', { name: '정답 처리: LILY' }));
    expect(calls('main:name:lily')).toHaveLength(1);
    state = { name: 'main.verify', stateId: 's', payload: { person: 'lily' } };
    rerender(game('main'));
    await userEvent.click(screen.getByRole('button', { name: '넘기기' }));
    expect(calls('main:verify-failed:lily')).toHaveLength(1);
    state = { name: 'main.project-id', stateId: 's', payload: {} };
    rerender(game('main'));
    await userEvent.click(screen.getByRole('button', { name: '정답 처리: EVA' }));
    expect(calls('main:name2-ok')).toHaveLength(1);
  });

  it('보고서 입력칸의 디버그 버튼은 지금 stage에서 통하는 정답만 낸다', async () => {
    start('ophelia', home('ophelia', 'public', { autoOpen: { folder: 'ophelia', doc: 'report', nonce: 40 } }));
    await login();
    await pageUntil(() => shownSections().includes('input'));
    expect(screen.queryByRole('button', { name: /정답 처리/ })).toBeNull();
    await msg('debug.set', { on: true });
    expect(screen.getAllByRole('button', { name: /정답 처리/ }).map((b) => b.textContent)).toEqual(['정답 처리: ENDLESSRESEARCH', '정답 처리: OPTIMALSOLUTION']);
    await userEvent.click(screen.getByRole('button', { name: '정답 처리: ENDLESSRESEARCH' }));
    expect(calls('ophelia:private-opened')).toHaveLength(1);
  });

  it('2부 새 입력의 디버그 버튼: ‘뇌파 장치’ 강제 실행(낭독 중에도)·뇌파 코드·보안 파일 정답 처리 — 꺼져 있으면 없다', async () => {
    const { rerender, unmount } = start('eva', home('eva', 'p2-device', { focus: 'eva' }));
    await login();
    await userEvent.click(screen.getByText('Brainwave Device'));
    expect(screen.queryByRole('button', { name: '강제 실행' })).toBeNull();
    await msg('debug.set', { on: true });
    await userEvent.click(screen.getByRole('button', { name: '강제 실행' }));
    expect(calls('eva:device-button')).toHaveLength(1);
    state = home('eva', 'p2-code', { focus: 'eva', autoOpen: { folder: 'eva', doc: 'transmit', nonce: 40 } });
    rerender(game('eva'));
    expect(screen.queryByRole('button', { name: '강제 실행' })).toBeNull(); // 코드 단계에는 버튼이 꺼져 있다
    await userEvent.click(within(screen.getByTestId('transmit')).getByRole('button', { name: '정답 처리' }));
    expect(calls('eva:device-ok')).toHaveLength(1);
    unmount();
    start('main', home('main', 'p2-security-ready', { focus: 'main', panel: DEFAULT_PANEL }));
    await userEvent.click(screen.getByText('Really Really Top Secret'));
    await userEvent.click(screen.getByRole('button', { name: '정답 처리' }));
    expect(calls('main:security-ok')).toHaveLength(1);
    expect(calls('main:wrong')).toHaveLength(0);
  });

  it('연결되면 client:sync를 한 번 보낸다(서버가 debug.set을 다시 보내 준다)', () => {
    bridge = 'connected';
    try {
      const { rerender } = start('alex', home('alex', 'locked', { current: 'alex' }));
      rerender(game('alex'));
      expect(calls('client:sync')).toHaveLength(1);
    } finally {
      bridge = undefined;
    }
  });
});

describe('연출 진입점·입력창 닫힘 알림', () => {
  it('1부 승인 폴더 완료: "Sending approval code…" → "Transfer complete" 오버레이가 끝난 뒤 완료 트리거를 보낸다', () => {
    vi.useFakeTimers();
    trigger.mockClear();
    state = home('lily', 'open', { current: 'lily', autoOpen: { folder: 'lily', nonce: 30 } });
    render(<GameApp room="lily" bootMs={0} />);
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    for (const title of ['Old Memories', 'Last Record']) {
      fireEvent.click(screen.getByText(title));
      act(() => vi.advanceTimersByTime(TEXT_READ_MS)); // 오래된 기억: 열어 둔 시간으로 읽음
      fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    }
    expect(screen.queryByTestId('approval-transmit')).toBeNull(); // 마지막 기록은 음성이 끝나야 읽음
    act(() => void handlers['audio.viz']({ playing: false, doc: 'last-record' }));
    expect(screen.getByTestId('approval-transmit')).toHaveAttribute('data-phase', 'sending');
    expect(screen.getByTestId('approval-transmit-text')).toHaveTextContent('Sending approval code…');
    expect(calls('lily:p1-done')).toHaveLength(0);
    act(() => vi.advanceTimersByTime(FX_MS.approvalSend));
    expect(screen.getByTestId('approval-transmit-text')).toHaveTextContent('Transfer complete');
    expect(calls('lily:p1-done')).toHaveLength(0);
    act(() => vi.advanceTimersByTime(APPROVAL_TRANSMIT_MS - FX_MS.approvalSend));
    expect(calls('lily:p1-done')).toHaveLength(1);
    expect(screen.queryByTestId('approval-transmit')).toBeNull();
    expect(screen.queryByText(/approval-sent|연출 미구현|연출:/)).toBeNull();
  });

  it('fx attention: 짚은 바탕화면 항목이 맥동하고, 열면 풀린다. target이 input이면 열린 문서의 입력칸', async () => {
    start('alex', home('alex', 'p2-locked', { focus: 'alex' }));
    await login();
    await msg('fx', { name: 'attention', params: { target: 'comm' } });
    expect(screen.getByTestId('game-root')).toHaveAttribute('data-attention', 'comm');
    expect(document.querySelector('[data-doc-id="comm"]')).toHaveClass('is-attention');
    await userEvent.click(screen.getByText('Comm Log'));
    expect(screen.getByTestId('game-root')).not.toHaveAttribute('data-attention');
    await msg('fx', { name: 'attention', params: { target: 'input' } });
    expect(document.querySelector('[data-restore-lock="true"]')).toHaveClass('is-attention');
    await msg('fx', { name: 'attention', params: { target: null } });
    expect(document.querySelector('[data-restore-lock="true"]')).not.toHaveClass('is-attention');
    await msg('fx', { name: 'attention', params: { target: 'comm' } });
    await msg('ui.reset', {});
    expect(screen.getByTestId('game-root')).not.toHaveAttribute('data-attention');
  });

  it('2부 차례인 방에서 입력칸이 있는 창을 풀지 않고 닫으면 <room>:input-closed(1초에 한 번), 1부에는 보내지 않는다', async () => {
    const { unmount } = start('alex', home('alex', 'p2-locked', { focus: 'alex' }));
    await login();
    await userEvent.click(screen.getByText('Comm Log'));
    await userEvent.click(document.querySelector('[data-restore-lock="true"]') as HTMLElement);
    // 잠금 줄의 암호 입력창을 풀지 않고 닫는다.
    await userEvent.click(within(screen.getByTestId('password-form').closest('[role="dialog"]') as HTMLElement).getByRole('button', { name: 'Close' }));
    expect(screen.queryByTestId('password-form')).toBeNull();
    unmount();
    expect(calls('alex:input-closed')).toHaveLength(1);
    // 닫고 바로 다시 닫아도 1초 안에는 한 번만.
    start('alex', home('alex', 'p2-locked', { focus: 'alex' }));
    await login();
    await userEvent.click(screen.getByText('Comm Log'));
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    await userEvent.click(screen.getByText('Comm Log'));
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(calls('alex:input-closed')).toHaveLength(1);
    cleanup();
    // 1부 승인 코드는 로그인 화면의 칸이라 닫는 창이 없다(알릴 일도 없다).
    start('alex', home('alex', 'locked', { current: 'alex' }));
    await login();
    expect(screen.getByTestId('password-form')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
    expect(calls('alex:input-closed')).toHaveLength(0);
  });

  it('comm-restore: 잠금 줄 깜박임 → 복구 문구 → 글리치 뒤 ack(COMM_RESTORE_MS)', async () => {
    start('alex', home('alex', 'p2-locked', { focus: 'alex' }));
    await login();
    vi.useFakeTimers();
    let acked = false;
    act(() => {
      void (handlers.fx({ name: 'comm-restore', params: {} }) as Promise<void>).then(() => (acked = true));
    });
    const line = document.querySelector('[data-paragraph="c1-19"]')!; // 통신 기록이 닫혀 있으면 먼저 연다
    expect(line).toHaveAttribute('data-restoring', 'true');
    expect(line).toHaveTextContent('[Restoring the erased record]');
    expect(screen.queryByText(/연출:/)).toBeNull();
    await act(async () => vi.advanceTimersByTime(FX_MS.commBlink + FX_MS.commRestoreText));
    expect(acked).toBe(false);
    expect(screen.getByTestId('fx-glitch')).toBeInTheDocument();
    await act(async () => vi.advanceTimersByTime(COMM_RESTORE_MS));
    expect(acked).toBe(true);
    expect(document.querySelector('[data-restoring="true"]')).toBeNull();
  });
});

describe('window.pe 복구 API', () => {
  it('snapshot 모양(JSON)과 unlockUi·solve·setDebug·trigger, 언마운트하면 사라진다', async () => {
    const { unmount } = start('alex', home('alex', 'locked', { current: 'alex' }));
    const pe = window.pe!;
    expect(Object.keys(pe.help())).toEqual(expect.arrayContaining(['snapshot()', 'unlockUi()', 'ackFx()', 'solve(target?)']));
    const snap = pe.snapshot();
    expect(snap).toEqual({
      room: 'alex',
      state: { name: 'home', payload: { room: 'alex', stage: 'locked', current: 'alex' } },
      stage: 'locked',
      focus: null,
      focused: false,
      part2: false,
      power: 'on',
      loggedIn: false,
      loginMode: 'password',
      showHome: false,
      busy: false,
      doc: null,
      password: null,
      transmitOpen: false,
      deviceFile: false,
      messages: [],
      read: [],
      debug: false,
      lever: { attached: false, armed: false, pos: 'mid' },
      renamed: false,
      heartbeat: 'off',
      transmitStep: null,
      loveStep: null,
      inputLocked: false,
      attention: null,
      toast: null,
      pending: [],
      pendingTimed: 0,
      veaHold: false,
      namePrompt: 'ready',
      safeModeFx: false,
      readOnly: false,
      voice: {},
    });
    expect(JSON.parse(JSON.stringify(snap))).toEqual(snap);
    // 대사 잠금이 풀리지 않았을 때
    await msg('ui.lock', { locked: true });
    expect(pe.snapshot()).toMatchObject({ busy: true });
    let result!: ReturnType<typeof pe.unlockUi>;
    act(() => { result = pe.unlockUi(); });
    expect(result).toMatchObject({ ok: true, busy: false });
    expect(screen.queryByTestId('busy-overlay')).toBeNull();
    // 로그인 암호를 정답 처리(디버그 버튼과 같은 경로)
    act(() => { result = pe.solve(); });
    expect(result).toMatchObject({ ok: true, read: ['code:alex'] });
    expect(calls('alex:approved')).toHaveLength(1);
    act(() => { result = pe.solve('cube'); });
    expect(result).toMatchObject({ ok: false });
    act(() => { result = pe.setDebug(true); });
    expect(result).toMatchObject({ ok: true, debug: true });
    expect(screen.getByTestId('debug-badge')).toBeInTheDocument();
    act(() => void pe.trigger('test:event', { n: 1 }));
    expect(trigger).toHaveBeenLastCalledWith('test:event', { n: 1 });
    unmount();
    expect(window.pe).toBeUndefined();
  });

  it('ackFx는 멈춘 연출 대기를 풀고, resetUi·closeDialogs·openDoc·lever가 화면을 고친다', async () => {
    vi.useFakeTimers();
    const { rerender } = start('alex', home('alex', 'open', { autoOpen: { folder: 'alex', nonce: 1 } }));
    const pe = window.pe!;
    let result!: ReturnType<typeof pe.snapshot>;
    act(() => { result = pe.setLogin(true); });
    expect(result).toMatchObject({ ok: true, loggedIn: true, showHome: true });
    let acked = 0;
    act(() => {
      void (handlers.fx({ name: 'some-unknown-fx', params: {} }) as Promise<void>).then(() => acked++);
      void (handlers.fx({ name: 'doc-reveal', params: { doc: 'comm' } }) as Promise<void>).then(() => acked++);
    });
    expect(pe.snapshot()).toMatchObject({ pending: ['reveal'], pendingTimed: 1 });
    await act(async () => { result = pe.ackFx(); });
    expect(acked).toBe(2);
    expect(result).toMatchObject({ ok: true, pending: [], pendingTimed: 0 });
    act(() => { result = pe.openDoc('comm'); });
    expect(result).toMatchObject({ ok: true, doc: 'comm' });
    act(() => { result = pe.openDoc('no-such-doc'); });
    expect(result).toMatchObject({ ok: false, doc: 'comm' });
    act(() => { result = pe.closeDialogs(); });
    expect(result).toMatchObject({ ok: true, doc: null });
    act(() => { result = pe.markRead('code:test'); });
    expect(result).toMatchObject({ read: ['code:test'] });
    act(() => { result = pe.resetUi(); });
    expect(result).toMatchObject({ ok: true, loggedIn: false, read: [] });
    // 새 흐름: 에바 ‘뇌파 장치’ 버튼·코드, 메인 보안 파일
    state = home('eva', 'p2-button', { focus: 'eva' });
    rerender(game('eva'));
    act(() => { result = pe.setLogin(true); });
    act(() => { result = pe.solve(); });
    expect(result).toMatchObject({ ok: true });
    expect(calls('eva:device-button')).toHaveLength(1);
    state = home('eva', 'p2-code', { focus: 'eva', autoOpen: { folder: 'eva', doc: 'transmit', nonce: 3 } });
    rerender(game('eva'));
    expect(pe.snapshot()).toMatchObject({ transmitOpen: true, deviceFile: true, transmitStep: 'code' });
    act(() => { result = pe.solve(); });
    expect(calls('eva:device-ok')).toHaveLength(1);
    state = home('main', 'p2-security-ready', { focus: 'main', panel: DEFAULT_PANEL });
    rerender(game('main'));
    act(() => { result = pe.solve('security'); });
    expect(result).toMatchObject({ ok: true, read: expect.arrayContaining(['code:security']) });
    expect(calls('main:security-ok')).toHaveLength(1);
    state = { name: 'main.lever', stateId: 's', payload: { armed: true, stage: 'final', attached: true } };
    rerender(game('main'));
    act(() => { result = pe.lever('down'); });
    expect(result).toMatchObject({ ok: true, lever: { attached: true, armed: true, pos: 'mid' } }); // 위치는 서버 state가 바꾼다
    expect(calls('lever:down')).toHaveLength(1);
    state = { name: 'main.lever', stateId: 's', payload: { armed: true, stage: 'final', attached: true, pos: 'down' } };
    rerender(game('main'));
    expect(pe.snapshot()).toMatchObject({ lever: { pos: 'down' } });
    act(() => { result = pe.lever('mid'); });
    expect(result).toMatchObject({ ok: true });
    expect(calls('lever:mid')).toHaveLength(1);
    act(() => { result = pe.setPower('off'); });
    expect(result).toMatchObject({ power: 'off' });
  });
});

/**
 * 대사를 빠르게 건너뛰거나 메시지가 유실돼도 필독 완료(doneTrigger)가 막히지 않는다(2026-11-10 플레이테스트 "릴리에서 진행이 멈춤").
 * burst = 서버 메시지 여러 개가 다시 그리기 전에 한꺼번에 도착(대사를 건너뛰면 ui.lock·audio.viz가 몇 ms 안에 연달아 온다).
 */
describe('빠르게 건너뛴 대사·유실된 메시지 — 필독 완료', () => {
  const burst = (list: [string, Record<string, unknown>][]) => act(async () => { for (const [n, p] of list) void handlers[n](p); });
  const playBurst = (doc: string, opts: { lockOff?: boolean; vizOff?: boolean; section?: string } = {}) => {
    const { lockOff = true, vizOff = true, section } = opts;
    const list: [string, Record<string, unknown>][] = [['ui.lock', { locked: true }], ['audio.viz', { playing: true, doc, section: section ?? '' }]];
    if (!section) list.push(['fx', { name: 'read-highlight', params: { doc, paragraph: doc === 'last-record' ? 'lr-1' : doc === 'memo' ? 'em-1' : 'c1-1' } }]);
    if (lockOff) list.push(['ui.lock', { locked: false }]);
    if (vizOff) list.push(['audio.viz', { playing: false, doc, section: section ?? '' }]);
    return burst(list);
  };
  const lilyOpen = () => start('lily', home('lily', 'open', { current: 'lily', autoOpen: { folder: 'lily', nonce: 30 } }));

  it('릴리: 오래된 기억 → 마지막 기록을 건너뛰어도(잠금·재생·해제·off가 한꺼번에) lily:p1-done', async () => {
    lilyOpen();
    await login();
    await readDoc('Old Memories');
    await userEvent.click(screen.getByText('Last Record'));
    expect(calls('lily:play-last-record')).toHaveLength(1);
    await playBurst('last-record');
    expect(calls('lily:p1-done')).toHaveLength(1);
    expect(screen.queryByTestId('busy-overlay')).toBeNull();
  });

  it('릴리: 마지막 기록 먼저 — audio.viz off가 오지 않아도 잠금 해제로 읽음, 그 뒤 오래된 기억을 읽으면 lily:p1-done', async () => {
    lilyOpen();
    await login();
    await userEvent.click(screen.getByText('Last Record'));
    await playBurst('last-record', { vizOff: false });
    expect(snapshot().voice).toEqual({ 'last-record': 'done' });
    expect(snapshot().read).toContain('last-record');
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(calls('lily:p1-done')).toHaveLength(0);
    await readDoc('Old Memories');
    expect(calls('lily:p1-done')).toHaveLength(1);
  });

  it('릴리: 잠금 해제·off가 모두 유실되면 잠금 감시가 덮개를 걷고 음성을 끝난 것으로 본다', async () => {
    vi.useFakeTimers();
    lilyOpen();
    act(() => { screen.getByRole('button', { name: 'Log in' }).click(); });
    act(() => { fireEvent.click(screen.getByText('Old Memories')); });
    act(() => vi.advanceTimersByTime(TEXT_READ_MS));
    act(() => { fireEvent.click(screen.getByRole('button', { name: 'Close' })); });
    act(() => { fireEvent.click(screen.getByText('Last Record')); });
    act(() => { void handlers['ui.lock']({ locked: true }); void handlers['audio.viz']({ playing: true, doc: 'last-record', section: '' }); });
    expect(screen.getByTestId('busy-overlay')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(BUSY_WATCHDOG_MS - 1000));
    expect(screen.getByTestId('busy-overlay')).toBeInTheDocument(); // 긴 대사는 기다린다
    act(() => vi.advanceTimersByTime(1500));
    expect(screen.queryByTestId('busy-overlay')).toBeNull();
    expect(calls('lily:p1-done')).toHaveLength(1);
  });

  it('잠금이 최대 길이(ms)를 실어 오면 잠금 해제가 유실돼도 그 시간 뒤 덮개를 걷는다(연출이 오면 같은 길이로 다시 잰다)', () => {
    vi.useFakeTimers();
    lilyOpen();
    act(() => { void handlers['ui.lock']({ locked: true, ms: 20000 }); });
    act(() => vi.advanceTimersByTime(10000));
    act(() => { void handlers['fx']({ name: 'glitch', params: {} }); });
    act(() => vi.advanceTimersByTime(19000));
    expect(screen.getByTestId('busy-overlay')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1500));
    expect(screen.queryByTestId('busy-overlay')).toBeNull();
  });

  it('잠금 기한: ui.lock {ms:3000}은 정확히 3000ms 뒤에 덮개를 걷는다(그 직전에는 남아 있다)', () => {
    vi.useFakeTimers();
    lilyOpen();
    act(() => { void handlers['ui.lock']({ locked: true, ms: 3000 }); });
    act(() => vi.advanceTimersByTime(2999));
    expect(screen.getByTestId('busy-overlay')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByTestId('busy-overlay')).toBeNull();
  });

  it('릴리: 재생 트리거가 유실되면(재생이 시작되지 않음) 다시 열 때 다시 보내고, 시작된 음성은 다시 보내지 않는다', async () => {
    lilyOpen();
    await login();
    await userEvent.click(screen.getByText('Last Record'));
    expect(snapshot().voice).toEqual({ 'last-record': 'sent' });
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(snapshot().read).not.toContain('last-record'); // 재생이 시작되지 않았으면 닫아도 읽음이 아니다
    await userEvent.click(screen.getByText('Last Record'));
    expect(calls('lily:play-last-record')).toHaveLength(1); // 곧바로 다시 열면 아직 기다린다
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    const now = Date.now();
    const spy = vi.spyOn(Date, 'now').mockReturnValue(now + 5000);
    await userEvent.click(screen.getByText('Last Record'));
    expect(calls('lily:play-last-record')).toHaveLength(2); // 트리거 유실 → 다시
    spy.mockRestore();
    await msg('audio.viz', { playing: true, doc: 'last-record' });
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(snapshot().read).not.toContain('last-record'); // 재생 중에 닫으면 아직 읽음이 아니다
    await msg('audio.viz', { playing: false, doc: 'last-record' });
    await readDoc('Old Memories');
    expect(calls('lily:p1-done')).toHaveLength(1);
    await userEvent.click(screen.getByText('Last Record'));
    expect(calls('lily:play-last-record')).toHaveLength(2); // 끝난 음성은 다시 보내지 않는다
  });

  it('릴리: 재생이 시작된 뒤 off·잠금 해제 없이 닫혀도(재생 중 아님) 닫을 때 읽음', async () => {
    lilyOpen();
    await login();
    await userEvent.click(screen.getByText('Last Record'));
    // 재생 시작 → (빠르게 건너뜀) — 이 기기는 잠금 해제만 받고, playing 표시는 다른 문서 열림 등으로 이미 꺼졌다고 치자
    await msg('audio.viz', { playing: true, doc: 'last-record' });
    await act(async () => { window.pe!.unlockUi(); });
    expect(snapshot().read).not.toContain('last-record'); // pe.unlockUi는 읽음 처리를 하지 않는다
    await msg('audio.viz', { playing: false, doc: 'other' }); // 재생 표시가 꺼짐
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(snapshot().read).toContain('last-record');
    await readDoc('Old Memories');
    expect(calls('lily:p1-done')).toHaveLength(1);
  });

  it('알렉스·에바도 같다: 건너뛴 음성(off 유실)과 나머지 문서를 읽으면 완료 트리거', async () => {
    const { unmount } = start('alex', home('alex', 'open', { autoOpen: { folder: 'alex', nonce: 3 } }));
    await login();
    await userEvent.click(screen.getByText('Comm Log'));
    await playBurst('comm', { vizOff: false });
    expect(calls('alex:p1-done')).toHaveLength(0);
    await readDoc('Memo');
    expect(calls('alex:p1-done')).toHaveLength(1);
    unmount();
    start('eva', home('eva', 'open', { autoOpen: { folder: 'eva', nonce: 16 } }));
    await login();
    await userEvent.click(screen.getByText('Memo'));
    await playBurst('memo', { vizOff: false });
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    await readDoc('Project ESCAPE Design');
    expect(calls('eva:p1-done')).toHaveLength(0);
    await readDoc('An Interesting Thought');
    expect(calls('eva:p1-done')).toHaveLength(1);
  });

  it('에바 1부: 글 문서는 일찍 닫아도 읽음, 열어 둔 채 TEXT_READ_MS가 지나도 읽음(닫지 않아도 eva:p1-done), 대사 잠금 중에는 세지 않는다', () => {
    vi.useFakeTimers();
    start('eva', home('eva', 'open', { autoOpen: { folder: 'eva', nonce: 16 } }));
    const close = () => act(() => { fireEvent.click(screen.getByRole('button', { name: 'Close' })); });
    const open = (name: string) => act(() => { fireEvent.click(screen.getByText(name)); });
    const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
    const read = () => snapshot().read;
    act(() => { screen.getByRole('button', { name: 'Log in' }).click(); });
    open('Memo');
    act(() => { void handlers['ui.lock']({ locked: true }); void handlers['audio.viz']({ playing: true, doc: 'memo', section: '' }); void handlers['ui.lock']({ locked: false }); });
    close();
    open('Project ESCAPE Design');
    wait(100);
    expect(read()).not.toContain('design');
    close();
    expect(read()).toContain('design'); // 5초 전에 닫아도 읽음(본 것으로 친다)
    open('An Interesting Thought');
    act(() => { void handlers['ui.lock']({ locked: true }); });
    wait(TEXT_READ_MS + 100);
    expect(read()).not.toContain('memo2'); // 대사 중에는 세지 않는다
    act(() => { void handlers['ui.lock']({ locked: false }); });
    wait(TEXT_READ_MS - 100);
    expect(calls('eva:p1-done')).toHaveLength(0);
    wait(100);
    expect(calls('eva:p1-done')).toHaveLength(1); // 창이 열린 채 완료
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
    close();
    wait(TEXT_READ_MS);
    expect(calls('eva:p1-done')).toHaveLength(1);
  });

  it('오펠리아 1부(private): 비공개 기록 마지막 장에 닿으면 바인더를 연 채 승인 전송 → ophelia:p1-done, 닫아도 다시 보내지 않는다', () => {
    vi.useFakeTimers();
    trigger.mockClear();
    state = home('ophelia', 'private', { autoOpen: { folder: 'ophelia', doc: 'report', nonce: 6 } });
    render(<GameApp room="ophelia" bootMs={0} />);
    const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
    const pageUntilSync = (stop: () => boolean) => {
      for (let i = 0; i < 40 && !stop(); i++) {
        const next = screen.queryByRole<HTMLButtonElement>('button', { name: 'Next page' });
        if (!next || next.disabled) return;
        act(() => { fireEvent.click(next); });
        wait(2000);
      }
    };
    act(() => { screen.queryByRole('button', { name: 'Log in' })?.click(); });
    pageUntilSync(() => shownSections().includes('input')); // 공개 기록 끝
    act(() => { fireEvent.click(document.querySelector<HTMLButtonElement>('button[data-section="private"]')!); });
    wait(2000);
    expect(screen.queryByTestId('approval-transmit')).toBeNull();
    pageUntilSync(() => !shownSections().includes('private')); // 비공개 기록 끝
    expect(screen.queryByTestId('approval-transmit')).toBeNull(); // 넘기자마자 보내지 않는다 — 읽을 시간
    wait(TEXT_READ_MS);
    expect(screen.getByTestId('approval-transmit')).toBeInTheDocument(); // 바인더가 열린 채 전송 연출
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
    expect(calls('ophelia:p1-done')).toHaveLength(0);
    wait(APPROVAL_TRANSMIT_MS);
    expect(screen.getByTestId('approval-notice')).toHaveTextContent('Please read the files carefully before moving on.'); // 전송 완료 뒤 안내(지도는 뺐다)
    expect(screen.queryByTestId('ship-map')).toBeNull();
    expect(calls('ophelia:p1-done')).toHaveLength(0); // 안내를 보여 주는 동안은 아직 보내지 않는다
    wait(approvalTotalMs('noah') - APPROVAL_TRANSMIT_MS);
    expect(calls('ophelia:p1-done')).toHaveLength(1);
    act(() => { fireEvent.click(screen.getByRole('button', { name: 'Close' })); });
    wait(APPROVAL_TRANSMIT_MS);
    expect(calls('ophelia:p1-done')).toHaveLength(1);
  });

  it('오펠리아 숨겨진 기록(구역 음성): off 없이 잠금 해제만 와도 구역 읽음 → ophelia:hidden-done', async () => {
    start('ophelia', home('ophelia', 'hidden', { autoOpen: { folder: 'ophelia', doc: 'report', section: 'noah-hidden', nonce: 10 } }));
    await login();
    expect(calls('ophelia:play-hidden')).toHaveLength(1);
    await burst([['ui.lock', { locked: true }], ['audio.viz', { playing: true, doc: 'report', section: 'noah-hidden' }], ['ui.lock', { locked: false }]]);
    expect(calls('ophelia:hidden-done')).toHaveLength(1);
  });

  it('노아: 메모 재생 트리거가 유실되면 메모가 고정되지 않아 닫을 수 있고, 다시 열면 다시 보낸다', async () => {
    start('noah', home('noah', 'open', { autoOpen: { folder: 'noah', nonce: 8 } }));
    await login();
    await userEvent.click(screen.getByText('Memo'));
    expect(screen.getByRole('button', { name: 'Close' })).toBeEnabled();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    const spy = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 5000);
    await userEvent.click(screen.getByText('Memo'));
    spy.mockRestore();
    expect(calls('noah:play-memo')).toHaveLength(2);
    await playBurst('memo', { vizOff: false });
    expect(calls('noah:p1-done')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Close' })).toBeDisabled(); // 들은 뒤에는 추가 잠금까지 고정(서버의 추가 잠금이 오기 전에는 X가 꺼진 채 남는다)
  });

  it('에바 뇌파 전송: 대사를 건너뛰어 brainwave end가 빠져도 전송 단계를 지나면 "전송 중"에 멈추지 않는다', async () => {
    const { rerender } = start('eva', home('eva', 'p2-transmit', { focus: 'eva', autoOpen: { folder: 'eva', doc: 'transmit', nonce: 25 } }));
    await login();
    await msg('fx', { name: 'brainwave', params: { phase: 'start' } });
    expect(screen.getByTestId('transmit')).toHaveAttribute('data-step', 'running');
    state = home('eva', 'p2-done', { focus: 'lily' });
    rerender(game('eva'));
    expect(snapshot().transmitStep).toBe('done');
  });
});

describe('2부 조사가 끝난 방(읽기 전용)', () => {
  it('알렉스 2부: 복구 음성·비아 대사 뒤 p2-done(다음 방 차례)이 되어도 열린 통신 기록을 닫지 않는다', async () => {
    const { rerender } = start('alex', home('alex', 'p2-open', { focus: 'alex', quest: 'q', autoOpen: { folder: 'alex', doc: 'comm', nonce: 33 } }));
    await login();
    const into = vi.fn();
    Element.prototype.scrollIntoView = into;
    const body = () => document.querySelector('.mn-dialog__body');
    const box = body();
    expect(box).not.toBeNull();
    // 서버 순서(ev.alex.comm2-opened): 복구 음성 PLAY → ui.lock off·audio.viz off → SAY_ECHO(잠금·환청 glitch) → 잠금 해제 → GOTO p2-alex
    await msg('audio.viz', { playing: true, doc: 'comm' });
    await msg('fx', { name: 'read-highlight', params: { doc: 'comm', paragraph: 'c2-18' } });
    await msg('ui.lock', { locked: false });
    await msg('audio.viz', { playing: false, doc: 'comm' });
    await msg('ui.lock', { locked: true });
    await msg('fx', { name: 'glitch', params: {} });
    await msg('ui.lock', { locked: false });
    into.mockClear();
    state = home('alex', 'p2-done', { focus: 'ophelia', quest: '', autoOpen: null });
    rerender(game('alex'));
    expect(body()).not.toBeNull(); // 2026-11-14: 통신 기록이 그대로 남는다(11-13에는 닫았다)
  });
  it('오펠리아 2부: 비아가 공동 연구를 다 읽고 노아 차례(p2-joint-done)가 되어도 보고서를 닫지 않는다', async () => {
    const { rerender } = start('ophelia', home('ophelia', 'p2-joint', { focus: 'ophelia', autoOpen: { folder: 'ophelia', doc: 'report', nonce: 41 } }));
    await login();
    expect(document.querySelector('.report-book')).not.toBeNull();
    state = home('ophelia', 'p2-joint-done', { focus: 'noah', autoOpen: null });
    rerender(game('ophelia'));
    expect(document.querySelector('.report-book')).not.toBeNull(); // 2026-11-14: 보고서가 그대로 남는다
  });
  it('차례가 지나도 로그인이 풀리지 않고, 끝난 방은 바로 로그인해 다시 읽는다(트리거·입장·창 닫힘 알림 없음). 아직 차례가 아닌 방만 차례 아님', async () => {
    const { rerender, unmount } = start('alex', home('alex', 'p2-open', { focus: 'alex', autoOpen: { folder: 'alex', doc: 'comm', nonce: 12 } }));
    await login();
    expect(calls('alex:enter')).toHaveLength(1);
    expect(screenOf('home')).not.toBeNull();
    // 알렉스 완료 → 오펠리아 차례: 알렉스는 로그인된 채
    state = home('alex', 'p2-done', { focus: 'ophelia' });
    rerender(game('alex'));
    expect(screenOf('home')).not.toBeNull();
    expect(snapshot()).toMatchObject({ loggedIn: true, loginMode: 'direct', readOnly: true });
    unmount();
    trigger.mockClear();
    // 끝난 방에 나중에 들어온다(새로고침·처음 터치): 바로 로그인(WELCOME BACK), 입장 트리거 없음
    start('ophelia', home('ophelia', 'p2-joint-done', { focus: 'noah' }));
    expect(screenOf('login')).toHaveAttribute('data-mode', 'direct');
    await login();
    expect(screenOf('home')).not.toBeNull();
    await userEvent.click(screen.getByText('Xeon Research Report'));
    expect(screen.getByRole('dialog', { name: 'Xeon Research Report' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(trigger).not.toHaveBeenCalled(); // enter·input-closed·not-turn·wrong 어느 것도
    // 아직 차례가 오지 않은 방은 그대로 차례 아님
    cleanup();
    start('eva', home('eva', 'p2', { focus: 'noah' }));
    expect(screenOf('login')).toHaveAttribute('data-mode', 'disabled');
    fireEvent.pointerDown(screen.getByTestId('login-account'));
    expect(calls('eva:not-turn')).toHaveLength(1);
  });
});

describe('연출 개정(2026-11-10 플레이테스트)', () => {
  it('orange-v: V가 다 나타나면 ack하고 V는 남아 있다가 orange-v-clear(또는 화면 전환)에 걷힌다', async () => {
    vi.useFakeTimers();
    const { rerender } = start('main', { name: 'main.lever', stateId: 's', payload: { armed: false, stage: 'disabled', attached: true } });
    let acked = false;
    act(() => { void (handlers.fx({ name: 'orange-v', params: {} }) as Promise<void>).then(() => { acked = true; }); });
    expect(screen.getByTestId('fx-vea')).toHaveAttribute('data-phase', 'appear');
    await act(async () => { vi.advanceTimersByTime(FX_MS.veaAppear + 10); });
    expect(acked).toBe(true);
    expect(screen.getByTestId('fx-vea-hold')).toHaveAttribute('data-phase', 'hold'); // 대사 내내 남는다
    expect(snapshot().veaHold).toBe(true);
    // 다 나타나고 조금 뒤 V 둘레에 비아 상징 물결
    expect(screen.queryByTestId('fx-vea-intro')).toBeNull();
    act(() => vi.advanceTimersByTime(FX_MS.veaWaveDelay + 10));
    expect(screen.getByTestId('fx-vea-intro').querySelector('[data-testid="vea-badge"]')).not.toBeNull();
    // "줄여서 V.E.A." 줄: 음원의 V에서 VEA로 벌어지고 "그냥…"에서 접힌다
    subtitle = { html: '<span class="sp sp-vea">안녕! 나는 Virtual Entity AI. 줄여서 V.E.A. 그냥 비아라고 불러.</span>', css: '' };
    rerender(game('main'));
    act(() => vi.advanceTimersByTime(VEA_SPELL_MS.v + 10));
    expect(screen.getByTestId('fx-vea-intro-v')).toHaveAttribute('data-spread', 'true');
    expect(screen.getByTestId('fx-vea-intro')).toHaveAttribute('data-spread', 'true'); // 벌어지는 동안 물결·원은 걷힌다(CSS)
    act(() => vi.advanceTimersByTime(VEA_SPELL_MS.fold - VEA_SPELL_MS.v));
    expect(screen.getByTestId('fx-vea-intro-v')).toHaveAttribute('data-spread', 'false');
    subtitle = undefined;
    act(() => void handlers.fx({ name: 'vea-name', params: {} }));
    expect(screen.getByTestId('fx-vea-intro').querySelector('.fx-vea-intro__name')).toBeNull(); // 한글 이름은 띄우지 않는다
    act(() => vi.advanceTimersByTime(30000));
    expect(screen.getByTestId('fx-vea-hold')).toBeInTheDocument();
    act(() => void handlers.fx({ name: 'orange-v-clear', params: {} }));
    expect(screen.getByTestId('fx-vea-hold')).toHaveAttribute('data-phase', 'leaving');
    expect(screen.queryByTestId('fx-vea-intro')).toBeNull();
    act(() => vi.advanceTimersByTime(FX_MS.veaLeave + 10));
    expect(screen.queryByTestId('fx-vea-hold')).toBeNull();
    // clear를 놓쳐도 2부 state(home)로 바뀌면 걷힌다
    act(() => { void handlers.fx({ name: 'orange-v', params: {} }); });
    act(() => vi.advanceTimersByTime(FX_MS.veaAppear + 10));
    expect(screen.getByTestId('fx-vea-hold')).toBeInTheDocument();
    state = home('main', 'p2', { focus: 'alex', panel: DEFAULT_PANEL });
    rerender(game('main'));
    act(() => vi.advanceTimersByTime(FX_MS.veaLeave + 10));
    expect(screen.queryByTestId('fx-vea-hold')).toBeNull();
  });

  it('경고 → 안전 모드: 본인 확인에서 링으로 넘어오면 전환 겹침이 첫 렌더부터 덮고, 링의 진입 연출은 화면이 열린 뒤 감긴다', () => {
    vi.useFakeTimers();
    trigger.mockClear();
    state = { name: 'main.verify', stateId: 's', payload: { person: 'lily' } };
    const { rerender } = render(<GameApp room="main" bootMs={0} />);
    state = home('main', 'safemode', { panel: DEFAULT_PANEL });
    rerender(<GameApp room="main" bootMs={0} />);
    expect(screen.getByTestId('safemode-transition')).toBeInTheDocument();
    expect(screen.getByTestId('safemode-transition')).toHaveTextContent(/ACCESS DENIED.*Identity check failed/); // 경고판이 접히며 시작한다
    expect(screenOf('safemode-ring')).toHaveAttribute('data-intro', 'true');
    act(() => vi.advanceTimersByTime(FX_MS.safeModeTypeAt + 9 * FX_MS.safeModeTypeStep));
    expect(document.querySelector('.fx-safemode__title')?.textContent?.replace(/\s/g, ' ')).toBe('SAFE MODE'); // 한 글자씩 찍힌다
    expect(screenOf('safemode-ring')?.getAttribute('style')).toContain(`--mm-intro-offset: ${FX_MS.safeModeOpenAt}ms`);
    expect(screen.queryByTestId('ring-quest')).toBeNull();
    act(() => vi.advanceTimersByTime(FX_MS.safeModeTransition + 10));
    expect(screen.queryByTestId('safemode-transition')).toBeNull();
  });

  it('대기·꺼짐 전환: 켜진 화면이 로고 대기·꺼짐으로 바뀌면 앞 화면의 사본이 접혀 사라진다(꺼진 화면에서는 없다)', () => {
    vi.useFakeTimers();
    state = home('alex', 'done');
    const { rerender } = render(<GameApp room="alex" bootMs={0} />);
    state = { name: 'idle', stateId: 's', payload: { variant: 'logo' } };
    rerender(<GameApp room="alex" bootMs={0} />);
    expect(screen.getByTestId('power-transition')).toHaveAttribute('data-to', 'logo');
    expect(screen.getByTestId('power-transition').querySelector('[data-testid]')).toBeNull(); // 사본에는 testid가 없다
    expect(document.querySelector('[data-screen="power"][data-variant="logo"]')).not.toBeNull();
    act(() => vi.advanceTimersByTime(FX_MS.idleLogo + 10));
    expect(screen.queryByTestId('power-transition')).toBeNull();
    state = { name: 'idle', stateId: 's', payload: { variant: 'off' } };
    rerender(<GameApp room="alex" bootMs={0} />);
    expect(screen.getByTestId('power-transition')).toHaveAttribute('data-to', 'off');
    act(() => vi.advanceTimersByTime(FX_MS.idleOff + 10));
    expect(screen.queryByTestId('power-transition')).toBeNull();
    // 꺼진 화면 → 다시 꺼짐/로고: 전환 없음
    state = { name: 'idle', stateId: 's', payload: { variant: 'blackout' } };
    rerender(<GameApp room="alex" bootMs={0} />);
    expect(screen.queryByTestId('power-transition')).toBeNull();
  });

  it('ALONE·LOVE 입력 버튼: ALONE은 버튼으로도 제출, LOVE는 버튼이 미리 채운 ALONE을 제출(한 번)하고 입력 차단이면 꺼진다', async () => {
    const { rerender } = start('main', { name: 'main.alone', stateId: 's', payload: { mode: 'alone', stage: 'start' } });
    const letters = screen.getAllByRole('textbox');
    for (const [i, ch] of [...'ALONX'].entries()) await userEvent.type(letters[i], ch);
    await userEvent.click(screen.getByRole('button', { name: 'Enter' }));
    expect(calls('main:alone-wrong-tr')).toHaveLength(1);
    expect(screen.getByTestId('alone-wrong')).toHaveTextContent('Incorrect.');
    const again = screen.getAllByRole('textbox');
    for (const [i, ch] of [...'ALONE'].entries()) await userEvent.type(again[i], ch);
    await userEvent.click(screen.getByRole('button', { name: 'Enter' }));
    expect(calls('main:alone-ok')).toHaveLength(1);
    state = { name: 'main.alone', stateId: 's', payload: { mode: 'love', stage: 'start' } };
    rerender(game('main'));
    await userEvent.click(screen.getByRole('button', { name: 'Enter' }));
    await userEvent.click(screen.getByRole('button', { name: 'Enter' }));
    expect(calls('main:alone-wrong')).toHaveLength(1);
    await msg('fx', { name: 'lock-input', params: {} });
    expect(screen.getByRole('button', { name: 'Enter' })).toBeDisabled();
  });
});

describe('roomFromSearch', () => {
  it('room 쿼리를 읽는다(릴리의 컴퓨터 lily 포함)', () => {
    expect(roomFromSearch('?room=eva')).toBe('eva');
    expect(roomFromSearch('?room=lily')).toBe('lily');
    expect(roomFromSearch('?room=phone')).toBeNull();
    expect(roomFromSearch('')).toBeNull();
  });
});
