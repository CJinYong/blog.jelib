/* 최전선 — 소리를 내는 손: 곡(fps-music.js)을 악기와 북으로 연주하고, 상황에 따라 곡을 갈아 끼우며, 전장마다 다른 주변 소리를 깐다.
   소리 장치와 음량은 audio.js 의 것을 쓴다(NF_AUDIO.setScore). 북은 미리 구워 두고, 한 번에 조금씩만 예약해 화면을 멈추지 않는다 */
(function (root, make) { const node = typeof module !== 'undefined' && module.exports, api = make(node ? require('./fps-music.js') : root.NF_FPS_MUSIC); if (node) module.exports = api; else { root.NF_FPS_SOUND = api; if (root.NF_AUDIO && root.NF_AUDIO.setScore) root.NF_AUDIO.setScore(api.open); } })(typeof window !== 'undefined' ? window : globalThis, function (M) {
  'use strict';
  const AHEAD = 0.5, VOICES = 40, STEPS = 3, LOUD = 0.36; // 앞서 예약하는 시간(초), 함께 울리는 음의 한도, 한 번에 예약하는 칸 수, 곡 전체의 크기
  const clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const hz = (n) => 440 * Math.pow(2, (n - 69) / 12), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------------- 악기 ----------------
     w: 배음의 세기, v: 크기, a: 살아나는 시간, r: 사라지는 시간, pluck: 뜯는 악기가 잦아드는 시간, cut: 걸러내는 높이 [처음, 나중, 걸리는 시간] (음 높이의 배수), det: 겹쳐 울리는 두 번째 소리의 어긋남(센트), vib: 떨림, slide: 앞에서 미끄러져 오는 반음, echo: 메아리 */
  const saw = (n, k) => Array.from({ length: n }, (_, i) => Math.pow(i + 1, -k)), bell = (f, c, w) => Math.exp(-((f - c) ** 2) / (2 * w * w));
  const WAVES = {
    strings: saw(12, 1.25), dark: saw(7, 1.6), air: [1, 0.36, 0.3, 0.12, 0.14, 0.06, 0.07, 0.03], frost: [1, 0.5, 0.12, 0.26, 0.06, 0.1, 0.02, 0.07], choir: Array.from({ length: 14 }, (_, i) => { const f = 260 * (i + 1); return (0.22 + bell(f, 700, 160) + 0.7 * bell(f, 1150, 200) + 0.4 * bell(f, 2750, 380)) / Math.pow(i + 1, 0.55); }),
    pluck: [1, 0.42, 0.2, 0.12, 0.07, 0.04], oud: [1, 0.72, 0.56, 0.32, 0.26, 0.16, 0.12, 0.08, 0.05], harp: [1, 0.3, 0.12, 0.05, 0.02], glass: [1, 0.05, 0.2, 0.02, 0.06, 0, 0.03], icebell: [1, 0.03, 0.02, 0.3, 0.01, 0.05, 0, 0.04], squeeze: [1, 0.46, 0.66, 0.3, 0.4, 0.2, 0.22, 0.12, 0.12, 0.07, 0.05], bell: [1, 0.55, 0.12, 0.26, 0.05, 0.08, 0.02, 0.04],
    horn: [1, 0.82, 0.6, 0.4, 0.22, 0.12, 0.07, 0.04], brass: [1, 0.95, 0.88, 0.74, 0.58, 0.44, 0.32, 0.22, 0.15, 0.1, 0.06], reed: [1, 0.28, 0.8, 0.22, 0.5, 0.16, 0.3, 0.1, 0.13, 0.05], flute: [1, 0.24, 0.1, 0.03], cello: [1, 0.78, 0.55, 0.42, 0.3, 0.2, 0.13, 0.09, 0.05],
    bow: saw(16, 1), pulse: Array.from({ length: 14 }, (_, i) => Math.sin((i + 1) * Math.PI * 0.28) / (i + 1)), neon: saw(12, 1.05), round: [1, 0.62, 0.4, 0.24, 0.13, 0.08, 0.05], deep: [1, 0.4, 0.34, 0.16, 0.12, 0.06], growl: [1, 0.85, 0.75, 0.62, 0.52, 0.42, 0.34, 0.25, 0.18, 0.12],
  };
  const I = {
    // 깔개
    strings: { w: 'strings', v: 0.038, a: 0.5, r: 0.9, cut: [2.2, 6.5, 1.4] }, dark: { w: 'dark', v: 0.052, a: 0.7, r: 1.0, cut: [2, 5, 1.6] }, air: { w: 'air', v: 0.041, a: 0.6, r: 1.1, cut: [2.5, 9, 1.6] }, frost: { w: 'frost', v: 0.044, a: 0.55, r: 1.1, cut: [2.4, 8, 1.8] }, choir: { w: 'choir', v: 0.042, a: 0.45, r: 0.8, cut: [4, 12, 1] },
    // 뜯는 악기
    pluck: { w: 'pluck', v: 0.095, a: 0.004, pluck: 0.7, echo: 0.3 }, oud: { w: 'oud', v: 0.092, a: 0.003, pluck: 0.55, echo: 0.22, slide: -0.4 }, oudlow: { w: 'oud', v: 0.15, a: 0.003, pluck: 0.34, cut: [9, 3, 0.12] }, harp: { w: 'harp', v: 0.085, a: 0.004, pluck: 1.5, echo: 0.35 }, glass: { w: 'glass', v: 0.066, a: 0.004, pluck: 0.9, echo: 0.45 }, icebell: { w: 'icebell', v: 0.07, a: 0.003, pluck: 1.15, echo: 0.42 }, chime: { w: 'bell', v: 0.06, a: 0.004, pluck: 1.4, echo: 0.4 }, toll: { w: 'bell', v: 0.06, a: 0.006, pluck: 2.2, echo: 0.3 }, bell: { w: 'bell', v: 0.082, a: 0.006, pluck: 1.9, echo: 0.35 },
    // 가락
    horn: { w: 'horn', v: 0.082, a: 0.05, r: 0.22, cut: [2.6, 6, 0.16], vib: 9, echo: 0.2 }, brass: { w: 'brass', v: 0.095, a: 0.035, r: 0.18, cut: [2, 7, 0.13], vib: 8, det: 9, echo: 0.14 }, reed: { w: 'reed', v: 0.112, a: 0.03, r: 0.14, vib: 22, slide: -0.9, echo: 0.26 }, squeeze: { w: 'squeeze', v: 0.07, a: 0.045, r: 0.13, cut: [3.2, 6.5, 0.14], det: 6, vib: 6, echo: 0.24 }, flute: { w: 'flute', v: 0.075, a: 0.07, r: 0.24, vib: 14, slide: -0.3, breath: 0.012, echo: 0.4 }, neon: { w: 'neon', v: 0.062, a: 0.02, r: 0.3, cut: [8, 3.4, 0.35], det: 11, vib: 7, echo: 0.34 }, glasslead: { w: 'glass', v: 0.085, a: 0.008, pluck: 1.7, echo: 0.5 }, choirlead: { w: 'choir', v: 0.07, a: 0.16, r: 0.5, vib: 12, echo: 0.3 }, cello: { w: 'cello', v: 0.09, a: 0.09, r: 0.35, cut: [3, 6, 0.3], vib: 13, echo: 0.2 }, call: { w: 'brass', v: 0.075, a: 0.02, r: 0.3, cut: [2.4, 8, 0.1], echo: 0.25 },
    // 낮은 자리
    bow: { w: 'bow', v: 0.15, a: 0.006, r: 0.07, gate: 0.62, cut: [9, 4, 0.09] }, pulse: { w: 'pulse', v: 0.12, a: 0.004, r: 0.05, gate: 0.55, cut: [7, 2.4, 0.1] }, round: { w: 'round', v: 0.125, a: 0.008, r: 0.12, cut: [11, 4.5, 0.18] }, deep: { w: 'deep', v: 0.135, a: 0.012, r: 0.18, cut: [6, 12, 0.3] }, growl: { w: 'growl', v: 0.105, a: 0.006, r: 0.07, gate: 0.72, cut: [14, 6, 0.12] },
  };
  // 자리마다의 좌우와, 곡·단계마다의 크기 [잔잔함, 전투, 격전]
  const PAN = { pad: 0, arp: -0.28, lead: 0.06, harm: -0.16, ost: 0.3, bass: 0, drum: 0, cue: 0.04 };
  const MIX = {
    title: { pad: [1.15, 1.05, 1], arp: [0.9, 0.85, 0.85], lead: [0.8, 0.8, 0.9], harm: [0, 0, 0.7], ost: [0, 0, 0.6], bass: [0.5, 0.7, 0.8], drum: [0, 0.4, 0.6], cue: [1, 1, 1] },
    field: { pad: [1.2, 0.95, 0.85], arp: [0.85, 0.7, 0.6], lead: [0.6, 1, 1.05], harm: [0, 0, 0.6], ost: [0, 0, 0.9], bass: [0.45, 0.85, 0.95], drum: [0, 0.75, 0.8], cue: [0.8, 1, 1.1] },
    canyon: { pad: [1.1, 0.9, 0.8], arp: [0.85, 0.75, 0.7], lead: [0.6, 1, 1.05], harm: [0, 0, 0.5], ost: [0, 0, 0.75], bass: [0.45, 0.85, 0.95], drum: [0, 0.85, 1], cue: [0.8, 1, 1.1] },
    city: { pad: [1.15, 1, 0.85], arp: [0.9, 0.75, 0.65], lead: [0.6, 1, 1.05], harm: [0, 0, 0.55], ost: [0, 0, 0.9], bass: [0.45, 0.85, 0.95], drum: [0, 1.05, 1.05], cue: [0.8, 1, 1.1] },
    harbor: { pad: [1.15, 0.95, 0.85], arp: [0.9, 0.8, 0.7], lead: [0.6, 1, 1.05], harm: [0, 0, 0.6], ost: [0, 0, 0.8], bass: [0.45, 0.85, 0.95], drum: [0, 0.85, 0.9], cue: [0.8, 1, 1.1] },
    boss: { pad: [1, 1, 0.95], arp: [1, 0.9, 0.7], lead: [0.7, 1, 1.05], harm: [0, 0, 0.6], ost: [0, 0.85, 1], bass: [0.5, 0.85, 0.95], drum: [0, 0.6, 0.52], cue: [1, 1, 1.1] },
    end: { pad: [1, 1, 1], arp: [1, 1, 1], lead: [1.2, 1.2, 1.2], harm: [1, 1, 1], ost: [1, 1, 1], bass: [0.9, 0.9, 0.9], drum: [0.8, 0.8, 0.8], cue: [1, 1, 1] },
  };

  /* ---------------- 북: 처음에 조금씩 구워 두고 되풀이해 쓴다 ----------------
     f(t, n) 은 t 초의 값. n 은 잡음(-1~1), lo·hi 는 낮은 쪽과 높은 쪽만 남긴 잡음 */
  const TAU = Math.PI * 2, X = Math.exp, sweepOf = (base, add, rate) => (t) => TAU * (base * t + add * (1 - X(-rate * t)) / rate); // 떨어지는 음의 위상
  const kickP = sweepOf(46, 150, 34), taikoP = sweepOf(64, 62, 20), boomP = sweepOf(36, 74, 8), tomP = [0, 196, 146, 104].map((f) => sweepOf(f, f * 0.55, 18));
  const tom = (i) => (t, n, lo) => Math.sin(tomP[i](t)) * X(-t * 8.5) + lo * X(-t * 60) * 0.8;
  const DRUMS = {
    k: { len: 0.34, v: 0.3, f: (t, n, lo, hi) => Math.tanh(1.5 * (Math.sin(kickP(t)) * X(-t * 9.5) + hi * X(-t * 420) * 0.5 + lo * X(-t * 90) * 0.5)) },
    d: { len: 0.95, v: 0.25, f: (t, n, lo) => Math.tanh(1.4 * (Math.sin(taikoP(t)) * X(-t * 5.4) + 0.4 * Math.sin(taikoP(t) * 1.59) * X(-t * 12) + lo * X(-t * 34) * 1.3)) },
    s: { len: 0.28, v: 0.2, f: (t, n, lo, hi) => hi * X(-t * 16) * 0.75 + (Math.sin(TAU * 188 * t) + 0.6 * Math.sin(TAU * 331 * t)) * X(-t * 25) * 0.42 },
    p: { len: 0.26, v: 0.2, f: (t, n, lo, hi) => { let a = 0; for (const d of [0, 0.011, 0.023]) if (t >= d) a = Math.max(a, X(-(t - d) * 160)); return (hi * 0.7 + lo * 0.6) * Math.max(a, 0.5 * X(-t * 17)); } },
    h: { len: 0.07, v: 0.085, f: (t, n, lo, hi) => hi * X(-t * 72) }, q: { len: 0.09, v: 0.09, f: (t, n, lo, hi) => hi * Math.min(1, t / 0.014) * X(-t * 48) },
    r: { len: 0.07, v: 0.12, f: (t, n, lo, hi) => (Math.sin(TAU * 1720 * t) * 0.6 + Math.sin(TAU * 2470 * t) * 0.4) * X(-t * 85) + hi * X(-t * 300) * 0.4 },
    t1: { len: 0.42, v: 0.2, f: tom(1) }, t2: { len: 0.46, v: 0.2, f: tom(2) }, t3: { len: 0.52, v: 0.22, f: tom(3) },
    c: { len: 2.3, v: 0.1, f: (t, n, lo, hi) => (hi * 0.8 + 0.2 * Math.sin(TAU * 3170 * t) * Math.sin(TAU * 5230 * t) + 0.15 * Math.sin(TAU * 4410 * t) * Math.sin(TAU * 7019 * t)) * (0.6 * X(-t * 2.1) + 0.5 * X(-t * 12)) },
    boom: { len: 2, v: 0.3, f: (t, n, lo) => Math.tanh(1.6 * (Math.sin(boomP(t)) * X(-t * 2.5) + lo * X(-t * 6) * 1.1)) },
    swell: { len: 1.5, v: 0.08, f: (t, n, lo, hi) => (hi * 0.7 + lo * 0.5) * Math.pow(t / 1.5, 3) * Math.min(1, (1.5 - t) / 0.02) },
  };
  /* 북과 주변 소리의 재료를 미리 셈해 둔다. 소리 장치가 켜지기 전(첫 화면)부터 화면 한 장에 조금씩 나아가므로,
     첫 전투가 시작될 때는 느린 휴대폰에서도 다 되어 있다. 한 걸음은 2048칸이다 */
  const RATE = 44100, HISS = 22050, raw = {};
  function* cooking() {
    for (const k in DRUMS) {
      const D = DRUMS[k], len = Math.round(D.len * RATE), d = new Float32Array(len); let seed = 77, lo = 0, lo2 = 0;
      for (let i = 0; i < len; i++) { seed = (seed * 16807) % 2147483647; const n = seed / 1073741823.5 - 1; lo += (n - lo) * 0.09; lo2 += (n - lo2) * 0.55; d[i] = D.f(i / RATE, n, lo * 2.2, n - lo2) * Math.min(1, (len - i) / 200); if (i % 2048 === 2047) yield; }
      raw[k] = d; yield;
    }
    for (const kind of ['pink', 'brown']) { // 되풀이할 잡음. 이음새가 들리지 않게 끝을 처음에 겹친다
      const len = HISS * 6, over = 4000, d = new Float32Array(len + over); let s = 5, a = 0, c = 0, e = 0;
      for (let i = 0; i < d.length; i++) { s = (s * 48271) % 2147483647; const n = s / 1073741823.5 - 1; if (kind === 'pink') { a = 0.997 * a + n * 0.03; c = 0.963 * c + n * 0.07; e = 0.57 * e + n * 0.3; d[i] = (a + c + e + n * 0.12) * 0.8; } else { a = (a + 0.02 * n) / 1.02; d[i] = a * 3.2; } if (i % 4096 === 4095) yield; }
      for (let i = 0; i < over; i++) d[i] = d[i] * Math.sqrt(i / over) + d[len + i] * Math.sqrt(1 - i / over);
      raw[kind] = d.subarray(0, len); yield;
    }
  }
  const oven = cooking(); let cooked = false;
  function cook(ms) { if (cooked) return true; const s = clock(); do cooked = !!oven.next().done; while (!cooked && clock() - s < ms); return cooked; }
  function pour(ac, k, rate) { if (!raw[k]) return null; const b = ac.createBuffer(1, raw[k].length, rate); b.getChannelData(0).set(raw[k]); return b; }

  /* ---------------- 지휘: 지금 어떤 곡을 어떤 세기로 ----------------
     게임 상태만 읽어 { song, heat 0~1, shift, rage, hush, place } 를 정한다. o: { demo 첫 화면, open 열린 창, paused } */
  const MAPS = ['field', 'canyon', 'city', 'harbor'], placeOf = (g) => (g && MAPS.includes(g.mapKey) ? g.mapKey : 'field');
  function direct(g, o) {
    const place = placeOf(g), out = { song: 'title', heat: 0, shift: 0, rage: false, hush: '', place, soft: false };
    if (!g || o.demo || g.over) { out.heat = o.load ? 1 : ['sortie', 'daily', 'lab', 'ops', 'brief'].includes(o.open) ? 0.4 : 0; out.soft = true; return out; }
    out.song = place; out.hush = g.p.dead > 0 ? 'dead' : o.paused ? 'pause' : g.choice ? 'card' : '';
    let boss = false, near = 0; for (const e of g.enemies) { if (e.hp <= 0) continue; if (e.type === 'boss') { boss = true; if (e.enraged) out.rage = true; } if (Math.hypot(e.x - g.p.x, e.z - g.p.z) < 14) near++; }
    const n = g.enemies.length, tower = g.tower && g.tower.open;
    if (boss) { out.song = 'boss'; out.shift = M.BOSS_KEY[place]; out.heat = clamp(0.45 + n / 40 + (out.rage ? 1 : 0), 0, 1); return out; }
    out.heat = clamp(n / 20 + near / 16 + (n && g.over_ > 0 ? 0.15 : 0) + (tower ? 0.45 : 0), 0, 1); return out;
  }
  // 세기를 단계로. 오를 때보다 내려갈 때 문턱이 낮아 오락가락하지 않는다
  const keyOf = (id) => (M.KEYS[id] == null ? 2 : M.KEYS[id]);
  const UP = [0.12, 0.78], DOWN = [0.05, 0.5];
  const stageOf = (heat, now) => { let s = now; while (s < 2 && heat >= UP[s]) s++; while (s > 0 && heat < DOWN[s - 1]) s--; return s; };

  /* ---------------- 연주 ---------------- */
  let light = false; // 휴대폰: 겹소리와 받쳐 주는 가락을 빼고 음의 한도를 낮춘다
  let live = null, want = { song: 'title', heat: 0, shift: 0, rage: false, hush: '', place: 'field', soft: true };
  function open(kit) {
    const { ac, music } = kit, gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, slow = (p) => { try { p.automationRate = 'k-rate'; } catch (e) { /* 지원하지 않으면 그대로 */ } return p; }, set = (p, v, t, k) => { if (p.setTargetAtTime) p.setTargetAtTime(v, t, k); else p.value = v; };
    // 모인 소리 → 막힘(쓰러짐·멈춤) → 물러남(폭발) → 음악 음량
    const duckG = gain(1, gain(LOUD, music)), veil = ac.createBiquadFilter(), mix = gain(1, veil); veil.type = 'lowpass'; veil.frequency.value = 19000; veil.connect(duckG);
    // 박자에 맞춘 메아리(악기 묶음마다 하나). 깔개는 두 갈래 떨림으로 넓힌다
    const echoOf = () => { const echo = ac.createDelay(1.5), back = gain(0.36), tame = ac.createBiquadFilter(); tame.type = 'lowpass'; tame.frequency.value = 2600; echo.connect(tame); tame.connect(back); back.connect(echo); tame.connect(mix); return echo; };
    const panTo = (v, to) => { if (!v || !ac.createStereoPanner) return to; const p = ac.createStereoPanner(); p.pan.value = v; p.connect(to); return p; };
    const wide = gain(0.72); for (const [time, rate, side] of [[0.013, 0.21, -0.75], [0.019, 0.33, 0.75]]) { const d = ac.createDelay(0.1), lfo = ac.createOscillator(), dep = gain(0.0026); d.delayTime.value = time; lfo.frequency.value = rate; lfo.connect(dep); dep.connect(d.delayTime); lfo.start(); wide.connect(d); d.connect(panTo(side, mix)); }
    const waves = {}, waveOf = (k) => { if (!waves[k] && ac.createPeriodicWave) { const a = WAVES[k], im = new Float32Array(a.length + 1); a.forEach((v, i) => { im[i + 1] = v; }); waves[k] = ac.createPeriodicWave(new Float32Array(a.length + 1), im); } return waves[k]; };
    const cold = Object.keys(WAVES), wave = (o, k) => { if (o.setPeriodicWave && waveOf(k)) o.setPeriodicWave(waveOf(k)); else o.type = 'triangle'; };
    const drums = {}, drumOf = (k) => drums[k] || (drums[k] = pour(ac, k, RATE));

    // 곡마다 자리(악기 묶음)를 새로 잡는다. 앞 곡은 제자리에서 사라지고 새 곡은 제 크기로 시작한다
    const ECHO = { arp: 'arp', lead: 'lead', harm: 'harm', cue: '' }; // 메아리로 보내는 자리. 음마다가 아니라 자리마다 한 줄이라 가볍다
    const decks = [0, 1, 2].map(() => { const out = gain(0, mix), parts = {}, send = {}, echo = echoOf(); for (const k in PAN) { parts[k] = gain(1); if (k === 'pad') { parts[k].connect(wide); parts[k].out = null; } else parts[k].connect(panTo(PAN[k], out)); } for (const k in ECHO) { send[k] = gain(k === 'cue' ? 0.22 : 0, echo); parts[k].connect(send[k]); } return { out, parts, echo, send }; });
    // 깔개는 넓히는 갈래를 거치므로 곡이 바뀔 때 제 크기를 따로 줄인다
    let deck = decks[0], di = 0;
    let ends = []; const room = (t) => { ends = ends.filter((e) => e > t); return ends.length < (light ? 22 : VOICES); };
    const LEAN = { arp: 1, ost: 1, h: 1, q: 1, r: 1 }; // 음이 너무 많으면 먼저 빼는 것
    let lvl = {}; // 지금 자리마다의 크기
    function levels(id, stage, t, fast) { const m = MIX[id], who = id === 'end' ? { arp: 'harp', lead: 'call', harm: 'call' } : Object.assign({}, M.SONGS[id].who, stage ? null : { lead: M.SONGS[id].who.soft }); for (const k in who) if (deck.send[k]) set(deck.send[k].gain, (I[who[k]].echo || 0) * 0.8, t, 0.05); for (const k in PAN) { lvl[k] = m[k][stage]; set(deck.parts[k].gain, lvl[k], t, fast ? 0.01 : 0.35); } }

    /* 음 하나 */
    function sing(name, part, t, sec, n, v, rest) {
      const q = I[name], f = hz(n), g = ac.createGain(), o = ac.createOscillator(), to = deck.parts[part], vol = q.v * v; let end; wave(o, q.w); slow(o.frequency); slow(o.detune); o.frequency.setValueAtTime(f, t); // 음높이와 거르개는 표본마다가 아니라 묶음마다 셈해 부담을 줄인다
      if (q.slide && sec > 0.2) { o.frequency.setValueAtTime(f * Math.pow(2, q.slide / 12), t); o.frequency.exponentialRampToValueAtTime(f, t + 0.055); }
      g.gain.setValueAtTime(0.0001, t);
      if (q.pluck) { const len = q.pluck * clamp(1.5 - (n - 60) / 60, 0.6, 1.8); end = t + len; g.gain.linearRampToValueAtTime(vol, t + q.a); g.gain.exponentialRampToValueAtTime(vol * 0.32, t + len * 0.25); g.gain.exponentialRampToValueAtTime(0.0002, end); }
      else { const hold = Math.max(q.a + 0.02, sec * (q.gate || 0.96)); end = t + hold + (rest || q.r); g.gain.linearRampToValueAtTime(vol, t + q.a); g.gain.setValueAtTime(vol, t + hold); g.gain.exponentialRampToValueAtTime(0.0002, end); }
      const list = [o]; if (q.det && !light) { const o2 = ac.createOscillator(); wave(o2, q.w); slow(o2.detune); o2.frequency.setValueAtTime(f, t); o2.detune.value = q.det; o.detune.value = -q.det; list.push(o2); }
      if (q.vib && sec > 0.42) for (const x of list) { const base = x === o ? (q.det ? -q.det : 0) : q.det; let s = t + 0.24, sign = 1; x.detune.setValueAtTime(base, s); while (s + 0.09 < t + sec) { s += 0.092; x.detune.linearRampToValueAtTime(base + sign * q.vib * Math.min(1, (s - t) / 0.7), s); sign = -sign; } }
      let into = g; if (q.cut) { const c = ac.createBiquadFilter(); c.type = 'lowpass'; slow(c.frequency); const top = (k) => clamp(f * k, 220, 12000); c.frequency.setValueAtTime(top(q.cut[0]), t); c.frequency.exponentialRampToValueAtTime(top(q.cut[1]), t + q.cut[2]); c.connect(g); into = c; }
      for (const x of list) { x.connect(into); x.start(t); x.stop(end + 0.02); }
      if (q.breath) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), w = ac.createGain(); s.buffer = kit.hiss(); s.loop = true; b.type = 'bandpass'; b.frequency.value = Math.min(9000, f * 2.6); w.gain.setValueAtTime(0.0001, t); w.gain.linearRampToValueAtTime(q.breath * v, t + 0.06); w.gain.exponentialRampToValueAtTime(0.0002, end); s.connect(b); b.connect(w); w.connect(g); s.start(t); s.stop(end); }
      g.connect(to); ends.push(end);
    }
    // 음이 있는 북은 곡의 으뜸음이나 다섯째 음 가운데 가까운 쪽에 맞춘다
    const SKIN = { d: 64, t1: 196, t2: 146, t3: 104, boom: 36 }, skins = {}; let root = 2;
    function pitchOf(k) { const f = SKIN[k]; if (!f) return 1; const id = k + root; if (!skins[id]) { const n = 69 + 12 * Math.log2(f / 440); let best = 99; for (const p of [root, root + 7]) { const d = M.mod(p - n + 6, 12) - 6; if (Math.abs(d) < Math.abs(best)) best = d; } skins[id] = Math.pow(2, best / 12); } return skins[id]; }
    function hit(k, t, v, part) { const b = drumOf(k); if (!b) return; const s = ac.createBufferSource(), g = gain(DRUMS[k].v * v, deck.parts[part || 'drum']); s.buffer = b; if (SKIN[k]) s.playbackRate.value = pitchOf(k); s.connect(g); s.start(t); let len = DRUMS[k].len; if (v < 0.7 && len > 0.4 && len < 1) { g.gain.setValueAtTime(DRUMS[k].v * v, t); set(g.gain, 0, t + 0.12, 0.07); len = 0.4; s.stop(t + 0.5); } ends.push(t + len); } // 약하게 치는 북은 짧게 끊는다
    function play(e, t, S, shift, unit) {
      if ((light && e.p === 'harm') || (!room(t) && (LEAN[e.p] || LEAN[e.k]))) return; const late = S.swing && e.s % 2 ? S.swing * unit : 0, at = t + late + ((e.s * 7 + turn * 3) % 5) * 0.0012, v = e.v * (0.93 + ((e.s * 5 + turn * 3 + (e.n || 0)) % 7) * 0.02); // 사람 손처럼 때와 세기를 아주 조금씩 다르게
      if (e.p === 'drum') hit(e.k, at, v); else sing(e.w, e.p, at, e.d * unit, e.n + shift, v, e.r);
    }

    /* 흐름: 마디마다 곡·단계·분노를 확인하고, 마지막 박에서 다음을 예고한다 */
    let song = null, turn = 0, step = 0, nextT = 0, stage = 0, shift = 0, rage = false, B = null, cues = [], tail = null, calmT = 0, wasT = 0; const place = {};
    let target = 0; // 가려는 단계
    const speed = () => (rage ? 1.06 : 1), unitOf = () => (tail ? 60 / tail.bpm / tail.beat : M.stepSec(song || 'title') / speed());
    function swap(id, t) {
      if (song) place[song] = turn; const old = deck; old.out.gain.cancelScheduledValues(t); set(old.out.gain, 0, t, 0.16); set(old.parts.pad.gain, 0, t, 0.16); di = (di + 1) % decks.length; deck = decks[di]; deck.out.gain.cancelScheduledValues(t); for (const k in PAN) deck.parts[k].gain.cancelScheduledValues(t); deck.out.gain.setValueAtTime(1, t); ends = ends.filter((e) => e > t);
      song = id; step = 0; stage = target; rage = want.rage; shift = want.shift + (rage ? M.RAGE : 0); levels(id, stage, t, true); for (const k in PAN) deck.parts[k].gain.setValueAtTime(lvl[k], t);
      // 싸우는 중이면 들머리를 건너뛰고, 돌아온 곡은 멈춘 대목의 다음 대목부터 잇는다
      const bars = M.plan(id); turn = place[id] || 0; if (place[id] != null) { while (bars[turn % bars.length].i) turn++; } else if (stage) while (bars[turn].name === 'I') turn++;
      const T = unitOf() * M.SONGS[id].beat; deck.echo.delayTime.setValueAtTime(clamp(T * (id === 'canyon' ? 1 : 0.75), 0.1, 1.4), t);
    }
    // 다음 마디에 바뀔 것이 있는가
    const turning = () => want.song !== song || (song === 'boss' && want.rage && !rage);
    function barline(t) {
      if (want.song !== song) { const up = want.song === 'boss'; swap(want.song, t); if (up) cues.push('rage'); }
      else { const now = want.shift + (want.rage ? M.RAGE : 0); if (want.rage && !rage) { rage = true; shift = now; target = 2; cues.push('rage'); } if (target !== stage) { stage = target; levels(song, stage, t); } }
      root = M.mod(M.KEYS[song] + shift, 12); B = M.bar(song, turn, stage);
    }
    const chordAt = (s) => B.chords.reduce((a, c) => (c.s <= s ? c : a), B.chords[0]);
    function tick(t) {
      if (step === 0) barline(t); const now = M.SONGS[song], u = unitOf(), last = now.steps - now.beat;
      if (step % now.beat === 0) {
        // 마지막 박: 곡이 바뀌거나 단계가 오르면 북을 굴려 예고한다
        if (step === last && song && (turning() || target > stage)) { hit('swell', Math.max(t, t + now.beat * u - 1.5), 0.9, 'cue'); if (stage || target) for (let k = 0; k < now.beat; k++) hit(k < now.beat / 2 ? 't1' : k < now.beat - 1 ? 't2' : 't3', t + k * u, 0.45 + 0.12 * k, 'cue'); }
        const spot = step === 0 ? ['bar', 'half'] : step === last ? ['last'] : step < now.steps / 2 ? ['half'] : [];
        cues = cues.filter((name) => { if (!spot.includes(M.CUE_AT[name])) return true; const next = M.plan(song)[(turn + 1) % M.plan(song).length].chords[0]; for (const e of M.cue(name, song, chordAt(step), next)) { const at = t + e.s * u; if (e.p === 'drum') hit(e.k, at, e.v, 'cue'); else sing(e.w, 'cue', at, e.d * u, e.n + shift, e.v); } return false; });
      }
      for (const e of B.ev) if (e.s === step) play(e, t, now, shift, u);
      if (++step >= now.steps) { step = 0; turn++; }
    }
    // 마무리: 하던 곡을 거두고 승패의 짧은 곡을 낸 뒤 잠시 쉰다
    function finish(kind, t) { const E = M.ending(kind), key = keyOf(song) + shift; swap(song || 'title', t); place[song] = null; levels('end', 0, t, true); for (const k in PAN) deck.parts[k].gain.setValueAtTime(lvl[k], t); tail = Object.assign({}, E, { at: 0, shift: M.mod(key - 2 + 5, 12) - 5 }); cues = []; song = null; deck.echo.delayTime.setValueAtTime(clamp(45 / E.bpm, 0.1, 1.4), t); }
    function tailTick(t) { for (const e of tail.ev) if (e.s === tail.at) play(Object.assign({}, e, { s: 0 }), t, {}, tail.shift, unitOf()); if (++tail.at > tail.steps * tail.bars + 24) tail = null; }

    const amb = ambience(kit, gain, set);
    let over = null, ducked = 0, duckTo = 1;
    live = {
      get now() { return { song, stage, target, turn, step, shift, rage, tail: !!tail, voices: ends.length, nextT, baked: cooked, place: amb.place, cues: cues.slice() }; },
      pump(until) {
        const t0 = ac.currentTime, end = until == null ? t0 + AHEAD : until; cook(until == null ? 2 : Infinity); if (cold.length) waveOf(cold.pop()); amb.pump(t0, until);
        if (nextT < t0 + 0.02) nextT = t0 + 0.06;
        // 식는 데는 시간이 걸린다: 낮은 단계가 네 초 넘게 이어져야 내려간다
        const to = stageOf(want.heat, target), dt = Math.min(1, Math.max(0, nextT - wasT)); wasT = nextT; if (to >= target) { target = to; calmT = 0; } else if ((calmT += dt) > 4) { target = to; calmT = 0; }
        if (over) { if (t0 - over.t < 2) finish(over.kind, nextT); over = null; } // 음소거로 때를 놓친 마무리는 버린다
        for (let i = until == null ? STEPS : 1e6; i > 0 && nextT < end; i--) { if (tail) tailTick(nextT); else tick(nextT); nextT += unitOf(); }
      },
      follow(w) { const h = w.hush !== want.hush; want = w; amb.go(w.place, w.soft ? 0.7 : w.hush ? 0.55 : 1); if (h) { const t = ac.currentTime, [f, v] = { dead: [420, 0.75], pause: [1100, 0.6], card: [2600, 0.8] }[w.hush] || [19000, 1]; set(veil.frequency, f, t, 0.12); set(mix.gain, v, t, 0.12); } },
      cue(name) { if (name === 'clear') { calmT = 9; } if (!tail && cues.length < 3 && !cues.includes(name)) cues.push(name); },
      end(kind) { over = { kind, t: ac.currentTime }; },
      silence() { over = null; tail = null; cues = []; for (const k in place) delete place[k]; }, // 새 판: 곡을 들머리부터
      // k: 물러나는 정도 0~1, hold: 머무는 시간, rise: 돌아오는 시간. 더 크게 물러나 있는 동안의 작은 것은 무시한다
      duck(k, hold, rise) { const t = ac.currentTime, to = 1 - clamp(k, 0, 0.85); if (t < ducked && to >= duckTo) return; ducked = t + (hold || 0.08); duckTo = to; duckG.gain.cancelScheduledValues(t); set(duckG.gain, to, t, 0.015); set(duckG.gain, 1, ducked, (rise || 0.5) / 3); },
    };
    return live;
  }

  /* ---------------- 주변 소리 ----------------
     효과음 음량을 따르고, 아주 작다. 길게 되풀이하는 잡음 두 장(고운 것과 낮은 것)을 걸러 쓴다 */
  function ambience(kit, gain, set) {
    const { ac, sfx } = kit, out = gain(1, sfx); let cur = null, name = '', level = 1, pinkB = null, brownB = null, nextA = 0, nextB = 0;
    // 걸러 낸 잡음 한 겹. drift: 숨 쉬듯 바뀌는 크기와 색
    function layer(to, buf, type, f, q, v, drift) {
      const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = gain(v, to), made = [s]; s.buffer = buf; s.loop = true; b.type = type; b.frequency.value = f; if (b.Q) b.Q.value = q; s.connect(b); b.connect(g); s.start();
      if (drift) for (const [hzs, param, depth] of [[drift[0], g.gain, v * drift[1]], [drift[0] * 0.61, b.frequency, f * drift[2]]]) { const o = ac.createOscillator(), d = gain(depth); o.frequency.value = hzs; o.connect(d); d.connect(param); o.start(); made.push(o); } return made;
    }
    const BEDS = {
      field: (to) => [...layer(to, pinkB, 'bandpass', 420, 0.7, 0.022, [0.09, 0.55, 0.4]), ...layer(to, pinkB, 'bandpass', 1500, 2.5, 0.007, [0.13, 0.8, 0.3])], // 들을 훑는 바람
      canyon: (to) => [...layer(to, brownB, 'lowpass', 190, 0.6, 0.026, [0.11, 0.35, 0.3]), ...layer(to, pinkB, 'bandpass', 760, 0.8, 0.014, [0.17, 0.6, 0.35]), ...layer(to, pinkB, 'highpass', 4200, 0.5, 0.004, [0.23, 0.7, 0.1])], // 용암의 낮은 울림과 김
      city: (to) => [...layer(to, pinkB, 'bandpass', 3600, 0.5, 0.0125, [0.07, 0.22, 0.12]), ...layer(to, pinkB, 'bandpass', 900, 0.6, 0.006, [0.05, 0.3, 0.2]), ...layer(to, brownB, 'bandpass', 150, 0.8, 0.03, [0.04, 0.4, 0.15])], // 빗소리와 먼 도시의 웅웅거림
      harbor: (to) => [...layer(to, pinkB, 'bandpass', 560, 1.1, 0.02, [0.08, 0.6, 0.45]), ...layer(to, pinkB, 'bandpass', 2300, 3, 0.0065, [0.12, 0.85, 0.35]), ...layer(to, brownB, 'lowpass', 130, 0.7, 0.022, [0.05, 0.4, 0.2])], // 부두를 훑는 칼바람과 얼음 밑 물소리
    };
    const blip = (t, f0, f1, dur, v, pan, type) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.4, dur * 0.25)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); let to = cur.bus; if (ac.createStereoPanner) { to = ac.createStereoPanner(); to.pan.value = pan; to.connect(cur.bus); } o.connect(g); g.connect(to); o.start(t); o.stop(t + dur + 0.02); };
    const rnd = (a, b) => a + Math.random() * (b - a);
    // 가끔 들리는 것: [간격 최소, 최대, 소리]. near 는 자주, far 는 드물게
    const NEAR = { field: null, canyon: [0.35, 1.5, (t) => blip(t, rnd(70, 120), rnd(170, 300), rnd(0.07, 0.16), rnd(0.012, 0.035), rnd(-0.8, 0.8))], city: [0.12, 0.7, (t) => blip(t, rnd(1500, 3200), rnd(900, 1500), rnd(0.03, 0.06), rnd(0.002, 0.007), rnd(-0.9, 0.9))], harbor: [1.6, 6, (t) => { const p = rnd(-0.8, 0.8), f = rnd(700, 1500); blip(t, f * 1.6, f, 0.035, rnd(0.004, 0.012), p, 'triangle'); if (Math.random() < 0.5) blip(t + rnd(0.04, 0.12), f * 1.3, f * 0.8, 0.03, rnd(0.003, 0.008), p, 'triangle'); }] }; // 항구: 얼음에 잔금이 가는 소리
    const FAR = { field: [9, 22, (t) => { const p = rnd(-0.8, 0.8); blip(t, 62, 34, 1.8, 0.016, p); blip(t + 0.25, 96, 45, 1.1, 0.012, p, 'triangle'); }], canyon: [8, 18, (t) => blip(t, 52, 38, 2.6, 0.022, rnd(-0.6, 0.6))], city: [16, 34, (t) => { const p = rnd(-0.8, 0.8); blip(t, 246.9, 246.9, 2.8, 0.0045, p, 'triangle'); blip(t + 0.02, 185, 185, 2.8, 0.0045, p, 'triangle'); }],
      harbor: [10, 22, (t) => { const p = rnd(-0.7, 0.7); if (Math.random() < 0.55) for (const [f, d, v] of [[392, 3.6, 0.007], [784.6, 2.4, 0.0035], [1080, 1.3, 0.002]]) blip(t, f, f * 0.999, d, v, p); else { blip(t, rnd(150, 210), rnd(58, 80), rnd(1.6, 2.6), 0.013, p); blip(t + 0.3, rnd(420, 560), rnd(170, 230), 1.5, 0.004, -p, 'triangle'); } }] }; // 항구: 먼 부표의 종, 아니면 얼음이 우는 소리
    return {
      get place() { return name; },
      go(place, v) { if (place !== name) { name = place; const old = cur, t = ac.currentTime; if (old) { set(old.bus.gain, 0, t, 0.5); for (const s of old.made) s.stop(t + 3); } cur = null; } if (v !== level) { level = v; if (cur) set(cur.bus.gain, level, ac.currentTime, 0.4); } },
      pump(t, until) {
        if (!pinkB) pinkB = pour(ac, 'pink', HISS); if (!brownB) brownB = pour(ac, 'brown', HISS); if (!pinkB || !brownB) return;
        if (!cur && name) { const bus = gain(0, out); cur = { bus, made: BEDS[name](bus) }; set(bus.gain, level, t, 0.9); nextA = t + 1; nextB = t + rnd(4, 9); }
        if (!cur) return; const end = until == null ? t + 0.4 : until; if (nextA < t - 1) nextA = t; if (nextB < t - 1) nextB = t + 3;
        const a = NEAR[name], b = FAR[name]; for (let i = 0; a && nextA < end && i < (until == null ? 4 : 1e4); i++) { a[2](Math.max(t, nextA)); nextA += rnd(a[0], a[1]); } while (b && nextB < end) { b[2](Math.max(t, nextB)); nextB += rnd(b[0], b[1]); }
      },
    };
  }

  /* 게임이 부르는 것. 소리 장치가 아직 없으면 바라는 것만 기억해 둔다 */
  return {
    open(kit) { const s = open(kit); s.follow(Object.assign({}, want)); return s; }, direct, stageOf, INST: I, MIX, DRUMS, WAVES, PAN, VOICES,
    get live() { return live; }, get want() { return want; },
    get key() { const n = live && live.now, id = n && n.song || want.song; return M.mod(keyOf(id) + (n && n.song ? n.shift : want.shift), 12); }, // 지금 곡의 으뜸음(0~11). 음이 있는 효과음이 여기에 맞춘다
    setLight(v) { light = !!v; }, follow(w) { cook(2); if (live) live.follow(w); else want = w; }, cook, get cooked() { return cooked; }, cue(n) { if (live) live.cue(n); }, end(k) { if (live) live.end(k); }, silence() { if (live) live.silence(); }, duck(k, hold, rise) { if (live) live.duck(k, hold, rise); },
  };
});
