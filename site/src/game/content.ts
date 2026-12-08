/**
 * 방별 stage → 바탕화면 파일·필수 작업을 정한다(component-spec §2.1). 서버는 stage 문자열만 내려 준다(stage 목록은 §11.1).
 * 문구는 docs/lines.md > docs/final_scenario.md > 디자인 PDF 순서로 따른다. 연출이 필요한 문서의 본문은 docText.ts·reportContent.ts·noahRecordContent.ts에 있다.
 *
 * 잠금(폴더·문서)은 `answer`와 `unlockTrigger`를 가진다: 클라이언트가 정답을 확인하고 트리거만 보낸다.
 * 1부 각 방의 승인 코드는 그 방 폴더의 `lock`(stage `locked`)이며, 로그인 화면이 이 잠금으로 암호 칸을 그린다(§11.6).
 * 오펠리아 보고서의 입력칸은 하나(`input`)이고, 넣은 값이 어떤 구역을 여는지는 stage별로 `reportAnswer`가 정한다.
 * 폴더의 `required`(문서 id 또는 `code:<id>`)를 모두 끝내면 `doneTrigger`를 보낸다("1부 — 오펠리아 파일 모두 읽음").
 * 폴더 창은 없다: 로그인하면 폴더(묶음)의 문서가 모두 바탕화면에 파일 타일로 뜬다. `FolderContent`는 잠금·필수 작업·완료 트리거의 묶음 단위로만 남는다.
 * 완료 트리거는 그 완료가 나가는 stage에만 둔다. 끝난 뒤의 stage(lily done·p2-done, alex done·p2-done, ophelia private-done·hidden-done·p2-joint-done,
 * noah extra-wait·p2-done, eva done)는 같은 문서를 보여 주되 required·doneTrigger가 없다 — 건너뛰기나 재방문으로 완료가 다시 나가 진행이 되돌아가지 않게.
 * 2부(stage p2*)의 잠금은 그 방이 조사 차례(`home.focus`)일 때만 입력을 받는다(GameApp). 조사가 끝난 방(P2_DONE_STAGES)은 로그인된 채 읽기 전용이다.
 * 음성 문서는 그 음성이 나가는 stage에만 `playTrigger`가 있고,
 * GameApp이 문서(구역)당 한 번만 보낸다(1회용 — 처음 한 번 재생한 뒤 다시 열면 글만 보인다). 보고서처럼 한 구역만 음성이면 구역의 `playTrigger`(그 구역을 처음 펼칠 때).
 * 문서의 `openTrigger`는 그 문서를 처음 열 때 보낸다(비아가 화면을 보며 말하는 대사의 기준; 건너뛰기 ui.reset 전까지 한 번).
 * `disabledUntil`이 걸린 문서는 조건(2부 / 다음 stage)이 차기 전에는 열리지 않는다. `disabledText`가 있으면 평소 모양 그대로 두고 누를 때 그 알림만 띄우고, 없으면 흐리게 보인다.
 * 모든 트리거·stage·문서 id·문단 id는 서버(tools/roomkit/author.mjs)와 글자 그대로 같아야 한다(content.test.ts가 대조한다).
 */
import type { FileItem } from '../components/screens/HomeScreen';
import securityB from '../assets/security-b.svg';
import { ANSWERS, joinDual, normalize } from './triggers';
import { roomPerson, type HomePayload, type Person, type Room } from './types';
import { publicReportPages, privateReportPages, noahHiddenPages, noahHiddenParagraphs, jointReportPages } from './reportContent';
import { noahRecordParagraphs } from './noahRecordContent';
import { EVA_MEMO_TEXT, EVA_MEMO_TITLE, LAST_RECORD_TEXT, PRIVATE_MEMO_TEXT, RESULTS_TEXT, type DocText } from './docText';

/** 문서 뷰어 종류. 'mail'은 지금 쓰는 문서가 없다(뷰어 종류로만 남긴다). */
export type DocType = 'comm-log' | 'journal' | 'letter' | 'mail';
/** 암호 입력창 배치(§5.1): 노아 이중 칸, 릴리 사원증 칸, 메인 보안 파일(보안 절차 단계 그림 + 숫자 4자리). */
export type PasswordLayout = 'text' | 'boxes' | 'noah-dual' | 'lily-badge' | 'security-image';

export interface Lock {
  /** 정답. 노아 이중 칸은 `joinDual`로 합친 값(PasswordDialog가 두 칸을 같은 규칙으로 합친다). */
  answer: string;
  /** 정답일 때 서버에 보낼 트리거. */
  unlockTrigger: string;
  /** 개발 메모(어떤 암호인지). 화면에는 쓰지 않는다. */
  description: string;
  /** 입력 화면에 실제로 뜨는 안내 문구(실제 값). 예: 에바 '뇌파 장치'의 "복구 절차를 진행하려면 기기 뒤의 코드를 입력하십시오." */
  prompt?: string;
  /** 암호 입력창 테마(그 인물색 / 시스템 회색). */
  theme?: Person | 'system';
  /** 2부 금고 암호 표시. */
  part?: 1 | 2;
  layout?: PasswordLayout;
  maxLength?: number;
  numeric?: boolean;
  /** 입력창 안에 항상 함께 보이는 그림(메인 보안 파일의 보안 절차 단계 그림). */
  image?: { src: string; alt: string };
}

/** 통신 로그 화자: α 쪽 인물(17행성일은 알렉스, 26행성일 복구 기록은 에바)·Ω 오메가(정부)·시스템. 색은 인물색, 정부·시스템은 회색. */
export type Speaker = Person | 'gov' | 'sys';

/** 문단(통신 로그는 한 줄). 서버가 `fx read-highlight {doc, paragraph}`로 id를 보내면 그 문단을 강조한다(id는 author.mjs의 cue와 맞춘다). */
export interface Paragraph {
  id: string;
  text: string;
  speaker?: Speaker;
  /** 이 문단 앞에 붙는 제목(알렉스 통신 기록의 "제 17행성일" / "제 26행성일"). */
  heading?: string;
  /** 원문을 유지하는 안전한 인라인 조각. HTML 문자열을 실행하지 않는다. */
  runs?: { text: string; bold?: boolean; clue?: 'yellow' | 'green' }[];
  variant?: 'intrusion' | 'noah' | 'moved';
}

/** 문서·구역 머리말의 메타 정보 한 줄(날짜·작성자·상태 등, 실제 값). */
export interface MetaRow {
  label: string;
  value: string;
}

