import { useEffect, useState, type ReactNode } from 'react';
import {
  AccessDeniedAlert,
  DocumentDialog,
  FxProvider,
  HomeScreen,
  LeverScreen,
  LoginScreen,
  NameEntryScreen,
  PowerScreen,
  RenameMontage,
  SafeModeRingScreen,
  SafeModeTransition,
  ScreenGhost,
  VerifyScreen,
  VeaTurnNotice,
  FX_MS,
  useFxController,
} from '../../components';
import { docIcon } from '../../components/screens/HomeScreen';
import { roomContent } from '../../game/content';
import { VERIFY } from '../../game/triggers';
import { DEFAULT_PANEL } from '../../game/types';

/**
 * 2026-11-10 플레이테스트 개정 연출 미리보기(스크린샷용 — 주소 해시 `&…`로 처음 상태를 고른다). 서버에 트리거를 보내지 않는다.
 * fx-alert · fx-safemode · fx-vea-hold · fx-power(&to=logo|off) · fx-rename-bg(&phase=last-record|all-records) · fx-name-prompt(&prompt=0|1) · fx-blur(&doc=…)
 */
const hashParam = (key: string) => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get(key);

function Controls({ children }: { children: ReactNode }) {
  return (
    <div style={{ position: 'absolute', left: 8, top: 8, zIndex: 90, display: 'flex', gap: 6, flexWrap: 'wrap' }} aria-label="데모 조작" data-demo-controls>
      {children}
    </div>
  );
}
function Btn({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="mn-btn" style={{ fontSize: 13, padding: '4px 10px' }} onClick={onClick}>
      {children}
    </button>
  );
}
/** 해시 `&ui=0`이면 데모 조작 버튼을 숨긴다(스크린샷). */
const showUi = () => hashParam('ui') !== '0';
/**
 * 해시 `&freeze=<ms>`: 마운트 뒤 그 시간에 문서의 모든 CSS 애니메이션을 멈춘다(헤드리스 스크린샷이 연출 한가운데를 찍도록).
 * 멈춘 뒤의 타이머(onDone 등)는 그대로 돈다 — 연출 길이보다 짧은 시간을 쓴다.
 */
function useFreezeAt() {
  useEffect(() => {
    const at = Number(hashParam('freeze'));
    if (!(at > 0)) return;
    // 헤드리스의 가상 시간은 할 일이 없으면 건너뛰어 프레임이 그려지지 않는다 — 프레임을 계속 요청해 CSS 애니메이션 시계를 실제처럼 흐르게 한다.
    let raf = 0;
    const tick = () => { raf = window.requestAnimationFrame(tick); };
    tick();
    // 헤드리스는 프레임 없이 시간을 건너뛰어 애니메이션 시계가 멈춰 있을 수 있다 — 멈출 때 각 애니메이션의 시각을 직접 맞춘다
    // (애니메이션이 `&from=<ms>`(기본 0)에 시작했다고 보고 at - from).
    const from = Number(hashParam('from') ?? 0);
    const t = window.setTimeout(() => {
      window.cancelAnimationFrame(raf);
      document.getAnimations().forEach((a) => { a.pause(); a.currentTime = Math.max(0, at - from); });
      if (hashParam('anim') === '1') {
        // 스크린샷 디버그: 멈춘 애니메이션 목록을 화면 아래에 적는다.
        const pre = document.createElement('pre');
        pre.style.cssText = 'position:fixed;left:0;bottom:0;z-index:9999;background:#fff;color:#000;font:11px monospace;max-height:50vh;overflow:hidden;margin:0';
        pre.textContent = document.getAnimations().map((a) => `${(a as CSSAnimation).animationName} t=${Math.round(Number(a.currentTime))} ${a.playState} ${(a.effect as KeyframeEffect | null)?.target?.className ?? ''}`).join('\n');
        document.body.appendChild(pre);
      }
    }, at);
    return () => { window.clearTimeout(t); window.cancelAnimationFrame(raf); };
  }, []);
}

/** 본인 확인 실패 경고(ACCESS DENIED): 붉은 비네트·주사선·테두리 경고판 — 동심원·깜박임 없음. */
export function AlertDemo() {
  useFreezeAt();
  return (
    <div className="game">
      <VerifyScreen person="lily" question={VERIFY.lily.question} boxes={VERIFY.lily.boxes} paused>
        <AccessDeniedAlert />
      </VerifyScreen>
    </div>
  );
}

/** 경고 → 안전 모드 전환: 경고판이 접히고 "SAFE MODE"가 찍힌 뒤 링 화면이 갈라져 열리고, 원과 사슬이 감긴다. */
export function SafeModeTransitionDemo() {
  useFreezeAt();
  const [run, setRun] = useState(0);
  const [on, setOn] = useState(true);
  return (
    <div className="game">
      <SafeModeRingScreen key={run} stage="safemode" panel={{ ...DEFAULT_PANEL, current: 'alex' }} intro introDelayMs={FX_MS.safeModeOpenAt}>
        {on && <SafeModeTransition onDone={() => setOn(false)} />}
      </SafeModeRingScreen>
      {showUi() && (
        <Controls>
          <Btn onClick={() => { setRun((n) => n + 1); setOn(true); }}>다시</Btn>
        </Controls>
      )}
    </div>
  );
}

