// 세 번째 전장(서리 협곡) 검증: node --test
const test = require('node:test');
const assert = require('node:assert');
const S = require('../js/sim.js');
const { MAPS } = require('../js/data.js');
const F = MAPS.frost;
const make = (o) => { const g = S.createGame(Object.assign({ faction: 'iron', enemy: 'crystal', seed: 3, map: 'frost' }, o)); g.sides[1].isAI = false; g.waveT = 1e9; g.bossT = 1e9; g.cardN = 9; g.stormWait = 1e9; return g; };
const run = (g, sec, each) => { for (let i = 0; i < sec * 30; i++) { S.step(g, 1 / 30); if (each) each(); } };
const inRock = (e) => F.rocks.some((L) => Math.hypot((e.x - L.x) / L.rx, (e.y - L.y) / L.ry) < 0.99);
const calm = (g) => { for (const f of g.forts) f.range = 0; };

test('서리 협곡: 양쪽 자리가 공평하고, 건물과 거점은 빙벽 밖이다', () => {
  const g = make(); assert.equal(g.map.id, 'frost'); assert.equal(g.slots.length, 10);
  for (const e of [...g.forts, ...g.slots, ...g.wells, F.pit]) assert.ok(!inRock(e));
  for (const m of Object.values(MAPS)) for (const list of [m.rocks || [], m.wells, m.bushes]) { // 수호자 자리가 위쪽 하나뿐이라, 반 바퀴 돌린 모양이면 한쪽 화로가 수호자에 더 가깝다. 좌우로 똑같아야 한다
    for (const a of list) assert.ok(list.some((b) => Math.abs(3200 - a.x - b.x) < 1 && a.y === b.y), m.id + JSON.stringify(a));
  }
});

test('병사는 빙벽을 뚫지 않고 가운데 길목을 지난다', () => {
  for (const y of [295, 380, 465]) {
    const g = make(); calm(g); g.sides[1].hero.x = 3100; const e = S.spawnUnit(g, 0, g.sides[0].f.units[1], 1100, y); let mid = null;
    run(g, 16, () => { assert.ok(!inRock(e)); if (Math.abs(e.x - 1600) < 20) mid = e.y; });
    assert.ok(mid > 320 && mid < 440, 'y ' + mid); assert.ok(e.x > 1780, 'x ' + e.x);
  }
});

test('지휘관은 빙벽을 돌아 뒷길로도 갈 수 있다', () => {
  const g = make(); calm(g); const h = g.sides[0].hero; g.sides[1].hero.x = 3100; h.x = 1600; h.y = 380;
  S.command(g, 0, { type: 'move', x: 1600, y: 120 }); run(g, 9, () => assert.ok(!inRock(h))); assert.ok(Math.hypot(h.x - 1600, h.y - 120) < 12, `${h.x} ${h.y}`);
  S.command(g, 0, { type: 'move', x: 1600, y: 594 }); run(g, 14, () => assert.ok(!inRock(h))); assert.ok(Math.hypot(h.x - 1600, h.y - 594) < 12, `${h.x} ${h.y}`);
});

test('눈보라: 미리 알리고, 부는 동안 탑과 원거리 병력의 사거리가 줄고 걸음이 느려진다', () => {
  const g = make(); g.stormWait = 7; const seen = []; g.sides[1].hero.x = 3100;
  const tower = g.forts.find((f) => f.team === 0 && f.x > 1000), e = S.spawnUnit(g, 1, { id: 'dummy', hp: 9000, dmg: 0, range: 20, atk: 1, spd: 0, armor: 'light', r: 10, cost: 60 }, tower.x + 225, 380);
  run(g, 5, () => { for (const f of g.fx) if (f.type === 'storm' && !seen.includes(f.phase)) seen.push(f.phase); });
  assert.deepEqual(seen, ['warn']); assert.ok(e.hp + e.sh < e.maxHp + e.maxSh, '맑을 때는 탑에 맞는다');
  run(g, 3); assert.ok(g.stormT > 0); e.hp = e.maxHp; run(g, 3); assert.equal(e.hp, e.maxHp, '눈보라 속에서는 탑이 닿지 않는다');
  const a = S.spawnUnit(g, 0, g.sides[0].f.units[1], 600, 380), x = a.x; run(g, 1); assert.ok(a.x - x < a.spd * 0.9 && a.x - x > a.spd * 0.6);
  run(g, F.storm.dur); assert.ok(g.stormT <= 0); e.hp = e.maxHp; run(g, 2); assert.ok(e.hp < e.maxHp);
});

test('화로: 차지하면 그 곁의 아군은 추위를 타지 않고 회복한다. 수입은 늘지 않는다', () => {
  const g = make(); calm(g); g.sides[1].hero.x = 3100; const w = g.wells[0], s = g.sides[0], base = S.incomeRate(g, s);
  w.owner = 0; w.hold = -1; assert.equal(S.incomeRate(g, s), base);
  g.stormWait = 0; run(g, 0.2); assert.ok(g.stormT > 0);
  const t = g.sides[0].f.units[1], near = S.spawnUnit(g, 0, t, w.x, w.y), out = S.spawnUnit(g, 0, t, 500, 380); near.stunT = out.stunT = 9; near.hp = out.hp = 50; run(g, 3);
  assert.ok(!near.cold && out.cold); assert.ok(near.hp > 52); assert.equal(out.hp, 50);
  const foe = S.spawnUnit(g, 1, g.sides[1].f.units[1], w.x + 20, w.y); foe.stunT = 9; run(g, 0.2); assert.ok(foe.cold, '빼앗지 못한 화로는 적을 데우지 않는다');
});

test('서리 협곡에서도 AI끼리 대전하면 승부가 난다', () => {
  const g = S.createGame({ faction: 'spore', enemy: 'iron', autoplay: true, seed: 5, map: 'frost' }); let storms = 0, was = 0, own = 0;
  while (!g.over && g.t < 1500) { S.step(g, 1 / 20); g.fx.length = 0; if (g.stormT > 0 && !was) storms++; was = g.stormT > 0; if (g.wells.some((w) => w.owner >= 0)) own++; for (const e of g.ents) if (e.armor !== 'building' && e.hp > 0) assert.ok(!inRock(e) || F.rocks.some((L) => Math.hypot((e.x - L.x) / L.rx, (e.y - L.y) / L.ry) > 0.97), e.type || e.kind); }
  assert.ok(g.over); assert.ok(storms >= 2); assert.ok(own > 200, 'AI 가 화로를 차지한다');
});
