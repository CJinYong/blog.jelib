// 작전 지도: 규칙, 별, 진행, 보상 (node --test)
const test = require('node:test');
const assert = require('node:assert');
const F = require('../js/fps-sim.js'), M = require('../js/fps-meta.js'), O = require('../js/fps-ops.js');
const run = (g, sec, input) => { for (let i = 0; i < sec * 60 && !g.over; i++) F.step(g, 1 / 60, input || {}); };
const begin = (id, seed) => { const g = F.createGame({ op: id, seed: seed || 3 }); while (g.choice) F.choose(g, 0); return g; };
const still = (g) => { g.waveT = 1e9; g.op.rest = 1e9; g.op.t = 1e9; return g; }; // 적이 저절로 오지 않게 한다
const texts = (g) => g.ev.filter((e) => e.type === 'banner').map((e) => e.text);
const two = (g) => { for (const p of g.pads.slice(0, 2)) { p.lv = 1; p.own = true; } }; // 직접 세운 포탑 둘
const slay = (g) => { g.queue = []; for (const e of g.enemies) e.hp = 0; g.enemies = []; };

test('작전 자료: 열여섯이 전장마다 넷씩 있고, 이름과 목표가 서로 다르며, 별은 셋이다', () => {
  assert.equal(O.OPS.length, 16); for (const m of O.MAPS) assert.equal(O.OPS.filter((o) => o.map === m).length, 4, m);
  assert.equal(new Set(O.OPS.map((o) => o.name)).size, 16); assert.equal(new Set(O.OPS.map((o) => o.goal)).size, 16);
  for (const o of O.OPS) {
    assert.equal(o.stars.length, 3, o.id); assert.ok(o.stars[0].clear); assert.notEqual(o.stars[1].kind, o.stars[2].kind, o.id); for (const s of o.stars.slice(1)) assert.ok(O.STARS[s.kind], o.id + ' ' + s.kind); assert.ok(o.intro && o.outro && o.teach && o.goal, o.id);
    for (const p of o.phases) for (const w of [].concat(p.hold || [], p.stream || [], p.call || [], ...(p.cart || []).map((l) => l.waves))) for (const q of O.parse(w).list) { assert.ok(F.ENEMIES[q.type], o.id + ' ' + q.type); assert.ok(!q.variant || q.type === 'boss', w); }
  }
  assert.ok(O.OPS.filter((o) => o.last).every((o) => o.ending.length >= 2) && O.OPS[11].last && O.OPS[15].last, '도심과 항구의 끝에는 매듭이 있다'); assert.ok(O.OPS[0].guide);
});

test('작전을 고르지 않은 판에는 작전 규칙이 끼어들지 않는다', () => {
  const g = F.createGame({ seed: 5, map: 'canyon', difficulty: 'hard' }); assert.equal(g.op, null); assert.equal(g.stage, 0); assert.equal(g.diff, F.DIFF.hard); run(g, 6); assert.equal(g.wave, 1); assert.equal(O.earned(g), 0);
  assert.equal(F.createGame({ op: '없음', seed: 1 }).op, null, '모르는 작전은 자유 출격으로 연다');
});

test('같은 씨앗의 작전은 같은 결과가 나온다', () => {
  const play = () => { const g = F.createGame({ op: 'c2', seed: 9 }); for (let i = 0; i < 30 * 60 && !g.over; i++) { F.step(g, 1 / 30, F.bot(g, 0.6)); g.ev.length = 0; } return [g.t, g.seed, g.stats.kills, g.p.hp, g.tower.hp, g.op.clock].join(); };
  assert.equal(play(), play());
});

test('버티기: 웨이브의 적은 싸움과 상관없이 정해져 있고, 마지막 웨이브를 모두 막으면 끝난다', () => {
  const list = (skip) => { const g = begin('f2'); g.waveT = 0; F.step(g, 1 / 60, {}); if (skip) for (let i = 0; i < 50; i++) F.fire(g); return g.queue.concat(g.enemies).map((q) => q.type).join(); }; assert.equal(list(false), list(true));
  const g = begin('f2'), n = O.OPS[1].phases[0].hold.length; g.p.hp = g.p.max = 1e9; let waves = 0;
  for (let i = 0; i < n; i++) { g.waveT = 0; F.step(g, 1 / 60, {}); waves++; assert.equal(g.wave, i + 1); assert.ok(!g.over); slay(g); while (g.choice) F.choose(g, 0); }
  F.step(g, 1 / 60, {}); assert.equal(waves, n); assert.ok(g.over && g.over.win);
});

