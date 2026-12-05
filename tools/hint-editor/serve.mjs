#!/usr/bin/env node
// 힌트 편집기: 힌트폰 힌트(문제별 스토리카드·단계·정답·코드, 보너스 13.5)를 한눈에 보고 고쳐서 저장한다.
//   node tools/hint-editor/serve.mjs [포트=5185]   → http://localhost:5185
// 현재 값은 `node tools/roomkit/author.mjs --export`의 hint 애셋에서 읽는다(서버 접속 없음).
// 저장은 tools/hint-editor/hints.json만 쓴다 — author.mjs 반영·테마 적용은 따로 한다(편집기는 정의를 고치지 않는다).
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = fileURLToPath(new URL('../../', import.meta.url));
const savedFile = join(here, 'hints.json');
const imageDir = join(root, 'tools/roomkit/hint-images');
const fontFile = join(root, 'site/src/assets/fonts/orbit-regular.woff2');
const port = Number(process.argv[2]) || 5185;

const imageNames = () => {
  const keys = JSON.parse(readFileSync(join(imageDir, 'keys.json'), 'utf8'));
  return Object.fromEntries(Object.entries(keys).filter(([n]) => !n.startsWith('_')).map(([name, key]) => [key, name]));
};
const imageFiles = () => readdirSync(imageDir).filter((f) => /\.(png|jpe?g|webp|gif)$/i.test(f)).sort();

// author.mjs 정의의 hint 애셋 → 편집기 모양. 별칭(D·O 혼동, 같은 본문)은 원래 힌트에 묶는다.
function current() {
  const out = execFileSync('node', ['tools/roomkit/author.mjs', '--export'], { cwd: root, maxBuffer: 256 * 1024 * 1024, encoding: 'utf8' });
  const names = imageNames();
  const S = (s) => ({ html: s.textHtml ?? '', image: s.imageKey ? names[s.imageKey] ?? `(알 수 없는 키) ${s.imageKey}` : null });
  const items = [];
  const byKey = new Map();
  for (const a of JSON.parse(out).assets.filter((x) => x.kind === 'hint')) {
    const alias = /^(.*)\.alias-[a-z0-9]+$/.exec(a.key);
    if (alias && byKey.has(alias[1])) { byKey.get(alias[1]).aliases.push(a.code); continue; }
    const p = a.data.params ?? {};
    const item = p.type === 'bonus-lock'
      ? { key: a.key, type: 'bonus-lock', code: a.code, aliases: [], card: p.card, person: p.person, title: p.title, steps: a.data.steps.map(S), answer: null }
      : {
          key: a.key, type: 'hint', code: a.code, aliases: [], puzzle: p.puzzle, room: p.room, title: p.title,
          story: p.story ? { card: p.story.card, person: p.story.person ?? '', title: p.story.title, html: p.story.html } : null,
          steps: a.data.steps.map(S), answer: a.data.answer ? S(a.data.answer) : null,
        };
    items.push(item);
    byKey.set(a.key, item);
  }
  return items;
}

const send = (res, code, body, type = 'application/json; charset=utf-8') => {
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};
const IMG_TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'GET' && url.pathname === '/') return send(res, 200, readFileSync(join(here, 'index.html')), 'text/html; charset=utf-8');
    if (req.method === 'GET' && url.pathname === '/orbit.woff2') return send(res, 200, readFileSync(fontFile), 'font/woff2');
    if (req.method === 'GET' && url.pathname.startsWith('/img/')) {
      const name = basename(decodeURIComponent(url.pathname.slice(5)));
      const file = join(imageDir, name);
      if (!existsSync(file)) return send(res, 404, { error: 'no image' });
      return send(res, 200, readFileSync(file), IMG_TYPES[name.split('.').pop().toLowerCase()] ?? 'application/octet-stream');
    }
    if (req.method === 'GET' && url.pathname === '/api/hints') {
      const saved = existsSync(savedFile) ? JSON.parse(readFileSync(savedFile, 'utf8')) : null;
      return send(res, 200, { current: current(), saved, images: imageFiles() });
    }
    if (req.method === 'POST' && url.pathname === '/api/save') {
      let body = '';
      for await (const chunk of req) body += chunk;
      const next = JSON.parse(body);
      if (!Array.isArray(next?.hints)) throw new Error('hints 배열이 없습니다');
      for (const h of next.hints) {
        if (typeof h?.key !== 'string' || typeof h?.code !== 'string' || !Array.isArray(h?.steps)) throw new Error(`잘못된 힌트 ${h?.key}`);
      }
      const doc = { savedAt: new Date().toISOString(), note: '힌트 편집기 저장본 — author.mjs의 hint()/story()/보너스 정의에 반영할 값. 반영 전까지 서버·힌트폰에는 그대로다.', hints: next.hints };
      const tmp = `${savedFile}.tmp`;
      writeFileSync(tmp, `${JSON.stringify(doc, null, 2)}\n`);
      renameSync(tmp, savedFile);
      return send(res, 200, { ok: true, savedAt: doc.savedAt });
    }
    send(res, 404, { error: 'not found' });
  } catch (e) {
    send(res, 500, { error: String(e?.message ?? e) });
  }
}).listen(port, '127.0.0.1', () => console.log(`힌트 편집기: http://localhost:${port}`));
