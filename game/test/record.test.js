// 전투 기록(전선 위치, 사건, 피해 비중)과 결과 분석 검증: node --test
const test = require('node:test');
const assert = require('node:assert');
const S = require('../js/sim.js');
const M = require('../js/lane-meta.js');
const make = (o) => { const g = S.createGame(Object.assign({ faction: 'iron', enemy: 'crystal', seed: 3 }, o)); g.sides[1].isAI = false; g.waveT = 1e9; g.bossT = 1e9; g.cardN = 9; return g; };
const run = (g, sec) => { for (let i = 0; i < sec * 30; i++) S.step(g, 1 / 30); };
const dummy = (g, team, x, hp) => S.spawnUnit(g, team, { id: 'dummy', hp: hp || 5000, dmg: 0, range: 20, atk: 1, spd: 0, armor: 'light', r: 10, cost: 60 }, x, 380);

test('전선 위치를 5초마다 0(우리 본진)~1(적 본진)로 적는다', () => {
  const g = make(); run(g, 21); assert.ok(g.track.length >= 4 && g.track.length <= 6); assert.ok(g.track.every((p) => p.v >= 0 && p.v <= 1 && p.t > 0));
  const a = g.track[g.track.length - 1].v; dummy(g, 0, 2700); g.sides[1].hero.x = 3000; run(g, 40); const b = g.track[g.track.length - 1].v;
  assert.ok(Math.abs(a - 0.5) < 0.12, '처음은 가운데 ' + a); assert.ok(b > 0.75, '밀고 들어가면 커진다 ' + b);
});

test('탑·지휘관·수호자·본진이 무너진 일을 때와 함께 적는다', () => {
  const g = make(), src = g.sides[0].hero; run(g, 1); const tower = g.forts.filter((f) => f.team === 1 && f.kind === 'tower').sort((p, q) => p.x - q.x)[0];
  S.damage(g, src, tower, 1e6); S.damage(g, src, g.sides[1].hero, 1e6);
  assert.deepEqual(g.log.map((e) => [e.type, e.team]), [['tower', 1], ['hero', 1]]); assert.ok(g.log.every((e) => e.t > 0.9 && e.t < 1.2));
});

test('피해를 지휘관·병력·방어탑으로 나누어 센다. 남은 체력보다 큰 피해는 남은 만큼만', () => {
  const g = make(), s = g.sides[0], h = s.hero, t = dummy(g, 1, 700, 100); S.damage(g, h, t, 1e6); assert.ok(Math.abs(s.stats.dmg.hero - (t.maxHp + t.maxSh)) < 1, String(s.stats.dmg.hero));
  const u = dummy(g, 0, 1500), t2 = dummy(g, 1, 1500); S.damage(g, u, t2, 50); assert.ok(Math.abs(s.stats.dmg.unit - 50) < 1);
  const tower = g.forts.find((f) => f.team === 0 && f.kind === 'tower'); S.damage(g, tower, t2, 30); assert.ok(Math.abs(s.stats.dmg.fort - 30) < 1);
  S.damage(g, { team: 2, kind: 'lava' }, t2, 30); assert.deepEqual(Object.values(g.sides[1].stats.dmg), [0, 0, 0]);
  const r = M.summary(Object.assign(g, { over: { winner: 0, time: 300 } }), {}); assert.equal(r.dmg.length, 2); assert.ok(r.dmg[0].hero > 0); assert.equal(r.log, g.log); assert.equal(r.track, g.track);
});

test('포탑과 독처럼 지휘관의 스킬로 준 피해는 지휘관 몫이다', () => {
  const g = make({ heroes: ['rowan', null] }), s = g.sides[0], h = s.hero; h.level = 5; h.x = 1200; dummy(g, 1, 1540); S.command(g, 0, { type: 'skill', i: 1, x: 1440, y: 380 }); run(g, 5);
  assert.ok(s.stats.dmg.hero > 30, String(s.stats.dmg.hero)); assert.equal(s.stats.dmg.unit, 0);
});

test('진 까닭을 기록에서 골라 알려 준다', () => {
  const base = { win: false, faction: 'iron', map: 'plain', time: 600, lost: 2, deaths: 1, lastHits: 40, wells: 0, built: 3, eco: 3, track: [{ t: 5, v: 0.5 }], log: [], dmg: [{ hero: 40, unit: 40, fort: 20 }, { hero: 30, unit: 50, fort: 20 }] };
  const why = (o) => M.advice(Object.assign({}, base, o));
  assert.match(why({ deaths: 6 }), /지휘관이 6번/); assert.match(why({ lastHits: 8 }), /막타/); assert.match(why({ map: 'frost' }), /화로/); assert.match(why({ map: 'rift' }), /광맥/);
  assert.match(why({ dmg: [{ hero: 80, unit: 10, fort: 10 }, base.dmg[1]] }), /병력/); assert.match(why({ dmg: [{ hero: 8, unit: 80, fort: 12 }, base.dmg[1]] }), /스킬/);
  assert.match(why({ track: Array.from({ length: 60 }, (_, i) => ({ t: i * 5, v: 0.3 })) }), /전선/); assert.ok(why({}).length > 10);
});
