import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { DesktopChains } from '../components/ui/DesktopChains';
import { docIcon, type FileItem } from '../components/screens/HomeScreen';
import { MainDatabaseScreen } from '../components/screens/MainDatabaseScreen';
import { useRoomKit, useRoomKitMessage, type JsonValue, type MessageHandler, type PlayerMessage } from '@roomkit/helper-react';
import { useJoinedSubtitle } from './joinedSubtitle';
import { setLocalDebug, setServerDebug, useDebug } from '../debug';
import { installPe, type PeHandlers, type PeSnapshot } from './devtools';
import {
  AloneScreen,
  ApprovalTransmitOverlay,
  approvalTotalMs,
  BOOT_MS,
  BootScreen,
  BrainDeviceFile,
  DocumentDialog,
  HomeScreen,
  IdentityCheckScreen,
  LeverScreen,
  LoginScreen,
  NameEntryScreen,
  PasswordDialog,
  PowerScreen,
  SafeModeRingScreen,
  ShipMapScreen,
  SignalScreen,
  ResultScreen,
  type SignalStep,
  SystemMessageDialog,
  TransmitScreen,
  VerifyScreen,
  FX_MS,
  FxProvider,
  LoginTransition,
  RenameMontage,
  ConfessionFilm,
  EndingSubtitle,
  EndCard,
  preloadFilmArt,
  SafeModeTransition,
  ScreenGhost,
  ShutdownOverlay,
  VeaIntro,
  VEA_SPELL_MS,
  VeaTurnNotice,
  useFxController,
  GlitchLoop,
  HeldFlash,
  HintCodeProvider,
  HintSeenProvider,
  ArkNoahContext,
  parseSeenCodes,
  type HintCodeState,
  type HeartbeatMode,
  type FilmCue,
  type RingFx,
  type BrainwavePhase,
  type PasswordResult,
  type PowerTransitionTo,
  type PowerVariant,
  type ReportInputResult,
  type TransmitStep,
} from '../components';
import { LeverRig } from '../components/ui/LeverRig';
import { COMM_RESTORE_LINE, isP2Done, isPart2, loginModeOf, reportAnswer, reportHintCode, reportRequiredSections, reportSection, reportTriggers, roomContent, type DocItem, type FolderContent, type Lock } from './content';
import {
  ANSWERS, T, VERIFY, approvalTurnTrigger, enterTrigger, inputClosedTrigger, matches, nameToPerson, nameTrigger, notTurnTrigger, projectIdBranch, projectIntroTrigger, projectWrongTrigger,
  touchTrigger, verifyFailedTrigger, ringTurnTrigger, wrongTrigger, sfxTrigger,
} from './triggers';
import { playSfx, setSfxRemote } from '../components/ui/sfx';
import { VeaChoice, type VeaChoiceKind } from '../components/screens/VeaChoice';
import { COLOR_BOXES, DEFAULT_PANEL, PERSON_COLOR, PERSON_NAME, roomPerson, type HomePayload, type Person, type Room } from './types';
import { VoiceRevealProvider, type VoiceCut } from './voiceReveal';
import { WATCH_RELEASE_MS, REVEAL_TIMEOUT_MS, FX_PLACEHOLDER_MS, LOVE_FX_TIMEOUT_MS, INPUT_CLOSED_THROTTLE_MS, VOICE_RESEND_MS, TEXT_READ_MS, BUSY_WATCHDOG_MS } from './defaults';
export { FX_PLACEHOLDER_MS, TEXT_READ_MS, BUSY_WATCHDOG_MS };

/** 이 사이트가 렌더하는 state·message 이름(운영 UI 목록용; 전달 필터는 아님). main.verify는 `{person}`을 받는다. */
export const GAME_STATES = ['idle', 'home', 'main.name', 'main.verify', 'main.project-id', 'main.alone', 'main.lever', 'main.signal', 'main.result'];
export const GAME_MESSAGES = ['sys.message', 'fx', 'ui.lock', 'ui.reset', 'audio.viz', 'debug.set', 'lever.buttons', 'hint.seen'];

interface SysMessage {
  id: number;
  variant: 'info' | 'error';
  title: string;
  text: string;
  /** 확인 버튼이 보낼 트리거(화면 전환은 서버가 이 ack 이벤트에서 한다). */
  ack: string;
  /** 다음에 갈 방(서버 `sys.message.room`). */
  room: Person | '';
  /** 바탕화면 항목을 눌렀을 때의 안내("아직 아니야." 등): 머리글·아이콘 없이 문구만. */
  bare?: boolean;
  /** 메인 컴퓨터 "아직 아니야.": 흰색 치지직거림과 함께 뜨고, 확인 버튼 없이 이 시간(ms)이 지나면 저절로 꺼진다. */
  auto?: number;
}
/** 메인 컴퓨터 "아직 아니야." 알림이 떠 있는 시간(ms)과 흰색 치지직거림 길이(ms). */
const NOT_YET_MS = 2200;
const NOT_YET_GLITCH_MS = 700;
/** 메인 링 이름표 안내(차례 안내·"현재 순서가 아닙니다.")가 떠 있는 시간(ms). */
const RING_NOTICE_MS = 2500;
const isPerson = (v: unknown): v is Person => typeof v === 'string' && v in PERSON_NAME;
interface PasswordRequest {
  lock: Lock;
  /** 정답 시 read에 기록할 id(`code:<id>`). */
  codeId: string;
  title: string;
}
/** 서버 fx `doc-reveal`의 대상: 문서(와 기록집 구역 — `'input'`은 보고서의 암호 칸 장 — 또는 스크롤할 줄) 또는 메인 화면(`main.<screen>` state). */
interface RevealTarget {
  doc?: string;
  section?: string;
  paragraph?: string;
  screen?: string;
}
/** 지금 그려진 것(doc-reveal 판정): 문서(‘뇌파 장치’·암호 입력창 포함)·보고서에서 보이는 구역·마지막으로 스크롤한 줄·state 이름. */
interface Shown {
  docId: string | null;
  stateName: string;
  sectionId: string | null;
  paragraph: string | null;
}
type Power = 'off' | 'booting' | 'on';
const str = (v: unknown) => (v === null || v === undefined ? undefined : String(v));
/** 환청 지직거림 색: 화자(fx glitch params.who)의 자막 색. 모르면 색 없이(흰·붉은 기본). */
const echoColor = (who: unknown): string | undefined => (who === 'vea' ? 'var(--c-vea)' : typeof who === 'string' && who in PERSON_COLOR ? PERSON_COLOR[who as Person] : undefined);
/** 서버가 보간(`{{vars.x}}`)으로 채운 값은 문자열 'true'/'false'로 온다 — boolean과 문자열을 모두 받는다. */
const isTrue = (v: unknown) => v === true || v === 'true';
/** 홈·메인 전용 화면(전원이 켜져 있어야 하는 state). */
const isScreenState = (name: string) => name === 'home' || name.startsWith('main.');
/** A paged report must actually display the requested section (or the input sheet) before acknowledging it; a line reveal waits for the scroll. */
const isRevealed = (t: RevealTarget, shown: Shown) =>
  t.screen ? shown.stateName === `main.${t.screen}`
    : Boolean(t.doc) && shown.docId === t.doc && (!t.section || shown.sectionId === t.section) && (!t.paragraph || shown.paragraph === t.paragraph);
/** 알렉스 2부 fx comm-restore 전체 길이(잠금 줄 깜박임 → 복구 문구 → 글리치). 이 뒤에 ack. */
export const COMM_RESTORE_MS = FX_MS.commBlink + FX_MS.commRestoreText + FX_MS.glitch;

// 화면 문구(component-spec §9.9).
/** 바탕화면 파일 타일의 좌상단 태그(문서 종류). 일반 문서는 기본값 F. */
const DOC_TAG: Partial<Record<DocItem['kind'], string>> = { audio: 'Voice', exec: 'Run', program: 'Run', transmit: 'Send' };
/** 1부 차례가 아닌 방(lines.md 1-22, 뒤에 1-23…27 "현재는 ○○ 님의 승인 코드를 입력할 차례입니다."). */
const UNKNOWN_NAME_TEXT = 'That name is not registered.';
/** 2부 차례가 아닌 방의 입력(공통-1). 태블릿은 로그인 화면에서 막히므로 거의 나오지 않는다. */
const NOT_FOCUS_TEXT = "Not there. Let's look somewhere else first.";
/** 음성으로만 읽음이 되는 보고서 구역(노아의 숨겨진 기록) — 장을 넘겨 본 것만으로는 읽음이 아니다. */
const VOICE_SECTIONS = ['noah-hidden'];

/**
 * RoomKit state → 화면(component-spec §2). 서버는 방마다 `stage`만 내려 주고(체크포인트 표), 그 stage에서 무엇이 보이는지·
 * 암호 검증·읽음 추적·로그인은 여기서 한다. 서버에는 정답/완료 사실만 트리거로 보낸다.
 * 전원(power)·로그인(loggedIn)·다이얼로그 열림은 이 기기 안의 UI 상태다. 건너뛰기 직전 서버가 `ui.reset`을 보내면 전부 비운다.
 * `bootMs`는 부팅 연출 길이(테스트는 0으로 건너뛴다). `instantFx`면 클라이언트가 스스로 넣는 연출(승인 코드 전송 오버레이·암호 잠금 해제)을
 * 건너뛰고 트리거를 바로 보낸다(테스트).
 * 디버그 모드(`useDebug` — URL `?debug=1` 또는 서버 `debug.set`)에서만 테스트 버튼·개발용 토스트·DEBUG 배지가 보인다.
 * 기기가 꼬였을 때는 `window.pe`(devtools.ts)로 들여다보고 고친다 — `rk device eval <room> --script 'return window.pe.snapshot()'`.
 */