test('시간 안에: 방어탑이 처음부터 열려 있고, 부수면 시간이 늘며, 다 되면 까닭과 함께 진다', () => {
  const g = still(begin('c2')); assert.ok(g.tower.open); const from = g.op.clock, z = g.tower.z; run(g, 1); assert.ok(Math.abs(from - 1 - g.op.clock) < 0.1);
  g.op.calls = 9; g.tower.hp = 1; const left = g.op.clock; const hit = () => { const t = g.tower; g.p.weapon = 0; g.p.x = 0; g.p.z = t.z + 12; g.p.yaw = 0; g.p.pitch = Math.atan2(5 - 1.7, 12); g.p.cool = 0; g.p.reloadT = 0; g.p.ammo[0] = 20; F.fire(g); }; hit();
  assert.ok(g.tower.z < z, '다음 방어탑으로 나아간다'); assert.ok(g.op.clock > left + 60); assert.ok(g.tower.open); assert.ok(!g.over);
  still(g); g.op.clock = 30.01; g.ev.length = 0; run(g, 0.1); assert.ok(texts(g).some((t) => t.includes('30')), '30초 전에 알린다'); g.op.clock = 0.05; run(g, 0.2); assert.ok(g.over && !g.over.win); assert.equal(g.over.why, 'clock'); assert.ok(O.LOST.clock && O.HELP.clock);
});

test('방어탑은 체력이 줄 때마다 보호막을 치고 무리를 부르며, 그 무리를 잡으면 다시 열린다', () => {
  const g = still(begin('c2')), t = g.tower; const shoot = () => { g.p.x = 0; g.p.z = t.z + 12; g.p.yaw = 0; g.p.pitch = Math.atan2(5 - 1.7, 12); g.p.weapon = 0; g.p.cool = 0; g.p.reloadT = 0; g.p.ammo[0] = 20; F.fire(g); };
  t.hp = t.max * 0.667; shoot(); assert.equal(t.open, false); assert.ok(g.queue.length > 5); assert.ok(t.hp > t.max * 0.6, '한 번에 무너지지 않는다'); assert.ok(texts(g).some((x) => x.includes('보호막'))); const hp = t.hp; shoot(); assert.equal(t.hp, hp);
  slay(g); F.step(g, 1 / 60, {}); assert.equal(t.open, true); t.hp = t.max * 0.334; shoot(); assert.equal(t.open, false); slay(g); F.step(g, 1 / 60, {}); t.hp = 1; shoot(); assert.equal(g.stats.towers, 1);
});

test('수레: 곁에 있고 둘레에 적이 없을 때만 나아가고, 부서지면 진다', () => {
  const g = begin('f3'), c = g.op.cart; assert.ok(c); g.op.rest = 0.01; F.step(g, 1 / 60, {}); g.queue = []; g.op.leg = 9; const z0 = c.z;
  g.p.x = 3; g.p.z = c.z + 3; run(g, 2); assert.equal(c.state, 'go'); assert.ok(c.z < z0 - 2); const z1 = c.z;
  g.p.z = 8; g.p.x = 14; c.z = -14; F.step(g, 1 / 60, {}); assert.equal(c.state, 'far'); assert.equal(c.z, -14); g.p.x = 3; g.p.z = -11; const e = F.spawnEnemy(g, 'ram', 0, -20); e.held = 99; F.step(g, 1 / 60, {}); assert.equal(c.state, 'foe'); assert.equal(c.z, -14); assert.ok(z1 > -14);
  e.held = 0; e.cool = 0; e.z = c.z - 3.4; g.p.x = 14; const hp = c.hp; run(g, 1); assert.ok(c.hp < hp, '적은 코어가 아니라 수레를 친다'); assert.equal(g.core.hp, g.core.max);
  c.hp = 1; run(g, 6); assert.ok(g.over && !g.over.win); assert.equal(g.over.why, 'cart');
});