/** 섹션형 문서(오펠리아 기록집)의 한 구역. 잠긴 구역은 "잠긴 구역" 자리표(자물쇠·제목)만 보인다. 여는 입력은 문서의 `input` 하나다. */
export interface DocSection {
  id: string;
  title: string;
  description: string;
  locked?: boolean;
  /** 드래그(텍스트 선택) 때만 강조 글자가 드러나는 구역(공개·비공개 기록). */
  revealOnSelect?: boolean;
  /** 'noah': 노아 추가 잠금 뒤 — 초록 단서(최·적·해)가 보이는 쪽에서 드래그 상자 테두리가 노아 초록(2026-11-15). */
  selectTone?: 'noah';
  note?: string;
  meta?: MetaRow[];
  paragraphs?: Paragraph[];
  /** 보고서의 앞/뒤 구역과 날짜별 페이지. 잠금 판정은 기존 section.locked를 따른다. */
  side?: 'front' | 'back';
  pages?: ReportPage[];
  /** 이 구역만 음성 문서(노아의 숨겨진 기록): 구역을 처음 펼칠 때 한 번 보내는 재생 트리거. 재생이 끝나면(audio.viz {section}) 이 구역을 읽음. */
  playTrigger?: string;
}

export interface ReportPage {
  id: string;
  title: string;
  paragraphs: Paragraph[];
}

/** 오펠리아 기록집 안의 인라인 입력칸(ReportInput, 보고서의 유일한 입력칸). 넣은 값의 판정은 `reportAnswer(stage, value)`. */
export interface ReportInputSpec {
  /** 이 구역 바로 뒤에 그린다(공개 구역 끝). */
  after: string;
  /** 스크린 리더용 이름(화면에는 쓰지 않는다). */
  description: string;
  hintCode?: string;
  /** noah: 노아 초록 / joint: 2부 공동 연구 보고서를 여는 칸 — 오펠리아 노랑·에바 파랑이 반씩 갈라진다. */
  inputTone?: 'noah' | 'joint';
  /** 노아 추가 잠금 중: "연결된 잠금" 띠. */
  linked?: Person;
}

export interface DocItem {
  id: string;
  title: string;
  /** doc: 문서 / audio: 음성 문서 / exec: 서버 트리거 실행 / transmit: 에바 ‘뇌파 장치’(파일 + 코드·전송 화면) / program: 로컬 프로그램 팝업 */
  kind: 'doc' | 'audio' | 'exec' | 'transmit' | 'program';
  docType?: DocType;
  meta?: MetaRow[];
  lock?: Lock;
  /** 시각적 잠금 표시(자물쇠). 접근 제어는 lock / disabledUntil / execTrigger가 정한다. */
  locked?: boolean;
  sections?: DocSection[];
  /** 보고서의 표시 맥락. 2부에 기존 기록이 다시 나타나는 것은 새 해금 연출 대상이 아니다. */
  reportPart?: 1 | 2;
  /** 노아 1부 메모의 서버 확정 분기. 다른 음성 메모와 구별하는 표시 정보다. */
  memoBranch?: 'normal' | 'early';
  icon?: string;
  /** 엔딩 설계도(에바 stage end-design, 2026-11-16): 「프로젝트 『탈출』」의 『탈출』이 가끔 초록 「노아의 방주」로 지직이고, 그림 아래 오른쪽에 「프로젝트 『행성』」(DocText.endNote). */
  ark?: boolean;
  /** 바탕화면 타일에 쓸 이름(디자인 PDF의 파일 이름, 없으면 title). */
  desktopName?: string;
  playTrigger?: string;
  /** 처음 열 때 보내는 트리거(건너뛰기 ui.reset 전까지 한 번 — 체크포인트가 바뀌어도 반복하지 않는다). 비아가 그 화면을 보며 말하는 대사의 기준. */
  openTrigger?: string;
  /** 실행 파일이 보낼 트리거(체크포인트당 한 번). 없으면 지금은 실행할 수 없다 — `disabledText`가 있으면 그 안내만 띄운다. */
  execTrigger?: string;
  paragraphs?: Paragraph[];
  /** 열 수 있게 되는 조건: 'part2'(2부 stage) / 'stage'(이 stage에서는 열 수 없다 — 서버가 다음 stage로 바꾸면 열린다). */
  disabledUntil?: 'part2' | 'stage';
  /** 이 문서(id)를 읽은 뒤에야 열린다 — 읽기 전에는 흐리게 비활성화되고 "확인 필요" 표시도 붙지 않는다(알렉스 1부: 통신 기록 → 메모). */
  requires?: string;
  /** 조건이 차기 전(또는 실행할 수 없는 실행 파일)을 눌렀을 때의 안내 문구(lines.md·final_scenario의 실제 문구). */
  disabledText?: string;
  /** 2부 새 항목 NEW 배지. */
  badge?: 'new';
  /** 알렉스 통신 기록 2부: 이 줄이 잠금 줄(자물쇠·입력)이 된다. 누르면 PasswordDialog. */
  /** title: 잠금 줄을 눌렀을 때 뜨는 암호창 제목(없으면 문서 제목). */
  restoreLock?: { paragraph: string; title?: string; lock: Lock };
  /** 알렉스 통신 기록 복구 뒤: 이 줄(말소 줄)은 복구된 기록으로 바뀌어 보이지 않는다(복구 연출 동안만 그 자리에 깜박인다). */
  restoredLine?: string;
  /** 오펠리아 기록집의 인라인 입력칸. */
  input?: ReportInputSpec;
}

export interface FolderContent {
  /** 묶음 정보(id·잠김·인물색·NEW 배지). 타일로 그리지 않는다 — 바탕화면에는 `docs`가 파일 타일로 뜬다. */
  item: FileItem;
  docs: DocItem[];
  /** 1부 승인 코드(stage locked): 로그인 화면이 이 잠금으로 암호 칸을 그린다. */
  lock?: Lock;
  required: string[];
  doneTrigger?: string;
  /** 1부 승인 폴더: 필수 작업을 모두 끝낸 순간(doneTrigger) "승인 코드 전송 중 → 전송 완료" 오버레이가 끝난 뒤 트리거가 나간다. */
  approval?: Person;
  /** 승인 전송 완료 뒤 지도로 알릴 다음 승인 차례 방(승인 순서 알렉스→오펠리아→노아→에바→릴리). 분기가 있어 다음 방이 정해지지 않는 곳은 비운다. */
  nextRoom?: Person;
  /** 서버가 보낸 노아 추가 잠금 추가 잠금: 메모 화면을 고정한다. 가짜 입력창은 표시하지 않는다. */
  memoLocked?: boolean;
}

