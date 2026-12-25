const test = require('node:test');
const assert = require('node:assert');
const F = require('../js/fps-sim.js'), M = require('../js/fps-meta.js');

test('성장을 사면 파편이 줄고 다음 판의 시작 상태가 좋아진다', () => {
  const s = M.load(null); s.shards = 500;
  const base = M.start(F, s, { seed: 1 });
  for (const u of M.UPGRADES) assert.ok(M.buy(s, u.id), u.id);
  const g = M.start(F, s, { seed: 1 });
  assert.ok(g.p.max > base.p.max && g.p.maxSh > base.p.maxSh && g.p.credits > base.p.credits && g.core.max > base.core.max);
  assert.equal(g.pads[0].lv, 1); assert.equal(g.rerolls, 1); assert.equal(g.choice.length, 3);
  const spent = 500 - s.shards; assert.equal(M.refund(s), spent); assert.equal(s.shards, 500);
});

test('파편이 모자라거나 최대 단계면 살 수 없다', () => {
  const s = M.load(null); assert.equal(M.buy(s, 'vital'), false); s.shards = 1e5;
  while (M.buy(s, 'pad')); assert.equal(M.level(s, 'pad'), 2); assert.equal(M.cost(s, 'pad'), null);
});

test('오늘의 작전의 이레 기록과 이어진 날 수', () => {
  const s = M.load(null), w = () => M.week(s, '2027-03-02'); assert.deepEqual(w().list.map((x) => x.day), ['2027-02-24', '2027-02-25', '2027-02-26', '2027-02-27', '2027-02-28', '2027-03-01', '2027-03-02']); assert.equal(w().row, 0);
  for (const d of ['2027-02-28', '2027-03-01']) s.daily[d] = { score: 10, win: d > '2027-03' }; assert.equal(w().row, 2, '오늘 아직 싸우지 않아도 어제까지 이어진다'); s.daily['2027-03-02'] = { score: 5, win: false }; assert.equal(w().row, 3); assert.deepEqual(w().list.map((x) => (x.got ? (x.got.win ? 2 : 1) : 0)), [0, 0, 0, 0, 1, 2, 1]);
  delete s.daily['2027-03-01']; assert.equal(w().row, 1);
});

test('오늘의 작전을 서른 날 넘게 이어도 날 수가 멈추지 않는다', () => {
  let s = M.load(null); const key = (i) => M.dayKey(new Date(2027, 0, 1 + i)), fight = (i) => { M.reward(F, s, Object.assign(F.createGame({ seed: 1 }), { daily: { day: key(i) } }), F.rating(F.createGame({ seed: 1 }))); s = M.load(JSON.stringify(s)); };
  for (let i = 0; i < 45; i++) { fight(i); assert.equal(M.week(s, key(i)).row, i + 1); } assert.equal(Object.keys(s.daily).length, 30); assert.equal(M.week(s, key(45)).row, 45, '오늘 싸우기 전'); assert.equal(M.week(s, key(46)).row, 0, '하루 빠뜨리면 끊긴다');
  fight(46); assert.equal(M.week(s, key(46)).row, 1); fight(47); assert.equal(M.week(s, key(47)).row, 2);
  const old = M.load(null); for (let i = 0; i < 30; i++) old.daily[key(i)] = { score: 1, win: false }; s = M.load(JSON.stringify(old)); assert.equal(M.week(s, key(29)).row, 30, '첫날을 적지 않던 때의 저장값'); fight(30); fight(31); assert.equal(M.week(s, key(31)).row, 32);
  assert.equal(M.load({ since: 'x' }).since, ''); s.since = '2027-99-99'; assert.equal(M.week(s, key(31)).row, 30);
});

