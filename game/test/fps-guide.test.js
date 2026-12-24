// 전투 중 알림 순서표와 첫 판 안내
const test = require('node:test');
const assert = require('node:assert');
const G = require('../js/fps-guide.js');
const tick = (n, sec) => { for (let i = 0; i < Math.round(sec * 20); i++) n.tick(0.05); };

test('긴 알림은 읽을 만큼 더 보이고, 짧은 알림은 그대로다', () => {
  const span = (text) => { const n = G.notices(); n.push('news', text); let t = 0; n.tick(0.05); while (n.now) { n.tick(0.05); t += 0.05; } return t; };
  assert.ok(Math.abs(span('웨이브 4') - G.KINDS.news.hold) < 0.1);
  const long = 'Stand by a broken field gun for a moment to repair it. It will fire at enemies'; assert.ok(span(long) >= long.length / 22, String(span(long)));
});

test('알림은 한 번에 하나만 보이고, 보스 > 웨이브 > 도움말 순서로 나온다', () => {
  const n = G.notices();
  n.push('tip', '도움말'); n.push('wave', '웨이브 4'); n.push('boss', '거대 개체');
  tick(n, 0.05); assert.equal(n.now.text, '거대 개체');
  tick(n, 1.6); assert.notEqual(n.now && n.now.text, '도움말');
  const seen = []; for (let i = 0; i < 300; i++) { n.tick(0.05); const t = n.now && n.now.text; if (t && seen[seen.length - 1] !== t) seen.push(t); }
  assert.deepEqual(seen.filter((t) => t !== '거대 개체'), ['웨이브 4', '도움말']);
  assert.equal(n.now, null);
});

test('중요한 알림이 끼어들면 도움말은 미뤘다가 처음부터 다시 보여 준다', () => {
  const n = G.notices(); let read = 0;
  n.push('tip', '도움말', { done: () => read++ });
  tick(n, 1); assert.equal(n.now.text, '도움말');
  n.push('wave', '웨이브 2'); tick(n, 0.1); assert.equal(n.now.text, '웨이브 2'); assert.equal(read, 0);
  tick(n, 4); assert.equal(n.now.text, '도움말');
  tick(n, 5); assert.equal(read, 1); assert.equal(n.now, null);
});

test('늦어진 알림과 이미 맞지 않는 도움말은 건너뛴다', () => {
  const n = G.notices(); let need = true, read = 0;
  for (let i = 0; i < 6; i++) n.push('boss', '경고 ' + i);
  n.push('wave', '웨이브 3'); n.push('tip', '포탑을 지으세요', { ok: () => need, done: () => read++ });
  need = false; const seen = new Set(); for (let i = 0; i < 600; i++) { n.tick(0.05); if (n.now) seen.add(n.now.text); }
  assert.ok(seen.has('경고 0')); assert.ok(!seen.has('웨이브 3')); assert.ok(!seen.has('포탑을 지으세요')); assert.equal(read, 0);
});

test('같은 알림이 겹쳐 들어와도 한 번만 보여 준다', () => {
  const n = G.notices(); n.push('wave', '웨이브 1'); n.push('wave', '웨이브 1'); tick(n, 0.5); n.push('wave', '웨이브 1');
  tick(n, 2.6); assert.equal(n.now, null);
});

test('같은 중요도의 새 알림이 기다리면 앞의 알림을 짧게 줄인다', () => {
  const n = G.notices(); n.push('wave', '가'); tick(n, 0.2); n.push('wave', '나');
  tick(n, 0.6); assert.equal(n.now.text, '가'); tick(n, 0.9); assert.equal(n.now.text, '나');
  n.clear(); assert.equal(n.now, null); tick(n, 1); assert.equal(n.now, null);
});

/* ---- 첫 판 안내 ---- */
const F = require('../js/fps-sim.js');
const game = () => { const g = F.createGame({ seed: 7 }); g.core.cool = 1e9; return g; };
const go = (t, g, sec, input) => { const done = []; for (let i = 0; i < sec * 60; i++) { if (t.step(g, 1 / 60)) done.push(1); F.step(g, 1 / 60, typeof input === 'function' ? input() : input); g.ev.length = 0; if (g.choice) F.choose(g, 0); } return done.length; };
const aimAt = (g, e, k) => { const p = g.p; p.yaw = Math.atan2(-(e.x - p.x), -(e.z - p.z)); p.pitch = Math.atan2(e.y + e.h * k - p.y - 1.7, Math.hypot(e.x - p.x, e.z - p.z)); };

