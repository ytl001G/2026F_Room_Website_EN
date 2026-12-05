import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { DocSection, Paragraph, ReportPage } from '../../game/content';
import { useReadingScroll, type ReadingReady } from './useReadingScroll';
import { isNoahHand } from './ReportParagraph';
import { BinderArrow, BinderClose, BinderTab, HiddenEye } from './ReportBinder';
import type { ReportTurn } from './ReportPageTurn';
import { useDragBook } from './useDragBook';
import { playSfx } from '../ui/sfx';
import { REPORT_GLITCH_MS } from '../../game/defaults';
export { REPORT_GLITCH_MS };

/** 시안: 표지 드래그 유도. 'swipe' 손가락만, 'lift' 손가락 + 표지 끝이 살짝 들림. 처음 누르면 멈춘다. */
export type CoverHint = 'swipe' | 'lift';

interface Props {
  /** 시안(기본 꺼짐): 표지가 닫혀 있는 동안 넘기는 손짓을 되풀이해 보인다. */
  coverHint?: CoverHint;
  sections: DocSection[];
  /**
   * 처음 펼칠 곳(서버 `autoOpen.section`): 구역 id 또는 `'input'`(잠금 장). 없으면 표지부터.
   * 값이 바뀌면 그곳으로 넘긴다(서버 `doc-reveal {section:'input'}` 등). 잠긴 구역을 가리키면 공통 암호 입력 장을 편다.
   */
  initialSection?: string | null;
  /** 서버 `doc-reveal {section}`: 그 구역(`'input'`이면 잠금 장)으로 넘긴다. nonce가 바뀔 때마다 — 같은 곳을 다시 요청해도 넘긴다. */
  reveal?: { section: string; nonce: number } | null;
  renderParagraph: (paragraph: Paragraph) => ReactNode;
  onRevealChange?: (revealing: boolean) => void;
  animateHiddenReveal?: boolean;
  /** 작성자 전체 이름. 표지 서명 라벨의 설명으로만 쓴다(장마다 쓰지 않는다 — 48행성일은 작성자가 다르다). */
  author?: string;
  readingParagraph?: string | null;
  onReadingReady?: ReadingReady;
  onSectionRead?: (section: string) => void;
  /** 지금 펼친 두 장에 보이는 구역마다 한 번씩(잠금 장은 'input'), 표지·준비 전에는 null. 이 장의 구역이 마지막으로 불린다. */
  onSectionVisible?: (section: string | null) => void;
  /** 표지 제목 라벨. */
  title?: string;
  /** 표지 서명 라벨(디자인: Ophelia). */
  signature?: string;
  /** false면 표지 없이 첫 장부터 편다. */
  showCover?: boolean;
  /** 잠금 장의 입력칸(ReportInput). 다른 장을 보는 동안에도 마운트를 유지한다(쓰던 값 보존). */
  input?: ReactNode;
  /** 잠금 장을 놓을 자리: 이 구역 바로 뒤(서버 명세 `input.after`). 기본은 첫 열린 구역 뒤. */
  inputAfter?: string;
  /** 입력칸 맥동 중(fx attention 'input'): 잠금 장이 안 보이면 그쪽 화살표가 맥동한다. */
  inputAttention?: boolean;
  onClose?: () => void;
  closeDisabled?: boolean;
}

/** 잠금 장(입력칸)의 구역 이름 — initialSection·onSectionVisible에서 쓴다. */
export const REPORT_INPUT_SECTION = 'input';
const COVER = '#cover';
/** 마지막 장까지 펼치면 읽음으로 알리는 구역. */
const READ_TRACKED = ['public', 'private', 'noah-hidden'];
/** 낭독 신호가 와도 장을 저절로 넘기지 않는 구역 — 플레이어가 넘긴다(그쪽 화살표가 맥동한다). */
const MANUAL_TURN = ['joint'];
/** 색인 스티커 색(구역 → 톤). */
const TAB_TONE: Record<string, string> = { public: 'ophelia', private: 'ophelia', 'noah-hidden': 'noah', joint: 'eva' };

type BookSheet =
  | { kind: 'text'; key: string; section: DocSection; index: number; count: number; page: ReportPage }
  | { kind: 'lock'; key: string }
  | { kind: 'blank'; key: string };

