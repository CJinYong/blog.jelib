// 병과 승급: 같은 병과를 여러 번 사면 고참, 에이스가 된다. node --test
const test = require('node:test'), assert = require('node:assert'), S = require('../js/sim.js'), D = require('../js/data.js');
const make = (faction, o) => { const g = S.createGame(Object.assign({ faction, enemy: 'iron', seed: 5, styles: ['balanced', 'balanced'] }, o)); g.waveT = g.bossT = 1e9; g.cardN = 9; g.sides[1].isAI = false; g.sides[1].hero.x = 3300; return g; };
// 공성 병과의 한도는 cap.test.js 가 따로 본다. 여기서는 풀어 두고 승급만 센다
const buy = (g, i, n, team = 0) => { const s = g.sides[team], u = s.f.units[i], id = u.id, cap = u.cap; u.cap = 0; for (let k = 0; k < n; k++) { s.gold = 5000; s.unitCd[id] = 0; assert.ok(S.command(g, team, { type: 'unit', i })); } u.cap = cap; return g.ents.filter((e) => e.team === team && e.type === id); };
const put = (g, team, x, o) => { const e = S.spawnUnit(g, team, g.sides[team].f.units[0], x, 380); return Object.assign(e, { hp: 5000, maxHp: 5000, sh: 0, maxSh: 0, dmg: 0, spd: 0, armor: 'light' }, o); };
const run = (g, t) => { for (let i = 0; i < t * 30; i++) S.step(g, 1 / 30); };
const ALL = Object.values(D.FACTIONS).flatMap((f) => f.units.map((u, i) => ({ f, u, i, key: Object.keys(D.FACTIONS).find((k) => D.FACTIONS[k] === f) })));

