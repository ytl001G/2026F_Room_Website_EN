import { describe, expect, it } from 'vitest';
// 서버 정의 원문(사이트 밖 파일 — vite.config.ts가 테스트에서만 fs.allow로 허용한다).
import authorSource from '../../../tools/roomkit/author.mjs?raw';
// 클라이언트 연출 처리(fx 메시지 switch) — 서버가 보내는 fx 이름을 모두 다루는지 대조한다.
import gameSource from './GameApp.tsx?raw';
import { DEVICE_PARAGRAPHS, P2_DONE_STAGES, isP2Done, isPart2, loginModeOf, reportAnswer, reportRequiredSections, reportTriggers, roomContent, type DocItem, type FolderContent, type Lock } from './content';
import {
  ANSWERS, T, approvalTurnTrigger, enterTrigger, inputClosedTrigger, joinDual, nameToPerson, nameTrigger, notTurnTrigger, projectIdBranch, projectIntroTrigger, projectWrongTrigger,
  touchTrigger, verifyFailedTrigger, ringTurnTrigger, wrongTrigger, VERIFY,
} from './triggers';
import { PEOPLE, ROOMS, type Room } from './types';
import { publicReportPages, privateReportPages, jointReportPages, noahHiddenParagraphs } from './reportContent';

describe('보고서 원문 구성', () => {
  it('사용자가 선택한 최신 시나리오의 날짜·단서·문단을 보존한다', () => {
    expect(publicReportPages.map((p) => p.title)).toEqual(['Planet Day 12', 'Planet Day 17', 'Planet Day 25', 'Planet Day 27', 'Planet Day 30']);
    expect(privateReportPages.map((p) => p.title)).toEqual(['Planet Day 31', 'Planet Day 42', 'Planet Day 48']);
    const clues = (pages: typeof publicReportPages) => pages.flatMap((p) => p.paragraphs.flatMap((p) => p.runs?.filter((r) => r.clue).map((r) => r.text) ?? [])).join('');
    expect(clues(publicReportPages).toUpperCase()).toBe('ENDLESSRESEARCH'); // 영어판: 낱말 조각(소문자)
    expect(clues(privateReportPages).toUpperCase()).toBe('OPTIMALSOLUTION');
    expect(publicReportPages[0].paragraphs).toHaveLength(1);
    expect(publicReportPages[1].paragraphs[0].text).toContain('Days later it still found its way without getting lost.');
    expect(privateReportPages[0].paragraphs[0].text).toBe('I raised the Xeon concentration past the optimal level, all the way to the maximum. The subject gradually lost movement and its response to outside stimuli, and soon stopped all activity. It looks as if the high concentration of Xeon destroyed its brain.');
  });

  it('원문 인라인 조각과 문단 텍스트가 일치하며 서버 낭독용 문단 id를 유지한다', () => {
    const paragraphs = [...publicReportPages, ...privateReportPages, ...jointReportPages].flatMap((p) => p.paragraphs).concat(noahHiddenParagraphs);
    expect(new Set(paragraphs.map((p) => p.id)).size).toBe(paragraphs.length);
    for (const p of paragraphs) if (p.runs) expect(p.runs.map((r) => r.text).join('').trim(), p.id).toBe(p.text);
    expect(jointReportPages.flatMap((p) => p.paragraphs).find((p) => p.id === 'j41-2')?.text).toBe('Xeon acts only on the personality that perceives itself as having received the dose.');
    expect(jointReportPages.map((p) => p.id)).toEqual(['day-33', 'day-41', 'day-45', 'moved']);
    expect(jointReportPages[0].paragraphs).toHaveLength(2);
    expect(jointReportPages[0].paragraphs[1].text).toBe('When I checked with the brainwave generator, two different selves were merged into a single body. A mouse with multiple personalities. How fascinating.');
    // 노아의 숨겨진 기록은 음성 문서(5-01…5-19 → nh-1…nh-9).
    expect(noahHiddenParagraphs.map((p) => p.id)).toEqual(Array.from({ length: 9 }, (_, i) => `nh-${i + 1}`));
    expect(noahHiddenParagraphs[0].text).toBe("So someone actually managed to find this… Congratulations. I'm bored. Stay a while and hear a little story.");
    expect(noahHiddenParagraphs[8].text).toContain("since you made it this far, I'll release the lock.");
  });
});

/** 서버에서 지워진 트리거(클라이언트가 보내면 안 된다). component-spec §11.2 "삭제" + 이전 개고에서 지운 것. */
const REMOVED_TRIGGERS = [
  'main:name-ok', 'main:verify-failed', 'main:approved', 'main:lily-done', 'main:activity', 'alex:activity', 'ophelia:activity', 'noah:activity', 'eva:activity',
  'alex:play-comm2', 'alex:p2-done', 'main:past-opened', 'main:p2-done',
  'ophelia:flipped-back', 'eva:mail-opened', 'eva:p2-done', 'eva:dose-confirmed', 'main:run-project-2', 'ophelia:p2-done', 'noah:p2-done',
  // 에바 비공개 폴더 폐지(2026-11-10)
  'eva:memo2-read', 'eva:results-read', 'eva:transmit-opened', 'eva:transmit',
];
const OTHER_ROOMS = ['lily', 'alex', 'ophelia', 'noah', 'eva'] as const;
/** 방별 템플릿 트리거(서버 소스에 리터럴이 없다)를 펼칠 방 목록. */
const INPUT_CLOSED_ROOMS: Room[] = ['main', 'alex', 'ophelia', 'noah', 'eva'];

const docsOf = (c: FolderContent[]) => c.flatMap((f) => f.docs);
const docOf = (room: Room, stage: string, id: string) => docsOf(roomContent(room, stage)).find((d) => d.id === id);
const lockTriggers = (l?: Lock) => (l ? [l.unlockTrigger] : []);
/** 이 콘텐츠(stage)가 보낼 수 있는 모든 트리거. */
function triggersOf(room: Room, stage: string): string[] {
  const out: (string | undefined)[] = [];
  for (const f of roomContent(room, stage)) {
    out.push(...lockTriggers(f.lock), f.doneTrigger);
    for (const d of f.docs) {
      out.push(...lockTriggers(d.lock), ...lockTriggers(d.restoreLock?.lock), d.playTrigger, d.openTrigger, d.execTrigger);
      out.push(...(d.sections ?? []).map((x) => x.playTrigger));
      if (d.input) out.push(...reportTriggers(stage));
    }
  }
  return out.filter((x): x is string => Boolean(x));
}
const paragraphIds = (d: DocItem) => [...(d.paragraphs ?? []), ...(d.sections ?? []).flatMap((s) => s.paragraphs ?? [])].map((p) => p.id);

// ── 서버 정의(tools/roomkit/author.mjs) 파싱 ──
const all = (re: RegExp) => [...authorSource.matchAll(re)];
/**
 * 서버가 받는 트리거: 따옴표로 쓴 `room:name(:sub)` 리터럴 + approved() 헬퍼가 만드는 이름
 * + 인물별 템플릿(`main:name:${p}`·`main:verify-failed:${p}`·`main:project-intro:${person}`)과 방별 템플릿(`${r}:wrong`·`${r}:input-closed`·`${r}:not-turn`)이
 * 소스에 있으면 그 방·인물 목록으로 펼친다(입장 트리거는 모두 `'room:enter'` 리터럴이다).
 */
