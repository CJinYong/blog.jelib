// 규칙 검증: node --test
const test = require('node:test');
const assert = require('node:assert');
const S = require('../js/sim.js');
const make = (o) => { const g = S.createGame(Object.assign({ faction: 'iron', enemy: 'spore', seed: 3 }, o)); g.sides[1].isAI = false; return g; };
const run = (g, sec) => { for (let i = 0; i < sec * 30; i++) S.step(g, 1 / 30); };
const core = (g, t) => g.ents.find((e) => e.kind === 'core' && e.team === t);

test('바깥 탑 → 안쪽 탑 → 본진 순서로만 피해를 받는다', () => {
  const g = make(), hero = g.sides[0].hero;
  const [c, inner, outer] = g.forts.filter((f) => f.team === 1);
  S.damage(g, hero, c, 100); S.damage(g, hero, inner, 100);
  assert.equal(c.hp, c.maxHp); assert.equal(inner.hp, inner.maxHp);
  S.damage(g, hero, outer, 1e6); S.damage(g, hero, inner, 1e6); S.damage(g, hero, c, 1e6);
  assert.equal(g.over.winner, 0);
});

test('광석이 모자라면 생산·건설이 거절되고 남의 자리에는 못 짓는다', () => {
  const g = make();
  g.sides[0].gold = 0;
  assert.equal(S.command(g, 0, { type: 'unit', i: 0 }), false);
  assert.equal(S.command(g, 0, { type: 'build', slot: 0, i: 0 }), false);
  g.sides[0].gold = 1000;
  assert.equal(S.command(g, 0, { type: 'build', slot: g.slots.find((s) => s.team === 1).id, i: 0 }), false);
  assert.equal(S.command(g, 0, { type: 'build', slot: 0, i: 0 }), true);
  assert.equal(S.command(g, 0, { type: 'build', slot: 0, i: 0 }), false);
});

test('지휘관이 막타를 치면 광석을 4배로 받는다', () => {
  const g = make();
  const a = S.spawnUnit(g, 1, g.sides[1].f.units[0], 1000, 380), b = S.spawnUnit(g, 1, g.sides[1].f.units[0], 1000, 380);
  const before = g.sides[0].gold;
  S.damage(g, { team: 0, kind: 'unit' }, a, 1e5);
  const byUnit = g.sides[0].gold - before;
  S.damage(g, g.sides[0].hero, b, 1e5);
  assert.ok(g.sides[0].gold - before - byUnit >= byUnit * 3.5);
});

test('궁극기는 4레벨부터, 사용 후에는 재사용 대기', () => {
  const g = make(), h = g.sides[0].hero;
  assert.equal(S.command(g, 0, { type: 'skill', i: 3 }), false);
  h.level = 4;
  assert.equal(S.command(g, 0, { type: 'skill', i: 3 }), true);
  assert.equal(S.command(g, 0, { type: 'skill', i: 3 }), false);
});

test('수풀 속 적은 가까이 가기 전에는 보이지 않는다', () => {
  const g = make(), e = S.spawnUnit(g, 1, g.sides[1].f.units[0], g.map.bushes[0].x, g.map.bushes[0].y);
  assert.equal(S.visibleTo(g, 0, e), false);
  g.sides[0].hero.x = e.x + 50; g.sides[0].hero.y = e.y;
  assert.equal(S.visibleTo(g, 0, e), true);
});

test('귀환하면 본진으로, 쓰러지면 잠시 뒤 부활', () => {
  const g = make(), h = g.sides[0].hero;
  h.x = 1200; S.command(g, 0, { type: 'recall' }); run(g, 4.2);
  assert.ok(h.x < 400);
  S.damage(g, g.sides[1].hero, h, 1e6);
  assert.ok(h.dead > 0); run(g, 12);
  assert.equal(h.dead, 0); assert.ok(h.hp > 0);
});

test('AI끼리 대전하면 승부가 난다', () => {
  const g = S.createGame({ faction: 'iron', enemy: 'crystal', autoplay: true, difficulty: 'hard', seed: 5 });
  while (!g.over && g.t < 1500) { S.step(g, 1 / 20); g.fx.length = 0; }
  assert.ok(g.over); assert.ok(core(g, g.over.winner) && S.rating(g).grade);
});

test('공격·사망 효과는 누가 누구에게 했는지 알려 준다', () => {
  const g = make(), a = S.spawnUnit(g, 0, g.sides[0].f.units[0], 1500, 380), b = S.spawnUnit(g, 1, g.sides[1].f.units[1], 1600, 380);
  g.fx.length = 0; S.step(g, 1 / 30);
  const shot = g.fx.find((f) => f.type === 'shot' && f.id === a.id);
  assert.ok(shot); assert.equal(shot.tid, b.id);
  S.damage(g, a, b, 1e6);
  assert.ok(g.fx.some((f) => f.type === 'die' && f.id === b.id));
});

test('광역 기술 예고는 전체 시간을 함께 알려 준다', () => {
  const g = make({ faction: 'spore' });
  S.command(g, 0, { type: 'skill', i: 0, x: 500, y: 380 });
  assert.equal(g.pending[0].t0, g.pending[0].t); assert.ok(g.pending[0].t0 > 0);
});

