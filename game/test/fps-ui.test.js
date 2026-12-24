const test = require('node:test');
const assert = require('node:assert');
const F = require('../js/fps-sim.js'), S = require('../js/settings.js'), U = require('../js/fps-ui.js');
const memory = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) }; };

test('기본 키는 서로 겹치지 않고, 요청한 동작을 모두 바꿀 수 있다', () => {
  const list = U.actions(F); assert.equal(new Set(list.map((a) => a.code)).size, list.length);
  for (const id of ['forward', 'back', 'left', 'right', 'jump', 'dash', 'sprint', 'reload', 'nade', 'ult', 'build', 'w1', 'w6', 'shop1', 'shop4', 'pause']) assert.ok(list.some((a) => a.id === 'fps.' + id), id);
});

test('바꾼 키로 동작을 찾고, 화살표 같은 보조 키는 다른 동작에 주면 양보한다', () => {
  const s = S.create(memory()), K = U.controls(s, F);
  assert.equal(K.idOf('KeyW'), 'forward'); assert.equal(K.idOf('ArrowUp'), 'forward'); assert.equal(K.idOf('Escape'), 'pause'); assert.equal(K.idOf('KeyY'), null);
  s.bind('fps.reload', 'ArrowUp'); assert.equal(K.idOf('ArrowUp'), 'reload'); assert.equal(K.idOf('KeyR'), null); assert.equal(K.name('reload'), '↑');
  K.down.add('KeyW'); assert.equal(K.held('forward'), true); K.down.delete('KeyW'); assert.equal(K.held('forward'), false);
});
