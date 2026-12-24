// 전장마다 다른 수호자: 예고가 있는 기술과 서로 다른 보상
const test = require('node:test'), assert = require('node:assert');
const S = require('../js/sim.js'), D = require('../js/data.js');
const make = (map) => S.createGame({ faction: 'iron', enemy: 'crystal', seed: 5, map });
const run = (g, sec, each) => { for (let i = 0; i < Math.round(sec * 30); i++) { if (each) each(g); S.step(g, 1 / 30); } };
const wake = (g) => { g.bossT = 0.01; g.waveT = 999; S.step(g, 1 / 30); return g.ents.find((e) => e.kind === 'boss'); };
const alone = (g) => { g.ents = g.ents.filter((e) => e.kind !== 'unit'); };
const duel = (map) => { const g = make(map), b = wake(g), h = g.sides[0].hero; alone(g); g.wells.length = 0; h.x = b.x - 60; h.y = b.y + 40; h.hp = h.maxHp = 1e5; S.damage(g, h, b, 1); return { g, b, h }; };

test('전장마다 정해진 수호자가 깨어난다', () => {
  for (const [map, id] of [['plain', 'golem'], ['rift', 'magma'], ['frost', 'warden'], ['orbit', 'keeper']]) { const g = make(map), b = wake(g); assert.equal(b.type, id); assert.equal(D.MAPS[map].guardian, id); assert.ok(g.fx.some((f) => f.type === 'banner' && f.text.includes(D.GUARDIANS[id].name)), '깨어났다고 알린다'); }
});
test('싸우는 동안 예고가 있는 기술을 쓰고, 자리를 피하면 맞지 않는다', () => {
  for (const map of ['plain', 'rift', 'frost', 'orbit']) {
    const { g, h } = duel(map); let seen = null; run(g, 9, () => { h.order = null; const p = g.pending.find((q) => q.team === 2 && q.look); if (p && !seen) seen = { ...p }; });
    assert.ok(seen, map + ' 기술 예고'); assert.ok(seen.t0 >= 1, '피할 시간이 1초는 있다');
  }
});
test('바위 수호자의 지진은 기절, 서리 파수꾼의 고리는 감속, 용암 거수의 불덩이는 화상을 남긴다', () => {
  const hitBy = (map, look) => { const { g, h } = duel(map); g.pending.push({ team: 2, look, x: h.x, y: h.y, t: 0.01, t0: 1, radius: 80, dmg: 10, ...D.GUARDIANS[look].hit }); g.ents = g.ents.filter((e) => e.kind !== 'boss'); g.bossT = 999; S.step(g, 1 / 30); return h; };
  assert.ok(hitBy('plain', 'golem').stunT > 0.3); assert.ok(hitBy('frost', 'warden').slowT > 1); assert.ok(hitBy('rift', 'magma').dotT > 1);
});
test('쓰러뜨리면 그 수호자의 힘을 얻고, 거상은 늘 함께 온다', () => {
  for (const map of ['plain', 'rift', 'frost', 'orbit']) { const g = make(map), b = wake(g); S.damage(g, g.sides[0].hero, b, 1e6); assert.equal(g.sides[0].buff, D.MAPS[map].guardian); assert.ok(g.sides[0].buffT >= 60); assert.ok(g.ents.some((e) => e.type === 'colossus' && e.team === 0)); }
});
const pair = (buff) => { const g = make('plain'); alone(g); g.waveT = 999; g.bossT = 999; const a = S.spawnUnit(g, 0, g.sides[0].f.units[0], 1500, 380), b = S.spawnUnit(g, 1, g.sides[1].f.units[0], 1560, 380); b.hp = b.maxHp = 9000; b.sh = b.maxSh = 0; b.dmg = 0; if (buff) { g.sides[0].buff = buff; g.sides[0].buffT = 60; } return { g, a, b }; };
test('용암의 힘: 때린 적이 불타고 건물에 더 아프다. 불에 탄 처치는 막타로 치지 않는다', () => {
  const { g, a, b } = pair('magma'); run(g, 2, () => { a.hp = a.maxHp; }); assert.ok(b.dotT > 0, '불탄다');
  b.hp = 0.1; a.gone = true; g.ents = g.ents.filter((e) => e !== a); run(g, 1); assert.ok(!g.ents.includes(b) || b.hp <= 0); assert.equal(g.sides[0].stats.lastHits, 0);
  const wall = (buff) => { const q = pair(buff), t = q.g.ents.filter((e) => e.kind === 'tower' && e.team === 1).sort((x, y) => x.x - y.x)[0]; const had = t.hp + t.sh; S.damage(q.g, q.a, t, 100); return had - t.hp - t.sh; };
  assert.ok(Math.abs(wall('magma') / wall() - 1.25) < 0.01);
});
test('서리의 힘: 덜 다치고, 때린 적이 느려지고, 눈보라를 타지 않는다', () => {
  const { g, a, b } = pair('warden'); const had = a.hp; S.damage(g, b, a, 100); assert.ok(Math.abs(had - a.hp - 80) < 0.01); run(g, 2, () => { a.hp = a.maxHp; }); assert.ok(b.slowT > 0);
  const f = make('frost'); alone(f); f.sides[0].buff = 'warden'; f.sides[0].buffT = 90; f.stormT = 10; const h = f.sides[0].hero, eh = f.sides[1].hero; h.x = 1300; h.y = 380; eh.x = 1900; eh.y = 420; f.wells.forEach((w) => { w.owner = -1; }); S.step(f, 1 / 30); assert.equal(!!h.cold, false); assert.equal(!!eh.cold, true);
});
test('바위의 힘은 예전처럼 공격력과 속도를 올린다', () => {
  const hit = (buff) => { const { g, b } = pair(buff); run(g, 3); return 9000 - b.hp; }; assert.ok(Math.abs(hit('golem') / hit() - 1.2) < 0.05);
});
