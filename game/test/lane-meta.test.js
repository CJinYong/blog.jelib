// 전략 게임의 성장·원정·오늘의 작전 검증: node --test
const test = require('node:test');
const assert = require('node:assert');
const S = require('../js/sim.js');
const D = require('../js/data.js');
const M = require('../js/lane-meta.js');
const win = (o) => Object.assign({ mode: 'free', win: true, grade: 'S', score: 9000, difficulty: 'normal', faction: 'iron', enemy: 'spore', map: 'plain', time: 500, kills: 80, lastHits: 50, towers: 2, lost: 0, bosses: 1, deaths: 0, wells: 0, cards: ['drill', 'siege'] }, o);

test('저장값이 깨졌거나 이상해도 새 기록으로 시작한다', () => {
  for (const raw of [null, '', '{', '[]', '5', '{"shards":-5,"research":{"nope":3,"stock":99},"stars":{"s1":9}}']) {
    const p = M.load(raw); assert.ok(p.shards >= 0 && p.xp >= 0); assert.ok(!('nope' in p.research)); assert.ok((p.research.stock || 0) <= M.RESEARCH.find((r) => r.id === 'stock').max); assert.ok((p.stars.s1 || 0) <= 7);
  }
  const p = M.load(null); M.settle(p, win()); assert.deepEqual(M.load(JSON.stringify(p)), p);
});

test('이기면 져도 받는 것보다 많이 받고, 어려울수록 더 받는다', () => {
  const pay = (o) => { const p = M.load(null); p.done = Object.fromEntries(M.ACHIEVEMENTS.map((a) => [a.id, 1])); return M.settle(p, win(o)); };
  const lose = pay({ win: false, grade: 'D', score: 900 }), normal = pay({}), hard = pay({ difficulty: 'hard' });
  assert.ok(lose.shards > 0 && lose.xp > 0); assert.ok(normal.shards > lose.shards * 1.8); assert.ok(hard.shards > normal.shards);
});

test('연구는 성운석을 쓰고, 단계가 오를수록 비싸며, 최고 단계에서 멈춘다', () => {
  for (const r of M.RESEARCH) {
    const p = M.load(null); assert.equal(M.buy(p, r.id), false);
    p.shards = 1e6; let last = 0; for (let i = 0; i < r.max; i++) { const c = M.cost(r.id, i); assert.ok(c > last); last = c; assert.equal(M.buy(p, r.id), true); }
    assert.equal(M.buy(p, r.id), false); assert.equal(p.research[r.id], r.max);
    const b = M.boost(p); assert.ok(Object.values(b).some((v) => v > 0));
    const g = S.createGame({ faction: 'iron', enemy: 'spore', boost: [b, null] }); assert.ok(g.sides[0].gold >= 250);
  }
});

test('연구 효과가 실제 전투에 들어간다', () => {
  const p = M.load(null); p.shards = 1e6; for (const r of M.RESEARCH) while (M.buy(p, r.id));
  const g = S.createGame({ faction: 'iron', enemy: 'iron', boost: [M.boost(p), null] }), [a, b] = g.sides;
  assert.ok(a.gold > b.gold); assert.ok(a.hero.maxHp > b.hero.maxHp && a.hero.dmg > b.hero.dmg); assert.ok(a.rerolls > b.rerolls); assert.ok(S.incomeRate(g, Object.assign({}, a, { isAI: false })) > S.incomeRate(g, Object.assign({}, b, { isAI: false })));
  const u = a.f.units[0]; assert.ok(S.spawnUnit(g, 0, u, 500, 380).maxHp > S.spawnUnit(g, 1, u, 500, 380).maxHp);
});

test('원정은 앞 단계를 이겨야 열리고, 별은 목표마다 따로 모이며 다시 받지 않는다', () => {
  assert.ok(D.STAGES.length >= 12); const p = M.load(null), [a, b] = D.STAGES;
  assert.equal(M.unlocked(p, a.id), true); assert.equal(M.unlocked(p, b.id), false);
  let r = M.settle(p, win({ mode: 'stage', stage: a.id, win: false, grade: 'D' })); assert.equal(M.unlocked(p, b.id), false); assert.equal(r.newStars, 0);
  const bad = { mode: 'stage', stage: a.id, time: 1e4, lost: 9, deaths: 9, lastHits: 0, bosses: 0, wells: 0, towers: 0, grade: 'C' };
  r = M.settle(p, win(bad)); assert.equal(r.newStars, 1); assert.equal(M.unlocked(p, b.id), true);
  const good = { mode: 'stage', stage: a.id, time: 60, lost: 0, deaths: 0, lastHits: 999, bosses: 9, wells: 2, towers: 2, grade: 'SSS' };
  r = M.settle(p, win(good)); assert.equal(r.newStars, 2); assert.equal(M.settle(p, win(good)).newStars, 0); assert.equal(M.starCount(p), 3);
});

