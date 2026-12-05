#!/usr/bin/env node
// 마인드맵 편집기: 알렉스 2부 마인드맵(A3 인쇄)을 고치면서, 별자리 필름 8장(A4 인쇄, 필름 PDF 첫 두 장)을 실제 크기로 얹어 이동·회전해 맞춰 본다.
//   node tools/mindmap-lab/serve.mjs [포트=5183]   → http://localhost:5183
// 원본 그림은 assets/mindmap.png(화면에서 새 그림을 끌어다 놓으면 바뀌고, 옛 그림은 assets/backups/에 남는다).
// 편집 내용(오려 옮긴 조각·펜·지우개·글자)과 필름 위치는 state.json에 저장하고, 내보낸 PNG는 out/에 쓴다.
// 필름 그림 assets/films/*.jpg는 필름 PDF 1~2쪽에 박힌 그림을 그대로 뽑은 것이다(`pdfimages -f 1 -l 2 -j 필름.pdf c`).
// 한 장에 146.2 × 92.1 mm로 놓여 있으며 이 치수는 index.html의 FILMS에 적혀 있다.
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync, copyFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.argv[2]) || 5183;
const stateFile = join(here, 'state.json');
const mindmapFile = join(here, 'assets/mindmap.png');
const outDir = join(here, 'out');
const backupDir = join(here, 'assets/backups');

const TYPES = { '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json' };

function readBody(req, limit = 64 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new Error('너무 큼')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function writeAtomic(file, data) {
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, data);
  renameSync(tmp, file);
}

const stamp = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const isPng = (buf) => buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const send = (code, body, type = 'application/json') => {
    res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' });
    res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
  };
  try {
    if (url.pathname === '/api/state') {
      if (req.method === 'GET') return send(200, existsSync(stateFile) ? readFileSync(stateFile, 'utf8') : '{}');
      if (req.method === 'PUT') {
        const body = (await readBody(req)).toString('utf8');
        JSON.parse(body); // 깨진 JSON은 저장하지 않는다
        writeAtomic(stateFile, body.endsWith('\n') ? body : `${body}\n`);
        return send(200, { ok: true });
      }
    }
    if (url.pathname === '/api/mindmap' && req.method === 'PUT') {
      const buf = await readBody(req);
      if (!isPng(buf)) return send(400, { error: 'PNG만 받습니다' });
      mkdirSync(backupDir, { recursive: true });
      const backup = join(backupDir, `mindmap-${stamp()}.png`);
      if (existsSync(mindmapFile)) copyFileSync(mindmapFile, backup);
      writeAtomic(mindmapFile, buf);
      return send(200, { ok: true, backup: backup.slice(here.length) });
    }
    if (url.pathname === '/api/export' && req.method === 'PUT') {
      const name = (url.searchParams.get('name') || '').replace(/[^\w.\-가-힣]/g, '');
      if (!/\.png$/.test(name)) return send(400, { error: '이름이 .png로 끝나야 합니다' });
      const buf = await readBody(req);
      if (!isPng(buf)) return send(400, { error: 'PNG가 아닙니다' });
      mkdirSync(outDir, { recursive: true });
      writeAtomic(join(outDir, name), buf);
      return send(200, { ok: true, path: `tools/mindmap-lab/out/${name}` });
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, { error: 'method' });

    // 정적 파일: index.html과 assets/ 아래만
    const rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
    const file = normalize(join(here, rel));
    if (!(rel === 'index.html' || rel.startsWith('assets/')) || !file.startsWith(here) || !existsSync(file) || !statSync(file).isFile()) {
      return send(404, { error: 'not found' });
    }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    createReadStream(file).pipe(res);
  } catch (e) {
    send(500, { error: String(e?.message || e) });
  }
});

server.listen(port, () => console.log(`마인드맵 편집기: http://localhost:${port}`));