test('첫 판 안내: 이동 → 사격 → 머리 → 포탑 → 보급 → 전진을 직접 해야 넘어가고, 그동안 첫 웨이브는 기다린다', () => {
  const g = game(), t = G.guide(F); t.begin(g);
  assert.equal(t.view(g).id, 'move'); go(t, g, 12, {}); assert.equal(t.view(g).id, 'move'); assert.equal(g.wave, 0);
  go(t, g, 2.5, { mz: 1 }); assert.equal(t.view(g).id, 'shoot'); go(t, g, 2, {});
  assert.ok(g.enemies.length > 0, '연습할 적이 나온다');
  go(t, g, 25, () => { const e = g.enemies[0]; if (e) aimAt(g, e, 0.4); return { fire: !!e }; });
  assert.equal(t.view(g).id, 'head'); assert.equal(g.stats.headHits, 0); go(t, g, 2, {});
  go(t, g, 6, () => { const e = g.enemies[0]; if (e) aimAt(g, e, 0.92); return { fire: !!e }; });
  assert.equal(t.view(g).id, 'build'); assert.equal(g.wave, 0); assert.ok(t.target(g));
  g.p.x = 12; g.p.z = -4; assert.ok(F.build(g)); go(t, g, 0.1, {});
  assert.equal(g.hold, false); assert.equal(t.view(g), null, '웨이브 중에는 보급 안내를 미룬다');
  g.enemies = []; g.wave = 1; g.waveT = 3; g.queue = []; go(t, g, 0.1, {});
  assert.equal(t.view(g).id, 'supply'); assert.ok(g.p.credits >= 200); go(t, g, 5, {}); assert.equal(g.wave, 1, '고르는 동안 다음 웨이브가 기다린다');
  assert.ok(F.buy(g, 3)); go(t, g, 0.1, {}); assert.equal(g.hold, false); assert.equal(t.view(g), null); assert.equal(t.early, false);
  g.tower.open = true; go(t, g, 0.1, {}); assert.equal(t.view(g).id, 'push');
  g.stage = 1; assert.equal(t.step(g, 0.1), true); assert.equal(t.on, false);
});

test('첫 판 안내: 먼저 해낸 것은 차례가 오면 바로 넘어간다', () => {
  const g = game(), t = G.guide(F); t.begin(g);
  g.stats.kills = 3; g.stats.headHits = 4; g.pads[0].lv = 1; g.stats.built = 1;
  go(t, g, 3, { mz: 1 }); assert.equal(t.view(g), null); assert.equal(g.hold, false);
});

test('첫 판 안내: 한 단계씩 건너뛰거나 한꺼번에 끌 수 있고, 끄면 웨이브가 바로 이어진다', () => {
  const g = game(), t = G.guide(F); t.begin(g);
  t.skip(g); assert.equal(t.view(g).id, 'shoot'); t.skip(g); t.skip(g); assert.equal(t.view(g).id, 'build');
  t.end(g); assert.equal(t.on, false); assert.equal(t.view(g), null); assert.equal(g.hold, false);
  go(t, g, 6, {}); assert.equal(g.wave, 1);
});

test('첫 판 안내: 보급을 고르지 않아도 30초 뒤에는 웨이브가 이어진다', () => {
  const g = game(), t = G.guide(F); t.begin(g); for (let i = 0; i < 4; i++) t.skip(g);
  g.wave = 1; g.waveT = 2; go(t, g, 29, {}); assert.equal(g.wave, 1); go(t, g, 5, {}); assert.equal(g.wave, 2);
});

test('첫 판 안내의 말은 쓰는 장치와 바뀐 키를 따른다', () => {
  const S = require('../js/settings.js'), U = require('../js/fps-ui.js'), P = require('../js/gamepad.js');
  const s = S.create({ getItem: () => null, setItem() {} }), pad = P.create(() => [], U.PADS), k = U.controls(s, F, { touch: false, pad }), h = U.controls(s, F, { touch: true, pad });
  s.bind('fps.build', 'KeyT'); assert.match(G.say('build', k, true), /\[T\]/); assert.match(G.say('move', k, true), /W A S D/);
  k.usePad = true; assert.match(G.say('build', k, true), /\[Y\]/); assert.match(G.say('shoot', k, true), /RT/); assert.match(G.say('move', k, true), /스틱/);
  for (const id of G.STEPS) { assert.doesNotMatch(G.say(id, h, true), /\[|undefined/); assert.ok(G.say(id, h, true).length <= 40, G.say(id, h, true)); }
  assert.notEqual(G.say('shoot', h, true), G.say('shoot', h, false)); // 자동 사격이 꺼져 있으면 사격 단추를 알려 준다
});