test('초반에는 탑과 본진이 피해를 덜 받고, 5분이 지나면 온전히 받는다', () => {
  const hit = (t) => { const g = make(); g.t = t; const f = g.forts.find((x) => x.team === 1 && x.tier === 1), was = f.hp + f.sh; S.damage(g, g.sides[0].hero, f, 100); return was - f.hp - f.sh; };
  assert.ok(hit(0) < 70); assert.ok(hit(150) > hit(0)); assert.ok(Math.abs(hit(301) - 100) < 0.01);
});

test('일찍 얻은 거상은 약하고 나중에 얻은 거상은 강하다', () => {
  const titan = (t) => { const g = make(); g.t = t; const b = S.spawnColossus(g, 0); return b; };
  assert.ok(titan(120).hp < titan(600).hp * 0.6); assert.ok(titan(120).dmg < titan(600).dmg);
});

test('12분부터 모든 건물이 무너져 내리지만 본진은 공격을 받아야만 부서진다', () => {
  const g = make(); g.sides[0].gold = 1000; S.command(g, 0, { type: 'build', slot: 0, i: 0 }); const turret = g.slots[0].ent; g.cardN = 9; g.t = S.COLLAPSE_T;
  run(g, 5); assert.ok(turret.hp < turret.maxHp); assert.equal(S.command(g, 0, { type: 'build', slot: 1, i: 0 }), false);
  g.waveT = 1e9; g.bossT = 1e9; g.t = S.COLLAPSE_T + 250; run(g, 60);
  assert.equal(g.slots[0].ent, null); assert.equal(g.over, null); assert.ok(core(g, 0).hp >= 1);
});

test('붕괴가 시작되면 건물이 쏘지 않고, 18분에는 부순 탑과 처치 수로 판정한다', () => {
  const g = make(); g.cardN = 9; g.waveT = 1e9; g.bossT = 1e9; g.t = S.COLLAPSE_T + 1;
  const e = S.spawnUnit(g, 1, g.sides[1].f.units[2], 700, 380); e.stunT = 9; run(g, 3); assert.ok(e.hp >= e.maxHp * 0.99);
  g.sides[1].stats.towers = 1; g.sides[0].stats.kills = 50; g.t = S.END_T - 0.1; run(g, 1);
  assert.equal(g.over.winner, 1); assert.equal(g.over.judged, true);
  const h = make(); h.sides[0].stats.kills = 5; h.cardN = 9; h.t = S.END_T - 0.1; run(h, 1); assert.equal(h.over.winner, 0);
});

test('같은 편 병사는 모델이 겹치지 않을 만큼 벌어지고, 서로 밀며 떨지 않는다', () => {
  const g = S.createGame({ faction: 'iron', enemy: 'spore', seed: 2 }); g.sides[1].isAI = false; g.waveT = 1e9; g.cardN = 9; g.sides[0].hero.x = 200; g.sides[1].hero.x = 3100; for (const f of g.forts) f.range = 0;
  const wall = S.spawnUnit(g, 1, { id: 'dummy', hp: 1e6, dmg: 0, range: 10, atk: 1, spd: 0, armor: 'light', r: 14, cost: 60 }, 1700, 380), u = Array.from({ length: 5 }, (_, i) => S.spawnUnit(g, 0, g.sides[0].f.units[0], 1500, 372 + i * 4));
  for (let i = 0; i < 30 * 8; i++) S.step(g, 1 / 30); assert.ok(wall.hitT < 2, '사격 중');
  let near = 1e9; for (const a of u) for (const b of u) if (a !== b) near = Math.min(near, Math.hypot(a.x - b.x, a.y - b.y) / (a.r + b.r)); assert.ok(near > 1.15, '간격 ' + near.toFixed(2));
  const at = u.map((a) => [a.x, a.y]); for (let i = 0; i < 30; i++) S.step(g, 1 / 30); u.forEach((a, i) => assert.ok(Math.hypot(a.x - at[i][0], a.y - at[i][1]) < 5, '제자리에서 쏜다'));
});
test('개체는 모두 같은 칸을 갖고, 규칙은 기기마다 끝자리가 다른 수식을 그대로 쓰지 않는다', () => {
  // 모양이 여럿이면 전투 계산이 몇 배 느려지고, 끝자리가 다르면 다른 기기에서 다시 보기와 도전장이 어긋난다
  for (const map of ['plain', 'rift', 'frost', 'orbit']) { const g = S.createGame({ faction: 'iron', enemy: 'spore', autoplay: true, seed: 11, map }), shapes = new Set(); for (let i = 0; i < 30 * 420 && !g.over; i++) { S.step(g, 1 / 30); g.fx.length = 0; if (i % 60 === 0) for (const e of g.ents) shapes.add(Object.keys(e).join()); } assert.equal(shapes.size, 1, [...shapes].map((s) => s.split(',').slice(-6).join()).join(' | ')); }
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../js/sim.js'), 'utf8'); assert.ok(!src.includes('Math.hypot(')); for (const m of src.matchAll(/Math\.(sin|cos|tan|pow|exp|log|atan2?)\(/g)) assert.match(src.slice(m.index - 45, m.index), /even\([^;,]*$|even\(Math\.pow\([^;]*$/, src.slice(m.index - 45, m.index + 20)); assert.ok(!/[^*]\*\*[^*]/.test(src.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '')));
});
