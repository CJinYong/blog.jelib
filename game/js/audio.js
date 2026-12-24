/* 성운 전선 — WebAudio로 합성한 효과음과 배경음 */
(function (root) {
  'use strict';
  let ac = null, out = null, muted = false, timer = null, beat = 0, intensity = 0, volume = 1;
  const last = {};
  function init() {
    if (ac) { ac.resume(); return; }
    const C = root.AudioContext || root.webkitAudioContext;
    if (!C) return;
    ac = new C(); out = ac.createGain(); apply(); out.connect(ac.destination);
    timer = setInterval(music, 300);
  }
  function tone(freq, dur, type, vol, slide, delay) {
    if (!ac || muted) return;
    const t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur);
  }
  function play(name) {
    const now = Date.now();
    if (now - (last[name] || 0) < 70) return;
    last[name] = now;
    if (name === 'shot') tone(520, 0.06, 'square', 0.025, 0.4);
    else if (name === 'blast') tone(130, 0.4, 'sawtooth', 0.18, 0.25);
    else if (name === 'beam') tone(900, 0.25, 'sawtooth', 0.09, 0.2);
    else if (name === 'gold') { tone(988, 0.07, 'sine', 0.1); tone(1319, 0.12, 'sine', 0.1, 0, 0.07); }
    else if (name === 'level') [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'triangle', 0.12, 0, i * 0.08));
    else if (name === 'build') { tone(220, 0.1, 'square', 0.08, 2); tone(440, 0.12, 'triangle', 0.1, 0, 0.09); }
    else if (name === 'banner') [392, 392, 587].forEach((f, i) => tone(f, 0.22, 'sawtooth', 0.07, 0, i * 0.15));
    else if (name === 'deny') tone(120, 0.12, 'square', 0.07);
    else if (name === 'rifle') { tone(190, 0.07, 'sawtooth', 0.09, 0.35); tone(900, 0.03, 'square', 0.03, 0.3); }
    else if (name === 'shotgun') { tone(110, 0.25, 'sawtooth', 0.22, 0.25); tone(300, 0.08, 'square', 0.08, 0.2); }
    else if (name === 'rail') { tone(1600, 0.35, 'sawtooth', 0.12, 0.08); tone(80, 0.3, 'square', 0.14, 0.5); }
    else if (name === 'rocket') tone(160, 0.4, 'sawtooth', 0.16, 2.4);
    else if (name === 'hit') tone(1500, 0.035, 'square', 0.035, 0.7);
    else if (name === 'head') tone(2100, 0.09, 'triangle', 0.12, 0.6);
    else if (name === 'hurt') tone(90, 0.18, 'sawtooth', 0.16, 0.6);
    else if (name === 'reload') { tone(240, 0.05, 'square', 0.06); tone(360, 0.06, 'square', 0.06, 0, 0.18); }
    else if (name === 'warn') [620, 620].forEach((f, i) => tone(f, 0.12, 'square', 0.09, 0.8, i * 0.18));
    else if (name === 'pickup') [660, 990, 1320].forEach((f, i) => tone(f, 0.1, 'sine', 0.1, 0, i * 0.05));
    else if (name === 'arc') { tone(1200, 0.12, 'sawtooth', 0.07, 0.3); tone(2400, 0.06, 'square', 0.03, 0.5); }
    else if (name === 'dash') tone(400, 0.16, 'sine', 0.08, 3);
  }
  function music() {
    const roots = [110, 87.3, 130.8, 98], r = roots[Math.floor(beat / 16) % 4];
    if (beat % 4 === 0) tone(r, 1.0, 'triangle', 0.07);
    const step = [1, 1.5, 2, 2.4, 3, 2, 1.5, 2.4][beat % 8];
    tone(r * step * 2, 0.22, 'sine', 0.025);
    // 전투가 격해지면 북과 빠른 선율이 더해진다
    if (intensity > 0.3) { if (beat % 2 === 0) tone(70, 0.14, 'sine', 0.16, 0.5); if (beat % 4 === 2) tone(1800, 0.04, 'square', 0.015, 0.5); }
    if (intensity > 0.7) { tone(r * step * 4, 0.1, 'square', 0.012, 0, 0.15); tone(70, 0.1, 'sine', 0.12, 0.5, 0.15); }
    beat++;
  }
  function apply() { if (out) out.gain.value = muted ? 0 : 0.5 * volume; }
  function toggle() { muted = !muted; apply(); return muted; }
  function setVolume(v) { volume = v; apply(); }
  function setIntensity(v) { intensity = v; }
  root.NF_AUDIO = { init, play, toggle, setVolume, setIntensity };
})(window);
