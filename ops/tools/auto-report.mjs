// 자동 운영기록(읽기 전용 + ops/운영기록.md 덧붙임): Claude 창과 따로 돈다. 「운영 시작」(launch-ops.bat)이 최소화 창으로 띄운다.
// 20초마다 프로덕션 세션의 vars.gameOver를 본다 — 서버가 게임 끝에 표시한다:
//   'planet' = 행성 엔딩 크레딧(처음부터 행성이든, 탈출에서 「예」 뒤 행성이든) · 'escape' = 탈출 엔딩 끝 카드에서 「아니오」.
// 표시가 뜨면 report.mjs로 그 팀 요약을 한 번 쓴다(이미 같은 세션 머리줄이 있으면 건너뛴다).
// Studio 「종료」로 끝낸 팀은 다음 「운영 시작」 때 new-session.mjs가 쓴다.
// 사용: node ops/tools/auto-report.mjs [간격초=20]
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

process.noDeprecation = true;
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const LOG = join(ROOT, 'ops', '운영기록.md');
const gapS = Number(process.argv[2] ?? 20);
const now = () => new Date().toLocaleTimeString('ko-KR', { timeZone: 'Asia/Seoul', hour12: false });
const rk = (args) => JSON.parse(execFileSync('rk', ['--json', ...args], { cwd: ROOT, encoding: 'utf8', shell: true, maxBuffer: 1 << 26 }));
const prodSession = () => { const j = rk(['session', 'list', '--active']); return (j.sessions ?? j).find((s) => s.mode === 'production')?.id; }; // 테스트 세션은 보지 않는다
const logged = (sid) => existsSync(LOG) && readFileSync(LOG, 'utf8').includes(`세션 ${sid.slice(0, 8)} —`);

console.log(`자동 운영기록 시작 — ${gapS}초마다 게임 끝 표시를 본다 · 이 창을 닫으면 멈춘다`);
let lastErr = '';
for (;;) {
  try {
    const sid = prodSession();
    if (sid && !logged(sid)) {
      const vars = rk(['session', 'get', sid]).vars ?? {};
      if (vars.gameOver) {
        console.log(`${now()} 세션 ${sid.slice(0, 8)} 게임 끝(${vars.gameOver}) — 운영기록을 쓴다`);
        execFileSync(process.execPath, [join(ROOT, 'ops', 'tools', 'report.mjs'), sid], { cwd: ROOT, stdio: 'inherit' });
      }
    }
    lastErr = '';
  } catch (e) {
    const msg = String(e.message).split('\n')[0];
    if (msg !== lastErr) console.log(`${now()} 오류: ${msg}`);
    lastErr = msg;
  }
  await new Promise((r) => setTimeout(r, gapS * 1000));
}
