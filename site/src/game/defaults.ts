/**
 * 화면·연출의 기본값(시간·거리·크기 상수)을 한곳에 모았다. 시간 길이나 반응 기준을 손볼 때는 이 파일만 고친다.
 * 원래 있던 모듈은 이 값을 가져다 쓰고, 이미 밖으로 내보내던 이름은 그대로 다시 내보낸다(기존 import 유지).
 * 연출 타이밍 묶음 `FX_MS`는 components/fx/timing.ts에 있고 여기서도 다시 내보낸다. 화면 배치 좌표·아트 치수(링·로고·액자)는 그 화면 안에 둔다.
 */
export { FX_MS } from '../components/fx/timing';

// ── 화면 전환·입력 타이밍 ──
export const BOOT_MS = 1500;
export const MORPH_FRAME_MS = 700;
/** 이 거리(px) 이상 움직여야 끌기로 본다(그보다 작으면 탭). */
export const DRAG_MIN_PX = 6;
/** 릴리 로그인: 승인 코드 화면이 뜬 뒤 이만큼 글자 원판을 열지 않으면 L 칸에 누르라는 손가락 손짓을 띄운다(2026-11-15). */
export const WHEEL_HINT_MS = 25000;
/** LOVE가 완성된 뒤 빛나는 시간. 이 뒤에 onLoveComplete를 부른다. */
export const COMPLETE_DELAY_MS = 800;
/** auto-wrong: 'X'가 한 글자씩 찍히는 간격(빠르게 — 칸이 빼곡히 찰 때까지 몰아친다). */
export const AUTO_X_MS = 40;
/** auto-wrong: 찍히는 X 개수 — 입력칸(약 20자)을 넘쳐 앞 글자가 가려질 만큼. */
export const AUTO_X_FILL = 34;
/** auto-wrong: "틀렸습니다." 뒤 이름 입력으로 돌아가기까지. */
export const WRONG_BACK_MS = 2000;
/** no-input: 흐려진 채 기다렸다가 이름 입력으로 돌아가기까지. */
export const NO_INPUT_MS = 5000;
export const VERIFY_SECONDS = 10;
/** 실패 표시(X) 뒤 경고 화면까지. */
export const VERIFY_ALERT_MS = 4000;
export const NAME_MAX = 12;
/** 칸 배치에서 오답이면 흔들림이 끝난 뒤 칸을 비운다(그 사이에 다시 입력하면 비우지 않는다). */
/** 오답 뒤 칸을 비우기까지(빨간 칸이 이만큼 보인다). */
export const PW_CLEAR_MS = 900;

// ── 문서·기록집·큐브 ──
export const REPORT_GLITCH_MS = 900;
/** 빠른 가로 튕김(ebook처럼): 이 시간 안에 이 속도 이상으로 가로로 밀면 선택 대신 장을 넘긴다. */
export const FLICK_MS = 350;
export const FLICK_PX_PER_MS = 0.35;
export const CUBE_TURN_MS = 260;
export const CUBE_SETTLE_MS = 32;
export const CUBE_RESULT_MS = 1800;

// ── 노아 추가 잠금 사슬 ──
/** 고리 간격. */
export const PITCH = 19;
/** 추가 잠금이 풀릴 때 사슬이 끊어져 흩어지는 동안(main.css .mm-chain__half 900ms) 잠긴 칸을 그대로 둔다. */
export const CHAIN_BREAK_MS = 1000;
/** 사슬판 크기. 줄은 마운트마다 무작위로 새로 짠다(상하·좌우 대칭이 되지 않게) — 액자보다 큰 판을 액자 모양으로 잘라 쓴다. */
export const LOCK_W = 640;
export const LOCK_H = 360;
/** 노아 추가 잠금 해제: 초록 사슬 다섯 갈래가 이 간격(ms)으로 차례로 끊어지고, 전체는 NOAH_RELEASE_MS 뒤에 지운다. */
export const NOAH_RELEASE_STEP = 160;
export const NOAH_RELEASE_MS = 1900;

// ── 게임 진행(GameApp) ──
/** doc-reveal 대상이 아직 그려지지 않더라도 이 시간이 지나면 ack한다(잘못된 대상으로 시퀀스가 멈추지 않도록). */
export const REVEAL_TIMEOUT_MS = 3000;
/** 연출 자리 표시 길이(이름만 있고 화면 연출이 없는 awaited fx). 디버그 모드에서만 토스트로 이름을 보인다. */
export const FX_PLACEHOLDER_MS = 2500;
/** 글자 연출 단계의 응답 제한 시간: 화면이 onFxDone을 못 보내도 이 시간이 지나면 서버 시퀀스를 이어 준다. */
export const LOVE_FX_TIMEOUT_MS = 6000;
/** `<room>:input-closed`(2부 입력창 닫힘 알림)의 최소 간격. */
export const INPUT_CLOSED_THROTTLE_MS = 1000;
/** 음성 문서 재생 트리거를 보냈는데 재생이 시작되지 않았을 때(트리거 유실·서버가 받지 않음) 다시 열면 다시 보내기까지의 최소 간격. */
export const VOICE_RESEND_MS = 3000;
/** 글 문서(에바 설계·흥미로운 생각, 릴리 오래된 기억)를 이 시간 동안 열어 두면 읽음이다(닫지 않아도, 그 전에 닫으면 아니다). */
export const TEXT_READ_MS = 5000;
/**
 * 대사 잠금(ui.lock)이 걸린 채 서버 메시지(ui.lock·fx·audio.viz)가 이 시간 동안 하나도 오지 않으면 스스로 푼다 — 중단된 시퀀스·유실된 잠금 해제로
 * "대사 재생 중" 덮개가 영영 남지 않게(가장 긴 대사보다 넉넉히 길다). 재생 중이던 음성 문서는 끝난 것(읽음)으로 본다.
 * 서버가 잠금에 ms(그 잠금 구간의 최대 길이)를 실어 보내면 이 값 대신 그것을 쓴다 — 이 값은 ms가 없는 옛 서버 정의용 기본값이다.
 */
export const BUSY_WATCHDOG_MS = 5 * 60 * 1000;
/** 다른 방의 연출이 끝난 뒤 반투명 막을 걷기까지(연출이 이어질 때 막이 깜빡이지 않게). */
export const WATCH_RELEASE_MS = 300;
