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
