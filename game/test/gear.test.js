// 지휘관 장비: node --test
const test = require('node:test'), assert = require('node:assert'), S = require('../js/sim.js'), D = require('../js/data.js'), TAPE = require('../js/lane-replay.js'), SAVE = require('../js/lane-save.js');
const game = (o) => S.createGame(Object.assign({ faction: 'iron', enemy: 'spore', seed: 5 }, o)), at = (id) => D.GEAR.findIndex((q) => q.id === id), rich = (o) => { const g = game(o); g.sides[0].gold = 1e5; return g; };
const buy = (g, id) => S.command(g, 0, { type: 'gear', i: at(id) });

test('아홉 가지가 세 갈래로 고르게 나뉘고, 두 단계의 값과 설명이 있다', () => {
  assert.equal(D.GEAR.length, 9); for (const k of Object.keys(D.GEAR_KINDS)) assert.equal(D.GEAR.filter((q) => q.kind === k).length, 3);
  for (const q of D.GEAR) { assert.ok(q.cost.length === 2 && q.desc.length === 2 && q.cost[1] > q.cost[0] && q.icon && Object.keys(q.mods).length, q.id); }
  for (const h of Object.values(D.HEROES)) assert.ok(h.gear.length === 3 && new Set(h.gear).size === 3 && h.gear.every((id) => at(id) >= 0), h.name); for (const st of Object.values(D.STYLES)) assert.ok(at(st.gear) >= 0, st.name);
});
test('본진에 있거나 쓰러져 있을 때만 살 수 있다', () => {
  const g = rich(), h = g.sides[0].hero; h.x = 900; assert.ok(!S.canShop(g.sides[0])); assert.equal(buy(g, 'core'), false); assert.equal(g.sides[0].gear.length, 0);
  h.x = S.BASE_X[0] + 90; assert.ok(S.canShop(g.sides[0])); assert.equal(buy(g, 'core'), true); h.x = 900; h.dead = 5; assert.equal(buy(g, 'plate'), true); assert.deepEqual(g.sides[0].gear, [{ id: 'core', lv: 1 }, { id: 'plate', lv: 1 }]);
});
test('광석이 모자라면 못 사고, 사면 값만큼 준다', () => {
  const g = game(), s = g.sides[0], q = D.GEAR[at('core')]; s.gold = q.cost[0] - 1; assert.equal(buy(g, 'core'), false); s.gold = q.cost[0] + 7; assert.equal(buy(g, 'core'), true); assert.equal(Math.round(s.gold), 7); assert.equal(S.gearCost(s, at('core')), q.cost[1]);
});
test('칸은 셋, 같은 것을 한 번 더 사면 2단계, 그 위는 없다', () => {
  const g = rich(), s = g.sides[0]; for (const id of ['core', 'plate', 'boots']) assert.ok(buy(g, id)); assert.equal(buy(g, 'cool'), false); assert.equal(S.gearCost(s, at('cool')), 0); assert.ok(buy(g, 'core')); assert.equal(buy(g, 'core'), false); assert.equal(s.gear.length, 3); assert.equal(s.gear[0].lv, 2); assert.equal(S.command(g, 0, { type: 'gear', i: 99 }), false);
});
test('효과는 지휘관에게만 붙고, 설명에 적힌 만큼이다', () => {
  const num = (id, lv) => Number(/[\d.]+/.exec(D.GEAR[at(id)].desc[lv - 1])[0]);
  const stat = { core: (h) => h.dmg, rapid: (h) => 1 / h.atk, plate: (h) => h.maxHp, boots: (h) => h.spd };
  for (const id in stat) { const g = rich(), h = g.sides[0].hero, u = S.spawnUnit(g, 0, g.sides[0].f.units[0], 400, 380), was = stat[id](h), unit = JSON.stringify([u.dmg, u.atk, u.maxHp, u.spd]); for (const lv of [1, 2]) { buy(g, id); assert.ok(Math.abs((stat[id](h) / was - 1) * 100 - num(id, lv)) < 1, id + lv); } assert.equal(JSON.stringify([u.dmg, u.atk, u.maxHp, u.spd]), unit, id); }
  const g = rich(), h = g.sides[0].hero, sh = h.maxSh; buy(g, 'shield'); assert.equal(h.maxSh - sh, num('shield', 1)); buy(g, 'shield'); assert.equal(h.maxSh - sh, num('shield', 2));
  const k = rich(), foe = S.spawnUnit(k, 1, k.sides[1].f.units[0], 500, 380), hit = (src, tgt) => { const a = tgt.hp + tgt.sh; S.damage(k, src, tgt, 10); return a - tgt.hp - tgt.sh; }, turret = k.ents.find((e) => e.team === 1 && e.kind === 'tower' && S.vulnerable(k, e)), me = k.sides[0].hero, mate = S.spawnUnit(k, 0, k.sides[0].f.units[0], 400, 380);
  const before = [hit(me, turret), hit(mate, turret), hit(me, foe)]; buy(k, 'warhead'); const after = [hit(me, turret), hit(mate, turret), hit(me, foe)]; assert.ok(Math.abs(after[0] / before[0] - 1 - num('warhead', 1) / 100) < 0.01); assert.ok(Math.abs(after[1] - before[1]) < 1e-9 && Math.abs(after[2] - before[2]) < 1e-9);
});
test('추진 장화를 신으면 귀환이 빨라진다', () => {
  const wait = (n) => { const g = rich(), h = g.sides[0].hero; for (let i = 0; i < n; i++) buy(g, 'boots'); h.x = 900; S.command(g, 0, { type: 'recall' }); return h.recallT; }; assert.equal(wait(0), 4); assert.equal(wait(1), 3); assert.equal(wait(2), 2);
});
test('쓰러졌다가 살아나도 장비는 남는다', () => {
  const g = rich(), h = g.sides[0].hero; buy(g, 'plate'); const hp = h.maxHp; S.damage(g, { team: 1, kind: 'dot' }, h, 1e6); assert.ok(h.dead > 0); while (h.dead) S.step(g, 1 / 30); assert.ok(h.maxHp >= hp); assert.equal(g.sides[0].gear.length, 1);
});
test('정예부터는 상대도 장비를 맞추고, 신병과 무한 방어의 적은 사지 않는다', () => {
  const end = (o) => { const g = game(Object.assign({ autoplay: true }, o)); while (!g.over && g.t < 540) { S.step(g, 1 / 20); g.fx.length = 0; } return g.sides[1].gear; };
  const n = [1, 2, 3].map((seed) => end({ difficulty: 'normal', seed }).reduce((a, q) => a + q.lv, 0)); assert.ok(n.filter((v) => v > 0).length >= 2, JSON.stringify(n)); assert.equal(end({ difficulty: 'easy', seed: 2 }).length, 0); assert.equal(end({ difficulty: 'normal', seed: 2, rules: { horde: true } }).length, 0);
});
test('다시 보기와 이어하기에 장비가 남는다', () => {
  assert.deepEqual(TAPE.tidy({ type: 'gear', i: 3 }), { type: 'gear', i: 3 }); const o = { faction: 'iron', enemy: 'spore', seed: 8 }, tape = TAPE.begin(o), g = S.createGame(o); const give = (c) => { const q = TAPE.tidy(c); if (S.command(g, 0, q)) TAPE.note(tape, q); }; for (; tape.n < 900; tape.n++) { if (tape.n === 30) { give({ type: 'gear', i: at('boots') }); } S.step(g, 1 / 30); }
  assert.equal(g.sides[0].gear.length, 1); const p = TAPE.player(tape); while (!p.done) p.step(); assert.deepEqual(p.g.sides[0].gear, g.sides[0].gear); const b = SAVE.unpack(SAVE.pack(g, {})).g; assert.deepEqual(b.sides[0].gear, g.sides[0].gear); assert.equal(b.sides[0].hero.spd, g.sides[0].hero.spd);
});
test('장비가 결과 요약·도전 과제·조언·오늘의 임무로 이어진다', () => {
  const M = require('../js/lane-meta.js'), Q = require('../js/lane-quest.js'), g = rich(); for (const id of ['core', 'plate', 'boots']) { buy(g, id); buy(g, id); }
  const r = M.summary(g, { mode: 'free' }); assert.deepEqual(r.gear[0], g.sides[0].gear); assert.notEqual(r.gear[0][0], g.sides[0].gear[0]); assert.equal(Q.POOL.flat().find((q) => q.id === 'gear').add(r), 6); assert.equal(Q.POOL.flat().find((q) => q.id === 'gear').add({}), 0);
  const p = M.load(null), won = M.settle(p, Object.assign({}, r, { win: true, grade: 'B' })); assert.equal(p.flags.geared, 1); assert.ok(won.lines.some(([k]) => k.includes('완전 무장'))); assert.equal(M.load(JSON.stringify(p)).flags.geared, 1);
  const two = M.load(null); r.gear[0][1].lv = 1; M.settle(two, Object.assign({}, r, { win: true, grade: 'B' })); assert.ok(!two.flags.geared);
  const lost = Object.assign({}, r, { time: 500, deaths: 0, eco: 2, gear: [[], []], shop: true }); assert.match(M.advice(lost), /장비를 하나도/); assert.doesNotMatch(M.advice(Object.assign({}, lost, { shop: false })), /장비를 하나도/);
});
