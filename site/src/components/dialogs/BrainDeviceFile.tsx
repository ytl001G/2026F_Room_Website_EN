import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PRIVATE_MEMO_TEXT, RESULTS_TEXT, type DocText } from '../../game/docText';
import { RichText } from '../ui/RichText';
import { BinderArrow, BinderClose, BinderTab } from './ReportBinder';
import type { ReadingReady } from './useReadingScroll';
import { useDragBook } from './useDragBook';
import { jointNames } from './ReportBookViewer';

/** 공동 연구 참여자(오펠리아 보고서 공동 연구 머리말 content.ts와 같은 글). */
const JOINT_MEMBERS = 'Ophelia Green, Eva Pelonor';

export interface BrainDeviceFileProps {
  /** 오른쪽 장의 ‘뇌파 장치 실행’ 버튼을 끈다(비아의 "너도 되찾을 수 있는 거 아냐?" 대사가 끝나기 전). */
  buttonDisabled?: boolean;
  /** 한동안 누르지 않으면 버튼 하이라이트(2부 하이라이트 규칙, fx attention). */
  buttonAttention?: boolean;
  /** 비아가 짚어 읽는 문단 id(er-1…er-3 복구 실험 결과, pm-1…pm-3 비공개 메모) — 주황 강조. 그 문단이 있는 장으로 넘긴다. */
  highlightId?: string | null;
  /** 강조한 문단이 화면에 놓인 뒤(서버 read-highlight ack). */
  onReadingReady?: ReadingReady;
  /** 이름 치환 뒤(모든 이름 → '에바'). */
  renamed?: boolean;
  /** 보고 있는 펼침(0 = 1·2장, 1 = 3·4장 버튼 펼침)이 바뀔 때, 닫히면 null. 3·4장에서만 나비야 반복곡이 나온다. */
  onSpread?: (spread: number | null) => void;
  onButton?: () => void;
  /** 나비야 반복곡 상태(서버 fx nabiya): 있으면 실행 버튼 옆에 일시정지/재생 단추를 띄운다. null이면 숨긴다. */
  nabiya?: 'playing' | 'paused' | null;
  /** 단추를 눌렀다: true = 다시 재생, false = 일시정지(서버가 곡을 멈추거나 다시 틀고 상태를 내려 준다). */
  onNabiya?: (play: boolean) => void;
  onClose?: () => void;
  closeDisabled?: boolean;
  /** 두 장 모두 왼쪽·오른쪽 페이지로 나눈다. 1장: 왼쪽 = 공동연구, 오른쪽 = 뒷 장에 장치가 있음을 알리는 화살표(문구 없음). 2장: 왼쪽 = 나는 누구지? 메모, 오른쪽 = 파형 + 실행 버튼. 기본(2026-11-16): 전송 전·뒤 모두 이 배치. 끄면 옛 배치(두 페이지 한가운데). */
  arrowSheet?: boolean;
  /** 디버그 모드: 버튼이 꺼져 있어도 실행할 수 있는 테스트 버튼. */
  debug?: boolean;
  /** 창 이름(스크린 리더). */
  title?: string;
  /** 본문(기본: docText의 복구 실험 결과·비공개 메모). */
  results?: DocText;
  memo?: DocText;
}

/** 첫 장(에바의 비공개 메모)의 소제목(원문은 final_scenario의 "에바의 비공개 메모 — 내가 의심했던 것"이었으나 2026-11-14 "나는 누구지?"로 바꿨다). */
export const BRAIN_MEMO_TITLE = 'Who am I?';
export const BRAIN_BUTTON_LABEL = 'Run Brainwave Device';
/** 바인더 왼쪽 위 제목(오펠리아 보고서의 '오펠리아 연구 보고서' 자리). */
export const BRAIN_FILE_TITLE = 'Memo';
/** 둘째 장(복구 실험 결과) 맨 위 왼쪽 라벨. */
export const BRAIN_JOINT_LABEL = 'Joint research';

/**
 * 에바 2부 ‘뇌파 장치’ 파일 — 오펠리아 보고서와 같은 바인더(판·제목 자리·장 아래 넘기기 화살표), 에바 파랑. 두 펼침:
 *  - 1·2장: 왼쪽 = 에바의 비공개 메모(pm-1…pm-3, 파랑), 오른쪽 = 맨 위 왼쪽 ‘공동연구’ + 복구 실험 결과(제46행성일 er-1…er-3).
 *  - 3장: 왼쪽 한 장에 ‘뇌파 장치 실행’ 버튼 하나(오른쪽은 빈 장). 메모·공동연구·실행이 각각 한 장씩이고, 가운데 이음선은 없다. 누르면 GameApp이 TransmitScreen 코드 단계를 연다.
 * 넘기기는 오펠리아 보고서와 같은 드래그 책(useDragBook): 가로로 밀거나 튕겨 넘기고, 장이 3D로 넘어간다. 고를 글이 없어 선택 상자는 뜨지 않는다.
 * 비아 낭독 강조(er·pm)는 1·2장으로 (넘김 없이) 따라가고, 놓인 뒤 알린다. 버튼을 누를 수 있는데 3·4장이 아니면 넘기기 화살표가 맥동한다.
 */
