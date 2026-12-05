import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import {
  BONUS_PATTERN,
  BONUS_HTML,
  validatePhonePattern,
} from '../../tools/roomkit/phone-contract.mjs';
const server = await createServer({
  root: fileURLToPath(new URL('../', import.meta.url)),
  server: { host: '127.0.0.1', port: 0, strictPort: false },
  plugins: [
    {
      name: 'player-test-harness',
      configureServer(s) {
        s.middlewares.use('/__player-harness.html', (_req, res) => {
          res.setHeader('Content-Type', 'text/html');
          res.end(`<!doctype html><style>body{margin:0}iframe{border:0;width:100vw;height:100vh;display:block}</style><script>
  window.outgoing=[];window.remaining=6300000;window.send=m=>document.querySelector('iframe').contentWindow.postMessage({source:'roomkit-player',...m},location.origin);
  addEventListener('message',e=>{if(e.data?.source!=='roomkit-helper')return;outgoing.push(e.data);if(e.data.type==='hello'){send({type:'mode',mode:'test'});send({type:'state',state:{stateName:'phone.quest',stateId:'q',payload:{mode:'idle',step:'prologue-start',room:'',title:'',body:''}}})}if(e.data.type==='timer:get')send({type:'timer',requestId:e.data.requestId,remainingMs:remaining});});
  </script><iframe src="/"></iframe>`);
        });
      },
    },
  ],
});
await server.listen();
const browser = await chromium.launch({
  executablePath:
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
    (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  headless: true,
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } }),
  errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.route('https://fonts.googleapis.com/**', (r) => r.abort());
