// 읽기 전용: 서버가 받은 레버 신호(lever:*)와 레버 상태(연결·위치·화면 레버)를 실시간으로 찍는다. 운영자 PowerShell 창에 띄워 두는 용도.
// 사용: node ops/tools/lever-watch.mjs [세션]   (세션을 빼면 진행 중인 프로덕션 세션 — 세션이 바뀌면 다시 실행)
import { execFile } from 'node:child_process';
import { activeSession } from './status.mjs';

const sid = process.argv[2] ?? activeSession();
if (!sid) { console.error('진행 중인 세션이 없습니다.'); process.exit(1); }
const rk = (args) => new Promise((ok) => execFile('rk', ['--json', ...args], { encoding: 'utf8', maxBuffer: 1 << 28, shell: true, timeout: 20000 }, (e, out) => {
  try { ok(JSON.parse(out)); } catch { ok(null); }
}));
const now = () => new Date().toLocaleTimeString('ko-KR', { timeZone: 'Asia/Seoul', hour12: false });
const kst = (t) => new Date(t).toLocaleTimeString('ko-KR', { timeZone: 'Asia/Seoul', hour12: false });
const C = { g: '\x1b[32m', y: '\x1b[33m', c: '\x1b[36m', r: '\x1b[31m', d: '\x1b[2m', x: '\x1b[0m' };
const SIGNAL = { 'lever:attached': ['꽂힘', C.g], 'lever:detached': ['뽑힘', C.y], 'lever:down': ['아래로 당김', C.c], 'lever:up': ['위로 당김', C.c], 'lever:mid': ['가운데', C.d] };

// 지금까지의 기록은 건너뛰고 끝에서부터 본다.
let after = null;
for (;;) {
  const j = await rk(['session', 'logs', sid, '--limit', '500', ...(after ? ['--after', String(after)] : [])]);
  if (!j) { console.error('기록을 읽지 못했습니다(rk 로그인·네트워크 확인).'); process.exit(1); }
  if (j.nextAfterId) after = j.nextAfterId;
  if (j.logs.length < 500) break;
}
console.log(`${C.g}레버 감시 시작${C.x} — 세션 ${sid.slice(0, 8)} · ${now()} · 끝내려면 Ctrl+C`);

let last = '';
const state = async () => {
  const s = await rk(['session', 'get', sid]);
  if (!s?.vars) return;
  const v = s.vars;
  const line = `연결 ${v.leverAttached ? '됨' : '안 됨'} · 위치 ${v.leverPos ?? 'mid'}${v.leverButtons ? ' · 화면 레버 ON' : ''}${v.leverView ? ` · 메인 레버 화면(${v.leverView})` : ''}`;
  if (line !== last) { console.log(`${C.d}${now()}  상태  ${line}${C.x}`); last = line; }
  if (s.endedAt) { console.log(`${C.y}세션이 끝났습니다. 다음 세션에서 다시 실행하세요.${C.x}`); process.exit(0); }
};
await state();

for (;;) {
  const j = await rk(['session', 'logs', sid, '--limit', '500', ...(after ? ['--after', String(after)] : [])]);
  if (j) {
    if (j.nextAfterId) after = j.nextAfterId;
    let changed = false;
    for (const l of j.logs) {
      const m = /Trigger "(lever:[\w-]+)"/.exec(l.message);
      if (m) {
        const [label, color] = SIGNAL[m[1]] ?? [m[1], C.x];
        console.log(`${color}${kst(l.at)}  신호  ${label}  (${m[1]})${C.x}`);
        changed = true;
      } else if (/lever/i.test(l.message) && (l.kind === 'event' && /started/.test(l.message) || l.level !== 'info')) {
        console.log(`${l.level === 'info' ? C.d : C.r}${kst(l.at)}  ${l.level === 'info' ? '이벤트' : l.level}  ${String(l.message).slice(0, 160)}${C.x}`);
        changed = true;
      }
    }
    if (changed || Math.random() < 0.2) await state();
  }
  await new Promise((r) => setTimeout(r, 1000));
}
