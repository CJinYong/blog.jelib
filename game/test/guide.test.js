// 첫 전투 길잡이: 직접 해 보아야 다음 단계로 넘어간다
const test = require('node:test'), assert = require('node:assert');
const S = require('../js/sim.js'), G = require('../js/lane-guide.js');
const make = () => { const g = S.createGame({ faction: 'iron', enemy: 'spore', difficulty: 'easy', seed: 7 }); return { g, k: G.create(g) }; };
const run = (g, k, sec) => { for (let i = 0; i < sec * 30; i++) { S.step(g, 1 / 30); g.fx.length = 0; k.update(1 / 30); } };

test('가만히 있으면 첫 단계에 머문다', () => {
  const { g, k } = make(); run(g, k, 20);
  assert.equal(k.step.id, 'move'); assert.ok(k.step.spot && k.step.spot.x > g.sides[0].hero.x, '갈 곳을 앞쪽에 표시한다');
});
test('표시된 곳으로 움직이면 병력 뽑기로, 뽑으면 스킬로 넘어간다', () => {
  const { g, k } = make(); S.command(g, 0, { type: 'move', ...k.step.spot }); run(g, k, 6);
  assert.equal(k.step.id, 'army'); assert.equal(k.step.button, 'u1');
  g.sides[0].gold = 500; assert.ok(S.command(g, 0, { type: 'unit', i: 0 })); run(g, k, 2);
  assert.equal(k.step.id, 'skill');
});
test('순서를 앞질러 한 일도 인정한다', () => {
  const { g, k } = make(); g.sides[0].gold = 900; S.command(g, 0, { type: 'unit', i: 0 }); S.command(g, 0, { type: 'build', slot: g.slots.find((q) => q.team === 0).id, i: 0 });
  S.command(g, 0, { type: 'move', ...k.step.spot }); run(g, k, 8); assert.equal(k.step.id, 'skill'); g.sides[0].stats.lastHits = 1; g.sides[0].hero.skillCd[0] = 5; run(g, k, 4);
  assert.equal(k.step.id, 'siege', '막타와 방어탑은 이미 했으므로 건너뛴다');
});
test('방어탑 단계는 광석이 모자라면 모자란 만큼을 알려 준다', () => {
  const { g, k } = make(); const s = g.sides[0]; k.skipTo('build'); s.gold = 10; run(g, k, 0.1);
  assert.ok(k.step.need > 0); s.gold = 999; run(g, k, 0.1); assert.equal(k.step.need, 0); assert.ok(k.step.spot.y > 380, '안내 글에 가리지 않는 아래쪽 자리');
});
test('적 방어탑을 때리면 끝나고, 끝난 뒤에는 단계가 없다', () => {
  const { g, k } = make(); k.skipTo('siege'); run(g, k, 0.2); assert.equal(k.done, false);
  const t = g.ents.filter((e) => e.team === 1 && e.kind === 'tower').sort((a, b) => a.x - b.x)[0]; S.damage(g, g.sides[0].hero, t, 60); run(g, k, 2);
  assert.equal(k.done, true); assert.equal(k.step, null); assert.equal(k.at, G.STEPS.length);
});
test('모든 단계에 조작 방식마다 다른 안내 글이 있다', () => {
  for (const s of G.STEPS) for (const mode of ['mouse', 'touch', 'pad']) { const t = G.text(s.id, mode, (id) => id.toUpperCase()); assert.ok(t.length > 8 && !/undefined/.test(t), s.id + mode); }
  assert.notEqual(G.text('move', 'touch', String), G.text('move', 'mouse', String));
});
test('적 병사가 멀면 스킬 단계는 앞으로 나아가라고 알려 준다', () => {
  const { g, k } = make(); k.skipTo('skill'); g.ents = g.ents.filter((e) => e.kind !== 'unit'); k.update(0.1); const h = g.sides[0].hero;
  assert.equal(k.step.far, true); assert.equal(k.step.button, null); assert.ok(k.step.spot.x > h.x);
  const e = S.spawnUnit(g, 1, g.sides[1].f.units[0], h.x + 150, h.y); k.update(0.1); assert.equal(k.step.far, false); assert.equal(k.step.button, 'q'); assert.ok(Math.abs(k.step.spot.x - (h.x + 150)) < 5, '가까운 적을 가리킨다');
});
