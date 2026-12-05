#!/usr/bin/env node
// 대사 간격 실험실: 전환부·2부 모든 대사에서 줄과 줄 사이의 간격(추가 대기)과 정적(PAUSE) 길이를 들어 보며 정하고 tools/roomkit/gaps.json에 저장한다.
//   node tools/gap-lab/serve.mjs [포트=5181]   → http://localhost:5181
// 대사 정의·순서는 `node tools/roomkit/author.mjs --export`, 줄별 음원과 길이는 서버의 대사 애셋(`rk asset get`, 읽기 전용)에서 읽는다.
// 저장은 tools/roomkit/gaps.json만 쓴다(서버 반영은 테마 적용으로 따로). '굽기'만 서버의 대사 음원을 바꾸며, 그때 옛 대사 데이터를 tools/gap-lab/backups/에 남긴다.
import { createServer } from 'node:http';
import { execFile, execFileSync } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const here = fileURLToPath(new URL('.', import.meta.url));
const root = fileURLToPath(new URL('../../', import.meta.url));
const gapsFile = join(root, 'tools/roomkit/gaps.json');
const cacheDir = join(tmpdir(), 'gap-lab-cache');
mkdirSync(cacheDir, { recursive: true });
const port = Number(process.argv[2]) || 5181;
const PHASES = new Set(['transition', 'part2', 'ending']); // 전환부(2026-11-14 추가)·2부·엔딩

const readGaps = () => (existsSync(gapsFile) ? JSON.parse(readFileSync(gapsFile, 'utf8')) : {});

// ── 대사 목록: author.mjs 정의에서(순서·자막·정적 길이) ──
let listing = null;
function buildListing() {
  const out = execFileSync('node', ['tools/roomkit/author.mjs', '--export'], { cwd: root, maxBuffer: 256 * 1024 * 1024, encoding: 'utf8' });
  const def = JSON.parse(out);
  const dlgs = new Map(def.assets.filter((a) => a.kind === 'dialogue').map((a) => [a.key, a]));
  const seen = new Set(); const items = [];
  for (const ev of def.events) {
    const phase = ev.data.phaseId;
    if (!PHASES.has(phase)) continue;
    for (const cmd of ev.sequence) {
      if (cmd.type !== 'playDialogue' || seen.has(cmd.dialogueId) || !dlgs.has(cmd.dialogueId)) continue;
      seen.add(cmd.dialogueId);
      const a = dlgs.get(cmd.dialogueId);
      items.push({
        key: a.key, name: a.name, event: ev.key, eventName: ev.name, phase, room: /^ev\.(\w+)\./.exec(ev.key)?.[1] ?? '',
        lines: a.data.lines.map((l, i) => {
          const who = /class="sp sp-(\w+)/.exec(l.subtitleHtml)?.[1] ?? '';
          return { i, who, pause: who === 'empty', text: l.subtitleHtml.replace(/<[^>]+>/g, ''), authoredMs: l.durationMs };
        }),
      });
    }
  }
  return items;
}

// ── 줄별 음원(서버 애셋, 읽기 전용) ──
const assetCache = new Map();
function assetLines(key) {
  if (!assetCache.has(key)) {
    assetCache.set(key, run('rk', ['--json', 'asset', 'get', key], { cwd: root, maxBuffer: 16 * 1024 * 1024 })
      .then(({ stdout }) => JSON.parse(stdout).data.lines.map((l) => ({ fileKey: l.fileKey ?? null, durationMs: l.durationMs })))
      .catch((e) => { assetCache.delete(key); throw e; }));
  }
  return assetCache.get(key);
}
const downloads = new Map();
function download(fileKey) {
  const dest = join(cacheDir, Buffer.from(fileKey).toString('base64url') + '.mp3');
  if (existsSync(dest)) return Promise.resolve(dest);
  if (!downloads.has(fileKey)) {
    downloads.set(fileKey, (async () => {
      const { stdout } = await run('rk', ['--json', 'file', 'url', fileKey], { cwd: root });
      const u = JSON.parse(stdout); const url = typeof u === 'string' ? u : u.url;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`download ${res.status}`);
      writeFileSync(dest + '.part', Buffer.from(await res.arrayBuffer())); renameSync(dest + '.part', dest);
      return dest;
    })().finally(() => downloads.delete(fileKey)));
  }
  return downloads.get(fileKey);
}

