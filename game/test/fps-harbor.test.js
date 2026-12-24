// 서리 항구: 탐조등, 얼음고둥, 빙하 가오리, 작전 넷 (node --test)
const test = require('node:test');
const assert = require('node:assert');
const F = require('../js/fps-sim.js'), M = require('../js/fps-meta.js'), O = require('../js/fps-ops.js'), H = require('../js/fps-harbor.js'), HO = require('../js/fps-harbor-ops.js');
const DT = 1 / 60;
const arena = (map) => { const g = F.createGame({ map: map || 'harbor', seed: 5 }); g.wave = 7; g.waveT = 1e9; g.core.cool = 1e9; g.nextTask = 1e9; g.allies = []; g.p.hp = g.p.max = 1e6; g.p.x = 0; g.p.z = 6; return g; };
const run = (g, sec, each, input) => { for (let i = 0; i < Math.round(sec / DT); i++) { if (!g.op) g.waveT = 1e9; F.step(g, DT, input || {}); if (each && each() === false) return true; g.ev.length = 0; g.choice = null; } return false; };
const light = (g) => g.sites.find((s) => s.kind === 'light');
const stand = (g, s) => { g.p.x = s.x; g.p.z = s.z + 1.4; g.p.yaw = 0; };
const begin = (id, seed) => { const g = F.createGame({ op: id, seed: seed || 3 }); while (g.choice) F.choose(g, 0); g.p.hp = g.p.max = 1e6; return g; };
const giant = (g, z) => { const e = F.spawnEnemy(g, 'boss', 0, z); e.variant === 'ray' || assert.fail(e.variant); e.sum = 1e9; return e; };

test('자리: 부표, 얼음 구멍, 탐조등, 포탑 자리가 서로 겹치지 않는다', () => {
  const g = F.createGame({ map: 'harbor', seed: 1 }), all = [...g.map.rocks.map((q) => ['부표', q.x, q.z, q.r]), ...g.map.pools.map((q) => ['구멍', q.x, q.z, q.r]), ...g.sites.map((s) => ['탐조등', s.x, s.z, 1]), ...g.pads.map((q) => ['포탑', q.x, q.z, 1.4])];
  assert.equal(g.sites.filter((s) => s.kind === 'light').length, 4);
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const [a, ax, az, ar] = all[i], [b, bx, bz, br] = all[j]; assert.ok(Math.hypot(ax - bx, az - bz) > ar + br, `${a} ${ax},${az} · ${b} ${bx},${bz}`); }
});

test('탐조등: 곁에 서면 보는 쪽을 비추고, 떠나도 데운 만큼 비추다가 꺼진다', () => {
  const g = arena(), s = light(g); assert.equal(s.state, 'off'); run(g, 0.3); assert.equal(s.state, 'off', '멀리 있으면 켜지지 않는다');
  stand(g, s); run(g, 1); assert.equal(s.state, 'on'); g.p.yaw = 0.5; run(g, 1); const want = Math.PI / 2 + 0.5; assert.ok(Math.abs(s.aim - want) < 0.05, String(s.aim)); run(g, 3); const full = s.heat; assert.ok(full >= 10);
  g.p.x = -9; g.p.yaw = 2; run(g, 2); assert.equal(s.state, 'on'); assert.ok(Math.abs(s.aim - want) < 0.05, '떠난 뒤에는 그쪽을 그대로 비춘다'); assert.ok(s.heat < full - 1.5); run(g, 11); assert.equal(s.state, 'off');
});

