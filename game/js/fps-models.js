/* 최전선 전용 적 모델 (오리지널). 단위: 미터, 앞 방향 +X. 뼈대로 묶어 적 하나를 한 번에 그린다.
   약점(머리 판정)은 높이 h*0.92 부근이라, 어느 적이든 그 높이에 빛나는 머리나 등불을 둔다 */
(function (root) {
  'use strict';
  const T = root.THREE, K = root.NF_KIT, PI = Math.PI, TAU = PI * 2, H = PI / 2;
  const { plate, gem, turn, box } = K;
  // 먼 모양을 만들 때는 관과 공의 칸 수를 줄인다
  let low = false; const less = (n, k, min) => (low ? Math.max(min, Math.round(n * k)) : n);
  const tube = (p, r, seg, rows) => K.tube(p, r, less(seg, 0.6, 3), less(rows, 0.55, 2)), ring = (r, t, seg, n) => K.ring(r, t, less(seg, 0.6, 8), less(n, 0.6, 3));
  const blob = (x, y, z, a, b, f) => K.blob(x, y, z, a < 10 ? less(a, 0.65, 4) : a, a < 10 ? less(b, 0.65, 3) : b, f);
  const S = (c, r, o) => Object.assign({ c, m: 0.08, r: r == null ? 0.42 : r, w: 0 }, o);
  const BONE = S('#8d7f63', 0.5, { c2: '#e6dcc0' }), DARK = S('#1c0f18', 0.6), clamp = (v) => Math.max(0, Math.min(1, v));
  const glow = (c, g) => ({ c, g: g || 1.4, w: 0 });

  /* ---------------- 다리: 넓적다리와 정강이 두 마디. 발끝은 땅(y=0)에 닿는다 ---------------- */
  // o: { n 쌍, xs, y 엉덩이 높이, z 옆, out, up, r 굵기, shell, flesh, foot }
  function legBones(o) { const l = []; for (let i = 0; i < o.n; i++) for (const s of [-1, 1]) { l.push([`h${i}${s}`, null, [o.xs[i], o.y, s * o.z]], [`k${i}${s}`, `h${i}${s}`, [0, o.up, s * o.out]]); } return l; }
  function legParts(add, q, o) {
    const drop = o.y + o.up, sg = q > 0.7 ? 6 : 4, r = o.r;
    for (let i = 0; i < o.n; i++) for (const s of [-1, 1]) {
      const h = `h${i}${s}`, k = `k${i}${s}`, fan = (o.fan || 0) * (i - (o.n - 1) / 2);
      add(tube([[0, 0, 0], [0, o.up * 0.75, s * o.out * 0.45], [0, o.up, s * o.out]], [r * 0.8, r * 1.15, r * 0.7], sg, q > 0.7 ? 5 : 3), o.flesh, null, null, null, h);
      if (q > 0.7) add(plate(o.out * 0.62, r * 1.7, r * 1.9, 0.5, 2.6, 1.0, 0.1, 5, 3), o.shell, [0, o.up * 0.62, s * o.out * 0.5], [0, -s * H, 0], null, h);
      add(blob(r * 1.05, r * 1.05, r * 1.05, 6, 4), o.shell, null, null, null, k);
      add(tube([[0, 0, 0], [-fan * 0.4, -drop * 0.42, s * o.out * 0.24], [-fan, -drop, s * o.out * 0.16]], [r * 0.82, r * 0.72, 0.012], sg, q > 0.7 ? 6 : 4), o.foot || S(o.shell.c, 0.45, { c2: '#e0d2ae', k: 2 }), null, null, null, k);
      if (q > 0.7) add(tube([[0, 0, 0], [0, r * 2.3, s * r * 1.7]], [r * 0.5, 0.004], 5, 2), BONE, null, null, null, k);
    }
  }
  // amp 보폭 각도, 두 무리로 나눠 번갈아 딛는다
  function gait(b, o, w, on, amp, lift) {
    for (let i = 0; i < o.n; i++) for (const s of [-1, 1]) { const p = w + (i + (s > 0 ? 1 : 0)) % 2 * PI + i * 0.25, up = Math.max(0, -Math.sin(p)) * on, h = b[`h${i}${s}`].rotation; h.y = s * (o.turn ? o.turn[i] : 0) + s * amp * Math.cos(p) * on; h.x = -s * up * (lift || 0.42); b[`k${i}${s}`].rotation.x = s * up * 0.5; }
  }
  const curl = (b, o, k) => { for (let i = 0; i < o.n; i++) for (const s of [-1, 1]) { b[`h${i}${s}`].rotation.x = -s * k * (0.9 + 0.2 * i); b[`k${i}${s}`].rotation.x = s * k * 1.5 * (0.85 + 0.1 * i); } };
  const splay = (b, o, k) => { for (let i = 0; i < o.n; i++) for (const s of [-1, 1]) { b[`h${i}${s}`].rotation.x = s * k * 0.55; b[`k${i}${s}`].rotation.x = -s * k * 0.75; } };
  const eyes = (add, list, c, r, bone) => { for (const [x, y, z, k] of list) for (const s of [-1, 1]) add(blob(r * (k || 1), r * (k || 1), r * (k || 1), 9, 5), glow(c, 1.3), [x, y, s * z], null, null, bone); };
  const spikes = (add, list, bone, style) => { for (const [x, y, z, len, a, r] of list) add(tube([[0, 0, 0], [-Math.sin(a) * len * 0.5, Math.cos(a) * len * 0.62, 0], [-Math.sin(a) * len, Math.cos(a) * len, 0]], [r || len * 0.16, (r || len * 0.16) * 0.7, 0.004], 5, 3), style || BONE, [x, y, z], null, null, bone); };

  /* ---------------- 종류별 모델 ---------------- */
  // make(add, q): q 는 세밀함(1 가까이, 0.5 멀리). move(b, s): s = { t, w 걸음, on 걷는 정도 0~1, e 상태, hit 움찔 0~1, bite 공격 0~1, seed }
  const DEF = {};
  {
    const L = { n: 3, xs: [0.24, 0, -0.26], y: 0.6, z: 0.24, out: 0.44, up: 0.24, r: 0.062, shell: S('#d02848'), flesh: S('#471222', 0.6), fan: 0.16, turn: [0.45, 0, -0.45] };
    DEF.crawler = {
      legs: L, rim: '#ff4a6a', goo: '#ff3a5c', shell: '#d02848', stride: 4.2, lod: 15,
      bones: [['body', null, [0, 0.62, 0]], ['neck', 'body', [0.26, 0.14, 0]], ['head', 'neck', [0.1, 0.34, 0]], ['jl', 'head', [0.16, -0.05, -0.09]], ['jr', 'head', [0.16, -0.05, 0.09]], ['tail', 'body', [-0.28, 0.02, 0]]],
      make(add, q) {
        const n = q > 0.7 ? 12 : 7, m = q > 0.7 ? 8 : 5, shell = S('#8c1230', 0.34, { c2: '#e23a56' });
        add(blob(0.4, 0.25, 0.32, n, m), S('#4a1424', 0.6), null, null, null, 'body'); add(plate(0.47, 0.33, 0.42, 0.35, 2.3, 1.15, 0.12, n, m), shell, null, null, null, 'body');
        add(blob(0.4, 0.27, 0.32, n, m), S('#4a1424', 0.6), [-0.22, 0.02, 0], null, null, 'tail'); for (let i = 0; i < 3; i++) add(plate(0.36 - i * 0.05, 0.36 - i * 0.05, 0.42 - i * 0.07, 0.5, 2.0, 1.1, 0.14, n, 4), shell, [-0.06 - i * 0.2, 0.02 - i * 0.02, 0], [0, 0, 0.14 + i * 0.14], null, 'tail');
        add(tube([[0, 0, 0], [0.08, 0.17, 0], [0.09, 0.32, 0]], [0.19, 0.14, 0.12], n - 2, 4), S('#5c1a2c', 0.6), null, null, null, 'neck'); add(plate(0.2, 0.2, 0.24, 0.3, 2.5, 1.1, 0.12, 8, 4), shell, [-0.03, 0.12, 0], [0, 0, 0.9], null, 'neck');
        add(blob(0.25, 0.16, 0.2, n, m, (d) => 1 - 0.18 * Math.max(0, d[0]) * Math.abs(d[2])), S('#3c0e1c', 0.5), [0.04, 0, 0], null, null, 'head'); add(plate(0.29, 0.21, 0.25, 0.25, 2.5, 1.2, 0.1, n, m), shell, [0, 0.01, 0], [0, 0, 0.1], null, 'head');
        eyes(add, [[0.23, 0.03, 0.1], [0.18, 0.09, 0.15, 0.7], [0.26, -0.03, 0.05, 0.6]], '#ffc21a', 0.042, 'head');
        for (const s of [-1, 1]) add(tube([[0, 0, 0], [0.16, -0.05, s * 0.09], [0.3, -0.12, -s * 0.03]], [0.05, 0.04, 0.004], 6, 4), BONE, null, null, null, s < 0 ? 'jl' : 'jr');
        spikes(add, [[0.05, 0.3, 0, 0.26, 0.7], [-0.16, 0.31, 0, 0.3, 0.8]], 'body'); spikes(add, [[-0.2, 0.3, 0, 0.28, 0.9], [-0.42, 0.22, 0, 0.24, 1.1]], 'tail'); spikes(add, [[-0.1, 0.16, -0.13, 0.24, 1.1], [-0.1, 0.16, 0.13, 0.24, 1.1]], 'head'); legParts(add, q, L);
      },
      move(b, s) { gait(b, L, s.w, s.on, 0.42); const bob = Math.sin(s.w * 2) * 0.03 * s.on; b.body.position.y = 0.62 + bob + Math.sin(s.t * 2.2 + s.seed) * 0.012 - s.hit * 0.12; b.body.rotation.set(Math.sin(s.w) * 0.05 * s.on, 0, -0.04 - s.bite * 0.35 + s.hit * 0.4); b.neck.rotation.z = Math.sin(s.t * 1.8 + s.seed) * 0.08 + s.bite * -0.5 + s.hit * 0.7; b.head.rotation.set(0, Math.sin(s.t * 1.3 + s.seed * 2) * 0.18, s.bite * 0.5 - s.hit * 0.3); const j = 0.12 + Math.abs(Math.sin(s.t * 6 + s.seed)) * 0.18 + s.bite * 0.6; b.jl.rotation.y = j; b.jr.rotation.y = -j; b.tail.rotation.set(0, Math.sin(s.w * 0.5 + s.t) * 0.14, 0.1 + Math.sin(s.t * 2 + s.seed) * 0.06); },
    };
  }
  {
    const L = { n: 2, xs: [0.24, -0.3], y: 0.62, z: 0.28, out: 0.46, up: 0.3, r: 0.075, shell: S('#7d2f9c'), flesh: S('#2c1140', 0.6), fan: 0.2, turn: [0.5, -0.5] };
    DEF.spitter = {
      legs: L, rim: '#c96aff', goo: '#b8ff2a', shell: '#8a3ab0', stride: 4, lod: 16,
      bones: [['body', null, [0, 0.72, 0]], ['n1', 'body', [0.12, 0.16, 0]], ['n2', 'n1', [0.08, 0.34, 0]], ['head', 'n2', [0.06, 0.36, 0]], ['jaw', 'head', [0.04, -0.07, 0]], ['sac', 'body', [-0.3, 0.4, 0]], ['tail', 'body', [-0.4, 0, 0]]],
      make(add, q) {
        const n = q > 0.7 ? 12 : 7, m = q > 0.7 ? 8 : 5, shell = S('#4a1870', 0.34, { c2: '#a048d0' }), skin = S('#3a1650', 0.6);
        add(blob(0.44, 0.3, 0.36, n, m), skin, null, null, null, 'body'); add(plate(0.5, 0.36, 0.44, 0.3, 1.7, 1.0, 0.12, n, m), shell, null, null, null, 'body');
        add(tube([[0, 0, 0], [-0.3, 0.02, 0], [-0.62, 0.24, 0], [-0.72, 0.52, 0]], [0.22, 0.16, 0.08, 0.01], 7, 7), shell, null, null, null, 'tail');
        add(tube([[0, -0.05, 0], [0.09, 0.18, 0], [0.08, 0.36, 0]], [0.2, 0.17, 0.14], 8, 4), skin, null, null, null, 'n1'); add(tube([[0, 0, 0], [0.03, 0.2, 0], [0.06, 0.37, 0]], [0.14, 0.13, 0.11], 8, 4), skin, null, null, null, 'n2');
        // 목 양옆으로 펼친 볏
        for (const s of [-1, 1]) for (let i = 0; i < 3; i++) add(plate(0.3 - i * 0.03, 0.05, 0.13, 0.2, 2.9, 1.3, 0.1, 6, 4), S('#c26aff', 0.4, { c2: '#5a1a86' }), [-0.02, 0.05 + i * 0.13, s * (0.15 + i * 0.015)], [s * 1.35, s * -0.1, 1.3 - i * 0.2], null, 'n2');
        for (let i = 0; i < 3; i++) add(plate(0.17, 0.17, 0.2, 0.5, 2.2, 1.0, 0.14, 7, 3), shell, [-0.02 + i * 0.03, 0.06 + i * 0.13, 0], [0, 0, 1.15], null, 'n1');
        add(blob(0.27, 0.15, 0.18, n, m, (d) => 1 - 0.2 * Math.max(0, d[0])), skin, [0.1, 0.02, 0], null, null, 'head'); add(plate(0.31, 0.2, 0.22, 0.2, 2.6, 1.15, 0.1, n, m), shell, [0.08, 0.03, 0], [0, 0, 0.06], null, 'head'); add(tube([[-0.05, 0, 0], [0.18, -0.03, 0], [0.33, 0, 0]], [0.12, 0.09, 0.03], 7, 4), skin, null, null, null, 'jaw');
        for (const s of [-1, 1]) add(tube([[0.28, 0, s * 0.07], [0.33, -0.1, s * 0.07], [0.31, -0.18, s * 0.06]], [0.024, 0.018, 0.002], 5, 3), BONE, null, null, null, 'head'); eyes(add, [[0.22, 0.09, 0.13], [0.13, 0.13, 0.14, 0.65]], '#ffe03a', 0.044, 'head'); spikes(add, [[-0.1, 0.12, -0.08, 0.32, 1.2], [-0.1, 0.12, 0.08, 0.32, 1.2]], 'head');
        add(blob(0.3, 0.27, 0.28, n, m, (d) => 1 + 0.06 * Math.sin(d[0] * 9 + d[2] * 7)), { c: '#6cc80a', c2: '#c8f81a', r: 0.15, m: 0, g: 0.85, w: 0 }, null, null, null, 'sac'); for (let i = 0; i < 4; i++) add(tube([-0.3, 0.5, 1.2, 1.94, 2.64, 3.4].map((a) => [Math.cos(a) * 0.31, Math.sin(a) * 0.288, 0]), [0.02, 0.03, 0.034, 0.034, 0.03, 0.02], 5, 10), S('#4a1870', 0.4, { c2: '#8a3ac0' }), null, [i * 0.72 - 1.08, 0, 0], null, 'sac'); legParts(add, q, L);
      },
      move(b, s) { gait(b, L, s.w, s.on, 0.4); const c = clamp(1 - s.e.cool / 0.55), sw = Math.sin(s.t * 1.6 + s.seed); b.body.position.y = 0.72 + Math.sin(s.w * 2) * 0.03 * s.on - s.hit * 0.1; b.body.rotation.z = s.hit * 0.25; b.n1.rotation.set(sw * 0.1, 0, 0.12 + c * 0.45 - s.bite * 0.7 + s.hit * 0.5); b.n2.rotation.set(sw * 0.14, 0, c * 0.4 - s.bite * 0.5); b.head.rotation.set(0, sw * 0.12, -0.1 - c * 0.7 + s.bite * 0.9 - s.hit * 0.3); b.jaw.rotation.z = -0.1 - c * 0.25 - s.bite * 0.7; b.sac.scale.setScalar(1 + c * 0.35 + Math.sin(s.t * 4 + s.seed) * 0.05 - s.bite * 0.3); b.tail.rotation.set(0, Math.sin(s.t * 1.9 + s.seed) * 0.3, 0); },
    };
  }
  {
    const L = { n: 2, xs: [0.2, -0.2], y: 0.42, z: 0.26, out: 0.4, up: 0.36, r: 0.05, shell: S('#a8480c'), flesh: S('#3c1606', 0.6), fan: 0.16, turn: [0.6, -0.6] };
    DEF.bomber = {
      legs: L, rim: '#ffb03a', goo: '#ffa01a', shell: '#c85a10', stride: 5, lod: 15,
      bones: [['body', null, [0, 0.5, 0]], ['sac', 'body', [0, 0.36, 0]], ['eye', 'sac', [0.06, 0.42, 0]]],
      make(add, q) {
        const n = q > 0.7 ? 14 : 8, m = q > 0.7 ? 10 : 6, shell = S('#6a2406', 0.36, { c2: '#d0600e' }), hot = { c: '#ff7a08', c2: '#ffc02a', r: 0.2, m: 0, g: 0.95, w: 0 };
        add(blob(0.34, 0.2, 0.32, n, 6), S('#4a1a08', 0.6), null, null, null, 'body'); add(blob(0.48, 0.46, 0.48, n, m, (d) => 1 + 0.05 * Math.sin(d[0] * 8) * Math.cos(d[2] * 9)), hot, null, null, null, 'sac');
        // 터질 듯 부푼 몸을 붙잡은 껍질 띠
        for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.3; add(plate(0.52, 0.17, 0.2, 0.25, 1.9, 1.1, 0.1, 5, 6), shell, [0, 0, 0], [a, 0, 0], null, 'sac'); add(tube([[0.1, 0.5, 0], [0, 0.5 + 0.02, 0], [-0.26, 0.42, 0], [-0.46, 0.18, 0]], [0.03, 0.05, 0.05, 0.02], 5, 6), shell, null, [a + 0.6, 0, 0], null, 'sac'); }
        for (let i = 0; i < 7; i++) { const a = i * 2.4, e = 0.9 - i * 0.24, c = Math.sqrt(1 - e * e * 0.8); add(blob(0.075, 0.075, 0.075, 8, 5), glow('#ffb81a', 1.3), [Math.cos(a) * c * 0.48, e * 0.44, Math.sin(a) * c * 0.48], null, null, 'sac'); }
        add(turn([[0.05, 0.16], [0.12, 0.05, 1], [0.15, -0.04], [0.19, -0.1]], 9), shell, null, [-H, 0, 0], null, 'eye'); add(blob(0.11, 0.11, 0.11, 8, 6), glow('#ff3a1a', 1.5), [0.03, 0.12, 0], null, null, 'eye'); eyes(add, [[0.33, 0.04, 0.12]], '#ffe45c', 0.05, 'body'); legParts(add, q, L);
      },
      move(b, s) { gait(b, L, s.w, s.on, 0.5, 0.6); const near = clamp(1 - (s.near - 2) / 9), p = Math.sin(s.t * (7 + near * 14) + s.seed); b.body.position.y = 0.5 + Math.abs(Math.sin(s.w)) * 0.07 * s.on; b.body.rotation.set(Math.sin(s.w) * 0.12 * s.on, 0, s.hit * 0.3); const k = 1 + p * (0.03 + near * 0.05) + near * 0.1; b.sac.scale.set(k + s.hit * 0.15, 2.04 - k - s.hit * 0.2, k + s.hit * 0.15); b.sac.rotation.z = Math.sin(s.w * 2 + 0.6) * 0.08 * s.on; s.mat.uPower.value = 0.8 + near * 0.35 + p * (0.15 + near * 0.35); },
    };
  }
  {
    const L = { n: 2, xs: [0.5, -0.46], y: 0.92, z: 0.42, out: 0.46, up: 0.16, r: 0.14, shell: S('#c08a12'), flesh: S('#3c2a0a', 0.6), foot: S('#5a3a08', 0.45, { c2: '#e4d498', k: 2 }), fan: 0.2, turn: [0.15, -0.15] };
    DEF.charger = {
      legs: L, rim: '#ffd24a', goo: '#ffc42a', shell: '#cf9614', stride: 3.4, lod: 18,
      bones: [['body', null, [0, 1.02, 0]], ['head', 'body', [0.66, 0.28, 0]], ['jaw', 'head', [0.2, -0.24, 0]], ['tail', 'body', [-0.72, 0.1, 0]]],
      make(add, q) {
        const n = q > 0.7 ? 13 : 7, m = q > 0.7 ? 9 : 5, shell = S('#7a4a06', 0.32, { c2: '#f0b820' }), skin = S('#44300e', 0.6);
        add(blob(0.86, 0.5, 0.56, n, m, (d) => 1 + 0.12 * Math.max(0, d[1]) * Math.max(0, d[0])), skin, null, null, null, 'body');
        for (let i = 0; i < 4; i++) add(plate(0.5 - i * 0.03, 0.62 - i * 0.05, 0.66 - i * 0.05, 0.55, 1.95, 1.15, 0.13, n, 5), shell, [0.4 - i * 0.32, 0.05 - i * 0.03, 0], [0, 0, 0.12 + i * 0.07], null, 'body');
        spikes(add, [[0.36, 0.66, 0, 0.42, 0.55, 0.07], [0.06, 0.66, 0, 0.4, 0.75, 0.06], [-0.24, 0.6, 0, 0.34, 0.9, 0.055], [-0.5, 0.5, 0, 0.28, 1.05, 0.05]], 'body');
        add(blob(0.4, 0.32, 0.38, n, m), skin, [0.06, 0.06, 0], null, null, 'head'); add(plate(0.5, 0.44, 0.52, 0.15, 2.3, 1.15, 0.12, n, m), shell, [0.02, 0.05, 0], [0, 0, 0.18], null, 'head');
        // 들이받는 큰 뿔과 옆뿔
        add(tube([[0.34, 0.12, 0], [0.68, 0.2, 0], [0.96, 0.5, 0]], [0.15, 0.1, 0.008], 8, 7), BONE, null, null, null, 'head'); for (const s of [-1, 1]) { add(tube([[0.12, 0, s * 0.36], [0.42, -0.08, s * 0.56], [0.76, 0.05, s * 0.42]], [0.1, 0.07, 0.006], 7, 6), BONE, null, null, null, 'head'); add(tube([[-0.12, 0.34, s * 0.2], [-0.24, 0.5, s * 0.3], [-0.48, 0.56, s * 0.34]], [0.07, 0.05, 0.004], 6, 4), BONE, null, null, null, 'head'); }
        eyes(add, [[0.36, 0.22, 0.2], [0.28, 0.33, 0.17, 0.75]], '#ff3a1a', 0.058, 'head'); add(gem(0.09, 0.16, 0.05, 6, 0.02), glow('#ff5a1a', 2), [0.1, 0.44, 0], null, null, 'head'); add(tube([[0, 0, 0], [0.22, -0.03, 0], [0.34, 0.04, 0]], [0.2, 0.14, 0.04], 7, 4), skin, null, null, null, 'jaw'); add(tube([[0, 0, 0], [-0.3, 0.04, 0], [-0.62, 0.3, 0]], [0.22, 0.13, 0.01], 7, 5), shell, null, null, null, 'tail'); legParts(add, q, L);
      },
      move(b, s) { const rush = s.e.rush > 0, wind = s.e.wind > 0; if (rush) gait(b, L, s.t * 26, 1, 0.75, 0.7); else gait(b, L, s.w, s.on, 0.36, 0.34); b.body.position.y = 1.02 + (rush ? Math.abs(Math.sin(s.t * 26)) * 0.12 : Math.abs(Math.sin(s.w)) * 0.05 * s.on) - (wind ? 0.12 : 0); b.body.rotation.set(rush ? 0 : Math.sin(s.w) * 0.05 * s.on, 0, wind ? 0.16 : rush ? -0.14 : s.hit * 0.2); b.head.rotation.z = wind ? -0.42 + Math.sin(s.t * 40) * 0.04 : rush ? -0.3 : Math.sin(s.t * 1.4 + s.seed) * 0.06 + s.hit * 0.3; b.head.rotation.y = rush || wind ? 0 : Math.sin(s.t * 0.9 + s.seed) * 0.16; b.jaw.rotation.z = -0.1 - (rush ? 0.4 : 0) - s.bite * 0.4; b.tail.rotation.set(0, Math.sin(s.t * 2 + s.seed) * 0.3, wind ? 0.5 : 0); if (wind && Math.sin(s.t * 14) > 0) b['h01'].rotation.y = 0.5; s.mat.uPower.value = wind || rush ? 1.7 : 1; },
    };
  }
  {
    const L = { n: 3, xs: [0.86, 0, -0.86], y: 1.15, z: 0.78, out: 0.55, up: 0.1, r: 0.25, shell: S('#8e2038'), flesh: S('#2a0c16', 0.6), foot: S('#4a1424', 0.5, { c2: '#c8a890', k: 2.4 }), fan: 0.1 };
    DEF.ram = {
      legs: L, rim: '#ff5a5a', goo: '#ff3a4a', shell: '#8e2038', stride: 1.9, lod: 20,
      bones: [['body', null, [0, 1.32, 0]], ['head', 'body', [1.2, -0.05, 0]], ['jaw', 'head', [0.3, -0.26, 0]], ['core', 'body', [0.42, 0.9, 0]]],
      make(add, q) {
        const n = q > 0.7 ? 14 : 8, m = q > 0.7 ? 9 : 5, shell = S('#4a0c20', 0.36, { c2: '#b42c48' }), skin = S('#30101c', 0.65), edge = S('#d8a878', 0.5);
        add(blob(1.36, 0.7, 1.05, n, m), skin, null, null, null, 'body');
        for (let i = 0; i < 5; i++) { const k = 1 - Math.abs(i - 1.6) * 0.09; add(plate(0.62, 0.98 * k, 1.28 * k, 0.6, 1.9, 1.25, 0.12, n, 5), shell, [0.86 - i * 0.46, -0.02, 0], [0, 0, 0.1 + i * 0.05], null, 'body'); if (q > 0.7) for (const s of [-1, 1]) add(tube([[0, 0, 0], [0.02, 0.05, s * 0.2], [-0.12, 0.22, s * 0.4]], [0.11, 0.08, 0.006], 6, 4), edge, [0.86 - i * 0.46, 0.18 * k, s * 1.16 * k], null, null, 'body'); }
        // 등 위로 솟은 빛나는 뇌수정: 약점
        add(turn([[0.2, 0.2, 1], [0.34, 0.1], [0.46, -0.12]], 9), shell, null, [-H, 0, 0], null, 'core'); add(blob(0.3, 0.24, 0.27, q > 0.7 ? 14 : 8, q > 0.7 ? 9 : 5, (d) => 1 + 0.07 * Math.sin(d[0] * 13 + d[2] * 5) + 0.06 * Math.cos(d[2] * 15) - 0.12 * Math.exp(-d[2] * d[2] * 60)), { c: '#e83a08', c2: '#ff9a2a', r: 0.18, m: 0, g: 1.05, w: 0 }, [0, 0.24, 0], null, null, 'core'); for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * TAU; add(tube([[0.3, 0.08, 0], [0.4, 0.26, 0], [0.26, 0.46, 0]], [0.075, 0.055, 0.005], 5, 4), edge, null, [0, a, 0], null, 'core'); }
        add(blob(0.52, 0.42, 0.52, n, m), skin, [0.06, 0, 0], null, null, 'head'); add(plate(0.62, 0.54, 0.66, 0.1, 2.2, 1.2, 0.12, n, m), shell, [0.04, 0.02, 0], [0, 0, 0.12], null, 'head'); add(plate(0.3, 0.62, 0.86, 0.2, 1.5, 1.1, 0.16, n, 4), shell, [0.36, 0.02, 0], [0, 0, -0.35], null, 'head');
        for (const s of [-1, 1]) { add(tube([[0.3, 0.06, s * 0.42], [0.76, -0.04, s * 0.62], [1.12, 0.3, s * 0.42]], [0.18, 0.13, 0.01], 8, 7), BONE, null, null, null, 'head'); add(tube([[0.14, -0.02, s * 0.18], [0.36, -0.06, s * 0.3], [0.52, 0.16, s * 0.26]], [0.09, 0.07, 0.004], 6, 4), BONE, null, null, null, 'jaw'); }
        eyes(add, [[0.52, 0.14, 0.24], [0.46, 0.26, 0.32, 0.7], [0.56, 0.02, 0.16, 0.6]], '#ffc83a', 0.07, 'head'); add(tube([[-0.1, 0, 0], [0.2, -0.05, 0], [0.42, 0, 0]], [0.32, 0.26, 0.08], 8, 4), skin, null, null, null, 'jaw'); legParts(add, q, L);
      },
      move(b, s) { gait(b, L, s.w, s.on, 0.3, 0.3); const st = Math.abs(Math.sin(s.w)); b.body.position.y = 1.32 + st * 0.06 * s.on + Math.sin(s.t * 1.4 + s.seed) * 0.02 - s.hit * 0.05; b.body.rotation.set(Math.sin(s.w) * 0.05 * s.on, 0, s.hit * 0.06 - s.bite * 0.16); b.head.rotation.set(0, Math.sin(s.t * 0.8 + s.seed) * 0.12, Math.sin(s.t * 1.2 + s.seed) * 0.04 + s.bite * 0.55 + s.hit * 0.16); b.jaw.rotation.z = -0.08 - s.bite * 0.4 - Math.max(0, Math.sin(s.t * 1.1 + s.seed)) * 0.1; b.core.scale.setScalar(1 + Math.sin(s.t * 3 + s.seed) * 0.04); s.mat.uPower.value = 1 + Math.sin(s.t * 3 + s.seed) * 0.2; },
    };
  }
  {
    const TN = 6;
    DEF.wisp = {
      rim: '#ff8ac0', goo: '#ff6ab0', shell: '#e0488c', stride: 1, lod: 15, fly: true,
      bones: [['bell', null, [0, 0.74, 0]], ['halo', 'bell', [0, -0.02, 0]], ...Array.from({ length: TN }, (_, i) => { const a = (i + 0.5) / TN * TAU; return [[`t${i}`, 'bell', [Math.cos(a) * 0.27, -0.12, Math.sin(a) * 0.27]], [`u${i}`, `t${i}`, [0, -0.36, 0]]]; }).flat()],
      make(add, q) {
        const n = q > 0.7 ? 14 : 8, m = q > 0.7 ? 8 : 5, skin = S('#7a1648', 0.25, { c2: '#ff78b4' });
        const dome = []; for (let i = 0; i <= m; i++) { const a = i / m * 1.9; dome.push([Math.sin(a) * 0.46 * (1 - Math.max(0, a - 1.4) * 0.3), Math.cos(a) * 0.4]); } for (let i = m - 1; i >= 1; i--) dome.push([dome[i][0] * 0.82, dome[i][1] - 0.07]);
        add(turn(dome, n), skin, null, [-H, 0, 0], null, 'bell'); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; add(tube([[0, 0.42, 0], [0.26, 0.32, 0], [0.46, 0.04, 0], [0.42, -0.14, 0]], [0.03, 0.035, 0.035, 0.015], 5, 6), S('#ffb4d4', 0.35), null, [0, a, 0], null, 'bell'); }
        add(blob(0.2, 0.18, 0.2, 9, 6), glow('#ff5aa0', 1.7), [0, 0.02, 0], null, null, 'bell'); add(gem(0.11, 0.2, 0.08, 6, 0.03), glow('#ff7ab8', 1.4), [0, 0.42, 0], null, null, 'bell'); eyes(add, [[0.4, 0.1, 0.13]], '#ffffff', 0.05, 'bell');
        add(ring(0.6, 0.026, q > 0.7 ? 24 : 14, 5), glow('#ff4a9a', 1.3), null, [H, 0, 0], null, 'halo'); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; add(gem(0.05, 0.12, 0.12, 5), glow('#ff8ac4', 1.4), [Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6], null, null, 'halo'); }
        for (let i = 0; i < TN; i++) { add(tube([[0, 0.05, 0], [0, -0.18, 0], [0, -0.38, 0]], [0.045, 0.036, 0.026], 5, 3), skin, null, null, null, `t${i}`); add(tube([[0, 0.02, 0], [0, -0.22, 0], [0, -0.44, 0]], [0.026, 0.018, 0.004], 5, 3), S('#ff9ac8', 0.4), null, null, null, `u${i}`); add(blob(0.034, 0.034, 0.034, 5, 4), glow('#ff9acc', 1.5), [0, -0.44, 0], null, null, `u${i}`); }
      },
      move(b, s) { const p = Math.sin(s.t * 3.4 + s.seed), c = clamp(1 - s.e.cool / 0.45); b.bell.scale.set(1 + p * 0.07 + c * 0.12, 1 - p * 0.1 - c * 0.12, 1 + p * 0.07 + c * 0.12); b.bell.position.y = 0.74 + p * 0.04; b.bell.rotation.set(Math.sin(s.t * 1.3 + s.seed) * 0.1, 0, -0.16 * s.on + s.bite * 0.4 + s.hit * 0.7); b.halo.rotation.set(Math.sin(s.t * 1.7) * 0.2, s.t * 1.8, Math.cos(s.t * 1.4) * 0.2); for (let i = 0; i < TN; i++) { const a = s.t * 3.4 + i * 0.9 + s.seed; b['t' + i].rotation.set(Math.sin(a) * 0.22, 0, Math.cos(a * 0.8) * 0.18 - 0.3 * s.on + s.hit); b['u' + i].rotation.set(Math.sin(a - 0.9) * 0.36, 0, Math.cos(a * 0.8 - 0.9) * 0.3 - 0.2 * s.on); } s.mat.uPower.value = 1 + c * 0.9 + p * 0.1; },
    };
  }
  {
    const L = { n: 3, xs: [0.46, 0, -0.46], y: 0.72, z: 0.4, out: 0.46, up: 0.2, r: 0.075, shell: S('#4c3aa8'), flesh: S('#1a1438', 0.6), fan: 0.14, turn: [0.35, 0, -0.35] };
    DEF.veil = {
      legs: L, rim: '#9a86ff', goo: '#a08aff', shell: '#5240b8', stride: 3, lod: 17,
      bones: [['body', null, [0, 0.82, 0]], ['head', 'body', [0.62, 0, 0]], ['mast', 'body', [-0.08, 0.3, 0]], ['lamp', 'mast', [0.06, 1.1, 0]], ['halo', 'lamp', [0, 0, 0]]],
      make(add, q) {
        const n = q > 0.7 ? 13 : 7, m = q > 0.7 ? 8 : 5, shell = S('#201850', 0.34, { c2: '#6c58dc' }), skin = S('#1c1640', 0.6), rib = S('#8a7ad0', 0.45, { c2: '#d8d0ff' });
        add(blob(0.7, 0.36, 0.56, n, m), skin, null, null, null, 'body'); for (let i = 0; i < 4; i++) add(plate(0.44, 0.46 - i * 0.03, 0.68 - i * 0.05, 0.55, 1.95, 1.2, 0.12, n, 4), shell, [0.36 - i * 0.27, 0, 0], [0, 0, 0.1 + i * 0.09], null, 'body');
        add(blob(0.27, 0.19, 0.24, n - 3, m - 2), skin, [0.08, -0.02, 0], null, null, 'head'); add(plate(0.33, 0.25, 0.31, 0.2, 2.3, 1.15, 0.1, n - 3, 5), shell, [0.05, 0, 0], [0, 0, 0.1], null, 'head'); eyes(add, [[0.3, 0.05, 0.12], [0.24, 0.12, 0.17, 0.65]], '#cabaff', 0.046, 'head'); for (const s of [-1, 1]) add(tube([[0.2, -0.04, s * 0.1], [0.46, -0.1, s * 0.16], [0.66, 0.06, s * 0.1]], [0.03, 0.022, 0.003], 5, 4), rib, null, null, null, 'head');
        add(tube([[0, 0, 0], [-0.1, 0.45, 0], [-0.04, 0.9, 0], [0.12, 1.12, 0]], [0.13, 0.08, 0.055, 0.02], 7, 8), BONE, null, null, null, 'mast'); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) add(tube([[0, 0, 0], [-0.1 - i * 0.1, 0.36 - i * 0.06, s * (0.26 + i * 0.05)], [0.04 - i * 0.18, 0.86 - i * 0.2, s * (0.24 + i * 0.1)]], [0.055, 0.04, 0.004], 5, 5), rib, [0.12 - i * 0.24, 0, s * 0.26], null, null, 'mast');
        add(gem(0.17, 0.3, 0.3, 6, 0.06), glow('#7a4aff', 1.6), null, null, null, 'lamp'); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; add(tube([[0, 0.38, 0], [Math.cos(a) * 0.24, 0.02, Math.sin(a) * 0.24], [0, -0.36, 0]], [0.018, 0.026, 0.018], 4, 6), BONE, null, null, null, 'lamp'); }
        add(ring(0.44, 0.022, q > 0.7 ? 22 : 12, 5), glow('#8a5aff', 1.3), null, [H, 0, 0], null, 'halo'); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; add(gem(0.05, 0.11, 0.11, 5), glow('#b49aff', 1.5), [Math.cos(a) * 0.44, 0, Math.sin(a) * 0.44], null, null, 'halo'); } legParts(add, q, L);
      },
      move(b, s) { const on = s.e.veilOff <= 0; gait(b, L, s.w, s.on, 0.32); b.body.position.y = 0.82 + Math.abs(Math.sin(s.w)) * 0.04 * s.on - s.hit * 0.08; b.body.rotation.z = s.hit * 0.14; b.head.rotation.set(0, Math.sin(s.t * 1.1 + s.seed) * 0.2, s.bite * -0.4 + (on ? 0 : -0.25)); b.mast.rotation.set(Math.sin(s.t * 1.2 + s.seed) * 0.05, 0, (on ? 0 : 0.35) + s.hit * 0.3 + Math.sin(s.w * 2) * 0.03 * s.on); b.lamp.rotation.y = s.t * 1.2; b.halo.rotation.set(Math.sin(s.t * 1.5) * 0.3, s.t * 2.2, 0); b.halo.scale.setScalar(on ? 1 + Math.sin(s.t * 3) * 0.06 : 0.01); s.mat.uPower.value = on ? 1 + Math.sin(s.t * 3 + s.seed) * 0.12 : 0.18; },
    };
  }
  /* 거대 개체 「공허의 모체」: 가시갑을 두른 여왕. 높이 쳐든 머리의 관이 약점 */
  {
    const L = { n: 3, xs: [1.35, 0, -1.4], y: 2.05, z: 1.1, out: 1.25, up: 0.85, r: 0.27, shell: S('#7a2a92'), flesh: S('#220a30', 0.6), foot: S('#4a1a5c', 0.42, { c2: '#e0d0c8', k: 2.6 }), fan: 0.45, turn: [0.4, 0, -0.4] };
    DEF.boss = {
      legs: L, rim: '#d060ff', goo: '#e04aff', shell: '#6a2a86', stride: 1.15, lod: 32, big: true, chest: [1.5, 2.1],
      bones: [['body', null, [0, 2.3, 0]], ['n1', 'body', [1.0, 0.5, 0]], ['n2', 'n1', [0.32, 0.85, 0]], ['head', 'n2', [0.12, 0.8, 0]], ['jaw', 'head', [0.2, -0.24, 0]], ['tail', 'body', [-1.25, 0.1, 0]], ['tip', 'tail', [-1.3, 0.35, 0]], ['core', 'body', [1.52, -0.2, 0]],
        ['al', 'n1', [0.2, 0.1, -0.7]], ['bl', 'al', [0.7, 0.55, -0.5]], ['ar', 'n1', [0.2, 0.1, 0.7]], ['br', 'ar', [0.7, 0.55, 0.5]]],
      make(add, q) {
        const n = q > 0.7 ? 15 : 9, m = q > 0.7 ? 9 : 5, shell = S('#2a0c3c', 0.32, { c2: '#9a40c4' }), skin = S('#2c0e3a', 0.6), hot = { c: '#e02ad0', c2: '#ff8af0', r: 0.2, m: 0, g: 1.1, w: 0 }, edge = S('#6a5a70', 0.45, { c2: '#efe4d8' });
        add(blob(1.6, 0.95, 1.2, n, m, (d) => 1 + 0.04 * Math.sin(d[0] * 12)), skin, null, null, null, 'body');
        for (let i = 0; i < 5; i++) { const k = 1 - Math.abs(i - 1.5) * 0.07; add(plate(0.86, 1.2 * k, 1.46 * k, 0.6, 1.9, 1.2, 0.12, n, 6), shell, [1.0 - i * 0.55, 0.02, 0], [0, 0, 0.12 + i * 0.05], null, 'body'); for (const s of [-1, 1]) add(tube([[0, 0, 0], [-0.2, 0.55, s * 0.24], [-0.7, 1.15 - i * 0.08, s * 0.3]], [0.17, 0.12, 0.01], 7, 6), edge, [0.95 - i * 0.55, 1.0 * k, s * 0.55 * k], null, null, 'body'); }
        // 배의 알주머니들
        for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, x = 0.7 - Math.floor(i / 2) * 0.75; add(blob(0.34, 0.3, 0.28, 9, 7), hot, [x, -0.38, s * 0.98], null, null, 'body'); add(ring(0.33, 0.05, 14, 5), shell, [x, -0.36, s * 0.92], null, null, 'body'); }
        add(gem(0.4, 0.5, 0.5, 7, 0.14), glow('#ff2ac0', 1.5), null, [0, 0, H], null, 'core'); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; add(tube([[-0.4, 0.36, 0], [0.02, 0.56, 0], [0.5, 0.34, 0]], [0.15, 0.11, 0.008], 6, 5), edge, null, [a, 0, 0], null, 'core'); }
        add(tube([[0, 0, 0], [0.24, 0.45, 0], [0.32, 0.95, 0]], [0.72, 0.52, 0.4], n - 6, 6), skin, null, null, null, 'n1'); add(tube([[0, 0, 0], [0.1, 0.45, 0], [0.14, 0.85, 0]], [0.42, 0.34, 0.3], n - 6, 5), skin, null, null, null, 'n2');
        for (let i = 0; i < 3; i++) add(plate(0.5 - i * 0.05, 0.5 - i * 0.05, 0.66 - i * 0.08, 0.5, 2.1, 1.1, 0.13, n - 6, 4), shell, [-0.05 + i * 0.1, 0.12 + i * 0.3, 0], [0, 0, 1.0 - i * 0.05], null, 'n1'); for (let i = 0; i < 2; i++) add(plate(0.36, 0.36, 0.46, 0.5, 2.1, 1.05, 0.13, n - 6, 4), shell, [-0.02 + i * 0.06, 0.16 + i * 0.34, 0], [0, 0, 1.1], null, 'n2');
        add(blob(0.62, 0.36, 0.42, n, m, (d) => 1 - 0.16 * Math.max(0, d[0])), skin, [0.26, 0, 0], null, null, 'head'); add(plate(0.72, 0.48, 0.54, 0.15, 2.5, 1.2, 0.1, n, m), shell, [0.22, 0.03, 0], [0, 0, 0.1], null, 'head'); add(tube([[-0.1, 0, 0], [0.4, -0.06, 0], [0.74, 0.04, 0]], [0.3, 0.2, 0.05], 8, 5), skin, null, null, null, 'jaw');
        for (const s of [-1, 1]) { eyes(add, [], '', 0, 'head'); for (const [x, y, z, r] of [[0.66, 0.16, 0.22, 0.085], [0.52, 0.27, 0.3, 0.07], [0.36, 0.34, 0.33, 0.055], [0.74, 0.03, 0.15, 0.05]]) add(blob(r, r, r, 9, 5), glow('#ffb41a', 1.5), [x, y, s * z], null, null, 'head'); add(tube([[0.1, 0, s * 0.18], [0.5, -0.14, s * 0.44], [0.92, -0.16, s * 0.34], [1.12, 0.04, s * 0.14]], [0.14, 0.12, 0.08, 0.004], 7, 7), edge, null, null, null, 'jaw'); }
        // 관처럼 펼친 뿔
        for (let i = -3; i <= 3; i++) { const a = i * 0.42; add(tube([[0, 0.24, 0], [-0.24, 0.62, 0], [-0.62, 1.12 - Math.abs(i) * 0.1, 0]], [0.12, 0.085, 0.006], 6, 6), edge, [-0.05, 0.02, 0], [a, 0, 0], null, 'head'); } add(blob(0.18, 0.16, 0.18, 9, 7), glow('#ff3ad0', 1.5), [0.1, 0.44, 0], null, null, 'head');
        add(tube([[0.2, 0, 0], [-0.6, 0.02, 0], [-1.35, 0.36, 0]], [0.85, 0.6, 0.34], n - 6, 7), shell, null, null, null, 'tail'); add(tube([[0, 0, 0], [-0.6, 0.5, 0], [-0.7, 1.3, 0], [-0.1, 1.9, 0]], [0.34, 0.26, 0.17, 0.02], 9, 9), shell, null, null, null, 'tip'); add(blob(0.3, 0.26, 0.26, 9, 7), hot, [-0.68, 1.15, 0], null, null, 'tip'); spikes(add, [[-0.2, 0.62, 0, 0.8, 0.6, 0.1], [-0.75, 0.6, 0, 0.7, 0.6, 0.09]], 'tail', edge);
        // 낫처럼 굽은 앞팔
        for (const s of [-1, 1]) { const a = s < 0 ? 'al' : 'ar', b = s < 0 ? 'bl' : 'br'; add(tube([[0, 0, 0], [0.4, 0.42, s * 0.3], [0.7, 0.55, s * 0.5]], [0.24, 0.2, 0.14], 8, 5), skin, null, null, null, a); add(plate(0.52, 0.26, 0.28, 0.4, 2.7, 1.1, 0.12, 8, 5), shell, [0.38, 0.36, s * 0.27], [0, -s * 0.6, 0.65], null, a); add(blob(0.19, 0.19, 0.19, 8, 6), shell, null, null, null, b); add(tube([[0, 0, 0], [0.75, 0.02, -s * 0.05], [1.35, -0.55, -s * 0.12], [1.5, -1.35, -s * 0.1]], [0.17, 0.2, 0.13, 0.008], 7, 10), edge, null, null, [1, 1, 0.6], b); }
        legParts(add, q, L);
      },
      move(b, s) { const stomp = clamp(1 - s.e.stomp / 0.8), rage = s.e.enraged ? 1 : 0, t = s.t; gait(b, L, s.w, s.on, 0.22, 0.26); b.body.position.y = 2.3 + Math.sin(t * 1.5) * 0.07 + Math.abs(Math.sin(s.w)) * 0.06 * s.on + stomp * 0.35 - s.bite * 0.3; b.body.rotation.set(Math.sin(s.w) * 0.03 * s.on, 0, stomp * 0.22 - s.bite * 0.12); b.n1.rotation.set(Math.sin(t * 0.9) * 0.05, 0, Math.sin(t * 1.2) * 0.05 + stomp * 0.2 - s.bite * 0.3); b.n2.rotation.set(Math.sin(t * 0.9 - 0.6) * 0.08, Math.sin(t * 0.7) * 0.14, Math.sin(t * 1.2 - 0.6) * 0.06 - s.bite * 0.2); b.head.rotation.set(0, Math.sin(t * 0.7 - 0.5) * 0.12, -0.12 + s.hit * 0.14 + stomp * 0.25 - s.bite * 0.2); b.jaw.rotation.z = -0.1 - rage * 0.16 - stomp * 0.45 - Math.max(0, Math.sin(t * 1.3)) * 0.12; b.tail.rotation.set(0, Math.sin(t * 0.8) * 0.2, Math.sin(t * 1.1) * 0.06); b.tip.rotation.set(0, Math.sin(t * 0.8 - 0.8) * 0.3, Math.sin(t * 1.1 - 0.6) * 0.14 - stomp * 0.4);
        const c = 1 + Math.sin(t * (rage ? 9 : 3.4)) * (rage ? 0.16 : 0.08); b.core.scale.setScalar(c + stomp * 0.4); b.core.rotation.x = t * 0.7; for (const [a, d, g] of [['al', 'bl', -1], ['ar', 'br', 1]]) { b[a].rotation.set(g * Math.sin(t * 1.1 + g) * 0.08, 0, stomp * 0.6 + Math.sin(t * 1.4 + g) * 0.07 - s.bite * 0.7); b[d].rotation.set(0, 0, stomp * 0.5 - s.bite * 0.5 + Math.sin(t * 1.4 + g - 0.5) * 0.08); } s.mat.uPower.value = 1 + rage * 0.45 + Math.sin(t * (rage ? 9 : 3)) * 0.18 + stomp * 0.6; },
    };
  }
  /* 거대 개체 「수정 거상」: 떠 있는 수정 조각이 이룬 거인 */
  DEF.colossus = {
    rim: '#6ab4ff', goo: '#8fe8ff', shell: '#4a5ae0', stride: 1, lod: 60, big: true, crystal: true, fly: true, chest: [0.7, 3.0],
    bones: [['body', null, [0, 3.0, 0]], ['head', 'body', [0.12, 1.72, 0]], ['core', 'body', [0.62, 0.1, 0]], ['hip', 'body', [0, -1.2, 0]], ['orbit', 'body', [0, -0.2, 0]], ...[-1, 1].flatMap((s) => { const k = s < 0 ? 'l' : 'r'; return [['s' + k, 'body', [0, 0.95, s * 1.55]], ['f' + k, 's' + k, [0.25, -1.35, s * 0.45]], ['w' + k, 'f' + k, [0.2, -1.1, 0]]]; }), ...Array.from({ length: 6 }, (_, i) => { const a = i / 6 * TAU; return ['o' + i, 'orbit', [Math.cos(a) * 2.7, Math.sin(a * 2) * 0.4, Math.sin(a) * 2.7], [0, -a, 0]]; })],
    make(add, q) {
      const deep = S('#1c2468', 0.14, { c2: '#6a86f0', m: 0.2 }), pale = S('#5a7cf0', 0.1, { c2: '#d0e8ff', m: 0.1 }), dark = S('#141838', 0.35, { m: 0.4, c2: '#3a4488' }), hot = glow('#2aa4ff', 1.35), vein = glow('#2a90ff', 1.1);
      add(gem(0.95, 1.25, 1.35, 7, 0.35), deep, null, [0, 0.3, 0], [0.8, 1, 1.15], 'body'); for (const [x, y, z, r, h, a, c] of [[0.25, 0.75, 0.62, 0.42, 0.8, 0.5, 0], [0.25, 0.75, -0.62, 0.42, 0.8, -0.5, 0], [-0.4, 0.7, 0, 0.5, 1.1, 0, 1], [0.35, -0.55, 0.4, 0.36, 0.7, 0.25, 0], [0.35, -0.55, -0.4, 0.36, 0.7, -0.25, 0], [-0.5, 0.95, 0.55, 0.26, 1.1, 0.5, 1], [-0.5, 0.95, -0.55, 0.26, 1.1, -0.5, 1], [-0.62, 0.3, 0, 0.3, 0.9, 0, 1]]) add(gem(r, h, h * 0.8, 6, h * 0.2), c ? pale : deep, [x, y, z], [a, x * 2, x < 0 ? 0.35 : -0.15], null, 'body');
      for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4; add(tube([[0.45, 0.5, 0], [0.86, 0, 0], [0.5, -0.8, 0]], [0.02, 0.035, 0.015], 4, 5), vein, null, [0, a, 0], [0.86, 1, 1.1], 'body'); }
      add(gem(0.4, 0.52, 0.52, 8, 0.1), glow('#4ac4ff', 1.6), null, [0, 0, H], null, 'core'); add(ring(0.62, 0.05, 22, 5), dark, null, [0, H, 0], null, 'core'); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; add(gem(0.08, 0.26, 0.1, 4, 0.03), pale, [0.06, Math.sin(a) * 0.62, Math.cos(a) * 0.62], [H - a, 0, -0.35], null, 'core'); }
      add(gem(0.44, 0.5, 0.62, 6, 0.14), deep, null, [0, 0, -0.1], [1, 1, 0.85], 'head'); add(plate(0.52, 0.5, 0.48, 0.2, 2.0, 1.0, 0.1, 6, 4), dark, [0.02, -0.02, 0], [0, 0, 0.1], null, 'head'); add(box(0.08, 0.1, 0.52, 0.02), glow('#8ae4ff', 1.8), [0.44, 0.06, 0], [0, 0, -0.1], null, 'head'); for (let i = -2; i <= 2; i++) add(gem(0.12, 0.62 - Math.abs(i) * 0.1, 0.2, 5, 0.06), i ? pale : hot, [-0.12, 0.4, i * 0.2], [i * 0.3, 0, 0.35], null, 'head');
      add(gem(0.62, 0.4, 1.5, 6, 0.2), deep, null, null, null, 'hip'); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.5; add(gem(0.24, 0.5, 0.95, 5, 0.1), pale, [Math.cos(a) * 0.55, -0.1, Math.sin(a) * 0.55], [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35], null, 'hip'); } add(gem(0.2, 0.2, 0.8, 5), hot, [0, -1.25, 0], null, null, 'hip');
      for (const s of [-1, 1]) { const k = s < 0 ? 'l' : 'r'; add(gem(0.62, 0.75, 0.6, 6, 0.16), deep, null, [s * 0.35, 0, 0], null, 's' + k); for (let i = 0; i < 3; i++) add(gem(0.2, 0.95 - i * 0.2, 0.3, 5, 0.08), pale, [-0.15 + i * 0.18, 0.45, s * (0.1 + i * 0.12)], [s * (0.35 + i * 0.25), 0, 0.2 - i * 0.2], null, 's' + k); add(blob(0.16, 0.16, 0.16, 10, 7), hot, [0.1, -0.68, s * 0.16], null, null, 's' + k); add(gem(0.4, 0.5, 1.0, 6, 0.3), deep, null, [0, 0, 0.12], null, 'f' + k); add(gem(0.2, 0.4, 0.8, 5, 0.1), pale, [-0.24, 0.05, s * 0.2], [0, 0, -0.2], null, 'f' + k); add(blob(0.12, 0.12, 0.12, 9, 6), hot, [0.1, -1.0, 0], null, null, 'f' + k); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; add(gem(0.15, 0.24, 0.72, 5, 0.06), i % 2 ? pale : deep, [Math.cos(a) * 0.2, -0.2, Math.sin(a) * 0.2], [Math.sin(a) * -0.28, 0, Math.cos(a) * 0.28], null, 'w' + k); } }
      for (let i = 0; i < 6; i++) { add(gem(0.17, 0.72, 0.72, 5, 0.12), i % 2 ? pale : hot, null, [0, 0, 0.3], null, 'o' + i); }
    },
    move(b, s) { const t = s.t, rage = s.e.enraged ? 1 : 0, aim = clamp(1 - s.e.stomp / 1.0), sh = s.e.shield > 0 ? 1 : 0; b.body.position.y = 3.0 + Math.sin(t * 1.4) * 0.16 - s.bite * 0.2; b.body.rotation.set(Math.sin(t * 0.8) * 0.04, 0, -0.05 + aim * 0.12 + s.hit * 0.06); b.head.position.y = 1.72 + Math.sin(t * 1.4 - 0.5) * 0.06; b.head.rotation.set(0, Math.sin(t * 0.6) * 0.14 * (1 - aim), -0.05 - aim * 0.1); b.hip.position.y = -1.2 + Math.sin(t * 1.4 + 0.8) * 0.08; b.hip.rotation.y = t * 0.3; b.core.rotation.x = t * (1 + rage * 2); b.core.scale.setScalar(1 + Math.sin(t * (rage ? 9 : 3)) * 0.1 + aim * 0.45);
      for (const [k, g] of [['l', -1], ['r', 1]]) { b['s' + k].rotation.set(g * (0.1 + sh * 0.25), 0, 0.12 + Math.sin(t * 1.1 + g) * 0.08 + aim * 1.1 + sh * 0.6); b['s' + k].position.y = 0.95 + Math.sin(t * 1.4 + g * 0.7) * 0.08; b['f' + k].rotation.set(-g * sh * 0.6, 0, 0.2 + aim * 0.5 + Math.sin(t * 1.1 + g - 0.6) * 0.1 + sh * 0.5); b['w' + k].rotation.y = t * 0.8 * g; } b.orbit.rotation.y = t * (0.7 + rage * 1.7); b.orbit.scale.setScalar(1 + sh * 0.25 - aim * 0.2); s.mat.uPower.value = 1 + rage * 0.35 + aim * 0.8 + Math.sin(t * 3) * 0.1; },
  };

  /* ---------------- 만들고 돌려쓰기 ---------------- */
  const shapes = new Map(), pools = new Map();
  function shape(type, q) {
    const key = type + q; if (shapes.has(key)) return shapes.get(key);
    const d = DEF[type], names = [...d.bones, ...(d.legs ? legBones(d.legs) : [])].map((b) => b[0]), parts = [], add = (g, s, at, rot, scl, bone) => { const k = names.indexOf(bone); if (k < 0) throw new Error(`뼈 없음 ${type}:${bone}`); parts.push([g, s, at, rot, scl, k]); };
    low = q < 0.7; d.make(add, q); low = false; const g = K.build(parts, d.big ? 7 : 3.5); g.boundingSphere.center.y = d.big ? 2.5 : 1; shapes.set(key, g); return g;
  }
  function build(type) {
    const d = DEF[type], mat = K.material({ skin: true, rim: d.rim, dissolve: true, edge: d.goo, scale: d.crystal ? 0.4 : d.big ? 0.55 : 1.3, bump: d.crystal ? 0.008 : d.big ? 0.022 : 0.008 });
    const rig = K.rig(shape(type, 1), [...d.bones, ...(d.legs ? legBones(d.legs) : [])], mat, true), group = new T.Group(); group.add(rig.mesh);
    const u = mat.userData.u, s = { t: 0, w: 0, on: 0, hit: 0, bite: 0, seed: Math.random() * 20, near: 99, e: null, mat: u }, pow = d.big ? 0.8 : 0.62; u.uRim.value.copy(K.lin(d.rim)).multiplyScalar(pow);
    const v = { type, def: d, root: group, mesh: rig.mesh, bones: rig.bones, u, s, far: false,
      // 가까우면 세밀한 모양, 멀면 간단한 모양. 그림자도 가까운 것만 만든다
      detail(dist) { s.near = dist; const lod = K.high ? d.lod : d.lod * 0.5, far = v.far ? dist > lod - 2 : dist > lod + 2; if (far !== v.far) { v.far = far; rig.mesh.geometry = shape(type, far ? 0.5 : 1); } rig.mesh.castShadow = dist < (d.big ? 50 : 18); },
      pose() { d.move(rig.bones, s); },
      // 그림자는 간단한 모양으로 그린다
      shadow(on) { if (!v.far && rig.mesh.castShadow) rig.mesh.geometry = shape(type, on ? 0.5 : 1); },
      rage(on) { u.uRim.value.copy(K.lin(on ? '#ff2a3a' : d.rim)).multiplyScalar(on ? 1.5 : pow); },
      curl(k) { if (d.legs) curl(rig.bones, d.legs, k); }, splay(k) { if (d.legs) splay(rig.bones, d.legs, k); } };
    return v;
  }
  function enemy(type) {
    const list = pools.get(type), v = list && list.length ? list.pop() : build(type);
    v.root.visible = true; v.root.rotation.set(0, 0, 0); v.root.scale.setScalar(1); v.u.uGone.value = 1; v.u.uFlash.value.set(1, 1, 1, 0); v.u.uPower.value = 1; v.rage(false); Object.assign(v.s, { w: Math.random() * 6, on: 0, hit: 0, bite: 0, e: null }); for (const b of Object.values(v.bones)) { b.scale.setScalar(1); b.rotation.set(0, 0, 0); b.position.copy(b.userData.home); }
    if (v.def === DEF.colossus) for (let i = 0; i < 6; i++) v.bones['o' + i].rotation.y = -i / 6 * TAU;
    return v;
  }
  function release(v) { if (v.root.parent) v.root.parent.remove(v.root); if (!pools.has(v.type)) pools.set(v.type, []); pools.get(v.type).push(v); }
  // 첫 등장 때 끊기지 않도록 모양과 셰이더를 미리 준비한다
  function warm(renderer, scene, camera) { const list = ['crawler', 'spitter', 'bomber', 'wisp', 'charger', 'ram', 'veil', 'boss', 'colossus'].map((t) => { shape(t, 0.5); const v = enemy(t); scene.add(v.root); return v; }); renderer.compile(scene, camera); list.forEach(release); }

  root.NF_FPS_MODELS = { enemy, release, warm, types: Object.keys(DEF), DEF, shape };
})(window);
