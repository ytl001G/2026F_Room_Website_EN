import { useEffect, useState, useRef, type CSSProperties, type ReactNode } from 'react';
import {
  AloneScreen,
  BootScreen,
  FxProvider,
  IdentityCheckScreen,
  LeverScreen,
  MainDatabaseScreen,
  NameEntryScreen,
  PasswordDialog,
  PowerScreen,
  SafeModeRingScreen,
  SignalScreen,
  SystemMessageDialog,
  VerifyScreen,
  useFxController,
  type MainDbItem,
} from '../../components';
import { LeverRig } from '../../components/ui/LeverRig';
import { GlitchLoop } from '../../components/fx/Glitch';
import { VERIFY } from '../../game/triggers';
import { NOT_YET_TEXT, roomContent, SECURITY_LOCK } from '../../game/content';
import { DEFAULT_PANEL, PERSON_COLOR, PERSON_NAME, type PanelData, type Person } from '../../game/types';

/**
 * 쇼케이스 미리보기 폭: URL `?w=960`(960~1560)이면 메인 컴퓨터 화면을 그 논리 폭으로 그린다(StageFrame이 기기 비율에 맞춰 폭을 바꾸는 것과 같다).
 * 1280보다 좁으면 가운데에 놓고, 넓으면 1280 틀에 맞춰 줄인다. 없으면 기본 1280.
 */
function StageWidth({ children }: { children: ReactNode }) {
  const raw = Number(new URLSearchParams(window.location.search).get('w'));
  if (!(raw >= 960 && raw <= 1560)) return <>{children}</>;
  const scale = Math.min(1, 1280 / raw);
  return (
    <div style={{ width: 1280, height: 720, background: '#888', overflow: 'hidden' }}>
      <div
        style={{ '--np-screen-w': `${raw}px`, '--np-screen-wn': String(raw), '--np-screen-h': '720px', width: raw, height: 720, marginLeft: Math.max(0, (1280 - raw) / 2), transform: `scale(${scale})`, transformOrigin: 'top left', position: 'relative' } as CSSProperties}
      >
        {children}
      </div>
    </div>
  );
}

function useNotice() {
  const [text, setText] = useState<string | null>(null);
  // "아직 아니야."는 실제 게임처럼 문구만(머리글 없음), 나머지 미리보기 안내는 기존 모양.
  const notice = text ? <SystemMessageDialog open bare={text === NOT_YET_TEXT} title="입력" message={text} onConfirm={() => setText(null)} /> : null;
  return [notice, setText] as const;
}


export function PowerDemo() {
  return (
    <StageWidth>
      <PowerScreen variant="logo" />
    </StageWidth>
  );
}
export function MainStandbyDemo() {
  const [power, setPower] = useState<'off' | 'booting' | 'waiting' | 'ready'>('off');
  const [notice, setNotice] = useNotice();

  useEffect(() => {
    if (power !== 'waiting') return;
    const timer = window.setTimeout(() => setPower('ready'), 1800);
    return () => window.clearTimeout(timer);
  }, [power]);

  if (power === 'off') return <PowerScreen variant="off" onWake={() => setPower('booting')} />;
  if (power === 'booting') return <BootScreen room="main" onDone={() => setPower('waiting')} />;
  return (
    <NameEntryScreen prompt={power === 'ready'} onSubmit={(name) => setNotice(`이름: ${name}`)}>
      {notice}
    </NameEntryScreen>
  );
}

export function BlackoutDemo() {
  return <PowerScreen variant="blackout" note="(탈출 엔딩 — 셧다운 후 암전)" />;
}
/** 2부 재부팅(restarting). 막대가 6초 동안 차고 다시 시작한다(게임에서는 BOOT_MS 1.5초). */
export function BootDemo() {
  const [n, setN] = useState(0);
  return (
    <StageWidth>
      <BootScreen key={n} room="alex" reboot durationMs={6000} onDone={() => setN((x) => x + 1)} />
    </StageWidth>
  );
}
/** 처음 켜질 때(booting, PDF p2). 막대가 6초 동안 차고 다시 시작한다. */
export function BootFirstDemo() {
  const [n, setN] = useState(0);
  return (
    <StageWidth>
      <BootScreen key={n} room="main" durationMs={6000} onDone={() => setN((x) => x + 1)} />
    </StageWidth>
  );
}

