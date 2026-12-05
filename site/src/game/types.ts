/**
 * 서버 `home` 상태 페이로드와 방·인물 상수.
 * 서버(tools/roomkit/author.mjs의 체크포인트 표 CK)는 방마다 `stage` 문자열만 내려 주고,
 * 그 stage에서 무엇이 보이고 무엇을 읽어야 하는지는 클라이언트(content.ts)가 정한다.
 * 기기당 활성 state는 하나뿐이므로 메인 컴퓨터의 home 상태에 quest·panel도 함께 담긴다.
 *
 * 기기(방): main = 메인 컴퓨터(릴리의 방, 안전 모드 링·메인 데이터베이스 — 2부 보안 파일·고백·이름 치환 몽타주·메인 전용 화면),
 * lily = 릴리의 컴퓨터(릴리의 방, 1부 릴리 폴더 — 오래된 기억·마지막 기록), 네 방의 태블릿.
 */
export type Room = 'main' | 'lily' | 'alex' | 'ophelia' | 'noah' | 'eva';
export const ROOMS: Room[] = ['main', 'lily', 'alex', 'ophelia', 'noah', 'eva'];

export type Person = 'alex' | 'ophelia' | 'noah' | 'eva' | 'lily';
/** 안전 모드 승인 순서(링의 번호). */
export const PEOPLE: Person[] = ['alex', 'ophelia', 'noah', 'eva', 'lily'];
export const PERSON_NAME: Record<Person, string> = {
  alex: 'Alex',
  ophelia: 'Ophelia',
  noah: 'Noah',
  eva: 'Eva',
  lily: 'Lily',
};
export const PERSON_COLOR: Record<Person, string> = {
  alex: 'var(--c-alex)',
  ophelia: 'var(--c-ophelia)',
  noah: 'var(--c-noah)',
  eva: 'var(--c-eva)',
  lily: 'var(--c-lily)',
};
/** 프롤로그 에바 본인 확인·ALONE·LOVE의 다섯 색 칸 순서(알렉스 빨강·릴리 보라·오펠리아 노랑·노아 초록·에바 파랑). */
export const COLOR_BOXES: Person[] = ['alex', 'lily', 'ophelia', 'noah', 'eva'];

/** 방 기기의 계정 인물. 메인 컴퓨터는 시스템 계정이라 인물이 없다. */
export const roomPerson = (room: Room): Person | null => (room === 'main' ? null : room);

export type ApprovalMap = Record<Person, boolean>;

/** 안전 모드 링 데이터(`home` state의 panel 필드, main만). `current`는 지금 승인 코드를 입력해야 하는 사람("입력 차례"). */
export interface PanelData {
  approved: ApprovalMap;
  current?: Person | '';
  /** 추가 잠금(노아 단계): current(노아)는 승인됐지만 이 사람의 기록에 같은 입력칸이 걸려 있다 → 링 아래 노아 메모 + 노아↔오펠리아 점선 링크. */
  extra?: Person | '';
  /** 코드는 맞았지만 그 방의 기록 확인이 끝나지 않아 승인 코드가 아직 전송되지 않은 사람("기록 확인 중", 반투명 깜박임). */
  pending?: Person | '';
}

/** 잠금 해제 직후 서버가 지정하는 자동 열기. `doc`이 있으면 그 파일을 연다(폴더 창은 없다 — `folder`는 서버 계약으로만 남고 화면에는 쓰지 않는다). nonce가 바뀔 때마다 다시 연다. */
export interface AutoOpen {
  /** 폴더 id(content.ts의 FileItem.id). 방 이름과 같고 메인은 `maindb`. */
  folder: string;
  doc?: string | null;
  /** 기록집이면 처음 펼칠 구역 id(오펠리아 재방문: 노아 추가 잠금과 연결된 입력칸). 최소 뷰어는 글자로만 표시한다. */
  section?: string | null;
  nonce: number;
}

/** `home` state 페이로드. */
export interface HomePayload {
  room: Room;
  stage: string;
  /** 1부 안전 모드에서 지금 승인 코드를 입력해야 하는 사람. 차례가 아닌 방의 로그인은 "아직 순서가 되지 않았습니다. 메인 컴퓨터 또는 핸드폰에서 순서를 확인해주십시오." */
  current?: Person | '';
  /**
   * 지금 조사 중인 방(힌트폰 지도 하이라이트와 같다, 릴리의 컴퓨터는 'lily'). 2부에는 이 방만 로그인 버튼이 켜지고, 들어가는 순간 `<room>:enter`.
   * 릴리의 방 차례에는 메인만 'main'을 받는다(보안 파일 입력·`main:enter`·`main:input-closed`).
   */
  focus?: string;
  /** 서버의 "다음 할 일" 문구(체크포인트마다). 화면에는 띄우지 않는다 — 안내는 힌트폰이 맡는다. */
  quest?: string;
  panel?: PanelData | null;
  /** 노아 추가 잠금 중(알렉스 기기만): 바탕화면 전체가 초록 사슬에 묶인다. */
  extraLock?: boolean;
  autoOpen?: AutoOpen | null;
  /** 서버에서 재접속용 메모 분기를 제공할 때 사용. 기존 stage 기반 계약도 지원한다. */
  memoBranch?: 'normal' | 'early';
}

/**
 * `main.lever` state 페이로드. 서버가 `{{vars.…}}` 보간으로 채우는 값은 문자열('true'/'false')로 올 수 있어 둘 다 받는다.
 * `attached`는 레버가 거치대에 연결되어 있는지 — 실물 레버(또는 디버그 버튼)의 `lever:attached|detached`를 받은 서버가 state를 다시 보낸다.
 * `pos`는 레버 위치('up'|'mid'|'down', 없으면 중립) — `lever:down|up|mid`를 받은 서버가 같은 방식으로 다시 보낸다.
 */
export interface LeverPayload {
  armed: boolean | 'true' | 'false';
  /** transition / disabled / final */
  stage: string;
  attached?: boolean | 'true' | 'false';
  pos?: 'up' | 'mid' | 'down' | string;
  /** 비아 소개(9-05) 뒤 예·아니오를 띄우는 동안 true(서버 `vars.veaChoice`). */
  choice?: 'restart' | 'explore' | 'found' | '' | boolean | 'true' | 'false';
}

/** `debug.set` 메시지 페이로드(서버 `debug.on|off`·`client:sync`). `text`가 있으면 토스트로 띄운다. */
export interface DebugSetPayload {
  on: boolean | 'true' | 'false';
  text?: string;
}

export const DEFAULT_PANEL: PanelData = {
  approved: { alex: false, ophelia: false, noah: false, eva: false, lily: false },
  current: 'alex',
};
