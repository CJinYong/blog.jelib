const test = require('node:test'), assert = require('node:assert'), F = require('../js/fps-sim.js'), A = require('../js/fps-aim.js');
function field(x, z) { const g = F.createGame({ map: 'field', seed: 5 }); g.enemies.length = 0; g.p.x = 0; g.p.z = 0; g.p.y = 0; g.p.yaw = 0; g.p.pitch = 0; const e = F.spawnEnemy(g, 'crawler', x, z); e.y = 0; e.hp = e.max; return { g, e }; }
const off = (g, e) => { const q = A.near(F, g, 1); return q ? q.off : null; };

test('조준 보조: 쏘는 동안 가까운 적으로 끌려가고, 지나치거나 떨리지 않는다', () => {
  const { g, e } = field(0.9, -12); let was = off(g, e); assert.ok(was > 0.02 && was < A.near(F, g, 1).size * 4);
  for (let i = 0; i < 90; i++) { const q = A.pull(F, g, 1 / 60, A.POWER.on); if (!q) break; g.p.yaw += q.yaw; g.p.pitch += q.pitch; const now = off(g, e); assert.ok(now <= was + 1e-9); was = now; } assert.ok(was < 0.01, `남은 각도 ${was}`);
  assert.equal(A.pull(F, g, 1 / 60, A.POWER.off), null);
});

test('조준 보조: 멀리 벗어났거나, 뒤에 있거나, 땅속이거나, 바위에 가린 적에게는 끌려가지 않는다', () => {
  for (const [x, z] of [[8, -12], [0, 12], [0, -60]]) assert.equal(A.pull(F, field(x, z).g, 1 / 60, 1), null, `${x},${z}`);
  const { g, e } = field(0, -12); assert.ok(A.pull(F, g, 1 / 60, 1)); e.under = true; assert.equal(A.pull(F, g, 1 / 60, 1), null); e.under = false;
  const wall = Object.assign({}, F, { wallDist: () => 5 }); assert.equal(A.pull(wall, g, 1 / 60, 1), null); assert.equal(A.drag(wall, g, 1), 1);
});

test('조준 보조: 적 위에서만 느려지고, 세기를 따르며, 끄면 그대로다', () => {
  const { g, e } = field(0, -12); g.p.pitch = Math.atan2(e.h * 0.55 - 1.7, 12); const mid = A.drag(F, g, A.POWER.on); assert.ok(mid < 0.65 && mid > 0.4, String(mid));
  assert.ok(A.drag(F, g, A.POWER.low) > mid && A.drag(F, g, A.POWER.high) < mid); assert.equal(A.drag(F, g, A.POWER.off), 1); assert.ok(A.drag(F, g, A.POWER.high) >= 0.4, '아무리 세도 멈추지 않는다');
  let was = mid; for (let i = 0; i < 40; i++) { g.p.yaw += 0.01; const k = A.drag(F, g, A.POWER.on); assert.ok(k >= was - 1e-9 && k - was < 0.2, `${i}: ${was} → ${k}`); was = k; } assert.equal(was, 1);
});
