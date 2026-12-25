// 공성 병과의 한도: 멀리서 쏘는 병과는 전선에 몇 기까지만 세울 수 있다. node --test
const test = require('node:test'), assert = require('node:assert'), S = require('../js/sim.js'), D = require('../js/data.js');
const make = (faction, o) => { const g = S.createGame(Object.assign({ faction, enemy: 'iron', seed: 5, styles: ['balanced', 'balanced'] }, o)); g.waveT = g.bossT = 1e9; g.cardN = 9; g.sides[1].isAI = false; return g; };
const order = (g, i, team = 0) => { const s = g.sides[team]; s.gold = 5000; s.unitCd[s.f.units[i].id] = 0; return S.command(g, team, { type: 'unit', i }); };
const CAPPED = Object.entries(D.FACTIONS).flatMap(([key, f]) => f.units.map((u, i) => ({ key, u, i })).filter((q) => q.u.cap));

test('탑보다 멀리서 쏘는 병과에는 모두 한도가 있다', () => {
  const far = Object.values(D.FACTIONS).flatMap((f) => f.units).filter((u) => u.range > 235); assert.deepEqual(far.map((u) => u.id).sort(), ['cannon', 'resonator']); for (const u of far) assert.ok(u.cap >= 3, u.id);
});
test('한도까지 서 있으면 더 살 수 없고, 하나가 쓰러지면 다시 살 수 있다. 광석과 승급 수도 그대로다', () => {
  for (const { key, u, i } of CAPPED) {
    const g = make(key), s = g.sides[0]; for (let n = 0; n < u.cap; n++) { assert.equal(S.room(g, s, u), u.cap - n); assert.equal(order(g, i), true); }
    assert.equal(S.room(g, s, u), 0); assert.equal(order(g, i), false, u.id); assert.equal(s.gold, 5000); assert.equal(s.buys[u.id], u.cap);
    const e = g.ents.find((q) => q.team === 0 && q.type === u.id); S.damage(g, g.sides[1].hero, e, 1e9); assert.equal(S.room(g, s, u), 1); assert.equal(order(g, i), true); assert.equal(order(g, i), false);
  }
});
test('상대의 수는 세지 않고, 한도가 없는 병과는 막지 않는다', () => {
  const g = make('iron'), i = g.sides[0].f.units.findIndex((u) => u.cap), cap = g.sides[0].f.units[i].cap; for (let n = 0; n < cap; n++) assert.equal(order(g, i, 1), true); assert.equal(order(g, i), true);
  assert.equal(S.room(g, g.sides[0], g.sides[0].f.units[0]), Infinity); for (let n = 0; n < 20; n++) assert.equal(order(g, 0), true);
});
test('인공지능은 한도가 찬 병과를 기다리느라 멈추지 않는다', () => {
  const { key, u, i } = CAPPED[0], g = make(key), s = g.sides[0]; while (S.room(g, s, u) > 0) order(g, i); for (let n = 0; n < 200; n++) assert.notEqual(S.pickUnit(g, 0), i);
});
test('맞상대 안내가 지금 수치로 실제로 붙여 본 결과와 같다', () => {
  const T = require('../tools/duel.js'), m = T.match(); assert.deepEqual(Object.keys(D.MATCH).sort(), Object.keys(m).sort());
  for (const id in m) for (const key in m[id]) { const list = m[id][key], best = list[0][1], told = list.find((q) => q[0] === D.MATCH[id][key]); assert.ok(told && told[1] >= best - 8, `${key} 가 ${id} 에: 안내 ${D.MATCH[id][key]}, 실제 ${JSON.stringify(list)}`); }
});
test('인공지능은 상대가 한 병과로 몰리면 잘 맞서는 병과를 더 뽑고, 실력이 좋을수록 더 그런다', () => {
  const table = require('../tools/duel.js').match(), iron = D.FACTIONS.iron.units, own = D.FACTIONS.crystal.units;
  const score = (difficulty, n, id) => { // 상대의 병과 n 명을 보고 고른 병과들이 그 병과와 맞붙었을 때의 점수 평균
    const g = S.createGame({ faction: 'iron', enemy: 'crystal', seed: 9, difficulty, styles: ['balanced', 'balanced'] }), worth = Object.fromEntries(table[iron[id].id].crystal); let sum = 0;
    for (let k = 0; k < n; k++) S.spawnUnit(g, 0, iron[id], 1500, 380); for (let k = 0; k < 6; k++) S.spawnUnit(g, 1, own[k % 2], 2200, 380); for (let k = 0; k < 1500; k++) sum += worth[own[S.pickUnit(g, 1)].id]; return sum / 1500;
  };
  for (const id of [0, 1]) { const calm = score('hard', 2, id), sharp = score('hard', 4, id), dull = score('easy', 4, id); assert.ok(sharp > calm + 5, `${iron[id].id}: ${calm} → ${sharp}`); assert.ok(sharp > dull + 1, `실력: ${dull} < ${sharp}`); }
});
