/* 성운 전선 — WebAudio로 합성한 효과음과 배경음 */
(function (root) {
  'use strict';
  let ac = null, master = null, sfx = null, bgm = null, room = null, dest = null;
  let muted = false, intensity = 0, volume = 1, musicVolume = 1, sfxVolume = 1, pitch = 1, gainMul = 1;
  const last = {};
  function init() {
    if (ac) { ac.resume(); return; }
    const C = root.AudioContext || root.webkitAudioContext;
    if (!C) return;
    ac = new C();
    // 효과음·음악 → 전체 음량 → 압축기: 폭발이 겹쳐도 찢어지지 않는다
    const limit = ac.createDynamicsCompressor();
    limit.threshold.value = -14; limit.knee.value = 10; limit.ratio.value = 12; limit.attack.value = 0.003; limit.release.value = 0.18;
    master = ac.createGain(); sfx = ac.createGain(); bgm = ac.createGain();
    sfx.connect(master); bgm.connect(master); master.connect(limit); limit.connect(ac.destination);
    // 공간감: 짧은 잔향
    const len = Math.floor(ac.sampleRate * 1.6), ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let k = 0; k < len; k++) d[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / len, 3.2); }
    room = ac.createConvolver(); room.buffer = ir;
    const wet = ac.createGain(); wet.gain.value = 0.22; room.connect(wet); wet.connect(master); sfx.connect(room);
    const wetBgm = ac.createGain(); wetBgm.gain.value = 0.5; bgm.connect(wetBgm); wetBgm.connect(room);
    dest = sfx; apply();
    setInterval(() => pump(), 100);
  }
  function tone(freq, dur, type, vol, slide, delay) {
    if (!ac || muted) return;
    const t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq * pitch, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide * pitch), t + dur);
    g.gain.setValueAtTime(vol * gainMul, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur);
  }
  // 걸러낸 잡음: 총성·폭발·발소리의 거친 질감
  let hiss = null;
  function hissBuffer() {
    if (!hiss) { hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    return hiss;
  }
  function noise(dur, vol, cutoff, delay) {
    if (!ac || muted) return;
    const t = ac.currentTime + (delay || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = hissBuffer(); f.type = 'lowpass'; f.frequency.setValueAtTime(cutoff, t);
    g.gain.setValueAtTime(vol * gainMul, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t); s.stop(t + dur);
  }
  const STEADY = { level: 1, gold: 1, pickup: 1, banner: 1, build: 1 }; // 선율이 있는 소리는 음을 흔들지 않는다
  // opt.pan: -1(왼쪽)~1(오른쪽), opt.gain: 거리에 따른 크기 0~1
  function play(name, opt) {
    if (!ac || muted) return;
    const now = Date.now();
    if (now - (last[name] || 0) < 70) return;
    last[name] = now;
    pitch = STEADY[name] ? 1 : 0.94 + Math.random() * 0.12;
    gainMul = opt && opt.gain != null ? opt.gain : 1;
    if (opt && opt.pan && ac.createStereoPanner) { dest = ac.createStereoPanner(); dest.pan.value = Math.max(-1, Math.min(1, opt.pan)); dest.connect(sfx); }
    voice(name);
    pitch = 1; gainMul = 1; dest = sfx;
  }
  function voice(name) {
    if (name === 'step') noise(0.07, 0.07, 500);
    else if (name === 'land') { noise(0.16, 0.16, 700); tone(70, 0.14, 'sine', 0.12, 0.5); }
    else if (name === 'kill') { noise(0.12, 0.12, 1400); tone(150, 0.12, 'sine', 0.14, 0.35); tone(1319, 0.09, 'sine', 0.06, 0, 0.04); }
    else if (name === 'roar') { tone(95, 1.3, 'sawtooth', 0.2, 0.4); tone(63, 1.5, 'square', 0.12, 0.6, 0.1); noise(1.2, 0.14, 350); }
    else if (name === 'shot') tone(520, 0.06, 'square', 0.025, 0.4);
    else if (name === 'blast') { tone(130, 0.4, 'sawtooth', 0.18, 0.25); noise(0.45, 0.2, 900); }
    else if (name === 'beam') tone(900, 0.25, 'sawtooth', 0.09, 0.2);
    else if (name === 'gold') { tone(988, 0.07, 'sine', 0.1); tone(1319, 0.12, 'sine', 0.1, 0, 0.07); }
    else if (name === 'level') [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'triangle', 0.12, 0, i * 0.08));
    else if (name === 'build') { tone(220, 0.1, 'square', 0.08, 2); tone(440, 0.12, 'triangle', 0.1, 0, 0.09); }
    else if (name === 'banner') [392, 392, 587].forEach((f, i) => tone(f, 0.22, 'sawtooth', 0.07, 0, i * 0.15));
    else if (name === 'deny') tone(120, 0.12, 'square', 0.07);
    else if (name === 'rifle') { noise(0.06, 0.11, 3200); tone(190, 0.07, 'sawtooth', 0.09, 0.35); tone(900, 0.03, 'square', 0.03, 0.3); }
    else if (name === 'shotgun') { noise(0.22, 0.24, 2000); tone(110, 0.25, 'sawtooth', 0.22, 0.25); tone(300, 0.08, 'square', 0.08, 0.2); }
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
  /* ---- 배경음: 라단조, 분당 96박. 전투 강도에 따라 악기가 층층이 더해진다 ---- */
  const STEP = 60 / 96 / 4;
  const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const CALM = [[50, 57, 62, 65], [46, 53, 58, 62], [53, 57, 60, 65], [48, 55, 60, 64]]; // Dm Bb F C
  const BOSS = [[38, 50, 53, 57], [39, 51, 55, 58], [38, 50, 53, 57], [37, 49, 52, 57]]; // Dm Eb Dm A7
  // 두 마디씩 묻고 답하는 주제 선율 (null = 쉼, 길이는 8분음표 단위)
  const THEME = [74, null, 77, 76, 74, null, 69, null, 70, null, 74, 72, 70, null, 65, null, 72, null, 77, 79, 81, null, 79, 77, 76, null, 72, 74, 76, null, null, null];
  let nextT = 0, tick = 0;
  function note(freq, t, dur, type, vol, cutoff, attack, detune) {
    const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (detune) o.detune.value = detune;
    f.type = 'lowpass'; f.frequency.setValueAtTime(cutoff, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + (attack || 0.006)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); f.connect(g); g.connect(bgm); o.start(t); o.stop(t + dur + 0.02);
  }
  function drum(t, kind) {
    const g = ac.createGain(); g.connect(bgm);
    if (kind === 'kick') {
      const o = ac.createOscillator(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      g.gain.setValueAtTime(0.4, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.24); o.connect(g); o.start(t); o.stop(t + 0.25); return;
    }
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), hat = kind === 'hat', dur = hat ? 0.04 : 0.17;
    s.buffer = hissBuffer(); f.type = 'highpass'; f.frequency.setValueAtTime(hat ? 7000 : 1400, t);
    g.gain.setValueAtTime(hat ? 0.05 : 0.15, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f); f.connect(g); s.start(t); s.stop(t + dur);
  }
  function musicStep(t) {
    const boss = intensity >= 1, s16 = tick % 16, bar = Math.floor(tick / 16), chord = (boss ? BOSS : CALM)[Math.floor(bar / 2) % 4];
    if (tick % 32 === 0) for (const n of chord) for (const d of [-7, 7]) note(hz(n), t, STEP * 34, 'sawtooth', 0.022, boss ? 900 : 620, 0.9, d); // 화음 깔개
    if (!boss && s16 % 2 === 0) note(hz(chord[[0, 1, 2, 3, 2, 1, 3, 2][s16 / 2]] + 12), t, 0.4, 'triangle', 0.045, 2400); // 분산화음
    const root0 = hz(chord[0] > 45 ? chord[0] - 12 : chord[0]);
    if (intensity > 0.25 && (boss ? s16 % 2 === 0 : [0, 6, 8, 14].includes(s16))) note(root0, t, 0.22, 'sawtooth', 0.13, boss ? 700 : 420);
    if (intensity > 0.25 && (s16 % 8 === 0 || (boss && [3, 6, 11, 14].includes(s16)))) drum(t, 'kick');
    if (intensity > 0.45 && s16 % 8 === 4) drum(t, 'snare');
    if (intensity > 0.45 && s16 % (boss ? 1 : 2) === 0) drum(t, 'hat');
    // 주제 선율: 여덟 마디 쉬고 여덟 마디 노래한다
    const m = THEME[Math.floor(tick / 4) % 32];
    if (tick % 4 === 0 && m && (boss || bar % 16 >= 8)) { note(hz(m), t, 0.75, 'triangle', 0.075, 3200, 0.02); if (intensity > 0.6) note(hz(m - 12), t, 0.6, 'sawtooth', 0.03, 1500, 0.02, 6); }
    tick++;
  }
  // 조금 앞서 예약해 화면이 버벅여도 박자가 흔들리지 않는다
  function pump(until) {
    if (!ac || (ac.state === 'suspended' && until == null)) return;
    const end = until == null ? ac.currentTime + 0.35 : until;
    if (nextT < ac.currentTime) nextT = ac.currentTime + 0.05;
    while (nextT < end) { if (!muted) musicStep(nextT); nextT += STEP; }
  }
  function apply() { if (!master) return; master.gain.value = muted ? 0 : 0.8 * volume; bgm.gain.value = 1.1 * musicVolume; sfx.gain.value = sfxVolume; }
  function toggle() { muted = !muted; apply(); return muted; }
  function setVolume(v) { volume = v; apply(); }
  function setSfxVolume(v) { sfxVolume = v; apply(); }
  function setMusicVolume(v) { musicVolume = v; apply(); }
  function setIntensity(v) { intensity = v; }
  root.NF_AUDIO = { init, play, toggle, setVolume, setMusicVolume, setSfxVolume, setIntensity, pump };
})(window);
