import { COLOR_BOXES, type Person, type Room } from './types';

/**
 * 사이트 → 서버 트리거 이름. 서버 이벤트(author.mjs)와 같은 문자열을 써야 한다(component-spec §11.2).
 * 암호 검증·읽음 판정은 클라이언트가 하고, 정답/완료 사실만 보낸다. 서버는 검증하지 않는다.
 * 방별 잠금 해제·완료 트리거는 content.ts의 stage 정의에 들어 있다.
 */
export const T = {
  main: {
    /** 프롤로그: 꺼진 메인 컴퓨터에 첫 입력(키·포인터) → 부팅 + 이름 입력 음성. */
    wake: 'main:wake',
    runProject: 'main:run-project',
    /** 프롤로그·전환부: 등록되지 않은 이름(서버가 오답음 + "등록되지 않은 이름입니다."). */
    nameUnknown: 'main:name-unknown',
    name2Ok: 'main:name2-ok',
    aloneOk: 'main:alone-ok',
    /** 전환부 ALONE 칸 오답(서버 "틀렸습니다."). 클라이맥스의 aloneWrong과 다르다. */
    aloneWrongTr: 'main:alone-wrong-tr',
    aloneWrong: 'main:alone-wrong',
    loveComplete: 'main:love-complete',
    /** LOVE 완성 뒤(love-ready) 플레이어가 엔터로 입력. 서버가 "정답입니다." → 레버 재활성화 순서로 잇는다. */
    loveSubmit: 'main:love-submit',
    /** 탈출 엔딩 끝 카드의 "다시 시도해 보겠습니까?"에서 예 → 서버(reset.retry)가 고백 14-28부터 되돌린다. */
    retry: 'main:retry',
    /** 같은 끝 카드에서 아니오 → 서버(ev.end.retry-no)가 게임 끝(gameOver)을 표시한다. 화면은 질문만 거둔다. */
    retryNo: 'main:retry-no',
    /** 전환부 비아 소개(9-05) 뒤 예 → 서버가 9-07부터 이어 간다. 아니오(`main:vea-no`)는 9-06을 먼저 한 뒤 9-07부터. */
    /** 전환부 비아 9-03 뒤 '그래' → 9-05, '다시 켜줘'(`main:vea-again`) → 9-04 → 9-05. */
    veaOk: 'main:vea-ok',
    veaAgain: 'main:vea-again',
    veaYes: 'main:vea-yes',
    veaNo: 'main:vea-no',
    veaFound: 'main:vea-found',
    veaFindAgain: 'main:vea-find-again',
    /** 2부 릴리의 방 차례(focus 'main'): 메인 데이터베이스를 처음 만진 순간(입장 대사 — lily:enter와 합쳐 한 번). */
    enter: 'main:enter',
    /** 1부 안전 모드: 승인 안내 음성. */
    approvalsNeeded: 'main:approvals-needed',
    /** 1부 안전 모드: 차례가 아닌 이름표를 누름 → "아직 승인 순서가 아닙니다…"(1-22) 음성. */
    ringNotTurn: 'main:ring-not-turn',
  },
  lever: { down: 'lever:down', up: 'lever:up', attached: 'lever:attached', detached: 'lever:detached', mid: 'lever:mid' },
  noah: { cubeSolved: 'noah:record2-opened' },
  /** 에바 2부 ‘뇌파 장치’ 버튼(p2-button) → 코드 입력 단계. */
  eva: { deviceButton: 'eva:device-button', /** 1부 안전 모드 중 뇌파 장치 선택 → 시스템 음성 6-18. */ deviceLocked: 'eva:device-locked',
    /** 2부 ‘뇌파 장치’ 3·4장을 보는 동안: 나비야 반복곡을 틀고(`bgm:eva-nabiya`), 1·2장으로 넘기거나 닫으면 에바 2부 곡으로 돌아간다(`bgm:eva-nabiya-off` — 서버가 나비야 중일 때만, 2026-11-15). */
    nabiyaOn: 'bgm:eva-nabiya', nabiyaOff: 'bgm:eva-nabiya-off',
    /** ‘뇌파 장치’ 3·4장이 보일 때(열 때·넘겨 올 때): 서버가 비아 첫 낭독 뒤·REVIVE 전이면 나비야(일시정지해 뒀으면 멈춘 채, 2026-11-16). */
    nabiyaShow: 'eva:nabiya-show',
    /** ‘뇌파 장치’ 실행 버튼 옆 나비야 일시정지/재생 단추(서버 fx nabiya가 보이게 한다) → 서버가 곡을 멈추거나 처음부터 다시 튼다(2026-11-15). */
    nabiyaPause: 'eva:nabiya-pause', nabiyaPlay: 'eva:nabiya-play' },
  /** Helper가 연결되면 한 번: 서버(`ev.sys.client-sync`)가 이 기기에 `debug.set {on: vars.debug}`를 다시 보낸다(새로고침 뒤 디버그 모드 유지). */
  clientSync: 'client:sync',
} as const;

