// 전선 정비소: 웨이브 사이에 광석을 크게 쓰는 곳
const test = require('node:test');
const assert = require('node:assert');
const F = require('../js/fps-sim.js');
const DT = 1 / 60;
const rest = (map) => { const g = F.createGame({ map: map || 'field', seed: 4 }); g.wave = 6; g.waveT = 1e9; g.core.cool = 1e9; g.nextTask = 1e9; g.sites = map ? g.sites : []; g.p.credits = 1e5; return g; };
const at = (id) => F.DEPOT.findIndex((d) => d.id === id);

test('정비소는 웨이브 사이에만 열리고, 거대 개체가 있으면 닫힌다', () => {
  const g = rest(), i = at('squad'); g.queue = ['crawler']; assert.equal(F.refit(g, i), false); g.queue = []; const b = F.spawnEnemy(g, 'boss', 0, -40); assert.equal(F.refit(g, i), false); assert.equal(g.p.credits, 1e5); b.hp = 0; g.enemies = []; assert.equal(F.refit(g, i), true);
});

test('단계마다 비싸지고 끝 단계가 있으며, 모자라면 살 수 없다', () => {
  for (const [i, d] of F.DEPOT.entries()) { const g = rest(); if (d.id === 'spare') continue; let last = 0, spent = 0; for (let n = 0; n < d.cost.length; n++) { const c = F.depotCost(g, i); assert.ok(c > last, d.id); last = c; g.p.credits = c - 1; assert.equal(F.refit(g, i), false); g.p.credits = c; assert.equal(F.refit(g, i), true); assert.equal(g.p.credits, 0); spent += c; } assert.equal(F.depotCost(g, i), null); g.p.credits = 1e5; assert.equal(F.refit(g, i), false); assert.equal(g.stats.spent, spent); }
  const all = F.DEPOT.reduce((a, d) => a + d.cost.reduce((x, y) => x + y, 0), 0); assert.ok(all > 11000, '한 판의 광석으로 다 살 수 없다: ' + all);
});

test('무기 개조는 지금 든 무기에만 붙는다', () => {
  const hit = (mod) => { const g = rest(); g.p.level = 9; if (mod) assert.ok(F.refit(g, at('mod'))); const e = F.spawnEnemy(g, 'ram', 0, -10); e.hp = e.max = 1e5; g.p.x = 0; g.p.z = 0; g.p.yaw = 0; g.p.pitch = Math.atan2(e.h * 0.3 - 1.7, 10); F.fire(g); const a = 1e5 - e.hp; F.switchWeapon(g, 1); return [a, F.modLevel(g, 0), F.modLevel(g, 1)]; };
  const a = hit(false), b = hit(true); assert.ok(b[0] > a[0] * 1.1); assert.deepEqual(b.slice(1), [1, 0]);
});

test('병사 장비는 서 있는 병사와 새로 올 병사 모두에게, 코어 방벽은 바로 적용된다', () => {
  const g = rest(); F.buy(g, 3); const hp = g.allies[0].max; assert.ok(F.refit(g, at('squad'))); assert.ok(g.allies[0].max > hp && g.allies[0].hp === g.allies[0].max); F.buy(g, 3); assert.ok(g.allies[3].max > hp);
  const e = F.spawnEnemy(g, 'ram', g.allies[0].x, g.allies[0].z - 6); e.hp = e.max = 1e5; e.held = 5; g.allies.length = 1; g.allies[0].cool = 0; g.p.z = -40; F.step(g, DT, {}); assert.ok(1e5 - e.hp > (7 + g.wave) * 1.3);
  const h = rest(); h.core.hp = 700; const m = h.core.max; assert.ok(F.refit(h, at('wall'))); assert.ok(h.core.max > m); assert.ok(h.core.hp > 1000);
});

test('비상 재투입은 하나만 가질 수 있고, 쓰러진 자리에서 곧바로 일어난다', () => {
  const g = rest(), i = at('spare'); assert.ok(F.refit(g, i)); assert.equal(F.refit(g, i), false); g.p.x = 3; g.p.z = -9; F.hurtPlayer(g, 1e5, 0, 0, 'ram'); assert.ok(g.p.dead > 0 && g.p.dead < 2); for (let t = 0; t < 200; t++) F.step(g, DT, {}); assert.equal(g.p.dead, 0); assert.deepEqual([g.p.x, g.p.z], [3, -9]); assert.equal(g.stats.deaths, 1);
  F.hurtPlayer(g, 1e5, 0, 0, 'ram'); assert.ok(g.p.dead > 4, '두 번째는 보통처럼 기다린다'); assert.ok(F.refit(g, i));
});

test('장치 강화는 이 전장의 장치를, 포탑 과급은 포탑을 세게 한다', () => {
  const g = rest('city'); assert.ok(F.refit(g, at('gear'))); assert.equal(g.gearLv, 1);
  const shot = (lv) => { const q = rest(); for (let i = 0; i < lv; i++) assert.ok(F.refit(q, at('tower'))); q.pads[0].lv = 1; const e = F.spawnEnemy(q, 'ram', q.pads[0].x, q.pads[0].z - 5); e.hp = e.max = 1e5; e.held = 9; q.p.z = -40; F.step(q, DT, {}); return 1e5 - e.hp; }; assert.ok(shot(1) > shot(0) * 1.2);
});

test('설명과 이름은 한 문장씩 있고, 자동 조종도 정비소를 쓴다', () => {
  for (const d of F.DEPOT) { assert.ok(d.name.length <= 8); for (let n = 1; n <= d.cost.length; n++) assert.ok(d.say(n).length > 5 && d.say(n).length <= 34, d.say(n)); }
  const g = F.createGame({ seed: 2 }); while (!g.over && g.wave < 13 && g.t < 1500) { F.step(g, 1 / 30, F.bot(g, 0.6)); g.ev.length = 0; } assert.ok(g.stats.spent > 1500, String(g.stats.spent));
});

test('거대 개체의 체력은 전장마다 조금 다르고, 차이는 크지 않다', () => {
  const hp = Object.keys(F.MAPS).map((map) => { const g = F.createGame({ map, seed: 1 }); const e = F.spawnEnemy(g, 'boss', 0, -40); assert.ok(F.MAPS[map].giant >= 0.8 && F.MAPS[map].giant <= 1.2, map); return e.max; }); assert.ok(hp.every((v) => v > 0)); assert.ok(F.MAPS.canyon.giant < F.MAPS.field.giant && F.MAPS.field.giant < F.MAPS.city.giant);
});

test('살 수 있는 강화의 수를 세어 정비소 단추에 알린다', () => {
  const g = rest(); g.p.credits = 499; assert.equal(F.depotReady(g), 0); g.p.credits = 600; assert.equal(F.depotReady(g), 4, '장치·병사·무기·방벽'); g.p.credits = 1e5; assert.equal(F.depotReady(g), F.DEPOT.length);
  assert.ok(F.refit(g, at('spare'))); assert.equal(F.depotReady(g), F.DEPOT.length - 1, '가진 것은 세지 않는다');
});

test('광석을 많이 남기고 지면 결과 화면이 정비소를 권하고, 이기거나 다 썼으면 말하지 않는다', () => {
  const g = rest(); g.p.credits = 4200; assert.match(F.depotAdvice(g, false), /4,200.*정비소/); assert.equal(F.depotAdvice(g, true), ''); g.p.credits = 900; assert.equal(F.depotAdvice(g, false), '');
});
