// 여는 장면 검증: node --test
const test = require('node:test'), assert = require('node:assert'), T = require('../js/lane-tour.js'), M = require('../js/lane-meta.js');
test('여는 장면은 처음 가는 곳에서만 나온다', () => {
  const p = M.load({}); assert.ok(T.due(p, { mode: 'stage', stage: 's11' }, 'plain') && T.due(p, { mode: 'horde' }, 'rift') && T.due(p, { mode: 'free', guide: true }, 'plain'));
  assert.ok(!T.due(p, { mode: 'free' }, 'plain') && !T.due(p, { mode: 'daily' }, 'plain') && !T.due(p, { mode: 'stage', stage: 's11', dare: {} }, 'plain') && !T.due(p, null, 'plain'));
  const id = require('../js/data.js').STAGES[0].id; p.stars[id] = 1; p.horde.rift = 4; assert.ok(!T.due(p, { mode: 'stage', stage: id }, 'plain') && !T.due(p, { mode: 'horde' }, 'rift') && T.due(p, { mode: 'horde' }, 'frost'));
});
test('적 본진에서 시작해 내 지휘관에게 끊김 없이 이르고, 짧게 끝난다', () => {
  for (const o of [{ guide: true }, {}, { horde: true }]) {
    const t = T.create(Object.assign({ from: 3000, to: 400, foe: '적' }, o)); assert.ok(t.dur <= 6 && (o.guide || t.dur <= 3)); let was = t.at(0); assert.ok(was.x === 3000 && was.tilt === 1 && was.say && !was.end);
    for (let s = 0; s <= t.dur; s += 1 / 60) { const q = t.at(s); assert.ok(q.x <= was.x + 1e-9 && was.x - q.x < 90 && Math.abs(q.zoom - was.zoom) < 0.02 && q.tilt <= was.tilt + 1e-9); was = q; }
    const e = t.at(t.dur); assert.ok(Math.abs(e.x - 400) < 1e-6 && Math.abs(e.zoom - 1) < 1e-6 && e.tilt < 1e-6 && e.end);
  }
});
test('첫 전투에서는 무엇을 부수고 무엇을 지킬지 읽을 만큼 보여 준다', () => {
  const t = T.create({ from: 3000, to: 400, guide: true }), said = {}; for (let s = 0; s < t.dur; s += 0.01) { const q = t.at(s).say; if (q) said[q[0]] = (said[q[0]] || 0) + 0.01; } assert.ok(said['적 본진'] > 2 && said['내 본진'] > 1.5);
  assert.ok(/부술 수는 없/.test(T.create({ from: 1, to: 0, horde: true }).at(0).say[1]));
});