test('수레는 구간 끝에서 쉬고, 그동안 상점이 열린다. 끝까지 가면 방어탑이 무너지며 이긴다', () => {
  const g = begin('f3'), c = g.op.cart, legs = O.byId('f3').phases[0].cart; g.p.hp = g.p.max = 1e9;
  for (let i = 0; i < legs.length; i++) { g.op.rest = 0.001; F.step(g, 1 / 60, {}); assert.equal(g.wave, i + 1); while (g.op.leg < legs[i].waves.length) { slay(g); c.z = legs[i].to; F.step(g, 1 / 60, {}); } slay(g); c.z = legs[i].to; while (g.choice) F.choose(g, 0); F.step(g, 1 / 60, {}); if (i < legs.length - 1) { assert.ok(g.op.rest > 5, '쉬는 시간'); assert.ok(F.shopOpen(g)); } }
  assert.ok(g.over && g.over.win); assert.equal(g.tower.hp, 0);
});

test('펌프 둘: 적은 정해진 쪽으로 가고, 하나가 멎어도 이어지며, 둘 다 멎으면 진다', () => {
  const g = begin('c3'), [L, R] = g.op.wards; g.waveT = 0; F.step(g, 1 / 60, {}); assert.ok(texts(g).some((t) => t === O.byId('c3').wards.kind.come[0]), '어느 쪽인지 미리 알린다'); run(g, 4); assert.ok(g.enemies.length); assert.ok(g.enemies.every((e) => e.side === -1 && e.x < 0));
  slay(g); still(g); g.allies = []; g.p.x = 0; g.p.z = 8; const e = F.spawnEnemy(g, 'crawler', 9, -46); e.side = -1; e.hp = e.max = 1e9; L.hp = 1; run(g, 8); assert.equal(L.hp, 0); assert.ok(!g.over); assert.ok(O.star(g, 1).lost); assert.ok(texts(g).includes(O.byId('c3').wards.kind.lost[0]));
  R.hp = 1; run(g, 12); assert.ok(g.over && !g.over.win); assert.equal(g.over.why, 'pump');
});

test('펌프는 곁에 서 있으면 고쳐지지만, 적이 가까이 있으면 고칠 수 없다', () => {
  const g = still(begin('c3')), w = g.op.wards[0]; w.hp = w.max / 2; g.p.x = w.x + 2.5; g.p.z = w.z; run(g, 2); assert.ok(w.hp > w.max * 0.55); const hp = w.hp, e = F.spawnEnemy(g, 'ram', w.x, w.z - 7); e.held = 99; run(g, 1); assert.equal(w.hp, hp);
});

test('어둠: 멀리 있는 적은 보이지 않다가, 변압기가 방전하면 한동안 보인다. 켜진 등탑 둘레는 언제나 보인다', () => {
  const g = still(begin('n1')); g.p.x = 0; g.p.z = -34; const e = F.spawnEnemy(g, 'ram', 0, -34 - O.SIGHT - 8); e.held = 99; assert.equal(O.seen(g, e), false); const s = g.sites.find((q) => q.z < -40); require('../js/fps-gear.js').shock(g, s); run(g, 1.2); assert.equal(O.lit(g), true); assert.equal(O.seen(g, e), true); run(g, 10); assert.equal(O.lit(g), false); assert.equal(O.seen(g, e), false);
  const h = still(begin('n3')), w = h.op.wards[0]; h.p.z = 5; const q = F.spawnEnemy(h, 'ram', w.x, w.z - 8); assert.equal(O.seen(h, q), true); w.hp = 0; assert.equal(O.seen(h, q), false);
});

test('산탄총 하나: 다른 무기로 바꿀 수 없고, 진화할 재료 카드가 반드시 나온다', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const g = F.createGame({ op: 'c1', seed }); assert.equal(g.p.weapon, 1); for (const i of [0, 2, 3, 4, 5]) assert.equal(F.switchWeapon(g, i), false); let n = 0;
    while (!g.p.evo.shotgun && n++ < 6) { if (!g.choice) F.gainXp(g, F.xpNeed(g.p.level)); const i = g.choice.findIndex((k) => k.tier === 'evo'), j = g.choice.findIndex((k) => k.id === 'burn' || k.id === 'mag'); assert.ok(i >= 0 || j >= 0, '씨앗 ' + seed); F.choose(g, i >= 0 ? i : j); } assert.ok(g.p.evo.shotgun, '씨앗 ' + seed);
    assert.ok(g.choice === null || g.choice.every((k) => k.tier !== 'evo' || k.weapon === 'shotgun'));
  }
});

