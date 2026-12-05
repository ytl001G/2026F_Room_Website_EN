import { useContext, useRef } from 'react';
import type { DocItem } from '../../game/content';
import { revealRuns, voiceAttr, voicePart, VoiceRevealContext } from '../../game/voiceReveal';
import { MinimalDialog } from './MinimalDialog';
import { useReadingScroll, type ReadingReady } from './useReadingScroll';

/**
 * 노아 1부 메모(음성). 태블릿 문서 창(작은 메모 크기) 안에 노아 글씨체·초록 글자, 단서 '다른 곳'만 노란 글자.
 * 재생 중에는 창 위쪽에 파형이 뜨고 읽는 문단이 강조된다. 추가 잠금·재생 중(held)에는 닫을 수 없다.
 */
export function NoahMemoDialog({ doc, playing = false, held = false, extraLocked = false, highlightId, onClose, onReadingReady }: {
  doc: DocItem; playing?: boolean; held?: boolean; extraLocked?: boolean; highlightId?: string | null;
  onClose?: () => void;
  onReadingReady?: ReadingReady;
}) {
  const body = useRef<HTMLDivElement>(null);
  const voice = useContext(VoiceRevealContext);
  useReadingScroll(body, playing ? highlightId : null, onReadingReady);
  return (
    <MinimalDialog title={doc.title} kind="noah-memo" theme="noah" variant="paper" size="memo" face="noah-hand"
      onClose={extraLocked ? undefined : onClose} closeDisabled={held}> {/* 추가 잠금 중에는 어차피 닫히지 않으니 X 버튼 자체를 없앤다 */}
      <div ref={body} className="noah-memo__paragraphs" data-memo-branch={doc.memoBranch}>
        {doc.paragraphs?.map((p) => {
          const part = voicePart(voice, p.id); // 낭독 중이면 읽은 데까지만(game/voiceReveal)
          const runs = revealRuns(p.runs ?? [{ text: p.text }], part) ?? (p.runs ?? [{ text: p.text }]).map((run) => ({ run, shown: run.text, rest: '' }));
          return (
            <p key={p.id} className="mn-text record-noah-font noah-memo__paragraph" data-paragraph={p.id} data-highlight={playing && highlightId === p.id} data-voice={voiceAttr(part)}>
              {runs.map(({ run, shown, rest }, i) => {
                const piece = (text: string) => ('clue' in run && run.clue ? <strong className="noah-memo__clue">{text}</strong> : <span>{text}</span>);
                return <span key={i}>{shown && piece(shown)}{rest && <span className="voice-rest">{piece(rest)}</span>}</span>;
              })}
            </p>
          );
        })}
      </div>
    </MinimalDialog>
  );
}
