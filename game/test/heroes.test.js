// 두 번째 지휘관들의 규칙 검증
const test = require('node:test');
const assert = require('node:assert');
const S = require('../js/sim.js'), D = require('../js/data.js'), M = require('../js/lane-meta.js');
const make = (hero, o) => { const f = D.HEROES[hero].faction, g = S.createGame(Object.assign({ faction: f, enemy: f === 'iron' ? 'crystal' : 'iron', seed: 3, heroes: [hero, null] }, o)); g.waveT = g.bossT = 1e9; g.sides[1].isAI = false; g.sides[1].hero.x = 3000; const h = g.sides[0].hero; h.x = 1400; h.y = 380; h.level = 5; h.dmg = 60; h.range = Math.min(h.range, 60); return { g, h, s: g.sides[0], foe: g.sides[1].hero }; };
const run = (g, t) => { const end = g.t + t; while (g.t < end - 1e-6 && !g.over) S.step(g, 1 / 30); };
const dummy = (g, x, y, o) => Object.assign(S.spawnUnit(g, 1, Object.assign({ id: 'dummy', hp: 5000, dmg: 0, range: 20, atk: 1, spd: 0, armor: 'light', r: 10, cost: 60 }, o), x, y));
const cast = (g, i, x, y) => S.command(g, 0, { type: 'skill', i, x, y });

test('종족마다 지휘관이 셋이고, 고르지 않으면 첫 번째가 나온다', () => {
  for (const k in D.FACTIONS) { const l = D.FACTIONS[k].heroes; assert.equal(l.length, 3); assert.equal(l[0], D.FACTIONS[k].hero); for (const h of l) { assert.equal(h.faction, k); assert.equal(D.HEROES[h.id], h); assert.equal(h.skills.length, 4); assert.ok(h.role && h.short); } }
  assert.equal(S.createGame({ faction: 'iron', enemy: 'spore' }).sides[0].f.hero.id, 'sera');
  assert.equal(S.createGame({ faction: 'iron', enemy: 'spore', heroes: ['sirak', 'sirak'] }).sides[0].f.hero.id, 'sera', '다른 종족의 지휘관은 고를 수 없다');
  assert.equal(S.createGame({ faction: 'iron', enemy: 'spore', heroes: [null, 'sirak'] }).sides[1].f.hero.id, 'sirak');
});

test('견인 사슬: 맨 앞의 적 하나를 끌어오고 기절시킨다. 건물과 거상은 끌려오지 않는다', () => {
  const { g, h } = make('rowan'), a = dummy(g, 1600, 380), b = dummy(g, 1660, 380); assert.ok(cast(g, 0, 1700, 380));
  assert.ok(a.x - h.x < 60, String(a.x)); assert.equal(b.x, 1660); assert.ok(a.stunT > 0.3); assert.ok(a.hp < 5000); assert.equal(b.hp, 5000);
  const q = make('rowan'), big = dummy(q.g, 1600, 380, { id: 'colossus', r: 26 }); cast(q.g, 0, 1700, 380); assert.equal(big.x, 1600); assert.ok(big.hp < 5000);
});

test('이동 포탑: 그 자리에서 쏘다가 시간이 되면 사라지고, 적에게 광석을 주지 않는다', () => {
  const { g } = make('rowan'); const t = dummy(g, 1630, 380); assert.ok(cast(g, 1, 1520, 380)); const e = g.ents.find((x) => x.type === 'sentry'); assert.ok(e && e.team === 0);
  const x = e.x, gold = g.sides[1].gold; run(g, 3); assert.ok(Math.abs(e.x - x) < 3); assert.ok(t.hp < 5000); const inc = g.sides[1].gold - gold; run(g, 13); assert.ok(!g.ents.includes(e)); assert.ok(g.sides[1].gold - gold < inc / 3 * 16 * 1.3);
});

test('거인 장갑: 잠시 체력과 공격력이 크게 오르고, 끝나면 정확히 되돌아온다', () => {
  const { g, h } = make('rowan'), max = h.maxHp; assert.ok(cast(g, 3)); assert.ok(h.maxHp > max * 1.3 && h.hp > max); const t = dummy(g, 1430, 380); const hp = t.hp; h.cool = 0; S.step(g, 1 / 30); assert.ok(hp - t.hp > h.dmg * 1.3);
  run(g, 14); assert.ok(Math.abs(h.maxHp - max) < 1e-6); assert.ok(h.hp <= h.maxHp); assert.equal(h.splash, D.HEROES.rowan.splash);
  const q = make('rowan'), m = q.h.maxHp; cast(q.g, 3); S.damage(q.g, q.foe, q.h, 1e6); assert.ok(Math.abs(q.h.maxHp - m) < 1e-6, '쓰러져도 되돌아온다');
});

