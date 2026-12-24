const test = require('node:test');
const assert = require('node:assert');
const F = require('../js/fps-sim.js');
const M = require('../js/fps-meta.js');

const run = (g, sec, inp) => { for (let t = 0; t < sec; t += 1 / 30) { g.ev.length = 0; F.step(g, 1 / 30, typeof inp === 'function' ? inp(g) : inp); if (g.choice) { g.choice = null; g.pendingLevels = 0; } } };
const ids = (r) => r.fresh.map((a) => a.id);
const won = (opt, change) => { const g = F.createGame(Object.assign({ seed: 1 }, opt)); g.wave = 16; g.t = 900; g.over = { win: true, time: 900 }; Object.assign(g.stats, { deaths: 3, built: 4 }); if (change) change(g); return g; };

test('업적: 스물다섯 개 안팎이고, 모두 이름·설명·보상이 있다', () => {
  const list = F.ACHIEVEMENTS;
  assert.ok(list.length >= 24 && list.length <= 32, String(list.length));
  assert.equal(new Set(list.map((a) => a.id)).size, list.length); assert.equal(new Set(list.map((a) => a.name)).size, list.length);
  for (const a of list) { assert.ok(a.name && a.desc && a.pay >= 10 && a.pay <= 100, a.id); assert.ok(a.desc.length <= 26, a.desc); }
  const sum = list.reduce((s, a) => s + a.pay, 0), lab = M.UPGRADES.reduce((s, u) => { for (let i = 1; i <= u.max; i++) s += u.base * i; return s; }, 0);
  assert.ok(sum < lab * 0.6, `업적만으로 연구소를 다 채우지는 못한다: ${sum}/${lab}`);
});

test('업적: 예전 저장의 달성 기록은 이름이 바뀌지 않는다', () => {
  for (const id of ['win', 'boss', 'head', 'combo', 'elite', 'clean', 'canyon', 'city', 'endless', 'sss', 'thousand']) assert.ok(F.ACHIEVEMENTS.some((a) => a.id === id), id);
});

test('업적: 전장·난이도·속도·포탑 조건을 가려낸다', () => {
  let r = ids(F.record(null, won({ map: 'field', difficulty: 'normal' }))); assert.ok(r.includes('win') && r.includes('plain') && !r.includes('hero') && !r.includes('fast') && !r.includes('nofort') && !r.includes('clean'));
  r = ids(F.record(null, won({ map: 'field', difficulty: 'nightmare' }))); assert.ok(r.includes('hero') && r.includes('nightmare'));
  r = ids(F.record(null, won({ difficulty: 'normal' }, (g) => { g.t = g.over.time = 500; g.stats.built = 0; g.stats.deaths = 0; }))); assert.ok(r.includes('fast') && r.includes('nofort') && r.includes('clean'));
  r = ids(F.record(null, won({ difficulty: 'easy' }, (g) => { g.t = g.over.time = 500; }))); assert.ok(!r.includes('fast'), '신병 난이도의 빠른 승리는 세지 않는다');
  r = ids(F.record(null, won({}, (g) => { g.stats.built = 0; g.pads[0].lv = 1; }))); assert.ok(!r.includes('nofort'), '처음부터 깔린 포탑도 포탑이다');
  r = ids(F.record(null, won({}, (g) => { g.over.win = false; g.pads.slice(0, 4).forEach((p) => { p.lv = 3; }); g.stats.evos = 3; g.stats.shatters = 20; g.p.perks = { shatter: 1, link: 1, mine: 1 }; g.stats.tasks = 1; }))); for (const id of ['fort', 'evo', 'evo3', 'mix', 'shatter', 'task']) assert.ok(r.includes(id), id);
  const d = won({}); d.daily = { day: '2026-12-24' }; assert.ok(ids(F.record(null, d)).includes('daily'));
});

test('등급: SSS 는 보통 승리로는 나오지 않고, 잘 싸운 정예나 영웅 승리에서 나온다', () => {
  const play = (diff, stats, core, t) => F.rating(won({ difficulty: diff }, (g) => { Object.assign(g.stats, { kills: 800, heads: 60, deaths: 3, towers: 4 }, stats); g.core.hp = g.core.max * core; g.t = g.over.time = t; })).grade;
  assert.equal(play('easy', {}, 1, 560), 'A'); assert.ok(['S', 'SS'].includes(play('normal', {}, 0.9, 660)));
  assert.equal(play('normal', { heads: 220, deaths: 0 }, 1, 560), 'SSS'); assert.equal(play('hard', { deaths: 8 }, 0.8, 900), 'SSS');
});

