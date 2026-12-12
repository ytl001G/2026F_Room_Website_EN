/**
 * 브금(BGM) 목록 — author.mjs가 bgm 애셋 정의(플레이스홀더)와 브금 자리(MUSIC_SLOTS)에 쓴다.
 *
 * 곡 파일은 스크립트로 변환·업로드하지 않는다(2026-11-11 결정 — 가끔 하는 일이라 그때그때 손으로 또는 AI가 올리는 편이 낫다).
 * 원본은 노션 "음악" 페이지의 구글 드라이브 폴더(옛 EscapeRoom audio/ 곡에 이름을 붙인 것)이고, 레포에 넣지 않는다. 올리는 법:
 *   rk upload <곡.mp3> --set <bgm 키> --theme <ref>
 * 모든 곡은 약 -12.3 LUFS(피크 리미터)로 맞춘다 — 2부·전환부·엔딩 곡은 2026-11-14부터, 1부 곡과 알렉스 2부(-20 LUFS로 대사보다 작았다)도 2026-11-14에 올렸다. 곡은 반복 재생이다(엔딩 곡 bgm.ending만 한 번 재생 — 2026-12-13 저작권 문제로 Sign of the Times를 새 곡으로 바꾸며 키도 bgm.sign-of-the-times에서 바꿨다) 서버 애셋의 durationMs는 실제 파일 길이로 적는다(`rk asset update --data`, 정의의 120000은 자리표시자일 뿐 — preserveMediaFile이 서버 값을 보존). 앞뒤 무음 제거, 처음 1.5초 페이드인·끝 3초 페이드아웃(반복 재생 경계가 튀지 않게)으로 만든 mp3다.
 * 새로 올릴 때도 같은 기준으로 맞추면 곡 사이 음량이 고르다. author.mjs를 다시 적용해도 붙은 파일은 지우지 않는다(preserveMediaFile).
 */

/** 곡을 틀고 끌 때 RoomKit이 거는 페이드(애셋 fadeInMs·fadeOutMs). 곡마다 MUSIC 항목에서 바꿀 수 있다. */
export const SWITCH_FADE = { fadeInMs: 1500, fadeOutMs: 2000 };
export const trackFades = (t) => ({ fadeInMs: t.fadeInMs ?? SWITCH_FADE.fadeInMs, fadeOutMs: t.fadeOutMs ?? SWITCH_FADE.fadeOutMs });