const sectionPages = (section: DocSection): ReportPage[] =>
  section.pages?.length ? section.pages : [{ id: 'body', title: section.title, paragraphs: section.paragraphs ?? [] }];
/** 날짜 하나가 모두 노아의 글(48행성일·숨겨진 기록)이면 제목도 노아 글씨·초록 밑줄. */
const noahPage = (page: ReportPage) => page.paragraphs.length > 0 && page.paragraphs.every(isNoahHand);
/** 공동 연구 머리말(2026-11-15): '공동 연구' 글씨 없이 이름만 그 인물의 상징색으로(오펠리아 노랑 · 에바 파랑). */
const JOINT_NAME_COLOR: [string, string][] = [['오펠리아', 'var(--c-ophelia)'], ['에바', 'var(--c-eva)'], ['Ophelia', 'var(--c-ophelia)'], ['Eva', 'var(--c-eva)']];
export const jointNames = (value: string) => value.split(', ').map((name, i) => (
  <span key={name}>{i > 0 && ', '}<span className="report-meta__name" style={{ color: JOINT_NAME_COLOR.find(([k]) => name.startsWith(k))?.[1] }}>{name}</span></span>
));
const metaRows = (section: DocSection) => [...(section.meta ?? []), ...(!section.pages && section.description ? [{ label: '', value: section.description }] : [])];

/**
 * 오펠리아 제온 연구 보고서 바인더(디자인 PDF tablet.pdf 11–14쪽).
 * 날짜별 기록을 한 장씩 두고 공개 기록 뒤에 공통 암호 입력 장을 둔다. 열린 구역만 본문과 색인에 올린다.
 * 페이지 선택만 로컬 상태로 보관한다. 잠금/해금은 서버 stage에서 유도된 sections가 결정한다.
 */
