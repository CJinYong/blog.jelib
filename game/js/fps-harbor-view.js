/* 최전선 — 서리 항구의 모형과 장면 (오리지널): 탐조등, 얼음고둥, 얼음 기둥, 빙하 가오리, 작전의 부표·화톳불·구조선·불받이. 규칙은 fps-harbor.js 와 fps-harbor-ops.js 에 있고 여기서는 읽어서 그리기만 한다.
   앞 방향 +X, 단위 미터. 셰이더 안에는 한글 주석을 넣지 않는다 */
(function (root) {
  'use strict';
  const T = root.THREE, K = root.NF_KIT, M = root.NF_FPS_MODELS, R = root.NF_FPS_HARBOR, OP = root.NF_FPS_HARBOR_OPS, PI = Math.PI, TAU = PI * 2, H = PI / 2, UP = [-H, 0, 0];
  const { plate, gem, turn, box, slab, tube, ring, blob } = K, { S, glow, eyes } = M.tools, DEF = M.DEF, SIDE = [[-1, 'l'], [1, 'r']];
  const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (k) => k * k * (3 - 2 * k), rnd = (a, b) => a + Math.random() * (b - a), mix = (a, b, k) => a + (b - a) * k;
  const GOLD = '#ffc46a', COLD = '#8fe6ff', FOAM = '#d6f4fa', SNOW = '#b4cbd6', WATER = '#2a6a7c';
  // 자세가 바뀔 때 값을 부드럽게 따라가게 한다. s 는 적마다 따로 있는 상태
  function soft(s) { const e = s.e || {}; if (s.who !== e.id) { s.who = e.id; s.last = s.t; s.q = {}; } const dt = Math.min(0.1, Math.max(0, s.t - s.last)); s.last = s.t; return (name, to, rate) => { const v = s.q[name]; return (s.q[name] = v == null ? to : v + (to - v) * Math.min(1, dt * (rate || 7))); }; }
  // 곡면: at(u, v) 가 자리를 준다. 법선은 이웃한 점에서 구한다
  function skin(at, U, V, flip) {
    const g = { p: [], n: [], e: [], t: [], i: [] }, D = 0.02, W = V + 1;
    for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) {
      const u = i / U, v = j / V, o = at(u, v), a = at(Math.min(1, u + D), v), b = at(Math.max(0, u - D), v), c = at(u, Math.min(1, v + D)), d = at(u, Math.max(0, v - D)), x = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], y = [c[0] - d[0], c[1] - d[1], c[2] - d[2]], n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = (Math.hypot(...n) || 1) * (flip ? -1 : 1);
      g.p.push(...o); g.n.push(n[0] / l, n[1] / l, n[2] / l); g.e.push(j === 0 || j === V ? 0.7 : 0); g.t.push(v);
      if (i < U && j < V) { const k = i * W + j; if (flip) g.i.push(k, k + W + 1, k + W, k, k + 1, k + W + 1); else g.i.push(k, k + W, k + W + 1, k, k + W + 1, k + 1); }
    }
    return g;
  }

  /* ---------------- 얼음고둥: 얼음을 두른 나선 껍데기. 머리를 내밀 때만 붉은 살이 보인다 ---------------- */
  const ICE = S('#4fa6c4', 0.14, { c2: '#c9f0f8', m: 0.04, g: 0.1 }), PALE = S('#bfe6f0', 0.2, { g: 0.12 }), DEEP = S('#12384a', 0.3, { c2: '#2f7c98' });
  {
    const flesh = S('#7a1836', 0.4, { c2: '#ee4a6c' }), foot = S('#43102a', 0.5, { c2: '#a12a4c' }), hot = glow('#ffd24a', 1.5);
    DEF.whelk = {
      rim: '#ff6a8a', goo: '#ff6a8a', shell: '#8fd6ea', stride: 1.6,
      bones: [['body', null, [0, 0.12, 0]], ['tail', 'body', [-0.5, 0, 0]], ['neck', 'body', [0.42, 0.22, 0]], ['head', 'neck', [0.34, 0.36, 0]], ['sl', 'head', [0.06, 0.14, -0.12]], ['sr', 'head', [0.06, 0.14, 0.12]], ['jaw', 'head', [0.2, -0.06, 0]], ['soft', 'body', [-0.12, 0.36, 0]], ['shell', 'body', [-0.12, 0.3, 0]]],
      make(add) {
        add(skin((u, v) => { const a = v * TAU, w = Math.sin(PI * clamp(u * 0.92 + 0.05)) * (0.46 + 0.10 * Math.sin(u * 26)); return [0.95 - u * 1.9, Math.max(-0.12, Math.sin(a) * 0.16) + 0.02, Math.cos(a) * w]; }, 12, 10, true), foot, null, null, null, 'body');
        add(blob(0.5, 0.42, 0.44, 11, 8, (d) => 1 + 0.07 * Math.sin(d[0] * 11)), flesh, null, null, null, 'soft'); for (let i = 0; i < 3; i++) add(blob(0.1, 0.1, 0.1, 7, 5), hot, [-0.12 - i * 0.12, 0.38 - i * 0.09, i % 2 ? 0.14 : -0.12], null, null, 'soft');
        add(tube([[-0.1, -0.06, 0], [0.12, 0.14, 0], [0.34, 0.36, 0]], [0.32, 0.25, 0.19], 9, 6), flesh, null, null, null, 'neck'); for (let i = 0; i < 3; i++) add(plate(0.26 - i * 0.03, 0.12, 0.29 - i * 0.03, 0.3, 2.8, 1.2, 0.12, 7, 3), foot, [0.06 + i * 0.1, 0.12 + i * 0.1, 0], [0, 0, -0.8], null, 'neck');
        add(blob(0.27, 0.21, 0.25, 10, 7, (d) => 1 - 0.15 * Math.max(0, d[0]) * Math.abs(d[2])), flesh, [0.04, 0, 0], null, null, 'head'); add(ring(0.12, 0.045, 12, 5), S('#f5c0c8', 0.4), [0.26, -0.05, 0], [0, H, 0], null, 'head');
        for (const [s, k] of SIDE) { add(tube([[0, 0, 0], [0.05, 0.2, s * 0.06], [0.12, 0.38, s * 0.12]], [0.055, 0.045, 0.05], 6, 4), flesh, null, null, null, 's' + k); add(blob(0.1, 0.1, 0.1, 9, 7), hot, [0.13, 0.42, s * 0.13], null, null, 's' + k); }
        add(tube([[0, 0, 0], [0.14, -0.02, 0], [0.26, 0.02, 0]], [0.09, 0.075, 0.06], 7, 3), foot, null, null, null, 'jaw'); add(gem(0.07, 0.34, 0.08, 5, 0.05), PALE, [0.3, 0.02, 0], [0, 0, -H], null, 'jaw');
        add(tube([[0, 0.02, 0], [-0.3, 0.0, 0], [-0.62, 0.02, 0]], [0.2, 0.13, 0.02], 7, 4), foot, null, null, null, 'tail');
        // 나선 껍데기: 감길수록 작아지며 뒤로 솟는다
        { const N = 30, W = 8, spiral = (u, v) => { const a = u * 2.6 * TAU + 0.4, q = Math.pow(0.12, u), c = v * TAU, R = 0.40 * q, r = 0.40 * q * (1 + 0.10 * Math.sin(u * 62) * Math.max(0, Math.cos(c))), side = Math.cos(c) * r, up = Math.sin(c) * r; return [-0.04 - (1 - q) * 0.50 + Math.cos(a) * (R + side), 0.44 + (1 - q) * 0.86 + up * 0.95 + Math.cos(a) * (R + side) * 0.24, Math.sin(a) * (R + side)]; }; add(skin(spiral, N, W, true), ICE, null, null, null, 'shell');
          const seam = []; for (let i = 0; i <= 26; i++) { const p = spiral(i / 26 * 0.92, 0.02); seam.push(p); } add(tube(seam, [0.055, 0.045, 0.03, 0.018, 0.01], 5, 30), DEEP, null, null, null, 'shell'); }
        for (let i = 0; i < 7; i++) { const a = i / 7 * TAU * 0.86 + 0.75, c = Math.cos(a), n = Math.sin(a), l = 0.30 + (i * 5 % 4) * 0.07; add(gem(0.10, l, 0.13, 5, 0.05), PALE, [-0.06 + c * 0.66, 0.42 + c * 0.14, n * 0.70], [n * 1.15, 0, -c * 1.15], null, 'shell'); }
        for (const [x, y, z, l, t] of [[-0.5, 1.2, 0, 0.46, 0.5]]) add(gem(0.11, l, 0.14, 5, 0.05), PALE, [x, y, z], [z * 1.4, 0, t], null, 'shell');
        add(turn([[0.5, 0.05], [0.47, 0.16, 1], [0.36, 0.1]], 12), PALE, [0.3, 0.34, 0], [0, H, 0], [0.82, 0.8, 1], 'shell');
      },
      move(b, s) {
        const e = s.e || {}, t = s.t, go = soft(s), hide = e.mode === 'slide', bare = !(e.ice > 0), out = go('out', hide ? 0 : 1, hide ? 9 : 6), grow = bare ? clamp((e.bareT - R.WHELK.regrow + 1.6) / 1.6) * 0.9 : 1, sh = go('shell', grow, bare ? 9 : 14), wind = e.mode === 'peek' && !e.threw ? clamp(1 - (e.modeT - (R.WHELK.peek - R.WHELK.throwAt)) / R.WHELK.throwAt) : 0, spin = go('spin', hide ? 1 : 0, 6);
        s.roll = (s.roll || 0) + spin * s.on * 0.16; b.body.position.y = 0.12 - s.hit * 0.05; b.body.rotation.set(Math.sin(t * 16) * 0.05 * spin * s.on, 0, 0.05 * spin + s.hit * 0.12);
        b.neck.scale.setScalar(0.35 + 0.65 * out); b.neck.position.x = 0.42 - 0.34 * (1 - out); b.neck.rotation.z = 0.12 + Math.sin(t * 2 + s.seed) * 0.06 + wind * 0.6 - s.bite * 0.5 + s.hit * 0.3 + (bare ? Math.sin(t * 9) * 0.08 : 0); b.head.rotation.set(0, Math.sin(t * 1.4 + s.seed) * 0.16, -wind * 0.5 + s.bite * 0.4); b.jaw.scale.set(1 + wind * 0.5, 1 + wind * 0.2, 1 + wind * 0.2);
        for (const [q, k] of SIDE) b['s' + k].rotation.set(q * (0.16 + Math.sin(t * 2.3 + q) * 0.14), 0, Math.sin(t * 1.9 + q * 2) * 0.16 - wind * 0.3); b.tail.rotation.y = Math.sin(t * 3 + s.seed) * 0.2; b.soft.scale.setScalar(bare ? 1 + Math.sin(t * 7) * 0.05 : 0.85);
        const thin = 0.86 + 0.14 * clamp(e.ice == null ? 1 : e.ice); b.shell.scale.setScalar(Math.max(0.001, sh * thin)); b.shell.rotation.set(0, s.roll, Math.sin(t * 2.2 + s.seed) * 0.03 * out); s.mat.uPower.value = bare ? 1.15 + Math.sin(t * 9) * 0.2 : 0.9 + (1 - thin) * 4;
      },
    };
  }
  /* ---------------- 얼음 기둥: 배를 조이는 것. 다칠수록 야위고 속이 밝아진다 ---------------- */
  {
    const core = glow('#5ad8ff', 1.1);
    DEF.spike = {
      rim: '#6ad8ff', goo: '#a8ecff', shell: '#9adcec', stride: 0, crystal: false,
      bones: [['body', null, [0, 0, 0]], ['core', 'body', [0, 1.1, 0]]],
      make(add) {
        const L = [[0, 0, 0.62, 3.1, 0, 0], [0.55, 0.2, 0.42, 2.1, -0.34, 0.12], [-0.5, 0.35, 0.4, 2.4, 0.26, 0.24], [0.1, -0.6, 0.4, 1.9, -0.05, -0.36], [-0.45, -0.4, 0.34, 1.5, 0.4, -0.3], [0.6, -0.42, 0.3, 1.2, -0.6, -0.4], [0.15, 0.72, 0.32, 1.3, -0.12, 0.6]];
        L.forEach(([x, z, r, h, a, c], i) => add(gem(r, h, 0.5, 6, r * 0.18), i % 3 === 1 ? DEEP : ICE, [x, 0.1, z], [c, i, a], null, 'body')); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; add(gem(0.2, 0.42 + (i % 3) * 0.16, 0.2, 5, 0.05), PALE, [Math.cos(a) * 1.05, 0.02, Math.sin(a) * 1.05], [Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7], null, 'body'); }
        add(gem(0.3, 0.8, 0.8, 6, 0.1), core, [0.42, 0.2, 0.1], null, null, 'core'); add(gem(0.24, 0.6, 0.6, 6, 0.1), core, [-0.4, 0.1, -0.14], null, null, 'core');
      },
      move(b, s) { const e = s.e || {}, go = soft(s), k = clamp((e.hp || 0) / (e.max || 1)), up = go('up', 1, 5); if (up < 0.01) s.q.up = 0.01; b.body.scale.set(0.72 + 0.28 * k, (0.62 + 0.38 * k), 0.72 + 0.28 * k); b.body.rotation.z = s.hit * 0.03; b.core.scale.setScalar(1 + Math.sin(s.t * 3 + s.seed) * 0.08); s.mat.uPower.value = 0.6 + (1 - k) * 1.1 + Math.sin(s.t * 2.4 + s.seed) * 0.12; },
    };
  }

  /* ---------------- 빙하 가오리: 등에 작은 빙산을 지고 얼음 밑을 난다. 얹히면 등의 아가미가, 뒤집히면 배의 별빛이 드러난다 ---------------- */
  const lead = (s) => 1.95 - 0.02 * (s - 1) - 0.165 * (s - 1) * (s - 1), trail = (s) => -2.0 + 1.1 * (s - 1) - 0.215 * (s - 1) * (s - 1), SPAN = 5.2;
  {
    const hide = S('#0a1c30', 0.3, { c2: '#1c3f5e' }), hem = S('#0e2740', 0.32, { c2: '#3f86a4' }), under = S('#4d7186', 0.5, { c2: '#9fc2cc' }), gill = S('#ff6a12', 0.4, { c2: '#ffb84a', g: 0.95, w: 0 }), star = glow('#ffcf7a', 0.9);
    const wing = (s0, s1, sgn, y, x0) => skin((u, v) => { const s = mix(s0, s1, u), a = lead(s), b = trail(s), th = 0.36 * Math.pow(Math.max(0, 1 - (s - 1) / 4.35), 0.75) + 0.02; return [mix(a, b, v) - x0, y * th * Math.pow(Math.sin(PI * Math.pow(clamp(v), 0.72)), 0.85), sgn * (s - s0)]; }, 5, 8, (sgn > 0) === (y > 0));
    DEF.ray = {
      rim: '#1c4c60', goo: '#9ae8ff', shell: '#a8dcea', stride: 0, big: true, perch: true, halo: '#030d12', chest: [0.4, 1.6],
      bones: [['body', null, [0, 0.92, 0]], ['gill', 'body', [0.75, 0.62, 0]], ['fin', 'body', [-0.35, 0.55, 0]], ['belly', 'body', [0.15, -0.5, 0]], ['t1', 'body', [-2.0, 0.02, 0]], ['t2', 't1', [-1.5, 0, 0]], ['t3', 't2', [-1.5, 0, 0]], ...SIDE.flatMap(([s, k]) => [['c' + k, 'body', [1.95, -0.08, s * 0.72]], ['a' + k, 'body', [0, 0, s * 1.0]], ['b' + k, 'a' + k, [0, 0, s * 1.55]], ['w' + k, 'b' + k, [0, 0, s * 1.4]]])],
      make(add) {
        add(blob(2.45, 0.74, 1.3, 16, 11, (d) => 1 - 0.16 * Math.max(0, d[0]) * Math.abs(d[2]) + 0.08 * Math.max(0, d[1])), hide, [-0.05, 0, 0], null, null, 'body'); add(blob(2.2, 0.42, 1.2, 14, 8), under, [0, -0.2, 0], null, null, 'body');
        for (const [s, k] of SIDE) {
          for (const [b, a, z] of [['a', 0.9, 2.62], ['b', 2.55, 4.02], ['w', 3.95, SPAN]]) { const g0 = b === 'a' ? 1.0 : b === 'b' ? 2.55 : 3.95; add(wing(a, z, s, 1, 0), b === 'w' ? hem : hide, [0, 0, s * (a - g0)], null, null, b + k); add(wing(a, z, s, -0.55, 0), under, [0, 0, s * (a - g0)], null, null, b + k); }
          // 날개 앞가장자리의 얼음 비늘과 살
          for (const [b, z0, list] of [['a', 1.0, [1.3, 1.75, 2.2]], ['b', 2.55, [2.7, 3.15, 3.6]], ['w', 3.95, [4.1, 4.5, 4.9]]]) for (const q of list) { const h = 0.3 * (1 - (q - 1) / 5); add(gem(0.17 * (1.2 - q * 0.12), 0.34, 0.5, 5, 0.04), q % 0.9 < 0.45 ? PALE : ICE, [lead(q) - 0.2, h * 0.5, s * (q - z0)], [0, 0, -1.15], null, b + k); }
          for (const [b, z0, q0, q1] of [['a', 1.0, 1.2, 2.5], ['b', 2.55, 2.6, 3.9]]) for (const f of [0.35, 0.62]) add(tube([0, 0.5, 1].map((u) => { const q = mix(q0, q1, u); return [mix(lead(q), trail(q), f), 0.35 * Math.pow(1 - (q - 1) / 4.35, 0.75) + 0.015, s * (q - z0)]; }), [0.05, 0.045, 0.03], 5, 5), hem, null, null, null, b + k);
          // 머리 앞의 두 지느러미와 눈
          add(skin((u, v) => { const a = v * TAU; return [u * 1.05, Math.sin(a) * (0.17 - u * 0.12) - u * u * 0.22, Math.cos(a) * (0.27 - u * 0.17) - s * u * u * 0.2]; }, 6, 8, true), hem, null, null, null, 'c' + k); add(blob(0.17, 0.15, 0.14, 10, 7), glow('#ffe08a', 1.6), [1.72, 0.18, s * 0.92], null, null, 'body'); add(plate(0.27, 0.22, 0.24, 0.4, 2.6, 1.2, 0.12, 7, 4), DEEP, [1.7, 0.2, s * 0.9], null, null, 'body');
          // 등의 아가미: 얹혔을 때 겨눌 곳
          for (let i = 0; i < 4; i++) { const x = 0.5 - i * 0.36, w = 0.86 - i * 0.08; add(slab([[0.06, -0.06], [0.16, 0.24], [0.27, 0.21], [0.40, 0.37], [0.53, 0.28], [0.68, 0.32], [0.80, 0.14], [1.02, -0.10], [0.6, -0.12]].map(([z, y]) => [s * w * z, y]), 0.045, 0.012), gill, [x + 0.02, 0.06, 0], [0, s * -0.22, 0.34], null, 'gill'); add(slab([[0.04, -0.08], [0.15, 0.17], [0.3, 0.13], [0.40, 0.45], [0.50, 0.17], [0.70, 0.39], [0.74, 0.10], [1.08, -0.12], [0.6, -0.14]].map(([z, y]) => [s * w * z, y]), 0.05, 0.015), DEEP, [x - 0.06, 0.06, 0], [0, s * -0.22, 0.34], null, 'gill'); }
          for (const [x, z, r] of [[0.9, 0.55, 0.09], [0.3, 0.85, 0.07], [-0.5, 0.75, 0.08], [-1.1, 0.42, 0.06], [1.35, 0.3, 0.06]]) add(blob(r, r, r, 6, 4), star, [x, -0.02 - 0.05 * Math.abs(z), s * z], null, null, 'belly');
        }
        // 등에 진 빙산: 얼음을 가를 때 이것만 물 위로 솟는다
        add(gem(0.46, 1.9, 0.5, 6, 0.08), ICE, [-0.35, 0, 0], [0, 0.3, 0.42], [1.5, 1, 0.62], 'fin'); add(gem(0.36, 1.3, 0.4, 5, 0.06), PALE, [0.25, -0.02, 0.05], [0.06, 0.8, 0.34], [1.3, 1, 0.62], 'fin'); add(gem(0.36, 1.15, 0.4, 5, 0.06), DEEP, [-1.0, -0.08, -0.05], [-0.06, 0.2, 0.62], [1.3, 1, 0.62], 'fin'); for (const s of [-1, 1]) for (const [x, h, a] of [[-0.05, 0.75, 0.5], [-0.6, 0.85, 0.62], [-1.15, 0.6, 0.7]]) add(gem(0.24, h, 0.3, 5, 0.05), x < -0.5 && x > -1 ? PALE : ICE, [x, -0.1, s * 0.36], [s * 0.55, 0, a], null, 'fin');
        // 배 속의 등불
        add(blob(0.62, 0.3, 0.5, 13, 8), glow('#ff9a36', 0.95), [0.05, -0.06, 0], null, null, 'belly'); for (let i = -1; i <= 1; i++) add(tube([[i * 0.4 + 0.1, 0.02, -0.62], [i * 0.42, -0.3, -0.3], [i * 0.44, -0.38, 0], [i * 0.42, -0.3, 0.3], [i * 0.4 + 0.1, 0.02, 0.62]], [0.06, 0.05, 0.05, 0.05, 0.06], 5, 8), under, null, null, null, 'belly'); add(slab([[-0.42, 0], [0.42, 0], [0.3, 0.13], [-0.3, 0.13]], 0.22, 0.04), DEEP, [1.55, -0.02, 0], [0, H, 0], null, 'belly');
        // 꼬리: 마디마다 얼음 고리, 끝에는 차가운 등불
        for (const [b, r0, r1, l] of [['t1', 0.34, 0.2, 1.55], ['t2', 0.2, 0.12, 1.55], ['t3', 0.12, 0.05, 1.3]]) { add(tube([[0.1, 0, 0], [-l * 0.5, 0, 0], [-l, 0, 0]], [r0, (r0 + r1) / 2, r1], 8, 4), hide, null, null, null, b); add(gem(r0 * 0.9, r0 * 2.6, r0, 5, 0.04), PALE, [-l * 0.3, r0 * 0.5, 0], [0, 0, 0.9], [1, 1, 0.5], b); add(gem(r0 * 0.7, r0 * 2.0, r0, 5, 0.04), ICE, [-l * 0.75, r0 * 0.4, 0], [0, 0, 0.9], [1, 1, 0.5], b); }
        add(gem(0.2, 0.5, 0.5, 6, 0.05), glow('#8ff0ff', 1.6), [-1.45, 0, 0], [0, 0, H], null, 't3'); for (const s of [-1, 1]) add(gem(0.12, 0.62, 0.2, 4, 0.03), PALE, [-1.35, 0, 0], [s * 0.9, 0, 1.2], null, 't3');
      },
      move(b, s) {
        const t = s.t, e = s.e || {}, m = e.mode, go = soft(s), swim = e.under && m !== 'run', lie = go('lie', m === 'strand' || m === 'flip' ? 1 : 0, 9), over = go('over', m === 'flip' ? 1 : 0, 7), air = go('air', m === 'air' ? 1 : 0, 10), fin = go('fin', m === 'run' ? 1 : swim ? 0 : 0.55, 8), rage = e.enraged ? 1 : 0, dead = s.dead || 0;
        const deep = go('deep', e.under ? 1 : 0, 9), calm_ = 1 - deep * 0.8, beat = t * (air > 0.5 ? 7 : m === 'run' ? 9 : 2.6), flap = Math.sin(beat) * (0.42 - lie * 0.3 + air * 0.25) * calm_, lag = Math.sin(beat - 0.8) * (0.4 - lie * 0.26 + air * 0.2) * calm_, last = Math.sin(beat - 1.6) * (0.5 - lie * 0.3) * calm_, struggle = lie * (1 - over) * (0.5 + 0.5 * Math.sin(t * 1.7 + s.seed));
        const arc = m === 'air' ? (0.5 - clamp(1 - e.modeT / e.modeD)) * 1.9 : 0; const prop = lie * (1 - over); b.body.position.y = 0.92 + over * 0.14 + prop * 0.42 + Math.abs(Math.sin(t * 5)) * 0.05 * struggle - s.hit * 0.04; b.body.rotation.set(over * PI + Math.sin(t * 3.4) * 0.05 * lie * (1 + over), 0, arc * air - 0.10 * prop + Math.sin(t * 2.1) * 0.03 * (1 - lie) + s.hit * 0.05 + (m === 'sink' ? -0.28 : 0));
        for (const [q, k] of SIDE) { const lift = air * 0.12 + prop * 0.36 + over * -0.28 - deep * 0.08, bend = air * 0.07 - prop * (0.62 + 0.05 * Math.sin(t * 1.7 + q)) + over * -0.17 - deep * 0.05, tr = lie * Math.sin(t * 6 + q) * 0.12 * (0.4 + struggle); b['a' + k].rotation.set(-q * (flap * (1 - lie * 0.6) + lift + tr), 0, 0); b['b' + k].rotation.set(-q * (lag * (1 - lie * 0.6) + bend + tr * 0.8 + 0.04), 0, 0); b['w' + k].rotation.set(-q * (last * (1 - lie * 0.5) + 0.14 - prop * 0.42 + over * 0.2 + tr), 0, 0); b['c' + k].rotation.set(0, -q * (0.12 + Math.sin(t * 2.4 + q) * 0.12), Math.sin(t * 2 + q) * 0.16 - 0.1 * lie); }
        b.t1.rotation.set(0, Math.sin(beat * 0.6) * 0.22, 0.1 * air + 0.05 * lie * (1 - over)); b.t2.rotation.set(0, Math.sin(beat * 0.6 - 0.9) * 0.3, 0.16 * lie * (1 - over)); b.t3.rotation.set(0, Math.sin(beat * 0.6 - 1.8) * 0.4, 0.1 * lie);
        if (e.slap > 0 && e.slap < 1.1 && m === 'strand') { const w = 1 - e.slap / 1.1; b.t1.rotation.z += w * 0.7; b.t2.rotation.z += w * 0.5; }
        b.fin.scale.set(0.8 + 0.2 * fin, 0.35 + 0.75 * fin, 0.8 + 0.2 * fin); { const open = lie * (1 - over) + rage * 0.2; b.gill.scale.set(1, 0.45 + open * (1.05 + 0.12 * Math.sin(t * 7)), 0.94 + open * 0.14); } b.belly.scale.setScalar(1 + over * (0.12 + 0.07 * Math.sin(t * 8))); s.mat.uPower.value = 0.4 + lie * 0.7 + over * 0.05 + rage * 0.35 + air * 0.4 + Math.sin(t * 6) * 0.12 * lie + dead * 1.6;
      },
    };
    for (const k of ['whelk', 'spike', 'ray']) DEF[k].home = 'harbor'; // 다른 전장으로 시작하면 나중에 만든다
  }

  /* ---------------- 장치와 작전의 물건 ---------------- */
  const IRON = S('#22303a', 0.5, { m: 0.55, w: 0.5 }), RED = S('#9a3a2c', 0.5, { m: 0.3, w: 0.55 }), BRASS = S('#7c5a30', 0.38, { c2: '#b48a4c', m: 0.65, w: 0.4 }), WHITE = S('#a9b9bd', 0.6, { m: 0.1, w: 0.4 }), DRIFT = S('#a9c3d0', 0.9), WOOD = S('#4c3a2e', 0.85, { w: 0.4 }), STONE = S('#5f6f78', 0.8, { w: 0.4 }), shapes = new Map();
  function make(key, bones, fill, opt) {
    const names = bones.map((b) => b[0]), shape = (n) => { const id = key + n; let g = shapes.get(id); if (g) return g; const parts = []; fill((q, s, at, rot, scl, bone) => parts.push([q, s, at, rot, scl, names.indexOf(bone || names[0])])); g = K.build(parts, opt.radius, K.STEPS[n]); g.boundingSphere.center.y = opt.mid; shapes.set(id, g); return g; };
    return K.model('hb' + key, { bones, shape, look: { rim: opt.rim, scale: 0.8, bump: 0.008 }, max: 3, radius: opt.radius, mid: opt.mid });
  }
  const round = (n, r, fn) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + PI / n; fn(Math.cos(a) * r, Math.sin(a) * r, a, i); } };
  // 탐조등: 큰 렌즈가 달린 통을 두 팔이 받친다
  function search() {
    const v = make('light', [['base', null, [0, 0, 0]], ['yoke', 'base', [0, 1.35, 0]], ['drum', 'yoke', [0, 1.35, 0]]], (add) => {
      add(turn([[0, 0.34], [0.8, 0.34, 1], [0.98, 0.26], [1.08, 0]], 10), STONE, null, UP); add(turn([[0.34, 1.36, 1], [0.5, 1.28], [0.32, 1.1], [0.4, 0.52], [0.62, 0.34]], 10), IRON, null, UP); add(turn([[0.42, 0.98], [0.46, 0.9], [0.42, 0.82]], 10), BRASS, null, UP); round(5, 0.84, (x, z) => add(gem(0.07, 0.1, 0.04, 6), BRASS, [x, 0.34, z])); add(blob(0.5, 0.13, 0.38, 9, 5), DRIFT, [-0.7, 0.24, 0.6]); add(blob(0.6, 0.16, 0.42, 9, 5), DRIFT, [0.5, 0.18, -0.85]); add(tube([[-0.5, 0.7, 0.2], [-1.0, 0.12, 0.7], [-1.5, 0.06, 0.3], [-2.1, 0.06, 0.8]], [0.05, 0.05, 0.05, 0.05], 5, 9), IRON);
      add(turn([[0.46, 0.1, 1], [0.52, 0.02], [0.4, -0.06]], 12), BRASS, null, UP, null, 'yoke'); for (const s of [-1, 1]) { add(tube([[0, 0.02, s * 0.3], [0, 0.5, s * 0.72], [0, 1.35, s * 0.78]], [0.12, 0.1, 0.1], 6, 6), RED, null, null, null, 'yoke'); add(turn([[0, 0.12], [0.2, 0.1, 1], [0.22, 0], [0.22, -0.06]], 9), BRASS, [0, 1.35, s * 0.86], [s > 0 ? 0 : PI, 0, 0], null, 'yoke'); }
      const back = [0, H, 0]; add(turn([[0.6, 0.62, 1], [0.7, 0.6, 1], [0.7, 0.46], [0.62, 0.4], [0.62, -0.3], [0.52, -0.52], [0.2, -0.66], [0, -0.68]], 16), RED, null, back, null, 'drum'); add(turn([[0.64, 0.12], [0.665, 0.08], [0.64, 0.02]], 16), BRASS, null, back, null, 'drum'); add(turn([[0, 0.72], [0.34, 0.66], [0.58, 0.54]], 14), glow('#ffe6b4', 1.8), null, back, null, 'drum'); for (let i = -1; i <= 1; i++) add(box(0.05, 1.2 - Math.abs(i) * 0.14, 0.045, 0.01), IRON, [0.7, 0, i * 0.3], null, null, 'drum'); add(box(0.05, 0.05, 1.2, 0.01), IRON, [0.71, 0, 0], null, null, 'drum');
      add(blob(0.5, 0.13, 0.46, 10, 5), DRIFT, [-0.08, 0.62, 0], null, null, 'drum'); add(turn([[0, 0.3], [0.13, 0.28, 1], [0.13, 0]], 8), IRON, [-0.24, 0.6, 0], UP, null, 'drum'); for (const s of [-1, 1]) add(tube([[-0.5, -0.1, s * 0.3], [-0.9, -0.16, s * 0.34], [-0.92, -0.16, s * 0.14]], [0.04, 0.035, 0.035], 5, 5), BRASS, null, null, null, 'drum'); for (let i = 0; i < 6; i++) add(gem(0.035, 0.02, 0.16 + (i % 3) * 0.08, 4), ICE, [0.5 - i * 0.18, -0.6, (i % 2 ? 1 : -1) * 0.16], null, null, 'drum');
    }, { radius: 2.2, mid: 1.7, rim: '#a8783a' });
    v.tip = 0; v.pose = (s, now, dt) => { const b = v.bones, dead = s.state === 'broken'; v.tip += ((dead ? 1 : 0) - v.tip) * Math.min(1, dt * 6); b.yoke.rotation.y = s.aim; b.drum.rotation.z = -0.03 - v.tip * 0.62 + (s.bite > 0 && !dead ? Math.sin(now * 38) * 0.03 : 0) + (s.held && s.state === 'off' ? Math.sin(now * 30) * 0.008 : 0); v.u.uPower.value = dead ? 0.02 : s.state === 'on' ? 1.05 + clamp(s.heat / 3) * 0.5 : 0.12 + clamp(s.heat / (R.LIGHT.warm * R.LIGHT.fill)) * 0.8; };
    return v;
  }
  // 부표: 얼음에 갇혀 있다가 빛을 받으면 얼음이 벗겨지고 등이 켜진다
  function buoy() {
    const v = make('buoy', [['base', null, [0, 0.1, 0]], ['lamp', 'base', [0, 2.75, 0]], ['ice', 'base', [0, 0, 0]]], (add) => {
      add(turn([[0, 0.9], [0.6, 0.86, 1], [0.98, 0.56], [1.0, 0.08], [0.7, -0.3]], 14), BRASS, null, UP); add(turn([[1.01, 0.42], [1.03, 0.2]], 14), WHITE, null, UP); round(4, 0.6, (x, z) => add(tube([[x, 0.8, z], [x * 0.45, 2.4, z * 0.45]], [0.06, 0.045], 5, 1), IRON)); add(ring(0.42, 0.035, 14, 5), IRON, [0, 1.6, 0], [H, 0, 0]); add(turn([[0.02, 0.7], [0.12, 0.6], [0.36, 0.42, 1], [0.36, 0.34]], 9), IRON, [0, 2.72, 0], UP); add(turn([[0.3, -0.3, 1], [0.34, -0.4], [0.1, -0.44]], 9), IRON, [0, 2.72, 0], UP);
      add(turn([[0.22, 0.34], [0.3, 0.1], [0.3, -0.12], [0.22, -0.32]], 9), glow('#ffb24a', 1.9), null, UP, null, 'lamp'); add(tube([[0, 2.2, 0], [0, 1.75, 0]], [0.025, 0.025], 4, 1), IRON); add(turn([[0.06, 1.78], [0.14, 1.6], [0.22, 1.36, 1], [0.18, 1.36]], 8), BRASS, null, UP);
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, h = 1.3 + (i * 5 % 4) * 0.42; add(gem(0.3, h, 0.4, 5, 0.08), i % 3 === 1 ? DEEP : i % 3 ? ICE : PALE, [Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95], [Math.sin(a) * -0.24, i, Math.cos(a) * 0.24], null, 'ice'); } add(gem(0.52, 0.75, 0.7, 6, 0.1), ICE, [0, 2.8, 0], null, null, 'ice');
    }, { radius: 2.4, mid: 1.6, rim: '#6a8a9a' });
    v.pose = (m, now, dt) => { const b = v.bones, k = m.on ? 1 : m.k; v.k = v.k == null ? k : v.k + (k - v.k) * Math.min(1, dt * 5); b.ice.scale.setScalar(m.on ? Math.max(0.001, 1 - v.k) : 1 - 0.42 * v.k); b.base.rotation.set(m.on ? Math.sin(now * 1.3 + m.id) * 0.06 : 0.05, m.id * 1.7, m.on ? Math.cos(now * 1.1 + m.id) * 0.06 : 0.04); b.lamp.scale.setScalar(m.on ? 1.1 : 0.7); v.u.uPower.value = m.on ? 0.95 + (Math.sin(now * 2.2 + m.id) > 0 ? 0.35 : 0) : 0.05 + k * 0.4; };
    return v;
  }
  // 화톳불: 쇠 바구니에 장작
  function brazier() {
    const v = make('fire', [['base', null, [0, 0, 0]], ['coal', 'base', [0, 1.25, 0]]], (add) => {
      round(3, 0.72, (x, z) => add(tube([[x, 0, z], [x * 0.42, 0.78, z * 0.42], [x * 0.9, 1.6, z * 0.9]], [0.06, 0.055, 0.045], 6, 6), IRON)); add(ring(0.34, 0.04, 14, 5), BRASS, [0, 0.78, 0], [H, 0, 0]); for (const [y, r] of [[1.0, 0.46], [1.55, 0.66]]) add(ring(r, 0.04, 18, 5), IRON, [0, y, 0], [H, 0, 0]); round(10, 0.6, (x, z) => add(tube([[x * 0.66, 0.94, z * 0.66], [x * 1.1, 1.58, z * 1.1]], [0.028, 0.028], 4, 1), IRON)); for (let i = 0; i < 6; i++) { const a = i * 1.05; add(tube([[Math.cos(a) * 0.42, -0.1 + (i % 2) * 0.12, Math.sin(a) * 0.42], [-Math.cos(a) * 0.34, 0.16 + (i % 3) * 0.1, -Math.sin(a) * 0.34]], [0.09, 0.08], 6, 1), WOOD, null, null, null, 'coal'); } add(blob(0.36, 0.2, 0.36, 9, 6), glow('#ff8a2a', 1.8), [0, 0.02, 0], null, null, 'coal'); round(7, 1.1, (x, z, a, i) => add(blob(0.34, 0.16 + (i % 3) * 0.04, 0.26, 7, 5), i % 2 ? DRIFT : STONE, [x, 0.04, z], [0, a, 0]));
    }, { radius: 1.6, mid: 0.9, rim: '#7a4a20' });
    v.pose = (m, now) => { v.u.uPower.value = m.on ? 1.1 + Math.sin(now * 9 + m.id) * 0.12 : 0.03 + m.k * 0.7; }; return v;
  }
  // 등대의 불받이: 계단 위의 큰 놋쇠 그릇
  function altar() {
    const v = make('altar', [['base', null, [0, 0, 0]], ['flame', 'base', [0, 2.3, 0]], ['halo', 'base', [0, 2.7, 0]]], (add) => {
      for (const [r, y] of [[2.7, 0.24], [2.1, 0.48], [1.5, 0.74]]) { add(turn([[0, y], [r - 0.06, y, 1], [r, y - 0.06, 1], [r, y - 0.26]], 10), STONE, null, UP); } add(turn([[2.13, 0.44], [2.16, 0.4], [2.13, 0.36]], 10), glow('#ffb24a', 1.3), null, UP); add(turn([[0.42, 1.7], [0.3, 1.3], [0.46, 0.92], [0.8, 0.74]], 9), BRASS, null, UP); add(turn([[1.0, 2.2], [1.24, 2.26, 1], [1.3, 2.18], [1.1, 1.92], [0.7, 1.68], [0.3, 1.6]], 16), BRASS, null, UP); add(turn([[0, 1.98], [1.02, 2.2]], 14), IRON, null, UP);
      round(4, 2.2, (x, z) => { add(turn([[0.02, 2.5], [0.1, 2.3], [0.13, 0.5], [0.3, 0.2]], 7), IRON, [x, 0, z], UP); add(gem(0.14, 0.26, 0.26, 6, 0.03), glow('#ffb24a', 1.5), [x, 2.62, z]); }); add(blob(0.5, 0.42, 0.5, 11, 8), glow('#ff8f2a', 0.8), null, null, null, 'flame'); add(gem(0.34, 1.3, 0.5, 7, 0.05), glow('#ffd48a', 0.95), null, null, null, 'flame'); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; add(gem(0.2, 0.86, 0.4, 6, 0.04), glow('#ff7a20', 0.75), [Math.cos(a) * 0.4, -0.05, Math.sin(a) * 0.4], [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3], null, 'flame'); } add(ring(1.5, 0.045, 32, 5), BRASS, null, [H, 0, 0], null, 'halo'); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; add(gem(0.07, 0.2, 0.2, 5, 0.03), glow('#ffd890', 1.6), [Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5], null, null, 'halo'); }
    }, { radius: 3.4, mid: 1.6, rim: '#a8783a' });
    v.pose = (m, now) => { const b = v.bones, k = m.on ? 1.35 : m.k; b.flame.scale.setScalar(Math.max(0.001, k > 0 ? 0.3 + k * 0.85 + Math.sin(now * 8) * 0.04 : 0)); b.flame.rotation.y = now * 1.2; b.halo.position.y = 1.0 + k * 2.1; b.halo.rotation.y = now * (0.2 + k); v.u.uPower.value = 0.12 + k * 0.72; }; return v;
  }
  // 불씨 등: 들고 다니는 작은 등불
  function lantern() {
    const v = make('ember', [['base', null, [0, 0, 0]], ['fire', 'base', [0, 0, 0]]], (add) => { add(turn([[0.02, 0.26], [0.05, 0.22], [0.14, 0.15, 1], [0.15, 0.11]], 8), BRASS, null, UP); add(turn([[0.12, -0.12, 1], [0.15, -0.15], [0.1, -0.2]], 8), BRASS, null, UP); round(6, 0.125, (x, z) => add(tube([[x, 0.13, z], [x, -0.14, z]], [0.011, 0.011], 4, 1), IRON)); add(tube([[-0.1, 0.2, 0], [-0.07, 0.36, 0], [0.07, 0.36, 0], [0.1, 0.2, 0]], [0.012, 0.012, 0.012, 0.012], 4, 7), IRON); add(blob(0.07, 0.08, 0.07, 8, 6), glow('#ffb04a', 2), null, null, null, 'fire'); add(gem(0.045, 0.14, 0.06, 6, 0.01), glow('#fff2cc', 2.2), null, null, null, 'fire'); }, { radius: 0.5, mid: 0, rim: '#a8783a' });
    v.pose = (h, now) => { v.bones.fire.scale.setScalar(0.35 + 0.9 * h + Math.sin(now * 11) * 0.06); v.u.uPower.value = 0.25 + h * 1.1; }; return v;
  }
  // 구조선: 얼음에 끼어 기운 작은 배
  function rescue() {
    const hull = root.NF_HARBOR_LOOK.hull, v = make('ship', [['base', null, [0, 0, 0]], ['lamp', 'base', [0, 5.35, 0.4]]], (add) => {
      add(hull(8.6, 1.75, 2.0, -0.7, 0.02, 0.45), RED); add(hull(8.6, 1.75, 2.0, -0.7, 0.45, 0.92), S('#d8a02c', 0.45, { m: 0.2, w: 0.45 })); add(hull(8.7, 1.82, 2.0, -0.7, 0.92, 1), WHITE); add(slab([[-4.1, 1.62], [-4.1, 1.72], [2.2, 1.72], [3.9, 2.12], [3.9, 2.0], [2.2, 1.62]], 2.9, 0.03), WOOD); add(box(2.3, 1.5, 2.6, 0.12), WHITE, [0, 2.45, -0.8]); add(box(2.36, 0.5, 2.0, 0.02), glow('#ffcf88', 1.1), [0, 2.75, -0.7]); add(box(1.9, 0.45, 2.66, 0.02), glow('#ffcf88', 1.1), [0, 2.75, -0.8]); add(box(2.6, 0.16, 3.0, 0.06), RED, [0, 3.26, -0.8]); add(box(2.4, 0.16, 2.8, 0.07), DRIFT, [0, 3.4, -0.8]);
      add(tube([[0, 3.3, 0.4], [0, 5.3, 0.4]], [0.09, 0.06], 6, 1), IRON); for (const s of [-1, 1]) { add(tube([[0, 5.0, 0.4], [s * 0.2, 2.2, 3.6]], [0.018, 0.018], 3, 1), IRON); add(ring(0.3, 0.09, 14, 6), RED, [s * 1.2, 2.3, -0.8], [0, H, 0]); } add(turn([[0.3, 4.2, 1], [0.32, 4.0], [0.36, 3.4]], 9), RED, [0.5, 0, -1.7], UP); add(blob(1.2, 0.16, 1.1, 10, 5), DRIFT, [0, 1.78, 2.0]); add(turn([[0.12, 0.2], [0.2, 0.05], [0.2, -0.05], [0.12, -0.2]], 8), glow('#ff9a3a', 1.8), null, UP, null, 'lamp');
      for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, x = Math.cos(a) * 2.05, z = Math.sin(a) * 4.5; add(gem(0.42, 0.5 + (i * 7 % 5) * 0.16, 0.4, 5, 0.1), i % 3 ? ICE : PALE, [x, 0, z], [Math.sin(a) * -0.6, i, Math.cos(a) * 0.6]); }
    }, { radius: 5, mid: 2, rim: '#7a6a3a' });
    v.pose = (w, now) => { const b = v.bones, k = w.hp / w.max, on = w.hp > 0; b.base.rotation.set(on ? 0.02 : 0.2, 0.42, 0.07 + (1 - k) * 0.1 + Math.sin(now * 1.1) * 0.006 + (w.hitT < 0.4 ? Math.sin(now * 40) * 0.012 : 0)); b.base.position.y = 0.25 - (on ? 0 : 0.9); b.lamp.scale.setScalar(on ? 1 : 0.01); v.u.uPower.value = on ? 0.5 + 0.5 * k + (Math.sin(now * 3) > 0.5 ? 0.3 : 0) : 0.02; }; return v;
  }
  const OPV = root.NF_FPS_OPS_VIEW; if (OPV && OPV.MAKE) { OPV.MAKE.ship = rescue; OPV.HIGH.ship = 6.2; }

  /* ---------------- 바닥의 예고와 표시 ----------------
     밝은 눈 위에서도 보이게 바닥을 누르면서 빛난다.
     kind 0 채우는 고리, 1 사방으로 도는 금(솟음), 2 갈라지는 길(지느러미), 3 조여 드는 화살과 그림자(뛰어내림), 4 쓸고 지나가는 부채꼴(꼬리), 5 번지는 얼음판(구멍이 열림), 6 빛이 닿는 바닥 */
  const FLOOR = `uniform float fill; uniform float kind; uniform float len; float zig(float v){ return abs(fract(v) - 0.5) * 2.0; }
    float veins(vec2 q, float s){ vec4 a = texture2D(tM, q * 0.19 + s), b = texture2D(tM, q * 0.43 + s * 1.7); return max(smoothstep(0.050, 0.0, abs(a.r - 0.5)), 0.7 * smoothstep(0.04, 0.0, abs(b.r - 0.5))); }
    void main(){ vec2 q = u * 2.0 - 1.0; float d = length(q), an = atan(q.y, q.x), w = fwidth(d) * 1.5, a = 0.0, dark = 0.0; vec3 c = tone;
      if (kind < 0.5) { if (d > 1.0) discard; float t = 0.13 / max(1.0, len * 0.5); float ph = fract(an / 6.2831853 + 0.75), done = step(ph, fill); float body = smoothstep(1.0 - t * 2.0 - w, 1.0 - t * 2.0, d) * smoothstep(1.0, 1.0 - w, d); float dash = step(0.36, zig(an * 3.8197 + time * 0.1)); a = body * mix(0.34 * dash, 1.15, done); dark = body * 0.55; }
      else if (kind < 1.5) { if (d > 1.0) discard; float ph = an * 1.27324 + sin(d * 9.0) * 0.24 + texture2D(tM, q * 0.3).r * 0.9; float ray = smoothstep(0.11 + 0.05 * fill, 0.02, abs(zig(ph) - 0.5) * (0.35 + d)) * step(d, 0.10 + 0.86 * fill); float spin = smoothstep(0.90 - w, 0.915, d) * smoothstep(1.0, 0.985 - w, d) * (0.45 + 0.75 * step(0.3, fract(an * 0.95493 - time * 1.1))); float in_ = 0.9 * (1.0 - fill); float ring_ = smoothstep(0.045 + w, 0.02, abs(d - in_)); a = ray * 0.9 + spin * 1.2 + ring_ * 0.9 + 0.06; dark = 0.34 + 0.30 * fill * smoothstep(1.0, 0.2, d); }
      else if (kind < 2.5) { float z = (texture2D(tM, vec2(0.31, u.y * len * 0.055)).r - 0.5) * 1.5; float on = step(u.y, fill * 1.06); float line = smoothstep(0.20, 0.08, abs(q.x - z * 0.5)); float side = smoothstep(0.90, 0.94, abs(q.x)); float ch = fract(u.y * len * 0.26 - abs(q.x) * 0.5 - time * 1.5); float head = smoothstep(0.62, 0.68, ch) * smoothstep(0.98, 0.93, ch); a = line * (0.25 + on) + side * 0.95 + head * (0.22 + 0.45 * on); dark = 0.34 + 0.32 * on * smoothstep(0.7, 0.1, abs(q.x)); }
      else if (kind < 3.5) { if (d > 1.0) discard; float s = an * 0.95493 + 0.5; float tx = zig(s); float r = 0.96 - fract(time * 0.9) * 0.16; float arrow = step(tx * 0.30, (r - d) * 1.1) * step(r - 0.30, d) * step(d, r); float edge = smoothstep(0.93 - w, 0.94, d) * smoothstep(1.0, 0.99 - w, d); float sh = smoothstep(0.12 + fill * 0.74, 0.02 + fill * 0.55, d); a = arrow * (0.55 + 0.4 * fill) + edge * 1.25; dark = 0.22 + sh * 0.62; }
      else if (kind < 4.5) { if (d > 1.0) discard; float ph = fract(an / 6.2831853 + 0.75), sweep = step(ph, fill); float edge = smoothstep(0.93 - w, 0.94, d) * smoothstep(1.0, 0.99 - w, d); float blade = smoothstep(0.035, 0.0, abs(ph - fill)) * step(d, 0.95); float st = step(0.5, fract(d * 5.0 - time * 1.2)); a = edge * 1.15 + sweep * (0.16 + 0.22 * st) + blade * 0.9; dark = 0.28 + 0.2 * sweep; }
      else if (kind < 5.5) { float r = 0.90 + 0.07 * sin(an * 5.0 + 1.0) + 0.04 * sin(an * 9.0); if (d > r) discard; float edge = smoothstep(r - 0.09 - w, r - 0.07, d) * smoothstep(r, r - w, d); float grow = 0.15 + 0.85 * fill; float v = veins(q * len, 0.2) * smoothstep(grow, grow - 0.25, d); float dash = step(0.4, zig(an * 2.5465)); a = edge * (0.5 + 0.8 * dash) + v * 1.05; c = mix(c, vec3(0.75, 0.96, 1.0), v * 0.45); dark = 0.30 + 0.55 * fill * smoothstep(r, 0.0, d); }
      else { float hw = (1.7 + u.y * len * 0.045) / (1.7 + len * 0.045), x = abs(q.x) / hw; if (x > 1.0) discard; float m = texture2D(tM, vec2(q.x * 0.35, u.y * len * 0.07 - time * 0.05)).r; float body = smoothstep(1.0, 0.55, x) * (0.55 + 0.7 * m); float edge = smoothstep(0.90, 0.95, x) * smoothstep(1.0, 0.98, x); float ends = smoothstep(0.0, 0.10, u.y) * smoothstep(1.0, 0.94, u.y); gl_FragColor = vec4(tone * (body * 0.62 + edge * 0.60) * ends * k, (body * 0.42 + edge * 0.35) * ends * min(1.0, k * 1.6)); return; }
      if (kind > 0.5) a *= 0.86 + 0.22 * step(0.62, fill) * sin(time * 22.0) + 0.1; gl_FragColor = vec4(mix(c, vec3(1.0, 0.95, 0.88), clamp(a - 0.85, 0.0, 0.45)) * a * k, clamp(max(dark, a * 0.75), 0.0, 0.92) * min(1.0, k)); }`;
  const HOLD = { blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };
  // 얼음 밑의 그림자: 날갯짓하는 몸과 새어 나오는 아가미 빛
  const SHADE = `uniform float flap; uniform float scare; float body(vec2 q){ float s = abs(q.y) / flap; float l = 1.95 - 0.165 * (s - 1.0) * (s - 1.0) * step(1.0, s), t = -2.0 + (1.1 * (s - 1.0) - 0.215 * (s - 1.0) * (s - 1.0)) * step(1.0, s); float w = min(min(l - q.x, q.x - t), (5.2 - s) * 0.8); float tail = 0.20 - abs(q.y - sin(q.x * 0.9 + time * 3.0) * 0.35 * smoothstep(-2.0, -5.0, q.x)); tail = min(tail, min(-1.6 - q.x, q.x + 6.4)); return max(w, tail); }
    void main(){ vec2 q = vec2(u.y * 2.0 - 1.0, u.x * 2.0 - 1.0) * vec2(6.8, 6.0); vec2 j = (texture2D(tM, p.xz * 0.5 + q * 0.06 + time * 0.02).rg - 0.5) * 0.55; float b = body(q + j); float a = smoothstep(-0.55, 0.45, b); if (a < 0.01) discard; float rim = smoothstep(-0.55, -0.05, b) * smoothstep(0.55, 0.0, b); float gill = 0.0; for (int i = 0; i < 4; i++) { float x = 1.2 - float(i) * 0.4; gill += smoothstep(0.13, 0.02, abs(q.x - x + abs(q.y) * 0.25)) * smoothstep(0.95, 0.5, abs(q.y)) * smoothstep(0.04, 0.16, abs(q.y)); } float eye = smoothstep(0.24, 0.06, length(vec2(q.x - 1.7, abs(q.y) - 0.92)));
      vec3 c = vec3(1.0, 0.62, 0.22) * (gill * 1.1 + eye * 1.7) * (1.0 + scare) + vec3(0.20, 0.75, 0.86) * rim * (0.95 + scare * 0.8); gl_FragColor = vec4(c * k, a * 0.86 * k); }`;
  // 탐조등의 빛줄기: 눈발이 떠다니는 뿔
  const BEAM = 'uniform float len; void main(){ float f = abs(dot(normalize(n), normalize(e))); float l = p.x, dist = length(e); float m = texture2D(tM, vec2(l * len * 0.05 - time * 0.03, u.x * 1.6 + time * 0.02)).r; float dots = smoothstep(0.80, 0.86, texture2D(tM, vec2(l * len * 0.45 + time * 0.10, u.x * 5.0 - time * 0.16)).a); gl_FragColor = vec4(tone * pow(f, 1.7) * pow(1.0 - l, 1.15) * (0.45 + 0.9 * m + dots * 0.5) * smoothstep(1.0, 9.0, dist) * k, 1.0); }';
  const MARKS = { breach: 1, fin: 2, leap: 3, tail: 4, thaw: 5 };

  function create(k) {
    const { scene, fx, geo, light, uni, calm, ctx, V, near, dust, boom, beam, splash, crumble, finale, later } = k, sound = (n, at) => ctx.sound && ctx.sound(n, at), marks = [], pal = new T.Color(), units = [], stock = { light: [], buoy: [], fire: [], altar: [] }, MAKE = { light: search, buoy, fire: brazier, altar }, props = [];
    const cone = new T.CylinderGeometry(1, 0.15, 1, 22, 1, true); cone.rotateZ(-H); cone.translate(0.5, 0, 0);
    const floor = () => { const m = new T.Mesh(geo.quad, light(FLOOR, uni('#fff', 1, { fill: { value: 0 }, kind: { value: 0 }, len: { value: 1 } }), HOLD)); m.renderOrder = 1.2; m.frustumCulled = false; m.visible = false; scene.add(m); marks.push(m); return m; };
    const ray = new T.Mesh(geo.quad, light(SHADE, uni('#fff', 1, { flap: { value: 1 }, scare: { value: 0 } }), HOLD)); ray.renderOrder = 1.1; ray.frustumCulled = false; ray.visible = false; ray.rotation.order = 'YXZ'; scene.add(ray);
    const beams = [0, 1].map(() => { const m = new T.Mesh(cone, light(BEAM, uni('#ffe0ac', 0.4, { len: { value: 1 } }))); m.renderOrder = 3; m.frustumCulled = false; m.visible = false; m.rotation.order = 'YZX'; scene.add(m); return m; });
    let siteOf = null, opOf = null, tick = 0, ember = null, seen = null, warm = 2, lit = 0, wake = 0, hum = 0;
    const show = (n, id, x, z, r, fill, len, tone, power) => { const m = marks[n] || floor(), u = m.material.uniforms; m.visible = true; u.kind.value = id; u.fill.value = fill; u.len.value = len; u.tone.value.copy(pal.set(tone)); u.k.value = power; m.rotation.y = 0; m.position.set(x, 0.10 + n * 0.004, z); m.scale.set(r, 1, r); return m; };
    // 얼음 물보라: 물방울, 얼음 조각, 눈안개
    function burst(x, z, r, n) { fx.spray('goo', x, 0.3, z, '#8fd8e6', Math.round(n * 1.4), { speed: r * 2.2, life: 1.1, size: 0.09, grav: 13, up: r * 2.4, jitter: r * 0.4 }); fx.shards(x, 0.4, z, '#a9dbe8', n, r * 2.6, 0.5); fx.spray('smoke', x, 0.6, z, FOAM, Math.round(n * 0.3), { speed: r * 0.9, life: 0.9, size: r * 0.34, drag: 2, up: 1.8, jitter: r * 0.5 }); fx.wave(x, 0.1, z, r * 1.3, FOAM, 0.6); }

    /* 처치 장면 */
    const death = {
      // 얼음고둥: 껍데기가 깨지고 살이 얼어붙는다
      whelk: { T: 1.25, start(c, v) { splash(v, 9, 0.9); fx.shards(c.x, 1, c.z, '#a9dbe8', 9, 6, 0.38, c.d); sound('icebreak', c); }, step(c, q, dt, v) { const a = ease(clamp(c.t / 0.45)), b = v.bones; c.x += c.d[0] * 2.4 * dt * (1 - q); c.z += c.d[2] * 2.4 * dt * (1 - q); v.root.position.set(c.x, 0, c.z); b.shell.scale.setScalar(Math.max(0.001, b.shell.scale.x * (1 - dt * 9))); b.neck.rotation.z = -a * 1.1; b.body.scale.set(1 + a * 0.15, 1 - a * 0.5, 1 + a * 0.2); v.u.uPower.value = 1 - q; crumble(v, q, 0.5); } },
      // 얼음 기둥: 한꺼번에 부서져 내린다
      spike: { T: 0.5, start(c) { burst(c.x, c.z, 2, 12); fx.shards(c.x, 1.8, c.z, '#7fc4da', 10, 7, 0.6); fx.one('flash', c.x, 1.4, c.z, COLD, { size: calm() ? 1.2 : 2.6, life: 0.2 }); sound('icebreak', c); ctx.shake(near(c.x, c.z, 5) * 0.5, 0.05); }, step(c, q, dt, v) { v.bones.body.scale.set(1 + q * 0.3, Math.max(0.05, 1 - q), 1 + q * 0.3); crumble(v, q, 0.2); } },
      // 가오리: 몸부림치다 서리가 온몸을 덮고, 배 속의 빛이 얼음을 깨고 하늘로 풀려난다
      ray: { T: 3.4, start(c, v) { splash(v, 16, 1.5); ctx.shake(0.7, 0.4); sound('raycry', c); c.next = 0; c.dir = v.root.rotation.y; c.y0 = Math.max(0, v.root.position.y); if (v.s.e && v.s.e.under) burst(c.x, c.z, 3.4, 18); },
        step(c, q, dt, v) {
          const t = c.t, e = v.s.e, fall = clamp(t / 0.5), froze = clamp((t - 1.1) / 1.1); if (e) { e.mode = 'strand'; e.under = false; e.slap = 9; e.modeT = 1; e.modeD = 2; } v.s.dead = froze; v.s.hit = 0; if (froze < 1) { v.s.t = v.s.t * 1; v.pose(); } v.root.position.set(c.x, c.y0 * (1 - fall * fall), c.z); v.root.rotation.set(Math.sin(t * 9) * 0.07 * (1 - froze), c.dir, 0);
          v.u.uFlash.value.set(0.30, 0.66, 0.78, froze * 0.16); c.next -= dt; if (c.next <= 0 && t < 2.8) { c.next = 0.05; const a = rnd(0, TAU), w = rnd(0.5, 4); fx.one('glow', c.x + Math.cos(a) * w, rnd(0.2, 1.6), c.z + Math.sin(a) * w, froze > 0 ? FOAM : '#ffb45a', { v: [0, rnd(0.6, 2.4), 0], life: 1.1, size: rnd(0.08, 0.2) }); if (t < 1.2 && Math.random() < 0.3) burst(c.x + Math.cos(a) * 2.4, c.z + Math.sin(a) * 2.4, 1.2, 4); }
          if (froze >= 1 && !c.land) { c.land = 1; sound('icebreak', c); ctx.shake(near(c.x, c.z, 6) * 0.5, 0.1); } v.u.uPower.value = 0.6 + froze * 0.5 + clamp((t - 2.4) / 1) * 2.5; crumble(v, q, 0.72);
        }, end(c, v) { finale(c, GOLD, v.def.shell); fx.shards(c.x, 1, c.z, '#a9dbe8', 30, 11, 0.8); for (let i = 0; i < 70; i++) fx.one('glow', c.x + rnd(-4, 4), rnd(0.3, 2.4), c.z + rnd(-3, 3), i % 3 ? '#ffc878' : '#8ff0ff', { v: [rnd(-0.5, 0.5), rnd(1.6, 5), rnd(-0.5, 0.5)], life: rnd(1.4, 3), size: rnd(0.1, 0.26), delay: rnd(0, 0.5) }); } },
    };
    // 등장: 얼음이 울고 금이 달려온 뒤, 물기둥과 함께 그림자가 스친다
    function arrive(e) {
      if (e.variant !== 'ray') return false; sound('icegroan', e); for (let i = 0; i < 5; i++) later(0.16 * i, () => { const a = i * 1.3, x = e.x + Math.cos(a) * i * 1.1, z = e.z + i * 2.2; burst(x, z, 1.6 + i * 0.2, 7); }); later(0.8, () => { burst(e.x, e.z + 10, 4, 22); sound('raycry', e); ctx.shake(1, 0.6); fx.one('wave', e.x, 0.12, e.z + 10, COLD, { size: 13, life: 1.2 }); }); for (const [r, d] of [[9, 0], [15, 0.25]]) fx.one('wave', e.x, 0.12, e.z, COLD, { size: r, life: 1.2, delay: d }); ctx.shake(0.8, 0.5); ctx.pulse(COLD, 0.35); ctx.onBoss(e); return true;
    }

    const CAST = { breach: 'icewarn', trio: 'icewarn', leap: 'icewarn', fin: 'icecut' };
    function event(e) {
      const w = e.what, at = { x: e.x, z: e.z };
      if (e.type === 'gear' && e.kind === 'light') {
        if (w === 'on') { sound('lighton', at); fx.one('flash', e.x, e.y, e.z, '#ffe6b4', { size: calm() ? 1 : 2.2, life: 0.2 }); } else if (w === 'off') sound('lightoff', at); else if (w === 'broken') { sound('lightbreak', at); fx.shards(e.x, e.y, e.z, '#ffe6b4', 9, 5, 0.2); fx.spray('spark', e.x, e.y, e.z, '#ffd08a', 16, { speed: 7, life: 0.6, size: 0.022, grav: 10 }); } else { sound('gearready', at); fx.spray('spark', e.x, e.y, e.z, '#ffe6b4', 8, { speed: 3, life: 0.6, size: 0.02, up: 2 }); }
        return true;
      }
      if (e.type === 'whelk') { if (w === 'crack') { sound('icebreak', at); fx.shards(e.x, e.y, e.z, '#a9dbe8', 14, 8, 0.42); fx.spray('spark', e.x, e.y, e.z, '#e8fbff', 16, { speed: 8, life: 0.5, size: 0.022, grav: 9 }); fx.one('flash', e.x, e.y, e.z, COLD, { size: calm() ? 1 : 2.1, life: 0.16 }); fx.wave(e.x, 0.1, e.z, e.r, COLD, 0.4); fx.spray('smoke', e.x, 0.8, e.z, FOAM, 5, { speed: 1.6, life: 1, size: 0.7, drag: 2 }); } else { sound('icegrow', at); for (let i = 0; i < 14; i++) { const a = rnd(0, TAU); fx.one('glow', e.x + Math.cos(a) * 1.8, rnd(0.2, 1.8), e.z + Math.sin(a) * 1.8, COLD, { v: [-Math.cos(a) * 2.4, 0, -Math.sin(a) * 2.4], life: 0.6, size: 0.1 }); } } return true; }
      if (e.type === 'ice') {
        const S_ = root.NF_HARBOR_SCENE, list = e.list || []; if (w === 'split') { sound('icegroan', at); for (const q of list) { fx.spray('smoke', q.x, 0.2, q.z, FOAM, 4, { speed: 1.4, life: 1.2, size: 0.8, drag: 2 }); fx.shards(q.x, 0.2, q.z, '#a9dbe8', 4, 4, 0.3); } ctx.shake(0.7, 0.3); }
        else if (w === 'open') { sound('iceopen', list[0] || at); list.forEach((q, i) => later(i * 0.05, () => burst(q.x, q.z, q.r * 1.1, 9))); ctx.shake(0.9, 0.35); } else if (w === 'climb') { burst(e.x, e.z, 1.7, 7); sound('splash', at); } else if (w === 'grow') { burst(e.x, e.z, 1.8, 8); sound('icegrow', at); ctx.shake(near(e.x, e.z, 6) * 0.35, 0); }
        if (S_ && (w === 'open' || w === 'heal')) S_.holes.set(k.game().map.pools); return true;
      }
      if (e.type === 'ray') {
        if (w === 'cast') sound(CAST[e.kind], at); else if (w === 'run') { sound('raycut', at); ctx.shake(0.25, 0); } else if (w === 'leap') { sound('raybreach', at); burst(e.x, e.z, 3, 18); ctx.shake(near(e.x, e.z, 7) * 0.7, 0.1); }
        else if (w === 'breach') { sound('raybreach', at); burst(e.x, e.z, 3.4, calm() ? 14 : 24); beam(V(e.x, 0, e.z), V(e.x, 7, e.z), 1.2, '#3a8a9c', 0.4); fx.stain(e.x, e.z, 3, '#0c2a34', 9); ctx.shake(near(e.x, e.z, 7) * 0.9, 0.2); if (e.last) sound('raycry', at); }
        else if (w === 'cut') { const L = Math.hypot(e.x2 - e.x, e.z2 - e.z), n = Math.ceil(L / 2.2); for (let i = 0; i <= n; i++) later(i * 0.035, () => { const q = i / n, x = mix(e.x, e.x2, q), z = mix(e.z, e.z2, q); fx.spray('goo', x, 0.2, z, '#8fd8e6', 4, { speed: 4, life: 0.8, size: 0.08, grav: 13, up: 5 }); fx.shards(x, 0.3, z, '#a9dbe8', 2, 6, 0.36); fx.one('smoke', x, 0.5, z, FOAM, { v: [0, 1.6, 0], life: 1, size: 0.9 }); }); }
        else if (w === 'slap' || w === 'land') { sound('rayslap', at); burst(e.x, e.z, w === 'land' ? 3.9 : 3, 16); fx.wave(e.x, 0.1, e.z, e.r * 1.1, '#ffffff', 0.45); ctx.shake(near(e.x, e.z, 7) * 0.9, 0.15); }
        else if (w === 'flip') { sound('rayflip', at); fx.one('flash', e.x, 1.6, e.z, GOLD, { size: calm() ? 1.6 : 3.6, life: 0.35 }); fx.one('wave', e.x, 0.12, e.z, GOLD, { size: 6, life: 0.7 }); burst(e.x, e.z, 3, 14); ctx.shake(0.5, 0.1); }
        else if (w === 'dazzle') { sound('rayflip', at); burst(e.x, e.z, 3.2, 16); fx.one('flash', e.x, 0.8, e.z, '#fff0cc', { size: calm() ? 1.4 : 3, life: 0.3 }); } else if (w === 'sink') { sound('raysink', at); burst(e.x, e.z, 2.6, 10); } else if (w === 'heal') { sound('icegrow', at); for (let i = 0; i < 26; i++) { const a = rnd(0, TAU); fx.one('glow', e.x + Math.cos(a) * 4, rnd(0.1, 1.6), e.z + Math.sin(a) * 4, COLD, { v: [-Math.cos(a) * 3.4, 0.4, -Math.sin(a) * 3.4], life: 1.1, size: 0.18, delay: rnd(0, 0.4) }); } }
        return true;
      }
      if (e.type === 'opMark') {
        if (e.kind === 'buoy') { sound('buoybell', at); fx.shards(e.x, 1.4, e.z, '#a9dbe8', 16, 8, 0.4); fx.one('flash', e.x, 2.8, e.z, GOLD, { size: calm() ? 1.6 : 4, life: 0.5 }); for (const [r, d] of [[6, 0], [e.r, 0.2]]) fx.one('wave', e.x, 0.12, e.z, GOLD, { size: r, life: 1, delay: d }); beam(V(e.x, 3, e.z), V(e.x, 40, e.z), 0.5, GOLD, 1.4); }
        else if (e.kind === 'fire') { sound('firelight', at); fx.spray('fire', e.x, 1.4, e.z, '#ff8a2a', 16, { speed: 3, life: 0.7, size: 0.6, up: 4 }); fx.one('flash', e.x, 1.6, e.z, GOLD, { size: calm() ? 1.4 : 3.4, life: 0.4 }); fx.one('wave', e.x, 0.12, e.z, GOLD, { size: e.r, life: 0.9 }); }
        else if (e.kind === 'ship') { sound('shiphorn', at); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; burst(e.x + Math.cos(a) * 2.6, e.z + Math.sin(a) * 4, 1.8, 7); } fx.one('wave', e.x, 0.12, e.z, GOLD, { size: 9, life: 1.2 }); ctx.shake(0.5, 0.2); }
        else if (e.kind === 'pulse' || e.kind === 'altar') { const big = e.kind === 'altar'; sound(big ? 'lightlit' : 'lightpulse', at); for (let i = 0; i < (big ? 5 : 3); i++) fx.one('wave', e.x, 0.14, e.z, i % 2 ? '#fff2d0' : GOLD, { size: e.r * (0.5 + i * 0.25), life: 1.4, delay: i * 0.16 }); beam(V(e.x, 2.4, e.z), V(e.x, 60, e.z), big ? 1.6 : 0.9, GOLD, big ? 2.4 : 1.2); ctx.pulse(GOLD, calm() ? 0.25 : 0.6); ctx.shake(big ? 0.5 : 0.35, 0.1); if (big) for (let i = 0; i < 90; i++) fx.one('glow', e.x + rnd(-9, 9), rnd(0.2, 3), e.z + rnd(-6, 12), i % 3 ? '#ffd890' : '#ffffff', { v: [rnd(-0.3, 0.3), rnd(0.8, 3), rnd(-0.3, 0.3)], life: rnd(2, 4), size: rnd(0.08, 0.2), delay: rnd(0, 1.2) }); }
        else if (e.kind === 'drop' || e.kind === 'out') { sound(e.kind === 'out' ? 'fireout' : 'lightoff', at); fx.spray('spark', e.x, 0.8, e.z, '#ffb45a', 14, { speed: 4, life: 0.8, size: 0.03, grav: 8, up: 2 }); fx.spray('smoke', e.x, 0.8, e.z, '#5a6870', 5, { speed: 0.6, life: 1.6, size: 0.6, up: 1 }); }
        return true;
      }
      return false;
    }

    /* 매 장면 */
    const take = (kind, used) => { const l = stock[kind], n = used[kind] = (used[kind] || 0) + 1; return l[n - 1] || (l.push(MAKE[kind]()), l[n - 1]); };
    function sync(dt) {
      const g = k.game(), now = k.now(), o = g.op, here = g.mapKey === 'harbor', S_ = root.NF_HARBOR_SCENE; tick -= dt; const puff = tick <= 0 && dt > 0; if (puff) tick = 0.06;
      if (here && S_) { if (seen !== g) { seen = g; S_.holes.set(g.map.pools, true); lit = 0; } else S_.holes.set(g.map.pools); lit = o ? o.glow || 0 : 0; S_.lamp(lit); }
      if (siteOf !== g.sites) { siteOf = g.sites; for (const v of units.splice(0)) scene.remove(v.root); const used = {}; for (const s of g.sites) if (s.kind === 'light') { const v = take('light', used); v.root.position.set(s.x, 0, s.z); v.ready(); v.site = s; v.on = 0; scene.add(v.root); units.push(v); } }
      const list = o && o.marks; if (opOf !== list || props.length !== (list ? list.length : 0)) { opOf = list; for (const v of props.splice(0)) scene.remove(v.root); const used = {}; for (const m of list || []) { const v = take(m.kind, used); v.root.position.set(m.x, 0, m.z); v.ready(); v.mark = m; v.k = null; scene.add(v.root); props.push(v); } }
      let n = 0, j = 0;
      // 탐조등과 빛줄기
      for (const v of units) {
        const s = v.site, d = Math.hypot(s.x - g.p.x, s.z - g.p.z); v.detail(d); v.pose(s, now, dt); v.root.visible = s.z - g.p.z < 16 && g.p.z - s.z < 100; v.on += ((s.state === 'on' ? Math.min(1, 0.45 + s.heat / 3) : 0) - v.on) * Math.min(1, dt * 7);
        if (v.on > 0.02 && j < beams.length && s.z - g.p.z < 45) {
          const m = beams[j++], u = m.material.uniforms, L = Math.max(4, s.len), w = R.LIGHT.wide + L * R.LIGHT.flare, c = Math.cos(s.aim), q = -Math.sin(s.aim); m.visible = true; m.position.set(s.x + c * 0.7, s.y, s.z + q * 0.7); m.rotation.set(0, s.aim, -Math.atan2(s.y - 1.1, L)); m.scale.set(L, w, w); u.len.value = L; u.k.value = 0.54 * v.on;
          const f = show(n++, 6, s.x + c * L / 2, s.z + q * L / 2, 1, 0, L, '#ffa94e', 0.5 * v.on); f.position.y = 0.09; f.rotation.y = Math.atan2(-c, -q); f.scale.set(w, 1, L / 2); fx.put('flash', s.x + c * 0.8, s.y, s.z + q * 0.8, (0.9 + (calm() ? 0 : Math.sin(now * 31) * 0.06)) * v.on, '#ffe6b4');
        }
        if (d < 40 && s.state !== 'broken' && s.state !== 'on' || s.held) show(n++, 0, s.x, s.z, s.r, clamp(s.heat / s.max), s.r, s.held ? '#4ac8ff' : GOLD, s.held ? 0.45 : d < 16 ? 0.8 : 0.5); else if (s.state === 'broken') { show(n++, 0, s.x, s.z, s.r, 1 - clamp(s.t / s.max), s.r, '#8a98a0', 0.5); if (puff && Math.random() < 0.3) fx.one('smoke', s.x, 2.4, s.z, '#4a565e', { v: [0.2, 1, 0], life: 1.3, size: 0.45 }); if (puff && Math.random() < 0.12) fx.spray('spark', s.x, 2.3, s.z, '#ffd08a', 4, { speed: 3, life: 0.4, size: 0.018, grav: 9 }); }
        if (s.bite > 0.1 && s.state !== 'broken' && puff) fx.spray('spark', s.x, 1.2, s.z, '#ffb45a', 2, { speed: 4, life: 0.35, size: 0.02, grav: 9 });
      }
      for (; j < beams.length; j++) beams[j].visible = false;
      // 예고
      for (const h of g.hazards) {
        const id = MARKS[h.kind]; if (!id) continue; const fill = clamp(1 - h.t / h.max), m = show(n++, id, h.x, h.z, h.r, fill, h.r, k.tone(), 1);
        if (id === 2) { const dx = h.x2 - h.x, dz = h.z2 - h.z, L = Math.hypot(dx, dz) || 1; m.material.uniforms.len.value = L; m.position.x = (h.x + h.x2) / 2; m.position.z = (h.z + h.z2) / 2; m.rotation.y = Math.atan2(-dx, -dz); m.scale.set(h.r, 1, L / 2); }
        if (puff && id !== 4) { const a = rnd(0, TAU), q = h.r * rnd(0.2, 0.95), x = id === 2 ? mix(h.x, h.x2, Math.random() * fill) : h.x + Math.cos(a) * q, z = id === 2 ? mix(h.z, h.z2, Math.random() * fill) : h.z + Math.sin(a) * q; fx.one('dirt', x, 0.12, z, '#bfe4ee', { v: [rnd(-0.6, 0.6), rnd(1.2, 3), rnd(-0.6, 0.6)], life: 0.6, size: 0.05, grav: 12 }); if (fill > 0.55) fx.one('smoke', x, 0.2, z, FOAM, { v: [0, 0.9, 0], life: 0.7, size: 0.4 }); }
      }
      // 적: 탐조등을 받은 것은 따뜻하게 빛나고, 가오리는 얼음 밑에서 그림자로 보인다
      ray.visible = false;
      for (const e of g.enemies) {
        if (e.hp <= 0) continue; const v = e.lit > 0 || e.type === 'whelk' || e.variant === 'ray' ? k.view(e.id) : null;
        if (v && e.lit > 0) { const f = v.u.uFlash.value; if (f.w < 0.1) f.set(1, 0.80, 0.45, 0.10); if (puff && e.type === 'whelk' && e.ice > 0) { fx.one('smoke', e.x + rnd(-0.5, 0.5), e.y + rnd(0.6, 1.4), e.z + rnd(-0.5, 0.5), FOAM, { v: [0, 1.4, 0], life: 0.7, size: 0.35 }); fx.one('goo', e.x + rnd(-0.6, 0.6), e.y + 0.7, e.z + rnd(-0.6, 0.6), '#8fd8e6', { v: [0, 0, 0], life: 0.5, size: 0.05, grav: 10 }); } }
        if (e.type === 'whelk' && puff && e.mode === 'slide' && v && v.s.on > 0.4 && Math.random() < 0.5) fx.one('smoke', e.x - Math.cos(e.dir) * 0.8, 0.15, e.z + Math.sin(e.dir) * 0.8, FOAM, { v: [0, 0.5, 0], life: 0.7, size: 0.4 });
        if (e.variant !== 'ray') continue; const run = e.mode === 'run';
        if (e.under) { const u = ray.material.uniforms; ray.visible = true; ray.position.set(e.x, 0.075, e.z); ray.rotation.y = e.dir - H; ray.scale.set(6.0, 1, 6.8); u.flap.value = 0.9 + 0.12 * Math.sin(now * (run ? 9 : 2.6)); u.scare.value = clamp(e.scare); u.k.value += ((e.mode === 'aim' ? 1 : 0.94) - u.k.value) * Math.min(1, dt * 4); if (puff && Math.random() < 0.5) fx.one('glow', e.x + rnd(-2.4, 2.4), 0.12, e.z + rnd(-2, 2), COLD, { v: [0, 0.4, 0], life: 0.8, size: 0.08 }); } else ray.material.uniforms.k.value = 0;
        if (run) { wake -= dt; const c = Math.cos(e.dir), q = -Math.sin(e.dir); if (wake <= 0) { wake = 0.03; for (const s of [-1, 1]) fx.one('goo', e.x + c * 0.4, 0.2, e.z + q * 0.4, '#9ae0ec', { v: [-q * s * rnd(3, 6), rnd(3, 6), c * s * rnd(3, 6)], life: 0.7, size: 0.1, grav: 14 }); fx.one('smoke', e.x - c, 0.4, e.z - q, FOAM, { v: [0, 1.2, 0], life: 0.9, size: 0.9 }); fx.stain(e.x, e.z, 0.5, '#0c2a34', 6); } }
        if (e.mode === 'air' && puff) fx.spray('goo', e.x + rnd(-2, 2), e.y + 0.6, e.z + rnd(-2, 2), '#9ae0ec', 3, { speed: 1, life: 0.8, size: 0.09, grav: 12 });
        if (e.mode === 'strand') fx.put('glow', e.x + Math.cos(e.dir) * 0.7, e.y + 1.9, e.z - Math.sin(e.dir) * 0.7, 1.5 + (calm() ? 0 : Math.sin(now * 7) * 0.2), '#2c1504'); else if (e.mode === 'flip') fx.put('glow', e.x, e.y + 1.9, e.z, 2.4, '#2c1a06');
      }
      // 작전의 표시
      for (const v of props) {
        const m = v.mark, d = Math.hypot(m.x - g.p.x, m.z - g.p.z); v.detail(d); v.pose(m, now, dt); v.root.visible = m.z - g.p.z < 18;
        if (m.kind === 'buoy') { if (!m.on) show(n++, 0, m.x, m.z, 2.3, m.k, 2.3, m.now ? '#ffb64a' : GOLD, m.now ? 0.6 : 0.7); else fx.put('glow', m.x, 2.85, m.z, 1.8 + (Math.sin(now * 2.2 + m.id) > 0 ? 0.5 : 0), '#9a5a14'); if (m.now && puff) { fx.one('smoke', m.x + rnd(-0.8, 0.8), rnd(0.5, 2.4), m.z + rnd(-0.8, 0.8), FOAM, { v: [0, 1.5, 0], life: 0.8, size: 0.4 }); fx.one('spark', m.x + rnd(-0.8, 0.8), rnd(0.5, 2.6), m.z + rnd(-0.8, 0.8), '#ffe6b4', { v: [0, 1.4, 0], life: 0.5, size: 0.03 }); } }
        else if (m.kind === 'fire') { if (!m.on) { const next = list.find((q) => q.kind === 'fire' && !q.on) === m; if (next) show(n++, 0, m.x, m.z, m.r, m.k, m.r, m.now ? '#4ac8ff' : GOLD, d < 26 ? 1 : 0.6); } else { fx.put('glow', m.x, 1.7, m.z, 2.4 + (calm() ? 0 : Math.sin(now * 9 + m.id) * 0.2), '#9a4a10'); if (puff && d < 70) { fx.one('fire', m.x + rnd(-0.3, 0.3), 1.5, m.z + rnd(-0.3, 0.3), '#ff8a2a', { v: [0, rnd(1.4, 2.6), 0], life: 0.6, size: rnd(0.4, 0.75) }); if (Math.random() < 0.4) fx.one('spark', m.x, 1.8, m.z, '#ffc46a', { v: [rnd(-0.7, 0.7), rnd(2, 4), rnd(-0.7, 0.7)], life: 1.1, size: 0.03 }); } if (o.ember && !o.done) show(n++, 0, m.x, m.z, m.r, 1, m.r, '#ff8a2a', d < 12 ? 0.3 : 0.2); } }
        else { show(n++, 0, m.x, m.z, m.r, m.k, m.r, m.now ? '#4ac8ff' : GOLD, 1); const q = m.on ? 1.3 : m.k; if (q > 0) { fx.put('glow', m.x, 2.9, m.z, 1.8 + q * 1.8, '#4a2608'); if (puff) for (let i = 0; i < 1 + q; i++) fx.one('fire', m.x + rnd(-0.5, 0.5), 2.4, m.z + rnd(-0.5, 0.5), '#ffa63a', { v: [0, rnd(1.6, 3.4) * (0.6 + q * 0.6), 0], life: 0.7, size: rnd(0.3, 0.55) * (0.6 + q * 0.4) }); } if (o.glow > 0.02 && puff) { const t = Math.random(); fx.one('glow', mix(m.x, -20, t), mix(2.6, 56, t), mix(m.z, -228, t), GOLD, { v: [0, 0.6, 0], life: 1, size: 0.3 + t * 1.6 }); } }
      }
      // 들고 가는 불씨
      const b = o && o.ember; if (b && !o.done) {
        if (!ember) { ember = lantern(); ember.ready(); } if (!ember.root.parent) scene.add(ember.root); const p = g.p; let x = b.x, y = 0.3, z = b.z;
        if (b.held) { const cp = Math.cos(p.pitch), f = [-Math.sin(p.yaw) * cp, Math.sin(p.pitch), -Math.cos(p.yaw) * cp], r = [Math.cos(p.yaw), 0, -Math.sin(p.yaw)], eye = p.y + 1.62; x = p.x + f[0] * 1.05 - r[0] * 0.74; y = eye + f[1] * 1.05 - 0.56 + Math.sin(now * 2.2) * 0.012; z = p.z + f[2] * 1.05 - r[2] * 0.74; } else { show(n++, 0, b.x, b.z, 1.8, 1, 1.8, GOLD, 0.5); fx.put('glow', b.x, 0.5, b.z, 1.6, '#9a5a14'); }
        ember.root.visible = true; ember.root.position.set(x, y, z); ember.root.rotation.set(0, b.held ? p.yaw : now, Math.sin(now * 2) * 0.06); ember.detail(b.held ? 1 : 8); ember.pose(b.heat, now); fx.put('glow', x, y, z, (b.held ? 0.24 : 0.7) * (0.4 + b.heat), '#c07a2a'); if (puff && b.held && b.heat < 0.35) fx.one('smoke', x, y + 0.1, z, '#5a6870', { v: [0, 0.6, 0], life: 0.6, size: 0.07 });
      } else if (ember && ember.root.parent) scene.remove(ember.root);
      for (let i = n; i < marks.length; i++) marks[i].visible = false;
      if (warm > 0) { warm--; const m = marks[0] || floor(); m.visible = ray.visible = beams[0].visible = true; m.scale.setScalar(0.001); ray.scale.setScalar(0.001); beams[0].scale.setScalar(0.001); }
      if (here && dt > 0) { hum -= dt; if (hum <= 0) { hum = rnd(14, 26); if (!g.enemies.some((e) => e.type === 'boss')) sound('icemoan', { x: g.p.x + rnd(-20, 20), z: g.p.z - rnd(10, 40) }); } }
    }
    return { death, arrive, event, sync, samples: () => [light(FLOOR, uni('#fff', 1, { fill: { value: 0 }, kind: { value: 0 }, len: { value: 1 } }), HOLD), light(SHADE, uni('#fff', 1, { flap: { value: 1 }, scare: { value: 0 } }), HOLD), light(BEAM, uni('#fff', 1, { len: { value: 1 } }))], reset() { siteOf = opOf = seen = null; ray.visible = false; for (const m of marks) m.visible = false; for (const m of beams) m.visible = false; if (ember && ember.root.parent) scene.remove(ember.root); } };
  }

  /* ---------------- 소리 ---------------- */
  const A = root.NF_AUDIO;
  if (A && A.add) {
    A.add('lighton', ({ tone, noise, sweep }) => { noise(0.05, 0.22, 2600); sweep(0.7, 0.1, 180, 1500, 'bandpass', 0.04, 0.25); tone(110, 0.8, 'sawtooth', 0.04, 1.5, 0.05); tone(880, 0.4, 'sine', 0.05, 0, 0.1); }, 1.2, true);
    A.add('lightoff', ({ tone, noise }) => { noise(0.05, 0.16, 1800); tone(220, 0.5, 'sine', 0.08, 0.4); }, 0.9, true);
    A.add('lightbreak', ({ tone, noise, sweep }) => { for (let i = 0; i < 5; i++) noise(0.07, 0.2 - i * 0.03, 5200 - i * 500, i * 0.05); sweep(0.5, 0.12, 2600, 300, 'bandpass'); tone(147, 0.5, 'square', 0.07, 0.5); }, 1.1);
    A.add('icebreak', ({ tone, noise }) => { noise(0.09, 0.3, 3800); for (let i = 0; i < 6; i++) tone(1500 + i * 370 + (i % 2) * 210, 0.12 + i * 0.03, 'sine', 0.05, 0.9, 0.02 + i * 0.045); noise(0.3, 0.14, 1400, 0.05); tone(130, 0.2, 'sine', 0.2, 0.6); }, 1.1);
    A.add('icegrow', ({ tone, noise }) => { for (let i = 0; i < 7; i++) { noise(0.04, 0.07 + i * 0.008, 2400 + i * 420, i * 0.07); tone(700 + i * 190, 0.1, 'triangle', 0.03, 1.2, i * 0.07); } }, 1, true);
    A.add('icewarn', ({ tone, noise, sweep }) => { sweep(1.3, 0.13, 420, 90, 'bandpass', 0, 0.3); tone(74, 1.4, 'sine', 0.26, 1.7); for (let i = 0; i < 9; i++) noise(0.05, 0.12 + i * 0.026, 2200 + (i % 3) * 700, 0.1 + i * 0.13); }, 1.2);
    A.add('icecut', ({ tone, noise, sweep }) => { sweep(1.2, 0.34, 700, 3400, 'bandpass', 0, 0.7); tone(98, 1.2, 'sawtooth', 0.11, 2); for (let i = 0; i < 6; i++) noise(0.05, 0.22, 3000 + i * 260, i * 0.18); }, 1.2);
    A.add('icegroan', ({ tone, noise, sweep }) => { tone(196, 1.8, 'sine', 0.15, 0.36); tone(293, 1.5, 'triangle', 0.07, 0.4, 0.15); sweep(1.6, 0.12, 900, 120, 'lowpass', 0, 0.2); for (let i = 0; i < 4; i++) noise(0.06, 0.2, 1800 + i * 500, 0.3 + i * 0.26); }, 1.1);
    A.add('icemoan', ({ tone }) => { tone(262, 2.6, 'sine', 0.05, 0.42); tone(196, 3, 'sine', 0.045, 0.6, 0.5); tone(523, 1.4, 'sine', 0.014, 0.4, 0.2); }, 0.8, true);
    A.add('iceopen', ({ tone, noise, sweep }) => { noise(0.45, 0.34, 700); sweep(1.1, 0.16, 1800, 160, 'lowpass', 0.05, 0.05); tone(58, 0.8, 'sine', 0.34, 0.6); for (let i = 0; i < 5; i++) tone(1200 + i * 330, 0.12, 'sine', 0.04, 0.8, i * 0.06); }, 1);
    A.add('splash', ({ noise, sweep }) => { sweep(0.5, 0.18, 2200, 380, 'bandpass', 0, 0.04); noise(0.2, 0.1, 900, 0.05); }, 1);
    A.add('raycry', ({ tone, sweep }) => { tone(174, 1.7, 'sine', 0.22, 1.9); tone(261, 1.6, 'triangle', 0.1, 1.7, 0.08); tone(696, 1.1, 'sine', 0.05, 0.5, 0.5); tone(87, 1.8, 'sine', 0.22, 0.7); sweep(1.5, 0.09, 380, 1700, 'bandpass', 0, 0.7); }, 0.9);
    A.add('raybreach', ({ tone, noise, sweep }) => { noise(0.4, 0.36, 520); sweep(1.0, 0.2, 2600, 260, 'bandpass', 0.02, 0.06); tone(56, 0.7, 'sine', 0.38, 0.55); for (let i = 0; i < 5; i++) noise(0.05, 0.14, 4200 - i * 420, 0.06 + i * 0.07); }, 1);
    A.add('raycut', ({ noise, sweep }) => { sweep(0.8, 0.24, 500, 2800, 'bandpass', 0, 0.35); noise(0.6, 0.12, 4200, 0.05); }, 1.1);
    A.add('rayslap', ({ tone, noise }) => { noise(0.18, 0.36, 760); tone(66, 0.5, 'sine', 0.38, 0.5); noise(0.4, 0.12, 2600, 0.05); }, 1);
    A.add('rayflip', ({ tone, noise }) => { noise(0.3, 0.22, 700); [523, 698, 1047].forEach((f, i) => tone(f, 0.4, 'sine', 0.08, 0, 0.05 + i * 0.07)); tone(110, 0.5, 'triangle', 0.14, 1.5); }, 1.2);
    A.add('raysink', ({ tone, sweep }) => { sweep(1, 0.18, 1500, 160, 'lowpass', 0, 0.12); tone(120, 0.9, 'sine', 0.16, 0.45); }, 0.9);
    A.add('buoybell', ({ tone }) => { [[659, 0.1], [1318, 0.05], [1977, 0.03], [2765, 0.015]].forEach(([f, v]) => { tone(f, 1.8, 'sine', v); tone(f * 1.004, 1.6, 'sine', v * 0.6, 0, 0.55); }); }, 1.2, true);
    A.add('firelight', ({ tone, noise, sweep }) => { sweep(0.8, 0.16, 260, 1500, 'bandpass', 0, 0.2); for (let i = 0; i < 6; i++) noise(0.04, 0.1, 2600, 0.1 + i * 0.09); [392, 587, 784].forEach((f, i) => tone(f, 0.4, 'triangle', 0.08, 0, 0.12 + i * 0.1)); }, 1.2, true);
    A.add('fireout', ({ tone, sweep }) => { sweep(1.2, 0.16, 3600, 300, 'highpass', 0, 0.05); tone(330, 1, 'triangle', 0.09, 0.4); }, 1, true);
    A.add('shiphorn', ({ tone }) => { for (const [f, v] of [[116.5, 0.16], [174.6, 0.12], [233, 0.06], [349, 0.03]]) tone(f, 1.7, 'sawtooth', v * 0.5, 0); for (const f of [116.5, 174.6]) tone(f, 1.8, 'sine', 0.14, 0); }, 1, true);
    A.add('lightpulse', ({ tone, sweep }) => { [294, 440, 587, 880].forEach((f, i) => tone(f, 1.2, 'sine', 0.09, 0, i * 0.08)); sweep(1.2, 0.1, 300, 3000, 'bandpass', 0, 0.4); }, 1.1, true);
    A.add('lightlit', ({ tone, sweep }) => { [147, 220, 294, 370, 440, 587, 740, 880].forEach((f, i) => tone(f, 3.2 - i * 0.12, 'sine', 0.085, 0, i * 0.14)); sweep(2.4, 0.1, 240, 3600, 'bandpass', 0, 1.2); tone(73.4, 3, 'triangle', 0.16, 0); }, 1.1, true);
  }
  root.NF_FPS_HARBOR_VIEW = { create, warm() { for (const v of [search(), buoy(), brazier(), altar(), lantern(), rescue()]) K.forget(v); } };
})(window);
