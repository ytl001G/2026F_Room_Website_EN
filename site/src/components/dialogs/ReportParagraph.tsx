import { useEffect, useRef, useState } from 'react';
import type { Paragraph } from '../../game/content';
import { revealRuns, useVoicePart, voiceAttr } from '../../game/voiceReveal';

/** 노아의 글씨체(그리운 한글 고운)로 쓰는 문단: 제48행성일 끼어든 글(intrusion)·노아 하손 비공개 기록(noah). */
export const isNoahHand = (p: Pick<Paragraph, 'variant'>) => p.variant === 'intrusion' || p.variant === 'noah';

/** 낭독 강조색: 비아가 짚어 읽으면 주황(vea), 노아 기록 음성이 재생 중이면 노아 초록(noah). */
export type ReportHighlightTone = 'vea' | 'noah';

/**
 * ::selection은 글꼴을 바꿀 수 없으므로 실제 선택 범위에 포함된 단서에만 스타일을 적용한다.
 * 선택되지 않은 단서는 본문과 글꼴·색이 같다(드래그해야만 드러나는 장치 — report.css `.report-clue`).
 */
function SelectionClue({ text, color }: { text: string; color: 'yellow' | 'green' }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [selected, setSelected] = useState(false);
  useEffect(() => {
    const update = () => {
      const selection = window.getSelection();
      const node = ref.current;
      let contains = false;
      if (node && selection && !selection.isCollapsed) {
        for (let i = 0; i < selection.rangeCount; i++) {
          if (selection.getRangeAt(i).intersectsNode(node)) contains = true;
        }
      }
      setSelected(contains);
    };
    document.addEventListener('selectionchange', update);
    update();
    return () => document.removeEventListener('selectionchange', update);
  }, []);
  return <span ref={ref} className="report-clue" data-clue-color={color} data-selected={selected}>{text}</span>;
}

/**
 * 원문과 문단 id를 보존한다. 낭독에 따른 이동·강조 연출은 이 컴포넌트에서 시작하지 않는다(장 넘김은 ReportBookViewer).
 * 한 문단이 두 장에 걸쳐 잘리면 두 조각 모두 같은 data-paragraph를 가지므로 강조도 함께 켜진다.
 */
export function ReportParagraph({ paragraph: p, highlightId, highlightTone = 'vea' }: { paragraph: Paragraph; highlightId?: string | null; highlightTone?: ReportHighlightTone }) {
  const part = useVoicePart(p.id); // 낭독 중이면 읽은 데까지만(game/voiceReveal)
  const runs = revealRuns(p.runs ?? [{ text: p.text }], part) ?? (p.runs ?? [{ text: p.text }]).map((run) => ({ run, shown: run.text, rest: '' }));
  return (
    <p className={`mn-text report-paragraph${isNoahHand(p) ? ' record-noah-font' : ''}`}
      data-paragraph={p.id} data-highlight={highlightId === p.id} data-variant={p.variant}
      data-tone={highlightId === p.id ? highlightTone : undefined} data-voice={voiceAttr(part)}>
      {runs.map(({ run, shown, rest }, i) => {
        const piece = (text: string) => 'clue' in run && run.clue
          ? <SelectionClue text={text} color={run.clue} />
          : 'bold' in run && run.bold ? <strong>{text}</strong> : <span>{text}</span>;
        return <span key={i}>{shown && piece(shown)}{rest && <span className="voice-rest">{piece(rest)}</span>}</span>;
      })}
    </p>
  );
}
