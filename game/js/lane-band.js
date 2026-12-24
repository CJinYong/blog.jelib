/* 성운 전선 — 악단: 곡(lane-music.js)을 악기와 북으로 연주한다. 소리 장치와 음량은 audio.js 의 것을 쓴다(NF_AUDIO.setScore).
   악기 소리를 음 몇 개 간격으로 미리 구워 두고 높낮이만 바꿔 튼다. 그때그때 합성하는 것보다 훨씬 가벼워 휴대폰에서도 버틴다. 음은 반 초 앞까지만 예약한다 */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, M = node ? require('./lane-music.js') : root.NF_LANE_MUSIC;
  const AHEAD = 0.5, LOUD = 0.8, VOICES = 44, GAP = 4, TAU = Math.PI * 2, X = Math.exp, hz = (n) => 440 * Math.pow(2, (n - 69) / 12), now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  /* 악기. w: 배음의 세기, v: 크기, a·r: 살아나고 사라지는 시간, ring: 뜯거나 친 소리가 잦아드는 시간(높은 배음이 먼저 사라진다), cut: 걸러내는 높이(음 높이의 배수) [처음, 나중, 걸리는 시간], det: 겹친 두 소리의 어긋남(센트), vib: 떨림(센트), gate: 음 길이의 몇 배만 울림, echo: 메아리 */
  const saw = (n, k) => Array.from({ length: n }, (_, i) => Math.pow(i + 1, -k)), hump = (f, c, w) => X(-((f - c) ** 2) / (2 * w * w));
  const INST = {
    strings: { w: saw(14, 1.2), v: 0.04, a: 0.45, r: 0.8, cut: [2, 6, 1], det: 7 }, dark: { w: saw(7, 1.5), v: 0.055, a: 0.6, r: 0.9, cut: [2, 5, 1], det: 5 }, air: { w: [1, 0.4, 0.26, 0.14, 0.12, 0.05, 0.06], v: 0.045, a: 0.5, r: 1, det: 6 }, choir: { w: Array.from({ length: 14 }, (_, i) => { const f = 230 * (i + 1); return (0.2 + hump(f, 640, 160) + 0.75 * hump(f, 1100, 210) + 0.35 * hump(f, 2600, 380)) / Math.pow(i + 1, 0.5); }), v: 0.045, a: 0.35, r: 0.6, det: 8 },
    harp: { w: [1, 0.5, 0.26, 0.14, 0.08, 0.05], v: 0.08, a: 0.004, ring: 1.5, echo: 0.3 }, pluck: { w: [1, 0.7, 0.45, 0.3, 0.2, 0.12, 0.08], v: 0.08, a: 0.003, ring: 0.6, echo: 0.22 }, glass: { w: [1, 0.05, 0.34, 0.03, 0.14, 0, 0.07], v: 0.06, a: 0.003, ring: 0.9, echo: 0.35 }, toll: { w: [1, 0.6, 0.12, 0.42, 0.05, 0.16, 0.03, 0.09], v: 0.07, a: 0.004, ring: 2.2 }, bell: { w: [1, 0.1, 0.04, 0.36, 0.03, 0.1, 0, 0.06], v: 0.09, a: 0.005, ring: 2.2, echo: 0.3 }, thumb: { w: [1, 0.16, 0.08, 0.03, 0.28], v: 0.1, a: 0.003, ring: 0.34 },
    horn: { w: [1, 0.85, 0.62, 0.4, 0.24, 0.13, 0.07, 0.04], v: 0.09, a: 0.045, r: 0.2, cut: [2.4, 6, 0.16], vib: 8, echo: 0.16 }, brass: { w: [1, 0.96, 0.9, 0.76, 0.6, 0.45, 0.33, 0.23, 0.16, 0.1, 0.06], v: 0.09, a: 0.03, r: 0.16, cut: [2, 7, 0.12], vib: 7, det: 8, echo: 0.12 }, reed: { w: [1, 0.3, 0.8, 0.24, 0.5, 0.16, 0.28, 0.1, 0.12], v: 0.09, a: 0.03, r: 0.14, cut: [4, 7, 0.1], vib: 20, slide: -0.8, echo: 0.24 }, flute: { w: [1, 0.26, 0.12, 0.04], v: 0.11, a: 0.05, r: 0.2, vib: 14, echo: 0.28 }, cello: { w: [1, 0.8, 0.56, 0.42, 0.3, 0.2, 0.13, 0.08], v: 0.08, a: 0.07, r: 0.25, cut: [3, 6, 0.3], vib: 10 },
    stac: { w: saw(14, 1), v: 0.11, a: 0.005, r: 0.06, gate: 0.6, cut: [9, 3.5, 0.09] }, round: { w: [1, 0.6, 0.36, 0.2, 0.1, 0.06], v: 0.16, a: 0.01, r: 0.14, cut: [9, 4, 0.2] }, drive: { w: saw(12, 1), v: 0.14, a: 0.006, r: 0.07, gate: 0.8, cut: [12, 4.5, 0.14] }, pulse: { w: Array.from({ length: 12 }, (_, i) => Math.abs(Math.sin((i + 1) * Math.PI * 0.3)) / (i + 1)), v: 0.15, a: 0.005, r: 0.06, gate: 0.7, cut: [9, 3, 0.12] },
  };
  const PAN = { pad: 0, arp: -0.3, lead: 0.05, harm: -0.18, ost: 0.32, bass: 0, drum: 0 };
  // 곡마다의 자리 크기. 자리마다 혼자 울려 잰 크기가 가락·북·낮은음 > 깔개 > 나머지 순으로 고르게 되도록 셈한 값
  const MIX = { home: { pad: 0.62, arp: 1.38, lead: 1.19, harm: 0.54, ost: 0.47, bass: 0.21, drum: 0.23 }, iron: { pad: 0.53, arp: 1.35, lead: 0.71, harm: 0.64, ost: 0.52, bass: 0.4, drum: 0.36 }, spore: { pad: 0.38, arp: 1.66, lead: 0.73, harm: 0.71, ost: 1.1, bass: 0.3, drum: 0.33 }, crystal: { pad: 0.45, arp: 1.08, lead: 0.54, harm: 1.38, ost: 0.54, bass: 0.4, drum: 0.35 }, showdown: { pad: 0.5, arp: 0.8, lead: 0.8, harm: 0.73, ost: 0.6, bass: 0.42, drum: 0.28 } };
  // 북: f(t, 잡음, 낮은 잡음, 높은 잡음)
  const fall = (base, add, rate) => (t) => TAU * (base * t + add * (1 - X(-rate * t)) / rate), kick = fall(45, 140, 32), big = fall(62, 58, 19), tom = fall(112, 60, 17);
  const DRUMS = {
    k: { len: 0.32, v: 0.3, f: (t, n, lo, hi) => Math.tanh(1.5 * (Math.sin(kick(t)) * X(-t * 10) + hi * X(-t * 400) * 0.45 + lo * X(-t * 90) * 0.4)) }, d: { len: 0.9, v: 0.26, f: (t, n, lo) => Math.tanh(1.4 * (Math.sin(big(t)) * X(-t * 5.6) + 0.35 * Math.sin(big(t) * 1.6) * X(-t * 12) + lo * X(-t * 34) * 1.2)) }, t: { len: 0.45, v: 0.2, f: (t, n, lo) => Math.sin(tom(t)) * X(-t * 8.5) + lo * X(-t * 60) * 0.8 },
    s: { len: 0.24, v: 0.17, f: (t, n, lo, hi) => hi * X(-t * 18) * 0.8 + (Math.sin(TAU * 192 * t) + 0.6 * Math.sin(TAU * 337 * t)) * X(-t * 26) * 0.4 }, p: { len: 0.24, v: 0.18, f: (t, n, lo, hi) => { let a = 0; for (const d of [0, 0.01, 0.022]) if (t >= d) a = Math.max(a, X(-(t - d) * 160)); return (hi * 0.7 + lo * 0.6) * Math.max(a, 0.5 * X(-t * 18)); } },
    h: { len: 0.06, v: 0.11, f: (t, n, lo, hi) => hi * X(-t * 75) }, q: { len: 0.09, v: 0.12, f: (t, n, lo, hi) => hi * Math.min(1, t / 0.014) * X(-t * 48) }, w: { len: 0.1, v: 0.13, f: (t, n, lo) => (Math.sin(TAU * 620 * t) * 0.7 + Math.sin(TAU * 930 * t) * 0.35) * X(-t * 60) + lo * X(-t * 200) * 0.3 },
    c: { len: 2.2, v: 0.09, f: (t, n, lo, hi) => (hi * 0.85 + 0.16 * Math.sin(TAU * 3190 * t) * Math.sin(TAU * 5270 * t)) * (0.6 * X(-t * 2.2) + 0.5 * X(-t * 12)) },
  };

  /* ---------------- 굽기 ----------------
     tray[이름] = { data 파형, rate, f 실제 높이, loop [처음, 끝](초) }. 지금 필요한 곡의 것부터 한 번에 몇 밀리초씩 굽는다 */
  const RATE = 32000, SOFT = 24000, tray = {}, jobs = [], asked = new Set();
  function drumData(k) { const D = DRUMS[k], len = Math.round(D.len * RATE), d = new Float32Array(len); let seed = 91, lo = 0, mid = 0; for (let i = 0; i < len; i++) { seed = seed * 16807 % 2147483647; const n = seed / 1073741823.5 - 1; lo += (n - lo) * 0.12; mid += (n - mid) * 0.62; d[i] = D.f(i / RATE, n, lo * 2, n - mid) * Math.min(1, (len - i) / 160); } return { data: d, rate: RATE }; }
  function noteData(name, n) {
    const I = INST[name], rate = I.ring ? RATE : SOFT, f0 = hz(n), head = I.ring ? 0 : Math.round(Math.max(0.06, I.cut ? I.cut[2] : 0) * rate); let turn = 0, tones;
    if (I.ring) tones = [f0]; else if (I.det) { turn = rate * 2; tones = [-1, 1].map((k) => Math.max(1, Math.round(f0 * Math.pow(2, k * I.det / 1200) * 2)) / 2); if (tones[0] === tones[1]) tones[1] += 0.5; } else { const cyc = Math.max(1, Math.round(f0 * 0.3)); turn = Math.round(cyc * rate / f0); tones = [cyc * rate / turn]; } // 되풀이하는 곳에 물결이 꼭 맞게 들어가도록 높이를 아주 조금 고친다
    const len = I.ring ? Math.round(I.ring * 1.3 * rate) : head + turn, d = new Float32Array(len + 1), even = 1 / Math.sqrt(I.w.reduce((a, v) => a + v * v, 0) * tones.length); // 배음이 많든 적든 크기가 같게
    for (const f of tones) for (let j = 1; j <= I.w.length; j++) {
      const fj = f * j; if (!I.w[j - 1] || fj > rate * 0.45) continue; const w = TAU * fj / rate, c = 2 * Math.cos(w); let y1 = 0, y2 = -Math.sin(w); // y[i] = sin(w i)
      const amp = (i) => { const t = i / rate; let a = I.w[j - 1] * even; if (I.ring) a *= X(-t * 4 / I.ring * (0.8 + 0.22 * j)) * Math.min(1, (len - i) / 400); if (I.cut) { const cut = f0 * (I.cut[0] + (I.cut[1] - I.cut[0]) * Math.min(1, t / I.cut[2])); a /= Math.sqrt(1 + Math.pow(fj / cut, 4)); } return a; };
      for (let i = 0; i < len; i += 64) { const a = amp(i), z = Math.min(64, len - i), step = (amp(i + z) - a) / z; for (let k = 0; k < z; k++) { d[i + k] += y1 * (a + step * k); const y = c * y1 - y2; y2 = y1; y1 = y; } }
    }
    if (turn) d[len] = d[head]; return { data: d, rate, f: (tones[0] + tones[tones.length - 1]) / 2, loop: turn ? [head / rate, (head + turn) / rate] : null };
  }
  const near = (n) => Math.round(n / GAP) * GAP;
  // 이 곡에 드는 북과 악기를 굽는 줄의 앞에 세운다
  function need(song) {
    if (asked.has(song)) return; asked.add(song); const add = new Set(), L = [0, 1, 2]; for (let b = 0; b < M.length(song); b++) for (const v of L) for (const n of M.bar(song, b, v).notes) add.add(n.role === 'drum' ? n.i : n.i + near(n.n));
    const list = [...add].filter((k) => !tray[k] && !jobs.includes(k)); list.sort((a, b) => (DRUMS[a] ? 0 : 1) - (DRUMS[b] ? 0 : 1)); jobs.unshift(...list);
  }
  function bake(k) { if (tray[k]) return; const m = /^([a-z]+?)(\d+)$/.exec(k); tray[k] = m ? noteData(m[1], Number(m[2])) : drumData(k); }
  function cook(ms) { const t = now(); while (jobs.length && now() - t < ms) bake(jobs.shift()); return !jobs.length; }

  let want = { list: [], level: 0, hush: false }, live = null;
  function open(kit) {
    const ac = kit.ac, out = ac.createGain(), veil = ac.createBiquadFilter(), ends = [], fading = []; veil.type = 'lowpass'; veil.frequency.value = 18000; out.gain.value = LOUD; out.connect(veil); veil.connect(kit.music); let run = null, hushed = false;
    // 구운 소리를 소리 장치의 그릇에 옮긴다. 옮긴 뒤 원본은 버린다
    function pour(k) { const q = tray[k]; if (!q) return null; if (!q.buffer) { q.buffer = ac.createBuffer(1, q.data.length, q.rate); q.buffer.getChannelData(0).set(q.data); q.data = null; } return q; }
    // 곡 하나의 연주. 곡마다 제 믹서가 있어, 바뀔 때 앞 곡만 잦아들게 한다
    function begin(song, t) {
      need(song); const s = M.SONGS[song], bus = ac.createGain(), roles = {}, send = ac.createGain(), delay = ac.createDelay(1.5), back = ac.createGain(); bus.connect(out); delay.delayTime.value = 60 / s.bpm * 0.75; back.gain.value = 0.32; send.connect(delay); delay.connect(back); back.connect(delay); delay.connect(bus);
      for (const r in PAN) { const g = ac.createGain(), I = INST[s.who[r]]; g.gain.value = MIX[song][r] || 1; if (PAN[r] && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = PAN[r]; g.connect(p); p.connect(bus); } else g.connect(bus); if (I && I.echo) { const e = ac.createGain(); e.gain.value = I.echo; g.connect(e); e.connect(send); } roles[r] = g; }
      return { song, bus, roles, bar: 0, step: 0, at: t, score: null };
    }
    function drop(q, t, sec) { q.bus.gain.setValueAtTime(1, t); q.bus.gain.linearRampToValueAtTime(0, t + sec); q.gone = t + sec + 0.1; fading.push(q); }
    function sound(q, n, t, step) {
      while (ends.length && ends[0] <= t) ends.shift(); if (ends.length >= VOICES && n.role !== 'lead' && n.role !== 'bass') return; let end; const src = ac.createBufferSource(), g = ac.createGain();
      if (n.role === 'drum') { const b = pour(n.i); if (!b) return; src.buffer = b.buffer; g.gain.value = DRUMS[n.i].v * n.v; end = t + DRUMS[n.i].len; }
      else {
        const I = INST[n.i]; let k = near(n.n), b = pour(n.i + k); for (let far = GAP; !b && far <= GAP * 3; far += GAP) b = pour(n.i + (k - far)) || pour(n.i + (k + far)); if (!b) return; // 아직 못 구웠으면 가까운 음으로
        const rate = hz(n.n) / b.f, hold = n.d * step * (I.gate || 1), v = I.v * n.v; src.buffer = b.buffer; src.playbackRate.setValueAtTime(I.slide ? rate * Math.pow(2, I.slide / 12) : rate, t); if (I.slide) src.playbackRate.exponentialRampToValueAtTime(rate, t + 0.06);
        g.gain.setValueAtTime(0.0001, t); if (I.ring) { end = t + I.ring * 1.3 / rate; g.gain.linearRampToValueAtTime(v, t + I.a); } else { src.loop = true; src.loopStart = b.loop[0]; src.loopEnd = b.loop[1]; end = t + hold + I.r; const a = Math.min(I.a, hold * 0.6); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, Math.max(t + a, t + hold)); g.gain.linearRampToValueAtTime(0.0001, end); }
        if (I.vib && hold > 0.35 && src.detune) { const lfo = ac.createOscillator(), dep = ac.createGain(); lfo.frequency.value = 5.2; dep.gain.setValueAtTime(0, t + 0.18); dep.gain.linearRampToValueAtTime(I.vib, t + 0.5); lfo.connect(dep); dep.connect(src.detune); lfo.start(t); lfo.stop(end); }
      }
      src.connect(g); g.connect(q.roles[n.role]); src.start(t); src.stop(end); let i = ends.length; while (i && ends[i - 1] > end) i--; ends.splice(i, 0, end);
    }
    function pump(until) {
      cook(until == null ? 4 : 1e9); const t0 = ac.currentTime, end = until == null ? t0 + AHEAD : until; for (let i = fading.length; i--;) if (fading[i].gone < t0) { fading[i].bus.disconnect(); fading.splice(i, 1); }
      if (want.hush !== hushed) { hushed = want.hush; veil.frequency.setTargetAtTime(hushed ? 750 : 18000, t0, 0.18); out.gain.setTargetAtTime(LOUD * (hushed ? 0.6 : 1), t0, 0.18); }
      const on = run && want.list.includes(run.song);
      if (!on && (run || want.list.length)) { // 다른 곡으로: 급하면 바로, 아니면 다음 박에서
        const at = run ? t0 + (want.now ? 0.06 : Math.min(60 / M.SONGS[run.song].bpm, 0.6)) : t0 + 0.08; if (run) { drop(run, at, want.now ? 0.35 : 1.1); ends.length = 0; } run = want.list.length ? begin(want.list[0], at) : null;
      }
      if (!run) return; if (run.at < t0) run.at = t0 + 0.06; if (until != null) cook(1e9);
      while (run.at < end) {
        const s = M.SONGS[run.song]; if (!run.score) run.score = M.bar(run.song, run.bar, want.level);
        const step = run.score.sec / s.steps; for (const n of run.score.notes) if (n.s === run.step) sound(run, n, run.at, step);
        run.at += step; if (++run.step < s.steps) continue; run.step = 0; run.score = null; if (++run.bar < M.length(run.song)) continue;
        const l = want.list, next = l[(l.indexOf(run.song) + 1) % l.length]; if (next === run.song) { run.bar = s.map.findIndex((m) => m.part !== 'I'); continue; } drop(run, run.at, 1.4); run = begin(next, run.at); // 한 바퀴가 끝나면 다음 곡
      }
    }
    return { pump, now: () => ({ song: run && run.song, bar: run && run.bar, level: want.level }) };
  }
  // 다음에 연주할 것. 여기 적힌 곡들은 미리 굽는다
  function set(w) { want = w; for (const s of w.soon || []) need(s); for (let i = w.list.length; i--;) need(w.list[i]); }
  const api = { INST, DRUMS, MIX, GAP, need, cook, bake, tray, noteData, open, set, level: () => want.level, now: () => (live ? live.now() : null), attach: (A) => { if (A.setScore) A.setScore((kit) => (live = open(kit))); } };
  if (node) module.exports = api; else root.NF_LANE_BAND = api;
})(typeof window !== 'undefined' ? window : globalThis);
