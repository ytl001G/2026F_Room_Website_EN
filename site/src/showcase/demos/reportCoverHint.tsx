import { useState } from 'react';
import { DocumentDialog, HomeScreen, StageFrame } from '../../components';
import { roomContent } from '../../game/content';
import type { CoverHint } from '../../components/dialogs/ReportBookViewer';

/**
 * 임시 미리보기(시안): 제온 연구 보고서 표지의 드래그 유도. 실제 게임 화면에는 적용하지 않는다(DocumentDialog `coverHint`는 기본 꺼짐).
 * 표지를 누르거나 끌면 손짓이 멈춘다. `다시 재생`은 표지로 되돌려 처음부터 보여 준다. 주소 인자: `hint=swipe|lift|off`.
 */
export function ReportCoverHintDemo() {
  const initial = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('hint');
  const [hint, setHint] = useState<CoverHint | 'off'>(initial === 'swipe' || initial === 'off' ? initial : 'lift');
  const [run, setRun] = useState(0);
  const [open, setOpen] = useState(true);
  const doc = roomContent('ophelia', 'public')[0].docs[0];
  const button = (value: CoverHint | 'off', label: string) => (
    <button type="button" className="mn-btn" aria-pressed={hint === value} style={{ opacity: hint === value ? 1 : .6 }}
      onClick={() => { setHint(value); setRun((n) => n + 1); setOpen(true); }}>{label}</button>
  );
  return (
    <div style={{ position: 'relative', width: 1280, height: 720, background: '#1c1d1f' }}>
      <StageFrame fit="parent">
        <HomeScreen person="ophelia" account={{ name: '오펠리아', color: 'var(--c-ophelia)', soft: 'var(--c-ophelia-soft)' }} path="/ 오펠리아 / 홈"
          items={[{ id: 'report', name: doc.title, kind: 'file', accent: 'var(--c-ophelia)' }]} onOpen={() => setOpen(true)}>
          <DocumentDialog key={`${hint}-${run}`} open={open} doc={doc} theme="ophelia" onClose={() => setOpen(false)}
            coverHint={hint === 'off' ? undefined : hint} />
        </HomeScreen>
      </StageFrame>
      <div style={{ position: 'absolute', left: 12, bottom: 8, zIndex: 30, display: 'flex', gap: 8, alignItems: 'center', color: 'white', fontSize: 12 }}>
        {button('swipe', 'A 손가락만')}
        {button('lift', 'B 손가락 + 표지 들림')}
        {button('off', '현재(유도 없음)')}
        <button type="button" className="mn-btn" onClick={() => { setRun((n) => n + 1); setOpen(true); }}>다시 재생</button>
      </div>
    </div>
  );
}