test('파편으로 여는 겉모습: 한 번만 사고, 돌려받지 않으며, 열어야 쓸 수 있다', () => {
  const O = require('../js/fps-ops.js'), s = M.load(null), priced = Object.entries(O.LOOKS).flatMap(([kind, l]) => l.filter((k) => k.cost).map((k) => ({ kind, k }))); assert.ok(priced.length >= 8); assert.equal(new Set(priced.map((x) => x.k.id)).size, priced.length);
  const { kind, k } = priced[0]; assert.equal(M.unlock(s, k.id), false); s.shards = k.cost + 50; s.look[kind] = k.id; assert.notEqual(O.look(kind, k.id, 48, 16, s.own).id, k.id, '별을 다 모아도 사지 않았으면 닫혀 있다');
  assert.equal(M.unlock(s, k.id), true); assert.equal(s.shards, 50); s.shards = 1e4; assert.equal(M.unlock(s, k.id), false, '두 번 사지 않는다'); assert.equal(M.unlock(s, 'ember'), false); assert.equal(M.unlock(s, 'toString'), false); assert.equal(O.look(kind, k.id, 0, 0, s.own).id, k.id);
  assert.equal(M.refund(s), 0); assert.deepEqual(s.own, [k.id]); assert.deepEqual(M.load(JSON.stringify(s)).own, [k.id]); assert.deepEqual(M.load({ own: [k.id, k.id, 'x', 3, 'ember'] }).own, [k.id]); assert.deepEqual(M.load({ own: 'a' }).own, []);
  for (const x of priced) assert.equal(O.look('title', undefined, 48, 16, priced.map((q) => q.k.id)).id, 'night', '산 칭호가 저절로 앞서지 않는다' + x.k.id); assert.deepEqual(O.opened({ all: 0, moons: 0 }, { all: 48, moons: 16 }).filter((q) => priced.some((x) => x.k.id === q.id)), []);
});

test('오늘의 작전은 같은 날 누구에게나 같고 성장 효과를 받지 않는다', () => {
  const rich = M.load(null); rich.shards = 1e5; for (const u of M.UPGRADES) while (M.buy(rich, u.id));
  const a = M.start(F, rich, { daily: '2026-12-25' }), b = M.start(F, M.load(null), { daily: '2026-12-25' });
  assert.deepEqual(a.p, b.p); assert.deepEqual(a.core, b.core); assert.equal(a.seed, b.seed); assert.equal(a.mapKey, b.mapKey); assert.equal(a.rerolls, 0);
  const days = Array.from({ length: 28 }, (_, i) => M.daily(`2027-01-${String(i + 1).padStart(2, '0')}`, F));
  assert.ok(new Set(days.map((d) => d.map)).size === Object.keys(F.MAPS).length);
  assert.ok(days.every((d) => d.mutators[0] !== d.mutators[1])); assert.ok(new Set(days.map((d) => d.mutators.map((m) => m.id).join())).size > 8);
  assert.equal(F.DIFF.normal.hp, 1); // 조건이 원래 난이도 표를 바꾸지 않는다
});

test('같은 판을 두 번 정산하지 않고, 첫 승리 보상은 하루 한 번이다', () => {
  const s = M.load(null), win = (opt) => { const g = M.start(F, s, opt); g.over = { win: true, time: 1 }; g.stats.kills = 200; return g; };
  const g = win({ seed: 1 }); const first = M.reward(F, s, g).shards; assert.ok(first > 15); assert.equal(M.reward(F, s, g).shards, 0); assert.equal(s.shards, first);
  const d1 = M.reward(F, s, win({ daily: '2026-12-25' })), d2 = M.reward(F, s, win({ daily: '2026-12-25' }));
  assert.equal(d1.lines.length, 3); assert.equal(d2.lines.length, 2);
});

test('깨진 저장값으로도 시작된다', () => {
  for (const bad of ['{x', '[]', 'null', '{"shards":-5,"up":{"vital":99,"없음":3},"daily":{"a":1}}']) { const s = M.load(bad); assert.ok(s.shards === 0); assert.ok(M.level(s, 'vital') <= 5); M.start(F, s, { seed: 1 }); }
});