/**
 * 2부: 조사 차례인 방에서 입력칸이 있는 창(암호 입력창·잠금 줄 문서·보고서·큐브·뇌파 코드)을 풀지 않고 닫았다 — `<room>:input-closed`.
 * 한 번만 보내는 트리거가 아니다(닫을 때마다, 1초에 한 번까지). 서버가 비아 한마디 뒤 다시 열어 준다.
 */
export const inputClosedTrigger = (room: Room) => `${room}:input-closed`;
/** 암호·코드 입력칸이 오답을 받을 때마다(연타 허용): `<room>:wrong` → 서버 오답음. 이름·ALONE·전환부 X는 전용 트리거가 맡는다. */
export const wrongTrigger = (room: Room) => `${room}:wrong`;
/** 화면 효과음(메인이 아닌 방): 서버가 메인 컴퓨터에서 낸다(`ev.ui-sfx.<이름>`). 이름은 sfx.ts FILES. */
export const sfxTrigger = (name: string) => `ui:sfx-${name}`;
/** 2부: 조사 차례가 아닌 방의 로그인 화면을 터치(비아 로고가 떠 있는 동안은 보내지 않는다): `<room>:not-turn` → 서버가 2부 전체에서 세어 세 번까지 비아 대사. */
export const notTurnTrigger = (room: Exclude<Room, 'main'>) => `${room}:not-turn`;
/** 1부 브금: 방 기기(네 태블릿·릴리의 컴퓨터)를 건드린 순간(stage·입력 차례가 바뀔 때마다 한 번): `<room>:touch` → 그 방이 차례면 서버가 그 인물의 곡으로 바꾼다. */
export const touchTrigger = (room: Exclude<Room, 'main'>) => `${room}:touch`;
/** 1부: 차례가 아닌 방의 로그인 화면 — 서버 승인 순서 안내 음성: `approval:turn:<room>:<지금 차례 인물>`. */
export const approvalTurnTrigger = (room: Exclude<Room, 'main'>, p: Person) => `approval:turn:${room}:${p}`;
/** 전환부 실행자 확인(알렉스·노아): 질문 음성이 끝난 뒤 X가 저절로 제출된 순간 — `main:project-wrong:<인물>`("틀렸습니다."). */
export const projectWrongTrigger = (p: Person) => `main:project-wrong:${p}`;
/** 전환부 실행자 확인에 다른 팀원 이름: 인사 + 그 인물의 질문 음성 — `main:project-intro:<인물>`. */
export const projectIntroTrigger = (p: Person) => `main:project-intro:${p}`;

/** 프롤로그 이름 입력: 등록된 이름이면 그 인물의 본인 확인으로 — `main:name:<person>`. */
export const nameTrigger = (p: Person) => `main:name:${p}`;
/** 프롤로그 본인 확인 실패(제출 또는 10초 초과): `main:verify-failed:<person>`. */
export const verifyFailedTrigger = (p: Person) => `main:verify-failed:${p}`;
/** 1부 안전 모드: 지금 입력 차례인 이름표를 누름 → "현재는 ○○ 님의 승인 코드를 입력할 차례입니다."(1-23…27, 2026-11-14). */
export const ringTurnTrigger = (p: Person) => `main:ring-turn:${p}`;
/**
 * 2부: 조사 차례(focus)인 방에 로그인해 바탕화면에 들어간 순간(focus당 한 번) — 환청·입장 대사의 기준: `<room>:enter`.
 * 메인은 2부에 로그인하지 않으므로 릴리의 방 차례(focus 'main')에 메인 데이터베이스를 처음 만진 순간 `main:enter`.
 */
export const enterTrigger = (room: Room) => `${room}:enter`;

/** 노아 승인 코드(상단 6칸·하단 6칸). 둘 다 맞아야 풀린다. */
export interface DualAnswer {
  top: string;
  bottom: string;
}
/** 이중 칸 정답을 한 문자열로 합친다(PasswordDialog `noah-dual`이 두 칸 값을 같은 규칙으로 합쳐 비교한다). */
export const joinDual = (a: DualAnswer) => `${a.top}·${a.bottom}`;

