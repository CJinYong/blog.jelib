// 다시 보기: 시작 조건과 명령만 적어 두면 전투가 똑같이 되살아나야 한다
const test = require('node:test'), assert = require('node:assert');
const S = require('../js/sim.js'), D = require('../js/data.js'), SAVE = require('../js/lane-save.js'), P = require('../js/lane-replay.js');
const look = (g) => JSON.stringify([g.t, g.seed, g.waveN, g.nextId, g.sides.map((s) => [s.gold, s.cards, s.stats, s.eco, s.atkUp]), g.ents.map((e) => [e.id, e.type, e.x, e.y, e.hp, e.sh]), g.zones.length, g.over]);
const rnd = (s) => () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
// 사람 대신 아무 명령이나 내리는 손. 안 되는 명령도 섞는다
function play(o, sec, hand, cut) {
  let g = S.createGame(o), tape = P.begin(o); const end = Math.round(sec * 30);
  const order = (c) => { c = P.tidy(c); if (S.command(g, 0, c)) { P.note(tape, c); return true; } return false; };
  while (tape.n < end && !g.over) {
    if (g.sides[0].offer) { if (hand() < 0.2) order({ type: 'reroll' }); order({ type: 'card', i: Math.floor(hand() * 3) }); }
    if (hand() < 0.12) { const h = g.sides[0].hero, k = hand(), x = h.x + (hand() - 0.4) * 500, y = 380 + (hand() - 0.5) * 300; order(k < 0.35 ? { type: 'move', x, y } : k < 0.5 ? { type: 'skill', i: Math.floor(hand() * 4), x, y } : k < 0.65 ? { type: 'unit', i: Math.floor(hand() * 4) } : k < 0.75 ? { type: 'attack', id: g.ents[Math.floor(hand() * g.ents.length)].id } : k < 0.82 ? { type: 'build', slot: Math.floor(hand() * g.slots.length), i: Math.floor(hand() * 3) } : k < 0.86 ? { type: 'upgradeTower', slot: Math.floor(hand() * g.slots.length) } : k < 0.9 ? { type: 'eco' } : k < 0.93 ? { type: 'weapon' } : k < 0.95 ? { type: 'path', v: Math.floor(hand() * 3) - 1 } : k < 0.97 ? { type: 'call' } : { type: 'recall' }); }
    S.step(g, 1 / 30); tape.n++; g.fx.length = 0;
    if (cut && tape.n === cut) { const r = SAVE.unpack(SAVE.pack(g, { tape })); g = r.g; tape = r.extra.tape; } // 중간에 껐다가 이어하기
  }
  return { g, tape };
}
const GAMES = [[{ faction: 'iron', enemy: 'spore', map: 'plain', seed: 3 }, 420], [{ faction: 'spore', enemy: 'crystal', map: 'rift', seed: 8, difficulty: 'hard', heroes: ['veska', null] }, 420], [{ faction: 'crystal', enemy: 'iron', map: 'frost', seed: 5 }, 420], [{ faction: 'iron', enemy: 'spore', map: 'orbit', seed: 9 }, 300], [{ faction: 'iron', enemy: 'crystal', map: 'rift', seed: 6, rules: { horde: true } }, 300]];

test('무작위 명령으로 싸운 전투가 똑같이 되살아난다', () => {
  for (const [o, sec] of GAMES) { const { g, tape } = play(o, sec, rnd(o.seed * 77)); const r = P.player(JSON.parse(JSON.stringify(tape))); while (!r.done) r.step(); assert.equal(look(r.g), look(g), o.map); assert.ok(tape.s.length > 300, o.map); }
});
test('중간에 이어한 전투도 되살아난다', () => { const [o] = GAMES[0], { g, tape } = play(o, 240, rnd(5), 3000); const r = P.player(tape); while (!r.done) r.step(); assert.equal(look(r.g), look(g)); });
test('앞뒤로 옮겨 다녀도 그때의 상태가 나온다', () => {
  const [o] = GAMES[1], { tape } = play(o, 330, rnd(9)), at = (n) => { const r = P.player(tape); while (r.n < n) r.step(); return look(r.g); }, r = P.player(tape);
  for (const n of [5000, 1500, tape.n, 0, 4321]) { r.seek(n); while (r.seeking) r.work(5); assert.equal(r.n, n); assert.equal(look(r.g), at(n), String(n)); }
});
test('기록은 짧고, 오래된 것부터 버리며, 깨진 기록은 건너뛴다', () => {
  const { g, tape } = play(GAMES[0][0], 420, rnd(1)); assert.ok(tape.s.length < 30 * 1024, String(tape.s.length));
  let raw = ''; for (let i = 0; i < 20; i++) raw = P.add(raw, P.entry(tape, { mode: 'free', win: true, grade: 'A', time: 100 + i, faction: 'iron', enemy: 'spore', map: 'plain', log: [] }, 1000 + i)); const list = P.list(raw);
  assert.equal(list.length, P.KEEP); assert.equal(list[0].time, 119); assert.ok(P.ready(list[0])); assert.deepEqual(P.list('{'), []); assert.deepEqual(P.list(null), []); assert.deepEqual(P.list('[1,{"a":2}]'), []);
  assert.equal(P.ready(Object.assign({}, list[0], { rules: 'x' })), false, '규칙이 바뀌면 다시 볼 수 없다'); assert.equal(P.ready(Object.assign({}, list[0], { tape: null })), false); assert.ok(g);
});
test('자료의 글이 바뀌어도(언어) 규칙 지문은 같고, 숫자가 바뀌면 달라진다', () => {
  const a = P.mark(), u = D.FACTIONS.iron.units[0], name = u.name, dmg = u.dmg; u.name = 'Rifleman'; assert.equal(P.mark(true), a); u.dmg = dmg + 1; assert.notEqual(P.mark(true), a); u.dmg = dmg; u.name = name; assert.equal(P.mark(true), a);
});