test('별: 지금 값과 놓친 것을 알 수 있고, 깨지 못하면 하나도 받지 못한다', () => {
  const g = still(begin('f1')); assert.deepEqual([0, 1, 2].map((i) => O.star(g, i).ok), [false, false, true]); two(g); assert.equal(O.star(g, 1).ok, true); g.core.hp = g.core.max * 0.5; assert.equal(O.star(g, 2).ok, false); assert.equal(O.star(g, 2).lost, false, '코어는 고칠 수 있다'); assert.equal(O.earned(g), 0);
  g.over = { win: false, time: 9 }; assert.equal(O.earned(g), 0); g.over = { win: true, time: 9 }; assert.equal(O.earned(g), 3); g.core.hp = g.core.max; assert.equal(O.earned(g), 7);
  const d = still(begin('f2')); assert.equal(O.star(d, 2).lost, false); d.stats.deaths = 1; assert.equal(O.star(d, 2).lost, true);
  const h = still(begin('f4')); F.hurtPlayer(h, 5, 0, 0, 'slam'); assert.equal(O.star(h, 1).have, 1); assert.equal(O.star(h, 1).ok, true);
});

test('진행: 앞 작전을 깨야 다음이 열리고, 전장에서 이긴 적이 있으면 그 전장까지 열려 있다', () => {
  const p = O.progress({}, []); assert.equal(p.next.id, 'f1'); assert.ok(p.open(O.OPS[0])); assert.ok(!p.open(O.OPS[1])); assert.ok(p.lock(O.OPS[1]).includes(O.OPS[0].name)); assert.equal(p.lock(O.OPS[0]), '');
  const q = O.progress({ f1: 1 }, []); assert.equal(q.next.id, 'f2'); assert.equal(q.all, 1); assert.ok(q.open(O.OPS[1])); assert.ok(!q.open(O.OPS[2]));
  const v = O.progress({}, ['plain']); assert.ok(O.OPS.slice(0, 5).every(v.open)); assert.ok(!v.open(O.OPS[5])); assert.equal(v.next.id, 'c1'); const c = O.progress({}, ['canyon']); assert.equal(c.next.id, 'n1'); assert.ok(O.OPS.slice(0, 9).every(c.open)); const n = O.progress({}, ['city', 'plain']); assert.ok(O.OPS.slice(0, 13).every(n.open)); assert.ok(!n.open(O.OPS[13])); assert.equal(n.next.id, 'h1'); assert.ok(O.OPS.every(O.progress({}, ['harbor']).open));
  const was = O.progress(Object.fromEntries(O.OPS.slice(0, 12).map((o) => [o.id, 7])), []); assert.equal(was.next.id, 'h1', '세 전장을 다 모은 사람에게는 항구의 첫 작전을 권한다');
  const all = Object.fromEntries(O.OPS.map((o) => [o.id, 1])), d = O.progress(all, []); assert.equal(d.next.id, 'f1', '모두 깨면 별이 남은 작전을 권한다'); assert.equal(O.progress(Object.fromEntries(O.OPS.map((o) => [o.id, 7])), []).next, null);
});

