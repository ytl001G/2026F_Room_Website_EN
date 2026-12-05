import assert from 'node:assert/strict';
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';
import { sourcePath } from '../build/upstream-hintphone.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
const server = await createServer({
  root,
  server: { host: '127.0.0.1', port: 0, strictPort: false },
  plugins: [
    {
      name: 'parity-original-fixture',
      configureServer(s) {
        s.middlewares.use('/__react-original.html', (_req, res) => {
          res.setHeader('Content-Type', 'text/html');
          res.end(
            '<!doctype html><html lang=ko><head><meta charset=utf-8></head><body><div id=root></div><script type=module>import {mountOriginalHintphone} from "/src/originalRuntime.ts";mountOriginalHintphone(document.getElementById("root"));</script></body></html>',
          );
        });
        s.middlewares.use('/__lifecycle.html', (_req, res) => {
          res.setHeader('Content-Type', 'text/html');
          res.end(
            '<!doctype html><html><head><title>Lifecycle</title></head><body><div id=host></div></body></html>',
          );
        });
        s.middlewares.use('/__original-hintphone.html', (_req, res) => {
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(readFileSync(sourcePath));
        });
      },
    },
  ],
});
await server.listen();
const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
const executablePath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
  (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);
const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ['--no-sandbox'],
});
const errors = [],
  fixed = Date.parse('2026-11-06T00:00:00Z');
let checks = 0;
async function open(path) {
  const context = await browser.newContext({
    viewport: { width: 1400, height: 1000 },
    colorScheme: 'dark',
  });
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(`${path}: ${error.message}`));
  await page.route('https://fonts.googleapis.com/**', (route) => route.abort());
  await page.clock.install({ time: new Date(fixed) });
  await page.clock.pauseAt(new Date(fixed + 1000));
  await page.goto(origin + path, { waitUntil: 'domcontentloaded' });
  await page.locator('#pv-screen').waitFor({ state: 'attached' });
  return page;
}
const original = await open('/__original-hintphone.html'),
  react = await open('/__react-original.html');