test('탐조등: 빛 속의 적은 느리고 더 크게 다치며, 비워 두면 적이 부순다', () => {
  const g = arena(), s = light(g); stand(g, s); run(g, 4); const e = F.spawnEnemy(g, 'crawler', s.x, s.z - 14), o = F.spawnEnemy(g, 'crawler', s.x - 9, s.z - 14); for (const q of [e, o]) { q.hp = q.max = 1e6; q.spd = 1; }
  const a = e.z, b = o.z; run(g, 1); assert.ok(e.lit > 0 && !(o.lit > 0)); assert.ok(e.z - a < (o.z - b) * 0.85, `${e.z - a} ${o.z - b}`);
  const lost = (q) => { const h = q.hp; F.hitEnemy(g, q, 100, false, false, null, 'gun'); return h - q.hp; }; assert.ok(lost(e) > lost(o) * 1.05);
  g.p.x = -12; g.p.z = 10; e.x = o.x = s.x; e.z = o.z = s.z - 1.5; let broke = false; run(g, 6, () => { e.x = o.x = s.x; e.z = o.z = s.z - 1.5; if (g.ev.some((q) => q.type === 'gear' && q.what === 'broken')) broke = true; }); assert.ok(broke); g.enemies = []; run(g, 12); assert.notEqual(s.state, 'broken', '조금 뒤 다시 쓸 수 있다');
});

test('탐조등은 장막을 걷고, 다른 전장에는 없다', () => {
  const g = arena(), s = light(g); stand(g, s); run(g, 3); const v = F.spawnEnemy(g, 'veil', s.x, s.z - 12); v.hp = v.max = 1e6; run(g, 0.2); assert.ok(v.veilOff > 0);
  for (const m of ['field', 'canyon', 'city']) assert.ok(!F.createGame({ map: m, seed: 1 }).sites.some((q) => q.kind === 'light'), m);
});

test('얼음고둥: 숨으면 거의 막고 내밀면 그대로 맞으며, 폭발과 빛에 껍데기가 깨진다', () => {
  const g = arena(), mk = (z) => { const e = F.spawnEnemy(g, 'whelk', 0, z); e.hp = e.max = 1000; e.spd = 0.001; return e; }, lost = (e, src) => { const h = e.hp; F.hitEnemy(g, e, 100, false, false, null, src); return h - e.hp; };
  const e = mk(-12); e.mode = 'slide'; assert.ok(lost(e, 'gun') < 20); assert.equal(F.weak(e).r, 0, '숨은 동안에는 급소가 없다'); e.mode = 'peek'; assert.equal(lost(e, 'gun'), 100); assert.ok(F.weak(e).r > 0.3);
  const near = F.spawnEnemy(g, 'crawler', 1.5, -30), b = mk(-30); near.hp = near.max = 500; F.hitEnemy(g, b, 160, false, false, null, 'boom'); assert.ok(b.ice <= 0, '수류탄 한 발이면 깨진다'); assert.ok(near.hp < 500, '깨지면서 곁의 적도 다친다'); assert.equal(g.stats.shells, 1); assert.ok(lost(b, 'gun') > 100);
  run(g, 9); assert.ok(b.ice > 0, '내버려 두면 다시 언다'); const s = light(g), c = mk(-26); c.x = c.lane = s.x; c.hp = c.max = 1e6; stand(g, s); run(g, 4, () => { c.x = s.x; c.z = s.z - 12; if (c.ice <= 0) return false; }); assert.ok(c.ice <= 0, '빛에 녹는다');
});

test('얼음고둥은 머리를 내밀고 1초 넘게 지나야 던지고, 항구 밖에서는 영웅과 악몽의 뒤쪽에만 나온다', () => {
  const g = arena(), e = F.spawnEnemy(g, 'whelk', 0, -4); e.hp = e.max = 1e6; let peek = null, gap = 9; run(g, 8, () => { if (e.mode !== 'peek') peek = null; else if (peek == null) peek = g.t; if (peek != null && g.ev.some((q) => q.type === 'enemyShot' && q.ice)) gap = Math.min(gap, g.t - peek); }); assert.ok(gap >= 1 && gap < 2, String(gap));
  const first = (map, diff) => { const q = F.createGame({ map, difficulty: diff, seed: 1 }); for (let w = 1; w <= 16; w++) { q.queue = []; q.enemies = []; q.waveT = 0; q.wave = w - 1; q.stage = Math.floor(q.wave / F.WAVES_PER_STAGE); F.step(q, DT, {}); q.choice = null; if (q.queue.includes('whelk') || q.enemies.some((e) => e.type === 'whelk')) return w; } return 0; };
  assert.equal(first('harbor', 'normal'), 2); for (const m of ['field', 'canyon', 'city']) { assert.equal(first(m, 'normal'), 0, m); assert.equal(first(m, 'hard'), 13, m); assert.equal(first(m, 'nightmare'), 10, m); }
});

