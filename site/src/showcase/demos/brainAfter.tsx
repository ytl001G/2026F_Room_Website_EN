import { useEffect, useState, type ReactNode } from 'react';
import { BrainDeviceFile, HomeScreen, TransmitScreen, type BrainwavePhase } from '../../components';
import { docIcon } from '../../components/screens/HomeScreen';
import { roomContent } from '../../game/content';

// 에바 뇌파 장치 — 전송 뒤(실제 화면과 같은 컴포넌트·props, GameApp 2026-11-15): ① 전송이 끝난 화면(작은 회색 "전송이 완료되었습니다.")
// ② 닫았다가 다시 열면 전송 화면이 아니라 1장 공동연구 | 화살표 → 2장 나는 누구지? + 꺼진 ‘뇌파 장치 실행’ 버튼(GameApp afterTransmit: p2-done 또는 전송 끝 뒤의 p2-transmit).
function Controls({ children }: { children: ReactNode }) {
  return <div style={{ position: 'absolute', left: 8, top: 8, zIndex: 80, display: 'flex', gap: 6, flexWrap: 'wrap', maxWidth: 900 }} aria-label="데모 조작">{children}</div>;
}
function Btn({ onClick, on, children }: { onClick: () => void; on?: boolean; children: ReactNode }) {
  return <button type="button" className="mn-btn" style={{ fontSize: 13, padding: '4px 10px', outline: on ? '2px solid #ffc27a' : undefined }} onClick={onClick}>{children}</button>;
}

export function BrainAfterDemo() {
  const [view, setView] = useState<'done' | 'file' | 'before' | 'run' | 'none'>('done');
  const [phase, setPhase] = useState<BrainwavePhase>(null);
  const [ran, setRan] = useState(false); // 실행이 끝났는지(끝난 뒤 X로 닫으면 전송 뒤 문서가 열린다)
  // 실행: start → (6초) flatline → (8초) end → (8.2초) 끝. 실제 서버 순서와 같은 길이(TransmitRunDemo).
  useEffect(() => {
    if (view !== 'run') return;
    setRan(false);
    setPhase('start');
    const a = window.setTimeout(() => setPhase('flatline'), 6000);
    const b = window.setTimeout(() => setPhase('end'), 8000);
    const c = window.setTimeout(() => setRan(true), 8200);
    return () => [a, b, c].forEach((t) => window.clearTimeout(t));
  }, [view]);
  const transmit = roomContent('eva', 'p2-done')[0].docs.find((d) => d.id === 'transmit')!;
  return (
    <div className="game">
      <HomeScreen person="eva" vea items={roomContent('eva', 'p2-done')[0].docs.map((d) => ({ id: d.id, name: d.desktopName ?? d.title, kind: 'file' as const, icon: docIcon(d) }))}
        onOpen={(item) => item.id === 'transmit' && setView('file')}>
        {view === 'file' && <BrainDeviceFile key="after" arrowSheet buttonDisabled onClose={() => setView('none')} />}
      </HomeScreen>
      {view === 'before' && <BrainDeviceFile key="before" onButton={() => setView('run')} onClose={() => setView('none')} />}
      {view === 'done' && <TransmitScreen step="done" lock={transmit.lock} onClose={() => setView('none')} />}
      {view === 'run' && <TransmitScreen step={ran ? 'done' : 'running'} brainwave={phase} lock={transmit.lock} onClose={() => setView('file')} />}
      <Controls>
        <Btn on={view === 'before'} onClick={() => setView('before')}>⓪ 실행 전 문서 (버튼 켜짐 → 누르면 실행)</Btn>
        <Btn on={view === 'run'} onClick={() => setView('run')}>뇌파 장치 실행 (전송 중 → 일직선 → 끝)</Btn>
        <Btn on={view === 'done'} onClick={() => setView('done')}>① 전송이 끝난 화면</Btn>
        <Btn on={view === 'file'} onClick={() => setView('file')}>② 닫았다가 다시 연 화면 (1장: 공동연구 | 화살표 → 2장: 나는 누구지? + 꺼진 실행 버튼)</Btn>
      </Controls>
    </div>
  );
}