test('다시 뽑기는 남은 횟수만큼만 되고 다른 카드를 준다', () => {
  const s = M.load(null); s.shards = 1000; M.buy(s, 'reroll'); const g = M.start(F, s, { seed: 3 }); F.gainXp(g, 1000);
  const before = g.choice.slice(); assert.ok(M.reroll(F, g)); assert.ok(g.choice.every((c) => !before.includes(c))); assert.equal(M.reroll(F, g), false);
});

const sum = (r) => r.lines.reduce((a, l) => a + l[1], 0);

test('무한 모드로 이어 가도 첫 승리 보상이 깎이지 않고, 버틴 웨이브만큼 더 받는다', () => {
  const s = M.load(null), g = M.start(F, s, { daily: '2026-12-25' }); g.over = { win: true, time: 900 }; g.wave = 16; g.stats.kills = 300;
  const won = F.rating(g), first = M.reward(F, s, g); assert.equal(sum(first), first.shards); assert.ok(first.lines.some((l) => l[1] === 40));
  F.goEndless(g); assert.equal(M.reward(F, s, g).shards, 0); // 넘어가자마자 나가면 더 받을 것이 없다
  g.wave = 20; g.core.hp = 0; g.over = { win: false, time: 1200 };
  const end = F.rating(g); assert.ok(end.score >= won.score && end.grade === won.grade, `이어 갔다고 점수와 등급이 내려가지 않는다 ${won.score} ${end.score}`);
  const more = M.reward(F, s, g); assert.ok(more.shards >= 8, String(more.shards)); assert.equal(sum(more), more.shards); assert.equal(s.shards, first.shards + more.shards);
  assert.equal(s.daily['2026-12-25'].win, true);
});

test('중간에 나간 판도 싸운 만큼 받고, 이어서 끝내면 나머지만 받는다', () => {
  const s = M.load(null), g = M.start(F, s, { seed: 5 }); assert.equal(M.reward(F, s, g).shards, 0);
  g.stats.kills = 200; g.wave = 8; g.stats.towers = 1; const left = M.reward(F, s, g); assert.ok(left.shards > 5); assert.equal(g.over, null);
  g.stats.kills = 400; g.wave = 16; g.over = { win: true, time: 900 }; const end = M.reward(F, s, g);
  const t = M.load(null), h = M.start(F, t, { seed: 5 }); Object.assign(h, { wave: 16, over: { win: true, time: 900 } }); Object.assign(h.stats, { kills: 400, towers: 1 });
  assert.equal(left.shards + end.shards, M.reward(F, t, h).shards);
});

test('연구소의 모든 단계와 오늘의 작전 조건에 설명이 있다', () => {
  for (const u of M.UPGRADES) for (let n = 1; n <= u.max; n++) assert.match(u.at(n), /\d/);
  for (const m of M.MUTATORS) assert.ok(m.good && m.bad, m.id);
});

test('저장이 어떻게 깨져도 읽는다', () => {
  for (const bad of ['{"daily":{"2026-12-24":null}}', '{"daily":{"2026-12-24":5}}', '{"daily":[1]}', '{"up":null,"ach":{}}', '{"up":{"vital":"x"},"shards":-5}', '[]', '5', '"글"', 'null', '{', '{"shards":1e999}']) {
    const s = M.load(bad); assert.equal(s.shards, 0, bad); assert.doesNotThrow(() => { M.start(F, s, { seed: 1 }); M.buy(s, 'vital'); }, bad);
  }
});

test('함께 붙는 두 조건의 설명이 서로 어긋나지 않는다: 황금 전선과 요새화', () => {
  const money = (...ids) => { const g = F.createGame({ seed: 1 }); for (const id of ids) M.MUTATORS.find((m) => m.id === id).apply(g, F); return g.p.credits; };
  const base = F.createGame({ seed: 1 }).p.credits;
  assert.equal(money('rush'), base + 400); assert.equal(money('fort'), 0);
  assert.equal(money('rush', 'fort'), 400); assert.equal(money('fort', 'rush'), 400);
});