test('보상: 별은 처음 한 번만 파편을 주고, 여러 판에 나누어 모을 수 있다', () => {
  const s = M.load(null), done = (bits) => { const g = still(begin('f1')); g.over = { win: true, time: 60 }; g.stats.kills = 80; if (bits & 2) two(g); if (!(bits & 4)) g.core.hp = 1; return g; };
  const a = done(2), r = M.reward(F, s, a); assert.equal(s.ops.f1, 3); assert.equal(r.shards, 10 + O.REWARD.win + 2 * O.REWARD.star); assert.equal(M.reward(F, s, a).shards, 0); assert.equal(r.haul.add, 3);
  const b = done(4), q = M.reward(F, s, b); assert.equal(s.ops.f1, 7); assert.equal(q.shards, 10 + O.REWARD.win + O.REWARD.star); assert.equal(M.reward(F, s, done(6)).shards, 10 + O.REWARD.win);
  const lost = still(begin('f2')); lost.over = { win: false, time: 60, why: 'core' }; lost.stats.kills = 40; assert.equal(M.reward(F, s, lost).shards, 5); assert.equal(s.ops.f2, undefined);
  const max = O.OPS.length * 3 * O.REWARD.star, lab = M.UPGRADES.reduce((n, u) => n + u.base * u.max * (u.max + 1) / 2, 0); assert.ok(max < lab / 3, `별 파편 ${max} 이 연구소 전체 ${lab} 의 3분의 1을 넘지 않는다`);
});

test('저장: 예전 저장도 그대로 열리고, 망가진 별과 겉모습은 버린다', () => {
  const old = M.load('{"v":1,"shards":120,"earned":400,"up":{"vital":2},"daily":{},"ach":["win"]}'); assert.equal(old.shards, 120); assert.deepEqual(old.ops, {}); assert.deepEqual(old.look, {});
  const s = M.load({ ops: { f1: 7, f2: 6, c1: 99, x: 3, n1: 'a' }, look: { paint: 'ember', sight: 'nope', x: 1 } }); assert.deepEqual(s.ops, { f1: 7, c1: 15 }); assert.deepEqual(s.look, { paint: 'ember' }); assert.deepEqual(M.load(JSON.stringify(s)).ops, s.ops);
  assert.equal(O.look('title', undefined, 17).id, 'hunter', '칭호를 고르지 않았으면 가장 높은 것'); assert.equal(O.look('title', 'scout', 17).id, 'scout'); assert.equal(O.look('paint', undefined, 17).id, 'plain');
  assert.equal(O.look('paint', 'ember', 0).id, 'plain', '별이 모자라면 기본'); assert.equal(O.look('paint', 'ember', 3).id, 'ember'); for (const k of Object.values(O.LOOKS)) { assert.equal(k[0].need, 0); assert.ok(k.every((x) => (x.cost ? x.cost >= 100 : x.moon ? x.moon <= 16 : x.need <= 48))); }
});

test('깊은 밤: 깬 작전을 더 세게 다시 하고, 처음 깨면 달을 받는다', () => {
  const a = begin('c2'), b = F.createGame({ op: 'c2', seed: 1, night: true }), N = O.NIGHT; assert.equal(a.op.night, false); assert.equal(b.op.night, true); assert.equal(b.op.deep, a.op.deep + N.deep); for (const k of ['hp', 'dmg']) assert.ok(b.diff[k] > a.diff[k] * 1.05, k);
  for (const o of O.OPS) { const [h, d] = O.power(o, true); assert.ok(h > o.power[0] && d > o.power[1], o.id); assert.deepEqual(O.power(o, false), o.power); }
  const elites = (night) => { let n = 0; for (let seed = 1; seed <= 6; seed++) { const g = F.createGame({ op: 'f2', seed, night }); g.wave = 4; for (let i = 0; i < 150; i++) if (F.spawnEnemy(g, 'crawler', 0, -60).elite) n++; } return n; }; assert.ok(elites(true) > elites(false) * 1.5);
  const s = M.load(null), win = (night) => { const g = still(F.createGame({ op: 'f1', seed: 1, night })); g.over = { win: true, time: 60 }; g.core.hp = 1; return M.reward(F, s, g); };
  win(false); assert.equal(s.ops.f1, 1); const r = win(true); assert.equal(s.ops.f1, 9); assert.equal(r.haul.add, O.MOON); assert.equal(r.shards, O.REWARD.night + O.REWARD.moon); assert.equal(win(true).shards, O.REWARD.night); win(false); assert.equal(s.ops.f1, 9, '낮에 다시 깨도 달은 남는다');
  assert.deepEqual(M.load(JSON.stringify(s)).ops, { f1: 9 }); assert.equal(O.progress(s.ops, []).moons, 1); assert.equal(O.progress(s.ops, []).all, 1, '달은 별로 세지 않는다');
  const full = Object.fromEntries(O.OPS.map((o) => [o.id, 7])), p = O.progress(full, []); assert.equal(p.next, null); assert.equal(p.dusk.id, 'f1'); full.f1 = 15; assert.equal(O.progress(full, []).dusk.id, 'f2'); assert.equal(O.progress(Object.fromEntries(O.OPS.map((o) => [o.id, 15])), []).dusk, null);
  assert.equal(O.look('paint', 'night', 48, 0).id, 'plain'); assert.equal(O.look('paint', 'night', 48, 3).id, 'night'); assert.equal(O.look('title', undefined, 48, 15).id, 'namer'); assert.equal(O.look('title', undefined, 48, 16).id, 'night'); assert.deepEqual(O.opened(O.progress({}, []), { all: 3, moons: 3 }).map((k) => k.id), ['ember', 'night', 'dot']);
});

