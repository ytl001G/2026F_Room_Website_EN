import { useEffect, useRef, useState } from 'react';
import { DocumentDialog, HomeScreen } from '../components';
import { ScaledFrame } from './ScaledFrame';
import { readingScenarios } from './readingScenarios';

interface Result { key: string; label: string; ok: boolean; measured: boolean }
const keyOf = (scene: number, step: number) => `${scene}:${step}`;

/** Isolated presentation rehearsal: timers pace mock cues, never game or audio progression. */
export function ReadingTestPage() {
  const [scene, setScene] = useState(0);
  const [step, setStep] = useState(-1);
  const [running, setRunning] = useState(false);
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState(true);
  const [generation, setGeneration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [overflow, setOverflow] = useState(false);
  const [results, setResults] = useState<Result[]>([]);
  const [ready, setReady] = useState('');
  const [notice, setNotice] = useState('전체 자동 테스트를 누르면 네 화면을 차례로 재생합니다.');
  const stage = useRef<HTMLDivElement>(null);
  const duplicateFrame = useRef<number | null>(null);
  useEffect(() => () => { if (duplicateFrame.current !== null) cancelAnimationFrame(duplicateFrame.current); }, []);
  const scenario = readingScenarios[scene];
  const cue = scenario.cues[step];
  const key = keyOf(scene, step);
  const total = readingScenarios.reduce((n, s) => n + s.cues.length, 0);
  const current = useRef({ key, open });
  current.current = { key, open };

  function reset(nextScene = scene) {
    if (duplicateFrame.current !== null) cancelAnimationFrame(duplicateFrame.current);
    setRunning(false); setScene(nextScene); setStep(-1); setReady(''); setOpen(true);
    setGeneration((n) => n + 1);
  }
  function start(runAll: boolean) {
    reset(runAll ? 0 : scene); setResults([]); setAll(runAll); setStep(0); setRunning(true);
    setNotice('재생 중: 문단 배치 응답을 확인한 뒤 다음 모의 신호로 넘어갑니다.');
  }
  function advance() {
    setReady('');
    if (step + 1 < scenario.cues.length) setStep((n) => n + 1);
    else if (all && scene + 1 < readingScenarios.length) {
      setScene((n) => n + 1); setStep(0); setGeneration((n) => n + 1);
    } else {
      setStep(-1); setRunning(false);
      setNotice('재생 완료. 강조를 해제했습니다. 결과와 화면을 확인해 주세요.');
    }
  }
  function positioned(id: string) {
    if (!cue || id !== cue.id || !open) return;
    const target = stage.current?.querySelector<HTMLElement>(`[data-paragraph="${id}"][data-highlight="true"]`);
    const viewport = target?.closest<HTMLElement>('[data-reading-scroll], .mn-dialog__body');
    const rect = target?.getBoundingClientRect(), frame = viewport?.getBoundingClientRect();
    const measured = Boolean(frame?.height && frame.width && rect?.height);
    const visible = !measured || Boolean(rect && frame && rect.top >= frame.top - 3 && rect.bottom <= frame.bottom + 3);
    const sheet = target?.closest<HTMLElement>('[data-page]');
    const page = sheet?.dataset.sourcePage ?? sheet?.dataset.page;
    const ok = Boolean(target) && visible && (!cue.page || cue.page === page);
    setResults((old) => [...old.filter((r) => r.key !== key), { key, label: `${scenario.name} / ${cue.label}`, ok, measured }]);
    setReady(key);
    if (!ok) { setRunning(false); setNotice('문단 위치 확인에 실패해 일시정지했습니다. 화면을 확인해 주세요.'); }
  }
  useEffect(() => {
    if (!running || !cue || !open) return;
    const timer = window.setTimeout(() => {
      if (ready === key) advance();
      else {
        setRunning(false);
        setResults((old) => [...old.filter((r) => r.key !== key), { key, label: `${scenario.name} / ${cue.label}`, ok: false, measured: false }]);
        setNotice('문단 배치 응답이 없어 일시정지했습니다. 다시 시작해 주세요.');
      }
    }, ready === key ? 2200 / speed : 3000);
    return () => window.clearTimeout(timer);
  }, [running, ready, key, open, speed, all, generation]);

  // 공동 연구는 낭독이 장을 넘기지 않는다(플레이어가 넘긴다, 2026-11-15) — 모의 재생에서는 맥동하는 화살표를 대신 눌러 준다.
  useEffect(() => {
    if (running && cue && ready !== key) stage.current?.querySelector<HTMLButtonElement>('.report-book [data-attention="true"]')?.click();
  }, [running, key]); // eslint-disable-line react-hooks/exhaustive-deps

  function duplicate() {
    if (!cue) return;
    const target = stage.current?.querySelector('[data-highlight="true"]');
    const viewport = target?.closest<HTMLElement>('[data-reading-scroll], .mn-dialog__body');
    const before = viewport?.scrollTop;
    setRunning(false);
    setReady(''); // Rerender the exact same cue; the production hook should leave manual scroll alone.
    if (duplicateFrame.current !== null) cancelAnimationFrame(duplicateFrame.current);
    duplicateFrame.current = requestAnimationFrame(() => {
      duplicateFrame.current = null;
      if (current.current.key === key && current.current.open) {
        setReady(key);
        setNotice(viewport?.scrollTop === before ? '같은 신호를 다시 전달해도 스크롤 위치가 유지됐습니다.' : '중복 신호 확인: 스크롤 위치가 달라졌습니다.');
      }
    });
  }
  const paragraph = cue && (scenario.doc.paragraphs ?? scenario.doc.sections?.flatMap((s) => s.pages?.flatMap((p) => p.paragraphs) ?? s.paragraphs ?? []) ?? []).find((p) => p.id === cue.id);
  return <main className="reading-test">
    <header className="reading-test__header"><div><h1>6단계 연출 테스트</h1><p>로컬 모의 신호 · 실제 음성 동기화는 RoomKit에서 별도 확인</p></div><a href="#/dialogs?open=reading-sync">쇼케이스로</a></header>
    <div className="reading-test__toolbar">
      <button onClick={() => start(true)}>전체 자동 테스트</button>
      <select aria-label="테스트 화면" value={scene} onChange={(e) => { reset(Number(e.target.value)); setAll(false); }}>
        {readingScenarios.map((s, i) => <option key={s.id} value={i}>{s.name}</option>)}
      </select>
      <button onClick={() => start(false)}>이 화면 다시 시작</button>
      <button disabled={step < 0 || !open} onClick={() => setRunning((v) => !v)}>{running ? '일시정지' : '계속 재생'}</button>
      <button disabled={!open} onClick={() => { setRunning(false); advance(); }}>다음 구간</button>
      <label>속도 <select aria-label="테스트 속도" value={speed} onChange={(e) => setSpeed(Number(e.target.value))}><option value="0.5">느리게</option><option value="1">보통</option><option value="2">빠르게</option></select></label>
      <label><input type="checkbox" checked={overflow} onChange={(e) => { reset(); setOverflow(e.target.checked); }} />스크롤 스트레스 모드</label>
    </div>
    <div className="reading-test__layout">
      <section ref={stage} className="reading-test__stage" data-overflow={overflow} aria-label="연출 화면">
        <ScaledFrame frame="landscape"><HomeScreen account={{ name: scenario.theme === 'ophelia' ? '오펠리아' : '노아', color: `var(--c-${scenario.theme})` }} path="/ 연출 테스트" items={[]}>
          <DocumentDialog key={`${scene}:${generation}`} open={open} doc={scenario.doc} theme={scenario.theme}
            initialSection={scenario.theme === 'ophelia' ? 'joint' : null} highlightId={cue?.id ?? null}
            playing={Boolean(scenario.doc.memoBranch && cue)} onReadingReady={positioned}
            onClose={() => { setRunning(false); setOpen(false); setStep(-1); setReady(''); setNotice('문서를 닫고 이전 강조를 해제했습니다. 다시 열어 확인할 수 있습니다.'); }} />
        </HomeScreen></ScaledFrame>
      </section>
      <aside className="reading-test__details">
        <h2>{scenario.name}</h2><p>{cue ? `${step + 1} / ${scenario.cues.length} · ${cue.label}` : '낭독 없음'}</p>
        <blockquote>{paragraph?.text ?? '시작 버튼을 누르면 현재 문단 원문이 표시됩니다.'}</blockquote>
        <p role="status">{notice}</p>
        <div className="reading-test__toolbar">
          <button disabled={!cue || !open} onClick={duplicate}>같은 신호 재전달</button>
          <button onClick={() => { reset(); setNotice('연출을 중단하고 이전 강조를 해제했습니다.'); }}>중단·초기화</button>
          {!open && <button onClick={() => { setOpen(true); setGeneration((n) => n + 1); }}>다시 열기</button>}
        </div>
        <h2>배치 확인 {results.filter((r) => r.ok).length} / {total}</h2>
        <p className="reading-test__hint">문단·페이지·가시 영역을 확인합니다. 색상·글꼴은 화면으로 확인해 주세요. 내용이 모두 보이면 스크롤은 움직이지 않습니다.</p>
        <ol>{results.map((r) => <li key={r.key} data-ok={r.ok}>{r.ok ? r.measured ? '확인' : '상태 확인' : '실패'} · {r.label}</li>)}</ol>
      </aside>
    </div>
  </main>;
}