const SERVER_TRIGGERS = new Set([
  ...all(/'([a-z]+:[a-z0-9:-]+)'/g).map((m) => m[1]).filter((t) => !t.startsWith('node:')),
  ...all(/\napproved\('(\w+)', '\w+', '[\w-]+'\);/g).map((m) => `${m[1]}:approved`),
  ...all(/\nreportUnlock\('([\w-]+)'/g).map((m) => `ophelia:${m[1]}`), // reportUnlock(suffix …) 헬퍼가 만드는 오펠리아 잠금 해제 트리거
  ...(/`main:name:\$\{/.test(authorSource) ? PEOPLE.map(nameTrigger) : []),
  ...(/`main:verify-failed:\$\{/.test(authorSource) ? PEOPLE.map(verifyFailedTrigger) : []),
  ...(/trigger: `main:ring-turn:\$\{person\}`/.test(authorSource) ? PEOPLE.map(ringTurnTrigger) : []),
  ...(/`main:project-intro:\$\{person\}`/.test(authorSource) ? (['alex', 'ophelia', 'noah', 'lily'] as const).map(projectIntroTrigger) : []),
  ...(/trigger: `\$\{r\}:wrong`/.test(authorSource) ? ROOMS.map(wrongTrigger) : []),
  ...(/trigger: `\$\{r\}:input-closed`/.test(authorSource) ? all(/\n {2}(\w+): \{ first: 'dlg\.[\w-]+', reopen:/g).map((m) => inputClosedTrigger(m[1] as Room)) : []),
  ...(/trigger: `\$\{r\}:not-turn`/.test(authorSource) ? OTHER_ROOMS.map(notTurnTrigger) : []),
  ...(/trigger: `\$\{room\}:touch`/.test(authorSource) ? OTHER_ROOMS.map(touchTrigger) : []),
  ...(/trigger: `approval:turn:\$\{room\}:\$\{person\}`/.test(authorSource) ? OTHER_ROOMS.flatMap((r) => OTHER_ROOMS.filter((p) => p !== r).map((p) => approvalTurnTrigger(r, p))) : []),
]);
interface ServerStage {
  ck: string;
  room: Room;
  stage: string;
  folder: string | null;
  doc: string | null;
  section: string | null;
}
const q = (v: string | undefined) => (v === undefined || v === 'null' ? null : v.replace(/'/g, ''));
/** 체크포인트 표 CK의 방별 home stage와 자동 열기 대상. idle 계열(off·idle·blackout·planet)은 home이 아니므로 뺀다. lily 열은 다른 방과 같은 문법. */
const SERVER_STAGES: ServerStage[] = all(/\n {2}ck\('([\w-]+)',.*/g).flatMap((m) => {
  const line = m[0];
  const out: ServerStage[] = [];
  const main = line.match(/main: \['home', '([\w-]+)', \d+, '(?:[^'\\]|\\.)*'(?:, '([\w-]+)')?\]/);
  if (main) out.push({ ck: m[1], room: 'main', stage: main[1], folder: main[2] ?? null, doc: null, section: null });
  for (const room of OTHER_ROOMS) {
    const v = line.match(new RegExp(`\\b${room}: (?:'([\\w-]+)'|\\['([\\w-]+)'(?:, (null|'[\\w-]+'))?(?:, (null|'[\\w-]+'))?(?:, (null|'[\\w-]+'))?\\])`));
    if (!v) throw new Error(`CK ${m[1]}: ${room} 값을 읽지 못함`);
    const stage = v[1] ?? v[2];
    if (['off', 'idle', 'blackout', 'planet'].includes(stage)) continue;
    out.push({ ck: m[1], room, stage, doc: q(v[3]), section: q(v[4]), folder: q(v[5]) });
  }
  return out;
});
const stagesOf = (room: Room) => [...new Set(SERVER_STAGES.filter((s) => s.room === room).map((s) => s.stage))];
/** 클라이언트가 그리는 stage 목록(component-spec §11.1). */
const CLIENT_STAGES: Record<Room, string[]> = {
  main: ['safemode', 'db-ready', 'p2', 'p2-security-ready', 'p2-security'],
  lily: ['locked', 'extra-locked', 'open', 'done', 'p2-locked', 'p2-done'],
  alex: ['locked', 'open', 'done', 'extra-locked', 'p2-locked', 'p2-open', 'p2-done'],
  ophelia: ['locked', 'public', 'private', 'private-done', 'private-done-noah-open', 'hidden-available', 'hidden', 'hidden-done', 'public-hidden', 'private-hidden', 'p2-joint-locked', 'p2-joint', 'p2-joint-done'],
  noah: ['locked', 'open', 'extra-wait', 'extra-cleared', 'locked-early', 'open-early', 'early-done', 'p2-locked', 'p2-open', 'p2-done'],
  eva: ['locked', 'extra-locked', 'open', 'done', 'p2', 'p2-device', 'p2-button', 'p2-code', 'p2-transmit', 'p2-done', 'end-design'],
};

describe('roomContent (stage → 내용)', () => {
  it('노아 큐브는 승인 후 1부부터 같은 파일로 존재하고 기존 추가 잠금을 우회하지 않는다', () => {
    for (const stage of ['open', 'extra-cleared', 'open-early', 'early-done', 'p2-locked', 'p2-open', 'p2-done']) {
      expect(docOf('noah', stage, 'cube'), stage).toMatchObject({ id: 'cube', kind: 'program', title: 'Cube Program' });
      expect(docOf('noah', stage, 'cube')?.disabledUntil, stage).toBeUndefined();
      expect(docOf('noah', stage, 'cube')?.execTrigger, stage).toBeUndefined();
    }
    expect(docOf('noah', 'extra-wait', 'cube')?.disabledUntil).toBe('part2');
    expect(docOf('noah', 'open', 'record2')).toBeUndefined();
    expect(docOf('noah', 'p2-open', 'record2')).toMatchObject({ title: "Noah's Record" });
  });

  it('§11.1의 모든 stage를 그린다(기본 화면으로 빠지지 않는다)', () => {
    for (const room of ROOMS) {
      const fallback = roomContent(room, '__none__');
      for (const stage of CLIENT_STAGES[room]) {
        // 기본 화면(잠긴 폴더)과 같은 것이 정상: 메인 안전 모드, 에바 추가 잠금(로그인 화면이 반응하지 않는다 — loginModeOf).
        if ((room === 'main' && stage === 'safemode') || (room === 'eva' && stage === 'extra-locked')) continue;
        expect(roomContent(room, stage), `${room}/${stage}`).not.toEqual(fallback);
      }
    }
  });

  it('메인 컴퓨터 홈은 메인 데이터베이스 하나: 안전 모드에서 잠김, db-ready에서 『행성·탈출』 실행, 2부는 "Not yet."·릴리의 방 차례에 보안 파일 4610', () => {
    for (const stage of CLIENT_STAGES.main) expect(roomContent('main', stage).map((f) => f.item.id), stage).toEqual(['maindb']);
    expect(roomContent('main', 'safemode')[0].item.locked).toBe(true);
    expect(docOf('main', 'db-ready', 'project')).toMatchObject({ kind: 'exec', execTrigger: 'main:run-project', desktopName: 'planet·escape' });
    expect(docOf('main', 'db-ready', 'security')).toBeUndefined(); // 보안 파일은 2부부터
    for (const stage of ['p2', 'p2-security-ready', 'p2-security']) {
      expect(docOf('main', stage, 'project'), stage).toMatchObject({ kind: 'exec', disabledText: 'Not yet.' });
      expect(docOf('main', stage, 'security'), stage).toMatchObject({ kind: 'exec', title: 'Really Really Top Secret' });
      for (const id of ['project', 'security']) expect(docOf('main', stage, id)!.execTrigger, `${stage}/${id}`).toBeUndefined();
    }
    expect(docOf('main', 'p2', 'security')).toMatchObject({ locked: true, disabledText: 'Not yet.' });
    expect(docOf('main', 'p2', 'security')!.lock).toBeUndefined();
    const sec = docOf('main', 'p2-security-ready', 'security')!;
    expect(sec.lock).toMatchObject({ answer: '4610', unlockTrigger: 'main:security-ok', layout: 'security-image', part: 2, maxLength: 4, theme: 'lily' });
    expect(sec.lock?.numeric).toBeFalsy(); // 영어 글자도 입력된다(오답 처리)
    expect(sec.lock!.image!.src).toMatch(/security-b|^data:image\/svg\+xml/); // 보안 절차 단계 그림(assets/security-b.svg — 번들에 들어간다)
    expect(docOf('main', 'p2-security', 'security')!.lock).toBeUndefined(); // 실행 중 — 입력 없음
    expect(docOf('main', 'p2-security', 'security')!.disabledText).toBeUndefined();
    for (const stage of CLIENT_STAGES.main) expect(roomContent('main', stage)[0].doneTrigger, stage).toBeUndefined();
  });

  it('1부 승인 코드는 각 방 폴더의 잠금(로그인 화면이 연다): 테마·배치·정답', () => {
    expect(roomContent('alex', 'locked')[0].lock).toMatchObject({ answer: 'STAR', unlockTrigger: 'alex:approved', theme: 'alex', layout: 'text' });
    expect(roomContent('ophelia', 'locked')[0].lock).toMatchObject({ answer: 'REPORT', unlockTrigger: 'ophelia:approved', theme: 'ophelia' });
    expect(roomContent('noah', 'locked')[0].lock).toMatchObject({ answer: 'PLANET·ESCAPE', unlockTrigger: 'noah:approved', layout: 'noah-dual' });
    expect(roomContent('noah', 'locked-early')[0].lock).toMatchObject({ unlockTrigger: 'noah:approved-early' });
    expect(roomContent('eva', 'locked')[0].lock).toMatchObject({ answer: 'JOIN', unlockTrigger: 'eva:approved', theme: 'eva' });
    expect(roomContent('lily', 'locked')[0].lock).toMatchObject({ answer: 'NONE', unlockTrigger: 'lily:approved', theme: 'lily', layout: 'lily-badge' });
    expect(joinDual(ANSWERS.noah1)).toBe('PLANET·ESCAPE');
  });

  it('릴리의 컴퓨터: 오래된 기억·마지막 기록(음성)을 모두 읽으면 lily:p1-done, 2부에는 두 기록만(보안 파일은 메인)', () => {
    const open = roomContent('lily', 'open')[0];
    expect(open.docs.map((d) => d.id)).toEqual(['memory', 'last-record']);
    expect(open).toMatchObject({ required: ['memory', 'last-record'], doneTrigger: 'lily:p1-done', approval: 'lily' });
    expect(docOf('lily', 'open', 'last-record')).toMatchObject({ kind: 'audio', playTrigger: 'lily:play-last-record' });
    for (const stage of ['done', 'p2-locked', 'p2-done']) {
      expect(roomContent('lily', stage)[0].docs.map((d) => d.id), stage).toEqual(['memory', 'last-record']);
      expect(docOf('lily', stage, 'last-record')!.playTrigger, stage).toBeUndefined();
      expect(roomContent('lily', stage)[0].required, stage).toEqual([]);
    }
  });

  it('알렉스: 통신 기록은 한 문서(comm) — 1부 c1 18줄(c1-6 정적 없음), 2부 잠금 줄(c1-19, 자포자기)·처음 열면 alex:comm-opened, 복구 뒤 c1+c2(18줄). 재생 트리거는 1부 open에만', () => {
    const c = (stage: string) => docOf('alex', stage, 'comm')!;
    const c1 = Array.from({ length: 19 }, (_, i) => `c1-${i + 1}`).filter((id) => id !== 'c1-6'); // c1-6(Ω의 정적)은 화면에서 뺐다
    const c2 = Array.from({ length: 18 }, (_, i) => `c2-${i + 1}`);
    expect(roomContent('alex', 'open')[0]).toMatchObject({ required: ['comm', 'alex-memo'], doneTrigger: 'alex:p1-done', approval: 'alex' });
    expect(roomContent('alex', 'open')[0].docs.map((d) => d.id)).toEqual(['comm', 'alex-memo']);
    expect(docOf('alex', 'open', 'alex-memo')).toMatchObject({ title: "Alex's Memo", desktopName: 'Memo' }); // 순서 없음
    expect(docOf('alex', 'open', 'alex-memo')?.requires).toBeUndefined();
    for (const stage of CLIENT_STAGES.alex) expect(docOf('alex', stage, 'usage'), stage).toBeUndefined(); // 소모량은 바탕화면 패널(파일 아님)
    expect(c('open').playTrigger).toBe('alex:play-comm1');
    for (const stage of ['done', 'extra-locked', 'p2-locked', 'p2-open', 'p2-done']) expect(c(stage).playTrigger, stage).toBeUndefined();
    for (const stage of ['open', 'done', 'p2-locked']) expect(paragraphIds(c(stage)), stage).toEqual(c1);
    expect(c('p2-locked').restoreLock).toMatchObject({ paragraph: 'c1-19', lock: { answer: 'QUIT', unlockTrigger: 'alex:comm2-opened', part: 2, theme: 'alex' } });
    expect(c('p2-locked').openTrigger).toBe('alex:comm-opened');
    for (const stage of ['open', 'done', 'p2-open', 'p2-done']) expect(c(stage).openTrigger, stage).toBeUndefined();
    expect(c('open').restoreLock).toBeUndefined();
    expect(roomContent('alex', 'p2-locked')[0].required).toEqual(['code:comm']);
    for (const stage of ['p2-open', 'p2-done']) {
      expect(paragraphIds(c(stage)), stage).toEqual([...c1, ...c2]);
      expect(c(stage).restoredLine, stage).toBe('c1-19'); // 복구 뒤 말소 줄은 복구된 기록이 대신한다
      expect(roomContent('alex', stage)[0].doneTrigger, stage).toBeUndefined();
    }
    const p = c('p2-open').paragraphs!;
    expect(p.filter(({ id, speaker }) => id.startsWith('c1-') && speaker === 'gov').map(({ id }) => id)).toEqual(['c1-2', 'c1-4', 'c1-8', 'c1-10', 'c1-12']);
    expect(p.find((x) => x.id === 'c1-6')).toBeUndefined(); // Ω의 (정적)은 화면에 없다(음성의 5초 정적)
    expect(p.find((x) => x.id === 'c1-5')!.text).toContain('I consider the mission objective complete.');
    expect(p.filter(({ id, speaker }) => id.startsWith('c2-') && speaker === 'gov').map(({ id }) => id)).toEqual(['c2-3', 'c2-5', 'c2-6', 'c2-8', 'c2-10', 'c2-12', 'c2-14']);
    expect(p[0]).toMatchObject({ heading: 'Planet Day 17', speaker: 'alex', text: 'This is Alpha. This is Alpha.' });
    expect(p[16]).toMatchObject({ id: 'c1-18', text: 'thisisAlphathisisAlphathisisAlphathisisAlphathisisAlphathisisAlphathisisAlphathisisAlphathisis' });
    expect(p[17]).toMatchObject({ id: 'c1-19', speaker: 'sys', text: '[Subsequent replies erased]' });
    expect(p[18]).toMatchObject({ id: 'c2-1', heading: 'Planet Day 26', speaker: 'eva', text: expect.stringMatching(/To synthesize it, you need… \[See more\]$/) });
    expect(p[18]).not.toHaveProperty('more');
    expect(p[18].text).toBe("Hello. This is Eva from Team Alpha. I've discovered something critical about Xeon. To synthesize it, you need… [See more]");
    expect(p.at(-1)).toMatchObject({ id: 'c2-18', speaker: 'eva', text: 'This is Alpha.' });
    expect(new Set(p.slice(18).map((x) => x.speaker))).toEqual(new Set(['eva', 'gov']));
    // 화면에 자리 표시 문구가 없다(줄 본문이 괄호 요약이 아니다).
    for (const x of p) expect(x.text, x.id).not.toMatch(/^\(/);
  });

  it('끝난 뒤의 stage는 완료 트리거가 없다(건너뛰기·재방문으로 승인이 다시 나가지 않게)', () => {
    const done: [Room, string][] = [['lily', 'done'], ['lily', 'p2-locked'], ['lily', 'p2-done'], ['alex', 'done'], ['alex', 'extra-locked'], ['alex', 'p2-done'], ['ophelia', 'private-done'], ['ophelia', 'private-done-noah-open'], ['ophelia', 'hidden-done'], ['ophelia', 'p2-joint-done'], ['noah', 'extra-wait'], ['noah', 'extra-cleared'], ['noah', 'early-done'], ['noah', 'p2-done'], ['eva', 'done'], ['eva', 'p2-done'], ['main', 'p2-security']];
    for (const [room, stage] of done) {
      for (const f of roomContent(room, stage)) {
        expect(f.doneTrigger, `${room}/${stage}`).toBeUndefined();
        expect(f.required, `${room}/${stage}`).toEqual([]);
      }
    }
  });

  it('오펠리아 기록집: 네 구역이 모든 stage에 있고 잠김만 바뀐다, 공동 연구는 1부엔 잠긴 채 보인다', () => {
    const s = (stage: string) => Object.fromEntries(docOf('ophelia', stage, 'report')!.sections!.map((x) => [x.id, Boolean(x.locked)]));
    expect(s('public')).toEqual({ public: false, private: true, 'noah-hidden': true, joint: true });
    expect(s('private')).toEqual({ public: false, private: false, 'noah-hidden': true, joint: true });
    expect(s('public-hidden')).toEqual({ public: false, private: true, 'noah-hidden': false, joint: true });
    expect(s('hidden-done')).toEqual({ public: false, private: false, 'noah-hidden': false, joint: true });
    expect(s('p2-joint-locked')).toEqual({ public: false, private: false, 'noah-hidden': false, joint: true });
    expect(s('p2-joint')).toEqual({ public: false, private: false, 'noah-hidden': false, joint: false });
    const report = docOf('ophelia', 'hidden-available', 'report')!;
    expect(report.input).toMatchObject({ after: 'public' });
    expect(report.input!.linked).toBeUndefined();
    expect(docOf('ophelia', 'public', 'report')!.input!.linked).toBeUndefined();
    expect(report.sections!.filter((x) => x.revealOnSelect).map((x) => x.id)).toEqual(['public', 'private']);
    expect(docOf('ophelia', 'p2-joint', 'report')!.sections!.at(-1)!.paragraphs!.map((p) => p.id)).toEqual(['j33-1', 'j33-2', 'j41-1', 'j41-2', 'j45-1', 'j45-2', 'j-moved']);
    expect(roomContent('ophelia', 'p2-joint-done')).toEqual(roomContent('ophelia', 'p2-joint'));
    expect(roomContent('ophelia', 'private')[0]).toMatchObject({ required: ['report'], doneTrigger: 'ophelia:p1-done', approval: 'ophelia' });
    expect(roomContent('ophelia', 'private-hidden')[0]).toMatchObject({ doneTrigger: 'ophelia:p1-done-early' });
    expect(roomContent('ophelia', 'hidden')[0]).toMatchObject({ required: ['report'], doneTrigger: 'ophelia:hidden-done' });
    // 2부 차례에 보고서를 처음 열면 ophelia:report-opened(서버가 암호 칸 장으로 넘긴다)
    expect(docOf('ophelia', 'p2-joint-locked', 'report')!.openTrigger).toBe('ophelia:report-opened');
    for (const stage of ['public', 'hidden', 'p2-joint', 'p2-joint-done']) expect(docOf('ophelia', stage, 'report')!.openTrigger, stage).toBeUndefined();
    // 노아의 숨겨진 기록 구역은 1부에 열려 있는 동안 음성 문서(구역을 처음 펼칠 때 ophelia:play-hidden), 2부에는 글만.
    const hiddenPlay = (stage: string) => docOf('ophelia', stage, 'report')!.sections!.find((x) => x.id === 'noah-hidden')!.playTrigger;
    for (const stage of ['hidden', 'hidden-done', 'public-hidden', 'private-hidden']) expect(hiddenPlay(stage), stage).toBe('ophelia:play-hidden');
    for (const stage of ['public', 'private', 'hidden-available', 'p2-joint-locked', 'p2-joint']) expect(hiddenPlay(stage), stage).toBeUndefined();
    expect(docOf('ophelia', 'hidden', 'report')!.playTrigger).toBeUndefined(); // 문서 전체가 아니라 구역만
    // 완료 조건 구역: hidden은 숨겨진 기록(음성 끝), 공개·비공개 승인은 두 구역의 마지막 장.
    expect(reportRequiredSections('hidden')).toEqual(['noah-hidden']);
    expect(reportRequiredSections('private')).toEqual(['public', 'private']);
    expect(reportRequiredSections('private-hidden')).toEqual(['public', 'private']);
    expect(reportRequiredSections('p2-joint-locked')).toEqual([]);
  });

  it('노아: 메모 분기·메모 고정 잠금 유지, 큐브는 바탕화면, 기록은 서버 해금 뒤에만 존재한다', () => {
    const open = roomContent('noah', 'open')[0];
    expect(open).toMatchObject({ required: ['memo'], doneTrigger: 'noah:p1-done', approval: 'noah' });
    expect(docOf('noah', 'open', 'memo')).toMatchObject({ kind: 'audio', playTrigger: 'noah:play-memo' });
    expect(docOf('noah', 'open-early', 'memo')).toMatchObject({ kind: 'audio', playTrigger: 'noah:play-memo-early' });
    expect(roomContent('noah', 'open-early')[0]).toMatchObject({ required: ['memo'], doneTrigger: 'noah:p1-done-early' });
    for (const stage of CLIENT_STAGES.noah) expect(docOf('noah', stage, 'extra'), stage).toBeUndefined();
    for (const stage of ['extra-wait', 'extra-cleared', 'early-done', 'p2-locked', 'p2-open']) expect(docOf('noah', stage, 'memo')!.playTrigger, stage).toBeUndefined();
    expect(roomContent('noah', 'extra-wait')[0].memoLocked).toBe(true);
    expect(roomContent('noah', 'extra-cleared')[0].memoLocked).toBeFalsy();
    for (const stage of ['open', 'extra-wait', 'extra-cleared', 'open-early', 'early-done', 'p2-locked']) expect(docOf('noah', stage, 'record2'), stage).toBeUndefined();
    expect(ANSWERS.noah2).toBe('BRAIN');
    for (const stage of ['extra-cleared', 'early-done', 'p2-locked', 'p2-open', 'p2-done']) expect(docOf('noah', stage, 'cube')).toMatchObject({ kind: 'program', title: 'Cube Program', desktopName: 'Cube' });
    // 2부 차례에 큐브를 처음 열면 noah:cube-opened(비아 12-09)
    expect(docOf('noah', 'p2-locked', 'cube')!.openTrigger).toBe('noah:cube-opened');
    for (const stage of ['open', 'extra-cleared', 'p2-open', 'p2-done']) expect(docOf('noah', stage, 'cube')!.openTrigger, stage).toBeUndefined();
    expect(docOf('noah', 'p2-open', 'record2')).toMatchObject({ title: "Noah's Record" });
    expect(paragraphIds(docOf('noah', 'p2-open', 'record2')!)).toEqual(['n2-1', 'n2-2', 'n2-3', 'n2-4', 'n2-5']);
  });

  it('에바: ‘뇌파 장치’(transmit)는 모든 stage에 한 항목 — 1부 비활성, 2부 p2 잠김 → p2-device 열림(eva:device-opened) → p2-code 머리띠 코드 → 완료. 비공개 폴더 없음', () => {
    const t = (stage: string) => docsOf(roomContent('eva', stage)).filter((d) => d.id === 'transmit');
    for (const stage of ['open', 'done', ...CLIENT_STAGES.eva.filter((x) => x.startsWith('p2'))]) {
      expect(t(stage), stage).toHaveLength(1);
      expect(t(stage)[0], stage).toMatchObject({ kind: 'transmit', title: 'Brainwave Device' });
      expect(paragraphIds(t(stage)[0]), stage).toEqual(['er-1', 'er-2', 'er-3', 'pm-1', 'pm-2', 'pm-3']); // 서버 read-highlight 대상
    }
    for (const stage of ['open', 'done']) expect(t(stage)[0]).toMatchObject({ disabledUntil: 'part2', disabledText: 'This can only be opened after Safe Mode is released.' });
    expect(t('p2')[0]).toMatchObject({ disabledUntil: 'stage', disabledText: 'Not yet.' });
    expect(t('p2-device')[0]).toMatchObject({ openTrigger: 'eva:device-opened' });
    expect(t('p2-device')[0].disabledUntil).toBeUndefined();
    for (const stage of ['p2', 'p2-button', 'p2-code', 'p2-transmit', 'p2-done']) expect(t(stage)[0].openTrigger, stage).toBeUndefined();
    expect(t('p2-code')[0].lock).toMatchObject({ answer: ANSWERS.headband, unlockTrigger: 'eva:device-ok', prompt: 'To proceed with recovery, enter the code on the back of the device.', theme: 'system' });
    for (const stage of ['p2', 'p2-device', 'p2-button', 'p2-transmit', 'p2-done']) expect(t(stage)[0].lock, stage).toBeUndefined();
    expect(t('p2-done')[0].execTrigger).toBeUndefined();
    expect(DEVICE_PARAGRAPHS.find((x) => x.id === 'pm-3')!.text).toBe('Could we really be one person? Alex, Lily, Ophelia, Noah… and me.');
    expect(roomContent('eva', 'open')[0]).toMatchObject({ required: ['memo', 'design', 'memo2'], doneTrigger: 'eva:p1-done', approval: 'eva' });
    expect(docOf('eva', 'open', 'memo')).toMatchObject({ kind: 'audio', playTrigger: 'eva:play-memo', desktopName: 'Memo' });
    expect(docOf('eva', 'open', 'design')).toMatchObject({ desktopName: 'Project ESCAPE Design' });
    expect(docOf('eva', 'open', 'memo2')!.desktopName ?? docOf('eva', 'open', 'memo2')!.title).toBe('An Interesting Thought');
    expect(paragraphIds(docOf('eva', 'open', 'memo')!)).toEqual(Array.from({ length: 9 }, (_, i) => `em-${i + 1}`));
    for (const stage of ['done', 'p2', 'p2-device', 'p2-button', 'p2-code', 'p2-transmit', 'p2-done']) expect(docOf('eva', stage, 'memo')!.playTrigger, stage).toBeUndefined();
    // 설계 다시 열기 트리거는 2부 입장 직후(p2)에만
    expect(docOf('eva', 'p2', 'design')!.openTrigger).toBe('eva:design-opened');
    for (const stage of ['open', 'done', 'p2-device', 'p2-button', 'p2-code', 'p2-transmit', 'p2-done']) expect(docOf('eva', stage, 'design')!.openTrigger, stage).toBeUndefined();
    for (const stage of CLIENT_STAGES.eva) {
      expect(roomContent('eva', stage).map((f) => f.item.id), stage).toEqual(['eva']); // 비공개 폴더 없음
      for (const id of ['private-memo', 'results']) expect(docOf('eva', stage, id), `${stage}/${id}`).toBeUndefined();
      if (stage.startsWith('p2')) expect(roomContent('eva', stage)[0].required, stage).toEqual([]);
    }
    expect(roomContent('eva', 'extra-locked')[0].item.locked).toBe(true);
  });
});

describe('fx 메시지 이름(서버 → 클라이언트)', () => {
  it('서버가 방 기기에 보내는 fx 이름은 모두 GameApp이 다룬다(모르는 이름은 자리 표시로 빠진다)', () => {
    const names = new Set(all(/\bFX\(([^,()]+), '([\w:-]+)'/g).filter((m) => !m[1].includes('hintphone')).map((m) => m[2]));
    // 2026-11-10 플레이테스트 개정에서 새로 보내는 연출.
    for (const n of ['orange-v', 'orange-v-clear', 'name-ready']) expect(names, n).toContain(n);
    for (const n of names) {
      if (n.startsWith('love-letters:')) continue; // 단계 이름은 default의 love-letters 접두어 처리
      expect(gameSource.includes(`case '${n}':`), n).toBe(true);
    }
  });
});

describe('로그인 모드(§11.6)', () => {
  it('1부: 승인 차례면 암호, 아니면 순서 아님, 추가 잠금, 승인된 방은 바로', () => {
    expect(loginModeOf('alex', { stage: 'locked', current: 'alex' })).toBe('password');
    expect(loginModeOf('ophelia', { stage: 'locked', current: 'alex' })).toBe('not-turn');
    expect(loginModeOf('lily', { stage: 'locked', current: 'eva' })).toBe('not-turn');
    expect(loginModeOf('lily', { stage: 'locked', current: 'lily' })).toBe('password');
    expect(loginModeOf('noah', { stage: 'locked-early', current: 'noah' })).toBe('password');
    expect(loginModeOf('alex', { stage: 'extra-locked', current: 'noah' })).toBe('extra-locked');
    expect(loginModeOf('eva', { stage: 'extra-locked', current: 'noah' })).toBe('extra-locked');
    expect(loginModeOf('alex', { stage: 'done', current: 'ophelia' })).toBe('direct');
    expect(loginModeOf('noah', { stage: 'extra-wait', current: 'noah' })).toBe('direct');
  });

  it('2부: 조사 차례인 방만 들어간다, 메인은 db-ready에서만', () => {
    expect(loginModeOf('alex', { stage: 'p2-locked', focus: 'alex' })).toBe('direct');
    expect(loginModeOf('noah', { stage: 'p2-locked', focus: 'alex' })).toBe('disabled');
    expect(loginModeOf('lily', { stage: 'p2-locked', focus: 'lily' })).toBe('direct');
    expect(loginModeOf('main', { stage: 'safemode' })).toBe('disabled');
    expect(loginModeOf('main', { stage: 'db-ready' })).toBe('direct');
    expect(loginModeOf('main', { stage: 'p2', focus: 'alex' })).toBe('disabled');
  });

  it('2부: 조사가 끝난 방(done 계열)은 차례가 지나도 바로 들어간다(읽기 전용), 아직 차례가 오지 않은 방만 차례 아님', () => {
    expect(loginModeOf('alex', { stage: 'p2-done', focus: 'ophelia' })).toBe('direct');
    expect(loginModeOf('ophelia', { stage: 'p2-joint-done', focus: 'noah' })).toBe('direct');
    expect(loginModeOf('noah', { stage: 'p2-done', focus: 'eva' })).toBe('direct');
    expect(loginModeOf('eva', { stage: 'p2-done', focus: 'lily' })).toBe('direct');
    expect(loginModeOf('lily', { stage: 'p2-done', focus: 'lily' })).toBe('direct');
    expect(loginModeOf('ophelia', { stage: 'p2-joint-locked', focus: 'alex' })).toBe('disabled');
    expect(loginModeOf('eva', { stage: 'p2', focus: 'noah' })).toBe('disabled');
    expect(loginModeOf('lily', { stage: 'p2-locked', focus: 'eva' })).toBe('disabled');
    // 서버 체크포인트 표와 대조: done 계열 stage는 서버에 있고, 한 번 끝난 방은 2부·엔딩 끝까지 끝난 채다(읽기 전용이 다시 입력을 받는 stage로 돌아가지 않는다).
    for (const stage of P2_DONE_STAGES) expect(SERVER_STAGES.some((x) => x.stage === stage), stage).toBe(true);
    for (const room of OTHER_ROOMS) {
      const seq = SERVER_STAGES.filter((x) => x.room === room && isPart2(x.stage));
      const first = seq.findIndex((x) => isP2Done(x.stage));
      expect(first, room).toBeGreaterThanOrEqual(0);
      for (const later of seq.slice(first)) expect(isP2Done(later.stage), `${room} ${later.ck}`).toBe(true);
    }
  });
});

describe('오펠리아 보고서 입력칸 판정(reportAnswer)', () => {
  it('끝없는탐구: 공개 단계에서 비공개 기록, 최적해를 먼저 연 분기에서는 -early, 열린 뒤엔 이미 해제됨', () => {
    expect(reportAnswer('public', ' endless Research ')).toBe('ophelia:private-opened');
    expect(reportAnswer('public-hidden', 'ENDLESSRESEARCH')).toBe('ophelia:private-opened-early');
    for (const stage of ['private', 'hidden-done', 'p2-joint-locked']) expect(reportAnswer(stage, 'ENDLESSRESEARCH'), stage).toBe('already');
  });

  it('최적해: 넣은 시점에 따라 hidden-* 분기, 열린 뒤엔 이미 해제됨', () => {
    expect(reportAnswer('public', 'OPTIMALSOLUTION')).toBe('ophelia:hidden-early');
    expect(reportAnswer('private', 'OPTIMALSOLUTION')).toBe('ophelia:hidden-early-2');
    expect(reportAnswer('private-done', 'OPTIMALSOLUTION')).toBe('ophelia:hidden-late');
    expect(reportAnswer('private-done-noah-open', 'OPTIMALSOLUTION')).toBe('ophelia:hidden-late-2');
    expect(reportAnswer('hidden-available', 'OPTIMALSOLUTION')).toBe('ophelia:hidden-opened');
    for (const stage of ['hidden', 'public-hidden', 'private-hidden', 'hidden-done', 'p2-joint']) expect(reportAnswer(stage, 'OPTIMALSOLUTION'), stage).toBe('already');
  });

  it('HEAL은 2부 p2-joint-locked에서만 공동 연구를 열고, 그 전엔 오답', () => {
    expect(reportAnswer('p2-joint-locked', 'heal')).toBe('ophelia:joint-opened');
    for (const stage of ['public', 'private', 'hidden-done']) expect(reportAnswer(stage, 'HEAL'), stage).toBe('wrong');
    expect(reportAnswer('p2-joint', 'HEAL')).toBe('already');
    expect(reportAnswer('public', 'REPORT')).toBe('wrong');
  });
});

describe('이름 입력(nameToPerson)·실행자 신원 확인 분기·본인 확인 질문', () => {
  it('영문 이름만 인물로(한글 이름은 등록하지 않는다), 그 밖은 null', () => {
    expect(nameToPerson(' lily ')).toBe('lily');
    expect(nameToPerson('LILY')).toBe('lily');
    expect(nameToPerson('Alexander')).toBe('alex');
    expect(nameToPerson('alex')).toBe('alex');
    expect(nameToPerson('OPHELIA')).toBe('ophelia');
    expect(nameToPerson('noah')).toBe('noah');
    expect(nameToPerson('eva')).toBe('eva');
    expect(nameToPerson('릴리')).toBeNull();
    expect(nameToPerson('VEA')).toBeNull();
    expect(nameToPerson('')).toBeNull();
  });

  it('에바만 정답이고, 알렉스·노아는 저절로 오답, 오펠리아·릴리는 무입력, 그 밖은 등록되지 않은 이름', () => {
    expect(projectIdBranch(' eva ')).toBe('ok');
    expect(projectIdBranch('EVA')).toBe('ok');
    expect(projectIdBranch('alex')).toBe('auto-wrong');
    expect(projectIdBranch('NOAH')).toBe('auto-wrong');
    expect(projectIdBranch('Ophelia')).toBe('no-input');
    expect(projectIdBranch('lily')).toBe('no-input');
    expect(projectIdBranch('에바')).toBeNull();
  });

  it('본인 확인 칸 수: 릴리 5·알렉스 3·오펠리아 3·노아 4, 에바는 다섯 색 칸', () => {
    expect(Object.fromEntries(PEOPLE.map((p) => [p, VERIFY[p].boxes]))).toEqual({ lily: 5, alex: 3, ophelia: 3, noah: 4, eva: 'alone' });
    expect(VERIFY.lily.question).toBe("Question: What is Lily's favorite word?");
    for (const p of PEOPLE) expect(VERIFY[p].question).toMatch(/^Question: What is \w+'s favorite word\?$/); // 모든 인물에게 같은 질문
  });
});

describe('서버 계약(tools/roomkit/author.mjs)과 일치', () => {
  it('체크포인트 표를 읽었다(lily 열 포함)', () => {
    expect(SERVER_STAGES.length).toBeGreaterThan(50);
    expect(stagesOf('lily').length).toBeGreaterThan(0);
    expect(stagesOf('eva')).toEqual(expect.arrayContaining(['p2', 'p2-device', 'p2-button', 'p2-code', 'p2-transmit', 'p2-done']));
    expect(stagesOf('eva')).not.toContain('p2-private');
    expect(stagesOf('main')).toEqual(expect.arrayContaining(['p2', 'p2-security-ready', 'p2-security']));
    expect(stagesOf('lily')).not.toContain('p2-security');
  });

  it('서버 체크포인트의 모든 stage가 클라이언트 stage 목록에 있다', () => {
    for (const room of ROOMS) for (const stage of stagesOf(room)) expect(CLIENT_STAGES[room], `${room}/${stage}`).toContain(stage);
  });

  it('자동 열기 대상(폴더 id·파일·구역)이 그 stage의 내용에 있다', () => {
    for (const s of SERVER_STAGES) {
      const autoFolder = s.room === 'main' ? s.folder : (s.folder ?? s.room);
      if (!autoFolder) continue;
      const f = roomContent(s.room, s.stage).find((x) => x.item.id === autoFolder);
      expect(f, `${s.ck}: ${s.room} 폴더 ${autoFolder}`).toBeDefined();
      if (s.doc) {
        const d = f!.docs.find((x) => x.id === s.doc);
        expect(d, `${s.ck}: ${s.doc}`).toBeDefined();
        if (s.section) expect(d!.sections?.map((x) => x.id), `${s.ck}: ${s.section}`).toContain(s.section);
      }
    }
  });

  it('클라이언트가 보내는 트리거는 모두 서버에 있고, 지워진 트리거는 어디에도 없다', () => {
    const client = new Set<string>([
      ...Object.values(T.main), ...Object.values(T.lever), ...Object.values(T.noah), ...Object.values(T.eva), T.clientSync,
      ...PEOPLE.map(nameTrigger), ...PEOPLE.map(verifyFailedTrigger), ...PEOPLE.map(ringTurnTrigger),
      // 전환부 실행자 확인: 다른 팀원 이름(인사 + 질문 음성), 알렉스·노아의 X 자동 제출
      ...(['alex', 'ophelia', 'noah', 'lily'] as const).map(projectIntroTrigger), projectWrongTrigger('alex'), projectWrongTrigger('noah'),
      // 방별: 오답음(모든 방), 2부 입력창 닫힘(메인·네 태블릿), 2부 차례 아님(태블릿·릴리의 컴퓨터), 2부 입장(모든 방 — 메인은 main:enter)
      ...ROOMS.map(wrongTrigger), ...INPUT_CLOSED_ROOMS.map(inputClosedTrigger), ...OTHER_ROOMS.map(notTurnTrigger), ...ROOMS.map(enterTrigger),
      // 1부: 방 기기 건드림(브금), 차례 아닌 방의 승인 순서 안내
      ...OTHER_ROOMS.map(touchTrigger), ...OTHER_ROOMS.flatMap((r) => OTHER_ROOMS.filter((p) => p !== r).map((p) => approvalTurnTrigger(r, p))),
    ]);
    for (const room of ROOMS) for (const stage of CLIENT_STAGES[room]) for (const t of triggersOf(room, stage)) client.add(t);
    const missing = [...client].filter((t) => !SERVER_TRIGGERS.has(t));
    expect(missing, `서버에 없는 트리거: ${missing.join(', ')}`).toEqual([]);
    for (const t of REMOVED_TRIGGERS) {
      expect(client.has(t), t).toBe(false);
      expect(SERVER_TRIGGERS.has(t), `server ${t}`).toBe(false);
    }
    for (const t of [
      'lily:approved', 'lily:p1-done', 'lily:enter', 'main:security-ok', 'eva:design-opened', 'noah:play-memo-early', 'main:wake', 'lever:attached',
      'alex:comm-opened', 'ophelia:report-opened', 'noah:cube-opened', 'eva:device-opened', 'eva:device-button', 'eva:device-ok', 'main:enter',
      'ophelia:play-hidden', 'lily:play-last-record', 'main:alone-wrong-tr', 'main:project-wrong:alex', 'main:project-wrong:noah', 'client:sync',
      'main:wrong', 'eva:wrong', 'main:input-closed', 'eva:input-closed', 'lily:not-turn', 'alex:not-turn',
    ]) expect(client.has(t), t).toBe(true);
    expect(client.has('lily:security-ok'), 'lily:security-ok는 서버 별칭으로만 남는다').toBe(false);
    expect(client.has('lily:input-closed') || client.has('main:not-turn'), '없는 방별 트리거').toBe(false);
  });

  it('음성 문서의 줄 id는 서버 줄 표(voiceMap·paraGroups·everyLine)와 같다', () => {
    const docsInRoom = (room: string) => CLIENT_STAGES[room as Room].flatMap((st) => docsOf(roomContent(room as Room, st)));
    /** 그 방 문서(또는 그 문서의 구역)에 이 id들이 모두 있는가. */
    const hasAll = (room: string, docId: string, ids: string[]) =>
      docsInRoom(room).some((d) => d.id === docId && ids.every((id) => paragraphIds(d).includes(id) || (d.sections ?? []).some((x) => x.pages?.some((pg) => pg.paragraphs.some((p) => p.id === id)))));
    // 대사 줄 → 문단 묶음 표: 이름 → [접두어, 문단 수]
    const tables = new Map<string, { prefix: string; count: number }>();
    for (const [, name, prefix, groups] of all(/const (\w+) = voiceMap\('[\w.-]+', '(\w+)', \[([\d, ]+)\]\);/g)) tables.set(name, { prefix, count: groups.split(',').length });
    for (const [, name, prefix, groups] of all(/const (\w+) = \{ \.\.\.paraGroups\('(\w+)', \[([\d, ]+)\]\)/g)) tables.set(name, { prefix, count: groups.split(',').length });
    expect(Object.fromEntries([...tables].map(([k, v]) => [v.prefix, v.count]))).toEqual({ c1: 19, c2: 18, em: 9, nh: 9, lr: 5, n2: 5 });
    // PLAY·READ가 그 표를 쓰는 방·문서에 문단이 모두 있다.
    const uses = all(/(?:PLAY|READ)\('[\w.-]+', '(\w+)', '([\w-]+)', (\w+)[,)]/g).filter((m) => tables.has(m[3]));
    expect(uses.length).toBeGreaterThanOrEqual(6);
    for (const [, room, docId, name] of uses) {
      const { prefix, count } = tables.get(name)!;
      // c1-6(Ω의 정적)은 화면에서 뺐다 — 서버는 그 정적 동안 c1-5 강조에 머문다(COMM1_LINES 덮어쓰기).
      const ids = Array.from({ length: count }, (_, i) => `${prefix}-${i + 1}`).filter((id) => id !== 'c1-6');
      expect(hasAll(room, docId, ids), `${room}/${docId} ${prefix}-1..${count}`).toBe(true);
    }
    // 일대일 줄 표(everyLine)는 노아 메모만 남는다.
    const plays = all(/PLAY\('[\w.-]+', '(\w+)', '([\w-]+)', everyLine\('(\w+)', (\d+)\)[,)]/g);
    expect(plays.map((m) => m[3])).toEqual(['nm', 'nm']);
    for (const [, room, docId, prefix, n] of plays) expect(hasAll(room, docId, Array.from({ length: Number(n) }, (_, i) => `${prefix}-${i + 1}`)), `${room}/${docId}`).toBe(true);
    // 재생 트리거가 있는 PLAY는 그 트리거를 가진 문서(또는 그 문서의 구역)와 id가 같다
    const triggered = all(/\{ trigger: '([\w:-]+)' \}, PLAY\('[\w.-]+', '\w+', '([\w-]+)'/g);
    expect(triggered.map((m) => m[1])).toEqual(expect.arrayContaining(['ophelia:play-hidden', 'lily:play-last-record']));
    for (const [, trigger, docId] of triggered) {
      const d = ROOMS.flatMap((r) => CLIENT_STAGES[r].flatMap((st) => docsOf(roomContent(r, st))))
        .find((x) => x.playTrigger === trigger || x.sections?.some((sec) => sec.playTrigger === trigger));
      expect(d?.id, trigger).toBe(docId);
    }
  });

  it('read-highlight 문단·낭독 표·vea-open 파일·doc-reveal 구역/줄이 그 방 내용에 있다', () => {
    const docsInRoom = (room: string) => CLIENT_STAGES[room as Room].flatMap((st) => docsOf(roomContent(room as Room, st)));
    const allIds = (d: DocItem) => [...paragraphIds(d), ...(d.sections ?? []).flatMap((x) => x.pages?.flatMap((pg) => pg.paragraphs.map((p) => p.id)) ?? [])];
    const highlights = all(/HIGHLIGHT\('(\w+)', '([\w-]+)', '([\w-]+)'\)/g);
    expect(highlights.map((m) => `${m[1]}/${m[2]}#${m[3]}`)).toContain('eva/transmit#er-1');
    for (const [, room, docId, para] of highlights) {
      expect(docsInRoom(room).some((d) => d.id === docId && allIds(d).includes(para)), `${room}/${docId}#${para}`).toBe(true);
    }
    // 비아가 짚으며 읽는 낭독 표(READ의 { 줄: 문단 id }): 오펠리아 공동 연구, 에바 ‘뇌파 장치’.
    const readTables = new Map(all(/const (\w+_READ) = \{([^}]*)\};/g).map((m) => [m[1], [...m[2].matchAll(/'([\w-]+)'/g)].map((x) => x[1])]));
    const readUses = all(/READ\('[\w.-]+', '(\w+)', '([\w-]+)', (\w+_READ)[,)]/g);
    expect(readUses.map((m) => m[3])).toEqual(expect.arrayContaining(['OPHELIA2_READ', 'EVA2_READ']));
    for (const [, room, docId, name] of readUses) {
      for (const para of readTables.get(name) ?? []) expect(docsInRoom(room).some((d) => d.id === docId && allIds(d).includes(para)), `${name}: ${room}/${docId}#${para}`).toBe(true);
    }
    // vea-open: 2부에 창이 닫히면 비아가 다시 연다 — 잠금·입력칸이 있는 문서(보안 파일 암호창·‘뇌파 장치’ 코드)도 연다.
    const veaOpens = all(/VEA_OPEN\('(\w+)', '([\w-]+)'\)/g);
    expect(veaOpens.map((m) => `${m[1]}/${m[2]}`)).toEqual(expect.arrayContaining(['main/security', 'eva/transmit', 'alex/comm', 'ophelia/report', 'noah/cube']));
    for (const [, room, docId] of veaOpens) {
      const target = (d: DocItem) => d.id === docId && (d.kind !== 'exec' || Boolean(d.lock));
      expect(docsInRoom(room).some(target), `vea-open ${room}/${docId}`).toBe(true);
    }
    // doc-reveal 구역: 'input'은 구역이 아니라 보고서 입력칸이 있는 장(입력칸이 있는 문서여야 한다).
    for (const [, room, docId, section] of all(/REVEAL\('(\w+)', \{ doc: '([\w-]+)', section: '([\w-]+)' \}\)/g)) {
      if (section === 'input') expect(docsInRoom(room).some((d) => d.id === docId && Boolean(d.input)), `reveal ${room}/${docId}/input`).toBe(true);
      else expect(docsInRoom(room).some((d) => d.id === docId && d.sections?.some((s) => s.id === section && !s.locked)), `reveal ${room}/${docId}/${section}`).toBe(true);
    }
    // doc-reveal 줄(paragraph): 통신 기록의 말소 줄 = 2부 잠금 줄.
    const lineReveals = all(/REVEAL\('(\w+)', \{ doc: '([\w-]+)', paragraph: '([\w-]+)' \}\)/g);
    expect(lineReveals.length).toBeGreaterThan(0);
    for (const [, room, docId, para] of lineReveals) {
      expect(docsInRoom(room).some((d) => d.id === docId && d.restoreLock?.paragraph === para), `reveal ${room}/${docId}#${para}`).toBe(true);
    }
    // 방치 하이라이트 대상(EXPECT)이 그 방의 바탕화면 파일이거나 'input'·'button'이다.
    for (const [, room, target] of all(/EXPECT\('(\w+)', '([\w-]+)'/g)) {
      if (target === 'input' || target === 'button') continue;
      expect(docsInRoom(room).some((d) => d.id === target), `attention ${room}/${target}`).toBe(true);
    }
  });
});