/** 안전 모드 링 데모 공통: 상태 하나를 그대로 보여 준다(중앙을 누르면 안내). "현재 목표" 문구는 게임처럼 띄우지 않는다(2026-11-10). */
function RingStill({ stage = 'safemode', panel, quest, vea = false }: { stage?: string; panel: PanelData; quest?: string; vea?: boolean }) {
  const [notice, setNotice] = useNotice();
  return (
    <StageWidth>
      <SafeModeRingScreen stage={stage} panel={panel} quest={quest} vea={vea} onEnter={() => setNotice('메인 계정 → (db-ready면) 메인 데이터베이스')}>
        {notice}
      </SafeModeRingScreen>
    </StageWidth>
  );
}
const ALL_APPROVED = { alex: true, ophelia: true, noah: true, eva: true, lily: true };
/** PDF p6: 노아 추가 잠금(알렉스·오펠리아·노아 승인, 노아 옆 메모, 노아↔오펠리아 점선). */
export function SafeModeRingDemo() {
  // 미리보기 전용: 「풀기」로 추가 잠금을 끝내 초록 사슬이 끊어지는 연출을 보고, 「다시 잠그기」로 되돌린다.
  const [locked, setLocked] = useState(true);
  const approved = { ...DEFAULT_PANEL.approved, alex: true, ophelia: true, noah: true };
  const panel: PanelData = locked ? { ...DEFAULT_PANEL, approved, current: 'noah', extra: 'ophelia' } : { ...DEFAULT_PANEL, approved, current: 'eva' };
  const btn: CSSProperties = { padding: '6px 12px', borderRadius: 6, border: '1px solid #62f98f', background: 'rgba(10,30,16,.85)', color: '#bfffd0', fontSize: 14, cursor: 'pointer' };
  return (
    <div style={{ position: 'relative' }}>
      <RingStill panel={panel} />
      <div style={{ position: 'absolute', left: 12, top: 12, zIndex: 50, display: 'flex', gap: 8 }}>
        <button type="button" style={btn} disabled={!locked} onClick={() => setLocked(false)}>풀기 (사슬 끊어짐)</button>
        <button type="button" style={btn} disabled={locked} onClick={() => setLocked(true)}>다시 잠그기</button>
      </div>
    </div>
  );
}
/** PDF p5: 안전 모드 진입 직후(모두 묶임, 알렉스 NOW). */
export function RingLockedDemo() {
  return <RingStill panel={DEFAULT_PANEL} />;
}
/** 진입 연출(원·사슬이 하나씩 감긴다) — 누를 때마다 다시. */
export function RingIntroDemo() {
  const [n, setN] = useState(0);
  return (
    <StageWidth>
      <SafeModeRingScreen key={n} intro stage="safemode" panel={DEFAULT_PANEL} onEnter={() => setN((x) => x + 1)} />
    </StageWidth>
  );
}
/** 일부 승인: 알렉스 승인, 오펠리아 기록 확인 중(깜박임). */
export function RingPartialDemo() {
  return <RingStill panel={{ ...DEFAULT_PANEL, approved: { ...DEFAULT_PANEL.approved, alex: true }, current: 'ophelia', pending: 'ophelia' }} />;
}
/** 일부 승인: 알렉스·오펠리아·노아 승인, 에바 NOW. */
export function RingEvaTurnDemo() {
  return <RingStill panel={{ ...DEFAULT_PANEL, approved: { ...DEFAULT_PANEL.approved, alex: true, ophelia: true, noah: true }, current: 'eva' }} />;
}
/** 모두 승인: 사슬이 풀리고 중앙이 빛난다(누르면 들어간다). */
export function RingReadyDemo() {
  return <RingStill stage="db-ready" panel={{ approved: ALL_APPROVED, current: '' }} />;
}