test('기록: 누적 수치를 모두 세고, 무한 모드로 이어도 두 번 세지 않는다', () => {
  const g = won({}, (q) => Object.assign(q.stats, { kills: 200, heads: 40, bosses: 4, elites: 9, tasks: 3 }));
  let t = F.record(null, g).total; assert.deepEqual([t.games, t.wins, t.kills, t.heads, t.bosses, t.elites, t.tasks], [1, 1, 200, 40, 4, 9, 3]);
  F.goEndless(g); Object.assign(g.stats, { kills: 250, heads: 45, tasks: 4 }); g.over = { win: false };
  t = F.record(t, g).total; assert.deepEqual([t.games, t.wins, t.kills, t.heads, t.tasks], [1, 1, 250, 45, 4]);
});

test('기록: 예전 저장과 깨진 저장도 읽는다', () => {
  let t = F.record({ games: 5, wins: 2, kills: 990, bestWave: 12, got: ['win'] }, won({}, (g) => { g.stats.kills = 20; g.stats.heads = 7; }));
  assert.equal(t.total.kills, 1010); assert.equal(t.total.heads, 7); assert.ok(ids(t).includes('thousand') && !ids(t).includes('win'));
  t = F.record({ kills: 'x', got: null, heads: -3 }, won({}, (g) => { g.stats.kills = 20; })); assert.equal(t.total.kills, 20); assert.ok(t.total.got.includes('win'));
  t = F.totals('엉뚱한 값'); assert.equal(t.games, 0); assert.deepEqual(t.got, []);
});

test('기록: 누적 업적은 얼마나 왔는지 보여 준다', () => {
  const t = F.totals({ kills: 400, wins: 3 }), at = (id) => F.ACHIEVEMENTS.find((a) => a.id === id).at(t);
  assert.deepEqual(at('thousand'), [400, 1000]); assert.deepEqual(at('veteran'), [3, 10]);
});

test('업적 보상: 한 번만 주고, 예전에 달성한 것도 소급해서 준다', () => {
  const s = M.load(null), pay = (id) => F.ACHIEVEMENTS.find((a) => a.id === id).pay;
  let r = M.claim(F, s, ['win', 'boss', '없는 업적']); assert.equal(r.shards, pay('win') + pay('boss')); assert.equal(r.count, 2); assert.equal(s.shards, r.shards); assert.equal(s.earned, r.shards);
  assert.equal(M.claim(F, s, ['win', 'boss']).shards, 0);
  const back = M.load(JSON.stringify(s)); assert.equal(M.claim(F, back, ['win', 'boss']).shards, 0, '저장했다 읽어도 다시 주지 않는다');
  r = M.claim(F, back, ['win', 'boss', 'head']); assert.equal(r.shards, pay('head')); assert.deepEqual(r.fresh.map((a) => a.id), ['head']);
  assert.equal(M.claim(F, M.load('{"ach":"깨짐"}'), ['win']).shards, pay('win'));
  assert.equal(M.claim(F, M.load(null), undefined).shards, 0);
});

/* ---- 웨이브 사이의 임무 ---- */
const rest = (wave, seed) => { const g = F.createGame({ seed: seed || 1 }); g.wave = wave; g.queue = []; g.waveT = 6; g.p.hitT = 0; return g; };
// 원하는 임무가 나오는 씨앗을 찾는다
const offer = (id) => { for (let s = 1; s < 60; s++) { const g = rest(2, s); run(g, 0.2); if (g.task && g.task.id === id) return g; } throw new Error(id + ' 임무가 나오지 않는다'); };

test('임무: 2웨이브를 막은 뒤부터 쉬는 동안 하나씩 나오고, 거대 개체 웨이브 앞에는 나오지 않는다', () => {
  for (const [wave, on] of [[0, false], [1, false], [2, true], [3, false], [5, true], [7, false]]) { const g = rest(wave); if (wave > 4) g.stage = 1; run(g, 0.2); assert.equal(!!g.task, on, `웨이브 ${wave}`); }
  const g = rest(2); g.lesson = true; run(g, 0.2); assert.equal(g.task, null, '첫 판 안내 중에는 끼어들지 않는다');
  const seen = new Set(); for (let s = 1; s < 60; s++) { const q = rest(2, s); run(q, 0.2); seen.add(q.task.id); } assert.deepEqual([...seen].sort(), ['guard', 'head', 'scout']);
});

