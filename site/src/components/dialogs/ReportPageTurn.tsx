import { useLayoutEffect, useRef, type RefObject } from 'react';

type Side = 'left' | 'right';
type SheetImage = { node: HTMLElement; scrollTop: number };
export type ReportTurn = {
  id: number;
  target: number;
  moving: Side;
  front: SheetImage;
  stationary: SheetImage;
};

const opposite = (side: Side): Side => side === 'left' ? 'right' : 'left';

function copySheet(binder: HTMLElement, side: Side): SheetImage | null {
  const sheet = binder.querySelector<HTMLElement>(`.report-board__page > .report-sheet[data-slot="${side}"]`);
  if (!sheet) return null;
  const node = sheet.cloneNode(true) as HTMLElement;
  for (const el of [node, ...node.querySelectorAll('[id], [data-testid], [data-paragraph]')]) {
    for (const attr of ['id', 'data-testid', 'data-paragraph', 'data-page', 'data-section', 'data-slot']) el.removeAttribute(attr);
  }
  return { node, scrollTop: sheet.querySelector('.report-sheet__flow')?.scrollTop ?? 0 };
}

export function captureReportTurn(binder: HTMLElement | null, id: number, target: number, moving: Side): ReportTurn | null {
  if (!binder?.getBoundingClientRect().width) return null;
  const front = copySheet(binder, moving);
  const stationary = copySheet(binder, opposite(moving));
  return front && stationary ? { id, target, moving, front, stationary } : null;
}

/** Opaque copies sit above the live pages during the turn. Inputs and reading state stay in the live book. */
export function ReportPageTurn({ turn, binder, onDone }: {
  turn: ReportTurn;
  binder: RefObject<HTMLDivElement | null>;
  onDone: () => void;
}) {
  const front = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLDivElement>(null);
  const stationary = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const rear = binder.current && copySheet(binder.current, opposite(turn.moving));
    if (!rear) return;
    const place = (host: HTMLDivElement | null, image: SheetImage) => {
      host?.replaceChildren(image.node);
      const flow = image.node.querySelector('.report-sheet__flow');
      if (flow) flow.scrollTop = image.scrollTop;
    };
    place(front.current, turn.front);
    place(back.current, rear);
    place(stationary.current, turn.stationary);
  }, [binder, turn]);

  return (
    <div className="report-turn" data-moving={turn.moving} aria-hidden="true" inert
      onAnimationEnd={(e) => { if (e.target === e.currentTarget && e.animationName === 'report-turn-handoff') onDone(); }}>
      <div className="report-turn__stationary" ref={stationary} />
      <div className="report-turn__leaf">
        <div className="report-turn__face report-turn__face--front" ref={front} />
        <div className="report-turn__face report-turn__face--back" ref={back} />
      </div>
    </div>
  );
}
