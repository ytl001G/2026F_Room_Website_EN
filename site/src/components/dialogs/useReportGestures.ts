import { useRef, type PointerEvent } from 'react';
import { FLICK_MS, FLICK_PX_PER_MS } from '../../game/defaults';

type Point = { x: number; y: number };
type Bounds = { left: number; top: number; right: number; bottom: number };
type AreaSelection = {
  /** 상자를 그리는 곳(책 전체 = binder). */
  flow: HTMLElement;
  /** 누를 때 한 번 잰 binder 위치·배율 — 끄는 동안 매번 재면 레이아웃을 강제로 다시 돈다. */
  frame: { left: number; top: number; scaleX: number; scaleY: number };
  bounds: Bounds;
  clues: { node: HTMLElement; rect: DOMRect }[];
  box: HTMLDivElement;
  /** 표지 위 상자: 단서를 고르지 않는 모양뿐이라 손을 떼면 평소처럼 밀어 넘김으로 본다. */
  cover?: boolean;
};
type Gesture = { id: number; start: Point; at: number; selection?: AreaSelection };


const point = (e: PointerEvent) => ({ x: e.clientX, y: e.clientY });
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function selectArea({ flow, frame, bounds, clues, box }: AreaSelection, start: Point, end: Point) {
  const left = clamp(Math.min(start.x, end.x), bounds.left, bounds.right);
  const top = clamp(Math.min(start.y, end.y), bounds.top, bounds.bottom);
  const right = clamp(Math.max(start.x, end.x), bounds.left, bounds.right);
  const bottom = clamp(Math.max(start.y, end.y), bounds.top, bounds.bottom);
  const dragging = Math.hypot(right - left, bottom - top) >= 4;

  for (const { node, rect } of clues) {
    const intersects = rect.left < right && rect.right > left && rect.top < bottom && rect.bottom > top;
    node.toggleAttribute('data-area-selected', dragging && intersects);
  }
  if (!dragging) { box.remove(); return; }

  // 자리는 transform으로 옮긴다(자기 합성 레이어라 책 본문을 다시 그리지 않는다).
  box.style.transform = `translate(${(left - frame.left) / frame.scaleX}px, ${(top - frame.top) / frame.scaleY}px)`;
  box.style.width = `${(right - left) / frame.scaleX}px`;
  box.style.height = `${(bottom - top) / frame.scaleY}px`;
  if (!box.parentNode) flow.append(box);
}

/** 포인터 좌표는 화면 px, 무대는 배율이 걸려 있을 수 있다 — binder 기준으로 바꿀 값을 누를 때 한 번만 잰다. */
function measureFrame(flow: HTMLElement) {
  const rect = flow.getBoundingClientRect();
  const scaleX = flow.offsetWidth ? rect.width / flow.offsetWidth : 1;
  const scaleY = flow.offsetHeight ? rect.height / flow.offsetHeight : 1;
  return { left: rect.left - flow.scrollLeft * scaleX, top: rect.top - flow.scrollTop * scaleY, scaleX, scaleY };
}

const OPEN_SHEETS = ".report-sheet:is([data-slot='left'], [data-slot='right'])";
/** 지금 펼친 두 쪽(left·right)에 있는 선택 가능한 글 영역. 넘기는 중인 장·숨긴 장은 뺀다. */
const visibleSurfaces = (root: Element) => Array.from(root.querySelectorAll<HTMLElement>(`${OPEN_SHEETS} .report-sheet__selectable`));

/** 펼친 두 쪽을 합친 사각형 — 선택 상자는 이 밖으로 나가지 않는다. */
function pagesBounds(root: Element): Bounds {
  const rects = Array.from(root.querySelectorAll(OPEN_SHEETS), (el) => el.getBoundingClientRect());
  return {
    left: Math.min(...rects.map((r) => r.left)), top: Math.min(...rects.map((r) => r.top)),
    right: Math.max(...rects.map((r) => r.right)), bottom: Math.max(...rects.map((r) => r.bottom)),
  };
}

/** 글 영역 안에서 스크롤로 가려지지 않고 보이는 단서만. */
function visibleClues(surfaces: HTMLElement[]) {
  return surfaces.flatMap((surface) => {
    const view = (surface.closest('.report-sheet__flow') ?? surface).getBoundingClientRect();
    return Array.from(surface.querySelectorAll<HTMLElement>('.report-clue'), (node) => ({ node, rect: node.getBoundingClientRect() }))
      .filter(({ rect }) => rect.bottom > view.top && rect.top < view.bottom && rect.right > view.left && rect.left < view.right);
  });
}