// ── 앞뒤 무음 측정(-40dB) ──
const silenceCache = new Map();
async function silence(fileKey) {
  if (!silenceCache.has(fileKey)) {
    silenceCache.set(fileKey, (async () => {
      const file = await download(fileKey);
      const { stderr } = await run('ffmpeg', ['-nostats', '-i', file, '-af', 'silencedetect=noise=-40dB:d=0.03', '-f', 'null', '-'], { maxBuffer: 16 * 1024 * 1024 });
      const dm = /Duration: (\d+):(\d+):([\d.]+)/.exec(stderr); const dur = Number(dm[1]) * 3600 + Number(dm[2]) * 60 + Number(dm[3]);
      const st = [...stderr.matchAll(/silence_start: ([\d.-]+)/g)].map((m) => Number(m[1]));
      const en = [...stderr.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]));
      const lead = st.length && st[0] <= 0.01 && en.length ? en[0] : 0;
      const trail = st.length && (st.length > en.length || (en.length && en.at(-1) >= dur - 0.02)) ? Math.max(0, dur - Math.max(0, st.at(-1))) : 0;
      return { leadMs: Math.round(lead * 1000), tailMs: Math.round(trail * 1000), durationMs: Math.round(dur * 1000) };
    })().catch((e) => { silenceCache.delete(fileKey); throw e; }));
  }
  return silenceCache.get(fileKey);
}

