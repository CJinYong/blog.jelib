const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm'), F = require('../js/fps-sim.js');

// 화면 없이 부품 목록만 만들어 본다. 모양을 만드는 함수는 받은 수가 멀쩡한지만 확인한다
function load() {
  const sound = (v) => { if (typeof v === 'number') assert.ok(Number.isFinite(v)); else if (Array.isArray(v)) v.forEach(sound); }, make = (...a) => { sound(a); return { made: true }; };
  const win = { NF_KIT: Object.fromEntries(['box', 'slab', 'turn', 'tube', 'ring', 'blob', 'gem'].map((k) => [k, make])) }; vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../js/fps-evos.js'), 'utf8'), { window: win, Math, Object }); return { ...win.NF_EVOS, sound };
}

test('진화 모습: 진화 열둘에 저마다 다른 빛과 부품이 있다', () => {
  const { EVO, glow, sound } = load(); assert.deepEqual(Object.keys(EVO).sort(), F.EVOS.map((e) => e.id).sort());
  assert.equal(new Set(Object.values(EVO).map((e) => e.glow)).size, 12); for (const e of F.EVOS) assert.match(glow(e.id), /^#[0-9a-f]{6}$/); assert.equal(glow(undefined), null); assert.equal(glow('rifle'), null);
  const SURF = ['paint', 'plate', 'dark', 'steel', 'black', 'gun', 'rubber', 'brass', 'glow', 'soft', 'hole', 'red'], BONES = ['spin', 'extra', undefined, null];
  for (const [id, e] of Object.entries(EVO)) {
    let n = 0, glows = 0; const add = (g, s, at, rot, scl, b) => { n++; assert.ok(g && g.made, id); assert.ok(typeof s === 'object' || SURF.includes(s), id + ' ' + s); assert.ok(BONES.includes(b), id + ' ' + b); if (s === 'glow') glows++; sound([at || [], rot || [], scl || []]); };
    e.parts({ add, pair: (g, s, x, y, z, rot, b) => add(g, s, [x, y, z], rot, null, b), barrel: (...a) => { sound(a.slice(0, 6)); n++; }, collar: (...a) => { sound(a.slice(0, 5)); n++; }, bolts() {} });
    assert.ok(n >= 3 && glows >= 1, id); if (e.tip) assert.ok(e.tip.length === 3 && e.tip[2] < -0.5, id);
  }
});
