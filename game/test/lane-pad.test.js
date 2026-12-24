// 전략 게임의 게임패드 조작 검증
const test = require('node:test');
const assert = require('node:assert');
const PAD = require('../js/gamepad.js'), LP = require('../js/lane-pad.js');
const N = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'back', 'start', 'ls', 'rs', 'up', 'down', 'left', 'right'];
function rig(over) {
  const p = { connected: true, axes: [0, 0, 0, 0], buttons: N.map(() => ({ pressed: false, value: 0 })) }, log = [], seen = [];
  const say = (k) => (...a) => { log.push([k, ...a]); return true; };
  const hero = { x: 500, y: 300, dead: 0 }, api = Object.assign({ hero: () => hero, box: () => null, onBack: () => null, order: say('order'), skill: say('skill'), near: () => null, act: say('act'), focus: (on) => seen.push(on) }, over);
  const lp = LP.create(PAD.create(() => [p], LP.MAP), api);
  return { p, log, seen, hero, lp, press(...names) { N.forEach((n, i) => { p.buttons[i] = { pressed: names.includes(n), value: names.includes(n) ? 1 : 0 }; }); } };
}

test('왼쪽 스틱으로 걷고, 놓으면 멈춘다. 명령은 너무 자주 보내지 않는다', () => {
  const r = rig(); r.p.axes[0] = 1; for (let t = 0; t < 300; t += 16) r.lp.tick(t);
  const m = r.log.filter((l) => l[0] === 'order'); assert.ok(m.length >= 2 && m.length <= 5, String(m.length)); assert.equal(m[0][1].type, 'move'); assert.ok(m[0][1].x > 560); assert.equal(m[0][1].y, 300);
  r.log.length = 0; r.p.axes[0] = 0; r.lp.tick(400); r.lp.tick(416);
  assert.deepEqual(r.log.filter((l) => l[0] === 'order'), [['order', { type: 'move', x: 500, y: 300 }]]);
});

test('스킬은 오른쪽 스틱 쪽으로, 스틱을 두면 자동으로 겨냥한다', () => {
  const r = rig(); r.press('x'); r.lp.tick(0); assert.deepEqual(r.log, [['skill', 0, null]]);
  r.log.length = 0; r.press(); r.lp.tick(16); r.press('rt'); r.p.axes[2] = 0; r.p.axes[3] = -1; r.lp.tick(32);
  const s = r.log.find((l) => l[0] === 'skill'); assert.equal(s[1], 3); assert.ok(Math.abs(s[2].x) < 1e-9 && s[2].y < -0.99);
  r.log.length = 0; r.lp.tick(48); assert.equal(r.log.filter((l) => l[0] === 'skill').length, 0, '누르고 있어도 한 번만');
});

test('A 는 가까운 건설 자리를 열고, 없으면 가까운 적을 친다', () => {
  const a = rig({ near: () => ({ slot: 3 }) }); a.press('a'); a.lp.tick(0); assert.deepEqual(a.log[0], ['act', 'build', 3]);
  const b = rig({ near: () => ({ id: 77 }) }); b.press('a'); b.lp.tick(0); assert.deepEqual(b.log[0], ['order', { type: 'attack', id: 77 }]);
});

test('방향 단추로 병력을 뽑고, 창이 열려 있으면 전투 조작을 하지 않는다', () => {
  const r = rig(); r.press('up'); r.lp.tick(0); assert.deepEqual(r.log, [['act', 'u1']]);
  const box = {}, m = rig({ box: () => box }); const seen = []; m.lp.menu = (b) => seen.push(b); m.press('up', 'x'); m.p.axes[0] = 1; m.lp.tick(0); assert.deepEqual(m.log, []); assert.deepEqual(seen, [box]);
  // 창을 닫으려고 누른 단추가 그대로 스킬이 되면 안 된다
  m.lp.menu = () => {}; let open = true; const n = rig({ box: () => (open ? box : null) }); n.lp.menu = () => {}; n.press('x'); n.lp.tick(0); open = false; n.lp.tick(16); assert.deepEqual(n.log, []);
});

test('창이 열려 있을 때 X 는 그 창의 두 번째 동작(카드 다시 뽑기)을 한 번만 부른다', () => {
  const box = {}, seen = [], r = rig({ box: () => box, extra: (b) => seen.push(b) }); r.lp.menu = () => {}; r.press('x'); r.lp.tick(0); r.lp.tick(16); assert.deepEqual(seen, [box]); assert.deepEqual(r.log, []);
});

test('패드가 없으면 아무것도 하지 않고, 단추 이름을 알려 준다', () => {
  const r = rig(); r.p.connected = false; r.press('x', 'a'); r.lp.tick(0); assert.deepEqual(r.log, []); assert.equal(r.lp.on, false);
  r.p.connected = true; r.press(); r.lp.tick(16); r.lp.tick(32); r.p.connected = false; r.lp.tick(48); assert.deepEqual(r.seen, [true, false], '연결과 끊김은 한 번씩만 알린다');
  assert.equal(r.lp.label('q'), 'X'); assert.equal(r.lp.label('r'), 'RT'); assert.equal(r.lp.label('u1'), '↑'); assert.equal(new Set(Object.values(LP.MAP)).size, Object.keys(LP.MAP).length);
});
