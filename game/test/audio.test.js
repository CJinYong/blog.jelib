const test = require('node:test');
const assert = require('node:assert');

let made = 0;
const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
const node = (extra) => Object.assign({ connect() {}, disconnect() {}, start() { made++; }, stop() {} }, extra);
class Fake {
  constructor() { this.currentTime = 0; this.sampleRate = 8000; this.destination = {}; this.state = 'running'; Fake.last = this; }
  resume() { this.state = 'running'; return Promise.resolve(); }
  suspend() { this.state = 'suspended'; return Promise.resolve(); }
  createGain() { return node({ gain: param() }); }
  createOscillator() { return node({ frequency: param(), detune: param() }); }
  createBiquadFilter() { return node({ frequency: param() }); }
  createBuffer(c, n) { const d = new Float32Array(n); return { getChannelData: () => d }; }
  createConvolver() { return node({}); }
  createStereoPanner() { return node({ pan: param() }); }
  createDynamicsCompressor() { return node({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }); }
  createWaveShaper() { Fake.shapers = (Fake.shapers || 0) + 1; return node({ curve: null }); }
  createBufferSource() { return node({}); }
}
const on = {}, listen = (type, fn) => { (on[type] = on[type] || []).push(fn); }, fire = (type) => (on[type] || []).forEach((fn) => fn({}));
const page = { hidden: false, addEventListener: listen };
global.window = { AudioContext: Fake, document: page, addEventListener: listen };
const realInterval = global.setInterval;
global.setInterval = () => 1;
require('../js/audio.js');
const A = global.window.NF_AUDIO;
A.init();
global.setInterval = realInterval;

test('게임에서 쓰는 모든 효과음이 실제로 소리를 낸다', () => {
  for (const name of ['shot', 'blast', 'beam', 'gold', 'level', 'build', 'banner', 'deny', 'rifle', 'shotgun', 'rail', 'rocket', 'arc', 'hit', 'head', 'hurt', 'reload', 'warn', 'pickup', 'dash', 'step', 'land', 'kill', 'roar', 'anchor', 'well', 'implode', 'deflect', 'click', 'win', 'lose', 'lowhp', 'shieldbreak', 'shieldup', 'unlock', 'empty', 'swap']) {
    const before = made; A.play(name); assert.ok(made > before, name);
  }
});

test('전투가 격해질수록 배경음에 악기가 더해진다', () => {
  let end = 0;
  const count = (level) => { A.setIntensity(level); const before = made; end += 60; A.pump(end); return made - before; };
  const calm = count(0), fight = count(0.8), boss = count(1);
  assert.ok(calm > 0 && fight > calm && boss > fight, `${calm} ${fight} ${boss}`);
});

test('음소거하면 아무 소리도 만들지 않는다', () => {
  A.toggle(); const before = made; A.play('roar'); A.pump(1000); assert.equal(made, before); A.toggle();
});

test('다른 탭으로 가면 소리 장치를 쉬게 하고, 전화가 끼어들어 멈춘 소리는 다음 조작에서 돌아온다', () => {
  page.hidden = true; fire('visibilitychange'); assert.equal(Fake.last.state, 'suspended', '숨긴 탭');
  page.hidden = false; fire('visibilitychange'); assert.equal(Fake.last.state, 'running', '돌아온 탭');
  Fake.last.state = 'interrupted'; fire('pointerup'); assert.equal(Fake.last.state, 'running', '전화 뒤 첫 조작');
});

test('소리 장치가 멈춰 있는 동안의 효과음은 쌓이지 않는다', () => {
  const real = Date.now; let now = real() + 5000; Date.now = () => now;
  try { Fake.last.state = 'suspended'; const before = made; for (let i = 0; i < 20; i++) { now += 100; A.play('rifle'); } assert.equal(made, before); Fake.last.state = 'running'; now += 100; A.play('rifle'); assert.ok(made > before); } finally { Date.now = real; }
});

test('게임마다 제 소리를 더할 수 있고, 크기와 음 흔들림 설정이 적용된다', () => {
  let got = null, times = 0; const now = Date.now, at = now(); Date.now = () => at; // 시계를 세워 둔다: 바쁜 컴퓨터에서 두 번 부르는 사이가 벌어져도 결과가 같다
  try {
  A.add('test-claw', (k) => { got = k; times++; k.tone(200, 0.1, 'sine', 0.1); k.noise(0.1, 0.1, 900); k.sweep(0.1, 0.1, 400, 900); }, 1.5, true);
  const before = made; A.play('test-claw');
  assert.equal(times, 1); assert.equal(made - before, 3); assert.deepEqual(Object.keys(got).sort(), ['noise', 'sweep', 'tone']);
  A.play('test-claw'); assert.equal(times, 1, '짧은 사이에 겹치면 한 번만 낸다');
  Date.now = () => at + 1000; // 앞 테스트보다 시계가 뒤로 가 있다: 그래도 소리가 나야 한다
  const b2 = made; A.play('rifle'); assert.ok(made > b2, '원래 소리는 그대로 난다'); A.play('test-claw'); assert.equal(times, 2); } finally { Date.now = now; }
});

test('곡을 바꿔 끼우면 그 곡만 흐르고, 음소거하면 새 곡도 쉰다', () => {
  const calls = []; let kit = null; A.setScore((k) => { kit = k; return { pump: (until) => calls.push(until) }; });
  assert.deepEqual(Object.keys(kit).sort(), ['ac', 'hiss', 'music', 'sfx']); const before = made; A.pump(99999); assert.deepEqual(calls, [99999]); assert.equal(made, before, '원래 곡은 멈춘다');
  A.toggle(); A.pump(99999); assert.equal(calls.length, 1); A.toggle(); A.setScore(null); A.pump(100060); assert.ok(made > before, '빼면 원래 곡으로 돌아온다');
});

test('효과음 수의 한도는 정한 게임에만 있고, 중요한 소리는 한도를 넘어도 난다', () => {
  const real = Date.now; let now = real() + 9000; Date.now = () => now += 100; const count = (name) => { const before = made; A.play(name); return made - before; };
  try { for (let i = 0; i < 30; i++) assert.ok(count('blast') > 0); A.setVoices(6, ['warn']); for (let i = 0; i < 10; i++) A.play('blast'); assert.equal(count('hit'), 0); assert.ok(count('warn') > 0); Fake.last.currentTime += 5; assert.ok(count('hit') > 0, '앞의 소리가 끝나면 다시 난다'); } finally { A.setVoices(0, []); Date.now = real; }
});

test('천장을 정한 게임만 마지막에 부드럽게 눌러, 아무리 겹쳐도 그 크기를 넘지 않는다', () => {
  const c = A.ceiling(0.94), at = (x) => { const p = (Math.max(-1, Math.min(1, x / 2)) + 1) / 2 * (c.length - 1), i = Math.min(c.length - 2, Math.floor(p)); return c[i] + (c[i + 1] - c[i]) * (p - i); };
  for (const x of [0, 0.1, -0.3, 0.6, -0.7]) assert.ok(Math.abs(at(x) - x) < 1e-4, `보통 크기는 그대로: ${x} ${at(x)}`);
  let last = -9; for (let x = -3; x <= 3; x += 0.01) { const y = at(x); assert.ok(y >= last - 1e-9 && Math.abs(y) <= 0.94 + 1e-6, `${x} ${y}`); last = y; }
  const before = Fake.shapers || 0; A.setCeiling(0.94); assert.equal(Fake.shapers, before + 1); A.setCeiling(0); assert.equal(Fake.shapers, before + 1, '끄면 원래 길로');
});
