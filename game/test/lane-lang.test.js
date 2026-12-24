// 영어 지원: 한국어 글이 열쇠다. 빠진 번역과 어긋난 자리표시를 여기서 잡는다
const test = require('node:test'), assert = require('node:assert'), { all, inCode, HAN } = require('../tools/lang.js'), EN = require('../js/lane-en.js'), LANG = require('../js/lane-lang.js');

test('모든 글에 영어가 있고, 쓰지 않는 영어는 없다', () => {
  const keys = all(); assert.ok(keys.length > 600, `${keys.length}개`); assert.deepEqual(keys.filter((k) => EN[k] === undefined), [], '영어가 없다'); assert.deepEqual(Object.keys(EN).filter((k) => !keys.includes(k)), [], '이제 쓰지 않는다');
});
test('영어에 한글이 남지 않고, 끼워 넣는 값과 태그가 그대로다', () => {
  const holes = (s) => (s.match(/\{\d+\}/g) || []).sort().join(), tags = (s) => (s.match(/<[^>]+>/g) || []).map((t) => t.replace(/"[^"]*"/g, '')).sort().join();
  for (const [k, v] of Object.entries(EN)) { assert.ok(!HAN.test(v), v); assert.equal(holes(v), holes(k), k); assert.equal(tags(v), tags(k), k); assert.equal(/^\s/.test(v), /^\s/.test(k), `앞 빈칸: ${k}`); assert.equal(/\s$/.test(v), /\s$/.test(k), `뒤 빈칸: ${k}`); }
});
test('코드에서 겹친 글도 찾아낸다', () => {
  assert.deepEqual(inCode("x = ko`가 ${a ? ko('나') : `b${ko`다${1}`}`} 라` + ko('마\\'바');"), ['가 {0} 라', '나', '다{0}', "마'바"]);
});
test('한국어는 적힌 그대로, 영어는 값을 끼워 넣어 돌려준다', () => {
  const { ko } = LANG, n = 3, f = () => ko`막타 ${n}번`; assert.equal(f(), '막타 3번'); assert.equal(ko('귀환'), '귀환'); assert.equal(ko.big(12000), '1.2만');
  LANG.lang = 'en'; try { assert.equal(f(), '3 last hits'); assert.equal(f(), '3 last hits'); assert.equal(ko('귀환'), 'Recall'); assert.equal(ko.big(12000), '12k'); assert.equal(LANG.word('숫자패드 4'), 'Num 4'); assert.deepEqual(LANG.data({ a: { name: '세라 대령', n: 1 }, b: ['영웅'] }), { a: { name: 'Colonel Sera', n: 1 }, b: ['Hero'] }); assert.equal(ko('없는 글'), '없는 글'); } finally { LANG.lang = 'ko'; }
});
test('영어로 싸우던 판을 한국어로 이어도 이름이 돌아온다', () => {
  const S = require('../js/sim.js'), SAVE = require('../js/lane-save.js'), g = S.createGame({ faction: 'spore', enemy: 'crystal', difficulty: 'normal', seed: 3 }); for (let i = 0; i < 300; i++) S.step(g, 1 / 30);
  const ids = JSON.stringify(g.sides.map((s) => [s.style, s.cards, s.hero.id])), names = () => g.sides.flatMap((s) => [s.f.name, s.f.hero.name, s.f.hero.skills[0].name, s.f.units[0].name]), was = names(); assert.ok(was.every((n) => HAN.test(n)), was.join());
  const D = require('../js/data.js'); LANG.lang = 'en'; try { LANG.data(D); LANG.data(g); assert.ok(names().every((n) => !HAN.test(n)), names().join()); assert.ok(SAVE.unpack(SAVE.pack(g, {}))); } finally { LANG.lang = 'ko'; LANG.data(D); LANG.data(g); }
  assert.deepEqual(names(), was); assert.equal(JSON.stringify(g.sides.map((s) => [s.style, s.cards, s.hero.id])), ids);
});
test('설명에 적힌 수가 한국어와 영어에서 같다', () => {
  const T = EN.text || EN.EN || EN, WORD = { one: 1, two: 2, twice: 2, three: 3 }, num = (s) => (s.match(/\d+(\.\d+)?|\b(one|two|twice|three)\b/gi) || []).map((n) => WORD[n.toLowerCase()] || Number(n)).sort((a, b) => a - b).join(), digits = (s) => (s.match(/\d+(\.\d+)?/g) || []).map(Number).sort((a, b) => a - b).join();
  const bad = [], seen = new Set(); (function walk(v) { if (typeof v === 'string') { if (HAN.test(v) && /\d/.test(v) && !seen.has(v)) { seen.add(v); const e = T[v]; if (e !== undefined && digits(e) !== digits(v) && num(e) !== num(v)) bad.push(`${v} → ${e}`); } } else if (v && typeof v === 'object') Object.values(v).forEach(walk); })(require('../js/data.js'));
  assert.ok(seen.size > 50); assert.deepEqual(bad, []);
});
test('끼워 넣은 말의 받침에 맞춰 조사를 고른다', () => {
  const { ko } = LANG, f = (n) => ko`${n}(으)로 승리`; assert.deepEqual(['철갑 연합', '수정 성좌', '전투 돌격대', '물'].map(f), ['철갑 연합으로 승리', '수정 성좌로 승리', '전투 돌격대로 승리', '물로 승리']);
  assert.equal(ko`${'포자 군락'}이(가) 왔다`, '포자 군락이 왔다'); assert.equal(ko`${'수정 성좌'}이(가) 왔다`, '수정 성좌가 왔다'); assert.equal(ko`<b>${'서리 갑옷'}</b>을(를) 얻었다`, '<b>서리 갑옷</b>을 얻었다'); assert.equal(ko`광석 ${520}(으)로`, '광석 520으로'); assert.equal(ko`광석 ${507}(으)로`, '광석 507로'); assert.equal(ko`표시된 곳(원)으로 ${1}`, '표시된 곳(원)으로 1');
  for (const s of require('../js/data.js').STAGES.map((q) => q.story)) assert.ok(!/\((으|가|를|는)\)/.test(s)); LANG.lang = 'en'; try { assert.ok(!/[가-힣]/.test(ko`${'Iron Accord'}(으)로 승리`)); } finally { LANG.lang = 'ko'; }
});
