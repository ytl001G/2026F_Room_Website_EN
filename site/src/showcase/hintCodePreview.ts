import type { HintCodeState } from '../components/ui/HintCode';

/**
 * 쇼케이스 미리보기: 화면·창마다 걸릴 힌트 코드와 자리(2026-11-12 Notion 문제 모음의 힌트코드).
 * 게임에서는 서버(showHintCode — params.slot)가 진행 단계마다 정한다. 여기서는 그 화면에서 풀 문제의 코드를 보여 준다.
 */
export const HINT_CODE_PREVIEW: Record<string, HintCodeState> = {
  'lily-name': { code: 'NAME', slot: 'name' },                 // 0 이름 입력
  'lily-verify-lily': { code: 'SELF', slot: 'verify' },        // 1 본인 확인(힌트 없이 스토리카드 1)
  'lily-verify': { code: 'SELF', slot: 'verify' },
  't-login-alex': { code: 'ALEX', slot: 'login' },             // 2 알렉스 1부 항법판
  't-login-ophelia': { code: 'OPHE', slot: 'login' },          // 3 오펠리아 1부 보고서
  't-login-noah': { code: 'NOAH', slot: 'login' },             // 4 노아 1부 책장
  't-login-eva': { code: 'EVA', slot: 'login' },               // 6 에바 1부 말장난
  't-login-lily': { code: 'LILY', slot: 'login' },             // 7 릴리 1부 사원증
  'lily-project-id': { code: 'WHOU', slot: 'name' },           // 8 이름 재입력
  'lily-alone': { code: 'NONE', slot: 'alone' },               // 9 본인 확인(ALONE)
  't-pop-comm': { code: 'MIND', slot: 'dlg-doc-comm-log' },   // 통신 기록 팝업 오른쪽 아래(2026-11-14: 말소 줄 옆 → 창 우하단)
  't-password': { code: 'MIND', slot: 'dlg-password' },
  'noah-cube': { code: 'CUBE', slot: 'dlg-cube-program' },     // 12 노아 2부 큐브
  'transmit': { code: 'BELL', slot: 'dlg-transmit' },          // 13 에바 2부 핸드벨
  'main-db-p2': { code: 'SECU', slot: 'dlg-password' },        // 14 릴리 2부 키보드 — 보안 파일을 열면 뜨는 암호 입력창에 붙는다
  'lily-love': { code: 'LAST', slot: 'alone' },                // 15 본인 확인(LOVE)
  'lily-lever': { code: 'LVER', slot: 'lever' },               // 16 최종 레버 대기(엔딩 전으로 토글했을 때만 — 화면이 stage final일 때만 그린다)
};

/**
 * 한 장면 안에서 단계마다 배지 자리가 바뀌는 미리보기(게임에서 서버가 단계마다 자리를 보내는 것처럼).
 * 키는 `<방>:<stage>`. desk = 바탕화면만, doc = 잠금 줄이 있는 문서를 연 동안, password = 그 줄을 눌러 암호창이 뜬 동안.
 */
export const HINT_CODE_STEPS: Record<string, { desk: HintCodeState | null; doc: HintCodeState | null; password: HintCodeState | null }> = {
  // 알렉스 2부: 바탕화면에는 없음 → 통신 기록 창 오른쪽 아래 → 암호창(게임과 같게 — GameApp hintCode).
  'alex:p2-locked': { desk: null, doc: { code: 'MIND', slot: 'dlg-doc-comm-log' }, password: { code: 'MIND', slot: 'dlg-password' } },
};
