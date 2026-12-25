const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const G = path.join(__dirname, '..'), html = fs.readFileSync(path.join(G, 'home.html'), 'utf8'), body = html.slice(html.indexOf('<body>')), pairs = [...body.matchAll(/<span data-ko(?: lang="en")?>([^<]*)<\/span><span data-en(?: lang="ko")?>([^<]*)<\/span>/g)].map((m) => [m[1], m[2]]);

test('소개 화면: 한국어 글마다 영어가 짝으로 있고, 부르는 파일이 모두 있다', () => {
  const n = (re) => [...body.matchAll(re)].length; assert.ok(pairs.length > 25); assert.equal(n(/<span data-ko/g), pairs.length); assert.equal(n(/<span data-en/g), pairs.length);
  for (const [ko, en] of pairs) { assert.ok(ko && en); if (ko !== 'English') { assert.match(ko, /[가-힣]/); assert.doesNotMatch(en, /[가-힣]/, en); } }
  for (const [, f] of html.matchAll(/(?:src|href|poster|content)="((?:store|icons|js)\/[^"]+|[\w-]+\.html)"/g)) assert.ok(fs.existsSync(path.join(G, f)), f); for (const [, f] of html.matchAll(/'(store\/[^']+)'/g)) assert.ok(fs.existsSync(path.join(G, f)), f);
});

test('소개 화면: 전장과 거대 개체의 이름, 작전과 무기의 수가 게임과 같다', () => {
  const EN = require('../js/fps-en.js'), F = require('../js/fps-sim.js'), flat = pairs.map((p) => p.join('|')).join('\n');
  for (const m of Object.values(F.MAPS)) assert.ok(pairs.some(([ko, en]) => ko === m.name && en === EN[m.name]), m.name);
  for (const k of ['수정 거상', '등불 나방', '빙하 가오리']) assert.ok(pairs.some(([ko, en]) => ko.includes(k) && en.includes(EN[k])), k);
  assert.match(flat, new RegExp(`작전 ${F.ops.OPS.length}개[^|]*\\|[^\\n]*${F.ops.OPS.length} operations`)); assert.equal(F.WEAPONS.length, 6); assert.equal(F.EVOS.length, 12); assert.match(flat, /무기 여섯, 진화 열둘/); assert.match(flat, /Six weapons, twelve evolutions/);
});

test('스토어 글: 작전, 별, 무기, 진화의 수가 게임과 같고 말한 그림이 있다', () => {
  const F = require('../js/fps-sim.js'), t = fs.readFileSync(path.join(G, 'store/listing.md'), 'utf8'), n = F.ops.OPS.length;
  assert.ok(t.includes(`작전 ${n}개와 별 ${n * 3}개`) && t.includes(`${n} operations with ${n * 3} stars`)); assert.ok(t.includes(`무기 ${F.WEAPONS.length}종이 ${F.EVOS.length}가지`)); assert.equal(Object.keys(F.MAPS).length, 4);
  for (const f of ['field', 'canyon', 'city', 'harbor', 'evolve', 'boss']) assert.ok(fs.existsSync(path.join(G, 'store', f + '.jpg')), f); for (const f of ['store/trailer.mp4', 'icons/icon-512.png', 'tools/fps-pack.js']) assert.ok(fs.existsSync(path.join(G, f)), f);
});
