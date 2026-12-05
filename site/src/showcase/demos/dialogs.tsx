import { HintCodeProvider } from '../../components/ui/HintCode';
import { useRef, useState, type ReactNode } from 'react';
import { DocumentDialog, HomeScreen, StageFrame, SystemMessageDialog, TransmitScreen } from '../../components';
import { ANSWERS } from '../../game/triggers';
import { reportAnswer, reportSection, roomContent } from '../../game/content';
import { DesktopChains } from '../../components/ui/DesktopChains';
import { CubeProgramDialog } from '../../components/dialogs/CubeProgramDialog';

/** Manual cue preview only: each click stands for a RoomKit dialogue-line boundary. */
export function ReadingDemo() {
  const [kind, setKind] = useState('ophelia');
  const [cue, setCue] = useState<string | null>(null);
  const [open, setOpen] = useState(true);
  const isReport = kind === 'ophelia';
  const isMemo = kind.startsWith('memo');
  const doc = roomContent(isReport ? 'ophelia' : 'noah', isReport ? 'p2-joint' : kind === 'memo' ? 'open' : kind === 'memo-early' ? 'open-early' : 'p2-open')[0].docs.find((d) => d.id === (isReport ? 'report' : isMemo ? 'memo' : 'record2'))!;
  const cues = isReport ? [['j33-2', '33일'], ['j41-2', '41일'], ['j45-2', '45일'], ['j-moved', '복구 실험']]
    : doc.paragraphs!.map((p, index) => [p.id, `${index + 1}문단`]);
  return <HomeScreen person={isReport ? 'ophelia' : 'noah'} account={{ name: isReport ? '오펠리아' : '노아', color: isReport ? 'var(--c-ophelia)' : 'var(--c-noah)' }}
    path="/ 낭독 신호 미리보기" items={[]}>
    <DocumentDialog key={kind} open={open} doc={doc} theme={isReport ? 'ophelia' : 'noah'} initialSection={isReport ? 'joint' : null}
      highlightId={cue} playing={isMemo && cue !== null} onClose={() => { setOpen(false); setCue(null); }} />
    <div className="reading-demo-controls">
      <label>대사 신호 미리보기{' '}<select aria-label="낭독 대상" value={kind} onChange={(e) => { setKind(e.target.value); setCue(null); setOpen(true); }}>
        <option value="ophelia">오펠리아 공동 연구</option><option value="memo">노아 일반 메모</option>
        <option value="memo-early">노아 선입력 메모</option><option value="record">노아 2부 기록</option>
      </select></label>
      {cues.map(([id, label]) => <button type="button" className="mn-btn" key={id} disabled={!open} onClick={() => setCue(id)}>{label}</button>)}
      <button type="button" className="mn-btn" onClick={() => setCue(null)}>낭독 종료</button>
      {!open && <button type="button" className="mn-btn" onClick={() => setOpen(true)}>다시 열기</button>}
    </div>
  </HomeScreen>;
}

/** Local presentation preview only. Never sends RoomKit triggers. */
export function CubeDemo() {
  const [part, setPart] = useState('2');
  const [open, setOpen] = useState(true);
  const [completed, setCompleted] = useState(false);
  const changePart = (value: string) => { setPart(value); setCompleted(false); setOpen(true); };
  return <HomeScreen person="noah" account={{ name: '노아', color: 'var(--c-noah)', soft: 'var(--c-noah-soft)' }} path="/ 노아 / 홈"
    items={[{ id: 'cube', name: '큐브 파일', kind: 'file' }]} onOpen={() => setOpen(true)}>
    <div style={{ position: 'absolute', left: 24, top: 12, zIndex: 90, padding: '6px 10px', background: '#fff', color: '#111', borderRadius: 6 }}>
      <label>미리보기 진행 상태 <select aria-label="큐브 테스트 진행 상태" value={part} onChange={(e) => changePart(e.target.value)}>
        <option value="1">1부 — 해금 불가</option><option value="2">2부 — 문제 12</option>
      </select></label>
      {completed && <span role="status"> · 성공 이벤트 전달 확인 (미리보기)</span>}
    </div>
    {/* 1부에는 힌트 코드가 없다(실제 게임과 같게 — CUBE는 2부 큐브를 풀기 전에만). */}
    {open && (part === '1'
      ? <HintCodeProvider value={null}><CubeProgramDialog key={part} displayOnly solved={false} canSolve={false} onClose={() => setOpen(false)} /></HintCodeProvider>
      : <CubeProgramDialog key={part} solved={completed} canSolve={!completed} onSolved={() => setCompleted(true)} onClose={() => setOpen(false)} />)}
  </HomeScreen>;
}

const BACKDROP_ITEMS = [
  { id: 'a', name: '알렉스', kind: 'folder' as const, locked: true },
  { id: 'o', name: '오펠리아', kind: 'folder' as const },
];