/** 정답표(머리띠 코드는 자리 표시). 확정되면 여기만 바꾼다. 비교는 공백 제거·대소문자 무시. */
export const ANSWERS = {
  name1: 'LILY', // 이름 입력은 영문만(한글 자판으로 쳐도 같은 자리 영문으로 바뀐다)
  name2: 'EVA',
  alone: 'ALONE',
  alex1: 'STAR', // 항법판·별자리 필름(문제 2)
  ophelia1: 'REPORT', // 스토리카드 3
  report1: 'ENDLESSRESEARCH', // 영어판(한국어판 끝없는탐구) — 낱말 조각 END·LESS·RE·SEAR·CH
  report2: 'OPTIMALSOLUTION', // 영어판(한국어판 최적해) — OPTIMAL·SOLU·TION
  noah1: { top: 'PLANET', bottom: 'ESCAPE' } as DualAnswer, // 책장(문제 4): 상단 높이순, 하단 색깔순
  eva1: 'JOIN', // 말장난(문제 6)
  lily1: 'NONE', // 사원증(문제 7)
  alex2: 'QUIT', // 마인드맵·별자리 필름(문제 10) — 영어판(한국어판 자포자기)
  joint: 'HEAL', // 7세그먼트(오펠리아 2부)
  noah2: 'BRAIN', // 문제 12 — 큐브 프로그램(2부에서만 해금)
  headband: 'REVIVE', // 머리띠 뒤에 적힌 장치 코드(에바 2부 ‘뇌파 장치’ — 재활성화 장치)
  lily2: '4610', // 자료 A·B(문제 14)
} as const;

export const normalize = (s: string) => s.replace(/\s+/g, '').toUpperCase();
export const matches = (input: string, answer: string) => normalize(input) === normalize(answer);

/** 이름 입력의 별칭(영문만 — 입력칸이 영문만 받는다). 비교는 normalize. */
const NAME_ALIASES: Record<Person, string[]> = {
  lily: ['LILY'],
  alex: ['ALEX', 'ALEXANDER'],
  ophelia: ['OPHELIA'],
  noah: ['NOAH'],
  eva: ['EVA'],
};
/** 프롤로그·전환부 이름 입력 → 인물. 등록되지 않은 이름이면 null. */
export function nameToPerson(name: string): Person | null {
  const n = normalize(name);
  if (!n) return null;
  for (const p of Object.keys(NAME_ALIASES) as Person[]) if (NAME_ALIASES[p].some((a) => normalize(a) === n)) return p;
  return null;
}

/**
 * 전환부 실행자 신원 확인(main.project-id)에 넣은 이름의 분기. 확인 화면은 클라이언트가 그리고, 음성은 서버가 낸다.
 * - ok: 진짜 이름(에바) → `main:name2-ok`
 * - auto-wrong: 깨어 있는 인격(알렉스·노아) — `main:project-intro:<p>`(인사 + 질문 음성) 뒤 저절로 'X'가 찍혀 제출되면 `main:project-wrong:<p>`("틀렸습니다.") → 다시 이름 입력
 * - no-input: 활동이 멈춘 인격(오펠리아·릴리) — `main:project-intro:<p>` 뒤 아무것도 입력되지 않고 5초 뒤 다시 이름 입력
 * - null: 등록되지 않은 이름
 */
export type ProjectIdBranch = 'ok' | 'auto-wrong' | 'no-input';
const PROJECT_ID_BRANCH: Record<Person, ProjectIdBranch> = { eva: 'ok', alex: 'auto-wrong', noah: 'auto-wrong', ophelia: 'no-input', lily: 'no-input' };
export function projectIdBranch(name: string): ProjectIdBranch | null {
  const p = nameToPerson(name);
  return p ? PROJECT_ID_BRANCH[p] : null;
}

/**
 * 본인 확인 질문(프롤로그 main.verify, 전환부 다른 이름의 확인 화면). 질문은 모든 인물에게 같다("가장 좋아하는 단어"). `boxes`는 정답 글자 수(정답은 화면에 보여 주지 않는다:
 * 릴리 플라나리아·알렉스 미자르·오펠리아 핵분열·노아 초입방체). 에바는 다섯 색 칸(`'alone'`).
 */
export interface VerifyQuestion {
  question: string;
  boxes: number | 'alone';
}
export const VERIFY: Record<Person, VerifyQuestion> = {
  lily: { question: "Question: What is Lily's favorite word?", boxes: 5 },
  alex: { question: "Question: What is Alex's favorite word?", boxes: 3 },
  ophelia: { question: "Question: What is Ophelia's favorite word?", boxes: 3 },
  noah: { question: "Question: What is Noah's favorite word?", boxes: 4 },
  eva: { question: "Question: What is Eva's favorite word?", boxes: 'alone' },
};
/** 'alone' 칸 수(다섯 색 칸). */
export const boxCount = (b: number | 'alone') => (b === 'alone' ? COLOR_BOXES.length : b);
