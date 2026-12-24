// 전투 소리: 무엇이 어디서 어떤 소리를 내는지 (화면·소리 장치와 무관)
const test = require('node:test'), assert = require('node:assert'), S = require('../js/sim.js'), D = require('../js/data.js'), N = require('../js/lane-sound.js');
const make = (f, e) => { const g = S.createGame({ faction: f || 'iron', enemy: e || 'spore', seed: 4 }); return g; }, view = { cam: 1600, half: 600 };

test('종족마다 쏘는 소리와 죽는 소리가 다르다', () => {
  const shots = new Set(), dies = new Set();
  for (const k in D.FACTIONS) { const g = make(k, k === 'iron' ? 'spore' : 'iron'), u = D.FACTIONS[k].units[0], e = S.spawnUnit(g, 0, u, 1600, 380), a = N.pick(g, { type: 'shot', id: e.id, x: 1600, y: 380, team: 0 }, view), b = N.pick(g, { type: 'die', id: e.id, x: 1600, y: 380, team: 0, kind: 'unit', r: 10 }, view); assert.ok(N.VOICES[a.name] && N.VOICES[b.name], a.name); shots.add(a.name); dies.add(b.name); }
  assert.equal(shots.size, 3); assert.equal(dies.size, 3);
});
test('멀수록 작고 화면 밖은 들리지 않으며, 왼쪽 일은 왼쪽에서 들린다', () => {
  const g = make(), e = S.spawnUnit(g, 0, D.FACTIONS.iron.units[0], 1600, 380), at = (x) => N.pick(g, { type: 'shot', id: e.id, x, y: 380, team: 0 }, view), mid = at(1600), edge = at(2150);
  assert.ok(Math.abs(mid.pan) < 0.01); assert.ok(edge.gain < mid.gain); assert.ok(edge.pan > 0.3 && at(1100).pan < -0.3); assert.equal(at(2600), null);
});
test('내 지휘관의 공격은 병사보다 크게 들린다', () => {
  const g = make(), h = g.sides[0].hero, e = S.spawnUnit(g, 0, D.FACTIONS.iron.units[0], 1600, 380), at = (id) => N.pick(g, { type: 'shot', id, x: 1600, y: 380, team: 0 }, view); assert.ok(at(h.id).gain > at(e.id).gain * 1.4); assert.notEqual(at(h.id).name, at(e.id).name);
});
test('전투에서 나오는 사건은 모두 아는 소리로 이어진다', () => {
  const seen = new Set(); for (const [f, e, map] of [['iron', 'spore', 'plain'], ['spore', 'crystal', 'rift'], ['crystal', 'iron', 'frost'], ['iron', 'spore', 'orbit']]) for (let h = 0; h < 2; h++) { const g = S.createGame({ faction: f, enemy: e, map, autoplay: true, seed: 5 + h, heroes: [D.FACTIONS[f].heroes[h].id, D.FACTIONS[e].heroes[h].id] }); while (!g.over && g.t < 420) { S.step(g, 1 / 20); for (const q of g.fx) { const s = N.pick(g, q, { cam: q.x, half: 600 }); if (s) { assert.ok(N.VOICES[s.name] || N.KNOWN.includes(s.name), s.name); assert.ok(s.gain > 0 && s.gain <= 1.5); seen.add(s.name); } } g.fx.length = 0; } }
  assert.ok(seen.size >= 16, [...seen].join());
});
test('소리를 더할 수 없으면 가까운 기본 소리로 대신한다', () => {
  const played = [], A = { play: (n) => played.push(n) }; N.attach(A); N.play('spit', { gain: 1 }); assert.deepEqual(played, [N.VOICES.spit.like]); for (const k in N.VOICES) assert.ok(N.KNOWN.includes(N.VOICES[k].like), k);
  const added = {}, B = { add: (n, f, l) => { added[n] = [f, l]; }, play: (n) => played.push(n) }; N.attach(B); N.play('spit', { gain: 1 }); assert.equal(played[1], 'lane_spit'); assert.equal(Object.keys(added).length, Object.keys(N.VOICES).length);
});
