const test = require('node:test'), assert = require('node:assert'), C = require('../js/fps-codex.js'), F = require('../js/fps-sim.js'), GOALS = require('../js/fps-goals.js'), EN = require('../js/fps-en.js');

test('도감: 나오는 적과 정예, 거대 개체가 빠짐없이 있고 이름과 글이 있다', () => {
  const ids = C.LIST.map((q) => q.id); assert.equal(new Set(ids).size, ids.length);
  for (const type of Object.keys(F.ENEMIES)) if (type !== 'spike') assert.ok(ids.includes(type), type);
  for (const k of Object.keys(F.ELITES)) assert.ok(ids.includes(k), k);
  for (const k of ['colossus', 'moth', 'ray']) assert.ok(ids.includes(k), k);
  for (const q of C.LIST) { assert.ok(q.elite || F.nameOf({ variant: q.id }) !== F.nameOf({ type: 'crawler' }) || q.id === 'crawler', q.id); assert.equal(q.bars.length, 3); assert.ok(q.bars.every((n) => n >= 1 && n <= 5)); assert.ok(EN[q.text] && EN[q.weak], q.id); }
});

test('도감: 처치한 적을 종류별로 세고, 정예는 두 이름에 센다', () => {
  const g = F.createGame({ seed: 1 }); g.wave = 0; const a = F.spawnEnemy(g, 'ram', 0, -20), b = F.spawnEnemy(g, 'crawler', 0, -20); b.elite = 'swift';
  F.hitEnemy(g, a, 1e6, false, true, null, 'gun'); F.hitEnemy(g, b, 1e6, false, true, null, 'gun'); assert.deepEqual(g.stats.foes, { ram: 1, crawler: 1, swift: 1 });
  g.over = { win: false }; const one = F.record(null, g); assert.deepEqual(one.total.foes, { ram: 1, crawler: 1, swift: 1 }); assert.deepEqual(one.met.sort(), ['crawler', 'ram', 'swift']);
  // 무한 모드로 이어 한 판은 더 잡은 만큼만 더한다
  F.hitEnemy(g, F.spawnEnemy(g, 'ram', 0, -20), 1e6, false, true, null, 'gun'); const two = F.record(one.total, g); assert.equal(two.total.foes.ram, 2); assert.equal(two.total.foes.crawler, 1); assert.deepEqual(two.met, []);
  assert.equal(C.found(two.total), 3);
});

test('도감: 예전 저장과 깨진 저장도 읽는다', () => {
  assert.deepEqual(GOALS.totals({ kills: 5 }).foes, {}); assert.deepEqual(GOALS.totals({ foes: 'x' }).foes, {});
  assert.deepEqual(GOALS.totals({ foes: { ram: 3.7, crawler: -1, veil: NaN, '<b>': 4, wisp: '9' } }).foes, { ram: 3 }); assert.equal(C.found(null), 0);
});

test('도감: 고른 적 하나만 빈 자리에 서고, 오래 두어도 자리를 벗어나거나 규칙이 깨지지 않는다', () => {
  for (const map of Object.keys(F.MAPS)) {
    const s = C.stage(F), g = s.open(map); assert.equal(g.enemies.length, 0); assert.ok(g.map.rocks.every((r) => Math.hypot(r.x - s.spot.x, r.z - s.spot.z) > r.r + 1.4), map);
    for (const q of C.LIST) { s.put(q, false); assert.equal(g.enemies.length, 1); const e = g.enemies[0]; assert.equal(F.nameOf(e), q.elite ? F.nameOf({ type: q.type }) : F.nameOf({ variant: q.id })); for (let i = 0; i < 600; i++) s.step(1 / 30); assert.ok(Number.isFinite(e.x) && Math.hypot(e.x - s.spot.x, e.z - s.spot.z) < 5, q.id); assert.equal(e.hp, e.max); }
  }
});

test('도감: 카메라가 걷는 적을 옆으로 따라가, 좁은 세로 화면에서도 가운데에 둔다', () => {
  const put = (o) => ({ set(x, y, z) { Object.assign(o, { x, y, z }); } }), at = {}, cam = { fov: 75, position: put(at), rotation: put({}), setViewOffset() {}, clearViewOffset() {} };
  const s = C.stage(F); s.open('plain' in F.MAPS ? 'plain' : Object.keys(F.MAPS)[0]);
  for (const q of C.LIST) { s.put(q, false); let far = 0; for (let i = 0; i < 540; i++) { s.step(1 / 30); s.cam(cam, 390, 844, { left: 0, bottom: 0.54 }); if (i > 30) far = Math.max(far, Math.abs(at.x - s.e.x)); } assert.ok(far < q.size * 0.12, q.id + ' ' + far.toFixed(2)); }
});

