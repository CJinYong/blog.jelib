// 원정 이야기와 기록 옮기기
const test = require('node:test'), assert = require('node:assert'), D = require('../js/data.js'), M = require('../js/lane-meta.js'), ST = require('../js/lane-story.js');
const at = (no) => D.STAGES.find((s) => s.no === no);

test('장마다 여는 이야기와 맺는 이야기가 있고, 나오는 지휘관은 실제로 있다', () => {
  assert.equal(ST.STORY.length, new Set(D.STAGES.map((s) => s.chapter)).size);
  for (const c of ST.STORY) { for (const k of ['open', 'close']) { assert.ok(c[k].length >= 2 && c[k].length <= 4); for (const l of c[k]) assert.ok(l.length > 8 && l.length <= 70, `${l.length} ${l}`); } for (const id of c.cast) assert.ok(D.HEROES[id], id); }
});
test('여는 이야기는 그 장의 첫 단계를 처음 시작할 때, 맺는 이야기는 마지막 단계를 처음 이겼을 때 한 번만', () => {
  const p = M.load({}); assert.equal(ST.due(p, at('1-1').id, 'open'), 0); assert.equal(ST.due(p, at('1-2').id, 'open'), -1); assert.equal(ST.due(p, at('2-1').id, 'open'), 1);
  ST.mark(p, 0, 'open'); assert.equal(ST.due(p, at('1-1').id, 'open'), -1); assert.equal(ST.due(M.load(JSON.stringify(p)), at('1-1').id, 'open'), -1, '저장해도 남는다');
  assert.equal(ST.due(p, at('1-5').id, 'close'), 0); assert.equal(ST.due(p, at('1-4').id, 'close'), -1); ST.mark(p, 0, 'close'); assert.equal(ST.due(p, at('1-5').id, 'close'), -1);
});
test('예전에 이미 깬 장은 다시 묻지 않고, 다시 보기에는 나온다', () => {
  const p = M.load({ stars: { [at('1-1').id]: 1, [at('1-5').id]: 7 } }); assert.equal(ST.due(p, at('1-1').id, 'open'), -1); assert.deepEqual(ST.seen(p, 0), ['open', 'close']); assert.deepEqual(ST.seen(p, 1), []);
});
test('기록 옮기기: 코드로 바꿨다가 그대로 되살린다', () => {
  const p = M.load({ shards: 1234, xp: 900, stats: { games: 12, wins: 8 }, stars: { s1: 7, s2: 3 }, research: { [M.RESEARCH[0].id]: 2 }, mastery: { sera: 420 }, skins: { sera: 1 }, horde: { plain: 9 }, day: '2026-12-24' }), code = M.pack(p);
  assert.match(code, /^NF1\.[\w-]+\.[\w]+$/); assert.deepEqual(M.unpack(code), p); assert.deepEqual(M.unpack(`  ${code.slice(0, 30)}\n${code.slice(30)}  `), p, '줄이 바뀌거나 빈칸이 끼어도 된다');
});
test('틀린 코드는 받지 않는다: 잘린 것, 바뀐 것, 다른 글', () => {
  const code = M.pack(M.load({ shards: 50 })); for (const bad of ['', 'hello', null, code.slice(0, -4), code.slice(0, 12) + (code[12] === 'A' ? 'B' : 'A') + code.slice(13), code.replace('NF1', 'NF9'), 'NF1.e30.x']) assert.equal(M.unpack(bad), null, String(bad));
});
test('코드의 값도 저장값처럼 걸러진다', () => { const p = M.load({}); p.research[M.RESEARCH[0].id] = 99; p.stars.s1 = 7; const q = M.unpack(M.pack(p)); assert.equal(q.research[M.RESEARCH[0].id], M.RESEARCH[0].max); });