/** 비아 등장(orange-v): 띠가 모여 V → 소개 대사 내내 남는다 → orange-v-clear로 걷힌다. `&turn=1`이면 2부 차례 아님 알림(같은 V 등장, 짧게). */
export function VeaHoldDemo() {
  useFreezeAt();
  if (hashParam('turn') === '1')
    return (
      <div className="game">
        <LoginScreen room="noah" mode="disabled" part={2} vea>
          <VeaTurnNotice count={1} />
        </LoginScreen>
      </div>
    );
  return <VeaHoldInner />;
}
function VeaHoldInner() {
  const { api, layer, freezing } = useFxController();
  useEffect(() => { void api.veaAppear(); }, [api]);
  return (
    <FxProvider value={api}>
      <div className="game" data-fx-freeze={freezing || undefined}>
        <LeverScreen armed={false} stage="disabled" attached />
        {showUi() && (
          <Controls>
            <Btn onClick={() => void api.veaAppear()}>orange-v</Btn>
            <Btn onClick={() => api.veaClear()}>orange-v-clear</Btn>
          </Controls>
        )}
        {layer}
      </div>
    </FxProvider>
  );
}

/** 대기·꺼짐 전환: 바탕화면(문서가 열린 채)이 `&delay` ms 뒤 로고 대기(&to=logo) 또는 꺼짐(&to=off)으로 바뀐다. */
export function PowerTransitionDemo() {
  useFreezeAt();
  const to = hashParam('to') === 'off' ? 'off' : 'logo';
  const delay = Number(hashParam('delay') ?? 600);
  const [run, setRun] = useState(0);
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    setIdle(false);
    const t = window.setTimeout(() => setIdle(true), delay);
    return () => window.clearTimeout(t);
  }, [run, delay]);
  const docs = roomContent('eva', 'open')[0].docs;
  const memo = docs.find((d) => d.id === 'memo2')!;
  return (
    <div className="game">
      <ScreenGhost kind={idle ? `idle:${to}` : 'screen'} to={idle ? to : null}>
        {idle ? (
          <PowerScreen variant={to} />
        ) : (
          <HomeScreen person="eva" items={docs.map((d) => ({ id: d.id, name: d.desktopName ?? d.title, kind: 'file' as const, icon: docIcon(d) }))}>
            <DocumentDialog open doc={memo} />
          </HomeScreen>
        )}
      </ScreenGhost>
      {showUi() && (
        <Controls>
          <Btn onClick={() => setRun((n) => n + 1)}>다시</Btn>
        </Controls>
      )}
    </div>
  );
}

/** 이름 치환 몽타주 바탕: 차분한 어둠 + 느리게 흐르는 잔 노이즈·주사선(글리치는 이름 글자에만). */
export function RenameBackdropDemo() {
  useFreezeAt();
  const phase = hashParam('phase') === 'all-records' ? 'all-records' : 'last-record';
  const [run, setRun] = useState(0);
  return (
    <div className="game">
      <div className="mn-screen" />
      <RenameMontage key={`${phase}-${run}`} phase={phase} />
      {showUi() && (
        <Controls>
          <Btn onClick={() => setRun((n) => n + 1)}>다시</Btn>
        </Controls>
      )}
    </div>
  );
}

/** 프롤로그 이름 입력: 부팅 뒤 로고만(&prompt=0) → 이름 안내 음성이 끝나면 안내·입력칸이 페이드인(&prompt=1, 기본은 1.5초 뒤). */
export function NamePromptDemo() {
  useFreezeAt();
  const fixed = hashParam('prompt');
  const [prompt, setPrompt] = useState(fixed === '1');
  useEffect(() => {
    if (fixed !== null) return;
    const t = window.setTimeout(() => setPrompt(true), 1500);
    return () => window.clearTimeout(t);
  }, [fixed]);
  return (
    <div className="game">
      <NameEntryScreen mode="prologue" prompt={prompt} />
    </div>
  );
}

/** 문서 뒤 흐림: 바탕화면 위에 문서 창(&doc=memo2|last-record|report|cube…, &room=eva|lily|ophelia|noah). */
export function BlurDemo() {
  const room = (hashParam('room') ?? 'eva') as 'eva' | 'lily' | 'ophelia' | 'noah' | 'alex';
  const stage = hashParam('stage') ?? (room === 'ophelia' ? 'private' : room === 'noah' ? 'p2-locked' : 'open');
  const docs = roomContent(room, stage).flatMap((f) => f.docs);
  const doc = docs.find((d) => d.id === (hashParam('doc') ?? docs[0]?.id)) ?? docs[0];
  return (
    <div className="game">
      <HomeScreen person={room} items={docs.map((d) => ({ id: d.id, name: d.desktopName ?? d.title, kind: 'file' as const, icon: docIcon(d) }))}>
        {doc && <DocumentDialog open doc={doc} theme={room === 'ophelia' || room === 'noah' ? room : undefined} />}
      </HomeScreen>
    </div>
  );
}