test('빙하 가오리: 모든 공격은 0.9초 넘게 미리 보이고, 얼음 밑에 있는 동안에는 잘 다치지 않는다', () => {
  const g = arena(), e = giant(g, -14), kinds = new Set(), seen = new Set(); assert.equal(F.guard(g, e, g.p, 'gun') < 0.5, true);
  for (const k of [1, 0.6, 0.3]) { e.hp = e.max * k; run(g, 22, () => { e.hp = e.max * k; for (const h of g.hazards) if (h.id === e.id && !seen.has(h)) { seen.add(h); kinds.add(h.kind); assert.ok(h.max >= 0.9, h.kind + ' ' + h.max); assert.ok(h.t > 0.88, h.kind); } }); }
  assert.deepEqual([...kinds].sort(), ['breach', 'fin', 'leap', 'tail', 'thaw']);
});

test('빙하 가오리: 원을 벗어나면 다치지 않고, 솟은 뒤 얹힌 동안 아가미를 쏘면 뒤집힌다', () => {
  const g = arena(), e = giant(g, -14); let out = false; run(g, 20, () => { const h = g.hazards.find((q) => q.kind === 'breach'); if (h && h.t < 0.5 && !out) { out = true; g.p.x = h.x + (h.x > 0 ? -1 : 1) * (h.r + 1); g.p.z = h.z; } if (e.mode === 'strand') return false; });
  assert.ok(out && e.mode === 'strand' && !e.under); assert.equal(g.p.hp, g.p.max); assert.ok(F.weak(e).r > 0.8); F.hitEnemy(g, e, e.max * H.RAY.brk * 1.01, true, false, g.p, 'gun'); assert.equal(e.mode, 'flip'); assert.equal(g.stats.flips, 1); run(g, 6); assert.ok(e.under, '다시 얼음 밑으로 들어간다');
});

test('빙하 가오리: 탐조등에 놀라 떠오르고, 다치면 얼음 구멍의 자리가 바뀌었다가 쓰러지면 돌아온다', () => {
  const g = arena(), s = light(g), e = giant(g, -26); stand(g, s); run(g, 3); let up = false; run(g, 6, () => { if (e.under) { e.x = s.x; e.z = s.z - 12; } else { up = true; return false; } }); assert.ok(up); assert.equal(g.stats.dazzles, 1);
  const was = g.map.pools; e.hp = e.max * 0.6; run(g, 4); assert.notEqual(g.map.pools, was); assert.equal(F.MAPS.harbor.pools, was, '전장 자료는 그대로다'); for (const q of g.map.pools) for (const r of g.map.rocks) assert.ok(Math.hypot(q.x - r.x, q.z - r.z) > q.r + r.r); e.under = false; e.mode = 'flip'; F.hitEnemy(g, e, 1e9, false, true, null, 'gun'); run(g, 0.2); assert.equal(g.map.pools, was);
});

test('쓰러진 까닭과 안내: 항구의 모든 공격에 이름과 피하는 방법이 있다', () => {
  for (const k of ['whelk', 'icewater', 'breach', 'fin', 'leap', 'tail', 'thaw']) assert.ok(F.WHY[k] && F.WHY[k].length > 10, k); for (const k of ['whelk', 'ray']) assert.ok(H.NAMES[k]);
});

