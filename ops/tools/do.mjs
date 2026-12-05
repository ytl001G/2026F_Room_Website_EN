// 자주 하는 조치를 짧은 이름 하나로: 지금 프로덕션 세션을 찾아 act.mjs(전·후 상태 비교)로 돌린다.
// 사용: node ops/tools/do.mjs <이름> [인자] [--sid <세션>] [--shot 기기,…]
//   node ops/tools/do.mjs              → 이름 목록
//   node ops/tools/do.mjs bgm off      → 브금 끔
//   node ops/tools/do.mjs bgm main.interrupt
//   node ops/tools/do.mjs reply "안녕하세요, …"
//   node ops/tools/do.mjs snap main · runs · vars bgmNow
import { execFileSync } from 'node:child_process';
import { activeSession, collect, LAST_SNAP } from './status.mjs';
import { readFileSync } from 'node:fs';
import { problems } from './check.mjs';

const T = (name) => ['session', 'trigger', '$SID', '--name', name];
const E = (key) => ['session', 'trigger', '$SID', key];
const PE = (dev, call) => ['device', 'eval', dev, '--session', '$SID', '--script', `return window.pe ? window.pe.${call} : {error:"no window.pe"}`];
// read: true → 바뀌는 것 없음, act.mjs 없이 바로 rk를 부른다.
const ACTIONS = {
  runs: { help: '지금 돌고 있는 이벤트(멈춘 곳 찾기)', read: true, run: () => ['session', 'runs', '$SID'] },
  vars: { help: 'vars [이름] — 세션 변수(전부 또는 하나)', read: true, run: () => ['session', 'get', '$SID'] },
  snap: { help: 'snap <기기> — 기기 화면 상태(window.pe.snapshot)', args: 1, read: true, run: (a) => PE(a, 'snapshot()') },
  shot: { help: 'shot <기기> — 스크린샷 찍어 경로 출력', args: 1, read: true, run: (a) => ['device', 'screenshot', a, `ops/shots/${a}-${stamp()}.jpg`, '--session', '$SID', '--focus'] },
  unlock: { help: 'unlock <기기> — 「대사 재생 중」 덮개 풀기(대사가 정말 끝났을 때만)', args: 1, run: (a) => PE(a, 'unlockUi()'), shotArg: true },
  'ack-fx': { help: 'ack-fx <기기> — 서버가 기다리는 연출을 끝난 것으로 알림', args: 1, run: (a) => PE(a, 'ackFx()'), shotArg: true },
  'clear-fx': { help: 'clear-fx <기기> — 남은 연출 지우기', args: 1, run: (a) => PE(a, 'clearFx()'), shotArg: true },
  'close-dialogs': { help: 'close-dialogs <기기> — 열린 창 모두 닫기', args: 1, run: (a) => PE(a, 'closeDialogs()'), shotArg: true },
  'skip-run': { help: 'skip-run <runId> — 끝나지 않는 대사·연출 한 단계 넘기기(runs로 runId 확인)', args: 1, run: (a) => ['session', 'skip', '$SID', a] },
  check: { help: '자동 진단(check = 바로, check --fresh = 10초 두 번 읽기): 오프라인·창 여러 개·풀리지 않은 대사 잠금·멈춘 연출·10초 동안 안 움직인 이벤트·레버·시계 → 할 일을 do 명령으로 제안', read: true, custom: true },
  'bgm-again': { help: '지금 브금(vars.bgmNow)을 처음부터 다시 틀기(소리가 안 날 때)', run: () => null, custom: true },
  login: { help: 'login <기기> — 재시작으로 풀린 로그인 다시 걸기(운영자 OK, 1부는 쓰지 않는다)', args: 1, run: (a) => PE(a, 'setLogin(true)'), shotArg: true },
  'view-escape': { help: '엔딩 보기 — 탈출(운영자 OK: 시간 끝·포기 때)', run: () => E('skip.view-escape'), shot: 'main' },
  'view-planet': { help: '엔딩 보기 — 행성(운영자 OK)', run: () => E('skip.view-planet'), shot: 'main' },
  report: { help: '팀이 끝났을 때 요약을 ops/운영기록.md에 남김', read: true, custom: true },
  bgm: { help: 'bgm <자리|off> — 브금 바꾸기/끄기 (자리 목록은 ops/CLAUDE.md 「Sound」)', args: 1, run: (a) => T(`bgm:${a}`) },
  'hint-data': { help: '힌트폰에 힌트 데이터 다시 보내기', run: () => T('phone:hint-data'), shot: 'hintphone' },
  'nabiya-play': { help: '에바 나비야 다시 재생', run: () => T('eva:nabiya-play') },
  'nabiya-pause': { help: '에바 나비야 일시정지', run: () => T('eva:nabiya-pause') },
  'nabiya-off': { help: '에바 나비야 끄기(뇌파 장치 닫음과 같다)', run: () => T('bgm:eva-nabiya-off') },
  'lever-sync': { help: '메인 레버 화면에 연결 점·위치 다시 보내기', run: () => E('ev.lever.sync'), shot: 'main' },
  'lever-buttons-on': { help: '화면 레버 버튼 켜기(실물 레버 고장 때)', run: () => E('lever.buttons.on'), shot: 'main' },
  'lever-buttons-off': { help: '화면 레버 버튼 끄기', run: () => E('lever.buttons.off'), shot: 'main' },
  reply: { help: 'reply "<글>" — 운영자 채팅으로 힌트폰에 답장', args: 1, run: (a) => [...T('op:reply'), '--payload', JSON.stringify({ text: a })] },
  reload: { help: 'reload <기기> — 기기 새로고침(대사 중엔 하지 않는다)', args: 1, run: (a) => ['device', 'reload', a, '--session', '$SID', '--wait-ready'], shotArg: true },
  trigger: { help: 'trigger <이벤트 키> — 키로 이벤트 실행(skip.* 등은 운영자 OK 뒤에만)', args: 1, run: (a) => E(a) },
};

