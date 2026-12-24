// 도전장 검증: node --test
const test = require('node:test'), assert = require('node:assert'), S = require('../js/sim.js'), M = require('../js/lane-meta.js'), DARE = require('../js/lane-dare.js'), D = require('../js/data.js');
const power = { hp: 0.06, gold: 90 }, r0 = { score: 12040, grade: 'SS', time: 300, win: true, wave: 0 };
const free = { faction: 'iron', enemy: 'spore', difficulty: 'hard', map: 'rift', seed: 777, heroes: ['rowan', 'sirak'], boost: [power, null] };
const play = (o, sec) => { const g = S.createGame(JSON.parse(JSON.stringify(o))); for (let i = 0; i < sec * 30; i++) { if (i % 90 === 0) S.command(g, 0, { type: 'unit', i: 0 }); S.step(g, 1 / 30); } return [g.sides[0].hero.hp, g.sides[1].hero.x, g.sides[1].gold, g.ents.length, g.sides[1].style].join(); };

test('도전장: 보낸 판과 똑같은 전투가 만들어진다', () => {
  const code = DARE.write({ mode: 'free' }, free, r0), d = DARE.read(code); assert.match(code, /^NFD1\.[\w-]+\.\w+$/); assert.ok(code.length < 260, '길이 ' + code.length);
  assert.deepEqual([d.score, d.grade, d.time, d.win, d.same, d.mode], [12040, 'SS', 300, true, true, 'free']); assert.equal(play(d.o, 70), play(free, 70));
});
test('도전장: 원정, 오늘의 작전, 무한 방어의 규칙까지 옮긴다', () => {
  for (const s of D.STAGES) { const o = Object.assign({ faction: 'crystal', seed: 5 }, M.stageGame(s), { boost: [power, s.foe] }); o.heroes = ['irion', o.heroes[1] || D.FACTIONS[s.enemy].heroes[0].id]; const d = DARE.read(DARE.write({ mode: 'stage', stage: s.id }, o, r0)); assert.ok(d, s.id); assert.deepEqual([d.o.rules, d.o.boost, d.o.styles, d.o.heroes], [o.rules, o.boost, o.styles, o.heroes], s.id); assert.equal(d.ref, s.id); }
  const q = M.daily('2026-12-24'), o = Object.assign({ faction: 'spore', seed: 9, enemy: q.enemy, difficulty: q.difficulty, map: q.map, styles: [null, q.style], heroes: ['veska', q.hero], boost: [{}, null] }, M.ruleGame(q.rules)), d = DARE.read(DARE.write({ mode: 'daily', day: '2026-12-24' }, o, r0)); assert.deepEqual(d.o.rules, o.rules); assert.deepEqual(d.rules, q.rules);
  const h = DARE.read(DARE.write({ mode: 'horde' }, Object.assign({}, free, { rules: { horde: true } }), Object.assign({}, r0, { wave: 17 }))); assert.deepEqual([h.o.rules, h.wave], [{ horde: true }, 17]);
});
test('도전장: 성운 리그의 판도 그대로 옮기고, 내 리그 점수는 건드리지 않는다', () => {
  for (const [pts, n] of [[0, 0], [430, 7], [1000, 1], [1700, 40], [2290, 99]]) {
    const o = Object.assign({ faction: 'crystal' }, M.leagueGame({ league: { pts, n } })); o.heroes = ['neris', o.heroes[1]]; const code = DARE.write({ mode: 'league', pts, n }, o, r0), d = DARE.read(code); assert.ok(d, `${pts} ${n}`); assert.deepEqual([d.o.rules, d.o.boost[1], d.o.styles, d.o.heroes, d.o.seed, d.o.boost[0]], [o.rules, o.boost[1], o.styles, o.heroes, o.seed, {}]); assert.equal(d.ref, `${pts}-${n}`);
    const e = DARE.read(DARE.write({ mode: 'free', dare: d }, d.o, r0)); assert.deepEqual(e.o, d.o); const a = M.open('NFD1', code); a[2] = `${pts}-${n + 1}`; assert.equal(DARE.read(M.seal('NFD1', a)), null); a[2] = '1e9-x'; assert.equal(DARE.read(M.seal('NFD1', a)), null);
  }
  const p = M.load({ league: { pts: 450, n: 4, open: 1 } }), g = { mode: 'free', dare: {} }; M.settle(p, Object.assign({}, r0, { mode: g.mode, dare: {}, difficulty: 'normal', map: 'plain', hero: 'sera', faction: 'iron', kills: 1, lastHits: 1, bosses: 0, towers: 2, eco: 1, deaths: 0, cards: [] })); assert.equal(p.league.pts, 450); assert.equal(p.league.open, 1);
});
test('도전장: 받은 판을 다시 보내도 같은 조건이다', () => {
  const d = DARE.read(DARE.write({ mode: 'stage', stage: 's7' }, Object.assign({ faction: 'iron', seed: 3 }, M.stageGame(M.stage('s7')), { heroes: ['sera', M.stage('s7').hero || D.FACTIONS[M.stage('s7').enemy].heroes[0].id], boost: [power, M.stage('s7').foe] }), r0)), e = DARE.read(DARE.write({ mode: 'free', dare: d }, d.o, Object.assign({}, r0, { score: 13000 }))); assert.deepEqual(e.o, d.o); assert.equal(e.ref, 's7'); assert.equal(e.score, 13000);
});
test('도전장: 잘리거나 손댄 코드, 없는 값은 받지 않고, 힘은 연구의 끝을 넘지 못한다', () => {
  const code = DARE.write({ mode: 'free' }, free, r0); for (const bad of ['', 'x', code.slice(0, -1), code.replace('NFD1', 'NF1'), code.slice(0, 20) + 'A' + code.slice(21), M.pack(M.load({}))]) assert.equal(DARE.read(bad), null);
  const with_ = (i, v) => { const a = M.open('NFD1', code); a[i] = v; return DARE.read(M.seal('NFD1', a)); };
  for (const [i, v] of [[1, 9], [3, 'toString'], [4, 'neris'], [5, null], [6, 'sera'], [7, 'moon'], [8, 'constructor'], [9, -1], [9, 1.5], [10, null], [11, '5'], [12, 8], [13, NaN], [14, 2], [15, -3]]) assert.equal(with_(i, v), null, i + ' ' + v);
  assert.equal(DARE.read(M.seal('NFD1', [1, 2])), null); assert.equal(DARE.read(M.seal('NFD1', null)), null);
  const big = with_(10, { hp: 99, gold: -5, wave: 50, income: 'a' }); assert.deepEqual(big.o.boost[0], { hp: 0.1 }); assert.equal(with_(0, 'old').same, false);
});
test('도전장: 인사말이 앞뒤에 붙거나 줄이 바뀌어도 읽는다', () => {
  const code = DARE.write({ mode: 'free' }, free, r0); assert.ok(DARE.read(`성운 전선 도전장! 붙여 넣으세요\n${code}\n이겨 봐`)); assert.ok(DARE.read(`Beat me: ${code} ok?`)); assert.ok(DARE.read(code.slice(0, 50) + '\n' + code.slice(50)));
});
test('도전장: 점수로, 무한 방어는 버틴 물결로 겨룬다', () => {
  assert.equal(DARE.judge({ mode: 'free', score: 100 }, { score: 120 }), 1); assert.equal(DARE.judge({ mode: 'stage', score: 100 }, { score: 100 }), 0); assert.equal(DARE.judge({ mode: 'horde', score: 900, wave: 12 }, { score: 5000, wave: 11 }), -1); assert.equal(DARE.judge({ mode: 'horde', score: 900, wave: 12 }, { score: 950, wave: 12 }), 1);
});
test('도전장으로 싸운 무한 방어는 내 최고 기록을 바꾸지 않는다', () => {
  const p = M.load({ horde: { rift: 8 } }), r = { mode: 'horde', map: 'rift', wave: 20, difficulty: 'normal', kills: 5, lastHits: 1, bosses: 0, time: 300, hero: 'sera', dare: {} }; const pay = M.settle(p, r); assert.equal(p.horde.rift, 8); assert.ok(!pay.record && pay.shards > 0);
});

