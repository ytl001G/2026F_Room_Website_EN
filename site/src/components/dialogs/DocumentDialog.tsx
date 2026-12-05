import { useContext, useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { playSfx } from '../ui/sfx';
import type { DocItem, MetaRow, Paragraph, ReportInputSpec, Speaker } from '../../game/content';
import { docTextOf, type DocText } from '../../game/docText';
import { LeverRig } from '../ui/LeverRig';
import { ArkNoahContext, ArkWord, useArkFlicker } from '../ui/ArkWord';
import { RichText } from '../ui/RichText';
import { VoiceRevealContext, VoiceText, voiceAttr, voicePart } from '../../game/voiceReveal';
import { FX_MS } from '../fx/timing';
import { HintCodeSlot } from '../ui/HintCode';
import { PERSON_COLOR } from '../../game/types';
import { MinimalDialog, type PaperSize } from './MinimalDialog';
import { ReportBookViewer, type CoverHint } from './ReportBookViewer';
import { ReportParagraph } from './ReportParagraph';
import { ReportPasswordPanel } from './ReportPasswordPanel';
import { NoahMemoDialog } from './NoahMemoDialog';
import { NoahRecordDialog } from './NoahRecordDialog';
import { CubeProgramDialog, type CubeProgramProps } from './CubeProgramDialog';
import type { ReadingReady } from './useReadingScroll';

/** 보고서 입력칸 제출 결과(GameApp이 reportAnswer로 판정): ok 열림 / wrong 오답 / already 이미 해제됨 / locked 지금은 입력 불가(2부 차례 아님·대사 중). */
export type ReportInputResult = 'ok' | 'wrong' | 'already' | 'locked';

export interface DocumentDialogProps {
  open: boolean;
  doc: DocItem;
  onClose?: () => void;
  /** 음성 문서가 지금 재생 중인지(서버 audio.viz 메시지). 재생 중에만 비주얼라이제이션이 움직인다. */
  playing?: boolean;
  /** 지금 낭독 중인 문단 id(서버 fx read-highlight). null이면 강조 없음. */
  highlightId?: string | null;
  onReadingReady?: ReadingReady;
  onSectionRead?: (section: string) => void;
  onSectionVisible?: (section: string | null) => void;
  /** 처음 펼칠 구역 id(서버 `autoOpen.section`). 보고서는 해당 구역 첫 페이지를 연다. */
  initialSection?: string | null;
  /** 서버 `doc-reveal {section}`: 보고서를 그 구역(`'input'`이면 암호 칸이 있는 장)으로 넘긴다. nonce가 바뀔 때마다 다시 넘긴다. */
  revealSection?: { section: string; nonce: number } | null;
  /** 서버 `doc-reveal {paragraph}`: 그 줄(문단)까지 스크롤한 뒤 `onParagraphShown`. nonce가 바뀔 때마다 다시. */
  revealParagraph?: { id: string; nonce: number } | null;
  onParagraphShown?: (id: string) => void;
  /** 아직 보이지 않는 줄(복구된 통신 기록 c2-n은 복구 음성의 강조가 그 줄에 올 때 나타난다). */
  hiddenParagraphs?: string[];
  /** fx rename-applied 뒤: 인물 이름이 '에바'로 바뀐 상태로 그린다(글자색은 원래 인물색). */
  renamed?: boolean;
  /** 알렉스 통신 기록 2부: 잠금 줄(restoreLock)을 눌렀을 때 → GameApp이 PasswordDialog를 연다. */
  onRestoreLock?: () => void;
  /** fx comm-restore 재생 중: 잠금 줄(말소 줄)이 "[말소된 기록을 복구합니다]"로 바뀐다. */
  restoring?: boolean;
  /** 오펠리아 기록집 입력칸 제출. 결과에 따라 입력칸 아래 문구를 바꾼다. */
  onReportInput?: (value: string) => ReportInputResult;
  theme?: 'ophelia' | 'noah';
  /** 디버그 모드: 보고서 입력칸 아래에 이 정답들의 **정답 처리** 버튼을 낸다(GameApp이 지금 stage에서 통하는 값만 넘긴다). 없으면 버튼 없음. */
  debugReportAnswers?: string[];
  /** 지금 입력칸의 정답 언어(화면 키보드를 이 언어로 연다). 2부 HEAL은 'en', 1부 한글 암호는 'ko'. */
  reportLang?: 'ko' | 'en';
  /** fx attention 대상(서버가 지금 보라고 짚은 것). 'input'이면 이 문서 안의 입력칸(잠금 줄·보고서 입력칸)이 맥동한다. */
  attentionId?: string | null;
  /** 시안: 보고서 표지 드래그 유도(기본 꺼짐). 쇼케이스 전용 — 실제 게임은 넘기지 않는다. */
  coverHint?: CoverHint;
  memoHeld?: boolean;
  extraLocked?: boolean;
  /** 보고서 닫기를 막는다(공동 연구 낭독이 장 넘김을 기다리는 동안 — 대사 잠금 막이 걷혀 있다). */
  closeDisabled?: boolean;
  cube?: Omit<CubeProgramProps, 'onClose'>;
}

const TYPE_LABEL: Record<string, string> = {
  'comm-log': 'Comm log',
  journal: 'Journal',
  letter: 'Memo / Letter',
  mail: 'Email',
};

/**
 * 문서 창 생김새(tablet.pdf p6·p8·p10): 크기, 화면 가운데에서 비껴 뜨는 위치, 본문 글씨(data-face → tablet.css).
 * eva-hand: 에바 손글씨(강원교육모두 Light, 파랑, 굵은 핵심 문장) / ui: SUITE 검정(릴리 기록·설계·결과) / ui-strong: SUITE 굵게(흥미로운 생각) / log: 통신 기록(기존 본문 유지).
 * 노아 메모·기록은 NoahMemoDialog·NoahRecordDialog가 noah-hand로 그린다.
 */
/** 문서·메모 창은 늘 화면 한가운데에 뜬다(2026-11-13 — PDF처럼 비껴 띄우던 오프셋을 없앴다). */
const CENTER = { x: 0, y: 0 };
function paperOf(doc: DocItem): { size: PaperSize; face: string; offset: { x: number; y: number } } {
  switch (doc.id) {
    case 'comm':
      return { size: 'wide', face: 'log', offset: CENTER };
    case 'memo':
      return { size: 'doc', face: 'eva-hand', offset: CENTER };
    case 'memo2':
      return { size: 'note', face: 'ui-strong', offset: CENTER };
    case 'design':
      return { size: 'note', face: 'ui', offset: CENTER };
    case 'memory':
      return { size: 'wide', face: 'memo-large', offset: CENTER }; // 오래된 기억도 알렉스 메모처럼 크게(2026-11-14)
    case 'alex-memo':
      return { size: 'wide', face: 'memo-large', offset: CENTER }; // 알렉스의 메모: 창과 글씨를 키운다(2026-11-14)
    case 'last-record':
      return { size: 'wide', face: 'ui', offset: CENTER };
    default:
      return { size: 'doc', face: 'ui', offset: CENTER };
  }
}

/** 통신 로그 화자 라벨: 이름 없이 기호만 — α(알파 쪽 인물, 인물색)·Ω(오메가 = 정부)·시스템. 정부·시스템은 회색. */
const speakerLabel = (s: Speaker) => (s === 'gov' ? 'Ω' : s === 'sys' ? 'System' : 'α');
const speakerColor = (s: Speaker) => (s === 'gov' || s === 'sys' ? 'var(--np-ink-3)' : PERSON_COLOR[s]);

/** 그 문단으로 스크롤한다(레이아웃이 없는 환경에서는 건너뛴다). */
function scrollToParagraph(root: HTMLElement | null, id: string, behavior: ScrollBehavior) {
  const el = root?.querySelector(`[data-paragraph="${id}"]`);
  if (el && typeof (el as HTMLElement).scrollIntoView === 'function') (el as HTMLElement).scrollIntoView({ block: 'center', behavior });
}

/**
 * 공통 문서 뷰어. 오펠리아 기록집은 ReportBookViewer로 위임하고, 다른 문서의 기존 렌더링·입력 계약을 유지한다.
 * 오펠리아·노아는 서버 낭독 신호로 페이지·문단을 따라간다. 통신 기록: 2부 잠금 줄(처음 열면 그 줄로 스크롤)·복구 연출·
 * 복구된 줄의 차례 등장(`hiddenParagraphs`).
 */
export function DocumentDialog({ reportLang, open, doc, onClose, playing = false, highlightId = null, onReadingReady, onSectionRead, onSectionVisible, initialSection = null, revealSection = null, revealParagraph = null, onParagraphShown, hiddenParagraphs, renamed = false, onRestoreLock, restoring = false, onReportInput, theme, debugReportAnswers, attentionId = null, coverHint, memoHeld = false, extraLocked = false, closeDisabled = false, cube }: DocumentDialogProps) {
  const inputAttention = attentionId === 'input';
  const [reportRevealing, setReportRevealing] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  // 지금 읽는 문단으로 자동 스크롤(음성 재생 줄 강조·비아 낭독 강조).
  useEffect(() => {
    if (open && highlightId) scrollToParagraph(bodyRef.current, highlightId, 'smooth');
  }, [open, highlightId]);
  // 2부 통신 기록(잠금 줄 있음)은 열자마자 말소 줄 [이후 응답 말소됨]이 보이게 그 줄로 연다(2026-11-13) — 서버 doc-reveal을 기다리지 않는다.
  const restoreLine = doc.restoreLock?.paragraph;
  useEffect(() => {
    if (open && restoreLine) scrollToParagraph(bodyRef.current, restoreLine, 'auto');
  }, [open, restoreLine]);
  // 서버 doc-reveal {paragraph}: 그 줄로 스크롤한 뒤 알린다(서버 ack).
  const shownRef = useRef(onParagraphShown);
  shownRef.current = onParagraphShown;
  useEffect(() => {
    if (!open || !revealParagraph) return;
    scrollToParagraph(bodyRef.current, revealParagraph.id, 'auto');
    shownRef.current?.(revealParagraph.id);
  }, [open, revealParagraph?.nonce]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;
  if (doc.id === 'cube' && doc.kind === 'program') return <CubeProgramDialog {...cube} onClose={onClose} />;
  if (doc.memoBranch) return <NoahMemoDialog doc={doc} playing={playing} highlightId={highlightId} onReadingReady={onReadingReady} held={memoHeld} extraLocked={extraLocked} onClose={onClose} />;
  if (doc.id === 'record2') return <NoahRecordDialog doc={doc} onClose={onClose} highlightId={highlightId} onReadingReady={onReadingReady} />;
  const type = doc.docType ?? 'letter';
  const rich = docTextOf(doc);
  // 강조색: 음성 재생 중이면 그 문서의 글자색(에바 파랑 등), 아니면 비아 낭독(주황).
  const hlColor = playing && rich?.color ? rich.color : 'var(--c-vea)';
  const meta = (rows?: MetaRow[]) =>
    rows?.map((r) => (
      <p key={r.label} className="mn-text" data-meta={r.label} style={{ fontSize: 14 }}>
        {r.label}: {r.value}
      </p>
    ));
  // 복구 연출이 일어나는 줄: 2부 잠금 줄, 복구 뒤에는 복구된 줄. 복구 뒤에도 [이후 응답 말소됨] 글줄은 그대로 남는다(2026-11-13 — 비아가 말하는 동안에도 보이게).
  const restoreId = doc.restoreLock?.paragraph ?? doc.restoredLine;
  const hidden = new Set(hiddenParagraphs ?? []);
  const voice = useContext(VoiceRevealContext); // 낭독 중이면 읽은 데까지만(game/voiceReveal)
  const paragraph = (p: Paragraph) => {
    const restore = restoreId === p.id;
    if (hidden.has(p.id)) return null;
    // 띄어쓰기 없이 반복되는 '여기는알파…'(c1-18)는 '알파' 뒤에서만 접히도록 보이지 않는 줄바꿈 자리(U+200B)를 넣는다.
    const text = p.text.replace(/(알파(?=여기)|Alpha(?=This))/g, '$1\u200B');
    return (
      <div key={p.id}>
        {restore && restoring ? (
          // fx comm-restore: 잠금 줄이 깜박이다 사라지고 그 자리에 복구 문구가 뜬다(fx.css .fx-restore). 글리치와 ack는 GameApp.
          <p className="mn-text fx-restore" data-paragraph={p.id} data-restoring="true" role="status" style={{ '--fx-blink': `${FX_MS.commBlink}ms` } as CSSProperties}>
            <span className="fx-restore__lock" aria-hidden="true">
              {p.text}
            </span>
            <span className="fx-restore__text">[Restoring the erased record]</span>
          </p>
        ) : restore && doc.restoreLock ? (
          // 2부 잠금 줄: 1부와 똑같은 글줄(상자·자물쇠 없음). 누르면 PasswordDialog(알렉스 2부 테마). 힌트 코드는 이 줄 바로 옆(comm-erased).
          <div className="comm-erased">
            <button type="button" className={`mn-text fx-doc-p comm-erased__line${inputAttention ? ' is-attention' : ''}`} data-paragraph={p.id} data-restore-lock="true"
              data-speaker={p.speaker} aria-label={`${p.text} — enter password`} onClick={() => onRestoreLock?.()}>
              {p.speaker && (
                <strong style={{ color: speakerColor(p.speaker) }}>
                  <RichText text={speakerLabel(p.speaker)} renamed={renamed} /> :{' '}
                </strong>
              )}
              <RichText text={text} renamed={renamed} />
            </button>
            <HintCodeSlot name="comm-erased" />
          </div>
        ) : (
          <p className="mn-text fx-doc-p" data-paragraph={p.id} data-highlight={highlightId === p.id} data-speaker={p.speaker} data-voice={voiceAttr(voicePart(voice, p.id))} style={{ '--fx-hl': hlColor } as CSSProperties}>
            {p.speaker && (
              <strong style={{ color: speakerColor(p.speaker) }}>
                <RichText text={speakerLabel(p.speaker)} renamed={renamed} /> :{' '}
              </strong>
            )}
            <VoiceText text={text} part={voicePart(voice, p.id)} renamed={renamed} />
          </p>
        )}
      </div>
    );
  };
  // 날짜 제목이 있는 문서(통신 기록): 제목마다 구획(section)으로 묶는다. sticky 제목은 자기 구획 안에서만 고정되므로
  // 다음 날짜 제목이 올라오면 앞 제목을 위로 밀어낸다(구획 없이 형제로 두면 뒤 제목이 앞 제목을 덮을 뿐이다).
  const days = (ps: Paragraph[]) => {
    const groups: Paragraph[][] = [];
    ps.forEach((p) => (p.heading || !groups.length ? groups.push([p]) : groups[groups.length - 1].push(p)));
    return groups.map((g) => {
      const head = g[0].heading && !hidden.has(g[0].id) ? g[0] : null;
      const rows = g.map(paragraph);
      if (!head && rows.every((r) => r === null)) return null;
      return (
        <section key={g[0].id} className="comm-day">
          {head && <h3 className="mn-text comm-day__title" data-heading={head.id}>{head.heading}</h3>}
          {rows}
        </section>
      );
    });
  };
  if (doc.id === 'report' && doc.sections) {
    // 오펠리아 보고서: 바탕화면 위에 바인더를 펼친다(tablet.pdf 11–14쪽). 뒤 바탕화면은 다른 문서 창처럼 흐린다(report.css). 입력칸은 바인더의 잠금 장에 놓인다.
    const sections = doc.sections;
    return (
      <div className="report-overlay" data-testid="mn-overlay">
        <div className="report-dialog" role="dialog" aria-modal="true" aria-label={doc.title} data-kind="report-book" data-theme={theme ?? 'ophelia'}>
          <p className="report-dialog__type" data-testid="doc-type">[{TYPE_LABEL[type]}]</p>
          <ReportBookViewer coverHint={coverHint} sections={sections} initialSection={initialSection} reveal={revealSection} title={doc.title}
            onClose={onClose} closeDisabled={reportRevealing || closeDisabled}
            readingParagraph={highlightId} onReadingReady={onReadingReady} onSectionRead={onSectionRead} onSectionVisible={onSectionVisible}
            author={doc.meta?.find((r) => r.label === 'Author')?.value}
            animateHiddenReveal={doc.reportPart !== 2}
            onRevealChange={setReportRevealing}
            input={doc.input && <ReportInput spec={doc.input} onSubmit={onReportInput} disabled={reportRevealing} debugAnswers={debugReportAnswers} lang={reportLang} attention={inputAttention}
              unlocked={!sections.some((s) => s.locked)} />}
            inputAfter={doc.input?.after} inputAttention={inputAttention}
            // 노아 숨겨진 기록 음성이 재생 중이면 노아 초록, 그 밖의 낭독(비아)은 주황.
            renderParagraph={(p) => <ReportParagraph key={p.id} paragraph={p} highlightId={highlightId} highlightTone={playing && p.variant === 'noah' ? 'noah' : 'vea'} />} />
        </div>
      </div>
    );
  }
  // 태블릿 문서 창(paper): 밝은 회색 판·X(왼쪽 세로선은 뺐다), 본문은 쓴 사람의 글씨. 문서 종류 표시([통신 로그] 등)는 쓰지 않는다(data-kind로만).
  const paper = paperOf(doc);
  return (
    <MinimalDialog
      title={doc.title}
      kind={doc.kind === 'program' ? 'program' : `doc-${type}`}
      theme={theme}
      variant="paper"
      size={paper.size}
      face={paper.face}
      offset={paper.offset}
      onClose={onClose}
      // 음성 문서: 재생 중에도 창 위쪽 파형은 그리지 않는다(2026-11-12 — 낭독 문단 강조만).
    >
      <div ref={bodyRef} data-renamed={renamed || undefined} data-testid={renamed ? 'doc-renamed' : undefined} style={{ display: 'contents' }}>
        {rich ? <RichDocBody text={rich} renamed={renamed} highlightId={highlightId} hlColor={hlColor} leverFitted={doc.icon === 'planet'} ark={doc.ark} /> : meta(doc.meta)}
        {!rich && (doc.paragraphs?.some((p) => p.heading) ? days(doc.paragraphs) : doc.paragraphs?.map(paragraph))}
      </div>
    </MinimalDialog>
  );
}

/**
 * 본문이 있는 문서(game/docText.ts)를 그린다: 머리말, 문단(굵게·다섯 색 밑줄·인물 이름 색과 치환), 첨부 그림.
 * 읽는 문단(highlightId)은 hlColor로 강조한다. ‘뇌파 장치’ 파일·이름 치환 몽타주도 이것을 쓴다.
 */
export function RichDocBody({ text, renamed = false, highlightId = null, hlColor = 'var(--c-vea)', leverFitted, ark = false }: { text: DocText; renamed?: boolean; highlightId?: string | null; hlColor?: string; leverFitted?: boolean; /** 엔딩 설계도: 『탈출』 지직임 + endNote(DocItem.ark). */ ark?: boolean }) {
  const voice = useContext(VoiceRevealContext); // 낭독 중이면 읽은 데까지만(game/voiceReveal)
  const noahSpeaking = useContext(ArkNoahContext) && ark; // 노아가 말하는 동안은 내내 「노아의 방주」
  const flash = useArkFlicker(ark && !noahSpeaking);
  return (
    // 배치·글자 크기는 CSS(.fx-rich — tablet.css)가 정한다. 문서 창(paper)이 글씨·간격·서명 정렬을 바꾼다.
    <div className="fx-rich" style={text.color ? { color: text.color } : undefined}>
      {text.meta?.map((m) => (
        <p key={m.label} className="mn-text fx-rich__meta" data-meta={m.label}>
          {m.label}: <RichText text={m.value} renamed={renamed} />
        </p>
      ))}
      {text.paragraphs.map((p) => (
        <div key={p.id}>
          {p.heading && <h3 className="mn-text fx-rich__heading">{p.heading}</h3>}
          <p
            className="mn-text fx-doc-p"
            data-paragraph={p.id}
            data-highlight={highlightId === p.id}
            data-sign={p.sign || undefined}
            data-voice={voiceAttr(voicePart(voice, p.id))}
            style={{ '--fx-hl': hlColor } as CSSProperties}
          >
            {ark && ARK_HEAD.test(p.text) ? <ArkHeading text={p.text} flash={flash} noah={noahSpeaking} /> : ark && ARK_TAIL.test(p.text) ? <ArkClause text={p.text} flash={flash} noah={noahSpeaking} renamed={renamed} /> : <VoiceText text={p.text} part={voicePart(voice, p.id)} renamed={renamed} colorNames={text.colorNames} />}
          </p>
        </div>
      ))}
      {leverFitted && text.fittedNote && (
        <div>
          <p className="mn-text fx-doc-p" data-paragraph={text.fittedNote.id} style={{ color: 'var(--c-eva)' }}>
            <RichText text={text.fittedNote.text} renamed={renamed} colorNames={text.colorNames} />
          </p>
        </div>
      )}
      {text.art === 'lever-ring' && (
        // 실제 레버 그림: 뇌파 전송 전에는 링(레버에 끼우는 부품) 없이, 지구 아이콘이 돌기 시작한 뒤에는 링이 끼워진 모습.
        // 엔딩 설계도에서 「노아의 방주」로 지직이는 동안(노아가 말하는 동안 포함)은 링·지구 없이 레버만(2026-11-16).
        <LeverRig className="fx-art fx-art--lever" ring={leverFitted && !(ark && (flash || noahSpeaking))} />
      )}
      {ark && text.endNote && (
        // 엔딩 설계도: 그림 아래 오른쪽 끝 — 맨 위 「프로젝트 『탈출』」의 짝.
        <p className="mn-text fx-doc-p fx-rich__endnote" data-paragraph={text.endNote.id}>
          <RichText text={text.endNote.text} renamed={renamed} colorNames={text.colorNames} />
        </p>
      )}
    </div>
  );
}

/** 엔딩 설계도의 제목 줄(굵게, 『탈출』 한 번): 「탈출」 자리만 ArkWord로 — 가끔 초록 「노아의 방주」로 지직인다. 읽기는 원래 문장. */
const ARK_HEAD = /^\*\*([^*]*?)(『?)(?:탈출|ESCAPE)(』?)([^*]*)\*\*$/; // 영문판: **Project ESCAPE** (괄호는 있으면 그대로)
function ArkHeading({ text, flash, noah }: { text: string; flash: boolean; noah: boolean }) {
  const [, before, open, close, after] = ARK_HEAD.exec(text) ?? ['', '', '', '', ''];
  const plain = `${before}${open}ESCAPE${close}${after}`;
  return (
    <strong aria-label={plain}>
      {before}{open}<ArkWord noah={noah} flash={flash} testId="design-ark" />{close}{after}
    </strong>
  );
}

/** 엔딩 설계도의 레버 줄 끝 절: 「노아의 방주」가 비치는 동안(지직임·노아가 말하는 동안) 초록 노아 말투로 바뀐다(2026-11-16). 읽기는 원래 문장. */
// 영문판: 문장을 글자로 맞추지 않고 굵은 앞 절(**…**, ) 뒤의 꼬리 절을 바꾼다 — 번역문이 달라져도 따라간다.
const ARK_TAIL = /\*\*,?\s*([^*]+)$/;
export const ARK_CLAUSE_NOAH = "and I cut the ship's power.";
function ArkClause({ text, flash, noah, renamed }: { text: string; flash: boolean; noah: boolean; renamed: boolean }) {
  const on = flash || noah;
  const clause = ARK_TAIL.exec(text)?.[1] ?? '';
  return (
    <>
      <RichText text={text.slice(0, text.length - clause.length)} renamed={renamed} />
      <span className="ark-clause" data-on={on || undefined} data-testid="design-ark-clause">
        <span className="ark-clause__escape" aria-hidden={on || undefined}>{clause}</span>
        <span className="ark-clause__noah" aria-hidden="true">{ARK_CLAUSE_NOAH}</span>
      </span>
    </>
  );
}

/** 입력칸 아래 결과 문구. locked(대사 중·차례 아님)는 아무 말 없이 받지 않는다. */
const RESULT_TEXT: Record<Exclude<ReportInputResult, 'ok'>, string> = { wrong: 'Incorrect.', already: 'Already unlocked', locked: '' };

/**
 * 오펠리아 기록집 안의 인라인 입력칸(ReportInput, §6.3) — 보고서의 유일한 입력칸. 판정은 GameApp(`reportAnswer`).
 * 보고서에서는 바인더의 잠금 장(자물쇠 + 둥근 칸)에 놓인다. 오답이면 칸이 흔들리고 "틀렸습니다."(오답음은 서버 sfx).
 * 디버그 버튼(`debugAnswers`)은 지금 stage에서 통하는 정답을 그대로 넣는다(어떤 구역이 열리는지는 stage가 정한다).
 */
function ReportInput({ spec, onSubmit, disabled = false, debugAnswers, lang, attention = false, unlocked = false }: { lang?: 'ko' | 'en'; spec: ReportInputSpec; onSubmit?: (value: string) => ReportInputResult; disabled?: boolean; debugAnswers?: string[]; attention?: boolean; unlocked?: boolean }) {
  const [value, setValue] = useState('');
  const [result, setResult] = useState<ReportInputResult | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (result !== 'wrong') return;
    // report.css의 오답 흔들림이 끝나면 입력칸 색을 되돌린다.
    const timer = window.setTimeout(() => setResult(null), 360);
    return () => window.clearTimeout(timer);
  }, [result, attempt]);

  const send = (v: string, debug = false) => {
    if (disabled || !v.trim()) return;
    if (result === 'wrong' && !debug) return; // 오답 표시 중: 고쳐 입력하기 전에는 같은 답을 거듭 내지 않는다
    const r = onSubmit?.(v) ?? 'locked';
    if (r === 'wrong') playSfx('wrong'); // 오답음은 기기가 바로 낸다(서버 <room>:wrong은 기록만)
    setResult(r);
    setAttempt((n) => n + 1);
    if (r === 'ok' || r === 'wrong') setValue('');
  };
  return (
    <ReportPasswordPanel lang={lang} description={spec.description} hintCode={spec.hintCode} tone={spec.inputTone} linked={spec.linked} value={value} disabled={disabled} attention={attention}
      status={result} attempt={attempt} unlocked={unlocked}
      onChange={(v) => { setValue(v); if (result === 'wrong') setResult(null); }} onSubmit={() => send(value)}>
      {result && result !== 'ok' && RESULT_TEXT[result] && (
        // 오답은 글 없이 입력칸이 빨갛게 흔들린다(2026-11-11) — "틀렸습니다."는 화면 낭독기에만 남긴다.
        <p key={attempt} className={`report-password-panel__result${result === 'wrong' ? ' np-sr-only' : ''}`} role="alert" data-testid="report-input-result" data-result={result}>
          {RESULT_TEXT[result]}
        </p>
      )}
      {debugAnswers && debugAnswers.length > 0 && (
        <div className="mn-debug" aria-label="테스트 버튼">
          {debugAnswers.map((a) => (
            <button key={a} type="button" className="mn-btn" disabled={disabled} onClick={() => send(a, true)}>
              정답 처리: {a}
            </button>
          ))}
        </div>
      )}
    </ReportPasswordPanel>
  );
}
