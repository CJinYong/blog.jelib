// 세 번째 지휘관(하린·모르나·오르벨)의 규칙 검증
const test = require('node:test'), assert = require('node:assert'), S = require('../js/sim.js'), D = require('../js/data.js'), M = require('../js/lane-meta.js'), SAVE = require('../js/lane-save.js');
const make = (hero, o) => { const f = D.HEROES[hero].faction, g = S.createGame(Object.assign({ faction: f, enemy: f === 'iron' ? 'crystal' : 'iron', seed: 3, heroes: [hero, null] }, o)); g.waveT = g.bossT = 1e9; g.sides[1].isAI = false; g.sides[1].hero.x = 3000; const h = g.sides[0].hero; h.x = 1400; h.y = 380; h.level = 5; h.dmg = 0.001; h.range = Math.min(h.range, 60); return { g, h, s: g.sides[0], foe: g.sides[1].hero }; };
const run = (g, t) => { const end = g.t + t; while (g.t < end - 1e-6 && !g.over) S.step(g, 1 / 30); };
const put = (g, team, x, y, o) => S.spawnUnit(g, team, Object.assign({ id: 'dummy', hp: 5000, dmg: 0, range: 20, atk: 1, spd: 0, armor: 'light', r: 10, cost: 60 }, o), x, y);
const cast = (g, i, x, y) => S.command(g, 0, { type: 'skill', i, x, y });

