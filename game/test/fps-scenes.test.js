// 연출 장면: 순서와 길이, 1인칭으로 이어짐, 건너뛰기, 규칙의 시간이 흐르지 않음 (node --test)
const test = require('node:test');
const assert = require('node:assert');
const F = require('../js/fps-sim.js'), O = require('../js/fps-ops.js'), C = require('../js/fps-scenes.js');
const OPS = O.OPS.map((o) => o.id), begin = (o) => F.createGame(Object.assign({ seed: 5 }, typeof o === 'string' ? { op: o } : o));
const near = (a, b, e) => a.every((v, i) => Math.abs(v - b[i]) < (e || 1e-9));

test('시작 장면: 모든 작전과 전장에서 3~4.5초이고, 마지막은 내 눈과 시선에 꼭 맞는다', () => {
  for (const g of [...OPS.map(begin), ...Object.keys(F.MAPS).map((map) => begin({ map }))]) for (const tall of [false, true]) {
    const name = C.nameOf(g), plan = C.intro(g, 'full', tall), sum = plan.shots.reduce((n, s) => n + s.t, 0), eye = [g.p.x, g.p.y + 1.7, g.p.z];
    assert.ok(plan.t >= 3 && plan.t <= 4.5, `${name} ${plan.t}`); assert.ok(Math.abs(sum - plan.t) < 1e-9, name);
    const end = C.at(plan, plan.t), a = C.angles(end.pos, end.look); assert.ok(near(end.pos, eye), name); assert.ok(Math.abs(a.yaw - g.p.yaw) < 1e-9 && Math.abs(a.pitch - g.p.pitch) < 1e-9, name); assert.equal(end.fov, 1, name); assert.equal(end.dip, 0, name);
    assert.deepEqual(C.dodge(end.pos, g, 1), end.pos, name + ' 끝에서는 비켜 가지 않는다');
  }
});

test('시작 장면: 카메라는 땅 위와 길 안에 있고, 한 장면 안에서 갑자기 튀지 않는다', () => {
  for (const g of [...OPS.map(begin), ...Object.keys(F.MAPS).map((map) => begin({ map }))]) for (const how of ['full', 'short', 'calm']) for (const tall of [false, true]) {
    const plan = C.intro(g, how, tall), name = `${C.nameOf(g)} ${how}`; let last = null;
    for (let t = 0; t <= plan.t; t += 1 / 60) {
      const f = C.at(plan, t), pos = C.dodge(f.pos, g, f.i === plan.shots.length - 1 ? f.k : 0), a = C.angles(pos, f.look);
      assert.ok(pos[1] > 0.5 && pos[1] < 8 && Math.abs(pos[0]) < 12.6, `${name} ${t.toFixed(2)} ${pos}`); for (const v of [...pos, a.yaw, a.pitch, f.fov]) assert.ok(Number.isFinite(v), name);
      if (last && last.i === f.i) { const d = Math.hypot(pos[0] - last.pos[0], pos[1] - last.pos[1], pos[2] - last.pos[2]), w = Math.abs(Math.atan2(Math.sin(a.yaw - last.yaw), Math.cos(a.yaw - last.yaw))); assert.ok(d < 0.6, `${name} ${t.toFixed(2)} 이동 ${d}`); assert.ok(w < 0.035, `${name} ${t.toFixed(2)} 회전 ${w}`); } // 1/60초에
      last = { i: f.i, pos, yaw: a.yaw };
    }
  }
});

test('시작 장면: 무엇을 보여 줄지는 작전의 목표를 따르고, 전장마다 길이 다르다', () => {
  const k = (id) => C.kind(begin(id)); assert.equal(k('f1'), 'first'); assert.equal(k('f3'), 'cart'); assert.equal(k('c3'), 'pair'); assert.equal(k('n3'), 'pair'); assert.equal(k('f4'), 'giant'); assert.equal(k('c4'), 'giant'); assert.equal(k('n4'), 'hive'); assert.equal(C.kind(begin({ map: 'field' })), 'tower');
  const way = Object.keys(F.MAPS).map((map) => JSON.stringify(C.intro(begin({ map }), 'full').shots.map((s) => s.pos))); assert.equal(new Set(way).size, way.length);
  assert.equal(C.giantOf(O.OPS.find((o) => o.id === 'f4')), 'boss'); assert.equal(C.giantOf(O.OPS.find((o) => o.id === 'c4')), 'colossus'); assert.equal(C.giantOf(O.OPS.find((o) => o.id === 'f1')), null);
});

