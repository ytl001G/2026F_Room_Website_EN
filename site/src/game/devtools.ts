import { flushSync } from 'react-dom';

/**
 * `window.pe` — 기기가 꼬였을 때 들여다보고 고치는 복구 API(운영 빌드에도 들어간다).
 * RoomKit `rk device eval`로 부른다:
 *
 *   rk device eval main --session <id> --script 'return window.pe.snapshot()' --json
 *   rk device eval alex --session <id> --script 'return window.pe.unlockUi()' --focus --screenshot after.png --json
 *
 * - 반환값은 전부 JSON으로 직렬화된다. 바꾸는 메서드는 바꾼 뒤의 `snapshot()`에 `ok`를 붙여 돌려준다(`ok:false` = 지금 상태에서는 할 수 없었다).
 * - 여기서 바꾸는 것은 이 기기의 화면 상태뿐이다. 게임 진행(state·vars)은 서버가 쥐고 있으므로, 진행을 옮기려면
 *   `pe.trigger()`·`pe.solve()`로 서버에 트리거를 보내거나 `rk session trigger|skip`을 쓴다.
 * - GameApp이 매 렌더마다 `ref.current`를 새 핸들러로 갈아 끼우고, 마운트할 때 한 번 `installPe(ref)`를 부른다.
 */

/** `pe.snapshot()` — 이 기기 화면의 현재 상태. */
export interface PeSnapshot {
  room: string;
  /** 서버 state(이름과 페이로드 그대로). */
  state: { name: string; payload: Record<string, unknown> };
  /** home.stage(홈이 아니면 ''). */
  stage: string;
  /** home.focus(2부 조사 차례인 방). */
  focus: string | null;
  focused: boolean;
  part2: boolean;
  power: 'off' | 'booting' | 'on';
  loggedIn: boolean;
  loginMode: string;
  /** 바탕화면이 보이는가. */
  showHome: boolean;
  /** 대사 잠금(ui.lock). */
  busy: boolean;
  /** 열린 문서 id. */
  doc: string | null;
  /** 열린 암호 입력창의 codeId(`code:<id>`). */
  password: string | null;
  /** 에바 ‘뇌파 장치’(파일·뇌파 전송 화면)가 열려 있는가. */
  transmitOpen: boolean;
  /** 에바 2부 ‘뇌파 장치’ 파일(BrainDeviceFile)이 그려져 있는가. */
  deviceFile: boolean;
  /** 쌓인 시스템 메시지(맨 앞이 떠 있는 것). */
  messages: { variant: string; title: string; text: string; ack: string; room: string }[];
  /** 읽은 문서·끝낸 인터랙션(`code:<id>`). */
  read: string[];
  debug: boolean;
  lever: { attached: boolean; armed: boolean; pos: 'up' | 'mid' | 'down' };
  renamed: boolean;
  heartbeat: string;
  /** 뇌파 전송 화면 단계(code·ready·running·done). 그 화면이 없는 stage면 null. */
  transmitStep: string | null;
  loveStep: string | null;
  inputLocked: boolean;
  attention: string | null;
  toast: string | null;
  /** 서버가 ack를 기다리는 중인 연출(reading·vea·reveal·ring·love·shutdown·montage) + 클라이언트 연출(approval). */
  pending: string[];
  /** 시간으로 끝나는 awaited 연출(자리 표시·comm-restore·flatline) 개수. */
  pendingTimed: number;
  /** fx orange-v 뒤 화면에 남아 있는 주황 V(orange-v-clear·2부 state까지). */
  veaHold: boolean;
  /** 프롤로그 이름 칸: wait(이름 안내 대사를 기다림)·speaking(대사 중)·ready(칸이 보인다). */
  namePrompt: 'wait' | 'speaking' | 'ready';
  /** 경고 → 안전 모드 전환 겹침이 떠 있는가(메인). */
  safeModeFx: boolean;
  /** 2부 조사가 끝난 방을 읽기 전용으로 둘러보는 중(차례가 아니다). */
  readOnly: boolean;
  /** 음성 문서(구역은 `<문서>#<구역>`)의 재생 상태: sent(트리거만 보냄)·playing(audio.viz on)·done(끝남 — 읽음). */
  voice: Record<string, 'sent' | 'playing' | 'done'>;
}

export type LeverAction = 'attached' | 'detached' | 'down' | 'up' | 'mid';
export type SolveTarget = 'password' | 'login' | 'restore' | 'report' | 'cube' | 'device' | 'transmit' | 'security' | 'name' | 'alone' | 'love' | 'verify';

/** GameApp이 채우는 핸들러(렌더마다 최신 클로저). boolean을 돌려주는 것은 "할 수 있었는가". */
export interface PeHandlers {
  snapshot(): PeSnapshot;
  setDebug(on: boolean | null): void;
  resetUi(): void;
  unlockUi(): void;
  closeDialogs(): void;
  ackFx(): void;
  clearFx(): void;
  openDoc(id: string): boolean;
  markRead(id: string): void;
  setLogin(on: boolean): void;
  setPower(power: 'on' | 'off'): void;
  lever(action: LeverAction): boolean;
  trigger(name: string, payload?: unknown): boolean;
  solve(target?: string): boolean;
}

export type PeResult = (PeSnapshot & { ok: boolean }) | { ok: false; error: string };

export interface PeApi {
  help(): Record<string, string>;
  snapshot(): PeSnapshot | { ok: false; error: string };
  setDebug(on?: boolean | null): PeResult;
  resetUi(): PeResult;
  unlockUi(): PeResult;
  closeDialogs(): PeResult;
  ackFx(): PeResult;
  clearFx(): PeResult;
  openDoc(id: string): PeResult;
  markRead(id: string): PeResult;
  setLogin(on?: boolean): PeResult;
  setPower(power: 'on' | 'off'): PeResult;
  lever(action: LeverAction): PeResult;
  trigger(name: string, payload?: unknown): PeResult;
  solve(target?: SolveTarget): PeResult;
}

