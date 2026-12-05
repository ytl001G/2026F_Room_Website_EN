#!/usr/bin/env node
// 프로덕션 세션 기록 → CSV (읽기 전용 — rk session list·logs·summary만 부른다. 진행 중인 세션도 건드리지 않는다).
// 사용: node tools/session-stats/export.mjs [--since "2026-11-16 12:41"] [--until "…"] [--min-minutes 60] [--session <id>]… [--out <폴더>] [--refresh]
//   --since·--until  세션 시작 시각 범위(한국 시각).  --min-minutes  실제 진행 시간 하한(기본 60) — 아래 activeMs.
//   --session        범위·하한과 상관없이 이 세션만(앞 8자도 된다).  --refresh  끝난 세션의 원본 기록도 다시 받는다.
// 끝난 세션의 원본 기록은 raw/<세션>.json.gz에 두고 다시 받지 않는다. CSV는 조건에 맞는 세션 전부로 매번 통째로 다시 쓴다.
// 산출물과 열 설명은 README.md. 문제·힌트 코드·기기 이름은 `author.mjs --export`(서버 접속 없음)에서 읽는다.
import { execFileSync } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const argv = process.argv.slice(2);
const opt = (name, fallback) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : fallback);
const die = (msg) => { console.error(msg); process.exit(2); };

