const test = require('node:test');
const assert = require('node:assert');
const F = require('../js/fps-sim.js'), S = require('../js/settings.js'), U = require('../js/fps-ui.js'), P = require('../js/gamepad.js');
const memory = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) }; };

test('기본 키는 서로 겹치지 않고, 요청한 동작을 모두 바꿀 수 있다', () => {
  const list = U.actions(F); assert.equal(new Set(list.map((a) => a.code)).size, list.length);
  for (const id of ['forward', 'back', 'left', 'right', 'jump', 'dash', 'sprint', 'reload', 'nade', 'ult', 'build', 'w1', 'w6', 'shop1', 'shop4', 'pause']) assert.ok(list.some((a) => a.id === 'fps.' + id), id);
});

test('바꾼 키로 동작을 찾고, 화살표 같은 보조 키는 다른 동작에 주면 양보한다', () => {
  const s = S.create(memory()), K = U.controls(s, F, { touch: false, pad: P.create(() => [], U.PADS) });
  assert.equal(K.idOf('KeyW'), 'forward'); assert.equal(K.idOf('ArrowUp'), 'forward'); assert.equal(K.idOf('Escape'), 'pause'); assert.equal(K.idOf('KeyY'), null);
  s.bind('fps.reload', 'ArrowUp'); assert.equal(K.idOf('ArrowUp'), 'reload'); assert.equal(K.idOf('KeyR'), null); assert.equal(K.name('reload'), '↑');
  K.down.add('KeyW'); assert.equal(K.held('forward'), true); K.down.delete('KeyW'); assert.equal(K.held('forward'), false);
});

test('fps.html 이 읽는 파일은 모두 저장소 안에 있어 인터넷 없이 열린다', () => {
  const fs = require('fs'), path = require('path'), html = fs.readFileSync(path.join(__dirname, '../fps.html'), 'utf8');
  const files = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(files.length > 10);
  for (const f of files) assert.ok(fs.existsSync(path.join(__dirname, '..', f)), f);
});

test('화면 코드가 찾는 요소가 fps.html 에 모두 있다', () => {
  const fs = require('fs'), path = require('path'), read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), html = read('fps.html');
  for (const f of ['js/fps.js', 'js/fps-ui.js', 'js/fps-hud.js']) for (const m of read(f).matchAll(/(?:\$|\btext|\bwidth)\('([\w-]+)'[,)]/g)) assert.ok(html.includes(`id="${m[1]}"`), `${f}: ${m[1]}`);
});

test('방향 소리: 바라보는 방향에 따라 좌우가 바뀌고 멀수록 작아지되 최소 크기는 남는다', () => {
  const at = (yaw, x, z, floor = 0.2) => U.hear({ x: 0, z: 0, yaw }, x, z, floor);
  assert.ok(at(0, 20, 0).pan > 0.8 && at(0, -20, 0).pan < -0.8); // 정면(-z)을 볼 때 +x 는 오른쪽
  assert.ok(Math.abs(at(0, 0, -20).pan) < 1e-9 && Math.abs(at(0, 0, 20).pan) < 1e-9);
  assert.ok(at(Math.PI, 20, 0).pan < -0.8); // 뒤돌면 반대
  assert.ok(Math.abs(at(-Math.PI / 2, 20, 0).pan) < 1e-9); // 오른쪽으로 돌면 정면
  assert.ok(at(0, 1, 0).pan < at(0, 5, 0).pan); // 바로 곁은 가운데로
  assert.equal(at(0, 3, 0).gain, 1); assert.ok(at(0, 0, -30).gain < at(0, 0, -15).gain); assert.equal(at(0, 0, -500).gain, 0.2);
  assert.equal(at(0, 0, 0).pan, 0);
});

