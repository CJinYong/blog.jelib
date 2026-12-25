// 두 번째 전장(용암 균열) 검증: node --test
const test = require('node:test');
const assert = require('node:assert');
const S = require('../js/sim.js');
const { MAPS } = require('../js/data.js');
const make = (o) => { const g = S.createGame(Object.assign({ faction: 'iron', enemy: 'spore', seed: 3, map: 'rift' }, o)); g.sides[1].isAI = false; g.waveT = 1e9; g.bossT = 1e9; g.cardN = 9; g.ventT = 1e9; return g; };
const run = (g, sec, each) => { for (let i = 0; i < sec * 30; i++) { S.step(g, 1 / 30); if (each) each(); } };
const L = MAPS.rift.lake, depth = (e) => Math.hypot((e.x - L.x) / L.rx, (e.y - L.y) / L.ry); // 1보다 작으면 용암 속
const far = (g) => { for (const f of g.forts) f.range = 0; }; // 탑이 끼어들지 않게

test('전장을 고르지 않으면 평원, 고르면 그 전장이 열린다', () => {
  assert.equal(S.createGame({ faction: 'iron', enemy: 'spore' }).map.id, 'plain');
  assert.equal(make().map.id, 'rift');
  for (const m of Object.values(MAPS)) { assert.ok(m.name && m.desc && m.theme); const g = S.createGame({ faction: 'iron', enemy: 'spore', map: m.id }); assert.equal(g.slots.length, 10); if (m.lake) for (const e of [...g.forts, ...g.slots]) assert.ok(depth(e) > 1.05); }
});

test('병사는 용암에 들어가지 않고 북쪽 길과 남쪽 길로 호수를 돌아간다', () => {
  for (const path of [-1, 1]) {
    const g = make(); far(g); S.command(g, 0, { type: 'path', v: path });
    const e = S.spawnUnit(g, 0, g.sides[0].f.units[1], 1100, 380); g.sides[1].hero.x = 3100; let side = 0;
    run(g, 14, () => { assert.ok(depth(e) >= 0.99); if (Math.abs(e.x - L.x) < 60) side = Math.sign(e.y - L.y); });
    assert.equal(side, path); assert.ok(e.x > L.x + 60, 'x ' + e.x);
  }
});

test('지휘관은 호수를 가로지르라고 해도 돌아가고, 용암 속을 찍으면 물가에 선다', () => {
  const g = make(); far(g); const h = g.sides[0].hero; h.x = 1600; h.y = 256;
  S.command(g, 0, { type: 'move', x: 1600, y: 504 }); run(g, 9, () => assert.ok(depth(h) >= 0.99));
  assert.ok(Math.hypot(h.x - 1600, h.y - 504) < 12);
  S.command(g, 0, { type: 'move', x: 1610, y: 390 }); run(g, 4); assert.equal(h.order, null); assert.ok(depth(h) >= 0.99);
});

test('광맥 거점을 지키고 서면 차지하고, 차지한 만큼 수입이 는다', () => {
  const g = make(); far(g); const h = g.sides[0].hero, w = g.wells[0], s = g.sides[0]; const base = S.incomeRate(g, s);
  assert.equal(w.owner, -1); h.x = w.x; h.y = w.y; run(g, 7);
  assert.equal(w.owner, 0); const more = S.incomeRate(g, s); w.owner = -1; assert.ok(S.WELL_INCOME > 1 && Math.abs(more - S.incomeRate(g, s) - S.WELL_INCOME) < 1e-9 && more > base); w.owner = 0;
  h.x = 300; h.y = 380; h.order = null; run(g, 3); assert.equal(w.owner, 0); // 떠나도 유지된다
  const f = g.sides[1].hero; f.x = w.x; f.y = w.y; run(g, 5); assert.equal(w.owner, -1); run(g, 7); assert.equal(w.owner, 1);
});

test('용암 분출은 예고 뒤에 양쪽 모두를 덮치고 건물은 해치지 않는다', () => {
  const g = make(); far(g); g.ventT = 0; S.step(g, 1 / 30);
  assert.ok(g.pending.length >= 2 && g.pending.every((p) => p.team === 2 && p.t > 1.5));
  const p = g.pending[0], a = S.spawnUnit(g, 0, g.sides[0].f.units[1], p.x, p.y), b = S.spawnUnit(g, 1, g.sides[1].f.units[2], p.x, p.y);
  a.stunT = b.stunT = 3; const gold = g.sides[0].gold; run(g, 2.8);
  assert.ok(a.hp < a.maxHp && b.hp < b.maxHp); assert.ok(g.forts.every((f) => f.hp === f.maxHp));
  assert.ok(g.sides[0].gold >= gold);
});

test('용암 균열에서도 AI끼리 대전하면 승부가 난다', () => {
  const g = S.createGame({ faction: 'crystal', enemy: 'iron', autoplay: true, seed: 5, map: 'rift' });
  while (!g.over && g.t < 1500) { S.step(g, 1 / 20); g.fx.length = 0; for (const e of g.ents) if (e.armor !== 'building' && e.hp > 0) assert.ok(depth(e) >= 0.98, e.type || e.kind); }
  assert.ok(g.over);
});
