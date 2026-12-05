import type { HintShow } from '@roomkit/helper-react';
export interface Quest {
  mode: 'idle' | 'lily' | 'vea' | 'off';
  step: string;
  room: string;
  title: string;
  body: string;
  /** 2부: 지도 창을 누르면 phone:quest-tap으로 돌려보낼 "비아 (힌트폰)" 줄 번호(없으면 빈 문자열) */
  line?: string;
  /** 1부 노아 추가 잠금 중 true — 지도 창이 잠기고(눌러도 지도·phone:quest-tap 없음) 목표 글자가 뭉개진다. 서버가 정한다 */
  locked?: boolean;
  progress?: number;
}
/** 서버 phone.hints.data(tools/roomkit/author.mjs PHONE_HINTS): 힌트 애셋 전부. codes는 입력 코드(별칭 포함) → hints 번호. */
export interface HintData {
  hints: Array<{
    key: string;
    code: string;
    steps: Array<{ html: string; image?: string }>;
    answer: { html: string; image?: string } | null;
    params: HintShow['params'];
  }>;
  codes: Record<string, number>;
}
export interface PlayerRenderer {
  /** 힌트 데이터가 오면(서버·기기 사본) 이후 코드·다음·정답을 기기에서 연다. */
  hintData(data: HintData): void;
  quest(q: Quest | null): void;
  clock(ms: number | null): void;
  connection(online: boolean): void;
  hint(hint: HintShow): void;
  error(text: string): void;
  bonus(solved: boolean, html: string): void;
  chat(text: string): void;
  /** 진행 속도 경고 기준(서버 phone.pace): kind 'p1'(1부 동안 매초) · 'room'(받은 순간 한 번) · ''(끔). 남은 시간 ≤ needMs면 늦음. */
  pace(kind: string, needMs: number): void;
  fx(name: string, params?: Record<string, unknown>): void;
  talk(on: boolean, text?: string): void;
  reset(): void;
  fit(): void;
}
export interface PlayerConnect {
  attach(renderer: PlayerRenderer): void;
  submitHint(code: string): void;
  hintStep(answer: boolean): void;
  /** 힌트를 처음 펼쳤다(스토리카드만 본 것은 아님) — 운영 요약 집계용. */
  hintUsed(code: string): void;
  /** 코드를 넣어 힌트(스토리카드)를 열었다 — 그 힌트의 코드·별칭(쉼표로). 방 화면의 STORY 배지 반짝임을 끈다(2026-11-16). */
  codeSeen(codes: string): void;
  /** 기기에서 연 「다음」(보인 힌트 번호, 2부터)·「정답」 — phone:hint-step:<코드>:<n> / phone:hint-answer:<코드>. */
  hintProgress(code: string, step: number | 'answer'): void;
  /** 없는 코드 — phone:hint-wrong:<입력>. */
  hintWrong(code: string): void;
  /** 힌트 단계 그림 파일 이름 → 빌드에 넣은 주소. */
  hintImage(name: string): string | null;
  dismissHint(): void;
  submitPattern(path: number[]): void;
  sendChat(text: string): void;
  /** 지도 창을 누름 → phone:quest-tap { line }. 2부는 phone.quest.line, 1부는 'turn'(승인 차례 안내 — 차례는 서버가 안다) */
  questTap(line: string): void;
}
