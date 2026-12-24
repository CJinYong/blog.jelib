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
test('원정은 장 안에서 갈수록 매워지고, 새 장은 숨통이 트인 채 시작하며, 장의 마지막 결전은 봐주지 않는다', () => {
  const hit = (s) => (s.hold ? null : (s.lesson || D.DIFFICULTY[s.difficulty]).hit || 1), of = (c) => D.STAGES.filter((s) => s.no.startsWith(c + '-')); assert.deepEqual(M.stageGame(D.STAGES[0]).rules.lesson, D.STAGES[0].lesson);
  for (const c of [1, 2, 3, 4]) { const l = of(c).filter((s) => s.difficulty !== 'easy').map(hit); assert.ok(l.length > 1); assert.deepEqual(l, [...l].sort((x, y) => x - y), `${c}장 ${l}`); }
  for (const no of ['3-5', '4-5', '5-5']) assert.ok(!D.STAGES.find((s) => s.no === no).lesson, no); assert.ok(hit(of(4)[0]) < hit(of(3)[4])); assert.ok(D.STAGES.every((s) => !s.lesson || s.lesson.hit < 1));
});
test('같은 단계에서 두 번 연달아 지면 지원을 받을 수 있고, 이기면 사라진다', () => {
  const p = M.load({}), r = (win, stage) => ({ mode: 'stage', stage, win, grade: 'C', score: 100, difficulty: 'hard', faction: 'iron', hero: 'sera', enemy: 'iron', map: 'plain', time: 200, kills: 1, lastHits: 0, towers: 0, lost: 2, bosses: 0, deaths: 1, wells: 0, cards: [], wave: 0, hold: 0, eco: 0 }), id = D.STAGES[16].id, other = D.STAGES[17].id;
  M.settle(p, r(false, id)); assert.ok(!M.aidLevel(p, id)); M.settle(p, r(false, id)); assert.ok(M.aidLevel(p, id) === 1 && !M.aidLevel(p, other)); assert.ok(M.aidLevel(M.load(JSON.stringify(p)), id)); M.settle(p, r(true, id)); assert.ok(!M.aidLevel(p, id));
  assert.equal(M.load({ fails: { [id]: 'x', no: 5 } }).fails.no, undefined);
});
test('지원은 질수록 두터워지고, 어느 단계든 적의 피해가 줄며, 원래 판은 그대로다', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 40].map((n) => M.aidLevel({ fails: { s9: n } }, 's9')), [0, 0, 1, 1, 2, 2, 3, 3]);
  for (const st of D.STAGES) {
    const base = (st.lesson || D.DIFFICULTY[st.difficulty]).hit || 1, l = [1, 2, 3].map((n) => M.stageGame(st, n).rules.lesson);
    M.AID.forEach((a, i) => { assert.ok(Math.abs(l[i].hit - base * a.hit) < 0.011, st.no); assert.ok(l[i].rest >= a.rest && l[i].most <= a.most, st.no); }); assert.ok(l[0].hit > l[1].hit && l[1].hit > l[2].hit); assert.deepEqual(M.stageGame(st).rules.lesson, st.lesson); assert.deepEqual(M.stageGame(st, true).rules.lesson, l[0], '예전에 저장한 판');
  }
});
test('한 사람이 연구를 사 가며 이어 가면 1장 앞부분을 몇 번 안에 넘고, 갈수록 강해진다', () => {
  const r = N.career('learn', 2, '1-4', 5); assert.equal(r.at(-1).no, '1-4', JSON.stringify(r)); assert.ok(r.every((q) => q.win && q.tries <= 3), JSON.stringify(r));
  assert.ok(r[0].lab > 0); for (let i = 1; i < r.length; i++) assert.ok(r[i].lab >= r[i - 1].lab);
});
test('앞부분의 매운 정도는 한 단계에 조금씩만 오른다', () => {
  const l = D.STAGES.slice(3, 14).filter((s) => s.lesson).map((s) => s.lesson); for (let i = 1; i < l.length; i++) { assert.ok(l[i].hit - l[i - 1].hit <= 0.1); assert.ok(l[i].rest <= l[i - 1].rest && l[i].most >= l[i - 1].most); } assert.ok(l.at(-1).hit < 1);
});
