#!/usr/bin/env node
// 힌트코드 스티커 인쇄판: 화면의 힌트 코드 배지(site/src/components/ui/HintCode.tsx)와 같은 모양을 A4 스티커 용지에 늘어놓는다.
//   node tools/hint-stickers/serve.mjs [포트=5184]   → http://localhost:5184
// 기본은 흰 바탕. 보너스 FUEL은 오른쪽이 직각인 사다리꼴(아랫변 50 · 윗변 36 · 높이 25 mm, 화면에서 바꿀 수 있음)로 그리고 바깥선이 곧 자르는 선이다.
// 같은 틀에 HINT 없이 글자만 넣는 문구 스티커도 만든다(기본: 알렉스 색 「세 번 눌러 / 빛을 밝히도록.」 →), 버튼용 원 스티커도(기본: 지름 40 mm, 파랑 START).
// 별자리 필름(「별자리 필름.pdf」 1~2쪽)의 이름 8개를 필름과 같은 크기·글꼴(Kefa III)로, 배경 없이 빨간 글자만 같이 뽑는다.
// 코드마다 장수·색을 정하고 크기(mm)·판 색(어두운/밝은)을 고른 뒤 「인쇄」(Chrome 인쇄 → PDF 저장 또는 프린터).
// 코드 목록은 tools/roomkit/author.mjs의 hint(...)·FUEL과 맞춘다(index.html의 CODES). 배지 모양을 바꾸면 index.html의 kranox도 같이 고친다.
import { createServer } from 'node:http';
import { createReadStream, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.argv[2]) || 5184;
const FILES = {
  '/': [join(here, 'index.html'), 'text/html; charset=utf-8'],
  '/orbitron.woff2': [join(here, '../../site/src/assets/fonts/orbitron.woff2'), 'font/woff2'],
};
// 문구 스티커(한글)는 Orbit. 원본(gitignore된 site/fonts-src/)이 있으면 그것을, 없으면 화면용 서브셋을 쓴다(서브셋에 없는 글자는 다른 글꼴로 나온다).
const orbitFull = join(here, '../../site/fonts-src/orbit/Orbit-Regular.ttf');
FILES['/orbit'] = existsSync(orbitFull) ? [orbitFull, 'font/ttf'] : [join(here, '../../site/src/assets/fonts/orbit-regular.woff2'), 'font/woff2'];

// 별자리 이름은 필름과 같은 글꼴 Kefa III(macOS 기본 글꼴)로 쓴다.
FILES['/kefa'] = ['/System/Library/Fonts/Supplemental/KefaIII.ttf', 'font/ttf'];

// 이름표 배치(크기·자리)를 화면의 「이 배치를 파일로 저장」이 name-layout.json에 쓴다 — 다음에 열면(브라우저가 달라도) 기본값이 된다.
const LAYOUT = join(here, 'name-layout.json');
createServer((req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  if (path === '/layout.json') {
    if (req.method === 'POST') {
      let body = '';
      req.on('data', (c) => { body += c; });
      req.on('end', () => {
        try { writeFileSync(LAYOUT, JSON.stringify(JSON.parse(body), null, 2) + '\n'); res.writeHead(200); res.end('ok'); }
        catch (e) { res.writeHead(400); res.end(String(e)); }
      });
      return;
    }
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(existsSync(LAYOUT) ? readFileSync(LAYOUT) : '{}');
    return;
  }
  const hit = FILES[new URL(req.url, 'http://x').pathname];
  if (!hit || !existsSync(hit[0])) { res.writeHead(404); res.end('없음'); return; }
  res.writeHead(200, { 'content-type': hit[1], 'cache-control': 'no-store' });
  createReadStream(hit[0]).pipe(res);
}).listen(port, () => console.log(`힌트코드 스티커: http://localhost:${port}`));