let checks = 0;
const pass = (s) => {
  checks++;
  console.log('PASS ' + s);
};
try {
  await page.goto(
    `http://127.0.0.1:${server.httpServer.address().port}/__player-harness.html`,
    { waitUntil: 'domcontentloaded' },
  );
  const f = page.frameLocator('iframe');
  await f.locator('#pv-screen [data-time]').waitFor();
  await f.getByText('1:45:00', { exact: true }).waitFor();
  // 링은 테마 제한 시간(105분) 대비 비율이다 — 전체 길이가 틀리면 처음 몇 분 동안 링이 멈춘다.
  const ring = () => f.locator('[data-ring]').first().getAttribute('stroke-dashoffset');
  assert.equal(await ring(), '0.00');
  await page.evaluate(() => (window.remaining = 3150000));
  await f.getByText('0:52:30', { exact: true }).waitFor();
  assert.equal(await ring(), '50.00');
  await page.evaluate(() => (window.remaining = 6300000));
  await f.getByText('1:45:00', { exact: true }).waitFor();
  pass('timer ring is the share of the 105-minute limit left');
  // 시작부터 일시정지(서버가 같은 값을 계속 준다): 로컬로 줄지 않고 가득 찬 채 멈춘다. 재개되면(값이 줄면) 다시 흐른다.
  await page.waitForTimeout(3500);
  assert.equal(await f.locator('[data-time]').first().textContent(), '1:45:00');
  assert.equal(await ring(), '0.00');
  await page.evaluate(() => (window.remaining = 6290000));
  await f.getByText('1:44:50', { exact: true }).waitFor();
  await page.evaluate(() => (window.remaining = 6300000));
  await f.getByText('1:45:00', { exact: true }).waitFor();
  pass('timer stays frozen at the full 105 minutes while paused from the start');
  // 테스트가 그리는 모든 화면에서 글자가 로컬 서브셋(Orbitron/Orbit/D2Coding)으로 시작하는지 모은다.
  const frame = page.frames().find((fr) => fr !== page.mainFrame());
  await frame.evaluate(() => {
    const miss = (window.__fontMiss = new Set());
    const scan = () => {
      for (const el of document.querySelectorAll('#pv-stage *'))
        if (
          ['INPUT', 'TEXTAREA'].includes(el.tagName) ||
          [...el.childNodes].some((c) => c.nodeType === 3 && c.nodeValue.trim())
        ) {
          const ff = getComputedStyle(el).fontFamily;
          if (!/^\s*['"]?(Orbitron|Orbit|D2Coding)\b/.test(ff))
            miss.add(`${el.tagName}.${el.className.baseVal ?? el.className}: ${ff}`);
        }
    };
    scan();
    new MutationObserver(scan).observe(document.body, { subtree: true, childList: true });
  });
  for (const selector of [
    '#pv-ctl',
    '.tabs',
    '#pv-ed',
    '.split',
    'header h1',
    '[data-act=start]',
  ])
    assert.equal(await f.locator(selector).count(), 0, selector);
  assert.equal(await f.locator('iframe').count(), 0);
  pass(
    'default UI contains only player screen, no logic diagram, editor, controls or Start',
  );
  const send = (data) => page.evaluate((data) => window.send(data), data);
  const state = async (
    mode,
    step,
    room,
    title,
    body = '서버 안내',
    progress = 20,
    locked,
  ) => {
    await send({
      type: 'state',
      state: {
        stateName: 'phone.quest',
        stateId: 'q',
        payload: { mode, step, room, title, body, progress, locked },
      },
    });
    await page.waitForTimeout(40);
  };
  // 트리거가 브리지로 나가는 데 한 틱 걸린다 — 세기 전에 잠깐 기다린다.
  const outgoing = async (event) =>
    (await page.waitForTimeout(100),
    page.evaluate(
      (event) =>
        window.outgoing.filter(
          (m) => m.type === 'trigger' && m.event === event,
        ),
      event,
    ));
  await state('lily', 'p1-safemode', 'alex', "Current goal: Get Alex's approval");
  await f.getByText("Get Alex's approval", { exact: true }).waitFor();
  await f.locator('.room[data-act=map]').click();
  await f.getByRole('dialog', { name: 'Ship map', exact: true }).waitFor();
  assert.deepEqual((await outgoing('phone:quest-tap')).map((m) => m.payload), [{ line: 'turn' }]); // 차례 안내 음성은 서버가 고른다
  pass('server quest selects goal and original map; part 1 map tap reports phone:quest-tap turn');
  await state('lily', 'p1-noah', 'noah', '추가 잠금 감지', '노아가 다음 단계에 추가 잠금을 걸어 두었습니다.', 20, true);
  await f.getByText('추가 잠금 감지', { exact: true }).waitFor();
  assert.equal(await f.locator('.mapov').count(), 0);
  pass('state changes close stale overlays and select next target');
  // 노아 추가 잠금: 목표는 노아의 방에 멈추고(오펠리아를 알리지 않는다) 지도 창은 잠겨 눌러도 지도·서버 신호가 없다. 글자는 뭉개진다.
  const taps = (await outgoing('phone:quest-tap')).length;
  const goal = f.locator('.lb-goal');
  assert.match(await goal.locator('.room').innerText(), /Noah's Room/);
  assert.equal(await f.getByText('Ophelia', { exact: false }).count(), 0);
  assert.equal(await goal.evaluate((e) => e.classList.contains('locked') && e.getAttribute('aria-disabled') === 'true' && !e.hasAttribute('data-act')), true);
  assert.equal(await f.locator('.lb-goal [data-act=map], .room[data-act=map]').count(), 0);
  assert.equal(await goal.locator('.lockic').count(), 1);
  assert.notEqual(await goal.locator('.goal').evaluate((e) => getComputedStyle(e).filter), 'none');
  assert.equal(await goal.locator('svg.lockchains').count(), 1); // 초록 사슬이 지도 창을 감는다
  assert.ok((await goal.locator('svg.lockchains g').count()) > 20);
  await goal.click({ force: true });
  await goal.locator('.room').click({ force: true });
  // 손가락이 밧줄을 지나가면 밧줄이 밀리고(고리에 translate가 생기고) 곧 다시 곧게 돌아온다
  const box = await goal.boundingBox();
  // 사슬 배치는 무작위다(각도·위치) — 고리가 가장 많은 줄의 한가운데 고리를 골라 그 줄에 수직으로 가로지른다.
  // (예전에는 전체 고리 목록의 가운데를 골라 대각선으로만 그어서, 줄 끝이거나 줄과 나란하면 밀리지 않아 가끔 실패했다.)
  const rope = await goal.locator('svg.lockchains').evaluate((svg) => {
    const by = {};
    for (const e of svg.querySelectorAll('.lk')) (by[e.dataset.rope] ||= []).push(e);
    const els = Object.values(by).sort((p, q) => q.length - p.length)[0].sort((p, q) => p.style.getPropertyValue('--k') - q.style.getPropertyValue('--k'));
    const c = (e) => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
    const [x0, y0] = c(els[0]), [x1, y1] = c(els[els.length - 1]), [x, y] = c(els[Math.floor(els.length / 2)]);
    const len = Math.hypot(x1 - x0, y1 - y0) || 1;
    return { x, y, nx: -(y1 - y0) / len, ny: (x1 - x0) / len };
  });
  await page.mouse.move(rope.x - rope.nx * 10, rope.y - rope.ny * 10);
  await page.mouse.down();
  await page.mouse.move(rope.x + rope.nx * 3, rope.y + rope.ny * 3, { steps: 6 });
  const moved = await goal.locator('svg.lockchains').evaluate(async (svg) => {
    for (let t = 0; t < 30; t++) {
      const n = [...svg.querySelectorAll('.lk')].filter((e) => e.style.translate).length;
      if (n) return n;
      await new Promise(requestAnimationFrame);
    }
    return 0;
  });
  assert.ok(moved > 0, 'rope pushed by the finger');
  await page.mouse.up();
  // 출렁이는 도중 화면이 다시 그려져도(새 자막·상태) 밧줄이 멈추지 않고 이어서 출렁인다
  await state('lily', 'p1-noah', 'noah', '추가 잠금 감지', '노아가 다음 단계에 추가 잠금을 걸어 두었습니다. (갱신)', 20, true);
  await page.waitForTimeout(150);
  const carried = await goal.locator('svg.lockchains .lk').evaluateAll((els) => els.filter((e) => e.style.translate).length);
  assert.ok(carried > 0, 'rope keeps wobbling across a re-render');
  await page.waitForTimeout(4000);
  // 눈에 보일 만큼(0.5px 이상) 남은 고리가 없으면 팽팽해진 것(끝자락의 미세한 떨림은 남아도 된다)
  const settled = await goal.locator('svg.lockchains .lk').evaluateAll((els) => els.filter((e) => Math.abs(parseFloat(e.style.translate.split(' ')[1]) || 0) > 0.5).length);
  assert.equal(settled, 0, 'rope taut again');
  void box;
  await page.waitForTimeout(60);
  assert.equal(await f.locator('.mapov').count(), 0);
  assert.equal((await outgoing('phone:quest-tap')).length, taps);
  await state('lily', 'p1-hidden-opened', 'noah', '추가 잠금 감지', '노아의 숨겨진 기록을 확인하십시오.', 20, true);
  assert.equal(await f.locator('.lb-goal.locked').count(), 1);
  await state('lily', 'p1-noah-hidden', 'eva', '현재 목표: 에바의 승인 확보'); // 잠금 해제 → 지도가 다시 눌린다
  assert.equal(await f.locator('.lb-goal.locked').count(), 0);
  assert.equal(await f.locator('svg.lockchains').count(), 0);
  await f.locator('.room[data-act=map]').click();
  await f.getByRole('dialog', { name: 'Ship map', exact: true }).waitFor();
  assert.equal((await outgoing('phone:quest-tap')).length, taps + 1);
  await state('lily', 'p1-noah', 'noah', '추가 잠금 감지', '노아가 다음 단계에 추가 잠금을 걸어 두었습니다.', 20, true);
  pass('Noah extra lock: goal stays at Noah room, map window locked (no map, no quest-tap), text smudged; unlock restores map');
  await f.locator('#pv-in').fill('103');
  await f.locator('[data-act=bhint]').click();
  await page.waitForTimeout(40);
  const submitted = await page.evaluate(() =>
    outgoing.filter((m) => m.type === 'hint:submit'),
  );
  assert.equal(submitted.at(-1).code, '103');
  assert.equal(await f.locator('#pv-in').inputValue(), '');
  pass('pressing hint view clears the code input');
  assert.equal(await f.locator('.hpop').count(), 0);
  pass('hint request waits for server; no local demo-code validation');
  const hint = (step = 0, isAnswer = false) => ({
    hintId: 'hint103',
    code: '103',
    step,
    stepCount: 2,
    hasAnswer: true,
    isAnswer,
    textHtml: `<b>서버 ${isAnswer ? '정답' : `힌트 ${step + 1}`}</b>`,
    imageUrl: null,
    params: { type: 'hint', puzzle: '03' },
  });
  // 순서(2026-11-15): 문제 2의 스토리카드 코드를 넣기 전에는 문제 3이 열리지 않는다.
  await send({ type: 'hint:show', hint: hint() });
  await f.getByText('Please enter the previous Story Card first.', { exact: true }).waitFor();
  assert.equal(await f.locator('.hpop').count(), 0);
  const submitCode = async (c) => { await f.locator('#pv-in').fill(c); await f.locator('[data-act=bhint]').click(); await page.waitForTimeout(40); };
  await submitCode('ALEX');
  await send({ type: 'hint:show', hint: { ...hint(), hintId: 'alex', code: 'ALEX', textHtml: '<b>알렉스 힌트</b>', params: { type: 'hint', puzzle: '02' } } });
  await f.getByText('알렉스 힌트', { exact: true }).waitFor();
  await f.getByRole('button', { name: 'Close hint', exact: true }).click();
  await submitCode('103');
  await send({ type: 'hint:show', hint: hint() });
  await f.getByText('서버 힌트 1', { exact: true }).waitFor();
  pass('story card codes open in order: puzzle 3 needs puzzle 2 first');
  assert.equal(await f.locator('.hpt').innerText(), 'Puzzle 3');
  await f.locator('[data-act=next]').click();
  await page.waitForTimeout(40);
  assert.equal(
    await page.evaluate(
      () => outgoing.filter((m) => m.type === 'hint:next').at(-1).step,
    ),
    1,
  );
  await send({ type: 'hint:show', hint: hint(1) });
  await f.getByText('서버 힌트 2', { exact: true }).waitFor();
  await f.locator('[data-act=ans]').click();
  await send({ type: 'hint:show', hint: hint(2, true) });
  await f.getByText('서버 정답', { exact: true }).waitFor();
  pass('server hints, next, answers; popup title from the server puzzle number');
  await f.getByRole('button', { name: 'Close hint', exact: true }).click();
  // 스토리카드가 붙은 힌트 코드: 카드 먼저, 「힌트 보기」를 눌러야 힌트 1(서버에 다시 묻지 않는다)
  const asked = (await page.evaluate(() => outgoing.filter((m) => m.type === 'hint:next').length));
  await send({ type: 'hint:show', hint: { ...hint(), hintId: 'kybd', code: 'SECU', params: { type: 'hint', puzzle: '14', title: '키보드', story: { card: '14', person: 'lily', title: '스토리카드 14', html: '<i>릴리의 카드</i>' } } } });
  await f.getByText('릴리의 카드', { exact: true }).waitFor();
  assert.equal(await f.locator('.hpop').count(), 0);
  await f.locator('[data-act=storyhint]').click();
  await f.getByText('서버 힌트 1', { exact: true }).waitFor();
  assert.equal(await f.locator('.hpt').innerText(), 'Puzzle 14 · 키보드');
  assert.equal(await f.locator('[data-act=storyhint]').count(), 0);
  assert.equal(await page.evaluate(() => outgoing.filter((m) => m.type === 'hint:next').length), asked);
  pass('hint code with a story card shows the card first; 힌트 보기 opens hint 1');
  await f.getByRole('button', { name: 'Close hint', exact: true }).click();
  // 힌트 데이터(phone.hints): 연결되면 phone:hint-data로 청하고, 받은 뒤에는 코드·다음·정답을 서버에 묻지 않고 기기에서 연다.
  assert.ok((await outgoing('phone:hint-data')).length >= 1);
  const lver = {
    key: 'hint.16-lever', code: 'LVER',
    steps: [{ html: '<b>로컬 힌트 1</b>' }, { html: '', image: 'lever-planet-escape.png' }, { html: '<b>로컬 힌트 3</b>' }],
    answer: { html: '<b>로컬 정답</b>' },
    params: { type: 'hint', puzzle: '16', room: 'lily', title: '최종 선택', story: { card: '16', person: 'eva', title: '스토리카드 16', html: '<i>에바의 카드 16</i>' } },
  };
  await send({ type: 'message', messageId: 'hints', messageName: 'phone.hints', payload: { data: JSON.stringify({ hints: [lver, { key: 'hint.02-alex-nav', code: 'ALEX', steps: [{ html: '<b>로컬 알렉스</b>' }], answer: null, params: { type: 'hint', puzzle: '02', title: '항법판' } }], codes: { LVER: 0, LVEO: 0, ALEX: 1 } }) } });
  await page.waitForTimeout(40);
  const serverAsks = () => page.evaluate(() => outgoing.filter((m) => /^hint:/.test(m.type)).length);
  const asks = await serverAsks();
  await submitCode('NOPE');
  await f.getByText('That code is not registered.', { exact: true }).waitFor();
  assert.equal((await outgoing('phone:hint-wrong:NOPE')).length, 1);
  const usedCount = async () => Number((await f.locator('.lb-used b').textContent()).replace(/\D/g, ''));
  const usedBefore = await usedCount();
  await submitCode('lveo'); // 별칭·소문자도 같은 힌트
  await f.getByText('에바의 카드 16', { exact: true }).waitFor();
  assert.equal(await f.locator('.hpop').count(), 0);
  assert.equal((await outgoing('phone:hint-used:LVER')).length, 0);
  await f.locator('[data-act=storyhint]').click();
  await f.getByText('로컬 힌트 1', { exact: true }).waitFor();
  assert.equal((await outgoing('phone:hint-used:LVER')).length, 1);
  assert.equal(await usedCount(), usedBefore + 1, '힌트 사용 횟수는 「힌트 보기」를 눌러야 오른다(코드 입력·스토리카드만으로는 안 오른다)');
  await f.locator('[data-act=next]').click();
  await f.locator('.hpop img[alt="Hint image"]').waitFor();
  assert.match(await f.locator('.hpop img[alt="Hint image"]').getAttribute('src'), /lever-planet-escape/);
  assert.equal((await outgoing('phone:hint-step:LVER:2')).length, 1);
  await f.getByRole('button', { name: 'Close hint', exact: true }).click();
  await submitCode('ALEX'); // 다른 코드를 보고 돌아와도 보던 단계까지
  await f.getByText('로컬 알렉스', { exact: true }).waitFor();
  await f.getByRole('button', { name: 'Close hint', exact: true }).click();
  await submitCode('LVER');
  await f.getByText('에바의 카드 16', { exact: true }).waitFor();
  await f.locator('[data-act=storyhint]').click();
  await f.getByText('로컬 힌트 1', { exact: true }).waitFor();
  assert.equal(await f.locator('.hpop img[alt="Hint image"]').count(), 1);
  await f.locator('[data-act=next]').click();
  await f.getByText('로컬 힌트 3', { exact: true }).waitFor();
  await f.locator('[data-act=ans]').click();
  await f.getByText('로컬 정답', { exact: true }).waitFor();
  assert.equal((await outgoing('phone:hint-answer:LVER')).length, 1);
  assert.equal(await f.locator('[data-act=next], [data-act=ans]').count(), 0);
  assert.equal(await serverAsks(), asks); // hint:submit·hint:next를 하나도 보내지 않았다
  assert.equal(JSON.parse(await page.frames().find((fr) => fr !== page.mainFrame()).evaluate(() => localStorage.getItem('pe.hintData'))).codes.LVER, 0);
  pass('hint data from phone.hints: codes, story card, steps, image, answer and wrong codes resolve on the device; server only gets fire-and-forget triggers');
  await f.getByRole('button', { name: 'Close hint', exact: true }).click();
  assert.equal(await f.locator('#pv-in').inputValue(), '');
  await f.getByRole('button', { name: 'Chat', exact: true }).click();
  await f.getByLabel('Message to the operator').fill('도와주세요');
  await f.locator('#pv-chat').evaluate((form) => form.requestSubmit());
  await page.waitForTimeout(40);
  assert.equal(
    (await outgoing('phone:chat')).at(-1).payload.text,
    '도와주세요',
  );
  await page.waitForTimeout(2300);
  assert.equal(await f.locator('.msg.them').count(), 0);
  await send({
    type: 'message',
    messageId: 'chat',
    messageName: 'phone.chat',
    payload: { text: '운영자가 보낸 답장' },
  });
  await f.getByText('운영자가 보낸 답장', { exact: true }).waitFor();
  await send({ type: 'message', messageId: 'chat', messageName: 'phone.chat', payload: { text: 'ㅇㅇ' } });
  await f.getByText('ㅇㅇ', { exact: true }).waitFor();
  // 운영자 말풍선은 글 길이에 맞춘다(원본의 폭 60% 고정이 아니다)
  const [shortW, logW] = await f.locator('.msg.them').last().evaluate((el) => [el.offsetWidth, el.parentElement.clientWidth]);
  assert.ok(shortW < logW * 0.3, `short bubble ${shortW}px of ${logW}px`);
  pass(
    'chat sends real trigger and displays only received reply, no simulated reply',
  );
  // 운영자 채팅이 오면 다른 화면에 있어도 채팅창으로 강제 전환(2026-11-19)
  await f.locator('[data-act=home]').first().click();
  await page.waitForTimeout(40);
  assert.equal(await f.locator('.chathead').count(), 0);
  await send({ type: 'message', messageId: 'chat', messageName: 'phone.chat', payload: { text: '강제 전환 확인' } });
  await f.locator('.chathead').waitFor();
  await f.getByText('강제 전환 확인', { exact: true }).waitFor();
  pass('operator chat forces the screen to the chat window');
  await f.getByRole('button', { name: 'Back', exact: true }).click();
  // 메모(손그림): 채팅 옆 단추 → 마우스로 획을 그리면 캔버스에 색이 찍힌다 → 나갔다 다시 열어도 그림이 남는다 → 되돌리기(마지막 획)·전체 지우기. 1부(릴리)·2부(비아) 화면을 찍는다(MEMO_SHOT_DIR).
  const shot = (name) => process.env.MEMO_SHOT_DIR && page.screenshot({ path: `${process.env.MEMO_SHOT_DIR}/${name}.png` });
  const pad = f.locator('#pv-memo');
  const inked = () =>
    pad.evaluate((c) => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      for (let i = 3; i < d.length; i += 4) if (d[i]) return true;
      return false;
    });
  async function draw(dx, dy) {
    const box = await pad.boundingBox();
    await page.mouse.move(box.x + box.width * dx, box.y + box.height * dy);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * (dx + 0.3), box.y + box.height * (dy + 0.1), { steps: 8 });
    await page.mouse.move(box.x + box.width * (dx + 0.5), box.y + box.height * (dy + 0.3), { steps: 8 });
    await page.mouse.up();
  }
  await shot('memo-0-entry-part1');
  await f.getByRole('button', { name: 'Memo', exact: true }).click();
  assert.equal(await f.locator('.kbd').count(), 0); // 글자 메모가 아니다 — 키보드 없음
  assert.equal(await inked(), false);
  assert.equal(await f.locator('.memotool .btn').count(), 2);
  await draw(0.1, 0.2);
  await draw(0.2, 0.55);
  assert.equal(await inked(), true);
  await shot('memo-1-part1');
  await f.getByRole('button', { name: 'Back', exact: true }).click();
  await f.getByRole('button', { name: 'Memo', exact: true }).click();
  assert.equal(await inked(), true); // 나갔다 와도 그림이 남는다
  await f.getByRole('button', { name: 'Undo', exact: true }).click(); // 마지막 획만
  assert.equal(await inked(), true);
  await f.getByRole('button', { name: 'Undo', exact: true }).click();
  assert.equal(await inked(), false);
  await draw(0.1, 0.2);
  await f.getByRole('button', { name: 'Clear all', exact: true }).click();
  assert.equal(await inked(), false);
  await draw(0.15, 0.3); // 1부 그림은 2부로 이어진다
  await f.getByRole('button', { name: 'Back', exact: true }).click();
  pass('memo: drawing pad next to chat, strokes kept after leaving, undo removes last stroke, clear empties it');
  await send({
    type: 'message',
    messageId: 'fx',
    messageName: 'fx',
    payload: { name: 'vea-takeover' },
  });
  await state('vea', 'p2-start', 'alex', '알렉스 조사');
  await page.waitForTimeout(300);
  assert.equal(await f.locator('.stripes').count(), 1);
  await page.waitForTimeout(3000);
  assert.equal(await f.locator('.vearow .vea').count(), 1);
  assert.equal(await f.locator('.vearow .wave').count(), 0); // 등장 대사는 메인에서 — 힌트폰 자막이 없으면 파형 없음
  await page.waitForTimeout(5600);
  assert.equal(await f.locator('#pv.p2').count(), 1);
  pass('Vea transition preserves latest concurrent server quest');
  await send({
    type: 'state',
    state: {
      stateName: 'phone.quest',
      stateId: 'q',
      payload: { mode: 'vea', step: 'p2-start', room: 'alex', title: '알렉스의 방 2차 조사', body: '지금은 알렉스 방에서 금고 암호를 풀어야 해!', line: '10-13', progress: 20 },
    },
  });
  await f.getByText('알렉스의 방 2차 조사', { exact: true }).waitFor();
  assert.equal(await f.locator('.p2goal .room[data-act=map]').count(), 1);
  assert.equal((await outgoing('phone:quest-tap')).length, 2); // 1부 지도 누름 둘뿐(알렉스 차례, 잠금 해제 뒤 에바 차례) — 상태가 와도 저절로 말하지 않는다
  await f.locator('.lb-goal[data-act=map]').click();
  await f.getByRole('dialog', { name: 'Ship map', exact: true }).waitFor();
  assert.deepEqual((await outgoing('phone:quest-tap')).map((m) => m.payload), [{ line: 'turn' }, { line: 'turn' }, { line: '10-13' }]);
  await send({ type: 'subtitle', subtitle: { html: '<span class="sp sp-vea">Let&#39;s <b>check</b> it out.</span>', css: '', params: {}, lineIndex: 0, lineCount: 1 } }); // 파형은 비아(sp-vea) 줄에서만 — App.tsx
  await f.locator('.vearow.p2q.talk .wave').waitFor();
  assert.equal(await f.locator('.vearow.p2q.talk .veacap').innerText(), "Let's check it out."); // 영어판: 그 줄의 글(태그 없이)이 파형 옆 자막으로
  await send({ type: 'subtitle', subtitle: null });
  await f.locator('.p2goal').waitFor();
  assert.equal(await f.locator('.veacap').count(), 0);
  await f.getByRole('button', { name: 'Close map', exact: true }).click();
  assert.equal(await f.locator('.mapov').count(), 0);
  pass('part 2 goal card opens the map, reports phone:quest-tap once per open; Vea wave only while a subtitle plays');
  // 진행 속도 경고(phone.pace): 남은 시간 ≤ needMs면 늦음 — 늦어진 순간 중앙 창(「확인」까지), 그 뒤 상태 줄 아이콘, 이어서 늦으면 창 없이, 따라잡으면 사라진다.
  const pace = (kind, needMs) => send({ type: 'message', messageId: 'pace', messageName: 'phone.pace', payload: { kind, needMs } });
  await page.evaluate(() => (window.remaining = 1800000)); // 30분 남음
  await f.getByText('0:30:00', { exact: true }).waitFor();
  await pace('room', 40 * 60000);
  await page.waitForTimeout(400);
  await f.locator('.player-pace').waitFor();
  assert.equal(await f.locator('.pace-ic').count(), 0);
  await f.locator('.lb-goal[data-act=map]').click({ force: true }); // 창이 떠 있는 동안 다른 단추는 먹지 않는다
  assert.equal(await f.getByRole('dialog', { name: 'Ship map', exact: true }).count(), 0);
  await f.locator('[data-act=paceok]').click();
  await f.locator('.sbar .pace-ic').waitFor();
  assert.equal(await f.locator('.player-pace').count(), 0);
  await pace('room', 35 * 60000); // 여전히 늦음 — 창·진동 없이 아이콘만
  await page.waitForTimeout(80);
  assert.equal(await f.locator('.player-pace').count(), 0);
  assert.equal(await f.locator('.sbar .pace-ic').count(), 1);
  await f.locator('.sbar .pace-ic').click({ force: true }); // 아이콘을 누르면 같은 창을 다시 연다
  await f.locator('.player-pace').waitFor();
  await f.locator('[data-act=paceok]').click();
  await pace('room', 20 * 60000); // 따라잡음
  await page.waitForTimeout(80);
  assert.equal(await f.locator('.pace-ic, .player-pace').count(), 0);
  await pace('p1', 50 * 60000); // 1부: 매초 판단 — 30분 남음이라 늦음
  await f.locator('.player-pace').waitFor();
  await f.locator('[data-act=paceok]').click();
  await f.locator('.sbar .pace-ic').waitFor();
  await pace('hold', 0); // 전환부: 판단만 멈춤 — 시간이 늘어도 아이콘은 그대로
  await page.evaluate(() => (window.remaining = 3600000));
  await f.getByText('1:00:00', { exact: true }).waitFor();
  await page.waitForTimeout(1200);
  assert.equal(await f.locator('.sbar .pace-ic').count(), 1);
  await pace('', 0);
  await page.evaluate(() => (window.remaining = 6300000));
  await f.getByText('1:45:00', { exact: true }).waitFor();
  pass('progress pace warning: dialog until 확인, icon while late, quiet while still late, gone when caught up; hold keeps the icon');
  await shot('memo-2-entry-part2');
  await f.getByRole('button', { name: 'Memo', exact: true }).click();
  assert.equal(await inked(), true); // 1부에서 그린 그림이 2부에도 이어진다
  await draw(0.2, 0.6);
  await shot('memo-3-part2');
  await f.getByRole('button', { name: 'Back', exact: true }).click();
  pass('memo works in part 2 (Vea) and keeps the part 1 drawing');
  // FUEL을 직접 넣으면(기기 힌트 데이터) 스토리카드 앞에 보너스 안내 팝업 → 「확인」 → 스토리카드 13.5(2026-11-16).
  await send({ type: 'message', messageId: 'hints2', messageName: 'phone.hints', payload: { data: JSON.stringify({ hints: [{ key: 'hint.02-alex-nav', code: 'ALEX', steps: [{ html: '<b>로컬 알렉스</b>' }], answer: null, params: { type: 'hint', puzzle: '02', title: '항법판' } }, { key: 'story.13-5-bonus', code: 'FUEL', steps: [{ html: '<i>보너스 카드</i>' }], answer: null, params: { type: 'bonus-lock', card: '13.5', person: 'eva', title: '스토리카드 13.5' } }], codes: { ALEX: 0, FUEL: 1 } }) } });
  await page.waitForTimeout(40);
  await submitCode('FUEL');
  await f.locator('.player-bonus-intro').waitFor();
  assert.match(await f.locator('.player-bonus-intro').textContent(), /This is a bonus puzzle\. It is not part of the main story, but it does change the ending\./);
  assert.equal(await f.getByText('보너스 카드', { exact: true }).count(), 0); // 팝업 뒤 카드는 아직
  await shot('bonus-intro');
  await f.locator('[data-act=bonusok]').click();
  await f.getByText('보너스 카드', { exact: true }).waitFor();
  assert.equal(await f.locator('.player-bonus-intro').count(), 0);
  assert.equal(await f.locator('[data-act=bonuspat]').count(), 1);
  pass('bonus code shows the bonus notice first, then story card 13.5 after 확인');
  await send({
    type: 'hint:show',
    hint: {
      ...hint(),
      hintId: 'bonus',
      code: '235',
      hasAnswer: false,
      params: { type: 'bonus-lock', card: '13.5', person: 'eva' },
    },
  });
  // FUEL: 스토리카드부터 → 「다음」 → 패턴(2026-11-15)
  await f.locator('[data-act=bonuspat]').click();
  await f.locator('#pv-pat').waitFor();
  assert.equal((await f.locator('.pat-title').textContent()).trim(), 'Enter the pattern');
  assert.equal(await f.locator('#pv-pat circle').count(), 7);
  async function pattern(indices) {
    await f.locator('#pv-pat').evaluate((box, indices) => {
      const r = box.querySelector('svg').getBoundingClientRect();
      const points = [
        [140, 140],
        ...[-90, -30, 30, 90, 150, 210].map((a) => [
          140 + 100 * Math.cos((a * Math.PI) / 180),
          140 + 100 * Math.sin((a * Math.PI) / 180),
        ]),
      ];
      const at = (n) => ({
        clientX: r.left + (points[n][0] / 280) * r.width,
        clientY: r.top + (points[n][1] / 280) * r.height,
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
    }, indices);
  }
  await pattern([0, 1, 2]);
  await page.waitForTimeout(40);
  let request = (await outgoing('phone:bonus-submit')).at(-1).payload;
  const vars = {};
  validatePhonePattern(
    { payload: request, vars, notify: () => {} },
    BONUS_PATTERN,
    BONUS_HTML,
  );
  assert.equal(vars.phoneBonusSolved, undefined);
  await send({
    type: 'message',
    messageId: 'bonus',
    messageName: 'phone.bonus',
    payload: vars.phoneBonusResult,
  });
  await page.waitForTimeout(1000);
  await pattern(BONUS_PATTERN);
  await page.waitForTimeout(40);
  request = (await outgoing('phone:bonus-submit')).at(-1).payload;
  assert.equal(await f.locator('.story.eva').count(), 0);
  validatePhonePattern(
    { payload: request, vars, notify: () => {} },
    BONUS_PATTERN,
    BONUS_HTML,
  );
  await send({
    type: 'message',
    messageId: 'bonus',
    messageName: 'phone.bonus',
    payload: vars.phoneBonusResult,
  });
  await f.getByText('Xeon Propulsion Fuel Conversion Experiment', { exact: true }).waitFor();
  pass(
    'original 7-dot pattern submits path and opens card only after server validation',
  );
  await send({
    type: 'message',
    messageId: 'fx',
    messageName: 'fx',
    payload: { name: 'vea-takeover' },
  });
  await send({
    type: 'message',
    messageId: 'reset',
    messageName: 'ui.reset',
    payload: {},
  });
  await state('idle', 'prologue-start', '', '');
  await state('lily', 'p1-alex', 'ophelia', '새 세션의 다음 목표');
  await f.getByText('새 세션의 다음 목표', { exact: true }).waitFor();
  pass('reset during transition cancels old animation and accepts new quest');
  // 힌트코드 입력은 어느 화면에서도 막지 않는다(2026-11-16): 전환부 ALONE·비아 등장(지지직·? ·V) 중에도 입력칸과 「스토리」를 누를 수 있고, 닫으면 등장 화면으로 돌아간다.
  const codeOpens = async () => {
    await submitCode('ALEX');
    await f.getByText('로컬 알렉스', { exact: true }).waitFor();
    await f.getByRole('button', { name: 'Close hint', exact: true }).click();
  };
  await state('lily', 'tr-alone', 'lily', '본인 확인 절차', 'ALONE을 입력하세요');
  assert.equal(await f.locator('.lb.off').count(), 1); // 채팅은 그대로 흐리다
  assert.equal(await f.locator('.lb-code').evaluate((e) => getComputedStyle(e).pointerEvents + getComputedStyle(e).opacity), 'auto1');
  // 손가락 경로 그대로: 입력칸 → 화면 키보드 A·L·E·X → 「스토리」(지도만 막히고 코드는 막히지 않는다, 2026-11-16 확인)
  await f.locator('#pv-in').click();
  for (const ch of 'ALEX') await f.locator(`[data-act="k:${ch}"]`).click();
  await f.locator('[data-act=bhint]').click();
  await f.getByText('로컬 알렉스', { exact: true }).waitFor();
  await f.getByRole('button', { name: 'Close hint', exact: true }).click();
  assert.equal(await f.locator('.lb-goal[data-act=map]').count(), 0); // 지도는 막혀 있다
  await codeOpens();
  for (const step of [0, 1, 2]) {
    await send({ type: 'message', messageId: 'fx', messageName: 'fx', payload: { name: 'vea-takeover', params: { step } } });
    await page.waitForTimeout(60);
    await codeOpens();
    assert.equal(await f.locator(step ? '.vearow .vea' : '.stripes').count(), 1, `takeover step ${step} back after closing`);
  }
  await send({ type: 'message', messageId: 'reset', messageName: 'ui.reset', payload: {} });
  await state('lily', 'p1-alex', 'ophelia', '새 세션의 다음 목표');
  pass('code entry and 스토리 work during the transition (ALONE) and every Vea takeover step');
  await send({ type: 'message', messageId: 'fx', messageName: 'fx', payload: { name: 'time-up' } });
  await f.locator('[data-time-up]').waitFor();
  await page.waitForTimeout(2100);
  assert.equal(
    await f.locator('[data-time-up]').evaluate((el) => [
      document.elementFromPoint(innerWidth / 2, innerHeight / 2) === el,
      getComputedStyle(el).opacity,
    ].join()),
    'true,1',
  );
  await send({ type: 'message', messageId: 'reset', messageName: 'ui.reset', payload: {} });
  await f.locator('[data-time-up]').waitFor({ state: 'detached' });
  pass('time-up fades a black cover over everything and ui.reset lifts it');
  // 건너뛰기: 비아 파형·비아 등장 연출이 진행 중인 채 리셋 → 모두 사라지고, 시간은 서버 기준값으로 바로 돌아온다(1:45:00이 비치지 않는다).
  await state('vea', 'p2-start', 'alex', '알렉스 조사');
  await send({ type: 'subtitle', subtitle: { html: '<span class="sp sp-vea">비아</span>', css: '', params: {}, lineIndex: 0, lineCount: 1 } });
  await f.locator('.vearow.p2q.talk .wave').waitFor();
  await send({ type: 'message', messageId: 'fx', messageName: 'fx', payload: { name: 'vea-takeover' } });
  await f.locator('.stripes').waitFor();
  await page.evaluate(() => (window.remaining = 3150000));
  await f.getByText('0:52:30', { exact: true }).first().waitFor();
  await send({ type: 'message', messageId: 'reset', messageName: 'ui.reset', payload: {} });
  await page.waitForTimeout(100);
  assert.equal(await f.locator('.stripes').count(), 0);
  assert.equal(await f.locator('.vearow.p2q.talk').count(), 0);
  assert.equal(await f.locator('[data-time]').first().textContent(), '0:52:30');
  await send({ type: 'subtitle', subtitle: null });
  await page.evaluate(() => (window.remaining = 6300000));
  await f.getByText('1:45:00', { exact: true }).first().waitFor();
  pass('reset clears vea talk wave and takeover fx and keeps the server clock');
  await state('off', 'end-escape', '', '');
  await page.waitForTimeout(100);
  assert.equal(await f.locator('.black').count(), 0); // 엔딩에서도 힌트폰은 켜져 있다(2026-11-15)
  assert.ok((await f.locator('[data-act=memo]').count()) > 0);
  const frozen = await f.locator('[data-time]').first().textContent();
  await page.evaluate(() => (window.remaining = 1000000));
  await page.waitForTimeout(1500);
  assert.equal(await f.locator('[data-time]').first().textContent(), frozen); // 시간만 멈춘다
  await submitCode('ALEX'); // 엔딩에서도 힌트코드를 넣을 수 있다
  await f.getByText('로컬 알렉스', { exact: true }).waitFor();
  await f.getByRole('button', { name: 'Close hint', exact: true }).click();
  pass('ending keeps the phone usable (code entry too) and freezes the clock');
  await state('idle', 'prologue-start', '', '');
  await send({
    type: 'message',
    messageId: 'reset',
    messageName: 'ui.reset',
    payload: {},
  });
  await f.locator('[data-time]').waitFor();
  assert.equal(await f.locator('.story').count(), 0);
  assert.equal(await f.locator('#pv-ctl').count(), 0);
  await f.getByRole('button', { name: 'Memo', exact: true }).click();
  assert.equal(await inked(), false); // 새 판에서는 메모도 비워진다
  await f.getByRole('button', { name: 'Back', exact: true }).click();
  pass('reset clears player interaction without exposing controls');
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    await page.waitForTimeout(60);
    const box = await f.locator('#pv').boundingBox();
    assert.ok(
      box.x >= -1 &&
        box.y >= -1 &&
        box.x + box.width <= width + 1 &&
        box.y + box.height <= 845,
    );
  }
  assert.deepEqual(errors, []);
  pass('320/390/768px player-only layout and zero runtime errors');
  assert.deepEqual(await frame.evaluate(() => [...window.__fontMiss]), []);
  assert.equal(
    await frame.evaluate(() => document.querySelectorAll('link[href*="fonts.g"]').length),
    0,
  );
  pass('every rendered screen uses local subset fonts; no Google Fonts link');
  console.log(`PASS ${checks} live-bridge interaction checks`);
} finally {
  await browser.close();
  await server.close();
}
