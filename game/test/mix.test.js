// 혼성 편제: 세 병과를 함께 세우면 병사가 모두 더 세게 때린다. node --test
const test = require('node:test'), assert = require('node:assert'), S = require('../js/sim.js'), D = require('../js/data.js');
const make = (o) => { const g = S.createGame(Object.assign({ faction: 'iron', enemy: 'spore', seed: 5, styles: ['balanced', 'balanced'] }, o)); g.waveT = g.bossT = 1e9; g.cardN = 9; for (const s of g.sides) s.isAI = false; g.sides[0].hero.x = 200; g.sides[1].hero.x = 3300; return g; };
const put = (g, team, i, x) => S.spawnUnit(g, team, g.sides[team].f.units[i], x, 380), tick = (g) => S.step(g, 1 / 30);
const hit = (g, src) => { const e = Object.assign(put(g, 1, 0, 2600), { hp: 1e5, maxHp: 1e5, sh: 0 }); S.damage(g, src, e, 100); const d = 1e5 - e.hp; e.hp = 0; e.gone = true; return d; };

test('세 병과가 모두 서 있을 때만 병사의 피해가 늘고, 하나라도 비면 사라진다', () => {
  const g = make(), a = put(g, 0, 0, 600), b = put(g, 0, 1, 620); tick(g); assert.equal(S.mixed(g, 0), false); const base = hit(g, a); const c = put(g, 0, 2, 640); tick(g); assert.equal(S.mixed(g, 0), true); assert.equal(S.mixed(g, 1), false);
  for (const u of [a, b, c]) assert.ok(Math.abs(hit(g, u) / base - (1 + D.MIX.dmg)) < 1e-6); assert.ok(D.MIX.dmg >= 0.05 && D.MIX.dmg <= 0.25);
  c.hp = 0; c.gone = true; tick(g); assert.equal(S.mixed(g, 0), false); assert.equal(hit(g, a), base);
});
test('지휘관과 방어탑, 물결 병사만으로는 되지 않고, 편제가 갖춰지면 한 번 알린다', () => {
  const g = make(), t = g.forts.find((f) => f.team === 0 && f.kind === 'tower'), h = g.sides[0].hero, one = [hit(g, h), hit(g, t)]; for (let i = 0; i < 3; i++) put(g, 0, i, 600); g.fx.length = 0; tick(g);
  assert.deepEqual([hit(g, h), hit(g, t)], one); assert.equal(g.fx.filter((f) => f.type === 'mix' && f.team === 0).length, 1); g.fx.length = 0; tick(g); assert.equal(g.fx.filter((f) => f.type === 'mix').length, 0);
  const q = make(); q.waveT = 0; tick(q); assert.ok(q.ents.some((e) => e.kind === 'unit')); assert.equal(S.mixed(q, 0), false);
});
test('인공지능은 비어 있는 병과를 채우려 한다', () => {
  const pick = (fill) => { const g = make({ difficulty: 'hard' }); for (let k = 0; k < 6; k++) put(g, 1, fill ? k % 2 : k % 3, 2600); let n = 0; for (let k = 0; k < 900; k++) if (S.pickUnit(g, 1) === 2) n++; return n / 900; };
  assert.ok(pick(true) > pick(false) * 1.2, `${pick(false)} → ${pick(true)}`);
});
