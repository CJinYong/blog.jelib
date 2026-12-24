const test = require('node:test');
const assert = require('node:assert');
const { FEEL, KILL, RUMBLE, create, passed, verdict } = require('../js/fps-feel.js'), F = require('../js/fps-sim.js'), SH = require('../js/fps-shots.js');
const IDS = F.WEAPONS.map((w) => w.id), run = (id, fps, sec, aim) => { const q = create(); q.fire(id, aim); const out = []; for (let t = 0; t < sec; t += 1 / fps) { q.update(1 / fps); out.push({ t, fov: q.cam.fov, roll: q.cam.roll, push: q.cam.push, bloom: q.state.bloom }); } return out; };
const most = (list, k) => Math.max(...list.map((o) => Math.abs(o[k]))), settle = (list, k) => { const m = most(list, k); let t = 0; for (const o of list) if (Math.abs(o[k]) > m * 0.12) t = o.t; return t; };

test('무기 여섯 가지에 모두 느낌이 정해져 있고 서로 겹치지 않는다', () => {
  assert.deepEqual(Object.keys(FEEL).sort(), IDS.slice().sort());
  for (const key of ['cross', 'swap', 'tone']) assert.ok(new Set(IDS.map((i) => FEEL[i][key])).size >= 5, key);
  assert.equal(new Set(IDS.map((i) => FEEL[i].flash[0])).size, 6); assert.equal(new Set(IDS.map((i) => JSON.stringify(FEEL[i].rumble))).size, 6);
  for (const i of IDS) for (const s of [...FEEL[i].shots, FEEL[i].hit, FEEL[i].swap, ...FEEL[i].stages.map((q) => q[1])]) assert.ok(SH.VOICES[s], `${i} ${s}`); for (const k in KILL) assert.ok(SH.VOICES[KILL[k].snd], k);
});

test('큰 한 방은 크고 느리게, 빠른 총은 작고 빠르게 돌아온다', () => {
  const kick = {}, back = {}; for (const i of IDS) { const l = run(i, 120, 2.5); kick[i] = most(l, 'fov'); back[i] = settle(l, 'fov'); }
  for (const heavy of ['rail', 'rocket', 'shotgun']) for (const light of ['rifle', 'arc']) { assert.ok(kick[heavy] > kick[light] * 3, `${heavy} ${kick[heavy]} ${light} ${kick[light]}`); assert.ok(back[heavy] > back[light], `${heavy} ${back[heavy]} ${light} ${back[light]}`); }
  assert.ok(back.rifle < 0.2 && back.rail > 0.3 && back.rocket > 0.3, JSON.stringify(back)); assert.ok(run('anchor', 120, 0.1)[3].fov < 0, '중력닻은 먼저 빨려 든다'); assert.ok(kick.rail < 7, '어지럽지 않게');
});

test('화면 반동은 시야각·기울기·앞뒤뿐이라 조준선이 움직이지 않고, 반드시 제자리로 돌아온다', () => {
  for (const i of IDS) { const q = create(); q.fire(i); assert.deepEqual(Object.keys(q.cam).sort(), ['fov', 'push', 'roll', 'vf', 'vp', 'vr']); for (const fps of [10, 30, 60, 144]) { const l = run(i, fps, 4), z = l[l.length - 1]; assert.ok(Math.abs(z.fov) < 0.02 && Math.abs(z.roll) < 1e-3 && Math.abs(z.push) < 1e-3 && Math.abs(z.bloom) < 0.1, `${i} ${fps} ${JSON.stringify(z)}`); assert.ok(most(l, 'fov') < 9, `${i} ${fps}`); } assert.ok(most(run(i, 60, 1, 1), 'fov') < most(run(i, 60, 1, 0), 'fov'), '조준경을 보면 덜 흔들린다'); }
});

test('연사하면 조준점이 한도까지만 벌어지고, 손을 떼면 다시 모인다', () => {
  for (const w of F.WEAPONS) { const q = create(); let top = 0; for (let i = 0; i < 20; i++) { q.fire(w.id); for (let t = 0; t < w.rate; t += 1 / 60) q.update(1 / 60); top = Math.max(top, Math.abs(q.state.bloom)); } assert.ok(top <= FEEL[w.id].bloom[1]); for (let t = 0; t < 1.5; t += 1 / 60) q.update(1 / 60); assert.ok(Math.abs(q.state.bloom) < 0.6, w.id); }
});

test('장전의 소리는 순서대로 한 번씩 나고, 마지막은 철컥 하나다', () => {
  for (const id of IDS) for (const dt of [1 / 120, 1 / 30, 0.1]) { const all = []; let r = 0; const step = dt / F.WEAPONS.find((w) => w.id === id).reload; while (r < 1) { const to = Math.min(1, r + step); all.push(...passed(id, r, to)); r = to; } assert.deepEqual(all.map((q) => q.name), FEEL[id].stages.map((q) => q[1]), `${id} ${dt}`); assert.deepEqual(all.map((q) => q.last), all.map((q, i) => i === all.length - 1), id); assert.ok(/^rack/.test(all[all.length - 1].name)); }
});