export function NameEntryDemo() {
  const [notice, setNotice] = useNotice();
  return (
    <StageWidth>
      <NameEntryScreen onSubmit={(name) => setNotice(`이름: ${name}`)}>{notice}</NameEntryScreen>
    </StageWidth>
  );
}
/** 등록되지 않은 이름: 빨간 테두리·흔들림 + 아래 빨간 글자(제출할 때마다 다시 흔들린다). */
export function NameErrorDemo() {
  const [error, setError] = useState<string | undefined>('등록되지 않은 이름입니다.');
  return (
    <StageWidth>
      <NameEntryScreen error={error} onSubmit={(name) => setError(name === '릴리' ? undefined : '등록되지 않은 이름입니다.')} />
    </StageWidth>
  );
}
export function VerifyDemo() {
  const [notice, setNotice] = useNotice();
  const [n, setN] = useState(0);
  return (
    <StageWidth>
      <VerifyScreen key={n} person="eva" question={VERIFY.eva.question} boxes={VERIFY.eva.boxes} onFail={() => setNotice('main:verify-failed:eva 트리거')}>
        {notice}
        <button type="button" className="mn-btn" style={{ position: 'absolute', right: 16, top: 16 }} onClick={() => setN((x) => x + 1)}>
          (데모) 다시
        </button>
      </VerifyScreen>
    </StageWidth>
  );
}
/** PDF p4: 릴리 본인 확인(넓은 입력칸 + 제한 시간). 카운트다운이 끝나면 실패(빨간 테두리·흔들림·X). */
export function VerifyLilyDemo() {
  const [n, setN] = useState(0);
  return (
    <StageWidth>
      <VerifyScreen key={n} person="lily" question={VERIFY.lily.question} boxes={VERIFY.lily.boxes}>
        <button type="button" className="mn-btn" style={{ position: 'absolute', right: 16, top: 16 }} onClick={() => setN((x) => x + 1)}>
          (데모) 다시
        </button>
      </VerifyScreen>
    </StageWidth>
  );
}
/** 실패 상태를 바로 보기: 2초 뒤 실패. */
export function VerifyFailDemo() {
  const [n, setN] = useState(0);
  return (
    <StageWidth>
      <VerifyScreen key={n} person="lily" question={VERIFY.lily.question} boxes={VERIFY.lily.boxes} seconds={2}>
        <button type="button" className="mn-btn" style={{ position: 'absolute', right: 16, top: 16 }} onClick={() => setN((x) => x + 1)}>
          (데모) 다시
        </button>
      </VerifyScreen>
    </StageWidth>
  );
}
export function ProjectIdDemo() {
  const [notice, setNotice] = useNotice();
  return (
    <StageWidth>
      <NameEntryScreen mode="project-id" onSubmit={(name) => setNotice(`이름: ${name}`)}>
        {notice}
      </NameEntryScreen>
    </StageWidth>
  );
}
export function IdentityCheckDemo() {
  const [n, setN] = useState(0);
  return (
    <StageWidth>
      <IdentityCheckScreen key={n} person="alex" branch="auto-wrong" onBack={() => setN((x) => x + 1)} />
    </StageWidth>
  );
}
/** 오펠리아·릴리: 아무것도 찍히지 않고 화면이 흐려진다(커서만 깜박) → 5초 뒤 다시. */
export function IdentityBlurDemo() {
  const [n, setN] = useState(0);
  return (
    <StageWidth>
      <IdentityCheckScreen key={n} person="ophelia" branch="no-input" onBack={() => setN((x) => x + 1)} />
    </StageWidth>
  );
}

/** 메인 데이터베이스 항목(PDF p7) — content.ts의 메인 stage 그대로(GameApp renderHome과 같은 규칙). */
const mainDbItems = (stage: string): MainDbItem[] =>
  roomContent('main', stage)[0].docs.map((d) => ({ id: d.id, name: d.desktopName ?? d.title, kind: 'file', tag: '실행', locked: Boolean(d.lock || d.locked), badge: d.badge }));