test('도감: 무기 여섯과 진화 열둘이 빠짐없이 있고 글과 영어가 있다', () => {
  const L = C.arms(F); assert.equal(L.length, F.WEAPONS.length + F.EVOS.length); assert.deepEqual(L.map((q) => q.id).sort(), [...F.WEAPONS.map((w) => w.id), ...F.EVOS.map((e) => e.id)].sort());
  L.forEach((q, i) => { assert.equal(!!q.evo, i % 3 > 0, q.id); assert.ok(q.name && q.text && (q.evo ? q.need : q.tip), q.id); }); for (const a of C.ARMS) assert.ok(EN[a.text] && EN[a.tip], a.id);
  const slug = L.find((q) => q.id === 'shotgun_slug'); assert.equal(slug.spec.dmg, 150); assert.equal(slug.spec.mag, 7); // 진화는 바뀐 수치만 덮는다
});

test('도감: 무기로 쓰러뜨린 수를 센다. 진화는 본래 무기에도 세고, 포탑이 잡은 것은 세지 않는다', () => {
  const g = F.createGame({ seed: 3 }), p = g.p; g.wave = 0; p.level = 20; g.queue.length = 0;
  g.allies.length = 0; g.core.cool = 1e9; const shoot = (id, evo, n) => { g.allies.length = 0; const i = F.WEAPONS.findIndex((w) => w.id === id); if (evo) { p.evo[id] = evo; p.arms[i] = Object.assign({}, F.WEAPONS[i], F.EVOS.find((e) => e.id === evo).set); } p.weapon = i; p.yaw = 0; p.pitch = -0.02;
    for (let k = 0; k < n; k++) { const e = F.spawnEnemy(g, 'crawler', p.x, p.z - 6); e.hp = 1; p.cool = p.reloadT = 0; p.ammo[i] = 9; p.pitch = Math.atan2(e.h * 0.5 - 1.7, 6); F.fire(g); for (let q = 0; q < 240 && e.hp > 0; q++) { p.hp = p.max; F.step(g, 1 / 60, {}); } assert.ok(e.hp <= 0, id); assert.equal(g.tool, null); } };
  shoot('rifle', null, 2); shoot('rocket', null, 1); shoot('anchor', null, 1); shoot('rail', 'rail_fork', 1);
  const a = g.stats.arms; assert.ok(a.rifle >= 2 && a.rocket >= 1 && a.anchor >= 1, JSON.stringify(a)); assert.equal(a.rail, a.rail_fork); const n = JSON.stringify(a);
  F.hitEnemy(g, F.spawnEnemy(g, 'ram', 0, -20), 1e6, false, true, null, 'turret'); assert.equal(JSON.stringify(a), n);
  g.over = { win: false }; const one = F.record(null, g); assert.ok(!one.armed.includes('rifle') && one.armed.includes('rail_fork') && one.armed.includes('rocket')); assert.equal(one.total.arms.rifle, a.rifle);
  const two = F.record(one.total, g); assert.deepEqual(two.armed, []); assert.equal(two.total.arms.rifle, a.rifle); // 두 번 세지 않는다
});

test('도감: 예전 저장에는 무기 기록이 없고, 깨진 이름은 버린다', () => {
  assert.deepEqual(GOALS.totals({ kills: 5 }).arms, {}); assert.deepEqual(GOALS.totals({ arms: { rifle: 3.9, rifle_twin: 2, 'a<b': 4, rail: -1, arc: '7' } }).arms, { rifle: 3, rifle_twin: 2 });
  const L = C.arms(F); assert.equal(L.filter((q) => C.owned(GOALS.totals(null), q)).map((q) => q.id).join(), 'rifle');
});

test('도감: 고른 무기를 띄우면 적은 치우고, 끌면 돈다', () => {
  const s = C.stage(F), g = s.open(Object.keys(F.MAPS)[0]); s.put(C.LIST[0], false); for (const q of C.arms(F)) { s.put(q, false); assert.equal(g.enemies.length, 0); const from = s.turn; s.drag = 0.5; for (let i = 0; i < 60; i++) s.step(1 / 60); assert.ok(s.turn > from + 0.5); assert.ok(s.gun().every(Number.isFinite)); }
  s.put(C.LIST[0], false); assert.equal(g.enemies.length, 1);
});
