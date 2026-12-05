import assert from 'node:assert/strict';
import { beforeEach, mock, test } from 'node:test';
import { createLever, parseLine } from './logic.mjs';

let sent;
const lever = (options = {}) => createLever({ emit: (t) => sent.push(t), ...options });

beforeEach(() => {
  sent = [];
  mock.timers.reset();
  mock.timers.enable({ apis: ['setTimeout', 'Date'] });
});

test('parseLine: D32가 아래, D33이 위', () => {
  assert.equal(parseLine('D32=ON   D33=OFF'), 'down');
  assert.equal(parseLine('D32=OFF  D33=ON '), 'up');
  assert.equal(parseLine('D32=OFF  D33=OFF'), 'mid');
  assert.equal(parseLine('D32=ON   D33=ON '), null);
  assert.equal(parseLine('MicroPython v1.24.0 on ESP32'), null);
  assert.equal(parseLine('D32=O'), null);
});

test('꽂힘·뽑힘은 바뀔 때만 보낸다', () => {
  const l = lever();
  l.attach();
  l.attach();
  l.detach();
  l.detach();
  assert.deepEqual(sent, ['lever:attached', 'lever:detached']);
});

test('당김은 디바운스 뒤 에지에서 한 번, 놓으면 mid', () => {
  const l = lever();
  l.attach();
  l.report('down');
  mock.timers.tick(39);
  assert.deepEqual(sent, ['lever:attached']);
  mock.timers.tick(1);
  l.report('down'); // 누르고 있는 동안 반복 없음
  mock.timers.tick(500);
  l.report('mid');
  mock.timers.tick(40);
  assert.deepEqual(sent, ['lever:attached', 'lever:down', 'lever:mid']);
});

test('접점 떨림은 보내지 않는다', () => {
  const l = lever();
  l.attach();
  for (let i = 0; i < 5; i++) {
    l.report('up');
    mock.timers.tick(10);
    l.report('mid');
    mock.timers.tick(10);
  }
  mock.timers.tick(100);
  assert.deepEqual(sent, ['lever:attached']);
});

test('위에서 아래로 바로 넘어가면 down을 보낸다', () => {
  const l = lever();
  l.set('up');
  l.report('down');
  mock.timers.tick(40);
  assert.deepEqual(sent, ['lever:up', 'lever:down']);
});

test('당긴 채 꽂으면 첫 보고는 기준선 — 놓았다 다시 당겨야 한다', () => {
  const l = lever();
  l.attach({ baseline: true });
  mock.timers.tick(1200);
  l.report('down');
  mock.timers.tick(100);
  assert.deepEqual(sent, ['lever:attached']);
  assert.equal(l.state.pos, 'down');
  l.report('mid');
  mock.timers.tick(40);
  l.report('down');
  mock.timers.tick(40);
  assert.deepEqual(sent, ['lever:attached', 'lever:mid', 'lever:down']);
});

test('기준선 시간이 지난 뒤의 첫 보고는 진짜 당김이다', () => {
  const l = lever();
  l.attach({ baseline: true });
  mock.timers.tick(3001);
  l.report('up');
  mock.timers.tick(40);
  assert.deepEqual(sent, ['lever:attached', 'lever:up']);
});

test('뽑으면 확정 전 당김은 버리고 위치는 중립으로', () => {
  const l = lever();
  l.attach();
  l.set('down');
  l.report('up');
  l.detach();
  mock.timers.tick(100);
  assert.deepEqual(sent, ['lever:attached', 'lever:down', 'lever:detached']);
  assert.deepEqual(l.state, { attached: false, pos: 'mid' });
});

test('수동 입력: 연결 없이 당겨도 그대로 보낸다', () => {
  const l = lever();
  l.set('down');
  l.set('down');
  l.set('mid');
  assert.deepEqual(sent, ['lever:down', 'lever:mid']);
});
