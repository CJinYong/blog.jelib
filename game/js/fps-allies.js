/* 최전선 — 아군 「첫불대」 (오리지널): 등불을 진 병사, 포탑 세 단계와 터, 등대의 불(코어). 모형과 몸짓과 장면을 모두 여기서 맡는다.
   규칙(fps-sim.js)은 읽기만 한다. 앞 방향 +X, 단위 미터. 같은 종류는 fps-kit.js 가 모아 한 번에 그린다.
   색의 약속: 쪽빛 옷, 백자 장갑, 놋쇠 테, 등에는 따뜻한 등불. 붉은 살과 가시는 적의 것이라 쓰지 않는다 */
(function (root) {
  'use strict';
  const T = root.THREE, K = root.NF_KIT, F = root.NF_FPS, PI = Math.PI, TAU = PI * 2, H = PI / 2, UP = [-H, 0, 0], FWD = [0, H, 0], BORE = [0, -H, 0]; // 판의 옆모습 [앞, 위] 는 FWD 로, 통은 UP(세로)·BORE(앞으로) 로 돌린다
  const { slab, gem, ring, box, tube, blob, plate, turn } = K, clamp = (v) => Math.max(0, Math.min(1, v)), ease = (k) => k * k * (3 - 2 * k), rnd = (a, b) => a + Math.random() * (b - a), mix = (a, b, k) => a + (b - a) * k;
  const bend = (d) => Math.atan2(Math.sin(d), Math.cos(d)); // 각의 차이를 -π~π 로
  const S = (c, m, r, w, o) => Object.assign({ c, m, r, w }, o), glow = (c, g, o) => Object.assign({ c, g: g || 1.4, w: 0 }, o);
  const M = {
    coat: S('#1c2f4f', 0.3, 0.56, 0.18, { shade: 0.35 }),     ivory: S('#86806f', 0.12, 0.42, 0.85, { shade: 0.35 }), blue: S('#1c2f4f', 0.3, 0.56, 0.75, { shade: 0.35 }), cloth: S('#1a2130', 0, 0.92, 0, { shade: 0.45 }), wrap: S('#4a4540', 0, 0.95, 0, { shade: 0.5 }),
    dark: S('#1a1f29', 0.5, 0.5, 0.6, { shade: 0.2 }), hide: S('#33251c', 0, 0.78, 0.25, { shade: 0.35 }), wood: S('#4d2f1c', 0, 0.6, 0.35, { shade: 0.25 }), brass: S('#a87a30', 0.9, 0.32, 0.35), steel: S('#6d7585', 0.95, 0.32, 0.5), sash: S('#b87e1e', 0, 0.85, 0, { shade: 0.5 }),
    cyan: glow('#18b4ff', 1.6), fire: glow('#ff9a2a', 1.15, { c2: '#ffdf9a' }), white: glow('#ffe9b8', 1.7),
  };

  /* ---------------- 조립 ---------------- */
  // fill(add, n): n 은 세밀함 단계 0(코앞)~4. 작은 부품은 저절로 빠지고, 가려지는 속은 n 을 보고 뺀다
  const shapes = new Map();
  function make(key, bones, fill, o) {
    const names = bones.map((b) => b[0]), shape = (n) => { const id = key + n; let g = shapes.get(id); if (g) return g; const parts = []; fill((g, s, at, rot, scl, bone) => { const k = names.indexOf(bone || names[0]); if (k < 0) throw new Error(`뼈 없음 ${key}:${bone}`); parts.push([g, s, at, rot, scl, k]); }, n); g = K.build(parts, o.radius, K.STEPS[n]); g.boundingSphere.center.y = o.mid; shapes.set(id, g); return g; };
    return K.model(key, { bones, shape, look: Object.assign({ scale: 0.9, bump: 0.008 }, o.look), max: o.max || 3, radius: o.radius, mid: o.mid });
  }
  const hot = (v) => { v.u.uThin = v.u.uThin || { value: 0 }; for (const b of Object.values(v.bones)) b.matrixAutoUpdate = b.userData.free !== true; return v; };

  /* 두 마디 팔다리: 어깨 A 에서 손 B 까지 굽혀 잇는다. 굽는 쪽은 P, 길이는 m·n. 뼈의 행렬을 바로 적는다.
     앞으로 굽는 무릎은 flip -1, 뒤로 굽는 팔꿈치는 1 */
  const J = { x: 0, y: 0, z: 0 };
  function limb(u, l, ax, ay, az, bx, by, bz, m, n, px, py, pz, flip) {
    let dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4; dx /= d; dy /= d; dz /= d; d = Math.min(d, (m + n) * 0.998);
    const k = px * dx + py * dy + pz * dz; px -= dx * k; py -= dy * k; pz -= dz * k; const pl = Math.sqrt(px * px + py * py + pz * pz) || 1; px /= pl; py /= pl; pz /= pl;
    const q = (m * m - n * n + d * d) / (2 * d), h = Math.sqrt(Math.max(0, m * m - q * q)), zx = (py * dz - pz * dy) * flip, zy = (pz * dx - px * dz) * flip, zz = (px * dy - py * dx) * flip;
    const ex = ax + dx * q + px * h, ey = ay + dy * q + py * h, ez = az + dz * q + pz * h; J.x = ex; J.y = ey; J.z = ez;
    const put = (b, x, y, z, ux, uy, uz) => { const e = b.matrix.elements; e[0] = uy * zz - uz * zy; e[1] = uz * zx - ux * zz; e[2] = ux * zy - uy * zx; e[4] = ux; e[5] = uy; e[6] = uz; e[8] = zx; e[9] = zy; e[10] = zz; e[12] = x; e[13] = y; e[14] = z; };
    put(u, ax, ay, az, (ax - ex) / m, (ay - ey) / m, (az - ez) / m); put(l, ex, ey, ez, (ex - ax - dx * d) / n, (ey - ay - dy * d) / n, (ez - az - dz * d) / n);
  }

  /* ---------------- 병사 ----------------
     챙 달린 투구에 목덜미를 덮는 드림, 등에 진 등롱, 무릎까지 오는 찰갑 자락, 옆에 늘어뜨린 띠. 왼쪽 어깨가 크다 */
  const THIGH = 0.44, SHIN = 0.43, ARM = 0.28, FORE = 0.29, SIDES = [[-1, 'l'], [1, 'r']];
  function soldier() {
    const free = ['tl', 'tr', 'sl', 'sr', 'al', 'ar', 'fl', 'fr'];
    const B = [['hips', null, [0, 0.89, 0]], ['waist', 'hips', [0, 0.03, 0]], ['chest', 'waist', [0, 0.17, 0]], ['head', 'chest', [0.03, 0.43, 0]], ['lamp', 'chest', [-0.235, 0.17, 0]], ['gun', 'chest', [0.2, 0.28, 0.06]],
      ['kl', 'waist', [0.1, -0.02, -0.085]], ['kr', 'waist', [0.1, -0.02, 0.085]], ['kb', 'waist', [-0.105, -0.02, 0]], ['s1', 'waist', [0.02, -0.03, -0.185]], ['s2', 's1', [0, -0.2, 0]],
      ['tl', null], ['tr', null], ['sl', null], ['sr', null], ['ol', null], ['or', null], ['al', 'chest'], ['ar', 'chest'], ['fl', 'chest'], ['fr', 'chest']];
    const v = make('ally', B, (add, n) => {
      const near = n < 2, stud = gem(0.013, 0.012, 0.012, 5);
      /* 허리와 자락 */
      add(blob(0.13, 0.13, 0.165, n ? 7 : 9, n ? 4 : 6), M.cloth, null, null, null, 'waist'); add(turn([[0.135, 0.05], [0.162, 0.036, 1], [0.162, -0.036], [0.135, -0.05, 1]], 11), M.hide, [0, 0.03, 0], UP, [0.9, 1.1, 1], 'waist'); add(box(0.03, 0.075, 0.085, 0.012), M.brass, [0.142, 0.03, 0], null, null, 'waist');
      add(box(0.085, 0.12, 0.075, 0.02), M.hide, [-0.05, -0.04, 0.19], [0.1, 0, 0], null, 'waist'); add(box(0.09, 0.03, 0.082, 0.01), M.brass, [-0.05, 0.012, 0.192], [0.1, 0, 0], null, 'waist'); add(turn([[0.02, 0.07], [0.038, 0.055, 1], [0.038, -0.07], [0.02, -0.08, 1]], 7), M.steel, [0.07, -0.05, 0.175], UP, null, 'waist');
      for (const s of [-1, 1]) if (n > 2) add(box(0.17, 0.3, 0.03, 0), M.blue, [-0.02, -0.155, s * 0.191], [s * -0.16, 0, 0], null, 'waist'); else for (let i = 0; i < 3; i++) add(box(0.17, 0.115, 0.024, 0.01), M.blue, [-0.02, -0.06 - i * 0.095, s * (0.175 + i * 0.016)], [s * -0.16, 0, 0], null, 'waist');
      for (const [s, k] of SIDES) { const b = 'k' + k; if (n > 2) add(box(0.03, 0.31, 0.152, 0), M.blue, [0.034, -0.155, 0], [0, 0, 0.1], null, b); else for (let i = 0; i < 3; i++) { add(box(0.024, 0.118, 0.152, 0.01), M.blue, [0.022 + i * 0.012, -0.055 - i * 0.098, 0], [0, 0, 0.1], null, b); if (n < 1) for (const q of [-0.05, 0, 0.05]) add(stud, M.brass, [0.037 + i * 0.012, -0.075 - i * 0.098, q], [0, 0, -H], null, b); } add(box(0.028, 0.02, 0.158, 0.006), M.brass, [0.052, -0.315, 0], [0, 0, 0.1], null, b); }
      if (n > 2) add(box(0.03, 0.34, 0.3, 0), M.blue, [-0.026, -0.166, 0], [0, 0, -0.1], null, 'kb'); else for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) add(box(0.024, 0.128, 0.148, 0.01), M.blue, [-0.014 - i * 0.012, -0.06 - i * 0.106, s * 0.077], [0, 0, -0.1], null, 'kb'); add(box(0.028, 0.02, 0.152, 0.006), M.brass, [-0.046, -0.34, s * 0.077], [0, 0, -0.1], null, 'kb'); }
      add(blob(0.045, 0.04, 0.035, 7, 5), M.sash, [0.03, 0.03, -0.185], null, null, 'waist'); add(box(0.075, 0.23, 0.016, 0.005), M.sash, [0, -0.1, 0], null, null, 's1'); add(box(0.082, 0.21, 0.014, 0.005), M.sash, [0, -0.09, 0], null, null, 's2'); add(box(0.086, 0.025, 0.018, 0.005), M.brass, [0, -0.19, 0], null, null, 's2');
      /* 몸통 */
      if (n < 2) add(blob(0.135, 0.25, 0.175, n ? 6 : 9, n ? 4 : 7), M.cloth, [0, 0.16, 0], null, null, 'chest'); add(slab([[0.105, 0.03], [0.165, 0.12], [0.19, 0.235], [0.155, 0.345], [0.07, 0.395], [-0.03, 0.385], [-0.03, 0.05]], 0.37, 0.062, 0.5), M.ivory, null, FWD, null, 'chest'); add(box(0.022, 0.24, 0.03, 0.008), M.brass, [0.186, 0.215, 0], [0, 0, 0.02], null, 'chest'); add(slab([[-0.02, 0.05], [-0.02, 0.38], [-0.1, 0.375], [-0.165, 0.27], [-0.155, 0.12], [-0.11, 0.03]], 0.36, 0.055, 0.5), M.coat, null, FWD, null, 'chest');
      for (let i = 0; i < 2; i++) add(slab([[0.115 - i * 0.006, -0.05], [0.15 - i * 0.006, -0.035], [0.14 - i * 0.006, 0.045], [-0.1, 0.045], [-0.125, -0.04]], 0.315 - i * 0.012, 0.03), M.coat, [0, 0.0 - i * 0.075, 0], FWD, null, 'chest');
      add(turn([[0.075, 0.06], [0.105, 0.05, 1], [0.15, -0.02], [0.12, -0.05]], 10), M.hide, [0.005, 0.385, 0], UP, [1, 1.15, 1], 'chest'); add(gem(0.032, 0.062, 0.036, 5, 0.004), M.brass, [0.178, 0.275, -0.085], null, [0.5, 1, 1], 'chest'); add(tube([[0.04, 0.4, 0.14], [0.17, 0.315, 0.1], [0.192, 0.18, -0.03], [0.14, 0.02, -0.15]], [0.019, 0.019, 0.019, 0.019], n ? 3 : 5, n ? 4 : 7), M.hide, null, null, null, 'chest');
      /* 지게와 등롱 */
      for (const s of [-1, 1]) add(tube([[-0.165, -0.1, s * 0.13], [-0.175, 0.16, s * 0.125], [-0.2, 0.44, s * 0.1]], [0.015, 0.016, 0.012], n ? 4 : 6, n ? 2 : 4), M.wood, null, null, null, 'chest'); add(box(0.024, 0.03, 0.27, 0.008), M.wood, [-0.18, 0.36, 0], null, null, 'chest'); add(turn([[0.04, 0.17], [0.056, 0.155], [0.056, -0.155], [0.04, -0.17]], 8), M.wrap, [-0.215, -0.09, 0], null, null, 'chest'); if (near) for (const s of [-1, 1]) add(turn([[0.06, 0.012], [0.06, -0.012]], 8), M.hide, [-0.215, -0.09, s * 0.09], null, null, 'chest');
      add(turn([[0.06, -0.1], [0.108, -0.105, 1], [0.112, -0.135], [0.07, -0.15, 1]], 6, 0.52), M.brass, null, UP, null, 'lamp'); add(turn([[0.075, 0.125], [0.092, 0.06], [0.094, -0.04], [0.08, -0.105]], 6, 0.52), M.fire, null, UP, null, 'lamp');
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, c = Math.cos(a), q = Math.sin(a); if (n < 1) add(tube([[c * 0.086, 0.13, q * 0.086], [c * 0.105, 0.02, q * 0.105], [c * 0.092, -0.11, q * 0.092]], [0.009, 0.009, 0.009], 4, 3), M.brass, null, null, null, 'lamp'); else if (c < 0.6 && n < 3) add(tube([[c * 0.098, 0.13, q * 0.098], [c * 0.098, -0.11, q * 0.098]], [0.011, 0.011], 3, 1), M.brass, null, null, null, 'lamp'); }
      add(turn([[0, 0.265], [0.02, 0.25], [0.034, 0.215], [0.09, 0.165], [0.172, 0.14, 1], [0.165, 0.122, 1], [0.05, 0.125]], 6, 0.52), M.blue, null, UP, null, 'lamp'); add(turn([[0.171, 0.146], [0.178, 0.138], [0.171, 0.126]], 6, 0.52), M.brass, null, UP, null, 'lamp'); add(turn([[0, 0.325], [0.012, 0.315], [0.022, 0.29], [0.012, 0.262]], 6), M.brass, null, UP, null, 'lamp');
      /* 투구 */
      add(blob(0.1, 0.125, 0.092, n ? 7 : 9, n ? 4 : 7), M.dark, [0.012, 0.09, 0], null, null, 'head'); add(turn([[0.02, 0.325], [0.05, 0.297], [0.105, 0.225], [0.136, 0.15], [0.138, 0.125]], 8, PI / 8), M.blue, [0, 0.024, 0], UP, [1.1, 1, 1], 'head'); add(turn([[0.13, 0.142], [0.196, 0.098, 1], [0.194, 0.084, 1], [0.128, 0.112]], 8, PI / 8), M.blue, [0, 0.024, 0], UP, [1.1, 1, 1], 'head'); add(turn([[0.194, 0.106], [0.205, 0.094], [0.194, 0.08]], 8, PI / 8), M.brass, [0, 0.024, 0], UP, [1.1, 1, 1], 'head');
      add(turn([[0.133, 0.182], [0.146, 0.17], [0.146, 0.14], [0.137, 0.13]], 8, PI / 8), M.ivory, [0, 0.024, 0], UP, [1.1, 1, 1], 'head'); add(turn([[0, 0.425], [0.009, 0.41], [0.027, 0.38], [0.012, 0.352], [0.034, 0.33], [0.052, 0.3]], 8), M.brass, [0, 0.024, 0], UP, null, 'head'); for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU, c = Math.cos(a) * 1.1, q = Math.sin(a); if (n < 1) add(tube([[c * 0.143, 0.16, q * 0.143], [c * 0.109, 0.228, q * 0.109], [c * 0.05, 0.3, q * 0.05]], [0.0075, 0.0075, 0.0055], 4, 3), M.brass, [0, 0.024, 0], null, null, 'head'); }
      add(gem(0.03, 0.062, 0.03, 5, 0.004), M.white, [0.15, 0.212, 0], [0, 0, 0.42], [0.45, 1, 1], 'head');
      for (let i = 0; i < 3; i++) add(plate(0.1, 0.118 + i * 0.02, 0.126 + i * 0.022, 0.75, 2.3, 1.45, 0.1, n ? 6 : 9, n ? 2 : 3), M.blue, [-0.004, 0.07 - i * 0.05, 0], [0, 0, H], null, 'head');
      add(tube([[0.075, 0.068, -0.078], [0.125, 0.068, 0], [0.075, 0.068, 0.078]], [0.014, 0.017, 0.014], n ? 4 : 5, n ? 4 : 6), glow('#3ad0ff', 1.9), null, null, null, 'head'); add(slab([[0.126, 0.044], [0.144, 0.008], [0.112, -0.045], [0.04, -0.035], [0.05, 0.044]], 0.124, 0.026), M.ivory, null, FWD, null, 'head'); if (n < 1) for (const q of [-0.026, 0, 0.026]) add(box(0.006, 0.04, 0.01, 0), M.dark, [0.137, -0.002, q], [0, 0, -0.35], null, 'head');
      /* 다리 */
      for (const [s, k] of SIDES) {
        add(tube([[0, 0.03, 0], [0.012, -0.2, 0], [0, -0.44, 0]], [0.108, 0.1, 0.078], n ? 7 : 8, n ? 2 : 4), M.cloth, null, null, null, 't' + k); add(turn([[0.099, 0.017], [0.099, -0.017]], 8), M.hide, [0.008, -0.33, 0], UP, null, 't' + k);
        add(tube([[0, 0, 0], [-0.022, -0.15, 0], [0, -0.41, 0]], [0.076, 0.09, 0.064], n ? 7 : 8, n ? 2 : 4), M.wrap, null, null, null, 's' + k); add(plate(0.08, 0.088, 0.08, 0.3, 2.8, 1.35, 0.14, n ? 5 : 7, n ? 3 : 4), M.ivory, [0.005, 0.005, 0], [0, 0, -H], null, 's' + k); add(stud, M.brass, [0.096, 0.005, 0], [0, 0, -H], 1.5, 's' + k);
        add(slab([[0.052, -0.075], [0.102, -0.12], [0.094, -0.22], [0.078, -0.37], [0.03, -0.385], [-0.02, -0.24], [-0.015, -0.1]], 0.152, 0.032, 0.7), M.ivory, null, FWD, null, 's' + k); for (const y of [-0.17, -0.31]) add(turn([[0.096 + y * 0.03, 0.015], [0.096 + y * 0.03, -0.015]], 8), M.hide, [0.0, y, 0], UP, null, 's' + k); add(slab([[-0.075, -0.07], [-0.118, -0.14], [-0.108, -0.25], [-0.07, -0.33], [-0.05, -0.2]], 0.1, 0.02, 0.6), M.coat, null, FWD, null, 's' + k);
        add(slab([[-0.085, -0.06], [0.175, -0.062], [0.185, -0.035], [0.15, -0.005], [0.075, 0.02], [0.055, 0.085], [-0.065, 0.085], [-0.085, 0.0]], 0.118, 0.026, 0.6), M.hide, null, FWD, null, 'o' + k); add(box(0.3, 0.03, 0.132, 0.008), M.dark, [0.045, -0.071, 0], null, null, 'o' + k); add(blob(0.066, 0.046, 0.062, n ? 6 : 7, n ? 3 : 5), M.ivory, [0.125, -0.033, 0], null, null, 'o' + k);
      }
      /* 팔: 왼쪽 어깨에 세 겹, 오른쪽에 두 겹 */
      for (const [s, k] of SIDES) {
        const L = s < 0, r = L ? 1.12 : 0.96; add(tube([[0, 0.02, 0], [0, -0.13, 0], [0, -0.28, 0]], [0.076, 0.07, 0.056], n ? 6 : 7, n ? 2 : 3), M.cloth, null, null, null, 'a' + k);
        add(plate(0.128 * r, 0.112 * r, 0.12 * r, 0.42, 2.72, 1.12, 0.05, n ? 6 : 8, n ? 3 : 4), M.ivory, [0, 0.004, s * 0.014], [s * 0.5, 0, 0], null, 'a' + k); if (n > 2) add(box(0.16 * r, L ? 0.17 : 0.12, 0.03, 0), M.blue, [0, L ? -0.105 : -0.08, s * 0.117 * r], [s * -0.2, 0, 0], null, 'a' + k); else for (let i = 0; i < (L ? 3 : 2); i++) add(box(0.168 * r - i * 0.008, 0.072, 0.022, 0.009), M.blue, [0, -0.052 - i * 0.056, s * (0.108 * r + i * 0.007)], [s * -0.2, 0, 0], null, 'a' + k); add(box(0.15 * r, 0.018, 0.026, 0.006), M.brass, [0, L ? -0.2 : -0.146, s * (L ? 0.13 : 0.111)], [s * -0.2, 0, 0], null, 'a' + k); if (L) add(gem(0.03, 0.058, 0.034, 5, 0.004), M.brass, [0, 0.062, -0.114], [-0.85, 0, 0], [1, 1, 0.4], 'al');
        add(blob(0.058, 0.055, 0.055, n ? 6 : 7, n ? 3 : 5), M.dark, null, null, null, 'f' + k); add(tube([[0, 0, 0], [0, -0.23, 0]], [0.052, 0.042], 7, 1), M.cloth, null, null, null, 'f' + k); add(turn([[0.046, -0.035], [0.066, -0.055, 1], [0.056, -0.2], [0.046, -0.21, 1]], 7), M.ivory, null, UP, null, 'f' + k); add(turn([[0.066, -0.115], [0.066, -0.14]], 7), M.brass, null, UP, null, 'f' + k);
        add(blob(0.04, 0.055, 0.036, n ? 5 : 7, n ? 3 : 5), M.hide, [0, -0.265, 0], null, null, 'f' + k); add(box(0.062, 0.05, 0.074, 0.018), M.hide, [0.014, -0.3, 0], null, null, 'f' + k); if (n < 1) for (let i = 0; i < 3; i++) add(box(0.066, 0.008, 0.02, 0.004), M.dark, [0.018, -0.3, -0.024 + i * 0.024], null, null, 'f' + k);
      }
      /* 총: 나무 개머리와 놋쇠 띠, 가운데에 불씨 유리통 */
      add(slab([[-0.1, -0.02], [-0.1, 0.055], [0.0, 0.08], [0.18, 0.074], [0.235, 0.05], [0.2, -0.016]], 0.056, 0.01), M.dark, null, FWD, null, 'gun'); add(slab([[-0.09, 0.05], [-0.09, -0.012], [-0.2, -0.03], [-0.33, -0.085], [-0.355, -0.01], [-0.345, 0.042]], 0.044, 0.01, 0.8), M.wood, null, FWD, null, 'gun'); add(box(0.022, 0.125, 0.048, 0.006), M.brass, [-0.345, -0.022, 0], [0, 0, 0.12], null, 'gun');
      add(slab([[-0.02, 0.0], [0.035, 0.0], [0.004, -0.115], [-0.045, -0.105]], 0.038, 0.008), M.wood, null, FWD, null, 'gun'); add(turn([[0.018, 0.075], [0.027, 0.06], [0.027, -0.05], [0.018, -0.065]], 7), M.cyan, [0.135, -0.055, 0], [-H, 0.35, 0], null, 'gun'); add(turn([[0.02, -0.06], [0.034, -0.063, 1], [0.034, -0.085], [0.02, -0.09, 1]], 7), M.brass, [0.135, -0.055, 0], [-H, 0.35, 0], null, 'gun');
      add(turn([[0.024, -0.2], [0.037, -0.215, 1], [0.037, -0.46], [0.024, -0.475, 1], [0.015, -0.475], [0.015, -0.56], [0.027, -0.565, 1], [0.027, -0.63], [0.012, -0.635, 1]], 8), M.steel, [0, 0.036, 0], BORE, null, 'gun'); for (const x of [0.25, 0.43]) add(turn([[0.041, 0.01], [0.041, -0.01]], 8), M.brass, [x, 0.036, 0], BORE, null, 'gun'); add(box(0.13, 0.036, 0.05, 0.012), M.wood, [0.33, -0.008, 0], null, null, 'gun');
      add(box(0.09, 0.026, 0.026, 0.006), M.brass, [0.02, 0.105, 0], null, null, 'gun'); add(blob(0.012, 0.018, 0.018, 6, 4), M.cyan, [0.068, 0.108, 0], null, null, 'gun'); add(box(0.13, 0.012, 0.062, 0), M.cyan, [0.05, 0.045, 0], null, null, 'gun');
    }, { radius: 1.4, mid: 0.95, look: { rim: '#1c4a7a', scale: 2.2, bump: 0.004, edge: '#ffc25a' } });
    for (const k of free) v.bones[k].userData.free = true; v.bones.chest.rotation.order = v.bones.waist.rotation.order = 'ZYX';
    v.foot = [0, 1].map((i) => ({ i, side: i ? 1 : -1, x: 0, y: 0, z: 0, a: 0, p: 0, m: 0, t: 0, fx: 0, fy: 0, fz: 0, fa: 0, fp: 0, home: { x: 0, z: 0, a: 0 } })); v.tip = new T.Vector3(); return hot(v);
  }

  // 멀수록 테두리 빛을 키워, 어두운 거리에서도 우리 편이 한눈에 보이게 한다
  const RIM = K.lin('#1c4a7a'), FAR = K.lin('#4ab4ff'), halo = (v, far) => v.u.uRim.value.copy(RIM).lerp(FAR, clamp((far - 6) / 22) * 0.75);

  // 새로 나온 병사의 상태. 저마다 다른 박자와 버릇을 갖는다
  function muster(v, a) {
    const q = (a.id * 0.618034) % 1; Object.assign(v, { a, seed: q * TAU, size: 0.965 + ((a.id * 0.37) % 1) * 0.07, habit: a.post == null ? 0 : a.post % 3, w: q, on: 0, yaw: a.dir || H, x: a.x, z: a.z, vx: 0, vz: 0, aim: 0, pitch: 0, hot: 0, kick: 0, hurt: 0, hp: a.hp, kneel: 0, kneelT: 0, still: 0, cheer: 0, joy: 0, born: 0, fall: 0, gone: 0, thin: 0, tx: 0, ty: 1.4, tz: 0, look: 0, lookT: 0, lookTo: 0 });
    for (const f of v.foot) { const s = f.side; f.m = f.t = f.y = f.p = 0; f.a = v.yaw; f.x = a.x + Math.sin(v.yaw) * s * 0.12; f.z = a.z + Math.cos(v.yaw) * s * 0.12; } v.root.scale.setScalar(v.size); v.u.uGone.value = 1; v.u.uFlash.value.set(1, 0.7, 0.3, 0); v.u.uPower.value = 1; v.u.uThin.value = 0;
  }

  /* 걸음: 딛고 있는 발은 땅에 붙박이고, 떠 있는 발만 다음 자리로 옮긴다. 그래서 어떤 속도에서도 미끄러지지 않는다 */
  function walk(v, dt, sp, c, s) {
    const go = v.on > 0.12, L = 0.8 + 0.37 * sp, duty = mix(0.62, 0.44, clamp((sp - 1) / 2)), dx = sp > 0.01 ? v.vx / sp : c, dz = sp > 0.01 ? v.vz / sp : -s; if (go) v.w = (v.w + sp * dt / L) % 1;
    for (const f of v.foot) {
      const o = v.foot[1 - f.i], p = (v.w + f.i * 0.5) % 1, k = v.kneel, st = v.aim, sd = f.side;
      if (go) {
        const u = (p - duty) / (1 - duty), side = sd * 0.1;
        if (p >= duty) {
          if (f.m !== 1) { f.m = 1; f.fx = f.x; f.fz = f.z; f.fy = f.y; f.fa = f.a; f.fp = f.p; }
          const r = (1 - p) * L + duty * L * 0.5, tx = v.x + dx * r + s * side, tz = v.z + dz * r + c * side, e = ease(u); f.x = mix(f.fx, tx, e); f.z = mix(f.fz, tz, e); f.a = f.fa + bend(v.yaw - f.fa) * e; f.y = mix(f.fy, 0, u) + Math.sin(u * PI) * (0.08 + 0.05 * sp); f.p = mix(-0.95, 0.34, u) * v.on;
        } else { if (f.m) { f.m = 0; f.y = 0; } const q = clamp((p / duty - 0.55) / 0.45); f.p = q > 0 ? -0.75 * q * v.on : f.p * Math.max(0, 1 - dt * 22); f.y = q * 0.085 * v.on; }
        continue;
      }
      // 서 있을 때의 자리: 겨눌 때는 왼발이 앞, 무릎을 꿇으면 오른발이 뒤로 물러난다
      const hx = sd < 0 ? mix(0.03 + 0.17 * st, 0.24, k) : mix(-0.03 - 0.17 * st, -0.37, k), hz = sd * mix(0.12, 0.13, k), ha = v.yaw + (sd < 0 ? 0.1 : -0.18 - 0.35 * st * (1 - k)), wx = v.x + hx * c + hz * s, wz = v.z - hx * s + hz * c, off = Math.hypot(f.x - wx, f.z - wz), rest = sd > 0 ? -1.05 * k : 0, lift = sd > 0 ? 0.055 * k : 0;
      if (off > 1.6) { f.x = wx; f.z = wz; f.a = ha; f.m = 0; } if (f.m === 1 || (f.m === 0 && o.m !== 2 && (off > 0.1 || Math.abs(bend(f.a - ha)) > 0.5))) { f.t = f.m === 1 ? 0.35 : 0; f.m = 2; f.fx = f.x; f.fz = f.z; f.fy = f.y; f.fa = f.a; f.fp = f.p; }
      if (f.m === 2) { f.t = Math.min(1, f.t + dt / 0.27); const e = ease(f.t); f.x = mix(f.fx, wx, e); f.z = mix(f.fz, wz, e); f.a = f.fa + bend(ha - f.fa) * e; f.y = mix(f.fy, lift, e) + Math.sin(f.t * PI) * 0.07; f.p = mix(f.fp, rest, e) - Math.sin(f.t * PI) * 0.25; if (f.t >= 1) f.m = 0; } else { f.y += (lift - f.y) * Math.min(1, dt * 10); f.p += (rest - f.p) * Math.min(1, dt * 10); }
    }
  }

  // 한 장면의 자세. now 는 시각, still 이 아니면 걷는 중
  function pose(v, now, c, s) {
    const b = v.bones, on = v.on, k = ease(v.kneel), aim = ease(v.aim), kick = v.kick * v.kick, hurt = v.hurt, cy = v.w * TAU, t = now + v.seed * 9, sw = Math.sin(cy), idle = (1 - on) * (1 - aim * 0.6), z = v.size, cheer = v.cheer > 0 ? Math.sin(clamp(v.cheer / v.joy) * PI) : 0, d = v.fall > 0 ? v.fall : 0, knees = ease(clamp(d / 0.42)), drop = ease(clamp((d - 0.3) / 0.5)), roll = v.side || 1;
    // 발목 자리를 몸의 좌표로 옮긴다
    const P = v.foot.map((f) => { const dx = (f.x - v.x) / z, dz = (f.z - v.z) / z; return { x: dx * c - dz * s, y: 0.086 + f.y, z: dx * s + dz * c, a: f.a - v.yaw, p: f.p }; });
    if (d) for (const q of P) { q.x = mix(q.x, -0.34 - 0.1 * drop, knees); q.y = mix(q.y, 0.06, knees); q.p = mix(q.p, -1.5, knees); }
    let hx = mix(0, -0.05, k) + 0.02 * on, hy = mix(0.885, 0.5, k) - 0.03 * on + Math.cos(cy * 2 + 0.7) * 0.032 * on + Math.sin(t * 1.7) * 0.004 * idle - hurt * 0.05 - 0.012 * aim, hz = -sw * 0.022 * on + Math.sin(t * 0.43) * 0.022 * idle * (1 - k); if (d) { hy = mix(mix(hy, 0.47, knees), 0.15, drop); hx = mix(hx, 0.3, drop); hz += roll * 0.12 * drop; }
    for (let i = 0; i < 2; i++) { const q = P[i], dx = q.x - hx, dz = q.z - hz - (i ? 0.095 : -0.095), r = THIGH + SHIN - 0.012; hy = Math.min(hy, q.y + 0.02 + Math.sqrt(Math.max(0.02, r * r - dx * dx - dz * dz))); }
    b.hips.position.set(hx, hy, hz);
    const turnB = -0.46 * aim, twist = 0.2 * sw * on, lean = -0.15 * on - 0.05 * aim + hurt * 0.16 + kick * 0.05; b.waist.rotation.set(d ? roll * 0.5 * drop : -sw * 0.05 * on, turnB * 0.35 + twist, lean + v.pitch * 0.25 * aim - 1.42 * drop - 0.25 * knees * (1 - drop));
    b.chest.rotation.set(hurt * 0.12 * roll, turnB * 0.65 - twist * 1.7 + Math.sin(t * 0.37) * 0.05 * idle, Math.sin(t * 1.7) * 0.014 + v.pitch * 0.75 * aim + hurt * 0.16 + kick * 0.05 - 0.1 * k * (1 - aim) + cheer * 0.06);
    b.head.rotation.set(0.1 * aim, -turnB * 0.96 + twist * 0.7 + v.look * (1 - aim), 0.1 * on + 0.03 - v.pitch * 0.1 * aim + hurt * 0.3 - drop * 0.3 - (cheer && v.habit === 1 ? 0.32 * cheer : 0));
    /* 총과 두 손 */
    const up = v.habit === 0 ? cheer : 0, gx = mix(0.175, 0.19, aim) - kick * 0.055, gy = mix(0.1, 0.29, aim) + Math.sin(cy * 2) * 0.014 * on + kick * 0.008, gz = mix(0.09, 0.075, aim), ry = mix(0.95, 0.46, aim), rz = mix(-0.42, 0, aim) + kick * 0.07 - hurt * 0.3 + Math.sin(t * 0.9) * 0.02 * idle, pump = up ? Math.sin(now * 13) * 0.05 * up : 0;
    b.gun.position.set(mix(gx, 0.16, up), mix(gy, 0.66 + pump, up), mix(gz, 0.27, up)); b.gun.rotation.set(0, mix(ry, 0.2, up), mix(rz, 1.15, up)); const G = b.gun.position, cr = Math.cos(b.gun.rotation.z), sr = Math.sin(b.gun.rotation.z), cu = Math.cos(b.gun.rotation.y), su = Math.sin(b.gun.rotation.y), at = (x, y) => { const q = x * cr - y * sr; J.x = G.x + q * cu; J.y = G.y + x * sr + y * cr; J.z = G.z - q * su; return J; };
    if (d) { b.gun.position.set(0.3, 0.1 - 0.1 * drop, 0.16 + 0.2 * drop); b.gun.rotation.set(1.2 * drop, 0.5, -0.5 + 0.4 * drop); }
    let h = at(-0.012, -0.055), X = h.x, Y = h.y, Z = h.z; if (d) { X = mix(X, 0.12, drop); Y = mix(Y, 0.66, drop); Z = mix(Z, 0.3, drop); } limb(b.ar, b.fr, 0, 0.33, 0.2, X, Y, Z, ARM, FORE, -0.45, -0.75, mix(0.75, 0.4, aim), 1);
    h = at(0.32, -0.035); X = h.x; Y = h.y; Z = h.z; let px = -0.1, py = -0.9, pz = -0.5;
    if (cheer) { const e = v.habit === 0 ? cheer : cheer; if (v.habit === 1) { X = mix(X, 0.19, e); Y = mix(Y, 0.27, e); Z = mix(Z, 0.02, e); } else if (v.habit === 2) { X = mix(X, 0.12, e); Y = mix(Y, 0.82, e); Z = mix(Z, -0.3 + Math.sin(now * 11) * 0.12, e); pz = -0.9; py = -0.3; } else { X = mix(X, 0.1, e); Y = mix(Y, -0.02, e); Z = mix(Z, -0.26, e); } }
    if (d) { X = mix(X, 0.02, drop); Y = mix(Y, 0.68, drop); Z = mix(Z, -0.32, drop); } limb(b.al, b.fl, 0, 0.33, -0.2, X, Y, Z, ARM, FORE, px, py, pz, 1);
    /* 다리와 자락 */
    const flap = [0, 0]; let back = 0;
    for (let i = 0; i < 2; i++) { const q = P[i], sd = i ? 1 : -1, n = i ? 'r' : 'l', ky = d ? -0.4 * knees : i ? -0.5 * k : 0.2; limb(b['t' + n], b['s' + n], hx, hy, hz + sd * 0.095, q.x, q.y, q.z, THIGH, SHIN, 1, ky, sd * (0.16 + 0.1 * aim), -1); const a = Math.atan2(J.x - hx, Math.max(0.05, hy - J.y)); flap[i] = Math.max(0, a); back = Math.max(back, -a); const o = b['o' + n]; o.position.set(q.x, q.y, q.z); o.rotation.set(0, q.a, q.p); }
    const wz = b.waist.rotation.z; b.kl.rotation.z = Math.min(1.5, flap[0] * 0.92) - wz * 0.6 + 0.03 + Math.sin(cy * 2) * 0.05 * on; b.kr.rotation.z = Math.min(1.5, flap[1] * 0.92) - wz * 0.6 + 0.03 - Math.sin(cy * 2) * 0.05 * on; b.kb.rotation.z = -back * 0.75 - wz * 0.6 - 0.05 - 0.14 * on - Math.sin(cy * 2 + 1) * 0.07 * on;
    const wind = Math.sin(t * 1.3) * 0.05 + Math.sin(t * 2.9) * 0.025; b.s1.rotation.set(0.1 + wind * 0.6, 0, -wz - 0.42 * on + wind + Math.sin(cy * 2) * 0.1 * on + 0.3 * k); b.s2.rotation.set(0, 0, -0.32 * on + wind * 1.6 + Math.sin(cy * 2 - 1.2) * 0.2 * on);
    b.lamp.rotation.set(Math.sin(cy) * 0.07 * on + Math.sin(t * 0.8) * 0.02, 0, -wz * 0.3 + Math.sin(cy * 2 - 0.6) * 0.06 * on - kick * 0.05 + hurt * 0.2);
  }

  /* ---------------- 포탑과 터 ----------------
     세 단계 모두 작은 등대다. Mk.1 은 나무 세 다리에 신호등 하나와 포신 하나, Mk.2 는 갑옷 네 다리에 방패와 쌍포와 등롱,
     Mk.3 은 두 겹 기와 등실에 큰 렌즈와 포신 셋, 부챗살 날개와 도는 놋쇠 고리. 짓고 강화할 때는 다리가 펴지고 기둥이 솟는다 */
  const TOWN = { floor: S('#24262d', 0, 0.92, 0.2, { shade: 0.2 }), stone: S('#56524f', 0, 0.86, 0.45, { shade: 0.4 }), tile: S('#1b2a44', 0.15, 0.5, 0.35, { shade: 0.35 }), glass: glow('#2ab4ff', 1.15, { c2: '#bdf0ff' }), gold: glow('#ffb43a', 1.25, { c2: '#fff0c0' }) };
  // 등롱: 여섯 모 유리에 놋쇠 살과 기와 지붕. k 는 크기
  function lantern(add, bone, k, x, y, z, n, light) {
    const at = [x, y, z], P = (l) => l.map(([r, h, e]) => (e ? [r * k, h * k, 1] : [r * k, h * k]));
    add(turn(P([[0.06, -0.1], [0.115, -0.105, 1], [0.12, -0.14], [0.07, -0.155, 1]]), 6, 0.52), M.brass, at, UP, null, bone); add(turn(P([[0.075, 0.13], [0.095, 0.06], [0.097, -0.04], [0.08, -0.105]]), 6, 0.52), light || M.fire, at, UP, null, bone);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, c = Math.cos(a) * k, q = Math.sin(a) * k, w = 0.009 * k; if (n < 3) add(n < 2 ? tube([[c * 0.09, 0.135 * k, q * 0.09], [c * 0.108, 0.02 * k, q * 0.108], [c * 0.095, -0.115 * k, q * 0.095]], [w, w, w], 4, 3) : tube([[c * 0.1, 0.135 * k, q * 0.1], [c * 0.1, -0.115 * k, q * 0.1]], [w, w], 3, 1), M.brass, at, null, null, bone); }
    add(turn(P([[0, 0.29], [0.022, 0.27], [0.038, 0.225], [0.095, 0.172], [0.185, 0.142, 1], [0.178, 0.122, 1], [0.05, 0.127]]), 6, 0.52), TOWN.tile, at, UP, null, bone); add(turn(P([[0.184, 0.149], [0.193, 0.14], [0.184, 0.126]]), 6, 0.52), M.brass, at, UP, null, bone); add(turn(P([[0, 0.37], [0.013, 0.355], [0.026, 0.325], [0.012, 0.28]]), 6), M.brass, at, UP, null, bone);
  }
  // 포신: 뿌리에서 앞으로. 놋쇠 띠와 구멍 난 총구
  function barrel(add, bone, y, z, r, L, n) {
    const at = [0, y, z]; add(turn([[r * 1.5, 0.12], [r * 1.65, 0.05, 1], [r * 1.65, -0.24, 1], [r * 1.15, -0.32], [r, -L + 0.34], [r * 1.05, -L + 0.3, 1], [r * 1.5, -L + 0.27, 1], [r * 1.5, -L + 0.02], [r * 1.25, -L, 1], [r * 0.8, -L], [r * 0.7, -L + 0.12]], 10), M.steel, at, BORE, null, bone);
    for (const x of [0.42, L * 0.62]) add(turn([[r * 1.28, 0.035], [r * 1.36, 0.02, 1], [r * 1.36, -0.02], [r * 1.28, -0.035, 1]], 10), M.brass, [x, y, z], BORE, null, bone); if (n < 1) for (let i = 0; i < 4; i++) add(box(0.1, r * 0.4, r * 3.06, 0.004), M.dark, [L - 0.14, y, z], [i * PI / 4, 0, 0], null, bone);
  }
  const TURRET = [
    { legs: 3, hip: [0.2, 0.74], head: 1.72, arm: [0.0, 0.36], crown: [-0.42, 0.42, 0], guns: [[-0.27, 0, 0.078, 1.62]], R: 1.15 },
    { legs: 4, hip: [0.34, 0.8], head: 1.66, arm: [0.1, 0.42], crown: [-0.22, 0.98, 0], guns: [[0, -0.27, 0.088, 1.72], [0, 0.27, 0.088, 1.72]], R: 1.3 },
    { legs: 4, hip: [0.44, 0.95], head: 1.86, arm: [0.12, 0.5], crown: [-0.1, 1.62, 0], guns: [[-0.36, 0, 0.12, 2.1], [0.05, -0.5, 0.078, 1.7], [0.05, 0.5, 0.078, 1.7]], R: 1.45 },
  ];
  function turret(lv) {
    const D = TURRET[lv - 1], legA = (i) => (i + (D.legs === 3 ? 0.25 : 0.5)) / D.legs * TAU, B = [['base', null, [0, 0, 0]], ...[0, 1, 2, 3].map((i) => [`l${i}`, 'base', [Math.cos(legA(i)) * D.hip[0], D.hip[1], Math.sin(legA(i)) * D.hip[0]], [0, -legA(i), 0]]), ['col', 'base', [0, 0, 0]], ['head', 'col', [0, D.head, 0]], ['arm', 'head', [D.arm[0], D.arm[1], 0]], ['b0', 'arm', [0.18, 0, 0]], ['b1', 'arm', [0.18, 0, 0]], ['b2', 'arm', [0.18, 0, 0]], ['crown', 'head', D.crown], ['wl', 'head', [-0.42, 0.62, -0.46]], ['wr', 'head', [-0.42, 0.62, 0.46]]];
    const v = make('turret' + lv, B, (add, n) => {
      const near = n < 2, L = (i) => 'l' + i, hx = D.hip[0], hy = D.hip[1], out = D.R - hx;
      D.guns.forEach(([y, z, r, len], i) => barrel(add, 'b' + i, y, z, r, len, n));
      if (lv === 1) {
        add(turn([[0.12, 0.98, 1], [0.24, 0.92], [0.27, 0.8], [0.27, 0.62], [0.2, 0.52, 1], [0.09, 0.44]], 9), M.blue, null, UP); add(turn([[0.285, 0.79], [0.3, 0.76, 1], [0.3, 0.69], [0.285, 0.66, 1]], 9), M.brass, null, UP);
        for (let i = 0; i < 3; i++) { add(tube([[-0.02, 0.0, 0], [out * 0.52, -0.3, 0], [out, -hy + 0.05, 0]], [0.082, 0.078, 0.058], 7, 4), M.wood, null, null, null, L(i)); for (const q of [0.24, 0.62]) add(turn([[0.094, 0.03], [0.094, -0.03]], 8), M.brass, [out * q, -hy * q * (q < 0.5 ? 0.76 : 0.86), 0], [0, 0, -0.93], null, L(i)); add(slab([[out - 0.2, -hy], [out + 0.2, -hy], [out + 0.16, -hy + 0.07], [out + 0.03, -hy + 0.17], [out - 0.12, -hy + 0.12]], 0.24, 0.03), M.ivory, null, FWD, null, L(i)); add(slab([[0.06, 0.1], [0.34, -0.1], [0.4, -0.2], [0.33, -0.24], [0.08, -0.06]], 0.2, 0.025), M.ivory, null, FWD, null, L(i)); if (near) add(tube([[-0.1, -0.3, 0], [out * 0.5, -0.34, 0]], [0.025, 0.025], 5, 1), M.steel, null, null, null, L(i)); }
        add(turn([[0.085, 1.72], [0.1, 1.5], [0.1, 0.8]], 9), M.steel, null, UP, null, 'col'); add(turn([[0.15, 1.42], [0.17, 1.38, 1], [0.17, 1.24], [0.12, 1.16, 1]], 9), M.brass, null, UP, null, 'col'); add(turn([[0.2, 0.05, 1], [0.27, 0], [0.24, -0.1, 1], [0.12, -0.16]], 10), M.dark, null, UP, null, 'head');
        for (const s of [-1, 1]) { add(slab([[-0.16, -0.05], [0.16, -0.05], [0.13, 0.22], [0.09, 0.46], [-0.09, 0.46], [-0.13, 0.22]], 0.05, 0.014), M.ivory, [0, 0, s * 0.355], FWD, null, 'head'); add(turn([[0.075, 0.03], [0.075, -0.03]], 8), M.brass, [0, 0.36, s * 0.385], null, null, 'head'); } add(box(0.3, 0.07, 0.74, 0.02), M.dark, [0, 0.0, 0], null, null, 'head');
        // 신호등: 놋쇠 테를 두른 통과 둥근 렌즈, 위에 작은 기와 갓
        add(turn([[0.1, 0.42, 1], [0.21, 0.36], [0.27, 0.2], [0.28, -0.12], [0.26, -0.14, 1]], 12), M.blue, null, BORE, null, 'arm'); add(turn([[0.29, -0.1], [0.325, -0.12, 1], [0.335, -0.25, 1], [0.27, -0.27], [0.26, -0.2]], 12), M.brass, null, BORE, null, 'arm'); add(blob(0.09, 0.262, 0.262, 12, 7), TOWN.glass, [0.18, 0, 0], null, null, 'arm'); if (near) for (const r of [0.1, 0.18]) add(ring(r, 0.012, 18, 4), M.brass, [r < 0.15 ? 0.268 : 0.246, 0, 0], [0, H, 0], null, 'arm');
        add(slab([[-0.42, 0.24], [0.4, 0.3], [0.42, 0.335], [0.1, 0.36], [0, 0.44], [-0.12, 0.36], [-0.44, 0.285]], 0.62, 0.03), TOWN.tile, null, FWD, null, 'arm'); add(turn([[0, 0.12], [0.016, 0.1], [0.032, 0.06], [0.016, 0]], 7), M.brass, [-0.01, 0.43, 0], UP, null, 'arm'); add(box(0.86, 0.022, 0.02, 0), M.brass, [-0.01, 0.285, 0.315], [0, 0, 0.07], null, 'arm'); add(box(0.86, 0.022, 0.02, 0), M.brass, [-0.01, 0.285, -0.315], [0, 0, 0.07], null, 'arm');
        add(slab([[-0.1, -0.2], [0.34, -0.2], [0.34, -0.36], [-0.05, -0.38], [-0.36, -0.32], [-0.36, -0.2]], 0.24, 0.03), M.dark, null, FWD, null, 'arm'); add(box(0.24, 0.22, 0.17, 0.03), M.wood, [-0.05, -0.27, 0.21], null, null, 'arm'); add(box(0.26, 0.03, 0.19, 0.008), M.brass, [-0.05, -0.2, 0.21], null, null, 'arm');
        add(box(0.018, 0.34, 0.17, 0.005), M.sash, [-0.04, -0.2, 0], null, null, 'crown'); add(box(0.022, 0.03, 0.19, 0.005), M.brass, [-0.04, -0.36, 0], null, null, 'crown');
      }
      if (lv === 2) {
        add(turn([[0.3, 1.12, 1], [0.44, 1.0], [0.48, 0.8], [0.44, 0.6, 1], [0.3, 0.48], [0.22, 0.2]], 8, PI / 8), M.blue, null, UP); add(turn([[0.47, 1.0], [0.5, 0.96, 1], [0.51, 0.88], [0.48, 0.84, 1]], 8, PI / 8), M.brass, null, UP);
        for (let i = 0; i < 4; i++) { add(slab([[-0.04, 0.14], [0.3, 0.16], [0.66, -0.12], [out + 0.02, -hy + 0.1], [out - 0.16, -hy + 0.04], [0.44, -0.4], [0.05, -0.2]], 0.2, 0.035), M.blue, null, FWD, null, L(i)); add(slab([[0.12, 0.21], [0.34, 0.23], [0.74, -0.1], [0.92, -0.42], [0.82, -0.44], [0.58, -0.12], [0.16, 0.1]], 0.3, 0.035), M.ivory, null, FWD, null, L(i)); add(slab([[out - 0.3, -hy], [out + 0.26, -hy], [out + 0.24, -hy + 0.08], [out + 0.04, -hy + 0.24], [out - 0.18, -hy + 0.18]], 0.36, 0.04), M.ivory, null, FWD, null, L(i)); if (near) add(box(0.36, 0.04, 0.38, 0.012), M.brass, [out - 0.02, -hy + 0.1, 0], null, null, L(i)); if (n < 3) add(turn([[0.08, 0.13], [0.08, -0.13]], near ? 8 : 6), M.brass, [0.62, -0.18, 0], null, null, L(i)); }
        add(turn([[0.24, 1.66], [0.26, 1.4], [0.3, 1.34, 1], [0.3, 1.2], [0.24, 1.1]], 8, PI / 8), M.dark, null, UP, null, 'col'); add(turn([[0.31, 1.33], [0.31, 1.21]], 8, PI / 8), M.cyan, null, UP, null, 'col'); add(turn([[0.42, 0.06, 1], [0.5, 0], [0.46, -0.1, 1], [0.24, -0.16]], 12), M.steel, null, UP, null, 'head');
        add(slab([[0.36, 0.04], [0.42, 0.24], [0.28, 0.62], [-0.32, 0.72], [-0.72, 0.52], [-0.76, 0.2], [-0.6, 0.04]], 0.66, 0.06), M.blue, null, FWD, null, 'head'); add(slab([[-0.72, 0.16], [-0.98, 0.22], [-1.0, 0.48], [-0.72, 0.56]], 0.44, 0.04), M.wood, null, FWD, null, 'head'); for (const s of [-1, 1]) add(box(0.05, 0.36, 0.05, 0.012), M.brass, [-0.99, 0.35, s * 0.18], [0, 0, 0.06], null, 'head');
        // 포방패: 가운데가 접힌 백자 판, 쪽빛 단
        for (const s of [-1, 1]) { add(slab([[0, -0.42], [0.05, -0.2], [0.05, 0.26], [-0.04, 0.46], [-0.1, 0.46], [-0.03, 0.24], [-0.03, -0.2], [-0.07, -0.42]], 0.56, 0.02), M.ivory, [0.42, 0.02, s * 0.3], [0, H - s * 0.36, 0], null, 'arm'); add(box(0.05, 0.62, 0.05, 0.012), M.brass, [0.32, 0.02, s * 0.57], [0, 0, 0.04], null, 'arm'); add(box(0.03, 0.055, 0.26, 0), M.cyan, [0.475, 0.2, s * 0.31], [0, -s * 0.36, 0], null, 'arm'); }
        add(gem(0.06, 0.13, 0.1, 6, 0.01), M.brass, [0.49, -0.16, 0], null, [0.6, 1, 1], 'arm'); add(slab([[-0.24, -0.16], [0.4, -0.14], [0.4, 0.14], [-0.24, 0.16]], 0.82, 0.04), M.dark, null, FWD, null, 'arm');
        for (const s of [-1, 1]) { add(turn([[0.12, 0.17, 1], [0.27, 0.15], [0.29, 0.08, 1], [0.29, -0.08], [0.27, -0.15, 1], [0.12, -0.17]], 12), M.blue, [-0.2, 0.4, s * 0.55], null, null, 'head'); add(turn([[0.3, 0.035], [0.3, -0.035]], 12), M.brass, [-0.2, 0.4, s * 0.55], null, null, 'head'); add(turn([[0.1, 0.03, 1], [0.13, 0]], 8), M.brass, [-0.2, 0.4, s * 0.73], s > 0 ? null : [0, PI, 0], null, 'head'); add(tube([[0.02, 0.52, s * 0.52], [0.2, 0.56, s * 0.42], [0.3, 0.46, s * 0.3]], [0.055, 0.05, 0.045], 6, 4), M.brass, null, null, null, 'head'); }
        lantern(add, 'crown', 2.3, 0, 0.08, 0, n); for (const s of [-1, 1]) add(tube([[0, -0.42, s * 0.2], [0, -0.3, s * 0.2]], [0.04, 0.04], 6, 1), M.brass, null, null, null, 'crown'); add(turn([[0.2, -0.24, 1], [0.24, -0.3], [0.2, -0.36]], 8), M.dark, null, UP, null, 'crown');
      }
      if (lv === 3) {
        add(turn([[0.42, 1.32, 1], [0.6, 1.2], [0.64, 0.96], [0.56, 0.7, 1], [0.4, 0.5], [0.34, 0.16]], 8, PI / 8), M.blue, null, UP); add(turn([[0.63, 1.2], [0.67, 1.15, 1], [0.68, 1.04], [0.64, 1.0, 1]], 8, PI / 8), M.brass, null, UP); add(turn([[0.41, 0.62], [0.43, 0.5]], 8, PI / 8), M.cyan, null, UP);
        for (let i = 0; i < 4; i++) { add(slab([[-0.06, 0.2], [0.26, 0.34], [0.62, 0.14], [out + 0.04, -hy + 0.2], [out - 0.2, -hy + 0.06], [0.44, -0.42], [0.08, -0.24]], 0.28, 0.045), M.blue, null, FWD, null, L(i)); add(slab([[0.06, 0.34], [0.28, 0.44], [0.7, 0.2], [0.98, -0.34], [0.86, -0.38], [0.56, 0.1], [0.14, 0.2]], 0.4, 0.045), M.ivory, null, FWD, null, L(i)); add(slab([[0.62, 0.1], [0.72, 0.13], [0.96, -0.32], [0.88, -0.35]], 0.08, 0.01), M.brass, [0.05, 0.04, 0], FWD, null, L(i)); add(slab([[out - 0.36, -hy], [out + 0.36, -hy], [out + 0.32, -hy + 0.1], [out + 0.06, -hy + 0.34], [out - 0.22, -hy + 0.26]], 0.46, 0.05), M.ivory, null, FWD, null, L(i)); add(box(0.44, 0.05, 0.49, 0.014), M.brass, [out, -hy + 0.14, 0], null, null, L(i)); if (n < 3) add(turn([[0.1, 0.18], [0.1, -0.18]], near ? 9 : 6), M.brass, [0.6, -0.16, 0], null, null, L(i)); if (near) add(turn([[0.045, 0.02], [0.045, -0.24]], 6), M.cyan, [0.36, -0.04, 0.0], [0, 0, 0], [1, 1, 1.4], L(i)); }
        add(turn([[0.34, 1.86], [0.36, 1.6], [0.42, 1.52, 1], [0.42, 1.36], [0.34, 1.24]], 8, PI / 8), M.dark, null, UP, null, 'col'); add(turn([[0.435, 1.5], [0.435, 1.38]], 8, PI / 8), TOWN.gold, null, UP, null, 'col'); add(turn([[0.56, 0.08, 1], [0.66, 0.0], [0.62, -0.1, 1], [0.34, -0.18]], 14), M.brass, null, UP, null, 'head');
        add(slab([[0.3, 0.06], [0.42, 0.24], [0.4, 0.4], [-0.3, 0.5], [-0.72, 0.42], [-0.8, 0.2], [-0.62, 0.06]], 0.84, 0.07), M.blue, null, FWD, null, 'head'); for (const s of [-1, 1]) { add(slab([[0.34, 0.08], [0.5, 0.3], [0.36, 0.62], [-0.18, 0.66], [-0.3, 0.3], [-0.16, 0.08]], 0.09, 0.03), M.ivory, [0, 0, s * 0.72], FWD, null, 'head'); add(turn([[0.13, 0.04, 1], [0.17, 0]], 9), M.brass, [0.12, 0.5, s * 0.765], s > 0 ? null : [0, PI, 0], null, 'head'); }
        // 등실: 겹겹의 렌즈 고리 속에 타는 불
        add(turn([[0.4, 0.62, 1], [0.48, 0.58], [0.48, 0.5], [0.4, 0.44, 1]], 8, PI / 8), M.brass, [-0.1, 0, 0], UP, null, 'head'); add(turn([[0.12, 1.42], [0.26, 1.28], [0.32, 1.02], [0.26, 0.76], [0.12, 0.62]], 10), TOWN.gold, [-0.1, 0, 0], UP, null, 'head'); for (let i = 0; i < (near ? 5 : 3); i++) { const f = near ? i / 4 : i / 2, r = 0.36 + Math.sin(f * PI) * 0.045; add(turn([[r - 0.015, 0.035], [r + 0.025, 0], [r - 0.015, -0.035]], near ? 14 : 9), TOWN.glass, [-0.1, 0.76 + f * 0.56, 0], UP, null, 'head'); }
        for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU, c = Math.cos(a), q = Math.sin(a); if (n < 3 || i % 2) add(tube([[c * 0.43 - 0.1, 0.56, q * 0.43], [c * 0.42 - 0.1, 1.46, q * 0.42]], [0.024, 0.024], near ? 5 : 3, 1), M.brass, null, null, null, 'head'); }
        add(turn([[0.2, 1.8], [0.3, 1.66], [0.72, 1.5, 1], [0.7, 1.42, 1], [0.3, 1.44]], 8, PI / 8), TOWN.tile, [-0.1, 0, 0], UP, null, 'head'); add(turn([[0.715, 1.525], [0.745, 1.49], [0.71, 1.43]], 8, PI / 8), M.brass, [-0.1, 0, 0], UP, null, 'head'); add(turn([[0.22, 1.92], [0.23, 1.74]], 8, PI / 8), TOWN.gold, [-0.1, 0, 0], UP, null, 'head'); add(turn([[0, 2.28], [0.05, 2.2], [0.14, 2.06], [0.45, 1.93, 1], [0.44, 1.87, 1], [0.2, 1.89]], 8, PI / 8), TOWN.tile, [-0.1, 0, 0], UP, null, 'head'); add(turn([[0.45, 1.95], [0.47, 1.92], [0.445, 1.875]], 8, PI / 8), M.brass, [-0.1, 0, 0], UP, null, 'head'); add(turn([[0, 2.56], [0.02, 2.5], [0.06, 2.4], [0.025, 2.33], [0.06, 2.28], [0.08, 2.2]], 8), M.brass, [-0.1, 0, 0], UP, null, 'head');
        for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU, c = Math.cos(a), q = Math.sin(a); if (near) add(tube([[c * 0.27 - 0.1, 1.7, q * 0.27], [c * 0.5 - 0.1, 1.59, q * 0.5], [c * 0.73 - 0.1, 1.53, q * 0.73], [c * 0.8 - 0.1, 1.6, q * 0.8]], [0.026, 0.024, 0.024, 0.008], 5, 4), M.brass, null, null, null, 'head'); }
        // 포가: 큰 렌즈를 세 포신이 둘러싼다
        add(turn([[0.3, 0.3], [0.36, 0.24, 1], [0.37, -0.02], [0.41, -0.05, 1], [0.42, -0.16, 1], [0.33, -0.18], [0.31, -0.1]], 14), M.brass, [0.28, 0, 0], BORE, null, 'arm'); add(blob(0.12, 0.325, 0.325, 14, 8), TOWN.gold, [0.37, 0, 0], null, null, 'arm'); if (near) for (const r of [0.12, 0.22]) add(ring(r, 0.014, 20, 4), M.brass, [r < 0.15 ? 0.485 : 0.462, 0, 0], [0, H, 0], null, 'arm');
        add(slab([[-0.2, -0.22], [0.4, -0.2], [0.48, -0.34], [0.4, -0.54], [-0.12, -0.54]], 0.44, 0.05), M.ivory, null, FWD, null, 'arm'); for (const s of [-1, 1]) { add(slab([[-0.16, -0.14], [0.38, -0.12], [0.46, 0.05], [0.36, 0.2], [-0.16, 0.2]], 0.26, 0.04), M.ivory, [0, 0, s * 0.5], FWD, null, 'arm'); add(box(0.3, 0.035, 0.02, 0), M.cyan, [0.12, 0.05, s * 0.635], null, null, 'arm'); }
        for (const [s, w] of [[-1, 'wl'], [1, 'wr']]) for (let i = 0; i < 3; i++) { const a = [0, 0, 0.5 + i * 0.42], z = s * (0.07 + i * 0.055); add(slab([[-0.02, -0.06], [0.0, 0.07], [-0.95, 0.17], [-1.16, 0.05], [-1.0, -0.12]], 0.035, 0.012), i % 2 ? M.ivory : M.blue, [0, 0, z], [a[2], H, 0], null, w); if (near) add(slab([[-0.3, 0.115], [-0.95, 0.185], [-1.19, 0.05], [-1.16, 0.03], [-0.94, 0.15], [-0.3, 0.08]], 0.05, 0.008), M.brass, [0, 0, z], [a[2], H, 0], null, w); }
        add(ring(0.92, 0.032, near ? 32 : 18, near ? 5 : 3), M.brass, null, [H, 0, 0], null, 'crown'); if (n < 3) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; add(gem(0.05, 0.12, 0.12, near ? 5 : 3, 0.01), i % 2 ? M.white : M.brass, [Math.cos(a) * 0.92, 0, Math.sin(a) * 0.92], null, null, 'crown'); }
      }
    }, { max: 4, radius: lv === 3 ? 3.6 : 2.7, mid: lv === 3 ? 2.1 : 1.5, look: { rim: '#1c4a7a', scale: 1.1, bump: 0.006 } });
    for (let i = 0; i < 4; i++) v.bones['l' + i].rotation.order = 'YZX'; v.lv = lv; v.def = D; v.kicks = [0, 0, 0]; v.turn = 0; return v;
  }

  /* k 는 다 지어진 정도 0~1. 다리가 우산처럼 펴져 땅을 딛고, 기둥이 솟고, 머리가 돌아 나오고, 마지막에 불이 켜진다 */
  function stand(v, now, k, o) {
    const b = v.bones, D = v.def, leg = clamp(k / 0.42), up = ease(clamp((k - 0.2) / 0.4)), over = Math.sin(clamp((k - 0.5) / 0.35) * PI) * 0.07 * (1 - clamp((k - 0.5) / 0.5)), hd = ease(clamp((k - 0.4) / 0.4)), act = o.aim;
    for (let i = 0; i < 4; i++) b['l' + i].rotation.z = 1.75 * (1 - leg * leg) + Math.sin(clamp((k - 0.42) / 0.2) * PI) * 0.03; b.base.position.y = -0.35 * (1 - ease(leg)); b.col.position.y = -D.head * 0.72 * (1 - up) + over;
    b.head.rotation.y = o.yaw + (1 - hd) * 2.6; b.head.scale.setScalar(Math.max(0.05, mix(0.35, 1, hd))); let sum = 0; for (let i = 0; i < 3; i++) { const q = v.kicks[i], e = q > 0.75 ? (1 - q) * 4 : q / 0.75; sum += q * q; b['b' + i].position.x = 0.18 - e * e * 0.34 - (1 - hd) * 0.6; }
    b.arm.rotation.z = o.pitch * hd + sum * 0.03 - (1 - hd) * 0.6; b.head.rotation.z = sum * 0.018; const w = v.lv === 3 ? mix(0.95, 0.12, act * hd) : 0; b.wl.rotation.set(-w, 0, 0.1 * act); b.wr.rotation.set(w, 0, 0.1 * act);
    if (v.lv === 3) { b.crown.rotation.set(0.16 * Math.sin(now * 0.9), now * (0.5 + act * 1.6), 0.16 * Math.cos(now * 0.9)); b.crown.scale.setScalar(Math.max(0.05, hd)); } else if (v.lv === 1) b.crown.rotation.set(Math.sin(now * 1.7) * 0.08, 0, -0.14 + Math.sin(now * 2.3) * 0.12 - sum * 0.3); else b.crown.position.y = D.crown[1] - (1 - hd) * 0.5;
  }

  // 터: 여덟 모 돌 받침과 놋쇠 고리, 귀퉁이의 작은 등. 비어 있으면 위에 「여기에 지으세요」 표지가 뜬다
  function plinth() {
    return hot(make('pad', [['base', null, [0, 0, 0]], ['sign', 'base', [0, 1.75, 0]]], (add, n) => {
      add(turn([[1.5, 0.13, 1], [1.66, 0.1], [1.8, 0]], 8, PI / 8), TOWN.stone, null, UP); add(turn([[0, 0.14], [1.5, 0.132]], 8, PI / 8), TOWN.floor, null, UP); if (n < 2) add(turn([[1.02, 0.15], [1.07, 0.168, 1], [1.21, 0.168, 1], [1.26, 0.15]], 24), M.brass, null, UP); else add(turn([[1.04, 0.165], [1.24, 0.165]], 12), M.brass, null, UP); if (n < 3) add(turn(n < 2 ? [[0.36, 0.15], [0.42, 0.19, 1], [0.55, 0.19, 1], [0.6, 0.15]] : [[0.38, 0.18], [0.6, 0.16]], 8, PI / 8), M.brass, null, UP);
      if (n < 4) for (let i = 0; i < 4; i++) { const a = i / 4 * TAU, c = Math.cos(a), q = Math.sin(a); add(turn(n < 2 ? [[0.055, 0.34], [0.075, 0.3, 1], [0.085, 0.06]] : [[0.06, 0.34], [0.085, 0.06]], n < 2 ? 6 : 4), TOWN.stone, [c * 1.56, 0, q * 1.56], UP, null, 'base'); add(gem(0.055, 0.1, 0.08, n < 2 ? 6 : 4, n < 2 ? 0.03 : 0), M.fire, [c * 1.56, 0.42, q * 1.56]); if (n < 2) { add(turn([[0, 0.12], [0.03, 0.09], [0.1, 0.05, 1], [0.095, 0.035]], 6), TOWN.tile, [c * 1.56, 0.44, q * 1.56], UP); add(box(0.5, 0.02, 0.07, 0.004), M.brass, [c * 0.82, 0.15, q * 0.82], [0, -a, 0]); } }
      add(box(0.1, 0.58, 0.17, 0.02), M.cyan, null, null, null, 'sign'); for (const s of [-1, 1]) add(box(0.1, 0.17, 0.205, 0.02), M.cyan, [0, 0, s * 0.187], null, null, 'sign'); add(ring(0.43, 0.036, n < 2 ? 28 : 12, n < 2 ? 6 : 3), M.brass, null, [0, H, 0], null, 'sign'); add(gem(0.1, 0.02, 0.26, 4, 0.02), M.cyan, [0, -0.52, 0], null, null, 'sign'); if (n < 2) add(gem(0.06, 0.13, 0.02, 6, 0.01), M.brass, [0, 0.44, 0], null, null, 'sign');
    }, { radius: 2.2, mid: 0.8, look: { rim: '#1c4a7a', scale: 0.8, bump: 0.012 } }));
  }

  /* ---------------- 코어: 등대의 불 ----------------
     돌 계단 위 화로에서 타는 큰 불. 여덟 살의 놋쇠 우리와 겹겹의 렌즈, 두 겹 기와 지붕이 불을 지킨다.
     체력이 줄면 불이 작아지고, 75·50·25% 에서 금이 번지며 우리와 지붕이 기운다 */
  const HEART = { lens: { c: '#1c4a66', c2: '#8fd8f0', m: 0.1, r: 0.12, g: 0.35, w: 0 }, flame: glow('#ff8a1c', 0.95, { c2: '#ffd070' }), tongue: glow('#ff6a10', 0.9, { c2: '#ffb040' }), white: glow('#fff0c0', 1.5) };
  const HURT = { crack: S('#0b0a0c', 0, 1, 0), ember: glow('#ff6a1a', 1.5) };
  function core() {
    const B = [['base', null, [0, 0, 0]], ['r1', 'base', [0, 3.25, 0]], ['r2', 'base', [0, 3.25, 0]], ['fire', 'base', [0, 1.98, 0]], ['f0', 'fire'], ['f1', 'fire', [0.42, 0, 0.2]], ['f2', 'fire', [-0.32, 0, 0.4]], ['f3', 'fire', [-0.08, 0, -0.5]], ...[0, 1, 2, 3].map((i) => { const a = i * H + PI / 4; return ['w' + i, 'base', [Math.cos(a) * 2.3, 0.7, Math.sin(a) * 2.3], [0, -a, 0]]; }), ['roof', 'base', [0, 5.05, 0]], ['orbit', 'roof', [0, 1.35, 0]], ['k1', 'base'], ['k2', 'base'], ['k3', 'base']];
    const v = make('core', B, (add, n) => {
      const near = n < 2, O = PI / 8, oct = (r, i) => { const a = i * PI / 4 + O; return [Math.cos(a) * r, Math.sin(a) * r, a]; };
      /* 계단과 화로 */
      add(turn([[3.05, 0.24, 1], [3.5, 0.22, 1], [3.6, 0.1], [3.62, 0]], 8, O), TOWN.stone, null, UP); add(turn([[2.5, 0.5, 1], [3.0, 0.48, 1], [3.08, 0.38], [3.1, 0.2]], 8, O), TOWN.stone, null, UP); add(turn([[0, 0.78], [2.42, 0.76, 1], [2.52, 0.66], [2.55, 0.46]], 8, O), TOWN.stone, null, UP); add(turn([[2.05, 0.77], [2.09, 0.795, 1], [2.23, 0.795, 1], [2.27, 0.77]], near ? 28 : 16), M.brass, null, UP); 
      add(turn([[1.0, 1.94, 1], [1.22, 1.86], [1.2, 1.74, 1], [0.86, 1.56], [0.78, 1.3], [0.9, 1.0], [1.2, 0.86], [1.3, 0.76]], 16), M.blue, null, UP); add(turn([[1.2, 1.9], [1.27, 1.86, 1], [1.27, 1.78], [1.18, 1.72, 1]], 16), M.brass, null, UP); add(turn([[0.8, 1.42], [0.84, 1.38, 1], [0.84, 1.26], [0.79, 1.2, 1]], 16), M.brass, null, UP); add(turn([[0, 1.78], [1.04, 1.9]], 16), HURT.ember, null, UP); if (near) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; add(gem(0.075, 0.16, 0.13, 5, 0.01), i % 2 ? M.ivory : M.brass, [Math.cos(a) * 1.02, 1.62, Math.sin(a) * 1.02], [0, -a, -0.45], [0.5, 1, 1]); }
      /* 귀퉁이 네 짝의 우리: 백자 기둥과 놋쇠 살. 금이 가면 짝마다 따로 기운다 */
      for (let j = 0; j < 4; j++) {
        const w = 'w' + j; for (const q of [-1, 1]) { const y = q * PI / 8, c = Math.cos(y), t = Math.sin(y), P = (r, h) => [r * c - 2.3, h - 0.7, r * t]; add(tube([P(2.42, 0.6), P(2.62, 1.9), P(2.56, 3.4), P(2.16, 4.7), P(1.9, 5.15)], [0.2, 0.16, 0.14, 0.13, 0.14], 6, near ? 6 : 4), M.ivory, null, null, null, w); if (n < 3) add(tube([P(2.27, 0.9), P(2.45, 1.9), P(2.39, 3.4), P(2.02, 4.6)], [0.045, 0.045, 0.04, 0.035], 4, 4), TOWN.gold, null, null, null, w); add(box(0.62, 0.34, 0.5, 0.07), M.blue, [2.42 * c - 2.3, 0.1, 2.42 * t], [0, -y, 0], null, w); add(box(0.66, 0.07, 0.54, 0.02), M.brass, [2.42 * c - 2.3, 0.27, 2.42 * t], [0, -y, 0], null, w); if (n < 2) for (const h of [1.9, 3.4]) add(blob(0.2, 0.13, 0.2, 6, 3), M.brass, P(h < 2 ? 2.62 : 2.56, h), null, null, w); }
        for (const [r, h] of [[2.62, 1.9], [2.56, 3.4], [2.12, 4.75]]) { const p = []; const m = near ? 4 : 2; for (let i = 0; i <= m; i++) { const a = -PI / 4 + 0.02 + i / m * (H - 0.04); p.push([r * Math.cos(a) - 2.3, h - 0.7, r * Math.sin(a)]); } add(tube(p, p.map(() => 0.05), 4, m), M.brass, null, null, null, w); }
      }
      /* 렌즈 고리 둘과 불 */
      for (const [b, list] of [['r1', [[1.02, 1.3], [1.42, 1.02]]], ['r2', [[-0.98, 1.52], [-0.64, 1.64]]]]) { const seg = n < 1 ? 24 : near ? 16 : 12; for (const [h, r] of list) { add(turn([[r - 0.05, 0.1], [r + 0.06, 0], [r - 0.05, -0.1]], seg), HEART.lens, [0, h, 0], UP, null, b); add(turn([[r - 0.06, 0.13], [r - 0.02, 0.115, 1], [r - 0.02, 0.09], [r - 0.06, 0.08]], seg), M.brass, [0, h, 0], UP, null, b); } const [[h0, r0], [h1, r1]] = list; if (n < 3) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, c = Math.cos(a), q = Math.sin(a); add(tube([[c * r0, h0 - 0.14, q * r0], [c * r1, h1 + 0.16, q * r1]], [0.035, 0.035], 4, 1), M.brass, null, null, null, b); } }
      add(turn([[0, 2.35], [0.07, 2.0], [0.24, 1.45], [0.46, 0.8], [0.5, 0.36], [0.34, 0.02], [0, -0.12]], 9), HEART.flame, null, UP, null, 'f0'); add(turn([[0, 1.15], [0.12, 0.8], [0.2, 0.4], [0.14, 0.05]], 7), HEART.white, [0, 0.08, 0], UP, null, 'f0'); for (const [f, h, r] of [['f1', 1.5, 0.3], ['f2', 1.25, 0.27], ['f3', 1.65, 0.28]]) add(turn([[0, h], [r * 0.3, h * 0.72], [r, h * 0.3], [r * 0.7, 0.02], [0, -0.08]], 7), HEART.tongue, null, UP, null, f);
      /* 지붕 */
      add(turn([[1.35, 0.16, 1], [2.05, 0.12, 1], [2.1, -0.02], [1.9, -0.1, 1], [1.4, -0.08]], 8, O), M.blue, null, UP, null, 'roof'); add(turn([[0.72, 0.98], [1.0, 0.72], [1.6, 0.38], [2.62, 0.14, 1], [2.58, 0.02, 1], [1.4, 0.06]], 8, O), TOWN.tile, null, UP, null, 'roof'); add(turn([[2.6, 0.2], [2.7, 0.12], [2.58, 0.0]], 8, O), M.brass, null, UP, null, 'roof'); add(turn([[0.66, 1.34], [0.7, 0.86]], 8, O), TOWN.gold, null, UP, null, 'roof'); add(turn([[0.1, 2.06], [0.36, 1.78], [0.8, 1.5], [1.32, 1.36, 1], [1.28, 1.26, 1], [0.6, 1.3]], 8, O), TOWN.tile, null, UP, null, 'roof'); add(turn([[1.3, 1.41], [1.38, 1.34], [1.28, 1.24]], 8, O), M.brass, null, UP, null, 'roof'); add(turn([[0, 3.0], [0.04, 2.84], [0.16, 2.62], [0.06, 2.44], [0.17, 2.3], [0.07, 2.16], [0.22, 2.02], [0.24, 1.94]], 9), M.brass, null, UP, null, 'roof');
      for (let i = 0; i < 8; i++) { const [c, q] = oct(1, i); add(tube([[c * 0.8, 0.95, q * 0.8], [c * 1.62, 0.46, q * 1.62], [c * 2.62, 0.2, q * 2.62], [c * 2.86, 0.42, q * 2.86]], [0.07, 0.07, 0.07, 0.015], n ? 3 : 5, n ? 3 : 5), M.brass, null, null, null, 'roof'); if (near) { add(gem(0.05, 0.07, 0.2, 5, 0.01), i % 2 ? M.white : M.brass, [c * 2.66, -0.14, q * 2.66], null, null, 'roof'); add(box(0.045, 0.5, 0.045, 0.01), M.brass, [c * 0.72, 1.1, q * 0.72], null, null, 'roof'); } }
      add(ring(1.75, 0.05, near ? 36 : 20, 4), M.brass, null, [H, 0, 0], null, 'orbit'); if (n < 3) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; add(gem(0.08, 0.2, 0.2, 5, 0.02), i % 2 ? M.white : M.brass, [Math.cos(a) * 1.75, 0, Math.sin(a) * 1.75], null, null, 'orbit'); }
      /* 금과 부스러기. 앞쪽(+X)이 먼저 상한다 */
      const crack = (b, a0, r, pts) => { const m = pts.length - 1, P = pts.map(([a, h, dr]) => [Math.cos(a0 + a) * (r + (dr || 0)), h, Math.sin(a0 + a) * (r + (dr || 0))]), w = (k, i) => (i === 0 || i === m ? k * 0.15 : k * [1, 0.6, 0.85][i % 3]), q = r > 2 ? 0.05 : 0.066; add(tube(P, P.map((_, i) => w(q, i)), 4, m), HURT.crack, null, null, null, b); if (n < 3) add(tube(P.map(([x, y, z]) => [x * 1.012, y + 0.018, z * 1.012]), P.map((_, i) => w(q * 0.6, i)), 3, m), HURT.ember, null, null, null, b); };
      // 화로의 금은 위에서 아래로, 계단의 금은 안에서 밖으로 번진다
      const bowl = (b, a) => crack(b, a, 0.86, [[0, 1.74, 0.3], [0.1, 1.6, 0.06], [-0.04, 1.46, -0.03], [0.12, 1.34, -0.05], [0.0, 1.2, -0.06], [0.14, 1.06, 0.0], [0.05, 0.9, 0.2]]), stair = (b, a, k) => crack(b, a, 1.5, [[0, 0.77], [0.09 * k, 0.78, 0.25], [-0.03 * k, 0.77, 0.5], [0.06 * k, 0.76, 0.85], [0.01 * k, 0.56, 0.99], [0.07 * k, 0.49, 1.25], [-0.02 * k, 0.46, 1.5], [0.03 * k, 0.25, 1.56], [-0.02 * k, 0.23, 1.85]]);
      bowl('k1', 0.15); stair('k1', -0.5, 1); bowl('k2', 0.8); bowl('k2', -0.75); stair('k2', 0.4, -1.2); stair('k2', 1.5, 1); bowl('k3', -0.3); stair('k3', -0.08, 1.4); stair('k3', -1.1, -1); stair('k3', 0.8, 1);
      for (const [b, a, r, q, h] of [['k2', 0.4, 2.95, 0.3, 0.55], ['k2', 0.52, 3.3, 0.18, 0.3], ['k2', -0.8, 3.2, 0.22, 0.32], ['k3', -0.1, 3.1, 0.4, 0.42], ['k3', 0.12, 3.45, 0.24, 0.2], ['k3', -0.3, 3.5, 0.18, 0.18], ['k3', 1.2, 3.2, 0.3, 0.36]]) add(box(q, q * 0.6, q * 0.85, q * 0.12), a > 0 ? TOWN.stone : TOWN.tile, [Math.cos(a) * r, h, Math.sin(a) * r], [a * 3, a * 7, 0.3 + r], null, b);
    }, { radius: 7, mid: 3.6, max: 4, look: { rim: '#1c4a7a', scale: 0.55, bump: 0.012 } });
    v.life = 1; v.fall = 0; return v;
  }
  // life 는 보이는 체력 0~1, hurt 는 막 맞은 정도, fall 은 꺼지고 무너진 정도
  function burn(v, now, hurt, fall) {
    const b = v.bones, L = v.life, low = 1 - L, big = mix(0.5, 1.18, Math.pow(L, 0.8)) * (1 - fall), duck = 1 - hurt * 0.4, s1 = step(L, 0.78, 0.7), s2 = step(L, 0.53, 0.45), s3 = step(L, 0.28, 0.2), quake = hurt * 0.03;
    b.fire.scale.set(Math.max(0.02, big), Math.max(0.02, big * duck), Math.max(0.02, big)); const lick = (f, q, k) => { f.scale.set(1 + Math.sin(now * 5.3 + q) * 0.07, 1 + Math.sin(now * 7.1 + q * 2) * 0.13 * k + Math.sin(now * 11.7 + q) * 0.07 * k, 1 + Math.cos(now * 4.7 + q) * 0.07); f.rotation.set(Math.sin(now * 3.1 + q) * 0.09 * k, now * 0.5 + q, Math.sin(now * 3.9 + q * 1.7) * 0.09 * k); }; lick(b.f0, 0, 1); lick(b.f1, 1.7, 1.5); lick(b.f2, 3.9, 1.5); lick(b.f3, 5.2, 1.5);
    const spin = mix(0.35, 1, L) * (1 - fall); v.spin = (v.spin || 0) + (now - (v.at || now)) * spin; v.at = now; b.r1.rotation.set(Math.sin(now * 31) * quake + s3 * 0.1, v.spin * 0.45, s2 * 0.05); b.r2.rotation.set(-s2 * 0.12, -v.spin * 0.7, Math.sin(now * 27) * quake * 1.4 + s3 * 0.14); b.r1.position.y = 3.25 + Math.sin(now * 1.3) * 0.05 - fall * 0.9; b.r2.position.y = 3.25 - Math.sin(now * 1.1) * 0.06 - fall * 1.1;
    const lean = [s2 * 0.06 + s3 * 0.05, s3 * 0.09, 0, s1 * 0.025 + s2 * 0.045]; for (let i = 0; i < 4; i++) { b['w' + i].rotation.order = 'YZX'; b['w' + i].rotation.z = -lean[i] - fall * fall * (0.22 + (i % 2) * 0.12) + Math.sin(now * 33 + i) * quake * 0.25; }
    b.roof.position.y = 5.05 - s3 * 0.1 - fall * fall * 2.9; b.roof.rotation.set(s2 * 0.055 + s3 * 0.06 + fall * 0.24, fall * 0.3, -s2 * 0.03 - s3 * 0.06 + Math.sin(now * 29) * quake * 0.3 - fall * 0.16); b.orbit.rotation.set(0.14 * Math.sin(now * 0.7) + low * 0.16, v.spin * 0.6, 0.14 * Math.cos(now * 0.7)); b.orbit.position.y = 1.35 - fall * 0.4;
    b.k1.scale.setScalar(Math.max(0.001, s1)); b.k2.scale.setScalar(Math.max(0.001, s2)); b.k3.scale.setScalar(Math.max(0.001, s3));
  }
  const step = (v, hi, lo) => ease(clamp((hi - v) / (hi - lo)));

  /* ---------------- 장면 ---------------- */
  const SITE = 'void main(){ vec2 q = u * 2.0 - 1.0; float d = length(q); if (d > 1.0) discard; float a = atan(q.y, q.x), w = fwidth(d) * 1.5; float r = smoothstep(0.86 - w, 0.88, d) * smoothstep(0.96, 0.94 - w, d) * step(0.25, fract(a * 0.95493 + time * 0.12)); float r2 = smoothstep(0.62 - w, 0.63, d) * smoothstep(0.66, 0.65 - w, d) * step(0.4, fract(a * 1.90986 - time * 0.2)); float pl = max(smoothstep(0.09, 0.07, abs(q.x)) * step(abs(q.y), 0.34), smoothstep(0.09, 0.07, abs(q.y)) * step(abs(q.x), 0.34)); float pu = smoothstep(0.12, 0.0, abs(d - fract(time * 0.5))) * (1.0 - fract(time * 0.5)); gl_FragColor = vec4(tone * (r + r2 * 0.7 + pl * (0.7 + 0.3 * sin(time * 4.0)) + pu * 0.5 + 0.05) * k, 1.0); }';
  function create(k) {
    const { scene, fx, calm, ctx, beam, V } = k, men = new Map(), pool = [], fallen = [], at = new T.Vector3(); let fight = false;
    const spot = (v, bone, x, y, z) => at.set(x, y, z).applyMatrix4(v.bones[bone].matrixWorld);

    function squad(dt) {
      const g = k.game(), now = k.now(), p = g.p, busy = g.queue.length + g.enemies.length > 0, clear = fight && !busy && !g.over, fx_ = -Math.sin(p.yaw), fz_ = -Math.cos(p.yaw), rate = (n) => Math.min(1, dt * n); fight = busy;
      for (const v of men.values()) v.seenAt = 0;
      for (const a of g.allies) {
        let v = men.get(a.id); if (!v) { v = pool.pop() || soldier(); muster(v, a); men.set(a.id, v); scene.add(v.root); fx.one('flash', a.x, 1.1, a.z, '#ffb45a', { size: calm() ? 0.6 : 1.3, life: 0.35 }); fx.spray('glow', a.x, 0.6, a.z, '#ffc870', 7, { speed: 1.4, life: 0.8, size: 0.06, up: 1.6, jitter: 0.7 }); }
        v.seenAt = 1; const mx = a.x - v.x, mz = a.z - v.z, far = a.show || Math.hypot(a.x - p.x, a.z - p.z); v.x = a.x; v.z = a.z;
        if (dt > 0) { const w = Math.hypot(mx, mz) > 3 ? 0 : 1 / dt; v.vx += (mx * w - v.vx) * rate(12); v.vz += (mz * w - v.vz) * rate(12); }
        const sp = Math.hypot(v.vx, v.vz), moving = sp > 0.35; v.on += ((moving ? 1 : 0) - v.on) * rate(10); v.still = moving ? 0 : v.still + dt; v.hot = Math.max(0, v.hot - dt); v.kick = Math.max(0, v.kick - dt * 6.5); v.hurt = Math.max(0, v.hurt - dt * 3.4); v.born = Math.min(1, v.born + dt * 1.8);
        // 겨눔: 쏜 뒤 잠깐은 총을 어깨에 붙이고 있다. 상체는 표적의 높이를 따라간다
        const want = v.hot > 0 && !moving, face = want ? Math.atan2(-(v.tz - a.z), v.tx - a.x) : a.dir || H; v.yaw += bend(face - v.yaw) * rate(9); v.aim += ((want ? 1 : 0) - v.aim) * rate(want ? 15 : 4); v.pitch += ((want ? Math.max(-0.5, Math.min(0.9, Math.atan2(v.ty - 1.35, Math.max(1.5, Math.hypot(v.tx - a.x, v.tz - a.z))))) : 0) - v.pitch) * rate(8);
        if (a.hp < v.hp - 0.5) { v.hurt = 1; v.hurtSide = Math.random() < 0.5 ? -1 : 1; fx.spray('spark', a.x, 1.25, a.z, '#ffd08a', 6, { speed: 4.5, life: 0.35, size: 0.016, grav: 9, up: 1 }); } v.hp = a.hp;
        // 내 앞을 가리면: 멈춰 있는 병사는 무릎을 꿇어 머리 위로 길을 터 주고, 코앞이면 윤곽만 남기고 비쳐 보인다
        const rx = a.x - p.x, rz = a.z - p.z, ahead = rx * fx_ + rz * fz_, off = Math.abs(rx * fz_ - rz * fx_), alive = !p.dead; if (alive && v.still > 0.35 && ahead > 1 && ahead < 14 && off < 0.5 + ahead * 0.13) v.kneelT = 3; else v.kneelT = Math.max(0, v.kneelT - dt);
        const down = !moving && v.cheer <= 0 && (v.kneelT > 0 || (v.habit === 1 && v.aim > 0.5)); v.kneel += ((down ? 1 : 0) - v.kneel) * rate(down ? 5 : 6);
        const thin = alive && ahead > 0 ? clamp((4.4 - 1.5 * v.kneel - far) / 1.1) * clamp(2.2 - off / 0.55) * 0.86 : 0; v.thin += (thin - v.thin) * rate(7); v.u.uThin.value = v.thin < 0.02 ? 0 : v.thin;
        // 웨이브를 막으면 저마다 조금씩 늦게 총을 들거나, 가슴에 손을 얹거나, 손을 흔든다
        if (clear) { v.wait = 0.15 + ((v.seed * 3.7) % 1) * 1.1; v.joy = 1.5 + ((v.seed * 5.3) % 1) * 0.5; } if (v.wait > 0) { v.wait -= dt; if (v.wait <= 0 && !busy) v.cheer = v.joy; } v.cheer = busy ? 0 : Math.max(0, v.cheer - dt);
        if ((v.lookT -= dt) < 0) { v.lookT = rnd(1.2, 4.5); v.lookTo = Math.random() < 0.35 ? 0 : rnd(-0.75, 0.75); } v.look += ((moving ? 0 : v.lookTo) - v.look) * rate(4);
        const c = Math.cos(v.yaw), s = Math.sin(v.yaw), u = v.u; walk(v, dt, sp, c, s); v.root.position.set(a.x, 0, a.z); v.root.rotation.y = v.yaw; v.mesh.castShadow = far < 18; v.detail(far < 4.6 ? far : far * 1.5); v.near = far > 7 ? 13.1 : 7.1; /* 그림자는 한 단계 단순한 모양으로 */ halo(v, far); if (v.seen || far < 18) pose(v, now, c, s);
        u.uGone.value = v.born < 1 ? 1 - ease(v.born) : 0; u.uFlash.value.set(1, 0.85, 0.6, Math.max(0, v.hurt - 0.55) * (calm() ? 0.12 : 0.34)); u.uPower.value = 1 + Math.sin(now * 7 + v.seed) * 0.05 + Math.sin(now * 17.3 + v.seed * 3) * 0.04;
        if (v.seen && far < 60 && v.posed) { const q = spot(v, 'lamp', 0, 0.01, 0), w = clamp((far - 5) / 25); fx.put('glow', q.x, q.y, q.z, (0.46 + 0.4 * w) * (1 - v.thin), w > 0.3 ? '#8a4a10' : '#56300a'); } v.posed = true;
      }
      for (const [id, v] of men) if (!v.seenAt) {
        men.delete(id); v.posed = false; v.fall = 0; v.gone = 0; v.dead = v.a.hp <= 0; v.side = v.hurtSide || 1; v.hurt = v.kick = v.cheer = 0; v.on = 0; v.u.uThin.value = 0; fallen.push(v);
        if (v.dead) { fx.spray('spark', v.x, 1.2, v.z, '#ffd08a', 12, { speed: 5, life: 0.5, size: 0.02, grav: 10 }); fx.spray('smoke', v.x, 1, v.z, '#5a6070', 3, { speed: 1, life: 1, size: 0.5, drag: 2 }); }
      }
      // 쓰러진 병사: 무릎이 꺾이고 앞으로 넘어진 뒤 등불이 꺼지고, 불씨가 되어 떠오른다. 교대하는 병사는 선 채로 사라진다
      for (let i = fallen.length - 1; i >= 0; i--) {
        const v = fallen[i], u = v.u, c = Math.cos(v.yaw), s = Math.sin(v.yaw); v.gone += dt; const t = v.gone, end = v.dead ? 2.9 : 0.6; if (v.dead) { const was = v.fall; v.fall = t; v.aim = Math.max(0, v.aim - dt * 4); if (was < 0.78 && t >= 0.78) { k.dust(v.x + c * 0.6, v.z - s * 0.6, 0.7); } u.uPower.value = t < 0.5 ? 1 : t < 1.3 ? (Math.sin(t * 47) > 0.1 ? 0.75 : 0.15) * (calm() ? 0.6 : 1) : 0.03; }
        u.uFlash.value.w = 0; u.uGone.value = ease(clamp((t - (v.dead ? 1.9 : 0)) / (v.dead ? 1 : 0.6))); pose(v, k.now(), c, s); v.detail(Math.hypot(v.x - g.p.x, v.z - g.p.z)); if (u.uGone.value > 0 && Math.random() < dt * 15) fx.one('glow', v.x + c * rnd(-0.3, 0.8) + rnd(-0.2, 0.2), v.dead ? rnd(0.1, 0.4) : rnd(0.3, 1.6), v.z - s * rnd(-0.3, 0.8) + rnd(-0.2, 0.2), '#ffc25a', { v: [rnd(-0.2, 0.2), rnd(0.8, 1.7), rnd(-0.2, 0.2)], life: 1.1, size: 0.05 });
        if (t >= end) { scene.remove(v.root); v.fall = 0; pool.push(v); fallen.splice(i, 1); }
      }
    }
    /* 포탑과 터 */
    const yard = [], spare = [], stock = [[], [], []]; let ringMat = null;
    const take = (lv) => { const v = stock[lv - 1].pop() || hot(turret(lv)); v.kicks.fill(0); v.u.uGone.value = v.u.uThin.value = v.veil = v.u.uFlash.value.w = 0; v.u.uPower.value = 1; v.posed = false; scene.add(v.root); return v; }, drop = (v) => { scene.remove(v.root); stock[v.lv - 1].push(v); };
    function ground(pad, i) {
      ringMat = ringMat || k.light(SITE, k.uni('#2ab8ff', 1)); const q = spare.pop() || {}, base = q.base || plinth(), mark = q.mark || new T.Mesh(k.geo.quad, ringMat); base.root.position.set(pad.x, 0, pad.z); base.mesh.castShadow = false; mark.position.set(pad.x, 0.19, pad.z); mark.scale.setScalar(1.75); scene.add(base.root, mark);
      return { i, base, mark, lv: 0, v: null, old: null, ghost: null, show: 0, t: 0, sign: 0, on: 0.1, yaw: H, aim: 0, pitch: 0, hot: 0, last: pad.aim, next: 0, ty: 1 };
    }
    function pads(dt) {
      const g = k.game(), now = k.now(), p = g.p, rate = (n) => Math.min(1, dt * n);
      g.pads.forEach((pad, i) => {
        const o = yard[i] || (yard[i] = ground(pad, i)), far = Math.hypot(pad.x - p.x, pad.z - p.z), open = !pad.lv && F.padOpen(g, pad), rich = p.credits >= F.turretCost(pad), b = o.base, sg = b.bones.sign;
        // 빈 터: 지을 수 있으면 등과 표지가 켜지고, 다가가면 지어질 포탑의 윤곽이 비친다
        o.sign += ((open ? (rich ? 1.1 : 0.8) : 0) - o.sign) * rate(6); o.on += ((open ? (rich ? 1.15 : 0.6) : pad.lv ? 1 : 0.06) - o.on) * rate(4); b.u.uPower.value = o.on * (open ? 0.9 + Math.sin(now * 3 + i) * 0.1 : 1); o.mark.visible = open && far < 70; b.detail(far * 1.3); halo(b, far * 0.6);
        if (open && b.seen && far > 5 && far < 70) fx.put('glow', pad.x, sg.position.y, pad.z, (0.9 + clamp((far - 9) / 26) * 1.1) * o.sign, rich ? '#0c4a74' : '#0a2436');
        const near = open && far < 8.5 && !p.dead; o.show += ((near ? 1 : 0) - o.show) * rate(near ? 5 : 8); sg.scale.setScalar(Math.max(0.001, o.sign * (1 + clamp((far - 9) / 26) * 1.1))); sg.position.y = mix(1.55 + clamp((far - 9) / 26) * 0.4, 3.0, o.show) + Math.sin(now * 2 + i) * 0.07; sg.rotation.y = Math.atan2(-(p.z - pad.z), p.x - pad.x);
        if (o.show > 0.03 && !pad.lv) { if (!o.ghost) { o.ghost = take(1); o.ghost.root.position.set(pad.x, 0.14, pad.z); o.ghost.mesh.castShadow = false; } const q = o.ghost; stand(q, now, 1, { yaw: H, pitch: 0, aim: 0 }); q.detail(far); q.u.uThin.value = 0.7 + Math.sin(now * 2.6) * 0.05; q.u.uGone.value = 1 - clamp(o.show * 1.15); q.u.uPower.value = 0.7; if (rich) q.u.uFlash.value.set(0.12, 0.6, 1, 0.5); else q.u.uFlash.value.set(0.35, 0.36, 0.4, 0.5); } else if (o.ghost) { drop(o.ghost); o.ghost = null; }
        // 단계가 바뀌면 옛 포탑은 접혀 들어가고 새 포탑이 펴진다
        if (o.lv !== pad.lv) { if (o.old) drop(o.old); o.old = o.v; o.v = null; o.fold = 0; if (o.old && !pad.lv) { drop(o.old); o.old = null; } if (pad.lv) { o.v = take(pad.lv); o.v.root.position.set(pad.x, 0.14, pad.z); o.t = o.old ? -0.24 : 0; o.next = 0; } o.lv = pad.lv; }
        if (o.old) { o.fold += dt; const q = o.old, e = clamp(o.fold / 0.24); stand(q, now, 1 - e * 0.75, o); q.u.uFlash.value.set(1, 0.8, 0.45, e * (calm() ? 0.25 : 0.7)); if (e >= 1) { drop(q); o.old = null; } }
        const v = o.v; if (!v) return;
        const was = o.t; o.t = Math.min(1, o.t + dt / 1.05); const t = Math.max(0, o.t), a = (y) => rnd(0, TAU); v.root.visible = o.t >= 0;
        if (t < 1 && far < 60) {
          if (was < 0.42 && t >= 0.42) { for (let n = 0; n < v.def.legs; n++) { const q = (n + 0.5) / v.def.legs * TAU; k.dust(pad.x + Math.cos(q) * v.def.R, pad.z + Math.sin(q) * v.def.R, 0.8); } ctx.shake(k.near(pad.x, pad.z, 5) * 0.22, 0); fx.wave(pad.x, 0.2, pad.z, 3.4, '#ffb45a', 0.5); }
          if (was < 0.8 && t >= 0.8) { const y = [2.2, 2.9, 3.0][pad.lv - 1]; fx.one('flash', pad.x, y, pad.z, pad.lv === 3 ? '#ffd88a' : '#8ad8ff', { size: calm() ? 1 : 2.4, life: 0.3 }); fx.spray('glow', pad.x, y, pad.z, '#ffc870', 12, { speed: 2.4, life: 0.9, size: 0.09, up: 1.4 }); fx.wave(pad.x, 0.2, pad.z, 5 + pad.lv, '#ffcf7a', 0.7); }
          if (t > 0.05 && t < 0.78 && Math.random() < dt * 34) { const q = a(), r = rnd(0.2, 0.9); fx.spray('spark', pad.x + Math.cos(q) * r, rnd(0.5, 0.6 + t * 2.4), pad.z + Math.sin(q) * r, '#ffd08a', 4, { speed: 4, life: 0.4, size: 0.016, grav: 10, up: 1.5 }); }
        }
        // 겨눔: 표적이 있으면 재빨리, 없으면 앞을 천천히 살핀다. 쏠 때마다 포신이 번갈아 물러난다
        if (pad.aim !== o.last) { o.last = pad.aim; o.hot = Math.max(o.hot, 0.9); } o.hot = Math.max(0, o.hot - dt); const live = o.hot > 0; o.aim += ((live ? 1 : 0) - o.aim) * rate(live ? 9 : 2); o.yaw += bend((live ? pad.aim : H + Math.sin(now * 0.34 + i * 1.9) * 0.75) - o.yaw) * rate(live ? 13 : 1.6); o.pitch += ((live ? o.tilt || 0 : Math.sin(now * 0.5 + i) * 0.05) - o.pitch) * rate(8);
        let heat = 0; for (let n = 0; n < 3; n++) { v.kicks[n] = Math.max(0, v.kicks[n] - dt * (n ? 5 : 4.4)); heat += v.kicks[n]; }
        v.mesh.castShadow = far < 34; v.detail(far * 1.25); halo(v, far * 0.7); if (v.seen || far < 24 || !v.posed) stand(v, now, t, o); v.posed = true;
        const lit = clamp((t - 0.78) / 0.12); v.u.uPower.value = lit ? lit * (1 + heat * 0.35 + Math.sin(now * 6 + i) * 0.04 + (1 - t) * 2.5) : 0.03; const veil = 1 - 0.75 * K.veil(v, dt, g, pad.x, pad.z, 0.75 + pad.lv * 0.15, [2.4, 3.3, 4.3][pad.lv - 1], t >= 1); v.u.uFlash.value.set(1, 0.85, 0.55, t < 0.95 && o.lv > 1 ? clamp(1 - t * 2.6) * (calm() ? 0.2 : 0.6) : 0);
        if (v.seen && lit && far < 70) { const w = (0.8 + clamp((far - 8) / 40) * 0.9) * veil, y = [2.2, 2.8, 2.9][pad.lv - 1]; if (pad.lv === 1) { const q = spot(v, 'arm', 0.42, 0, 0); fx.put('glow', q.x, q.y, q.z, w, '#0a3a5c'); } else fx.put('glow', pad.x - Math.cos(o.yaw) * 0.15, y + 0.14, pad.z + Math.sin(o.yaw) * 0.15, w * (pad.lv === 3 ? 1.9 : 1.2), '#5a340c'); }
      });
    }
    function turretShot(e) {
      const g = k.game(), i = g.pads.findIndex((p) => Math.abs(p.x - e.x) < 0.1 && Math.abs(p.z - e.z) < 0.1), o = yard[i], v = o && o.v; if (!v) return e.x === 0 && e.z === F.CORE_Z ? coreShot(e) : false;
      const n = o.next % v.def.guns.length, [y, z, , len] = v.def.guns[n], big = v.lv === 3 && n === 0, b = V(e.tx, e.ty, e.tz), at0 = Math.atan2(-(e.tz - e.z), e.tx - e.x); o.next++; v.kicks[n] = 1; o.hot = 1.3; o.tilt = Math.max(-0.45, Math.min(0.75, Math.atan2(e.ty - 2.3, Math.max(2, Math.hypot(e.tx - e.x, e.tz - e.z)))));
      const ok = v.posed && v.seen && o.t >= 1 && Math.abs(bend(at0 - o.yaw)) < 0.5, a = ok ? spot(v, 'b' + n, len + 0.04, y, z).clone() : V(e.x + Math.cos(at0) * 1.7, 2.3, e.z - Math.sin(at0) * 1.7), d = b.clone().sub(a).normalize(), c = v.lv === 3 ? '#ffc86a' : '#5ac8ff';
      beam(a, b, big ? 0.085 : 0.05, big ? '#ffb24a' : '#3ac0ff', big ? 0.16 : 0.1); fx.one('flash', a.x + d.x * 0.2, a.y + d.y * 0.2, a.z + d.z * 0.2, c, { size: (calm() ? 0.5 : 1) * (big ? 1.2 : 0.75), life: 0.08 }); fx.spray('spark', a.x, a.y, a.z, '#ffd08a', big ? 6 : 3, { speed: 8, life: 0.2, size: 0.015, dir: [d.x, d.y, d.z], cone: 0.35 }); fx.spray('smoke', a.x, a.y, a.z, '#6a7488', 1, { speed: 0.6, life: 0.6, size: 0.3, up: 0.7, drag: 2 }); fx.spray('spark', b.x, b.y, b.z, c, big ? 6 : 3, { speed: 6, life: 0.28, size: 0.016, grav: 8 }); return true;
    }

    /* 코어 */
    let heart = null, veil = null, pain = 0;
    function hearth(dt) {
      const g = k.game(), now = k.now(), Z = F.CORE_Z, far = Math.hypot(g.p.x, g.p.z - Z), hp = clamp(g.core.hp / g.core.max), rate = (n) => Math.min(1, dt * n);
      if (!heart) { heart = hot(core()); heart.root.position.set(0, 0, Z); heart.root.rotation.y = H; scene.add(heart.root); heart.life = hp; } const v = heart; if (v.fresh) { v.life = hp; v.fresh = false; }
      v.life += (hp - v.life) * rate(3); pain = Math.max(0, pain - dt * 2.6); if (hp <= 0 && g.over && !g.over.win) {
        const was = v.fall; v.fall = Math.min(1, v.fall + dt / 1.7); const past = (t) => was < t && v.fall >= t;
        if (past(0.02)) { fx.spray('glow', 0, 3, Z, '#ffc25a', 26, { speed: 3, life: 1.8, size: 0.1, up: 2.4, jitter: 1 }); fx.spray('smoke', 0, 3, Z, '#4a4446', 7, { speed: 1, life: 2.4, size: 1.5, up: 2, drag: 1.5 }); fx.wave(0, 0.1, Z, 9, '#ffb45a', 0.9); ctx.shake(0.5, 0); }
        if (past(0.66)) { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; k.dust(Math.cos(a) * 2.9, Z + Math.sin(a) * 2.9, 1.6); } fx.shards(0, 2.4, Z, '#8a8272', 14, 6, 0.4); fx.shards(0, 3, Z, '#24395c', 8, 6, 0.5); ctx.shake(0.9, 0); if (ctx.sound) ctx.sound('land', { x: 0, z: Z }); }
      } else v.fall = 0;
      v.mesh.castShadow = g.p.z > Z - 30; v.detail(Math.max(2.5, far - 3)); if (v.seen || !v.posed) burn(v, now, pain, ease(v.fall)); v.posed = true;
      const L = v.life * (1 - v.fall), flick = 1 + Math.sin(now * 9.1) * 0.03 + Math.sin(now * 23) * 0.02 - pain * 0.25 - (L < 0.3 ? (calm() ? 0.06 : 0.16) * (Math.sin(now * 13) * Math.sin(now * 5.1) > 0.3 ? 1 : 0) : 0), p = mix(0.22, 1, Math.pow(L, 0.85)) * (v.fall ? 1 - v.fall * 0.95 : 1) * flick; v.u.uPower.value = p; v.u.uFlash.value.set(1, 0.7, 0.35, Math.max(0, pain - 0.5) * (calm() ? 0.08 : 0.22));
      if (ctx.hearth) ctx.hearth(p, L); if (!veil) veil = k.dome(5.2, '#ffb04a', 0.5); veil.hit = Math.max(veil.hit, pain * 0.8); k.showDome(veil, 0, 0, Z, pain > 0.3 && hp > 0, dt);
      if (!v.seen) return; const y = 2.35 + 0.85 * L; fx.put('glow', 0, y, Z, (2.6 + 3 * L) * (1 - v.fall), L > 0.4 ? '#4a2206' : '#3a1404'); if (Math.random() < dt * (3 + 7 * L)) fx.one('glow', rnd(-0.4, 0.4), rnd(2.6, 3 + 1.4 * L), Z + rnd(-0.4, 0.4), '#ffb85a', { v: [rnd(-0.4, 0.4), rnd(1.2, 2.4), rnd(-0.4, 0.4)], life: 1.6, size: 0.07 });
      if (hp < 0.5 && Math.random() < dt * (hp < 0.25 ? 7 : 3)) { const a = rnd(0, TAU); fx.spray('smoke', Math.cos(a) * 1.8, rnd(1, 5), Z + Math.sin(a) * 1.8, '#3a3a44', 1, { speed: 0.5, life: 1.8, size: 0.9, up: 1.8 }); if (hp < 0.25) fx.spray('fire', Math.cos(a) * 2.5, rnd(0.9, 2), Z + Math.sin(a) * 2.5, '#ff7a2a', 1, { speed: 0.4, life: 0.6, size: 0.5, up: 1.2 }); }
    }
    function coreHit() {
      pain = 1; const x = rnd(-2.2, 2.2), Z = F.CORE_Z; fx.spray('spark', x, rnd(1.4, 3.4), Z - 2.7, '#ffb04a', 9, { speed: 8, life: 0.6, size: 0.025, grav: 11, up: 2 }); fx.shards(x, 2.2, Z - 2.6, '#8a8272', 3, 4, 0.16); fx.spray('fire', x, 2, Z - 2.8, '#ff7a2a', 2, { speed: 1, life: 0.4, size: 0.6 }); fx.spray('smoke', x, 1.4, Z - 2.8, '#5a5450', 1, { speed: 0.8, life: 1.2, size: 0.8, up: 1 });
    }
    function coreShot(e) { const b = V(e.tx, e.ty, e.tz), a = V(0, 3.3, F.CORE_Z), d = b.clone().sub(a).normalize(); a.addScaledVector(d, 1.7); beam(a, b, 0.07, '#ffb24a', 0.14); fx.one('flash', a.x, a.y, a.z, '#ffd88a', { size: calm() ? 0.6 : 1.3, life: 0.1 }); fx.spray('spark', b.x, b.y, b.z, '#ffc86a', 4, { speed: 6, life: 0.3, size: 0.016, grav: 8 }); return true; }

    // 병사가 쏜 순간: 총구에서 빛줄기가 나간다. 아군의 것이 아니면 false
    function shot(e) {
      if (e.turret) return turretShot(e);
      let v = null, d = 1.2; for (const m of men.values()) { const q = Math.hypot(m.x - e.x, m.z - e.z); if (q < d) { d = q; v = m; } } if (!v) return false;
      Object.assign(v, { kick: 1, hot: 1.7, tx: e.tx, ty: e.ty, tz: e.tz }); const ok = v.posed && v.seen && v.aim > 0.5, a = ok ? spot(v, 'gun', 0.68, 0.036, 0).clone() : V(e.x + Math.cos(v.yaw) * 0.75, 1.35 - 0.36 * v.kneel, e.z - Math.sin(v.yaw) * 0.75), b = V(e.tx, e.ty, e.tz), n = b.clone().sub(a).normalize();
      beam(a, b, 0.026, '#3ac0ff', 0.1); fx.one('flash', a.x + n.x * 0.1, a.y + n.y * 0.1, a.z + n.z * 0.1, '#7ad8ff', { size: calm() ? 0.2 : 0.36, life: 0.07 }); fx.spray('spark', a.x, a.y, a.z, '#ffd08a', 2, { speed: 5, life: 0.16, size: 0.01, dir: [n.x, n.y, n.z], cone: 0.4 }); fx.spray('spark', b.x, b.y, b.z, '#3ac0ff', 3, { speed: 5, life: 0.25, size: 0.014, grav: 8 }); return true;
    }
    return {
      samples: () => [k.light(SITE, k.uni('#fff', 1))], shot, coreHit, sync(dt) { squad(dt); pads(dt); hearth(dt); },
      reset() { for (const v of [...men.values(), ...fallen]) { scene.remove(v.root); v.fall = 0; v.posed = false; pool.push(v); } men.clear(); fallen.length = 0; fight = false; for (const o of yard) { for (const v of [o.v, o.old, o.ghost]) if (v) drop(v); scene.remove(o.base.root, o.mark); spare.push(o); } yard.length = 0; pain = 0; if (heart) { heart.fresh = true; heart.fall = 0; } },
    };
  }

  root.NF_FPS_ALLIES = { M, make, soldier, muster, walk, pose, limb, turret, stand, plinth, core, burn, create, warm() { for (const v of [soldier(), turret(1), turret(2), turret(3), plinth(), core()]) K.forget(v); } };
})(window);
