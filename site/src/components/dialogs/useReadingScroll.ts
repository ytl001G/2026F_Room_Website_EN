import { useLayoutEffect, useRef, type RefObject } from 'react';

export type ReadingReady = (paragraph: string) => void;

/** Scroll only the document's own viewport, once per cue. Manual browsing stays free between cues. */
export function useReadingScroll(scope: RefObject<HTMLElement | null>, paragraph: string | null | undefined,
  onReady?: ReadingReady, pageKey?: string, scroll = true) {
  const ready = useRef(onReady);
  ready.current = onReady;
  const applied = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!paragraph) { applied.current = null; return; }
    if (applied.current === paragraph) return;
    const root = scope.current;
    const target = root && Array.from(root.querySelectorAll<HTMLElement>('[data-paragraph]')).find((p) => p.dataset.paragraph === paragraph);
    if (!target) return; // A paged report first renders the requested page.
    if (scroll) {
      const viewport = root?.matches('[data-reading-scroll]') ? root : root?.closest<HTMLElement>('.mn-dialog__body');
      if (!viewport) return;
      const frame = viewport.getBoundingClientRect();
      const rect = target.getBoundingClientRect();
      const scale = frame.height ? viewport.clientHeight / frame.height : 1;
      const top = Math.max(0, Math.min(viewport.scrollHeight - viewport.clientHeight,
        viewport.scrollTop + (rect.top - frame.top) * scale - viewport.clientHeight * .2));
      // Position before acknowledging the cue, so the next spoken line never starts off-screen.
      viewport.scrollTop = top;
    }
    applied.current = paragraph;
    ready.current?.(paragraph);
  }, [paragraph, pageKey, scope, scroll]);
}