test('병과마다 승급에 필요한 수와 에이스 특기가 있고, 값비싼 병과일수록 적게 모아도 된다', () => {
  assert.equal(D.RANKS.length, 2);
  for (const { u } of ALL) { assert.equal(u.rank.length, 2); assert.ok(u.rank[0] >= 3 && u.rank[1] >= u.rank[0] * 2, u.id); assert.ok(u.ace && u.ace.text.length > 4, u.id); }
  for (const f of Object.values(D.FACTIONS)) { assert.ok(f.units[0].rank[1] >= f.units[2].rank[1]); assert.ok(!f.finisher.rank, '결전 병기는 승급하지 않는다'); }
  assert.equal(new Set(ALL.map((q) => q.u.ace.text)).size, 9);
});
test('정해진 수만큼 사면 전장에 있는 병사도, 새로 나오는 병사도 함께 강해진다', () => {
  for (const { u, i, key } of ALL) {
    const g = make(key), s = g.sides[0], [a, b] = u.rank; let l = buy(g, i, a - 1); assert.equal(S.rankOf(s, u.id), 0); const hp = l[0].maxHp, dmg = l[0].dmg; l[0].hp = hp / 2;
    l = buy(g, i, 1); assert.equal(S.rankOf(s, u.id), 1, u.id); assert.ok(l.every((e) => e.grade === 1)); const q = D.RANKS[0]; assert.ok(Math.abs(l[0].maxHp - hp * (1 + q.hp)) < 0.01 && Math.abs(l[0].dmg - dmg * (1 + q.dmg)) < 0.01);
    assert.ok(Math.abs(l[0].hp - hp / 2 * (1 + q.hp)) < 0.01, '다친 만큼은 그대로'); const last = l[l.length - 1]; assert.ok(Math.abs(last.maxHp - l[0].maxHp) < 0.01 && Math.abs(last.dmg - l[0].dmg) < 0.01);
    l = buy(g, i, b - a); assert.equal(S.rankOf(s, u.id), 2); assert.ok(l.every((e) => e.grade === 2)); assert.ok(l[0].dmg > last.dmg * 0.999 && l[0].dmg > dmg * (1 + q.dmg) * 1.05);
    assert.equal(g.fx.filter((f) => f.type === 'rank' && f.team === 0).length, 2, '승급할 때마다 한 번 알린다');
  }
});
test('다른 병과와 상대는 그대로고, 물결로 온 병사는 세지 않는다', () => {
  const g = make('iron', { enemy: 'iron' }), foe = buy(g, 0, 2, 1)[0], d = foe.dmg, other = buy(g, 1, 1)[0], w = other.maxHp; buy(g, 0, g.sides[0].f.units[0].rank[1]); assert.equal(foe.dmg, d); assert.equal(foe.grade, 0); assert.equal(other.maxHp, w); assert.equal(S.rankOf(g.sides[1], 'rifle'), 0);
  const q = make('iron'); for (let k = 0; k < 40; k++) S.spawnUnit(q, 0, q.sides[0].f.units[0], 500, 380); assert.equal(S.rankOf(q.sides[0], 'rifle'), 0);
});
test('무기 강화와 카드의 몫은 승급과 곱해지고, 먼저 하든 나중에 하든 새 병사의 힘은 같다', () => {
  const one = make('iron'), two = make('iron'), n = one.sides[0].f.units[0].rank[0]; one.sides[0].gold = 5000; assert.ok(S.command(one, 0, { type: 'weapon' })); buy(one, 0, n); buy(two, 0, n); two.sides[0].gold = 5000; assert.ok(S.command(two, 0, { type: 'weapon' }));
  const last = (g) => { const l = buy(g, 0, 1); return l[l.length - 1]; }; assert.ok(Math.abs(last(one).dmg - last(two).dmg) < 1e-9);
});
test('에이스 특기: 철갑 연합', () => {
  const g = make('iron'), [rifle, bulwark, cannon] = g.sides[0].f.units; let e = buy(g, 0, rifle.rank[0])[0]; const far = e.range; e = buy(g, 0, rifle.rank[1] - rifle.rank[0])[0]; assert.ok(e.range >= far + 30);
  e = buy(g, 2, cannon.rank[0])[0]; const wide = e.splash; e = buy(g, 2, cannon.rank[1] - cannon.rank[0])[0]; assert.ok(e.splash >= wide * 1.4);
  const lost = (n) => { const q = make('iron'), tank = buy(q, 1, n)[0]; for (const o of q.ents) if (o.team === 0 && o.kind === 'unit') Object.assign(o, { x: 1000, y: 380, spd: 0, dmg: 0, hp: 1e6, maxHp: 1e6 }); const pal = put(q, 0, 1040), foe = put(q, 1, 1050, { dmg: 100, range: 30, atk: 1 }); run(q, 0.1); const hp = pal.hp; S.damage(q, foe, pal, 100); assert.ok(tank); return hp - pal.hp; };
  assert.ok(lost(bulwark.rank[1]) < lost(bulwark.rank[0]) * 0.95);
});
test('에이스 특기: 포자 군락', () => {
  const g = make('spore'), [fang, spitter, ram] = g.sides[0].f.units; buy(g, 0, fang.rank[1] - 1); const was = g.ents.filter((e) => e.type === 'fang').length; buy(g, 0, 1); assert.equal(g.ents.filter((e) => e.type === 'fang').length - was, fang.count + 1, '한 마리가 더 나온다');
  assert.ok(!buy(g, 1, spitter.rank[0])[0].splash); assert.ok(buy(g, 1, spitter.rank[1] - spitter.rank[0])[0].splash > 30);
  const hurtBy = (n) => { const q = make('spore'), e = buy(q, 2, n)[0]; Object.assign(e, { x: 1000, y: 380, hp: 1e6, maxHp: 1e6 }); const foe = put(q, 1, 1030); run(q, 0.1); const hp = foe.hp; S.damage(q, foe, e, 100); return hp - foe.hp; }; assert.equal(hurtBy(ram.rank[0]), 0); assert.ok(hurtBy(ram.rank[1]) > 10);
  const long = make('spore'), e = buy(long, 2, ram.rank[1])[0]; Object.assign(e, { spd: 0, hp: 1e6, maxHp: 1e6 }); run(long, 30); const foe = put(long, 1, e.x + 30), hp = foe.hp; S.damage(long, foe, e, 100); assert.ok(foe.hp < hp, '30초 뒤에도 되돌려 준다');
});
test('에이스 특기: 수정 성좌', () => {
  const g = make('crystal'), [lancer, orb, reso] = g.sides[0].f.units;
  const heal = (n) => { const q = make('crystal'), e = buy(q, 0, n)[0], foe = put(q, 1, 1030); e.hp = 10; S.damage(q, e, foe, 100); return e.hp - 10; }; assert.equal(heal(lancer.rank[0]), 0); assert.ok(heal(lancer.rank[1]) > 15);
  const slowed = (n) => { const q = make('crystal'), e = buy(q, 1, n)[0]; for (const o of q.ents) if (o.team === 0 && o.kind === 'unit' && o !== e) o.x = 100; Object.assign(e, { x: 1000, y: 380, spd: 0 }); const foe = put(q, 1, 1100); run(q, 1.5); return foe.slowT > 0; }; assert.equal(slowed(orb.rank[0]), false); assert.equal(slowed(orb.rank[1]), true);
  assert.ok(!buy(g, 2, reso.rank[0])[0].chain); assert.ok(buy(g, 2, reso.rank[1] - reso.rank[0])[0].chain >= 1);
});
test('인공지능도 승급하고, 승급을 코앞에 둔 병과를 더 찾는다', () => {
  let aces = 0, vets = 0; for (let k = 0; k < 4; k++) { const g = S.createGame({ faction: ['iron', 'spore', 'crystal', 'iron'][k], enemy: 'spore', autoplay: true, seed: 90 + k }); while (!g.over && g.t < 1200) { S.step(g, 1 / 20); g.fx.length = 0; } for (const s of g.sides) for (const u of s.f.units) { const r = S.rankOf(s, u.id); if (r > 0) vets++; if (r > 1) aces++; } }
  assert.ok(vets >= 12, `고참 ${vets}`); assert.ok(aces >= 3, `에이스 ${aces}`);
});
test('같은 씨앗은 같은 판이고, 저장했다 되살려도 승급이 남는다', () => {
  const V = require('../js/lane-save.js'), g = make('iron'); buy(g, 0, g.sides[0].f.units[0].rank[0] + 1); g.fx.length = 0; const r = V.unpack(V.pack(g, { run: {} })); assert.ok(r); assert.equal(S.rankOf(r.g.sides[0], 'rifle'), 1); assert.ok(r.g.ents.filter((e) => e.type === 'rifle').every((e) => e.grade === 1));
});
test('전투 요약에 에이스 병과 수가 적히고, 도전 과제와 오늘의 임무가 그것을 센다', () => {
  const M = require('../js/lane-meta.js'), Q = require('../js/lane-quest.js'), g = make('iron'); assert.equal(M.summary(g, {}).aces, 0); g.sides[0].f.units.forEach((u, i) => buy(g, i, u.rank[1])); const r = M.summary(g, {}); assert.equal(r.aces, 3); assert.deepEqual(r.ranks[0].map((q) => [q.lv, q.n]), g.sides[0].f.units.map((u) => [2, u.rank[1]])); assert.ok(r.ranks[1].every((q) => q.lv === 0 && q.n === 0));
  const p = M.load(null), a = M.ACHIEVEMENTS.find((q) => q.id === 'aces'); assert.equal(a.at(p)[0], 0); M.settle(p, Object.assign({}, r, { win: false })); assert.equal(a.at(p)[0], 0, '이겨야 한다'); M.settle(p, Object.assign({}, r, { win: true, grade: 'S' })); assert.equal(a.at(p)[0], 1); assert.equal(M.load(JSON.stringify(p)).flags.aces, 1);
  const q = Q.POOL.flat().find((v) => v.id === 'ace'); assert.equal(q.add(r), 1); assert.equal(q.add(Object.assign({}, r, { aces: 0 })), 0);
});
test('정예 교육 카드: 승급에 필요한 수가 줄고, 이미 산 것도 셈해 그 자리에서 승급한다', () => {
  const c = D.CARDS.find((q) => q.id === 'school'); assert.ok(c && c.mods.school > 0 && c.mods.school < 0.5);
  for (const { u, i, key } of ALL) {
    const g = make(key), s = g.sides[0], less = [1, 2].map((lv) => Math.round(u.rank[lv - 1] * (1 - c.mods.school))); assert.deepEqual([1, 2].map((lv) => S.needOf(s, u, lv)), u.rank); assert.ok(less[0] < u.rank[0], u.id);
    const l = buy(g, i, less[0]); assert.equal(S.rankOf(s, u.id), 0, u.id); g.fx.length = 0; s.offer = { cards: ['school'], tier: c.tier, t: g.t }; assert.ok(S.command(g, 0, { type: 'card', i: 0 }));
    assert.deepEqual([1, 2].map((lv) => S.needOf(s, u, lv)), less); assert.equal(S.rankOf(s, u.id), 1, u.id); assert.ok(l.every((e) => e.grade === 1)); assert.equal(g.fx.filter((f) => f.type === 'rank' && f.id === u.id).length, 1, '한 번만 알린다');
    const n = buy(g, i, 1); assert.ok(n.every((e) => e.grade === 1)); buy(g, i, less[1] - less[0] - 1); assert.equal(S.rankOf(s, u.id), 2, u.id);
  }
});
test('졌을 때, 적이 에이스로 키운 병과에 맞서는 병과를 덜 샀으면 그것을 짚어 준다', () => {
  const M = require('../js/lane-meta.js'), g = make('iron', { enemy: 'crystal' }), want = D.MATCH.orb.iron, i = g.sides[0].f.units.findIndex((u) => u.id === want); g.t = 400; buy(g, 1, g.sides[1].f.units[1].rank[1], 1); buy(g, (i + 1) % 3, 5); g.sides[0].eco = 2; g.sides[0].gear.push({ id: D.GEAR[0].id, lv: 1 }); g.sides[0].stats.lastHits = 60;
  const r = Object.assign(M.summary(g, {}), { win: false }), told = M.advice(r); assert.ok(told.includes('광선구') && told.includes(g.sides[0].f.units[i].name), told); buy(g, i, 8); assert.notEqual(M.advice(Object.assign(M.summary(g, {}), { win: false })), told, '이미 맞서고 있었으면 다른 것을 짚는다');
});