// ── 굽기(bake): 줄마다 앞뒤 깎기·페이드를 적용하고 시작 시각대로 섞은(겹침 포함) 전체를 줄 경계에서 다시 잘라 올린다 ──
// plan.slots: [{ i, start, len, trimIn, trimOut, fadeIn, fadeOut, sliceStart, sliceEnd }] (모두 ms, 대사 시작 기준). 줄 구조·자막·cue는 그대로이고 음원과 길이만 바뀐다.
const backupDir = join(here, 'backups');
async function bake(key, plan) {
  const { stdout } = await run('rk', ['--json', 'asset', 'get', key], { cwd: root, maxBuffer: 16 * 1024 * 1024 });
  const data = JSON.parse(stdout).data;
  mkdirSync(backupDir, { recursive: true });
  const backup = join(backupDir, `${key}.${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  writeFileSync(backup, JSON.stringify(data)); // 굽기 전 대사 데이터(옛 fileKey 포함) — 복원에 쓴다
  const slots = plan.slots;
  const dir = join(cacheDir, 'bake-' + Date.now()); mkdirSync(dir, { recursive: true });
  const inputs = [], chains = [];
  for (const [n, sl] of slots.entries()) {
    const line = data.lines[sl.i]; if (!line?.fileKey) throw new Error(`${key}: 줄 ${sl.i}에 음원이 없습니다`);
    const info = await silence(line.fileKey); const src = await download(line.fileKey);
    const len = info.durationMs - sl.trimIn - sl.trimOut;
    if (len < 50) throw new Error(`${key}[${sl.i}]: 깎고 남은 길이가 너무 짧습니다`);
    inputs.push('-i', src);
    const f = [`aformat=sample_rates=48000:channel_layouts=stereo`, `atrim=start=${sl.trimIn / 1000}:end=${(info.durationMs - sl.trimOut) / 1000}`, 'asetpts=PTS-STARTPTS'];
    if (sl.fadeIn > 0) f.push(`afade=t=in:st=0:d=${Math.min(sl.fadeIn, len) / 1000}`);
    if (sl.fadeOut > 0) f.push(`afade=t=out:st=${Math.max(0, len - sl.fadeOut) / 1000}:d=${Math.min(sl.fadeOut, len) / 1000}`);
    f.push(`adelay=${Math.round(sl.start)}:all=1`);
    chains.push(`[${n}:a]${f.join(',')}[a${n}]`);
  }
  const mix = join(dir, 'mix.wav');
  const graph = `${chains.join(';')};${slots.map((_, n) => `[a${n}]`).join('')}amix=inputs=${slots.length}:normalize=0:duration=longest:dropout_transition=0,alimiter=limit=0.97:level=0[out]`;
  await run('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', graph, '-map', '[out]', '-ar', '48000', mix], { maxBuffer: 16 * 1024 * 1024 });
  const results = [];
  for (const sl of slots) {
    const ms = Math.round(sl.sliceEnd - sl.sliceStart); if (ms < 20) throw new Error(`${key}[${sl.i}]: 조각이 너무 짧습니다`);
    const out = join(dir, `${key}.${sl.i}.mp3`);
    await run('ffmpeg', ['-y', '-loglevel', 'error', '-ss', (sl.sliceStart / 1000).toFixed(3), '-t', (ms / 1000).toFixed(3), '-i', mix, '-c:a', 'libmp3lame', '-q:a', '2', out]);
    const up = JSON.parse((await run('rk', ['--json', 'upload', out], { cwd: root })).stdout);
    data.lines[sl.i].fileKey = up.key; data.lines[sl.i].durationMs = ms; results.push({ line: sl.i, durationMs: ms });
  }
  const dataFile = join(dir, `${key}.json`); writeFileSync(dataFile, JSON.stringify(data));
  await run('rk', ['--json', 'asset', 'update', key, '--data', `@${dataFile}`], { cwd: root, maxBuffer: 16 * 1024 * 1024 });
  assetCache.delete(key);
  // 굽힌 간격은 gaps.json에서 뺀다(정적 줄 길이는 남긴다).
  const gaps = readGaps(); const d = (listing ?? buildListing()).find((x) => x.key === key);
  if (gaps[key]) { for (const i of Object.keys(gaps[key])) if (!d.lines[i]?.pause) delete gaps[key][i]; if (!Object.keys(gaps[key]).length) delete gaps[key]; writeFileSync(gapsFile, JSON.stringify(gaps, null, 2) + '\n'); }
  return { baked: results, backup: backup.replace(root, ''), gaps };
}
function listBackups(key) { return existsSync(backupDir) ? readdirSync(backupDir).filter((f) => f.startsWith(key + '.') && f.endsWith('.json')).sort().reverse() : []; }
async function restore(key, file) {
  if (!listBackups(key).includes(file)) throw new Error('백업을 찾을 수 없습니다');
  await run('rk', ['--json', 'asset', 'update', key, '--data', `@${join(backupDir, file)}`], { cwd: root, maxBuffer: 16 * 1024 * 1024 });
  assetCache.delete(key);
}

// ── 저장 검증 ──
function cleanGaps(body) {
  const items = (listing ?? buildListing());
  const out = {};
  for (const [key, map] of Object.entries(body ?? {})) {
    const d = items.find((x) => x.key === key);
    if (!d) throw new Error(`알 수 없는 대사: ${key}`);
    for (const [i, ms] of Object.entries(map)) {
      const n = Number(i); const line = d.lines[n];
      if (!line || !Number.isInteger(n)) throw new Error(`${key}: 줄 ${i}가 없습니다`);
      if (!Number.isFinite(ms) || ms < 0 || ms > 60000) throw new Error(`${key}[${i}]: 0~60000ms 범위를 벗어났습니다`);
      if (n === d.lines.length - 1 && !line.pause) continue; // 마지막 줄 뒤에는 간격이 없다
      (out[key] ??= {})[n] = Math.round(ms / 10) * 10;
    }
  }
  return Object.fromEntries(Object.keys(out).sort().map((k) => [k, Object.fromEntries(Object.entries(out[k]).sort((a, b) => a[0] - b[0]))]));
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mp3': 'audio/mpeg' };
const json = (res, code, v) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(v)); };
createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'); const path = decodeURIComponent(u.pathname);
  try {
    if (path === '/' || path === '/index.html') { res.writeHead(200, { 'Content-Type': TYPES['.html'], 'Cache-Control': 'no-store' }); return createReadStream(join(here, 'index.html')).pipe(res); }
    if (path === '/api/dialogues') { if (u.searchParams.get('reload')) listing = null; listing ??= buildListing(); return json(res, 200, { items: listing, gaps: readGaps() }); }
    if (path === '/api/audio') return json(res, 200, await assetLines(u.searchParams.get('key')));
    if (path === '/api/silence') return json(res, 200, await silence(u.searchParams.get('k')));
    if (path === '/api/bake' && req.method === 'POST') {
      let body = ''; for await (const c of req) { body += c; if (body.length > 1e6) throw new Error('too large'); }
      const { key, plan } = JSON.parse(body);
      if (!listing?.some((d) => d.key === key) || !Array.isArray(plan?.slots) || !plan.slots.length) throw new Error('잘못된 요청');
      for (const s of plan.slots) for (const f of ['i', 'start', 'trimIn', 'trimOut', 'fadeIn', 'fadeOut', 'sliceStart', 'sliceEnd']) if (!Number.isFinite(s[f]) || s[f] < 0 || s[f] > 600000) throw new Error('잘못된 값');
      return json(res, 200, await bake(key, plan));
    }
    if (path === '/api/backups') return json(res, 200, listBackups(u.searchParams.get('key') ?? ''));
    if (path === '/api/restore' && req.method === 'POST') {
      let body = ''; for await (const c of req) body += c; const { key, file } = JSON.parse(body);
      if (!listing?.some((d) => d.key === key)) throw new Error('잘못된 요청'); await restore(key, file); return json(res, 200, { restored: file });
    }
    if (path === '/api/file') {
      const file = await download(u.searchParams.get('k'));
      res.writeHead(200, { 'Content-Type': TYPES['.mp3'], 'Content-Length': statSync(file).size, 'Cache-Control': 'max-age=3600' });
      return createReadStream(file).pipe(res);
    }
    if (path === '/api/gaps' && req.method === 'POST') {
      let body = ''; for await (const c of req) { body += c; if (body.length > 1e6) throw new Error('too large'); }
      const clean = cleanGaps(JSON.parse(body));
      writeFileSync(gapsFile, JSON.stringify(clean, null, 2) + '\n');
      return json(res, 200, { saved: Object.values(clean).reduce((n, m) => n + Object.keys(m).length, 0), gaps: clean });
    }
    res.writeHead(404); res.end('not found');
  } catch (e) { json(res, 500, { error: String(e.message ?? e).slice(0, 300) }); }
}).listen(port, '127.0.0.1', () => console.log(`대사 간격 실험실: http://localhost:${port}`));
