// 「운영 시작」(ops/launch-ops.bat)이 새 세션을 만든 뒤 부른다: 기기 8대가 온라인이 되면
// 디바이스 초기화 → 세션 시작까지 한다(Studio 「시작」 + 「시작 전 모든 디바이스 초기화」와 같다).
// 시작해도 게임 시계는 「방탈출 시작」 전까지 멈춰 있다(vars.clockWaiting). 튜토리얼 BGM은 이때부터 나온다.
// 이미 시작된(running·paused) 세션은 건드리지 않는다. 기기가 다 안 붙으면 시작하지 않고 Studio 「시작」을 안내한다.
// 사용: node ops/tools/start-session.mjs [sid] [--wait 180]
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

process.noDeprecation = true;
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const rk = (args) => JSON.parse(execFileSync('rk', ['--json', ...args], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26, shell: true }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const NEED = ['릴리 방 메인 컴퓨터', '릴리의 방', '알렉스 방', '오펠리아 방', '노아 방', '에바 방', '힌트폰', '최종 제어 레버'];
const args = process.argv.slice(2);
const wi = args.indexOf('--wait');
const waitSec = wi >= 0 ? Number(args[wi + 1]) || 180 : 180;
const sid = args.find((a, i) => !a.startsWith('--') && (wi < 0 || i !== wi + 1))
  ?? readFileSync(join(ROOT, 'ops', 'shots', 'current-session.txt'), 'utf8').trim();

const name = (d) => d.displayName ?? d.deviceName ?? '';
const missing = (devs) => NEED.filter((n) => !devs.some((d) => d.online && (name(d) === n || (d.deviceName ?? '').startsWith(n))));

const st = rk(['device', 'status', '--session', sid]);
if (st.state !== 'created') {
  console.log(`세션 ${sid.slice(0, 8)}은 이미 ${st.state} 상태라 시작하지 않습니다.`);
  process.exit(0);
}

console.log(`기기 8대 온라인을 기다립니다(최대 ${waitSec}초)...`);
const until = Date.now() + waitSec * 1000;
let miss = missing(st.devices ?? []);
let last = '';
while (miss.length && Date.now() < until) {
  const line = `  아직 안 붙은 기기: ${miss.join(', ')}`;
  if (line !== last) { console.log(line); last = line; }
  await sleep(3000);
  miss = missing(rk(['device', 'status', '--session', sid]).devices ?? []);
}
if (miss.length) {
  console.log('');
  console.log(`!! 기기가 다 붙지 않아 세션을 시작하지 않았습니다: ${miss.join(', ')}`);
  console.log('   기기를 켠 뒤 Studio에서 「시작」(「시작 전 모든 디바이스 초기화」 체크)을 눌러 주세요.');
  process.exit(2);
}

try {
  rk(['session', 'reset-devices', sid]);
  console.log('디바이스 초기화 완료.');
} catch (e) {
  console.log(`(디바이스 초기화는 건너뜀: ${String(e.stderr || e.message).trim().slice(0, 200)})`);
}
await sleep(1500);
try {
  rk(['session', 'start', sid]);
} catch (e) {
  console.log(`!! 세션 시작 실패: ${String(e.stderr || e.message).trim().slice(0, 300)}`);
  console.log('   Studio에서 「시작」(「시작 전 모든 디바이스 초기화」 체크)을 눌러 주세요.');
  process.exit(1);
}
console.log(`세션 시작 완료: ${sid.slice(0, 8)} — 음악이 나오고 시계는 「방탈출 시작」 전까지 멈춰 있습니다.`);