export function BrainDeviceFile({ buttonDisabled = false, buttonAttention = false, highlightId = null, onReadingReady, renamed = false, onSpread, onButton, nabiya = null, onNabiya, onClose, closeDisabled = false,
  arrowSheet = true, debug = false, title = '‘Brainwave Device’', results = RESULTS_TEXT, memo = PRIVATE_MEMO_TEXT }: BrainDeviceFileProps) {
  const para = (text: DocText, p: DocText['paragraphs'][number], ink?: 'eva') => (
    <p key={p.id} className="mn-text report-paragraph" data-paragraph={p.id} data-highlight={highlightId === p.id} data-ink={ink}>
      <RichText text={p.text} renamed={renamed} colorNames={text.colorNames} />
    </p>
  );
  const SPREADS = 2;
  const [spread, setSpread] = useState(0);
  const spreadCb = useRef(onSpread);
  spreadCb.current = onSpread;
  // 나비야 반복곡은 버튼이 켜진 3·4장에서만(3·4장에는 메모 글도 있어, 낭독이 끝나 버튼이 켜진 뒤부터).
  // 3·4장(spread 1)을 보는 동안은 버튼이 아직 못 눌려도(비아 낭독 중 p2-device) 나비야가 나온다(2026-11-14). 끄는 것은 장을 넘기거나 닫을 때다.
  useEffect(() => { spreadCb.current?.(spread === 1 ? 1 : 0); }, [spread]);
  useEffect(() => () => spreadCb.current?.(null), []);
  // 오펠리아 보고서의 넘김과 같다: 대사 중에는 넘기지 않고, 지금 장을 찍어 넘긴다.
  const go = (target: number) => {
    if (target === spread || target < 0 || target >= SPREADS || drag.busy()) return false;
    drag.play(drag.capture(target, target > spread ? 'right' : 'left'));
    setSpread(target);
    return true;
  };
  const drag = useDragBook({ spread, onSwipe: (step) => go(spread + step) });
  const textIds = [...results.paragraphs, ...memo.paragraphs].map((p) => p.id);

  // ── 낭독 따라가기: 글은 모두 첫 펼침에 있다 ──
  const followed = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!highlightId) { followed.current = null; return; }
    if (followed.current === highlightId || !textIds.includes(highlightId)) return;
    followed.current = highlightId;
    // 비아가 읽다가 다른 펼침의 문단으로 넘어가면 사람이 넘길 때와 같은 넘김 애니메이션으로 간다(대사 중 잠금(busy)은 무시 — 서버가 옮기는 것이다).
    const target = highlightId.startsWith('pm') ? 1 : 0;
    if (target !== spread) {
      drag.play(drag.capture(target, target > spread ? 'right' : 'left'));
      // 넘김이 끝나는 이벤트가 오지 않아도(탭이 가려짐 등) 낭독 ack가 멈추지 않게 안전장치로 끝낸다.
      window.setTimeout(() => drag.play(null), 1200);
    }
    setSpread(target);
  });
  const ready = useRef(onReadingReady);
  ready.current = onReadingReady;
  const acknowledged = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!highlightId) { acknowledged.current = null; return; }
    if (drag.turnLayer) return; // 넘어가는 중에는 아직 놓인 것이 아니다 — 넘김이 끝난 렌더에서 알린다
    if (spread !== (highlightId.startsWith('pm') ? 1 : 0) || acknowledged.current === highlightId || !textIds.includes(highlightId)) return;
    acknowledged.current = highlightId;
    ready.current?.(highlightId);
  });

  const runAttention = buttonAttention && !buttonDisabled;
  const pages = arrowSheet;
  // 파형 + ‘뇌파 장치 실행’ 버튼(2장).
  const runRow = (
    <div className="brain-file__runrow">
      <svg className="brain-file__wave" viewBox="0 0 150 64" aria-hidden="true">
        <path d="M2 34h22l7-14 8 30 9-40 9 46 8-34 6 12h22l6-9 7 15 7-6h35" />
      </svg>
      <div className="brain-file__runbtns">
        <button type="button" className={`brain-file__run${runAttention ? ' is-attention' : ''}`} disabled={buttonDisabled}
          data-attention={runAttention || undefined} onClick={() => onButton?.()}>
          {BRAIN_BUTTON_LABEL}
        </button>
        {/* 나비야 반복곡 일시정지/재생(2026-11-15). 곡은 서버가 멈추고 다시 튼다. 글자 대신 아이콘(❚❚ / ▶). */}
        {nabiya && (
          <button type="button" className="brain-file__music" data-nabiya={nabiya} data-testid="nabiya-toggle"
            aria-label={nabiya === 'playing' ? 'Pause music' : 'Play music'} onClick={() => onNabiya?.(nabiya === 'paused')}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {nabiya === 'playing' ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /> : <path d="M8 5v14l11-7z" />}
            </svg>
          </button>
        )}
      </div>
    </div>
  );
  // 버튼을 누를 수 있는데 버튼 펼침이 아니면 그쪽 화살표가 맥동한다(오펠리아 보고서의 잠금 장 안내와 같다).
  const pointNext = !buttonDisabled && spread === 0;
  const blank = (slot: 'left' | 'right') => <div className="report-sheet report-sheet--blank" data-slot={slot} aria-hidden="true" />;
  return (
    <div className="report-overlay">
      <div className="report-dialog" role="dialog" aria-modal="true" aria-label={title} data-kind="brain-device">
        <div className="report-book ophelia-report brain-file" data-tone="eva" data-view="spread" data-spread={spread} data-testid="brain-device">
          <div className="report-binder" {...drag.binderProps}>
            <BinderTab closeButton={<BinderClose onClose={onClose} disabled={closeDisabled} />}>
              <span className="report-tab" data-tone="eva" aria-current="page" aria-hidden="true" />
            </BinderTab>
            <div className="report-cover">
              <div className="report-board report-cover__back">
                <h2 className="report-board__title">{BRAIN_FILE_TITLE}</h2>
                <div className="report-board__page">
                  <div className="report-spread__stack" data-slot="left" aria-hidden="true" />
                  {blank('left')}
                  {spread > 0 && <BinderArrow dir="previous" className="report-spread__prev" onClick={() => go(spread - 1)} />}
                </div>
              </div>
            </div>
            <div className="report-board report-board--right">
              <div className="report-board__page">
                <div className="report-spread__stack" data-slot="right" aria-hidden="true" />
                {blank('right')}
                {spread < SPREADS - 1 && <BinderArrow dir="next" className="report-spread__next" data-attention={pointNext || undefined} onClick={() => go(spread + 1)} />}
              </div>
            </div>
            {/* 두 장에 걸쳐 한가운데에 놓는다(2026-11-14): 1·2장 = 공동연구, 3·4장 = ‘나는 누구지?’ + ‘뇌파 장치 실행’. 장이 넘어가는 동안은 숨겼다가 넘김이 끝나면 나타난다. */}
            <div className="brain-file__center" key={spread} data-spread-content={spread} data-pages={pages || undefined} data-turning={drag.turnLayer ? 'true' : undefined}>
              {spread === 0 ? (
                <>
                <section className="brain-file__wide" data-sheet="results" aria-label={BRAIN_JOINT_LABEL}>
                  {/* 오펠리아 보고서 공동 연구 머리말과 같게(2026-11-15): '공동연구' 글씨 없이 이름만 각자 색으로 */}
                  <p className="brain-file__label report-meta__row">{jointNames(JOINT_MEMBERS)}</p>
                  {results.paragraphs.map((p) => (
                    <div key={p.id} className="brain-file__block">
                      {p.heading && <h3 className="report-entry__date">{p.heading}</h3>}
                      {para(results, p)}
                    </div>
                  ))}
                </section>
                {pages && (
                  <div className="brain-file__hint" data-testid="brain-hint" aria-hidden="true">
                    {/* 실제 소품(머리띠형 뇌파 장치)을 앞·위에서 본 선화 + 다음 장 화살표: 뒤 끈 고리(가운데 반사 띠)·양끝 버클·앞 반달 띠·눈금 발광 줄. */}
                    <svg className="brain-file__arrow" viewBox="0 0 190 84">
                      <path d="M11 25.5C10 13 30 7 62 7S114 13 113 25.5M18.5 24.5C24 18.5 42 16 62 16S100 18.5 105.5 24.5" />
                      <path d="M42 13.4Q62 9.6 82 13.4" strokeWidth="1.4" />
                      <rect x="11.5" y="25" width="8" height="11" rx="1.5" transform="rotate(-10 15.5 30.5)" />
                      <rect x="104.5" y="25" width="8" height="11" rx="1.5" transform="rotate(10 108.5 30.5)" />
                      <path d="M6 34Q62 62 118 34V50Q62 80 6 50Z" />
                      <path d="M22 49.1Q62 63.9 102 49.1" strokeWidth="3" pathLength={100} strokeDasharray="6.8 6.5" />
                      <path d="M140 48h40M169 38l11 10-11 10" />
                    </svg>
                    <p className="brain-file__hint-cap">Next page</p>
                  </div>
                )}
                </>
              ) : (
                <>
                <section className="brain-file__wide" data-sheet="memo" aria-label={BRAIN_MEMO_TITLE}>
                  <h3 className="report-entry__date brain-file__memo-head">{BRAIN_MEMO_TITLE}</h3>
                  {memo.paragraphs.map((p) => para(memo, p, 'eva'))}
                  {!pages && runRow}
                </section>
                {pages && <div className="brain-file__hint">{runRow}</div>}
                </>
              )}
            </div>
            {drag.turnLayer}
            {/* 디버그: 어느 펼침에서든 바인더 아래에서 바로 실행(버튼이 꺼져 있어도). */}
            {debug && (
              <div className="mn-debug brain-file__debug" aria-label="테스트 버튼">
                <button type="button" className="mn-btn" onClick={() => onButton?.()}>강제 실행</button>
              </div>
            )}
          </div>
          <span className="report-book__status" aria-live="polite">{spread + 1} / {SPREADS}</span>
        </div>
      </div>
    </div>
  );
}