test('처치는 웨이브의 마지막 적, 마지막 한 발, 머리, 보통 순서로 가리고 소리와 표시가 다르다', () => {
  assert.equal(verdict({ end: true, last: true, head: true }), 'end'); assert.equal(verdict({ last: true, head: true }), 'last'); assert.equal(verdict({ head: true }), 'head'); assert.equal(verdict({}), '');
  assert.equal(new Set(Object.values(KILL).map((k) => k.snd)).size, 4); assert.equal(new Set(Object.values(KILL).map((k) => k.color)).size, 4);
  const q = create(); q.kill('last'); q.update(0.05); q.kill(''); assert.equal(q.state.kill, KILL.last, '큰 표시를 작은 것이 바로 덮지 않는다');
});

test('소총과 전격총은 두 소리를 번갈아 내어 70ms 안의 같은 소리로 묻히지 않고 박자가 생긴다', () => {
  for (const id of ['rifle', 'arc']) { const q = create(), a = []; for (let i = 0; i < 4; i++) { a.push(q.fire(id)); q.update(0.05); } assert.notEqual(a[0], a[1]); assert.equal(a[0], a[2]); }
});

test('진동은 모터가 낼 수 있는 범위에 있고 큰 무기일수록 세다', () => {
  for (const list of [...IDS.map((i) => FEEL[i].rumble), ...Object.values(RUMBLE)]) for (const [s, w, ms, at] of list) assert.ok(s >= 0 && s <= 1 && w >= 0 && w <= 1 && ms >= 20 && ms <= 400 && at >= 0);
  const big = (i) => Math.max(...FEEL[i].rumble.map((r) => r[0])); for (const h of ['shotgun', 'rail', 'rocket', 'anchor']) for (const l of ['rifle', 'arc']) assert.ok(big(h) > big(l) * 2);
});

test('조준점은 어떤 상태에서도 그려지고 실제 퍼짐을 보여 준다', () => {
  const calls = [], num = (v) => assert.ok(Number.isFinite(v)), x = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (...a) => { a.forEach((v) => typeof v === 'number' && num(v)); calls.push(k); }), set: (t, k, v) => { if (typeof v === 'number') num(v); t[k] = v; return true; } });
  for (const id of IDS) for (const o of [{}, { reload: 0.5 }, { cool: 1, over: true }, { still: true }]) { const q = create(); q.fire(id); q.hit(true); q.dry(); q.snap(); q.draw(x, 100, 100, Object.assign({ id, gap: 12, cool: 0, reload: 0, t: 0, accent: '#fff' }, o)); q.kill('end'); q.update(0.1); q.draw(x, 100, 100, { id, gap: 12, cool: 0, reload: 0, t: 0, accent: '#fff' }); } assert.ok(calls.length > 300);
});

test('무기와 손동작의 소리는 모두 실제로 소리를 만들고, 음이 있는 소리는 곡의 조를 따른다', () => {
  const made = []; const kit = { tone: (f, d, type, v, slide, at) => { assert.ok(f > 20 && f < 12000 && d > 0 && d < 3 && v > 0 && v < 1 && !(slide < 0) && !(at < 0)); made.push(f); }, noise: (d, v, c) => { assert.ok(d > 0 && v > 0 && c > 20); made.push(0); }, sweep: (d, v, a, b) => { assert.ok(d > 0 && v > 0 && a > 20 && b > 20); made.push(0); } };
  for (const k in SH.VOICES) { made.length = 0; SH.VOICES[k][0](kit); assert.ok(made.length, k); } for (const k of SH.ALWAYS) assert.ok(k, k);
  const pick = (key) => { const old = SH.state.key; SH.state.key = () => key; made.length = 0; SH.VOICES.level[0](kit); SH.state.key = old; return made[0]; }; assert.ok(Math.abs(pick(9) / pick(2) - Math.pow(2, 7 / 12)) < 1e-6);
});

test('경고와 처치 소리에는 낮은 소리를 못 내는 휴대폰에서도 들리는 높이가 들어 있다', () => {
  const V = require('../js/fps-shots.js').VOICES;
  for (const name of ['lowhp', 'hurt', 'empty', 'rack', 'rackheavy', 'downhead', 'downlast', 'downend', 'level', 'banner', 'rifle', 'shotgun', 'rail', 'rocket', 'arc', 'anchor']) {
    let best = 0; V[name][0]({ tone: (f, d, w, v) => { if (f >= 400) best = Math.max(best, v); }, noise: (d, v, f) => { if (!f || f >= 600) best = Math.max(best, v); }, sweep: (d, v, a, b) => { if (Math.max(a, b) >= 600) best = Math.max(best, v); } });
    assert.ok(best * (V[name][1] || 1) >= 0.07, `${name} ${best}`);
  }
});
