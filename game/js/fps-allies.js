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
      add(blob(0.13, 0.13, 0.165, 9, 6), M.cloth, null, null, null, 'waist'); add(turn([[0.135, 0.05], [0.162, 0.036, 1], [0.162, -0.036], [0.135, -0.05, 1]], 11), M.hide, [0, 0.03, 0], UP, [0.9, 1.1, 1], 'waist'); add(box(0.03, 0.075, 0.085, 0.012), M.brass, [0.142, 0.03, 0], null, null, 'waist');
      add(box(0.085, 0.12, 0.075, 0.02), M.hide, [-0.05, -0.04, 0.19], [0.1, 0, 0], null, 'waist'); add(box(0.09, 0.03, 0.082, 0.01), M.brass, [-0.05, 0.012, 0.192], [0.1, 0, 0], null, 'waist'); add(turn([[0.02, 0.07], [0.038, 0.055, 1], [0.038, -0.07], [0.02, -0.08, 1]], 7), M.steel, [0.07, -0.05, 0.175], UP, null, 'waist');
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) add(box(0.17, 0.115, 0.024, 0.01), M.blue, [-0.02, -0.06 - i * 0.095, s * (0.175 + i * 0.016)], [s * -0.16, 0, 0], null, 'waist');
      for (const [s, k] of SIDES) { const b = 'k' + k; for (let i = 0; i < 3; i++) { add(box(0.024, 0.118, 0.152, 0.01), M.blue, [0.022 + i * 0.012, -0.055 - i * 0.098, 0], [0, 0, 0.1], null, b); if (n < 1) for (const q of [-0.05, 0, 0.05]) add(stud, M.brass, [0.037 + i * 0.012, -0.075 - i * 0.098, q], [0, 0, -H], null, b); } add(box(0.028, 0.02, 0.158, 0.006), M.brass, [0.052, -0.315, 0], [0, 0, 0.1], null, b); }
      for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) add(box(0.024, 0.128, 0.148, 0.01), M.blue, [-0.014 - i * 0.012, -0.06 - i * 0.106, s * 0.077], [0, 0, -0.1], null, 'kb'); add(box(0.028, 0.02, 0.152, 0.006), M.brass, [-0.046, -0.34, s * 0.077], [0, 0, -0.1], null, 'kb'); }
      add(blob(0.045, 0.04, 0.035, 7, 5), M.sash, [0.03, 0.03, -0.185], null, null, 'waist'); add(box(0.075, 0.23, 0.016, 0.005), M.sash, [0, -0.1, 0], null, null, 's1'); add(box(0.082, 0.21, 0.014, 0.005), M.sash, [0, -0.09, 0], null, null, 's2'); add(box(0.086, 0.025, 0.018, 0.005), M.brass, [0, -0.19, 0], null, null, 's2');
      /* 몸통 */
      if (n < 3) add(blob(0.135, 0.25, 0.175, 9, 7), M.cloth, [0, 0.16, 0], null, null, 'chest'); add(slab([[0.105, 0.03], [0.165, 0.12], [0.19, 0.235], [0.155, 0.345], [0.07, 0.395], [-0.03, 0.385], [-0.03, 0.05]], 0.37, 0.062, 0.5), M.ivory, null, FWD, null, 'chest'); add(box(0.022, 0.24, 0.03, 0.008), M.brass, [0.186, 0.215, 0], [0, 0, 0.02], null, 'chest'); add(slab([[-0.02, 0.05], [-0.02, 0.38], [-0.1, 0.375], [-0.165, 0.27], [-0.155, 0.12], [-0.11, 0.03]], 0.36, 0.055, 0.5), M.coat, null, FWD, null, 'chest');
      for (let i = 0; i < 2; i++) add(slab([[0.115 - i * 0.006, -0.05], [0.15 - i * 0.006, -0.035], [0.14 - i * 0.006, 0.045], [-0.1, 0.045], [-0.125, -0.04]], 0.315 - i * 0.012, 0.03), M.coat, [0, 0.0 - i * 0.075, 0], FWD, null, 'chest');
      add(turn([[0.075, 0.06], [0.105, 0.05, 1], [0.15, -0.02], [0.12, -0.05]], 10), M.hide, [0.005, 0.385, 0], UP, [1, 1.15, 1], 'chest'); add(gem(0.032, 0.062, 0.036, 5, 0.004), M.brass, [0.178, 0.275, -0.085], null, [0.5, 1, 1], 'chest'); add(tube([[0.04, 0.4, 0.14], [0.17, 0.315, 0.1], [0.192, 0.18, -0.03], [0.14, 0.02, -0.15]], [0.019, 0.019, 0.019, 0.019], 5, 7), M.hide, null, null, null, 'chest');
      /* 지게와 등롱 */
      for (const s of [-1, 1]) add(tube([[-0.165, -0.1, s * 0.13], [-0.175, 0.16, s * 0.125], [-0.2, 0.44, s * 0.1]], [0.015, 0.016, 0.012], 6, 4), M.wood, null, null, null, 'chest'); add(box(0.024, 0.03, 0.27, 0.008), M.wood, [-0.18, 0.36, 0], null, null, 'chest'); add(turn([[0.04, 0.17], [0.056, 0.155], [0.056, -0.155], [0.04, -0.17]], 8), M.wrap, [-0.215, -0.09, 0], null, null, 'chest'); for (const s of [-1, 1]) add(turn([[0.06, 0.012], [0.06, -0.012]], 8), M.hide, [-0.215, -0.09, s * 0.09], null, null, 'chest');
      add(turn([[0.06, -0.1], [0.108, -0.105, 1], [0.112, -0.135], [0.07, -0.15, 1]], 6, 0.52), M.brass, null, UP, null, 'lamp'); add(turn([[0.075, 0.125], [0.092, 0.06], [0.094, -0.04], [0.08, -0.105]], 6, 0.52), M.fire, null, UP, null, 'lamp');
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, c = Math.cos(a), q = Math.sin(a); if (c < 0.6 || near) add(tube([[c * 0.086, 0.13, q * 0.086], [c * 0.105, 0.02, q * 0.105], [c * 0.092, -0.11, q * 0.092]], [0.009, 0.009, 0.009], 4, 3), M.brass, null, null, null, 'lamp'); }
      add(turn([[0, 0.265], [0.02, 0.25], [0.034, 0.215], [0.09, 0.165], [0.172, 0.14, 1], [0.165, 0.122, 1], [0.05, 0.125]], 6, 0.52), M.blue, null, UP, null, 'lamp'); add(turn([[0.171, 0.146], [0.178, 0.138], [0.171, 0.126]], 6, 0.52), M.brass, null, UP, null, 'lamp'); add(turn([[0, 0.325], [0.012, 0.315], [0.022, 0.29], [0.012, 0.262]], 6), M.brass, null, UP, null, 'lamp');
      /* 투구 */
      add(blob(0.1, 0.125, 0.092, 9, 7), M.dark, [0.012, 0.09, 0], null, null, 'head'); add(turn([[0.02, 0.325], [0.05, 0.297], [0.105, 0.225], [0.136, 0.15], [0.138, 0.125]], 8, PI / 8), M.blue, [0, 0.024, 0], UP, [1.1, 1, 1], 'head'); add(turn([[0.13, 0.142], [0.196, 0.098, 1], [0.194, 0.084, 1], [0.128, 0.112]], 8, PI / 8), M.blue, [0, 0.024, 0], UP, [1.1, 1, 1], 'head'); add(turn([[0.194, 0.106], [0.205, 0.094], [0.194, 0.08]], 8, PI / 8), M.brass, [0, 0.024, 0], UP, [1.1, 1, 1], 'head');
      add(turn([[0.133, 0.182], [0.146, 0.17], [0.146, 0.14], [0.137, 0.13]], 8, PI / 8), M.ivory, [0, 0.024, 0], UP, [1.1, 1, 1], 'head'); add(turn([[0, 0.425], [0.009, 0.41], [0.027, 0.38], [0.012, 0.352], [0.034, 0.33], [0.052, 0.3]], 8), M.brass, [0, 0.024, 0], UP, null, 'head'); for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU, c = Math.cos(a) * 1.1, q = Math.sin(a); if (near) add(tube([[c * 0.143, 0.16, q * 0.143], [c * 0.109, 0.228, q * 0.109], [c * 0.05, 0.3, q * 0.05]], [0.0075, 0.0075, 0.0055], 4, 3), M.brass, [0, 0.024, 0], null, null, 'head'); }
      add(gem(0.03, 0.062, 0.03, 5, 0.004), M.white, [0.15, 0.212, 0], [0, 0, 0.42], [0.45, 1, 1], 'head');
      for (let i = 0; i < 3; i++) add(plate(0.1, 0.118 + i * 0.02, 0.126 + i * 0.022, 0.75, 2.3, 1.45, 0.1, 9, 3), M.blue, [-0.004, 0.07 - i * 0.05, 0], [0, 0, H], null, 'head');
      add(tube([[0.075, 0.068, -0.078], [0.125, 0.068, 0], [0.075, 0.068, 0.078]], [0.014, 0.017, 0.014], 5, 6), glow('#3ad0ff', 1.9), null, null, null, 'head'); add(slab([[0.126, 0.044], [0.144, 0.008], [0.112, -0.045], [0.04, -0.035], [0.05, 0.044]], 0.124, 0.026), M.ivory, null, FWD, null, 'head'); if (near) for (const q of [-0.026, 0, 0.026]) add(box(0.006, 0.04, 0.01, 0), M.dark, [0.137, -0.002, q], [0, 0, -0.35], null, 'head');
      /* 다리 */
      for (const [s, k] of SIDES) {
        add(tube([[0, 0.03, 0], [0.012, -0.2, 0], [0, -0.44, 0]], [0.108, 0.1, 0.078], 8, 4), M.cloth, null, null, null, 't' + k); add(turn([[0.099, 0.017], [0.099, -0.017]], 8), M.hide, [0.008, -0.33, 0], UP, null, 't' + k);
        add(tube([[0, 0, 0], [-0.022, -0.15, 0], [0, -0.41, 0]], [0.076, 0.09, 0.064], 8, 4), M.wrap, null, null, null, 's' + k); add(plate(0.08, 0.088, 0.08, 0.3, 2.8, 1.35, 0.14, 7, 4), M.ivory, [0.005, 0.005, 0], [0, 0, -H], null, 's' + k); add(stud, M.brass, [0.096, 0.005, 0], [0, 0, -H], 1.5, 's' + k);
        add(slab([[0.052, -0.075], [0.102, -0.12], [0.094, -0.22], [0.078, -0.37], [0.03, -0.385], [-0.02, -0.24], [-0.015, -0.1]], 0.152, 0.032, 0.7), M.ivory, null, FWD, null, 's' + k); for (const y of [-0.17, -0.31]) add(turn([[0.096 + y * 0.03, 0.015], [0.096 + y * 0.03, -0.015]], 8), M.hide, [0.0, y, 0], UP, null, 's' + k); add(slab([[-0.075, -0.07], [-0.118, -0.14], [-0.108, -0.25], [-0.07, -0.33], [-0.05, -0.2]], 0.1, 0.02, 0.6), M.coat, null, FWD, null, 's' + k);
        add(slab([[-0.085, -0.06], [0.175, -0.062], [0.185, -0.035], [0.15, -0.005], [0.075, 0.02], [0.055, 0.085], [-0.065, 0.085], [-0.085, 0.0]], 0.118, 0.026, 0.6), M.hide, null, FWD, null, 'o' + k); add(box(0.3, 0.03, 0.132, 0.008), M.dark, [0.045, -0.071, 0], null, null, 'o' + k); add(blob(0.066, 0.046, 0.062, 7, 5), M.ivory, [0.125, -0.033, 0], null, null, 'o' + k);
      }
      /* 팔: 왼쪽 어깨에 세 겹, 오른쪽에 두 겹 */
      for (const [s, k] of SIDES) {
        const L = s < 0, r = L ? 1.12 : 0.96; add(tube([[0, 0.02, 0], [0, -0.13, 0], [0, -0.28, 0]], [0.076, 0.07, 0.056], 7, 3), M.cloth, null, null, null, 'a' + k);
        add(plate(0.128 * r, 0.112 * r, 0.12 * r, 0.42, 2.72, 1.12, 0.05, 8, 4), M.ivory, [0, 0.004, s * 0.014], [s * 0.5, 0, 0], null, 'a' + k); for (let i = 0; i < (L ? 3 : 2); i++) add(box(0.168 * r - i * 0.008, 0.072, 0.022, 0.009), M.blue, [0, -0.052 - i * 0.056, s * (0.108 * r + i * 0.007)], [s * -0.2, 0, 0], null, 'a' + k); add(box(0.15 * r, 0.018, 0.026, 0.006), M.brass, [0, L ? -0.2 : -0.146, s * (L ? 0.13 : 0.111)], [s * -0.2, 0, 0], null, 'a' + k); if (L) add(gem(0.03, 0.058, 0.034, 5, 0.004), M.brass, [0, 0.062, -0.114], [-0.85, 0, 0], [1, 1, 0.4], 'al');
        add(blob(0.058, 0.055, 0.055, 7, 5), M.dark, null, null, null, 'f' + k); add(tube([[0, 0, 0], [0, -0.23, 0]], [0.052, 0.042], 7, 1), M.cloth, null, null, null, 'f' + k); add(turn([[0.046, -0.035], [0.066, -0.055, 1], [0.056, -0.2], [0.046, -0.21, 1]], 7), M.ivory, null, UP, null, 'f' + k); add(turn([[0.066, -0.115], [0.066, -0.14]], 7), M.brass, null, UP, null, 'f' + k);
        add(blob(0.04, 0.055, 0.036, 7, 5), M.hide, [0, -0.265, 0], null, null, 'f' + k); add(box(0.062, 0.05, 0.074, 0.018), M.hide, [0.014, -0.3, 0], null, null, 'f' + k); if (n < 1) for (let i = 0; i < 3; i++) add(box(0.066, 0.008, 0.02, 0.004), M.dark, [0.018, -0.3, -0.024 + i * 0.024], null, null, 'f' + k);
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
    const q = (a.id * 0.618034) % 1; Object.assign(v, { a, seed: q * TAU, size: 0.965 + ((a.id * 0.37) % 1) * 0.07, habit: a.post == null ? 0 : a.post % 3, w: q, on: 0, yaw: a.dir || H, x: a.x, z: a.z, vx: 0, vz: 0, aim: 0, pitch: 0, hot: 0, kick: 0, hurt: 0, hp: a.hp, kneel: 0, kneelT: 0, still: 0, cheer: 0, joy: 0, born: 0, fall: 0, gone: 0, thin: 0, tx: 0, ty: 1.4, tz: 0, look: 0, lookT: 0 });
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

  /* ---------------- 장면 ---------------- */
  function create(k) {
    const { scene, fx, calm, ctx, beam, V } = k, men = new Map(), pool = [], fallen = [], at = new T.Vector3(); let fight = false;
    const spot = (v, bone, x, y, z) => at.set(x, y, z).applyMatrix4(v.bones[bone].matrixWorld);

    function squad(dt) {
      const g = k.game(), now = k.now(), p = g.p, busy = g.queue.length + g.enemies.length > 0, clear = fight && !busy && !g.over, fx_ = -Math.sin(p.yaw), fz_ = -Math.cos(p.yaw), rate = (n) => Math.min(1, dt * n); fight = busy;
      for (const v of men.values()) v.seenAt = 0;
      for (const a of g.allies) {
        let v = men.get(a.id); if (!v) { v = pool.pop() || soldier(); muster(v, a); men.set(a.id, v); scene.add(v.root); fx.one('flash', a.x, 1.1, a.z, '#ffb45a', { size: calm() ? 0.6 : 1.3, life: 0.35 }); fx.spray('glow', a.x, 0.6, a.z, '#ffc870', 9, { speed: 1.4, life: 0.9, size: 0.09, up: 1.6, jitter: 0.7 }); }
        v.seenAt = 1; const mx = a.x - v.x, mz = a.z - v.z, far = Math.hypot(a.x - p.x, a.z - p.z); v.x = a.x; v.z = a.z;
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
        const c = Math.cos(v.yaw), s = Math.sin(v.yaw), u = v.u; walk(v, dt, sp, c, s); v.root.position.set(a.x, 0, a.z); v.root.rotation.y = v.yaw; v.mesh.castShadow = far < 18; v.detail(far); halo(v, far); if (v.seen || far < 18) pose(v, now, c, s);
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
        u.uFlash.value.w = 0; u.uGone.value = ease(clamp((t - (v.dead ? 1.9 : 0)) / (v.dead ? 1 : 0.6))); pose(v, k.now(), c, s); v.detail(Math.hypot(v.x - g.p.x, v.z - g.p.z)); if (u.uGone.value > 0 && Math.random() < dt * 26) fx.one('glow', v.x + c * rnd(-0.3, 0.8) + rnd(-0.2, 0.2), v.dead ? rnd(0.1, 0.4) : rnd(0.3, 1.6), v.z - s * rnd(-0.3, 0.8) + rnd(-0.2, 0.2), '#ffc25a', { v: [rnd(-0.2, 0.2), rnd(0.8, 1.7), rnd(-0.2, 0.2)], life: 1.2, size: 0.07 });
        if (t >= end) { scene.remove(v.root); v.fall = 0; pool.push(v); fallen.splice(i, 1); }
      }
    }
    // 병사가 쏜 순간: 총구에서 빛줄기가 나간다. 병사의 것이 아니면 false
    function shot(e) {
      let v = null, d = 1.2; for (const m of men.values()) { const q = Math.hypot(m.x - e.x, m.z - e.z); if (q < d) { d = q; v = m; } } if (!v) return false;
      Object.assign(v, { kick: 1, hot: 1.7, tx: e.tx, ty: e.ty, tz: e.tz }); const ok = v.posed && v.seen && v.aim > 0.5, a = ok ? spot(v, 'gun', 0.68, 0.036, 0).clone() : V(e.x + Math.cos(v.yaw) * 0.75, 1.35 - 0.36 * v.kneel, e.z - Math.sin(v.yaw) * 0.75), b = V(e.tx, e.ty, e.tz), n = b.clone().sub(a).normalize();
      beam(a, b, 0.026, '#3ac0ff', 0.1); fx.one('flash', a.x + n.x * 0.1, a.y + n.y * 0.1, a.z + n.z * 0.1, '#7ad8ff', { size: calm() ? 0.2 : 0.36, life: 0.07 }); fx.spray('spark', a.x, a.y, a.z, '#ffd08a', 2, { speed: 5, life: 0.16, size: 0.01, dir: [n.x, n.y, n.z], cone: 0.4 }); fx.spray('spark', b.x, b.y, b.z, '#3ac0ff', 3, { speed: 5, life: 0.25, size: 0.014, grav: 8 }); return true;
    }
    return {
      sync(dt) { squad(dt); }, shot,
      reset() { for (const v of [...men.values(), ...fallen]) { scene.remove(v.root); v.fall = 0; v.posed = false; pool.push(v); } men.clear(); fallen.length = 0; fight = false; },
    };
  }

  root.NF_FPS_ALLIES = { M, make, soldier, muster, walk, pose, limb, create, warm() { K.forget(soldier()); } };
})(window);