/**
 * 선택 가능한 글이 펼쳐져 있으면 책 어디서든 사각형을 그려 단서를 고른다(왼쪽 쪽에서 오른쪽 쪽까지 이어서). 빠르게 가로로 튕기면 장을 넘긴다.
 * 그런 글이 없는 펼침에서는 가로로 밀어 장을 넘긴다.
 */
export function useReportGestures(onSwipe: (step: 1 | -1) => void) {
  const active = useRef<Gesture | null>(null);
  const end = (e: PointerEvent<HTMLDivElement>) => {
    if (active.current?.id !== e.pointerId) return;
    // 손을 떼면 상자가 사라지고, 드러난 단서(끝없는 탐구)도 다시 본문 색으로 숨는다 — 끄는 동안만 보인다.
    active.current.selection?.box.remove();
    active.current.selection?.clues.forEach(({ node }) => node.removeAttribute('data-area-selected'));
    active.current = null;
  };
  return {
    onPointerDown(e: PointerEvent<HTMLDivElement>) {
      if (active.current || e.button !== 0 || !e.isPrimary || !(e.target instanceof Element)) return;
      if (e.target.closest('button, input, select, textarea, a, [contenteditable], [inert]')) return;
      const start = point(e);
      const gesture: Gesture = { id: e.pointerId, start, at: e.timeStamp };
      const book = e.currentTarget;
      // 표지가 덮여 있으면 뒤의 장은 안 보인다 — 단서 없이 표지 안에서 상자만 그린다(상자로 고르는 책이라는 걸 알게, 2026-11-15 사용자).
      const cover = book.closest(".report-book[data-view='cover']") ? book.querySelector<HTMLElement>('.report-cover__face') : null;
      const surfaces = cover ? [] : visibleSurfaces(book);
      if (cover || surfaces.length > 0) {
        e.preventDefault();
        book.querySelectorAll('[data-area-selected]').forEach((node) => node.removeAttribute('data-area-selected'));
        const box = document.createElement('div');
        box.className = 'report-selection-box';
        box.setAttribute('aria-hidden', 'true');
        const clues = visibleClues(surfaces);
        // 노아 잠금 뒤 최·적·해가 보이는 쪽: 상자 테두리를 노아 초록으로(report.css).
        if (clues.some(({ node }) => node.dataset.clueColor === 'green' && node.closest("[data-select-tone='noah']"))) box.dataset.tone = 'noah';
        gesture.selection = {
          flow: book,
          frame: measureFrame(book),
          bounds: cover ? cover.getBoundingClientRect() : pagesBounds(book),
          clues,
          box,
          cover: Boolean(cover),
        };
      }
      active.current = gesture;
      e.currentTarget.setPointerCapture?.(e.pointerId);
    },
    onPointerMove(e: PointerEvent<HTMLDivElement>) {
      const gesture = active.current;
      if (gesture?.id === e.pointerId && gesture.selection) selectArea(gesture.selection, gesture.start, point(e));
    },
    onPointerUp(e: PointerEvent<HTMLDivElement>) {
      const gesture = active.current;
      if (gesture?.id !== e.pointerId) return;
      end(e);
      const dx = e.clientX - gesture.start.x;
      const dy = e.clientY - gesture.start.y;
      const threshold = Math.max(32, e.currentTarget.getBoundingClientRect().width * .065);
      const horizontal = Math.abs(dx) >= threshold && Math.abs(dx) > 1.4 * Math.abs(dy);
      const ms = Math.max(1, e.timeStamp - gesture.at);
      // 글을 고를 수 있는 펼침에서는 천천히 끌면 선택, 빠르게 튕기면 장 넘김.
      const flick = horizontal && ms <= FLICK_MS && Math.abs(dx) / ms >= FLICK_PX_PER_MS;
      if (gesture.selection && !gesture.selection.cover && !flick) return;
      if (horizontal) onSwipe(dx < 0 ? 1 : -1);
    },
    onPointerCancel: end,
    onLostPointerCapture: end,
  };
}
