// 네 번째 전장(궤도 정거장) 검증: node --test
const test = require('node:test');
const assert = require('node:assert');
const S = require('../js/sim.js');
const { MAPS, GUARDIANS } = require('../js/data.js');
const M = MAPS.orbit, C = M.cannon, DUMMY = { id: 'dummy', hp: 9000, dmg: 0, range: 20, atk: 1, spd: 0, armor: 'light', r: 10, cost: 60 };
const make = (o) => { const g = S.createGame(Object.assign({ faction: 'iron', enemy: 'crystal', seed: 3, map: 'orbit' }, o)); g.sides[1].isAI = false; g.waveT = 1e9; g.bossT = 1e9; g.cardN = 9; g.sides[1].hero.x = 3100; g.t = 320; return g; };
const run = (g, sec, each) => { for (let i = 0; i < Math.round(sec * 30); i++) { S.step(g, 1 / 30); if (each) each(); } };
const hold = (g, own) => own.forEach((o, i) => { g.wells[i].owner = o; g.wells[i].hold = o < 0 ? 0 : o ? 1 : -1; });
const phases = (g, sec) => { const out = []; run(g, sec, () => { for (const f of g.fx) if (f.type === 'cannon' && !out.includes(f)) out.push(f); g.fx.length = 0; }); return out; };
const fort = (g, team, far) => g.forts.filter((f) => f.team === team && f.kind === 'tower').sort((a, b) => (team ? a.x - b.x : b.x - a.x))[far ? 1 : 0];

test('궤도 정거장: 발전기 셋 가운데 하나는 한가운데, 둘은 양쪽 앞 탑이 지켜 준다', () => {
  const g = make(); assert.equal(g.map.id, 'orbit'); assert.equal(g.wells.length, 3); assert.ok(g.wells.some((w) => w.x === 1600));
  for (const team of [0, 1]) { const t = fort(g, team); assert.equal(g.wells.filter((w) => Math.hypot(w.x - t.x, w.y - t.y) < t.range).length, 1); }
  for (const e of [...g.forts, ...g.slots, ...g.wells, M.pit]) assert.ok(M.rocks.every((L) => Math.hypot((e.x - L.x) / (L.rx + 18), (e.y - L.y) / (L.ry + 18)) > 1), JSON.stringify([e.x, e.y]));
  const s = g.sides[0], base = S.incomeRate(g, s); hold(g, [0, 0, 0]); assert.equal(S.incomeRate(g, s), base, '발전기는 수입을 늘리지 않는다');
});

test('궤도포: 미리 한 번 알리고, 발전기를 더 많이 쥔 쪽을 위해 적의 맨 앞 탑과 그 둘레를 친다', () => {
  for (const [own, team] of [[[0, 0, -1], 0], [[0, 0, 1], 0], [[0, 1, 1], 1]]) {
    const g = make({ enemy: 'iron' }); hold(g, own); g.cannonT = C.warn + 1; const to = fort(g, 1 - team), back = fort(g, 1 - team, true), mine = fort(g, team), near = S.spawnUnit(g, 1 - team, DUMMY, to.x + 60, to.y), pal = S.spawnUnit(g, team, DUMMY, to.x - 60, to.y + 40); for (const f of g.forts) f.range = 0;
    const fx = phases(g, C.warn + 1.5); assert.deepEqual(fx.map((f) => f.phase), ['warn', 'aim']); assert.equal(fx[1].team, team); assert.equal(fx[1].x, to.x); assert.equal(to.hp, to.maxHp, '겨누는 동안은 아직 아프지 않다');
    run(g, C.aim); const cut = 1 - to.hp / to.maxHp; assert.ok(cut > C.fort * 0.9 && cut < C.fort * 1.1, '깎인 몫 ' + cut); assert.ok(near.hp < near.maxHp && pal.hp === pal.maxHp); assert.equal(back.hp, back.maxHp); assert.equal(mine.hp, mine.maxHp); assert.equal(g.sides[team].stats.shots, 1); assert.ok(g.cannonT > C.every - 5);
  }
});

test('궤도포: 똑같이 쥐었거나 아무도 쥐지 않으면 침묵한다', () => {
  for (const own of [[0, -1, 1], [-1, -1, -1]]) { const g = make(); hold(g, own); g.cannonT = 1; assert.deepEqual(phases(g, 5).map((f) => f.phase), ['idle']); assert.ok(g.forts.every((f) => f.hp === f.maxHp)); assert.equal(g.sides[0].stats.shots + g.sides[1].stats.shots, 0); }
});

test('궤도포: 탑이 모두 무너지면 본진을 치지만 훨씬 약하다', () => {
  const g = make({ enemy: 'iron' }); for (const far of [false, true]) S.damage(g, g.sides[0].hero, fort(g, 1, far), 1e6); g.ents = g.ents.filter((e) => e.hp > 0 || e.kind === 'hero'); hold(g, [0, 0, 0]); g.cannonT = 0.5; const core = g.forts.find((f) => f.team === 1 && f.kind === 'core'); run(g, 0.6 + C.aim + 0.1);
  const cut = 1 - core.hp / core.maxHp; assert.ok(cut > 0.02 && cut < C.fort * 0.6, 'cut ' + cut);
});