test('게임이 쓰는 소리 이름은 audio.js, fps-shots.js 나 제 파일에 모두 있다', () => {
  const fs = require('fs'), path = require('path'), read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), audio = read('js/audio.js');
  const used = new Set([...Object.keys(U.FAR), ...F.WEAPONS.map((w) => w.id)]);
  for (const f of ['js/fps.js', 'js/fps-ui.js']) for (const m of read(f).matchAll(/A\.play\(([^)]*)\)/g)) for (const n of m[1].matchAll(/'([a-z]+)'/g)) used.add(n[1]);
  const more = ['js/fps-boss.js', 'js/fps-sites.js', 'js/fps-ops-view.js', 'js/fps-harbor-view.js'].map(read).join('\n'), shots = require('../js/fps-shots.js').VOICES, own = (n) => !!shots[n] || audio.includes(`name === '${n}'`) || more.includes(`A.add('${n}'`); // 새 적과 장치의 소리는 그 파일이 더한다
  for (const m of more.matchAll(/sound\('([a-z]+)'/g)) used.add(m[1]);
  for (const n of used) assert.ok(own(n), n);
});

test('안내에 적는 단추 이름은 지금 쓰는 장치를 따르고, 패드 단추는 모두 아는 동작이다', () => {
  const pad = P.create(() => [], U.PADS), k = U.controls(S.create(memory()), F, { touch: false, pad }), t = U.controls(S.create(memory()), F, { touch: true, pad });
  assert.equal(k.tag('build'), '[E] '); k.usePad = true; assert.equal(k.tag('build'), '[Y] '); assert.equal(k.tag('w6'), ''); // 패드에는 무기별 단추가 없다
  assert.equal(t.tag('build'), ''); assert.equal(t.hands(), true); t.usePad = true; assert.equal(t.tag('nade'), '[↓] '); assert.equal(t.hands(), false);
  const known = new Set([...U.actions(F).map((a) => a.id.slice(4)), 'fire', 'aim', 'weaponNext', 'weaponPrev']);
  for (const id of Object.values(U.PADS)) assert.ok(known.has(id), id);
  assert.equal(new Set(Object.values(U.PADS)).size, Object.keys(U.PADS).length);
});

test('입력 처리: 정조준한 채 사격, 여러 손가락, 전화로 끊긴 손가락을 따로 센다', () => {
  // pointerdown 은 이미 눌린 단추가 있으면 오지 않고, 한 손가락의 pointerup 이 다른 손가락의 사격을 멈추면 안 된다
  const src = require('fs').readFileSync(require('path').join(__dirname, '../js/fps.js'), 'utf8');
  assert.match(src, /canvas\.addEventListener\('mousedown'/); assert.match(src, /window\.addEventListener\('mouseup'/);
  assert.match(src, /pointercancel', endTouch/); assert.match(src, /e\.pointerId === fireId/);
});

test('60Hz 화면에서는 한 번 그릴 때마다 꼭 한 걸음씩 나아가고, 다른 주사율에서도 시간이 어긋나지 않는다', () => {
  // 브라우저는 화면 갱신 시각을 0.1ms(사파리는 1ms) 단위로 반올림해 준다
  const run = (hz, round, sec) => { let acc = 0, last = 0, steps = 0; const uneven = []; for (let n = 1; n <= hz * sec; n++) { const now = Math.round(n * 1000 / hz / round) * round; acc += U.pace((now - last) / 1000); last = now; let k = 0; while (acc >= 1 / 60) { acc -= 1 / 60; k++; } steps += k; if (k !== 1) uneven.push(n); } return { steps, uneven: uneven.length }; };
  for (const round of [0.005, 0.1, 1]) for (const hz of [60, 59.94]) assert.ok(run(hz, round, 30).uneven <= 1, `${hz}Hz ${round}ms: 고르지 않은 화면 ${run(hz, round, 30).uneven}번`);
  for (const hz of [30, 75, 90, 120, 144, 165, 240]) { const r = run(hz, 0.1, 30); assert.ok(Math.abs(r.steps - 1800) <= 2, `${hz}Hz: 30초에 ${r.steps}걸음`); }
});

test('fps.html 이 부르는 파일이 모두 있고, 문법에 어긋난 곳이 없다', () => {
  const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), home = path.join(__dirname, '..'), list = [...fs.readFileSync(path.join(home, 'fps.html'), 'utf8').matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(list.length > 25); assert.equal(new Set(list).size, list.length, '같은 파일을 두 번 부르지 않는다'); for (const f of list) assert.doesNotThrow(() => new vm.Script(fs.readFileSync(path.join(home, f), 'utf8'), { filename: f }), f);
});