test('모든 원정 단계가 실제로 열리고 목표 글이 있다', () => {
  assert.equal(new Set(D.STAGES.map((s) => s.id)).size, D.STAGES.length);
  for (const s of D.STAGES) {
    assert.ok(D.MAPS[s.map] && D.FACTIONS[s.enemy] && D.DIFFICULTY[s.difficulty], s.id); assert.equal(s.goals.length, 2); for (const q of s.goals) assert.ok(M.goalText(q).length > 3);
    const g = S.createGame(Object.assign({ faction: 'iron', seed: 2 }, M.stageGame(s))); g.sides[0].isAI = true; for (let i = 0; i < 30 * 30; i++) S.step(g, 1 / 30);
    assert.ok(g.ents.every((e) => Number.isFinite(e.hp) && Number.isFinite(e.dmg)), s.id);
  }
});

test('오늘의 작전은 날짜가 같으면 같고, 상은 하루에 한 번', () => {
  const a = M.daily('2026-12-24'), b = M.daily('2026-12-24'); assert.deepEqual(a, b); assert.ok(a.rules.length === 2 && a.rules[0] !== a.rules[1]);
  const kinds = new Set(Array.from({ length: 20 }, (_, i) => JSON.stringify(M.daily('2026-11-' + String(i + 1).padStart(2, '0'))))); assert.ok(kinds.size > 15);
  const p = M.load(null); p.done = Object.fromEntries(M.ACHIEVEMENTS.map((x) => [x.id, 1])); const r1 = M.settle(p, win({ mode: 'daily', day: '2026-12-24' })), r2 = M.settle(p, win({ mode: 'daily', day: '2026-12-24' })); assert.ok(r1.shards > r2.shards + 80);
  for (const rule of D.MUTATORS) { const g = S.createGame(Object.assign({ faction: 'spore', enemy: 'iron', autoplay: true, seed: 4 }, M.ruleGame([rule.id]))); for (let i = 0; i < 100 * 20; i++) S.step(g, 1 / 20); assert.ok(g.ents.every((e) => Number.isFinite(e.hp)), rule.id); }
});

test('도전 과제는 조건을 채운 판에 한 번만 나온다', () => {
  const p = M.load(null), r = M.settle(p, win()); assert.ok(r.fresh.some((a) => a.id === 'first')); assert.ok(!M.settle(p, win()).fresh.some((a) => a.id === 'first'));
  assert.ok(M.ACHIEVEMENTS.length >= 20); for (const a of M.ACHIEVEMENTS) { const [n, max] = a.at(p); assert.ok(Number.isFinite(n) && max > 0, a.id); assert.ok(a.name && a.desc && a.pay > 0); }
});

test('경험치가 쌓이면 계급이 오른다', () => {
  const a = M.rank(0), b = M.rank(5000); assert.equal(a.level, 1); assert.ok(b.level > a.level && b.name); assert.ok(b.now < b.need);
});

test('전투 결과를 한 줄 기록으로 요약한다', () => {
  const g = S.createGame({ faction: 'crystal', enemy: 'iron', map: 'rift', seed: 1 }); g.over = { winner: 0, time: 400 }; g.sides[1].stats.towers = 1; g.sides[0].stats.lastHits = 7; g.wells[0].owner = 0;
  const r = M.summary(g, { mode: 'free' }); assert.equal(r.win, true); assert.equal(r.lost, 1); assert.equal(r.lastHits, 7); assert.equal(r.wells, 1); assert.equal(r.map, 'rift'); assert.equal(r.faction, 'crystal'); assert.ok(r.grade);
});

test('전투 중에 목표가 이뤄졌는지, 놓쳤는지 알려 준다', () => {
  const r = { time: 100, lost: 1, deaths: 0, lastHits: 12, kills: 3, bosses: 0, wells: 1, grade: 'F' };
  assert.equal(M.goalState(r, ['lastHits', 10]).state, 'done'); assert.equal(M.goalState(r, ['lastHits', 30]).state, 'open'); assert.match(M.goalState(r, ['lastHits', 30]).text, /12\/30/);
  assert.equal(M.goalState(r, ['lost', 0]).state, 'fail'); assert.equal(M.goalState(r, ['lost', 1]).state, 'open'); assert.equal(M.goalState(r, ['time', 60]).state, 'fail'); assert.equal(M.goalState(r, ['wells', 2]).state, 'open'); assert.equal(M.goalState(r, ['grade', 'S']).state, 'open');
});

