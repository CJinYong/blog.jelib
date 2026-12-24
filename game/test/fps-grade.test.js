const { test } = require('node:test');
const assert = require('node:assert');
const { create } = require('../js/fps-grade.js');

// 기기 흉내: 단계마다 드는 시간으로 장면 사이의 시간을 만든다
function play(g, dev, sec, fight) {
  const seen = [], moves = []; let t = 0;
  while (t < sec) {
    const s = g.step, gpu = (s.high ? dev.fixed + dev.px * s.dpr * s.dpr : dev.fixed * 0.4 + dev.px * 0.55 * s.dpr * s.dpr) * (dev.heat ? dev.heat(t) : 1), cpu = dev.cpu * (s.high ? 1 : 0.7), dt = (fight === false ? 33.3 : Math.max(dev.refresh || 1000 / 60, gpu, cpu)) / 1000;
    const want = g.tick(dt, fight !== false, dev.blind ? {} : { cpu, gpu }); if (want !== g.at) { g.set(want); moves.push([t, g.at]); } t += dt; seen.push([t, g.at, dt * 1000]);
  }
  return { seen, moves, last: (n) => seen.filter((x) => x[0] > sec - n), fps: (n) => { const q = seen.filter((x) => x[0] > sec - n); return 1000 / (q.reduce((a, x) => a + x[2], 0) / q.length); } };
}

test('단계: 점 배율부터 차례로 오르고, 휴대폰은 그림자·반사가 없는 단계에서 시작한다', () => {
  const p = create({ touch: true, dpr: 3 }), d = create({ touch: false, dpr: 1 });
  for (const g of [p, d, create({ touch: false, dpr: 2 })]) { assert.equal(g.steps[0].high, false); assert.equal(g.steps[g.top].high, true); for (const h of [true, false]) { const q = g.steps.filter((s) => s.high === h).map((s) => s.dpr); assert.deepEqual(q, [...q].sort((a, b) => a - b)); assert.ok(q.length >= 3); } }
  assert.equal(p.steps[p.top].dpr, 1.5); assert.equal(d.steps[d.top].dpr, 1); assert.equal(p.at, p.edge - 1); assert.equal(p.step.high, false); assert.equal(d.at, d.top);
});

test('처음 잰 시간으로 시작 단계를 고른다', () => {
  const at = (cost, touch) => create({ touch, dpr: touch ? 3 : 1 }).start(cost);
  const safe = create({ touch: true, dpr: 3 }).at; assert.equal(at(1, true), safe + 1); assert.equal(at(4, true), safe + 1); assert.equal(at(9, true), safe); assert.ok(at(14, true) < safe); assert.equal(at(300, true), 0); assert.ok(at(300, true) <= at(30, true) && at(30, true) <= at(8, true)); // 여유가 뚜렷할 때만 한 단계 위 갈래로
  assert.equal(create({ touch: true, dpr: 3, at: 0 }).start(1), 0); // 지난번에 내려간 기기는 다시 재기 전에 올리지 않는다
  assert.equal(at(8, false), create({ touch: false, dpr: 1 }).top);
});

test('여유가 있으면 끝까지 올라가고 그대로 머문다', () => {
  const g = create({ touch: true, dpr: 3 }), r = play(g, { fixed: 1.5, px: 2.2, cpu: 4 }, 120); assert.equal(g.at, g.top); assert.deepEqual(r.moves.map((m) => m[1]), Array.from({ length: g.top - g.edge + 1 }, (_, i) => g.edge + i)); // 한 단계씩 오르기만 한다
});

test('느리면 점 배율부터 내리고, 60장을 되찾은 뒤에는 오르내리지 않는다', () => {
  for (const px of [6, 9, 13, 20, 40]) for (const start of [null, 0]) {
    const g = create({ touch: true, dpr: 3 }); if (start != null) g.set(start); const r = play(g, { fixed: 3, px, cpu: 6 }, 400), end = r.moves.filter((m) => m[0] > 100);
    if (px <= 20) assert.ok(r.fps(60) > 52, `px ${px}: ${r.fps(60)}`); assert.ok(end.length <= 4, `px ${px}: ${JSON.stringify(r.moves)}`);
  }
});

