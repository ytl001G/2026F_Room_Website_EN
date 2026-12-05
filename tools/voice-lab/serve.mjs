#!/usr/bin/env node
// 목소리 피치 실험실: 2부 후반 대사집을 재생하며 비아·릴리·오펠리아 목소리의 피치를 따로 조절해 들어 본다.
//   node tools/voice-lab/serve.mjs [포트=5180]   → http://localhost:5180
// 피치 변환은 ffmpeg(rubberband 필터)가 한다. 서버는 로컬 녹음(media/dialogue/cast/<화자>/<번호>.mp3)과 대본(media/dialogue/cast/대본.tsv)만 읽는다. 아무것도 쓰거나 올리지 않는다.
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { existsSync, readFileSync, statSync, createReadStream } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const cast = fileURLToPath(new URL('../../media/dialogue/cast/', import.meta.url));
const port = Number(process.argv[2]) || 5180;

// 피치 변환: ffmpeg의 Rubber Band 필터(속도는 그대로, 위상 보정이 좋아 SoundTouch의 '버벅임'이 없다)로 미리 렌더링한다. 같은 (파일, 반음, formant) 조합은 메모리에 보관한다.
let lastState = null;
const rendered = new Map();
function shift(rel, semi, formant) {
  const key = `${rel}|${semi}|${formant}`;
  if (!rendered.has(key)) {
    rendered.set(key, new Promise((resolve, reject) => {
      const filter = `rubberband=pitch=${Math.pow(2, semi / 12).toFixed(6)}:pitchq=quality${formant ? ':formant=preserved' : ''}`;
      const args = ['-v', 'error', '-i', join(cast, rel), '-af', filter, '-f', 'wav', '-'];
      execFile('ffmpeg', args, { encoding: 'buffer', maxBuffer: 64 * 1024 * 1024 }, (err, out, errOut) => (err ? reject(new Error(String(errOut || err))) : resolve(out)));
    }));
    rendered.get(key).catch(() => rendered.delete(key));
  }
  return rendered.get(key);
}

function playlist() {
  const rows = readFileSync(join(cast, '대본.tsv'), 'utf8').split(/\r?\n/).slice(1).filter(Boolean);
  // 장면 열에 장면 이름 대신 녹음 메모가 들어 있는 줄이 있어, 같은 파트의 '숫자. 이름' 장면을 파트 전체에 쓴다.
  const sceneOf = {};
  for (const r of rows) { const [no, , , , scene] = r.split('\t'); const m = /^(\d+)-/.exec(no ?? ''); if (m && /^\d+\./.test(scene ?? '') && !sceneOf[m[1]]) sceneOf[m[1]] = scene.trim(); }
  return rows.map((r) => {
    const [no, speaker, text, note, scene] = r.split('\t');
    const m = /^(\d+)-(\d+)/.exec(no ?? '');
    if (!m) return null;
    const file = existsSync(join(cast, speaker ?? '', `${no}.mp3`)) ? `/audio/${speaker}/${no}.mp3` : null;
    return { no, part: Number(m[1]), seq: Number(m[2]), speaker, text: (text ?? '').trim(), scene: sceneOf[m[1]] ?? `파트 ${m[1]}`, file };
  }).filter(Boolean).sort((a, b) => a.part - b.part || a.seq - b.seq);
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mp3': 'audio/mpeg', '.json': 'application/json; charset=utf-8' };
createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const send = (file) => {
    if (!existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    createReadStream(file).pipe(res);
  };
  if (url === '/' || url === '/index.html') return send(join(here, 'index.html'));
  if (url === '/state') { // 페이지가 지금 값(피치·음색 유지)을 알려 준다 — 결정값을 복사해 붙이지 않아도 읽을 수 있게.
    if (req.method === 'POST') {
      let body = ''; req.on('data', (c) => { body += c; if (body.length > 10000) req.destroy(); });
      req.on('end', () => { try { lastState = { ...JSON.parse(body), at: new Date().toISOString() }; res.writeHead(204); } catch { res.writeHead(400); } res.end(); });
      return;
    }
    res.writeHead(200, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store' }); return res.end(JSON.stringify(lastState));
  }
  if (url === '/shift') {
    const q = new URL(req.url, 'http://x').searchParams;
    const rel = normalize(String(q.get('f') ?? '').replace(/^\/audio\//, ''));
    const semi = Math.round(Number(q.get('semi')) * 100) / 100;
    if (!rel || !join(cast, rel).startsWith(cast) || !existsSync(join(cast, rel)) || !Number.isFinite(semi) || Math.abs(semi) > 12) { res.writeHead(400); return res.end('bad request'); }
    shift(rel, semi, q.get('formant') === '1').then((wav) => { res.writeHead(200, { 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store' }); res.end(wav); },
      (e) => { res.writeHead(500); res.end(String(e.message).slice(0, 300)); });
    return;
  }
  if (url === '/playlist.json') { res.writeHead(200, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store' }); return res.end(JSON.stringify(playlist())); }
  if (url.startsWith('/audio/')) {
    const file = normalize(join(cast, url.slice('/audio/'.length)));
    if (!file.startsWith(cast)) { res.writeHead(403); return res.end(); }
    return send(file);
  }
  res.writeHead(404); res.end('not found');
}).listen(port, '127.0.0.1', () => console.log(`목소리 피치 실험실: http://localhost:${port}`));
