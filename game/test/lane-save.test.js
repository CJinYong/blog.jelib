// 싸우던 판 이어하기: 전투 상태를 글로 바꿨다가 되살려도 똑같이 흘러가야 한다
const test = require('node:test'), assert = require('node:assert');
const S = require('../js/sim.js'), D = require('../js/data.js'), SAVE = require('../js/lane-save.js');
const run = (g, sec) => { const end = g.t + sec; while (g.t < end && !g.over) { S.step(g, 1 / 30); g.fx.length = 0; } return g; };
const look = (g) => JSON.stringify([g.t, g.seed, g.waveN, g.nextId, g.sides.map((s) => [s.gold, s.cards, s.stats, s.eco, s.atkUp]), g.ents.map((e) => [e.id, e.type, e.x, e.y, e.hp, e.sh]), g.pending.length, g.zones.length, g.over]);

test('되살린 전투는 원래 전투와 똑같이 이어진다', () => {
  for (const [faction, enemy, map, rules, sec] of [['iron', 'spore', 'plain', null, 95], ['spore', 'crystal', 'rift', null, 340], ['crystal', 'iron', 'frost', null, 200], ['iron', 'spore', 'orbit', null, 240], ['iron', 'crystal', 'rift', { horde: true }, 150]]) {
    const g = run(S.createGame({ faction, enemy, map, seed: 9, autoplay: true, rules: rules || undefined }), sec); assert.equal(g.over, null);
    const c = SAVE.unpack(SAVE.pack(g, {})).g; assert.equal(look(c), look(g), map); run(g, 40); run(c, 40); assert.equal(look(c), look(g), `${map}: 이어서 40초 뒤에도 같다`);
  }
});
test('서로 가리키는 관계와 고정 자료는 그대로 이어진다', () => {
  const g = run(S.createGame({ faction: 'iron', enemy: 'spore', map: 'rift', seed: 3, autoplay: true }), 60), c = SAVE.unpack(SAVE.pack(g, {})).g;
  assert.equal(c.map, D.MAPS.rift); assert.ok(c.ents.includes(c.sides[0].hero)); assert.equal(c.sides[0].f.units, D.FACTIONS.iron.units); assert.equal(c.forts.find((f) => f.kind === 'core' && f.team === 0), c.ents.find((f) => f.kind === 'core' && f.team === 0));
});
test('함께 넣은 정보가 돌아오고, 늦은 전투도 저장 칸에 들어갈 만큼 작다', () => {
  const g = run(S.createGame({ faction: 'spore', enemy: 'crystal', seed: 4, autoplay: true }), 300), raw = SAVE.pack(g, { mode: 'stage', stage: 's3', n: undefined, inf: Infinity });
  const r = SAVE.unpack(raw); assert.equal(r.extra.mode, 'stage'); assert.equal(r.extra.stage, 's3'); assert.equal(r.extra.inf, Infinity); assert.ok(raw.length < 400000, `${raw.length}자`);
});
test('깨졌거나, 오래됐거나, 다른 판의 저장은 조용히 버린다', () => {
  const g = run(S.createGame({ faction: 'iron', enemy: 'spore', seed: 4 }), 20), raw = SAVE.pack(g, {}, 1e12);
  assert.ok(SAVE.unpack(raw, 1e12 + 1000)); assert.equal(SAVE.unpack(raw, 1e12 + 8 * 864e5), null);
  for (const bad of [null, '', '{', '[]', '{}', raw.slice(0, 300), raw.replace(/"sig":"[^"]*"/, '"sig":"x"'), raw.replace(/"o":\[/, '"o":[7,'), JSON.stringify(Object.assign(JSON.parse(raw), { o: [[0, [99999]]] }))]) assert.equal(SAVE.unpack(bad, 1e12), null, String(bad).slice(0, 40));
});
test('화면이 붙여 둔 것이나 함수는 저장하지 않는다', () => {
  const g = S.createGame({ faction: 'iron', enemy: 'spore', seed: 4 }); class Mesh { constructor() { this.big = [1, 2, 3]; } } g.ents[0].mesh = new Mesh(); g.ents[0].cb = () => 1; g.fx.push({ type: 'hit' });
  const c = SAVE.unpack(SAVE.pack(g, {})).g; assert.equal(c.ents[0].mesh, null); assert.equal(c.ents[0].cb, null); assert.deepEqual(c.fx, []);
});
