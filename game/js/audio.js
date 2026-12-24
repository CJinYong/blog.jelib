/* 성운 전선 — WebAudio로 합성한 효과음과 배경음 */
(function (root) {
  'use strict';
  let ac = null, master = null, sfx = null, bgm = null, room = null, dest = null;
  let muted = false, intensity = 0, volume = 1, musicVolume = 1, sfxVolume = 1, pitch = 1, gainMul = 1;
  const last = {};
  let woke = 0;
  // 멈춰 있으면 깨운다. 브라우저가 거절해도(조작 전, 통화 중) 다음 조작 때 다시 시도한다
  function wake() { if (!ac || ac.state === 'running' || (root.document && root.document.hidden)) return; woke = Date.now(); const p = ac.resume(); if (p && p.catch) p.catch(() => {}); }
  function init() {
    if (ac) { wake(); return; }
    const C = root.AudioContext || root.webkitAudioContext;
    if (!C) return;
    ac = new C(); woke = Date.now();
    // 효과음·음악 → 전체 음량 → 압축기: 폭발이 겹쳐도 찢어지지 않는다
    limit = ac.createDynamicsCompressor();
    limit.threshold.value = -14; limit.knee.value = 10; limit.ratio.value = 12; limit.attack.value = 0.003; limit.release.value = 0.18;
    master = ac.createGain(); sfx = ac.createGain(); bgm = ac.createGain();
    sfx.connect(master); bgm.connect(master); master.connect(limit); limit.connect(ac.destination);
    // 공간감: 짧은 잔향
    const len = Math.floor(ac.sampleRate * 1.6), ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let k = 0; k < len; k++) d[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / len, 3.2); }
    room = ac.createConvolver(); room.buffer = ir;
    const wet = ac.createGain(); wet.gain.value = 0.22; room.connect(wet); wet.connect(master); sfx.connect(room);
    const wetBgm = ac.createGain(); wetBgm.gain.value = 0.5; bgm.connect(wetBgm); wetBgm.connect(room);
    dest = sfx; apply(); if (top) setCeiling(top); if (makeScore) setScore(makeScore);
    setInterval(() => pump(), 100);
    if (!root.document) return;
    root.document.addEventListener('visibilitychange', () => { if (!root.document.hidden) wake(); else { const p = ac.suspend(); if (p && p.catch) p.catch(() => {}); } });
    for (const t of ['pointerup', 'keydown']) root.addEventListener(t, wake);
  }
  /* 마지막 천장. 압축기는 갑자기 겹친 첫 순간을 놓칠 수 있어, 정한 게임에서는 top 을 넘지 않게 부드럽게 누른다. 0.75 아래는 그대로 지나간다 */
  let limit = null, top = 0, press = null;
  function ceiling(max) { const n = 8193, c = new Float32Array(n), k = 0.75 * max / 0.94, w = max - k; for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * 2, a = Math.abs(x); c[i] = a <= k ? x : Math.sign(x) * (k + w * Math.tanh((a - k) / w)); } return c; }
  function setCeiling(max) {
    top = max; if (!ac || !ac.createWaveShaper) return; limit.disconnect(); if (press) press.disconnect(); press = null; if (!max) { limit.connect(ac.destination); return; }
    const half = ac.createGain(); half.gain.value = 0.5; press = ac.createWaveShaper(); press.curve = ceiling(max); limit.connect(half); half.connect(press); press.connect(ac.destination);
  }
  /* 동시에 나는 효과음의 한도. 넘으면 always 에 든 이름만 낸다. 정하지 않은 게임에는 한도가 없다 */
  let cap = 0, always = null, ends = [];
  function setVoices(n, names) { cap = n; always = new Set(names); ends = []; }
  const quiet = (g, delay) => { if (cap && delay) g.gain.value = 0; }; // 늦게 시작하는 소리의 첫 표본이 톡 튀지 않게
  const busy = (end) => { if (cap) ends.push(end); }, full = () => { if (!cap) return false; const t = ac.currentTime; ends = ends.filter((e) => e > t); return ends.length >= cap; };
  function tone(freq, dur, type, vol, slide, delay) {
    if (!ac || muted) return;
    const t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain(); busy(t + dur); quiet(g, delay);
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
    const t = ac.currentTime + (delay || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); busy(t + dur); quiet(g, delay);
    s.buffer = hissBuffer(); f.type = 'lowpass'; f.frequency.setValueAtTime(cutoff, t);
    g.gain.setValueAtTime(vol * gainMul, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t); s.stop(t + dur);
  }
  // 지나가며 색이 변하는 잡음: 흡입음, 총성의 꼬리, 막힌 탄환
  function sweep(dur, vol, from, to, kind, delay, attack) {
    const t = ac.currentTime + (delay || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); busy(t + dur); quiet(g, delay);
    s.buffer = hissBuffer(); s.loop = dur > 0.9; f.type = kind || 'bandpass'; f.frequency.setValueAtTime(from * pitch, t); f.frequency.exponentialRampToValueAtTime(to * pitch, t + dur);
    const v = Math.max(0.0002, vol * gainMul);
    if (attack) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + attack); } else g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t); s.stop(t + dur);
  }
  const STEADY = { win: 1, lose: 1, unlock: 1, shieldup: 1, click: 1, level: 1, gold: 1, pickup: 1, banner: 1, build: 1 }; // 선율이 있는 소리는 음을 흔들지 않는다
  // 실제로 뽑아 잰 크기를 바탕으로 맞춘 소리별 배율 (배경음에 묻히던 발소리·명중음을 키우고 긴 저음은 낮춘다)
  const LEVEL = { step: 5, land: 1.3, hit: 5, head: 2.4, kill: 1.7, shot: 2, arc: 4, rifle: 1.9, rocket: 1.5, hurt: 2.4, deflect: 2.2, click: 2.2, empty: 5, swap: 2, dash: 2.4, reload: 1.5, deny: 2, beam: 1.5, blast: 0.75, well: 0.45, lowhp: 0.6, implode: 0.85, win: 0.7 };
  // opt.pan: -1(왼쪽)~1(오른쪽), opt.gain: 거리에 따른 크기 0~1
  function play(name, opt) {
    if (!ac || muted) return;
    const now = Date.now();
    if (ac.state !== 'running' && now - woke > 600) return; // 멈춘 동안 쌓였다가 한꺼번에 터지지 않게
    if (Math.abs(now - (last[name] || 0)) < 70) return; // 시계가 뒤로 맞춰져도 소리가 끊기지 않게 차이의 크기만 본다
    last[name] = now; if (full() && !always.has(name)) return;
    pitch = STEADY[name] ? 1 : 0.94 + Math.random() * 0.12;
    gainMul = (LEVEL[name] || 1) * (opt && opt.gain != null ? opt.gain : 1);
    if (opt && opt.pan && ac.createStereoPanner) { dest = ac.createStereoPanner(); dest.pan.value = Math.max(-1, Math.min(1, opt.pan)); dest.connect(sfx); }
    voice(name);
    pitch = 1; gainMul = 1; dest = sfx;
  }
  // 게임마다 제 소리를 더한다. make 는 { tone, noise, sweep } 으로 소리를 만들고, level 은 크기, steady 는 음을 흔들지 않는 선율 소리
  const MORE = {};
  function add(name, make, level, steady) { MORE[name] = make; LEVEL[name] = level || 1; if (steady) STEADY[name] = 1; else delete STEADY[name]; }
  function voice(name) {
    if (MORE[name]) { MORE[name]({ tone, noise, sweep }); return; }
    if (name === 'step') noise(0.07, 0.07, 500);
    else if (name === 'land') { noise(0.16, 0.16, 700); tone(70, 0.14, 'sine', 0.12, 0.5); }
    else if (name === 'kill') { noise(0.12, 0.12, 1400); tone(150, 0.12, 'sine', 0.14, 0.35); tone(1319, 0.09, 'sine', 0.06, 0, 0.04); }
    else if (name === 'roar') { tone(95, 1.3, 'sawtooth', 0.2, 0.4); tone(63, 1.5, 'square', 0.12, 0.6, 0.1); noise(1.2, 0.14, 350); }
    else if (name === 'shot') tone(520, 0.06, 'square', 0.025, 0.4);
    else if (name === 'blast') { sweep(0.05, 0.2, 3800, 1500, 'highpass'); tone(92, 0.5, 'triangle', 0.42, 0.3); noise(0.4, 0.3, 1100); sweep(0.9, 0.12, 700, 120); }
    else if (name === 'beam') tone(900, 0.25, 'sawtooth', 0.09, 0.2);
    else if (name === 'gold') { tone(988, 0.07, 'sine', 0.1); tone(1319, 0.12, 'sine', 0.1, 0, 0.07); }
    else if (name === 'level') [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'triangle', 0.12, 0, i * 0.08));
    else if (name === 'build') { tone(220, 0.1, 'square', 0.08, 2); tone(440, 0.12, 'triangle', 0.1, 0, 0.09); }
    else if (name === 'banner') [392, 392, 587].forEach((f, i) => tone(f, 0.22, 'sawtooth', 0.07, 0, i * 0.15));
    else if (name === 'deny') tone(120, 0.12, 'square', 0.07);
    else if (name === 'rifle') { sweep(0.025, 0.2, 5200, 2600, 'highpass'); noise(0.07, 0.17, 2600); tone(165, 0.09, 'triangle', 0.24, 0.32); sweep(0.22, 0.05, 1500, 380); }
    else if (name === 'shotgun') { sweep(0.04, 0.26, 4200, 1800, 'highpass'); noise(0.2, 0.34, 1700); tone(120, 0.24, 'triangle', 0.4, 0.26); sweep(0.45, 0.1, 1100, 220); tone(260, 0.04, 'square', 0.04, 1.5, 0.3); tone(330, 0.04, 'square', 0.04, 0.6, 0.38); }
    else if (name === 'rail') { sweep(0.05, 0.22, 6500, 3000, 'highpass'); tone(1800, 0.3, 'sawtooth', 0.09, 0.06); tone(95, 0.4, 'triangle', 0.36, 0.35); sweep(0.7, 0.09, 3200, 300); }
    else if (name === 'rocket') { tone(110, 0.16, 'triangle', 0.32, 0.45); sweep(0.55, 0.2, 500, 2400); tone(160, 0.4, 'sawtooth', 0.05, 2.2); }
    else if (name === 'hit') tone(1500, 0.035, 'square', 0.035, 0.7);
    else if (name === 'head') tone(2100, 0.09, 'triangle', 0.12, 0.6);
    else if (name === 'hurt') tone(90, 0.18, 'sawtooth', 0.16, 0.6);
    else if (name === 'reload') { sweep(0.05, 0.16, 2400, 1200); tone(210, 0.04, 'square', 0.05); sweep(0.06, 0.18, 1500, 2800, null, 0.2); tone(320, 0.05, 'square', 0.05, 0, 0.21); }
    else if (name === 'warn') [620, 620].forEach((f, i) => tone(f, 0.12, 'square', 0.09, 0.8, i * 0.18));
    else if (name === 'pickup') [660, 990, 1320].forEach((f, i) => tone(f, 0.1, 'sine', 0.1, 0, i * 0.05));
    else if (name === 'arc') { tone(1200, 0.12, 'sawtooth', 0.07, 0.3); tone(2400, 0.06, 'square', 0.03, 0.5); }
    else if (name === 'dash') { sweep(0.24, 0.16, 500, 2600, null, 0, 0.05); tone(260, 0.16, 'sine', 0.05, 2.4); }
    // 중력닻: 발사 → 빨아들이는 동안 → 터짐
    else if (name === 'anchor') { tone(70, 0.35, 'triangle', 0.36, 2.2); sweep(0.3, 0.16, 300, 1900, null, 0, 0.08); tone(660, 0.25, 'sine', 0.06, 0.3); }
    else if (name === 'well') { sweep(2.5, 0.16, 180, 1500, null, 0, 1.6); tone(46, 2.5, 'sine', 0.2, 1.9); tone(92.5, 2.5, 'triangle', 0.07, 2.05); }
    else if (name === 'implode') { tone(60, 0.7, 'triangle', 0.45, 0.45); sweep(0.8, 0.28, 2600, 90, 'lowpass'); tone(880, 0.3, 'sine', 0.07, 0.12); }
    // 장막·보호막
    else if (name === 'deflect') { tone(1250, 0.12, 'sine', 0.07, 1.25); tone(1870, 0.08, 'triangle', 0.035, 0.8); }
    else if (name === 'shieldbreak') { sweep(0.35, 0.2, 5200, 900, 'highpass'); [1480, 1110, 740].forEach((f, i) => tone(f, 0.16, 'triangle', 0.08, 0.7, i * 0.045)); }
    else if (name === 'shieldup') [440, 660].forEach((f, i) => tone(f, 0.22, 'sine', 0.06, 0, i * 0.09));
    else if (name === 'lowhp') { tone(58, 0.14, 'sine', 0.3, 0.7); tone(52, 0.18, 'sine', 0.24, 0.7, 0.2); }
    // 화면 조작
    else if (name === 'click') { tone(880, 0.03, 'sine', 0.06); tone(1320, 0.04, 'sine', 0.04, 0, 0.02); }
    else if (name === 'empty') { sweep(0.03, 0.12, 2600, 1800); tone(180, 0.03, 'square', 0.04); }
    else if (name === 'swap') { sweep(0.07, 0.1, 900, 2200); tone(280, 0.04, 'square', 0.035, 0, 0.08); }
    else if (name === 'unlock') [587, 740, 880, 1175].forEach((f, i) => { tone(f, 0.3, 'triangle', 0.09, 0, i * 0.07); tone(f * 2, 0.22, 'sine', 0.03, 0, i * 0.07); });
    // 결과: 배경음과 같은 라단조 — 승리는 라장조로 밝아지고 패배는 내려앉는다
    else if (name === 'win') { [[62, 0], [66, 0.18], [69, 0.36], [74, 0.54], [78, 0.9], [81, 0.9], [74, 0.9]].forEach(([n, d]) => tone(hz(n), d < 0.9 ? 0.3 : 1.8, 'triangle', 0.1, 0, d)); tone(hz(38), 1.9, 'sawtooth', 0.09, 0, 0.9); sweep(1.4, 0.06, 5000, 7000, 'highpass', 0.9); }
    else if (name === 'lose') { [[69, 0], [65, 0.28], [62, 0.56], [57, 0.95]].forEach(([n, d]) => tone(hz(n), d < 0.9 ? 0.45 : 1.8, 'triangle', 0.1, 0, d)); tone(hz(33), 2, 'sawtooth', 0.08, 0.94, 0.95); }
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
  /* 곡을 바꿔 끼우는 입구. make({ ac, music, sfx, hiss }) 는 소리 장치가 켜질 때 한 번 부르고 { pump(until) } 을 돌려받는다. 넣지 않은 게임에는 위의 곡이 흐른다 */
  let makeScore = null, score = null;
  function setScore(make) { makeScore = make; if (ac) score = make ? make({ ac, music: bgm, sfx, hiss: hissBuffer }) : null; }
  function pump(until) {
    if (!ac || (ac.state !== 'running' && until == null)) return;
    if (score) { if (!muted) score.pump(until); return; }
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
  root.NF_AUDIO = { init, play, add, toggle, setVolume, setMusicVolume, setSfxVolume, setIntensity, setScore, setVoices, setCeiling, ceiling, pump };
})(window);