// ── 시간
const KST = 9 * 3600e3;
const kst = (t) => (t == null ? '' : new Date(t + KST).toISOString().slice(0, 19).replace('T', ' '));
const parseKst = (s) => { const t = Date.parse(`${s.trim().replace(' ', 'T')}+09:00`); if (Number.isNaN(t)) die(`시각을 읽을 수 없다: ${s} (예: "2026-11-16 12:41")`); return t; };
const sec = (ms) => (ms == null ? '' : Math.round(ms / 1000));
const min1 = (ms) => (ms == null ? '' : Math.round(ms / 6000) / 10);
const minSec = (ms) => { if (ms == null) return ''; if (ms < 0) return `-${minSec(-ms)}`; const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}분 ${String(s % 60).padStart(2, '0')}초`; }; // "12:34"는 엑셀이 시각으로 바꾼다

const SINCE = opt('--since') ? parseKst(opt('--since')) : -Infinity;
const UNTIL = opt('--until') ? parseKst(opt('--until')) : Infinity;
const MIN_MS = Number(opt('--min-minutes', '60')) * 60000;
const ONLY = argv.flatMap((a, i) => (a === '--session' ? [argv[i + 1]] : []));
const OUT = resolve(opt('--out', join(HERE, 'csv')));
const RAW = join(HERE, 'raw');
const REFRESH = argv.includes('--refresh');

// ── rk (rk --json 출력은 파이프로 받으면 64KB쯤에서 잘린다 — 파일로 받아 읽는다. 서버가 가끔 502를 내므로 몇 번 다시 한다)
const TMP = join(tmpdir(), `session-stats-${process.pid}.json`);
const rk = (...args) => {
  for (let attempt = 1; ; attempt++) {
    const fd = openSync(TMP, 'w');
    try {
      execFileSync('rk', ['--json', ...args], { cwd: ROOT, stdio: ['ignore', fd, 'pipe'], shell: process.platform === 'win32' });
      return JSON.parse(readFileSync(TMP, 'utf8'));
    } catch (err) {
      if (attempt >= 3) throw new Error(`rk ${args.join(' ')} 실패: ${String(err.stderr ?? err.message).trim().slice(0, 300)}`);
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 3000);
    } finally { closeSync(fd); }
  }
};
const fetchLogs = (s) => {
  const file = join(RAW, `${s.id}.json.gz`);
  if (s.state === 'ended' && !REFRESH && existsSync(file)) return JSON.parse(gunzipSync(readFileSync(file)).toString('utf8'));
  const logs = [];
  for (let after = null, n = 500; n === 500; ) {
    const j = rk('session', 'logs', s.id, '--limit', '500', ...(after ? ['--after', String(after)] : []));
    logs.push(...j.logs); n = j.logs.length; after = j.nextAfterId;
    if (!after) break;
  }
  if (s.state === 'ended') { mkdirSync(RAW, { recursive: true }); writeFileSync(file, gzipSync(JSON.stringify(logs))); }
  return logs;
};

// ── 서버 정의(로컬): 기기 이름 → 키, 힌트 카드, 이벤트 이름 → 키, 체크포인트 라벨
const DEF = JSON.parse(execFileSync(process.execPath, [join(ROOT, 'tools/roomkit/author.mjs'), '--export'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 }));
const DEVICE_KEY = Object.fromEntries(DEF.assets.filter((a) => a.kind === 'device').map((a) => [a.name, a.key]));
const DEVICE_NAME = Object.fromEntries(Object.entries(DEVICE_KEY).map(([name, key]) => [key, name]));
const EVENT_KEY = Object.fromEntries(DEF.events.map((e) => [e.name, e.key]));
// 힌트 카드: 별칭 코드(D·O 혼동)는 같은 카드로 묶는다. puzzle은 문제 번호('00'~'16'), 스토리카드는 'prologue'·'13.5'.
const CARDS = [];
for (const a of DEF.assets.filter((x) => x.kind === 'hint')) {
  const id = a.key.replace(/\.alias-.*$/, ''), p = a.data.params ?? {};
  let card = CARDS.find((c) => c.id === id);
  if (!card) CARDS.push(card = { id, codes: [], puzzle: p.puzzle ?? p.card ?? '', type: p.type ?? '', title: p.title ?? a.name, steps: a.data.steps.length });
  card.codes.push(String(a.code).toUpperCase());
}
const cardOf = (code) => CARDS.find((c) => c.codes.includes(String(code).toUpperCase()));
const CK_LABEL = Object.fromEntries([...readFileSync(join(ROOT, 'tools/roomkit/author.mjs'), 'utf8').matchAll(/ck\('([^']+)', '([^']+)', '(?:prologue|part1|transition|part2|ending)'/g)].map((m) => [m[1], m[2]]));

// 서버에 올라간 이벤트 이름이 로컬 정의와 다를 수 있어(정의를 고친 뒤 아직 적용 전) 이름 모양으로도 본다.
const isGameStart = (name) => EVENT_KEY[name] === 'ev.game.start' || /^방탈출 시작/.test(name);
const isSkip = (name) => /^(skip\.|reset\.all$)/.test(EVENT_KEY[name] ?? '') || /^(건너뛰기|시점|엔딩 보기|전체 리셋)/.test(name);
const ENDING = { 'end-planet': 'planet', 'end-escape': 'escape', 'time-up': 'time-up' };
const ROOMS = ['alex', 'ophelia', 'noah', 'eva', 'lily'];
const partOf = (step) => (step.startsWith('prologue') ? '프롤로그' : /^p1e?-/.test(step) ? '1부' : step.startsWith('tr-') ? '전환부' : step === 'p2-confession' || step.startsWith('end-') ? '엔딩' : step.startsWith('p2-') ? '2부' : step);
// 그 체크포인트 동안의 목표 방: 힌트폰 지도(phone.quest.room)를 따른다. 노아 추가 잠금 구간(지도 잠김)은 오펠리아 방에서 최적해를 찾는 때라 따로 둔다.
const roomOf = (a) => {
  const part = partOf(a.step);
  if (part === '1부') return a.locked ? 'ophelia-hidden' : a.step === 'p1-lily' ? 'main' : a.room || 'main';
  return part === '2부' ? a.room || 'main' : 'main';
};
const ROOM_LABEL = { 'ophelia-hidden': '오펠리아 방 — 노아의 숨겨진 기록(추가 잠금 구간)', main: '메인 컴퓨터' };
const roomDevices = (part, room) => (room === 'ophelia-hidden' ? ['ophelia'] : part === '2부' && room === 'lily' ? ['lily', 'main'] : [room]);

// 문제표: solve = 정답 트리거(먼저 본다) · ck = 그 문제가 풀린 체크포인트(트리거가 없으면 — 운영자 건너뛰기). 시작은 풀기 직전의 체크포인트 도착 시각(from이 있으면 그 체크포인트).
const PUZZLES = [
  { no: '00', dev: 'main', solve: /^main:name:/, ck: ['p1-safemode'], from: 'clock' },
  { no: '01', dev: 'main', solve: /^main:verify-failed:/, ck: ['p1-safemode'], from: /^main:name:/, note: '못 푸는 문제(시간 초과로 넘어간다)' },
  { no: '02', dev: 'alex', solve: /^alex:approved$/, ck: ['p1-alex-approved'] },
  { no: '-', dev: 'ophelia', title: '오펠리아 승인 코드(번호 없는 단계)', solve: /^ophelia:approved$/, ck: ['p1-ophelia-approved'] },
  { no: '03', dev: 'ophelia', solve: /^ophelia:private-opened(-early)?$/, ck: ['p1-ophelia-private'] },
  { no: '04', dev: 'noah', solve: /^noah:approved(-early)?$/, ck: ['p1-noah-approved', 'p1e-noah-approved'] },
  { no: '05', dev: 'ophelia', solve: /^ophelia:hidden-(opened|early|early-2|late|late-2)$/, ck: ['p1-hidden-opened', 'p1e-public-hidden'] },
  { no: '06', dev: 'eva', solve: /^eva:approved$/, ck: ['p1-eva-approved'] },
  { no: '07', dev: 'lily', solve: /^lily:approved$/, ck: ['p1-lily-approved'] },
  { no: '08', dev: 'main', solve: /^main:name2-ok$/, ck: ['tr-alone'] },
  { no: '09', dev: 'main', solve: /^main:alone-ok$/, ck: ['tr-lever'] },
  { no: '10', dev: 'alex', solve: /^alex:comm2-opened$/, ck: ['p2-alex-opened'] },
  { no: '11', dev: 'ophelia', solve: /^ophelia:joint-opened$/, ck: ['p2-ophelia-opened'] },
  { no: '12', dev: 'noah', solve: /^noah:record2-opened$/, ck: ['p2-noah-opened'] },
  { no: '13', dev: 'eva', solve: /^eva:device-ok$/, ck: ['p2-eva-transmit'] },
  { no: '14', dev: 'main', solve: /^main:security-ok$/, ck: ['p2-security'] },
  { no: '15', dev: 'main', solve: /^main:love-complete$/, ck: ['end-love-ready'], from: 'p2-confession' },
  { no: '16', dev: 'lever', ck: ['end-planet', 'end-escape'], from: 'end-lever', lever: true },
];
const UI = { file_opens: /^ui:sfx-buttonpress$/, page_turns: /^ui:sfx-pageflip\d$/, keystrokes: /^ui:sfx-keyboard\d$/, backspaces: /^ui:sfx-backspace$/, chain_shakes: /^ui:sfx-chain$/ };
// 진행 시간을 잴 때 플레이어 조작으로 치지 않는 기기 신호(접속 동기화·운영자 창·레버 꽂힘)
const NOT_PLAY = /^(client:sync|op:|phone:hint-data$|lever:(attached|detached)$)/;
const IDLE_GAP = 5 * 60000;

function parse(logs) {
  const devName = {};
  for (const l of logs) {
    if (!l.data?.deviceId) continue;
    const m = /^Device "(.+)" (?:online|offline)$/.exec(l.message);
    if (m) devName[l.data.deviceId] = m[1]; else if (l.data.deviceName) devName[l.data.deviceId] = l.data.deviceName;
  }
  const key = (name) => DEVICE_KEY[name] ?? name ?? '';
  return logs.map((l) => {
    const msg = String(l.message), p = l.data?.params ?? {};
    const e = { id: l.id, t: Date.parse(l.at), kind: l.kind, level: l.level, msg, dev: l.data?.deviceName ? key(l.data.deviceName) : '', failed: / failed: /.test(msg) };
    let m;
    if ((m = /^Trigger "(.*)" from (device|eval|admin)(?: ([0-9a-f-]{36}))?(.*)$/.exec(msg))) Object.assign(e, { type: 'trigger', name: m[1], src: m[2], dev: m[3] ? key(devName[m[3]] ?? m[3]) : '', ignored: m[4].trim() !== '' });
    else if ((m = /^Event "(.*)" triggered manually(.*)$/.exec(msg))) Object.assign(e, { type: 'manual', name: m[1], force: /force/.test(m[2]) });
    else if ((m = /^Event "(.*)" started$/.exec(msg))) Object.assign(e, { type: 'event', name: m[1] });
    else if ((m = /^State "([^"]+)"/.exec(msg))) Object.assign(e, { type: 'state', name: m[1], payload: p.payload ?? {}, replay: /\(state replay\)$/.test(msg) });
    else if ((m = /^Message "([^"]+)"/.exec(msg))) Object.assign(e, { type: 'message', name: m[1], payload: p.payload ?? {} });
    else if (/^Play dialogue "/.test(msg)) Object.assign(e, { type: 'dialogue', name: p.assetName ?? '', role: p.role ?? '', lines: p.lines ?? '' });
    else if ((m = /^Device "(.+)" (online|offline)$/.exec(msg))) Object.assign(e, { type: 'device', name: m[2], dev: key(m[1]) });
    else if ((m = /^Phase switched to "(.+)"/.exec(msg))) Object.assign(e, { type: 'phase', name: m[1] });
    else if ((m = /^Operator notification: (.*)$/.exec(msg))) Object.assign(e, { type: 'notice', name: m[1] });
    else if (/^Navigate to website .*\(website replay\)/.test(msg)) e.type = 'reload';
    else if (l.kind === 'session' || l.kind === 'timer') Object.assign(e, { type: l.kind, name: msg });
    return e;
  });
}

function analyze(s, logs, summary) {
  const session = s.id.slice(0, 8);
  const ev = parse(logs);
  const lastT = ev.at(-1)?.t ?? Date.parse(s.startedAt);
  const startedAt = s.startedAt ? Date.parse(s.startedAt) : ev[0]?.t;
  const endedAt = s.endedAt ? Date.parse(s.endedAt) : null;

  // 실제 진행 시간: 플레이어 조작(기기 트리거) 사이 간격을 5분까지만 쳐서 더한다 — 켜 둔 채 방치한 세션을 거른다.
  const plays = ev.filter((e) => e.type === 'trigger' && e.src === 'device' && !e.ignored && !NOT_PLAY.test(e.name) && e.dev !== 'operator');
  const activeMs = plays.reduce((sum, e, i) => sum + (i ? Math.min(e.t - plays[i - 1].t, IDLE_GAP) : 0), 0);

  // 세션 일시정지 구간(타이머만 멈춘 것은 아니다)
  const pauses = [];
  for (let i = 0, p0 = null; i <= ev.length; i++) {
    const e = ev[i];
    if (e?.msg === 'Session paused') p0 ??= e.t;
    else if (p0 != null && (!e || e.msg === 'Session resumed')) { pauses.push([p0, e?.t ?? lastT]); p0 = null; }
  }
  const pausedIn = (a, b) => pauses.reduce((n, [x, y]) => n + Math.max(0, Math.min(b, y) - Math.max(a, x)), 0);
  const net = (a, b) => (a == null || b == null ? null : b - a - pausedIn(a, b));

  // 체크포인트 도착: 힌트폰 안내 상태(phone.quest.step)가 바뀔 때. 건너뛰기 직후(일시정지를 뺀 5초 안)면 운영자 건너뛰기로 본다.
  const manual = ev.filter((e) => e.type === 'manual');
  const skips = manual.filter((e) => isSkip(e.name));
  const arrivals = [];
  for (const e of ev) {
    const p = e.payload;
    if (e.type !== 'state' || e.name !== 'phone.quest' || e.replay || !p.step || p.step === arrivals.at(-1)?.step) continue;
    arrivals.push({ step: p.step, t: e.t, room: p.room ?? '', title: p.title ?? '', locked: p.locked === true || p.locked === 'true', via: skips.some((k) => k.t <= e.t && net(k.t, e.t) < 5000) ? 'operator-skip' : '' });
  }
  const stepAt = (t) => { let step = ''; for (const a of arrivals) { if (a.t > t) break; step = a.step; } return step; };

  // 한 세션에서 전체 리셋으로 다시 시작했으면 체크포인트를 가장 많이 지난 회차만 본다.
  const heads = arrivals.flatMap((a, i) => (i === 0 || a.step === 'prologue-start' ? [i] : []));
  const runs = heads.map((from, i) => ({ list: arrivals.slice(from, heads[i + 1] ?? arrivals.length), next: arrivals[heads[i + 1]]?.t }));
  const main = runs.reduce((best, r) => (r.list.length > best.list.length ? r : best), runs[0] ?? { list: [] });
  const W0 = main.list[0]?.t ?? ev[0]?.t ?? startedAt, W1 = main.next ?? lastT;
  const inRun = (e) => e.t >= W0 && e.t <= W1;
  const trig = ev.filter((e) => e.type === 'trigger' && !e.ignored && inRun(e));
  const firstTrig = (re, from = W0, to = W1) => trig.find((e) => e.t >= from && e.t <= to && re.test(e.name))?.t;
  const count = (re, a, b, devs) => trig.filter((e) => e.t >= a && e.t < b && re.test(e.name) && (!devs || devs.includes(e.dev))).length;

  const clockStart = manual.find((e) => isGameStart(e.name) && inRun(e))?.t ?? firstTrig(/^main:wake$/) ?? W0;
  const elapsed = (t) => (t == null ? '' : Math.round((t - clockStart) / 1000));

  // 엔딩: 첫 엔딩과 마지막 엔딩(탈출 뒤 「다시 시도」로 행성). 엔딩 뒤 운영자가 건너뛰기로 다시 본 엔딩은 치지 않는다.
  const ends = main.list.filter((a) => ENDING[a.step]);
  let finalEnd = ends[0];
  for (const a of ends.slice(1)) { if (skips.some((k) => k.t > finalEnd.t && k.t <= a.t)) break; finalEnd = a; }
  const G1 = finalEnd?.t ?? W1; // 게임 창 [W0, G1] — 횟수는 이 안에서만 센다
  const run = main.list.filter((a) => a.t <= G1);
  const segs = run.map((a, i) => ({ ...a, end: run[i + 1]?.t ?? null }));
  const first = (...steps) => run.find((a) => steps.includes(a.step));
  const inGame = (t) => t >= W0 && t <= G1;
  const skipsIn = (a, b) => skips.filter((k) => k.t >= a && k.t <= b).length;
  const uiCounts = (a, b, devs) => Object.fromEntries(Object.entries(UI).map(([k, re]) => [k, count(re, a, b, devs)]));
  const sumOver = (list, fn) => list.reduce((acc, g) => { const v = fn(g); for (const k in v) acc[k] = (acc[k] ?? 0) + v[k]; return acc; }, {});

  // 힌트폰: 카드를 처음 연 시각(hint.seen의 codes가 늘 때), 힌트 단계·정답, 없는 코드
  const codeAt = new Map();
  for (const e of ev) if (e.type === 'message' && e.name === 'hint.seen' && inRun(e)) for (const c of String(e.payload.codes ?? '').split(',')) if (c && !codeAt.has(c)) codeAt.set(c, e.t);
  const cards = new Map(); // 카드 id → { card, entered, used, step, answer }
  const cardUse = (code) => { const card = cardOf(code) ?? { id: `?${code}`, codes: [code], puzzle: '', type: 'unknown', title: '', steps: '' }; return cards.get(card.id) ?? cards.set(card.id, { card }).get(card.id); };
  for (const [code, t] of codeAt) { const u = cardUse(code); if (u.entered == null || t < u.entered) u.entered = t; }
  const wrongCodes = new Map();
  for (const e of trig) {
    const m = /^phone:hint-(used|step|answer|wrong):(.*)$/.exec(e.name);
    if (!m) continue;
    if (m[1] === 'wrong') { const w = wrongCodes.get(m[2]) ?? wrongCodes.set(m[2], { first: e.t, n: 0 }).get(m[2]); w.n++; continue; }
    const [code, n] = m[2].split(':'), u = cardUse(code);
    if (m[1] === 'answer') u.answer ??= e.t;
    else { u.used ??= e.t; u.step = Math.max(u.step ?? 1, Number(n ?? 1)); }
  }
  const useOf = (no) => [...cards.values()].find((u) => u.card.puzzle === no && no !== '');
  const yn = (v) => (v == null ? '' : v ? 'Y' : 'N');

  // ── puzzles.csv
  const puzzles = [];
  const leverPick = (from) => trig.find((e) => e.t >= from && e.dev === 'lever' && /^lever:(up|down)$/.test(e.name));
  for (const P of PUZZLES) {
    const card = CARDS.find((c) => c.puzzle === P.no), u = useOf(P.no);
    const arrive = first(...P.ck);
    const fromCk = typeof P.from === 'string' && P.from !== 'clock' ? first(P.from) : null;
    const tTrig = P.lever ? (fromCk ? leverPick(fromCk.t)?.t : undefined) : P.solve ? firstTrig(P.solve, W0, arrive?.t ?? G1) : undefined;
    const solved = tTrig ?? arrive?.t ?? null;
    let start = null;
    if (solved != null) {
      if (P.from === 'clock') start = clockStart;
      else if (P.from instanceof RegExp) start = firstTrig(P.from, W0, solved);
      else start = fromCk?.t ?? run.filter((a) => a.t < solved).at(-1)?.t;
      if (start == null || start > solved) start = run.filter((a) => a.t < solved).at(-1)?.t ?? null;
    }
    puzzles.push({
      session, no: P.no, title: P.title ?? card?.title ?? '', codes: card?.codes.join('/') ?? '', device: P.dev,
      started_kst: kst(start), solved_kst: kst(solved), seconds: sec(net(start, solved)), time: minSec(net(start, solved)), solved_elapsed_s: elapsed(solved),
      via: solved == null ? 'unsolved' : tTrig != null ? 'player' : arrive.via || 'checkpoint',
      wrong: start == null ? '' : count(new RegExp(`^${P.dev}:wrong$`), start, solved),
      card_entered_kst: kst(u?.entered), card_before_solve: u?.entered == null || solved == null ? '' : yn(u.entered <= solved),
      hint_used_kst: kst(u?.used), hint_before_solve: u?.used == null || solved == null ? '' : yn(u.used <= solved),
      hint_max_step: u?.used == null ? '' : u.step, hint_steps_total: card?.steps ?? '', answer_viewed_kst: kst(u?.answer),
      result: P.lever && solved != null ? (tTrig != null ? leverPick(fromCk.t).name.replace('lever:', '레버 ') + ' → ' : '') + (ENDING[arrive?.step] ?? '') : '',
      paused_s: start == null ? '' : sec(pausedIn(start, solved)), operator_skips: start == null ? '' : skipsIn(start, solved), note: P.note ?? '',
    });
  }
  const bonus = CARDS.find((c) => c.type === 'bonus-lock'), bonusUse = bonus && cards.get(bonus.id);
  const bonusTries = count(/^phone:bonus-submit$/, W0, W1 + 1);
  const bonusSolved = ev.find((e) => e.type === 'notice' && /^보너스 성공/.test(e.name) && inRun(e))?.t ?? null;
  if (bonusUse || bonusTries) {
    const start = bonusUse?.entered ?? firstTrig(/^phone:bonus-submit$/);
    puzzles.push({ session, no: bonus?.puzzle ?? '13.5', title: `${bonus?.title ?? '보너스'}(보너스 패턴)`, codes: bonus?.codes.join('/') ?? '', device: 'hintphone', started_kst: kst(start), solved_kst: kst(bonusSolved), seconds: sec(net(start, bonusSolved)), time: minSec(net(start, bonusSolved)), solved_elapsed_s: elapsed(bonusSolved), via: bonusSolved == null ? 'unsolved' : 'player', card_entered_kst: kst(bonusUse?.entered), result: `제출 ${bonusTries}회`, note: '시작 = 보너스 카드를 연 때. 엔딩 뒤에 풀어도 센다' });
  }
  const solvedAt = (no) => { const p = puzzles.find((x) => x.no === no); return p?.solved_kst ? Date.parse(`${p.solved_kst.replace(' ', 'T')}+09:00`) : null; };

  // ── hints.csv
  const hints = [...cards.values()].map((u) => {
    const solved = solvedAt(u.card.puzzle);
    return { session, puzzle: u.card.puzzle, codes: u.card.codes.join('/'), title: u.card.title, type: u.card.type, entered_kst: kst(u.entered), entered_elapsed_s: elapsed(u.entered), entered_at_checkpoint: u.entered == null ? '' : stepAt(u.entered), entered_before_solve: u.entered == null || solved == null ? '' : yn(u.entered <= solved + 1000), hint_used_kst: kst(u.used), hint_used_before_solve: u.used == null || solved == null ? '' : yn(u.used <= solved + 1000), hint_max_step: u.used == null ? '' : u.step, hint_steps_total: u.card.steps, answer_viewed_kst: kst(u.answer), count: '' };
  }).sort((a, b) => a.entered_kst.localeCompare(b.entered_kst));
  for (const [code, w] of wrongCodes) hints.push({ session, codes: code, type: 'wrong-code', entered_kst: kst(w.first), entered_elapsed_s: elapsed(w.first), entered_at_checkpoint: stepAt(w.first), count: w.n });

  // ── checkpoints.csv
  const usedIn = (a, b) => trig.filter((e) => e.t >= a && e.t < b && /^phone:hint-used:/.test(e.name)).map((e) => e.name.split(':')[2]);
  const wrongIn = (a, b) => { const by = {}; for (const e of trig) if (e.t >= a && e.t < b && /^\w+:wrong$/.test(e.name)) by[e.dev] = (by[e.dev] ?? 0) + 1; return by; };
  const pairs = (o) => Object.entries(o).map(([k, v]) => `${k}:${v}`).join(' ');
  const checkpoints = segs.map((g, i) => {
    const b = g.end ?? g.t, wrong = wrongIn(g.t, b), ui = uiCounts(g.t, b);
    return { session, seq: i + 1, step: g.step, label: CK_LABEL[g.step] ?? '', part: partOf(g.step), room: roomOf(g), phone_title: g.title, arrived_kst: kst(g.t), elapsed_s: elapsed(g.t), elapsed: minSec(g.t - clockStart), via: g.via, seconds: sec(net(g.t, g.end)), time: minSec(net(g.t, g.end)), paused_s: g.end == null ? '' : sec(pausedIn(g.t, g.end)), wrong: Object.values(wrong).reduce((x, y) => x + y, 0), wrong_by_device: pairs(wrong), hints_used: usedIn(g.t, b).join(' '), ...ui };
  });

  // ── rooms.csv: 체크포인트 구간을 (부, 목표 방)으로 묶는다. 아직 끝나지 않은 마지막 구간은 뺀다.
  const groups = [];
  for (const g of segs) {
    if (g.end == null) continue;
    const part = partOf(g.step), room = roomOf(g);
    (groups.find((x) => x.part === part && x.room === room) ?? groups[groups.push({ part, room, segs: [] }) - 1]).segs.push(g);
  }
  const rooms = groups.map(({ part, room, segs: list }) => {
    const devs = roomDevices(part, room), a = list[0].t, b = list.at(-1).end;
    const firstIn = (re) => { for (const g of list) { const e = trig.find((x) => x.t >= g.t && x.t < g.end && re.test(x.name)); if (e) return e.t; } return null; };
    const approved = part === '1부' && ROOMS.includes(room) ? firstIn(new RegExp(`^${room}:approved`)) : null;
    const entered = part === '2부' ? firstIn(new RegExp(`^(${devs.join('|')}):enter$`)) : null;
    const total = list.reduce((n, g) => n + net(g.t, g.end), 0);
    const ui = sumOver(list, (g) => uiCounts(g.t, g.end, devs));
    const n = (re, d = devs) => list.reduce((x, g) => x + count(re, g.t, g.end, d), 0);
    return {
      session, part, room, room_label: ROOM_LABEL[room] ?? DEVICE_NAME[room] ?? room, steps: list.map((g) => g.step).join(' → '),
      started_kst: kst(a), cleared_kst: kst(b), seconds: sec(total), time: minSec(total),
      approved_kst: kst(approved), code_seconds: sec(net(approved == null ? null : a, approved)), read_seconds: sec(net(approved, approved == null ? null : b)),
      first_enter_kst: kst(entered), enter_seconds: sec(net(entered == null ? null : a, entered)),
      wrong: n(/^\w+:wrong$/), ...ui, touches_p1: n(/^\w+:touch$/), input_closed: n(/^\w+:input-closed$/), idle_highlights: list.reduce((x, g) => x + count(new RegExp(`^idle:(${devs.join('|')}):`), g.t, g.end), 0),
      hints_used: list.flatMap((g) => usedIn(g.t, g.end)).join(' '), cards_entered: [...cards.values()].filter((u) => u.entered != null && list.some((g) => u.entered >= g.t && u.entered < g.end)).map((u) => u.card.codes[0]).join(' '),
      paused_s: sec(list.reduce((x, g) => x + pausedIn(g.t, g.end), 0)), operator_skips: list.reduce((x, g) => x + skipsIn(g.t, g.end), 0),
    };
  });

  // ── devices.csv (게임 창 안). 끊김은 시계가 흐른 뒤부터 센다 — 시작 전 준비 때의 재접속은 뺀다.
  const devKeys = [...new Set([...Object.values(DEVICE_KEY), ...ev.map((e) => e.dev).filter(Boolean)])];
  const devices = devKeys.map((dev) => {
    const gaps = [];
    let off = null;
    for (const e of ev) {
      if (e.type !== 'device' || e.dev !== dev) continue;
      if (e.name === 'offline') off = e.t; else if (off != null) { if (off >= clockStart && off <= G1) gaps.push(e.t - off); off = null; }
    }
    if (off != null && off >= clockStart && off <= G1) gaps.push(Math.max(0, (endedAt ?? lastT) - off));
    const mine = trig.filter((e) => e.dev === dev && e.src === 'device' && inGame(e.t));
    return { session, device: dev, device_name: DEVICE_NAME[dev] ?? dev, triggers: mine.length, wrong: mine.filter((e) => /^\w+:wrong$/.test(e.name)).length, ...uiCounts(W0, G1 + 1, [dev]), offline_count: gaps.length, offline_seconds: sec(gaps.reduce((x, y) => x + y, 0)), longest_offline_s: sec(gaps.length ? Math.max(...gaps) : 0), reloads: ev.filter((e) => e.type === 'reload' && e.dev === dev && e.t >= clockStart && e.t <= G1).length, failed_commands: ev.filter((e) => e.failed && e.dev === dev && e.t >= clockStart && e.t <= G1).length };
  }).filter((d) => d.triggers || d.offline_count || d.failed_commands || DEVICE_NAME[d.device]);

  // ── documents.csv: 음성 문서 재생(audio.viz 켜짐→꺼짐), 서버가 연 문서(fx vea-open·doc-reveal, 잠금 해제 뒤 autoOpen), 문서를 열었다는 기기 트리거
  const documents = [];
  const doc = (e, action, o) => documents.push({ session, at_kst: kst(e.t), elapsed_s: elapsed(e.t), checkpoint: stepAt(e.t), device: e.dev, action, doc: '', section: '', seconds: '', ...o });
  const playing = {};
  for (const e of ev) {
    if (!inRun(e)) continue;
    const p = e.payload ?? {};
    if (e.type === 'message' && e.name === 'audio.viz') {
      const k = `${e.dev}|${p.doc}|${p.section ?? ''}`, on = p.playing === true || p.playing === 'true';
      if (on) playing[k] = e; else if (playing[k]) { doc(playing[k], 'voice-play', { doc: p.doc, section: p.section ?? '', seconds: sec(e.t - playing[k].t) }); delete playing[k]; }
    } else if (e.type === 'message' && e.name === 'fx' && ['vea-open', 'doc-reveal'].includes(p.name) && p.params?.doc) doc(e, p.name, { doc: p.params.doc, section: p.params.section ?? p.params.paragraph ?? '' });
    else if (e.type === 'state' && e.name === 'home' && !e.replay && p.autoOpen && (p.autoOpen.doc || p.autoOpen.folder)) doc(e, 'auto-open', { doc: p.autoOpen.doc ?? `(폴더 ${p.autoOpen.folder})`, section: p.autoOpen.section ?? '' });
    else if (e.type === 'trigger' && e.src === 'device' && /(-opened(-early)?|:play-[\w-]+|-read|:hidden-(early|late)(-2)?|:hidden-done)$/.test(e.name)) doc(e, e.name);
  }
  for (const e of Object.values(playing)) doc(e, 'voice-play', { doc: e.payload.doc, section: e.payload.section ?? '' }); // 끝 신호가 없는 재생
  documents.sort((a, b) => a.at_kst.localeCompare(b.at_kst));

  // ── dialogues.csv · chat.csv · operator.csv · events.csv
  const dialogues = ev.filter((e) => e.type === 'dialogue' && inRun(e)).map((e) => ({ session, at_kst: kst(e.t), elapsed_s: elapsed(e.t), checkpoint: stepAt(e.t), dialogue: e.name, device: e.dev, role: e.role, lines: e.lines, failed: e.failed ? 'Y' : '' }));
  const chatLines = new Map();
  for (const e of ev) {
    if (e.type !== 'message' || e.name !== 'op.chat') continue;
    let log = []; try { log = JSON.parse(e.payload.log ?? '[]'); } catch { /* 깨진 기록은 건너뛴다 */ }
    for (const c of log) chatLines.set(`${c.at}|${c.from}|${c.text}`, c);
  }
  const chat = [...chatLines.values()].sort((a, b) => a.at - b.at).map((c) => ({ session, at_kst: kst(c.at), elapsed_s: elapsed(c.at), checkpoint: stepAt(c.at), from: c.from, text: c.text }));
  const operator = ev.flatMap((e) => {
    const row = (action, name, note = '') => [{ session, at_kst: kst(e.t), elapsed_s: elapsed(e.t), checkpoint: stepAt(e.t), action, name, note }];
    if (e.type === 'manual') return row(isSkip(e.name) ? 'skip' : isGameStart(e.name) ? 'game-start' : 'manual-event', e.name, e.force ? 'force' : '');
    if (e.type === 'trigger' && e.src === 'admin') return row('admin-trigger', e.name);
    if (e.type === 'session' && /paused|resumed/.test(e.msg)) return row(e.msg === 'Session paused' ? 'pause' : 'resume', e.msg);
    if (e.type === 'trigger' && e.name === 'op:reply' && !e.ignored) return row('chat-reply', e.name);
    return [];
  });
  const events = [];
  const arrivalAt = new Map(arrivals.map((a) => [a.t, a]));
  for (const e of ev) {
    let category = '', name = e.name ?? '', detail = '';
    if (e.type === 'trigger') { category = e.src === 'admin' ? 'operator' : e.src === 'eval' ? 'server-trigger' : e.name.startsWith('ui:sfx-') ? 'ui' : 'trigger'; detail = e.ignored ? 'ignored' : ''; }
    else if (e.type === 'manual') { category = 'operator'; detail = e.force ? 'manual force' : 'manual'; }
    else if (e.type === 'state' && e.name === 'phone.quest' && arrivalAt.get(e.t)?.step === e.payload.step && !e.replay) { const a = arrivalAt.get(e.t); arrivalAt.delete(e.t); category = 'checkpoint'; name = a.step; detail = [CK_LABEL[a.step], a.via].filter(Boolean).join(' · '); }
    else if (e.type === 'message' && e.name === 'audio.viz') { category = 'voice-doc'; name = `${e.payload.doc}${e.payload.section ? `/${e.payload.section}` : ''}`; detail = e.payload.playing === true || e.payload.playing === 'true' ? 'start' : 'end'; }
    else if (['phase', 'notice', 'session', 'timer', 'device'].includes(e.type)) category = e.type;
    else if (e.level !== 'info' && !/^No event listens/.test(e.msg)) { category = e.level; name = e.msg.slice(0, 200); }
    else continue;
    events.push({ session, log_id: e.id, at_kst: kst(e.t), elapsed_s: elapsed(e.t), in_game: inGame(e.t) ? 1 : 0, checkpoint: stepAt(e.t), category, name, device: e.dev, detail });
  }

  // ── sessions.csv
  const tSafe = first('p1-safemode')?.t, tTr = first('tr-project-id')?.t, tP2 = first('p2-start')?.t, tCl = first('p2-confession')?.t, tLever = first('end-lever')?.t;
  const lever1 = tLever == null ? null : leverPick(tLever);
  const retryAt = firstTrig(/^main:retry$/);
  const leverRetry = retryAt == null ? null : leverPick(retryAt);
  const stage = Math.max(0, ...ev.filter((e) => e.type === 'event' && tLever != null && e.t >= tLever && e.t <= (lever1?.t ?? G1)).map((e) => Number(/레버 대기 (\d)단계/.exec(e.name)?.[1] ?? /^ev\.lever\.stage-(\d)$/.exec(EVENT_KEY[e.name] ?? '')?.[1] ?? 0)));
  const wrongAll = wrongIn(W0, G1 + 1), ui = uiCounts(W0, G1 + 1);
  const used = [...cards.values()].filter((u) => u.used != null);
  const limit = summary?.timer?.timeLimitMs ?? null, remain = summary?.timer?.remainingMsAtEnd ?? (s.timerEndsAt ? null : s.timerRemainingMs ?? null); // 시계가 아직 흐르는 세션은 비운다
  const row = {
    session, session_id: s.id, date: kst(startedAt).slice(0, 10), state: s.state,
    started_kst: kst(startedAt), clock_start_kst: kst(clockStart), first_ending_kst: kst(ends[0]?.t), cleared_kst: kst(finalEnd?.t), ended_kst: kst(endedAt), last_log_kst: kst(lastT),
    wall_min: min1((endedAt ?? lastT) - startedAt), active_min: min1(activeMs), clear_min: min1(net(clockStart, finalEnd?.t)), clear_time: minSec(net(clockStart, finalEnd?.t)),
    time_limit_min: min1(limit), clock_remaining_min: min1(remain), clock_used_min: limit == null || remain == null ? '' : min1(limit - remain),
    ending_first: ENDING[ends[0]?.step] ?? '', ending_final: ENDING[finalEnd?.step] ?? '', retry: retryAt == null ? '' : 'Y', last_checkpoint: run.at(-1)?.step ?? '',
    prologue_s: sec(net(clockStart, tSafe)), part1_s: sec(net(tSafe, tTr)), transition_s: sec(net(tTr, tP2)), part2_s: sec(net(tP2, tCl)), ending_s: sec(net(tCl, finalEnd?.t)),
    lever_first: lever1?.name.replace('lever:', '') ?? '', lever_wait_s: sec(net(tLever, lever1?.t)), lever_wait_stage: stage, lever_retry_wait_s: sec(net(retryAt, leverRetry?.t)),
    p1_hidden_branch: trig.find((e) => /^ophelia:hidden-(opened|early|early-2|late|late-2)$/.test(e.name))?.name.replace('ophelia:hidden-', '') ?? '',
    vea_intro_choice: trig.find((e) => /^main:vea-(yes|no)$/.test(e.name))?.name.replace('main:vea-', '') ?? '', vea_again: count(/^main:vea-again$/, W0, G1),
    wrong_total: Object.values(wrongAll).reduce((x, y) => x + y, 0), wrong_by_device: pairs(wrongAll),
    cards_entered: [...cards.values()].filter((u) => u.entered != null).length, card_opens: count(/^phone:code-seen$/, W0, W1 + 1), hints_used: used.length, hints_used_codes: used.map((u) => `${u.card.codes[0]}(${u.answer != null ? '정답' : u.step})`).join(' '), hint_steps_opened: used.reduce((x, u) => x + u.step, 0), answers_viewed: [...cards.values()].filter((u) => u.answer != null).length, wrong_hint_codes: [...wrongCodes.values()].reduce((x, w) => x + w.n, 0),
    bonus_tries: bonusTries, bonus_solved_kst: kst(bonusSolved),
    ...ui, touches_p1: count(/^\w+:touch$/, W0, G1), input_closed: count(/^\w+:input-closed$/, W0, G1), idle_highlights: count(/^idle:/, W0, G1), quest_taps: count(/^phone:quest-tap$/, W0, G1), not_turn: count(/^(\w+:not-turn|approval:turn:)/, W0, G1),
    chat_player: chat.filter((c) => c.from === 'player').length, chat_operator: chat.filter((c) => c.from !== 'player').length,
    operator_actions: operator.filter((o) => !['game-start', 'chat-reply'].includes(o.action)).length, operator_skips: skips.filter(inRun).map((k) => `${kst(k.t).slice(11)} ${k.name}`).join(' | '), paused_s: sec(pausedIn(W0, G1)),
    device_offline: devices.filter((d) => d.device !== 'operator').reduce((x, d) => x + d.offline_count, 0), failed_commands: ev.filter((e) => e.failed && e.t >= clockStart && e.t <= G1).length, warns: logs.filter((l) => l.level === 'warn').length, errors: logs.filter((l) => l.level === 'error').length,
    runs_in_session: runs.length, logs: logs.length,
  };
  return { activeMs, row, tables: { checkpoints, puzzles, rooms, hints, devices, documents, dialogues, chat, operator, events } };
}

// ── 실행
const all = rk('session', 'list');
const now = Date.now();
const picked = (all.sessions ?? all).filter((s) => {
  if (ONLY.length) return ONLY.some((id) => s.id.startsWith(id));
  if (s.mode !== 'production' || !s.startedAt) return false;
  const t = Date.parse(s.startedAt);
  return t >= SINCE && t <= UNTIL && (s.endedAt ? Date.parse(s.endedAt) : now) - t >= MIN_MS; // 벽시계로도 하한에 못 미치면 기록을 받을 것도 없다
}).sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));

const tables = { sessions: [] };
for (const s of picked) {
  const logs = fetchLogs(s);
  let summary = null;
  try { summary = rk('session', 'summary', s.id); } catch { /* 요약이 없어도 나머지는 낸다 */ }
  const r = analyze(s, logs, summary);
  const line = `${s.id.slice(0, 8)} ${kst(Date.parse(s.startedAt))} ${s.state} · 기록 ${logs.length}줄 · 진행 ${min1(r.activeMs)}분`;
  if (!ONLY.length && r.activeMs < MIN_MS) { console.log(`제외 ${line} (하한 ${MIN_MS / 60000}분 미만)`); continue; }
  console.log(`포함 ${line} · ${r.row.ending_final || `진행 중(${r.row.last_checkpoint})`} · 클리어 ${r.row.clear_time || '-'}`);
  tables.sessions.push(r.row);
  for (const [name, rows] of Object.entries(r.tables)) (tables[name] ??= []).push(...rows);
}
rmSync(TMP, { force: true });
if (!tables.sessions.length) die('조건에 맞는 세션이 없다.');

// 열은 처음 나온 순서대로 모은다. 엑셀에서 한글이 깨지지 않게 BOM을 붙인다.
const cell = (v) => { const s = v == null ? '' : String(v); return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
mkdirSync(OUT, { recursive: true });
for (const [name, rows] of Object.entries(tables)) {
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  writeFileSync(join(OUT, `${name}.csv`), `﻿${[cols, ...rows.map((r) => cols.map((c) => r[c]))].map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`);
  console.log(`  ${name}.csv  ${rows.length}행`);
}
console.log(`→ ${OUT}`);