/** 로그인 화면 모드(§3.3, §11.6). */
export type LoginMode = 'password' | 'direct' | 'not-turn' | 'extra-locked' | 'disabled';

export const isPart2 = (stage: string) => stage.startsWith('p2');
/**
 * 2부 조사가 끝난 방의 stage(알렉스·노아·에바·릴리의 컴퓨터 p2-done, 오펠리아 p2-joint-done). 차례가 지나도 로그인된 채 남고,
 * 바로 로그인해 문서를 다시 읽을 수 있다(읽기 전용 — 트리거·음성 재생·입장·창 닫힘 알림 없음. 2026-11-10 플레이테스트).
 */
export const P2_DONE_STAGES = ['p2-done', 'p2-joint-done', 'end-design']; // end-design: 엔딩의 에바(설계도를 연 채, 2026-11-16)
export const isP2Done = (stage: string) => P2_DONE_STAGES.includes(stage);

/** 줄(문단) 목록: 통신 기록 c1-n·c2-n, 노아 메모 nm-n. 서버 read-highlight가 지금 읽는 줄 id를 보낸다(author.mjs의 줄 표와 맞춘다). */
const lines = (prefix: string, texts: (string | [Speaker, string])[]): Paragraph[] =>
  texts.map((t, i) => (typeof t === 'string' ? { id: `${prefix}-${i + 1}`, text: t } : { id: `${prefix}-${i + 1}`, speaker: t[0], text: t[1] }));
/** docText 본문 → 문단(문단 id가 서버 read-highlight의 대상이 되도록 문서에 싣는다. 화면은 docText를 그린다). */
const textParagraphs = (...texts: DocText[]): Paragraph[] =>
  texts.flatMap((t) => t.paragraphs.filter((p) => !p.sign).map((p) => ({ id: p.id, text: p.text.replace(/\*\*|__/g, '') })));
const folder = (item: FileItem, rest: Partial<FolderContent> = {}): FolderContent => ({ item, docs: [], required: [], ...rest });
/** 1부 문서를 2부에서 다시 열 때: 음성은 재생하지 않는다. */
const noPlay = (d: DocItem): DocItem => ({ ...d, playTrigger: undefined });
/** 2부에 잠겨 있는 파일을 눌렀을 때(final_scenario: 메인 데이터베이스 "아직 아니야."). */
export const NOT_YET_TEXT = 'Not yet.';

// ── 메인 컴퓨터 ──
// 로그인은 안전 모드 링(SafeModeRingScreen)이 맡고, 홈은 메인 데이터베이스(PDF p7): 『행성·탈출』 실행 파일과 보안 파일 ‘진짜진짜 기밀정보’.
// 중앙 메인 계정은 db-ready에서만 눌린다. 2부 메인은 링 없이 메인 데이터베이스를 띄운다.
// 보안 파일: 1부엔 보이지 않고, 2부 p2에선 자물쇠 + "아직 아니야.", 릴리의 방 차례(p2-security-ready, focus 'main')에만 4610을 받는다(main:security-ok).
// 보안 파일은 내용이 담긴 문서가 아니라 기록 속 이름을 모두 '에바'로 바꾸는 실행 파일 — 정답 뒤(p2-security) 고백·이름 치환 몽타주가 메인에서 나간다.
export const SECURITY_LOCK: Lock = {
  answer: ANSWERS.lily2, unlockTrigger: 'main:security-ok', description: '릴리 2부 — 자료 A·B 보안 파일 암호(숫자 4자리)',
  // numeric 없음(2026-11-15): 영어 글자도 칸에 들어간다(자판도 영문·숫자) — 글자는 그냥 오답이다.
  theme: 'lily', part: 2, layout: 'security-image', maxLength: 4, image: { src: securityB, alt: 'Security levels: Danger, Hold, Safe' },
};
function mainContent(stage: string): FolderContent[] {
  const dbItem = (locked: boolean): FileItem => ({ id: 'maindb', name: 'Main Database', kind: 'folder', locked, tag: 'M' });
  // 2부(실행 트리거 없음): 에바 뇌파 전송 뒤 설계 파일처럼 3D 로고의 화살이 지구를 가리킨다(icon 'planet', 2026-11-15).
  const project = (execTrigger?: string): DocItem => ({
    id: 'project', title: 'Project PLANET·ESCAPE', desktopName: 'planet·escape', kind: 'exec', icon: execTrigger ? '실행' : 'planet', execTrigger,
    ...(execTrigger ? {} : { disabledText: NOT_YET_TEXT }),
  });
  const security = (state: 'wait' | 'ready' | 'running'): DocItem => ({
    id: 'security', title: 'Really Really Top Secret', kind: 'exec', icon: '실행',
    ...(state === 'wait' ? { locked: true, disabledText: NOT_YET_TEXT } : state === 'ready' ? { lock: SECURITY_LOCK, badge: 'new' as const } : {}),
  });
  switch (stage) {
    case 'db-ready':
      return [folder(dbItem(false), { docs: [project('main:run-project')] })];
    case 'p2':
      // 2부 내내(릴리의 방 차례 전): 두 파일 모두 "아직 아니야."
      return [folder(dbItem(false), { docs: [project(), security('wait')] })];
    case 'p2-security-ready':
      // 릴리의 방 차례: 보안 파일만 암호를 받는다. 『행성·탈출』 실행 파일은 여전히 "아직 아니야."
      return [folder(dbItem(false), { docs: [project(), security('ready')] })];
    case 'p2-security':
      // 보안 파일 실행 중(고백·이름 치환) — 입력 없음.
      return [folder(dbItem(false), { docs: [project(), security('running')] })];
    case 'safemode':
    default:
      return [folder(dbItem(true))];
  }
}

