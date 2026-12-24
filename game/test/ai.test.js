// 인공지능 성향과 판단 검증: node --test
const test = require('node:test');
const assert = require('node:assert');
const S = require('../js/sim.js');
const D = require('../js/data.js');
const make = (o) => S.createGame(Object.assign({ faction: 'iron', enemy: 'spore', seed: 5, autoplay: true }, o));
const run = (g, t) => { const end = g.t + t; while (g.t < end && !g.over) { S.step(g, 1 / 20); g.fx.length = 0; } return g; };

test('성향은 판마다 다르고, 같은 씨앗이면 같으며, 정해 줄 수도 있다', () => {
  const ids = Object.keys(D.STYLES); assert.ok(ids.length >= 5); for (const id of ids) assert.ok(D.STYLES[id].name && D.STYLES[id].tip);
  const seen = new Set(Array.from({ length: 60 }, (_, i) => make({ seed: i + 1 }).sides[1].style)); assert.equal(seen.size, ids.length);
  assert.equal(make({ seed: 9 }).sides[1].style, make({ seed: 9 }).sides[1].style);
  assert.equal(make({ styles: [null, 'fort'] }).sides[1].style, 'fort'); assert.ok(ids.includes(make({ styles: [null, '없음'] }).sides[1].style));
});

test('요새형은 탑을 더 짓고, 돌격형은 병력을 더 뽑고, 성장형은 채굴을 먼저 올린다', () => {
  const sum = (style, f) => { let n = 0; for (let seed = 1; seed <= 6; seed++) { const g = make({ seed, styles: ['balanced', style] }); run(g, 200); n += f(g, g.sides[1]); } return n / 6; };
  const turrets = (g) => g.slots.filter((q) => q.team === 1 && q.ent).length, units = (g, s) => s.stats.units, eco = (g, s) => s.eco;
  assert.ok(sum('fort', turrets) > sum('rush', turrets) + 0.8, `${sum('fort', turrets)} ${sum('rush', turrets)}`);
  assert.ok(sum('rush', units) > sum('fort', units) * 1.2, `${sum('rush', units)} ${sum('fort', units)}`);
  assert.ok(sum('eco', eco) > sum('rush', eco) + 0.9, `${sum('eco', eco)} ${sum('rush', eco)}`);
});

test('상대 병력을 보고 받아칠 병력을 고른다', () => {
  // 가벼운 적이 많으면 범위 공격, 중장갑이 많으면 중장갑에 강한 병력
  const count = (enemy, foe, want) => { const n = [0, 0]; for (const k of [0, 1]) for (let seed = 1; seed <= 200; seed++) { const g = make({ enemy, seed, styles: [null, 'balanced'], difficulty: 'nightmare' }); if (k) for (let i = 0; i < 9; i++) S.spawnUnit(g, 0, foe, 1500, 300 + i * 15); if (S.pickUnit(g, 1) === want) n[k]++; } return n; };
  const light = D.FACTIONS.spore.units[0], heavy = D.FACTIONS.iron.units[1];
  let [a, b] = count('crystal', light, 1); assert.ok(b > a * 1.3, `범위 ${a} → ${b}`);
  [a, b] = count('spore', heavy, 1); assert.ok(b > a * 1.3, `중장갑 ${a} → ${b}`);
});

test('어떤 성향끼리 붙어도 판이 끝난다', () => {
  const ids = Object.keys(D.STYLES);
  ids.forEach((a, i) => { const g = make({ faction: 'crystal', enemy: 'iron', seed: 11 + i, styles: [a, ids[(i + 2) % ids.length]], map: i % 2 ? 'rift' : 'plain' }); run(g, 1100); assert.ok(g.over, a); assert.ok(g.ents.every((e) => Number.isFinite(e.x + e.y + e.hp))); });
});

test('원정 단계마다 적의 성향이 정해져 있다', () => { const M = require('../js/lane-meta.js'); for (const s of D.STAGES) { assert.ok(D.STYLES[s.style], s.id); assert.equal(S.createGame(Object.assign({ faction: 'iron' }, M.stageGame(s))).sides[1].style, s.style); } });

test('발밑을 겨눈 공격은 어느 편이든 제 본진 쪽으로 피한다', () => {
  for (const team of [0, 1]) {
    const g = S.createGame({ faction: 'iron', enemy: 'iron', seed: 4, autoplay: true }), h = g.sides[team].hero; h.x = 1600; h.y = 380; let away = 0;
    for (let i = 0; i < 90 && !away; i++) { g.pending = [{ team: 2, x: h.x, y: h.y, radius: 62, t: 9, t0: 9, dmg: 0 }]; S.step(g, 1 / 30); if (h.order && h.order.type === 'move') away = Math.sign(h.order.x - 1600); }
    assert.equal(away, team ? 1 : -1, '편 ' + team);
  }
});