test('시작 장면: 배와 불씨 수레와 카메라 사이를 탐조등이나 바위가 가리지 않는다', () => {
  for (const id of ['h2', 'f3', 'n2']) for (const tall of [false, true]) {
    const g = begin(id), w = g.op.wards[0], plan = C.intro(g, 'full', tall);
    for (let t = 0; t < plan.t * 0.6; t += 0.1) { const f = C.at(plan, t), pos = C.dodge(f.pos, g, f.k); for (const o of g.sites.filter((q) => q.kind === 'light')) for (let k = 0; k < 1; k += 0.1) { const d = Math.hypot(pos[0] + (w.x - pos[0]) * k - o.x, pos[2] + (w.z - pos[2]) * k - o.z); assert.ok(d > 1.4, `${id} ${tall ? '세로' : '가로'} ${t.toFixed(1)}초 ${d.toFixed(2)}m`); } }
  }
});

test('시작 장면: 이름을 모르는 전장에도 기본 길이 있다', () => {
  const g = begin({ map: 'field' }); g.mapKey = '새 전장'; const plan = C.intro(g, 'full'); assert.ok(plan.t >= 3 && plan.t <= 4.5); assert.ok(near(C.at(plan, plan.t).pos, [g.p.x, 1.7, g.p.z])); assert.equal(C.victory(g, 'full').kind, 'win');
});

test('시작 장면의 길이: 처음은 길게, 이미 아는 작전은 1초, 움직임을 줄이면 멈춘 그림이나 생략', () => {
  assert.equal(C.length({ known: false }), 'full'); assert.equal(C.length({ known: true }), 'short'); assert.equal(C.length({ calm: true, known: false }), 'calm'); assert.equal(C.length({ calm: true, known: true }), 'none');
  assert.ok(C.calmOf({ still: true, shake: 1 })); assert.ok(C.calmOf({ flash: true, shake: 1 })); assert.ok(C.calmOf({ shake: 0 })); assert.ok(!C.calmOf({ shake: 1 }));
  const g = begin('f4'); assert.equal(C.intro(g, 'short').t, 1); const calm = C.intro(g, 'calm'); assert.ok(calm.t <= 3.2);
  for (const s of calm.shots) assert.equal(s.pos.length, 1, '카메라가 움직이지 않는다'); for (const s of calm.shots) assert.equal(s.fov[0], s.fov[1]);
});

test('장면은 판을 바꾸지 않는다: 계획을 세우고 끝까지 읽어도 시간·씨앗·체력이 그대로다', () => {
  for (const id of OPS) { const g = begin(id), was = JSON.stringify(g); for (const how of ['full', 'short', 'calm']) { const plan = C.intro(g, how); for (let t = 0; t < plan.t; t += 0.1) C.dodge(C.at(plan, t).pos, g, 0); } C.victory(g, 'full'); assert.equal(JSON.stringify(g), was, id); }
});

test('승리 장면은 2~3.2초이고, 이야기는 글마다 장면이 있다', () => {
  for (const map of Object.keys(F.MAPS)) { const v = C.victory(begin({ map }), 'full'); assert.ok(v.t >= 2 && v.t <= 3.2, String(v.t)); assert.ok(v.shots[0].free); }
  assert.equal(C.TALE.open.length, C.OPENING.length);
  for (const id of ['n4', 'h4']) { const o = O.OPS.find((q) => q.id === id); if (o) assert.equal(C.TALE[id].length, 1 + o.ending.length, id); }
  for (const name of Object.keys(C.TALE)) C.TALE[name].forEach((q, i) => { for (const how of ['full', 'calm']) { const plan = C.tale(name, i, how), f = C.at(plan, plan.t); assert.ok(f.pos[1] > 0.6); if (how === 'calm') assert.ok(near(C.at(plan, 0).pos, f.pos)); } });
  assert.equal(C.tale('없음', 0), null); assert.equal(C.tale('open', 9), null);
});