// ── 릴리의 컴퓨터 ──
// 1부 릴리 폴더(사원증 승인 → 오래된 기억·마지막 기록)만 맡는다. 2부에는 두 기록을 다시 읽을 수 있을 뿐이다(보안 파일은 메인).
// 마지막 기록은 음성 문서(에바의 목소리, 7-18만 노아): 1부 open에서 처음 열면 lily:play-last-record, 줄마다 lr-n 강조, 재생이 끝나면 읽음.
function lilyContent(stage: string): FolderContent[] {
  const item = (locked: boolean): FileItem => ({ id: 'lily', name: 'Lily', kind: 'folder', locked, accent: 'var(--c-lily)' });
  const memory: DocItem = { id: 'memory', title: 'Old Memories', kind: 'doc', docType: 'letter' };
  // 문단 lr-1…lr-5(서명 제외)는 서버 read-highlight 대상(본문은 docText의 마지막 기록).
  const last: DocItem = { id: 'last-record', title: 'Last Record', kind: 'audio', docType: 'letter', paragraphs: textParagraphs(LAST_RECORD_TEXT) };
  switch (stage) {
    case 'locked':
    case 'extra-locked': // 노아 추가 잠금 중: 로그인 화면이 잠긴 채 반응하지 않는다(loginModeOf). 폴더는 잠긴 그대로.
      return [folder(item(true), { lock: { answer: ANSWERS.lily1, unlockTrigger: 'lily:approved', description: '릴리 1부 — 사원증 승인 코드', theme: 'lily', layout: 'lily-badge', maxLength: 4 } })];
    case 'open':
      // 둘 다 읽으면(오래된 기억은 닫는 순간, 마지막 기록은 음성이 끝난 순간) 승인 코드 전송 연출 → lily:p1-done(메인에서 사슬이 모두 풀린다).
      return [folder(item(false), { docs: [memory, { ...last, playTrigger: 'lily:play-last-record' }], required: ['memory', 'last-record'], doneTrigger: 'lily:p1-done', approval: 'lily' })];
    case 'done':
    case 'p2-locked':
    case 'p2-done':
      return [folder(item(false), { docs: [memory, last] })];
    default:
      return [folder(item(true))];
  }
}

// ── 알렉스 ──
// 제17행성일: α = 알렉스(빨강), Ω = 오메가(정부, 회색). 18줄, 마지막 줄 c1-19는 시스템의 [이후 응답 말소됨](2부엔 잠금 줄).
// c1-6(Ω의 정적)은 화면에서 뺐다(2026-11-12) — 음성에서는 c1-5 뒤 3초 정적으로 남는다. 줄 id는 서버 강조 표와 맞추려고 그대로 둔다(c1-6이 비어 있다).
const COMM1 = lines('c1', [
  ['alex', 'This is Alpha. This is Alpha.'],
  ['gov', 'Copy.'],
  ['alex', 'There has been a major breakthrough in the Xeon research. We have confirmed that Xeon molecules can be synthesized, at a level that looks reproducible on Earth. Transmitting the research report now.'],
  ['gov', 'Received.'],
  ['alex', 'One more thing to report. I consider the mission objective complete. I therefore request that all Alpha team members be returned to Earth.'],
  ['gov', '(silence)'],
  ['alex', 'Omega?'],
  ['gov', 'The report is under review.'],
  ['alex', 'Requesting a reply on the return request. The long stay is using up supplies faster than expected.'],
  ['gov', 'Alpha, you have done well all this time.'],
  ['alex', 'The transmission just cut out. Say again.'],
  ['gov', 'Ending transmission.'],
  ['alex', 'Wait, my report is not finished. Omega, respond.'],
  ['alex', 'Omega?'],
  ['alex', 'This is Alpha. Requesting a reply on the return request.'],
  ['alex', 'This is Alpha. Requesting a reply on the return request.'],
  ['alex', 'This is Alpha. This is Alpha.'],
  ['alex', 'thisisAlphathisisAlphathisisAlphathisisAlphathisisAlphathisisAlphathisisAlphathisisAlphathisis'],
  ['sys', '[Subsequent replies erased]'],
]).filter((p) => p.id !== 'c1-6');
COMM1[0] = { ...COMM1[0], heading: 'Planet Day 17' };
/** 알렉스 2부 잠금 줄 = 복구 연출이 일어나는 줄(말소 줄). */
export const COMM_RESTORE_LINE = 'c1-19';
// 제26행성일(2부 복구): α = 에바(파랑), Ω = 오메가(정부). 18줄. 같은 창에서 말소 줄(c1-19) 자리에 이어서 나타난다.
// fx comm-restore 뒤 서버 PLAY가 c2-1부터 read-highlight로 한 줄씩 켜고, 줄은 강조가 올 때 나타난다(GameApp).
const COMM2 = lines('c2', [
  ['eva', "Hello. This is Eva from Alpha team. I've discovered something critical about Xeon. To synthesize it, you need… [See more]"], // [더보기]는 원문 글자(누를 수 없음, lines.md 10-17)
  ['eva', 'Hey. Everything you receive shows up in the chat window, you know. Why are you ignoring me?'],
  ['gov', "Alpha's objective has been achieved."],
  ['eva', "Why did you abandon us? It's not like you've got money to burn. You can't just throw away five astronauts in a place like this."],
  ['gov', 'Hah… I knew this would happen.'],
  ['gov', 'Listen. Project ALPHA sent exactly one person.'],
  ['eva', "What are you talking about? Sorry for joking around, but throwing it right back at me is pretty childish."],
  ['gov', 'No more small talk. The return request is denied.'],
  ['eva', 'At least tell me why. What did we do that was so wrong?'],
  ['gov', 'The pre-mission psychiatric evaluation found that the individual in question required isolation. In short, return to Earth is not permitted.'],
  ['eva', 'Psychiatric evaluation…?'],
  ['gov', 'This comm log will be erased. From this point on, we will no longer respond on the Alpha channel.'],
  ['eva', 'Omega.'],
  ['gov', 'End of transmission.'],
  ['eva', 'Omega, please.'],
  ['eva', 'This is Alpha. This is Alpha.'],
  ['eva', 'Please, just answer me.'],
  ['eva', 'This is Alpha.'],
]);
COMM2[0] = { ...COMM2[0], heading: 'Planet Day 26' };