function Backdrop({ children }: { children: ReactNode }) {
  return (
    <HomeScreen person="lily" account={{ name: '릴리', color: 'var(--c-lily)', soft: 'var(--c-lily-soft)' }} path="/ 릴리 / 홈" items={BACKDROP_ITEMS}>
      {children}
    </HomeScreen>
  );
}

function ReopenButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} style={{ position: 'absolute', right: 24, top: 24, zIndex: 10 }} className="np-btn np-btn--ghost">
      다시 열기
    </button>
  );
}

function useOpen() {
  const [open, setOpen] = useState(true);
  return { open, show: () => setOpen(true), close: () => setOpen(false), reopen: !open && <ReopenButton onClick={() => setOpen(true)} /> };
}

export function SystemMessageDemo() {
  const o = useOpen();
  return (
    <Backdrop>
      {o.reopen}
      <SystemMessageDialog open={o.open} title="접근 승인" message={'오펠리아 님의 암호 입력 완료.\n오펠리아 님의 데이터베이스에 접근이 가능합니다.'} onConfirm={o.close} />
    </Backdrop>
  );
}

export function SystemErrorDemo() {
  const o = useOpen();
  return (
    <Backdrop>
      {o.reopen}
      <SystemMessageDialog
        open={o.open}
        variant="error"
        title="접근 인증 실패"
        message={'접근 인증을 완료하지 못했습니다.\n보안 절차에 따라 안전 모드를 가동합니다.\n메인 계정에 대한 접근이 제한됩니다.'}
        confirmLabel="안전 모드 진입"
        onConfirm={o.close}
      />
    </Backdrop>
  );
}


/** 쇼케이스 주소의 미리보기 인자(`#/dialogs?open=…&stage=…`). 스크린샷으로 특정 상태를 바로 열 때 쓴다. */
const demoParams = () => new URLSearchParams(window.location.hash.split('?')[1] ?? '');
const REPORT_VIEWS = [['', '표지'], ['public', '공개 기록'], ['input', '잠금 장'], ['private', '비공개 기록'], ['noah-hidden', '숨겨진 기록'], ['joint', '공동 연구']] as const;
const REPORT_CUES = [['', '낭독 없음'], ['j33-2', '비아: 33일'], ['j45-2', '비아: 45일'], ['nh-3', '음성: 노아 3문단'], ['nh-8', '음성: 노아 8문단']] as const;

/**
 * 브라우저 전용 보고서 미리보기(오펠리아 바탕화면 위 바인더). 서버나 다른 기기에 트리거를 보내지 않는다.
 * `controls=1`로 미리보기 조작 패널과 정답 처리 버튼을 연다.
 * 무대 폭(960–1560 × 720)을 바꿔 장 나누기를 확인할 수 있다. 주소 인자: `stage`·`view`(펼칠 곳)·`w`(무대 폭)·`hl`(낭독 문단)·`attention=1`.
 */