test('작전 h1: 부표는 탐조등 빛이 닿는 동안에만 차오르고, 다섯을 모두 깨우면 끝난다', () => {
  const g = begin('h1'), ui = HO.hud(F); g.enemies = []; g.queue = []; const m = g.op.marks[0], s = g.sites.filter((q) => q.kind === 'light' && Math.hypot(q.x - m.x, q.z - m.z) < H.LIGHT.len)[0]; assert.ok(ui.line(g)); g.p.x = s.x; g.p.z = s.z + 1; g.p.yaw = Math.atan2(-(m.x - s.x), -(m.z - s.z)); const quiet = () => { g.enemies = []; g.queue = []; g.waveT = 1e9; };
  run(g, 5, quiet); assert.ok(m.now && m.k > 0.1, String(m.k)); g.p.yaw += 1.4; run(g, 1, quiet); const k = m.k; run(g, 2, quiet); assert.ok(m.k <= k && !m.now); assert.ok(ui.goal(g) && ui.gauges(g).length === 2);
  for (const q of g.op.marks) q.k = 2; run(g, 1, quiet); assert.ok(g.over && g.over.win); for (const q of O.byId('h1').phases[0].beacon) assert.ok(F.createGame({ map: 'harbor', seed: 1 }).sites.some((t) => t.kind === 'light' && Math.hypot(t.x - q[0], t.z - q[1]) < H.LIGHT.len), '모든 부표에 닿는 탐조등이 있다');
});

test('작전 h1: 깨운 부표를 계속 「비추는 중」으로 적지 않고, 이 탐조등으로 닿지 않는 부표만 남으면 다음 탐조등을 가리킨다', () => {
  const g = begin('h1'), ui = HO.hud(F), quiet = () => { g.enemies = []; g.queue = []; g.waveT = 1e9; }, s = g.sites.filter((q) => q.kind === 'light').sort((a, b) => Math.abs(a.z + 42) - Math.abs(b.z + 42))[0], m = g.op.marks[0]; quiet();
  const aim = (q) => { g.p.x = s.x; g.p.z = s.z + 1; g.p.yaw = Math.atan2(-(q.x - s.x), -(q.z - s.z)); }; aim(m); run(g, 5, quiet); assert.match(ui.line(g), /비추는 중/); m.k = 0.999; const said = []; run(g, 0.5, () => { quiet(); for (const e of g.ev) if (/부표가/.test(e.text || '')) said.push(e.text); g.ev.length = 0; }); assert.ok(m.on && !m.now); assert.match(ui.line(g), /부표를 비추세요/); assert.deepEqual(said, ['부표가 깨어났습니다. 4곳 남았습니다'], '첫 부표를 깨웠는데 「모두 깨어났습니다」라고 하지 않는다');
  for (const q of g.op.marks) if (Math.hypot(q.x - s.x, q.z - s.z) < H.LIGHT.len) q.on = true; assert.ok(g.op.marks.some((q) => !q.on)); run(g, 0.2, quiet); assert.match(ui.line(g), /다음 탐조등으로/);
  const to = ui.goal(g); assert.equal(to.name, '탐조등'); assert.ok(Math.hypot(to.x - s.x, to.z - s.z) > 5); assert.ok(g.op.marks.some((q) => !q.on && Math.hypot(q.x - to.x, q.z - to.z) < H.LIGHT.len));
});

test('작전 h2: 얼음 기둥이 서 있는 동안 배가 다치고, 부서지면 진다', () => {
  const g = begin('h2'); run(g, 4); assert.ok(g.enemies.filter((e) => e.type === 'spike').length === 2); const w = g.op.wards[0], a = w.hp; run(g, 5, () => { g.enemies = g.enemies.filter((e) => e.type === 'spike'); g.queue = []; }); assert.ok(w.hp < a); assert.ok(HO.hud(F).line(g));
  const h = begin('h2'); run(h, 4); h.op.wards[0].hp = 2; run(h, 8); assert.ok(h.over && !h.over.win); assert.ok(O.LOST[h.over.why], h.over.why);
});

