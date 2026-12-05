// Claude Code UserPromptSubmit hook (.claude/settings.json에 걸려 커밋된다 — 어느 PC든 pull하면 켜진다. 알릴 것이 없으면 아무것도 안 한다).
// 1) 「운영 시작」이 새 프로덕션 세션을 만들면(ops/shots/current-session.json) 그 id를 Claude에게 한 번 알린다.
// 대화마다 이미 알린 것은 ops/shots/session-note-seen.json에 적어 둔다.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const SHOTS = join(dirname(fileURLToPath(import.meta.url)), '..', 'shots');
const read = (f, d) => { try { return JSON.parse(readFileSync(join(SHOTS, f), 'utf8')); } catch { return d; } };
const hm = (t) => new Date(t).toLocaleTimeString('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false });

let input = {};
try { input = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch {}
const key = input.session_id ?? 'default';
const seenAll = read('session-note-seen.json', {});
const seen = typeof seenAll[key] === 'object' && seenAll[key] ? seenAll[key] : { sid: seenAll[key] ?? null, alertAt: 0 };
const notes = [];

const cur = read('current-session.json', null);
if (cur?.id && Date.now() - (cur.at ?? 0) < 12 * 3600e3 && seen.sid !== cur.id) {
  seen.sid = cur.id;
  const how = cur.how === 'kept' ? '진행 중이던 세션을 그대로 두기로 함' : '새로 만듦(아직 시작 전일 수 있음)';
  notes.push(`[운영 시작 ${hm(cur.at)}] 현재 프로덕션 세션: ${cur.id} — ${how}. 문제마다 rk session list --active --json으로 다시 확인한다.`);
}
if (!notes.length) process.exit(0);
seenAll[key] = seen;
try { writeFileSync(join(SHOTS, 'session-note-seen.json'), JSON.stringify(seenAll)); } catch {}
process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: notes.join('\n\n') } }));
