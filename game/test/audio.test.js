const test = require('node:test');
const assert = require('node:assert');

let made = 0;
const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
const node = (extra) => Object.assign({ connect() {}, start() { made++; }, stop() {} }, extra);
class Fake {
  constructor() { this.currentTime = 0; this.sampleRate = 8000; this.destination = {}; }
  resume() {}
  createGain() { return node({ gain: param() }); }
  createOscillator() { return node({ frequency: param(), detune: param() }); }
  createBiquadFilter() { return node({ frequency: param() }); }
  createBuffer(c, n) { const d = new Float32Array(n); return { getChannelData: () => d }; }
  createConvolver() { return node({}); }
  createStereoPanner() { return node({ pan: param() }); }
  createDynamicsCompressor() { return node({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }); }
  createBufferSource() { return node({}); }
}
global.window = { AudioContext: Fake };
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
