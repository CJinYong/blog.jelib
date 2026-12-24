// 결전 병기: 5분 뒤부터 한 번에 하나만 거느리는 종족별 대형 병력
const test = require('node:test'), assert = require('node:assert');
const S = require('../js/sim.js'), D = require('../js/data.js');
const make = (faction, enemy) => { const g = S.createGame({ faction, enemy: enemy || 'iron', seed: 5 }); g.waveT = g.bossT = 9999; g.cardN = 9; g.ents = g.ents.filter((e) => e.kind !== 'unit'); return g; };
const run = (g, sec, each) => { for (let i = 0; i < Math.round(sec * 30); i++) { if (each) each(g); S.step(g, 1 / 30); } };
const buy = (g) => S.command(g, 0, { type: 'unit', i: 3 });
const mine = (g, id) => g.ents.filter((e) => e.team === 0 && e.type === id && e.hp > 0);

test('5분이 지나야 뽑을 수 있고, 한 번에 하나만 거느린다', () => {
  for (const k of ['iron', 'spore', 'crystal']) {
    const g = make(k), f = D.FACTIONS[k].finisher; g.sides[0].gold = 9999; assert.equal(f.from, 300); assert.equal(buy(g), false, '아직 이르다'); g.t = 301; assert.equal(buy(g), true); assert.equal(g.sides[0].gold, 9999 - f.cost); assert.equal(mine(g, f.id).length, 1);
    g.sides[0].unitCd[f.id] = 0; assert.equal(buy(g), false, '살아 있는 동안은 더 못 뽑는다'); mine(g, f.id)[0].hp = 0; g.ents = g.ents.filter((e) => e.hp > 0); assert.equal(buy(g), true);
  }
});
test('거신 전차 곁의 병사는 피해를 덜 받고, 전차 자신은 그대로 받는다', () => {
  const g = make('iron', 'spore'); g.t = 301; g.sides[0].gold = 999; buy(g); const t = mine(g, 'juggernaut')[0]; t.x = 1500; t.y = 380; const foe = S.spawnUnit(g, 1, g.sides[1].f.units[0], 2000, 380), near = S.spawnUnit(g, 0, g.sides[0].f.units[0], 1560, 380), far = S.spawnUnit(g, 0, g.sides[0].f.units[0], 1000, 380);
  S.step(g, 1 / 30); const hit = (e) => { const had = e.hp; S.damage(g, foe, e, 50); return had - e.hp; };
  assert.ok(Math.abs(hit(near) - 42.5) < 0.01); assert.ok(Math.abs(hit(far) - 50) < 0.01); assert.ok(Math.abs(hit(t) - 50) < 0.01);
});
test('둥지 어미는 새끼를 낳되 끝없이 쌓이지 않고, 새끼는 광석을 거의 주지 않는다', () => {
  const g = make('spore'); g.t = 301; g.sides[0].gold = 999; buy(g); const m = mine(g, 'broodmother')[0]; m.spd = 0; m.x = 700;
  run(g, 9, () => { m.hp = m.maxHp; }); const kids = mine(g, 'fang'); assert.equal(kids.length, 2); assert.ok(kids[0].bounty <= 5);
  run(g, 80, () => { m.hp = m.maxHp; for (const e of mine(g, 'fang')) { e.x = 700; e.hp = e.maxHp; } }); assert.ok(mine(g, 'fang').length <= 8, '한 번에 여덟까지');
});
test('성광 집정체의 광선은 곁의 셋에게 더 튄다', () => {
  const g = make('crystal', 'iron'); g.t = 301; g.sides[0].gold = 999; buy(g); const a = mine(g, 'archon')[0]; a.x = 1500; a.y = 380; a.spd = 0;
  const foes = Array.from({ length: 6 }, (_, i) => { const e = S.spawnUnit(g, 1, g.sides[1].f.units[0], 1620 + i * 12, 380); e.spd = 0; e.dmg = 0; return e; }); run(g, 0.2);
  assert.equal(foes.filter((e) => e.hp < e.maxHp).length, 4, '맞은 하나와 튄 셋'); assert.ok(g.fx.some((f) => f.type === 'arc'));
});
test('인공지능도 때가 되면 결전 병기를 뽑는다', () => {
  let n = 0; for (let k = 0; k < 6; k++) { const g = S.createGame({ faction: ['iron', 'spore', 'crystal'][k % 3], enemy: ['spore', 'crystal', 'iron'][k % 3], autoplay: true, seed: k * 17 + 3 }), ids = g.sides.map((s) => s.f.finisher.id), seen = new Set(); while (!g.over && g.t < 700) { S.step(g, 1 / 20); g.fx.length = 0; for (const e of g.ents) if (ids.includes(e.type)) seen.add(e.team); } n += seen.size; }
  assert.ok(n >= 7, `12쪽 가운데 ${n}쪽이 뽑았다`);
});
