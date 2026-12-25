// 병과별 활약: 어느 병과가 얼마나 때리고 쓰러뜨렸는지 센다. node --test
const test = require('node:test'), assert = require('node:assert'), S = require('../js/sim.js'), D = require('../js/data.js'), M = require('../js/lane-meta.js');
const make = (o) => { const g = S.createGame(Object.assign({ faction: 'iron', enemy: 'spore', seed: 5, styles: ['balanced', 'balanced'] }, o)); g.waveT = g.bossT = 1e9; g.cardN = 9; for (const s of g.sides) s.isAI = false; g.sides[0].hero.x = 200; g.sides[1].hero.x = 3300; return g; };
const run = (g, t) => { for (let i = 0; i < t * 30; i++) S.step(g, 1 / 30); };

test('산 병과가 때린 만큼과 쓰러뜨린 수를 병과마다 따로 센다', () => {
  const g = make(), [a, b] = g.sides, put = (team, i, x) => S.spawnUnit(g, team, g.sides[team].f.units[i], x, 380); assert.deepEqual(a.stats.by, {});
  for (let k = 0; k < 4; k++) { put(0, 0, 1700); put(0, 1, 1750); put(1, 0, 1900); } run(g, 12);
  assert.ok(a.stats.by.rifle.dmg > 100 && a.stats.by.bulwark.dmg > 20 && b.stats.by.fang.dmg > 50, JSON.stringify([a.stats.by, b.stats.by])); assert.equal(a.stats.by.cannon, undefined);
  assert.ok(Math.abs(a.stats.by.rifle.dmg + a.stats.by.bulwark.dmg - a.stats.dmg.unit) < 1, '병력 몫과 맞는다'); assert.equal(a.stats.by.rifle.kills + a.stats.by.bulwark.kills, 4); assert.equal(a.stats.kills, 4);
});
test('지휘관과 방어탑이 한 일은 병과에 섞이지 않는다', () => {
  const g = make(), a = g.sides[0], e = S.spawnUnit(g, 1, g.sides[1].f.units[0], 1500, 380), t = g.forts.find((f) => f.team === 0 && f.kind === 'tower'), o = S.spawnUnit(g, 1, g.sides[1].f.units[0], 1500, 380);
  S.damage(g, a.hero, e, 1e4); S.damage(g, t, o, 1e4); assert.equal(a.stats.kills, 2); assert.deepEqual(a.stats.by, {});
  const u = S.spawnUnit(g, 1, g.sides[1].f.units[0], 1500, 380); S.damage(g, null, u, 1e4); assert.ok(u.gone, '때린 쪽이 없어도(저절로 무너지는 건물처럼) 멈추지 않는다'); assert.deepEqual(a.stats.by, {});
});
test('결과에는 병과마다 산 횟수, 계급, 피해, 처치가 함께 담기고, 나머지는 물결 병사 몫이다', () => {
  const g = make({ autoplay: true }); for (const s of g.sides) s.isAI = true; g.waveT = 5; run(g, 240); const r = M.summary(g, {});
  r.ranks.forEach((l, i) => { let sum = 0; for (const q of l) { const own = g.sides[i].stats.by[q.id]; assert.equal(q.dmg, own ? Math.round(own.dmg) : 0); assert.equal(q.kills, own ? own.kills : 0); sum += q.dmg; } assert.ok(sum <= r.dmg[i].unit + 2 && sum > 0); });
  const best = M.star(r); assert.ok(best && r.ranks[0].every((q) => q.dmg <= best.dmg)); assert.equal(M.star(Object.assign({}, r, { ranks: [[{ id: 'rifle', n: 0, lv: 0, dmg: 0, kills: 0 }], []] })), null);
});
test('이 칸이 없던 때 저장한 판을 이어도 멈추지 않는다', () => {
  const g = make(); delete g.sides[0].stats.by; delete g.sides[1].stats.by; assert.equal(M.deed(g.sides[0], 'rifle').dmg, 0); S.spawnUnit(g, 0, g.sides[0].f.units[0], 1700, 380); S.spawnUnit(g, 1, g.sides[1].f.units[0], 1800, 380); run(g, 3); assert.ok(M.deed(g.sides[0], 'rifle').dmg > 0); M.summary(g, {});
});
