/* 최전선 무기 6종과 장갑 낀 손 (전부 코드로 조립한 오리지널). 단위: 미터, 총구는 -Z. 부품마다 뼈가 있어 한 번에 그리면서 따로 움직인다 */
(function (root) {
  'use strict';
  const T = root.THREE, K = root.NF_KIT;
  const { box, slab, turn, tube, ring, blob, gem } = K, H = Math.PI / 2, TAU = Math.PI * 2;
  const TIERS = [null,
    { paint: '#3c4a63', trim: '#1c212d', glow: '#08b6ff', metal: '#a9b3c4', plate: '#8090ac' },
    { paint: '#352e52', trim: '#1a1626', glow: '#8c38ff', metal: '#a8a6bd', plate: '#7467a6' },
    { paint: '#2c2d33', trim: '#17171c', glow: '#ff9a10', metal: '#c4b79a', plate: '#c08a35' },
    { paint: '#929db0', trim: '#1b1e28', glow: '#00c078', metal: '#b8c4c8', plate: '#d3dbe6' }]; // 4단계는 진화한 무기
  const BONES = ['body', 'mag', 'bolt', 'lh', 'gauge', 'spin', 'extra', 'trigger'];

  function parts(id, tier) {
    const C = TIERS[tier], P = [], S = {
      paint: { c: C.paint, m: 0.55, r: 0.4, w: 0.85, shade: 0.35 }, plate: { c: C.plate, m: 0.75, r: 0.34, w: 0.9, shade: 0.25 },
      dark: { c: C.trim, m: 0.45, r: 0.5, w: 0.55, shade: 0.3 }, steel: { c: C.metal, m: 1, r: 0.27, w: 0.5 }, black: { c: '#0e1016', m: 0.2, r: 0.55, w: 0.25 },
      gun: { c: '#4b505c', m: 1, r: 0.36, w: 0.7 }, rubber: { c: '#17181d', m: 0, r: 0.88, w: 0 }, brass: { c: '#d09a45', m: 1, r: 0.28, w: 0.3 },
      glow: { c: C.glow, g: 1.35, w: 0, r: 0.4 }, soft: { c: C.glow, g: 0.6, w: 0, r: 0.4 }, hole: { c: '#030305', m: 0, r: 0.95, w: 0 },
      glove: { c: '#30343f', m: 0, r: 0.82, w: 0, shade: 0.55 }, pad: { c: '#181a21', m: 0.1, r: 0.6, w: 0.3 }, sleeve: { c: '#232936', m: 0, r: 0.92, w: 0, shade: 0.5 },
      red: { c: '#ff3a3a', g: 2.6, w: 0, r: 0.4 },
    };
    const bone = (n) => Math.max(0, BONES.indexOf(n));
    const add = (g, s, at, rot, scl, b) => P.push([g, typeof s === 'string' ? S[s] : s, at, rot, scl, b ? bone(b) : 0]);
    const G = { P, S, C, add, tier };
    // 좌우 대칭 부품
    G.pair = (g, s, x, y, z, rot, b) => { for (const k of [-1, 1]) add(g, s, [k * x, y, z], rot ? [rot[0], rot[1] * k, rot[2] * k] : null, null, b); };
    G.bolts = (x, list, r) => { const g = turn([[r || 0.0045, 0.002], [r || 0.0045, 0, 1], [0, 0]], 6); for (const [z, y] of list) for (const k of [-1, 1]) { add(g, 'steel', [k * x, y, z], [0, -k * H, 0]); add(box(0.0012, 0.0012, (r || 0.0045) * 1.3, 0), 'hole', [k * (x + 0.0004), y, z], [0.6, 0, 0]); } };
    G.vents = (x, y, z, n, step, h, tilt, s) => { for (let i = 0; i < n; i++) G.pair(box(0.003, h, step * 0.42, 0.001), s || 'hole', x, y, z - i * step, [tilt || 0, 0, 0]); };
    G.rail = (z0, z1, y, w) => { const n = Math.round((z0 - z1) / 0.018); add(box(w * 0.62, 0.007, z0 - z1, 0.001), 'dark', [0, y, (z0 + z1) / 2]); for (let i = 0; i < n; i++) add(box(w, 0.007, 0.0095, 0.0012), 'dark', [0, y + 0.006, z0 - (i + 0.5) * (z0 - z1) / n]); };
    // 속이 빈 총열: r 바깥, b 구멍
    G.barrel = (x, y, z0, z1, r, b, s, seg) => add(turn([[r, z0], [r, z1 + r * 0.25], [r * 0.86, z1, 1], [b, z1], [b * 0.9, z1 + 0.03], [0, z1 + 0.03]], seg || 14), s || 'gun', [x, y, 0]);
    G.collar = (x, y, z, r, len, s, b, seg) => { const c = Math.min(0.004, len * 0.25); add(turn([[r * 0.7, len / 2], [r - c, len / 2], [r, len / 2 - c, 1], [r, -len / 2 + c], [r - c, -len / 2, 1], [r * 0.7, -len / 2]], seg || 14), s, [x, y, z], null, null, b); };
    // 권총 손잡이와 방아쇠
    G.grip = (z, y) => {
      add(slab([[0.022, 0.004], [0.052, -0.105], [0.044, -0.116], [0.006, -0.116], [-0.024, -0.004]], 0.036, 0.0043, 0.7), 'rubber', [0, y, z]);
      for (let i = 0; i < 5; i++) G.pair(box(0.002, 0.004, 0.026, 0.001), 'black', 0.0182, y - 0.03 - i * 0.015, z + 0.012 + i * 0.005, [0.1, 0, 0]);
      add(tube([[0, y - 0.002, z - 0.022], [0, y - 0.034, z - 0.034], [0, y - 0.036, z - 0.066], [0, y - 0.002, z - 0.078]], [0.0036, 0.0036, 0.0036, 0.0036], 6, 9), 'dark');
      add(tube([[0, 0, 0], [0, -0.014, -0.006], [0, -0.027, -0.002]], [0.0034, 0.003, 0.0026], 5, 5), 'steel', [0, y - 0.002, z - 0.04], null, null, 'trigger');
      hand(add, y, z);
    };
    BUILD[id](G);
    return P;
  }

  let bare = false; // 도감에 세우는 총은 손 없이 만든다
  // 방아쇠를 쥔 오른손: 엄지가 왼쪽으로 넘어오고 팔은 화면 오른쪽 아래로 빠진다
  function hand(add, y, z) {
    if (bare) return;
    const o = (list) => list.map(([a, b, c]) => [a, b + y, c + z]);
    add(blob(0.044, 0.036, 0.027, 12, 8), 'glove', [0.017, y - 0.05, z + 0.036], [0, 0.2, 1.25]);
    add(blob(0.028, 0.02, 0.024, 10, 6), 'glove', [0.006, y - 0.012, z + 0.036], [0, 0, 0.3]);
    for (let i = 0; i < 3; i++) { const h = -0.036 - i * 0.0225, d = i * 0.0055; add(tube(o([[0.032, h, 0.036 + d], [0.034, h - 0.003, 0.0 + d], [0.008, h - 0.004, -0.024 + d], [-0.022, h - 0.002, -0.014 + d], [-0.0265, h, 0.012 + d]]), [0.0115, 0.0112, 0.0105, 0.0098, 0.0078], 8, 11), 'glove'); add(box(0.012, 0.015, 0.02, 0.004), 'pad', [0.0415, h + y - 0.001, z + 0.012 + d], [0, 0.1, 0]); }
    add(tube(o([[0.03, -0.014, 0.034], [0.031, -0.012, -0.008], [0.017, -0.014, -0.036], [0.004, -0.016, -0.045]]), [0.0112, 0.0108, 0.0098, 0.0076], 8, 9), 'glove'); // 검지
    add(tube(o([[0.012, -0.006, 0.054], [-0.014, 0.002, 0.052], [-0.0275, -0.004, 0.026], [-0.0285, -0.012, -0.004]]), [0.0135, 0.0128, 0.0112, 0.0085], 8, 9), 'glove'); // 엄지
    add(slab([[0.012, 0], [0.008, 0.008], [-0.012, 0.007], [-0.016, 0]], 0.02, 0.003), 'pad', [-0.0165, y + 0.004, z + 0.05], [0.25, 0.7, 0.5]);
    arm(add, [0.028, y - 0.07, z + 0.062], [0.16, y - 0.36, z + 0.52]);
  }
  // 손목부터 팔뚝: 천 소매 위에 장갑판과 빛나는 줄
  function arm(add, a, b, bn) {
    const L = (t) => a.map((v, k) => v + (b[k] - v) * t), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...d), rot = [Math.atan2(-d[1], Math.hypot(d[0], d[2])), Math.atan2(d[0], d[2]), 0];
    const e = new T.Euler(rot[0], rot[1], 0, 'YXZ'), q = new T.Euler().setFromQuaternion(new T.Quaternion().setFromEuler(e)), r3 = [q.x, q.y, q.z], up = new T.Vector3(0, 1, 0).applyEuler(e);
    const on = (t, h) => { const p = L(t); return [p[0] + up.x * h, p[1] + up.y * h, p[2] + up.z * h]; };
    add(tube([L(-0.04), L(0.1), L(0.45), L(1)], [0.026, 0.03, 0.042, 0.056], 12, 10), 'sleeve', null, null, null, bn);
    add(turn([[0.0, 0.017], [0.031, 0.017], [0.0345, 0.012, 1], [0.0345, -0.012], [0.031, -0.017, 1], [0, -0.017]], 14), 'pad', L(0.07), r3, null, bn);
    add(ring(0.0348, 0.0022, 18, 5), 'glow', L(0.07), r3, null, bn);
    add(slab([[len * 0.24, 0], [len * 0.24, 0.008], [len * 0.17, 0.019], [-len * 0.15, 0.014], [-len * 0.2, 0.005], [-len * 0.2, 0]], 0.05, 0.0025), 'paint', on(0.36, 0.028), r3, null, bn);
    add(box(0.008, 0.003, len * 0.2, 0.001), 'soft', on(0.36, 0.0465), r3, null, bn);
    for (const k of [0.16, 0.62]) add(turn([[0.032 + k * 0.022, 0.006], [0.036 + k * 0.022, 0.003, 1], [0.036 + k * 0.022, -0.003], [0.032 + k * 0.022, -0.006, 1]], 14), 'pad', L(k), r3, null, bn);
  }
  // 앞쪽을 받치는 왼손 (뼈 lh 기준 좌표). wide: 받치는 부분의 반폭
  function leftHand(add, wide) {
    const w = wide || 0.03, add2 = (g, s, at, rot, scl) => add(g, s, at, rot, scl, 'lh');
    add2(blob(0.05, 0.021, 0.036, 12, 8), 'glove', [-0.002, -0.022, 0.006], [0, H * 0.9, 0]);
    add2(blob(0.03, 0.019, 0.028, 10, 6), 'glove', [-0.012, -0.026, 0.044], [0, H, 0]);
    for (let i = 0; i < 4; i++) { const z = -0.036 + i * 0.0225; add2(tube([[0, -0.02, z], [w * 0.75, -0.018, z - 0.002], [w + 0.011, 0.004, z - 0.004], [w + 0.007, 0.03, z - 0.004]], [0.0115, 0.0113, 0.0104, 0.0082], 8, 9), 'glove'); }
    add2(tube([[-0.018, -0.022, 0.034], [-w - 0.008, -0.012, 0.018], [-w - 0.0135, 0.012, -0.006], [-w - 0.009, 0.032, -0.024]], [0.0145, 0.0135, 0.0118, 0.0088], 8, 10), 'glove');
    add2(slab([[0.014, 0], [0.011, 0.006], [-0.012, 0.006], [-0.015, 0]], 0.018, 0.003), 'pad', [-w - 0.0155, 0.001, 0.008], [0.6, -0.1, 1.45]);
    arm((g, s, at, rot, scl) => add2(g, s, at, rot, scl), [-0.022, -0.038, 0.062], [-0.2, -0.38, 0.5], 'lh');
  }

  const BUILD = {
    rifle({ add, pair, bolts, vents, rail, barrel, collar, grip, tier }) {
      add(slab([[0.165, -0.014], [0.17, 0.03], [0.13, 0.05], [-0.12, 0.05], [-0.19, 0.036], [-0.2, -0.014]], 0.064, 0.005), 'paint');
      add(slab([[0.15, -0.008], [0.145, -0.044], [0.07, -0.052], [-0.075, -0.054], [-0.115, -0.01]], 0.052, 0.0031), 'dark');
      // 왼쪽·오른쪽 장갑판과 이음새
      pair(slab([[0.1, -0.006], [0.115, 0.022], [0.09, 0.034], [-0.05, 0.034], [-0.075, 0.018], [-0.06, -0.006]], 0.008, 0.0028), 'plate', 0.0335, 0, 0);
      pair(box(0.004, 0.003, 0.11, 0.001), 'glow', 0.0365, 0.0405, 0.02); vents(0.0372, 0.012, 0.012, 4, 0.0165, 0.022, 0.35);
      bolts(0.0375, [[0.088, 0.004], [0.088, 0.026], [-0.052, 0.008]]); bolts(0.0262, [[0.12, -0.028], [-0.082, -0.026]], 0.0038);
      // 개머리판
      add(tube([[0, 0.014, 0.16], [0, 0.012, 0.25]], [0.016, 0.016], 12, 1), 'gun');
      for (let i = 0; i < 3; i++) collar(0, 0.0125, 0.186 + i * 0.017, 0.0185, 0.008, 'dark');
      add(slab([[0.225, 0.038], [0.33, 0.042], [0.335, -0.075], [0.31, -0.08], [0.235, -0.012]], 0.04, 0.005), 'paint');
      add(slab([[0.33, 0.044], [0.348, 0.04], [0.352, -0.074], [0.334, -0.082]], 0.042, 0.0043), 'rubber'); pair(box(0.004, 0.012, 0.055, 0.001), 'hole', 0.0195, 0.012, 0.285); bolts(0.0205, [[0.31, -0.05]], 0.004);
      // 총열 덮개: 틈 사이로 달아오른 코일이 보인다
      collar(0, 0.012, -0.21, 0.034, 0.024, 'gun', null, 8);
      add(slab([[-0.215, 0.034], [-0.42, 0.03], [-0.436, 0.016], [-0.436, 0.004], [-0.4, -0.018], [-0.215, -0.024]], 0.05, 0.0056), 'paint');
      pair(slab([[-0.235, 0.014], [-0.235, 0.024], [-0.4, 0.022], [-0.408, 0.014]], 0.004, 0.001), 'hole', 0.0252, 0, 0); for (let i = 0; i < 6; i++) pair(box(0.004, 0.008, 0.012, 0.001), 'soft', 0.0258, 0.0185, -0.252 - i * 0.027);
      bolts(0.0258, [[-0.235, -0.006], [-0.39, -0.002]], 0.0042);
      barrel(0, 0.012, -0.4, -0.545, 0.0125, 0.0062); collar(0, 0.012, -0.458, 0.0175, 0.022, 'gun'); collar(0, 0.012, -0.53, 0.0195, 0.052, 'dark'); for (const z of [-0.515, -0.532, -0.549]) pair(box(0.004, 0.018, 0.0075, 0.001), 'hole', 0.0185, 0.012, z);
      add(turn([[0.0085, 0], [0.007, 0.001], [0, 0.001]], 10), 'hole', [0, 0.012, -0.5565], [0, Math.PI, 0]);
      rail(0.12, -0.18, 0.053, 0.026); rail(-0.225, -0.4, 0.034, 0.02);
      // 조준기: 테와 붉은 점, 옆면 다이얼
      add(slab([[0.05, 0.062], [0.05, 0.078], [-0.025, 0.078], [-0.03, 0.062]], 0.034, 0.0025), 'black'); pair(slab([[0.022, 0.076], [0.012, 0.114], [-0.01, 0.117], [-0.016, 0.076]], 0.0036, 0.0014), 'black', 0.0172, 0, 0); add(box(0.038, 0.0038, 0.024, 0.0016), 'black', [0, 0.1165, 0.0015]);
      add(box(0.0026, 0.0026, 0.001, 0), 'red', [0, 0.097, -0.004]); add(turn([[0.007, 0.006], [0.008, 0.004, 1], [0.008, -0.004], [0, -0.004]], 10), 'gun', [-0.021, 0.07, 0.012], [0, H, 0]);
      // 노리쇠 손잡이, 탄피 배출구, 남은 탄 표시등
      add(box(0.012, 0.009, 0.03, 0.002), 'steel', [-0.0365, 0.0435, -0.095], null, null, 'bolt'); add(box(0.02, 0.006, 0.008, 0.002), 'steel', [-0.046, 0.044, -0.084], null, null, 'bolt'); add(box(0.003, 0.018, 0.05, 0.001), 'hole', [0.0325, 0.03, -0.085]);
      add(box(0.03, 0.006, 0.066, 0.002), 'black', [0, 0.0515, 0.14], [0.35, 0, 0]); add(box(0.0085, 0.002, 0.05, 0), 'glow', [0, 0.0555, 0.1385], [0.35, 0, 0], null, 'gauge');
      // 탄창: 옆 창으로 탄이 비친다
      const mag = (g, s, at, rot) => add(g, s, at, rot, null, 'mag');
      mag(slab([[0.004, 0], [-0.052, 0], [-0.066, -0.06], [-0.086, -0.118], [-0.03, -0.128], [-0.01, -0.066]], 0.034, 0.0031, 0.8), 'gun'); mag(slab([[-0.026, -0.12], [-0.088, -0.11], [-0.094, -0.124], [-0.03, -0.136]], 0.04, 0.0025), 'rubber');
      for (let i = 0; i < 5; i++) for (const k of [-1, 1]) mag(box(0.003, 0.008, 0.024, 0.001), 'soft', [k * 0.0168, -0.025 - i * 0.0165, -0.033 - i * 0.0052], [-0.2 - i * 0.03, 0, 0]);
      grip(0.105, -0.042);
      if (tier >= 2) { pair(turn([[0.0095, -0.2], [0.0095, -0.43], [0.0075, -0.436, 1], [0.0045, -0.436], [0.0045, -0.42], [0, -0.42]], 10), 'steel', 0.034, -0.008, 0); pair(box(0.016, 0.02, 0.022, 0.003), 'dark', 0.029, -0.006, -0.3); pair(box(0.016, 0.02, 0.022, 0.003), 'dark', 0.029, -0.006, -0.38); }
      if (tier >= 3) { for (const z of [-0.45, -0.478, -0.506]) add(ring(0.024, 0.0028, 20, 5), 'glow', [0, 0.012, z], null, null, 'spin'); pair(slab([[0.12, 0.03], [0.02, 0.062], [-0.03, 0.05], [0.02, 0.036]], 0.004, 0.0015), 'plate', 0.036, 0, 0); }
    },
    shotgun({ add, pair, bolts, vents, barrel, collar, grip, rail, tier }) {
      add(slab([[0.165, -0.022], [0.17, 0.03], [0.12, 0.054], [-0.13, 0.054], [-0.19, 0.03], [-0.19, -0.03]], 0.08, 0.0068), 'paint');
      add(slab([[0.15, -0.018], [0.14, -0.05], [0.0, -0.058], [-0.13, -0.052], [-0.15, -0.02]], 0.062, 0.0037), 'dark');
      pair(slab([[0.13, 0.004], [0.11, 0.03], [-0.09, 0.034], [-0.13, 0.01], [-0.1, -0.012], [0.09, -0.014]], 0.009, 0.003), 'plate', 0.0415, 0, 0); bolts(0.0465, [[0.095, 0.01], [-0.095, 0.012], [0.0, -0.004]], 0.0055);
      // 옆구리에 꽂아 둔 예비 탄
      for (let i = 0; i < 4; i++) { const z = 0.058 - i * 0.034; add(turn([[0, 0.022], [0.0115, 0.022], [0.0125, 0.02, 1], [0.0125, -0.02], [0.0105, -0.024, 1], [0, -0.024]], 10), i % 2 ? 'glow' : 'soft', [-0.058, 0.004, z], [H, 0, 0]); add(turn([[0, 0.006], [0.0132, 0.006], [0.0138, 0.004, 1], [0.0138, -0.006], [0, -0.006]], 10), 'brass', [-0.058, -0.022, z], [H, 0, 0]); }
      add(box(0.01, 0.014, 0.14, 0.003), 'black', [-0.049, -0.006, 0.007]);
      // 개머리판
      add(slab([[0.155, 0.03], [0.32, 0.018], [0.328, -0.088], [0.3, -0.092], [0.2, -0.04], [0.155, -0.026]], 0.048, 0.0068), 'dark'); add(slab([[0.32, 0.022], [0.342, 0.016], [0.348, -0.088], [0.326, -0.096]], 0.05, 0.005), 'rubber'); add(slab([[0.19, 0.03], [0.3, 0.024], [0.3, 0.036], [0.2, 0.043]], 0.038, 0.0037), 'paint');
      // 굵은 총열 두세 개와 그 아래 펌프
      for (const x of [-0.0245, 0.0245]) { barrel(x, 0.022, -0.17, -0.52, 0.0225, 0.0165, 'gun', 16); collar(x, 0.022, -0.5, 0.0265, 0.034, 'dark', null, 16); add(turn([[0.0168, 0], [0, 0]], 14), 'hole', [x, 0.022, -0.492], [0, Math.PI, 0]); }
      if (tier >= 2) { barrel(0, -0.018, -0.17, -0.5, 0.021, 0.015, 'gun', 16); collar(0, -0.018, -0.484, 0.025, 0.028, 'dark', null, 16); add(turn([[0.0155, 0], [0, 0]], 14), 'hole', [0, -0.018, -0.474], [0, Math.PI, 0]); } else barrel(0, -0.016, -0.17, -0.44, 0.0145, 0.004, 'steel', 12);
      add(box(0.09, 0.018, 0.024, 0.005), 'dark', [0, 0.02, -0.41]); add(slab([[-0.18, 0.046], [-0.36, 0.044], [-0.375, 0.05], [-0.36, 0.057], [-0.18, 0.062]], 0.04, 0.0025), 'paint'); for (let i = 0; i < 7; i++) add(box(0.026, 0.004, 0.01, 0.001), 'hole', [0, 0.06, -0.2 - i * 0.022]);
      add(slab([[-0.21, -0.018], [-0.355, -0.018], [-0.365, -0.04], [-0.34, -0.056], [-0.225, -0.056], [-0.2, -0.04]], 0.076, 0.0081), 'rubber', null, null, null, 'bolt'); for (let i = 0; i < 6; i++) pair(box(0.005, 0.03, 0.009, 0.002), 'dark', 0.038, -0.036, -0.23 - i * 0.021, null, 'bolt'); pair(box(0.004, 0.003, 0.12, 0.001), 'glow', 0.0375, -0.02, -0.28, null, 'bolt');
      add(box(0.006, 0.014, 0.012, 0.002), 'steel', [0, 0.056, -0.5]); add(box(0.003, 0.003, 0.003, 0), 'red', [0, 0.064, -0.494]); pair(box(0.006, 0.013, 0.014, 0.002), 'steel', 0.0085, 0.061, 0.06); rail(0.12, -0.13, 0.055, 0.022);
      add(box(0.004, 0.022, 0.07, 0.001), 'hole', [0.04, 0.03, -0.05]); add(box(0.034, 0.006, 0.05, 0.002), 'black', [0, 0.05, 0.145], [0.45, 0, 0]); add(box(0.009, 0.002, 0.038, 0), 'glow', [0, 0.0535, 0.1435], [0.45, 0, 0], null, 'gauge');
      // 장전할 때 손에 쥐는 탄 (평소에는 숨는다)
      add(turn([[0, 0.02], [0.0115, 0.02], [0.0125, 0.018, 1], [0.0125, -0.02], [0.0105, -0.024, 1], [0, -0.024]], 10), 'glow', [0, 0, 0], null, null, 'mag'); add(turn([[0, 0.028], [0.0135, 0.028], [0.0138, 0.024, 1], [0.0138, 0.016], [0, 0.016]], 10), 'brass', [0, 0, 0], null, null, 'mag');
      grip(0.115, -0.048);
      if (tier >= 3) { pair(slab([[-0.19, 0.03], [-0.42, 0.034], [-0.46, 0.02], [-0.42, 0.008], [-0.19, 0.006]], 0.005, 0.002), 'plate', 0.051, 0, 0); pair(box(0.004, 0.004, 0.2, 0.001), 'glow', 0.0545, 0.02, -0.3); }
    },
    rail({ add, pair, bolts, vents, collar, grip, rail, tier }) {
      add(slab([[0.17, -0.016], [0.175, 0.028], [0.12, 0.052], [-0.06, 0.056], [-0.17, 0.05], [-0.2, 0.03], [-0.2, -0.026], [-0.12, -0.03]], 0.068, 0.0056), 'paint');
      add(slab([[0.15, -0.012], [0.145, -0.044], [0.05, -0.05], [-0.03, -0.044], [-0.06, -0.014]], 0.054, 0.0031), 'dark');
      // 옆면 축전지: 유리관 안에서 빛이 고인다
      pair(slab([[0.095, 0.006], [0.08, 0.034], [-0.13, 0.036], [-0.15, 0.022], [-0.13, 0.002]], 0.008, 0.0028), 'plate', 0.0355, 0, 0); for (let i = 0; i < 4; i++) { pair(turn([[0, 0.014], [0.0075, 0.014], [0.0085, 0.012, 1], [0.0085, -0.012], [0.0075, -0.014, 1], [0, -0.014]], 10), 'glow', 0.0405, 0.02, 0.052 - i * 0.043); pair(turn([[0.0095, 0.003], [0.0105, 0.001, 1], [0.0105, -0.001], [0.0095, -0.003, 1]], 10), 'steel', 0.0405, 0.02, 0.0725 - i * 0.043); }
      bolts(0.0402, [[0.084, 0.012], [-0.137, 0.014]], 0.0042);
      // 가속 레일 두 줄: 사이로 푸른 전류가 흐른다
      pair(slab([[-0.17, 0.034], [-0.6, 0.026], [-0.625, 0.014], [-0.6, -0.002], [-0.17, -0.012]], 0.014, 0.0045), 'steel', 0.026, 0, 0); pair(slab([[-0.2, 0.024], [-0.56, 0.018], [-0.56, 0.008], [-0.2, 0.0]], 0.004, 0.0015), 'dark', 0.0345, 0, 0); pair(box(0.003, 0.004, 0.33, 0.001), 'soft', 0.0368, 0.012, -0.38);
      add(box(0.018, 0.01, 0.4, 0.003), 'glow', [0, 0.012, -0.39]); add(box(0.034, 0.005, 0.4, 0.001), 'hole', [0, 0.0045, -0.39]);
      const n = 3 + tier; for (let i = 0; i < n; i++) { const z = -0.235 - i * (0.32 / (n - 1)); for (const y of [0.041, -0.018]) add(box(0.072, 0.012, 0.02, 0.003), 'dark', [0, y, z]); pair(slab([[0.01, 0.044], [0.01, -0.02], [-0.01, -0.02], [-0.01, 0.044]], 0.009, 0.0025), 'paint', 0.0395, 0, z); pair(box(0.004, 0.028, 0.004, 0.001), 'glow', 0.0438, 0.012, z); }
      if (tier >= 3) for (let i = 0; i < 3; i++) add(ring(0.054, 0.0028, 24, 5), 'glow', [0, 0.012, -0.27 - i * 0.12], null, null, 'spin');
      // 조준경
      add(turn([[0.0225, 0.036], [0.0265, 0.034, 1], [0.0265, 0.018], [0.0245, 0.012], [0.0245, -0.03], [0.0275, -0.038], [0.0275, -0.058], [0.0235, -0.06, 1], [0.0225, 0.036]], 20), 'black', [0, 0.096, 0.01]); for (let i = 0; i < 4; i++) { const a = i * H, c = Math.cos(a), q = Math.sin(a); add(box(c ? 0.0085 : 0.0014, c ? 0.0014 : 0.0085, 0.001, 0), 'glow', [c * 0.0165, 0.096 + q * 0.0165, -0.03]); } add(box(0.0022, 0.0022, 0.001, 0), 'red', [0, 0.096, -0.03]); add(ring(0.0268, 0.0016, 22, 5), 'glow', [0, 0.096, -0.0495]); add(box(0.014, 0.016, 0.018, 0.003), 'dark', [0, 0.066, 0.02]); add(box(0.014, 0.016, 0.018, 0.003), 'dark', [0, 0.066, -0.03]); add(turn([[0.0075, 0.006], [0.0085, 0.004, 1], [0.0085, -0.008], [0, -0.008]], 10), 'steel', [0.029, 0.096, 0.004], [0, -H, 0]); rail(0.11, -0.16, 0.054, 0.024);
      add(slab([[0.165, 0.026], [0.31, 0.028], [0.336, 0.014], [0.336, -0.074], [0.31, -0.082], [0.27, -0.06], [0.255, -0.022], [0.165, -0.012]], 0.04, 0.005), 'paint'); add(slab([[0.332, 0.018], [0.35, 0.012], [0.352, -0.072], [0.332, -0.082]], 0.042, 0.0043), 'rubber'); add(slab([[0.2, 0.026], [0.3, 0.028], [0.295, 0.044], [0.21, 0.044]], 0.032, 0.0037), 'rubber');
      // 뒤쪽에 꽂는 전지: 장전할 때 빠졌다가 들어간다
      const mag = (g, s, at, rot) => add(g, s, at, rot, null, 'mag'); mag(box(0.046, 0.062, 0.07, 0.007), 'gun', [0, -0.062, -0.095]); mag(box(0.05, 0.012, 0.076, 0.004), 'rubber', [0, -0.096, -0.095]); for (const k of [-1, 1]) for (let i = 0; i < 3; i++) mag(box(0.003, 0.03, 0.011, 0.001), 'glow', [k * 0.0238, -0.062, -0.076 - i * 0.019]);
      add(box(0.014, 0.01, 0.034, 0.003), 'steel', [-0.038, 0.046, -0.1], null, null, 'bolt'); add(box(0.03, 0.006, 0.05, 0.002), 'black', [0, 0.046, 0.15], [0.4, 0, 0]); add(box(0.009, 0.002, 0.038, 0), 'glow', [0, 0.0495, 0.1485], [0.4, 0, 0], null, 'gauge');
      grip(0.105, -0.04);
    },
    rocket({ add, pair, bolts, vents, collar, grip, tier }) {
      // 어깨에 얹는 굵은 발사관
      add(turn([[0.05, 0.27], [0.062, 0.27], [0.066, 0.262, 1], [0.066, 0.2], [0.058, 0.18], [0.058, -0.36], [0.07, -0.385], [0.072, -0.43], [0.068, -0.438, 1], [0.052, -0.438], [0.05, -0.41], [0.05, -0.1], [0, -0.1]], 20), 'paint', [0, 0.03, 0]);
      add(turn([[0.05, 0], [0.03, -0.02], [0, -0.02]], 18), 'hole', [0, 0.03, 0.269], [0, 0, 0]);
      for (const [z, l, s] of [[-0.3, 0.03, 'dark'], [-0.12, 0.02, 'gun'], [0.1, 0.034, 'dark'], [0.17, 0.012, 'gun']]) collar(0, 0.03, z, 0.0635, l, s, null, 20);
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.52; add(box(0.012, 0.02, 0.05, 0.003), 'plate', [Math.cos(a) * 0.066, 0.03 + Math.sin(a) * 0.066, -0.408], [0, 0, a - H]); }
      add(ring(0.0555, 0.004, 28, 6), 'glow', [0, 0.03, -0.434]); add(ring(0.056, 0.0035, 24, 6), 'soft', [0, 0.03, 0.268]);
      add(turn([[0, -0.4], [0.012, -0.392], [0.03, -0.35], [0.038, -0.3], [0.038, -0.2], [0, -0.2]].reverse(), 14), { c: '#c8452e', m: 0.3, r: 0.4, w: 0.4 }, [0, 0.03, 0], null, null, 'mag'); add(ring(0.0385, 0.004, 18, 5), 'steel', [0, 0.03, -0.3], null, null, 'mag'); add(turn([[0, -0.012], [0.006, -0.008], [0.009, 0]].reverse(), 10), 'glow', [0, 0.03, -0.392], null, null, 'mag');
      pair(slab([[0.13, 0.016], [0.1, 0.05], [-0.06, 0.054], [-0.1, 0.03], [-0.07, 0.0], [0.09, -0.004]], 0.012, 0.004), 'plate', 0.0595, 0.004, 0); bolts(0.066, [[0.1, 0.022], [-0.07, 0.032]], 0.0055); vents(0.0665, 0.034, 0.05, 4, 0.022, 0.024, 0.4);
      add(slab([[0.16, -0.028], [0.12, -0.048], [-0.12, -0.048], [-0.16, -0.026]], 0.052, 0.0043), 'dark'); add(slab([[-0.17, -0.026], [-0.29, -0.024], [-0.29, -0.044], [-0.26, -0.054], [-0.19, -0.054]], 0.046, 0.005), 'rubber');
      // 접이식 조준 화면
      add(box(0.014, 0.05, 0.02, 0.003), 'dark', [-0.05, 0.098, 0.0], [0, 0, 0.35]); for (const k of [-1, 1]) { add(box(0.006, 0.062, 0.012, 0.0022), 'black', [-0.062 + k * 0.034, 0.13, 0]); add(box(0.066, 0.006, 0.012, 0.0022), 'black', [-0.062, 0.13 + k * 0.028, 0]); add(box(0.011, 0.0014, 0.001, 0), 'glow', [-0.062 + k * 0.017, 0.13, 0]); add(box(0.0014, 0.0085, 0.001, 0), 'glow', [-0.062, 0.13 + k * 0.014, 0]); add(box(0.0014, 0.012, 0.001, 0), 'soft', [-0.062 + k * 0.026, 0.13, 0]); } add(box(0.0024, 0.0024, 0.001, 0), 'red', [-0.062, 0.13, 0]);
      add(slab([[0.27, 0.0], [0.28, -0.06], [0.24, -0.075], [0.2, -0.05], [0.17, -0.03]], 0.044, 0.0056), 'rubber'); add(box(0.012, 0.006, 0.07, 0.002), 'black', [-0.028, 0.0905, 0.14], [0, 0, 0.45]); add(box(0.006, 0.002, 0.06, 0), 'glow', [-0.0295, 0.0943, 0.14], [0, 0, 0.45], null, 'gauge');
      add(tube([[0.05, -0.02, 0.06], [0.08, 0.0, 0.0], [0.08, 0.02, -0.09], [0.058, 0.03, -0.14]], [0.006, 0.006, 0.006, 0.006], 7, 12), 'rubber'); add(tube([[-0.045, -0.02, 0.08], [-0.078, -0.01, 0.03], [-0.074, -0.004, -0.06], [-0.05, -0.006, -0.12]], [0.005, 0.005, 0.005, 0.005], 7, 12), 'brass');
      add(box(0.012, 0.012, 0.03, 0.003), 'steel', [-0.066, 0.05, -0.16], null, null, 'bolt'); grip(0.1, -0.04);
      if (tier >= 2) pair(slab([[-0.14, 0.03], [-0.34, 0.044], [-0.36, 0.03], [-0.34, 0.012]], 0.01, 0.003), 'plate', 0.066, 0.0, 0);
      if (tier >= 3) for (const z of [-0.2, -0.245]) add(ring(0.071, 0.0035, 26, 5), 'glow', [0, 0.03, z], null, null, 'spin');
    },
    arc({ add, pair, bolts, vents, collar, grip, tier }) {
      add(slab([[0.165, -0.02], [0.17, 0.026], [0.13, 0.05], [0.02, 0.056], [-0.1, 0.046], [-0.16, 0.02], [-0.15, -0.028]], 0.076, 0.0074), 'paint'); add(slab([[0.15, -0.014], [0.14, -0.046], [-0.06, -0.05], [-0.1, -0.02]], 0.058, 0.0037), 'dark');
      pair(slab([[0.12, 0.0], [0.1, 0.032], [-0.02, 0.036], [-0.05, 0.014], [-0.02, -0.01]], 0.009, 0.003), 'plate', 0.0395, 0, 0); bolts(0.0445, [[0.1, 0.01], [-0.026, 0.016]], 0.005); vents(0.0445, 0.014, 0.07, 4, 0.0165, 0.02, 0.3);
      // 가운데 전극과 감긴 코일
      add(turn([[0.016, -0.12], [0.016, -0.46], [0.01, -0.475], [0, -0.475]], 14), 'soft', [0, 0.014, 0]); const n = 6 + tier; for (let i = 0; i < n; i++) add(ring(0.031 - i * 0.0008, 0.0056, 20, 7), i % 2 ? 'brass' : { c: '#c4703a', m: 1, r: 0.25, w: 0 }, [0, 0.014, -0.165 - i * 0.0245]);
      collar(0, 0.014, -0.14, 0.04, 0.026, 'gun'); collar(0, 0.014, -0.165 - n * 0.0245, 0.037, 0.02, 'gun');
      // 좌우로 갈라진 방전 갈래
      for (const k of [-1, 1]) { add(tube([[k * 0.034, 0.02, -0.13], [k * 0.056, 0.036, -0.24], [k * 0.056, 0.04, -0.42], [k * 0.03, 0.028, -0.565]], [0.011, 0.0105, 0.009, 0.004], 9, 16), 'steel'); add(blob(0.013, 0.013, 0.013, 10, 8), 'glow', [k * 0.029, 0.027, -0.568]); for (const z of [-0.24, -0.33, -0.42]) add(ring(0.0125, 0.0035, 12, 5), 'dark', [k * (z < -0.4 ? 0.0555 : 0.057), z < -0.4 ? 0.0395 : 0.038, z]); }
      add(tube([[0, -0.016, -0.13], [0, -0.04, -0.26], [0, -0.034, -0.42], [0, -0.004, -0.545]], [0.012, 0.0115, 0.009, 0.004], 9, 14), 'steel'); add(blob(0.012, 0.012, 0.012, 10, 8), 'glow', [0, -0.003, -0.55]);
      add(slab([[-0.13, -0.034], [-0.3, -0.048], [-0.3, -0.066], [-0.14, -0.06]], 0.046, 0.005), 'rubber');
      // 위에 얹은 전하통: 장전할 때 바꿔 끼운다
      const mag = (g, s, at, rot) => add(g, s, at, rot, null, 'mag'); mag(turn([[0, 0.052], [0.022, 0.052], [0.026, 0.048, 1], [0.026, 0.036], [0.0225, 0.034], [0.0225, -0.034], [0.026, -0.036], [0.026, -0.048], [0.022, -0.052, 1], [0, -0.052]], 16), 'gun', [0, 0.075, 0.03]); mag(turn([[0.0235, 0.032], [0.0235, -0.032]], 16), 'glow', [0, 0.075, 0.03]); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; mag(box(0.004, 0.004, 0.068, 0.001), 'steel', [Math.cos(a) * 0.0245, 0.075 + Math.sin(a) * 0.0245, 0.03]); } mag(box(0.02, 0.012, 0.012, 0.003), 'dark', [0, 0.075, 0.086]);
      add(box(0.05, 0.014, 0.034, 0.004), 'dark', [0, 0.054, 0.066]); add(box(0.05, 0.014, 0.034, 0.004), 'dark', [0, 0.052, -0.006]); pair(tube([[0.026, 0.05, 0.1], [0.05, 0.036, 0.09], [0.052, 0.02, 0.04]], [0.0045, 0.0045, 0.0045], 6, 8), 'rubber', 0, 0, 0);
      add(slab([[0.16, 0.022], [0.3, 0.018], [0.326, 0.004], [0.326, -0.078], [0.3, -0.084], [0.24, -0.036], [0.16, -0.018]], 0.046, 0.0056), 'dark'); add(slab([[0.322, 0.008], [0.34, 0.002], [0.342, -0.076], [0.322, -0.086]], 0.048, 0.0043), 'rubber');
      add(box(0.012, 0.01, 0.03, 0.003), 'steel', [-0.043, 0.044, -0.06], null, null, 'bolt'); add(box(0.03, 0.006, 0.04, 0.002), 'black', [0, 0.043, 0.152], [0.45, 0, 0]); add(box(0.009, 0.002, 0.03, 0), 'glow', [0, 0.0465, 0.1505], [0.45, 0, 0], null, 'gauge'); grip(0.108, -0.042);
      if (tier >= 3) for (const z of [-0.47, -0.505]) add(ring(0.05, 0.0026, 24, 5), 'glow', [0, 0.02, z], null, null, 'spin');
    },
    anchor({ add, pair, bolts, vents, collar, grip, rail, tier }) {
      add(slab([[0.165, -0.02], [0.17, 0.026], [0.13, 0.05], [-0.1, 0.054], [-0.17, 0.036], [-0.18, -0.01], [-0.14, -0.034]], 0.074, 0.0068), 'paint'); add(slab([[0.15, -0.014], [0.14, -0.046], [-0.05, -0.052], [-0.1, -0.024]], 0.056, 0.0037), 'dark');
      pair(slab([[0.115, -0.002], [0.1, 0.034], [-0.08, 0.038], [-0.12, 0.012], [-0.08, -0.012]], 0.009, 0.003), 'plate', 0.0385, 0, 0); bolts(0.0435, [[0.092, 0.012], [-0.088, 0.014]], 0.005); pair(turn([[0.018, 0.003], [0.02, 0.001, 1], [0.02, -0.003], [0.016, -0.003], [0.014, 0.0], [0, 0.0]], 16), 'steel', 0.045, 0.013, 0.004, [0, H, 0]); pair(turn([[0.0135, 0.0], [0, 0.0]], 14), 'glow', 0.0455, 0.013, 0.004, [0, H, 0]);
      // 굵은 목과 압축 고리
      add(turn([[0.034, -0.14], [0.052, -0.17], [0.052, -0.215], [0.044, -0.225], [0.044, -0.255], [0.056, -0.268], [0.056, -0.315], [0.05, -0.325, 1], [0.034, -0.325], [0.024, -0.3], [0, -0.3]], 18), 'gun', [0, 0.012, 0]); for (let i = 0; i < 2 + tier; i++) add(ring(0.046, 0.0034, 24, 5), 'glow', [0, 0.012, -0.226 - i * 0.0095]); collar(0, 0.012, -0.292, 0.0605, 0.024, 'paint', null, 8);
      add(turn([[0.026, 0], [0, 0]], 14), 'soft', [0, 0.012, -0.302], [0, Math.PI, 0]);
      // 검은 구슬: 고리가 돌며 붙든다
      add(blob(0.034, 0.034, 0.034, 16, 12), { c: '#0a0414', m: 0.6, r: 0.12, w: 0 }, [0, 0.012, -0.43], null, null, 'extra'); add(ring(0.045, 0.0022, 26, 5), 'glow', [0, 0, 0], [H, 0, 0], null, 'spin'); add(ring(0.052, 0.0018, 26, 5), 'soft', [0, 0, 0], [H * 0.6, 0.5, 0], null, 'spin');
      for (let i = 0; i < 3; i++) { const a = -H + i * TAU / 3, c = Math.cos(a), s = Math.sin(a), at = (r, z) => [c * r, 0.012 + s * r, z]; add(tube([at(0.05, -0.27), at(0.082, -0.33), at(0.086, -0.42), at(0.058, -0.52), at(0.03, -0.555)], [0.0135, 0.013, 0.0115, 0.008, 0.002], 8, 16), 'steel'); add(box(0.022, 0.018, 0.052, 0.005), 'paint', at(0.09, -0.36), [0, 0, a - H]); add(box(0.005, 0.004, 0.04, 0.001), 'glow', at(0.1005, -0.36), [0, 0, a - H]); }
      const mag = (g, s, at, rot) => add(g, s, at, rot, null, 'mag'); mag(turn([[0, 0.04], [0.022, 0.04], [0.026, 0.036, 1], [0.026, -0.036], [0.022, -0.04, 1], [0, -0.04]], 14), 'gun', [0, -0.075, -0.06], [H, 0, 0]); mag(ring(0.0262, 0.0036, 20, 6), 'glow', [0, -0.064, -0.06], [H, 0, 0]); mag(ring(0.0262, 0.0036, 20, 6), 'glow', [0, -0.086, -0.06], [H, 0, 0]);
      add(slab([[-0.13, -0.034], [-0.27, -0.04], [-0.27, -0.06], [-0.14, -0.058]], 0.046, 0.005), 'rubber'); rail(0.12, -0.09, 0.054, 0.024); add(slab([[0.03, 0.064], [0.026, 0.09], [-0.012, 0.09], [-0.02, 0.064]], 0.012, 0.003), 'black'); add(ring(0.015, 0.0032, 18, 5), 'black', [0, 0.104, 0.005]); add(box(0.003, 0.003, 0.001, 0), 'red', [0, 0.104, 0.004]);
      add(slab([[0.16, 0.022], [0.3, 0.02], [0.326, 0.006], [0.326, -0.078], [0.3, -0.084], [0.25, -0.05], [0.235, -0.018], [0.16, -0.016]], 0.046, 0.0056), 'dark'); add(slab([[0.322, 0.01], [0.34, 0.004], [0.342, -0.076], [0.322, -0.086]], 0.048, 0.0043), 'rubber');
      add(box(0.012, 0.01, 0.03, 0.003), 'steel', [-0.042, 0.046, -0.09], null, null, 'bolt'); add(box(0.03, 0.006, 0.04, 0.002), 'black', [0, 0.043, 0.152], [0.45, 0, 0]); add(box(0.009, 0.002, 0.03, 0), 'glow', [0, 0.0465, 0.1505], [0.45, 0, 0], null, 'gauge'); grip(0.108, -0.042);
    },
  };

  /* 무기별 자세: hip 평소 위치, sight 조준선 높이, tip 총구, lh 왼손 위치, pivot 움직이는 부품의 중심 */
  const POSE = {
    rifle: { hip: [0.165, -0.165, -0.4], sight: 0.097, tip: [0, 0.012, -0.57], lh: [0, -0.028, -0.32], wide: 0.027 },
    shotgun: { hip: [0.17, -0.17, -0.4], sight: 0.08, tip: [0, 0.02, -0.54], lh: [0, -0.052, -0.285], wide: 0.04 },
    rail: { hip: [0.165, -0.175, -0.38], sight: 0.096, tip: [0, 0.012, -0.64], lh: [0, -0.032, -0.25], wide: 0.036 },
    rocket: { hip: [0.18, -0.15, -0.36], sight: 0.13, sx: -0.062, tip: [0, 0.03, -0.46], lh: [0, -0.05, -0.225], wide: 0.026 },
    arc: { hip: [0.17, -0.17, -0.39], sight: 0.118, tip: [0, 0.014, -0.58], lh: [0, -0.06, -0.21], wide: 0.027 },
    anchor: { hip: [0.17, -0.17, -0.39], sight: 0.104, tip: [0, 0.012, -0.5], lh: [0, -0.052, -0.2], wide: 0.027 },
  };

  /* 쏠 때의 움직임. z 뒤로, up 위로, roll 기울기, yaw 옆으로 밀리는 빠르기, k·c 되돌리는 힘과 멈추는 힘, kr·cr 기울기의 것, alt 좌우를 번갈아, climb 연사하면 차츰 들리는 정도, hold 밀린 채 버티는 [거리, 초]
     jolt: 장전 중에 손이 닿는 순간 [진행, 뒤로, 위로, 기울기] */
  const KICK = {
    rifle: { z: 0.95, up: 0.7, roll: 0.75, yaw: 0.007, k: 360, c: 27, kr: 260, cr: 20, alt: true, climb: 0.035, jolt: [[0.6, 0, 0.9, 0.3], [0.875, 0.7, -0.5, 0.8]] },
    shotgun: { z: 2.5, up: 4.7, roll: 1.8, yaw: 0.016, k: 150, c: 14.5, kr: 130, cr: 13, jolt: [[0.125, 0, 0.45, 0.2], [0.375, 0, 0.45, 0.2], [0.625, 0, 0.45, 0.2], [0.925, -0.6, -0.9, 0.7]] },
    rail: { z: 3.1, up: 1.9, roll: 0.6, yaw: 0, k: 130, c: 18, kr: 180, cr: 18, hold: [0.075, 0.6], jolt: [[0.6, 0, 1, 0.2], [0.875, 1.1, -0.6, 0.5]] },
    rocket: { z: 1.9, up: 4.3, roll: 2.2, yaw: 0.02, k: 92, c: 8, kr: 80, cr: 7, jolt: [[0.67, 0.9, 0.3, 0.3], [0.925, 0.7, -0.8, 0.6]] },
    arc: { z: 0.55, up: 0.55, roll: 3.4, yaw: 0.012, k: 520, c: 17, kr: 900, cr: 15, alt: true, jolt: [[0.6, 0, 0.5, -0.9], [0.875, 0.7, -0.4, 0.6]] },
    anchor: { z: -1.8, up: -1.3, roll: 1.5, yaw: 0, k: 105, c: 7.5, kr: 110, cr: 9, jolt: [[0.6, 0, 0.9, 0.3], [0.875, 0.9, -0.6, 0.6]] },
  };

  const ease = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
  // 구간 a~b 에서 올라가 c~d 에서 내려오는 값
  const bump = (x, a, b, c, d) => ease((x - a) / (b - a)) * (1 - ease((x - c) / (d - c)));

  const OWN = TIERS.map((t) => t && { paint: t.paint, plate: t.plate }); // 단계마다의 본래 외장 색
  function create(scene) {
    const cache = new Map(), mat = K.material({ skin: true, scale: 7, bump: 0.0006, env: 1.1 });
    let cur = null, old = null, oldT = 0, base = '', trash = [];
    const rest = { draw: 1, walk: 0, aim: 0, run: 0, z: 0, vz: 0, pitch: 0, vp: 0, roll: 0, vr: 0, yaw: 0, swayX: 0, swayY: 0, bolt: 0, total: 1, last: 0, heat: 0, land: 0, air: false, pump: 0, idle: 0, px: 0, py: 0, py0: 0, amp: 0, side: 1, hold: 0, climb: 0, r0: 0 }, st = { ...rest };
    const rigOf = (id, tier, g) => { const pose = POSE[id], r = K.rig(g, BONES.map((n) => [n, n === 'body' ? null : 'body', n === 'lh' ? pose.lh : null]), mat); r.id = id; r.tier = tier; r.pose = pose; r.root = new T.Group(); r.root.add(r.mesh); r.mesh.frustumCulled = false; return r; };
    // 총 하나의 모양. 저화질은 1.5 mm 보다 작은 모서리와 나사를 뺀 간단한 모양이다
    const nameOf = (id, tier) => id + tier + (K.high ? '' : '-');
    function shape(id, tier) {
      const key = nameOf(id, tier); if (cache.has(key)) return cache.get(key);
      if (job && job.key === key) { while (!job.it.next().done); job = null; return cache.get(key); }
      const it = making(id, tier, key); while (!it.next().done); return cache.get(key);
    }
    // 모양 하나를 여러 번에 나누어 만든다
    let job = null, coat = null;
    function* making(id, tier, key) {
      const p = parts(id, tier); leftHand((g, s, at, rot, scl, b) => p.push([g, surfaces(tier)[s], at, rot, scl, BONES.indexOf(b)]), POSE[id].wide);
      const r = rigOf(id, tier, yield* K.building(p, 3, key.endsWith('-') ? 0.0025 : 0.0006)); yield; cache.set(key, yield* strip(r));
    }
    /* 총은 늘 같은 쪽에서 본다. 평소·달리기·조준·사격·장전·바꿔 들기 동작을 돌려 보며 부품마다 눈의 자리와 화면의 옆면을 모으고, 한 번도 보이지 않는 삼각형을 뺀다 */
    const seen = {}; // 총마다 한 번만 모은다. 단계가 올라도 동작은 같다
    function* look(r) {
      let keep = null; const hold = () => { keep = [cur, old, oldT, { ...st }]; cur = r; old = null; }, back = () => { [cur, old, oldT] = keep; Object.assign(st, keep[3]); }, m = new T.Matrix4(), v = new T.Vector3(), views = BONES.map(() => []), k = Math.tan(55 * Math.PI / 360) * 1.06, side = k * 2.4, l = [[1, 0, side], [-1, 0, side], [0, 1, k], [0, -1, k], [0, 0, 1]].map((q) => { const n = Math.hypot(...q); return q.map((x) => x / n); });
      const note = () => { r.root.updateMatrixWorld(true); BONES.forEach((n, i) => {
        const e = r.bones[n].matrixWorld.elements; if (Math.hypot(e[0], e[1], e[2]) < 0.01) return; // 숨긴 부품
        m.copy(r.bones[n].matrixWorld).invert(); v.set(0, 0, 0).applyMatrix4(m); const list = views[i], o = [v.x, v.y, v.z, e[2], e[6], e[10]]; if (list.some((q) => Math.abs(q[0] - o[0]) + Math.abs(q[1] - o[1]) + Math.abs(q[2] - o[2]) < 0.03 && Math.abs(q[3] - o[3]) + Math.abs(q[4] - o[4]) + Math.abs(q[5] - o[5]) < 0.05)) return;
        for (const [x, y, z] of l) o.push(x * e[0] + y * e[1] + z * e[2], x * e[4] + y * e[5] + z * e[6], x * e[8] + y * e[9] + z * e[10], x * e[12] + y * e[13] + z * e[14]); list.push(o); }); };
      const run = (o, n, more) => { Object.assign(st, rest, { draw: 0, amp: 0 }, more); for (let i = 0; i < n; i++) { const s = Object.assign({ dt: 0.05, time: 0, moving: false, sprint: false, aim: false, reloadT: 0, ammo: 1, side: 0, yaw: 0, pitch: 0, y: 0, narrow: false, dead: false, firing: false }, typeof o === 'function' ? o(i) : o); if (s.shoot) api.fire(r.id); api.update(s); note(); } };
      const part = function* (f) { hold(); try { f(); } finally { back(); } yield; }; // 틈을 줄 때마다 지금 들고 있는 총으로 되돌린다
      yield* part(() => { run({}, 2); run({}, 8, { draw: 1 }); }); for (const narrow of [false, true]) for (const q of [-1, 1]) yield* part(() => run({ moving: true, side: q, narrow }, 14, { swayX: q, swayY: q })); yield* part(() => run({ moving: true, sprint: true }, 16)); yield* part(() => run((i) => ({ aim: true, moving: i > 8 }), 18)); yield* part(() => run((i) => ({ shoot: i % 4 === 0 }), 16)); yield* part(() => run((i) => ({ aim: true, shoot: i % 4 === 0 }), 16)); for (const narrow of [false, true]) yield* part(() => run((i) => ({ reloadT: Math.max(0, 2 - i * 0.05), narrow }), 44, { swayX: narrow ? 1 : -1 }));
      yield* part(() => { run({}, 1); for (let i = 0; i < 4; i++) { r.root.position.y -= 0.09; r.root.rotation.x -= 0.17; note(); } }); // 바꿔 들 때 내려가는 모습
      return views;
    }
    function* strip(r) {
      const views = seen[r.id] = seen[r.id] || (yield* look(r));
      const bone = r.mesh.geometry.attributes.skinIndex.array, out = yield* K.trimming(r.mesh.geometry, (ax, ay, az, bx, by, bz, cx, cy, cz, at) => {
        const ux = bx - ax, uy = by - ay, uz = bz - az, wx = cx - ax, wy = cy - ay, wz = cz - az; let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        for (const o of views[bone[at * 4]]) {
          const x = o[0] - ax, y = o[1] - ay, z = o[2] - az; if (nx * x + ny * y + nz * z < -0.06 * Math.hypot(x, y, z)) continue; let cut = false; // 3도쯤 여유를 둔다
          for (let i = 6; i < 26 && !cut; i += 4) { const a = o[i], b = o[i + 1], c = o[i + 2], d = o[i + 3]; cut = a * ax + b * ay + c * az + d > 0.01 && a * bx + b * by + c * bz + d > 0.01 && a * cx + b * cy + c * cz + d > 0.01; } if (!cut) return true;
        } return false;
      }); r.mesh.skeleton.dispose(); yield; return front(out);
    }
    // 넓은 삼각형을 앞으로 모아, 가릴 자리를 찍을 때는 그 앞부분만 쓴다. 넓이의 대부분을 몇 분의 1 의 삼각형으로 덮는다
    function front(g) {
      const P = g.attributes.position.array, I = g.index.array, n = I.length / 3, size = new Float32Array(n); let all = 0;
      for (let k = 0; k < n; k++) { const a = I[k * 3] * 3, b = I[k * 3 + 1] * 3, c = I[k * 3 + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2]; all += size[k] = Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx); }
      const line = size.slice().sort(); let k = n, sum = 0; while (k > 0 && sum < all * 0.8) sum += line[--k]; const least = line[k], first = [], rest = []; for (let i = 0; i < n; i++) (size[i] >= least ? first : rest).push(I[i * 3], I[i * 3 + 1], I[i * 3 + 2]);
      I.set(first); I.set(rest, first.length); const h = g.userData.hole = new T.BufferGeometry(); h.setIndex(g.index); h.setAttribute('position', g.attributes.position); for (const s of ['skinIndex', 'skinWeight']) if (g.attributes[s]) h.setAttribute(s, g.attributes[s]); h.setDrawRange(0, first.length); return g;
    }
    /* 총이 가릴 자리를 다른 물체보다 먼저 깊이로만 찍는다. 화면의 5분의 1쯤 되는 총 뒤를 바닥 셰이더가 칠하지 않게 된다. 총과 똑같은 식으로 자리를 셈해야 가장자리에 빈 점이 생기지 않는다 */
    const gp = { value: new T.Matrix4() }, gv = { value: new T.Matrix4() }, hole = new T.SkinnedMesh(K.stub(), new T.ShaderMaterial({ skinning: true, colorWrite: false, uniforms: { gp, gv }, fragmentShader: 'void main(){ gl_FragColor = vec4(0.0); }',
      vertexShader: '#include <common>\n#include <skinning_pars_vertex>\nuniform mat4 gp; uniform mat4 gv; void main(){ vec4 q = vec4(position, 1.0);\n#ifdef USE_SKINNING\n q = bindMatrixInverse * (getBoneMatrix(skinIndex.x) * q);\n#endif\n gl_Position = gp * (gv * modelMatrix * vec4(q.xyz, 1.0)); gl_Position.z = (gl_Position.z + gl_Position.w) * 0.004 - gl_Position.w; }' }));
    hole.bind(new T.Skeleton([new T.Bone()], [new T.Matrix4()]), new T.Matrix4()); hole.frustumCulled = false; hole.matrixAutoUpdate = false; hole.renderOrder = -100; hole.userData.sample = true; // 다른 화질의 셰이더도 함께 준비한다
    const drop = (m) => { if (!m) return; scene.remove(m.root); m.mesh.skeleton.dispose(); };
    const api = {
      hole, // 본 장면에 넣어 두고, 그리기 직전에 cover(총 카메라) 를 부른다
      cover(cam) { hole.visible = !!cur && cur.root.visible; if (!hole.visible) return; /* 총을 그리지 않는 첫 화면이나 쓰러진 동안에는 자리도 비우지 않는다 */ cam.updateMatrixWorld(); cur.root.updateMatrixWorld(true); hole.geometry = cur.mesh.geometry.userData.hole; hole.skeleton = cur.mesh.skeleton; hole.matrix.copy(cur.mesh.matrixWorld); gp.value.copy(cam.projectionMatrix); gv.value.copy(cam.matrixWorldInverse); },
      get root() { return cur && cur.root; }, get pose() { return cur && cur.pose; }, state: st,
      sample() { const m = new T.SkinnedMesh(K.stub(), mat); m.bind(new T.Skeleton([new T.Bone()], [new T.Matrix4()]), new T.Matrix4()); return m; }, // 셰이더를 미리 준비할 때 쓰는 본보기
      // 아직 없는 총 모양을 조금씩 만든다. 할 일이 없으면 false
      prepare(tier) { if (job) { if (job.it.next().done) job = null; return true; } const id = Object.keys(POSE).find((k) => !cache.has(nameOf(k, tier))); if (!id) return false; const key = nameOf(id, tier); job = { key, it: making(id, tier, key) }; return true; },
      // 화질이 바뀌었으면 들고 있는 총도 그 화질의 모양을 조금씩 만들어 슬그머니 바꾼다. 할 일이 없으면 false
      refit() { if (!cur || cur.high === !!K.high) return false; const key = nameOf(cur.id, cur.tier); if (cache.has(key)) { cur.mesh.geometry = cache.get(key); cur.high = !!K.high; return false; } if (!job) job = { key, it: making(cur.id, cur.tier, key) }; if (job.it.next().done) job = null; return true; },
      // 겉모습: 고른 외장 색으로 다시 칠한다. color 가 없으면 단계마다의 본래 색
      dress(o) { const k = o && o.color ? o : null; if (k === coat) return; coat = k; TIERS.forEach((t, i) => { if (t) Object.assign(t, k ? { paint: k.color, plate: k.plate } : OWN[i]); }); job = null; trash.push(...cache.values()); cache.clear(); base = ''; drop(cur); cur = null; },
      has: (id, tier) => !!cur && cur.id === id && cur.tier === tier,
      set(id, tier) {
        drop(old); old = null; for (const g of trash) { g.userData.hole.dispose(); g.dispose(); } trash = []; // 내려가던 총까지 치운 뒤라 이제 지워도 된다
        // 지난 단계와 다른 화질의 모양은 지운다. 진화한 총(4단계)과 지금 단계의 총은 함께 들고 다닌다
        const set = nameOf('', tier); if (tier < 4 && set !== base) { if (base) for (const [k, g] of cache) if (k.endsWith(base)) { trash.push(g); cache.delete(k); } base = set; }
        if (cur && cur.id !== id) { old = cur; oldT = 0.13; } else drop(cur);
        cur = rigOf(id, tier, shape(id, tier)); cur.high = !!K.high; scene.add(cur.root); st.draw = 1; st.bolt = st.pump = st.hold = st.climb = st.r0 = 0; st.last = 0;
        return cur;
      },
      fire(id) {
        if (!cur) return;
        const q = KICK[id], a = 1 - st.aim * 0.55, side = st.side = q.alt ? -st.side : Math.random() < 0.5 ? -1 : 1;
        st.vz += q.z * a; st.vp += q.up * a; st.vr += q.roll * side * (0.7 + Math.random() * 0.5) * a; st.yaw += q.yaw * side * a; st.bolt = 1; st.heat = Math.min(1, st.heat + (id === 'rifle' || id === 'arc' ? 0.09 : 0.5)); if (q.hold) st.hold = 1; if (q.climb) st.climb = Math.min(1, st.climb + 0.13);
        if (id === 'shotgun') st.pump = 1;
      },
      dry() { st.vp -= 0.5; st.vz += 0.25; st.bolt = 0.5; }, // 빈 탄창으로 당겼을 때의 헛손질
      // s: { dt, time, moving, sprint, aim, reloadT, ammo 0~1, side, yaw, pitch, y, narrow, dead }
      update(s) {
        if (!cur) return;
        const dt = s.dt, p = cur.pose, b = cur.bones, to = (v, t, k) => v + (t - v) * Math.min(1, dt * k);
        if (old) { oldT -= dt; old.root.position.y -= dt * 2.6; old.root.rotation.x -= dt * 5; if (oldT <= 0 || dt === 0) { drop(old); old = null; } }
        st.draw = Math.max(0, st.draw - dt * 3.8); st.aim = to(st.aim, s.aim && s.reloadT <= 0 ? 1 : 0, 13); st.run = to(st.run, s.sprint && s.moving && s.reloadT <= 0 && !s.firing ? 1 : 0, 9);
        if (s.moving) st.walk += dt * (s.sprint ? 13.5 : 9.5);
        st.idle += dt;
        // 반동: 되돌아오는 용수철
        const q = KICK[cur.id], steps = Math.max(2, Math.min(10, Math.ceil(dt / 0.011)));
        for (let i = 0, h = dt / steps; i < steps; i++) for (const [x, v, k, c] of [['z', 'vz', q.k, q.c], ['pitch', 'vp', q.k * 0.92, q.c * 0.95], ['roll', 'vr', q.kr, q.cr]]) { st[v] += (-k * st[x] - c * st[v]) * h; st[x] += st[v] * h; }
        st.hold = Math.max(0, st.hold - dt / (q.hold ? q.hold[1] : 0.3)); st.climb = Math.max(0, st.climb - dt * (s.firing ? 0.5 : 4)); const slow = q.hold ? ease(st.hold) * q.hold[0] : 0, climb = (q.climb || 0) * st.climb * (1 - st.aim * 0.7);
        st.yaw = to(st.yaw, 0, 10); st.heat = Math.max(0, st.heat - dt * 0.8); st.bolt = Math.max(0, st.bolt - dt * 11); st.pump = Math.max(0, st.pump - dt * 1.9);
        // 시선보다 살짝 늦게 따라온다
        const dy = Math.max(-0.12, Math.min(0.12, s.yaw - st.px)), dp = Math.max(-0.12, Math.min(0.12, s.pitch - st.py)); st.px = s.yaw; st.py = s.pitch;
        if (dt > 0) { st.swayX = to(st.swayX, Math.max(-1, Math.min(1, dy / dt * 0.16)), 9); st.swayY = to(st.swayY, Math.max(-1, Math.min(1, dp / dt * 0.16)), 9); }
        const vy = s.y - st.py0; st.py0 = s.y; if (s.y > 0.02) st.air = true; else if (st.air) { st.air = false; st.land = 1; } st.land = Math.max(0, st.land - dt * 4);
        // 장전 진행 0~1
        if (s.reloadT > st.last + 1e-4) st.total = Math.max(0.2, s.reloadT); st.last = s.reloadT;
        const r = s.reloadT > 0 ? 1 - s.reloadT / st.total : 0, busy = r > 0 ? bump(r, 0, 0.14, 0.84, 1) : 0;
        for (const [at, z, up, roll] of q.jolt) if (r > 0 && st.r0 < at && r >= at) { st.vz += z; st.vp += up; st.vr += roll; } st.r0 = r;
        const hip = 1 - st.aim, sw = Math.sin(st.walk), cw = Math.cos(st.walk), amp = s.moving ? 1 : 0; st.amp = to(st.amp || 0, amp, 8);
        const n = s.narrow ? 0.62 : 1, bob = st.amp * (0.35 + 0.65 * hip) * (1 + st.run * 1.4);
        const X = p.hip[0] * n * hip - (p.sx || 0) * st.aim + cw * 0.0075 * bob + st.swayX * 0.018 * hip - st.run * 0.03, Y = p.hip[1] * hip - p.sight * st.aim - Math.abs(sw) * 0.0095 * bob + 0.004 * bob + st.swayY * 0.014 * hip - ease(st.draw) * 0.22 - Math.sin(st.land * Math.PI) * 0.022 + Math.max(-0.02, Math.min(0.02, -vy * 0.12)) + Math.sin(st.idle * 1.7) * 0.0016 * hip - st.run * 0.012, Z = p.hip[2] + st.aim * 0.09 + st.z * 0.55 + slow;
        const body = cur.root;
        body.position.set(X - busy * 0.035 * hip, Y + busy * 0.075, Z + busy * 0.02);
        body.rotation.set(st.pitch * 0.5 + climb - ease(st.draw) * 0.75 + st.swayY * 0.05 * hip - st.run * 0.3 + busy * 0.3, 0.075 * hip + st.yaw + st.swayX * 0.07 * hip + st.run * 0.5 + busy * 0.12, st.roll * 0.5 - s.side * 0.035 * hip + st.swayX * 0.05 + cw * 0.012 * bob + st.run * 0.12 - busy * 0.5 + ease(st.draw) * 0.25);
        body.visible = !s.dead;
        // 부품
        const id = cur.id, home = (o) => o.position.copy(o.userData.home);
        for (const k of ['mag', 'bolt', 'lh', 'extra', 'trigger']) { home(b[k]); b[k].rotation.set(0, 0, 0); b[k].scale.setScalar(1); }
        b.trigger.position.set(0, 0, 0); b.gauge.scale.set(1, 1, 1); b.spin.rotation.set(0, 0, 0); b.spin.position.set(0, 0, 0);
        const rate = id === 'anchor' ? 1 : 0;
        // 남은 탄 막대는 앞쪽을 기준으로 줄어든다
        const gz = { rifle: 0.1385, shotgun: 0.1435, rail: 0.1485, rocket: 0.14, arc: 0.1505, anchor: 0.1505 }[id], amt = Math.max(0.02, s.ammo); b.gauge.scale.z = amt; b.gauge.position.z = gz * (1 - amt); b.gauge.position.y = 0;
        if (rate) { b.spin.position.set(0, 0.012, -0.43); b.spin.rotation.set(0, 0, st.idle * 2.2); }
        if (id === 'shotgun') b.mag.scale.setScalar(0.001);
        b.bolt.position.z += st.bolt * (id === 'shotgun' ? 0 : 0.05) + slow * 0.5;
        if (id === 'anchor') { const k = r > 0 ? ease((r - 0.55) / 0.3) : s.ammo > 0 ? 1 - st.pump : 0.01; b.extra.scale.setScalar(Math.max(0.01, k)); b.extra.position.set(0, 0.012 * (1 - k), -0.43 * (1 - k)); }
        // 산탄총 펌프: 쏜 뒤 당겼다가 민다
        if (id === 'shotgun' && st.pump > 0) { const k = bump(1 - st.pump, 0.12, 0.4, 0.5, 0.82) * 0.085; b.bolt.position.z += k; b.lh.position.z += k; body.rotation.x += k * 0.7; body.rotation.z += k * 0.8; }
        if (r > 0) RELOAD[id](r, b, body);
        mat.userData.u.uPower.value = 0.85 + st.heat * 0.9 + Math.sin(st.idle * 3) * 0.06;
      },
      // 총구의 화면 위치를 장면 카메라 앞 거리 d 의 세계 좌표로 바꾼다
      tipWorld(cam, vcam, d, out) {
        const v = out || new T.Vector3(); if (!cur) return v.set(0.2, -0.2, -d).applyQuaternion(cam.quaternion).add(cam.position);
        cur.root.updateMatrixWorld(); v.set(...cur.pose.tip).applyMatrix4(cur.root.matrixWorld);
        const k = Math.tan(cam.fov * Math.PI / 360) / Math.tan(vcam.fov * Math.PI / 360) * d / -v.z; v.set(v.x * k, v.y * k, -d);
        return v.applyQuaternion(cam.quaternion).add(cam.position);
      },
    };
    return api;
  }

  /* 장전 동작: r 0~1. 왼손이 탄창을 빼서 내리고, 새것을 끼우고, 노리쇠를 당긴다 */
  const swapMag = (r, b, dir, grab) => {
    const out = ease((r - 0.12) / 0.16), back = ease((r - 0.42) / 0.2), k = out * (1 - back), seat = bump(r, 0.6, 0.64, 0.64, 0.7) * 0.012;
    b.mag.position.x += dir[0] * k; b.mag.position.y += dir[1] * k + seat; b.mag.position.z += dir[2] * k; b.mag.rotation.x = k * 0.5; b.mag.rotation.z = k * 0.3;
    if (r > 0.3 && r < 0.4) b.mag.scale.setScalar(0.001); // 화면 밖에서 새 탄창으로 바뀐다
    const reach = bump(r, 0.02, 0.12, 0.66, 0.76), h = b.lh.position;
    h.x += (grab[0] - h.x) * reach + dir[0] * k; h.y += (grab[1] - h.y) * reach + dir[1] * k; h.z += (grab[2] - h.z) * reach + dir[2] * k; b.lh.rotation.z = -reach * 0.5; b.lh.rotation.x = reach * 0.35;
    // 노리쇠
    const rack = bump(r, 0.78, 0.84, 0.86, 0.91); b.bolt.position.z += rack * 0.055; const go = bump(r, 0.68, 0.78, 0.92, 1); h.x += (-0.05 - h.x) * go * 0.8; h.y += (0.035 - h.y) * go * 0.8; h.z += (-0.06 - h.z) * go * 0.7 + rack * 0.055; b.lh.rotation.z -= go * 0.9;
  };
  const RELOAD = {
    rifle: (r, b) => swapMag(r, b, [-0.03, -0.26, 0.05], [0, -0.12, -0.06]),
    rail: (r, b) => swapMag(r, b, [-0.05, -0.25, 0.02], [0, -0.1, -0.095]),
    arc: (r, b) => swapMag(r, b, [-0.2, -0.14, -0.05], [-0.04, 0.06, 0.02]),
    anchor: (r, b) => swapMag(r, b, [-0.04, -0.25, 0.02], [0, -0.115, -0.06]),
    // 탄을 한 발씩 세 번 밀어 넣고 펌프를 당긴다
    shotgun(r, b, body) {
      const n = Math.min(2, Math.floor(r / 0.25)), k = r < 0.75 ? (r / 0.25) % 1 : 1, up = bump(k, 0.05, 0.45, 0.6, 0.95), push = ease((k - 0.42) / 0.2);
      if (r < 0.75) { b.mag.scale.setScalar(k < 0.72 ? 1 : 0.001); b.mag.position.set(-0.012 - (1 - up) * 0.05, -0.075 - (1 - up) * 0.16 + push * 0.03, -0.04 + (1 - up) * 0.1 - push * 0.05); b.lh.position.set(-0.012 - (1 - up) * 0.05, -0.095 - (1 - up) * 0.16 + push * 0.02, -0.01 + (1 - up) * 0.1 - push * 0.04); b.lh.rotation.set(0.5, 0, -0.35); body.rotation.x += push * (1 - ease((k - 0.6) / 0.3)) * 0.03; void n; }
      else { const p = bump(r, 0.83, 0.88, 0.9, 0.96) * 0.085, g = ease((r - 0.75) / 0.07); b.bolt.position.z += p; b.lh.position.y -= (1 - g) * 0.18; b.lh.position.z += p + (1 - g) * 0.1; }
    },
    // 새 로켓을 앞에서 밀어 넣는다
    rocket(r, b, body) {
      const away = r < 0.2 ? 0.001 : 1, slide = 1 - ease((r - 0.36) / 0.32), tilt = bump(r, 0.05, 0.25, 0.75, 0.95); b.mag.scale.setScalar(away); b.mag.position.z -= slide * 0.36; b.mag.position.y -= slide * slide * 0.12; b.mag.position.x -= slide * slide * 0.12;
      const g = bump(r, 0.04, 0.2, 0.74, 0.86); b.lh.position.x += (-0.035 - slide * slide * 0.12 - b.lh.position.x) * g; b.lh.position.y += (-0.02 - slide * slide * 0.12 - b.lh.position.y) * g; b.lh.position.z += (-0.33 - slide * 0.36 + 0.02 - b.lh.position.z) * g; body.rotation.x += tilt * 0.12; body.rotation.y -= tilt * 0.25; body.position.z += tilt * 0.06;
      const rack = bump(r, 0.84, 0.89, 0.9, 0.96); b.bolt.position.z += rack * 0.06;
    },
  };
  // 왼손은 총마다 위치가 달라 표면 목록을 따로 만든다
  const surfaces = (tier) => { const C = TIERS[tier]; return { glove: { c: '#30343f', m: 0, r: 0.82, w: 0, shade: 0.55 }, pad: { c: '#181a21', m: 0.1, r: 0.6, w: 0.3 }, sleeve: { c: '#232936', m: 0, r: 0.92, w: 0, shade: 0.5 }, paint: { c: C.paint, m: 0.55, r: 0.4, w: 0.85, shade: 0.35 }, glow: { c: C.glow, g: 1.35, w: 0 }, soft: { c: C.glow, g: 0.6, w: 0 } }; };

  /* 도감에 세우는 총: 손을 빼고 앞뒤가 다 있는 모양을 만들어 본 장면에 크게 띄운다. 도감을 닫으면 모두 지운다 */
  function display(scene) {
    const cache = new Map(); let mat = null, now = null, key = '';
    const drop = () => { if (!now) return; scene.remove(now.root); now.mesh.skeleton.dispose(); now = null; key = ''; };
    return {
      // size: 화면에 보일 길이(m). mask: 아직 쓰지 않은 무기는 그림자만
      show(id, tier, size, mask) {
        const want = [id, tier, TIERS[tier].paint, K.high ? 1 : 0].join(); if (key !== want) {
          drop(); mat = mat || K.material({ skin: true, scale: 7, bump: 0.0006, env: 1.1 }); let g = cache.get(want);
          if (!g) { bare = true; let list; try { list = parts(id, tier); } finally { bare = false; } g = K.build(list, 3, K.high ? 0.0006 : 0.0025); g.computeBoundingBox(); cache.set(want, g); }
          const r = K.rig(g, BONES.map((n) => [n, n === 'body' ? null : 'body', n === 'lh' ? POSE[id].lh : null]), mat, true), b = g.boundingBox; r.root = new T.Group(); r.mesh.frustumCulled = false; r.mesh.position.set(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, -(b.min.z + b.max.z) / 2); r.root.add(r.mesh); r.len = b.max.z - b.min.z; scene.add(r.root); now = r; key = want;
        }
        now.root.scale.setScalar(size / now.len); if (mask) mat.userData.u.uFlash.value.set(0.05, 0.1, 0.24, 2); else mat.userData.u.uFlash.value.set(1, 1, 1, 0);
      },
      place(x, y, z, turn, tip) { if (now) { now.root.position.set(x, y, z); now.root.rotation.set(0, turn, 0); now.root.rotateX(tip || 0); } },
      hide() { drop(); for (const g of cache.values()) g.dispose(); cache.clear(); },
    };
  }

  root.NF_GUNS = { create, display, POSE, KICK, parts };
})(window);
