// 장의 마지막 결전: 적 지휘관 각성. node --test
const test = require('node:test'), assert = require('node:assert'), S = require('../js/sim.js'), D = require('../js/data.js'), M = require('../js/lane-meta.js');
const make = (o) => { const g = S.createGame(Object.assign({ faction: 'iron', enemy: 'crystal', seed: 5, rules: { awaken: { hp: 1.8, dmg: 1.15, every: 9 } } }, o)); g.waveT = o && o.wave ? g.waveT : 1e9; g.bossT = 1e9; for (const s of g.sides) s.isAI = false; return g; };
const run = (g, sec, each) => { for (let i = 0; i < sec * 30 && !g.over; i++) { if (each) each(g); S.step(g, 1 / 30); } };
const raze = (g, kind) => { for (const f of g.forts.filter((q) => q.team === 1 && q.kind === kind).sort((a, b) => a.x - b.x)) { S.damage(g, g.sides[0].hero, f, 1e7); S.step(g, 1 / 30); } };

test('적 방어탑이 모두 무너지면 적 지휘관이 각성한다. 한 번만, 정해 준 판에서만', () => {
  const g = make(), foe = g.sides[1].hero, hp = foe.maxHp, dmg = foe.dmg, first = g.forts.filter((q) => q.team === 1 && q.kind === 'tower').sort((a, b) => a.x - b.x)[0]; S.damage(g, g.sides[0].hero, first, 1e7); assert.ok(!foe.wake);
  g.fx.length = 0; raze(g, 'tower'); assert.ok(foe.wake); assert.ok(Math.abs(foe.maxHp - hp * 1.8) < 1 && foe.hp > foe.maxHp * 0.98 && Math.abs(foe.dmg - dmg * 1.15) < 1e-6); assert.equal(g.fx.filter((f) => f.type === 'awaken').length, 1);
  const calm = make({ rules: {} }); raze(calm, 'tower'); assert.ok(!calm.sides[1].hero.wake);
  const lost = make(); for (const f of lost.forts.filter((q) => q.team === 0 && q.kind === 'tower').sort((a, b) => b.x - a.x)) S.damage(lost, lost.sides[1].hero, f, 1e7); assert.ok(!lost.sides[0].hero.wake && !lost.sides[1].hero.wake);
});
test('쓰러져 있었다면 바로 일어나고, 본진에 있어도 저절로 낫지 않는다', () => {
  const g = make(), foe = g.sides[1].hero; S.damage(g, g.sides[0].hero, foe, 1e7); assert.ok(foe.dead > 0); raze(g, 'tower'); assert.ok(!foe.dead && foe.wake && foe.hp > 0);
  foe.hp = foe.maxHp * 0.5; foe.x = S.BASE_X[1]; const was = foe.hp; run(g, 6); assert.ok(foe.hp <= was + 1);
});
test('살아 있는 동안 본진은 피해를 절반만 받고, 쓰러뜨리면 본래대로 돌아가 오래 일어나지 못한다', () => {
  const g = make(), me = g.sides[0].hero, foe = g.sides[1].hero, hp = foe.maxHp, core = g.forts.find((q) => q.team === 1 && q.kind === 'core'); raze(g, 'tower'); core.sh = 0;
  let a = core.hp; S.damage(g, me, core, 200); const half = a - core.hp; const gold = g.sides[0].gold; S.damage(g, me, foe, 1e7); assert.ok(!foe.wake && foe.dead >= 40); assert.ok(Math.abs(foe.maxHp - hp) < 1); assert.ok(g.sides[0].gold >= gold + 500); assert.equal(g.sides[0].stats.slain, 1); a = core.hp; S.damage(g, me, core, 200); assert.ok(Math.abs((a - core.hp) - half * 2) < 1e-6);
  run(g, 60); assert.ok(!foe.dead && !foe.wake, '다시 일어나도 각성은 없다'); assert.equal(M.summary(g, {}).slain, 1);
});
test('각성한 지휘관마다 다른 큰 기술을 쓰고, 예고를 보고 벗어나면 맞지 않는다', () => {
  const seen = new Set(); for (const id in D.HEROES) {
    const w = D.AWAKEN[id]; assert.ok(w && w.name && w.warn >= 1, id); const g = make({ enemy: D.HEROES[id].faction, heroes: ['sera', id] }), me = g.sides[0].hero, foe = g.sides[1].hero; raze(g, 'tower'); me.x = foe.x - 260; me.y = foe.y; me.hp = me.maxHp = 1e6;
    let cast = null; run(g, 14, () => { if (!cast && g.pending.length) cast = g.pending.map((p) => ({ x: p.x - foe.x, y: p.y - foe.y, r: p.radius, t: p.t })); }); assert.ok(cast && cast.length >= 1, id); assert.ok(Math.min(...cast.map((p) => p.t)) >= 1 - 1 / 30, id); seen.add(JSON.stringify(cast.map((p) => [Math.round(p.x), Math.round(p.y), p.r]))); for (const p of cast) assert.ok(p.y + foe.y > 20 && p.y + foe.y < S.H - 20);
  }
  assert.equal(seen.size, Object.keys(D.HEROES).length);
});
test('인공지능: 각성하면 물러나지 않고 본진 앞을 지킨다', () => {
  const g = make({ wave: true }), foe = g.sides[1].hero; g.sides[1].isAI = true; g.sides[1].aiT = 0; raze(g, 'tower'); foe.hp = foe.maxHp * 0.1; let away = 0; run(g, 20, () => { if (foe.dead) return; if (foe.recallT > 0 || foe.retreat) away++; if (Math.abs(foe.x - S.BASE_X[1]) > 1100) away++; }); assert.equal(away, 0);
});
test('방어전은 마지막 물결에 각성한 지휘관까지 쓰러뜨려야 끝난다', () => {
  const g = make({ rules: { horde: true, hold: 2, awaken: { hp: 1.5, dmg: 1, every: 9 } } }); g.waveT = 1; const sweep = () => { for (const e of g.ents) if (e.team === 1 && e.kind === 'unit') e.hp = 0; };
  run(g, 20, sweep); assert.ok(!g.sides[1].hero.wake && !g.over); run(g, 40, sweep); assert.equal(g.waveN, 2); assert.ok(g.sides[1].hero.wake && !g.over); S.damage(g, g.sides[0].hero, g.sides[1].hero, 1e7); run(g, 1, sweep); assert.ok(g.over && g.over.winner === 0);
});
test('장마다 마지막 단계에만 결전이 있고, 갈수록 세진다', () => {
  const l = D.STAGES.filter((s) => s.awaken); assert.deepEqual(l.map((s) => s.no), ['1-5', '2-5', '3-5', '4-5', '5-5', '6-5']); for (let i = 1; i < 4; i++) assert.ok(l[i].awaken.hp >= l[i - 1].awaken.hp); for (const s of l) assert.deepEqual(M.stageGame(s).rules.awaken, s.awaken); assert.ok(l.some((s) => s.goals.some(([k]) => k === 'slain'))); assert.ok(M.goalText(['slain', 1]) && M.goalMet({ slain: 1 }, ['slain', 1]) && !M.goalMet({ slain: 0 }, ['slain', 1]));
});
test('쓰러뜨리면 바닥에 남은 예고가 사라지고, 변신이 풀려도 각성의 휘두르기는 남는다', () => {
  const g = make({ heroes: ['sera', 'neris'] }), me = g.sides[0].hero, foe = g.sides[1].hero; raze(g, 'tower'); me.x = foe.x - 260; me.y = foe.y; me.hp = me.maxHp = 1e6; for (let i = 0; i < 400 && !g.pending.length; i++) S.step(g, 1 / 30);
  assert.ok(g.pending.length); g.pending.push({ team: 2, x: 100, y: 380, t: 5, t0: 5, radius: 10, dmg: 0 }); S.damage(g, me, foe, 1e7); S.step(g, 1 / 30); assert.deepEqual(g.pending.map((p) => p.team), [2]);
  const h = make({ enemy: 'iron', faction: 'spore', heroes: [null, 'rowan'] }), r = h.sides[1].hero; r.level = 6; raze(h, 'tower'); assert.ok(r.splash >= 60); const i = h.sides[1].f.hero.skills.findIndex((s) => s.type === 'mode'); if (i >= 0) { r.skillCd[i] = 0; S.command(h, 1, { type: 'skill', i }); assert.ok(r.mode); run(h, h.sides[1].f.hero.skills[i].dur + 1); assert.ok(!r.mode && r.splash >= 60); }
});
test('각성 장면: 내 화면에서 적 지휘관에게 갔다가 제자리로 돌아온다. 3초를 넘지 않는다', () => {
  const T = require('../js/lane-tour.js'), t = T.wake({ from: 900, x: 2800, name: '네리스', blow: '시간 붕괴', hold: false }); assert.ok(t.dur <= 3.2 && t.cue > 0.3 && t.cue < t.dur - 1); let was = t.at(0); assert.ok(Math.abs(was.x - 900) < 1e-6 && Math.abs(was.zoom - 1) < 1e-6);
  assert.ok(Math.abs(t.at(t.cue).x - 2800) < 30 && t.at(t.cue + 0.3).say.join(' ').includes('네리스')); for (let s = 0; s <= t.dur; s += 1 / 60) { const q = t.at(s); assert.ok(Math.abs(q.zoom - was.zoom) < 0.03); was = q; } const e = t.at(t.dur); assert.ok(e.end && Math.abs(e.x - 900) < 1e-6 && Math.abs(e.zoom - 1) < 1e-6);
  assert.notEqual(T.wake({ from: 0, x: 9, name: 'a', blow: 'b', hold: true }).at(1).say[1], T.wake({ from: 0, x: 9, name: 'a', blow: 'b' }).at(1).say[1]);
});
test('졌을 때는 각성을 어떻게 넘을지 짚어 주고, 쓰러뜨린 수는 도전 과제로 쌓인다', () => {
  const g = make(); raze(g, 'tower'); g.t = 600; const r = M.summary(g, { mode: 'stage', stage: 's5' }); r.win = false; assert.ok(r.awoke && /각성/.test(M.advice(r))); r.slain = 1; assert.ok(!/각성/.test(M.advice(r)));
  const p = M.load(null), a = M.ACHIEVEMENTS.find((q) => q.id === 'slain5'); p.stats.slain = 4; assert.deepEqual(a.at(p), [4, 5]); assert.equal(M.load(JSON.stringify({ stats: { wins: 3 } })).stats.slain, 0);
});
