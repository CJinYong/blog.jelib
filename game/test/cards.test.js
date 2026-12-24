// 전술 카드 검증: node --test
const test = require('node:test');
const assert = require('node:assert');
const S = require('../js/sim.js');
const { CARDS, FACTIONS } = require('../js/data.js');
const make = (o) => { const g = S.createGame(Object.assign({ faction: 'iron', enemy: 'spore', seed: 3 }, o)); g.sides[1].isAI = false; return g; };
const run = (g, sec) => { for (let i = 0; i < sec * 30; i++) S.step(g, 1 / 30); };
const card = (id) => CARDS.find((c) => c.id === id);
const give = (g, team, id) => { g.sides[team].offer = { cards: [id], tier: card(id).tier }; assert.equal(S.command(g, team, { type: 'card', i: 0 }), true); };

test('정해진 시간에 서로 다른 카드 세 장이 같은 등급으로 나온다', () => {
  const g = make(); assert.equal(g.sides[0].offer, null);
  assert.equal(S.command(g, 0, { type: 'card', i: 0 }), false);
  run(g, S.CARD_T[0] + 1);
  const a = g.sides[0].offer, b = g.sides[1].offer;
  assert.equal(new Set(a.cards).size, 3);
  assert.ok(a.cards.every((id) => card(id).tier === a.tier));
  assert.equal(a.tier, b.tier); // 양쪽이 같은 등급을 받아 공평하다
  assert.equal(S.command(g, 0, { type: 'card', i: 3 }), false);
  assert.equal(S.command(g, 0, { type: 'card', i: 1 }), true);
  assert.deepEqual(g.sides[0].cards, [a.cards[1]]);
  assert.equal(S.command(g, 0, { type: 'card', i: 1 }), false);
});

test('고르지 않아도 다음 차례가 밀리지 않고, 인공지능은 스스로 고른다', () => {
  const g = make({ autoplay: true }); g.sides[1].isAI = true;
  run(g, S.CARD_T[0] + 3);
  assert.equal(g.sides[0].cards.length, 1); assert.equal(g.sides[1].cards.length, 1);
  const h = make(); run(h, S.CARD_T[0] + 1); const first = h.sides[0].offer.cards.slice();
  h.t = S.CARD_T[1] - 0.5; run(h, 1);
  assert.equal(h.sides[0].cards.length, 1); assert.ok(first.includes(h.sides[0].cards[0])); // 놓친 것은 첫 장으로 받는다
  assert.ok(h.sides[0].offer);
});

test('다른 종족의 전용 카드나 이미 가진 카드는 나오지 않는다', () => {
  for (const key of Object.keys(FACTIONS)) for (let seed = 1; seed < 60; seed++) {
    const g = make({ faction: key, seed }), s = g.sides[0];
    for (let n = 0; n < 4; n++) { S.offerCards(g, n); for (const id of s.offer.cards) { assert.ok(!card(id).faction || card(id).faction === key, id); assert.ok(!s.cards.includes(id), id); } S.command(g, 0, { type: 'card', i: 0 }); }
    assert.equal(s.cards.length, 4);
  }
});

test('다시 뽑기는 한 판에 한 번', () => {
  const g = make(); S.offerCards(g, 0); const before = g.sides[0].offer.cards.slice();
  assert.equal(S.command(g, 0, { type: 'reroll' }), true);
  assert.ok(g.sides[0].offer.cards.every((id) => !before.includes(id)));
  assert.equal(S.command(g, 0, { type: 'reroll' }), false);
});

test('병사 강화 카드는 이미 있는 병사와 새 병사 모두에게 적용된다', () => {
  const g = make(), def = g.sides[0].f.units[0], old = S.spawnUnit(g, 0, def, 600, 380); old.hp = 100;
  give(g, 0, 'plating'); const fresh = S.spawnUnit(g, 0, def, 600, 380), up = 1 + card('plating').mods.hp;
  assert.ok(Math.abs(old.maxHp - def.hp * up) < 1); assert.ok(Math.abs(old.hp - 100 * up) < 1); assert.ok(Math.abs(fresh.hp - def.hp * up) < 1);
  give(g, 0, 'scope'); assert.ok(old.range > def.range && fresh.range > def.range);
});

test('경제 카드: 즉시 광석, 이자, 막타 보상', () => {
  const g = make(), s = g.sides[0]; s.gold = 0;
  give(g, 0, 'vein'); assert.equal(s.gold, card('vein').mods.gold);
  give(g, 0, 'interest'); s.gold = 0; const before = S.incomeRate(g, s); s.gold = 350; assert.equal(Math.round(S.incomeRate(g, s) - before), 3);
  s.gold = 1e5; const top = S.incomeRate(g, s); s.gold = 1e6; assert.equal(S.incomeRate(g, s), top);
  const def = g.sides[1].f.units[0], kill = () => { const e = S.spawnUnit(g, 1, def, 900, 380), was = s.gold; S.damage(g, s.hero, e, 1e5); return s.gold - was; };
  const plain = kill(); give(g, 0, 'hunter'); assert.ok(kill() >= plain * 1.4);
});

