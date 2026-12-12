import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { LoginMode, PasswordLayout } from '../../game/content';
import { normalize } from '../../game/triggers';
import { roomPerson, type Room } from '../../game/types';
import { PasswordForm, PW_CLEAR_MS, type PasswordResult } from '../dialogs/PasswordDialog';
import { PERSON_LATIN } from '../ui/DeskArt';
import { OrbitLogo } from '../ui/OrbitLogo';
import { HintCodeSlot } from '../ui/HintCode';
import { LetterWheelOverlay, useKeepFocusTouch, type WheelOrigin } from '../ui/LetterWheel';
import { VeaBadge } from '../ui/VeaBadge';
import { NoahBookshelf, NOAH_DESK_START, NOAH_SHELF_START } from '../ui/NoahBookshelf';
import { Chain, radialLines } from '../ui/Chain';
import { attachRopes } from '../ui/ropes';
// 알렉스 1부 승인 코드(STAR) 단서 그림 — 원본 파란 빛을 알렉스 빨강으로 바꾼 것(2026-11-13).
import alexStarArt from '../../assets/alex-code/star.png';
import { CHAIN_BREAK_MS, LOCK_W, LOCK_H, WHEEL_HINT_MS } from '../../game/defaults';

/** 로그인 화면에 바로 뜨는 승인 코드 칸(1부 password 모드). 검증은 PasswordForm(`matches`)이 하고 결과만 넘긴다. */
export interface LoginCode {
  /** 정답(노아 이중 칸은 `상단·하단`). 칸 수 = 정답 글자 수(maxLength가 있으면 그 값). */
  answer: string;
  /** text·boxes는 글자 칸 한 줄, noah-dual은 6칸·점·6칸, lily-badge는 LILY 글자 아래에 네 칸. */
  layout?: PasswordLayout;
  maxLength?: number;
  numeric?: boolean;
  onResult: (result: PasswordResult) => void;
  /** 디버그 모드: 정답 처리 버튼. */
  debug?: boolean;
  /** 정답 뒤 잠금 해제 연출 길이(0이면 바로 — 테스트). */
  successMs?: number;
  /** 입력을 받지 않는다(대사 재생 중). */
  disabled?: boolean;
}

export interface LoginScreenProps {
  room: Exclude<Room, 'main'>;
  /** password: 1부 승인 차례(화면의 글자 칸) / direct: 승인된 방·2부 차례(로그인 버튼) / not-turn: 차례 아님 / extra-locked: 노아 추가 잠금 / disabled: 2부 차례 아님 */
  mode: LoginMode;
  part?: 1 | 2;
  /** 2부: 좌상단 비아 상징(VeaBadge — USER 틀 좌상단). */
  vea?: boolean;
  /** 비아가 말하는 중(V가 맥동한다). */
  veaSpeaking?: boolean;
  /** 로그인 버튼(direct·disabled)·잠긴 칸(not-turn·extra-locked)을 눌렀을 때. GameApp이 mode에 따라 메시지를 띄우거나 바로 홈으로 들어간다. */
  onLogin?: () => void;
  /** 2부 차례가 아닌 방(`disabled`)의 화면을 터치했을 때 → GameApp이 VeaTurnNotice를 띄운다. */
  onDisabledTouch?: () => void;
  /** password 모드의 승인 코드 칸. 없으면 빈 칸만 그린다. */
  code?: LoginCode;
  /** 승인 코드를 보냈고 서버가 열어 주기를 기다리는 중: 칸이 정답으로 채워진 채 잠긴다. */
  pending?: boolean;
  /** 이 값이 바뀌면 칸을 비운다(건너뛰기 ui.reset). */
  codeKey?: string | number;
  /** 릴리: 원판을 한 번도 열지 않은 채 이만큼 지나면 L 칸에 손가락 손짓을 띄운다(기본 WHEEL_HINT_MS — 쇼케이스는 짧게). */
  wheelHintMs?: number;
  /** 노아 1부: 승인 코드 판 아래 「BOOKSHELF」 칸(화면 책장)을 보인다. 2026-12-13 — 화면 책장은 쓰지 않기로 해서 기본은 끔(코드는 남겨 둔다). */
  bookshelf?: boolean;
  /** 다이얼로그(안내·비아 차례 아님) 겹쳐 그리기. */
  children?: ReactNode;
}

