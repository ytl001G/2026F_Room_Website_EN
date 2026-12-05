#!/usr/bin/env node
// 자막 나눔 편집기: 엔딩 자막(메인, sp-end 줄) 중 두 줄로 넘어가는 줄을 보여 주고, 글자 사이를 눌러 두 번에 나눠 띄울 지점을 정한다.
//   node tools/subtitle-lab/serve.mjs [포트=5182]   → http://localhost:5182
// 대사·자막은 `node tools/roomkit/author.mjs --export`에서, 줄 길이(뒷부분으로 넘어가는 시각의 기준)는 서버 대사 애셋(`rk asset get`, 읽기 전용)에서 읽는다.
// 저장은 tools/roomkit/subtitle-splits.json만 쓴다 — 서버 반영은 테마 적용(author.mjs)으로 따로 한다.
import { createServer } from 'node:http';
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const here = fileURLToPath(new URL('.', import.meta.url));
const root = fileURLToPath(new URL('../../', import.meta.url));
const splitsFile = join(root, 'tools/roomkit/subtitle-splits.json');
const fontFile = join(root, 'site/src/assets/fonts/orbit-regular.woff2');
const port = Number(process.argv[2]) || 5182;

const readSplits = () => (existsSync(splitsFile) ? JSON.parse(readFileSync(splitsFile, 'utf8')) : {});

// 엔딩 자막이 붙은 대사(줄 HTML에 sp-end가 있는 것)만, 정의 순서대로.
function listing() {
  const out = execFileSync('node', ['tools/roomkit/author.mjs', '--export'], { cwd: root, maxBuffer: 256 * 1024 * 1024, encoding: 'utf8', shell: false });
  const def = JSON.parse(out);
  return def.assets
    .filter((a) => a.kind === 'dialogue' && a.data.lines.some((l) => /\bsp-end\b/.test(l.subtitleHtml)))
    .map((a) => ({
      key: a.key,
      name: a.name,
      lines: a.data.lines.map((l, i) => ({
        i,
        end: /\bsp-end\b/.test(l.subtitleHtml),
        who: /class="sp sp-(\w+)/.exec(l.subtitleHtml)?.[1] ?? '',
        speaker: /data-name="([^"]*)"/.exec(l.subtitleHtml)?.[1] ?? '',
        text: l.subtitleHtml.replace(/<[^>]+>/g, ''),
        authoredMs: l.durationMs,
      })),
    }));
}

// 서버에 붙은 실제 줄 길이(음원 길이). 못 읽으면 정의의 추정 길이를 쓴다.
async function serverMs(key) {
  try {
    const { stdout } = await run('rk', ['--json', 'asset', 'get', key], { cwd: root, maxBuffer: 16 * 1024 * 1024, shell: process.platform === 'win32' });
    return JSON.parse(stdout).data.lines.map((l) => l.durationMs);
  } catch {
    return null;
  }
}

const send = (res, code, body, type = 'application/json; charset=utf-8') => {
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'GET' && url.pathname === '/') return send(res, 200, readFileSync(join(here, 'index.html')), 'text/html; charset=utf-8');
    if (req.method === 'GET' && url.pathname === '/orbit.woff2') return send(res, 200, readFileSync(fontFile), 'font/woff2');
    if (req.method === 'GET' && url.pathname === '/api/lines') {
      const items = listing();
      await Promise.all(items.map(async (d) => {
        const ms = await serverMs(d.key);
        d.lines.forEach((l) => { l.ms = ms?.[l.i] ?? l.authoredMs; });
      }));
      return send(res, 200, { items, splits: readSplits() });
    }
    if (req.method === 'POST' && url.pathname === '/api/splits') {
      let body = '';
      for await (const chunk of req) body += chunk;
      const next = JSON.parse(body);
      // 모양만 확인한다(대사와 맞는지는 author.mjs가 빌드할 때 점검한다).
      for (const [key, table] of Object.entries(next)) {
        if (!/^dlg\./.test(key) || typeof table !== 'object') throw new Error(`잘못된 대사 키 ${key}`);
        for (const [i, sp] of Object.entries(table)) {
          if (!/^\d+$/.test(i) || !Number.isInteger(sp?.at) || sp.at <= 0 || !Number.isInteger(sp?.ms) || sp.ms < 0) throw new Error(`잘못된 지점 ${key} ${i}`);
        }
      }
      const sorted = Object.fromEntries(Object.entries(next).filter(([, t]) => Object.keys(t).length).sort(([a], [b]) => a.localeCompare(b)));
      const tmp = `${splitsFile}.tmp`;
      writeFileSync(tmp, `${JSON.stringify(sorted, null, 2)}\n`);
      renameSync(tmp, splitsFile);
      return send(res, 200, { ok: true });
    }
    send(res, 404, { error: 'not found' });
  } catch (e) {
    send(res, 500, { error: String(e?.message ?? e) });
  }
}).listen(port, () => console.log(`자막 나눔 편집기: http://localhost:${port}`));