function alexContent(stage: string): FolderContent[] {
  const item = (locked: boolean): FileItem => ({ id: 'alex', name: 'Alex', kind: 'folder', locked, accent: 'var(--c-alex)' });
  // 1부·2부가 한 창(문서 id `comm`). 음성 재생은 1부 open에서만(alex:play-comm1). 현재 소모량은 파일이 아니라 바탕화면 패널(UsagePanel)이며 확인 대상이 아니다.
  // 1부: 통신 기록·메모(alex-memo)를 순서 없이 둘 다 읽어야 승인(alex:p1-done).
  // 2부 p2-locked: 플레이어가 직접 열면 alex:comm-opened(처음 한 번) — 말소 줄로 스크롤된 뒤 비아 대사. 복구 음성은 서버가 fx comm-restore 뒤 직접 재생한다.
  const comm = (rest: Partial<DocItem> = {}): DocItem => ({ id: 'comm', title: 'Comm Log', kind: 'audio', docType: 'comm-log', paragraphs: COMM1, ...rest });
  // 1부 추가 설명 메모: 통신 기록을 읽은 뒤에야 열린다(requires). 본문은 docText(alex-memo).
  const memo = (rest: Partial<DocItem> = {}): DocItem => ({ id: 'alex-memo', title: "Alex's Memo", desktopName: 'Memo', kind: 'doc', docType: 'letter', ...rest });
  const restoreLock = {
    paragraph: COMM_RESTORE_LINE,
    title: 'Restore Erased Record', // 암호창 제목 — lines.md 10-53 "말소된 기록을 복구합니다."에 맞춘다
    lock: { answer: ANSWERS.alex2, unlockTrigger: 'alex:comm2-opened', description: '알렉스 2부 — 마인드맵·별자리 필름 암호(금고 안)', theme: 'alex' as const, part: 2 as const, layout: 'text' as const },
  };
  switch (stage) {
    case 'locked':
      return [folder(item(true), { lock: { answer: ANSWERS.alex1, unlockTrigger: 'alex:approved', description: '알렉스 1부 — 항법판 승인 코드', theme: 'alex', layout: 'text' } })];
    case 'open':
      return [folder(item(false), { docs: [comm({ playTrigger: 'alex:play-comm1' }), memo()], required: ['comm', 'alex-memo'], doneTrigger: 'alex:p1-done', nextRoom: 'ophelia', approval: 'alex' })];
    case 'done':
    case 'extra-locked': // 노아 추가 잠금 중: 로그인 화면으로 돌아간다(홈 내용은 done과 같다)
      return [folder(item(false), { docs: [comm(), memo()] })];
    case 'p2-locked':
      return [folder(item(false), { docs: [comm({ restoreLock, badge: 'new', openTrigger: 'alex:comm-opened' }), memo()], required: ['code:comm'] })];
    case 'p2-open':
    case 'p2-done':
      // 완료는 서버가 복구 음성·비아 대화가 끝난 뒤 정한다(완료 트리거 없음).
      return [folder(item(false), { docs: [comm({ paragraphs: [...COMM1, ...COMM2], restoredLine: COMM_RESTORE_LINE }), memo()] })];
    default:
      return [folder(item(true))];
  }
}

// ── 오펠리아 ──
// 기록집은 날짜별 양방향 페이지. 구역 잠금과 정답별 서버 분기는 기존 계약을 유지한다.
const PRIVATE_OPEN = ['private', 'private-done', 'private-done-noah-open', 'hidden-available', 'hidden', 'hidden-done', 'private-hidden'];
/** 노아 추가 잠금이 걸린 뒤의 1부 stage(본선). 최적해를 먼저 찾은 분기(public-/private-hidden)는 잠금이 없다. */
const NOAH_LOCKED = ['hidden-available', 'hidden', 'hidden-done'];
const HIDDEN_OPEN = ['hidden', 'hidden-done', 'public-hidden', 'private-hidden'];
const JOINT_OPEN = ['p2-joint', 'p2-joint-done'];
const privateOpen = (stage: string) => isPart2(stage) || PRIVATE_OPEN.includes(stage);
const hiddenOpen = (stage: string) => isPart2(stage) || HIDDEN_OPEN.includes(stage);
const jointOpen = (stage: string) => JOINT_OPEN.includes(stage);
/** 노아의 숨겨진 기록(음성)을 재생하는 stage: 1부에 구역이 열린 동안(늦은 분기에서 바로 hidden-done이 된 경우 포함 — 아직 안 들었으면 처음 펼칠 때). */
const HIDDEN_PLAY = ['hidden', 'hidden-done', 'public-hidden', 'private-hidden'];
/** 최적해가 여는 트리거(노아 하손 비공개 기록): 언제 넣었는지에 따라 서버 분기가 다르다. */
const HIDDEN_TRIGGER: Record<string, string> = {
  public: 'ophelia:hidden-early', // 끝없는탐구보다 먼저
  private: 'ophelia:hidden-early-2', // 비공개는 열렸지만 승인 전송 전
  'private-done': 'ophelia:hidden-late', // 승인 전송 뒤, 노아 잠김
  'private-done-noah-open': 'ophelia:hidden-late-2', // 노아 승인·기록 확인 중
  'hidden-available': 'ophelia:hidden-opened', // 노아 추가 잠금 뒤 재방문(본선)
};

/**
 * 오펠리아 보고서 입력칸(ReportInput)의 판정. 입력칸은 하나이고 넣은 값이 stage에 따라 다른 트리거로 간다.
 * - 끝없는탐구 → 비공개 기록: `private-opened`(본선) / `private-opened-early`(최적해를 먼저 넣은 분기)
 * - 최적해 → 노아 하손 비공개 기록: HIDDEN_TRIGGER(stage별 hidden-*)
 * - HEAL → 2부 `p2-joint-locked`에서만 `joint-opened`(1부엔 오답)
 * 이미 열린 구역의 값은 'already'("이미 해제됨"), 그 밖은 'wrong'.
 */
export function reportAnswer(stage: string, value: string): string | 'wrong' | 'already' {
  const v = normalize(value);
  if (v === normalize(ANSWERS.report1)) {
    if (privateOpen(stage)) return 'already';
    if (stage === 'public') return 'ophelia:private-opened';
    if (stage === 'public-hidden') return 'ophelia:private-opened-early';
    return 'wrong';
  }
  if (v === normalize(ANSWERS.report2)) {
    if (hiddenOpen(stage)) return 'already';
    return HIDDEN_TRIGGER[stage] ?? 'wrong';
  }
  if (v === normalize(ANSWERS.joint)) {
    if (jointOpen(stage)) return 'already';
    if (stage === 'p2-joint-locked') return 'ophelia:joint-opened';
    return 'wrong';
  }
  return 'wrong';
}
/** reportAnswer 트리거가 연 구역(읽음 기록 `code:<section>`). */
export function reportSection(trigger: string): string {
  if (trigger.startsWith('ophelia:private-opened')) return 'private';
  if (trigger === 'ophelia:joint-opened') return 'joint';
  return 'noah-hidden';
}
/** 이 stage에서 보고서 입력칸이 보낼 수 있는 트리거(계약 대조용). */
export const reportTriggers = (stage: string) =>
  [ANSWERS.report1, ANSWERS.report2, ANSWERS.joint].map((a) => reportAnswer(stage, a)).filter((t) => t !== 'wrong' && t !== 'already');