test('작전의 승리는 전장 승리 업적으로 세지 않고, 연구소의 사전 배치는 싸우는 자리에 놓인다', () => {
  const g = still(begin('f1')); g.over = { win: true, time: 100 }; g.stats.kills = 50; const r = F.record(null, g); assert.equal(r.total.wins, 0); assert.ok(!r.total.got.some((id) => ['win', 'plain', 'clean', 'fast', 'nofort', 'sss'].includes(id))); assert.equal(r.total.kills, 50);
  const s = M.load(null); s.up.pad = 2; const h = M.start(F, s, { op: 'f4', seed: 1 }); assert.ok(h.pads.filter((p) => p.lv).every((p) => Math.abs(p.z - h.op.def.z) < 5)); assert.equal(h.pads.filter((p) => p.lv).length, 2);
});

test('자동 조종으로 작전마다 이길 수 있고, 별 셋을 모두 딸 수 있다 (자세한 비율은 tools/fps-ops.js)', () => {
  const seeds = { f1: [1, 2, 3] }; for (const o of O.OPS) { let bits = 0, n = 0; for (let seed = 1; seed <= 14 && bits !== 7; seed++, n++) { const g = F.createGame({ op: o.id, seed }); while (!g.over && g.t < 1200) { F.step(g, 1 / 30, F.bot(g, 0.6)); g.ev.length = 0; } assert.ok(g.over, `${o.id} 가 끝나지 않는다`); bits |= O.earned(g); } assert.equal(bits, 7, `${o.id} 의 별을 ${n}판 안에 다 따지 못했다: ${bits}`); }
});

test('다른 탭에서 그사이 받은 별은, 이 탭이 다시 정산해도 지워지지 않는다', () => {
  const s = M.load(null), g = still(begin('f1')); g.core.hp = 1; g.over = { win: true, time: 60 }; M.reward(F, s, g); assert.equal(s.ops.f1, 1); s.ops.f1 = 7; assert.equal(M.reward(F, s, g).shards, 0); assert.equal(s.ops.f1, 7);
});

test('코어와 방어탑이 같은 순간에 무너지면 진 판이다. 작전에서도 자유 출격에서도 뒤집히지 않는다', () => {
  for (const op of ['f1', null]) {
    const g = F.createGame({ op, seed: 3 }); if (op) still(g); g.waveT = 1e9; g.choice = null; g.tower.open = true; g.tower.hp = 1; g.core.hp = 1; if (op) { g.wave = 6; g.op.n = O.byId(op).phases.length - 1; } else g.stage = 3;
    g.shots.push({ kind: 'enemy', x: 0, y: 2, z: F.CORE_Z - 2.6, vx: 0, vy: 0, vz: 20, core: true, life: 3, dmg: 50, grav: 0 }, { kind: 'rocket', x: 0, y: 2, z: g.tower.z + 3, vx: 0, vy: 0, vz: -30, life: 3, dmg: 100, radius: 5, grav: 0 });
    F.step(g, 1 / 60, {}); assert.ok(g.over && !g.over.win, String(op)); assert.equal(g.core.hp, 0);
  }
});