/** 칸 수: 노아 이중 칸은 [위, 아래], 그 밖은 [n]. */
function cellsOf(code: Pick<LoginCode, 'answer' | 'layout' | 'maxLength'>): number[] {
  if (code.layout === 'noah-dual') return code.answer.split('·').map((s) => code.maxLength ?? normalize(s).length);
  return [code.maxLength ?? normalize(code.answer).length];
}

/** 자물쇠(잠긴 칸 옆). */
function LockMark() {
  return (
    <svg className="login__lock" viewBox="0 0 16 16" aria-hidden="true">
      <rect x="3" y="7" width="10" height="8" rx="1.5" fill="currentColor" />
      <path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

/** 입력을 받지 않는 칸(차례 아님·추가 잠금: 빈 칸 / 전송 대기: 정답이 채워진 칸). CodeBoxes와 같은 모양, 입력칸은 없다. */
function StaticBoxes({ rows, fill = [], status }: { rows: number[]; fill?: string[]; status?: 'ok' }) {
  return (
    <span className="login__static" aria-hidden="true">
      {rows.map((n, i) => (
        <span key={i} className="login__static-row">
          {i > 0 && <span className="mn-pw__dot" />}
          <span className="code-boxes" data-status={status} style={{ '--cb-n': n } as CSSProperties}>
            <span className="code-boxes__row">
              {Array.from({ length: n }, (_, j) => (
                <span key={j} className="code-boxes__cell" data-filled={fill[i]?.[j] ? true : undefined}>
                  {fill[i]?.[j] ?? ''}
                </span>
              ))}
            </span>
          </span>
        </span>
      ))}
    </span>
  );
}


/** 노아 추가 잠금: 메인 링의 초록 사슬(main.css .mm-noah-lock)과 같은 고리로 칸 줄을 감는다. 풀리면(broken) 둘로 끊어져 튕겨 나간다. 손가락이 지나가면 밧줄이 밀렸다가 출렁이며 다시 팽팽해진다(ropes.ts — 이벤트는 액자 판 전체에서 받는다: 사슬 칸은 pointer-events가 없어 아래 칸이 눌린다). */
function NoahLockChains({ broken }: { broken: boolean }) {
  const lines = useMemo(() => radialLines(LOCK_W, LOCK_H, 8), []); // 가운데에서 사방으로 뻗는다(노아 메모와 같은 방식, 2026-11-14)
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => attachRopes(svg.current!, svg.current!.closest('.login__panel') ?? document.body, { sway: true }), []); // 아무 데나 눌러도 모든 줄이 흔들린다
  return (
    <span className="login__chains" data-radial data-testid="login-chains" data-releasing={broken || undefined} aria-hidden="true">
      <span className="login__lockdim" />
      <svg ref={svg} className="mm-noah-lock" data-releasing={broken || undefined} width={LOCK_W} height={LOCK_H} viewBox={`0 0 ${LOCK_W} ${LOCK_H}`}>
        <Chain id="noah" tether lines={lines} away={{ x: 0, y: 1 }} broken={broken} delay={0} />
      </svg>
    </span>
  );
}

/** LILY 글자 칸. onOpen이 있으면 누를 수 있다(글자 원판을 펼친다) — 키보드가 열린 채여도 포커스를 빼앗지 않는다. */
function LilyCodeLabels({ name, onOpen, hint = false }: { name: string; onOpen?: (el: HTMLElement) => void; /** L 칸에 누르라는 손가락 손짓(오펠리아 잠금창 손가락과 같은 모양). */ hint?: boolean }) {
  const ref = useKeepFocusTouch<HTMLSpanElement>();
  return (
    <span
      ref={ref}
      className="login__lily-labels"
      aria-hidden={onOpen ? undefined : true}
      role={onOpen ? 'button' : undefined}
      aria-label={onOpen ? 'Open the letter wheel' : undefined}
      data-open-wheel={onOpen ? '' : undefined}
      data-skb-keep={onOpen ? '' : undefined}
      onPointerDown={onOpen ? (e) => { e.preventDefault(); onOpen(e.currentTarget); } : undefined}
    >
      {Array.from(name, (letter, index) => (
        <span className="login__lily-letter" key={index} data-tap-hint={hint && index === 0 ? '' : undefined}>
          {letter}
          {hint && index === 0 && (
            <svg className="login__tap-hint" viewBox="0 0 24 24" aria-hidden="true" data-testid="lily-tap-hint">
              <path d="M8 13V5a1.5 1.5 0 0 1 3 0v6l4.8 1.2a2.8 2.8 0 0 1 2.2 3l-.5 5.8h-8l-4-5a1.6 1.6 0 0 1 2.5-2Z" />
              <path className="login__tap-trail" d="m14 4 2.4-2M15 7h3.5" />
            </svg>
          )}
        </span>
      ))}
    </span>
  );
}

/** 잠금 화면 왼쪽 USER 틀의 장식(틀 안 USER 표·원형 계기판·아래 줄). 로그인 화면과 USER 카드가 같이 쓴다. */
function UserFrame() {
  return (
    <div className="hud-frame hud-frame--l">
      <span className="hud-tag">USER</span>
      <span className="hud-orbit">
        <span className="hud-orbit__arc hud-orbit__arc--first" />
        <span className="hud-orbit__arc hud-orbit__arc--second" />
        <span className="hud-orbit__marker" />
        <span className="hud-orbit__marker hud-orbit__marker--second" />
      </span>
      <span className="hud-user-rail" />
    </div>
  );
}

/**
 * USER 카드(2026-11-16): 잠금 화면 왼쪽 USER 틀 안의 것만 — 네모 액자·원형 계기판·3D 행성 로고(화살이 지구를 가리킨다, 끌어서 돌린다)·계정 이름 —
 * 을 화면 가운데에 둔다. 엔딩 레버 대기·행성 엔딩의 알렉스·오펠리아·노아·릴리 화면(idle planet). 색은 그 방 로그인 화면과 같다.
 */
export function LoginUserCard({ room, pulse = false, children }: { room: Room; /** 레버 최종 선택 대기: 지구 로고가 하얗게 느리게 점멸한다. */ pulse?: boolean; children?: ReactNode }) {
  const person = roomPerson(room)!;
  const name = PERSON_LATIN[person].toUpperCase();
  return (
    <section className="login login--user" style={{ '--login-ink': `var(--desk-${person}-ink)` } as CSSProperties} data-screen="power" data-variant="planet" data-room={room} data-person={person} data-pulse={pulse || undefined} aria-label={`PLANET·ESCAPE ${name}`}>
      <div className="login__hud" aria-hidden="true"><UserFrame /></div>
      <OrbitLogo className="login__logo" title="" globe />
      <p className="login__person" data-testid="login-name" aria-hidden="true">
        {Array.from(name, (ch, i) => <span key={i}>{ch}</span>)}
      </p>
      {children}
    </section>
  );
}

/**
 * 방 태블릿·릴리의 컴퓨터 로그인 화면(tablet.pdf p1·p3·p5·p7·p9, 2026-11-12 레트로퓨처 계기판으로 다시 그림).
 * 짙은 인물색 바탕에 밝은 파스텔 선·글자. 왼쪽 틀(USER)에 로고와 계정 이름(ALEX), 오른쪽 틀(ACCESS)에 "승인 코드 입력"과
 * 글자 칸(정답 글자 수 — 노아는 6칸·점·6칸)을 모서리 깎은 액자로 두른다. 칸을 눌러 화면 키보드가 올라오면 나머지는 흐려지고
 * "승인 코드 입력"과 칸만 키보드 위 가운데로 온다(desk.css — 키보드 호스트의 data-open).
 * - password: 칸에 바로 입력한다(CodeBoxes — 자판·화상 키보드, Enter·입력으로 제출). 정답 → 잠금 해제 → `code.onResult`, 오답 → 흔들림·빨간 칸·비움.
 * - not-turn·extra-locked: 칸이 흐리게 잠겨 있고, 누르면 `onLogin`(GameApp이 순서·추가 잠금 안내).
 * - direct: 이름과 로그인 버튼. disabled(2부 차례 아님): 버튼이 꺼지고 화면을 터치하면 `onDisabledTouch`(비아 로고 + 음성).
 */
export function LoginScreen({ room, mode: liveMode, part = 1, vea = false, veaSpeaking = false, onLogin, onDisabledTouch, code, pending = false, codeKey, wheelHintMs = WHEEL_HINT_MS, bookshelf = false, children }: LoginScreenProps) {
  // 추가 잠금이 막 풀렸다: 사슬이 끊어지는 동안(CHAIN_BREAK_MS) 잠긴 칸을 그대로 보여 준 뒤 새 모드로.
  const [seenMode, setSeenMode] = useState(liveMode);
  const [releasing, setReleasing] = useState(false);
  if (liveMode !== seenMode) {
    setSeenMode(liveMode);
    setReleasing(seenMode === 'extra-locked');
  }
  useEffect(() => {
    if (!releasing) return;
    const t = window.setTimeout(() => setReleasing(false), CHAIN_BREAK_MS);
    return () => window.clearTimeout(t);
  }, [releasing]);
  const mode: LoginMode = releasing ? 'extra-locked' : liveMode;
  const person = roomPerson(room)!;
  const name = PERSON_LATIN[person].toUpperCase();
  const disabled = mode === 'disabled';
  const codeMode = mode === 'password' || mode === 'not-turn' || mode === 'extra-locked';
  const lilyPairs = room === 'lily' && part === 1 && codeMode;
  // 릴리 1부: LILY 글자 칸을 누르면 글자 원판(NONE 단서 — LetterWheel)을 펼친다(2026-11-15). 키보드가 열린 채여도 되고, 접으면 입력하던 그대로.
  // 누른 LILY 칸 가운데(로그인 판 기준 px — 쇼케이스·스테이지 축소를 되돌려 잰다)에서 펼친다.
  const section = useRef<HTMLElement>(null);
  const [wheelAt, setWheelAt] = useState<WheelOrigin | null>(null);
  // 원판을 한 번이라도 열면 손짓은 다시 띄우지 않는다.
  const [wheelSeen, setWheelSeen] = useState(false);
  const [wheelHint, setWheelHint] = useState(false);
  // 노아 책장(문제 4 — 실물 책장 대신, 2026-12-11): 「책장」 칸을 누르면 원판처럼 화면 전체로 펼친다. 2026-12-13부터 책상에 흩어진 책을 빈 책장에 꽂는다 — 놓아 둔 자리는 닫았다 열어도 남는다.
  const [shelfAt, setShelfAt] = useState<WheelOrigin | null>(null);
  const [desk, setDesk] = useState(NOAH_DESK_START);
  // 책장을 한 번이라도 열면 손짓은 다시 띄우지 않는다(릴리 원판 손짓과 같다, 2026-12-13).
  const [shelfSeen, setShelfSeen] = useState(false);
  const [shelfHint, setShelfHint] = useState(false);
  const openShelf = (el: HTMLElement) => {
    setShelfSeen(true);
    setShelfHint(false);
    setShelfAt(originOf(el));
  };
  useEffect(() => { setDesk(NOAH_DESK_START); }, [codeKey]);
  const originOf = (el: HTMLElement): WheelOrigin | null => {
    const box = section.current;
    if (!box) return null;
    const b = box.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const k = box.offsetWidth / (b.width || 1);
    const x = (r.left + r.width / 2 - b.left) * k;
    const y = (r.top + r.height / 2 - b.top) * k;
    const w = box.offsetWidth;
    const h = box.offsetHeight;
    return { x, y, r: Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) };
  };
  const openWheel = (el: HTMLElement) => {
    setWheelSeen(true);
    setWheelHint(false);
    const at = originOf(el);
    if (at) setWheelAt(at);
  };

  // 로그인 화면 전체가 인물색의 파스텔(desk.css .login의 --login-tint — 인물색에서 섞어 만든다, 2026-11-12).
  const style = { '--login-ink': `var(--desk-${person}-ink)` } as CSSProperties;
  const rows = code ? cellsOf(code) : [room === 'noah' ? 6 : 4, ...(room === 'noah' ? [6] : [])];
  // 오답: 칸이 빨갛게 흔들리는 동안(칸이 비워질 때까지) "승인 코드 입력: ALEX" 자리에 "틀렸습니다."를 띄운다.
  const [wrong, setWrong] = useState(false);
  // 정답을 맞혔다: 잠금 해제 표시 없이 "승인 코드 입력" 자리에 "입력 완료"(2026-11-12). 칸을 비우면(codeKey) 다시 안내로.
  const [solved, setSolved] = useState(false);
  useEffect(() => { setSolved(false); }, [codeKey]);
  const done = solved || pending;
  // 손짓: 승인 코드를 넣는 동안(맞히기 전) 원판을 wheelHintMs 동안 열지 않으면 L 칸에 띄운다. 맞히면 걷는다.
  const hintArmed = lilyPairs && mode === 'password' && !done && !wheelSeen;
  useEffect(() => {
    if (!hintArmed) { setWheelHint(false); return; }
    const t = window.setTimeout(() => setWheelHint(true), wheelHintMs);
    return () => window.clearTimeout(t);
  }, [hintArmed, wheelHintMs]);
  // 노아: 책장을 wheelHintMs 동안 열지 않으면 「BOOKSHELF」 칸에 같은 손가락 손짓.
  const shelfHintArmed = bookshelf && person === 'noah' && mode === 'password' && !done && !shelfSeen;
  useEffect(() => {
    if (!shelfHintArmed) { setShelfHint(false); return; }
    const t = window.setTimeout(() => setShelfHint(true), wheelHintMs);
    return () => window.clearTimeout(t);
  }, [shelfHintArmed, wheelHintMs]);
  // 차례 아님 안내: 누를 때마다 상자를 깜빡인다(key를 바꿔 애니메이션을 처음부터).
  const [notTurnBlink, setNotTurnBlink] = useState(0);
  const wrongTimer = useRef<number | null>(null);
  useEffect(() => () => { if (wrongTimer.current !== null) window.clearTimeout(wrongTimer.current); }, []);
  const onCodeResult = (result: PasswordResult) => {
    if (result === 'wrong') {
      setWrong(true);
      if (wrongTimer.current !== null) window.clearTimeout(wrongTimer.current);
      wrongTimer.current = window.setTimeout(() => { wrongTimer.current = null; setWrong(false); }, PW_CLEAR_MS);
    }
    code?.onResult(result);
  };
  return (
    <section
      ref={section}
      className="login"
      style={style}
      data-screen="login"
      data-room={room}
      data-mode={mode}
      data-part={part}
      data-lily-pairs={lilyPairs || undefined}
      data-person={person}
      // 키보드가 올라오면 승인 코드 칸을 화면 가운데(키보드 위)로 옮기므로, 키보드 호스트가 화면을 따로 올리지 않는다.
      data-skb-nolift=""
      onPointerDown={disabled && onDisabledTouch ? () => onDisabledTouch() : undefined}
    >
      {/* 레트로퓨처 계기판 장식(2026-11-12) — 방탈출이라 단서로 오해할 숫자·코드 같은 글자는 두지 않는다. 눌리지 않는다. */}
      <div className="login__hud" aria-hidden="true">
        <div className="hud-bar">
          <span className="hud-bar__mark" />
          <span className="hud-bar__title">AUTHORIZATION TERMINAL</span>
          <span className="hud-bar__tag">ONLINE</span>
        </div>
        <UserFrame />
        <div className="hud-frame hud-frame--r">
          <span className="hud-access-rail" />
          <span className="hud-tag">ACCESS</span>
        </div>
      </div>
      <div className="login__main">
        {/* 로고: 고리가 행성 둘레를 돈다(2026-11-13 미리보기 — 원본은 한 덩어리라 부분으로 다시 그린 OrbitLogo). */}
        <OrbitLogo className="login__logo" title="" globe={part === 2} /> {/* 2부: 에바 뇌파 뒤 『행성·탈출』 파일처럼 화살이 지구를 가리킨다(2026-11-15) */}
        {!lilyPairs && (
          <p className="login__person" data-testid="login-name" aria-label={name}>
            {Array.from(name, (ch, i) => <span key={i} aria-hidden="true">{ch}</span>)}
          </p>
        )}
        {/* 차례 아님: 승인 코드 판 없이 순서 안내만(lines.md 1-22). */}
        {mode === 'not-turn' ? (
          <div className="login__notturn" data-testid="login-panel" role="status">
            {/* 누르면 상자가 빠르게 두 번 깜빡이고, 서버에 순서 안내(음성)를 요청한다(GameApp onLogin → approval:turn). */}
            <button
              type="button"
              aria-label="Log in"
              className="login__notturn-box"
              // 안내 요청은 누르는 순간에 보낸다: 깜빡임이 안쪽 판을 다시 그리면(key) 손가락 아래 요소가 사라져
              // 이어지는 click이 오지 않는다(실제 터치·마우스에서 소리가 안 나던 원인, 2026-11-13). click은 키보드(Enter·Space)일 때만.
              onPointerDown={() => {
                setNotTurnBlink((n) => n + 1);
                onLogin?.();
              }}
              onClick={(e) => {
                if (e.detail === 0) onLogin?.();
              }}
            >
              {/* 깜빡임은 안쪽 판만 다시 그려 처음부터. */}
              <span className="login__notturn-flash" key={notTurnBlink} data-blink={notTurnBlink > 0 || undefined}>
              <svg className="hud-inset" viewBox="0 0 420 210" preserveAspectRatio="none" aria-hidden="true">
                <rect x="1" y="1" width="418" height="208" rx="22" />
                <rect className="hud-inset__in" x="9" y="9" width="402" height="192" rx="16" />
              </svg>
              <span className="login__notturn-main">It is not your turn for approval yet.</span>
              <span className="login__notturn-sub">Check the order on the main computer.</span>
              </span>
            </button>
          </div>
        ) : (
        /* 승인 코드 안내와 칸은 한 판(login__panel)으로 묶어 오른쪽 틀 가운데에. 로그인 버튼 화면(승인된 방·2부)은 판 없이. */
        <div className={codeMode ? 'login__panel' : 'login__plain'} data-testid="login-panel">
          {codeMode && (
            // 곡선 모서리와 이중선으로 코드 패널을 감싼다.
            <svg className="hud-inset" viewBox="0 0 420 210" preserveAspectRatio="none" aria-hidden="true">
              <rect x="1" y="1" width="418" height="208" rx="22" />
              <rect className="hud-inset__in" x="9" y="9" width="402" height="192" rx="16" />
            </svg>
          )}
          {/* 노아 추가 잠금: 승인 코드 액자 전체가 초록 사슬에 묶여 있다(메인 링과 같은 사슬). */}
          {codeMode && mode === 'extra-locked' && <NoahLockChains broken={releasing} />}
          <h1 className="login__title" data-testid="login-account" aria-label={codeMode ? `${done ? 'Code entered' : 'Enter approval code'}: ${name}` : name}>
            {codeMode && wrong ? (
              <span className="login__wrong" data-testid="login-wrong">Incorrect.</span>
            ) : codeMode && done ? (
              <span className="login__label login__done" data-testid="login-done">Code entered</span>
            ) : codeMode ? (
              <span className="login__label">Enter approval code</span>
            ) : null}
          </h1>
          {person === 'alex' && mode === 'password' && (
            // 알렉스 승인 코드 단서(2026-11-13): 안내 띠 아래 상자 안에 그림만. 다른 두 도형을 겹쳐 이 모양을 맞추는 문제다. 키보드가 오르면 판과 함께 옮겨진다.
            // 같은 그림 두 개 → 가운데 점 ← : 두 개를 겹쳐 합친다는 표시.
            // 화살표는 각 그림의 한가운데에서 시작해 가운데 점으로 모인다(상자 크기에 맞춘 좌표 — desk.css .login__clue 350×89).
            <div className="login__clue" aria-hidden="true">
              <img className="login__clue-art" src={alexStarArt} alt="" draggable={false} />
              <span className="login__clue-gap" />
              <img className="login__clue-art" src={alexStarArt} alt="" draggable={false} />
              <svg className="login__clue-merge" viewBox="0 0 350 89">
                <path className="login__clue-line" d="M67.5 44.5H150M279.5 44.5H197" />
                <path className="login__clue-head" d="M149 36.5L164 44.5L149 52.5ZM198 36.5L183 44.5L198 52.5Z" />
                <circle className="login__clue-head" cx="173.5" cy="44.5" r="5" />
              </svg>
            </div>
          )}
          {mode === 'password' ? (
            <div className="login__code" data-pending={pending || undefined}>
              {lilyPairs && <LilyCodeLabels name={name} onOpen={mode === 'password' ? openWheel : undefined} hint={wheelHint && hintArmed} />}
              {code && !pending ? (
                <PasswordForm
                  key={codeKey}
                  theme={person}
                  layout={code.layout && code.layout !== 'text' ? code.layout : 'boxes'}
                  answer={code.answer}
                  maxLength={code.maxLength}
                  numeric={code.numeric}
                  onResult={onCodeResult}
                  onSolved={() => setSolved(true)}
                  debug={code.debug}
                  successMs={code.successMs}
                  disabled={code.disabled}
                />
              ) : (
                <StaticBoxes rows={rows} fill={pending && code ? code.answer.split('·').map(normalize) : []} status={pending ? 'ok' : undefined} />
              )}
            </div>
          ) : codeMode ? (
            // 차례가 아니거나 추가 잠금: 칸이 잠겨 있다. 누르면 안내(GameApp onLogin).
            <button type="button" className="login__locked" aria-label="Log in" onClick={() => onLogin?.()}>
              {lilyPairs ? (
                <span className="login__locked-code">
                  <LilyCodeLabels name={name} />
                  <StaticBoxes rows={rows} />
                </span>
              ) : <StaticBoxes rows={rows} />}
              <LockMark />
            </button>
          ) : (
            <button type="button" className="login__btn" disabled={disabled} onClick={() => onLogin?.()}>
              Log in
            </button>
          )}
        </div>
        )}
        {bookshelf && person === 'noah' && mode === 'password' && (
          // 노아 책장 칸: 승인 코드 판 바깥, 판 바로 아래(2026-12-13). 누르면 키보드는 내려가고 책장이 펼쳐진다.
          <button type="button" className="login__shelf-tile" data-testid="noah-shelf-open" aria-label="Open the bookshelf" data-tap-hint={shelfHint || undefined} onClick={(e) => openShelf(e.currentTarget)}>
            <span className="login__shelf-mini" aria-hidden="true">
              {NOAH_SHELF_START.map((id) => <i key={id} data-book={id} />)}
            </span>
            <span className="login__shelf-label">BOOKSHELF</span>
            {shelfHint && (
              <svg className="login__tap-hint" viewBox="0 0 24 24" aria-hidden="true" data-testid="noah-shelf-hint">
                <path d="M8 13V5a1.5 1.5 0 0 1 3 0v6l4.8 1.2a2.8 2.8 0 0 1 2.2 3l-.5 5.8h-8l-4-5a1.6 1.6 0 0 1 2.5-2Z" />
                <path className="login__tap-trail" d="m14 4 2.4-2M15 7h3.5" />
              </svg>
            )}
          </button>
        )}
      </div>
      {/* 힌트 코드: 오른쪽 ACCESS 틀 오른쪽 아래 모서리(옛 꺾쇠 장식 자리) */}
      <HintCodeSlot name="login" />
      {/* 2부 차례가 아닌 방(disabled)에는 비아가 떠 있지 않다 — 터치하면 VeaTurnNotice로 날아왔다 간다. */}
      {vea && !disabled && (
        <VeaBadge speaking={veaSpeaking} />
      )}
      {wheelAt && <LetterWheelOverlay origin={wheelAt} onClosed={() => setWheelAt(null)} />}
      {shelfAt && (
        <LetterWheelOverlay origin={shelfAt} onClosed={() => setShelfAt(null)} testId="noah-shelf-over" accent="var(--c-noah)">
          <NoahBookshelf state={desk} onChange={setDesk} />
        </LetterWheelOverlay>
      )}
      {children}
    </section>
  );
}