export function GameApp({ room, bootMs = BOOT_MS, instantFx = false }: { room: Room; bootMs?: number; instantFx?: boolean }) {
  const debug = useDebug();
  const gameRoot = useRef<HTMLDivElement>(null);
  const rk = useRoomKit();
  // 지금 대사를 치는 인물: Player 자막 줄 HTML의 `sp-<인물>`(서버 대사 정의가 붙인다). ALONE 화면이 그 인물의 글자를 흔든다. 비아·시스템이면 null.
  // 한 파일로 이은 줄(서로 말을 끊는 대사): 앞 줄이 재생되는 동안 params.joins의 시각에 뒤 줄 자막으로 바꾸고 그 경계의 fx를 낸다(joinedSubtitle.ts).
  const fxMessageRef = useRef<MessageHandler | null>(null);
  const subtitle = useJoinedSubtitle(rk.subtitle, (f) => void fxMessageRef.current?.({ name: f.name, params: (f.params ?? {}) as JsonValue }, { source: 'roomkit-player', type: 'message', messageName: 'fx', payload: {} } as unknown as PlayerMessage));
  const speaker = (subtitle?.html?.match(/\bsp-(alex|lily|ophelia|noah|eva)\b/)?.[1] ?? null) as Person | null;
  // 타이머 콜백(승인 전송 뒤 트리거 등)이 최신 Helper를 쓰도록.
  const rkRef = useRef(rk);
  rkRef.current = rk;
  // 소리는 힌트폰을 빼고 모두 메인 컴퓨터에서(2026-11-14): 메인이 아닌 방의 화면 효과음(키·페이지·사슬·오답 등)은 서버로 보내 메인이 낸다.
  useEffect(() => {
    if (room === 'main') return;
    setSfxRemote((name) => rkRef.current.trigger(sfxTrigger(name)));
    return () => setSfxRemote(null);
  }, [room]);
  // 페이지를 열 때 한 번: 서버가 이 기기의 디버그 플래그를 다시 보내 준다(`ev.sys.client-sync` → `debug.set`). 새로고침 뒤에도 유지되는 이유.
  // bridge는 플레이어와의 postMessage 연결이라 한 번 connected면 그대로다 — 서버와 잠깐 끊겼다 다시 붙어도 다시 보내지 않는다(docs/debug-and-recovery.md).
  useEffect(() => {
    if (rk.bridge === 'connected') rk.trigger(T.clientSync);
  }, [rk.bridge]); // eslint-disable-line react-hooks/exhaustive-deps
  const state = rk.state;
  const payload = state.payload as Record<string, unknown>;
  const home = state.name === 'home' ? (payload as unknown as HomePayload) : null;
  const stage = home?.stage ?? '';
  const part2 = isPart2(stage);
  // 릴리의 방 태블릿: 보안 파일이 열린 뒤(stage p2-done — p2-security 체크포인트부터 고백·LOVE·레버·엔딩까지)는 메인 연출만 보이게 좌상단 비아를 띄우지 않는다(2026-11-15). 메인의 비아는 그대로.
  const veaOff = room === 'lily' && stage === 'p2-done';
  // 메시지 핸들러가 지금 stage를 읽는다(같은 틱에 state와 메시지가 함께 와도 마지막 렌더의 값).
  const stageRef = useRef(stage);
  stageRef.current = stage;
  // 2부 조사 차례: 서버 home.focus가 이 방(릴리의 컴퓨터는 'lily').
  const focused = home?.focus === room;
  // 메모 표시 분기: 서버 home.memoBranch(새로고침·건너뛰기 뒤에도 유지). 옛 서버 데이터는 1부 stage로 정한다. 잠금·진행 판정에는 쓰지 않는다.
  const noahMemoBranch = home?.memoBranch ?? (['locked-early', 'open-early', 'early-done'].includes(stage) ? 'early' : 'normal');

  // 전원: idle → off. 홈·메인 화면을 받았는데 off면 부팅(BootScreen) → on. 프롤로그 메인(main.name)은 입력이 있어야 켜진다.
  const [power, setPower] = useState<Power>('off');
  // 로그인: 서버 state가 home이 아닌 것에서 home으로 바뀌면(재부팅) 풀린다. ui.reset·2부 focus 변경도 풀어 준다. 로그아웃은 없다.
  const [loggedIn, setLoggedIn] = useState(false);
  // 1부 암호 정답을 보낸 뒤 stage가 열림으로 바뀌기를 기다리는 중.
  const pendingLogin = useRef(false);
  // 2부 `<room>:enter`를 보낸 focus 값(focus당 한 번).
  const enteredFocus = useRef<string | null>(null);
  // 1부 `<room>:touch`(브금)를 보낸 stage|current — 바뀔 때마다 한 번.
  const touchedKey = useRef<string | null>(null);
  const onBrainSpread = (spread: number | null) => {
    // 나비야는 3·4장에서만(2026-11-16): 3·4장이 보이면 나비야(서버 ev.eva.nabiya-show가 비아 첫 낭독 뒤·REVIVE 전·일시정지 아님을 가린다),
    // 1·2장으로 넘기거나 파일을 닫으면 끄기를 알린다(서버는 나비야가 나올 때만 에바 2부 곡으로 돌린다). 다시 3·4장으로 오면 다시 나비야.
    if (spread === 1) rk.trigger(T.eva.nabiyaShow);
    else rk.trigger(T.eva.nabiyaOff);
  };
  // 1부 차례 아님 순서 안내(approval:turn)를 마지막으로 요청한 시각 — 화면 터치와 상자 클릭이 겹쳐도, 연달아 눌러도 대사가 쌓이지 않게.
  const askedTurnAt = useRef(0);
  const [doc, setDoc] = useState<DocItem | null>(null);
  const [password, setPassword] = useState<PasswordRequest | null>(null);
  const [messages, setMessages] = useState<SysMessage[]>([]);
  // 토스트. dev = 개발용(연출 이름 자리 표시) — 디버그 모드에서만 보인다.
  const [toastMsg, setToastMsg] = useState<{ text: string; dev: boolean } | null>(null);
  // fx attention {target}: 서버가 지금 보라고 짚은 대상(바탕화면 항목 id 또는 'input'). 대상을 열면 풀린다.
  const [attention, setAttention] = useState<string | null>(null);
  const clearAttention = (...targets: string[]) => setAttention((a) => (a !== null && targets.includes(a) ? null : a));
  // LOVE 장면의 단계별 글자 연출(fx love-letters:<step>). 대사 줄 사이에 서버가 보내며 AloneScreen에 전달한다.
  const [loveStep, setLoveStep] = useState<string | null>(null);
  // fx lock-input: LOVE 장면에서 ALONE 제출 뒤 입력 차단.
  const [inputLocked, setInputLocked] = useState(false);
  // 현재 낭독/설명 중인 문단(fx read-highlight {doc, paragraph}). paragraph가 null이면 해제.
  const [highlight, setHighlight] = useState<{ doc: string; paragraph: string } | null>(null);
  // 낭독 문서 한 줄씩(2026-11-16): 서버 read-highlight{upto}가 온 줄까지만 글이 보인다(game/voiceReveal). 낭독이 끝나면(viz off·강조 해제)·ui.reset이면 비워 전부 보인다.
  const [voiceCut, setVoiceCut] = useState<VoiceCut | null>(null);
  const readingPending = useRef<{ doc: string; paragraph: string; promise: Promise<void>; resolve: () => void; timer: number } | null>(null);
  // 장 배치를 기다렸다 ack하는 낭독(서버 read-highlight awaited): 오펠리아 보고서, 노아 메모·기록, 에바 ‘뇌파 장치’ 파일.
  const readingDocument = (id: string) => (room === 'ophelia' && id === 'report') || (room === 'noah' && ['memo', 'record2'].includes(id)) || (room === 'eva' && id === 'transmit');
  // 공동 연구 낭독이 플레이어의 장 넘김을 기다리는 중(대사 잠금 막을 걷고 닫기는 막는다).
  const [turnWait, setTurnWait] = useState(false);
  function finishReading() {
    const pending = readingPending.current;
    if (!pending) return;
    window.clearTimeout(pending.timer);
    setTurnWait(false);
    readingPending.current = null;
    pending.resolve();
  }
  // 셧다운 연출(탈출 엔딩): 서버 awaited fx `shutdown`으로 재생한 뒤에는 state(idle/blackout) 변화로 다시 재생하지 않는다.
  const shutdownPlayed = useRef(false);
  const [shuttingDown, setShuttingDown] = useState(false);
  // doc-reveal: 서버가 지정한 문서·화면이 그려질 때까지 ack를 미룬다(대사가 문서보다 먼저 나오지 않도록).
  const revealPending = useRef<{ target: RevealTarget; resolve: () => void } | null>(null);
  // doc-reveal {section}: 열린 보고서를 그 구역(또는 암호 칸 장)으로 넘긴다 / {paragraph}: 그 줄로 스크롤한다. nonce로 같은 요청도 다시.
  const revealSeq = useRef(0);
  const [revealSection, setRevealSection] = useState<{ section: string; nonce: number } | null>(null);
  const [revealParagraph, setRevealParagraph] = useState<{ id: string; nonce: number } | null>(null);
  // 열린 보고서에서 지금 펼친 구역(구역 단위 음성 문서 — 노아의 숨겨진 기록 — 의 재생 기준).
  const [visibleSection, setVisibleSection] = useState<string | null>(null);
  // 알렉스 통신 기록 음성 동안 그 음성의 줄은 강조가 온 줄까지만 보인다 — 1부(c1-n)는 처음 열어 음성을 요청할 때부터, 2부 복구(c2-n)는 fx comm-restore부터.
  // 'c1'·'c2' = 아직 한 줄도 없음, 'c1-n'·'c2-n' = 그 줄까지, null = 모두.
  const [commReveal, setCommReveal] = useState<string | null>(null);
  // 읽은 문서·끝낸 인터랙션(`code:<id>`). 이 기기 안에서만 추적한다(새로고침은 고려하지 않음).
  const [read, setRead] = useState<string[]>([]);
  // 이미 푼 잠금(읽음 code:<id>)을 짚은 하이라이트는 걷는다 — 짚는 신호가 푼 뒤에 늦게 와도(2026-11-15: 릴리 방에서 입장 대사 중 4610을 풀면 기밀정보 하이라이트가 엔딩까지 남았다).
  useEffect(() => { if (attention && read.includes(`code:${attention}`)) setAttention(null); }, [attention, read]);
  const [readContext, setReadContext] = useState<{ key: string; folders: FolderContent[] } | null>(null);
  const readSections = useRef(new Set<string>());
  // 보고서 마지막 장에 닿은 구역은 TEXT_READ_MS 동안 읽을 시간을 준 뒤 읽음으로 한다(넘기자마자 승인이 나가지 않게). 일찍 닫으면 그 자리에서 읽음.
  const reportDwell = useRef(new Map<string, number>());
  const flushReportDwell = () => {
    for (const [section, t] of [...reportDwell.current]) { window.clearTimeout(t); reportDwell.current.delete(section); readSection('report', section); }
  };
  // 대사 재생 중 조작 차단: 서버가 대사 전후로 ui.lock 메시지를 보낸다. 잠긴 동안 다이얼로그 버튼도 숨긴다.
  const [busy, setBusy] = useState(false);
  const ENTER_LOCK_MS = 3000;
  const [entering, setEntering] = useState(false);
  const busyRef = useRef(busy);
  busyRef.current = busy;
  // 잠금 감시: 잠긴 동안 서버 메시지가 올 때마다 다시 잰다. 길이는 마지막 ui.lock {locked:true}의 ms(없으면 BUSY_WATCHDOG_MS).
  const busyWatchdog = useRef<number | null>(null);
  const busyMs = useRef(BUSY_WATCHDOG_MS);
  const stopBusyWatchdog = () => {
    if (busyWatchdog.current !== null) window.clearTimeout(busyWatchdog.current);
    busyWatchdog.current = null;
  };
  const armBusyWatchdog = () => {
    stopBusyWatchdog();
    busyWatchdog.current = window.setTimeout(() => {
      busyWatchdog.current = null;
      if (playingDocRef.current) finishVoice(playingDocRef.current, playingSectionRef.current);
      unlockLocalUi();
    }, busyMs.current);
  };
  useEffect(() => () => stopBusyWatchdog(), []); // eslint-disable-line react-hooks/exhaustive-deps
  // 음성 문서 재생 중인 문서 id(audio.viz 메시지). 비주얼라이제이션은 이 값이 있을 때만 움직인다.
  const [playingDoc, setPlayingDoc] = useState<string | null>(null);
  // 영어판 자막 끔 구간(서버 fx subtitle {on}): 화면의 문서 글을 그대로 읽는 낭독 구간에는 서버가 자막을 꺼 둔다. ui.reset이면 다시 켠다.
  const [subtitleOff, setSubtitleOff] = useState(false);
  const playingDocRef = useRef<string | null>(null);
  // 재생 중인 음성이 보고서의 한 구역일 때 그 구역 id(노아의 숨겨진 기록).
  const playingSectionRef = useRef<string | null>(null);
  // 서버 ui.reset을 받을 때마다 증가 — 같은 체크포인트로 다시 건너뛰어도(상태가 같아 state 이벤트가 없어도) 자동 열기를 다시 한다.
  const [resetCount, setResetCount] = useState(0);
  useEffect(() => () => reportDwell.current.forEach((t) => window.clearTimeout(t)), [resetCount]);
  // 이름 입력(프롤로그·전환부)의 오류 문구.
  const [nameError, setNameError] = useState<string | undefined>(undefined);
  // 전환부 실행자 신원 확인(main.project-id)에서 다른 팀원 이름을 넣었을 때의 확인 화면(클라이언트 전용).
  const [idCheck, setIdCheck] = useState<{ person: Person; branch: 'auto-wrong' | 'no-input' } | null>(null);
  // fx rename-applied 수신: 이후 뷰어는 이름이 바뀐 상태로 그린다.
  const [renamed, setRenamed] = useState(false);
  // 레버 거치대 연결은 서버 state(`main.lever.attached`)가 정한다 — 로컬 상태가 없다. 재접속하면 state가 다시 와서 그대로 보인다.
  const leverAttached = state.name === 'main.lever' && isTrue(payload.attached);
  const leverArmed = state.name === 'main.lever' && isTrue(payload.armed);
  // 비아 소개 중 선택지: 서버 state `main.lever.choice`가 정한다(재접속해도 그대로). restart = 9-03 뒤 그래·다시 켜줘, explore = 9-05 뒤 예·아니요(옛 값 true도 explore). 누르면 트리거만 보낸다.
  const veaChoice: VeaChoiceKind | null = state.name !== 'main.lever' ? null : payload.choice === 'restart' ? 'restart' : payload.choice === 'found' ? 'found' : payload.choice === 'explore' || isTrue(payload.choice) ? 'explore' : null;
  // 레버 위치 표시도 서버 state(`main.lever.pos`)다 — 실물 레버(디버그 버튼·window.pe.lever도 같은 트리거)가 보낸 위치를 서버가 다시 보낸다.
  const leverPos: 'up' | 'mid' | 'down' = state.name === 'main.lever' && (payload.pos === 'up' || payload.pos === 'down') ? payload.pos : 'mid';
  const loveFxPending = useRef<(() => void) | null>(null);
  // 에바 뇌파 전송 화면: 열림, stage로 정해지지 않는 로컬 단계(running·done), fx brainwave 단계.
  const [transmitOpen, setTransmitOpen] = useState(false);
  const [transmitLocal, setTransmitLocal] = useState<'running' | 'done' | null>(null);
  // 뇌파 전송이 끝났는지(brainwave end). 서버 stage는 오펠리아 복귀 대사가 끝나야 p2-done이 되므로, 그 사이에 다시 열어도 전송 뒤 문서가 열리게 한다.
  const [transmitted, setTransmitted] = useState(false);
  // ALONE 칸에 한 번이라도 틀렸는지(2026-11-16): 스토리 코드(NONE·LAST)는 틀린 뒤에만. 클라이맥스는 서버 stage(v-available·love-ready)로도 안다.
  const [aloneTried, setAloneTried] = useState(false);
  const [brainwave, setBrainwave] = useState<BrainwavePhase>(null);
  // 알렉스 2부 fx comm-restore 재생 중.
  const [commRestoring, setCommRestoring] = useState(false);
  // ── 연출(components/fx) ──
  // 공통 연출 레이어(글리치·멈춤·주황 V·플래시·페이드·암전). 하위 컴포넌트도 useFx()로 부른다. veaHold = fx orange-v 뒤 남아 있는 V.
  const { api: fxApi, layer: fxLayer, freezing, veaHold } = useFxController();
  // 대기·꺼짐 전환(ScreenGhost): 다른 컴퓨터가 로고 대기·꺼짐으로 바뀔 때 앞 화면을 접어 사라지게 한다. ref는 window.pe.clearFx가 걷을 때 쓴다.
  const ghostRef = useRef<ScreenGhost>(null);
  // 경고 → 안전 모드 전환(SafeModeTransition): 프롤로그 본인 확인(main.verify)에서 링으로 넘어올 때 한 번(링의 진입 연출이 그 뒤에 감긴다).
  const [safeModeFx, setSafeModeFx] = useState(false);
  // 서버가 본인 확인 화면 위에서 미리 경고판을 접고(fx safemode-fold) "SAFE MODE"에서 멈춰 둔다(hold). 링 state가 오면 hold를 풀어 바로 갈라진다(safeFoldEarly).
  const [safeHold, setSafeHold] = useState(false);
  const safeFoldEarly = useRef(false);
  // 프롤로그 본인 확인 연출(서버 fx): 인사 중 확정된 이름(깜박임)·안내 창·경고판(ACCESS DENIED)·우주선 지도.
  const [confirmedName, setConfirmedName] = useState<string | undefined>();
  const [verifyNotice, setVerifyNotice] = useState(false);
  const [verifyAlert, setVerifyAlert] = useState(false);
  const [shipMap, setShipMap] = useState(false);
  /** 환청이 들리는 동안 이어지는 지직거림(fx glitch on) — 값은 화자 색, null이면 꺼짐. */
  const [echoGlitch, setEchoGlitch] = useState<{ color?: string; hold?: boolean; who?: string } | null>(null);
  // 비아가 아닌 사람이 말하는 구간(서버 fx vea-mute): 비아 배지가 움직이지 않는다. 대사 잠금이 풀리면 스스로 풀린다.
  const [veaMute, setVeaMute] = useState(false);
  // 전환부 비아 소개(VeaIntro): 주황 V가 다 나타나고 FX_MS.veaWaveDelay 뒤 V 둘레에 좌상단 비아 상징과 같은 물결(veaWaveOn),
  // "줄여서 V.E.A." 동안 물결을 걷고 V가 VEA로 벌어진다(veaSpell). 한글 이름은 띄우지 않는다(2026-11-15). orange-v-clear·화면 전환에서 걷힌다.
  const [veaWaveOn, setVeaWaveOn] = useState(false);
  const [veaSpell, setVeaSpell] = useState(false);
  const veaWaveTimer = useRef<number | undefined>(undefined);
  const endVeaIntro = () => {
    window.clearTimeout(veaWaveTimer.current);
    setVeaWaveOn(false);
  };
  // "…줄여서 V.E.A. 그냥 비아라고 불러." 줄(dlg.vea-intro 줄 1)의 자막이 뜨면 음원 속 "V"·"E"·"A"에 맞춰 V가 VEA로 벌어졌다 접힌다(VEA_SPELL_MS).
  const subtitleHtml = subtitle?.html;
  useEffect(() => {
    if (room !== 'main' || !subtitleHtml?.includes('V.E.A.')) return;
    const ts = [window.setTimeout(() => setVeaSpell(true), VEA_SPELL_MS.v), window.setTimeout(() => setVeaSpell(false), VEA_SPELL_MS.fold)];
    return () => { ts.forEach((t) => window.clearTimeout(t)); setVeaSpell(false); };
  }, [room, subtitleHtml]);
  const echoGlitchRef = useRef<{ color?: string; hold?: boolean; who?: string } | null>(null); // fx 핸들러가 최신 값을 읽도록(끝날 때 꼬리 지직거림의 색)
  // 프롤로그 이름 안내: main:wake 뒤 서버가 잠깐 쉬었다 "이름을 입력해 주세요."를 읽는다. 그 대사의 잠금이 풀리면(또는 fx name-ready) 이름 칸을 띄운다.
  // wait = 대사를 기다림, speaking = 대사 중(잠금을 받음), ready = 칸을 보인다. 잠금을 받지 못하면 FX_MS.namePromptFallback, 아무리 늦어도 namePromptMax 뒤 ready.
  const [namePrompt, setNamePrompt] = useState<'wait' | 'speaking' | 'ready'>('ready');
  const namePromptTimers = useRef<number[]>([]);
  const clearNamePromptTimers = () => {
    namePromptTimers.current.forEach((t) => window.clearTimeout(t));
    namePromptTimers.current = [];
  };
  const showNamePrompt = () => {
    clearNamePromptTimers();
    setNamePrompt('ready');
  };
  // 안전 모드 링 연출(approval-received 패킷, chain-break). awaited인 chain-break는 링의 onFxDone에서 ack.
  const [ringFx, setRingFx] = useState<RingFx | null>(null);
  const ringFxWait = useRef<{ id: number; resolve: () => void } | null>(null);
  const fxSeq = useRef(0);
  // 안전 모드 진입 연출: 프롤로그 본인 확인(main.verify)에서 링으로 넘어올 때 한 번.
  const [ringIntro, setRingIntro] = useState(false);
  // 탈출 엔딩 셧다운(fx shutdown, awaited). 끝나면(또는 건너뛰기) ack.
  const [shutdownOn, setShutdownOn] = useState(false);
  const shutdownResolve = useRef<(() => void) | null>(null);
  const finishShutdown = () => {
    setShutdownOn(false);
    shutdownResolve.current?.();
    shutdownResolve.current = null;
  };
  // 이름 치환 몽타주(fx rename-last-record / rename-all-records, awaited).
  const [montage, setMontage] = useState<'last-record' | 'all-records' | null>(null);
  // 릴리의 고백 영상(fx film / film-end, 메인): 서버가 줄마다 장면을 보낸다(기다리지 않음).
  const [film, setFilm] = useState<FilmCue | null>(null);
  const montageResolve = useRef<(() => void) | null>(null);
  const finishMontage = () => {
    setMontage(null);
    montageResolve.current?.();
    montageResolve.current = null;
  };
  /** 기다리는 연출: 켜고, finish가 불릴 때 풀리는 Promise. */
  const awaitOverlay = (slot: { current: (() => void) | null }, show: () => void) =>
    new Promise<void>((resolve) => {
      slot.current?.();
      slot.current = resolve;
      show();
    });
  // 심장박동 펄스: 레버 대기 6단계 이후(fx heartbeat{on})·탈출 엔딩 암전(메인). slow = fx heartbeat-slow.
  const [heartbeat, setHeartbeat] = useState<HeartbeatMode>('off');
  const [leverCue, setLeverCue] = useState(false); // 레버 대기 단계 연출 중(fx lever-cue): 레버 화면의 지직임이 쉰다
  const [heldFlash, setHeldFlash] = useState<'memo' | 'ring' | null>(null); // 레버 대기 2·5단계: 대사가 끝날 때까지 남는 메모·레버 그림(fx memo-flash/lever-ring hold)
  const [heldMemo, setHeldMemo] = useState('');
  const [leverEscape, setLeverEscape] = useState<'start' | 'ark' | null>(null); // 탈출 엔딩(레버 내림) 동안의 레버 화면(fx lever-escape)
  const [leverBlock, setLeverBlock] = useState(false); // 다시 시도 뒤 레버를 내렸을 때(fx lever-block): 레버 화면이 에바 차례로 머문다
  // 행성 엔딩 fx signal-burst.
  const [signalBurst, setSignalBurst] = useState(false);
  // 엔딩 끝 카드(fx end-card, 메인): 두 엔딩의 맨 끝. retry면 탈출 엔딩 — 카드 아래에 "다시 시도해 보겠습니까?". ui.reset이 걷는다.
  // 엔딩 에바 설계도(fx ark-noah, 2026-11-16): 레버 앞 노아 줄 구간 동안 true — 『탈출』이 내내 「노아의 방주」로 머문다. ui.reset이 끈다.
  const [arkNoah, setArkNoah] = useState(false);
  const [endCard, setEndCard] = useState<{ retry: boolean; credits: boolean; rollMs?: number } | null>(null); // credits: 행성 엔딩 — 카드 문구 앞에 엔딩 크레딧(2026-11-16). rollMs: 크레딧이 올라가는 시간(서버가 정한다)
  // fx signal-step: 서버가 정한 송출 화면 단계(대사와 글을 맞춘다). 없으면 SignalScreen이 타이머로 진행(새로고침·건너뛰기).
  const [signalStep, setSignalStep] = useState<SignalStep | undefined>(undefined);
  // 제한 시간 종료(fx time-up): 맨 위 검은 덮개가 서서히 덮고 입력을 막는다. 새로고침 뒤에는 서버 state(idle/off)가 검게 둔다. ui.reset이 걷는다.
  const [timeUp, setTimeUp] = useState(false);
  // fx nabiya: 나비야 반복곡 상태 — ‘뇌파 장치’ 일시정지/재생 단추(서버가 정한다, ui.reset이 지운다).
  const [nabiya, setNabiya] = useState<'playing' | 'paused' | null>(null);
  // 다른 방이 대사·연출 중이면(ui.lock watch=<방>) 이 화면을 반투명 막으로 덮어 누르지 못하게 한다. 연출이 이어질 때 막이 깜빡이지 않게 풀기는 WATCH_RELEASE_MS 늦춘다.
  const [watching, setWatching] = useState<ReadonlySet<string>>(new Set());
  const watchTimers = useRef(new Map<string, number>());
  // 로그인 성공 → 바탕화면 전환(1부 잠금 해제만. 2부 로그인은 연출 없이 바로 들어간다 — 'welcome' 변형은 쇼케이스용으로만 남아 있다).
  const [loginFx, setLoginFx] = useState<'unlock' | 'welcome' | null>(null);
  // 2부 차례가 아닌 방 터치 → 비아(VeaTurnNotice). 횟수는 2부 전체에서 센다(ui.reset까지).
  const veaTurnCount = useRef(0);
  const [veaTurn, setVeaTurn] = useState<number | null>(null);
  const msgId = useRef(0);
  // 문서 openTrigger(처음 열 때 비아 대사): ui.reset(건너뛰기) 전까지 한 번만. 체크포인트가 바뀌어도 다시 보내지 않는다.
  const openSent = useRef<Set<string>>(new Set());
  // 음성 문서(구역은 `<문서>#<구역>`)의 재생 상태 — sentAt: 재생 트리거를 보낸 때, started: 재생이 시작됨(audio.viz on), done: 끝남.
  // 음성은 1회용이라 한 번 시작했거나 끝난 음성은 다시 열어도 글만 보인다(ui.reset까지 유지). 보냈는데 시작하지 않았으면(트리거 유실·서버가 받지 않음)
  // VOICE_RESEND_MS 뒤 다시 열 때 다시 보낸다 — 필독 음성 문서가 영영 읽음이 되지 못하는 일이 없도록.
  const voice = useRef(new Map<string, { sentAt: number; started: boolean; done: boolean }>());
  /** 이 음성(문서·구역)의 재생 트리거를 지금 보내야 하는가. */
  const voiceDue = (key: string) => {
    const v = voice.current.get(key);
    return !v || (!v.started && !v.done && Date.now() - v.sentAt >= VOICE_RESEND_MS);
  };
  const sendVoice = (key: string, playTrigger: string) => {
    voice.current.set(key, { sentAt: Date.now(), started: false, done: false });
    rk.trigger(playTrigger);
  };
  /** 재생이 시작됐거나 끝난 음성인가(노아 메모 고정·닫을 때 읽음의 기준). */
  const voiceBegun = (key: string) => Boolean(voice.current.get(key)?.started || voice.current.get(key)?.done);
  // 실행 파일·보고서 입력칸·뇌파 전송 등 체크포인트당 한 번만 보내는 트리거(체크포인트가 바뀌거나 ui.reset이면 비운다).
  const checkpointSent = useRef<Set<string>>(new Set());
  // 메인 전용 화면(이름·본인 확인·ALONE 등)에서 한 번만 보내는 트리거(state가 바뀌면 비운다).
  const screenSent = useRef<Set<string>>(new Set());
  const woke = useRef(false);
  const notice = (variant: 'info' | 'error', title: string, text: string, bare = false, auto?: number) =>
    setMessages((m) => [...m, { id: ++msgId.current, variant, title, text, ack: '', room: '', bare, auto }]);
  // 메인 컴퓨터 "아직 아니야."(2026-11-14): 환청 같은 흰색 치지직거림과 함께 뜨고 확인 버튼 없이 NOT_YET_MS 뒤 저절로 꺼진다.
  const notYet = (title: string, text: string) => notice('info', title, text, true, NOT_YET_MS);
  const autoNoticeId = messages[0]?.auto ? messages[0].id : 0;
  useEffect(() => {
    if (!autoNoticeId) return;
    if (messages[0]?.bare) void fxApi.glitch({ color: '#ffffff', ms: NOT_YET_GLITCH_MS }); // 치지직은 "아직 아니야."만
    const t = window.setTimeout(() => setMessages((m) => m.filter((x) => x.id !== autoNoticeId)), messages[0]?.auto ?? NOT_YET_MS);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoNoticeId]);
  const sendOnce = (set: Set<string>, t: string) => {
    if (set.has(t)) return false;
    set.add(t);
    rk.trigger(t);
    return true;
  };
  // 토스트(잠깐 보였다가 사라진다)와, 시간으로 끝나는 awaited 연출의 대기 목록.
  const toastTimer = useRef<number | null>(null);
  const pendingFx = useRef(new Set<{ timers: number[]; resolve: () => void; onEnd?: () => void }>());
  /** 시간으로 끝나는 연출을 지금 끝낸다(ui.reset·언마운트·window.pe.ackFx). 기다리던 서버 시퀀스는 풀린다. */
  function cancelTransientFx() {
    if (toastTimer.current !== null) { window.clearTimeout(toastTimer.current); toastTimer.current = null; }
    for (const pending of pendingFx.current) { pending.timers.forEach((t) => window.clearTimeout(t)); pending.onEnd?.(); pending.resolve(); }
    pendingFx.current.clear();
  }
  // 1부 승인 코드 전송 오버레이: 끝나면 완료 트리거를 보낸다(타이머는 여기서 쥔다 — 화면이 바뀌어도 트리거는 나간다. ui.reset이면 버린다).
  const [approvalFx, setApprovalFx] = useState<{ id: number; person: Person; next?: Person } | null>(null);
  const approvalTimer = useRef<number | null>(null);
  const cancelApproval = () => {
    if (approvalTimer.current !== null) { window.clearTimeout(approvalTimer.current); approvalTimer.current = null; }
    setApprovalFx(null);
  };
  useEffect(() => () => {
    cancelTransientFx();
    if (approvalTimer.current !== null) window.clearTimeout(approvalTimer.current);
    revealPending.current?.resolve();
    fxApi.clear();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  /** 토스트를 띄운다. `dev`면 개발용(디버그 모드에서만 보인다). */
  const toast = (text: string, dev = false, ms = 1800) => {
    setToastMsg({ text, dev });
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg((cur) => (cur?.text === text ? null : cur)), ms);
  };
  // 2부: 입력칸이 있는 창(암호·잠금 줄 문서·보고서·큐브·뇌파 코드)을 풀지 않고 닫았다 → `<room>:input-closed`(서버가 비아 한마디 뒤 다시 열어 준다).
  const inputClosedAt = useRef(0);
  /** 풀지 않고 닫은 암호창의 codeId — 비아가 다시 열 때(vea-open) 그 창까지 연다. */
  const passwordClosedFor = useRef<string | null>(null);
  function notifyInputClosed() {
    if (!part2 || !focused) return;
    const now = Date.now();
    if (now - inputClosedAt.current < INPUT_CLOSED_THROTTLE_MS) return;
    inputClosedAt.current = now;
    rk.trigger(inputClosedTrigger(room));
  }

  // ── 서버 메시지 ──────────────────────────────────────────────
  useRoomKitMessage('sys.message', (p) => {
    const variant = p.variant === 'error' ? 'error' : 'info';
    setMessages((m) => [...m, { id: ++msgId.current, variant, title: String(p.title ?? ''), text: String(p.text ?? ''), ack: String(p.ack ?? ''), room: isPerson(p.room) ? p.room : '' }]);
  });
  /**
   * 음성(문서·구역)이 끝났다: 읽음 처리(구역이면 구역 읽음 → 이 stage 완료 조건이면 보고서 읽음), 비주얼라이제이션·강조를 끈다.
   * audio.viz off와, off가 오기 전의 잠금 해제(ui.lock false — 대사를 건너뛰거나 off 유실)가 같이 쓴다. 두 번 불려도 같다.
   */
  function finishVoice(d: string, section: string | null) {
    playingDocRef.current = null;
    playingSectionRef.current = null;
    setPlayingDoc(null);
    const key = section ? `${d}#${section}` : d;
    if (d) voice.current.set(key, { ...(voice.current.get(key) ?? { sentAt: 0, started: true }), done: true });
    if (readingPending.current?.doc === d) finishReading();
    if (section) readSection(d, section);
    else if (d) markRead(d);
    if (d === 'comm') setCommReveal(null); // 복구 음성이 끝나면 복구된 줄이 모두 보인다
    setHighlight((h) => (h && h.doc === d ? null : h)); // 음성이 끝나면 따라가던 줄 강조도 끈다
  }
  /**
   * 보고서 구역 읽음(장을 넘겨 마지막 장에 닿음 / 음성 구역은 음성 끝). 이 stage의 완료 조건 구역이 다 찼으면 그 자리에서
   * 보고서를 읽음으로 한다 — 바인더를 닫기를 기다리지 않는다(승인 전송 연출은 열린 바인더 위에 뜬다).
   */
  function readSection(d: string, section: string) {
    readSections.current.add(section);
    const required = room === 'ophelia' && d === 'report' ? reportRequiredSections(stageRef.current) : [];
    if (required.includes(section) && required.every((x) => readSections.current.has(x))) markRead(d);
  }
  /** 대사 잠금(ui.lock)을 푼다 — 서버 `ui.lock {locked:false}`와 `window.pe.unlockUi()`가 같이 쓴다. */
  function unlockLocalUi() {
    setVeaMute(false);
    stopBusyWatchdog();
    setBusy(false);
    finishReading();
    setHighlight((h) => h && readingDocument(h.doc) ? null : h);
  }
  const setWatch = (by: string, on: boolean, ms: number) => {
    window.clearTimeout(watchTimers.current.get(by));
    const edit = (add: boolean) => setWatching((w) => { const n = new Set(w); if (add) n.add(by); else n.delete(by); return n.size === w.size && n.has(by) === w.has(by) ? w : n; });
    if (on) { edit(true); watchTimers.current.set(by, window.setTimeout(() => edit(false), ms > 0 ? ms : BUSY_WATCHDOG_MS)); } // 해제가 유실돼도 최대 길이 뒤 스스로 걷는다
    else watchTimers.current.set(by, window.setTimeout(() => edit(false), WATCH_RELEASE_MS));
  };
  useRoomKitMessage('ui.lock', (p) => {
    if (p.watch) { setWatch(String(p.watch), Boolean(p.locked), Number(p.ms)); return; }
    if (p.locked) {
      setEntering(false);
      setBusy(true);
      const ms = Number(p.ms);
      busyMs.current = ms > 0 ? ms : BUSY_WATCHDOG_MS; // 서버가 잠금 구간 길이로 준 최대 길이(옛 서버 정의는 ms 없음)
      armBusyWatchdog();
      setNamePrompt((n) => (n === 'wait' ? 'speaking' : n)); // 이름 안내 대사가 시작됐다
      return;
    }
    // 음성 문서(PLAY)는 잠금 해제 바로 뒤에 audio.viz off가 온다. 대사를 빠르게 건너뛰거나 메시지가 유실돼 off가 오지 않아도
    // 잠금이 풀리면 재생 중이던 음성은 끝난 것으로 본다(읽음 — 필독 완료가 막히지 않게). off가 뒤따르면 같은 처리를 다시 해도 같다.
    if (playingDocRef.current) finishVoice(playingDocRef.current, playingSectionRef.current);
    unlockLocalUi();
    setNamePrompt((n) => {
      if (n !== 'speaking') return n;
      clearNamePromptTimers();
      return 'ready'; // 이름 안내 대사가 끝났다 → 이름 칸
    });
  });
  // 디버그 모드: 서버 `debug.on|off`·`client:sync`가 보낸다. on은 boolean이거나 보간된 문자열('true'/'false'). ui.reset으로는 지워지지 않는다.
  // 레버 버튼: 서버 `lever.buttons.on|off`(운영자 수동)·`client:sync`가 보낸다. 끄면 레버 화면의 올리기·내리기 버튼이 숨는다(기본 꺼짐 — 운영자가 켤 때만 보인다). ui.reset으로는 지워지지 않는다.
  const [leverButtons, setLeverButtons] = useState(false);
  useRoomKitMessage('lever.buttons', (p) => setLeverButtons(Boolean(p.on) && p.on !== 'false'));
  // 힌트폰에 넣어 본 코드(서버 hint.seen — 세션 시작·client:sync·코드 입력 때). 없는 코드의 STORY 배지는 반짝인다(2026-11-16). ui.reset으로는 지워지지 않는다.
  const [codesSeen, setCodesSeen] = useState<ReadonlySet<string> | null>(null);
  useRoomKitMessage('hint.seen', (p) => setCodesSeen(parseSeenCodes(p.codes)));
  useRoomKitMessage('debug.set', (p) => {
    setServerDebug(Boolean(p.on) && p.on !== 'false');
    const text = str(p.text);
    if (text) toast(text, false, 2400);
  });
  /**
   * 로컬 UI를 전부 비운다(로그인 포함) — 서버 `ui.reset`(건너뛰기 직전)과 `window.pe.resetUi()`가 같이 쓴다.
   * 새 체크포인트 state가 곧 이어진다(같은 state면 오지 않으므로 resetCount로 자동 열기를 다시 돌린다). 디버그 모드는 건드리지 않는다.
   */
  function resetLocalUi() {
    setFilm(null);
    finishReading();
    cancelTransientFx();
    cancelApproval();
    readSections.current.clear();
    showNamePrompt(); // 건너뛰기·리셋 뒤에는 이름 칸을 바로 보인다(다시 깨우면 다시 기다린다)
    setSafeModeFx(false);
    setSafeHold(false);
    safeFoldEarly.current = false;
    setConfirmedName(undefined);
    setVerifyNotice(false);
    setVerifyAlert(false);
    setShipMap(false);
    echoGlitchRef.current = null;
    setEchoGlitch(null);
    setLeverBlock(false);
    setLeverEscape(null);
    setLeverCue(false);
    setHeldFlash(null);
    setDoc(null);
    setPassword(null);
    setMessages([]);
    setRead([]);
    setReadContext(null);
    stopBusyWatchdog();
    setBusy(false);
    setPlayingDoc(null);
    playingDocRef.current = null;
    playingSectionRef.current = null;
    loveFxPending.current?.();
    setLoveStep(null);
    setInputLocked(false);
    setSubtitleOff(false);
    setHighlight(null);
    setToastMsg(null);
    setAttention(null);
    inputClosedAt.current = 0;
    setIdCheck(null);
    setNameError(undefined);
    setLoggedIn(false);
    setRenamed(false);
    setTransmitOpen(false);
    setTransmitLocal(null);
    setTransmitted(false);
    setAloneTried(false);
    setVoiceCut(null);
    setBrainwave(null);
    setCommRestoring(false);
    setCommReveal(null);
    setRevealSection(null);
    setRevealParagraph(null);
    setVisibleSection(null);
    fxApi.clear();
    ringFxWait.current?.resolve();
    ringFxWait.current = null;
    setRingFx(null);
    setRingIntro(false);
    finishShutdown();
    finishMontage();
    setHeartbeat('off');
    setSignalBurst(false);
    setEndCard(null);
    setArkNoah(false);
    setSignalStep(undefined);
    setTimeUp(false);
    setNabiya(null);
    setLoginFx(null);
    setVeaTurn(null);
    veaTurnCount.current = 0;
    setVeaMute(false);
    setShuttingDown(false);
    ghostRef.current?.clear(); // 앞 화면이 접혀 사라지던 대기·꺼짐 전환도 걷는다
    askedTurnAt.current = 0;
    pendingLogin.current = false;
    enteredFocus.current = null;
    touchedKey.current = null;
    shutdownPlayed.current = false;
    revealPending.current?.resolve(); // 기다리던 서버 시퀀스가 있으면 풀어 준다
    openSent.current.clear();
    voice.current.clear();
    checkpointSent.current.clear();
    screenSent.current.clear();
    doneSent.current = null;
    autoOpenedNonce.current = null;
    setResetCount((n) => n + 1);
  }
  useRoomKitMessage('ui.read', (p) => { if (p.id) markRead(String(p.id)); }); // 운영: 방 안 파일 읽음 표시(ops.read.*)
  useRoomKitMessage('ui.reset', () => { resetLocalUi(); watchTimers.current.forEach((t) => window.clearTimeout(t)); watchTimers.current.clear(); setWatching(new Set()); });
  // 음성 문서: 대사 시작 때 playing=true, 끝나면 playing=false. 끝나면 그 문서를 읽음으로 처리해 완료 트리거가 창을 닫기 전에 나간다.
  // section이 있으면(노아의 숨겨진 기록 — 보고서의 한 구역만 음성) 그 구역만 읽음이다. 그 구역이 이 stage의 보고서 완료 조건이면(hidden) 바로 완료.
  useRoomKitMessage('audio.viz', (p) => {
    if (busyRef.current) armBusyWatchdog();
    const d = String(p.doc ?? '');
    const section = str(p.section) || null;
    if (p.playing) {
      playingDocRef.current = d;
      playingSectionRef.current = section;
      setPlayingDoc(d);
      const key = section ? `${d}#${section}` : d;
      voice.current.set(key, { ...(voice.current.get(key) ?? { sentAt: Date.now(), done: false }), started: true });
    } else {
      setVoiceCut((v) => (v?.doc === d ? null : v)); // 낭독이 끝났다 — 글을 모두 보인다
      finishVoice(d, section);
      // PLAY는 잠금 해제(ui.lock false) 바로 뒤에 off를 보낸다 — 잠금 해제가 유실됐어도 음성이 끝났으면 덮개를 걷는다.
      stopBusyWatchdog();
      setBusy(false);
    }
  });
  const onFxMessage: MessageHandler = (p) => {
    // 연출(component-spec §7). 실제 연출(사슬 풀림, 이름 치환, 글자 소멸 등)은 여기서 name별로 오버레이에 넘기고,
    // 서버가 waitUntilEnd로 보낸 연출은 반환하는 Promise가 끝날 때 ack된다. 모르는 이름은 FX_PLACEHOLDER_MS 뒤 ack(디버그 모드에서만 이름 토스트).
    const name = String(p.name ?? '');
    const params = (p.params ?? {}) as Record<string, unknown>;
    if (busyRef.current) armBusyWatchdog(); // 대사 중 연출이 오면 시퀀스가 살아 있다
    switch (name) {
      case 'doc-reveal': {
        // 문서를 먼저 보여 준 뒤 대사: 지정한 문서 뷰어(기록집이면 그 구역 — 'input'은 암호 칸 장 — 으로 넘기고, 줄이면 그 줄로 스크롤)·화면이 그려진 뒤 ack.
        const target: RevealTarget = { doc: str(params.doc), section: str(params.section), paragraph: str(params.paragraph), screen: str(params.screen) };
        if (target.section && target.doc === liveDoc?.id) setRevealSection({ section: target.section, nonce: ++revealSeq.current });
        if (target.paragraph && target.doc === liveDoc?.id) {
          shown.current.paragraph = null;
          setRevealParagraph({ id: target.paragraph, nonce: ++revealSeq.current });
        }
        return waitForReveal(target);
      }
      case 'read-highlight': {
        // Target tablets acknowledge after the page/paragraph is positioned, before the next line.
        const d = str(params.doc);
        const paragraph = str(params.paragraph);
        const upto = str(params.upto);
        if (d && paragraph && upto) setVoiceCut({ doc: d, current: paragraph, upto });
        else if (d && !paragraph) setVoiceCut((v) => (v?.doc === d ? null : v));
        if (d && readingDocument(d)) {
          if (!paragraph) {
            if (readingPending.current?.doc === d) finishReading();
            setHighlight((h) => h?.doc === d ? null : h);
            return Promise.resolve();
          }
          // 에바 ‘뇌파 장치’는 문서 창(liveDoc)이 아니라 BrainDeviceFile(transmitOpen)로 그려진다.
          const target = d === 'transmit' ? (deviceFileOpen ? transmitDoc ?? null : null) : liveDoc?.id === d ? liveDoc : null;
          const paragraphs = target?.sections?.filter((s) => !s.locked).flatMap((s) => s.pages?.flatMap((page) => page.paragraphs) ?? s.paragraphs ?? []) ?? target?.paragraphs ?? [];
          if (!showHome || !target || !paragraphs.some((p) => p.id === paragraph) || (part2 && !focused)) return Promise.resolve();
          if (d === 'memo' && playingDocRef.current !== d) return Promise.resolve();
          if (readingPending.current?.doc === d && readingPending.current.paragraph === paragraph) return readingPending.current.promise;
          if (highlight?.doc === d && highlight.paragraph === paragraph) return Promise.resolve();
          finishReading();
          let resolve!: () => void;
          const promise = new Promise<void>((done) => { resolve = done; });
          // 공동 연구는 플레이어가 장을 넘길 때까지 기다린다(ReportBookViewer MANUAL_TURN): 시간 초과 없이, 그동안 대사 잠금 막을 걷어 넘길 수 있게 한다.
          // 그래도 멈추지 않게 대사 잠금 감시(busy watchdog)·ui.lock 해제·ui.reset이 finishReading으로 푼다.
          const manual = d === 'report' && Boolean(target.sections?.some((s) => s.id === 'joint' && s.pages?.some((pg) => pg.paragraphs.some((x) => x.id === paragraph))));
          // Guard only for interrupted/missing UI, never a clock for advancing narration.
          const timer = manual ? 0 : window.setTimeout(() => { finishReading(); setHighlight(null); }, REVEAL_TIMEOUT_MS);
          readingPending.current = { doc: d, paragraph, promise, resolve, timer };
          setTurnWait(manual);
          setHighlight({ doc: d, paragraph });
          return promise;
        }
        // 통신 기록 음성(c1-n·c2-n): 강조가 온 줄까지 나타난다.
        if (d === 'comm' && paragraph) setCommReveal((r) => (r !== null && paragraph.startsWith(`${r.slice(0, 2)}-`) ? paragraph : r));
        setHighlight(d && paragraph ? { doc: d, paragraph } : null);
        return;
      }
      case 'shutdown':
        // 탈출 엔딩: 종료 로그가 한 줄씩 출력되며 화면이 꺼진다(awaited). 끝난 뒤 서버가 암전 state를 보내므로 그때는 다시 재생하지 않는다.
        shutdownPlayed.current = true;
        playSfx('shutdown'); // 전원이 꺼지는 동안 톱니바퀴 소리(2026-11-16) — 메인에서만 온다
        return awaitOverlay(shutdownResolve, () => setShutdownOn(true));
      case 'approval-received':
        // 1부(메인 링): 방 기기에서 보낸 승인 코드가 도착했다(기다리지 않음) — 아이콘 → 중앙 패킷. 색칠·사슬 끊김은 panel.approved로 그린다.
        if (isPerson(params.person)) setRingFx({ id: ++fxSeq.current, name: 'approval-received', person: params.person });
        return;
      case 'chain-break': {
        // 1부 끝(메인 링, awaited): 남은 사슬이 모두 끊어지고 중앙 메인 계정이 빛난다. 링이 그려져 있지 않으면 연출 길이 뒤 ack.
        const id = ++fxSeq.current;
        return new Promise<void>((resolve) => {
          ringFxWait.current?.resolve();
          const timer = window.setTimeout(done, FX_MS.chainBreak + 1500);
          function done() {
            window.clearTimeout(timer);
            if (ringFxWait.current?.id === id) ringFxWait.current = null;
            resolve();
          }
          ringFxWait.current = { id, resolve: done };
          setRingFx({ id, name: 'chain-break' });
        });
      }
      case 'freeze':
        // 전환부 레버를 내린 순간(awaited): 화면이 비정상적으로 멈춘다.
        return fxApi.freeze();
      case 'orange-v':
        // 비아 등장(awaited): 주황 띠가 모여 V — 다 나타나면 ack. V는 이어지는 비아 소개 대사 내내 남는다(orange-v-clear·2부 state까지).
        // 다 나타나고 조금 뒤 V 둘레에 비아 상징 물결이 뜬다(ack는 기다리지 않는다).
        return fxApi.veaAppear().then(() => {
          window.clearTimeout(veaWaveTimer.current);
          veaWaveTimer.current = window.setTimeout(() => setVeaWaveOn(true), FX_MS.veaWaveDelay);
        });
      case 'vea-name':
        // 비아가 "그냥 비아라고 불러."까지 자기소개를 마쳤다(기다리지 않음). 이름은 띄우지 않는다(2026-11-15) — 물결이 아직이면 띄우기만 한다.
        setVeaWaveOn(true);
        return;
      case 'orange-v-clear':
        // 비아 소개가 끝났다(기다리지 않음): 남아 있던 V를 걷는다.
        endVeaIntro();
        fxApi.veaClear();
        return;
      case 'close-doc':
        // 오펠리아 재방문: "추가 잠금 해제" 음성 뒤 서버가 보낸다. 2026-11-15부터 보던 보고서를 닫지 않는다(모든 방 문서 유지).
        return;
      case 'verify-notice':
        // 프롤로그 본인 확인 안내 창(params.on): 인사 뒤 쉼을 지나 "1차 본인 확인 질문이 있겠습니다." 줄에 맞춰 뜨고 줄이 끝나면 걷힌다(기다리지 않음).
        setVerifyNotice(params.on !== false);
        return;
      case 'verify-alert':
        // 본인 확인 실패 경고판(ACCESS DENIED): "본인 확인에 실패했습니다." 줄이 시작될 때 뜬다(기다리지 않음).
        setVerifyAlert(true);
        return;
      case 'safemode-fold':
        // "보안 절차에 따라 안전 모드를 가동합니다." 줄 시작: 경고판이 접히고 SAFE MODE가 찍힌 채 멈춘다. 링 state가 오면 갈라진다(기다리지 않음).
        safeFoldEarly.current = true;
        setSafeHold(true);
        setSafeModeFx(true);
        return;
      case 'ship-map':
        // 우주선 지도 전체 화면(params.on): "각 팀원의 방으로 이동해 …" 줄에 뜨고 서버가 끌 때까지 남는다(기다리지 않음).
        setShipMap(params.on !== false);
        return;
      case 'name-ready':
        // 프롤로그 이름 안내 대사가 끝났다(기다리지 않음): 이름 칸을 보인다(잠금 해제를 놓쳤어도).
        showNamePrompt();
        return;
      case 'vea-open': {
        // 2부: 비아가 직접 파일을 연다(awaited). 노아 기록은 V 커서를 거쳐 문서가 그려지면 ack.
        // 창을 닫은 뒤 다시 열 때는 잠금·입력칸이 있는 창도 연다: 보안 파일 → 암호 입력창, ‘뇌파 장치’ → 파일(+ 코드 입력창), 통신 기록·보고서·큐브.
        const d = str(params.doc);
        if (!d || !veaOpenDoc(d)) return placeholderFx(name);
        return waitForReveal({ doc: d });
      }
      case 'brainwave': {
        // 에바 2부 뇌파 전송(params.phase). start: 파형·진행 막대가 나타나고 낮은 전자음이 점점 높아진다(기다리지 않음) /
        // flatline: 전자음이 뚝 끊기고 파형이 잠시 평평해진다(awaited, 약 2초 뒤 ack) / end: 연출 종료 → 전송 완료.
        const phase = str(params.phase);
        // close: 전송 연출이 모두 끝난 뒤 뇌파 장치를 닫고 바탕화면으로 돌아간다(설계 파일 아이콘이 행성으로 바뀐다).
        if (phase === 'close') { setTransmitOpen(false); setBrainwave(null); return; }
        if (phase === 'start' || phase === 'flatline' || phase === 'end') setBrainwave(phase);
        if (phase === 'start') setTransmitLocal((l) => l ?? 'running');
        if (phase === 'end') { setTransmitLocal('done'); setTransmitted(true); }
        if (phase === 'start' || phase === 'flatline') setTransmitOpen(true); // 전송 연출은 화면이 닫혀 있어도 띄운다
        if (phase === 'flatline') return timedFx(FX_MS.flatline);
        return;
      }
      case 'comm-restore':
        // 알렉스 2부(awaited): 잠금 줄이 깜박이다(commBlink) "[말소된 기록을 복구합니다]"로 바뀌고(commRestoreText) 짧은 글리치 뒤 ack.
        // ack 뒤 서버가 stage를 p2-open으로 바꾸면 "제 26행성일" 줄이 나타나고, 이어서 PLAY가 c2 줄을 read-highlight로 한 줄씩 켠다. 통신 기록이 닫혀 있으면 먼저 연다.
        if (liveDoc?.id !== 'comm') openDocById('comm');
        setCommRestoring(true);
        setCommReveal('c2'); // 복구된 줄은 복구 음성의 강조가 올 때 하나씩 나타난다
        return timedFx(COMM_RESTORE_MS, () => setCommRestoring(false), [[FX_MS.commBlink + FX_MS.commRestoreText, () => void fxApi.glitch()]]);
      case 'attention':
        // 서버가 지금 봐야 할 것을 짚는다(기다리지 않음): target = 바탕화면 항목 id(comm·report·cube·design·transmit·security),
        // 'input'(열린 창의 입력칸), 'button'(‘뇌파 장치’ 버튼). target이 없으면(null) 해제. 대상을 열거나 쓰면 스스로 해제한다.
        setAttention(str(params.target) || null);
        return;
      case 'vea-mute':
        setVeaMute(params.on === true);
        return;
      case 'glitch':
        // 2부 환청 줄 직전(서버 lineCue, 기다리지 않음): 화면이 환청 화자의 색으로 짧게 지직거린다(params.who = 화자 — alex·ophelia·noah·eva·lily·vea).
        // params.on: true면 환청이 끝날 때(on false)까지 계속 지직거린다. 없으면(복구 글리치 등) 한 번만.
        // params.hold: 다시 시도 뒤 레버를 내렸을 때(ev.lever.down.blocked) — 올릴 때까지 시간 제한 없이, 환청 대사의 평범한 off로는 멈추지 않는다(hold off·ui.reset만).
        if (params.on === true) { echoGlitchRef.current = { color: echoColor(params.who), hold: params.hold === true || echoGlitchRef.current?.hold === true, who: str(params.who) || undefined }; setEchoGlitch(echoGlitchRef.current); }
        else if (params.on === false) {
          if (echoGlitchRef.current?.hold && params.hold !== true) return;
          // 환청이 끝나면 곧바로 끊지 않고 작은 지직거림이 한 번 잦아든다(2026-11-14).
          if (echoGlitchRef.current) void fxApi.glitch({ color: echoGlitchRef.current.color, small: true, ms: FX_MS.glitchTail });
          echoGlitchRef.current = null;
          setEchoGlitch(null);
        }
        else void fxApi.glitch({ color: echoColor(params.who) });
        return;
      case 'rename-last-record':
        // 고백 도중(awaited, 메인): 마지막 기록이 전체 화면으로 다시 뜨고 인물 이름이 하나씩 글자 단위 글리치로 '에바'로 바뀐다(글자색 유지).
        // 받은 기기에서 재생한다(서버는 보안 파일이 있는 메인으로 보낸다).
        preloadFilmArt(); // 몽타주(약 30초) 뒤가 고백 영상이다 — 그 사이에 그림을 받아 둔다
        return awaitOverlay(montageResolve, () => setMontage('last-record'));
      case 'rename-all-records':
        // 이어서(awaited): 오래된 기억·통신 기록·보고서 비공개 기록·노아 기록·에바 메모 발췌가 지나가며 이름이 바뀐다.
        return awaitOverlay(montageResolve, () => setMontage('all-records'));
      case 'film':
        // 고백 영상 한 줄의 시작(기다리지 않음): 장면 번호·정적 어둡게(dim)·초록 지지직(burst)·방 그림의 벽 그림자(reveal: [줄 시작 뒤 ms, 인물])·새벽 그림의 다섯이 가만히 있다가(hold ms) 손을 놓고 옆으로 멀어지는 시간(recede ms)·릴리가 고개를 떨군 판(bow).
        setFilm((f) => ({ scene: Number(params.scene) || f?.scene || 1, dim: params.dim === true, burst: (f?.burst ?? 0) + (params.burst === true ? 1 : 0), ending: false,
          reveal: Array.isArray(params.reveal) ? (params.reveal as [number, string][]) : undefined,
          recede: Number(params.recede) || undefined, hold: Number(params.hold) || undefined, bow: params.bow === true || undefined }));
        return;
      case 'film-end':
        // 고백이 끝났다(기다리지 않음): 필름이 어두워지며 걷히고(FILM_END_MS) 그 아래 최종 콘솔이 드러난다.
        setFilm((f) => f && { ...f, ending: true });
        return;
      case 'rename-applied':
        // 모든 기기(기다리지 않음): 이후 모든 뷰어는 이름이 바뀐 상태로 그린다.
        setRenamed(true);
        return;
      case 'lock-input':
        // 클라이맥스(메인): ALONE 제출 뒤 입력 차단·빨강.
        setInputLocked(true);
        return;
      case 'memo-flash':
        // 레버 앞 대기(메인, 기다리지 않음): 화면이 지직거리며 에바의 메모 한 줄이 파란 글씨로 뜬다. hold면 off가 올 때까지(그 단계 대사 동안) 남는다(2026-11-16).
        if (isTrue(params.off)) { setHeldFlash((h) => (h === 'memo' ? null : h)); return; }
        if (isTrue(params.hold)) { setHeldMemo(str(params.text) ?? ''); setHeldFlash('memo'); return; }
        void fxApi.flash({ text: str(params.text) ?? '' });
        return;
      case 'lever-ring':
        // 레버 앞 대기(메인, 기다리지 않음): 화면이 다시 지직거리며 링이 끼워진 레버의 전체 모습. hold면 off가 올 때까지 남는다.
        if (isTrue(params.off)) { setHeldFlash((h) => (h === 'ring' ? null : h)); return; }
        if (isTrue(params.hold)) { setHeldFlash('ring'); return; }
        void fxApi.flash({ image: <LeverRig ring className="fx-flash__lever" /> }); // 지금 레버 그림(에바 설계 도면과 같은 LeverRig, 2026-11-15)
        return;
      case 'lever-escape':
        // 탈출 엔딩(레버를 내림, 2026-11-16): start — 『행성』 레버(에바 차례) 지직임 없음, ark — 17-07 뒤 「노아의 방주」·「『노아의 방주』 프로젝트를 실행합니다.」 고정.
        setLeverEscape(params.step === 'ark' ? 'ark' : params.step === 'start' ? 'start' : null);
        return;
      case 'lever-cue':
        // 레버 대기 단계 연출의 시작·끝(서버 leverStage): 그동안 레버 화면의 「노아의 방주」·『행성』 지직임이 쉰다(2026-11-16).
        setLeverCue(isTrue(params.on));
        return;
      case 'nabiya':
        // 에바 2부 나비야 반복곡 상태(서버가 곡을 틀고·멈출 때 보낸다, 기다리지 않음): 'playing'·'paused'면 ‘뇌파 장치’ 실행 버튼 옆에 일시정지/재생 단추, 그 밖(null)이면 숨긴다.
        setNabiya(params.state === 'playing' || params.state === 'paused' ? params.state : null);
        return;
      case 'lever-block':
        // 다시 시도 뒤 레버를 내림(서버 ev.lever.down.blocked, 2026-11-16): 엔딩 대신 레버 화면이 에바 차례(파란 지직·「다른 방법은 언제나 있어.」)로 머문다. 중간으로 되돌리거나 올리면 off.
        setLeverBlock(isTrue(params.on));
        return;
      case 'subtitle':
        setSubtitleOff(params.on === false);
        return;
      case 'heartbeat':
        // 심장 소리 구간 시작·끝(params.on) — 화면이 그 박자로 희미하게 뛴다(레버 대기 6단계 뒤·탈출 엔딩 암전, 끄기는 엔딩 시작·탈출 엔딩 끝).
        setHeartbeat(params.on === false || params.on === 'false' ? 'off' : 'beat');
        return;
      case 'heartbeat-slow':
        // 탈출 엔딩 암전 속(메인, 기다리지 않음): 심장 소리가 점점 느려지다 멈춘다 — 펄스도 같이 느려진다.
        setHeartbeat('slow');
        return;
      case 'signal-burst':
        // 행성 엔딩(메인, 기다리지 않음): 송출 화면의 파형·신호가 한 번 증폭된다.
        setSignalBurst(true);
        window.setTimeout(() => setSignalBurst(false), 1000);
        return;
      case 'ark-noah':
        setArkNoah(params.on === true || params.on === 'true');
        return;
      case 'end-card':
        // 엔딩의 맨 끝(메인, 기다리지 않음): 끝 카드. params.retry(탈출 엔딩)면 "다시 시도해 보겠습니까?" 예·아니오가 따라 나온다.
        // params.rollMs: 크레딧이 다 올라가는 시간 — 서버가 그 뒤에 기록 화면(main.result)으로 바꾸므로 받은 값대로 올린다(없으면 FX_MS.creditsRoll).
        setEndCard({ retry: params.retry === true || params.retry === 'true', credits: params.credits === true || params.credits === 'true', rollMs: Number(params.rollMs) > 0 ? Number(params.rollMs) : undefined });
        return;
      case 'signal-step':
        // 행성 엔딩(메인, 기다리지 않음): 송출 화면 단계를 서버가 정한다 — {step:'intro'|'memo'|'transmit', i}. 정해지면 화면의 타이머는 멈춘다.
        setSignalStep(params.step === 'memo' ? Number(params.i) || 0 : params.step === 'transmit' ? 'transmit' : 'intro');
        return;
      case 'time-up':
        // 제한 시간 종료(모든 방 기기, 기다리지 않음): 검은 덮개가 2초에 걸쳐 덮는다. 입력 중이던 칸은 놓는다.
        (document.activeElement as HTMLElement | null)?.blur?.();
        setTimeUp(true);
        return;
      default:
        if (name.startsWith('love-letters')) {
          // 단계별 글자 연출(love-letters:v-appear|morph-out|morph-back|vanish-a|n-gray|v-ready, awaited). 이름만 있는 'love-letters'는 건너뛰기 폴백(끝난 모습을 한 번에).
          // 단계 이름은 그대로 AloneScreen에 넘긴다 — 화면이 모르는 단계는 바로 ack한다.
          return loveFxPlay(name.split(':')[1] ?? 'all');
        }
        // 그 밖의 awaited 연출은 자리 표시 뒤 ack.
        return placeholderFx(name);
    }
  };
  useRoomKitMessage('fx', onFxMessage);
  fxMessageRef.current = onFxMessage;
  /** love-letters 단계: 화면(AloneScreen)에 단계를 넘기고, 화면의 onFxDone이나 제한 시간에 ack. */
  function loveFxPlay(step: string) {
    loveFxPending.current?.(); // 앞의 대기가 있으면 먼저 끝낸다
    setLoveStep(step);
    // 화면이 없거나 같은 단계가 다시 오면 onFxDone이 오지 않는다 — 기다리지 않는다.
    if (state.name !== 'main.alone' || step === loveStep) return Promise.resolve();
    return new Promise<void>((resolve) => {
      const timer = window.setTimeout(finish, LOVE_FX_TIMEOUT_MS);
      function finish() {
        window.clearTimeout(timer);
        if (loveFxPending.current === finish) loveFxPending.current = null;
        resolve();
      }
      loveFxPending.current = finish;
    });
  }
  /**
   * 시간으로 끝나는 awaited 연출: ms 뒤 `onEnd`를 부르고 ack. `steps`는 그 사이에 실행할 [지연, 동작]들.
   * ui.reset·언마운트·`window.pe.ackFx()`면 남은 단계를 버리고 바로 `onEnd` + ack(cancelTransientFx).
   */
  function timedFx(ms: number, onEnd?: () => void, steps: [number, () => void][] = []) {
    return new Promise<void>((resolve) => {
      const pending = { timers: [] as number[], resolve, onEnd };
      pending.timers = steps.map(([at, run]) => window.setTimeout(run, at));
      pending.timers.push(window.setTimeout(() => {
        pendingFx.current.delete(pending);
        onEnd?.();
        resolve();
      }, ms));
      pendingFx.current.add(pending);
    });
  }
  /** 연출 자리 표시(화면 연출이 없는 awaited fx): ms 뒤에 ack. 이름은 디버그 모드에서만 토스트로 보인다. */
  function placeholderFx(label: string, ms = FX_PLACEHOLDER_MS) {
    setToastMsg({ text: label, dev: true });
    return timedFx(ms, () => setToastMsg((current) => (current?.text === label ? null : current)));
  }
  /** doc-reveal: 대상이 이미 그려져 있으면 다음 틱에, 아니면 그려지는 효과(아래 useEffect)에서 ack. 시간 초과면 그냥 ack. */
  function waitForReveal(target: RevealTarget) {
    return new Promise<void>((resolve) => {
      revealPending.current?.resolve();
      let readyTimer: number | undefined;
      const timer = window.setTimeout(done, REVEAL_TIMEOUT_MS);
      function done() {
        window.clearTimeout(timer);
        if (readyTimer !== undefined) window.clearTimeout(readyTimer);
        if (revealPending.current?.resolve === done) revealPending.current = null;
        resolve();
      }
      revealPending.current = { target, resolve: done };
      if (isRevealed(target, shown.current)) readyTimer = window.setTimeout(done, 0);
    });
  }

  /**
   * vea-open(창 닫힘 뒤 비아가 다시 연다): 잠금·입력칸이 있는 창도 연다 — 암호가 걸린 실행 파일(보안 파일)은 암호 입력창,
   * ‘뇌파 장치’는 파일(+ p2-code면 코드 입력창), 그 밖의 문서(통신 기록·보고서·큐브)는 문서 창. 차례가 아닌 방·아직 열 수 없는 파일은 열지 않는다.
   */
  function veaOpenDoc(id: string) {
    if (!showHome || (part2 && !focused) || noahMemoHeld) return false;
    const d = docs.find((x) => x.id === id);
    if (!d || d.locked || isDocDisabled(d)) return false;
    if (d.kind === 'transmit') {
      openTransmit(d);
      return true;
    }
    if (d.lock) {
      setDoc(null);
      setPassword({ lock: d.lock, codeId: `code:${d.id}`, title: d.title });
      clearAttention(d.id, 'input');
      return true;
    }
    if (d.kind === 'exec') return false;
    showDoc(d);
    // 알렉스 말소된 기록 복구 창(암호창)을 풀지 않고 닫았다면, 문서만 아니라 암호창도 다시 연다(2026-11-14).
    if (d.restoreLock && passwordClosedFor.current === `code:${d.id}` && !read.includes(`code:${d.id}`)) {
      passwordClosedFor.current = null;
      setPassword({ lock: d.restoreLock.lock, codeId: `code:${d.id}`, title: d.restoreLock.title ?? d.title });
      clearAttention(d.id, 'input');
    }
    return true;
  }

  // ── 콘텐츠 파생 ────────────────────────────────────────────
  const folders: FolderContent[] = useMemo(() => roomContent(room, stage, noahMemoBranch), [room, stage, noahMemoBranch]);
  const noahExtraLocked = room === 'noah' && folders.some((f) => f.memoLocked);
  // 폴더 창은 없다: 잠기지 않은 묶음의 문서가 모두 바탕화면에 파일로 뜬다.
  const docs = useMemo(() => folders.filter((f) => !f.item.locked).flatMap((f) => f.docs), [folders]);
  // 열린 문서는 stage가 바뀌면(예: 구역 잠금 해제·통신 기록 복구) 최신 내용으로 다시 찾는다.
  const currentDoc = doc ? docs.find((d) => d.id === doc.id) : null;
  const liveDoc = (noahExtraLocked ? docs.find((d) => d.id === 'memo') : currentDoc) ?? null;
  // 메모 고정: 추가 잠금 중(서버 memoLocked)이거나, 1부 open에서 메모 음성이 시작된 뒤(끝까지 듣고 승인 전송·추가 잠금으로 이어지도록).
  // 음성이 시작되지 않았으면(트리거 유실) 닫을 수 있다 — 다시 열면 재생 트리거를 다시 보낸다.
  const noahMemoHeld = room === 'noah' && (noahExtraLocked || (stage === 'open' && liveDoc?.id === 'memo' && voiceBegun('memo')));
  const loginMode = useMemo(() => (home ? loginModeOf(room, home) : 'disabled'), [room, home?.stage, home?.current, home?.focus]); // eslint-disable-line react-hooks/exhaustive-deps
  // 홈(바탕화면)이 보이는가: 로그인했고 지금 바로 들어갈 수 있는 모드(추가 잠금·2부 차례 아님이면 로그인 화면으로 돌아간다).
  const mainDesktopP2 = room === 'main' && part2;
  const showHome = state.name === 'home' && (mainDesktopP2 || (loggedIn && loginMode === 'direct'));
  useEffect(() => {
    finishReading();
    setHighlight((h) => h && readingDocument(h.doc) ? null : h);
    if (room === 'ophelia' || room === 'noah') { playingDocRef.current = null; setPlayingDoc(null); }
  }, [stage, home?.focus, state.name, resetCount, showHome, liveDoc?.id, transmitOpen]);
  useEffect(() => () => { finishReading(); }, []);
  const transmitDoc = folders.flatMap((f) => f.docs).find((d) => d.kind === 'transmit');
  // 에바 ‘뇌파 장치’: 2부에 열면 파일(BrainDeviceFile), 코드 입력(p2-code)·착용 안내(p2-transmit)·전송 연출(fx brainwave) 동안은 그 위에 뇌파 전송 화면.
  const afterTransmit = stage === 'p2-done' || stage === 'end-design' || (transmitted && stage === 'p2-transmit');
  const transmitStep: TransmitStep | null = transmitLocal ?? (afterTransmit ? null : stage === 'p2-code' ? 'code' : stage === 'p2-transmit' ? 'ready' : null);
  const deviceFileOpen = transmitOpen && Boolean(transmitDoc) && part2;
  // 전송 연출이 "전송 중"인 채로 전송 단계를 지나면(대사를 건너뛰어 brainwave end cue가 빠졌을 때) 완료로 본다 — 닫기가 영영 막히지 않게.
  useEffect(() => {
    if (stage !== 'p2-transmit' && stage !== 'p2-code') setTransmitLocal((l) => (l === 'running' ? 'done' : l));
  }, [stage]);

  // LOVE 완성(엔터 입력 대기, main.alone stage love-ready): ALONE 오답 때 건 입력 차단(lock-input)을 푼다 — 안 풀면 입력 단추가 꺼진 채 멈췄다(2026-11-15 실전).
  const aloneStage = state.name === 'main.alone' ? String(payload.stage ?? '') : '';
  useEffect(() => { if (aloneStage === 'love-ready') setInputLocked(false); }, [aloneStage]);

  // 전원·로그인: state 종류가 바뀔 때.
  const prevStateName = useRef<string | null>(null);
  useEffect(() => {
    const prev = prevStateName.current;
    prevStateName.current = state.name;
    if (state.name !== 'home') {
      readSections.current.clear();
      setDoc(null);
      setPassword(null);
      setTransmitOpen(false);
    } else if (prev !== 'home') setLoggedIn(false); // 재부팅: 로그인 화면으로
    if (state.name !== 'main.alone') {
      loveFxPending.current?.();
      setLoveStep(null);
      setInputLocked(false);
    }
    if (state.name !== 'main.project-id') setIdCheck(null);
    // 안전 모드 진입: 프롤로그 본인 확인 실패 뒤 링으로 넘어오면 경고가 접히고 "SAFE MODE" 뒤 링이 열리며(SafeModeTransition) 아이콘과 사슬이 하나씩 감긴다.
    const enteringSafeMode = prev === 'main.verify' && state.name === 'home';
    setRingIntro(enteringSafeMode);
    setSafeHold(false); // 미리 접어 둔 전환(safemode-fold)이면 지금 갈라진다
    setSafeModeFx(enteringSafeMode && !instantFx);
    if (!enteringSafeMode) safeFoldEarly.current = false;
    if (state.name !== 'main.verify') setVerifyAlert(false);
    if (state.name !== 'main.name') { setConfirmedName(undefined); setVerifyNotice(false); }
    // 비아 소개 뒤 남아 있던 V는 화면(state 종류)이 바뀌면 걷는다(2부 시작 — 서버 orange-v-clear를 놓쳐도).
    if (prev !== null && prev !== state.name) { fxApi.veaClear(); endVeaIntro(); }
    if (state.name !== 'main.name') showNamePrompt();
    // 심장박동은 레버 대기와 암전에서만.
    if (state.name !== 'main.lever' && state.name !== 'idle') setHeartbeat('off');
    if (state.name !== 'main.signal') setSignalStep(undefined);
    // 행성 엔딩 기록 화면(main.result): 크레딧·끝 카드 문구를 걷고 그 화면만 남긴다.
    if (state.name === 'main.result') setEndCard(null);
    setNameError(undefined);
    screenSent.current.clear();
    if (!isScreenState(state.name)) {
      setPower('off');
      return;
    }
    if (state.name === 'main.name') {
      // 프롤로그: 꺼진 채로 입력을 기다린다(main:wake).
      if (prev !== 'main.name') {
        woke.current = false;
        setPower('off');
      }
      return;
    }
    setPower((p) => (p === 'off' ? (bootMs > 0 ? 'booting' : 'on') : p));
  }, [state.name, bootMs]);
  // 지금 부팅 화면을 그리는가(off인데 홈·메인 화면을 받은 첫 렌더 포함 — 로그인 화면이 한 프레임 비치지 않게).
  const booting = power === 'booting' || (power === 'off' && isScreenState(state.name) && state.name !== 'main.name');
  const wake = () => {
    if (woke.current) return;
    woke.current = true;
    rk.trigger(T.main.wake);
    setPower(bootMs > 0 ? 'booting' : 'on');
    // 이름 칸은 서버의 이름 안내 대사가 끝난 뒤에(ui.lock 해제 또는 fx name-ready). 잠금을 받지 못하면 namePromptFallback, 늦어도 namePromptMax 뒤.
    clearNamePromptTimers();
    setNamePrompt('wait');
    namePromptTimers.current = [
      window.setTimeout(() => setNamePrompt((n) => (n === 'wait' ? 'ready' : n)), bootMs + FX_MS.namePromptFallback),
      window.setTimeout(() => setNamePrompt('ready'), bootMs + FX_MS.namePromptMax),
    ];
  };
  useEffect(() => () => clearNamePromptTimers(), []); // eslint-disable-line react-hooks/exhaustive-deps

  // 1부 암호 정답 뒤 stage가 열림(direct)으로 바뀌면 로그인 + 서버 autoOpen.
  useEffect(() => {
    if (pendingLogin.current && loginMode === 'direct') {
      pendingLogin.current = false;
      setLoggedIn(true);
      if (room !== 'main') setLoginFx('unlock'); // 잠금 해제 연출 뒤 바탕화면
    }
  }, [loginMode]);
  // 2부: 조사 차례(focus)가 바뀌면 아직 차례가 오지 않은 방은 로그인 화면으로 돌아간다. 지금 차례인 방과 조사가 끝난 방(done 계열 —
  // 읽기 전용으로 언제든 다시 둘러본다)은 로그인을 그대로 둔다(2026-11-10 플레이테스트).
  const prevFocus = useRef(home?.focus);
  useEffect(() => {
    const prev = prevFocus.current;
    prevFocus.current = home?.focus;
    if (part2 && prev !== home?.focus && loginMode !== 'direct') setLoggedIn(false);
  }, [home?.focus, part2]); // eslint-disable-line react-hooks/exhaustive-deps
  // 로그아웃되면 열려 있던 문서·암호·뇌파 창을 닫는다 — 다시 로그인하면 늘 바탕화면부터(2026-11-13: 예전 창이 다시 뜨던 것).
  useEffect(() => {
    if (loggedIn) return;
    setDoc(null);
    setPassword(null);
    setTransmitOpen(false);
  }, [loggedIn]); // eslint-disable-line react-hooks/exhaustive-deps
  // 알렉스 추가 잠금이 걸리면 열린 문서·암호 창을 닫는다 — 바탕화면 사슬 연출이 문서 창에 가리지 않게(2026-11-13 플레이테스트).
  // 차례가 넘어갈 때는 모든 방에서 보던 문서를 그대로 둔다(2026-11-15). 시스템 메시지는 서버 안내라 둔다.
  const prevExtra = useRef(!!home?.extraLock);
  useEffect(() => {
    const extra = !!home?.extraLock;
    const was = prevExtra.current;
    prevExtra.current = extra;
    if (room === 'main' || !extra || was) return;
    setDoc(null);
    setPassword(null);
  }, [home?.extraLock]); // eslint-disable-line react-hooks/exhaustive-deps
  // 2부: 차례인 방의 바탕화면에 들어간 순간 `<room>:enter`(환청·입장 대사의 기준). focus당 한 번.
  useEffect(() => {
    // booting: 꺼짐(idle)→home으로 처음 넘어온 렌더에는 로그인 해제(setLoggedIn(false))가 아직 반영되지 않아 showHome이 1부 로그인 그대로다 —
    // 이때 보내면 2부 시작과 동시에 로그인 없이 입장 대사가 나온다(2026-11-13 플레이테스트). 부팅이 끝나고 다시 로그인해야 보낸다.
    if (room === 'main' || !part2 || booting || !showHome || !focused || !home?.focus) return;
    if (enteredFocus.current === home.focus) return;
    enteredFocus.current = home.focus;
    rk.trigger(enterTrigger(room));
    // 입장 대사의 잠금(ui.lock)이 닿기 전에 파일을 눌러 대사가 끊기던 틈(2026-11-15, 노아 큐브): 보내는 즉시 투명한 막으로 누름만 막는다(밝기는 그대로).
    // 서버 잠금이 오면 그쪽이 이어 막고, 오지 않으면(이미 들은 입장) ENTER_LOCK_MS 뒤 걷힌다.
    setEntering(true);
    window.setTimeout(() => setEntering(false), ENTER_LOCK_MS); // 의존값이 바뀌어도 지우지 않는다(막이 남지 않게)
  }, [room, part2, booting, showHome, focused, home?.focus, rk]);
  // 메인은 2부에 로그인하지 않는다: 릴리의 방 차례(focus 'main')에 메인 데이터베이스를 처음 만진 순간(포인터·키) `main:enter`. focus당 한 번.
  const touchMain = () => {
    if (room !== 'main' || !part2 || !focused || !home?.focus || state.name !== 'home') return;
    if (enteredFocus.current === home.focus) return;
    enteredFocus.current = home.focus;
    rk.trigger(T.main.enter);
  };
  // 1부 브금: 방 기기(메인 제외)를 건드리면 `<room>:touch` — stage·입력 차례가 바뀔 때마다 한 번. 차례인 방인지는 서버가 판단한다.
  // 1부 차례가 아닌 방의 "아직 승인 순서가 아닙니다" 상자를 누르면: 서버에 순서 안내(음성 "아직 승인 순서가 아닙니다." → 지금 차례 안내)를 요청한다. 대사 길이만큼은 다시 보내지 않는다.
  const askTurn = () => {
    const person = home?.current;
    if (room === 'main' || !isPerson(person) || person === room) return;
    const now = Date.now();
    if (now - askedTurnAt.current < 8000) return;
    askedTurnAt.current = now;
    rk.trigger(approvalTurnTrigger(room, person));
  };
  const touchRoom = () => {
    if (room === 'main' || !home || part2 || power !== 'on') return;
    const key = `${stage}|${home.current ?? ''}`;
    if (touchedKey.current === key) return;
    touchedKey.current = key;
    rk.trigger(touchTrigger(room));
  };

  // doc-reveal: 지금 그려진 문서·화면. 메시지 핸들러(클로저)와 아래 효과가 같은 값을 본다.
  // 문서 = 열린 문서 창, 없으면 ‘뇌파 장치’(파일), 없으면 열린 암호 입력창의 문서(보안 파일).
  const shown = useRef<Shown>({ docId: null, stateName: state.name, sectionId: null, paragraph: null });
  const shownDocId = showHome ? (liveDoc?.id ?? (deviceFileOpen ? transmitDoc!.id : null) ?? (password ? password.codeId.replace(/^code:/, '') : null)) : null;
  const sameDoc = shownDocId === shown.current.docId;
  shown.current = { docId: shownDocId, stateName: state.name, sectionId: sameDoc ? shown.current.sectionId : null, paragraph: sameDoc ? shown.current.paragraph : null };
  // 대상이 그려진 뒤(커밋 후) 기다리던 doc-reveal을 ack한다.
  useEffect(() => {
    const pending = revealPending.current;
    if (pending && isRevealed(pending.target, shown.current)) pending.resolve();
  }, [shownDocId, state.name, showHome]);
  // 문서 창이 바뀌면 이전 문서에 걸린 넘김·스크롤 요청과 복구 줄 차례 등장은 버린다(다시 열면 복구된 줄이 모두 보인다).
  useEffect(() => {
    if (liveDoc?.id === 'report') return;
    setRevealSection(null);
    if (liveDoc?.id !== 'comm') { setRevealParagraph(null); setCommReveal(null); }
  }, [liveDoc?.id]);

  // 연출: 탈출 엔딩 암전(idle/blackout)으로 바뀔 때. 서버 fx `shutdown`으로 이미 재생했으면 건너뛰고, 아니면(건너뛰기 등) 상태 변화에서 자리만 표시한다.
  useEffect(() => {
    if (state.name !== 'idle' || payload.variant !== 'blackout') return;
    // 메인 컴퓨터: 어둠 속 심장 소리에 맞춰 화면 가장자리가 희미하게 뛴다(이미 느려지는 중이면 그대로).
    if (room === 'main') setHeartbeat((h) => (h === 'slow' ? h : 'beat'));
    if (shutdownPlayed.current) {
      shutdownPlayed.current = false;
      return;
    }
    setShuttingDown(true);
    const t = window.setTimeout(() => setShuttingDown(false), 1500);
    return () => window.clearTimeout(t);
  }, [state.name, payload.variant]);

  // 체크포인트가 바뀌면(stage 또는 autoOpen nonce) 새 stage의 필수 항목은 다시 읽어야 하고 완료 트리거도 다시 보낼 수 있어야 한다.
  // 건너뛰기로 같은 stage에 되돌아와도 nonce(체크포인트 번호)가 달라지므로 초기화된다.
  const checkpointKey = home ? `${stage}:${home.autoOpen?.nonce ?? ''}` : '';
  const doneSent = useRef<string | null>(null);
  useEffect(() => {
    const required = new Set(folders.flatMap((f) => f.required));
    setRead((r) => r.filter((x) => !required.has(x)));
    setReadContext({ key: checkpointKey, folders });
    doneSent.current = null;
    checkpointSent.current.clear();
  }, [checkpointKey, folders, resetCount]);

  // 잠금 해제 직후 서버가 지정한 파일을 자동으로 연다(폴더만 지정되면 바탕화면 그대로 — 파일이 이미 모두 보인다). nonce가 바뀔 때만(건너뛰기 ui.reset 뒤에는 다시).
  // 음성 문서(재생 트리거가 있는 문서)는 자동으로 열지 않는다 — 플레이어가 직접 열 때 재생한다(노아 메모 포함, 2026-11-10 플레이테스트).
  const autoOpen = home?.autoOpen ?? null;
  const autoOpenedNonce = useRef<number | null>(null);
  const extraLockRevisit = room === 'ophelia' && stage === 'hidden-available';
  useEffect(() => {
    if (!autoOpen || autoOpenedNonce.current === autoOpen.nonce) return;
    autoOpenedNonce.current = autoOpen.nonce;
    // 노아 추가 잠금(오펠리아 hidden-available): 입력칸 장으로 끌고 가지 않고 보던 창을 그대로 둔다(2026-11-15).
    if (extraLockRevisit) return;
    setPassword(null);
    setDoc(null);
    if (autoOpen.doc) {
      // 잠금 해제 직후 파일까지. 뇌파 전송은 전용 화면.
      const d = docs.find((x) => x.id === autoOpen.doc);
      if (d?.kind === 'transmit') setTransmitOpen(true);
      else if (d && !d.lock && !d.locked && d.kind !== 'exec' && !d.playTrigger) showDoc(d);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpen, resetCount]);

  // 노아 2부: 큐브를 맞춰 stage가 p2-locked → p2-open이 되는 순간, 열려 있는 큐브 창을 닫고 다시 여는 단계 없이 바로 노아의 기록(record2)을 띄운다(2026-11-14).
  // 서버의 vea-open은 stage 상태보다 먼저 와 문서를 못 찾을 수 있어(그러면 플레이어가 창을 닫고 직접 열어야 했다) 클라이언트가 stage 변화에 맞춰 직접 연다.
  const prevNoahStage = useRef(stage);
  useEffect(() => {
    const was = prevNoahStage.current;
    prevNoahStage.current = stage;
    if (room !== 'noah' || was !== 'p2-locked' || stage !== 'p2-open' || openSent.current.has('noah:record2-read')) return;
    const d = docs.find((x) => x.id === 'record2');
    if (d) showDoc(d);
  }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps

  // 구역 단위 음성 문서(노아의 숨겨진 기록): 그 구역을 처음 펼쳤을 때 한 번 재생 트리거(대사 잠금 중이면 풀린 뒤에). 1회용 — 다시 펼치면 글만.
  useEffect(() => {
    if (!showHome || busy || !liveDoc?.sections || !visibleSection) return;
    const section = liveDoc.sections.find((x) => x.id === visibleSection && !x.locked);
    if (!section?.playTrigger) return;
    const key = `${liveDoc.id}#${section.id}`;
    if (!voiceDue(key)) return;
    sendVoice(key, section.playTrigger);
  }, [visibleSection, busy, liveDoc, showHome]); // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * 1부 승인 폴더의 완료: "승인 코드 전송 중… → 전송 완료" 오버레이(ApprovalTransmitOverlay, 약 2.2초)가 끝난 뒤 트리거를 보낸다
   * (메인 링의 패킷·색칠은 그 뒤 서버 fx가 그린다). 그 밖의 완료와 `instantFx`는 바로 트리거.
   */
  const finishFolder = (f: FolderContent, trigger: string) => {
    if (!f.approval || instantFx) {
      rk.trigger(trigger);
      return;
    }
    if (approvalTimer.current !== null) window.clearTimeout(approvalTimer.current);
    setApprovalFx({ id: ++fxSeq.current, person: f.approval, next: f.nextRoom });
    approvalTimer.current = window.setTimeout(() => {
      approvalTimer.current = null;
      setApprovalFx(null);
      rkRef.current.trigger(trigger);
    }, approvalTotalMs(f.nextRoom));
  };
  // 폴더의 필수 작업을 모두 끝내면 완료 트리거를 보낸다("1부 — 알렉스 파일 모두 읽음"). 체크포인트당 한 번.
  useEffect(() => {
    // Resetting read state is asynchronous. Never complete the new checkpoint from
    // the previous render's read array while that reset is still being committed.
    if (readContext?.key !== checkpointKey || readContext.folders !== folders) return;
    for (const f of folders) {
      if (!f.doneTrigger || !f.required.length) continue;
      if (f.required.every((r) => read.includes(r)) && doneSent.current !== f.doneTrigger) {
        doneSent.current = f.doneTrigger;
        finishFolder(f, f.doneTrigger);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [read, folders, rk, readContext, checkpointKey, busy]); // 대사 잠금이 바뀔 때도 다시 본다(빠르게 건너뛴 대사 뒤의 읽음)

  // ── 로그인·폴더·문서·암호 조작 ───────────────────────────────────
  function markRead(id: string) {
    setRead((r) => (r.includes(id) ? r : [...r, id]));
  }
  /** 잠금 정답 처리(암호 입력창·로그인 화면 칸·pe.solve 공용): 읽음 `code:<id>` + 로그인 대기 + 잠금 해제 트리거. */
  function unlock(lock: Lock, codeId: string, login = false) {
    markRead(codeId);
    if (login) pendingLogin.current = true;
    rk.trigger(lock.unlockTrigger);
  }
  /** 문서를 화면에 띄운다(잠금 확인은 호출자가 한다). 음성 문서는 서버에 재생을 요청하고, openTrigger는 처음 열 때 한 번 보낸다. */
  function showDoc(d: DocItem) {
    if (noahMemoHeld && d.id !== 'memo') return;
    setDoc(d);
    clearAttention(d.id); // 짚어 준 대상을 열었다
    if (d.playTrigger && voiceDue(d.id)) {
      // 음성 문서: 처음 열 때 한 번만 서버가 대사를 재생하며 잠근다(1회용). 다시 열면 1부든 2부든 글만 보인다.
      // 보냈는데 재생이 시작되지 않았으면(트리거 유실) VOICE_RESEND_MS 뒤 다시 열 때 다시 보낸다.
      sendVoice(d.id, d.playTrigger);
      if (d.id === 'comm') setCommReveal('c1'); // 1부 통신 기록: 줄은 음성의 강조가 올 때 하나씩 나타난다
    }
    if (d.openTrigger) sendOnce(openSent.current, d.openTrigger);
  }
  /** 에바 ‘뇌파 장치’를 연다(2부 파일 + 단계별 뇌파 전송 화면). 처음 열 때 openTrigger(eva:device-opened). */
  function openTransmit(d: DocItem) {
    setDoc(null);
    setTransmitOpen(true);
    clearAttention(d.id);
    if (d.openTrigger) sendOnce(openSent.current, d.openTrigger);
  }
  /** 연출·복구 API가 지정한 파일을 연다. 잠긴 파일·실행 파일·아직 열 수 없는 파일은 열지 않는다. */
  function openDocById(id: string) {
    if (noahMemoHeld && id !== 'memo') return false;
    const d = docs.find((y) => y.id === id);
    if (!d || d.lock || d.locked || d.kind === 'exec' || isDocDisabled(d)) return false;
    if (d.kind === 'transmit') openTransmit(d);
    else showDoc(d);
    return true;
  }
  /** `disabledUntil` 조건이 아직 차지 않았는가: 'part2'는 2부 stage, 'stage'는 이 stage 내내(서버가 다음 stage로 바꾸면 풀린다). */
  const isDocDisabled = (d: DocItem) => (d.disabledUntil === 'part2' ? !part2 : d.disabledUntil === 'stage') || Boolean(d.requires && !read.includes(d.requires));
  /**
   * 암호 입력을 연다. 2부(stage p2*)에서는 이 방이 조사 차례(`home.focus`)일 때만 받는다 — 2부 잠금은 전부 시작부터 보이므로,
   * 차례를 건너뛰어 풀면 비아의 안내·체크포인트가 앞뒤로 튄다(서버는 phase만 본다).
   */
  const requestPassword = (lock: Lock, codeId: string, title: string) => {
    if (part2 && !focused) {
      notice('error', 'Locked', NOT_FOCUS_TEXT);
      return;
    }
    setPassword({ lock, codeId, title });
    clearAttention(codeId.replace(/^code:/, ''), 'input');
  };
  /** 로그인 버튼(§11.6). */
  const onLogin = () => {
    if (busy) return;
    switch (loginMode) {
      case 'direct':
        setLoggedIn(true); // 2부 로그인: WELCOME BACK 없이 바로 바탕화면(2026-11-14)
        return;
      case 'password':
        // 1부 승인 코드는 로그인 화면의 글자 칸에 바로 넣는다(LoginScreen code → answerLoginCode). 따로 여는 창이 없다.
        return;
      case 'not-turn': {
        // 화면이 이미 순서 안내를 띄우고 있다(로그인 화면) — 창은 띄우지 않고 서버 순서 안내(음성)만 요청한다.
        askTurn();
        return;
      }
      case 'extra-locked':
        // 노아 추가 잠금 중에는 태블릿이 반응하지 않는다(final_scenario 4장).
        return;
      default:
        return;
    }
  };
  const openDoc = (d: DocItem) => {
    if (noahMemoHeld && d.id !== 'memo') return;
    if (isDocDisabled(d)) {
      if (d.disabledText) (room === 'main' ? notYet : (t: string, x: string) => notice('info', t, x, true))(d.desktopName ?? d.title, d.disabledText);
      if (room === 'eva' && d.kind === 'transmit' && !part2 && !busy) rk.trigger(T.eva.deviceLocked); // 1부: 시스템 음성 6-18
      return;
    }
    if (d.kind === 'transmit') {
      // 에바 ‘뇌파 장치’: 2부 파일(복구 실험 결과·비공개 메모·버튼). 코드 입력·착용 안내·전송은 서버 stage에 따라 그 위에 겹친다.
      openTransmit(d);
      return;
    }
    if (d.lock) {
      requestPassword(d.lock, `code:${d.id}`, d.title);
      return;
    }
    if (d.kind === 'exec') {
      // 실행 파일(『행성·탈출』 프로젝트): 체크포인트당 한 번만 보낸다(대사 잠금이 오기 전 연타로 시퀀스가 두 번 돌지 않도록).
      // 실행할 수 없으면 안내만("아직 아니야."). 실행 중인 보안 파일(p2-security)은 아무 반응이 없다.
      if (d.execTrigger) sendOnce(checkpointSent.current, d.execTrigger);
      else if (d.disabledText) (room === 'main' ? notYet : (t: string, x: string) => notice('info', t, x, true))(d.desktopName ?? d.title, d.disabledText);
      return;
    }
    showDoc(d);
  };
  const closeDoc = () => {
    if (noahMemoHeld) return;
    flushReportDwell();
    // 음성 문서는 재생이 끝났을 때(audio.viz off) 읽음이 된다. 닫는 것만으로는 읽음이 아니다 — 단, 재생이 시작된 뒤(또는 끝난 뒤) 지금 재생 중이
    // 아니면 닫을 때 읽음으로 한다(대사를 건너뛰었거나 off가 유실돼도 필독 완료가 막히지 않게).
    // 보고서: 완료 조건 구역이 다 차는 순간 이미 읽음이다(readSection). 닫기는 구역 조건이 없는 stage의 읽음과 빠진 경우의 안전망일 뿐이다.
    // 글 문서는 닫으면 읽음이다(일찍 닫아도). 오래 열어 두는 경우는 아래 TEXT_READ_MS가 먼저 읽음으로 한다.
    if (doc && closeReads(doc)) markRead(doc.id);
    setDoc(null);
    if (liveDoc && docHasOpenInput(liveDoc)) notifyInputClosed();
  };
  /** 이 문서를 지금 닫으면 읽음이 되는가(closeDoc의 기준). */
  const closeReads = (d: DocItem) => {
    if (d.kind === 'audio') return voiceBegun(d.id) && playingDocRef.current !== d.id;
    const requiredSections = room === 'ophelia' && d.id === 'report' ? reportRequiredSections(stage) : [];
    return requiredSections.every((section) => readSections.current.has(section));
  };
  /** 구역 없는 글 문서(에바 설계·흥미로운 생각, 릴리 오래된 기억). */
  const textDoc = (d: DocItem) => d.kind === 'doc' && !d.sections;
  // 글 문서는 닫으면 읽음이고(closeReads), 창을 연 채 TEXT_READ_MS가 지나도 읽음 — 오래 열어 두는 플레이어도 닫기를 기다리지 않는다(승인 전송 연출은 열린 창 위에 뜬다).
  // 대사 잠금 중에는 세지 않고 풀리면 처음부터, 다시 열거나 체크포인트가 바뀌어도 처음부터 센다.
  const liveTextDoc = showHome && liveDoc && textDoc(liveDoc) && !busy ? liveDoc.id : null;
  useEffect(() => {
    if (!liveTextDoc) return;
    const t = window.setTimeout(() => markRead(liveTextDoc), TEXT_READ_MS);
    return () => window.clearTimeout(t);
  }, [liveTextDoc, checkpointKey, resetCount]);
  /** 이 문서 안에 아직 풀지 않은 입력칸이 있는가(알렉스 잠금 줄·오펠리아 보고서 입력칸·노아 큐브). 2부 `<room>:input-closed`의 기준. */
  const docHasOpenInput = (d: DocItem) => {
    if (d.restoreLock) return !read.includes(`code:${d.id}`);
    if (d.input) return reportTriggers(stage).some((t) => !checkpointSent.current.has(t));
    if (d.id === 'cube' && d.kind === 'program') return stage === 'p2-locked' && !checkpointSent.current.has(T.noah.cubeSolved);
    return false;
  };
  /** 암호 입력창을 풀지 않고 닫았다. */
  const closePassword = () => {
    passwordClosedFor.current = password?.codeId ?? null; // 서버가 비아 대사 뒤 vea-open을 보내면 같은 창을 다시 연다(veaOpenDoc)
    setPassword(null);
    notifyInputClosed();
  };
  /** ‘뇌파 장치’(파일·뇌파 전송 화면)를 닫았다(코드 단계에서 풀지 않고 닫으면 입력창 닫힘 알림). */
  const closeTransmit = () => {
    setTransmitOpen(false);
    // 전송이 끝난 뒤 닫으면 다음에 열 때는 전송 화면이 아니라 공동연구 기록 문서(꺼진 실행 버튼)가 열린다(쇼케이스 BrainAfterDemo 승인안).
    setTransmitLocal((l) => (l === 'done' ? null : l));
    if (transmitStep === 'code' && transmitDoc?.lock && !checkpointSent.current.has(transmitDoc.lock.unlockTrigger)) notifyInputClosed();
  };
  /** 암호 입력창 결과. 검증은 PasswordDialog가 하고(matches), 오답이면 입력창이 "틀렸습니다"를 띄운 채 남는다(서버 오답음 `<room>:wrong`). */
  const answerPassword = (result: PasswordResult) => {
    if (!password) return;
    if (result === 'wrong') {
      rk.trigger(wrongTrigger(room));
      return;
    }
    setPassword(null);
    // 문서 잠금·알렉스 잠금 줄이 모두 여기로 온다.
    unlock(password.lock, password.codeId);
  };
  /** 오펠리아 보고서 입력칸: stage별 판정(reportAnswer). */
  const submitReport = (value: string): ReportInputResult => {
    if (busy) return 'locked';
    if (part2 && !focused) {
      // 조사가 끝난 방은 읽기 전용: 트리거·오답음·안내 없이 이미 연 값만 "이미 해제됨".
      if (isP2Done(stage)) return reportAnswer(stage, value) === 'already' ? 'already' : 'locked';
      notice('error', 'Locked', NOT_FOCUS_TEXT);
      return 'locked';
    }
    const r = reportAnswer(stage, value);
    if (r === 'wrong') rk.trigger(wrongTrigger(room));
    if (r === 'wrong' || r === 'already') return r;
    markRead(`code:${reportSection(r)}`);
    sendOnce(checkpointSent.current, r);
    clearAttention('input');
    return 'ok';
  };
  /** 지금 stage에서 보고서 입력칸에 통하는 정답들(디버그 버튼·`window.pe.solve('report')`). */
  const reportValidAnswers = [ANSWERS.report1, ANSWERS.report2, ANSWERS.joint].filter((a) => {
    const r = reportAnswer(stage, a);
    return r !== 'wrong' && r !== 'already';
  });
  // The cube reports presentation completion; only the existing server event opens the record.
  const onCubeSolved = () => {
    if (room !== 'noah' || stage !== 'p2-locked' || !focused || noahExtraLocked) return;
    sendOnce(checkpointSent.current, T.noah.cubeSolved);
  };
  /** 뇌파 전송 코드 → 서버에서 착용 안내 후 자동으로 전송. 오답은 오답음. */
  const onTransmitCode = (result: PasswordResult) => {
    const lock = transmitDoc?.lock;
    if (!lock) return;
    if (result === 'wrong') {
      rk.trigger(wrongTrigger(room));
      return;
    }
    if (result !== 'correct' || busy) return;
    markRead('code:transmit');
    sendOnce(checkpointSent.current, lock.unlockTrigger);
    clearAttention('input');
  };
  /** ‘뇌파 장치’ 버튼(p2-button에서 켜진다) → eva:device-button(체크포인트당 한 번). 디버그의 강제 실행은 낭독 중(p2-device)에도 보낸다. */
  const deviceButtonReady = room === 'eva' && stage === 'p2-button' && focused;
  const onDeviceButton = (force = false) => {
    if (room !== 'eva' || !focused || !(stage === 'p2-button' || (force && stage === 'p2-device'))) return false;
    sendOnce(checkpointSent.current, T.eva.deviceButton);
    clearAttention('button');
    return true;
  };

  // ── 메인 전용 화면의 제출(화면·디버그 버튼·window.pe.solve가 같이 쓴다) ──────────
  /** 프롤로그 이름: 등록된 이름(한글·영문)이면 그 인물의 본인 확인으로(main:name:<p>), 아니면 등록되지 않은 이름. */
  const submitName = (name: string) => {
    const p = nameToPerson(name);
    if (busy) return;
    if (!p) {
      setNameError(UNKNOWN_NAME_TEXT);
      rk.trigger(T.main.nameUnknown); // 서버: 오답음 + "등록되지 않은 이름입니다."
      return;
    }
    setNameError(undefined);
    if (![...screenSent.current].some((t) => t.startsWith('main:name:'))) {
      setConfirmedName(name.trim()); // 서버 인사가 나오는 동안 입력한 이름이 칸에서 깜박인다
      sendOnce(screenSent.current, nameTrigger(p));
    }
  };
  /** 전환부 실행자 신원 확인: 에바면 진행, 다른 팀원이면 확인 화면(클라이언트 전용), 그 밖은 등록되지 않은 이름. */
  const submitProjectId = (name: string) => {
    if (busy) return;
    const branch = projectIdBranch(name);
    const p = nameToPerson(name);
    if (branch === 'ok') sendOnce(screenSent.current, T.main.name2Ok);
    else if (branch && p) {
      setNameError(undefined);
      setIdCheck({ person: p, branch });
      // 2026-11-14: 인사·질문 음성(main:project-intro)은 더 내지 않는다 — 이름을 넣자마자 바로 연출(알렉스·노아 X 반복, 오펠리아·릴리 흐려짐).
    } else {
      setNameError(UNKNOWN_NAME_TEXT);
      rk.trigger(T.main.nameUnknown);
    }
  };
  const aloneMode = payload.mode === 'love' ? 'love' : 'alone';
  useEffect(() => setAloneTried(false), [aloneMode]); // 전환부에서 틀린 것이 클라이맥스 ALONE의 배지를 미리 켜지 않게
  /**
   * ALONE 칸 제출. 전환부: 정답이면 true, 오답이면 false(화면이 "틀렸습니다."를 띄우고 칸을 비운다 — 서버도 "틀렸습니다." 음성, main:alone-wrong-tr).
   * 클라이맥스: ALONE은 더 이상 답이 아니다(한 번만 알린다).
   */
  const submitAlone = (answer: string) => {
    if (aloneMode === 'love') {
      setAloneTried(true);
      sendOnce(screenSent.current, T.main.aloneWrong);
      return undefined;
    }
    if (!matches(answer, ANSWERS.alone)) {
      setAloneTried(true);
      rk.trigger(T.main.aloneWrongTr);
      return false;
    }
    sendOnce(screenSent.current, T.main.aloneOk);
    return true;
  };
  const completeLove = () => sendOnce(screenSent.current, T.main.loveComplete);
  const submitLoveAnswer = () => sendOnce(screenSent.current, T.main.loveSubmit);
  /** 레버 조작(디버그 버튼·window.pe.lever): 트리거만 보낸다. 연결·위치 표시는 서버 state(`main.lever.attached`·`pos`)가 바꾼다. */
  const leverAction = (action: 'attached' | 'detached' | 'down' | 'up' | 'mid') => {
    rk.trigger(T.lever[action]);
  };

  /** 음성이 도는 통신 기록에서 아직 나타나지 않은 줄: 'c1'·'c2'면 그 줄 전부, 'c1-n'·'c2-n'이면 그 뒤의 같은 줄. */
  const commHidden = (d: DocItem) => {
    if (commReveal === null) return undefined;
    const lines = (d.paragraphs ?? []).filter((p) => p.id.startsWith(`${commReveal.slice(0, 2)}-`)).map((p) => p.id);
    return lines.slice(lines.indexOf(commReveal) + 1);
  };

  // 다이얼로그·메시지·토스트(로그인 화면과 메인 전용 화면에도 겹친다).
  const toastEl = toastMsg && (!toastMsg.dev || debug) && (
    <div className="mn-toast" role="status" data-testid="toast" data-dev={toastMsg.dev || undefined}>
      {toastMsg.dev ? `연출: ${toastMsg.text}` : toastMsg.text}
    </div>
  );
  // 힌트 코드 배지(2026-11-14): 서버의 showHintCode는 아직 정의에 없어 클라이언트가 직접 건다. 한 번에 하나만 — 풀고 있는 문제의 코드를 입력창·문서·창에 붙인다.
  // 바탕화면에는 어느 방도 배지를 띄우지 않는다(2026-11-15).
  //  · 알렉스 말소된 기록(MIND): 통신 기록 팝업 · 복구 창.
  //  · 오펠리아 보고서(OPHE·HIDE·SGMT): 보고서 암호 장(content.ts 입력칸이 직접 그린다).
  //  · 노아 큐브(CUBE): 큐브 창. 에바 핸드벨(BELL): 뇌파 장치 코드 창. 릴리(메인) 보안 파일(SECU): 암호창.
  const hintCode: HintCodeState | null = (() => {
    if (room === 'alex' && stage === 'p2-locked' && !read.includes('code:comm')) {
      return password?.codeId === 'code:comm' ? { code: 'MIND', slot: 'dlg-password' } : liveDoc?.id === 'comm' ? { code: 'MIND', slot: 'dlg-doc-comm-log' } : null;
    }
    if (room === 'noah' && stage === 'p2-locked' && liveDoc?.id === 'cube' && !checkpointSent.current.has(T.noah.cubeSolved)) return { code: 'CUBE', slot: 'dlg-cube-program' };
    if (room === 'main' && part2 && password?.codeId === 'code:security') return { code: 'SECU', slot: 'dlg-password' };
    // 에바 2부 뇌파 장치: 암호(핸드벨) 입력 단계 동안 창 오른쪽 아래에 BELL.
    if (room === 'eva' && transmitOpen && transmitDoc && transmitStep === 'code') return { code: 'BELL', slot: 'dlg-transmit' };
    // 메인: 이름 입력(프롤로그)·본인 확인(문제 1)·이름 재입력(신원 확인)·ALONE(본인 확인) 화면의 우하단.
    if (state.name === 'main.name' && namePrompt === 'ready' && power === 'on') return { code: 'NAME', slot: 'name' };
    // 문제 1 본인 확인(프롤로그, 누구 이름이든): SELF — 힌트 없이 스토리카드 1만 뜬다. 실패 경고판(ACCESS DENIED)이 뜨면 숨긴다.
    if (state.name === 'main.verify' && !verifyAlert) return { code: 'SELF', slot: 'verify' };
    if (state.name === 'main.project-id' && !idCheck) return { code: 'WHOU', slot: 'name' };
    // ALONE: 한 번 틀린 뒤에만(전환부는 기기 상태라 새로고침하면 다시 숨는다 — 클라이맥스는 틀린 뒤의 서버 stage로 남는다).
    // 클라이맥스 LOVE(LAST, 스토리카드 15): ALONE을 제출해도 바로 띄우지 않는다 — V 등장·변형·A 소멸·N(노아) 회색 연출이 끝나고 비아가 V를 드래그할 수 있게 한 뒤(서버 stage v-available)부터(2026-11-16).
    if (state.name === 'main.alone' && aloneMode === 'love') return payload.stage !== undefined && payload.stage !== 'start' ? { code: 'LAST', slot: 'alone' } : null;
    if (state.name === 'main.alone' && (aloneTried || (payload.stage !== undefined && payload.stage !== 'start'))) return { code: 'NONE', slot: 'alone' };
    // 문제 16: 엔딩 최종 레버 대기(stage final — 전환부 레버·중단 화면에는 없다). 레버를 내리는 순간부터는 숨긴다. 정답 없는 힌트(LVER).
    if (state.name === 'main.lever' && payload.stage === 'final' && leverPos !== 'down') return { code: 'LVER', slot: 'lever' };
    // 1부 로그인 화면(승인 코드 칸): 방마다 그 방의 코드.
    if (room !== 'main' && !showHome && loginMode === 'password') {
      const code = ({ alex: 'ALEX', ophelia: 'OPHE', noah: 'NOAH', eva: 'EVA', lily: 'LILY' } as Record<string, string>)[room];
      if (code) return { code, slot: 'login' };
    }
    return null;
  })();
  // 비아 상징이 말하는 중: 대사 재생 중(busy)이되 비아가 아닌 사람이 말하는 구간(veaMute — 서버 fx vea-mute)과 환청 동안은 제외.
  const veaTalking = busy && !turnWait && !echoGlitch && !veaMute;
  const baseOverlays = (
    <HintCodeProvider value={hintCode}>
      <PasswordDialog
        key={password?.codeId ?? 'none'}
        open={password !== null}
        title={password?.title}
        centerTitle={password?.codeId === 'code:comm'}
        debug={debug}
        successMs={instantFx ? 0 : undefined}
        prompt={password?.lock.prompt}
        theme={password?.lock.theme}
        part={password?.lock.part}
        layout={password?.lock.layout}
        image={password?.lock.image}
        maxLength={password?.lock.maxLength}
        numeric={password?.lock.numeric}
        answer={password?.lock.answer}
        onResult={answerPassword}
        onClose={closePassword}
      />
      {messages[0] && (
        <SystemMessageDialog
          open
          variant={messages[0].variant}
          title={messages[0].title || undefined}
          bare={messages[0].bare}
          message={messages[0].text}
          room={messages[0].room}
          hideButtons={busy || Boolean(messages[0].auto)}
          onConfirm={() => {
            const ack = messages[0].ack;
            setMessages((m) => m.slice(1));
            if (ack) rk.trigger(ack);
          }}
        />
      )}
      {approvalFx && <ApprovalTransmitOverlay key={approvalFx.id} person={approvalFx.person} next={approvalFx.next} />}
      {toastEl}
      {busy && !turnWait && <div className="mn-busy" data-testid="busy-overlay" aria-label="대사 재생 중" />}
      {entering && !busy && <div className="mn-busy mn-busy--clear" aria-hidden="true" />}
    </HintCodeProvider>
  );
  // 바탕화면 위: 문서·뇌파 전송 + 위의 공통 겹침.
  const overlays = (
    <>
      {liveDoc && (
        <DocumentDialog
          coverHint={room === 'ophelia' ? 'swipe' : undefined} // 보고서 표지 드래그 유도(시안 A, 2026-11-14 승인): 닫힌 표지에서 늘
          key={resetCount}
          open
          doc={liveDoc}
          theme={room === 'ophelia' || room === 'noah' ? room : undefined}
          playing={playingDoc === liveDoc.id}
          closeDisabled={turnWait}
          highlightId={highlight?.doc === liveDoc.id ? highlight.paragraph : null}
          onReadingReady={(paragraph) => {
            if (readingPending.current?.doc === liveDoc.id && readingPending.current.paragraph === paragraph) finishReading();
          }}
          // 장을 넘겨 마지막 장까지 본 구역은 읽음 — 음성 구역(노아의 숨겨진 기록)은 음성이 끝나야 읽음이다(audio.viz).
          onSectionRead={(section) => {
            if (VOICE_SECTIONS.includes(section)) return;
            if (liveDoc.id !== 'report') { readSection(liveDoc.id, section); return; }
            if (readSections.current.has(section) || reportDwell.current.has(section)) return;
            reportDwell.current.set(section, window.setTimeout(() => { reportDwell.current.delete(section); readSection('report', section); }, TEXT_READ_MS));
          }}
          onSectionVisible={(section) => {
            shown.current.sectionId = section;
            setVisibleSection(section);
            const pending = revealPending.current;
            if (pending && isRevealed(pending.target, shown.current)) pending.resolve();
          }}
          // 노아 추가 잠금 재방문: 보고서를 열면 입력칸 장이 아니라 표지부터 보인다(2026-11-21) — 열려 있던 보고서도 보던 장 그대로.
          initialSection={autoOpen?.doc === liveDoc.id && !extraLockRevisit ? autoOpen.section : null}
          revealSection={revealSection}
          revealParagraph={revealParagraph}
          onParagraphShown={(id) => {
            shown.current.paragraph = id;
            const pending = revealPending.current;
            if (pending && isRevealed(pending.target, shown.current)) pending.resolve();
          }}
          hiddenParagraphs={liveDoc.id === 'comm' ? commHidden(liveDoc) : undefined}
          renamed={renamed}
          restoring={commRestoring && liveDoc.id === 'comm'}
          onRestoreLock={() => liveDoc.restoreLock && requestPassword(liveDoc.restoreLock.lock, `code:${liveDoc.id}`, liveDoc.restoreLock.title ?? liveDoc.title)}
          onReportInput={submitReport}
          debugReportAnswers={debug ? reportValidAnswers : undefined}
          reportLang={/[ㄱ-ㅣ가-힣]/.test(reportValidAnswers[0] ?? '') ? 'ko' : 'en'}
          attentionId={attention}
          onClose={closeDoc}
          memoHeld={noahMemoHeld}
          extraLocked={noahExtraLocked}
          cube={{
            canSolve: room === 'noah' && stage === 'p2-locked' && focused,
            solved: room === 'noah' && (stage === 'p2-open' || stage === 'p2-done'),
            inputEnabled: !busy && messages.length === 0 && !password,
            displayOnly: !part2, // 1부의 큐브는 돌아가는 모습만(입력·진행 점·키보드 없음)
            onSolved: onCubeSolved,
            debug,
          }}
        />
      )}
      {deviceFileOpen && (
        // 에바 ‘뇌파 장치’ 파일: 비아 낭독 강조(er-n·pm-n, 장 배치 뒤 ack), 버튼(p2-button) → eva:device-button.
        <BrainDeviceFile
          highlightId={highlight?.doc === 'transmit' ? highlight.paragraph : null}
          onReadingReady={(paragraph) => {
            if (readingPending.current?.doc === 'transmit' && readingPending.current.paragraph === paragraph) finishReading();
          }}
          buttonDisabled={!deviceButtonReady}
          buttonAttention={attention === 'button'}
          renamed={renamed}
          debug={debug && (stage === 'p2-device' || stage === 'p2-button')}
          onSpread={onBrainSpread}
          onButton={() => onDeviceButton(debug)}
          nabiya={nabiya}
          onNabiya={(play) => rk.trigger(play ? T.eva.nabiyaPlay : T.eva.nabiyaPause)}
          onClose={closeTransmit}
          closeDisabled={transmitStep === 'running'}
        />
      )}
      {transmitOpen && transmitDoc && transmitStep && (
        <TransmitScreen step={transmitStep} brainwave={brainwave} lock={transmitDoc.lock} onCode={onTransmitCode} onClose={closeTransmit} debug={debug} successMs={instantFx ? 0 : undefined} />
      )}
      {loginFx && room !== 'main' && <LoginTransition variant={loginFx} person={roomPerson(room)!} onDone={() => setLoginFx(null)} />}
      {baseOverlays}
    </>
  );

  // ── window.pe(복구 API, devtools.ts) ─────────────────────────
  // 매 렌더마다 최신 클로저로 갈아 끼운다. 디버그 버튼과 같은 코드 경로를 쓴다(트리거 이름·읽음 처리·한 번만 보내기 규칙이 같다).
  /** 잠금을 정답 처리한다(PasswordDialog 정답과 같은 경로). */
  const solveLock = (lock: Lock, codeId: string, login = false) => {
    if (part2 && !focused) return false;
    setPassword(null);
    unlock(lock, codeId, login);
    return true;
  };
  /** 인자 없는 `pe.solve()`가 고르는 대상: 지금 화면에 걸려 있는 입력. */
  const solveTargetNow = () => {
    if (password) return 'password';
    if (state.name === 'home') {
      if (!showHome) return 'login';
      if (room === 'main' && stage === 'p2-security-ready') return 'security';
      if (transmitStep === 'code') return 'transmit';
      if (room === 'eva' && stage === 'p2-button') return 'device';
      if (liveDoc?.restoreLock) return 'restore';
      if (liveDoc?.input && reportValidAnswers.length > 0) return 'report';
      if (liveDoc?.id === 'cube') return 'cube';
      return '';
    }
    if (state.name === 'main.name' || state.name === 'main.project-id') return 'name';
    if (state.name === 'main.verify') return 'verify';
    if (state.name === 'main.alone') return aloneMode;
    return '';
  };
  const solve = (target?: string): boolean => {
    switch (target ?? solveTargetNow()) {
      case 'password':
        return password ? solveLock(password.lock, password.codeId) : false;
      case 'restore':
        return liveDoc?.restoreLock ? solveLock(liveDoc.restoreLock.lock, `code:${liveDoc.id}`) : false;
      case 'login': {
        if (state.name !== 'home' || showHome || busy) return false;
        if (loginMode === 'direct') {
          onLogin();
          return true;
        }
        const f = folders[0];
        return loginMode === 'password' && f?.lock ? solveLock(f.lock, `code:${f.item.id}`, true) : false;
      }
      case 'report':
        return room === 'ophelia' && reportValidAnswers.length > 0 && submitReport(reportValidAnswers[0]) === 'ok';
      case 'cube':
        if (room !== 'noah' || stage !== 'p2-locked' || !focused || noahExtraLocked) return false;
        onCubeSolved();
        return true;
      case 'transmit':
        if (transmitStep !== 'code' || !transmitDoc?.lock || busy) return false;
        onTransmitCode('correct');
        return true;
      case 'device':
        // 에바 ‘뇌파 장치’ 버튼(p2-button, 낭독 중이면 p2-device에서도).
        return onDeviceButton(true);
      case 'security': {
        // 메인 보안 파일 4610(릴리의 방 차례 p2-security-ready).
        const sec = docs.find((d) => d.id === 'security');
        return room === 'main' && sec?.lock ? solveLock(sec.lock, 'code:security') : false;
      }
      case 'name':
        if (busy) return false;
        if (state.name === 'main.name') submitName(ANSWERS.name1);
        else if (state.name === 'main.project-id') {
          setIdCheck(null);
          submitProjectId(ANSWERS.name2);
        } else return false;
        return true;
      case 'verify': {
        if (state.name !== 'main.verify') return false;
        sendOnce(screenSent.current, verifyFailedTrigger(isPerson(payload.person) ? payload.person : 'lily'));
        return true;
      }
      case 'alone':
        return state.name === 'main.alone' && aloneMode === 'alone' && submitAlone(ANSWERS.alone) === true;
      case 'love':
        if (state.name !== 'main.alone' || aloneMode !== 'love' || payload.stage !== 'v-available') return false;
        completeLove();
        return true;
      default:
        return false;
    }
  };
  const apiRef = useRef<PeHandlers | null>(null);
  apiRef.current = {
    snapshot: (): PeSnapshot => ({
      room,
      state: { name: state.name, payload },
      stage,
      focus: home?.focus ?? null,
      focused,
      part2,
      power,
      loggedIn,
      loginMode,
      showHome,
      busy,
      doc: liveDoc?.id ?? null,
      password: password?.codeId ?? null,
      transmitOpen,
      deviceFile: deviceFileOpen,
      messages: messages.map((m) => ({ variant: m.variant, title: m.title, text: m.text, ack: m.ack, room: m.room })),
      read,
      debug,
      lever: { attached: leverAttached, armed: leverArmed, pos: leverPos },
      renamed,
      heartbeat,
      transmitStep,
      loveStep,
      inputLocked,
      attention,
      toast: toastMsg?.text ?? null,
      pending: [
        readingPending.current && 'reading',
        revealPending.current && 'reveal',
        ringFxWait.current && 'ring',
        loveFxPending.current && 'love',
        shutdownResolve.current && 'shutdown',
        montageResolve.current && 'montage',
        approvalTimer.current !== null && 'approval',
      ].filter((x): x is string => typeof x === 'string'),
      pendingTimed: pendingFx.current.size,
      veaHold,
      namePrompt,
      safeModeFx: safeModeOverlay,
      readOnly: part2 && !focused && isP2Done(stage),
      voice: Object.fromEntries([...voice.current].map(([k, v]) => [k, v.done ? 'done' : v.started ? 'playing' : 'sent'])),
    }),
    setDebug: (on) => setLocalDebug(on),
    resetUi: () => resetLocalUi(),
    unlockUi: () => unlockLocalUi(),
    closeDialogs: () => {
      setDoc(null);
      setPassword(null);
      setMessages([]);
      setTransmitOpen(false);
      setVeaTurn(null);
    },
    ackFx: () => {
      // 서버가 기다리는 연출을 전부 끝낸 것으로 응답한다.
      finishReading();
      revealPending.current?.resolve();
      ringFxWait.current?.resolve();
      loveFxPending.current?.();
      finishShutdown();
      finishMontage();
      cancelTransientFx();
      setCommRestoring(false);
      setToastMsg(null);
      fxApi.clear();
    },
    clearFx: () => {
      fxApi.clear();
      ghostRef.current?.clear();
      setSafeModeFx(false);
      setSafeHold(false);
      setShipMap(false);
      echoGlitchRef.current = null;
      setEchoGlitch(null);
      setLeverBlock(false);
      setLeverEscape(null);
      setLeverCue(false);
      setHeldFlash(null);
      setToastMsg(null);
      setLoginFx(null);
      setVeaTurn(null);
      setRingFx(null);
      setSignalBurst(false);
      setHeartbeat('off');
      setAttention(null);
      setCommReveal(null);
    },
    openDoc: (id) => openDocById(id),
    markRead: (id) => markRead(id),
    setLogin: (on) => setLoggedIn(on),
    setPower: (p) => setPower(p),
    lever: (action) => {
      if (!['attached', 'detached', 'down', 'up', 'mid'].includes(action)) return false;
      leverAction(action);
      return true;
    },
    trigger: (name, triggerPayload) => {
      if (!name) return false;
      if (triggerPayload === undefined) rk.trigger(name);
      else rk.trigger(name, triggerPayload as Parameters<typeof rk.trigger>[1]);
      return true;
    },
    solve,
  };
  useEffect(() => installPe(apiRef), []);

  // 대기·꺼짐 전환: 켜진 화면(또는 로고 대기)에서 로고 대기·꺼짐으로 바뀔 때만. 꺼진·암전 화면에서는 하지 않는다. 테스트(instantFx)는 건너뛴다.
  const screenKind = screenKindOf();
  const prevScreenKind = useRef(screenKind);
  useEffect(() => { prevScreenKind.current = screenKind; }, [screenKind]);
  const ghostFrom = prevScreenKind.current;
  const ghostTo: PowerTransitionTo | null =
    instantFx || ghostFrom === screenKind || ['dark', 'idle:off', 'idle:blackout'].includes(ghostFrom) ? null
      : screenKind === 'idle:logo' ? 'logo' : screenKind === 'idle:off' ? 'off' : null;
  // 경고 → 안전 모드 전환은 state가 바뀐 첫 렌더부터 덮는다(링이 한 프레임 먼저 비치지 않게 — 효과가 safeModeFx를 켜기 전).
  const enteringSafeMode = prevStateName.current === 'main.verify' && state.name === 'home';
  const safeModeOverlay = room === 'main' && !instantFx && (safeModeFx || enteringSafeMode);

  return (
    <FxProvider value={fxApi}>
      <HintSeenProvider codes={codesSeen}>
      <ArkNoahContext.Provider value={arkNoah}>
      <HintCodeProvider value={hintCode}>
      <VoiceRevealProvider value={voiceCut}>
      <div
        ref={gameRoot}
        className="game"
        data-busy={busy && !turnWait} // 공동 연구 장 넘김 대기 중에는 보고서 버튼(화살표)을 숨기지 않는다
        data-testid="game-root"
        data-power={power}
        data-logged-in={loggedIn}
        data-fx-freeze={freezing || undefined}
        data-attention={attention ?? undefined}
        data-debug={debug || undefined}
        data-film={film ? '' : undefined}
        onKeyDownCapture={(event) => {
          if (timeUp) { event.preventDefault(); event.stopPropagation(); return; }
          touchMain();
          touchRoom();
        }}
        onPointerDownCapture={() => { if (!timeUp) { touchMain(); touchRoom(); } }}
      >
        {/* 대기·꺼짐 전환: 로고 대기·꺼짐으로 바뀌면 앞 화면의 사본이 접혀 사라진다(켜질 때는 부팅 화면). */}
        {/* key: 서버 ui.reset마다 화면을 새로 마운트한다 — 화면 안에 있는 로컬 상태(LOVE 글자·입력 중인 칸·레버·바탕화면 효과)가 건너뛰기 뒤에 남지 않게. */}
        <ScreenGhost ref={ghostRef} kind={screenKind} to={ghostTo}>
          <Fragment key={resetCount}>{renderScreen()}</Fragment>
        </ScreenGhost>
        {/* 기다리는 전체 화면 연출: 어느 state에서든 맨 위에. */}
        {montage && <RenameMontage key={montage} phase={montage} onDone={finishMontage} />}
        {film && <ConfessionFilm cue={film} onDone={() => setFilm(null)} />}
        {/* 영어판: 화면의 문서 글을 그대로 읽는 낭독 구간은 서버가 자막을 꺼 둔다(fx subtitle {on:false} … {on:true}, author.mjs highlightCues). */}
        <EndingSubtitle key={resetCount} html={subtitleOff ? null : subtitle?.html ?? null} css={subtitle?.css ?? ''} params={subtitle?.params} lineIndex={subtitle?.lineIndex} />
        {shutdownOn && <ShutdownOverlay onDone={finishShutdown} />}
        {endCard && <EndCard key={resetCount} retry={endCard.retry} credits={endCard.credits} rollMs={endCard.rollMs} onRetry={() => rk.trigger(T.main.retry)} onNo={() => rk.trigger(T.main.retryNo)} />}
        {veaChoice && <VeaChoice key={veaChoice} kind={veaChoice} onPick={(id) => rk.trigger({ ok: T.main.veaOk, again: T.main.veaAgain, yes: T.main.veaYes, no: T.main.veaNo, found: T.main.veaFound, findAgain: T.main.veaFindAgain }[id] ?? T.main.veaYes)} />}
        {fxLayer}
        {veaWaveOn && veaHold && <VeaIntro speaking={veaTalking} spread={veaSpell} />}
        {echoGlitch && <GlitchLoop color={echoGlitch.color} onTimeout={echoGlitch.hold ? undefined : () => { echoGlitchRef.current = null; setEchoGlitch(null); }} />}
        {safeModeOverlay && <SafeModeTransition hold={safeHold} openAtMs={safeFoldEarly.current ? 0 : undefined} onDone={() => setSafeModeFx(false)} />}
        {shipMap && room === 'main' && <ShipMapScreen lit={COLOR_BOXES} />}
        {debug && (
          <span className="mn-debug-badge" data-testid="debug-badge" aria-label="디버그 모드">
            DEBUG
          </span>
        )}
        {watching.size > 0 && !timeUp && <div className="game-watch" data-testid="watch-overlay" aria-hidden="true" />}
        {timeUp && <div className="game-timeup" data-testid="time-up" aria-hidden="true" />}
      </div>
      </VoiceRevealProvider>
      </HintCodeProvider>
      </ArkNoahContext.Provider>
      </HintSeenProvider>
    </FxProvider>
  );

  // ── state → 화면 ───────────────────────────
  /** 지금 그리는 화면의 종류(대기·꺼짐 전환의 기준). 서버 state가 없을 때의 로고 화면은 로고 대기와 같다. */
  function screenKindOf(): string {
    if (state.name === 'idle') return `idle:${payload.variant === 'off' || payload.variant === 'blackout' || payload.variant === 'planet' ? payload.variant : 'logo'}`;
    if (!isScreenState(state.name)) return 'idle:logo';
    if (state.name === 'main.name' && power === 'off') return 'dark';
    return 'screen';
  }
  function renderScreen() {
    if (state.name === 'idle') {
      const v = payload.variant;
      const variant: PowerVariant = v === 'blackout' || v === 'off' || v === 'planet' ? v : 'logo';
      return (
        <>
          <PowerScreen variant={variant} heartbeat={variant === 'blackout' && room === 'main' ? heartbeat : 'off'} room={variant === 'planet' && roomPerson(room) ? room : undefined} pulse={payload.pulse === true} />
          {shuttingDown && (
            // 건너뛰기 등으로 fx shutdown 없이 암전이 되면 짧게 셧다운을 보여 준다.
            <div data-testid="shutdown-fallback">
              <ShutdownOverlay lineMs={120} />
            </div>
          )}
          {/* 암전 속에서도 토스트는 뜬다(개발용 연출 이름은 디버그 모드에서만). */}
          {!shuttingDown && toastEl}
        </>
      );
    }
    if (!isScreenState(state.name)) return <PowerScreen variant="logo" />;
    // 프롤로그: 꺼진 메인 컴퓨터. 키·포인터 입력 → main:wake → 부팅 → 이름 입력.
    if (state.name === 'main.name' && power === 'off') return <PowerScreen variant="off" onWake={wake} />;
    if (booting) return <BootScreen room={room} durationMs={bootMs} reboot={part2} onDone={() => setPower('on')} />;
    switch (state.name) {
      case 'home':
        return renderHome();
      case 'main.name':
        return (
          <NameEntryScreen mode="prologue" prompt={namePrompt === 'ready'} error={nameError} busy={busy} debug={debug} confirmed={confirmedName} onSubmit={submitName}>
            <SystemMessageDialog open={verifyNotice} bare centered hideButtons title="Identity Check" message="To access the main computer, you must first answer an identity check question." />
            {baseOverlays}
          </NameEntryScreen>
        );
      case 'main.verify': {
        // 무엇을 넣어도, 시간이 끝나도 실패다(플레이어는 답을 알 수 없다). "틀렸습니다 …"는 서버 대사가 맡는다.
        const person = isPerson(payload.person) ? payload.person : 'lily';
        const q = VERIFY[person];
        return (
          <VerifyScreen key={person} person={person} question={q.question} boxes={q.boxes} paused={busy} debug={debug} alert={verifyAlert} onFail={() => sendOnce(screenSent.current, verifyFailedTrigger(person))}>
            {baseOverlays}
          </VerifyScreen>
        );
      }
      case 'main.project-id':
        if (idCheck)
          return (
            <IdentityCheckScreen
              person={idCheck.person}
              branch={idCheck.branch}
              paused={busy}
              debug={debug}
              onBack={() => setIdCheck(null)}
              // 알렉스·노아: X가 저절로 다 찍혀 "틀렸습니다."가 뜨는 순간 — 서버가 "틀렸습니다" 음성을 낸다(다시 들어올 때마다).
              onAutoWrong={() => rk.trigger(projectWrongTrigger(idCheck.person))}
            >
              {baseOverlays}
            </IdentityCheckScreen>
          );
        return (
          <NameEntryScreen mode="project-id" error={nameError} busy={busy} debug={debug} onSubmit={submitProjectId}>
            {baseOverlays}
          </NameEntryScreen>
        );
      case 'main.alone':
        return (
          <AloneScreen
            mode={aloneMode}
            logoV // LOVE 장면의 주황 V는 좌상단 비아 로고로(쇼케이스 lily-love-logo 승인안, 2026-11-14)
            veaSpeaking={veaTalking}
            speaker={speaker}
            stage={String(payload.stage ?? '')}
            inputLocked={inputLocked}
            debug={debug}
            onSubmit={submitAlone}
            onLoveComplete={completeLove}
            onLoveSubmit={submitLoveAnswer}
            fxStep={loveStep}
            onFxDone={() => loveFxPending.current?.()}
          >
            {baseOverlays}
          </AloneScreen>
        );
      case 'main.lever':
        // 전환부 레버 중단 뒤 비아가 나타나면(주황 V·선택지) 레버 화면은 걷고 메인 데이터베이스 바탕화면(1부 끝 모습)을 띄운다(2026-11-15). 누를 수는 없다 — 2부 시작이 다시 부팅한다.
        if (String(payload.stage) === 'disabled' && (veaHold || veaChoice))
          return (
            <MainDatabaseScreen items={roomContent('main', 'db-ready').flatMap((f) => f.docs.map((d) => ({ id: d.id, name: d.desktopName ?? d.title, kind: 'file' as const, tag: DOC_TAG[d.kind], icon: docIcon(d) })))}>
              {baseOverlays}
            </MainDatabaseScreen>
          );
        return (
          <LeverScreen
            armed={leverArmed}
            stage={String(payload.stage ?? 'transition')}
            attached={leverButtons || leverAttached} // 레버 수동활성 ON(실물 레버 고장 대비)이면 연결됨으로 보인다
            heartbeat={heartbeat !== 'off'}
            position={leverPos}
            // 올리기·내리기는 디버그 모드와 상관없이 레버 수동활성 ON(운영자 `lever.buttons.on`)일 때만. 버튼은 트리거만 보내고 표시는 서버 state가 바꾼다.
            onMove={leverButtons ? leverAction : undefined}
            noahSpeaking={echoGlitch?.who === 'noah'} // 노아 환청(glitch who 'noah')이 이어지는 동안 제목의 「탈출」이 「노아의 방주」로 머문다
            evaHold={leverBlock}
            quiet={leverCue}
            escape={leverEscape ?? undefined}
          >
            {heldFlash === 'memo' && <HeldFlash text={heldMemo} />}
            {heldFlash === 'ring' && <HeldFlash image={<LeverRig ring className="fx-flash__lever" />} />}
            {baseOverlays}
          </LeverScreen>
        );
      case 'main.signal':
        return <SignalScreen burst={signalBurst} step={signalStep}>{baseOverlays}</SignalScreen>;
      case 'main.result':
        // 행성 엔딩의 크레딧·끝 카드 뒤(2026-11-17): 기념 사진용 기록 화면 — 값(걸린 시간·힌트 사용 횟수)은 서버가 state에 실어 보낸다.
        return <ResultScreen clearMs={payload.clearMs} hints={payload.hints}>{baseOverlays}</ResultScreen>;
      default:
        return <PowerScreen variant="logo" />;
    }
  }

  function renderHome() {
    // 바탕화면 = 파일 타일. 안 읽은 필독 항목(문서 읽음 `id` 또는 잠금 해제 `code:<id>`)은 "확인 필요", 조건이 안 찬 항목은 흐리게(알림으로 막는 항목은 그대로).
    const items: FileItem[] = folders.filter((f) => !f.item.locked).flatMap((f) => f.docs.map((d) => ({
      id: d.id,
      name: d.desktopName ?? d.title,
      kind: 'file' as const,
      tag: DOC_TAG[d.kind],
      icon: docIcon(d),
      ark: d.ark, // 엔딩 설계도(에바): 바탕화면 이름의 「탈출」도 지직인다(2026-11-16)
      locked: Boolean(d.lock || d.locked) && d.kind !== 'transmit',
      openable: d.kind === 'exec' && Boolean(d.lock) && !d.locked, // 암호로 열 수 있는 실행 파일(보안 파일): 자물쇠는 보이되 흐리게 하지 않는다
      dimmed: isDocDisabled(d) && !d.disabledText, // 알림으로 막는 항목(disabledText)은 흐리게 하지 않는다
      unread: !isDocDisabled(d) && [d.id, `code:${d.id}`].some((r) => f.required.includes(r) && !read.includes(r)), // 순서가 아닌 파일은 표시하지 않는다(통신 기록 → 메모)
      badge: d.badge ?? f.item.badge,
      accent: f.item.accent,
    })));
    const onOpen = (item: { id: string }) => {
      const d = docs.find((d) => d.id === item.id);
      if (d) openDoc(d);
    };
    if (room === 'main') {
      // 메인 로그인 = 안전 모드 링(1부). 중앙 메인 계정은 db-ready에서만 눌리고 암호 없이 홈(메인 데이터베이스). 2부 메인은 링 없이 홈을 바로 띄운다.
      if (!showHome)
        return (
          // "현재 목표" 문구(서버 home.quest)는 메인 1부에 띄우지 않는다(2026-11-10 플레이테스트). 비아 안내 띠도 없앴다.
          <SafeModeRingScreen
            stage={stage}
            panel={home?.panel ?? DEFAULT_PANEL}
            vea={part2}
            veaSpeaking={part2 && veaTalking}
            intro={ringIntro || enteringSafeMode}
            introDelayMs={(ringIntro || enteringSafeMode) && !instantFx && !safeFoldEarly.current ? FX_MS.safeModeOpenAt : 0}
            fx={ringFx}
            onFxDone={(id) => {
              if (ringFxWait.current?.id === id) ringFxWait.current.resolve();
            }}
            onEnter={() => {
              if (busy) return;
              if (loginMode === 'direct') setLoggedIn(true);
              else if (stage === 'safemode') rk.trigger(T.main.approvalsNeeded);
            }}
            onPerson={(p) => {
              // 1부 안전 모드에서 이름표를 누르면(2026-11-14): 지금 차례(입력 차례·기록 확인 중)인 사람이면 그 방으로 가라는 안내, 아니면 "현재 순서가 아닙니다."
              // 이미 승인한 사람·다섯 명 승인 뒤·노아 추가 잠금 중에는 아무 안내도 없다.
              if (busy || stage !== 'safemode') return;
              const panel = home?.panel ?? DEFAULT_PANEL;
              if (panel.approved[p] || panel.extra) return;
              // 음성은 서버(1-22, 1-23…27 — 이미 있는 녹음). 기록 확인 중인 사람은 글만.
              // 확인 버튼 없이 떴다가 RING_NOTICE_MS 뒤 저절로 닫힌다(2026-11-15).
              const say = (text: string) => notice('info', '', text, false, RING_NOTICE_MS);
              if (panel.pending === p) say(`Please check the records in ${PERSON_NAME[p]}'s room.`);
              else if (!panel.pending && panel.current === p) { say(`Please enter the approval code in ${PERSON_NAME[p]}'s room.`); rk.trigger(ringTurnTrigger(p)); }
              else { say('It is not this member\'s turn yet.'); rk.trigger(T.main.ringNotTurn); }
            }}
          >
            {baseOverlays}
          </SafeModeRingScreen>
        );
      // 메인 홈 = 메인 데이터베이스(말풍선 패널 안의 바탕화면 항목, 디자인 PDF p7).
      return (
        <MainDatabaseScreen
          items={items}
          // 2부: 좌상단 비아 상징. 메인은 로그인 개념이 없어서 focused 조건이 필요 없다. 비아 안내 띠([VEA] …)는 없앴다(2026-11-14).
          vea={part2}
          veaSpeaking={part2 && veaTalking}
          attentionId={attention}
          onOpen={onOpen}
        >
          {overlays}
        </MainDatabaseScreen>
      );
    }
    if (!showHome) {
      // 1부 승인 코드: 로그인 화면의 글자 칸(칸 수 = 정답 글자 수). 정답 처리는 암호 입력창(answerPassword)과 같은 길 —
      // 읽음 `code:<폴더>` + 로그인 대기(pendingLogin) + 잠금 해제 트리거. 보낸 뒤에는 서버가 stage를 열 때까지 칸이 채워진 채 잠긴다.
      const loginFolder = folders[0];
      const loginLock = loginFolder?.lock;
      const answerLoginCode = (result: PasswordResult) => {
        if (!loginLock || loginMode !== 'password' || pendingLogin.current) return;
        if (result === 'wrong') {
          rk.trigger(wrongTrigger(room)); // 서버 오답음
          return;
        }
        unlock(loginLock, `code:${loginFolder.item.id}`, true);
      };
      return (
        <LoginScreen
          room={room}
          mode={loginMode}
          part={part2 ? 2 : 1}
          vea={part2 && focused && !veaOff}
          // 비아 상징(V)은 지금 플레이어가 비아와 함께 조사하는 방(focus)에서만 — 이미 끝낸 방의 로그인·바탕화면에는 없다.
          veaSpeaking={part2 && focused && veaTalking}
          code={loginLock ? {
            answer: loginLock.answer,
            layout: loginLock.layout,
            maxLength: loginLock.maxLength,
            numeric: loginLock.numeric,
            onResult: answerLoginCode,
            debug,
            successMs: instantFx ? 0 : undefined,
            disabled: busy,
          } : undefined}
          pending={loginMode === 'password' && pendingLogin.current}
          codeKey={`${checkpointKey}:${resetCount}`}
          onLogin={onLogin}
          onDisabledTouch={() => {
            // 2부 차례가 아닌 방: 화면에는 비아 로고, 말(공통-1·2·3 — 방마다 따로 센다. 3번째 "너랑 말 안 해."는 그 뒤로도 반복)은 서버가 `<room>:not-turn`을 받아 낸다.
            // 로고가 떠 있는 동안의 터치는 보내지도 세지도 않는다.
            if (veaTurn !== null) return;
            veaTurnCount.current += 1;
            setVeaTurn(veaTurnCount.current);
            rk.trigger(notTurnTrigger(room));
          }}
        >
          {veaTurn !== null && <VeaTurnNotice count={veaTurn} onDone={() => setVeaTurn(null)} />}
          {baseOverlays}
        </LoginScreen>
      );
    }
    return (
      <HomeScreen
        // 인물 바탕화면(파스텔 바탕·인물 장식·큰 영문 이름·타일). 알렉스는 우상단에 소모량 패널(파일이 아닌 위젯)이 늘 있다.
        person={roomPerson(room)!}
        items={items}
        // 2부: 이 방이 조사 차례면 비아의 "다음 할 일"(서버 home.quest)을 안내 띠에 글자로 띄운다.
        vea={part2 && focused && !veaOff}
        veaSpeaking={part2 && focused && veaTalking}
        attentionId={attention}
        onOpen={onOpen}
      >
        {room === 'alex' && home?.extraLock && <DesktopChains radial />}
        {room === 'noah' && noahExtraLocked && <DesktopChains radial /> /* 노아 추가 잠금: 메모 뒤로 초록 사슬이 화면 전체로 뻗는다(2026-11-14) */}
        {overlays}
      </HomeScreen>
    );
  }
}
