const test = require('node:test'), assert = require('node:assert');
const F = require('../js/fps-sim.js'), OPS = F.ops, MAP = require('../js/fps-map.js'), FEEL = require('../js/fps-feel.js'), META = require('../js/fps-meta.js');
const items = (html) => html.split('<li').slice(1).map((s) => ({ cls: /class="([\w ]*)"/.exec(s)[1], say: /<em>(.*?)<\/em>/.exec(s)[1].replace(/<[^>]*>/g, '') }));
const begin = (id, seed) => META.start(F, META.load(null), { op: id, seed: seed || 1 });
// 그림판 흉내: 그은 선을 글로 남긴다
function paper() { const log = [], x = { log }; for (const k of ['beginPath', 'closePath', 'moveTo', 'lineTo', 'arc', 'quadraticCurveTo', 'fillRect', 'stroke', 'fill', 'save', 'restore']) x[k] = (...a) => log.push(k + a.map((v) => Math.round(v * 10) / 10).join()); return x; }

test('작전마다 그림이 따로 있고, 별 줄은 조건 셋을 모두 적는다', () => {
  const seen = new Set(); for (const o of OPS.OPS) {
    const pic = MAP.icon(o.id); assert.match(pic, /<path|<circle|<rect/, o.id); assert.ok(!seen.has(pic), o.id); seen.add(pic);
    const list = MAP.rows(o, 0); assert.strictEqual(items(list).length, 3); assert.ok(list.includes(o.stars[1].text) && list.includes(o.stars[2].text), o.id);
  }
});
test('싸우는 중의 별 줄은 지금 값과 놓친 것을 알리고, 받은 별은 그대로 표시한다', () => {
  const o = OPS.byId('f3'), g = begin('f3'); assert.deepStrictEqual(items(MAP.rows(o, 0, g)).map((r) => r.cls), ['', 'now', 'now']); assert.strictEqual(items(MAP.rows(o, 0, g))[0].say, '진행 중');
  g.op.wards[0].hp = g.op.wards[0].max * 0.5; assert.match(items(MAP.rows(o, 0, g))[2].say, /50%|놓침/);
  assert.deepStrictEqual(items(MAP.rows(o, 5)).map((r) => r.cls), ['got', '', 'got', 'moon'], '깨 본 작전에는 깊은 밤의 줄이 붙는다'); assert.deepStrictEqual(items(MAP.rows(o, 13)).map((r) => r.cls)[3], 'moon got'); assert.strictEqual(items(MAP.rows(o, 0)).length, 3);
  const n = F.createGame({ op: 'f3', seed: 1, night: true }); assert.strictEqual(items(MAP.rows(o, 1, n))[3].say, '진행 중'); n.over = { win: true, time: 9 }; assert.strictEqual(items(MAP.rows(o, 1, n))[3].say, '새 달'); n.over.win = false; assert.strictEqual(items(MAP.rows(o, 1, n))[3].cls, 'moon miss');
});
test('끝난 판의 별 줄: 이기면 새 별과 다시 딴 별을 나누고, 지면 하나도 켜지지 않는다', () => {
  const g = begin('f1'); while (!g.over && g.t < 900) { F.step(g, 1 / 30, F.bot(g, 0.6)); g.ev.length = 0; } assert.ok(g.over.win);
  const now = items(MAP.rows(g.op.def, 1, g)); assert.strictEqual(now[0].say, '다시 달성'); assert.strictEqual(now[0].cls, 'got'); assert.ok(now.slice(1).every((r) => (r.cls === 'got' ? r.say === '새 별' : r.say.startsWith('놓침'))));
  const lost = begin('f1'); lost.over = { win: false, time: 9, why: 'core' }; assert.ok(items(MAP.rows(lost.op.def, 0, lost)).every((r) => r.cls === 'miss'));
});
test('고른 조준점: 모양이 서로 다르고, 총이 퍼지면 함께 벌어진다', () => {
  const draw = (id, gap) => { const x = paper(); MAP.sight(x, id, 0, 0, gap, '#0ff', '#fff'); return x.log.join(' '); }, all = OPS.LOOKS.sight.map((k) => draw(k.id, 6));
  assert.strictEqual(new Set(all).size, all.length); for (const k of OPS.LOOKS.sight) assert.notStrictEqual(draw(k.id, 6), draw(k.id, 20), k.id);
});
test('고른 조준점은 무기의 본래 모양을 대신하고, 퍼짐과 레일건의 다시 쏠 때까지는 그대로 보인다', () => {
  const f = FEEL.create(), call = (o) => { const got = []; f.draw(paper(), 0, 0, Object.assign({ gap: 10, cool: 0, reload: 0, accent: '#0ff', own: (x, cx, cy, gap, ally, main) => { assert.strictEqual(ally, '#0ff'); got.push([gap, main]); } }, o)); return got; };
  assert.strictEqual(call({ id: 'rifle' }).length, 1); assert.ok(call({ id: 'rifle', gap: 30 })[0][0] > call({ id: 'rifle' })[0][0]); assert.ok(call({ id: 'rail', cool: 1 })[0][0] > call({ id: 'rail', cool: 0 })[0][0]);
  assert.notStrictEqual(call({ id: 'rifle', over: true })[0][1], call({ id: 'rifle' })[0][1]);
});