/* ---- 화면 쪽: 가짜 문서와 가짜 battle 로 건너뛰기와 이어짐을 본다 ---- */
function rig(opt) {
  const els = {}, el = (id) => els[id] || (els[id] = { id, style: {}, hidden: true, className: '', textContent: '', classList: { add(c) { els[id].className += ' ' + c; } }, onclick: null }), on = {}, body = new Set(); let clock = 1000;
  const was = { document: globalThis.document, add: globalThis.addEventListener, w: globalThis.innerWidth, h: globalThis.innerHeight, T: globalThis.THREE };
  globalThis.document = { getElementById: el, body: { classList: { add: (c) => body.add(c), remove: (c) => body.delete(c) } } }; globalThis.addEventListener = (t, f) => { (on[t] = on[t] || []).push(f); }; globalThis.innerWidth = 1280; globalThis.innerHeight = 720; globalThis.THREE = { Vector3: function () {} }; const now = globalThis.performance.now; globalThis.performance.now = () => clock;
  const eyes = [], drawn = [], store = new Map(), battle = { reset(g) { drawn.push(g); }, beam() {}, sync() {} }, set = Object.assign({ flash: false, shake: 1 }, opt && opt.set), K = { down: new Set(), usePad: false };
  const cine = C.create({ F, K, S: { get: (k) => set[k] }, touch: !!(opt && opt.touch), still: !!(opt && opt.still), store: { get: (k) => store.get(k) || null, set: (k, v) => store.set(k, v) }, lock() { cine.locked = (cine.locked || 0) + 1; }, battle, world: { snap() {} }, fx: { one() {}, put() {}, spray() {} }, dusk: () => 0, light() {}, glow() {}, sound() {}, shake() {}, scene: { add() {}, remove() {} } });
  const fire = (type, e) => { const v = Object.assign({ key: '', code: '', stopped: false, preventDefault() { v.prevented = true; }, stopImmediatePropagation() { v.stopped = true; }, cancelable: true }, e); for (const f of on[type] || []) if (!v.stopped) f(v); return v; };
  const play = (g, sec) => { for (let t = 0; t < sec; t += 1 / 30) { clock += 1000 / 30; cine.tick(1 / 30); cine.see(1 / 30, () => { const q = cine.game || g; eyes.push([q.p.x, q.p.y + 1.7, q.p.z]); }); } };
  return { cine, els, K, body, fire, play, eyes, drawn, store, wait(ms) { clock += ms; }, end() { globalThis.document = was.document; globalThis.addEventListener = was.add; globalThis.innerWidth = was.w; globalThis.innerHeight = was.h; globalThis.THREE = was.T; globalThis.performance.now = now; } };
}
const text = { where: '전장', name: '이름', goal: '목표' };

test('시작 장면이 도는 동안 판은 멈춰 있고, 다 돌면 저절로 끝나 그대로 이어진다', () => {
  const r = rig(); try {
    for (const id of OPS) {
      const g = begin(id), was = JSON.stringify(g), p = g.p; assert.equal(r.cine.begin(g, text, 0), 'full', id); assert.ok(r.cine.hold && r.cine.view && r.cine.hide); assert.equal(r.els.cineName.textContent, '이름'); assert.ok(r.els.cineSkip.textContent, '건너뛸 수 있음을 알린다');
      const T = r.cine.plan.t; r.play(g, T - 0.1); assert.ok(r.cine.hold, id); const cam = r.cine.cam; assert.ok(Math.hypot(cam.x - g.p.x, cam.y - g.p.y - 1.7, cam.z - g.p.z) < 0.1, id + ' 끝에서는 이미 내 눈높이다'); r.play(g, 0.3);
      assert.ok(!r.cine.on && !r.cine.hold && !r.cine.view, id); assert.equal(g.p, p, '눈을 돌려놓는다'); assert.equal(JSON.stringify(g), was, id + ' 의 시간과 씨앗이 그대로다'); assert.ok(r.els.cine.hidden && !r.body.has('cine')); if (r.drawn.length) assert.equal(r.drawn[r.drawn.length - 1], g, id + ' 진짜 판을 다시 그린다');
      assert.equal(r.cine.begin(g, text, 0), 'short', '곧바로 다시 하면 짧다'); r.cine.clear(); r.drawn.length = 0;
    }
    const g = begin('f4'); g.op.id = 'x'; assert.equal(r.cine.begin(g, text, 1), 'short', '이미 깬 작전은 짧다'); r.cine.clear();
  } finally { r.end(); }
});

test('시작 장면은 아무 키·누르기·패드 단추로 바로 건너뛴다. 그 입력은 다른 곳으로 가지 않는다', () => {
  const r = rig(); try {
    let n = 0; const go = () => { const g = begin(OPS[n++ % OPS.length]); r.cine.clear(); r.cine.begin(g, text, 0); r.play(g, 0.4); return g; };
    go(); assert.ok(r.fire('keydown', { key: 'w', code: 'KeyW' }).stopped); assert.ok(!r.cine.on); assert.ok(r.K.down.has('KeyW'), '누르고 있던 방향으로 이어서 달린다');
    go(); r.fire('keydown', { key: 'Shift', code: 'ShiftLeft' }); r.fire('keydown', { key: 'l', code: 'KeyL', ctrlKey: true }); r.fire('keydown', { key: 'w', code: 'KeyW', repeat: true }); assert.ok(r.cine.on, '보조 키와 누르고 있던 키로는 넘어가지 않는다');
    assert.ok(r.fire('pointerdown').stopped); assert.ok(!r.cine.on); assert.ok(r.fire('mousedown').stopped && r.fire('click').stopped, '넘긴 누르기로 총을 쏘거나 단추를 누르지 않는다'); assert.equal(r.cine.locked, 1); r.wait(500); assert.ok(!r.fire('click').stopped);
    go(); r.cine.pad({ a: true }, { a: true }); assert.ok(r.cine.on, '누르고 있던 단추는 세지 않는다'); assert.ok(r.cine.pad({ a: true }, {})); assert.ok(!r.cine.on); assert.ok(!r.cine.pad({ a: true }, {}));
    const g = begin('c4'); r.cine.clear(); r.cine.begin(g, text, 0); r.fire('pointerdown'); assert.ok(r.cine.on, '시작 단추를 두 번 누른 것은 넘기기로 세지 않는다'); r.cine.clear();
  } finally { r.end(); }
});