export function JournalDemo() {
  const params = demoParams();
  const showControls = params.get('controls') === '1';
  const o = useOpen();
  const [stage, setStage] = useState(params.get('stage') ?? 'public');
  const [view, setView] = useState(params.get('view') ?? '');
  const [width, setWidth] = useState(Number(params.get('w') ?? 1280));
  const [cue, setCue] = useState(params.get('hl') ?? '');
  const [attention, setAttention] = useState(params.get('attention') === '1');
  const doc = roomContent('ophelia', stage)[0].docs[0];
  const scale = Math.min(1, 1280 / width);
  const select = { background: 'var(--np-bar)', color: 'white' };
  return (
    <div style={{ position: 'relative', width: 1280, height: 720, background: '#1c1d1f' }}>
      <div style={{ position: 'absolute', left: (1280 - width * scale) / 2, top: 0, width: width * scale, height: 720 * scale }}>
        <StageFrame fit="parent">
          <HomeScreen person="ophelia" account={{ name: '오펠리아', color: 'var(--c-ophelia)', soft: 'var(--c-ophelia-soft)' }} path="/ 오펠리아 / 홈"
            items={[{ id: 'report', name: doc.title, kind: 'file', accent: 'var(--c-ophelia)' }]} onOpen={o.show}>
            <DocumentDialog key={view} open={o.open} doc={doc} theme="ophelia" onClose={o.close} initialSection={view || null}
              highlightId={cue || null} playing={cue.startsWith('nh-')} attentionId={attention ? 'input' : null}
              debugReportAnswers={showControls ? [ANSWERS.report1, ANSWERS.report2, ANSWERS.joint] : undefined}
              onReportInput={(value) => {
                const result = reportAnswer(stage, value);
                if (result === 'wrong' || result === 'already') return result;
                const section = reportSection(result);
                setStage(section === 'joint' ? 'p2-joint' : section === 'private'
                  ? stage === 'public-hidden' ? 'private-hidden' : 'private'
                  : stage === 'public' ? 'public-hidden' : 'private-hidden');
                return 'ok';
              }} />
          </HomeScreen>
        </StageFrame>
      </div>
      {showControls && (
        <div style={{ position: 'absolute', left: 12, bottom: 8, zIndex: 30, display: 'flex', gap: 10, alignItems: 'center', color: 'white', fontSize: 12 }}>
          <label>상태{' '}
            <select aria-label="보고서 미리보기 상태" value={stage} onChange={(e) => setStage(e.target.value)} style={select}>
              <option value="public">1부 공개</option><option value="private">1부 비공개</option>
              <option value="hidden-available">1부 재방문</option><option value="public-hidden">최적해 선입력</option>
              <option value="private-hidden">1부 숨겨진 기록 해금</option><option value="p2-joint-locked">2부 HEAL 입력 전</option>
              <option value="p2-joint">2부 공동 연구 해금</option>
            </select>
          </label>
          <label>펼칠 곳{' '}
            <select aria-label="보고서 펼칠 곳" value={view} onChange={(e) => { setView(e.target.value); o.show(); }} style={select}>
              {REPORT_VIEWS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
            </select>
          </label>
          <label>무대 폭{' '}
            <select aria-label="무대 폭" value={width} onChange={(e) => setWidth(Number(e.target.value))} style={select}>
              {[960, 1080, 1280, 1440, 1560].map((w) => <option key={w} value={w}>{w}×720</option>)}
            </select>
          </label>
          <label>낭독{' '}
            <select aria-label="낭독 문단" value={cue} onChange={(e) => setCue(e.target.value)} style={select}>
              {REPORT_CUES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
            </select>
          </label>
          <label><input type="checkbox" checked={attention} onChange={(e) => setAttention(e.target.checked)} /> 입력칸 하이라이트</label>
        </div>
      )}
    </div>
  );
}

/** 뇌파 전송 화면(에바 2부 p2-code의 코드 입력 → 착용 안내). 전송 시작은 서버 fx brainwave가 한다 — 여기서는 버튼으로 흉내 낸다. */
export function TransmitDemo() {
  const [step, setStep] = useState<'code' | 'ready' | 'running' | 'done'>('code');
  const docs = roomContent('eva', 'p2-code')[0].docs;
  const transmit = docs.find((d) => d.id === 'transmit')!;
  // 게임과 같게 에바 바탕화면 위에 띄운다(릴리 바탕화면이면 창 색도 릴리 보라가 된다).
  return (
    <HomeScreen person="eva" account={{ name: '에바', color: 'var(--c-eva)', soft: 'var(--c-eva-soft)' }} path="/ 에바 / 홈"
      items={docs.map((d) => ({ id: d.id, name: d.desktopName ?? d.title, kind: 'file' as const }))}>
      <TransmitScreen step={step} lock={transmit.lock} onCode={(r) => r === 'correct' && setStep('ready')} onClose={() => setStep('code')} />
      {step === 'ready' && (
        <button type="button" className="mn-btn" style={{ position: 'absolute', left: 24, bottom: 20, zIndex: 30 }} onClick={() => setStep('running')}>
          (미리보기) 서버 전송 시작
        </button>
      )}
    </HomeScreen>
  );
}

/** 표시 상태만 바꾸는 브라우저 데모. 실제 완료 신호와 잠금 상태는 게임에서 서버가 보낸다. */
export function NoahMemoDemo({ initialStage = 'open' }: { initialStage?: string } = {}) {
  const [stage, setStage] = useState(initialStage);
  const [open, setOpen] = useState(true);
  const memo = roomContent('noah', stage)[0].docs.find((d) => d.id === 'memo')!;
  const locked = stage === 'extra-wait';
  const playing = stage === 'open' || stage === 'open-early';
  return (
    <HomeScreen person="noah" account={{ name: '노아', color: 'var(--c-noah)' }} path="/ 노아 / 홈"
      items={[{ id: 'noah', name: '노아', kind: 'folder', accent: 'var(--c-noah)' }]} onOpen={() => setOpen(true)}>
      {locked && <DesktopChains radial />}
      <DocumentDialog open={open || locked} doc={memo} theme="noah" playing={playing && open}
        memoHeld={stage === 'open' || locked} extraLocked={locked} onClose={() => setOpen(false)} />
      <div style={{ position: 'absolute', left: 24, bottom: 10, zIndex: 30, color: 'white', display: 'flex', gap: 12, alignItems: 'center', fontSize: 13 }}>
        <label>로컬 미리보기 상태{' '}
          <select aria-label="노아 메모 미리보기 상태" value={stage} onChange={(e) => { setStage(e.target.value); setOpen(true); }} style={{ background: 'var(--np-bar)', color: 'white' }}>
            <option value="open">일반 메모 재생</option><option value="extra-wait">추가 잠금</option>
            <option value="extra-cleared">추가 잠금 해제</option><option value="open-early">최적해 선입력 메모</option><option value="early-done">선입력 메모 재생 완료</option>
          </select>
        </label>
        {playing && <button type="button" className="mn-btn" onClick={() => setStage(stage === 'open' ? 'extra-wait' : 'early-done')}>메모 재생 완료 (테스트)</button>}
      </div>
    </HomeScreen>
  );
}