test('임무 · 정찰체: 공격하지 않고, 잡으면 광석을 주며, 놓치면 조용히 떠난다', () => {
  let g = offer('scout'); const e = g.enemies.find((q) => q.scout), before = g.p.credits;
  assert.ok(e && e.elite); assert.equal(F.taskView(g).id, 'scout');
  g.hold = true; run(g, 5); assert.equal(g.p.hp, g.p.max); assert.equal(g.p.sh, g.p.maxSh); assert.equal(g.core.hp, g.core.max);
  const pay = F.taskView(g).pay; F.hitEnemy(g, e, 1e6, false, false, g.p, 'gun'); F.step(g, 1 / 30, {});
  assert.ok(g.p.credits >= before + pay); assert.equal(g.stats.tasks, 1); assert.equal(g.task, null);
  g = offer('scout'); g.hold = true; g.allies = []; const had = g.p.credits; run(g, 45);
  assert.equal(g.task, null); assert.equal(g.stats.tasks, 0); assert.ok(!g.enemies.some((q) => q.scout), '떠난 뒤에는 남지 않는다'); assert.equal(g.p.credits, had); assert.equal(g.core.hp, g.core.max);
});

test('임무 · 버티기: 다음 웨이브가 오면 시작하고, 보호막은 닳아도 되지만 체력이 깎이면 끝난다', () => {
  const quiet = (g) => { for (const e of g.enemies) e.hp = 0; g.queue = ['crawler']; g.spawnT = 99; };
  let g = offer('guard'); const left = F.taskView(g).left; assert.ok(F.taskView(g).wait, '쉬는 동안에는 시간이 가지 않는다'); run(g, 3); assert.equal(F.taskView(g).left, left);
  quiet(g); run(g, 2); assert.ok(F.taskView(g).left < left); F.hurtPlayer(g, 3, 0, 0); run(g, 1); assert.ok(g.task, '보호막 피해는 괜찮다');
  run(g, left); assert.equal(g.stats.tasks, 1);
  g = offer('guard'); quiet(g); run(g, 1); g.p.sh = 0; F.hurtPlayer(g, 5, 0, 0); run(g, 0.1); assert.equal(g.task, null); assert.equal(g.stats.tasks, 0);
});

test('임무 · 약점: 정해진 수만큼 머리를 맞히면 끝난다', () => {
  const g = offer('head'), v = F.taskView(g); g.queue = ['crawler']; g.spawnT = 99; run(g, 0.2); g.stats.headHits += v.goal - 1; run(g, 0.1); assert.equal(F.taskView(g).have, v.goal - 1);
  g.stats.headHits++; run(g, 0.1); assert.equal(g.stats.tasks, 1); assert.equal(g.task, null);
});

test('임무: 무시해도 웨이브와 방어탑이 막히지 않고, 자동 조종도 몇 개는 해낸다', () => {
  let done = 0;
  for (let s = 1; s <= 6; s++) { const g = F.createGame({ seed: s, difficulty: 'easy' }); for (let i = 0; i < 30 * 60 * 20 && !g.over; i++) { g.ev.length = 0; F.step(g, 1 / 30, F.bot(g, 0.6)); } assert.ok(g.over && g.over.win, `씨앗 ${s}`); done += g.stats.tasks; }
  assert.ok(done >= 12, `임무 ${done}개`);
});

test('새 보스·장치·적·정비소의 업적은 제 조건에서만 열린다', () => {
  const g = F.createGame({ map: 'city', seed: 2 }), got = () => F.record(null, Object.assign({}, g)).fresh.map((a) => a.id), hit = (e) => F.hitEnemy(g, e, 1e9, false, false, null, 'gun'); g.wave = 4; for (const id of ['moth', 'dark', 'gear', 'flank', 'spend']) assert.ok(!got().includes(id), id);
  const e = F.spawnEnemy(g, 'boss', 0, -30); assert.equal(e.variant, 'moth'); g.stats.darkHits = 1; hit(e); assert.ok(got().includes('moth') && !got().includes('dark')); g.stats.darkHits = 0; assert.ok(got().includes('dark'));
  g.stats.gear = 30; g.stats.spent = 8000; assert.ok(got().includes('gear') && got().includes('spend'));
  for (let i = 0; i < 8; i++) { const q = F.spawnEnemy(g, 'gate', 0, -10); F.hitEnemy(g, q, 1e9, false, false, { x: 0, z: 9 }, 'gun'); } assert.ok(!got().includes('flank'), '정면으로 뚫은 것은 세지 않는다');
  for (let i = 0; i < 8; i++) { const q = F.spawnEnemy(g, 'gate', 0, -10); F.hitEnemy(g, q, 1e9, false, false, { x: 0, z: -30 }, 'gun'); } assert.ok(got().includes('flank'));
});

test('쓰러진 까닭을 모아 두고, 저마다 짧은 이름이 있다', () => {
  const g = F.createGame({ seed: 2 }); F.hurtPlayer(g, 1e6, 0, 0, 'vent'); assert.deepEqual(g.stats.why, { vent: 1 }); for (const k of Object.keys(F.WHY)) assert.notEqual(F.byName(k), '알 수 없음', k);
  const old = F.totals({ games: 3, kills: 10, got: ['win'] }); assert.equal(old.gear, 0); assert.deepEqual(old.got, ['win']);
});
