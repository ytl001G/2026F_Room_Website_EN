// 「운영 시작」(ops/launch-ops.bat)이 부른다: 진행 중인 프로덕션 세션을 끝내고 새 프로덕션 세션을 만든다.
// 새 세션 id는 ops/shots/current-session.json·.txt에 남긴다 — 총괄 AI는 hook(session-note.mjs)으로 이 값을 받는다.
// 게임이 돌고 있는(running·paused) 세션이 있으면 끄기 전에 y/N로 묻는다. N이면 그 세션을 그대로 쓴다.
// 사용: node ops/tools/new-session.mjs [--yes]
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

process.noDeprecation = true; // rk를 shell로 부를 때 나는 DEP0190 경고 숨김
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHOTS = join(ROOT, 'ops', 'shots');
const rk = (args) => JSON.parse(execFileSync('rk', ['--json', ...args], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26, shell: true }));
const kst = (t) => (t ? new Date(t).toLocaleTimeString('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false }) : '-');

function save(id, how) {
  mkdirSync(SHOTS, { recursive: true });
  writeFileSync(join(SHOTS, 'current-session.json'), JSON.stringify({ id, how, at: Date.now() }, null, 2));
  writeFileSync(join(SHOTS, 'current-session.txt'), id);
}

async function ask(q) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try { return (await rl.question(q)).trim().toLowerCase(); } finally { rl.close(); }
}

const yes = process.argv.includes('--yes');
const listed = rk(['session', 'list', '--active']);
const prod = (listed.sessions ?? listed).filter((s) => s.mode === 'production' && s.state !== 'ended');
const live = prod.filter((s) => s.state === 'running' || s.state === 'paused');

if (live.length && !yes) {
  console.log('');
  console.log('!! 게임이 진행 중인 프로덕션 세션이 있습니다:');
  for (const s of live) console.log(`   ${s.id.slice(0, 8)}  상태 ${s.state}  시작 ${kst(s.startedAt)}`);
  console.log('   끄면 지금 플레이 중인 팀의 게임이 끝납니다.');
  const a = await ask('   이 세션을 끄고 새 세션을 만들까요? (y = 끄고 새로 / 그 밖 = 그대로 두기): ');
  if (a !== 'y' && a !== 'yes') {
    save(live[0].id, 'kept');
    console.log(`그대로 둡니다. 지금 세션: ${live[0].id}`);
    process.exit(0);
  }
}

// 끄기 전에 팀의 운영기록을 남긴다: 지금 켜진 세션 + 6시간 안에 Studio 「종료」로 끝난 세션.
// 시작 안 한 세션(created)·5분 미만 세션·AI가 이미 쓴 세션(같은 머리줄)은 건너뛴다. 실패해도 새 세션 만들기는 계속한다.
const LOG = join(ROOT, 'ops', '운영기록.md');
const H = 3600e3;
const all = rk(['session', 'list']); const ended = (all.sessions ?? all).filter((s) => s.mode === 'production' && s.state === 'ended' && Date.now() - Date.parse(s.endedAt) < 6 * H);
for (const s of [...prod, ...ended]) {
  if (s.state === 'created') continue;
  if (Date.parse(s.endedAt ?? new Date()) - Date.parse(s.startedAt) < 5 * 60e3) continue;
  if (existsSync(LOG) && readFileSync(LOG, 'utf8').includes(`세션 ${s.id.slice(0, 8)} —`)) continue;
  try {
    execFileSync(process.execPath, [join(ROOT, 'ops', 'tools', 'report.mjs'), s.id], { cwd: ROOT, stdio: 'inherit' });
    console.log(`운영기록 작성: ${s.id.slice(0, 8)}`);
  } catch { console.log(`운영기록을 쓰지 못했습니다: ${s.id.slice(0, 8)} — 나중에 node ops/tools/report.mjs ${s.id}`); }
}

for (const s of prod) {
  rk(['session', 'end', s.id]);
  console.log(`기존 세션 종료: ${s.id.slice(0, 8)} (${s.state})`);
}

const created = rk(['session', 'create', '--mode', 'production']);
const id = created.session?.id ?? created.id;
if (!id) {
  console.error('새 세션을 만들지 못했습니다:', JSON.stringify(created).slice(0, 300));
  process.exit(1);
}
save(id, 'created');
console.log(`새 프로덕션 세션: ${id}`);
console.log('Studio에서 기기 8개 온라인 확인 → 「시작」(디바이스 초기화 체크).');