test('건설 카드: 비용이 줄고, 전설 카드는 2단계로 짓는다', () => {
  const g = make(), s = g.sides[0], def = s.f.towers[0]; s.gold = 5000;
  give(g, 0, 'kit'); s.gold = 5000; assert.ok(S.towerCost(s, def) < def.cost);
  S.command(g, 0, { type: 'build', slot: 0, i: 0 }); assert.equal(s.gold, 5000 - S.towerCost(s, def)); assert.ok(g.slots[0].ent.maxHp > def.hp * 1.08);
  give(g, 0, 'fortress'); assert.equal(g.slots[0].ent.lv, 2);
  S.command(g, 0, { type: 'build', slot: 1, i: 0 }); assert.equal(g.slots[1].ent.lv, 2);
});

test('지휘관 카드: 재사용 대기, 흡수, 급소, 부활', () => {
  const g = make(), h = g.sides[0].hero, foe = S.spawnUnit(g, 1, g.sides[1].f.units[2], 900, 380);
  give(g, 0, 'focus'); S.command(g, 0, { type: 'skill', i: 0 }); assert.ok(h.skillCd[0] < g.sides[0].f.hero.skills[0].cd);
  give(g, 0, 'leech'); h.hp = 100; S.damage(g, h, foe, 200); assert.ok(h.hp > 100);
  const m = make(); S.damage(m, m.sides[1].hero, m.sides[0].hero, 1e6); const slow = m.sides[0].hero.dead;
  give(g, 0, 'phoenix'); S.damage(g, g.sides[1].hero, h, 1e6); assert.ok(h.dead < slow * 0.7);
  run(g, h.dead + 0.2); assert.ok(h.sh > 0);
});

test('전용 카드: 동원령·과잉 번식은 병사를 더 데려오고, 산성 피는 쓰러질 때 터진다', () => {
  for (const [f, id] of [['iron', 'conscript'], ['spore', 'brood']]) {
    const g = make({ faction: f }), s = g.sides[0], count = () => g.ents.filter((e) => e.team === 0 && e.kind === 'unit').length; s.gold = 999;
    give(g, 0, id); S.command(g, 0, { type: 'unit', i: 0 }); assert.equal(count(), (s.f.units[0].count || 1) + 1);
  }
  const g = make({ faction: 'spore', enemy: 'iron' }); give(g, 0, 'acid');
  const mine = S.spawnUnit(g, 0, g.sides[0].f.units[0], 1000, 380), foe = S.spawnUnit(g, 1, g.sides[1].f.units[1], 1020, 380);
  S.damage(g, g.sides[1].hero, mine, 1e6); assert.ok(foe.hp < foe.maxHp); assert.ok(foe.slowT > 0);
});

test('모든 카드에 이름·설명·그림이 있고 골라도 오류 없이 진행된다', () => {
  assert.ok(CARDS.length >= 24); assert.equal(new Set(CARDS.map((c) => c.id)).size, CARDS.length);
  for (const c of CARDS) {
    assert.ok(c.name && c.desc && c.icon && [1, 2, 3].includes(c.tier), c.id);
    const g = S.createGame({ faction: c.faction || 'iron', enemy: 'crystal', seed: 5, autoplay: true }); give(g, 0, c.id); run(g, 40);
    assert.ok(g.ents.every((e) => Number.isFinite(e.x) && Number.isFinite(e.hp) && Number.isFinite(e.sh)), c.id); assert.ok(Number.isFinite(g.sides[0].gold));
  }
});

