// 읽기 전용: 운영 세션을 한 번에 본다 — 페이즈·시계·실행 중 이벤트·기기마다 화면 단계/로그인/잠금/열린 문서·레버, 그리고 지금과 가장 가까운 시점 이벤트(skip.*).
// 사용: node ops/tools/status.mjs [세션]   (세션을 빼면 진행 중인 프로덕션 세션)
import { execFile, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ROOMS = ['main', 'alex', 'ophelia', 'noah', 'eva', 'lily'];
const rkSync = (args) => JSON.parse(execFileSync('rk', ['--json', ...args], { encoding: 'utf8', maxBuffer: 1 << 26, shell: true }));
export const rk = (args, timeout = 15000) =>
  new Promise((ok) => execFile('rk', ['--json', ...args], { encoding: 'utf8', maxBuffer: 1 << 26, shell: true, timeout }, (err, out) => {
    try { ok(JSON.parse(out)); } catch { ok({ error: err?.message ?? 'no output' }); }
  }));

// prodOnly: 프로덕션 세션이 없으면 테스트 세션으로 넘어가지 않고 undefined(자동 감시용).
export function activeSession(prodOnly = false) {
  const j = rkSync(['session', 'list', '--active']);
  const list = j.sessions ?? j;
  return (list.find((s) => s.mode === 'production') ?? (prodOnly ? undefined : list[0]))?.id;
}

// 시점 이벤트마다 기기별 (state 이름, stage) — author.mjs 정의에서 뽑는다(서버 접속 없음).
let ckCache;
function checkpoints() {
  if (ckCache) return ckCache;
  const ex = JSON.parse(execFileSync('node', [join(ROOT, 'tools/roomkit/author.mjs'), '--export'], { encoding: 'utf8', maxBuffer: 1 << 28 }));
  ckCache = ex.events.filter((e) => /^skip\./.test(e.key)).map((e) => ({
    key: e.key,
    name: e.name.replace(/^(건너뛰기|시점) — /, ''),
    want: Object.fromEntries(e.sequence.filter((c) => c.type === 'setState' && ROOMS.includes(c.deviceId)).map((c) => [c.deviceId, `${c.stateId}/${c.values?.stage ?? ''}`])),
  }));
  return ckCache;
}

// 마지막으로 읽은 상태(자동 감시가 매 점검 남긴다) — do check가 10초를 기다리지 않고 이것과 비교한다.
export const LAST_SNAP = join(ROOT, 'ops', 'shots', 'last-snap.json');
// 페이즈 목록은 게임 중 안 바뀐다 — 한 번 읽어 파일에 두고 다시 쓴다(매번 서버 조회 빼기).
const PHASES_FILE = join(ROOT, 'ops', 'shots', 'phases.json');
let phasesCache;
async function phaseList() {
  if (phasesCache) return phasesCache;
  try { const f = JSON.parse(readFileSync(PHASES_FILE, 'utf8')); if (Array.isArray(f) && f.length) return (phasesCache = f); } catch {}
  const p = await rk(['asset', 'list', '--kind', 'phase']);
  const list = p.assets ?? p;
  if (Array.isArray(list) && list.length) { phasesCache = list; try { writeFileSync(PHASES_FILE, JSON.stringify(list)); } catch {} }
  return list;
}

export async function collect(sid) {
  const [sess, runs, status, phases] = await Promise.all([rk(['session', 'get', sid]), rk(['session', 'runs', sid]), rk(['device', 'status', '--session', sid]), phaseList()]);
  const snaps = Object.fromEntries(await Promise.all(ROOMS.map(async (r) => {
    const j = await rk(['device', 'eval', r, '--session', sid, '--script', '"return window.pe ? JSON.stringify(window.pe.snapshot()) : null"'], 5000); // 늦은 기기 하나가 전체를 늦추지 않게(응답 없으면 null)
    try { return [r, JSON.parse(j.value)]; } catch { return [r, null]; }
  })));
  return { sid, sess, runs: runs.runs ?? [], devices: status.devices ?? [], phases, snaps, at: Date.now() };
}

const pos = (snap) => (snap ? `${snap.state?.name ?? '?'}/${snap.state?.payload?.stage ?? ''}` : null);
const mmss = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };

export function nearest(c, n = 3) {
  return checkpoints().map((ck) => {
    const keys = Object.keys(ck.want);
    const hit = keys.filter((r) => pos(c.snaps[r]) === ck.want[r]).length;
    return { ...ck, hit, of: keys.length };
  }).sort((a, b) => b.hit - a.hit).slice(0, n);
}

export function render(c) {
  const s = c.sess, v = s.vars ?? {};
  const phase = (Array.isArray(c.phases) ? c.phases : []).find((p) => p.id === s.phaseId)?.name ?? s.phaseId;
  const left = s.timerEndsAt ? Date.parse(s.timerEndsAt) - c.at : s.timerRemainingMs;
  const out = [];
  out.push(`세션 ${c.sid.slice(0, 8)} · ${s.state} · ${phase} · 남은 시간 ${left == null ? '—' : mmss(left)}${s.timerEndsAt ? '' : ' (멈춤)'}${v.clockWaiting ? ' · 방탈출 시작 대기' : ''}${v.timeUp ? ' · 시간 끝' : ''}`);
  out.push(c.runs.length ? `실행 중: ${c.runs.map((r) => `${r.eventKey ?? r.eventName}@${r.entryIndex}`).join(', ')}` : '실행 중: 없음');
  out.push(`레버: ${v.leverAttached ? '연결' : '미연결'} · ${v.leverPos ?? 'mid'}${v.leverButtons ? ' · 화면 레버 ON' : ''}${v.veaChoice ? ` · 비아 선택지 ${v.veaChoice}` : ''}`);
  const byName = (name) => c.devices.find((d) => d.displayName === name || d.deviceName === name);
  const NAMES = { main: '릴리 방 메인 컴퓨터', alex: '알렉스 방', ophelia: '오펠리아 방', noah: '노아 방', eva: '에바 방', lily: '릴리의 방', hintphone: '힌트폰', lever: '최종 제어 레버' };
  for (const [k, name] of Object.entries(NAMES)) {
    const d = byName(name);
    const net = !d ? '없음' : !d.online ? '오프라인' : d.windows !== 1 ? `창 ${d.windows}개` : '연결';
    const sn = c.snaps[k];
    const bits = sn
      ? [pos(sn), sn.loggedIn ? '로그인' : '로그아웃', sn.busy ? '대사 중(잠김)' : '', sn.doc ? `열린 문서 ${sn.doc}` : '', sn.read?.length ? `읽음 ${sn.read.join(',')}` : '', sn.pending?.length ? `연출 대기 ${sn.pending.length}` : '', sn.messages?.length ? `창 ${sn.messages.length}` : '']
      : [d?.state?.stateName ?? ''];
    out.push(`  ${name.padEnd(10)} ${net.padEnd(6)} ${bits.filter(Boolean).join(' · ')}`);
  }
  out.push('가까운 시점: ' + nearest(c).map((x) => `${x.key}(${x.hit}/${x.of} ${x.name})`).join(' | '));
  return out.join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const sid = process.argv[2] ?? activeSession();
  if (!sid) { console.error('진행 중인 세션이 없습니다.'); process.exit(1); }
  console.log(render(await collect(sid)));
}
