// 무한 방어: 적 본진은 부술 수 없고, 갈수록 거세지는 물결을 몇 번째까지 버티는지 겨룬다
const test = require('node:test'), assert = require('node:assert');
const S = require('../js/sim.js'), D = require('../js/data.js'), M = require('../js/lane-meta.js');
const make = (o) => S.createGame(Object.assign({ faction: 'iron', enemy: 'spore', seed: 5, rules: { horde: true } }, o));
const run = (g, sec, each) => { const end = g.t + sec; while (g.t < end && !g.over) { if (each) each(g); S.step(g, 1 / 20); g.fx.length = 0; } return g; };
const next = (g) => { const n = g.waveN; g.waveT = 0.01; g.ents = g.ents.filter((e) => e.team !== 1 || e.kind !== 'unit'); while (g.waveN === n) S.step(g, 1 / 30); return g.ents.filter((e) => e.team === 1 && e.kind === 'unit'); };

test('적 본진은 다치지 않고 적 방어탑은 없으며, 앞쪽 건설 자리도 내 것이다', () => {
  const g = make(), gate = g.ents.find((e) => e.team === 1 && e.kind === 'core'); assert.ok(gate); assert.equal(S.vulnerable(g, gate), false); assert.equal(g.ents.filter((e) => e.team === 1 && e.kind === 'tower').length, 0);
  assert.ok(g.slots.length >= 8); assert.ok(g.slots.every((q) => q.team === 0)); g.sides[0].gold = 9999; for (const q of g.slots) assert.equal(S.command(g, 0, { type: 'build', slot: q.id, i: 0 }), true);
});
test('물결은 갈수록 세지고, 다섯 번째마다 결전 병기가 온다', () => {
  const g = make(), power = (list) => list.reduce((a, e) => a + e.maxHp * e.dmg / e.atk, 0), p = []; g.bossT = 9999;
  for (let n = 1; n <= 15; n++) { const w = next(g), big = w.filter((e) => e.type === 'broodmother').length; assert.equal(g.waveN, n); assert.ok(w.length <= 40, `${n}번째 ${w.length}마리`); assert.equal(big > 0, n % 5 === 0, `${n}번째 결전 병기 ${big}`); p.push(power(w)); g.sides[0].offer = null; }
  assert.ok(p[8] > p[0] * 6, `${p[8]} ${p[0]}`); assert.ok(p[14] > p[4] * 3);
});
test('물결마다 이름을 알려 주고, 다음에 올 것도 미리 알 수 있다', () => {
  const g = make(); g.bossT = 9999; const plan = S.hordePlan(g, 5); assert.equal(plan.boss, true); assert.ok(plan.name.includes('둥지 어미')); assert.ok(S.hordePlan(g, 1).name); assert.equal(new Set([1, 2, 3, 4].map((n) => S.hordePlan(g, n).name)).size, 4);
  g.waveT = 0.01; g.fx.length = 0; S.step(g, 1 / 30); const f = g.fx.find((x) => x.type === 'horde'); assert.equal(f.n, 1); assert.equal(f.name, S.hordePlan(g, 1).name);
});
test('적을 거의 다 쓰러뜨리면 다음 물결을 일찍 불러 광석을 더 받는다', () => {
  const g = make(); g.bossT = 9999; next(g); g.waveT = 20; const s = g.sides[0], gold = s.gold; assert.equal(S.callable(g), false, '적이 많이 남아 있다'); assert.equal(S.command(g, 0, { type: 'call' }), false);
  g.ents = g.ents.filter((e) => e.team !== 1 || e.kind !== 'unit'); assert.equal(S.callable(g), true); assert.equal(S.command(g, 0, { type: 'call' }), true); assert.equal(s.gold, gold + S.callGold(20)); S.step(g, 1 / 30); assert.equal(g.waveN, 2); assert.equal(S.command(g, 0, { type: 'call' }), false, '부른 물결이 남아 있으면 또 부를 수 없다');
  const h = S.createGame({ faction: 'iron', enemy: 'spore', seed: 1 }); assert.equal(S.command(h, 0, { type: 'call' }), false);
});
test('카드는 세 물결마다 나에게만 나오고, 다 모아도 멈추지 않는다', () => {
  const g = make(); g.bossT = 9999; let n = 0; for (let i = 0; i < 90; i++) { next(g); assert.equal(g.sides[1].offer, null); if (g.sides[0].offer) { n++; assert.ok(g.sides[0].offer.cards.length > 0); S.command(g, 0, { type: 'card', i: 0 }); } g.over = null; for (const e of g.ents) if (e.team === 0) e.hp = e.maxHp; }
  assert.ok(n >= 20 && n <= 30, `${n}번`); assert.equal(new Set(g.sides[0].cards).size, g.sides[0].cards.length);
});
test('시간이 지나도 붕괴나 판정이 없고, 본진이 무너지면 끝난다', () => {
  const g = make(), core = g.ents.find((e) => e.team === 0 && e.kind === 'core'); g.bossT = 9999; g.t = 1200; g.waveT = 50; g.waveN = 12; S.step(g, 1 / 20); assert.equal(g.over, null); const hp = core.hp; run(g, 5); assert.ok(core.hp >= hp); assert.ok(!g.collapse);
  g.sides[0].gold = 999; assert.equal(S.command(g, 0, { type: 'build', slot: 0, i: 0 }), true); for (const f of g.forts) if (f.team === 0 && f.kind === 'tower') f.hp = 0; core.hp = 1; S.damage(g, S.spawnUnit(g, 1, g.sides[1].f.units[0], 300, 380), core, 500); assert.equal(g.over.winner, 1);
  const r = S.rating(g); assert.equal(r.wave, 12); assert.equal(r.grade, 'B');
});
test('기록과 보상: 전장마다 가장 멀리 간 물결을 남기고, 연승과 승리 수는 건드리지 않는다', () => {
  const g = make(); g.waveN = 21; g.over = { winner: 1, time: 700 }; const p = M.load(null); p.stats.streak = 2; const r = M.summary(g, { mode: 'horde' }); assert.equal(r.wave, 21); assert.equal(r.grade, 'S');
  const a = M.settle(p, r); assert.equal(p.horde.plain, 21); assert.ok(a.record); assert.equal(p.stats.streak, 2); assert.equal(p.stats.wins, 0); assert.equal(p.stats.games, 1); assert.equal(p.best.grade || 0, 0); assert.ok(p.done.horde10 && p.done.horde20 && !p.done.horde30); assert.ok(a.lines.some(([k]) => k.includes('21번째')));
  const b = M.settle(p, Object.assign({}, r, { wave: 9 })); assert.equal(p.horde.plain, 21); assert.ok(!b.record); assert.ok(b.shards > 0 && b.shards < a.shards); assert.equal(M.load(JSON.stringify(p)).horde.plain, 21);
});
test('인공지능이 대신 싸우면 정예에서 적어도 여섯 물결은 버티고, 언젠가는 무너진다', () => {
  const far = [1, 2, 3, 4].map((n) => { const g = make({ faction: ['iron', 'spore', 'crystal'][n % 3], enemy: ['spore', 'crystal', 'iron'][n % 3], autoplay: true, seed: n * 31, map: ['plain', 'rift', 'frost'][n % 3] }); run(g, 2400); assert.ok(g.over, `${n}: ${g.waveN}번째까지 끝나지 않음`); return g.waveN; });
  assert.ok(far.every((n) => n >= 6 && n <= 60), far.join());
});

