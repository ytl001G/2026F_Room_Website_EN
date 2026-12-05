/**
 * 연출 타이밍 상수(ms). 디자인 파트가 길이를 정하면 여기만 바꾼다.
 * 서버가 기다리는(awaited) 연출은 이 길이가 끝날 때 ack되므로, 대사와 어긋나면 여기서 맞춘다.
 */
export const FX_MS = {
  /** 환청 직전 짧은 지직거림(fx glitch). */
  glitch: 600,
  /** 환청이 끝날 때 잦아드는 작은 지직거림. */
  glitchTail: 320,
  /** 화면이 순간적으로 멈추는 연출(fx freeze, awaited). */
  freeze: 1200,
  /** 주황 V 등장(fx orange-v, awaited): 띠가 모여 V가 다 나타나면 ack. V는 그 뒤에도 남는다(orange-v-clear·2부 state까지). */
  veaAppear: 1400,
  /** orange-v-clear: 남아 있던 V가 사라지는 시간. */
  veaLeave: 450,
  /** 파란 메모·레버 도면이 스치는 플래시(fx memo-flash·lever-ring). 명세: 1~2초. */
  flash: 1600,
  /** 기본 페이드 길이. */
  fade: 600,
  /** 로그인 성공 → 잠금 해제 → 바탕화면. */
  unlock: 1600,
  /** 2부 로그인 WELCOME BACK. */
  welcome: 1400,
  /** 암호 정답: 입력칸이 초록으로 세 번 깜빡이고(0.3초 × 3) 자물쇠가 풀리는 연출. 이 뒤에 결과(onResult)를 넘긴다. */
  pwUnlock: 900,
  /** 1부 승인 코드 전송 오버레이: "승인 코드 전송 중…"이 떠 있는 시간. */
  approvalSend: 1500,
  /** 1부 승인 코드 전송 오버레이: "전송 완료"가 떠 있는 시간. 이 뒤에 완료 트리거를 보낸다. */
  approvalDone: 700,
  /** 승인 전송 완료 뒤 다음 방 지도를 보여 주는 시간(다음 방이 있을 때만 더해진다). */
  approvalMap: 3200,
  /** 알렉스 2부 comm-restore(awaited): 잠금 줄이 깜박이는 시간. */
  commBlink: 900,
  /** comm-restore: "[말소된 기록을 복구합니다]"가 떠 있다가 글리치가 시작되기까지. 글리치(glitch)가 끝나면 ack. */
  commRestoreText: 1100,
  /** 비아 — 차례가 아닌 방 터치 알림이 떠 있는 시간. */
  veaTurn: 2600,
  /** 승인 코드 패킷이 아이콘에서 중앙까지 날아가는 시간(fx approval-received). */
  packet: 900,
  /** 남은 사슬이 모두 끊어지고 중앙이 빛나는 연출(fx chain-break, awaited). */
  chainBreak: 2200,
  /** 안전 모드 진입: 아이콘·사슬이 하나씩 나타나는 간격. */
  ringIntroStep: 220,
  /** 경고 → 안전 모드 전환(SafeModeTransition): "SAFE MODE" 첫 글자가 찍히는 때·글자 간격·아래 줄이 뜨는 때. */
  safeModeTypeAt: 820,
  safeModeTypeStep: 95,
  safeModeSubAt: 1750,
  /** 전환: 검은 화면이 가운데에서 갈라지기 시작하는 때(이때부터 링의 진입 연출이 돈다)와 갈라지는 시간. */
  safeModeOpenAt: 2350,
  safeModeOpen: 650,
  /** 전환 전체 길이(이 뒤에 겹침을 걷는다). */
  safeModeTransition: 3000,
  /** 프롤로그 이름 안내: main:wake 뒤 서버 대사의 잠금을 한 번도 받지 못하면 이 시간 뒤 이름 칸을 띄운다(잠금을 받았으면 풀릴 때). */
  namePromptFallback: 9000,
  /** 이름 안내 대사가 잠금을 풀지 않아도(중단된 시퀀스) 이 시간이 지나면 이름 칸을 띄운다. */
  namePromptMax: 20000,
  /** 이름 칸이 나타나는 페이드. */
  namePromptFade: 600,
  /** 다른 컴퓨터가 로고 대기(idle logo)로 바뀌는 전환: 열린 창이 닫히고 화면이 어두워진다. */
  idleLogo: 1300,
  /** 꺼짐(idle off): CRT처럼 접혀 꺼지는 전환. */
  idleOff: 750,
  /** 이름 치환: 이름 하나가 글자 단위로 지직거리는 시간. */
  renameGlitch: 400,
  /** 이름 치환(마지막 기록): 첫 이름부터 마지막 이름이 지직거리기 시작할 때까지 — 문서 하나가 1~2초 안에 거의 한꺼번에 바뀐다. */
  renameSpan: 1100,
  /** 이름 치환: 문서가 뜬 뒤 이름이 바뀌기 시작할 때까지 가만히 보여 주는 시간(모든 장 공통). */
  renameDelay: 1000,
  /** 이름 치환(마지막 기록): 모두 바뀐 뒤 머무는 시간 — 문서 전체가 약 5초 보인다. */
  renameHold: 2500,
  /** 이름 치환 몽타주: 기록 한 장이 머무는 시간(4~5초; 이름은 앞쪽 0.6초 안에 거의 한꺼번에 바뀐다). */
  montageCard: 4500,
  /** 이름 치환 몽타주 마지막 장(에바의 메모): 이름 하나가 바뀌는 데 걸리는 시간 — 하나씩 차례로. */
  montageSlowName: 2000,
  /** 이름 치환 몽타주 마지막 장: 모두 바뀐 뒤 머무는 시간. */
  montageSlowHold: 1500,
  /** 탈출 엔딩 셧다운(fx shutdown, awaited): 종료 로그 한 줄 간격. */
  shutdownLine: 700,
  /** 뇌파 전송 flatline(awaited). */
  flatline: 2000,
  /** 뇌파 전송: 시스템 문구가 한 줄씩 뜨는 간격. */
  transmitLine: 1800,
  /** 뇌파 전송 준비: '장치 연결을 확인했습니다.' 뒤 '머리띠를 착용해 주십시오.'가 뜨기까지(비아 대사 길이). */
  wearPrompt: 9000,
  /** 행성 엔딩: 『행성』 실행 문구가 떠 있는 시간. */
  signalIntro: 5000,
  /** 행성 엔딩: 에바 메모 한 줄 간격. */
  signalMemoLine: 3200,
  /** 행성 엔딩: 송출 로그 한 줄 간격. */
  signalLogLine: 1100,
  /** 심장박동 기본 간격(60bpm). */
  heartbeat: 1000,
  /** 심장박동이 느려지다 멈추기까지(fx heartbeat-slow). */
  heartbeatSlowTotal: 15000, // 탈출 엔딩: 17-30 끝에서 마지막 박동(bgm.heartbeat-fade 22.2초)까지 약 15초
  /** 엔딩 끝 카드(fx end-card): 카드가 뜬 뒤 "다시 시도해 보겠습니까?"(탈출 엔딩)가 나타나기까지. */
  endCardPrompt: 2800,
  /** 행성 엔딩 크레딧(EndCard credits)이 화면 아래에서 위로 다 올라가기까지 — 끝나면 끝 카드 문구가 뜬다. */
  creditsRoll: 45000, // 2026-11-16: 75초 → 45초
  /** 비아 첫 등장: 주황 V가 다 나타난 뒤(orange-v ack) 좌상단 비아 상징과 같은 물결이 V 둘레에 뜨기까지. */
  veaWaveDelay: 700,
} as const;

/**
 * 비아 자기소개 줄(dlg.vea-intro 줄 1 "안녕! 나는 Virtual Entity AI. 줄여서 V.E.A. 그냥 비아라고 불러.", 음원 6668ms·0.9배속)의
 * 자막이 뜬 때부터 잰 시각(ms). 음원에 ffmpeg silencedetect(-30dB, 50ms)를 돌려 찾은 말소리 구간:
 * "줄여서" 2982–3346 · "V" 3473–3768 · "E" 3967–4179 · "A" 4404–4599 · "그냥 비아라고 불러." 5097–6121.
 * "V"에서 V가 왼쪽으로 비키고, "E"·"A"에서 E·A가 나타나며, "그냥…"에서 다시 V 하나로 접힌다. 음원을 바꾸면 다시 잰다.
 */
export const VEA_SPELL_MS = { v: 3470, e: 3970, a: 4400, fold: 5100 } as const;
