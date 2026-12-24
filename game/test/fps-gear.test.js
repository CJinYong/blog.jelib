// 전장마다 하나씩 있는 장치: 평원의 자동 포대, 협곡의 용암 분출구, 도심의 변압기
const test = require('node:test');
const assert = require('node:assert');
const F = require('../js/fps-sim.js');
const GEAR = require('../js/fps-gear.js');
const DT = 1 / 60;
const arena = (map) => { const g = F.createGame({ map, seed: 3 }); g.wave = 5; g.waveT = 1e9; g.core.cool = 1e9; g.nextTask = 1e9; g.p.x = 0; g.p.z = 8; return g; };
const run = (g, sec, input, each) => { for (let i = 0; i < Math.round(sec / DT); i++) { g.waveT = 1e9; g.wave = 5; F.step(g, DT, typeof input === 'function' ? input() : input || {}); if (each && each() === false) return true; g.ev.length = 0; g.choice = null; } return false; };
const stand = (g, type, x, z) => { const e = F.spawnEnemy(g, type, x, z); e.hp = e.max = 1e5; e.lane = x; return e; };
const pin = (e, x, z) => { e.x = x; e.z = z; };

test('전장마다 장치가 하나씩 다르고, 바위와 겹치지 않으며, 모든 구역에 있다', () => {
  assert.deepEqual(['field', 'canyon', 'city'].map((m) => arena(m).sites[0].kind), ['battery', 'vent', 'coil']);
  for (const m of ['field', 'canyon', 'city']) { const g = arena(m); for (const s of g.sites) { for (const r of g.map.rocks) assert.ok(Math.hypot(s.x - r.x, s.z - r.z) > r.r + 1.5, m + s.z); assert.ok(Math.abs(s.x) < 13); }
    let front = 12; for (const st of F.STAGES) { assert.ok(g.sites.some((s) => s.z < front && s.z > st.towerZ), m + ' ' + st.towerZ); front = st.towerZ; } }
});

test('평원: 곁에 서면 포대가 고쳐지고, 탄이 떨어질 때까지 적을 쏜다', () => {
  const g = arena('field'), s = g.sites[0]; g.p.x = s.x + 2; g.p.z = s.z; run(g, 1.5); assert.equal(s.own, 0); assert.ok(s.fix > 0.3); run(g, 2); assert.equal(s.own, 1); assert.ok(s.ammo > 0);
  const e = stand(g, 'ram', s.x, s.z - 14); run(g, 6, {}, () => pin(e, s.x, s.z - 14)); assert.ok(e.hp < 1e5 - 100); const n = s.ammo; assert.ok(n < s.full);
  run(g, 60, {}, () => { pin(e, s.x, s.z - 14); g.p.hp = g.p.max; g.p.x = 0; g.p.z = 8; if (s.own !== 1) return false; }); assert.equal(s.own, 0); assert.ok(s.rest > 0, '탄이 떨어지면 식을 때까지 고칠 수 없다');
  g.p.x = s.x + 2; g.p.z = s.z; g.enemies = []; run(g, 1); assert.equal(s.fix, 0);
});

test('평원: 병사도 포대를 고치고, 적이 차지하면 예고한 포격으로 모두를 노린다', () => {
  const g = arena('field'), s = g.sites[0]; g.allies = [0, 1, 2].map((i) => ({ id: 900 + i, post: i, x: s.x + 1, z: s.z + i, hp: 1e5, max: 1e5, cool: 1e9, dir: 0 })); run(g, 12, {}, () => { for (const a of g.allies) { a.x = s.x + 1; a.z = s.z; } if (s.own) return false; }); assert.equal(s.own, 1);
  g.allies = []; const mob = [0, 1, 2].map((i) => stand(g, 'crawler', s.x, s.z + i)); run(g, 25, {}, () => { mob.forEach((e, i) => pin(e, s.x + i - 1, s.z + 1)); g.p.hp = g.p.max; if (s.own === -1) return false; }); assert.equal(s.own, -1);
  let shell = null, near = null; run(g, 8, {}, () => { mob.forEach((e, i) => pin(e, s.x + i - 1, s.z + 1)); shell = shell || g.hazards.find((h) => h.kind === 'shell'); if (shell) return false; }); assert.ok(shell && shell.max >= 1.2, '예고');
  near = stand(g, 'ram', shell.x, shell.z); near.cool = 1e9; const hp = near.hp; run(g, shell.t + 0.05, {}, () => { pin(near, shell.x, shell.z); }); assert.ok(near.hp < hp, '포격은 적도 다치게 한다'); assert.ok(g.stats.hpLost > 0 || g.p.sh < g.p.maxSh);
});