/**
 * 보고서 완료(required 'report')에 필요한 구역 읽음: 공개·비공개는 마지막 장까지 펼친 순간(닫지 않아도), 노아의 숨겨진 기록은 음성이 끝났을 때(audio.viz {section}).
 * hidden stage(추가 잠금 해제)는 숨겨진 기록 음성이 끝나는 순간 완료다.
 */
export const reportRequiredSections = (stage: string): string[] =>
  stage === 'hidden' ? ['noah-hidden'] : ['private', 'private-hidden'].includes(stage) ? ['public', 'private'] : [];

/** 오펠리아 보고서 암호 문제의 힌트 코드(없으면 undefined): 공개 기록 OPHE · 숨겨진 기록 HIDE · 2부 공동 연구 SGMT. 보고서 안 배지와 바탕화면 배지가 같이 쓴다.
 *  재방문(hidden-available)의 HIDE는 보고서 암호 칸에만 — 바탕화면에는 띄우지 않는다(2026-11-15, GameApp hintCode). */
export const reportHintCode = (stage: string) => stage === 'p2-joint-locked' ? 'SGMT' : stage === 'hidden-available' ? 'HIDE'
  : stage === 'public' || stage === 'public-hidden' ? 'OPHE' : undefined;

function opheliaContent(stage: string): FolderContent[] {
  const item = (locked: boolean): FileItem => ({ id: 'ophelia', name: 'Ophelia', kind: 'folder', locked, accent: 'var(--c-ophelia)' });
  const pub: DocSection = { id: 'public', title: 'Public Research Record', description: '', revealOnSelect: true, pages: publicReportPages };
  const priv = (locked: boolean): DocSection => ({
    id: 'private', title: 'Private Research Record', locked, revealOnSelect: true,
    ...(NOAH_LOCKED.includes(stage) ? { selectTone: 'noah' as const } : {}),
    description: '', pages: privateReportPages,
  });
  // 노아의 숨겨진 기록(nh-1…nh-9): 1부에 구역을 처음 펼치면 음성으로 재생된다(ophelia:play-hidden, 문단 강조 nh-n).
  const hidden = (locked: boolean): DocSection => ({
    id: 'noah-hidden', title: "Noah Hason's Private Record", locked, description: '', pages: noahHiddenPages, paragraphs: noahHiddenParagraphs,
    ...(!locked && HIDDEN_PLAY.includes(stage) ? { playTrigger: 'ophelia:play-hidden' } : {}),
  });
  // 서버 read-highlight 순서: j33-2 → j41-2 → j45-2 → j-moved → 해제.
  const joint = (locked: boolean): DocSection => ({
    id: 'joint', title: 'Xeon Joint Research Record', locked,
    description: '',
    ...(locked
      ? {}
      : {
          meta: [{ label: 'Joint research', value: 'Ophelia Green, Eva Pelonor' }],
          pages: jointReportPages,
          paragraphs: jointReportPages.flatMap((page) => page.paragraphs),
        }),
  });
  // 문제 모음의 힌트 코드. 숨겨진 기록은 노아의 추가 잠금이 드러난 재방문 때만 안내한다.
  const hintCode = reportHintCode(stage);
  // 노아 추가 잠금 뒤 재방문 단계(hidden-available)에서는 입력칸에 "연결된 잠금" 안내가 붙는다.
  const report: DocItem = {
    id: 'report', title: 'Xeon Research Report', kind: 'doc', docType: 'journal', reportPart: isPart2(stage) ? 2 : 1,
    meta: [{ label: 'Author', value: 'Ophelia Green' }],
    sections: [
      { ...pub, side: 'front' },
      { ...priv(!privateOpen(stage)), side: 'back' },
      { ...hidden(!hiddenOpen(stage)), side: 'back' },
      { ...joint(!jointOpen(stage)), side: 'back' },
    ],
    input: {
      after: 'public', description: 'Record access password', hintCode,
      inputTone: stage === 'p2-joint-locked' ? 'joint' : privateOpen(stage) && !hiddenOpen(stage) ? 'noah' : undefined,
    },
  };
  switch (stage) {
    case 'locked':
      return [folder(item(true), { lock: { answer: ANSWERS.ophelia1, unlockTrigger: 'ophelia:approved', description: '오펠리아 1부 — 승인 코드(스토리카드 3)', theme: 'ophelia', layout: 'text' } })];
    case 'public':
      return [folder(item(false), { docs: [report], required: ['report', 'code:private'] })];
    case 'private':
      // 입력칸은 그대로 남는다: 승인 전송 전에 최적해를 넣으면 분기(숨겨진 기록이 먼저 열린다).
      return [folder(item(false), { docs: [report], required: ['report'], doneTrigger: 'ophelia:p1-done', nextRoom: 'noah', approval: 'ophelia' })];
    // 승인 전송 뒤(노아 잠김 / 노아 승인·기록 확인 중): 최적해는 늦은 분기로 간다 — 승인 수는 그대로, 노아에게 추가 잠금이 걸리지 않는다.
    case 'private-done':
    case 'private-done-noah-open':
      return [folder(item(false), { docs: [report] })];
    case 'hidden-available':
      return [folder(item(false), { docs: [report], required: ['code:noah-hidden'] })];
    case 'hidden':
      // 숨겨진 기록 음성이 끝나면(구역 읽음) 완료 → 추가 잠금 해제.
      return [folder(item(false), { docs: [report], required: ['report'], doneTrigger: 'ophelia:hidden-done' })];
    case 'hidden-done': // 1부 끝남(본선·분기 공통)
      return [folder(item(false), { docs: [report] })];
    // ── 분기: 최적해를 먼저 입력한 경우 ──
    case 'public-hidden':
      return [folder(item(false), { docs: [report], required: ['report', 'code:private'] })];
    case 'private-hidden':
      return [folder(item(false), { docs: [report], required: ['report'], doneTrigger: 'ophelia:p1-done-early', approval: 'ophelia' })];
    case 'p2-joint-locked':
      // 보고서를 처음 열면 ophelia:report-opened — 서버가 암호 칸이 있는 장으로 넘기게 한 뒤(doc-reveal section input) 비아 대사.
      return [folder(item(false), { docs: [{ ...report, openTrigger: 'ophelia:report-opened' }], required: ['code:joint'] })];
    case 'p2-joint':
    case 'p2-joint-done':
      // 완료는 서버가 비아의 낭독이 끝난 뒤 정한다(닫기 트리거 없음).
      return [folder(item(false), { docs: [report] })];
    default:
      return [folder(item(true))];
  }
}