const MAIN_DB_ITEMS = mainDbItems('p2');
/** PDF p7: 메인 데이터베이스(2부 — 실행 파일 + 잠긴 보안 파일 "아직 아니야."). */
export function MainDbDemo() {
  const [notice, setNotice] = useNotice();
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <StageWidth>
      <MainDatabaseScreen items={MAIN_DB_ITEMS} selectedId={selected} onSelect={(item) => setSelected(item.id)} onOpen={(item) => setNotice(item.locked ? NOT_YET_TEXT : `'${item.name}' 실행`)}>
        {notice}
      </MainDatabaseScreen>
    </StageWidth>
  );
}
/** 2부 릴리의 방 차례(p2-security-ready): 보안 파일 NEW·주목 테두리 + V. 보안 파일을 누르면 암호 입력창(힌트 코드는 이 창에 붙는다). */
export function MainDbPart2Demo() {
  const [password, setPassword] = useState(false);
  const [notice, setNotice] = useNotice();
  return (
    <StageWidth>
      <MainDatabaseScreen
        items={mainDbItems('p2-security-ready')}
        attentionId="security"
        vea
        onOpen={(item) => (item.id === 'security' ? setPassword(true) : setNotice(`'${item.name}' 실행`))}
      >
        {notice}
        <PasswordDialog
          open={password}
          title="진짜진짜 기밀정보"
          theme={SECURITY_LOCK.theme}
          part={SECURITY_LOCK.part}
          layout={SECURITY_LOCK.layout}
          image={SECURITY_LOCK.image}
          maxLength={SECURITY_LOCK.maxLength}
          numeric={SECURITY_LOCK.numeric}
          answer={SECURITY_LOCK.answer}
          onResult={(r) => r !== 'wrong' && setPassword(false)}
          onClose={() => setPassword(false)}
        />
      </MainDatabaseScreen>
    </StageWidth>
  );
}
export function AloneDemo() {
  const [notice, setNotice] = useNotice();
  return (
    <AloneScreen
      mode="alone"
      onSubmit={(a) => {
        const ok = a.replace(/\s+/g, '').toUpperCase() === 'ALONE';
        if (ok) setNotice('main:alone-ok 트리거');
        return ok;
      }}
    >
      {notice}
    </AloneScreen>
  );
}
/** 서버 순서(author.mjs ev.main.alone-wrong): V 등장 → V→VEA→EVA → EVA→VEA→V → A 소멸 → N 회색 → V 드래그. */
/** 인물별 대사 버튼이 트는 녹음(이 장면의 줄, 에바는 장면에 대사가 없어 다른 장면의 줄). */
const LINE_OF: Record<Person, string> = { alex: 'alex/15-02', lily: 'lily/15-30', ophelia: 'ophelia/15-29', noah: 'noah/15-03', eva: 'eva/10-15' };
const LOVE_SEQ = ['v-appear', 'morph-out', 'morph-back', 'vanish-a', 'n-gray', 'v-ready'];
export function LoveDemo({ logoV = false, speak = false }: { logoV?: boolean; speak?: boolean } = {}) {
  const [speaker, setSpeaker] = useState<Person | null>(null);
  const runId = useRef(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  /** 대사 녹음을 차례로 튼다(개발 서버의 /__media — 저장소 media/dialogue/cast). 줄마다 그 인물(비아·시스템은 null)이 말하는 중이 된다. 녹음을 못 읽으면 2.5초로 대신한다. */
  const play = async (lines: [Person | null, string][]) => {
    const id = ++runId.current;
    audioRef.current?.pause();
    for (const [who, file] of lines) {
      if (runId.current !== id) return;
      setSpeaker(who);
      await new Promise<void>((done) => {
        const fallback = () => window.setTimeout(done, 2500);
        const audio = new Audio(`/__media/dialogue/cast/${file}.mp3`);
        audioRef.current = audio;
        audio.onended = () => done();
        audio.onerror = fallback;
        audio.onpause = () => { if (runId.current !== id) done(); };
        try { audio.play()?.catch(fallback); } catch { fallback(); }
      });
    }
    if (runId.current === id) setSpeaker(null);
  };
  const stop = () => { runId.current++; audioRef.current?.pause(); setSpeaker(null); };
  useEffect(() => stop, []);
  // 주소 `&step=morph-out` 등: 그 단계부터(앞 단계는 끝난 것으로) 보여 준다(스크린샷용).
  const startStep = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('step');
  const [run, setRun] = useState(0);
  const [stage, setStage] = useState('start');
  const [step, setStep] = useState<string | null>(startStep);
  const [locked, setLocked] = useState(Boolean(startStep));
  const [notice, setNotice] = useNotice();
  const idx = useRef(startStep ? LOVE_SEQ.indexOf(startStep) : -1);
  /** 서버가 하는 일을 흉내 낸다: 다음 단계를 보내고, 다 끝나면 durable state(v-available). */
  const next = () => {
    idx.current += 1;
    if (idx.current < LOVE_SEQ.length) setStep(LOVE_SEQ[idx.current]);
    else setStage('v-available');
  };
  const restart = () => {
    idx.current = -1;
    setStage('start');
    setStep(null);
    setLocked(false);
    setRun((n) => n + 1);
  };
  return (
    <AloneScreen
      key={run}
      mode="love"
      logoV={logoV}
      speaker={speaker}
      veaSpeaking={logoV && step !== null && stage !== 'v-available'}
      stage={stage}
      fxStep={step}
      inputLocked={locked}
      onSubmit={() => {
        if (locked) return;
        setLocked(true); // 서버의 lock-input
        window.setTimeout(next, 1200);
      }}
      onFxDone={() => window.setTimeout(next, 600)}
      onLoveComplete={() => setNotice('main:love-complete 트리거')}
    >
      <div className="mn-row">
        <button type="button" className="mn-btn" onClick={restart}>
          처음부터 다시
        </button>
      </div>
      {speak && (
        <div className="mn-row" aria-label="대사 흉내" style={{ position: 'absolute', left: '50%', bottom: 12, transform: 'translateX(-50%)', zIndex: 80, flexWrap: 'nowrap' }}>
          {(['alex', 'lily', 'ophelia', 'noah', 'eva'] as const).map((p) => (
            <button key={p} type="button" className="mn-btn" style={{ outline: speaker === p ? '2px solid #ffc27a' : undefined }} onClick={() => play([[p, LINE_OF[p]]])}>{PERSON_NAME[p]} 대사</button>
          ))}
          <button type="button" className="mn-btn" onClick={() => play([['alex', 'alex/15-02'], ['noah', 'noah/15-03'], ['noah', 'noah/15-04']])}>15-02~04 (알렉스·노아·노아)</button>
          <button type="button" className="mn-btn" onClick={() => play([['alex', 'alex/15-23'], ['alex', 'alex/15-24'], ['noah', 'noah/15-26'], [null, 'vea/15-27'], ['noah', 'noah/15-28'], ['ophelia', 'ophelia/15-29'], ['lily', 'lily/15-30'], ['noah', 'noah/15-31']])}>15-23~31 (알렉스·노아·오펠리아·릴리…)</button>
          <button type="button" className="mn-btn" onClick={stop}>멈춤</button>
        </div>
      )}
      {notice}
    </AloneScreen>
  );
}
/** 승인 전 미리보기: 대사 치는 인물의 ALONE 글자가 흔들린다(서버 변경 없음 — 메인 자막의 sp-<인물>로 안다). */
export function LoveSpeakDemo() {
  return <LoveDemo logoV speak />;
}
/** 승인 전 미리보기: LOVE 장면의 주황 V를 좌상단 비아 로고로. */
export function LoveLogoDemo() {
  return <LoveDemo logoV />;
}
export function LeverDemo() {
  const [notice, setNotice] = useNotice();
  const [controlsOpen, setControlsOpen] = useState(false);
  const [attached, setAttached] = useState(true);
  const [position, setPosition] = useState<'up' | 'mid' | 'down'>('mid');
  const [manual, setManual] = useState(false); // 레버 수동활성 ON/OFF(운영자) — ON이면 연결됨 + 올리기·내리기
  const [stage, setStage] = useState<'transition' | 'final'>('transition');
  const [escape, setEscape] = useState<'start' | 'ark' | undefined>(undefined); // 탈출 엔딩(레버 내림) 동안
  const [block, setBlock] = useState(false); // 다시 시도 뒤 레버 내림(서버 fx lever-block): 에바 차례로 머문다
  const [noah, setNoah] = useState(false); // 노아 환청 대사 중(서버 fx glitch who noah): 엔딩 제목·안내의 「탈출」이 「노아의 방주」와 번갈아 지직
  return (
    <LeverScreen
      armed
      stage={stage}
      noahSpeaking={noah}
      evaHold={block}
      escape={escape}
      attached={manual || attached}
      position={position}
      // 미리보기: 서버 대신 바로 위치를 바꿔 손잡이가 그 자리에 서는 것까지 보인다.
      onMove={manual ? setPosition : undefined} // 서버 대신 바로 위치를 바꿔 손잡이가 그 자리에 선다
      debug={controlsOpen ? {
        onDown: () => {
          setPosition('down');
          setNotice('lever:down 트리거');
        },
        onUp: () => {
          setPosition('up');
          setNotice('lever:up 트리거');
        },
        onAttach: () => setAttached(true),
        onDetach: () => setAttached(false),
      } : undefined}
    >
      {/* 실제 게임에서는 노아가 말하는 동안 서버 fx glitch(who noah)로 GameApp이 화면 전체에 초록 GlitchLoop를 띄운다 — 미리보기도 같이. */}
      {noah && <GlitchLoop color={PERSON_COLOR.noah} />}
      <button
        type="button"
        className="mn-btn absolute right-4 top-4 z-30"
        aria-expanded={controlsOpen}
        onClick={() => setControlsOpen(!controlsOpen)}
      >
        {controlsOpen ? '조작 숨기기' : '레버 조작'}
      </button>
      <div className="absolute bottom-4 left-4 z-30 flex gap-2">{/* 좌상단은 레버 연결 표시 자리 */}
        <button type="button" className="mn-btn" onClick={() => setManual(!manual)}>{manual ? '레버 수동활성 OFF' : '레버 수동활성 ON'}</button>
        <button type="button" className="mn-btn" onClick={() => setAttached(!attached)}>{attached ? '실물 레버 뽑기' : '실물 레버 꽂기'}</button>
        <button type="button" className="mn-btn" onClick={() => setStage(stage === 'transition' ? 'final' : 'transition')}>{stage === 'transition' ? '엔딩 전으로' : '전환부로'}</button>
        <button type="button" className="mn-btn" aria-pressed={noah} onClick={() => setNoah(!noah)}>{noah ? '노아 말 끝남' : '노아 말하는 중'}</button>
        {stage === 'final' && <button type="button" className="mn-btn" onClick={() => setEscape(escape === undefined ? 'start' : escape === 'start' ? 'ark' : undefined)}>{escape === undefined ? '탈출 엔딩(내림)' : escape === 'start' ? '→ 노아의 방주로 전환' : '탈출 엔딩 끝'}</button>}
        {stage === 'final' && <button type="button" className="mn-btn" aria-pressed={block} onClick={() => setBlock(!block)}>{block ? '레버 중간으로(풀림)' : '다시 시도 뒤 레버 내림'}</button>}
      </div>
      {notice}
    </LeverScreen>
  );
}

/** 레버 대기 연출 모아 보기: 실제 게임과 같은 연출 레이어(useFxController)를 버튼으로 켠다(서버 fx freeze·orange-v·memo-flash·lever-ring·heartbeat). */
export function LeverFxDemo() {
  const { api, layer, freezing } = useFxController();
  return (
    <FxProvider value={api}>
      <div className="game" data-fx-freeze={freezing || undefined}>
        <LeverScreen armed stage="final" position="mid" attached>
          <div className="mn-row" aria-label="연출 테스트 버튼">
            <button type="button" className="mn-btn" onClick={() => void api.freeze()}>freeze</button>
            <button type="button" className="mn-btn" onClick={() => void api.veaAppear()}>orange-v</button>
            <button type="button" className="mn-btn" onClick={() => void api.flash({ text: '근데 만약 이게 실패하면? 그때를 대비해서 계획을 하나 더 만들긴 해야겠다.' })}>메모 스침</button>
            <button type="button" className="mn-btn" onClick={() => void api.flash({ image: <LeverRig ring className="fx-flash__lever" /> })}>레버 도면</button>
          </div>
          <div className="mn-row">
            <button type="button" className="mn-btn" onClick={() => api.heartbeat('beat')}>심장박동 켜기</button>
            <button type="button" className="mn-btn" onClick={() => api.heartbeat('slow')}>심장박동 느리게</button>
            <button type="button" className="mn-btn" onClick={() => api.heartbeat('off')}>심장박동 끄기</button>
          </div>
        </LeverScreen>
        {layer}
      </div>
    </FxProvider>
  );
}
export function SignalDemo() {
  return <SignalScreen />;
}