test('독침: 맞은 뒤에도 피해가 이어지고, 독으로 쓰러뜨려도 막타다', () => {
  const { g, s } = make('sirak'), t = dummy(g, 1550, 380); cast(g, 0, 1700, 380); const hp = t.hp; g.sides[0].hero.x = 400; run(g, 2); const dot = D.HEROES.sirak.skills[0]; assert.ok(hp - t.hp > (dot.dot + dot.dotUp * 4) * 1.8, String(hp - t.hp)); run(g, 4); const rest = t.hp; run(g, 1); assert.equal(t.hp, rest, '독은 끝난다');
  g.sides[0].hero.x = 1400; g.sides[0].hero.skillCd[0] = 0; const w = dummy(g, 1540, 380, { hp: 130 }); cast(g, 0, 1700, 380); g.sides[0].hero.x = 700; const n = s.stats.lastHits; run(g, 3); assert.ok(w.hp <= 0); assert.equal(s.stats.lastHits, n + 1);
});

test('흐려지기: 멀리서는 보이지 않고, 첫 공격이 강하며, 때리면 드러난다', () => {
  const { g, h } = make('sirak'); assert.ok(S.visibleTo(g, 1, h)); cast(g, 1); assert.ok(!S.visibleTo(g, 1, h)); const near = dummy(g, h.x + 50, h.y); assert.ok(S.visibleTo(g, 1, h), '가까이 있으면 들킨다'); near.hp = 0; g.ents = g.ents.filter((e) => e !== near);
  const t = dummy(g, 1400 + 90, 380); h.range = 185; S.command(g, 0, { type: 'attack', id: t.id }); h.cool = 0; const hp = t.hp; S.step(g, 1 / 30); assert.ok(hp - t.hp > h.dmg * 1.5); assert.ok(S.visibleTo(g, 1, h));
  const q = make('sirak'); cast(q.g, 1); run(q.g, 5); assert.ok(S.visibleTo(q.g, 1, q.h), '시간이 지나면 풀린다');
});

test('점액 늪과 역병 구름: 안에 있는 동안만 느려지고 다친다', () => {
  const { g } = make('sirak'), a = dummy(g, 1600, 380), b = dummy(g, 1800, 380); assert.ok(cast(g, 2, 1600, 380)); run(g, 1); assert.ok(a.slowT > 0 && a.hp < 5000); assert.equal(b.hp, 5000); run(g, 6); const hp = a.hp; run(g, 1); assert.equal(a.hp, hp); assert.equal(g.zones.length, 0);
});

test('섬광 베기: 처치하면 바로 다시 쓸 수 있다', () => {
  const { g, h } = make('irion'); dummy(g, 1530, 380); cast(g, 0, 1540, 380); assert.ok(h.skillCd[0] > 4); const q = make('irion'); dummy(q.g, 1530, 380, { hp: 20 }); cast(q.g, 0, 1540, 380); assert.ok(q.h.skillCd[0] < 2);
});

test('거울 자세: 받는 피해가 줄고 때린 적에게 되돌아간다. 서로 되받아도 끝없이 이어지지 않는다', () => {
  const { g, h, foe } = make('irion'), full = h.hp + h.sh; const plain = make('irion'); S.damage(plain.g, plain.foe, plain.h, 200); const lost = full - plain.h.hp - plain.h.sh;
  cast(g, 1); const f = foe.hp + foe.sh; S.damage(g, foe, h, 200); assert.ok(full - h.hp - h.sh < lost * 0.6); assert.ok(foe.hp + foe.sh < f); foe.guardT = 5; foe.guard = { cut: 0.5, back: 0.5 }; S.damage(g, foe, h, 200); assert.ok(Number.isFinite(h.hp));
  run(g, 4); const now = h.hp + h.sh, k = foe.hp; S.damage(g, foe, h, 50); assert.ok(now - h.hp - h.sh > 45); assert.equal(foe.hp, k);
});

test('천 개의 파편: 지휘관을 따라다니며 주변을 벤다', () => {
  const { g, h } = make('irion'), a = dummy(g, 1470, 380), b = dummy(g, 2000, 380); assert.ok(cast(g, 3)); run(g, 1); assert.ok(a.hp < 5000 && b.hp === 5000); h.x = 1940; run(g, 1); assert.ok(b.hp < 5000); run(g, 6); assert.equal(g.zones.length, 0);
});

