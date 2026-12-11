import { useEffect, useState, type ReactNode } from 'react';
import {
  BrainDeviceFile,
  ConfessionFilm,
  FILM_SCENES,
  type FilmCue,
  DocumentDialog,
  EndCard,
  FxProvider,
  HomeScreen,
  LeverScreen,
  LoginScreen,
  LoginTransition,
  PowerScreen,
  RenameMontage,
  ResultScreen,
  SafeModeRingScreen,
  ShutdownOverlay,
  SignalScreen,
  TransmitScreen,
  VeaTurnNotice,
  VeaIntro,
  VEA_SPELL_MS,
  FX_MS,
  useFxController,
  type BrainwavePhase,
  type RingFx,
  type TransmitStep,
} from '../../components';
import { LeverRig } from '../../components/ui/LeverRig';
import { roomContent } from '../../game/content';
import { docIcon } from '../../components/screens/HomeScreen';
import { DEFAULT_PANEL, PEOPLE, type PanelData } from '../../game/types';

/** 데모 조작 버튼 묶음(화면 위 왼쪽). */
function Controls({ children }: { children: ReactNode }) {
  return (
    <div style={{ position: 'absolute', left: 8, top: 8, zIndex: 80, display: 'flex', gap: 6, flexWrap: 'wrap', maxWidth: 900 }} aria-label="데모 조작">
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
/** 1280×720 게임 화면 틀(.game) — 연출 레이어가 이 안에 겹친다. */
function Game({ children, freeze = false }: { children: ReactNode; freeze?: boolean }) {
  return (
    <div className="game" data-fx-freeze={freeze || undefined}>
      {children}
    </div>
  );
}

/** 공통 연출 놀이터: useFx() API를 버튼으로 부른다. */
export function FxPlaygroundDemo() {
  const { api, layer, freezing } = useFxController();
  const [black, setBlack] = useState(false);
  const [wave, setWave] = useState(false);
  const [spell, setSpell] = useState(false);
  const [talk, setTalk] = useState(false);
  return (
    <FxProvider value={api}>
      <Game freeze={freezing}>
        <LoginScreen room="eva" mode="direct" part={2} /> {/* 배경만: 비아 첫 등장 장면처럼 좌상단 비아 상징 없이 */}
        <Controls>
          <Btn onClick={() => void api.glitch()}>glitch</Btn>
          <Btn onClick={() => void api.glitch({ kind: 'noah', ms: 700 })}>glitch(noah)</Btn>
          <Btn onClick={() => void api.freeze()}>freeze</Btn>
          {/* 게임처럼: V가 다 나타나고 FX_MS.veaWaveDelay 뒤 물결 */}
          <Btn onClick={() => { setWave(false); void api.veaAppear().then(() => window.setTimeout(() => setWave(true), FX_MS.veaWaveDelay)); }}>orange-v (+물결)</Btn>
          <Btn onClick={() => { setSpell(true); window.setTimeout(() => setSpell(false), VEA_SPELL_MS.fold - VEA_SPELL_MS.v); }}>줄여서 V.E.A.</Btn>
          <Btn onClick={() => setTalk((v) => !v)}>비아 말하기 {talk ? '끄기' : '켜기'}</Btn>
          <Btn onClick={() => { setWave(false); api.veaClear(); }}>orange-v-clear</Btn>
          <Btn onClick={() => void api.flash({ text: '[근데 만약 이게 실패하면? 그때를 대비해서 계획을 하나 더 만들긴 해야겠다.]' })}>memo-flash</Btn>
          <Btn onClick={() => void api.flash({ image: <LeverRig ring className="fx-flash__lever" /> })}>lever-ring</Btn>
          <Btn onClick={() => void api.transition(() => {})}>fade 전환</Btn>
          <Btn
            onClick={() => {
              setBlack(!black);
              api.blackout(!black, !black ? '(자막은 그대로 보인다)' : undefined);
            }}
          >
            암전 {black ? '끄기' : '켜기'}
          </Btn>
          <Btn onClick={() => api.heartbeat('beat')}>심장박동</Btn>
          <Btn onClick={() => api.heartbeat('slow')}>느려짐</Btn>
          <Btn onClick={() => api.heartbeat('off')}>심장 끄기</Btn>
        </Controls>
        {layer}
        {wave && <VeaIntro speaking={talk} spread={spell} />}
      </Game>
    </FxProvider>
  );
}

/** 안전 모드 링: 진입 연출, 승인 패킷, 기록 확인 중, 노아 추가 잠금, 사슬 해제, 2부. */
export function RingFxDemo() {
  const [panel, setPanel] = useState<PanelData>({ ...DEFAULT_PANEL });
  const [stage, setStage] = useState('safemode');
  const [fx, setFx] = useState<RingFx | null>(null);
  const [intro, setIntro] = useState(0);
  const approvedCount = PEOPLE.filter((p) => panel.approved[p]).length;
  const next = PEOPLE[approvedCount];
  return (
    <Game>
      <SafeModeRingScreen key={intro} intro stage={stage} panel={panel} fx={fx} vea={stage === 'p2'} onEnter={() => setStage('p2')} />
      <Controls>
        <Btn onClick={() => setIntro((n) => n + 1)}>진입 연출</Btn>
        {next && <Btn onClick={() => setPanel({ ...panel, pending: next, current: next })}>{next} 기록 확인 중</Btn>}
        {next && (
          <Btn
            onClick={() => {
              setFx({ id: Date.now(), name: 'approval-received', person: next });
              setPanel({ ...panel, approved: { ...panel.approved, [next]: true }, pending: '', current: PEOPLE[approvedCount + 1] ?? '', extra: '' });
            }}
          >
            {next} 승인
          </Btn>
        )}
        <Btn onClick={() => setPanel({ ...panel, approved: { ...panel.approved, alex: true, ophelia: true, noah: true }, current: 'noah', extra: panel.extra ? '' : 'ophelia' })}>노아 추가 잠금</Btn>
        <Btn onClick={() => setFx({ id: Date.now(), name: 'chain-break' })}>chain-break</Btn>
        <Btn onClick={() => setStage('db-ready')}>db-ready</Btn>
        <Btn onClick={() => setStage('p2')}>2부</Btn>
        <Btn
          onClick={() => {
            setPanel({ ...DEFAULT_PANEL });
            setStage('safemode');
            setFx(null);
            setIntro((n) => n + 1);
          }}
        >
          처음부터
        </Btn>
      </Controls>
    </Game>
  );
}

/** 로그인: 1부 잠금 해제 / 2부 WELCOME BACK / 차례 아닌 방 터치(비아). */
export function LoginFxDemo() {
  const [fx, setFx] = useState<'unlock' | 'welcome' | null>(null);
  const [turn, setTurn] = useState<number | null>(null);
  const [count, setCount] = useState(0);
  const [home, setHome] = useState(false);
  return (
    <Game>
      {home ? (
        <HomeScreen person="noah" items={roomContent('noah', 'p2-locked')[0].docs.map((d) => ({ id: d.id, name: d.desktopName ?? d.title, kind: 'file' as const, icon: docIcon(d) }))} vea={fx === 'welcome'}>
          {fx && <LoginTransition variant={fx} person="noah" onDone={() => setFx(null)} />}
        </HomeScreen>
      ) : (
        <LoginScreen
          room="noah"
          mode="disabled"
          part={2}
          vea
          onDisabledTouch={() => {
            if (turn !== null) return;
            setCount(count + 1);
            setTurn(count + 1);
          }}
        >
          {turn !== null && <VeaTurnNotice count={turn} onDone={() => setTurn(null)} />}
        </LoginScreen>
      )}
      <Controls>
        <Btn
          onClick={() => {
            setHome(true);
            setFx('unlock');
          }}
        >
          1부 잠금 해제
        </Btn>
        <Btn
          onClick={() => {
            setHome(true);
            setFx('welcome');
          }}
        >
          2부 WELCOME BACK
        </Btn>
        <Btn
          onClick={() => {
            setHome(false);
            setCount(0);
          }}
        >
          2부 차례 아님(화면 터치)
        </Btn>
      </Controls>
    </Game>
  );
}

/** 뇌파 전송(문제 13): 코드 → 연결 확인 → 착용 안내 → 파형·진행 막대 → 일직선 → 전송 완료. */
export function TransmitRunDemo() {
  const transmit = roomContent('eva', 'p2-code')[0].docs.find((d) => d.id === 'transmit')!;
  const [step, setStep] = useState<TransmitStep>('code');
  const [phase, setPhase] = useState<BrainwavePhase>(null);
  useEffect(() => {
    if (step !== 'running') return;
    setPhase('start');
    const a = window.setTimeout(() => setPhase('flatline'), 6000);
    const b = window.setTimeout(() => setPhase('end'), 8000);
    const c = window.setTimeout(() => setStep('done'), 8200);
    return () => [a, b, c].forEach((t) => window.clearTimeout(t));
  }, [step]);
  return (
    <Game>
      <div className="mn-screen" />
      <TransmitScreen step={step} brainwave={phase} lock={transmit.lock} onCode={(r) => r === 'correct' && setStep('ready')} onClose={() => setStep('code')} />
      <Controls>
        <Btn onClick={() => setStep('ready')}>코드 통과</Btn>
        <Btn onClick={() => setStep('running')}>전송 시작(start → flatline → end)</Btn>
        <Btn onClick={() => setStep('code')}>처음부터</Btn>
      </Controls>
    </Game>
  );
}

/**
 * 에바 2부 ‘뇌파 장치’ 파일(왼쪽 장: 복구 실험 결과·비공개 메모 / 오른쪽 장: 버튼). 비아 낭독 강조 순서대로(er-1 → er-2 → pm-3 → 해제).
 * 주소 `?id=fx-brain-device&hl=1&btn=on&attention=1&debug=1`로 처음 상태를 고를 수 있다(스크린샷용).
 */
export function BrainDeviceDemo() {
  const order = ['er-1', 'er-2', 'pm-3', null];
  const params = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
  const [i, setI] = useState(() => Number(params.get('hl') ?? 3));
  const [enabled, setEnabled] = useState(params.get('btn') === 'on');
  const [attention, setAttention] = useState(params.get('attention') === '1');
  const [debug, setDebug] = useState(params.get('debug') === '1');
  const [pressed, setPressed] = useState(0);
  const [open, setOpen] = useState(true);
  // 나비야 일시정지/재생 단추(서버 fx nabiya 흉내): 누르면 서버가 상태를 바꿔 내려 주는 것처럼 바로 바꾼다. 주소 `&nabiya=playing|paused`.
  const [nabiya, setNabiya] = useState<'playing' | 'paused' | null>(() => (['playing', 'paused'] as const).find((s) => s === params.get('nabiya')) ?? null);
  return (
    <Game>
      <HomeScreen person="eva" items={roomContent('eva', 'p2-button')[0].docs.map((d) => ({ id: d.id, name: d.desktopName ?? d.title, kind: 'file' as const, icon: docIcon(d) }))}
        vea onOpen={(item) => item.id === 'transmit' && setOpen(true)}>
        {open && <BrainDeviceFile highlightId={order[i % order.length]} buttonDisabled={!enabled} buttonAttention={attention} debug={debug}
          nabiya={nabiya} onNabiya={(play) => setNabiya(play ? 'playing' : 'paused')}
          onButton={() => setPressed((n) => n + 1)} onClose={() => setOpen(false)} />}
      </HomeScreen>
      <Controls>
        <Btn onClick={() => setI(i + 1)}>다음 낭독 강조</Btn>
        <Btn onClick={() => setEnabled(!enabled)}>버튼 {enabled ? '끄기' : '켜기'}</Btn>
        <Btn onClick={() => setAttention(!attention)}>하이라이트 {attention ? '끄기' : '켜기'}</Btn>
        <Btn onClick={() => setDebug(!debug)}>디버그 {debug ? '끄기' : '켜기'}</Btn>
        <Btn onClick={() => setNabiya(nabiya ? null : 'playing')}>나비야 단추 {nabiya ? '숨기기' : '보이기'}</Btn>
        {pressed > 0 && <span style={{ fontSize: 13, color: '#fff', background: '#000', padding: '4px 8px' }}>버튼 눌림 {pressed}회 → TransmitScreen</span>}
      </Controls>
    </Game>
  );
}

/** 에바 『탈출』 설계 도면: 레버 그림 — 뇌파 전송 전(링 없음) / 뒤(아이콘이 3D 지구로 돌고 링이 끼워짐 + '그리고...'). */
export function EvaDesignLeverDemo() {
  const [stage, setStage] = useState<'open' | 'p2-button' | 'p2-done'>('open');
  const [open, setOpen] = useState(true);
  const docs = roomContent('eva', stage)[0].docs;
  const design = docs.find((d) => d.id === 'design')!;
  return (
    <Game>
      <HomeScreen person="eva" vea items={docs.map((d) => ({ id: d.id, name: d.desktopName ?? d.title, kind: 'file' as const, icon: docIcon(d) }))} onOpen={(item) => item.id === 'design' && setOpen(true)}>
        {open && <DocumentDialog key={stage} open doc={design} onClose={() => setOpen(false)} />}
      </HomeScreen>
      <Controls>
        <Btn onClick={() => setStage('open')}>1부 (링 없음)</Btn>
        <Btn onClick={() => setStage('p2-button')}>2부 뇌파 전송 전 (링 없음)</Btn>
        <Btn onClick={() => { setStage('p2-done'); setOpen(true); }}>뇌파 전송 뒤 ~ 엔딩 (『행성·탈출』 프로젝트 설계도)</Btn>
      </Controls>
    </Game>
  );
}

/** 에바 1부 문서: 에바의 메모(음성 줄 강조·자동 스크롤), 설계(레버 도면), 흥미로운 생각(다섯 색 밑줄). */
export function EvaDocsDemo() {
  const docs = roomContent('eva', 'open')[0].docs.filter((d) => d.kind !== 'transmit');
  const [di, setDi] = useState(0);
  const [line, setLine] = useState(0);
  const doc = docs[di];
  const playing = doc.id === 'memo';
  useEffect(() => {
    if (!playing) return;
    const t = window.setInterval(() => setLine((n) => (n % 9) + 1), 1600);
    return () => window.clearInterval(t);
  }, [playing]);
  return (
    <Game>
      <div className="mn-screen" />
      <DocumentDialog open doc={doc} playing={playing} highlightId={playing && line ? `em-${line}` : null} />
      <Controls>
        {docs.map((d, k) => (
          <Btn key={d.id} onClick={() => setDi(k)}>
            {d.title}
          </Btn>
        ))}
      </Controls>
    </Game>
  );
}

/** 이름 치환(문제 14): 마지막 기록 → 전체 기록 몽타주 → 이후 문서는 치환 상태. */
export function RenameDemo() {
  const [phase, setPhase] = useState<'last-record' | 'all-records' | 'after' | null>(null);
  const last = roomContent('lily', 'p2-done')[0].docs.find((d) => d.id === 'last-record')!;
  return (
    <Game>
      <div className="mn-screen" />
      {phase === 'after' && <DocumentDialog open doc={last} renamed />}
      {(phase === 'last-record' || phase === 'all-records') && (
        <RenameMontage key={phase} phase={phase} onDone={() => setPhase(phase === 'last-record' ? 'all-records' : 'after')} />
      )}
      {phase === null && <DocumentDialog open doc={last} />}
      <Controls>
        <Btn onClick={() => setPhase('last-record')}>치환 시작</Btn>
        <Btn onClick={() => setPhase('after')}>치환 뒤 문서</Btn>
        <Btn onClick={() => setPhase(null)}>처음</Btn>
      </Controls>
    </Game>
  );
}

/** 릴리의 고백 영상(문제 14 뒤): 장면 1~5 넘기기·방 그림의 벽 그림자 단계(14-18 릴리→알렉스→오펠리아, 14-19 노아)·새벽 그림의 다섯이 손을 놓고 멀어지는 14-23·릴리가 고개를 떨구는 14-26·정적 어둡게·초록 지지직·끝. 자막은 미리보기 문구(실제 문구는 서버가 줄마다 보낸다). */
export function ConfessionFilmDemo() {
  const [cue, setCue] = useState<FilmCue | null>({ scene: 1, dim: false, burst: 0, ending: false });
  const set = (patch: Partial<FilmCue>) => setCue((c) => ({ ...(c ?? { scene: 1, dim: false, burst: 0, ending: false }), ending: false, reveal: undefined, recede: undefined, hold: undefined, bow: undefined, ...patch }));
  return (
    <Game>
      <div className="mn-screen" />
      {cue && <ConfessionFilm cue={cue} onDone={() => setCue(null)} />}
      <Controls>
        {Array.from({ length: FILM_SCENES }, (_, i) => i + 1).map((n) => <Btn key={n} onClick={() => set({ scene: n, dim: false })}>{n}</Btn>)}
        <Btn onClick={() => { set({ scene: 1, reveal: undefined }); window.setTimeout(() => set({ scene: 2, reveal: undefined }), 60); }}>방 처음부터(혼자)</Btn>
        <Btn onClick={() => set({ scene: 2, dim: false, reveal: [[0, 'lily'], [2770, 'alex'], [4750, 'ophelia']] })}>14-18 릴리→알렉스→오펠리아</Btn>
        <Btn onClick={() => set({ scene: 2, dim: false, reveal: [[0, 'noah']] })}>14-19 노아</Btn>
        <Btn onClick={() => { set({ scene: 1 }); window.setTimeout(() => set({ scene: 3, recede: 8200, hold: 3500 }), 60); }}>14-23 처음부터(3.5초 가만히 → 8.2초 손 놓고 멀어짐)</Btn>
        <Btn onClick={() => set({ scene: 4, bow: true })}>14-26 고개 떨굼</Btn>
        <Btn onClick={() => set({ dim: !cue?.dim })}>정적(어둡게)</Btn>
        <Btn onClick={() => set({ scene: 5, dim: false, burst: (cue?.burst ?? 0) + 1 })}>초록 지지직</Btn>
        <Btn onClick={() => setCue((c) => c && { ...c, ending: true })}>끝</Btn>
      </Controls>
    </Game>
  );
}

/**
 * 엔딩 끝 카드(임시 미리보기): 탈출 엔딩(암전 위, 다시 시도 질문 포함)과 행성 엔딩(송출 화면 위, 크레딧 → 카드 → 기록 화면).
 * 기록 화면(main.result, 2026-11-17)은 서버가 크레딧(rollMs)과 끝 카드 문구(8초) 뒤에 state로 바꾼다 — 여기서는 타이머로 흉내 낸다.
 */
const RESULT_SAMPLES: [label: string, clearMs: number, hints: number][] = [['1:12:34 · 3회', 4354000, 3], ['0:58:07 · 0회', 3487000, 0], ['2:03:45 · 12회', 7425000, 12]];
export function EndCardDemo() {
  const [which, setWhich] = useState<'escape' | 'planet'>('escape');
  const [run, setRun] = useState(0);
  const [log, setLog] = useState('');
  const [fast, setFast] = useState(false);
  const [result, setResult] = useState(false);
  const [sample, setSample] = useState(0);
  const rollMs = fast ? 12000 : FX_MS.creditsRoll;
  useEffect(() => {
    if (which !== 'planet' || result) return;
    const t = window.setTimeout(() => setResult(true), rollMs + 8000); // 서버: WAIT(CREDITS_ROLL_MS + END_TITLE_HOLD_MS) → main.result
    return () => window.clearTimeout(t);
  }, [which, run, rollMs, result]);
  const [, clearMs, hints] = RESULT_SAMPLES[sample];
  const planet = (isFast: boolean) => { setWhich('planet'); setFast(isFast); setResult(false); setRun((n) => n + 1); setLog(''); };
  return (
    <Game>
      {which === 'escape' ? <PowerScreen variant="blackout" heartbeat="off" /> : result ? <ResultScreen key={run} clearMs={clearMs} hints={hints} /> : <SignalScreen />}
      {!(which === 'planet' && result) && <EndCard key={`${which}${run}`} retry={which === 'escape'} credits={which === 'planet'} rollMs={which === 'planet' ? rollMs : undefined} onRetry={() => setLog('예 → main:retry 전송')} />}
      <Controls>
        <Btn onClick={() => { setWhich('escape'); setResult(false); setRun((n) => n + 1); setLog(''); }}>탈출 엔딩 끝</Btn>
        <Btn onClick={() => planet(false)}>행성 엔딩 끝(크레딧 45초)</Btn>
        <Btn onClick={() => planet(true)}>크레딧 빠르게(12초)</Btn>
        <Btn onClick={() => { setWhich('planet'); setResult(true); setRun((n) => n + 1); setLog(''); }}>기록 화면 바로</Btn>
        <Btn onClick={() => setSample((i) => (i + 1) % RESULT_SAMPLES.length)}>기록 값: {RESULT_SAMPLES[sample][0]}</Btn>
        <span data-testid="end-card-log" style={{ color: '#9aa', fontSize: 13, alignSelf: 'center' }}>{log}</span>
      </Controls>
    </Game>
  );
}

/** 탈출 엔딩: 레버 → 셧다운(종료 로그·순차 소등) → 암전(자막만) + 심장박동 펄스가 느려지다 멈춘다. */
export function EscapeEndingDemo() {
  const [phase, setPhase] = useState<'lever' | 'shutdown' | 'black' | 'slow'>('lever');
  return (
    <Game>
      {phase === 'lever' || phase === 'shutdown' ? (
        <LeverScreen armed stage="final" heartbeat>
          {phase === 'shutdown' && <ShutdownOverlay onDone={() => setPhase('black')} />}
        </LeverScreen>
      ) : (
        <PowerScreen variant="blackout" heartbeat={phase === 'slow' ? 'slow' : 'beat'} />
      )}
      <Controls>
        <Btn onClick={() => setPhase('shutdown')}>레버 아래로(셧다운)</Btn>
        <Btn onClick={() => setPhase('slow')}>heartbeat-slow</Btn>
        <Btn onClick={() => setPhase('lever')}>처음</Btn>
      </Controls>
    </Game>
  );
}

/** 엔딩 레버 대기·행성 엔딩(2026-11-16): 알렉스·오펠리아·노아·릴리 화면은 3D 행성 로고 하나(idle planet, 그 방의 인물색). 에바는 설계도(「에바 『탈출』 설계」 데모의 엔딩 단추). */
export function EndingPlanetDemo() {
  const rooms = [['alex', '알렉스'], ['ophelia', '오펠리아'], ['noah', '노아'], ['lily', '릴리']] as const;
  const [room, setRoom] = useState(0);
  const [pulse, setPulse] = useState(true);
  return (
    <Game>
      <PowerScreen key={room} variant="planet" room={rooms[room][0]} pulse={pulse} />
      <Controls>
        {rooms.map(([id, name], i) => <Btn key={id} onClick={() => setRoom(i)}>{name} 방</Btn>)}
        <Btn onClick={() => setPulse((p) => !p)}>지구 점멸 {pulse ? '끄기' : '켜기'}</Btn>
      </Controls>
    </Game>
  );
}
