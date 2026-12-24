// 처음 온 사람도 이길 만한지: node --test
const test = require('node:test'), assert = require('node:assert'), S = require('../js/sim.js'), M = require('../js/lane-meta.js'), D = require('../js/data.js'), N = require('../tools/novice.js');
const times = (no, who, n) => Array.from({ length: n }, (_, i) => N.play(no, who, i));
test('첫 전투: 서툰 사람도 대개 이기고, 너무 빨리 끝나지도 무너지지도 않는다', () => {
  const slow = times('1-1', 'new', 5), ok = times('1-1', 'learn', 3), idle = times('1-1', 'idle', 2); assert.ok(slow.filter((r) => r.win).length >= 4, JSON.stringify(slow)); assert.ok(ok.every((r) => r.win && r.t > 100), JSON.stringify(ok)); assert.ok(idle.every((r) => r.win || r.t > 240), JSON.stringify(idle));
});
test('원정 1장은 배워 가는 사람이 막히지 않는다', () => {
  for (const no of ['1-2', '1-4']) { const l = times(no, 'learn', 3); assert.ok(l.filter((r) => r.win).length >= 2, no + JSON.stringify(l)); }
});
test('신병 난이도의 적은 덜 아프게 때리고, 정예부터는 그대로다', () => {
  const lose = (difficulty) => { const g = S.createGame({ faction: 'iron', enemy: 'spore', difficulty, seed: 4 }), a = S.spawnUnit(g, 1, g.sides[1].f.units[0], 900, 380), b = S.spawnUnit(g, 0, g.sides[0].f.units[1], 920, 380), hp = b.hp; S.damage(g, a, b, 10); return hp - b.hp; };
  assert.ok(Math.abs(lose('easy') / lose('normal') - D.DIFFICULTY.easy.hit) < 1e-6); assert.equal(lose('normal'), lose('nightmare'));
});
test('신병의 적은 처음에 병력을 사지 않고, 거느리는 수에 한도가 있다. 몰리면 수입이 는다', () => {
  const g = S.createGame({ faction: 'iron', enemy: 'spore', difficulty: 'easy', seed: 9 }); while (g.t < 55) { S.step(g, 1 / 30); if (g.ents.filter((e) => e.team === 0 && e.kind === 'unit' && e.x > 1850).length < 4) assert.equal(g.sides[1].stats.units, 0); }
  const s = g.sides[1]; g.line = 0.4; const calm = S.incomeRate(g, s); g.line = 0.9; assert.ok(S.incomeRate(g, s) > calm * 1.5); g.line = 0.1; assert.equal(S.incomeRate(g, s), calm); const me = g.sides[0]; g.line = 0.1; const mine = S.incomeRate(g, me); g.line = 0.9; assert.equal(S.incomeRate(g, me), mine);
});
test('원정 앞부분은 갈수록 매워지고, 3장 중간부터는 봐주지 않는다', () => {
  const l = D.STAGES.filter((s) => s.lesson).map((s) => s.lesson.hit); assert.deepEqual(l, [...l].sort((a, b) => a - b)); assert.ok(D.STAGES.slice(11).every((s) => !s.lesson)); assert.deepEqual(M.stageGame(D.STAGES[0]).rules.lesson, D.STAGES[0].lesson);
});
test('같은 단계에서 두 번 연달아 지면 지원을 받을 수 있고, 이기면 사라진다', () => {
  const p = M.load({}), r = (win, stage) => ({ mode: 'stage', stage, win, grade: 'C', score: 100, difficulty: 'hard', faction: 'iron', hero: 'sera', enemy: 'iron', map: 'plain', time: 200, kills: 1, lastHits: 0, towers: 0, lost: 2, bosses: 0, deaths: 1, wells: 0, cards: [], wave: 0, hold: 0, eco: 0 }), id = D.STAGES[16].id, other = D.STAGES[17].id;
  M.settle(p, r(false, id)); assert.ok(!M.aidReady(p, id)); M.settle(p, r(false, id)); assert.ok(M.aidReady(p, id) && !M.aidReady(p, other)); assert.ok(M.aidReady(M.load(JSON.stringify(p)), id)); M.settle(p, r(true, id)); assert.ok(!M.aidReady(p, id));
  assert.equal(M.load({ fails: { [id]: 'x', no: 5 } }).fails.no, undefined);
});
test('지원을 받으면 어느 단계든 적의 피해가 줄고, 원래 판은 그대로다', () => {
  for (const st of D.STAGES) { const base = (st.lesson || D.DIFFICULTY[st.difficulty]).hit || 1, a = M.stageGame(st, true).rules, b = M.stageGame(st).rules; assert.ok(Math.abs(a.lesson.hit - base * 0.7) < 0.011, st.no); assert.ok(a.lesson.rest >= 45 && a.lesson.most <= 10); assert.deepEqual(b.lesson, st.lesson); }
});