test('용암에 잇달아 데는 것은 한 번으로 치고, 나왔다가 다시 밟으면 또 센다', () => {
  const g = still(begin('c2')), q = g.map.pools[0], stand = (n, on) => { for (let i = 0; i < n; i++) { g.p.x = on ? q.x : 0; g.p.z = on ? q.z : 12; g.p.hp = g.p.max; F.step(g, 1 / 60, {}); } };
  stand(120, true); assert.equal(g.op.hits.pool, 1); stand(90, false); stand(60, true); assert.equal(g.op.hits.pool, 2); assert.equal(O.star(g, 1).ok, true); stand(90, false); stand(60, true); assert.equal(O.star(g, 1).lost, true);
});

test('별의 지금 값은 판정과 어긋나지 않는다: 80%로 보이면 80% 이상이고, 0:30으로 보이면 30초 이상이다', () => {
  const g = still(begin('f1')); g.core.hp = g.core.max * 0.797; assert.deepEqual([O.star(g, 2).have, O.star(g, 2).ok], [79, false]); g.core.hp = g.core.max * 0.8; assert.deepEqual([O.star(g, 2).have, O.star(g, 2).ok], [80, true]);
  const c = still(begin('c2')); c.op.clock = 29.4; c.over = { win: true, time: 60 }; const q = O.star(c, 2); assert.equal(q.have, 30); assert.equal(q.ok, true); c.op.clock = 29; assert.equal(O.star(c, 2).ok, false);
});

test('30초 경고는 보호막이 켜져 있을 때 쏘라고 하지 않는다', () => {
  const g = still(begin('c2')); g.op.calling = true; g.tower.open = false; F.spawnEnemy(g, 'ram', 0, -40).held = 99; g.op.clock = 30.01; g.ev.length = 0; run(g, 0.1); const said = texts(g).find((t) => t.includes('30')); assert.ok(said && !said.includes('쏘세요'), said);
});

test('도중에 화면을 떠났다 와도(미리 정산해도) 이기면 별을 모두 받고, 파편은 두 번 받지 않는다', () => {
  const s = M.load(null), g = still(begin('f1')); g.stats.kills = 40; const early = M.reward(F, s, g); assert.equal(early.shards, 5); assert.deepEqual(s.ops, {}); g.stats.kills = 80; two(g); g.over = { win: true, time: 60 };
  const r = M.reward(F, s, g); assert.equal(s.ops.f1, 7); assert.equal(r.haul.add, 7); assert.equal(early.shards + r.shards, 10 + O.REWARD.win + 3 * O.REWARD.star); assert.equal(r.lines.reduce((n, l) => n + l[1], 0), r.shards, '내역을 더하면 받은 파편과 같다'); assert.equal(s.shards, early.shards + r.shards);
});

test('시작하는 자리와 다시 투입되는 자리는 웅덩이나 용암 위가 아니다', () => {
  for (const o of O.OPS) {
    const g = still(begin(o.id)), dry = (at) => assert.ok(g.map.pools.every((q) => Math.hypot(g.p.x - q.x, g.p.z - q.z) >= q.r), `${o.id} ${at} ${g.p.x}, ${g.p.z}`); dry('시작'); const sh = g.p.sh; run(g, 1.5); assert.equal(g.p.sh, sh, `${o.id} 시작하자마자 다친다`);
    for (let k = 0; k < 12; k++) { if (g.op.cart) g.op.cart.z -= 5; else if (k) break; F.hurtPlayer(g, 1e6, 0, 0, 'ram'); g.p.spare = 0; g.p.rise = null; while (g.p.dead) F.step(g, 1 / 60, {}); dry('다시'); }
  }
});

test('연구로 미리 놓인 포탑은 「포탑을 2곳에 세우기」 별에 세지 않고, 빈 터에 직접 세운 것만 센다', () => {
  const g = F.createGame({ seed: 3, op: 'f1' }), have = () => O.STARS.built.have(g); g.pads[0].lv = g.pads[1].lv = 1; assert.equal(have(), 0);
  g.p.credits = 9999; assert.ok(F.build(g, g.pads[0])); assert.equal(have(), 0, '놓여 있던 것을 강화해도 새로 세운 것은 아니다'); const free = g.pads.filter((p) => !p.lv); assert.ok(free.length >= 2, '세울 터가 남아 있다');
  for (const p of free.slice(0, 2)) { g.p.x = p.x; g.p.z = p.z; assert.ok(F.build(g, p)); assert.ok(F.build(g, p)); } assert.equal(have(), 2);
});