export function ReportBookViewer({ coverHint, sections, initialSection, reveal = null, renderParagraph, onRevealChange, animateHiddenReveal = true, author, readingParagraph, onReadingReady, onSectionRead, onSectionVisible,
  title = 'Xeon Research Report', signature = 'Ophelia', showCover = true, input, inputAfter, inputAttention = false, onClose, closeDisabled = false }: Props) {
  const [selection, setSelection] = useState<{ section: string; sheet: number }>(() => ({
    section: initialSection ?? (showCover ? COVER : sections[0]?.id ?? COVER), sheet: 0,
  }));

  // 시안 표지 유도: 책에 처음 손을 대면(끌기·탭 모두) 그만 보인다.
  const pendingUnlockTurn = useRef<{ section: string; turn: ReportTurn } | null>(null);

  // ── 숨겨진 기록 해금 글리치 ──
  const hiddenOpen = sections.some((s) => s.id === 'noah-hidden' && !s.locked);
  const previousHiddenOpen = useRef(hiddenOpen);
  const previousLocks = useRef(new Map(sections.map((s) => [s.id, Boolean(s.locked)])));
  const [revealing, setRevealing] = useState(false);
  // 서버가 해금을 확정한 첫 렌더부터 원문을 가린다. 로컬 정답 판정으로 잠금을 풀지 않는다.
  const masking = animateHiddenReveal && hiddenOpen && (revealing || !previousHiddenOpen.current);
  useLayoutEffect(() => {
    const opened = sections.find((s) => !s.locked && previousLocks.current.get(s.id) === true);
    if (opened) {
      // Keep the sheets under the password form for the existing page turn.
      const snapshot = drag.capture(-1, 'right');
      pendingUnlockTurn.current = snapshot ? { section: opened.id, turn: snapshot } : null;
      setSelection({ section: opened.id, sheet: 0 });
    }
    if (animateHiddenReveal && hiddenOpen && !previousHiddenOpen.current) setRevealing(true);
    if (!hiddenOpen || !animateHiddenReveal) setRevealing(false);
    previousHiddenOpen.current = hiddenOpen;
    previousLocks.current = new Map(sections.map((s) => [s.id, Boolean(s.locked)]));
  }, [sections, hiddenOpen, animateHiddenReveal]);
  useLayoutEffect(() => { onRevealChange?.(masking); }, [masking, onRevealChange]);
  useEffect(() => {
    if (!revealing) return;
    const timer = window.setTimeout(() => setRevealing(false), REPORT_GLITCH_MS);
    return () => window.clearTimeout(timer);
  }, [revealing]);
  const previousInitial = useRef(initialSection);
  useEffect(() => {
    if (initialSection && previousInitial.current !== initialSection) setSelection({ section: initialSection, sheet: 0 });
    previousInitial.current = initialSection;
  }, [initialSection]);
  useEffect(() => {
    if (reveal) setSelection({ section: reveal.section, sheet: 0 });
  }, [reveal?.nonce]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── 책 구성: 구역마다 왼쪽 장에서 시작, 잠금 장은 inputAfter 구역 바로 뒤 ──
  const visibleSections = sections.filter((s) => !s.locked && !(masking && s.id === 'noah-hidden'));
  const lockAfter = inputAfter ?? visibleSections[0]?.id;
  const book: BookSheet[] = [];
  const padLeft = () => { if (book.length % 2) book.push({ kind: 'blank', key: `blank-${book.length}` }); };
  let lockPlaced = input === undefined;
  for (const section of visibleSections) {
    padLeft();
    const pages = sectionPages(section);
    pages.forEach((page, index) => book.push({ kind: 'text', key: `${section.id}:${page.id}`, section, index, count: pages.length, page }));
    if (!lockPlaced && section.id === lockAfter) { book.push({ kind: 'lock', key: 'lock' }); lockPlaced = true; }
  }
  if (!lockPlaced) book.push({ kind: 'lock', key: 'lock' });
  padLeft();
  const spreadCount = book.length / 2;
  const lockIndex = book.findIndex((b) => b.kind === 'lock');
  const indexOf = (section: string, sheet: number) => {
    if (section === COVER) return -1;
    if (section === REPORT_INPUT_SECTION || sections.some((s) => s.id === section && s.locked) || (masking && section === 'noah-hidden')) return lockIndex;
    const own = book.filter((b) => b.kind === 'text' && b.section.id === section);
    const target = own[Math.min(sheet, own.length - 1)];
    return target ? book.indexOf(target) : -1;
  };
  let at = indexOf(selection.section, selection.sheet);
  if (at < 0 && selection.section !== COVER && book.length) at = 0;
  if (at < 0 && !showCover && book.length) at = 0;
  const spread = at < 0 ? -1 : Math.floor(at / 2);
  const shown = spread < 0 ? [] : [book[spread * 2], book[spread * 2 + 1]].filter(Boolean);
  const drag = useDragBook({ spread, paused: masking, onSwipe: (step) => go(spread + step) });
  useLayoutEffect(() => {
    const pending = pendingUnlockTurn.current;
    if (!pending || masking) return;
    if (!sections.some((section) => section.id === pending.section && !section.locked)) {
      pendingUnlockTurn.current = null;
      return;
    }
    if (!shown.some((sheet) => sheet.kind === 'text' && sheet.section.id === pending.section)) return;
    pendingUnlockTurn.current = null;
    drag.play({ ...pending.turn, target: spread });
  });
  const lockShown = shown.some((b) => b.kind === 'lock');
  // 입력 장이 보일 때마다(처음·넘겨 돌아올 때) 손가락이 끌어 그리는 연출을 다시 재생한다: a/b를 번갈아 바꿔 CSS 애니메이션을 처음부터 돈다(1부 입력칸 한정 — 공동 연구는 CSS가 뺀다).
  const [lockDraw, setLockDraw] = useState<'a' | 'b' | undefined>(undefined);
  const lockWas = useRef(false);
  useEffect(() => {
    if (lockShown && !lockWas.current) setLockDraw((d) => (d === 'a' ? 'b' : 'a'));
    lockWas.current = lockShown;
  }, [lockShown]);
  const textShown = shown.filter((b): b is Extract<BookSheet, { kind: 'text' }> => b.kind === 'text');
  const contains = (b: BookSheet, id: string) => b.kind === 'text' && b.page.paragraphs.some((p) => p.id === id);

  // ── 알림: 보이는 구역·읽음 ──
  const sectionVisible = useRef(onSectionVisible);
  sectionVisible.current = onSectionVisible;
  const visibleIds = [...new Set(shown.flatMap((b) => b.kind === 'text' ? [b.section.id] : b.kind === 'lock' ? [REPORT_INPUT_SECTION] : []))]
    .sort((a, b) => Number(a === selection.section) - Number(b === selection.section));
  const visibleKey = masking ? '' : visibleIds.join('|');
  useLayoutEffect(() => {
    if (!visibleKey) { sectionVisible.current?.(null); return; }
    for (const id of visibleKey.split('|')) sectionVisible.current?.(id);
  }, [visibleKey]);
  const sectionRead = useRef(onSectionRead);
  sectionRead.current = onSectionRead;
  const finished = textShown.filter((b) => b.index === b.count - 1 && READ_TRACKED.includes(b.section.id)).map((b) => b.section.id).join('|');
  useLayoutEffect(() => {
    if (!finished || masking) return;
    for (const id of finished.split('|')) sectionRead.current?.(id);
  }, [finished, masking]);

  // ── 낭독 따라가기: 신호마다 한 번 그 문단이 있는 장으로 넘기고, 보이면 알린다 ──
  // 공동 연구(MANUAL_TURN)는 넘기지 않는다(2026-11-15): 플레이어가 그 문단이 있는 장을 펴면 useReadingScroll이 알리고(서버 ack) 다음 낭독이 시작된다.
  const readingIndex = readingParagraph ? book.findIndex((b) => contains(b, readingParagraph)) : -1;
  const readingTarget = readingIndex >= 0 ? book[readingIndex] : undefined;
  const manualTurn = readingTarget?.kind === 'text' && MANUAL_TURN.includes(readingTarget.section.id);
  const followed = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!readingParagraph) { followed.current = null; return; }
    if (masking || manualTurn || followed.current === readingParagraph) return;
    const index = readingIndex;
    if (index < 0) return;
    followed.current = readingParagraph;
    const target = book[index];
    if (target.kind !== 'text') return;
    // 다른 펼침이면 손으로 넘길 때와 같은 장 넘김 연출·소리를 낸다(2026-11-14: 낭독이 장을 넘길 때 연출이 없었다).
    const to = Math.floor(index / 2);
    if (spread >= 0 && to !== spread) { drag.play(drag.capture(to, to > spread ? 'right' : 'left')); playSfx('page'); }
    setSelection({ section: target.section.id, sheet: target.index });
  });
  const [noahClosingLineRevealed, setNoahClosingLineRevealed] = useState(false);
  const noahClosingCue = readingParagraph === 'nh-9' && hiddenOpen && !masking;
  useLayoutEffect(() => {
    if (noahClosingCue) setNoahClosingLineRevealed(true);
    else if (!hiddenOpen) setNoahClosingLineRevealed(false);
  }, [noahClosingCue, hiddenOpen]);

  const closingSpread = textShown[0]?.section.id === 'noah-hidden' && textShown[0].page.id === 'noah-3';
  const readingFlow = useRef<HTMLDivElement>(null);
  const readingSheet = readingParagraph ? textShown.find((b) => contains(b, readingParagraph)) : undefined;
  useReadingScroll(readingFlow, masking ? null : readingParagraph, onReadingReady, readingSheet?.key,
    readingSheet?.section.id !== 'noah-hidden');

  // ── 넘김 ──
  const go = (target: number, fromTab = false) => {
    if (masking || target === spread || target >= spreadCount || target < (showCover ? -1 : 0)) return false;
    if (!fromTab && drag.busy()) return false;
    const next = target < 0 ? { section: COVER, sheet: 0 } : null;
    const pair = book.slice(target * 2, target * 2 + 2);
    const text = pair.find((b) => b.kind === 'text');
    const destination = next ?? (text ? { section: text.section.id, sheet: text.index }
      : pair.some((b) => b.kind === 'lock') ? { section: REPORT_INPUT_SECTION, sheet: 0 } : null);
    if (!destination) return false;
    drag.play(spread >= 0 && target >= 0 ? drag.capture(target, target > spread ? 'right' : 'left') : null);
    setSelection(destination);
    return true;
  };
  const select = (section: DocSection) => {
    const target = indexOf(section.id, 0);
    if (target >= 0 && go(Math.floor(target / 2), true)) playSfx('page');
  };

  // 입력칸이 짚혔는데 잠금 장이 안 보이면 그쪽으로 가는 화살표가 맥동한다.
  const lockSpread = lockIndex < 0 ? -1 : Math.floor(lockIndex / 2);
  // 손으로 넘길 낭독 문단이 안 보여도 같은 화살표가 맥동한다.
  const readingSpread = manualTurn && !masking ? Math.floor(readingIndex / 2) : spread;
  const pointTo = readingSpread !== spread ? (readingSpread > spread ? 'next' : 'previous')
    : inputAttention && lockIndex >= 0 && !lockShown ? (lockSpread > spread ? 'next' : 'previous') : null;
  const currentTab = spread < 0 ? null : textShown.find((b) => b.section.id === selection.section)?.section.id ?? textShown[0]?.section.id ?? null;

  const spreadTitle = currentTab === 'public' ? "Ophelia's Research Report"
    : currentTab === 'private' ? 'Private Research Report'
    : currentTab === 'noah-hidden' ? "Noah Hason's Private Record"
    : currentTab === 'joint' ? 'Joint Research' : null;

  const canGoNext = !masking && spread < spreadCount - 1;
  const canGoPrevious = !masking && (spread > 0 || (spread === 0 && showCover));
  const lockSheet = (slot: string) => (
    <article key="lock" className={`report-sheet report-sheet--lock${slot === 'offstage' ? ' report-sheet--offstage' : ''}`} data-slot={slot}
      data-section={REPORT_INPUT_SECTION} data-page="input" data-has-next={(slot === 'right' && canGoNext) || undefined} aria-label="Enter password">
      <div className="report-lock" data-draw={lockDraw}>{input}</div>
    </article>
  );
  const textSheet = (b: Extract<BookSheet, { kind: 'text' }>, slot: string) => {
    const { page } = b;
    const noah = noahPage(page);
    const content = (
      <>
        {b.index === 0 && metaRows(b.section).length > 0 && (
          <div className="report-meta">
            {metaRows(b.section).map((r) => <p key={r.label || r.value} className="report-meta__row" data-meta={r.label || undefined}>{r.label === 'Joint research' ? jointNames(r.value) : r.label ? `${r.label}: ${r.value}` : r.value}</p>)}
          </div>
        )}
        {page.title && <h3 className={`report-entry__date${noah ? ' record-noah-font' : ''}`} data-hand={noah ? 'noah' : undefined} data-joint={b.section.id === 'joint' || undefined}>{page.title}</h3>}
        {!closingSpread && page.paragraphs.map(renderParagraph)}
      </>
    );
    return (
      <article key={b.key} className="report-sheet" data-slot={slot} data-reveal-on-select={b.section.revealOnSelect || undefined}
        data-select-tone={b.section.selectTone} data-section={b.section.id} data-page={page.id} data-source-page={page.id} data-sheet={b.index} data-locked="false"
        aria-label={`${b.section.title} ${b.index + 1}/${b.count}`}>
        <div className="report-sheet__flow" data-reading-scroll={b.section.id !== 'noah-hidden' || undefined}
          ref={!closingSpread && b === readingSheet ? readingFlow : undefined}>
          {b.section.revealOnSelect ? <div className="report-sheet__selectable">{content}</div> : content}
        </div>
      </article>
    );
  };
  const coverClosed = showCover && spread < 0;
  const hinting = coverHint && coverClosed; // 닫힌 표지에서는 늘 보인다(2026-11-15 — 한 번 만진 뒤에도)
  // 표지가 닫혀 있어도 아래에는 첫 펼침이 놓여 있다. 내용은 표지가 돌아갈 때 드러난다.
  const displayed = coverClosed ? book.slice(0, 2) : shown;
  const renderSheet = (i: number, slot: 'left' | 'right') => {
    const sheet = displayed[i];
    // 잠금 장은 같은 쪽에 마운트한 채 숨겨서 페이지를 넘겨도 쓰던 값을 보존한다.
    const lockHere = lockIndex >= 0 && lockIndex % 2 === i;
    return [
      sheet?.kind === 'text' && textSheet(sheet, slot),
      sheet?.kind === 'blank' && <div key={sheet.key} className="report-sheet report-sheet--blank" data-slot={slot} aria-hidden="true" />,
      lockHere && lockSheet(sheet?.kind === 'lock' ? slot : 'offstage'),
    ];
  };

  return (
    <div className="report-book ophelia-report" data-view={coverClosed ? 'cover' : 'spread'} data-revealing={masking}
      data-tone={currentTab === 'noah-hidden' || masking ? 'noah' : undefined} data-hint={hinting ? coverHint : undefined}>
      <div className="report-binder" {...drag.binderProps}>
        <BinderTab closeButton={<BinderClose onClose={onClose} disabled={closeDisabled} />}>
          {visibleSections.map((s) => (
            <button key={s.id} type="button" className="report-tab" disabled={masking} data-tone={TAB_TONE[s.id] ?? 'ophelia'}
              title={s.title} aria-current={s.id === currentTab ? 'page' : undefined}
              data-section={s.id} data-side={s.side} data-reveal-on-select={s.revealOnSelect || undefined}
              onClick={() => select(s)}>
              {/* 스티커에는 글자를 쓰지 않는다(디자인). 이름은 스크린 리더·테스트용. */}
              {s.id === 'private' && <HiddenEye />}
              <span className="report-tab__label">{s.title}</span>
            </button>
          ))}
        </BinderTab>
        <div className="report-cover">
          {showCover && (
            <div className="report-cover__face" aria-hidden={!coverClosed} inert={!coverClosed}>
              <h2 className="report-cover__label report-cover__label--title">{title}</h2>
              <p className="report-cover__label report-cover__label--name" title={author ? `Author: ${author}` : undefined}>{signature}</p>
              {coverClosed && canGoNext && <BinderArrow dir="next" className="report-cover__next"
                data-attention={pointTo === 'next' || undefined} onClick={() => go(0)} />}
              {hinting && <span className="report-cover__trail" aria-hidden="true" />}
              {hinting && (
                <svg className="report-cover__hint" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M8 13V5a1.5 1.5 0 0 1 3 0v6l4.8 1.2a2.8 2.8 0 0 1 2.2 3l-.5 5.8h-8l-4-5a1.6 1.6 0 0 1 2.5-2Z" />
                  <path className="report-drag-trail" d="m14 4 2.4-2M15 7h3.5" />
                </svg>
              )}
            </div>
          )}
          <div className="report-board report-cover__back" aria-hidden={coverClosed} inert={coverClosed}>
            {spreadTitle && <h2 className={`report-board__title${currentTab === 'joint' ? ' joint-ink' : ''}`}>{spreadTitle}</h2>}
            <div className="report-board__page">
              <div className="report-spread__stack" data-slot="left" aria-hidden="true" />
              {renderSheet(0, 'left')}
              {canGoPrevious && <BinderArrow dir="previous" className="report-spread__prev"
                data-attention={pointTo === 'previous' || undefined} onClick={() => go(spread - 1)} />}
            </div>
          </div>
        </div>
        <div className="report-board report-board--right" aria-hidden={coverClosed} inert={coverClosed}>
          <div className="report-board__page">
            <div className="report-spread__stack" data-slot="right" aria-hidden="true" />
            {renderSheet(1, 'right')}
            {!coverClosed && canGoNext && <BinderArrow dir="next" className="report-spread__next"
              data-attention={pointTo === 'next' || undefined} onClick={() => go(spread + 1)} />}
          </div>
        </div>
        {closingSpread && (
          <div className="report-sheet__flow report-closing-spread" ref={readingFlow}>
            {textShown.flatMap((sheet) => sheet.page.paragraphs
              .filter((paragraph) => paragraph.id !== 'nh-9' || noahClosingCue || noahClosingLineRevealed)
              .map(renderParagraph))}
          </div>
        )}
        {drag.turnLayer}
      </div>
      {masking && <div className="report-book__glitch" data-testid="report-glitch" role="status" aria-live="polite"><span>Unlocking</span></div>}
      <span className="report-book__status" aria-live="polite">{spread < 0 ? 'Cover' : `${spread + 1} / ${spreadCount}`}</span>
    </div>
  );
}
