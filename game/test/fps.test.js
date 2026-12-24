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

test('보스의 강타는 원 안에 있으면 맞고 벗어나면 피한다', () => {
  const g = quiet();
  g.hazards.push({ x: g.p.x, z: g.p.z, r: 4, t: 0.5, max: 0.5, dmg: 40 });
  run(g, 1, {}); assert.ok(g.p.sh < g.p.maxSh);
  g.p.sh = g.p.maxSh;
  g.hazards.push({ x: g.p.x + 9, z: g.p.z, r: 4, t: 0.5, max: 0.5, dmg: 40 });
  run(g, 1, {}); assert.equal(g.p.sh, g.p.maxSh);
});

test('돌진수는 예비 동작 뒤에 직선으로 달려든다', () => {
  const g = quiet(); g.core.cool = 99;
  const e = F.spawnEnemy(g, 'charger', 0, -6); e.cool = 0;
  run(g, 0.2, {}); assert.ok(e.wind > 0); const z = e.z;
  run(g, 0.4, {}); assert.equal(e.z, z);
  run(g, 1.2, {}); assert.ok(e.z > z + 6); assert.ok(g.p.sh < g.p.maxSh);
});

test('승리하면 무한 모드로 이어 할 수 있고 웨이브가 16을 넘긴다', () => {
  const g = F.createGame({ seed: 4 });
  assert.equal(F.goEndless(g), false);
  g.stage = 3; g.wave = 16; g.over = { win: true };
  assert.equal(F.goEndless(g), true);
  run(g, 8, {}); assert.equal(g.wave, 17); assert.equal(g.over, null);
});

test('보스는 체력이 절반 아래면 광폭화해 사방으로 탄막을 뿌린다', () => {
  const g = quiet(), b = F.spawnEnemy(g, 'boss', 0, -40); g.core.cool = 99; b.stomp = 99; b.sum = 99; b.cool = 99;
  run(g, 2, {}); assert.equal(g.shots.length, 0);
  b.hp = b.max * 0.4; run(g, 1.6, {});
  assert.ok(b.enraged); assert.ok(g.shots.length >= 12);
});

test('연속 처치 10회면 과부하, 3초가 지나면 콤보가 끊긴다', () => {
  const g = quiet(); g.core.cool = 99;
  for (let i = 0; i < 10; i++) F.hitEnemy(g, F.spawnEnemy(g, 'crawler', 0, -30), 1e5);
  assert.equal(g.combo, 10); assert.ok(g.over_ > 0);
  g.choice = null; g.pendingLevels = 0;
  run(g, 4, {}); assert.equal(g.combo, 0); assert.equal(g.bestCombo, 10);
});

test('보급품을 주우면 체력이 회복된다', () => {
  const g = quiet(); g.p.hp = 40; g.p.hitT = 0;
  g.pickups.push({ x: g.p.x + 3, z: g.p.z, t: 10, kind: 'heal' });
  run(g, 1, {}); assert.ok(g.p.hp >= 70); assert.equal(g.pickups.length, 0);
});

test('상점은 웨이브 사이에만 열리고 광석을 쓴다', () => {
  const g = quiet(); g.p.hp = 30; g.p.credits = 500;
  assert.equal(F.buy(g, 0), false);
  g.wave = 1; assert.equal(F.buy(g, 0), true); assert.equal(g.p.hp, g.p.max); assert.equal(g.p.credits, 420);
  assert.equal(F.buy(g, 0), false);
  g.queue = ['crawler']; assert.equal(F.buy(g, 3), false);
});

test('전선 가장자리에서 쏜 원거리 공격도 코어에 피해를 준다', () => {
  const g = quiet(); g.p.z = -40; g.p.x = -14; g.core.cool = 99;
  const e = F.spawnEnemy(g, 'spitter', 8.5, -1); e.lane = 8.5; e.cool = 0;
  run(g, 3, {}); assert.ok(g.core.hp < g.core.max);
});

test('적의 탄환은 아군 병사에게도 피해를 준다', () => {
  const g = quiet(); g.p.z = -40; g.core.cool = 99;
  g.allies.push({ id: 999, x: 0, z: -6, hp: 100, max: 100, cool: 99, dir: 0 });
  const e = F.spawnEnemy(g, 'spitter', 0, -17); e.lane = 0; e.cool = 0;
  run(g, 1.5, {}); assert.ok(g.allies[0].hp < 100);
});

test('승리한 순간 뒤에는 코어가 피해를 받아 패배로 뒤집히지 않는다', () => {
  const g = quiet(); g.core.hp = 1; g.over = { win: true };
  F.hurtCore(g, 50); assert.equal(g.over.win, true);
});

test('연쇄 전격포는 주변 적에게 옮겨 붙는다', () => {
  const g = quiet(); g.p.level = 12; assert.equal(F.switchWeapon(g, 4), true); g.p.cool = 0;
  const list = [0, 3, -3].map((x) => F.spawnEnemy(g, 'ram', x, -8));
  face(g, list[0]); F.fire(g);
  assert.ok(list.every((e) => e.hp < e.max));
});

test('정예는 더 단단하고 처치 보상이 크다', () => {
  const g = quiet(), a = F.spawnEnemy(g, 'crawler', 0, -20), b = F.spawnEnemy(g, 'crawler', 4, -20);
  F.makeElite(g, b, 'armored'); assert.ok(b.max > a.max * 2);
  const c0 = g.p.credits; F.hitEnemy(g, a, 1e6); const normal = g.p.credits - c0;
  F.hitEnemy(g, b, 1e6); assert.ok(g.p.credits - c0 - normal >= normal * 2.5); assert.equal(g.stats.elites, 1);
});