declare global {
  interface Window {
    pe?: PeApi;
  }
}

const HELP: Record<string, string> = {
  'help()': '이 목록.',
  'snapshot()': '화면 상태(room·state·stage·focus·power·loggedIn·loginMode·showHome·busy·doc·password·transmitOpen·deviceFile·transmitStep·messages·read·debug·lever·attention·pending·veaHold·namePrompt·safeModeFx·readOnly·voice …).',
  'setDebug(on)': '이 기기만 디버그 모드 켜기/끄기(true|false). null이면 덮어쓰기를 풀고 URL·서버 값을 따른다. 전 기기는 서버 트리거 debug.on|debug.off.',
  'resetUi()': '로컬 UI를 전부 비운다(서버 ui.reset과 같다 — 로그인·열린 창·읽음·대기 중 연출). 서버 state는 그대로.',
  'unlockUi()': '대사 잠금(ui.lock)을 푼다 — 대사가 끝났는데 화면이 계속 잠겨 있을 때.',
  'closeDialogs()': '열린 문서·암호 입력창·시스템 메시지·‘뇌파 장치’ 화면을 닫는다(읽음 처리·트리거 없음 — 2부 입력창 닫힘 알림도 보내지 않는다).',
  'ackFx()': '서버가 기다리는 연출을 전부 끝낸 것으로 응답한다(멈춘 시퀀스를 이어 준다) + 연출 레이어를 지운다.',
  'clearFx()': '화면에 남은 연출(글리치·멈춤·플래시·암전·토스트·강조·심장박동·남아 있는 주황 V·대기/꺼짐 전환·안전 모드 전환)을 지운다. 연출 레이어의 연출(freeze·orange-v)은 끝난 것으로 응답되고, 그 밖의 대기는 그대로다(ackFx 참고).',
  'openDoc(id)': "바탕화면 문서를 연다('transmit'은 ‘뇌파 장치’ — 처음이면 openTrigger도 나간다. 잠긴 문서·실행 파일·아직 열 수 없는 파일은 ok:false).",
  'markRead(id)': "읽음으로 표시한다(문서 id 또는 'code:<id>'). 필수 항목이 다 차면 완료 트리거가 나간다.",
  'setLogin(on)': '로그인 상태를 바꾼다(바탕화면 ↔ 로그인 화면).',
  "setPower('on'|'off')": '전원 화면을 바꾼다(부팅 연출 없이).',
  "lever('attached'|'detached'|'down'|'up'|'mid')": '레버 트리거를 보낸다(실물 레버·디버그 버튼과 같다). 연결·위치 표시는 서버 state가 바꾼다.',
  'trigger(name, payload?)': '서버에 트리거를 그대로 보낸다.',
  'solve(target?)':
    "지금 걸린 입력을 정답 처리한다(디버그 버튼과 같은 경로). 인자 없음: 열린 암호창 → 로그인 암호 → 메인 보안 파일(p2-security-ready) → 뇌파 코드(p2-code) → " +
    "‘뇌파 장치’ 버튼(p2-button) → 잠금 줄 → 보고서 → 큐브 → 메인 화면 순으로 찾는다. " +
    "target: 'password' | 'login' | 'restore' | 'report' | 'cube' | 'device'(eva:device-button) | 'transmit'(eva:device-ok) | 'security'(main:security-ok) | 'name' | 'alone' | 'love' | 'verify'.",
};

const NOT_MOUNTED = { ok: false as const, error: '게임 화면이 떠 있지 않다(?room=… 페이지가 아니거나 아직 그려지지 않았다).' };

/**
 * `window.pe`를 설치한다. 돌려주는 함수는 제거(언마운트).
 * 바꾸는 메서드는 `flushSync`로 바로 다시 그린 뒤의 snapshot을 돌려준다(React 렌더 중에는 부르지 않는다 — eval·콘솔 전용).
 */
export function installPe(ref: { current: PeHandlers | null }): () => void {
  const snapshot = () => ref.current?.snapshot() ?? NOT_MOUNTED;
  const run = (fn: (h: PeHandlers) => boolean | void): PeResult => {
    const h = ref.current;
    if (!h) return NOT_MOUNTED;
    let ok = true;
    try {
      flushSync(() => {
        ok = fn(h) !== false;
      });
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : String(e) };
    }
    const after = ref.current?.snapshot();
    return after ? { ...after, ok } : NOT_MOUNTED;
  };
  const api: PeApi = {
    help: () => HELP,
    snapshot,
    setDebug: (on = true) => run((h) => h.setDebug(on === null ? null : Boolean(on))),
    resetUi: () => run((h) => h.resetUi()),
    unlockUi: () => run((h) => h.unlockUi()),
    closeDialogs: () => run((h) => h.closeDialogs()),
    ackFx: () => run((h) => h.ackFx()),
    clearFx: () => run((h) => h.clearFx()),
    openDoc: (id) => run((h) => h.openDoc(String(id))),
    markRead: (id) => run((h) => h.markRead(String(id))),
    setLogin: (on = true) => run((h) => h.setLogin(Boolean(on))),
    setPower: (power) => run((h) => (power === 'on' || power === 'off' ? h.setPower(power) : false)),
    lever: (action) => run((h) => h.lever(action)),
    trigger: (name, payload) => run((h) => h.trigger(String(name), payload)),
    solve: (target) => run((h) => h.solve(target)),
  };
  window.pe = api;
  return () => {
    if (window.pe === api) delete window.pe;
  };
}
