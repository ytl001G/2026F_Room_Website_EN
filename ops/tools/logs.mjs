// 읽기 전용: 운영 세션 기록에서 최근 N분의 신호·이벤트·경고만 한국 시각으로 보여 준다. 사용: node tools/logs.mjs <세션> [분=10]
import { execFileSync } from 'node:child_process';
const [sid, min = '10'] = process.argv.slice(2);
if (!sid) { console.error('사용: node tools/logs.mjs <세션> [분]'); process.exit(2); }
const since = Date.now() - Number(min) * 60000;
let after = null, n;
do {
  const args = ['--json', 'session', 'logs', sid, '--limit', '500', ...(after ? ['--after', String(after)] : [])];
  const j = JSON.parse(execFileSync('rk', args, { encoding: 'utf8', maxBuffer: 1 << 28, shell: true }));
  n = j.logs.length; after = j.nextAfterId;
  for (const l of j.logs) if (Date.parse(l.at) >= since && (/trigger|event|phase/.test(l.kind) || l.level !== 'info'))
    console.log(new Date(l.at).toLocaleTimeString('ko-KR', { timeZone: 'Asia/Seoul', hour12: false }), l.level, l.kind, String(l.message).slice(0, 400));
} while (n === 500 && after);