const { KINDS } = require('../js/data.js');
test('계열: 모든 카드가 한 계열에 들고, 어느 종족이든 계열마다 네 장 넘게 있다', () => {
  assert.equal(Object.keys(KINDS).length, 5); for (const c of CARDS) assert.ok(KINDS[c.kind], c.id);
  for (const f in FACTIONS) for (const k in KINDS) assert.ok(CARDS.filter((c) => c.kind === k && (!c.faction || c.faction === f)).length >= 4, f + ' ' + k);
  for (const k of Object.values(KINDS)) { assert.deepEqual(k.steps.map((q) => q.n), [2, 3]); assert.ok(k.name && k.icon && k.color && k.steps.every((q) => q.desc)); }
});
const two = (kind, skip) => CARDS.filter((c) => c.kind === kind && !c.faction && !(skip || []).includes(c.id)).map((c) => c.id);
test('계열: 둘째 장과 셋째 장에서 한 번씩만 효과가 붙는다', () => {
  const g = make(), s = g.sides[0]; give(g, 0, 'vein'); const one = S.incomeRate(g, s); give(g, 0, 'hunter'); assert.ok(Math.abs(S.incomeRate(g, s) - one - KINDS.gold.steps[0].mods.income) < 1e-9); assert.deepEqual(S.kinOf(s), { gold: 2 });
  const before = S.incomeRate(g, s); give(g, 0, 'golden'); assert.ok(Math.abs(S.incomeRate(g, s) - before - card('golden').mods.income - KINDS.gold.steps[1].mods.income) < 1e-9); const at3 = S.incomeRate(g, s); give(g, 0, 'interest'); const own = card('interest').mods; assert.ok(S.incomeRate(g, s) - at3 <= own.income + own.interest + 1e-9, '넷째 장은 계열 효과를 더 주지 않는다'); assert.equal(S.kinOf(s).gold, 4);
});
test('계열: 화력은 있던 병사와 새 병사 모두에게, 지휘는 지휘관에게 붙는다', () => {
  const g = make(), s = g.sides[0], u = s.f.units[1], old = S.spawnUnit(g, 0, u, 500, 380), base = old.dmg, [a, b] = two('fire', ['scope']); give(g, 0, a); assert.equal(old.dmg, base); give(g, 0, b); assert.ok(Math.abs(old.dmg / base - 1.06) < 1e-6); assert.ok(Math.abs(S.spawnUnit(g, 0, u, 500, 380).dmg / base - 1.06) < 1e-6);
  const h = s.hero, hp = h.maxHp, dmg = h.dmg, [c, d] = two('lead'); give(g, 0, c); give(g, 0, d); assert.ok(Math.abs(h.maxHp / hp - 1 - KINDS.lead.steps[0].mods.heroHp) < 1e-6 && Math.abs(h.dmg / dmg - 1 - KINDS.lead.steps[0].mods.heroDmg) < 1e-6);
});
test('계열: 군세는 병력 값을, 방벽은 받는 피해를 줄인다', () => {
  const g = make(), s = g.sides[0], u = s.f.units[0]; assert.equal(S.unitCost(s, u), u.cost); two('host').slice(0, 2).forEach((id) => give(g, 0, id)); assert.equal(S.unitCost(s, u), Math.round(u.cost * 0.92)); s.gold = S.unitCost(s, u); assert.equal(S.command(g, 0, { type: 'unit', i: 0 }), true); assert.equal(s.gold, 0);
  const h = make(), foe = S.spawnUnit(h, 1, h.sides[1].f.units[1], 900, 380), hit = () => { const e = S.spawnUnit(h, 0, h.sides[0].f.units[1], 860, 380), was = e.hp + e.sh; S.damage(h, foe, e, 40); return was - e.hp - e.sh; }, raw = hit(); two('wall').slice(0, 2).forEach((id) => give(h, 0, id)); assert.ok(Math.abs(hit() / raw - 0.95) < 1e-6);
});
test('계열: 솜씨 좋은 인공지능은 모으던 계열을 먼저 고른다', () => {
  let kin = 0; const N = 60; for (let i = 0; i < N; i++) { const g = S.createGame({ faction: 'iron', enemy: 'spore', seed: 100 + i, difficulty: 'hard' }), s = g.sides[1]; s.offer = { cards: ['vein'], tier: 1, t: -9 }; S.step(g, 1 / 30); assert.deepEqual(s.cards, ['vein']); s.offer = { cards: ['focus', 'hunter', 'plating'], tier: 1, t: -9 }; S.step(g, 1 / 30); if (s.cards[1] === 'hunter') kin++; }
  assert.ok(kin > N * 0.5, kin + '/' + N);
});

test('계열: 적힌 합계와 실제로 더해지는 몫이 같다', () => {
  const total = (k, key, mul) => KINDS[k].steps.reduce((a, q) => (mul ? a * (1 + q.mods[key]) : a + q.mods[key]), mul ? 1 : 0), said = (k, i) => Number(/(\d+)/.exec(KINDS[k].steps[i].desc)[1]);
  for (const [k, key, mul] of [['fire', 'unitDmg', 1], ['wall', 'guard'], ['host', 'cheap'], ['lead', 'heroHp', 1], ['lead', 'heroDmg', 1]]) { assert.equal(Math.round(KINDS[k].steps[0].mods[key] * 100), said(k, 0), k); const v = total(k, key, mul); assert.equal(Math.round((mul ? v - 1 : v) * 100), said(k, 1), k); }
  assert.equal(KINDS.gold.steps[0].mods.income, said('gold', 0)); assert.equal(total('gold', 'income'), said('gold', 1));
});
