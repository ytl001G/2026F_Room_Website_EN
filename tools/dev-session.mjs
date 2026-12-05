#!/usr/bin/env node
// 테스트 세션을 새로 띄운다: 지난번에 이 스크립트가 만든 세션만 끝내고 지운 뒤(.dev-session에 id를 적어 둔다 — 팀원·다른 세션은 건드리지 않는다)
// `rk dev --start`로 개발 서버 + 새 세션 + Player 창을 연다.
//   node tools/dev-session.mjs            # 지난 세션 정리 → 새 세션
//   node tools/dev-session.mjs --keep     # 지난 세션을 지우지 않고 새 세션만
//   node tools/dev-session.mjs --clean    # 지난 세션만 정리하고 끝
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const stateFile = fileURLToPath(new URL('../.dev-session', import.meta.url));
const args = new Set(process.argv.slice(2));
const rk = (...a) => execFileSync('rk', a, { cwd: root, encoding: 'utf8', shell: process.platform === 'win32', stdio: ['ignore', 'pipe', 'pipe'] });
const rkQuiet = (...a) => { try { return rk(...a); } catch (e) { return null; } };

const previous = existsSync(stateFile) ? readFileSync(stateFile, 'utf8').trim() : '';
if (previous && !args.has('--keep')) {
  rkQuiet('session', 'end', previous);
  const gone = rkQuiet('session', 'delete', previous, '--yes') ?? rkQuiet('session', 'delete', previous);
  console.log(gone === null ? `지난 세션 ${previous} 정리 실패(이미 없을 수 있음)` : `지난 세션 ${previous} 지움`);
  rmSync(stateFile, { force: true });
}
if (args.has('--clean')) process.exit(0);

const before = new Date();
execFileSync('rk', ['dev', '--start'], { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' });
// 세션이 많으면 목록 JSON이 64KB를 넘어 파이프로 읽으면 잘린다 — 파일로 받아 읽는다.
const listFile = join(tmpdir(), `rk-sessions-${process.pid}.json`);
execFileSync('sh', ['-c', `rk session list --json > "${listFile}"`], { cwd: root });
const sessions = JSON.parse(readFileSync(listFile, 'utf8'));
rmSync(listFile, { force: true });
const mine = sessions.filter((s) => s.mode === 'test' && s.state !== 'ended' && new Date(s.startedAt) >= new Date(before.getTime() - 5000))
  .sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt))[0];
if (!mine) { console.error('새 세션을 찾지 못했습니다(rk session list 확인).'); process.exit(1); }
writeFileSync(stateFile, mine.id + '\n');
console.log(`새 세션: ${mine.id}`);
