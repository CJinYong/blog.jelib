const test = require('node:test');
const assert = require('node:assert');

let made = 0, music = null;
const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
const node = (extra) => Object.assign({ connect() {}, start() { made++; }, stop() {} }, extra);
class Fake {
  constructor() { this.currentTime = 0; this.sampleRate = 8000; this.destination = {}; }
  resume() {}
  createGain() { return node({ gain: param() }); }
  createOscillator() { return node({ frequency: param() }); }
  createBiquadFilter() { return node({ frequency: param() }); }
  createBuffer(c, n) { const d = new Float32Array(n); return { getChannelData: () => d }; }
  createBufferSource() { return node({}); }
}
global.window = { AudioContext: Fake };
const realInterval = global.setInterval;
global.setInterval = (fn) => { music = fn; return 1; };
require('../js/audio.js');
const A = global.window.NF_AUDIO;
A.init();
global.setInterval = realInterval;

test('게임에서 쓰는 모든 효과음이 실제로 소리를 낸다', () => {
  for (const name of ['shot', 'blast', 'beam', 'gold', 'level', 'build', 'banner', 'deny', 'rifle', 'shotgun', 'rail', 'rocket', 'arc', 'hit', 'head', 'hurt', 'reload', 'warn', 'pickup', 'dash', 'step', 'land', 'kill', 'roar']) {
    const before = made; A.play(name); assert.ok(made > before, name);
  }
});

test('거대 개체와 싸울 때는 배경음이 더 빽빽해진다', () => {
  const count = (level) => { A.setIntensity(level); const before = made; for (let i = 0; i < 16; i++) music(); return made - before; };
  assert.ok(count(1) > count(0.8));
});
