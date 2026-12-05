import { useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { captureReportTurn, ReportPageTurn, type ReportTurn } from './ReportPageTurn';
import { useReportGestures } from './useReportGestures';
import { playSfx } from '../ui/sfx';

type Side = 'left' | 'right';

/**
 * 끌어 넘기는 책(드래그 책)의 기본 규격 — 오펠리아 보고서(ReportBookViewer)·에바 ‘뇌파 장치’(BrainDeviceFile)가 같이 쓴다.
 *
 * 마크업 계약(모양·효과는 design/report.css):
 *   .report-book.ophelia-report > .report-binder {...binderProps}
 *     … .report-board__page > .report-sheet[data-slot="left"|"right"] > .report-sheet__flow
 *   그리고 binder 안 어딘가에 {turnLayer}.
 * - 가로로 밀거나 빠르게 튕기면 한 펼침씩 넘긴다(useReportGestures). `.report-sheet__selectable`이 펼쳐져 있을 때만 끄는 동안 선택 상자가 그려진다.
 * - 넘길 때 지금 장을 찍어 3D로 넘긴다(ReportPageTurn). 서버가 옮긴 펼침(낭독 따라가기 등)은 넘김 없이 바로 편다 — 진행 중인 넘김도 끝낸다.
 * - 대사 재생 중(`.game[data-busy]`)에는 밀어 넘기지 않는다.
 */
export function useDragBook({ spread, paused = false, onSwipe }: {
  /** 지금 펼친 펼침 번호(표지는 -1). 넘김은 이 값이 target이 되는 렌더에만 보인다. */
  spread: number;
  /** true면 넘김을 그리지 않고 진행 중인 것도 끝낸다(보고서 해금 글리치 등). */
  paused?: boolean;
  /** 가로 밀기 한 번(다음 1 / 이전 -1). 장을 넘겼으면 true — 넘김 소리를 낸다. */
  onSwipe: (step: 1 | -1) => boolean;
}) {
  const binder = useRef<HTMLDivElement>(null);
  const turnId = useRef(0);
  const [turn, setTurn] = useState<ReportTurn | null>(null);
  const gestures = useReportGestures((step) => {
    if (onSwipe(step)) playSfx('page');
  });
  useLayoutEffect(() => {
    if (turn && (turn.target !== spread || paused)) setTurn(null);
  }, [turn, spread, paused]);

  return {
    binder,
    binderProps: {
      ref: binder,
      ...gestures,
      // 장을 길게 눌러도 시스템 메뉴·선택이 뜨지 않게 한다(아이패드·갤럭시탭).
      onContextMenu: (e: MouseEvent) => {
        if (e.target instanceof Element && e.target.closest('.report-sheet__flow')) e.preventDefault();
      },
    },
    /** 대사 재생 중이면 true — 탭(색인) 말고는 넘기지 않는다. */
    busy: () => Boolean(binder.current?.closest('.game[data-busy="true"]')),
    /** 지금 펼친 두 장을 찍는다(넘기기 직전). target 펼침에서 moving 쪽 장이 넘어간다. */
    capture: (target: number, moving: Side) => captureReportTurn(binder.current, ++turnId.current, target, moving),
    /** 찍어 둔 넘김을 튼다(null이면 넘김 없이). */
    play: setTurn,
    turnLayer: turn && turn.target === spread && !paused
      ? <ReportPageTurn key={turn.id} turn={turn} binder={binder} onDone={() => setTurn(null)} />
      : null,
  };
}