// ── 노아 ──
function noahContent(stage: string, memoBranch: 'normal' | 'early' = 'normal'): FolderContent[] {
  const item = (locked: boolean): FileItem => ({ id: 'noah', name: 'Noah', kind: 'folder', locked, accent: 'var(--c-noah)' });
  // 원문: https://www.notion.so/3b8bdb91743d80918376cc63bf53705a (2026-11-05 읽기 전용 조회)
  // 메모는 음성 문서. 흐름 A(추가 잠금)와 흐름 B(숨겨진 기록을 이미 연 경우)는 내용이 다르다.
  const memoA: DocItem = {
    id: 'memo', title: 'Memo', kind: 'audio', docType: 'letter', memoBranch: 'normal',
    // 시나리오 및 문제 4 원문. nm-1은 기존 서버 음성 큐와 동일하다.
    paragraphs: [{ id: 'nm-1', text: "I moved the information I have somewhere else. Don't bother looking for it.", runs: [
      { text: 'I moved the information I have ' }, { text: 'somewhere else', clue: 'yellow', bold: true }, { text: ". Don't bother looking for it." },
    ] }],
  };
  const memoB: DocItem = {
    ...memoA, memoBranch: 'early',
    paragraphs: lines('nm', ['Everything I know is inside "the optimal solution". If you can\'t find that, this is where it ends.', '…What? You already opened it?', 'How boring.']),
  };
  const rereadMemo = memoBranch === 'early' ? memoB : memoA;
  const cube: DocItem = {
    id: 'cube', title: 'Cube Program', kind: 'program', icon: '실행', desktopName: 'Cube',
    ...(stage === 'extra-wait' ? { disabledUntil: 'part2' as const } : {}),
  };
  // 실제 공개 여부는 서버의 p2-open / p2-done 상태가 정한다.
  const rec2: DocItem = {
    id: 'record2', title: "Noah's Record", kind: 'doc', docType: 'letter', paragraphs: noahRecordParagraphs,
  };
  switch (stage) {
    case 'locked':
    case 'locked-early': {
      const trigger = stage === 'locked' ? 'noah:approved' : 'noah:approved-early';
      return [folder(item(true), { lock: { answer: joinDual(ANSWERS.noah1), unlockTrigger: trigger, description: '노아 1부 — 책장 승인 코드(상단 높이순·하단 색깔순)', theme: 'noah', layout: 'noah-dual', maxLength: 6 } })];
    }
    case 'open':
      // 메모는 플레이어가 직접 연다(로그인 뒤 자동으로 열거나 재생하지 않는다 — 2026-11-10 플레이테스트). 처음 열면 재생, 끝나면(audio.viz off) 읽음
      // → 승인 코드 전송 → 흐름 A(추가 잠금 — 메모가 화면에 고정된다).
      return [folder(item(false), { docs: [{ ...memoA, playTrigger: 'noah:play-memo' }, cube], required: ['memo'], doneTrigger: 'noah:p1-done', approval: 'noah' })];
    case 'extra-wait': // 추가 잠금이 풀리기 전: 메모에서 다른 화면으로 넘어가지 않는다.
      return [folder(item(false), { docs: [memoA, cube], memoLocked: true })];
    case 'extra-cleared':
      return [folder(item(false), { docs: [rereadMemo, cube] })];
    // ── 분기: 숨겨진 기록을 이미 열어 본 경우. 메모를 읽으면 서버가 노아 대사 뒤 에바 방을 켠다. ──
    case 'open-early':
      return [folder(item(false), { docs: [{ ...memoB, playTrigger: 'noah:play-memo-early' }, cube], required: ['memo'], doneTrigger: 'noah:p1-done-early', nextRoom: 'eva', approval: 'noah' })];
    case 'early-done':
      return [folder(item(false), { docs: [memoB, cube] })];
    case 'p2-locked':
      // 큐브를 처음 열면 noah:cube-opened(비아 12-09).
      return [folder(item(false), { docs: [rereadMemo, { ...cube, openTrigger: 'noah:cube-opened' }] })];
    case 'p2-open':
      // 큐브가 맞춰지면 기록이 나타나고(네온), 플레이어가 처음 열면 noah:record2-read → 서버 낭독. 완료는 낭독·대화가 끝난 뒤 서버가 정한다.
      return [folder(item(false), { docs: [rereadMemo, cube, { ...rec2, openTrigger: 'noah:record2-read' }] })];
    case 'p2-done':
      return [folder(item(false), { docs: [rereadMemo, cube, rec2] })];
    default:
      return [folder(item(true))];
  }
}

