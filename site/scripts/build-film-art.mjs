// 릴리의 고백 영상 그림을 다시 그린다: scripts/film-art.html(캔버스에 파스텔 획으로 그리는 화가)을 브라우저로 띄워
// src/assets/film/scene-1..5.webp로 저장한다. 3번(새벽)은 배경 scene-3.webp와 투명 층 넷(cropBox만 잘라 낸다): 다섯의 몸 scene-3-group.webp, 오른팔·왼팔 scene-3-armr·arml.webp, 앞 언덕 scene-3-front.webp. 다섯이 손을 놓고 멀어질 때 쓰는 수치(띠·어깨·옮길 거리·팔 내리는 각도·길이)는 scene-3-spread.json으로 함께 나온다(ConfessionFilm이 읽는다). 4번은 고개 떨군 scene-4-bow.webp가 더 있다. 2번(방)은 벽에 뜬 그림자 수별로 scene-2.webp(0) · scene-2-1..4.webp(릴리·알렉스·오펠리아·노아 차례로 는다). 그림을 고치면(film-art.html) 다시 돌리고 산출물을 커밋한다.
//   node scripts/build-film-art.mjs [장면 이름...]   (예: 3, 2-1)
// playwright는 site에 없으면 phone/node_modules 것을 쓴다(브라우저만 필요하다).
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(here, '../src/assets/film');
const loadPlaywright = () => {
  for (const base of [resolve(here, '..'), resolve(here, '../../phone')]) {
    try { return createRequire(`${base}/`)('playwright'); } catch { /* 다음 후보 */ }
  }
  throw new Error('playwright를 찾지 못했습니다 (phone에서 npm install).');
};
const { chromium } = loadPlaywright();
const scenes = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => { throw e; });
  for (const n of scenes.length ? scenes : ['1', '2', '2-1', '2-2', '2-3', '2-4', '3', '3-group', '3-armr', '3-arml', '3-front', '4', '4-bow', '5']) {
    const [scene, ...rest] = n.split('-'), sub = rest.join('-'); // 2-N = 방 그림(그림자 N개), 3-group·armr·arml = 새벽의 다섯(몸·오른팔·왼팔), 3-front = 새벽의 앞 언덕 층, 4-bow = 고개 떨군 릴리
    await page.goto(`${pathToFileURL(resolve(here, 'film-art.html'))}?scene=${scene}&shadows=${sub}&part=${sub}`);
    await page.waitForFunction('window.done === true', null, { timeout: 120000 });
    const url = await page.evaluate(() => window.outCanvas.toDataURL('image/webp', 0.82));
    const file = resolve(outDir, `scene-${n}.webp`);
    const bytes = Buffer.from(url.split(',')[1], 'base64');
    writeFileSync(file, bytes);
    const box = await page.evaluate(() => window.cropBox);
    const info = await page.evaluate(() => window.dawnInfo);
    if (info) writeFileSync(resolve(outDir, 'scene-3-spread.json'), `${JSON.stringify(info, null, 1)}
`);
    console.log(`scene-${n}.webp ${(bytes.length / 1024).toFixed(0)} KB${box ? ` cropBox ${box}` : ''}`);
  }
} finally {
  await browser.close();
}
