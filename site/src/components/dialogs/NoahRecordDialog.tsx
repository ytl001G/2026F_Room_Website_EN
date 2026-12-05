import { useRef } from 'react';
import type { DocItem } from '../../game/content';
import { MinimalDialog } from './MinimalDialog';
import { ReportParagraph } from './ReportParagraph';
import { useReadingScroll, type ReadingReady } from './useReadingScroll';

/** 노아 2부 기록(서버가 연 뒤에만 보인다). 태블릿 문서 창 안에 노아 글씨체·초록 글자. 낭독 신호(highlightId)는 서버가 보낸다. */
export function NoahRecordDialog({ doc, onClose, highlightId, onReadingReady }: { doc: DocItem; onClose?: () => void; highlightId?: string | null; onReadingReady?: ReadingReady }) {
  const body = useRef<HTMLDivElement>(null);
  useReadingScroll(body, highlightId, onReadingReady);
  return <MinimalDialog title={doc.title} kind="noah-record" theme="noah" variant="paper" size="doc" face="noah-hand" onClose={onClose}>
    <div ref={body} className="noah-record__paragraphs">
      {doc.paragraphs?.map((paragraph) => <ReportParagraph key={paragraph.id} paragraph={paragraph} highlightId={highlightId} />)}
    </div>
  </MinimalDialog>;
}
