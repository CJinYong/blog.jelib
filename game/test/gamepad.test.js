const test = require('node:test');
const assert = require('node:assert');
const { create } = require('../js/gamepad.js');

const MAP = { a: 'jump', rt: 'fire', start: 'pause' };
const pad = (o) => Object.assign({ connected: true, mapping: 'standard', id: 'test', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }, o);

test('스틱의 작은 떨림은 무시하고 끝까지 밀면 1이 된다', () => {
  const p = pad(), g = create(() => [p], MAP);
  p.axes = [0.1, -0.1, 0.05, 0]; let s = g.poll(); assert.deepEqual([s.move.x, s.move.y, s.look.x], [0, 0, 0]);
  p.axes = [1, 0, 0, 1]; s = g.poll(); assert.equal(s.move.x, 1); assert.equal(s.look.y, 1);
  p.axes = [1, 1, 0, 0]; s = g.poll(); assert.ok(Math.hypot(s.move.x, s.move.y) <= 1.0001); // 대각선이 더 빠르지 않다
  p.axes = [0, 0, 0.5, 0]; s = g.poll(); assert.ok(s.look.x > 0 && s.look.x < 0.4); // 조준은 살짝 밀면 더 세밀하다
});

test('단추는 누른 순간 한 번만 눌림으로 알리고, 누르고 있는 동안은 유지로 알린다', () => {
  const p = pad(), g = create(() => [p], MAP);
  p.buttons[0] = { pressed: true, value: 1 }; p.buttons[7] = { pressed: false, value: 0.6 };
  let s = g.poll(); assert.deepEqual(s.pressed.sort(), ['fire', 'jump']); assert.ok(s.held.has('fire'));
  s = g.poll(); assert.deepEqual(s.pressed, []); assert.ok(s.held.has('jump'));
  p.buttons[0] = { pressed: false, value: 0 }; s = g.poll(); assert.deepEqual(s.released, ['jump']);
});

test('뽑으면 누르던 단추가 모두 풀리고 다시 꽂아도 이어진다', () => {
  let list = [null, pad()]; const g = create(() => list, MAP);
  list[1].buttons[7] = { pressed: true, value: 1 }; assert.ok(g.poll().held.has('fire'));
  list = [null, null]; const s = g.poll(); assert.equal(s.connected, false); assert.equal(s.held.size, 0); assert.deepEqual(s.released, ['fire']);
  list = [pad()]; assert.equal(g.poll().connected, true);
});

test('게임패드를 지원하지 않거나 막힌 브라우저에서도 멈추지 않는다', () => {
  for (const get of [undefined, () => { throw new Error('막힘'); }, () => null]) assert.equal(create(get, MAP).poll().connected, false);
});

test('방향 단추를 누르고 있으면 잠깐 뒤부터 반복해서 움직인다', () => {
  const p = pad(), g = create(() => [p], MAP); let n = 0;
  p.buttons[13] = { pressed: true, value: 1 };
  for (let t = 0; t < 1000; t += 16) if (g.poll(t).nav === 'down') n++;
  assert.ok(n >= 4 && n <= 8, String(n));
});

test('진동은 큰 모터와 작은 모터를 따로 줄 수 있고, 진동이 없는 패드에서도 멈추지 않는다', () => {
  const P = require('../js/gamepad.js'), got = [], pad = (v) => ({ connected: true, axes: [0, 0, 0, 0], buttons: [], vibrationActuator: v });
  const a = P.create(() => [pad({ playEffect: (k, o) => { got.push([o.strongMagnitude, o.weakMagnitude, o.duration]); } })], {}); a.rumble(0.5, 80); a.rumble(0, 40, 0.8); a.rumble(3, 40, 3); assert.deepEqual(got, [[0.5, 0.35, 80], [0, 0.8, 40], [1, 1, 40]]);
  P.create(() => [pad(null)], {}).rumble(1, 50); P.create(() => [], {}).rumble(1, 50, 0.2);
});