const pages = [original, react];
async function both(action) {
  for (const p of pages) await action(p);
}
async function compare(label, screenshot = false) {
  const snapshots = await Promise.all(
    pages.map((p) => p.locator('#proto').evaluate((el) => el.outerHTML)),
  );
  assert.ok(snapshots[1] === snapshots[0], `${label}: DOM differs`);
  const edits = await Promise.all(
    pages.map((p) =>
      p.evaluate(() => ({
        style: document.head.querySelector('style:last-of-type')?.textContent,
        settings: localStorage.getItem('hintphone-edit-v1'),
      })),
    ),
  );
  assert.deepEqual(
    edits[1],
    edits[0],
    `${label}: editor style/storage differs`,
  );
  if (screenshot) {
    const images = await Promise.all(
      pages.map((p) =>
        p.locator('#proto').screenshot({ animations: 'disabled' }),
      ),
    );
    const left = PNG.sync.read(images[0]),
      right = PNG.sync.read(images[1]);
    assert.equal(right.width, left.width);
    assert.equal(right.height, left.height);
    // Chromium may rasterize rotated SVG edges a few RGB levels differently.
    // DOM and source hashes above remain exact; ignore only perceptual AA noise.
    const different = pixelmatch(
      left.data,
      right.data,
      null,
      left.width,
      left.height,
      { threshold: 0.1, includeAA: false },
    );
    if (different) {
      writeFileSync('/tmp/hintphone-diff-original.png', images[0]);
      writeFileSync('/tmp/hintphone-diff-react.png', images[1]);
    }
    assert.equal(different, 0, `${label}: visual pixels differ`);
  }
  checks++;
  console.log(
    `PASS ${label}${screenshot ? ' (exact DOM + visual match)' : ''}`,
  );
}
async function advance(ms) {
  await both((p) => p.clock.runFor(ms));
}
async function control(label) {
  await both((p) =>
    p
      .locator('#pv-ctl')
      .getByRole('button', { name: label, exact: true })
      .dispatchEvent('click'),
  );
}
async function act(action) {
  await both((p) =>
    p
      .locator(`#pv-screen [data-act="${action}"]`)
      .first()
      .dispatchEvent('click'),
  );
}
async function code(value) {
  await both(async (p) => {
    await p.locator('#pv-in').fill(value);
    await p.locator('#pv-screen [data-act=bhint]').dispatchEvent('click');
  });
}
try {
  assert.equal(await react.locator('#root > main').count(), 1);
  assert.equal(await react.locator('iframe').count(), 0);
  await compare('initial screen and exact assets', true);
  await code('0000');
  await compare('pre-start example hint');
  await act('hpx');
  await act('start');
  await compare('Start and timer');
  await control('안전 모드 가동');
  await compare('safe-mode animation');
  await advance(5500);
  await compare('Lily first goal', true);
  await act('map');
  await compare('ship map', true);
  await act('mapx');
  await act('kb');
  await compare('code keyboard');
  await both((p) => p.locator('#pv-in').fill(''));
  for (const key of 'ABCD') await act(`k:${key}`);
  await act('bhint');
  await compare('original ABCD hint');
  await act('next');
  await compare('next hint');
  await act('next');
  await act('ans');
  await compare('answer reveal');
  await act('hpx');
  await control('연결 끊김');
  await compare('disconnect overlay');
  await control('다시 연결');
  await both((p) => p.locator('#pv-pause').dispatchEvent('click'));
  await advance(3000);
  await compare('pause freezes timers');
  await both((p) => p.locator('#pv-pause').dispatchEvent('click'));
  await control('목표 완료');
  await advance(2000);
  await compare('next goal and progress');
  await act('chat');
  await compare('operator chat');
  await both(async (p) => {
    await p.locator('#pv-chatin').fill('테스트 메시지');
    await p.locator('#pv-chat').evaluate((form) => form.requestSubmit());
  });
  await compare('chat send and unread');
  await advance(3000);
  await compare('operator reply');
  await act('home');
  await both((p) =>
    p.locator('#pv-ed').evaluate((el) => {
      el.open = true;
      el.dispatchEvent(new Event('toggle'));
    }),
  );
  await both(async (p) => {
    const row = p
      .locator('#pv-ed-text .ed-row')
      .filter({ has: p.locator('small', { hasText: /^Current goal$/ }) });
    await row.locator('input').fill('지금 할 일');
  });
  await compare('text editor and local persistence');
  await both(async (p) => {
    await p.locator('#pv-ed [data-ed=color]').dispatchEvent('click');
    await p
      .locator('#pv-ed-color input')
      .first()
      .evaluate((input) => {
        input.value = '#00ff00';
        input.dispatchEvent(new Event('input'));
      });
  });
  await compare('color editor');
  await both(async (p) => {
    await p.locator('#pv-ed [data-ed=size]').dispatchEvent('click');
    await p
      .locator('#pv-ed-size input')
      .first()
      .evaluate((input) => {
        input.value = '45';
        input.dispatchEvent(new Event('input'));
      });
  });
  await compare('size editor');
  await both(async (p) => {
    await p.locator('#pv-ed-io').fill(
      JSON.stringify({
        text: { 'Current goal': '가져온 목표' },
        color: { '--c1': '#123456' },
        size: { '#proto .goal': 24 },
      }),
    );
    await p.locator('#pv-ed-in').dispatchEvent('click');
  });
  await compare('editor JSON import');
  await both((p) => p.locator('#pv-ed-reset').dispatchEvent('click'));
  await both((p) =>
    p.locator('#pv-ed').evaluate((el) => {
      el.open = false;
    }),
  );
  for (const wifi of ['0', '1', '2', '3']) {
    await both((p) =>
      p.locator(`#pv-wifi [data-wifi="${wifi}"]`).dispatchEvent('click'),
    );
    await compare(`wifi ${wifi}`);
  }
  await control('ALONE 입력 (전환부)');
  await compare('ALONE transition');
  await control('2부로 · 비아 등장');
  await compare('Vea takeover');
  await advance(9000);
  await compare('Vea main', true);
  await code('KLMN');
  await compare('part-two hint');
  await act('hpx');
  await code('PQRS');
  await compare('original pattern');
  async function pattern(path) {
    await both((p) =>
      p.locator('#pv-pat').evaluate((box, indices) => {
        const rect = box.querySelector('svg').getBoundingClientRect();
        const points = [
          [140, 140],
          ...[-90, -30, 30, 90, 150, 210].map((a) => [
            140 + 100 * Math.cos((a * Math.PI) / 180),
            140 + 100 * Math.sin((a * Math.PI) / 180),
          ]),
        ];
        const at = (n) => ({
          clientX: rect.left + (points[n][0] / 280) * rect.width,
          clientY: rect.top + (points[n][1] / 280) * rect.height,
          pointerId: 1,
          bubbles: true,
        });
        box.setPointerCapture = () => {};
        box.dispatchEvent(new PointerEvent('pointerdown', at(indices[0])));
        indices
          .slice(1)
          .forEach((n) =>
            box.dispatchEvent(new PointerEvent('pointermove', at(n))),
          );
        box.dispatchEvent(new PointerEvent('pointerup', at(indices.at(-1))));
      }, path),
    );
  }
  await pattern([0, 1, 2]);
  await compare('wrong pattern');
  await advance(1500);
  await pattern([0, 6, 5]);
  await compare('correct pattern and original story 13.5', true);
  await act('home');
  await control('행성 엔딩');
  await compare('planet ending', true);
  await control('처음부터');
  await compare('full reset');
  await act('start');
  await control('시간 종료');
  await compare('timeout');
  for (const width of [390, 768]) {
    await both((p) => p.setViewportSize({ width, height: 1000 }));
    await advance(1);
    await compare(`responsive ${width}px`, true);
  }
  for (const tab of ['flow', 'assets', 'rules', 'proto']) {
    await both((p) => p.locator(`[data-tab="${tab}"]`).dispatchEvent('click'));
    const tabs = await Promise.all(
      pages.map((p) => p.locator('.tabs').evaluate((n) => n.outerHTML)),
    );
    assert.equal(tabs[1], tabs[0]);
    checks++;
    console.log(`PASS tab ${tab}`);
  }
  const lifecycle = await browser.newPage();
  await lifecycle.route('https://fonts.googleapis.com/**', (route) =>
    route.abort(),
  );
  await lifecycle.goto(origin + '/__lifecycle.html');
  const lifecycleResult = await lifecycle.evaluate(async () => {
    const { mountOriginalHintphone } = await import('/src/originalRuntime.ts');
    const host = document.getElementById('host');
    const baselineStyles = document.head.querySelectorAll('style,link').length;
    const ids = new Set(),
      listeners = new Set();
    const native = {
      timeout: window.setTimeout,
      interval: window.setInterval,
      clearTimeout: window.clearTimeout,
      clearInterval: window.clearInterval,
      add: window.addEventListener,
      remove: window.removeEventListener,
    };
    window.setTimeout = (...args) => {
      const id = native.timeout.call(window, ...args);
      ids.add(id);
      return id;
    };
    window.setInterval = (...args) => {
      const id = native.interval.call(window, ...args);
      ids.add(id);
      return id;
    };
    window.clearTimeout = (id) => {
      ids.delete(id);
      native.clearTimeout.call(window, id);
    };
    window.clearInterval = (id) => {
      ids.delete(id);
      native.clearInterval.call(window, id);
    };
    window.addEventListener = (type, listener, options) => {
      listeners.add(listener);
      native.add.call(window, type, listener, options);
    };
    window.removeEventListener = (type, listener, options) => {
      listeners.delete(listener);
      native.remove.call(window, type, listener, options);
    };
    try {
      for (let round = 0; round < 2; round++) {
        const dispose = mountOriginalHintphone(host);
        if (host.querySelectorAll('#pv-ctl button').length !== 12)
          return 'controls duplicated or missing';
        dispose();
        if (host.childNodes.length || ids.size || listeners.size)
          return 'runtime resources leaked';
        if (
          document.head.querySelectorAll('style,link').length !== baselineStyles
        )
          return 'stylesheet leaked';
        if (document.title !== 'Lifecycle') return 'title not restored';
      }
      return 'clean';
    } finally {
      window.setTimeout = native.timeout;
      window.setInterval = native.interval;
      window.clearTimeout = native.clearTimeout;
      window.clearInterval = native.clearInterval;
      window.addEventListener = native.add;
      window.removeEventListener = native.remove;
    }
  });
  assert.equal(lifecycleResult, 'clean');
  checks++;
  console.log(
    'PASS React remount/unmount timer, listener and stylesheet cleanup',
  );
  assert.deepEqual(errors, []);
  console.log(`PASS ${checks} original/React comparisons; no runtime errors.`);
} finally {
  await browser.close();
  await server.close();
}
