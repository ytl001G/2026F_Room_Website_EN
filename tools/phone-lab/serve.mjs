#!/usr/bin/env node
/**
 * 힌트폰 미리보기(RoomKit Player 없이): node tools/phone-lab/serve.mjs → http://localhost:5184
 *
 * phone/ 앱을 vite로 띄우고, Player 대신 이 페이지가 iframe과 메시지를 주고받는다(phone/tests/player.mjs 하네스와 같은 방식).
 * 힌트 데이터는 서버가 아니라 tools/roomkit/author.mjs 정의(--export)에서 읽는다 — 정의를 고쳤으면 페이지를 새로고침.
 * 폰 화면에 코드를 직접 넣어도 되고, 왼쪽 목록을 눌러도 된다. 「다음」·「정답」도 정의대로 답한다.
 * 힌트 단계 그림은 tools/roomkit/hint-images/(keys.json의 저장 키 → 파일)에서 그대로 보여 준다.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from '../../phone/node_modules/vite/dist/node/index.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const PORT = Number(process.env.PORT ?? 5184);

const loadHints = () => {
  const { assets } = JSON.parse(execFileSync('node', [root + 'tools/roomkit/author.mjs', '--export'], { encoding: 'utf8', maxBuffer: 64 << 20 }));
  const keys = JSON.parse(readFileSync(root + 'tools/roomkit/hint-images/keys.json', 'utf8'));
  const fileOf = Object.fromEntries(Object.entries(keys).filter(([k]) => !k.startsWith('_')).map(([file, key]) => [key, file]));
  return assets
    .filter((a) => a.kind === 'hint' && a.code && !a.key.includes('.alias-'))
    .map((a) => ({
      key: a.key, code: a.code, name: a.name, params: a.data.params ?? {}, answer: a.data.answer ?? null,
      steps: (a.data.steps ?? []).map((s) => ({ textHtml: s.textHtml ?? '', imageUrl: s.imageKey && fileOf[s.imageKey] ? `/__phone-lab/img/${fileOf[s.imageKey]}` : null })),
    }));
};

const page = `<!doctype html><meta charset="utf-8"><title>힌트폰 미리보기</title>
<style>
  body { margin: 0; display: flex; gap: 20px; padding: 16px; background: #1b1c1f; color: #e8e8ea; font: 14px/1.4 system-ui, sans-serif; height: 100vh; box-sizing: border-box; }
  aside { width: 300px; overflow: auto; flex: none; }
  h1 { font-size: 16px; margin: 0 0 4px; } p.note { color: #9a9ca3; margin: 0 0 12px; font-size: 12.5px; }
  button { display: block; width: 100%; text-align: left; margin: 0 0 6px; padding: 7px 10px; border: 1px solid #3a3c42; border-radius: 8px; background: #26282d; color: inherit; cursor: pointer; font: inherit; }
  button:hover { border-color: #8a8d96; } button b { font-family: ui-monospace, monospace; margin-right: 8px; }
  button small { color: #9a9ca3; }
  iframe { border: 0; width: 390px; height: 844px; max-height: calc(100vh - 32px); border-radius: 28px; background: #000; flex: none; }
</style>
<aside><h1>힌트폰 미리보기</h1><p class="note">코드를 누르면 힌트폰에 그 코드를 넣은 것처럼 뜹니다(스토리카드가 붙은 코드는 카드부터). 폰 화면에 직접 입력해도 됩니다. 데이터: author.mjs 정의.</p><div id="list"></div></aside>
<iframe src="/"></iframe>
<script>
  const hints = __HINTS__;
  const byCode = Object.fromEntries(hints.map((h) => [h.code.toUpperCase(), h]));
  const byId = Object.fromEntries(hints.map((h) => [h.key, h]));
  const frame = document.querySelector('iframe');
  const send = (m) => frame.contentWindow.postMessage({ source: 'roomkit-player', ...m }, location.origin);
  const payload = (h, step) => {
    const isAnswer = step >= h.steps.length;
    const s = isAnswer ? { textHtml: h.answer?.textHtml ?? '', imageUrl: null } : h.steps[step];
    return { hintId: h.key, code: h.code, step, stepCount: h.steps.length, hasAnswer: !!h.answer, isAnswer, textHtml: s.textHtml, imageUrl: s.imageUrl, params: h.params };
  };
  addEventListener('message', (e) => {
    const m = e.data; if (m?.source !== 'roomkit-helper') return;
    if (m.type === 'hello') { send({ type: 'mode', mode: 'test' }); send({ type: 'state', state: { stateName: 'phone.quest', stateId: 'q', payload: { mode: 'idle', step: 'prologue-start', room: '', title: '', body: '' } } }); }
    if (m.type === 'timer:get') send({ type: 'timer', requestId: m.requestId, remainingMs: 6300000 });
    if (m.type === 'hint:submit') { const h = byCode[String(m.code).trim().toUpperCase()]; h ? send({ type: 'hint:show', hint: payload(h, 0) }) : send({ type: 'hint:error', error: { code: 'not_found', message: '없는 코드입니다.' } }); }
    if (m.type === 'hint:next') { const h = byId[m.hintId]; if (h) send({ type: 'hint:show', hint: payload(h, m.step) }); }
  });
  const list = document.getElementById('list');
  for (const h of hints) {
    const b = document.createElement('button');
    b.innerHTML = '<b>' + h.code + '</b>' + (h.params.title ?? h.name) + (h.params.story ? ' <small>· 카드 ' + h.params.story.card + '</small>' : '');
    b.onclick = () => send({ type: 'hint:show', hint: payload(h, 0) });
    list.append(b);
  }
</script>`;

const server = await createServer({
  root: root + 'phone',
  configFile: root + 'phone/vite.config.ts',
  server: { host: '127.0.0.1', port: PORT, strictPort: true },
  plugins: [{
    name: 'phone-lab',
    configureServer(s) {
      s.middlewares.use('/__phone-lab/img/', (req, res) => {
        const file = decodeURIComponent((req.url ?? '').replace(/^\//, '').split('?')[0]);
        if (!/^[\w.-]+$/.test(file)) { res.statusCode = 400; res.end(); return; }
        try { res.setHeader('Content-Type', file.endsWith('.png') ? 'image/png' : 'application/octet-stream'); res.end(readFileSync(root + 'tools/roomkit/hint-images/' + file)); }
        catch { res.statusCode = 404; res.end(); }
      });
      s.middlewares.use((req, res, next) => {
        if (req.url !== '/lab' && req.url !== '/lab/') return next();
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.end(page.replace('__HINTS__', JSON.stringify(loadHints()).replace(/</g, '\\u003c')));
      });
    },
  }],
});
await server.listen();
console.log(`힌트폰 미리보기: http://localhost:${PORT}/lab`);