// ── 에바 ──
// 바탕화면(PDF p8): 메모(음성)·탈출 프로젝트 설계·흥미로운 생각·뇌파 장치.
// ‘뇌파 장치’(문서 id transmit, BrainDeviceFile): 오펠리아 보고서와 같은 바인더(제목 ‘메모’) — 1·2장 에바의 비공개 메모(pm-1…3)·공동연구 복구 실험 결과(er-1…3), 3·4장 한가운데 버튼.
// 1부엔 열 수 없다("안전 모드를 해제해야 열 수 있습니다." + 서버 6-18). 2부: p2(아직 잠김) → p2-device(열 수 있음, 처음 열면 eva:device-opened — 비아가 짚으며 읽기)
// → p2-button(버튼 켜짐 → eva:device-button) → p2-code(코드 입력창, 머리띠 코드 → eva:device-ok) → p2-transmit(착용 안내 → 전송 연출) → p2-done.
export const DEVICE_PARAGRAPHS = textParagraphs(RESULTS_TEXT, PRIVATE_MEMO_TEXT);
function evaContent(stage: string): FolderContent[] {
  const item = (locked: boolean): FileItem => ({ id: 'eva', name: 'Eva', kind: 'folder', locked, accent: 'var(--c-eva)' });
  // 9문단: 음성 줄마다 em-1 … em-9가 차례로 강조된다(본문은 docText의 에바의 메모).
  const memo: DocItem = { id: 'memo', title: EVA_MEMO_TITLE, desktopName: 'Memo', kind: 'audio', docType: 'letter', paragraphs: textParagraphs(EVA_MEMO_TEXT) };
  const design: DocItem = { id: 'design', title: 'Project ESCAPE Design', desktopName: 'Project ESCAPE Design', kind: 'doc', docType: 'letter' };
  const memo2: DocItem = { id: 'memo2', title: 'An Interesting Thought', kind: 'doc', docType: 'letter' };
  const device = (rest: Partial<DocItem> = {}): DocItem => ({ id: 'transmit', title: 'Brainwave Device', kind: 'transmit', icon: '전송', paragraphs: DEVICE_PARAGRAPHS, ...rest });
  const deviceP1 = device({ disabledUntil: 'part2', disabledText: 'This can only be opened after Safe Mode is released.' });
  const deviceCode = device({
    lock: { answer: ANSWERS.headband, unlockTrigger: 'eva:device-ok', description: '머리띠 안쪽에 적힌 장치 코드', prompt: 'To proceed with recovery, enter the code on the back of the device.', theme: 'system', layout: 'text' },
  });
  // 2부: 메모를 다시 열어도 녹음을 재생하지 않는다(1부에 이미 들었다). 설계를 처음 다시 열면 비아 대사(eva:design-opened) — 2부 입장 직후 stage p2에서만.
  const p2 = (t: DocItem, designOpen = false) =>
    [folder(item(false), { docs: [noPlay(memo), designOpen ? { ...design, openTrigger: 'eva:design-opened' } : design, memo2, t] })];
  switch (stage) {
    case 'locked':
      return [folder(item(true), { lock: { answer: ANSWERS.eva1, unlockTrigger: 'eva:approved', description: '에바 1부 — 말장난 승인 코드', theme: 'eva', layout: 'text' } })];
    case 'extra-locked':
      // 노아 추가 잠금 중: 로그인 화면이 잠긴 채 반응하지 않는다.
      return [folder(item(true))];
    case 'open':
      return [folder(item(false), { docs: [{ ...memo, playTrigger: 'eva:play-memo' }, design, memo2, deviceP1], required: ['memo', 'design', 'memo2'], doneTrigger: 'eva:p1-done', nextRoom: 'lily', approval: 'eva' })];
    case 'done': // 1부 끝남
      return [folder(item(false), { docs: [memo, design, memo2, deviceP1] })];
    case 'p2':
      // ‘뇌파 장치’는 보이지만 아직 열 수 없다 — 서버가 eva:design-opened 뒤 p2-device로 바꾼다.
      return p2(device({ disabledUntil: 'stage', disabledText: NOT_YET_TEXT }), true);
    case 'p2-device':
      return p2(device({ openTrigger: 'eva:device-opened' }));
    case 'p2-button':
    case 'p2-transmit':
      return p2(device());
    case 'p2-done':
    case 'end-design': {
      // 뇌파 장치를 닫은 뒤부터 엔딩까지 같은 설계도(2026-11-16 — 전송 뒤·엔딩을 나누지 않는다): 아이콘이 지구를 가리키며 도는 3D 행성 로고,
      // 『행성·탈출』 프로젝트 설계도 — 「프로젝트 『탈출』」의 『탈출』이 가끔 초록 「노아의 방주」로 지직이고, 그림 아래 오른쪽에 파란 「프로젝트 『행성』」.
      // end-design(엔딩 레버 대기·행성 엔딩)은 바탕화면만 — 설계도는 열어 두지 않는다(2026-11-16). 아이콘 이름의 「탈출」이 지직인다(FileItem.ark). 다른 네 방은 USER 액자(idle planet).
      const planetDesign: DocItem = { ...design, icon: 'planet', ark: true, title: 'Project PLANET·ESCAPE Design', desktopName: 'Project PLANET·ESCAPE Design' };
      return [folder(item(false), { docs: [noPlay(memo), planetDesign, memo2, device()] })];
    }
    case 'p2-code':
      return p2(deviceCode);
    default:
      return [folder(item(true))];
  }
}

export function roomContent(room: Room, stage: string, noahMemoBranch: 'normal' | 'early' = 'normal'): FolderContent[] {
  switch (room) {
    case 'main':
      return mainContent(stage);
    case 'lily':
      return lilyContent(stage);
    case 'alex':
      return alexContent(stage);
    case 'ophelia':
      return opheliaContent(stage);
    case 'noah':
      return noahContent(stage, noahMemoBranch);
    case 'eva':
      return evaContent(stage);
    default:
      return [];
  }
}

/**
 * 로그인 화면 모드(§11.6). 메인은 안전 모드 링(db-ready에서만 중앙이 눌린다 → 'direct', 그 밖은 'disabled'). 메인은 2부에 로그인 없이 메인 데이터베이스.
 * - 2부: 조사 차례(focus)인 방과 조사가 끝난 방(P2_DONE_STAGES — 읽기 전용)은 'direct'(암호 없음),
 *   아직 차례가 오지 않은 방만 'disabled'(터치하면 비아 로고 + `<room>:not-turn`).
 * - 노아 추가 잠금 중(extra-locked, 알렉스·에바·릴리): 'extra-locked'(칸이 잠긴 채 반응하지 않는다).
 * - 1부 승인 코드 stage(폴더 lock): 승인 차례(current)면 'password', 아니면 'not-turn'(순서 안내 1-22 + 차례 1-23…27).
 * - 그 밖의 잠긴 폴더(차례가 아님): 'not-turn'. 승인된 방: 'direct'(바로 홈).
 */
export function loginModeOf(room: Room, home: Pick<HomePayload, 'stage' | 'current' | 'focus'>): LoginMode {
  const { stage } = home;
  if (room === 'main') return stage === 'db-ready' ? 'direct' : 'disabled';
  if (isPart2(stage)) return home.focus === room || isP2Done(stage) ? 'direct' : 'disabled';
  if (stage === 'extra-locked') return 'extra-locked';
  const f = roomContent(room, stage)[0];
  if (f?.item.locked) {
    if (f.lock) return !home.current || home.current === roomPerson(room) ? 'password' : 'not-turn';
    return 'not-turn';
  }
  return 'direct';
}