test('협곡: 분출구는 정해진 때마다 예고하고 솟아, 적과 나와 병사를 똑같이 태운다', () => {
  const g = arena('canyon'), s = g.sites[0], seen = []; const e = stand(g, 'ram', s.x, s.z), a = { id: 77, post: 0, x: s.x + 1, z: s.z, hp: 1e4, max: 1e4, cool: 1e9, dir: 0 }; g.allies = [a];
  let warnAt = 0, hotAt = 0; run(g, 30, {}, () => { pin(e, s.x, s.z); a.x = s.x + 1; a.z = s.z; if (seen[seen.length - 1] !== s.state) { seen.push(s.state); if (s.state === 'warn' && !warnAt) warnAt = g.t; if (s.state === 'hot' && !hotAt) hotAt = g.t; } });
  assert.deepEqual(seen.slice(0, 4), ['idle', 'warn', 'hot', 'idle']); assert.ok(hotAt - warnAt >= 1.5); assert.ok(e.hp < 1e5 - 60); assert.ok(a.hp < 1e4);
  const h = arena('canyon'), v = h.sites[0]; h.p.x = v.x; h.p.z = v.z; const why = new Set(); run(h, 14, {}, () => { h.p.x = v.x; h.p.z = v.z; h.p.hp = h.p.max; for (const q of h.ev) if (q.type === 'hurt') why.add(q.why); }); assert.ok(why.has('vent'));
});

test('협곡: 폭발이 닿으면 분출구가 일찍 솟는다', () => {
  const g = arena('canyon'), s = g.sites[1]; run(g, 0.1); s.state = 'idle'; s.t = 8; g.shots.push({ kind: 'nade', x: s.x, y: 0.5, z: s.z, vx: 0, vy: -1, vz: 0, life: 1, dmg: 10, radius: 5, grav: 0 }); run(g, 0.7); assert.equal(s.state, 'warn'); assert.ok(s.t >= 0.5); run(g, 1.2); assert.equal(s.state, 'hot');
});

test('도심: 변압기를 쏘면 예고한 뒤 방전해 둘레와 물웅덩이의 적을 마비시키고, 다시 차오를 때까지 쉰다', () => {
  const g = arena('city'), s = g.sites.find((q) => q.pool), e = stand(g, 'ram', s.pool.x, s.pool.z); g.p.x = s.x; g.p.z = s.z + 16; g.p.yaw = 0; g.p.pitch = Math.atan2(s.y - 1.7, 16); e.cool = 1e9;
  assert.equal(s.state, 'ready'); F.fire(g); assert.equal(s.state, 'warn'); assert.ok(s.t >= 0.8); const hp = e.hp; run(g, s.t + 0.05, {}, () => pin(e, s.pool.x, s.pool.z)); assert.equal(s.state, 'rest'); assert.ok(e.hp < hp); assert.ok(e.held > 0.5);
  F.fire(g); assert.equal(s.state, 'rest'); g.enemies = []; run(g, 25); assert.equal(s.state, 'ready');
});

test('도심: 적의 탄과 폭발도 변압기를 터뜨리고, 곁에 있으면 나도 감전된다', () => {
  const g = arena('city'), s = g.sites[0]; g.p.x = s.x + 2; g.p.z = s.z; g.shots.push({ kind: 'enemy', x: s.x, y: s.y, z: s.z - 1.5, vx: 0, vy: 0, vz: 10, life: 1, dmg: 1, grav: 0 }); let why = null; run(g, 1.6, {}, () => { for (const q of g.ev) if (q.type === 'hurt') why = q.why; }); assert.equal(why, 'coil');
  const h = arena('city'), t = h.sites[1]; h.shots.push({ kind: 'nade', x: t.x + 2, y: 0.4, z: t.z, vx: 0, vy: -1, vz: 0, life: 1, dmg: 10, radius: 5, grav: 0 }); run(h, 0.6); assert.equal(t.state, 'warn');
});

test('도심: 나방이 앉은 등불 곁의 변압기를 터뜨리면 날개가 억지로 펴진다', () => {
  const g = arena('city'), s = g.sites[0]; g.wave = 4; const e = F.spawnEnemy(g, 'boss', 0, -40); run(g, 0.1); Object.assign(e, { mode: 'sit', modeT: 9, modeD: 9, x: s.x + 5, y: 4, z: s.z }); GEAR.shock(g, s); run(g, 1.2); assert.equal(e.mode, 'drink');
});

test('장치로 쓰러뜨린 적을 센다', () => {
  const g = arena('city'), s = g.sites[0]; const e = F.spawnEnemy(g, 'crawler', s.x, s.z - 1); e.hp = 1; GEAR.shock(g, s); run(g, 1.2, {}, () => pin(e, s.x, s.z - 1)); assert.equal(g.stats.gear, 1); assert.equal(g.stats.kills, 1);
});

test('장치도 같은 seed 면 똑같이 움직인다', () => {
  for (const map of ['field', 'canyon', 'city']) { const play = () => { const g = F.createGame({ map, seed: 9 }), log = []; for (let i = 0; i < 60 * 60; i++) { F.step(g, DT, F.bot(g, 0.6)); g.ev.length = 0; if (i % 60 === 0) log.push(g.sites.map((s) => [s.state, s.own, s.fix, s.t]), g.p.hp, g.enemies.length); } return JSON.stringify(log); }; assert.equal(play(), play()); }
});