// key → 원본 파일 이름(옛 EscapeRoom audio/ 이름). 에바·릴리는 옛 main.py가 서로 바꿔 틀었다(에바의 방 song6 = '릴리.mp3') — 여기서는 파일 이름을 따른다.
export const MUSIC = [
  { key: 'bgm.tutorial', name: '튜토리얼 (세션 시작~메인 컴퓨터를 깨우기 전)', file: '튜토리얼.mp3', old: 'tutorial.mp3' },
  { key: 'bgm.opening', name: '초반부 (프롤로그 이름 입력·본인 확인)', file: '초반부.mp3', old: 'song1.mp3' },
  { key: 'bgm.safemode', name: '메인 브금 — 안전 모드 (1부, 노아의 기록 전)', file: '메인 브금(안전모드).mp3', old: 'safemain.mp3' },
  { key: 'bgm.safemode-after', name: '메인 브금 — 노아의 기록 이후 (1부)', file: '메인 브금(노아의 기록 이후).mp3', old: 'safemain_after.mp3' },
  { key: 'bgm.room.alex', name: '알렉스의 방 (1부 차례)', file: '알렉스.mp3', old: 'song3_com.mp3' },
  { key: 'bgm.room.ophelia', name: '오펠리아의 방 (1부 차례)', file: '오펠리아.mp3', old: 'song4.mp3' },
  { key: 'bgm.room.noah', name: '노아의 방 (1부 차례)', file: '노아.mp3', old: 'song5.mp3' },
  { key: 'bgm.room.eva', name: '에바의 방 (1부 차례)', file: '에바.mp3', old: 'song7.mp3' },
  { key: 'bgm.room.lily', name: '릴리의 방 — 릴리의 컴퓨터 (1부 차례)', file: '릴리.mp3', old: 'song6.mp3' },
  { key: 'bgm.noah-record', name: '노아의 기록 (1부 노아의 숨겨진 기록)', file: '노아의 기록.mp3', old: 'song4_noah.mp3' },
  // 레버를 내려 화면이 멈추는 순간 끊긴다(연출) — 끌 때 페이드아웃 없음.
  { key: 'bgm.takeoff', name: '이륙장치 (전환부 『탈출』 실행~레버 중단)', file: '이륙장치.wav', old: 'song8.wav', fadeOutMs: 0 },
  // 화면이 멈춘 직후(비아 등장)부터 2부 시작(컴퓨터 재부팅)까지. 원본은 유튜브 "슬프고 아련한 애니메이션 OST 오르골 모음" 0:07–2:38 구간(2026-11-13).
  { key: 'bgm.interrupt', name: '전환부 — 레버 중단~2부 시작 (오르골)', file: '오르골.mp3' },
  // 2부 알렉스의 방에 들어가면(alex:enter) 시작, 오펠리아의 방에 들어가면(ophelia:enter) 오펠리아 2부 곡으로 바뀐다(2026-11-13).
  { key: 'bgm.room.alex-p2', name: '알렉스의 방 (2부 입장~오펠리아의 방 입장)', file: '알렉스 2부.mp3' },
  // 2부 노아의 방에 들어가면(noah:enter) 시작, 큐브를 맞춘 뒤 플레이어가 노아의 기록을 열면(noah:record2-read) Villain's Watch로 바뀐다(2026-11-13).
  { key: 'bgm.room.noah-p2', name: '노아의 방 (2부 입장~노아의 기록 열림)', file: '노아 2부.mp3' },
  { key: 'bgm.noah-villain', name: "노아의 기록 열림~에바의 방 입장 (The Villain's Watch)", file: "The Villain's Watch.mp3" },
  // 2부 릴리: 메인·릴리의 컴퓨터를 처음 만지면(main:enter·lily:enter) 메인에서 시작, 보안 파일이 열리면(internal:security-open) 끈다(2026-11-13).
  { key: 'bgm.lily-carrousel', name: '릴리 2부 — 입장~보안 파일 열림 (Le Carrousel)', file: 'Le Carrousel.mp3' },
  // 보안 파일이 열리고 릴리가 고백하는 동안(dlg.lily2-confession) 메인에서 재생(2026-11-13).
  { key: 'bgm.lily-confession', name: '릴리 고백 (보안 파일 열림~고백 끝)', file: '릴리 고백.mp3' },
  // 고백 영상에 노아가 나타나면(14-28) 바꾼다(2026-11-14). 곡은 아직 정하지 않았다 — 파일이 붙기 전에는 고백 곡이 끊기고 조용하다.
  { key: 'bgm.lily-confession-noah', name: '릴리 고백 — 노아 등장(14-28)~고백 끝 (곡 미정)', file: null },
  // 2부 에바의 방에 들어가면(eva:enter) 시작, 뇌파 전송이 시작되면(internal:eva-transmit) 끈다(2026-11-13). 에바 테마 — 나비야 펑키 편곡.
  { key: 'bgm.room.eva-p2', name: '에바의 방 (2부 입장~뇌파 전송 시작, 나비야 편곡)', file: '에바 2부.mp3' },
  // 에바 2부 ‘뇌파 장치’ 파일의 3·4장(버튼 펼침)을 보는 동안만 반복(2026-11-13). 다른 곳으로 가면 끄고 다시 켜지 않는다 — 핸드벨 문제의 멜로디 힌트.
  { key: 'bgm.eva-nabiya', name: '에바 ‘뇌파 장치’ 3·4장 (나비야 반복곡)', file: '나비야 반복.mp3' },
  // 2부 오펠리아 차례에 바탕화면에 들어가면(ophelia:enter) 시작, 조사가 끝나도 이어지다가 노아의 방에 들어가면(noah:enter) 끈다(2026-11-13).
  { key: 'bgm.room.ophelia-p2', name: '오펠리아의 방 (2부 입장~노아의 방 입장)', file: '오펠리아 2부.mp3' },
];

/** 정의 갱신 때 서버에 이미 붙은 파일(bgm·sfx·video)을 지우지 않는다: 정의는 fileKey null(플레이스홀더)로만 쓰기 때문. */
export function preserveMediaFile(next, current) {
  if (!current?.fileKey || next.fileKey) return next;
  return { ...next, fileKey: current.fileKey, durationMs: current.durationMs ?? next.durationMs };
}