// Windows에서 rk는 rk.cmd라 shell이 필요하다 — 공백·따옴표 든 인자는 act.mjs와 같이 감싼다.
const rkj = (args) => execFileSync('rk', ['--json', ...args.map((x) => (/[s{}"]/.test(x) ? `"${x.replace(/"/g, '\\"')}"` : x))], { encoding: 'utf8', shell: true, maxBuffer: 1 << 26 });
const stamp = () => new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Seoul', hour12: false }).replace(/:/g, '');
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); if (i < 0) return undefined; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const sid = opt('--sid') ?? activeSession();
const shotOpt = opt('--shot');
const [name, arg] = argv;
const a = ACTIONS[name];
if (!a) {
  console.log('이름 목록 (node ops/tools/do.mjs <이름> [인자]):\n' + Object.entries(ACTIONS).map(([k, v]) => `  ${k.padEnd(18)} ${v.help}`).join('\n'));
  process.exit(name ? 2 : 0);
}
if (a.args && !arg) { console.error(`인자가 필요하다: ${a.help}`); process.exit(2); }
if (!sid) { console.error('진행 중인 프로덕션 세션이 없다 — --sid로 넣는다'); process.exit(2); }
if (name === 'report') { execFileSync(process.execPath, ['ops/tools/report.mjs', sid], { stdio: 'inherit' }); process.exit(0); }
if (name === 'check') { await check(); process.exit(0); }
if (name === 'bgm-again') {
  const now = JSON.parse(rkj(['session', 'get', sid])).vars?.bgmNow;
  if (!now || now === 'off') { console.log(`지금 브금이 없다(bgmNow=${now ?? '없음'}) — bgm <자리>로 고른다`); process.exit(0); }
  a.run = () => T(`bgm:${now}`);
}
const cmd = a.run(arg).map((x) => (x === '$SID' ? sid : x));
if (a.read) {
  let out;
  try { out = rkj(cmd); } catch (e) { console.log(`실패: ${String(e.stderr || e.message).trim().split('\n')[0]}`); process.exit(1); }
  if (name === 'vars') { const v = JSON.parse(out).vars ?? {}; out = JSON.stringify(arg ? { [arg]: v[arg] } : v, null, 1); }
  if (name === 'runs') { const r = JSON.parse(out); out = (r.runs ?? r).map((x) => `${x.runId ?? x.id}  ${x.eventName ?? x.eventKey ?? ''}  [${x.entryIndex ?? '?'}] ${x.status ?? ''}`).join('\n') || '돌고 있는 이벤트 없음'; }
  console.log(out.trim());
  process.exit(0);
}
const shot = shotOpt ?? (a.shotArg ? arg : a.shot);
execFileSync(process.execPath, ['ops/tools/act.mjs', sid, ...(shot ? ['--shot', shot] : []), '--', ...cmd], { stdio: 'inherit' });

// check: 자동 감시가 남긴 마지막 상태(같은 세션, 3분 안)와 지금을 바로 비교한다(빠른 1차 보고). 없거나 --fresh면 10초 기다려 두 번 읽는다
// (막 생긴 문제까지 잡는 2차 — 운영 AI가 백그라운드로 돌린다).
async function check() {
  let before = null;
  try { const l = JSON.parse(readFileSync(LAST_SNAP, 'utf8')); if (!process.argv.includes('--fresh') && l.sid === sid && Date.now() - l.at < 180000) before = l; } catch {}
  if (!before) { before = await collect(sid); await new Promise((r) => setTimeout(r, 10000)); }
  const after = await collect(sid);
  const gap = Math.round((after.at - before.at) / 1000);
  const list = problems(before, after, gap);
  console.log(list.length ? '찾은 것:\n- ' + list.map((p) => p.text).join('\n- ') : `이상 없음(${gap}초 비교)`);
}