test('용암 협곡: 바위는 사격을 막고 용암은 플레이어를 태운다', () => {
  const g = F.createGame({ seed: 7, map: 'canyon' }); g.waveT = 1e9; g.core.cool = 99;
  g.p.x = -6; g.p.z = -4; const e = F.spawnEnemy(g, 'ram', -6, -22);
  face(g, e); F.fire(g); assert.equal(e.hp, e.max);
  g.enemies = []; g.p.x = 7; g.p.z = -10; const sh = g.p.sh; run(g, 1, {}); assert.ok(g.p.sh < sh);
  g.p.x = -6; g.p.z = -12; run(g, 0.1, {}); assert.ok(Math.hypot(g.p.x + 6, g.p.z + 12) >= 2.2);
});

test('용암 협곡도 자동 조종으로 끝까지 진행된다', () => {
  const g = F.createGame({ seed: 2, map: 'canyon', difficulty: 'easy' });
  while (!g.over && g.t < 1800) { F.step(g, 1 / 30, F.bot(g, 0.7)); g.ev.length = 0; }
  assert.ok(g.over && g.over.win, `wave ${g.wave} stage ${g.stage}`);
});

test('업적과 누적 기록은 무한 모드로 이어 해도 두 번 세지 않는다', () => {
  const g = quiet(); g.stats.kills = 100; g.over = { win: true };
  let r = F.record(null, g);
  assert.equal(r.total.games, 1); assert.equal(r.total.kills, 100); assert.ok(r.fresh.some((a) => a.id === 'win'));
  F.goEndless(g); g.stats.kills = 130; g.over = { win: false };
  r = F.record(r.total, g);
  assert.equal(r.total.games, 1); assert.equal(r.total.kills, 130); assert.ok(!r.fresh.some((a) => a.id === 'win'));
});

test('돌진수는 돌진 중에도 바위를 뚫지 못한다', () => {
  const g = F.createGame({ seed: 7, map: 'canyon' }); g.waveT = 1e9; g.core.cool = 99; g.allies = [];
  g.p.x = -6; g.p.z = -4;
  const e = F.spawnEnemy(g, 'charger', -6, -16); e.lane = -6; e.cool = 0; e.rush = 0.95; e.vx = 0; e.vz = 19;
  for (let i = 0; i < 40; i++) { F.step(g, 1 / 30, {}); assert.ok(Math.hypot(e.x + 6, e.z + 12) >= 1.8, `rock z=${e.z}`); }
});

test('바위 위에서 떨어진 아이템도 주울 수 있다', () => {
  const g = F.createGame({ seed: 7, map: 'canyon' }); g.waveT = 1e9; g.core.cool = 99;
  const e = F.spawnEnemy(g, 'wisp', -6, -12); e.elite = 'swift';
  F.hitEnemy(g, e, 1e6);
  g.p.x = -6; g.p.z = -8; g.p.hp = 10;
  for (let i = 0; i < 150; i++) F.step(g, 1 / 30, { mz: g.pickups.length ? 1 : 0 });
  assert.equal(g.pickups.length, 0); assert.ok(g.p.hp >= 40, `hp ${g.p.hp}`);
});

test('네온 도심도 자동 조종으로 끝까지 진행되고 업적이 열린다', () => {
  const g = F.createGame({ seed: 3, map: 'city', difficulty: 'easy' });
  while (!g.over && g.t < 1800) { F.step(g, 1 / 30, F.bot(g, 0.7)); g.ev.length = 0; }
  assert.ok(g.over && g.over.win, `wave ${g.wave} stage ${g.stage}`);
  assert.ok(F.record(null, g).fresh.some((a) => a.id === 'city'));
});

test('8번째 웨이브의 거대 개체는 수정 거상: 직선 광선은 점프로 못 피하고 옆으로 피한다', () => {
  const g = quiet(); g.wave = 8; g.core.cool = 99; g.allies = [];
  const e = F.spawnEnemy(g, 'boss', 0, -30); assert.equal(e.variant, 'colossus');
  g.p.x = 0; g.p.z = -5; e.stomp = 0; run(g, 0.1, {});
  const h = g.hazards.find((q) => q.line); assert.ok(h);
  const hp = g.p.hp + g.p.sh; g.p.y = 2; g.p.vy = 0; h.t = 0.01; run(g, 0.05, {});
  assert.ok(g.p.hp + g.p.sh < hp);
  e.stomp = 0; run(g, 0.1, {}); g.p.x = 8; const hp2 = g.p.hp + g.p.sh; run(g, 1.5, {});
  assert.ok(g.p.hp + g.p.sh >= hp2);
});

test('수정 거상의 보호막은 몸통 피해를 크게 줄이지만 약점은 통한다', () => {
  const g = quiet(); g.wave = 8;
  const e = F.spawnEnemy(g, 'boss', 0, -30); e.shield = 3;
  let hp = e.hp; F.hitEnemy(g, e, 100, false); assert.ok(hp - e.hp <= 25);
  hp = e.hp; F.hitEnemy(g, e, 100, true); assert.equal(hp - e.hp, 100);
  g.wave = 4; assert.equal(F.spawnEnemy(g, 'boss', 0, -30).variant, null);
});