test('조명탄: 비춰진 적은 모두에게서 피해를 더 받고, 아군 병사가 그 적부터 노린다. 시간이 지나면 풀린다', () => {
  const { g, h } = make('harin'), near = put(g, 1, 1560, 380), far = put(g, 1, 1640, 380); near.sh = far.sh = 0; const by = put(g, 1, 1670, 400); assert.ok(cast(g, 0, 1645, 380)); assert.ok(by.markT > 3 && by.hp < 5000, '둘레의 적도'); by.x = 2600; assert.ok(far.markT > 3 && !(near.markT > 0)); assert.ok(far.hp < 5000);
  const lost = (e) => { const v = e.hp; S.damage(g, { team: 0, kind: 'unit' }, e, 100); return v - e.hp; }; assert.ok(lost(far) > lost(near) * 1.2);
  const shooter = put(g, 0, 1480, 380, { dmg: 10, range: 170, atk: 0.5 }), a = near.hp, b = far.hp; run(g, 2); assert.ok(far.hp < b - 20, '지목한 적'); assert.equal(near.hp, a); run(g, 6); assert.ok(!(far.markT > 0)); assert.ok(shooter.hp > 0); assert.ok(h.hp > 0);
  assert.equal(cast(make('harin').g, 0, 1700, 380), false, '지목할 적이 없으면 쓰지 않는다');
});
test('진군 나팔: 곁의 병사와 지휘관이 빨라지고, 멀리 있는 병사는 그대로다', () => {
  const { g, h } = make('harin'), a = put(g, 0, 1450, 380, { spd: 60 }), b = put(g, 0, 700, 380, { spd: 60 }); assert.ok(cast(g, 1)); assert.ok(a.hasteT > 0 && h.hasteT > 0 && !(b.hasteT > 0)); const xa = a.x, xb = b.x; run(g, 1); assert.ok(a.x - xa > (b.x - xb) * 1.2, `${a.x - xa} ${b.x - xb}`); run(g, D.HEROES.harin.skills[1].dur - 1.3); assert.ok(a.hasteT > 0); run(g, 0.5); assert.ok(!(a.hasteT > 0)); const x2 = a.x, x3 = b.x; run(g, 1); assert.ok(Math.abs((a.x - x2) - (b.x - x3)) < 1);
});
test('사기: 하린 곁의 병사는 더 빨리 공격한다', () => {
  const shots = (at) => { const { g, h } = make('harin'), t = put(g, 1, 1560, 380), e = put(g, 0, 1460, 380, { dmg: 10, range: 170, atk: 0.5 }); h.x = at; run(g, 8); assert.ok(e.hp > 0); return 5000 - t.hp; }; assert.ok(shots(1400) > shots(500) * 1.08, `${shots(1400)} ${shots(500)}`);
});
test('연막탄: 안에 든 아군은 멀리서 보이지 않고, 밖으로 나오거나 걷히면 다시 보인다', () => {
  const { g } = make('harin'), a = put(g, 0, 1500, 380); assert.ok(S.visibleTo(g, 1, a)); assert.ok(cast(g, 2, 1500, 380)); run(g, 0.1); assert.ok(!S.visibleTo(g, 1, a)); const spy = put(g, 1, 1540, 380); assert.ok(S.visibleTo(g, 1, a), '바로 곁에서는 보인다'); spy.x = 2000;
  a.x = 1900; assert.ok(S.visibleTo(g, 1, a)); a.x = 1500; assert.ok(!S.visibleTo(g, 1, a)); run(g, 7); assert.ok(S.visibleTo(g, 1, a)); const e = put(g, 1, 1510, 380); const hp = e.hp; cast(g, 2, 1500, 380); run(g, 1); assert.equal(e.hp, hp, '연막은 다치게 하지 않는다');
});
test('증원 강하: 떨어진 곳의 적을 다치게 하고 병사들이 내린다', () => {
  const { g } = make('harin'), e = put(g, 1, 1650, 380), n = () => g.ents.filter((q) => q.team === 0 && q.kind === 'unit').length, was = n(); assert.ok(cast(g, 3, 1650, 380)); assert.equal(n(), was); run(g, 1.3); assert.ok(e.hp < 5000 && n() === was + D.HEROES.harin.skills[3].count, String(n()));
  for (const q of g.ents) if (q.team === 0 && q.kind === 'unit') assert.ok(Math.abs(q.x - 1650) < 130);
});
test('뿌리 채찍: 줄에 선 적을 묶는다. 건물과 수호자는 묶이지 않는다', () => {
  const { g } = make('morna'), a = put(g, 1, 1500, 380), b = put(g, 1, 1600, 380), c = put(g, 1, 1500, 540); assert.ok(cast(g, 0, 1700, 380)); assert.ok(a.stunT > 0.3 && b.stunT > 0.3 && !(c.stunT > 0)); assert.ok(a.hp < 5000 && c.hp === 5000);
  const boss = Object.assign(put(g, 1, 1450, 380), { kind: 'boss', team: 2 }); g.sides[0].hero.skillCd[0] = 0; cast(g, 0, 1700, 380); assert.ok(!(boss.stunT > 0));
});
test('치유의 꽃: 안에 든 아군만 낫고, 적은 다치지 않는다', () => {
  const { g } = make('morna'), a = put(g, 0, 1500, 380), b = put(g, 0, 900, 380), e = put(g, 1, 1520, 380); a.hp = b.hp = 1000; const s = g.sides[0]; s.key = 'iron'; run(g, 0.05); const base = b.hp; assert.ok(cast(g, 1, 1500, 380)); run(g, 2); assert.ok(a.hp > 1250, String(a.hp)); assert.ok(b.hp - base < 60, String(b.hp - base)); assert.equal(e.hp, 5000); run(g, 6); assert.equal(g.zones.length, 0);
});
test('가시벽: 적이 벽부터 치고, 치는 적은 가시에 다친다. 시간이 지나면 사라지고 광석을 주지 않는다', () => {
  const { g } = make('morna'); assert.ok(cast(g, 2, 1560, 380)); const l = g.ents.filter((e) => e.type === 'thornwall'); assert.equal(l.length, 3); assert.ok(l.every((e) => e.team === 0 && Math.abs(e.x - 1560) < 25)); assert.ok(Math.max(...l.map((e) => e.y)) - Math.min(...l.map((e) => e.y)) > 60);
  const e = put(g, 1, 1640, 380, { dmg: 20, range: 24, atk: 0.5, spd: 60 }), pos = l.map((q) => q.x), full = l.reduce((a, q) => a + q.hp, 0); run(g, 3); assert.ok(l.reduce((a, q) => a + q.hp, 0) < full && e.hp < 5000); assert.ok(e.x > 1560, '벽을 지나가지 못한다 ' + e.x); l.forEach((q, i) => assert.ok(Math.abs(q.x - pos[i]) < 6)); const gold = g.sides[1].gold; run(g, 9); assert.ok(!g.ents.some((q) => q.type === 'thornwall')); assert.ok(g.sides[1].gold - gold < 200);
});
test('가시벽은 적 지휘관의 길을 막고, 아군은 지나간다', () => {
  const go = (team) => { const { g, h, foe } = make('morna'); g.sides[0].hero.y = 200; assert.ok(cast(g, 2, 1560, 380)); g.ents.filter((e) => e.type === 'thornwall').forEach((e, i) => { e.x = 1560; e.y = 336 + i * 44; }); const w = team ? foe : h; w.dmg = 0.001; w.range = 20; w.y = 380; w.x = team ? 1700 : 1420; const to = team ? 1420 : 1700; w.order = { type: 'move', x: to, y: 380 }; run(g, 4); return w.x; };
  assert.ok(go(1) > 1560, String(go(1))); assert.ok(go(0) > 1650, String(go(0)));
});
test('뿌리 감옥: 터질 때 묶고, 그 자리에 아군을 낫게 하는 숲이 남는다', () => {
  const { g } = make('morna'), e = put(g, 1, 1600, 380); assert.ok(cast(g, 3, 1600, 380)); assert.equal(g.zones.length, 0); run(g, 0.9); assert.ok(e.stunT > 0.5 && e.hp < 5000); assert.equal(g.zones.length, 1); const a = put(g, 0, 1560, 380); a.hp = 1000; run(g, 2); assert.ok(a.hp > 1100, String(a.hp)); assert.ok(e.slowT > 0); run(g, 5); assert.equal(g.zones.length, 0);
});
test('수액: 모르나 곁의 병사가 서서히 낫는다', () => {
  const { g } = make('morna'), a = put(g, 0, 1460, 380), b = put(g, 0, 700, 380); a.hp = b.hp = 1000; run(g, 5); assert.ok(a.hp - 1000 > (b.hp - 1000) + 150, `${a.hp} ${b.hp}`);
});
test('중력 붕괴: 적을 가운데로 끌어모은다. 거상과 건물은 끌리지 않는다', () => {
  const { g } = make('orbel'), a = put(g, 1, 1600, 380), b = put(g, 1, 1760, 420), big = put(g, 1, 1610, 460, { id: 'colossus', r: 26 }), t = g.forts.filter((f) => f.team === 1 && f.kind === 'tower').sort((p, q) => p.x - q.x)[0], tx = t.x; assert.ok(cast(g, 1, 1680, 390)); run(g, 1.8); assert.ok(Math.abs(a.x - b.x) < 90, `${a.x} ${b.x}`); assert.equal(big.x, 1610); assert.equal(t.x, tx); assert.ok(a.hp < 5000);
});
test('허상: 제자리에 허상을 남기고 뒤로 물러나며, 허상은 터지면서 적을 다치게 한다', () => {
  const { g, h } = make('orbel'), e = put(g, 1, 1470, 380); assert.ok(cast(g, 2, 1600, 380)); const d = g.ents.find((q) => q.type === 'mirage'); assert.ok(d && d.team === 0 && Math.abs(d.x - 1400) < 3); assert.ok(h.x < 1280, String(h.x)); run(g, 4.9); assert.ok(g.ents.includes(d)); const hp = e.hp; run(g, 0.3); assert.ok(!g.ents.includes(d)); assert.ok(hp - e.hp > D.HEROES.orbel.skills[2].dmg, '사라질 때 터진다');
  const q = make('orbel'), k = put(q.g, 1, 1470, 380); cast(q.g, 2, 1600, 380); const f = q.g.ents.find((x) => x.type === 'mirage'); S.damage(q.g, k, f, 1e6); assert.ok(k.hp < 5000, '부서질 때도 터진다'); const gold = q.g.sides[1].gold; assert.ok(gold < 1000);
});
test('유성우: 앞으로 차례차례 떨어진다', () => {
  const { g, h } = make('orbel'); assert.ok(cast(g, 3, 1900, 380)); const l = g.pending.slice(), n = D.HEROES.orbel.skills[3].n; assert.equal(l.length, n); for (let i = 1; i < n; i++) assert.ok(l[i].x > l[i - 1].x && l[i].t > l[i - 1].t); assert.ok(l[0].x > h.x && l[n - 1].x <= h.x + D.HEROES.orbel.skills[3].range + 1); const e = put(g, 1, l[3].x, 380); run(g, l[n - 1].t + 0.2); assert.ok(e.hp < 5000); assert.equal(g.pending.length, 0);
});
test('별의 인도: 스킬로 맞힐수록 다음 스킬이 빨리 돌아온다. 한 번에 줄어드는 양에는 끝이 있다', () => {
  const left = (n) => { const { g, h } = make('orbel'); h.skillCd[1] = 20; for (let i = 0; i < n; i++) put(g, 1, 1590 + i * 4, 370 + i * 5); cast(g, 0, 1600, 380); run(g, 1); return h.skillCd[1]; }, none = left(0), one = left(1), three = left(3), many = left(8); assert.ok(one < none - 0.3 && three < one - 0.6); assert.ok(Math.abs(many - three) < 1e-6);
});
test('새 지휘관의 구역·표식·허상이 있는 판도 저장했다가 그대로 이어진다', () => {
  for (const id of ['harin', 'morna', 'orbel']) { const { g } = make(id); put(g, 1, 1560, 380, { dmg: 9 }); put(g, 0, 1450, 400, { dmg: 9 }); for (let i = 0; i < 4; i++) cast(g, i, 1560, 380); run(g, 0.5); const back = SAVE.unpack(SAVE.pack(g)).g; run(g, 4); run(back, 4); const look = (q) => JSON.stringify(q.ents.map((e) => [e.id, e.x, e.y, e.hp, e.stunT])); assert.equal(look(back), look(g), id); }
});
test('인공지능이 새 지휘관의 스킬을 모두 쓰며 판을 끝낸다', () => {
  for (const id of ['harin', 'morna', 'orbel']) for (const seed of [21, 22]) {
    const f = D.HEROES[id].faction, other = f === 'spore' ? 'crystal' : 'spore', used = [0, 0, 0, 0], g = S.createGame({ faction: f, enemy: other, seed, autoplay: true, allyDifficulty: 'hard', difficulty: 'hard', heroes: [id, D.FACTIONS[other].heroes[2].id] }), h = g.sides[0].hero; let was = [0, 0, 0, 0];
    while (!g.over && g.t < 1100) { S.step(g, 1 / 20); g.fx.length = 0; h.skillCd.forEach((v, i) => { if (v > was[i] + 1) used[i]++; }); was = h.skillCd.slice(); for (const e of g.ents) assert.ok(Number.isFinite(e.x + e.y + e.hp), id); }
    assert.ok(g.over, id); used.forEach((n, i) => assert.ok(n > 1, `${id} ${i}: ${used}`));
  }
});
test('세 번째 지휘관은 그 종족으로 다섯 번 이기면 합류한다', () => {
  const p = M.load(null), g = S.createGame({ faction: 'iron', enemy: 'spore', seed: 2 }); g.over = { winner: 0, time: 300 }; assert.ok(!M.heroOpen(p, 'harin')); const joined = []; for (let i = 0; i < 6; i++) joined.push(M.settle(p, M.summary(g, {})).joined); assert.deepEqual(joined, ['rowan', null, null, null, 'harin', null]); assert.ok(M.heroOpen(p, 'harin')); assert.ok(!M.heroOpen(p, 'morna')); assert.equal(M.heroNeed('harin'), 5); assert.equal(M.heroNeed('rowan'), 1); assert.equal(M.heroNeed('sera'), 0);
});