test('작전 h3: 체력이 줄면 달아나고, 늦으면 체력을 되찾으며, 따라잡으면 막을 수 있다', () => {
  const go = (chase) => { const g = begin('h3'); g.queue = []; g.enemies = []; g.waveT = 0; g.op.n = 0; let e = null; run(g, 60, () => { g.enemies = g.enemies.filter((q) => q.variant === 'ray'); if (!g.queue.some((q) => q.type === 'boss')) g.queue = []; e = g.enemies[0]; if (e) return false; }); assert.ok(e, '가오리가 온다'); e.hp = e.max * 0.6; run(g, 0.2); assert.ok(g.op.chase > 0); assert.ok(HO.hud(F).goal(g)); if (chase) { g.p.z = g.op.den + 6; g.p.x = 6; } const clear = () => { g.enemies = [e]; g.queue = []; }; run(g, chase ? 1 : HO.CHASE.t + 0.5, clear); return [g.op.slips, e.hp / e.max]; };
  const [slip, hp] = go(false); assert.equal(slip, 1); assert.ok(hp > 0.61); const [none] = go(true); assert.equal(none, 0);
});

test('작전 h4: 불씨는 식고, 화톳불에서 데워지며, 꺼지면 진다. 마지막에는 등대가 켜진다', () => {
  const g = begin('h4'), b = () => g.op.ember, quiet = () => { g.enemies = []; g.queue = []; }; g.p.z = g.op.marks[0].z - 12; run(g, 6, quiet); assert.ok(b().heat < 0.9); g.p.z = g.op.marks[0].z; g.p.x = 1; run(g, 3, quiet); assert.ok(b().heat > 0.95);
  const c = begin('h4'); c.p.z = c.op.marks[0].z - 12; run(c, 60, () => { c.enemies = []; c.queue = []; }); assert.ok(c.over && !c.over.win && c.over.why === 'ember');
  for (const m of g.op.marks) m.on = true; g.op.k = 99; run(g, 0.5, quiet); const at = g.op.marks[g.op.marks.length - 1]; assert.equal(at.kind, 'altar'); g.p.x = at.x + 1; g.p.z = at.z + 2; at.k = 0.995; run(g, 1, quiet); assert.ok(g.op.done > 0 && !g.over, '켜지는 장면이 먼저 나온다'); run(g, O.DAWN + 0.5, quiet); assert.ok(g.over && g.over.win); assert.ok(g.op.glow > 0.95);
});

test('오늘의 작전: 이미 지난 날의 전장은 바뀌지 않고, 정해진 날부터 항구도 나온다', () => {
  const days = (from, n) => Array.from({ length: n }, (_, i) => new Date(Date.parse(from) + i * 864e5).toISOString().slice(0, 10)); assert.ok(days('2026-11-01', 55).every((d) => M.daily(d, F).map !== 'harbor')); const seen = new Set(days('2026-12-26', 60).map((d) => M.daily(d, F).map)); assert.equal(seen.size, 4);
});

test('겉모습: 별 36개의 칭호와 보상은 그대로이고, 새것은 그 위에만 있다', () => {
  assert.equal(O.look('title', undefined, 36).id, 'first'); assert.equal(O.look('title', undefined, 41).id, 'first'); assert.equal(O.look('title', undefined, 48).id, 'namer'); for (const [k, id, need] of [['paint', 'dawn', 30], ['sight', 'lamp', 26], ['title', 'first', 36], ['title', 'warden', 24]]) assert.equal(O.LOOKS[k].find((q) => q.id === id).need, need, id);
  const s = M.load({ ops: Object.fromEntries(O.OPS.slice(0, 12).map((o) => [o.id, 7])), look: { title: 'first', paint: 'dawn' } }); assert.equal(Object.values(s.ops).reduce((n, b) => n + O.count(b), 0), 36); assert.deepEqual(s.look, { title: 'first', paint: 'dawn' });
});