test('인공지능이 새 지휘관의 스킬을 모두 쓰며 판을 끝낸다', () => {
  for (const id of ['rowan', 'sirak', 'irion']) {
    const f = D.HEROES[id].faction, used = [0, 0, 0, 0], g = S.createGame({ faction: f, enemy: f === 'spore' ? 'crystal' : 'spore', seed: 21, autoplay: true, allyDifficulty: 'hard', difficulty: 'hard', heroes: [id, D.FACTIONS[f === 'spore' ? 'crystal' : 'spore'].heroes[1].id] }), h = g.sides[0].hero; let was = [0, 0, 0, 0];
    while (!g.over && g.t < 1100) { S.step(g, 1 / 20); g.fx.length = 0; h.skillCd.forEach((v, i) => { if (v > was[i] + 1) used[i]++; }); was = h.skillCd.slice(); for (const e of g.ents) assert.ok(Number.isFinite(e.x + e.y + e.hp), id); }
    assert.ok(g.over, id); used.forEach((n, i) => assert.ok(n > 1, `${id} ${i}: ${used}`));
  }
});

test('두 번째 지휘관은 그 종족으로 한 번 이기면 열린다', () => {
  const p = M.load(null); assert.ok(M.heroOpen(p, 'sera')); assert.ok(!M.heroOpen(p, 'rowan')); p.factionWins.iron = 1; assert.ok(M.heroOpen(p, 'rowan')); assert.ok(!M.heroOpen(p, 'irion')); assert.ok(!M.heroOpen(p, '없음'));
  const g = S.createGame({ faction: 'spore', enemy: 'iron', seed: 2 }); g.over = { winner: 0, time: 300 }; assert.equal(M.settle(p, M.summary(g, {})).joined, 'sirak'); assert.equal(M.settle(p, M.summary(g, {})).joined, null);
  for (const s of D.STAGES) assert.ok(!s.hero || D.HEROES[s.hero].faction === s.enemy, s.id); assert.ok(D.STAGES.filter((s) => s.hero).length >= 4);
});

test('지휘관이 준 피해는 숫자로 띄울 수 있게 알려 주고, 병력이 준 피해는 알리지 않는다', () => {
  const { g, h } = make('sera'), a = dummy(g, h.x + 80, h.y); g.fx.length = 0; S.command(g, 0, { type: 'attack', id: a.id }); let sum = 0; for (let i = 0; i < 90; i++) { S.step(g, 1 / 30); for (const f of g.fx) if (f.type === 'num') { assert.equal(f.id, a.id); assert.equal(f.team, 0); sum += f.v; } g.fx.length = 0; }
  assert.ok(sum > 50, String(sum)); assert.ok(Math.abs(sum - (5000 - a.hp)) < 0.01, `${sum} ${5000 - a.hp}`);
  h.x = 300; h.order = null; S.spawnUnit(g, 0, { id: 'x', hp: 500, dmg: 30, range: 200, atk: 0.5, spd: 0, armor: 'light', r: 10, cost: 60 }, a.x - 100, a.y); const was = a.hp; let n = 0; for (let i = 0; i < 60; i++) { S.step(g, 1 / 30); n += g.fx.filter((f) => f.type === 'num').length; g.fx.length = 0; } assert.ok(a.hp < was); assert.equal(n, 0);
});
test('눈에 보이는 결과가 없는 스킬도 연출 사건을 남긴다', () => {
  const seen = {}; for (const id in D.HEROES) { const h0 = D.HEROES[id]; for (let i = 0; i < 4; i++) { const g = S.createGame({ faction: h0.faction, enemy: 'iron', seed: 2, heroes: [id, null] }), h = g.sides[0].hero; h.level = 6; h.x = 900; h.y = 380; if (h0.skills[i].type === 'mark') dummy(g, 1100, 380); g.fx.length = 0; assert.ok(S.command(g, 0, { type: 'skill', i, x: 1100, y: 380 }), `${id} ${i}`); const f = g.fx.find((q) => q.type === 'skill'), type = h0.skills[i].type;
    if (['haste', 'dash', 'heal', 'shield', 'mode', 'summon', 'rally', 'decoy'].includes(type)) { assert.ok(f, `${id} ${type}`); assert.equal(f.kind, type); assert.equal(f.id, h.id); assert.deepEqual([f.px, f.py], [900, 380]); assert.deepEqual([f.x, f.y], [h.x, h.y]); seen[type] = 1; } else { assert.equal(f, undefined, type); assert.ok(g.fx.some((q) => ['beam', 'hook', 'zone', 'mark', 'veil', 'guard', 'blast'].includes(q.type)) || g.pending.length || g.zones.length, `${id} ${type}: 보이는 것이 없다`); }
    assert.ok(!g.fx.some((q) => q.type === 'level'), '레벨이 오른 것으로 보이지 않는다'); } }
  assert.equal(Object.keys(seen).length, 8);
});
