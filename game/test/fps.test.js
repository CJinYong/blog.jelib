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

test('거대 개체와 싸우는 동안에는 상점이 닫혀 폭격을 사서 연달아 퍼부을 수 없다', () => {
  const g = quiet(); g.wave = 4; g.p.credits = 13000; g.p.ult = 0;
  const e = F.spawnEnemy(g, 'boss', 0, -20); e.held = 1e9;
  assert.equal(F.buy(g, 1), false); assert.equal(F.shopOpen(g), false);
  g.enemies = []; assert.equal(F.buy(g, 1), true, '쓰러뜨린 뒤에는 열린다');
  g.p.ult = 0; assert.equal(F.buy(g, 1), false, '폭격 충전은 웨이브마다 한 번'); assert.equal(g.p.credits, 12800);
  g.wave = 5; assert.equal(F.buy(g, 1), true);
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

test('장막충: 장막 밖에서 쏜 탄은 대부분 막히고, 안으로 들어가 쏘면 그대로 들어간다', () => {
  const g = quiet(), v = F.spawnEnemy(g, 'veil', 0, -20), e = F.spawnEnemy(g, 'ram', 0, -17);
  const shoot = (t, z) => { g.p.z = z; g.p.cool = 0; const hp = t.hp; face(g, t); F.fire(g); return hp - t.hp; };
  const outside = shoot(e, -5), inside = shoot(e, -15);
  assert.ok(outside > 0 && outside < inside * 0.25, `${outside} ${inside}`);
  assert.equal(F.veiled(g, e, { x: 0, z: -5 }), true);
  assert.equal(F.veiled(g, v, { x: 0, z: -5 }), true);
  F.hitEnemy(g, v, 1e6);
  assert.equal(F.veiled(g, e, { x: 0, z: -5 }), false);
});

test('장막충: 장막 안에서 터지는 폭발은 막히지 않고, 병사와 포탑의 사격은 막힌다', () => {
  const g = quiet(); g.core.cool = 99; g.p.z = 4;
  F.spawnEnemy(g, 'veil', 0, -20); const e = F.spawnEnemy(g, 'ram', 0, -19);
  let hp = e.hp; g.strikes.push({ x: 0, z: -19, t: 0.01, radius: 3, dmg: 100 }); run(g, 0.05, {});
  assert.ok(hp - e.hp > 80);
  e.x = 0; e.z = -19; g.pads[0].lv = 1; g.pads[0].x = 0; g.pads[0].z = -4; g.pads[0].cool = 0;
  hp = e.hp; run(g, 0.05, {});
  assert.ok(hp - e.hp > 0 && hp - e.hp < 3, `${hp - e.hp}`);
});

test('장막충은 6번째 웨이브부터 한 마리씩 섞여 나오고 정예가 되지 않으며 플레이어를 쫓지 않는다', () => {
  for (const [wave, count] of [[5, 0], [6, 1], [10, 1], [15, 1]]) {
    const g = quiet(); g.waveT = 0; g.wave = wave - 1; g.stage = 3; F.step(g, 1 / 60, {});
    assert.equal(g.wave, wave);
    assert.equal(g.queue.concat(g.enemies.map((e) => e.type)).filter((t) => t === 'veil').length, count, `wave ${wave}`);
  }
  const g = quiet(); g.wave = 30;
  for (let i = 0; i < 60; i++) assert.equal(F.spawnEnemy(g, 'veil', 0, -40).elite, null);
  g.enemies = []; g.core.cool = 99;
  const v = F.spawnEnemy(g, 'veil', 0, -10); v.lane = 0; g.p.x = 6; g.p.z = -10;
  run(g, 1, {}); assert.ok(v.z > -10 && Math.abs(v.x) < 0.5);
});

const anchorAt = (g, x, z) => { g.p.level = 8; F.switchWeapon(g, 5); g.p.cool = 0; g.p.yaw = Math.atan2(-(x - g.p.x), -(z - g.p.z)); g.p.pitch = Math.atan2(-1.7, Math.hypot(x - g.p.x, z - g.p.z)); return F.fire(g); };

test('특이점 중력닻은 6번 무기이며 8레벨에 열린다', () => {
  const g = quiet();
  assert.equal(F.WEAPONS[5].id, 'anchor');
  g.p.level = 7; assert.equal(F.switchWeapon(g, 5), false);
  g.p.level = 8; assert.equal(F.switchWeapon(g, 5), true);
});

test('중력닻은 적을 한 점으로 끌어모아 붙잡고, 끝날 때 터진다', () => {
  const g = quiet(); g.core.cool = 99; g.allies = [];
  const list = [-4, 4].map((x) => F.spawnEnemy(g, 'crawler', x, -14));
  list.forEach((e) => { e.hp = e.max = 1000; });
  assert.equal(anchorAt(g, 0, -14), true);
  run(g, 1.2, {});
  assert.equal(g.wells.length, 1);
  assert.ok(list.every((e) => Math.hypot(e.x - g.wells[0].x, e.z - g.wells[0].z) < 1.8), list.map((e) => `${e.x.toFixed(1)},${e.z.toFixed(1)}`).join(' '));
  const hp = list.map((e) => e.hp);
  run(g, 2.5, {});
  assert.equal(g.wells.length, 0);
  assert.ok(list.every((e, i) => e.hp < hp[i] - 30));
});

test('중력닻은 돌진을 끊고 비행체를 끌어내리지만, 거대 개체는 꿈쩍하지 않는다', () => {
  const g = quiet(); g.core.cool = 99; g.allies = []; g.p.z = 4;
  const c = F.spawnEnemy(g, 'charger', 0, -10), w = F.spawnEnemy(g, 'wisp', 2, -10), b = F.spawnEnemy(g, 'boss', 6, -10);
  c.rush = 0.9; c.vx = 0; c.vz = 19; w.cool = 99; b.cool = 99; b.stomp = 99; b.sum = 99;
  const bz = b.z, bx = b.x;
  g.wells.push({ x: 0, z: -10, r: 7, t: 2, max: 2, dmg: 0 });
  run(g, 1, {});
  assert.equal(c.rush, 0); assert.ok(Math.abs(c.z + 10) < 2);
  assert.ok(w.y < 1.5, `y ${w.y}`);
  assert.ok(Math.hypot(b.x - bx, b.z - bz) < 3 && b.x > 4);
  run(g, 3, {}); assert.ok(w.y > 2.3);
});

test('중력닻에 붙잡힌 장막충은 장막이 꺼진다', () => {
  const g = quiet(); g.core.cool = 99; g.allies = [];
  const v = F.spawnEnemy(g, 'veil', 0, -20);
  assert.equal(F.veiled(g, v, g.p), true);
  g.wells.push({ x: 1, z: -20, r: 7, t: 2, max: 2, dmg: 0 });
  run(g, 0.2, {}); assert.equal(F.veiled(g, v, g.p), false);
  run(g, 3, {}); assert.equal(F.veiled(g, v, g.p), true);
});

test('웨이브를 붙잡아 두면 세지 않다가 풀면 이어지고, 머리 명중·포탑·보급 횟수를 센다', () => {
  const g = F.createGame({ seed: 7 }); g.hold = true; run(g, 20, {}); assert.equal(g.wave, 0);
  g.hold = false; run(g, 6, {}); assert.equal(g.wave, 1);
  const q = quiet(), e = F.spawnEnemy(q, 'ram', 0, -8); face(q, e); q.p.perks.crit = 99; F.fire(q); assert.equal(q.stats.headHits, 0); // 치명타는 머리 명중이 아니다
  q.p.pitch = Math.atan2(e.h * 0.92 - 1.7, q.p.z - e.z); q.p.cool = 0; F.fire(q); assert.equal(q.stats.headHits, 1);
  q.enemies = []; q.wave = 1; q.p.credits = 999; assert.ok(F.build(q, q.pads[0])); assert.ok(F.buy(q, 3)); assert.equal(q.stats.built, 1); assert.equal(q.stats.bought, 1);
});

test('바위 너머의 적은 끼지 않고 돌아와서 공격한다', () => {
  for (const map of ['canyon', 'city']) for (const r of F.MAPS[map].rocks) for (const type of ['crawler', 'bomber', 'charger', 'spitter']) for (const [ex, ez] of [[-3.5, -3], [-4, 0], [-3.5, 0.4]]) {
    const g = F.createGame({ seed: 7, map }); g.waveT = 1e9; g.tower.z = -134; g.p.max = g.p.hp = 1e9;
    const e = F.spawnEnemy(g, type, r.x + ex, r.z + ez); e.hp = e.max = 1e9; let hurt = false;
    for (let i = 0; i < 60 * 15 && !hurt; i++) { g.p.x = r.x + r.r + 0.9; g.p.z = r.z; F.step(g, 1 / 60, {}); hurt = g.ev.some((v) => v.type === 'hurt'); g.ev.length = 0; }
    assert.ok(hurt, `${map} ${type} (${r.x}, ${r.z}) 에서 멈춤: ${(e.x - r.x).toFixed(1)}, ${(e.z - r.z).toFixed(1)}`);
  }
});

test('치명타는 피해만 두 배다: 약점 처치로 세지 않고 거상의 보호막을 뚫지 못한다', () => {
  const g = quiet(), e = F.spawnEnemy(g, 'ram', 0, -8); e.hp = 1; face(g, e); g.p.perks.crit = 99; F.fire(g); assert.equal(g.stats.kills, 1); assert.equal(g.stats.heads, 0);
  const hit = (crit) => { const q = quiet(), b = F.spawnEnemy(q, 'boss', 0, -12), hp = b.hp; b.shield = 3; face(q, b); q.p.perks.crit = crit; F.fire(q); return hp - b.hp; };
  assert.ok(Math.abs(hit(99) - hit(0) * 2) < 1e-6);
});

test('같은 씨앗이면 어떻게 싸우든 같은 적이 같은 순서로 온다', () => {
  const come = (skill) => {
    const g = F.createGame({ seed: 77 }), seen = [];
    for (let i = 0; i < 60 * 400 && g.wave < 6; i++) {
      const left = g.queue.length, id = g.nextId;
      F.step(g, 1 / 60, F.bot(g, skill)); g.core.hp = g.core.max; g.ev.length = 0;
      const e = g.queue.length < left && g.enemies.find((q) => q.id >= id); if (e) seen.push(`${g.wave} ${e.type} ${e.elite} ${e.lane.toFixed(2)}`);
    }
    return seen;
  };
  const a = come(0.9), b = come(0.2); assert.ok(a.length > 60); assert.deepEqual(a, b);
});

test('돌격충은 코어와 병사에게 다가가서 때린다 (멀리서 피해를 주지 않는다)', () => {
  const g = quiet(); g.p.dead = 1e9; const e = F.spawnEnemy(g, 'charger', 8, -10); e.hp = e.max = 1e9;
  for (let i = 0; i < 60 * 30 && !g.ev.some((v) => v.type === 'coreHit'); i++) { g.ev.length = 0; F.step(g, 1 / 60, {}); g.p.dead = 1e9; }
  assert.ok(g.core.hp < g.core.max); assert.ok(e.z > 6, `코어 앞 ${(F.CORE_Z - e.z).toFixed(1)}m 에서 때림`);
});

test('병사들은 서로 겹쳐 서지 않고, 바위를 돌아간다', () => {
  for (const map of Object.keys(F.MAPS)) {
    const g = F.createGame({ seed: 4, map }); let pairs = 0;
    for (let w = 0; w < 4; w++) { g.queue = []; g.enemies = []; g.waveT = 0; F.step(g, 1 / 60, {}); g.queue = []; for (let i = 0; i < 60 * 14; i++) { g.waveT = 9; F.step(g, 1 / 60, {}); g.enemies = []; for (const a of g.allies) for (const r of g.map.rocks) assert.ok(Math.hypot(a.x - r.x, a.z - r.z) > r.r, '바위 속의 병사'); } }
    assert.equal(g.allies.length, 9); for (const a of g.allies) for (const b of g.allies) if (a.id < b.id && Math.hypot(a.x - b.x, a.z - b.z) < 0.8) pairs++;
    assert.equal(pairs, 0, map);
  }
});

test('궤도 폭격은 스스로를 채우지 않고, 무한 모드에서도 연달아 나가지 않는다', () => {
  const g = quiet(); g.p.ult = 100; g.p.pitch = -0.3; for (let i = 0; i < 8; i++) { const e = F.spawnEnemy(g, 'ram', i - 4, -4); e.hp = e.max = 1e6; e.held = 9; }
  g.core.cool = 99; assert.ok(F.ultimate(g)); run(g, 1.2); assert.ok(g.enemies.some((e) => e.hp < e.max), '맞지 않음'); assert.equal(g.p.ult, 0);
  const gain = (wave) => { const q = quiet(); q.wave = wave; const e = F.spawnEnemy(q, 'ram', 0, -8); F.hitEnemy(q, e, 100, false, false, null, 'gun'); return q.p.ult; };
  assert.ok(Math.abs(gain(16) - gain(1)) < 1e-9); assert.ok(gain(50) < gain(16) / 4);
});

test('무기 칸과 숫자 키는 열리는 레벨 순서이고, 모든 무기가 한 번씩 있다', () => {
  const lv = F.SLOTS.map((i) => F.WEAPONS[i].lv); assert.deepEqual(lv, lv.slice().sort((a, b) => a - b)); assert.deepEqual(F.SLOTS.slice().sort(), F.WEAPONS.map((w, i) => i));
});

test('큰 적의 몸속으로 걸어 들어갈 수 없고, 막혀 서 있으면 밀려난다', () => {
  const near = (e, p) => Math.hypot(e.x - p.x, e.z - p.z);
  for (const [type, variant, mode, map, min] of [['boss', null, null, 'field', 3], ['ram', undefined, null, 'field', 1.8], ['boss', 'ray', 'strand', 'harbor', 3]]) {
    const g = F.createGame({ map, seed: 4 }), p = g.p; g.waveT = 1e9; g.solids = []; p.x = 0; p.z = -30; p.yaw = 0; const e = F.spawnEnemy(g, type, 0, -34); if (variant !== undefined) e.variant = variant;
    const hold = () => { e.x = 0; e.z = -34; e.hp = e.max; e.stomp = e.sum = e.cool = 1e9; p.hp = p.max = 1e6; if (mode) Object.assign(e, { mode, modeT: 1e6, under: false, y: 0, slap: 1e9, brk: 0 }); g.hazards = []; g.shots = []; };
    for (let i = 0; i < 90; i++) { hold(); F.step(g, 1 / 60, { mz: 1, sprint: true }); } assert.ok(near(e, p) > min, `${type} ${near(e, p).toFixed(2)}`);
    p.x = 0.3; p.z = -34; let last = 0; for (let i = 0; i < 40; i++) { const x = p.x, z = p.z; hold(); F.step(g, 1 / 60, {}); last = Math.max(last, Math.hypot(p.x - x, p.z - z)); } assert.ok(near(e, p) > min, type); assert.ok(last < 0.3, '한 번에 튀지 않는다'); e.under = true; p.x = 0.3; p.z = -34;
  }
  const g = F.createGame({ map: 'field', seed: 4 }), p = g.p; g.waveT = 1e9; p.x = 0; p.z = -30; F.spawnEnemy(g, 'crawler', 0.2, -30.2); F.step(g, 1 / 60, {}); assert.ok(Math.hypot(p.x, p.z + 30) < 0.01, '작은 적은 길을 막지 않는다');
});
