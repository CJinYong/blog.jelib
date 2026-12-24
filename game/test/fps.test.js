// 1인칭 모드 규칙 검증: node --test
const test = require('node:test');
const assert = require('node:assert');
const F = require('../js/fps-sim.js');
const run = (g, sec, input) => { for (let i = 0; i < sec * 60; i++) F.step(g, 1 / 60, input); };
const quiet = () => { const g = F.createGame({ seed: 7 }); g.waveT = 1e9; return g; };
const face = (g, e) => { const p = g.p; p.yaw = Math.atan2(-(e.x - p.x), -(e.z - p.z)); p.pitch = Math.atan2(e.y + e.h * 0.48 - 1.7, Math.hypot(e.x - p.x, e.z - p.z)); };

test('조준해 쏘면 적이 쓰러지고 경험치·광석을 얻는다', () => {
  const g = quiet(), e = F.spawnEnemy(g, 'crawler', 0, -8);
  for (let i = 0; i < 20 && e.hp > 0; i++) { g.p.cool = 0; face(g, e); F.fire(g); }
  assert.ok(e.hp <= 0); assert.equal(g.stats.kills, 1); assert.ok(g.p.xp > 0); assert.ok(g.p.credits > 150);
});

test('탄창이 비면 재장전하고, 잠긴 무기는 고를 수 없다', () => {
  const g = quiet();
  g.p.ammo[0] = 1; F.fire(g);
  assert.ok(g.p.reloadT > 0);
  run(g, 2, {});
  assert.equal(g.p.ammo[0], F.magSize(g, 0));
  assert.equal(F.switchWeapon(g, 2), false);
  g.p.level = 6;
  assert.equal(F.switchWeapon(g, 2), true);
});

test('레벨업하면 카드를 고를 때까지 게임이 멈춘다', () => {
  const g = quiet();
  F.gainXp(g, F.xpNeed(1));
  assert.equal(g.choice.length, 3);
  const t = g.t; run(g, 1, {}); assert.equal(g.t, t);
  assert.equal(F.choose(g, 0), true);
  run(g, 1, {}); assert.ok(g.t > t);
});

test('방어탑은 4웨이브를 막기 전에는 피해를 받지 않고, 부수면 전선이 전진한다', () => {
  const g = quiet();
  g.p.level = 6; F.switchWeapon(g, 2); g.p.z = -30;
  const aim = () => { g.p.cool = 0; g.p.yaw = 0; g.p.pitch = Math.atan2(5 - 1.7, g.p.z - g.tower.z); g.p.ammo[2] = 5; g.p.reloadT = 0; F.fire(g); };
  const hp = g.tower.hp; aim(); assert.equal(g.tower.hp, hp);
  g.wave = 4; g.waveT = 6; run(g, 0.1, {}); assert.equal(g.tower.open, true);
  for (let i = 0; i < 30 && g.stage === 0; i++) { g.choice = null; g.pendingLevels = 0; aim(); }
  assert.equal(g.stage, 1); assert.ok(g.tower.z < -46);
});

test('체력이 다하면 잠시 뒤 재투입, 코어가 부서지면 패배', () => {
  const g = quiet();
  F.hurtPlayer(g, 1e5, 0, -5);
  assert.ok(g.p.dead > 0); run(g, 6, {}); assert.equal(g.p.dead, 0); assert.equal(g.p.hp, g.p.max);
  g.core.hp = 1;
  F.spawnEnemy(g, 'crawler', 0, F.CORE_Z - 3); g.p.x = 14; g.p.z = -40; g.core.cool = 99;
  run(g, 3, {});
  assert.ok(g.over && !g.over.win); assert.ok(F.rating(g).grade);
});

test('자동 조종으로 끝까지 진행된다', () => {
  const g = F.createGame({ seed: 2 });
  while (!g.over && g.t < 1500) { F.step(g, 1 / 30, F.bot(g, 0.6)); g.ev.length = 0; }
  assert.ok(g.over);
});
