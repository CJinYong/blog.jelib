// 결과 그림에 들어갈 글: 어떤 판이든 빈칸이나 잘못된 글이 없어야 한다
const test = require('node:test'), assert = require('node:assert');
const S = require('../js/sim.js'), M = require('../js/lane-meta.js'), D = require('../js/data.js'), C = require('../js/lane-card.js');
function play(o, ctx, sec) { const g = S.createGame(Object.assign({ faction: 'iron', enemy: 'spore', autoplay: true, seed: 4 }, o)); for (let i = 0; i < 30 * sec && !g.over; i++) { S.step(g, 1 / 30); g.fx.length = 0; } return M.summary(g, ctx); }
const clean = (f) => { const all = JSON.stringify(f); assert.ok(!/undefined|NaN|null|\[object/.test(all), all); for (const k of ['title', 'where', 'verdict', 'grade', 'hero', 'score', 'file']) assert.ok(String(f[k]).trim(), k); };

test('자유 전투, 원정, 무한 방어의 결과를 글로 옮긴다', () => {
  const a = C.facts(play({ map: 'rift' }, { mode: 'free' }, 90), '승리!'); clean(a); assert.equal(a.tiles.length, 4); assert.match(a.where, /불타는 균열|균열/); assert.equal(a.verdict, '승리!');
  const st = D.STAGES[2], b = C.facts(play({}, { mode: 'stage', stage: st.id }, 60), '승리!', { bits: 0b101 }); clean(b); assert.ok(b.where.includes(st.no) && b.where.includes(st.name)); assert.deepEqual(b.stars, [true, false, true]);
  const r = play({ rules: { horde: true } }, { mode: 'horde' }, 120), c = C.facts(r, '7번째 물결까지 버텼습니다'); clean(c); assert.equal(c.stars, undefined); assert.ok(c.tiles.some(([, v]) => v === String(r.wave)), JSON.stringify(c.tiles));
});
test('고른 전술 카드는 이름으로, 많아도 네 장까지 적는다', () => { const r = Object.assign(play({}, { mode: 'free' }, 10), { cards: D.CARDS.slice(0, 7).map((c) => c.id) }), f = C.facts(r, '승리'); assert.equal(f.cards.length, 4); assert.equal(f.cards[0].name, D.CARDS[0].name); assert.equal(f.more, 3); });
test('그림 파일 이름에는 파일에 쓸 수 없는 글자가 없다', () => { const f = C.facts(play({}, { mode: 'free' }, 5), '패배'); assert.match(f.file, /^[\w.-]+\.png$/); });
test('성운 리그의 결과에는 새 리그 이름을, 막 올랐으면 승격을 적는다', () => {
  const r = Object.assign(play({}, { mode: 'league', pts: 1185 }, 20), { win: true, grade: 'S' }), p = M.load({ league: { pts: 1185, n: 4 } }), pay = M.settle(p, r), f = C.facts(r, '승리!', pay); clean(f); assert.equal(f.verdict, 'S 리그로 승격!'); assert.ok(f.where.startsWith('S 리그 3단계')); const again = C.facts(r, '승리!', M.settle(p, r)); assert.equal(again.verdict, '승리!'); clean(C.facts(r, '승리!'));
});
