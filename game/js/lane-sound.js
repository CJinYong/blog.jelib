/* 성운 전선 — 전투 소리: 종족과 무기마다 다른 소리, 거리와 방향. 소리를 내는 장치는 audio.js 를 함께 쓴다 */
(function (root, make) { const api = make(); if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NF_LANE_SOUND = api; })(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const KNOWN = ['shot', 'blast', 'beam', 'arc', 'rifle', 'rail', 'rocket', 'hit', 'kill', 'dash', 'shieldup', 'shieldbreak', 'implode', 'roar', 'warn', 'hurt', 'deflect', 'land', 'lowhp', 'gold', 'level', 'build', 'unlock', 'anchor'];
  /* like: 새 소리를 더할 수 없을 때 대신할 소리, v: 크기 배율, f: 소리 만들기 */
  const VOICES = {
    // 공격
    gun: { like: 'shot', v: 6.5, f({ tone, noise }) { noise(0.05, 0.1, 2600); tone(230, 0.05, 'triangle', 0.09, 0.4); } },
    sniper: { like: 'rifle', v: 1.43, f({ tone, noise, sweep }) { sweep(0.03, 0.2, 5200, 2400, 'highpass'); noise(0.09, 0.18, 2200); tone(140, 0.14, 'triangle', 0.26, 0.3); sweep(0.35, 0.05, 1600, 300); } },
    hammer: { like: 'blast', v: 0.62, f({ tone, noise, sweep }) { sweep(0.12, 0.12, 500, 1500); tone(95, 0.22, 'triangle', 0.34, 0.45, 0.04); noise(0.14, 0.2, 900, 0.04); tone(620, 0.12, 'square', 0.025, 0.7, 0.05); } },
    cannon: { like: 'blast', v: 1.14, f({ tone, noise, sweep }) { sweep(0.04, 0.12, 3400, 1400, 'highpass'); tone(88, 0.3, 'triangle', 0.32, 0.35); noise(0.2, 0.2, 900); sweep(0.4, 0.05, 900, 160); } },
    spit: { like: 'dash', v: 3.3, f({ tone, sweep, noise }) { sweep(0.09, 0.2, 700, 2300, 'bandpass'); tone(330, 0.09, 'sine', 0.1, 0.45); noise(0.05, 0.07, 800, 0.07); } },
    zap: { like: 'beam', v: 3.5, f({ tone }) { tone(1500, 0.16, 'sawtooth', 0.03, 0.35); tone(2250, 0.1, 'sine', 0.045, 0.6); tone(420, 0.12, 'triangle', 0.05, 0.6); } },
    prism: { like: 'beam', v: 1.68, f({ tone, sweep }) { tone(980, 0.24, 'sawtooth', 0.05, 0.3); tone(1960, 0.2, 'sine', 0.06, 0.7); tone(190, 0.2, 'triangle', 0.14, 0.5); sweep(0.2, 0.05, 4200, 1400, 'highpass'); } },
    slash: { like: 'dash', v: 5.7, f({ tone, sweep }) { sweep(0.1, 0.18, 3400, 900); tone(1240, 0.05, 'square', 0.018, 0.6, 0.03); } },
    blade: { like: 'dash', v: 3.5, f({ tone, sweep }) { sweep(0.13, 0.2, 4600, 1100); tone(2640, 0.16, 'triangle', 0.035, 0.85, 0.02); tone(3520, 0.12, 'sine', 0.02, 0.9, 0.03); } },
    bite: { like: 'hit', v: 6.8, f({ tone, noise, sweep }) { sweep(0.06, 0.16, 1500, 500); noise(0.05, 0.14, 1100, 0.03); tone(210, 0.07, 'sawtooth', 0.04, 0.5); } },
    smash: { like: 'blast', v: 1.2, f({ tone, noise, sweep }) { tone(66, 0.42, 'triangle', 0.4, 0.45); noise(0.28, 0.26, 620); sweep(0.6, 0.08, 520, 90, 'lowpass'); } },
    // 쓰러짐
    dieIron: { like: 'hit', v: 1.58, f({ tone, noise }) { noise(0.24, 0.18, 1300); tone(130, 0.2, 'triangle', 0.2, 0.35); tone(760, 0.05, 'square', 0.03, 0.6, 0.06); tone(540, 0.06, 'square', 0.025, 0.6, 0.13); } },
    dieSpore: { like: 'hit', v: 1.76, f({ tone, noise, sweep }) { sweep(0.22, 0.26, 1300, 170, 'lowpass'); tone(210, 0.2, 'sine', 0.14, 0.3); noise(0.07, 0.12, 520, 0.09); } },
    dieCrystal: { like: 'shieldbreak', v: 2.16, f({ tone, sweep }) { sweep(0.24, 0.1, 6400, 1900, 'highpass'); [2349, 1865, 1480, 2794].forEach((n, i) => tone(n, 0.13, 'triangle', 0.045, 0.8, i * 0.035)); } },
    crumble: { like: 'blast', v: 0.86, f({ tone, noise, sweep }) { tone(54, 1.2, 'triangle', 0.4, 0.5); noise(0.9, 0.3, 560); sweep(1.6, 0.16, 900, 80, 'lowpass', 0.1); [0.12, 0.27, 0.5, 0.74].forEach((d) => noise(0.1, 0.14, 900, d)); } },
    heroDown: { like: 'implode', v: 1.06, f({ tone, sweep }) { [587, 440, 294].forEach((n, i) => tone(n, 0.34, 'triangle', 0.1, 0.94, i * 0.13)); tone(73, 0.8, 'triangle', 0.3, 0.6); sweep(0.7, 0.14, 2200, 140, 'lowpass'); } },
    // 기술
    lineIron: { like: 'rail', v: 1.02, f({ tone, sweep }) { sweep(0.05, 0.22, 6500, 3000, 'highpass'); tone(1700, 0.3, 'sawtooth', 0.09, 0.06); tone(92, 0.42, 'triangle', 0.36, 0.35); sweep(0.8, 0.09, 3000, 280); } },
    lineSpore: { like: 'rocket', v: 1.74, f({ tone, sweep }) { sweep(0.4, 0.26, 2600, 500, 'bandpass'); tone(300, 0.3, 'sawtooth', 0.06, 0.35); tone(120, 0.3, 'triangle', 0.2, 0.5); sweep(0.8, 0.08, 1800, 700, 'highpass', 0.1); } },
    lineCrystal: { like: 'beam', v: 1.17, f({ tone, sweep }) { tone(110, 0.4, 'triangle', 0.3, 0.45); [1175, 1480, 1760, 2349].forEach((n, i) => tone(n, 0.26, 'triangle', 0.055, 0.98, i * 0.035)); sweep(0.4, 0.14, 5600, 1500, 'highpass'); } },
    chain: { like: 'anchor', v: 0.72, f({ tone, sweep }) { sweep(0.24, 0.16, 700, 2500); for (let i = 0; i < 6; i++) tone(980 - i * 60, 0.03, 'square', 0.035, 0.8, i * 0.035); tone(120, 0.18, 'triangle', 0.28, 0.5, 0.2); } },
    orbital: { like: 'blast', v: 0.77, f({ tone, noise, sweep }) { sweep(0.3, 0.18, 7000, 900, 'highpass'); tone(58, 1.1, 'triangle', 0.46, 0.45, 0.05); noise(0.7, 0.34, 900, 0.05); sweep(1.5, 0.14, 800, 70, 'lowpass', 0.1); } },
    splash: { like: 'blast', v: 1.68, f({ tone, noise, sweep }) { sweep(0.3, 0.34, 1700, 200, 'lowpass'); tone(150, 0.34, 'sine', 0.26, 0.3); for (const d of [0.1, 0.17, 0.26]) noise(0.06, 0.12, 900, d); sweep(0.9, 0.05, 3200, 1500, 'highpass', 0.12); } },
    shatter: { like: 'shieldbreak', v: 1.05, f({ tone, sweep }) { tone(82, 0.6, 'triangle', 0.34, 0.45); sweep(0.6, 0.18, 6800, 1200, 'highpass'); [1397, 1760, 2093, 2637, 2093].forEach((n, i) => tone(n, 0.3, 'triangle', 0.05, 0.97, i * 0.045)); } },
    pulse: { like: 'shieldup', v: 0.82, f({ tone }) { [392, 587, 784].forEach((n, i) => tone(n, 0.3, 'sine', 0.08, 0, i * 0.05)); } },
    surge: { like: 'shieldup', v: 1.4, f({ tone, sweep }) { sweep(0.35, 0.16, 500, 3600, 'bandpass'); [440, 660, 990].forEach((n, i) => tone(n, 0.22, 'sawtooth', 0.045, 1.2, i * 0.06)); tone(110, 0.3, 'triangle', 0.2, 1.4); } },
    blink: { like: 'dash', v: 1.7, f({ tone, sweep }) { sweep(0.16, 0.2, 1200, 6400, 'highpass'); [2093, 2637].forEach((n, i) => tone(n, 0.16, 'triangle', 0.05, 0.9, i * 0.04)); tone(300, 0.14, 'sine', 0.1, 2.2); } },
    roll: { like: 'dash', v: 1, f({ tone, noise, sweep }) { sweep(0.24, 0.24, 2600, 500, 'bandpass'); noise(0.08, 0.12, 700, 0.14); tone(140, 0.12, 'triangle', 0.16, 0.5, 0.14); } },
    armor: { like: 'build', v: 0.9, f({ tone, noise, sweep }) { noise(0.08, 0.2, 1800); tone(82, 0.5, 'triangle', 0.36, 0.6); [330, 247, 196].forEach((n, i) => tone(n, 0.09, 'square', 0.05, 0.8, 0.06 + i * 0.09)); sweep(0.6, 0.14, 4200, 900, 'highpass', 0.1); } },
    swarm: { like: 'roar', v: 2.4, f({ tone, noise, sweep }) { sweep(0.5, 0.26, 300, 1300, 'lowpass'); for (let i = 0; i < 6; i++) tone(520 + i * 70, 0.06, 'sawtooth', 0.03, 0.6, 0.08 + i * 0.05); noise(0.3, 0.14, 900, 0.1); } },
    combo: { like: 'gold', v: 1.7, f({ tone }) { const k = Math.pow(2, step / 12); tone(784 * k, 0.09, 'triangle', 0.09, 1); tone(1175 * k, 0.16, 'triangle', 0.08, 1, 0.05); } }, // 이어질수록 높아진다
    veil: { like: 'dash', v: 1.53, f({ tone, sweep }) { sweep(0.5, 0.16, 2400, 300, 'bandpass', 0, 0.06); tone(320, 0.4, 'sine', 0.06, 0.4); } },
    promote: { like: 'level', v: 1, f({ tone }) { [[523, 0, 0.12], [659, 0.1, 0.12], [784, 0.2, 0.42]].forEach(([n, at, len]) => { tone(n, len, 'triangle', 0.13, 1, at); tone(n * 2, len, 'sine', 0.05, 1, at); }); } },
    ace: { like: 'unlock', v: 1, f({ tone, sweep }) { [[392, 0, 0.14], [523, 0.12, 0.14], [659, 0.24, 0.14], [1047, 0.36, 0.7]].forEach(([n, at, len]) => { tone(n, len, 'triangle', 0.14, 1, at); tone(n / 2, len, 'sawtooth', 0.05, 1, at); }); sweep(0.8, 0.04, 2400, 6200, 'bandpass', 0.05, 0.34); } },
    horn: { like: 'level', v: 1, f({ tone, sweep }) { [[196, 0, 0.26], [294, 0.2, 0.2], [392, 0.36, 0.62]].forEach(([n, at, len]) => { tone(n, len, 'sawtooth', 0.11, 1, at); tone(n * 2, len, 'triangle', 0.06, 1, at); }); sweep(0.9, 0.04, 900, 2600, 'bandpass', 0.05, 0.3); } },
    lock: { like: 'warn', v: 1, f({ tone, sweep }) { sweep(0.04, 0.14, 5200, 2600, 'highpass'); [1319, 1319, 1976].forEach((n, i) => tone(n, 0.07, 'square', 0.05, 1, i * 0.08)); tone(165, 0.16, 'triangle', 0.2, 0.5); } },
    hiss: { like: 'dash', v: 1.5, f({ tone, noise, sweep }) { noise(0.07, 0.2, 900); sweep(1.3, 0.2, 3600, 1100, 'bandpass', 0.04, 0.1); tone(110, 0.16, 'triangle', 0.2, 0.5); } },
    grow: { like: 'shieldup', v: 1, f({ tone, sweep }) { sweep(0.6, 0.12, 300, 1500, 'bandpass'); [330, 415, 494, 659, 831].forEach((n, i) => tone(n, 0.34, 'sine', 0.07, 1.02, i * 0.07)); tone(165, 0.5, 'triangle', 0.14, 1.2); } },
    roots: { like: 'blast', v: 0.9, f({ tone, noise, sweep }) { tone(62, 0.6, 'triangle', 0.36, 1.4); sweep(0.7, 0.26, 260, 1300, 'lowpass'); for (let i = 0; i < 6; i++) noise(0.05, 0.16, 1100 + i * 160, 0.05 + i * 0.07); } },
    void: { like: 'implode', v: 1, f({ tone, sweep }) { tone(220, 1.1, 'sawtooth', 0.09, 0.2); tone(55, 1.4, 'triangle', 0.4, 0.7); sweep(1.2, 0.2, 5200, 260, 'bandpass', 0, 0.2); [1760, 1480, 1175].forEach((n, i) => tone(n, 0.3, 'sine', 0.04, 0.6, i * 0.12)); } },
    starfall: { like: 'blast', v: 0.8, f({ tone, noise, sweep }) { sweep(0.18, 0.2, 7000, 1500, 'highpass'); tone(74, 0.5, 'triangle', 0.34, 0.45); noise(0.24, 0.18, 1200); [2093, 2637, 3136].forEach((n, i) => tone(n, 0.24, 'triangle', 0.045, 0.9, i * 0.03)); } },
    deploy: { like: 'build', v: 1.86, f({ tone, noise }) { noise(0.1, 0.16, 1200); tone(160, 0.14, 'triangle', 0.2, 0.6); [520, 700].forEach((n, i) => tone(n, 0.05, 'square', 0.04, 0, 0.1 + i * 0.07)); } },
    pop: { like: 'hit', v: 1.8, f({ tone, noise }) { noise(0.14, 0.18, 1200); tone(170, 0.14, 'triangle', 0.18, 0.4); } },
    crit: { like: 'hit', v: 1.66, f({ tone, sweep }) { sweep(0.05, 0.14, 5000, 2600, 'highpass'); tone(1760, 0.1, 'triangle', 0.07, 0.75); tone(110, 0.12, 'triangle', 0.2, 0.5); } },
    // 수호자·결전 병기·날씨
    quake: { like: 'blast', v: 0.76, f({ tone, noise, sweep }) { tone(44, 1.1, 'triangle', 0.5, 0.6); noise(0.6, 0.3, 420); sweep(1.4, 0.18, 420, 70, 'lowpass'); } },
    frost: { like: 'shieldbreak', v: 1.01, f({ tone, sweep }) { sweep(0.9, 0.2, 7000, 1400, 'highpass'); [1245, 1661, 1976, 2489].forEach((n, i) => tone(n, 0.5, 'sine', 0.05, 0.98, i * 0.06)); tone(70, 0.6, 'triangle', 0.28, 0.5); } },
    lava: { like: 'blast', v: 0.71, f({ tone, noise, sweep }) { sweep(0.7, 0.3, 260, 1100, 'lowpass', 0, 0.12); tone(62, 0.7, 'triangle', 0.36, 0.6); noise(0.5, 0.2, 700, 0.1); } },
    growl: { like: 'roar', v: 0.87, f({ tone, noise }) { tone(104, 0.8, 'sawtooth', 0.16, 0.55); tone(69, 0.9, 'square', 0.09, 0.6, 0.05); noise(0.7, 0.12, 380); } },
    giant: { like: 'roar', v: 1.23, f({ tone, sweep }) { tone(49, 1.4, 'sawtooth', 0.16, 1.5); [147, 220, 294].forEach((n, i) => tone(n, 0.9, 'sawtooth', 0.05, 1, 0.12 * i)); sweep(1.2, 0.2, 200, 2400, 'bandpass', 0, 0.7); } },
    bolt: { like: 'beam', v: 1.1, f({ tone, noise, sweep }) { sweep(0.12, 0.26, 7500, 1600, 'highpass'); noise(0.3, 0.2, 2200, 0.02); tone(96, 0.4, 'sawtooth', 0.16, 0.5); [1480, 1109].forEach((n, i) => tone(n, 0.12, 'square', 0.03, 0.7, i * 0.05)); } },
    charge: { like: 'shieldup', v: 1, f({ tone, sweep }) { tone(98, 2, 'sawtooth', 0.08, 2.4); tone(147, 2, 'triangle', 0.12, 2.4); sweep(2, 0.16, 300, 5200, 'bandpass', 0, 1.7); [0, 0.55, 1, 1.35, 1.6, 1.8].forEach((d) => tone(988, 0.07, 'square', 0.035, 1, d)); } },
    skyfall: { like: 'blast', v: 0.7, f({ tone, noise, sweep }) { sweep(0.25, 0.3, 8000, 700, 'highpass'); tone(41, 1.8, 'triangle', 0.6, 0.5); tone(82, 0.9, 'sawtooth', 0.16, 0.4); noise(1.1, 0.4, 700); sweep(2.4, 0.22, 1400, 60, 'lowpass', 0.08); for (const d of [0.25, 0.42, 0.7]) noise(0.12, 0.14, 1100, d); } },
    wind: { like: 'dash', v: 1.33, f({ sweep }) { sweep(5.2, 0.2, 320, 760, 'bandpass', 0, 2); sweep(4.6, 0.07, 1500, 2600, 'bandpass', 0.5, 2.2); } },
  };
  const DIE = { iron: 'dieIron', spore: 'dieSpore', crystal: 'dieCrystal' }, LINE = { iron: 'lineIron', spore: 'lineSpore', crystal: 'lineCrystal' }, AREA = { iron: 'orbital', spore: 'splash', crystal: 'shatter' };

  // 사건 → { name, gain, pan }. view: { cam: 화면 가운데, half: 화면 너비의 절반 }
  function pick(g, f, view) {
    if (f.look === 'cannon' && f.type === 'blast' || f.type === 'cannon' && f.phase === 'aim') { const d = (f.x - view.cam) / view.half; return { name: f.type === 'blast' ? 'skyfall' : 'charge', gain: Math.max(0.5, 1.1 - Math.abs(d) * 0.35), pan: Math.max(-0.75, Math.min(0.75, d * 0.5)) }; } // 궤도포는 어디서 터져도 들린다
    const d = (f.x - view.cam) / view.half, far = Math.abs(d), near = far < 0.75 ? 1 : 1 - (far - 0.75) / 0.6; if (!(near > 0)) return null;
    const side = g.sides[f.team], key = side ? side.key : 'boss', out = (name, gain) => ({ name, gain: gain * near, pan: Math.max(-0.75, Math.min(0.75, d * 0.7)) });
    if (f.type === 'shot' || f.type === 'slash') {
      const e = g.ents.find((q) => q.id === f.id) || {}, hero = e.kind === 'hero', mine = hero && f.team === 0, v = mine ? 1 : hero ? 0.7 : e.armor === 'building' ? 0.6 : e.r >= 20 ? 0.85 : f.big ? 0.6 : 0.36;
      if (key === 'boss') return out(f.type === 'slash' ? 'smash' : 'lava', 0.9);
      if (f.type === 'slash') return out(key === 'spore' ? 'bite' : key === 'crystal' ? 'blade' : hero ? 'hammer' : 'slash', v);
      if (key === 'spore') return out('spit', v);
      if (key === 'crystal') return e.type === 'stasis' ? out('zap', v) : out(hero || f.big ? 'prism' : 'zap', v);
      return e.type === 'emp' ? out('zap', v) : out(f.big ? 'cannon' : hero ? 'sniper' : 'gun', v);
    }
    if (f.type === 'die') return f.kind === 'unit' ? out(DIE[key] || 'dieIron', f.r >= 20 ? 1 : 0.5) : f.kind === 'hero' ? out('heroDown', 1) : f.kind === 'boss' ? out('quake', 1) : out('crumble', f.kind === 'turret' ? 0.7 : 1);
    if (f.type === 'beam') return out(LINE[key], f.team ? 0.75 : 1);
    if (f.type === 'arc') return out('zap', 0.3);
    if (f.type === 'hook') return out('chain', 1);
    if (f.type === 'zone') return out({ smoke: 'hiss', bloom: 'grow', pull: 'void', wall: 'roots' }[f.look], f.team ? 0.6 : 1);
    if (f.type === 'mark') return out('lock', f.team ? 0.7 : 1);
    if (f.type === 'blast' && { drop: 1, grove: 1, star: 1 }[f.look]) return out({ drop: 'orbital', grove: 'roots', star: 'starfall' }[f.look], f.look === 'star' ? 0.6 : f.team ? 0.7 : 1);
    if (f.type === 'blast') return f.look === 'golem' ? out('quake', 1) : f.look === 'warden' ? out('frost', 1) : f.look === 'keeper' ? out('bolt', 1.3) : key === 'boss' ? out('lava', 0.8) : f.soft ? out('deploy', 0.8) : f.r < 60 ? out('pulse', 0.8) : out(AREA[key], f.wake ? 0.5 : f.team ? 0.8 : 1);
    if (f.type === 'pop') return out('pop', 0.5);
    if (f.type === 'crit') return f.team === 0 ? out('crit', 0.7) : null;
    if (f.type === 'veil') return out('veil', f.team ? 0.6 : 1);
    if (f.type === 'skill') return out({ haste: 'surge', dash: key === 'crystal' ? 'blink' : 'roll', heal: 'pulse', shield: 'pulse', mode: 'armor', summon: 'swarm', rally: 'horn', decoy: 'blink' }[f.kind], f.team ? 0.6 : 1);
    if (f.type === 'guard') return out('pulse', f.team ? 0.6 : 1);
    if (f.type === 'hatch') return out('dieSpore', 0.6);
    if (f.type === 'cast') return out('growl', 0.8);
    if (f.type === 'wakecast') return out('growl', 1);
    if (f.type === 'slain') return out('quake', 1);
    if (f.type === 'finisher' || f.type === 'awaken') return out('giant', 1);
    if (f.type === 'gold' || f.type === 'level') return f.team === 0 ? out(f.type, 1) : null;
    return null;
  }

  let audio = null, own = false, step = 0;
  function attach(A) { audio = A; own = !!A.add; if (own) for (const k in VOICES) A.add('lane_' + k, VOICES[k].f, VOICES[k].v); }
  function play(name, opt, n) { step = n || 0; const v = VOICES[name]; audio.play(v ? (own ? 'lane_' + name : v.like) : name, opt); }
  function hear(g, f, view) { const s = pick(g, f, view); if (s) play(s.name, s); }
  return { VOICES, KNOWN, pick, attach, play, hear };
});
