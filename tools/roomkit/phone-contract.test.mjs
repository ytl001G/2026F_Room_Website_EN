import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  BONUS_PATTERN,
  BONUS_HTML,
  validatePhonePattern,
} from './phone-contract.mjs';
test('seven-point source pattern validates on server; wrong inputs never reveal card', () => {
  assert.deepEqual(BONUS_PATTERN, [0, 6, 5, 4, 1, 2, 3]); // 실제 정답(원본의 [0,6,5]는 시험용)
  for (const pattern of [
    null,
    [],
    [0, 1, 2],
    [0, 8, 5],
    [0, 6, '5'],
    [0, 6, 6, 5],
  ]) {
    const ctx = {
      payload: { requestId: 'test', pattern },
      vars: {},
      notify: () => {},
    };
    validatePhonePattern(ctx, BONUS_PATTERN, BONUS_HTML);
    assert.equal(ctx.vars.phoneBonusResult.solved, false);
    assert.equal(ctx.vars.phoneBonusResult.html, '');
  }
});
test('success is stored and notified once; no client success assertion needed', () => {
  const notifications = [];
  const ctx = {
    payload: { requestId: 'test', pattern: BONUS_PATTERN },
    vars: {},
    notify: (t) => notifications.push(t),
  };
  validatePhonePattern(ctx, BONUS_PATTERN, BONUS_HTML);
  validatePhonePattern(ctx, BONUS_PATTERN, BONUS_HTML);
  assert.equal(ctx.vars.phoneBonusSolved, true);
  assert.equal(notifications.length, 1);
  assert.equal(ctx.vars.phoneBonusResult.html, BONUS_HTML);
  ctx.payload = { requestId: 'test2', pattern: [0, 1, 2] }; // 맞힌 뒤에도 틀린 패턴은 틀린다
  validatePhonePattern(ctx, BONUS_PATTERN, BONUS_HTML);
  assert.equal(ctx.vars.phoneBonusResult.solved, false);
  assert.equal(ctx.vars.phoneBonusResult.html, '');
  assert.equal(ctx.vars.phoneBonusSolved, true);
});
test('local authoring defines chat/bonus messages and resets hintphone', () => {
  const { assets, events } = JSON.parse(
    execFileSync(
      process.execPath,
      [fileURLToPath(new URL('./author.mjs', import.meta.url)), '--export'],
      { encoding: 'utf8', maxBuffer: 1 << 28 }, // 내보낸 테마가 기본 버퍼(1MB)보다 크다
    ),
  );
  const bonus = assets.find((a) => a.key === 'story.13-5-bonus');
  assert.equal(bonus.data.answer, undefined);
  assert.equal(bonus.data.params.pattern, undefined);
  assert.ok(events.some((e) => e.data.triggerName === 'phone:chat'));
  assert.ok(events.some((e) => e.data.triggerName === 'phone:bonus-submit'));
  for (const e of events.filter((e) => e.key.startsWith('skip.')))
    assert.ok(
      e.sequence.some(
        (c) => c.deviceId === 'hintphone' && c.messageId === 'ui.reset',
      ),
    );
});
test('phone:hint-data sends every hint code (aliases included) for on-device resolution; bonus answer stays on server', () => {
  const { assets, events } = JSON.parse(
    execFileSync(process.execPath, [fileURLToPath(new URL('./author.mjs', import.meta.url)), '--export'], { encoding: 'utf8', maxBuffer: 1 << 28 }),
  );
  const ev = events.find((e) => e.data.triggerName === 'phone:hint-data');
  const send = ev.sequence.find((c) => c.messageId === 'phone.hints' && c.deviceId === 'hintphone');
  const { hints, codes } = JSON.parse(send.values.data);
  for (const a of assets.filter((x) => x.kind === 'hint')) {
    const h = hints[codes[a.code]];
    assert.equal(h.steps.length, a.data.steps.length, a.code);
    assert.equal(h.steps[0].html, a.data.steps[0].textHtml, a.code);
    assert.deepEqual(h.params, a.data.params, a.code);
  }
  assert.equal(hints.length, assets.filter((x) => x.kind === 'hint' && !x.key.includes('.alias-')).length); // 별칭은 원래 힌트를 가리킨다
  assert.equal(hints[codes.FUEL].answer, null);
  assert.ok(!send.values.data.includes(BONUS_HTML));
  // 문제 16 힌트 4는 그림 대신 힌트폰이 그리는 3D 로고 자리(phone/src/hintWidgets.tsx, 2026-11-16)
  assert.match(hints[codes.LVER].steps[3].html, /data-hint-widget="planet-escape"/);
  assert.equal(hints[codes.LVER].steps[3].image, undefined);
});
