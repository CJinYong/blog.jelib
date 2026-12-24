// 새 적 2종: 정면을 막는 철문게, 땅속으로 다니는 땅거미
const test = require('node:test');
const assert = require('node:assert');
const F = require('../js/fps-sim.js');
const DT = 1 / 60;
const arena = (map) => { const g = F.createGame({ map: map || 'field', seed: 5 }); g.wave = 7; g.waveT = 1e9; g.core.cool = 1e9; g.nextTask = 1e9; g.sites = []; g.p.x = 0; g.p.z = 8; return g; };
const run = (g, sec, each, input) => { for (let i = 0; i < Math.round(sec / DT); i++) { g.waveT = 1e9; F.step(g, DT, input || {}); if (each && each() === false) return true; g.ev.length = 0; g.choice = null; } return false; };
const soldier = (g, x, z) => { const a = { id: 900 + g.allies.length, post: g.allies.length, x, z, hp: 1e4, max: 1e4, cool: 1e9, dir: 0 }; g.allies.push(a); return a; };
const lost = (e, f) => { const a = e.hp; f(); return a - e.hp; };

test('새 적은 정해진 웨이브부터 하나씩 나온다', () => {
  const g = F.createGame({ seed: 1 }), seen = {}; for (let w = 1; w <= 12; w++) { g.queue = []; g.enemies = []; g.waveT = 0; g.wave = w - 1; g.stage = Math.floor(g.wave / F.WAVES_PER_STAGE); F.step(g, DT, {}); g.choice = null; for (const t of g.queue.concat(g.enemies.map((e) => e.type))) seen[t] = seen[t] || w; }
  assert.equal(seen.gate, 7); assert.equal(seen.digger, 9); assert.deepEqual([seen.crawler, seen.spitter, seen.ram, seen.charger, seen.wisp, seen.veil], [1, 2, 4, 5, 5, 6]);
});

test('철문게: 정면은 거의 막고 옆과 뒤는 그대로 맞는다', () => {
  const g = arena(), e = F.spawnEnemy(g, 'gate', 0, -10); e.hp = e.max = 1e5; e.dir = -Math.PI / 2; // 내 쪽(+z)을 본다
  const front = lost(e, () => F.hitEnemy(g, e, 100, false, false, { x: 0, z: 5 }, 'gun')), side = lost(e, () => F.hitEnemy(g, e, 100, false, false, { x: 12, z: -10 }, 'gun')), back = lost(e, () => F.hitEnemy(g, e, 100, false, false, { x: 0, z: -20 }, 'gun'));
  assert.ok(front < 20); assert.equal(side, 100); assert.equal(back, 100); assert.ok(lost(e, () => F.hitEnemy(g, e, 100, false, false, null, 'burn')) === 100, '불은 문을 가리지 않는다');
});

test('철문게: 느리게 돌아서 옆으로 돌아갈 수 있고, 때릴 때와 마비됐을 때 문이 열린다', () => {
  const g = arena(), e = F.spawnEnemy(g, 'gate', 0, -10); e.hp = e.max = 1e5; g.p.x = 6; g.p.z = -10; run(g, 1); assert.ok(F.guard(g, e, g.p) === 1, '1초 안에는 옆을 막지 못한다');
  e.held = 1; assert.equal(F.guard(g, e, { x: 0, z: 20 }), 1); e.held = 0;
  g.p.x = 0; g.p.z = 0; g.p.hp = g.p.max = 1e6; let open = 0, first = 0, hurt = 0; e.dir = -Math.PI / 2; run(g, 9, () => { const n = F.guard(g, e, g.p) === 1; if (n && !first) first = g.t; if (n) open += DT; for (const q of g.ev) if (q.type === 'hurt' && !hurt) { hurt = g.t; assert.equal(q.why, 'gate'); } }); assert.ok(open > 1.5); assert.ok(hurt - first > 0.7, '문을 여는 것이 예고다');
});