test('승리 장면은 끝나거나 건너뛸 때 결과를 꼭 한 번 띄우고, 등대는 결과 뒤에 그대로 남는다', () => {
  const r = rig(); try {
    for (const how of ['끝', '빨리', '늦게']) {
      const g = begin('f1'); g.over = { win: true, time: 10 }; g.enemies = [F.spawnEnemy(g, 'crawler', 0, -20), F.spawnEnemy(g, 'crawler', 2, -20)]; let shown = 0; const was = JSON.stringify(g); r.cine.win(g, text, () => { shown++; });
      if (how === '끝') r.play(g, 4); else { r.play(g, how === '빨리' ? 0.4 : 1.6); assert.equal(shown, 0); if (how === '빨리') r.cine.skip(); else r.fire('keydown', { key: ' ', code: 'Space' }); } assert.equal(shown, 1, how); r.play(g, 1); r.fire('keydown', { key: ' ', code: 'Space' }); assert.equal(shown, 1, how);
      assert.ok(r.cine.on && r.cine.view && r.cine.game, '뒤에 등대가 남는다'); assert.ok(r.cine.done); assert.ok(r.els.cine.hidden); assert.equal(JSON.stringify(g), was); r.cine.clear(); assert.equal(r.drawn[r.drawn.length - 1], g);
    }
    let lost = 0; r.cine.watch(() => { lost++; }); assert.ok(!r.cine.view); r.wait(1100); r.fire('keydown', { key: ' ', code: 'Space' }); assert.equal(lost, 1); assert.ok(!r.cine.on);
  } finally { r.end(); }
});

test('움직임을 줄이면 카메라가 서 있고, 이미 아는 작전은 바로 시작한다', () => {
  for (const opt of [{ still: true }, { set: { flash: true } }, { set: { shake: 0.2 } }]) { const r = rig(opt); try {
    const g = begin('f4'); assert.equal(r.cine.begin(g, text, 0), 'calm'); r.play(g, 0.5); const a = JSON.stringify(r.cine.cam); r.play(g, 1.5); assert.equal(JSON.stringify(r.cine.cam), a); r.cine.clear(); assert.equal(r.cine.begin(g, text, 0), 'none'); assert.ok(!r.cine.on);
  } finally { r.end(); } }
});

test('싸움이 끝난 줄 모르고 누르던 점프와 사격은 마지막 장면을 넘기지 않고, 이름이 보인 뒤에는 넘길 수 있다', () => {
  const css = require('fs').readFileSync(require('path').join(__dirname, '../fps.html'), 'utf8'), delay = Number(/#cine\.win \.card\{animation-delay:([\d.]+)s\}/.exec(css)[1]) * 1000; assert.ok(C.HUSH >= 800 && Math.abs(C.HUSH - delay) <= 100, '작전 이름이 나타날 때부터 받는다');
  for (const how of ['full', 'calm']) assert.ok(C.HUSH < C.victory(begin('f1'), how).t * 1000 - 1000, '장면이 끝나기 전에 넘길 틈이 있다');
  const r = rig(); try {
    for (const press of [() => r.fire('keydown', { key: ' ', code: 'Space' }), () => r.fire('pointerdown'), () => (r.cine.pad({ a: true }, {}), { stopped: true })]) for (const end of ['win', 'watch']) {
      const g = begin('f1'); g.over = { win: end === 'win', time: 10 }; let shown = 0; if (end === 'win') r.cine.win(g, text, () => { shown++; }); else r.cine.watch(() => { shown++; });
      for (let i = 0; i < 4; i++) { r.wait(230); assert.ok(press().stopped, '다른 곳으로도 가지 않는다'); } assert.equal(shown, 0, end); r.wait(200); press(); assert.equal(shown, 1, end); r.cine.clear();
    }
    r.K.down.clear(); const g = begin('f1'); g.over = { win: true, time: 10 }; r.cine.win(g, text, () => {}); r.fire('keydown', { key: 'w', code: 'KeyW' }); assert.ok(r.K.down.has('KeyW')); r.cine.clear();
  } finally { r.end(); }
});
