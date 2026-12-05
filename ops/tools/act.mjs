// 조치하고 바로 확인한다: 지금 상태를 찍고 → rk 명령 하나를 실행 → N초 기다린 뒤 → 다시 찍어 무엇이 바뀌었는지 + 기기 스크린샷 경로를 보여 준다.
// 사용: node ops/tools/act.mjs <세션> [--wait 초=15] [--shot 기기,기기] -- <rk 인자...>
//   예: node ops/tools/act.mjs 489dd656-… --shot noah -- session trigger 489dd656-… --name noah:cube-opened
// 시험 세션 id를 넣으면 같은 조치를 실제 세션 전에 미리 돌려 볼 수 있다(리허설).
import { execFileSync } from 'node:child_process';
import { collect, render } from './status.mjs';

const argv = process.argv.slice(2);
const cut = argv.indexOf('--');
if (cut < 1) { console.error('사용: node ops/tools/act.mjs <세션> [--wait 초] [--shot 기기,…] -- <rk 인자…>'); process.exit(2); }
const [sid, ...opts] = argv.slice(0, cut);
const cmd = argv.slice(cut + 1);
const opt = (k, d) => { const i = opts.indexOf(k); return i >= 0 ? opts[i + 1] : d; };
const waitS = Number(opt('--wait', '15'));
const shots = String(opt('--shot', '')).split(',').filter(Boolean);

const before = render(await collect(sid)).split('\n');
let out;
try { out = execFileSync('rk', ['--json', ...cmd.map((a) => (/[\s{}"]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a))], { encoding: 'utf8', shell: true }); }
catch (e) { out = String(e.stdout ?? '') + String(e.stderr ?? e.message); }
console.log(`실행: rk ${cmd.join(' ')}\n${out.trim().split('\n').slice(0, 6).join('\n')}`);
await new Promise((r) => setTimeout(r, waitS * 1000));
const after = render(await collect(sid)).split('\n');

const changed = after.filter((l, i) => l !== before[i] && !/남은 시간/.test(l));
console.log(`\n${waitS}초 뒤 바뀐 것:${changed.length ? '\n' + changed.join('\n') : ' 없음(시계 말고) — 효과가 없었을 수 있다. 다시 하기 전에 runs·로그를 본다.'}`);
console.log('\n지금 상태:\n' + after.join('\n'));
const stamp = new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Seoul', hour12: false }).replace(/:/g, '');
for (const d of shots) {
  const file = `ops/shots/${d}-${stamp}.jpg`;
  try { execFileSync('rk', ['--json', 'device', 'screenshot', d, file, '--session', sid, '--focus', '--overwrite'], { encoding: 'utf8', shell: true }); console.log(`스크린샷: ${file}`); }
  catch (e) { console.log(`스크린샷 실패(${d}): ${String(e.stderr ?? e.message).slice(0, 200)}`); }
}
