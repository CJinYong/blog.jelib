// 성운 리그: node --test
const test = require('node:test'), assert = require('node:assert'), L = require('../js/lane-league.js'), M = require('../js/lane-meta.js'), D = require('../js/data.js'), S = require('../js/sim.js');
const res = (win, grade) => ({ win, grade: grade || 'B' });

test('D 에서 시작해 리그마다 세 단계를 지나 SSS 까지 오른다', () => {
  assert.deepEqual(L.TIERS.map((t) => t.id), ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS']); assert.equal(L.at(0).name, 'D 리그 3단계'); assert.equal(L.at(99).step, 3); assert.equal(L.at(100).step, 2); assert.equal(L.at(299).step, 1); assert.equal(L.at(300).id, 'C'); assert.equal(L.at(L.TOP).id, 'SSS'); assert.equal(L.at(L.TOP + 140).name, 'SSS 리그 140점'); assert.equal(L.at(L.TOP + 5000).top, true);
  for (let v = 0; v < L.TOP; v += 7) { const q = L.at(v); assert.ok(q.step >= 1 && q.step <= 3 && q.into >= 0 && q.into < 100); assert.equal(q.tier * L.WIDE + (3 - q.step) * 100 + q.into, v); }
});
test('이기면 오르고, 잘 이길수록·이어서 이길수록 더 오른다. 지면 잃지만 오른 리그에서는 내려가지 않는다', () => {
  const p = {}, paid = [], go = (win, grade) => { L.begin(p); return L.settle(p, res(win, grade), (k, v) => paid.push([k, v])); };
  assert.equal(go(true, 'B').gain, 25); assert.equal(go(true, 'SSS').gain, 41); assert.equal(go(true, 'B').gain, 35); assert.equal(p.league.streak, 3); assert.equal(go(false).gain, -20); assert.equal(p.league.streak, 0); assert.equal(p.league.log, 'WWWL');
  p.league.pts = 290; const up = go(true, 'B'); assert.ok(up.up && up.to.id === 'C'); assert.deepEqual(paid, [['C 리그 승격', 60]]); assert.equal(go(false).to.pts, 300); assert.equal(go(false).gain, 0); go(true); assert.equal(paid.length, 1, '상은 한 번만');
  p.league = { pts: 1250, best: 1250 }; assert.equal(go(false).gain, -25);
});
test('다음 상대는 정해져 있고, 고르게 만나며, 리그가 오를수록 세진다', () => {
  for (const pts of [0, 450, 1000, 1700, 2100]) for (let n = 0; n < 60; n++) { const q = L.match(pts, n); assert.deepEqual(q, L.match(pts, n)); assert.equal(D.HEROES[q.hero].faction, q.enemy); assert.ok(D.MAPS[q.map] && D.STYLES[q.style] && D.DIFFICULTY[q.difficulty]); if (n) assert.notEqual(q.hero, L.match(pts, n - 1).hero, `${pts} ${n}`); if (pts < 900) assert.equal(q.rules.length, 0); }
  const met = {}; for (let n = 0; n < 60; n++) { const q = L.match(1000, n); met[q.hero] = (met[q.hero] || 0) + 1; met[q.map] = (met[q.map] || 0) + 1; } for (const h in D.HEROES) assert.equal(met[h], 10); for (const m in D.MAPS) assert.ok(met[m] >= 12);
  const power = (pts) => { const q = L.match(pts, 3), d = D.DIFFICULTY[q.difficulty]; return d.income * 10 + (q.lesson ? q.lesson.hit * 5 - 5 : 0) + (q.boost.heroHp || 0) * 4 + (q.boost.hp || 0) * 6 + (q.boost.heroDmg || 0); }; let was = -9; for (let v = 0; v <= L.TOP + 1000; v += 100) { const now = power(v); assert.ok(now >= was - 1e-9, `${v}점에서 약해짐`); was = now; } assert.ok(power(L.TOP) > power(L.TOP - 100));
});
test('끝내지 않고 버린 판은 진 것으로 친다', () => {
  const p = {}; assert.equal(L.begin(p), null); assert.equal(p.league.open, 1); p.league.pts = p.league.best = 150; assert.equal(L.begin(p), -20); assert.equal(p.league.n, 1); assert.equal(p.league.pts, 130); assert.equal(p.league.open, 1); L.settle(p, res(true), () => {}); assert.equal(p.league.open, 0); assert.equal(L.begin(p), null);
});
test('깨지거나 손댄 저장값은 고쳐 읽는다', () => {
  assert.deepEqual(L.clean('x'), { pts: 0, best: 0, n: 0, streak: 0, open: 0, log: '' }); const q = L.clean({ pts: 320.7, best: 10, n: -4, streak: 'a', log: 'WL<b>WWWWWWWWWWWWWW' }); assert.equal(q.pts, 320); assert.equal(q.best, 320); assert.match(q.log, /^[WL]{12}$/);
  const p = M.load(JSON.stringify({ league: { pts: 700, n: 12, log: 'WL' } })); assert.equal(p.league.pts, 700); assert.equal(M.unpack(M.pack(p)).league.pts, 700);
});
test('리그 전투에는 연구의 힘이 붙지 않고, 결과가 리그 점수와 상으로 이어진다', () => {
  const p = M.load(null); p.research = { blade: 5 }; const o = M.leagueGame(p); assert.deepEqual(o.boost[0], null); const g = S.createGame(Object.assign({ faction: 'iron', seed: 3 }, o)); assert.equal(g.sides[1].f.hero.id, o.heroes[1]); assert.equal(g.sides[0].mods.heroDmg || 0, 0);
  L.begin(p); g.over = { winner: 0, time: 300 }; const r = M.summary(g, { mode: 'league' }), out = M.settle(p, r); assert.ok(out.league.gain >= 25); assert.equal(p.league.pts, out.league.to.pts); assert.equal(p.stats.wins, 1); assert.equal(p.league.n, 1);
  p.league.pts = p.league.best = 1199; L.begin(p); const up = M.settle(p, r); assert.equal(up.league.to.id, 'S'); assert.ok(up.lines.some(([k, v]) => k === 'S 리그 승격' && v === 200)); assert.ok(up.lines.some(([k]) => k.includes('S 리그의 문')));
});