/* 방어전: 정해진 물결을 모두 막으면 이기는 원정 단계 */
const hold = (n, o) => make(Object.assign({ rules: { horde: true, hold: n } }, o));
test('정해진 물결을 모두 막으면 이기고, 마지막 물결 뒤에는 더 오지 않는다', () => {
  const g = hold(3); g.bossT = 9999; next(g); next(g); assert.equal(g.over, null); next(g); assert.equal(g.waveN, 3);
  g.waveT = 0.01; g.sides[0].offer = null; S.step(g, 1 / 30); S.step(g, 1 / 30); assert.equal(g.waveN, 3, '네 번째는 오지 않는다'); assert.equal(g.over, null, '남은 적이 있으면 아직 끝나지 않는다'); assert.equal(S.callable(g), false);
  g.ents = g.ents.filter((e) => e.team !== 1 || e.kind !== 'unit'); S.step(g, 1 / 30); assert.equal(g.over && g.over.winner, 0); assert.equal(g.over.held, true); assert.equal(S.rating(g).win, true);
});
test('방어전의 등급은 남은 본진 체력과 일찍 부른 물결로 정해지고, 지면 B를 넘지 못한다', () => {
  const end = (hp, early, winner) => { const g = hold(8); g.ents.find((e) => e.team === 0 && e.kind === 'core').hp *= hp; g.waveN = 8; g.early = early; g.over = { winner, time: 230, held: !winner }; return S.rating(g); };
  assert.ok(end(1, 0, 0).score > end(0.4, 0, 0).score); assert.ok(end(1, 60, 0).score > end(1, 0, 0).score); assert.ok(['B', 'C', 'D', 'F'].includes(end(1, 90, 1).grade)); assert.equal(end(1, 0, 1).win, false);
});
test('물량전 규칙은 방어전의 물결에도 근접 병사를 더한다', () => {
  const count = (wave) => { const g = hold(8, { rules: { horde: true, hold: 8, wave } }); g.bossT = 9999; return next(g).length; }; assert.equal(count(2) - count(0), 2);
});
test('방어전 단계: 본진 체력과 일찍 부르기 목표가 별로 이어지고, 무한 방어 기록과 가장 빠른 승리는 건드리지 않는다', () => {
  const st = D.STAGES.find((s) => s.hold); assert.ok(st); const o = M.stageGame(st); assert.equal(o.rules.horde, true); assert.equal(o.rules.hold, st.hold);
  assert.ok(M.goalText(['core', 70]).includes('70%')); assert.ok(M.goalMet({ core: 70 }, ['core', 70]) && !M.goalMet({ core: 69 }, ['core', 70])); assert.ok(M.goalMet({ calls: 3 }, ['calls', 3]) && !M.goalMet({ calls: 2 }, ['calls', 3]));
  const g = S.createGame(Object.assign({ faction: 'iron', seed: 3 }, o)); g.ents.find((e) => e.team === 0 && e.kind === 'core').hp /= 2; g.calls = 2; g.waveN = st.hold; g.over = { winner: 0, time: 200, held: true };
  const r = M.summary(g, { mode: 'stage', stage: st.id }); assert.equal(r.core, 50); assert.equal(r.calls, 2); assert.equal(r.win, true); const p = M.load(null), a = M.settle(p, r); assert.ok(p.stars[st.id] & 1); assert.ok(a.newStars >= 1); assert.equal(p.best.fast, undefined); assert.deepEqual(p.horde, {});
});
test('방어전 원정의 막타·처치 목표는 실제로 나오는 적의 수로 이룰 수 있다', () => {
  for (const st of D.STAGES.filter((s) => s.hold)) for (const [k, v] of st.goals) {
    if (k !== 'lastHits' && k !== 'kills') continue;
    const g = S.createGame(Object.assign(M.stageGame(st), { faction: 'iron', autoplay: true, seed: 7 })), ids = new Set(), core = g.ents.find((e) => e.team === 0 && e.kind === 'core');
    while (!g.over && g.t < 900) { core.hp = core.maxHp; S.step(g, 1 / 20); g.fx.length = 0; for (const e of g.ents) if (e.team === 1 && e.kind === 'unit') ids.add(e.id); }
    assert.ok(v <= ids.size * (k === 'lastHits' ? 0.5 : 0.8), `${st.no}: 적 ${ids.size}명에 ${k} ${v}`);
  }
});