test('길잡이를 마치면 성운석을 한 번만 준다', () => {
  const p = M.load(null), had = p.shards; assert.equal(M.guided(p), 40); assert.equal(p.shards, had + 40); assert.equal(M.guided(p), 0); assert.equal(p.shards, had + 40);
  assert.equal(M.load(JSON.stringify(p)).flags.guide, 1, '저장했다가 읽어도 남는다');
});

test('싸울수록 그 지휘관만 숙련되고, 지거나 무한 방어여도 오른다', () => {
  const p = M.load(null), base = { mode: 'free', faction: 'iron', enemy: 'spore', map: 'plain', difficulty: 'normal', time: 400, kills: 10, lastHits: 5, towers: 2, bosses: 0, deaths: 1, lost: 0, wells: 0, cards: [], score: 5000, hero: 'sera' };
  const won = M.settle(p, Object.assign({}, base, { win: true, grade: 'A' })).mastery, after = M.mastery(p, 'sera'); assert.equal(won.id, 'sera'); assert.ok(won.gain > 0); assert.equal(p.mastery.sera, won.gain); assert.equal(p.mastery.rowan, undefined); assert.equal(after.level, won.to);
  const lost = M.settle(p, Object.assign({}, base, { win: false, grade: 'D' })).mastery; assert.ok(lost.gain > 0 && lost.gain < won.gain);
  const wave = M.settle(p, Object.assign({}, base, { mode: 'horde', wave: 12, hero: 'rowan', grade: 'B', win: false })).mastery; assert.equal(wave.id, 'rowan'); assert.ok(p.mastery.rowan > 0);
  assert.equal(M.settle(p, Object.assign({}, base, { win: true, grade: 'A', hero: 'nobody' })).mastery, null);
});
test('겉모습은 숙련도 3, 6, 10단계에 열리고, 열리기 전에는 입을 수 없다', () => {
  const p = M.load(null); assert.deepEqual(Object.keys(M.SKINS).sort(), Object.keys(D.HEROES).sort());
  for (const id in M.SKINS) { assert.deepEqual(M.SKINS[id].map((s) => s.at), [1, 3, 6, 10]); assert.equal(new Set(M.SKINS[id].map((s) => s.name)).size, 4); }
  assert.equal(M.wear(p, 'sera', 1), false); assert.equal(M.skinOf(p, 'sera'), 0);
  let n = 0, seen = []; while (M.mastery(p, 'sera').level < 10 && n++ < 200) { const m = M.settle(p, { mode: 'free', win: true, grade: 'A', faction: 'iron', enemy: 'spore', map: 'plain', difficulty: 'normal', time: 500, kills: 1, lastHits: 1, towers: 2, bosses: 0, deaths: 0, lost: 0, wells: 0, cards: [], score: 1, hero: 'sera' }).mastery; if (m.skin) seen.push(m.skin); }
  assert.ok(n >= 15 && n <= 35, `정예에서 ${n}번 이기면 끝`); assert.deepEqual(seen, M.SKINS.sera.slice(1).map((s) => s.name)); assert.equal(M.mastery(p, 'sera').next, 0);
  assert.equal(M.wear(p, 'sera', 3), true); assert.equal(M.skinOf(p, 'sera'), 3); assert.equal(M.skinOf(M.load(JSON.stringify(p)), 'sera'), 3);
  assert.equal(M.skinOf(M.load({ skins: { sera: 3 } }), 'sera'), 0, '숙련도 없이 저장값만 고쳐도 입지 못한다'); assert.equal(M.skinOf(M.load({ skins: { sera: 99 }, mastery: { sera: 1e9 } }), 'sera'), 0); assert.equal(M.wear(p, 'nobody', 1), false);
});
test('겉모습의 색은 적의 색과 헷갈리지 않는다', () => {
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), far = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
  for (const id in M.SKINS) for (const s of M.SKINS[id].slice(1)) { assert.match(s.color, /^#[0-9a-f]{6}$/); for (const foe of ['#b5403a', '#c0602a', '#d8407c']) assert.ok(far(s.color, foe) > 95, `${id} ${s.name} ${Math.round(far(s.color, foe))}`); }
});

test('처음에는 필요한 메뉴만 보이고, 해 볼수록 늘어나며, 모두 펼칠 수도 있다', () => {
  const ids = ['stages', 'daily', 'free', 'horde', 'heroes', 'lab', 'log', 'feats', 'help'], seen = (p) => ids.filter((id) => M.navOpen(p, id)), p = M.load({}); assert.deepEqual(seen(p), ['free', 'help']); assert.ok(!M.navAll(p));
  p.stats.games = 1; assert.equal(seen(p).length, 6); p.stats.games = 3; assert.ok(M.navAll(p) && seen(p).length === 9); const q = M.load({ flags: { menu: 1 } }); assert.ok(M.navAll(q));
});
