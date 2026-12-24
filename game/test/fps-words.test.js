// 떠오르는 숫자와 이름표: 합치기, 겹치지 않는 자리 (node --test)
const test = require('node:test');
const assert = require('node:assert');
const W = require('../js/fps-words.js');
const flat = (x, y, z) => (z > 0 ? null : { x: 400 + x * 20, y: 300 - y * 20 }), hit = (o) => Object.assign({ id: 1, x: 0, y: 1, z: -10, dmg: 15, src: 'gun' }, o);
const rect = (t, k) => { const w = W.wide(t.text, t.px * k); return [t.x - w / 2, t.y - t.px * k * 0.8, t.x + w / 2, t.y]; }, cross = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

test('같은 적에게 잇달아 맞은 피해는 하나로 합치고, 쉬었다 맞거나 다른 적이면 따로 센다', () => {
  const w = W.create(); w.hit(hit()); w.tick(0.1); w.hit(hit({ dmg: 20, head: true })); assert.equal(w.list.length, 1); assert.equal(w.list[0].text, '35'); assert.equal(w.list[0].color, '#ffe45c');
  w.hit(hit({ id: 2 })); assert.equal(w.list.length, 2); w.hit(hit({ src: 'turret', dmg: 3 })); assert.equal(w.list.length, 3, '포탑의 피해는 내 피해와 섞지 않는다'); w.tick(W.JOIN + 0.01); w.hit(hit()); assert.equal(w.list.filter((t) => t.key === '1m').length, 2);
  for (let i = 0; i < 40; i++) { w.tick(0.1); w.hit(hit({ id: 9, dmg: 1 })); } assert.ok(Math.max(...w.list.filter((t) => t.key === '9m').map((t) => t.sum)) < 20, '오래 쏘면 새 숫자로 나눈다'); w.tick(W.LIFE); assert.equal(w.list.length, 0);
});

test('한곳에 몰린 숫자도 서로 겹치지 않고, 한꺼번에 보이는 개수가 정해져 있으며, 내 것이 먼저다', () => {
  for (const k of [0.85, 1, 1.4]) {
    const w = W.create(); for (let i = 0; i < 30; i++) w.hit(hit({ id: i, x: (i % 5) * 0.3, dmg: 10 + i * 31, src: i % 3 ? 'gun' : 'turret', veiled: i % 4 === 0 })); w.tick(0.3); const out = w.place(flat, k);
    assert.ok(out.length >= 6 && out.length <= W.MINE + W.REST, `${k}배에서 ${out.length}개`); for (let i = 0; i < out.length; i++) for (let j = 0; j < i; j++) assert.ok(!cross(rect(out[i], k), rect(out[j], k)), `${out[i].text} 와 ${out[j].text}`);
  }
  const w = W.create(); for (let i = 0; i < 20; i++) w.hit(hit({ id: i, src: 'burn', x: i })); w.hit(hit({ id: 99, dmg: 777, x: 3 })); w.tick(0.05); assert.ok(w.place(flat, 1).some((t) => t.text === '777'));
});

test('자리를 한번 잡은 숫자는 튀지 않고, 등 뒤의 것은 그리지 않는다', () => {
  const w = W.create(); w.hit(hit()); w.hit(hit({ id: 2 })); w.tick(0.05); const a = w.place(flat, 1); w.tick(0.016); const b = w.place(flat, 1); assert.equal(a.length, 2);
  for (const t of b) { const was = a.find((q) => q.text === t.text && Math.abs(q.x - t.x) < 0.01); assert.ok(was && Math.abs(was.y - t.y) < 4); } w.clear(); w.hit(hit({ z: 5 })); w.tick(0.05); assert.equal(w.place(flat, 1).length, 0);
});

test('이름표가 겹치면 알려 주고, 숫자는 이름표를 비켜 간다', () => {
  const w = W.create(); w.hit(hit()); w.tick(0.05); assert.ok(w.tag(400, 280, '★ 중갑', 12)); assert.ok(!w.tag(410, 282, '★ 신속', 12)); assert.ok(w.tag(500, 280, '★ 신속', 12));
  const [t] = w.place(flat, 1); assert.ok(!cross(rect(t, 1), [382, 270, 418, 281])); w.tick(0.016); assert.ok(w.tag(410, 282, '★ 신속', 12), '자리는 장면마다 새로 센다');
  w.say({ x: 0, y: 1, z: -5, text: '마지막 한 발', color: '#fff', t: 1, size: 17 }); w.say({ x: 0, y: 1, z: -5, text: '마지막 한 발', color: '#fff', t: 1, size: 17 }); assert.equal(w.list.filter((q) => q.key === null).length, 1); w.tick(0.9); assert.equal(w.list.filter((q) => q.key === null).length, 1); w.tick(0.2); assert.equal(w.list.length, 0);
});

test('반올림해 0이 된 피해는 「0」으로 적지 않는다', () => {
  const w = W.create(); w.hit(hit({ dmg: 0 })); assert.equal(w.list.length, 0); w.hit(hit({ dmg: 0, veiled: true })); assert.equal(w.list[0].text, '막힘'); w.hit(hit({ dmg: 3, veiled: true })); assert.equal(w.list[0].text, '막힘 3');
});
