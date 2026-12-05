// 팀이 끝나면 운영기록을 정리한다(읽기 전용 + ops/운영기록.md에 덧붙임): 시작·끝 시각, 페이즈별 시간, 방마다 승인→완료 시각, 힌트, 운영 조치(수동 실행·건너뛰기), 경고·오류 수.
// 사용: node ops/tools/report.mjs <세션> [--print]   (--print면 파일에 쓰지 않고 보여만 준다)
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

const [sid, flag] = process.argv.slice(2);
if (!sid) { console.error('사용: node ops/tools/report.mjs <세션> [--print]'); process.exit(2); }
const rk = (args) => JSON.parse(execFileSync('rk', ['--json', ...args], { encoding: 'utf8', maxBuffer: 1 << 28, shell: true }));
const logs = [];
let after = null, n;
do {
  const j = rk(['session', 'logs', sid, '--limit', '500', ...(after ? ['--after', String(after)] : [])]);
  logs.push(...j.logs); n = j.logs.length; after = j.nextAfterId;
} while (n === 500 && after);

const kst = (t) => new Date(t).toLocaleTimeString('ko-KR', { timeZone: 'Asia/Seoul', hour12: false });
const min = (a, b) => `${Math.round((Date.parse(b) - Date.parse(a)) / 60000)}분`;
const first = logs[0]?.at, last = logs.at(-1)?.at;
const lines = [`## ${new Date(first ?? Date.now()).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' })} 세션 ${sid.slice(0, 8)} — ${first ? `${kst(first)}~${kst(last)} (${min(first, last)})` : '기록 없음'}`];

const phases = logs.filter((l) => l.kind === 'phase' && /Phase switched to/.test(l.message));
if (phases.length) lines.push('- 페이즈: ' + phases.map((p, i) => `${/"(.+)"/.exec(p.message)?.[1]} ${kst(p.at)}${phases[i + 1] ? `(${min(p.at, phases[i + 1].at)})` : ''}`).join(' → '));

const trig = (re) => logs.filter((l) => l.kind === 'trigger' && re.test(l.message));
const rooms = [];
for (const r of ['alex', 'ophelia', 'noah', 'eva', 'lily']) {
  const a = trig(new RegExp(`"${r}:approved`))[0], d = trig(new RegExp(`"${r}:p1-done`))[0];
  if (a || d) rooms.push(`${r} ${a ? kst(a.at) : '?'}→${d ? kst(d.at) : '?'}${a && d ? `(${min(a.at, d.at)})` : ''}`);
}
if (rooms.length) lines.push('- 1부 방(승인→완료): ' + rooms.join(' · '));

const hints = logs.filter((l) => l.kind === 'hint').map((l) => /Hint "(\w+)" (.+?) shown/.exec(l.message)).filter(Boolean);
// 힌트폰이 힌트를 펼친 코드만 센다(phone:hint-used:<코드>) — 코드를 넣어 스토리카드만 본 것은 사용이 아니다(2026-11-15). 그 트리거가 없던 옛 세션은 전부 센다.
const usedCodes = new Set(trig(/"phone:hint-used:/).map((l) => /phone:hint-used:(\w+)/.exec(l.message)[1]));
// 깊이: 힌트폰이 기기에서 연 단계(phone:hint-used → 1, phone:hint-step:<코드>:<n> → n, phone:hint-answer → 정답 — 2026-11-15 밤부터)와
// 서버 hint 기록(옛 세션, 또는 힌트 데이터를 받기 전 서버로 물은 것) 중 먼 쪽.
const depth = {}, deeper = (c, n) => { if (!(depth[c] >= n)) depth[c] = n; };
for (const c of usedCodes) deeper(c, 1);
for (const l of trig(/"phone:hint-(step|answer):/)) { const m = /phone:hint-(step|answer):(\w+)(?::(\d+))?/.exec(l.message); if (m) deeper(m[2], m[1] === 'answer' ? Infinity : Number(m[3])); }
for (const [, code, what] of hints) if (!usedCodes.size || usedCodes.has(code)) deeper(code, what.startsWith('answer') ? Infinity : Number(/^step (\d+)/.exec(what)?.[1] ?? 1));
lines.push(`- 힌트: ${Object.keys(depth).length ? Object.entries(depth).map(([c, n]) => `${c} ${n === Infinity ? '정답' : `${n}단계`}까지`).join(', ') : '없음'}`);
const wrong = trig(/"phone:hint-wrong:/).map((l) => /phone:hint-wrong:([^"]*)/.exec(l.message)?.[1]);
if (wrong.length) lines.push(`- 없는 힌트 코드 ${wrong.length}: ${wrong.slice(0, 15).join(' · ')}${wrong.length > 15 ? ' …' : ''}`);

const manual = logs.filter((l) => /triggered manually/.test(l.message)).map((l) => `${kst(l.at)} ${/Event "(.+?)"/.exec(l.message)?.[1]}${/force/.test(l.message) ? '(force)' : ''}`);
lines.push(`- 운영 조치(수동 실행 ${manual.length}): ${manual.length ? manual.slice(0, 20).join(' · ') + (manual.length > 20 ? ' …' : '') : '없음'}`);

// 경고·오류는 전부 남긴다 — 같은 메시지(기기 id만 다른 것 포함)는 한 줄로 묶어 횟수·처음/마지막 시각을 붙인다.
const warn = logs.filter((l) => l.level === 'warn'), err = logs.filter((l) => l.level === 'error');
lines.push(`- 경고 ${warn.length} · 오류 ${err.length}`);
const group = (list, label) => {
  const g = new Map();
  for (const l of list) {
    const key = String(l.message).replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, '<id>');
    const x = g.get(key) ?? { n: 0, first: l.at, last: l.at };
    x.n++; x.last = l.at; g.set(key, x);
  }
  for (const [m, x] of g) lines.push(`  - ${label} ${x.n}회 ${kst(x.first)}${x.n > 1 ? `~${kst(x.last)}` : ''}: ${m}`);
};
group(err, '오류');
group(warn, '경고');

const text = lines.join('\n') + '\n';
console.log(text);
if (flag !== '--print') { appendFileSync('ops/운영기록.md', '\n' + text); console.log('→ ops/운영기록.md에 덧붙였습니다.'); }
