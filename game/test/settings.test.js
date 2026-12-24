const test = require('node:test');
const assert = require('node:assert');
const { create } = require('../js/settings.js');
const memory = (init) => { const m = new Map(Object.entries(init || {})); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };
const ACTIONS = [{ id: 'up', name: '앞', code: 'KeyW' }, { id: 'reload', name: '장전', code: 'KeyR' }];

test('바꾼 설정은 다시 열어도 남고, 잘못된 값은 받지 않는다', () => {
  const box = memory(), a = create(box); a.actions(ACTIONS);
  assert.equal(a.set('music', 0.3), true); assert.equal(a.set('music', 99), false); assert.equal(a.set('quality', '없음'), false); assert.equal(a.set('flash', 'x'), false);
  a.bind('up', 'KeyI');
  const b = create(box); b.actions(ACTIONS);
  assert.equal(b.get('music'), 0.3); assert.equal(b.get('quality'), 'auto'); assert.equal(b.key('up'), 'KeyI');
});

test('쓰던 키를 다른 동작에 주면 서로 맞바뀌어 겹치지 않는다', () => {
  const a = create(memory()); a.actions(ACTIONS); a.bind('up', 'KeyR');
  assert.equal(a.action('KeyR'), 'up'); assert.equal(a.action('KeyW'), 'reload'); assert.equal(a.bind('up', 'Escape'), false);
});

test('저장 내용이 깨져 있어도 기본값으로 시작하고, 예전 감도·음량을 이어받는다', () => {
  assert.equal(create(memory({ nf_settings: '{깨짐' })).get('sens'), 1);
  const a = create(memory({ nf_sens: '1.6', nf_vol: '0.5' })); assert.equal(a.get('sens'), 1.6); assert.equal(a.get('master'), 0.5);
});

test('한 게임에서 저장해도 다른 게임의 키 설정이 지워지지 않는다', () => {
  const box = memory(), a = create(box); a.actions(ACTIONS); a.bind('up', 'KeyI');
  const b = create(box); b.actions([{ id: 'skill', name: '스킬', code: 'KeyQ' }]); b.set('music', 0.2);
  const c = create(box); c.actions(ACTIONS); assert.equal(c.key('up'), 'KeyI');
});

test('예전 음량이 지금 범위를 넘으면 끝값으로 이어받고, 다시 열어도 유지된다', () => {
  const box = memory({ nf_vol: '1.9', nf_sens: '2.3' }), a = create(box);
  assert.equal(a.get('master'), 1.5); assert.equal(a.get('sens'), 2.3);
  a.set('fov', 90); const b = create(box);
  assert.equal(b.get('master'), 1.5); assert.equal(b.get('sens'), 2.3); assert.equal(b.get('fov'), 90);
});

test('기기별 기본값은 고르지 않은 설정에만 적용되고, 처음 값으로 되돌려도 유지된다', () => {
  const box = memory(), a = create(box); a.set('music', 0.2);
  const phone = create(box); phone.defaults({ autoFire: true }); assert.equal(phone.get('autoFire'), true);
  phone.set('autoFire', false); const again = create(box); again.defaults({ autoFire: true }); assert.equal(again.get('autoFire'), false);
  again.reset(); assert.equal(again.get('autoFire'), true); assert.equal(again.get('music'), 0.8);
  const next = create(box); next.defaults({ autoFire: true }); assert.equal(next.get('autoFire'), true); assert.equal(next.get('music'), 0.8);
});

test('브라우저가 먼저 쓰는 키는 고를 수 없다', () => {
  const a = create(memory()); a.actions(ACTIONS);
  for (const code of ['Escape', 'ControlLeft', 'MetaRight', 'AltLeft', 'F5', '']) assert.equal(a.bind('up', code), false, code);
  for (const code of ['KeyF', 'ShiftLeft', 'Tab', 'ArrowUp', 'Space']) assert.equal(a.bind('up', code), true, code);
});

test('게임마다 필요한 설정 항목을 더할 수 있고, 다른 게임이 저장해도 값이 남는다', () => {
  const S = require('../js/settings.js'), m = new Map(), st = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) };
  const a = S.create(st), got = []; a.extend({ guide: { tab: '조작', name: '첫 판 안내', def: true } }); a.on((k) => got.push(k));
  assert.ok(got.includes('guide')); assert.equal(a.get('guide'), true); a.set('guide', false);
  const other = S.create(st); assert.equal(other.get('guide'), undefined); other.set('fov', 80); // 이 항목을 모르는 게임
  const again = S.create(st); again.extend({ guide: { tab: '조작', name: '첫 판 안내', def: true } }); assert.equal(again.get('guide'), false); assert.equal(again.get('fov'), 80);
});

test('두 창에서 함께 열어도 서로 바꾼 값을 덮어쓰지 않는다', () => {
  const box = memory({ nf_settings: JSON.stringify({ sens: 1.2 }) }), a = create(box), b = create(box); a.actions(ACTIONS); b.actions([{ id: 'skill', name: '스킬', code: 'KeyQ' }]);
  b.set('sens', 2); b.bind('skill', 'KeyZ'); a.set('music', 0.3); // a 는 b 가 바꾼 것을 모른다
  const c = create(box); c.actions(ACTIONS.concat({ id: 'skill', name: '스킬', code: 'KeyQ' }));
  assert.equal(c.get('sens'), 2); assert.equal(c.get('music'), 0.3); assert.equal(c.key('skill'), 'KeyZ');
});

test('저장값이 이상한 형식이어도 색과 화질을 잃지 않는다', () => {
  for (const bad of ['{"palette":"toString","quality":"constructor","keys":5}', '[]', '7', '"글"', '{"keys":{"up":3},"fov":"90"}']) {
    const a = create(memory({ nf_settings: bad })); a.actions(ACTIONS);
    assert.match(a.colors().ally, /^#/, bad); assert.equal(a.get('quality'), 'auto', bad); assert.equal(a.key('up'), 'KeyW', bad); assert.equal(a.set('music', 0.5), true);
  }
});