test('철문게는 바위에 걸리지 않고 코어까지 간다', () => {
  for (const map of ['canyon', 'city']) for (const x of [-8, -4, 0, 4, 8]) { const g = arena(map); g.p.dead = 1e9; g.core.hp = g.core.max = 1e9; const e = F.spawnEnemy(g, 'gate', x, -60); e.hp = e.max = 1e9; run(g, 75, () => e.z < F.CORE_Z - 7); assert.ok(e.z >= F.CORE_Z - 7, map + x + ' ' + e.x.toFixed(1) + ' ' + e.z.toFixed(1)); }
});

test('땅거미: 땅속에서는 맞지 않고, 병사 뒤에서 예고한 뒤 솟는다', () => {
  const g = arena(), a = soldier(g, 4, -10), b = soldier(g, 6, -10), e = F.spawnEnemy(g, 'digger', 0, -45); g.p.x = -12; g.p.z = 10; e.hp = e.max = 1e4; run(g, 20, () => !e.under); assert.ok(e.under);
  assert.equal(lost(e, () => F.hitEnemy(g, e, 100, false, false, g.p, 'gun')), 0); let warn = null; run(g, 25, () => { warn = g.hazards.find((h) => h.kind === 'burrow'); return !warn; }); assert.ok(warn && warn.max >= 1); assert.ok(warn.z > a.z, '병사 뒤'); assert.ok(e.under);
  const hp = a.hp + b.hp; run(g, warn.t + 0.05); assert.equal(e.under, false); assert.ok(a.hp + b.hp < hp); const cool = a.hp + b.hp; run(g, 0.8); assert.equal(a.hp + b.hp, cool, '솟은 직후에는 빈틈이 있다'); assert.ok(lost(e, () => F.hitEnemy(g, e, 100, false, false, g.p, 'gun')) > 0);
});

test('땅거미: 병사가 없으면 내 뒤를 노리고, 솟는 원에서 벗어나면 다치지 않는다', () => {
  const g = arena(), e = F.spawnEnemy(g, 'digger', 0, -30); g.p.z = -8; g.p.hp = g.p.max = 1e6; let h = null; run(g, 25, () => { h = g.hazards.find((q) => q.kind === 'burrow'); return !h; }); assert.ok(h.z > g.p.z - 1 && Math.hypot(h.x - g.p.x, h.z - g.p.z) < h.r + 1.5);
  g.p.x = 9; g.p.z = 10; let hurt = 0; run(g, h.t + 0.1, () => { hurt += g.ev.filter((q) => q.type === 'hurt').length; }); assert.equal(hurt, 0); assert.equal(e.under, false);
});

test('땅거미: 두둑 위에서 폭발하면 밖으로 튀어나와 비틀거린다', () => {
  const g = arena(), e = F.spawnEnemy(g, 'digger', 0, -45); soldier(g, 4, 0); run(g, 20, () => !e.under); run(g, 1); assert.ok(e.under); const hp = e.hp; g.shots.push({ kind: 'nade', x: e.x + 1, y: 0.3, z: e.z, vx: 0, vy: -1, vz: 0, life: 1, dmg: 10, radius: 5, grav: 0 }); run(g, 0.4); assert.equal(e.under, false); assert.ok(e.hp < hp); const z = e.z; run(g, 1); assert.ok(Math.abs(e.z - z) < 0.5); assert.equal(e.under, false);
});

test('땅속에 있는 적은 총알, 포탑, 병사가 노리지 않는다', () => {
  const g = arena(), e = F.spawnEnemy(g, 'digger', 0, -12); run(g, 3, () => !e.under); assert.ok(e.under); e.x = 0; e.z = -12; g.p.x = 0; g.p.z = 0; assert.equal(F.trace(g, { x: 0, y: 1.7, z: 0 }, F.aimDir(0, -0.14), 60).length, 0);
});

test('새 적마다 이름과 쓰러진 까닭이 있다', () => { for (const t of ['gate', 'digger']) { assert.ok(F.nameOf({ type: t })); assert.notEqual(F.nameOf({ type: t }), F.nameOf({ type: 'crawler' })); } for (const w of ['gate', 'digger', 'burrow']) assert.ok(F.WHY[w].length > 10); });