test('방어전의 궤도포: 우리 몫은 적이 가장 많이 몰린 곳을 치고, 적이 없으면 장전한 채 기다린다', () => {
  const g = make({ rules: { horde: true } }); hold(g, [0, 0, -1]); g.cannonT = 1; assert.deepEqual(phases(g, 4), []); assert.ok(g.cannonT <= 0);
  const lone = S.spawnUnit(g, 1, DUMMY, 2300, 380), pack = [0, 1, 2, 3].map((i) => S.spawnUnit(g, 1, DUMMY, 1900 + i * 20, 380)); const fx = phases(g, 0.2); assert.equal(fx.length, 1); assert.ok(Math.abs(fx[0].x - 1930) < 60); run(g, C.aim + 0.1); assert.ok(pack.every((e) => e.hp < e.maxHp)); assert.equal(lone.hp, lone.maxHp);
  hold(g, [1, 1, 1]); g.cannonT = 0.1; const to = fort(g, 0); assert.equal(phases(g, 0.3)[0].x, to.x, '적의 몫은 우리 맨 앞 탑으로 온다');
});

test('관문지기: 나에게로 뻗는 번개 줄. 맞으면 옆으로 밀려나 한 번만 맞는다', () => {
  const g = make(), q = GUARDIANS[M.guardian]; assert.ok(q.row > 3 && q.push > 0); g.bossT = 0; for (const f of g.forts) f.range = 0; run(g, 0.1); const b = g.ents.find((e) => e.kind === 'boss'); assert.equal(b.type, M.guardian); b.x = 1600; b.y = 300; b.dmg = 40; const h = g.sides[0].hero; h.x = 1440; h.y = 300; h.maxHp = h.hp = 9000; b.foe = h; b.castT = 0; b.cool = 1e9; b.spd = 0; h.stunT = 9; run(g, 0.1);
  const row = g.pending.filter((p) => p.look === M.guardian); assert.equal(row.length, q.row); for (const p of row) assert.ok(Math.abs(p.y - 300) < 1 && p.x < b.x); const had = h.hp; run(g, q.warn + q.row * 0.2 + 0.2); const lost = had - h.hp; assert.ok(lost > 0 && lost < 40 * q.blow * 1.6, '한 번만 ' + lost); assert.ok(Math.abs(h.y - 300) > q.radius * 0.8, 'y ' + h.y);
});

test('전류의 힘: 우리 편의 공격이 빨라지고 지휘관 스킬이 빨리 돌아온다. 건물은 그대로다', () => {
  const shots = (on, kind) => { const g = make({ enemy: 'iron' }); for (const f of g.forts) f.range = 0; if (on) { g.sides[0].buff = M.guardian; g.sides[0].buffT = 90; } const foe = S.spawnUnit(g, 1, DUMMY, 1400, 380); foe.hp = foe.maxHp = 1e6; if (kind === 'unit') S.spawnUnit(g, 0, g.sides[0].f.units[1], 1330, 380); else { const t = fort(g, 0); t.range = 260; g.sides[0].hero.x = 200; } let n = 0; run(g, 12, () => { n += g.fx.filter((f) => f.type === 'shot' || f.type === 'slash').length; g.fx.length = 0; }); return n; };
  assert.ok(shots(true, 'unit') >= shots(false, 'unit') * 1.12, '병력'); assert.equal(shots(true, 'tower'), shots(false, 'tower'));
  const cool = (on) => { const g = make(); if (on) { g.sides[0].buff = M.guardian; g.sides[0].buffT = 90; } g.sides[0].hero.skillCd[0] = 20; run(g, 5); return 20 - g.sides[0].hero.skillCd[0]; }; assert.ok(Math.abs(cool(false) - 5) < 0.1); assert.ok(cool(true) > 6.4);
});

test('궤도 정거장에서도 AI끼리 대전하면 양쪽이 모두 궤도포를 쏘아 보고 승부가 난다', () => {
  const shots = [0, 0]; let over = 0, idle = 0, all = 0;
  for (const [f, e, seed] of [['spore', 'iron', 5], ['crystal', 'spore', 9], ['iron', 'crystal', 12]]) { const g = S.createGame({ faction: f, enemy: e, autoplay: true, seed, map: 'orbit' }); while (!g.over && g.t < 1300) { S.step(g, 1 / 20); for (const q of g.fx) if (q.type === 'cannon' && q.t === 0.5 && q.phase !== 'warn') { if (q.phase === 'idle') idle++; } g.fx.length = 0; } if (g.over) over++; g.sides.forEach((s, i) => { shots[i] += s.stats.shots; }); all += g.cannonN; }
  assert.equal(over, 3); assert.ok(shots[0] > 1 && shots[1] > 1, shots.join()); assert.ok(shots[0] + shots[1] >= all * 0.6, '대개는 한쪽이 쏜다 ' + shots + ' / ' + all);
});
