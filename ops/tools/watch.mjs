// 자동 감시(읽기 전용): 간격마다 진행 중인 프로덕션 세션을 진단(check.mjs)해 새 문제가 생기면 알린다. 팀이 바뀌어도 세션을 다시 찾는다.
// 사용:
//   node ops/tools/watch.mjs 90 --events  ← 운영 AI가 Monitor로 띄운다. stdout에는 새 문제 줄만 나간다(한 줄 = Claude에게 알림 하나).
//   node ops/tools/watch.mjs [간격초=90]   ← 사람이 보는 창(색·소리). ops/tools/watch.cmd
import { activeSession, collect, rk, LAST_SNAP } from './status.mjs';
import { writeFileSync } from 'node:fs';
import { problems } from './check.mjs';

const events = process.argv.includes('--events');
const gapS = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? 90);
const C = events ? { r: '', g: '', d: '', x: '' } : { r: '\x1b[31m', g: '\x1b[32m', d: '\x1b[2m', x: '\x1b[0m' };
const now = () => new Date().toLocaleTimeString('ko-KR', { timeZone: 'Asia/Seoul', hour12: false });
const info = (s) => (events ? console.error(s) : console.log(s)); // events 모드: 알림이 아닌 줄은 stderr
const alert = (s) => console.log(events ? `[자동 감시] ${s}` : `${C.r}${s}${C.x}`);

// 플레이어 채팅은 따로 3초마다 본다(세션 변수 하나만 읽어 가볍다) — 큰 점검(90초)을 기다리지 않게. 큰 점검의 chat: 항목은 버린다.
const CHAT_S = 3; // 조회만 하므로 토큰은 안 든다(알림이 날 때만 AI가 읽는다)
// 순간 끊김: 게임 기기 2대 넘게 동시에 오프라인이거나 서버 조회가 실패하면 시작으로 보고, 다 돌아오면 한 번 알린다 —
// 그사이 기기가 보낸 답(트리거)이 서버에 안 닿았을 수 있다(운영기록 3번). 90초 점검으로는 1분 안쪽 끊김을 못 본다.
const GAME = ['릴리 방 메인 컴퓨터', '알렉스 방', '오펠리아 방', '노아 방', '에바 방', '릴리의 방', '힌트폰', '최종 제어 레버'];
let blip = null, downN = 0; // blip: { at, who:Set } — 두 번 연속(약 6초) 끊겨야 끊김으로 본다(조회 한 번 실패는 무시)
async function blipCheck(id) {
  const j = await rk(['device', 'status', '--session', id], 8000);
  const devs = j?.devices;
  const off = Array.isArray(devs) ? GAME.filter((n) => !devs.find((d) => (d.displayName === n || d.deviceName === n) && d.online)) : null;
  const down = off === null || off.length >= 2;
  downN = down ? downN + 1 : 0;
  if (down && downN >= 2) {
    if (!blip) blip = { at: now(), who: new Set() };
    (off ?? ['서버 조회 실패']).forEach((n) => blip.who.add(n));
  } else if (!down && blip) {
    alert(`${now()} 세션 ${id.slice(0, 8)} — 순간 끊김 ${blip.at}~${now()} (${[...blip.who].join(', ')}) → 그사이 플레이어가 넣은 답이 서버에 닿았는지 확인: status의 기기별 읽음(code:*)·화면과 서버 진행 비교, logs.mjs로 그 시각 트리거 확인. 빠진 트리거는 운영자 OK 받고 보냄`);
    blip = null;
  }
}
let chatSid = null, chatSeen = null;
(async () => {
  for (;;) {
    await new Promise((r) => setTimeout(r, CHAT_S * 1000));
    if (!sid) continue;
    if (sid !== chatSid) { chatSid = sid; chatSeen = null; }
    const [, j] = await Promise.all([blipCheck(sid), rk(['session', 'get', sid], 8000)]);
    const raw = j?.vars?.chatLogJson ?? j?.session?.vars?.chatLogJson;
    if (raw === undefined) continue;
    let log; try { log = JSON.parse(raw || '[]'); } catch { continue; }
    if (chatSeen === null) { chatSeen = new Set(log.map((m) => m.at)); continue; }
    for (const m of log) {
      if (chatSeen.has(m.at)) continue;
      chatSeen.add(m.at);
      if (m.from === 'player') { if (!events) process.stdout.write(''); alert(`${now()} 세션 ${sid.slice(0, 8)} — 플레이어 채팅 「${m.text}」 → 무엇이 막혔는지 진단해 운영자에게 보고(답장 문구 제안 포함)`); }
    }
  }
})();

info(`${C.g}자동 감시 시작${C.x} — ${gapS}초마다 · 끝내려면 Ctrl+C`);
let sid = null, prev = null, open = new Set(), seen = new Set(), lastErr = '';
for (;;) {
  try {
    const cur = activeSession(true); // 테스트 세션은 감시하지 않는다
    if (cur !== sid) { sid = cur; prev = null; open = new Set(); seen = new Set(); info(`${C.d}${now()}  세션 ${sid ? sid.slice(0, 8) : '없음'}${C.x}`); }
    if (sid) {
      const snap = await collect(sid);
      if (prev) {
        const all = problems(prev, snap, gapS).filter((p) => !p.key.startsWith('chat:'));
        // 이벤트가 한 단계에서 두 번 연속(약 3분) 그대로면 그때 알린다 — 영상·긴 대사는 한 번쯤 걸린다.
        const found = all.filter((p) => p.alert || (p.key.startsWith('run:') && seen.has(p.key)));
        seen = new Set(all.map((p) => p.key));
        const fresh = found.filter((p) => !open.has(p.key));
        open = new Set(found.map((p) => p.key));
        if (fresh.length) {
          if (!events) process.stdout.write('\x07');
          for (const p of fresh) alert(`${now()} 세션 ${sid.slice(0, 8)} — ${p.text}`);
        } else info(`${C.d}${now()}  이상 없음${found.length ? ` (계속되는 문제 ${found.length}개)` : ''}${C.x}`);
      }
      prev = snap;
      try { writeFileSync(LAST_SNAP, JSON.stringify(snap)); } catch {}
    }
    lastErr = '';
  } catch (e) {
    const msg = String(e.message).split('\n')[0];
    if (msg !== lastErr) alert(`${now()} 감시 오류(점검을 못 함): ${msg}`); // 같은 오류는 한 번만
    lastErr = msg;
  }
  await new Promise((r) => setTimeout(r, gapS * 1000));
}