test('재는 방법이 없는 기기에서도 되풀이가 드물어진다', () => {
  const g = create({ touch: true, dpr: 3 }), r = play(g, { fixed: 3, px: 13, cpu: 6, blind: true }, 900); assert.ok(r.fps(200) > 50, r.fps(200)); assert.ok(r.moves.filter((m) => m[0] > 450).length <= 6, JSON.stringify(r.moves));
});

test('기기가 뜨거워지면 내리고 식으면 천천히 되돌린다', () => {
  const g = create({ touch: true, dpr: 3 }), r = play(g, { fixed: 2, px: 4.5, cpu: 5, heat: (t) => (t > 60 && t < 160 ? 2.6 : 1) }, 500); const at = (s) => r.seen.find((x) => x[0] > s)[1]; assert.ok(at(150) < at(58)); assert.ok(at(490) > at(150)); assert.ok(r.moves.length < 20, JSON.stringify(r.moves));
});

test('화면이 스스로 초당 30장으로 도는 절전 모드에서는 내리지 않는다', () => {
  const g = create({ touch: true, dpr: 3 }), was = g.at; play(g, { fixed: 1.5, px: 3, cpu: 4, refresh: 33.3 }, 60); assert.ok(g.at >= was);
});

test('자바스크립트가 병목이면 점 배율을 건너뛰고 아래 갈래로 간다', () => {
  const g = create({ touch: true, dpr: 3 }); g.set(g.top); play(g, { fixed: 1, px: 1, cpu: 22 }, 6); assert.equal(g.step.high, false);
});

test('첫 화면에서는 부담만 보고, 멈췄다 돌아온 순간은 세지 않는다', () => {
  const g = create({ touch: true, dpr: 3 }); play(g, { fixed: 1.5, px: 2, cpu: 4 }, 30, false); assert.equal(g.at, g.top);
  const h = create({ touch: true, dpr: 3 }), was = h.at; for (let i = 0; i < 50; i++) h.tick(0.6, true, { cpu: 5, gpu: 600 }); assert.equal(h.at, was);
});

test('지난번 단계를 기억해 시작하고, 이상한 값은 무시한다', () => {
  assert.equal(create({ touch: true, dpr: 3, at: 1 }).at, 1); for (const at of [NaN, -1, 99, '2', null]) assert.equal(create({ touch: true, dpr: 3, at }).at, create({ touch: true, dpr: 3 }).at);
});

test('그래픽 칩이 없거나 오래된 내장 그래픽인 PC 는 가벼운 갈래에서 시작하되, 지난번에 쓰던 단계가 있으면 그것을 따른다', () => {
  const { weak } = require('../js/fps-grade.js');
  for (const n of ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)', 'llvmpipe (LLVM 15.0.7, 256 bits)', 'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11)', 'ANGLE (Intel, Intel(R) HD Graphics 4000 Direct3D11)', 'Mesa DRI Intel(R) HD Graphics 520']) assert.ok(weak(n), n);
  for (const n of ['ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11)', 'ANGLE (Intel, Intel(R) UHD Graphics 770 Direct3D11)', 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11)', 'Apple M2', 'ANGLE (AMD, AMD Radeon(TM) Graphics)', 'WebKit WebGL', '', null]) assert.ok(!weak(n), String(n));
  const pc = create({ touch: false, dpr: 1 }); assert.equal(pc.at, pc.top); assert.equal(pc.humble(), pc.edge - 1); assert.equal(pc.start(2), pc.edge, '첫 장면에 여유가 있으면 바로 올라간다');
  const back = create({ touch: false, dpr: 1, at: 5 }); assert.equal(back.humble(), 5); const low = create({ touch: false, dpr: 1, at: 0 }); assert.equal(low.humble(), 0);
});
