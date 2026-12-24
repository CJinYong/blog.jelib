/* 최전선의 구조물과 아군 (오리지널): 병사, 포탑 3단계, 아군 반응로, 적 방어탑과 둥지, 보급품, 호위 드론. 앞 방향 +X, 단위 미터.
   움직이는 부품은 뼈로 묶어 하나를 한 번에 그린다 */
(function (root) {
  'use strict';
  const T = root.THREE, K = root.NF_KIT, PI = Math.PI, TAU = PI * 2, H = PI / 2, UP = [-H, 0, 0];
  const { slab, gem, ring } = K;
  // 멀리 있는 병사와 그림자용 간단한 모양: 칸 수를 줄이고 모서리를 깎지 않는다
  let low = false; const less = (n, min) => (low ? Math.max(min, Math.round(n * 0.55)) : n);
  const box = (w, h, d, b) => K.box(w, h, d, low ? 0 : b), tube = (p, r, a, b) => K.tube(p, r, less(a, 3), less(b, 1)), blob = (x, y, z, a, b, f) => K.blob(x, y, z, less(a, 5), less(b, 3), f), plate = (x, y, z, a, b, w, t, n, m) => K.plate(x, y, z, a, b, w, t, less(n, 4), less(m, 2)), turn = (p, n, f) => K.turn(p, less(n, 5), f);
  const S = (c, m, r, w, o) => Object.assign({ c, m, r, w }, o), glow = (c, g) => ({ c, g: g || 1.4, w: 0 });
  const M = { plate: S('#a9b6cc', 0.35, 0.42, 0.8), blue: S('#24468c', 0.35, 0.42, 0.7), dark: S('#1d2433', 0.5, 0.5, 0.5), suit: S('#262d3e', 0, 0.85, 0), steel: S('#8f98aa', 0.9, 0.3, 0.4), black: S('#101319', 0.4, 0.55, 0.3), cyan: glow('#18b4ff', 1.5), warn: S('#c8901c', 0.3, 0.5, 0.6) };
  const shapes = new Map();
  function make(key, bones, fill, opt) {
    const names = bones.map((b) => b[0]), bake = (key) => { const parts = [], add = (g, s, at, rot, scl, bone) => { const k = names.indexOf(bone || names[0]); if (k < 0) throw new Error(`뼈 없음 ${key}:${bone}`); parts.push([g, s, at, rot, scl, k]); }; fill(add); const g = K.build(parts, opt.radius || 4); g.boundingSphere.center.y = opt.mid == null ? 1.5 : opt.mid; shapes.set(key, g); };
    if (!shapes.has(key)) bake(key); if (opt.lod && !shapes.has(key + '-')) { low = true; bake(key + '-'); low = false; }
    const mat = opt.mat || K.material(Object.assign({ skin: true, scale: 0.8, bump: 0.008 }, opt.look)), rig = K.rig(shapes.get(key), bones, mat, opt.shadow !== false), group = new T.Group(); group.add(rig.mesh);
    return { root: group, mesh: rig.mesh, bones: rig.bones, u: mat.userData.u, mat, far: false, detail(far) { if (far !== this.far) { this.far = far; rig.mesh.geometry = shapes.get(far ? key + '-' : key); } }, shadow(on) { if (!this.far && rig.mesh.castShadow) rig.mesh.geometry = shapes.get(on ? key + '-' : key); } };
  }

  /* ---------------- 아군 병사 ---------------- */
  let allyMat = null;
  function ally() {
    allyMat = allyMat || K.material({ skin: true, rim: '#4aa0ff', scale: 2, bump: 0.004 });
    const B = [['hips', null, [0, 0.94, 0]], ['chest', 'hips', [0, 0.16, 0]], ['head', 'chest', [0.02, 0.46, 0]], ['gun', 'chest', [0.2, 0.2, 0.1]], ...[[-1, 'l'], [1, 'r']].flatMap(([s, k]) => [['t' + k, 'hips', [0, -0.04, s * 0.11]], ['s' + k, 't' + k, [0, -0.43, 0]], ['a' + k, 'chest', [0, 0.34, s * 0.25]], ['f' + k, 'a' + k, [0.02, -0.27, 0]]])];
    const v = make('ally', B, (add) => {
      add(box(0.24, 0.17, 0.3, 0.04), M.suit, null, null, null, 'hips'); add(box(0.27, 0.07, 0.33, 0.02), M.dark, [0, 0.06, 0], null, null, 'hips'); for (const s of [-1, 1]) add(box(0.1, 0.12, 0.05, 0.015), M.blue, [0.02, 0, s * 0.18], null, null, 'hips');
      add(blob(0.17, 0.24, 0.2, 10, 7), M.suit, [0, 0.16, 0], null, null, 'chest'); add(slab([[0.14, 0.05], [0.19, 0.2], [0.13, 0.36], [-0.1, 0.38], [-0.14, 0.08]], 0.36, 0.035, 0.6), M.plate, [0, 0, 0], [0, -H, 0], null, 'chest'); add(box(0.03, 0.05, 0.12, 0.01), M.cyan, [0.185, 0.24, 0], null, null, 'chest'); add(box(0.16, 0.34, 0.3, 0.04), M.blue, [-0.2, 0.2, 0], null, null, 'chest'); for (const s of [-1, 1]) add(turn([[0.035, 0.16], [0.045, 0.12, 1], [0.045, -0.12], [0.03, -0.16]], 7), M.steel, [-0.27, 0.22, s * 0.09], UP, null, 'chest');
      add(blob(0.125, 0.14, 0.12, 10, 8), M.dark, [0, 0.06, 0], null, null, 'head'); add(plate(0.15, 0.165, 0.145, 0.5, 2.7, 1.35, 0.1, 9, 6), M.plate, [0, 0.05, 0], [0, 0, 0.25], null, 'head'); add(plate(0.145, 0.07, 0.125, 0.05, 1.0, 1.1, 0.1, 8, 3), glow('#3ad0ff', 1.5), [0.005, 0.05, 0], [0, 0, -0.25], null, 'head'); add(box(0.05, 0.05, 0.13, 0.012), M.blue, [0.1, -0.05, 0], null, null, 'head');
      for (const [s, k] of [[-1, 'l'], [1, 'r']]) {
        add(tube([[0, 0, 0], [0.01, -0.22, 0], [0, -0.43, 0]], [0.085, 0.075, 0.06], 7, 3), M.suit, null, null, null, 't' + k); add(box(0.15, 0.26, 0.13, 0.035), M.plate, [0.03, -0.2, s * 0.02], null, null, 't' + k); add(tube([[0, 0, 0], [-0.01, -0.2, 0], [0, -0.42, 0]], [0.062, 0.06, 0.05], 7, 3), M.suit, null, null, null, 's' + k); add(box(0.14, 0.3, 0.13, 0.035), M.plate, [0.02, -0.2, 0], null, null, 's' + k); add(box(0.1, 0.09, 0.12, 0.03), M.blue, [0.05, 0, 0], null, null, 's' + k); add(box(0.27, 0.09, 0.13, 0.03), M.dark, [0.05, -0.43, 0], null, null, 's' + k);
        add(blob(0.1, 0.1, 0.1, 8, 6), M.blue, null, null, null, 'a' + k); add(plate(0.15, 0.14, 0.13, 0.3, 2.8, 1.3, 0.14, 7, 5), M.plate, [0, 0.01, s * 0.02], [s * 0.35, 0, 0], null, 'a' + k); add(tube([[0, 0, 0], [0.01, -0.27, 0]], [0.06, 0.05], 7, 2), M.suit, null, null, null, 'a' + k); add(tube([[0, 0, 0], [0, -0.26, 0]], [0.052, 0.042], 7, 2), M.suit, null, null, null, 'f' + k); add(box(0.11, 0.19, 0.11, 0.025), M.plate, [0, -0.12, 0], null, null, 'f' + k); add(blob(0.05, 0.05, 0.045, 7, 5), M.black, [0, -0.29, 0], null, null, 'f' + k);
      }
      add(slab([[0.3, -0.03], [0.34, 0.03], [0.1, 0.06], [-0.26, 0.05], [-0.28, -0.04], [-0.05, -0.05]], 0.06, 0.01), M.dark, null, [0, -H, 0], null, 'gun'); add(turn([[0.018, -0.3], [0.024, -0.32], [0.024, -0.52, 1], [0.014, -0.53]], 7), M.steel, [0, 0.01, 0], [0, -H, 0], null, 'gun'); add(box(0.08, 0.14, 0.04, 0.01), M.steel, [0.08, -0.1, 0], [0, 0, 0.2], null, 'gun'); add(box(0.16, 0.02, 0.02, 0), M.cyan, [0.1, 0.03, 0.034], null, null, 'gun');
    }, { mat: allyMat, radius: 1.6, mid: 1, lod: true });
    // w 걸음, on 걷는 정도, kick 사격 반동
    v.pose = (t, w, on, kick) => { const b = v.bones, c = Math.sin(w), d = Math.sin(w + PI); b.hips.position.y = 0.94 - 0.03 + Math.abs(Math.cos(w)) * 0.05 * on; b.hips.rotation.set(0, 0.18 * c * on, -0.06 * on); b.chest.rotation.set(0, 0.42 - 0.26 * c * on, -0.06 - 0.05 * on + kick * 0.06 + Math.sin(t * 1.8) * 0.012); b.head.rotation.set(0, -0.42 + Math.sin(t * 0.7) * 0.12 * (1 - on), 0.05); b.gun.position.set(0.24 - kick * 0.06, 0.24, 0.06); b.gun.rotation.set(0, -0.42 + 0.1 * c * on, kick * 0.08); for (const [k, q] of [['l', c], ['r', d]]) { b['t' + k].rotation.z = q * 0.62 * on + (k === 'l' ? 0.16 : -0.14) * (1 - on); b['s' + k].rotation.z = -Math.max(0, -Math.cos(w + (k === 'l' ? 0 : PI))) * 0.95 * on - 0.1; } b.ar.rotation.set(0.15, 0, 0.55); b.fr.rotation.set(-0.5, 0, 1.25); b.al.rotation.set(-0.35, 0.3, 1.05); b.fl.rotation.set(0.75, 0, 0.5); };
    return v;
  }

  /* ---------------- 포탑 ---------------- */
  function turret(lv) {
    const c = ['#18b4ff', '#18b4ff', '#8a5aff'][lv - 1], G = glow(c, 1.6), k = 1 + (lv - 1) * 0.12;
    const v = make('turret' + lv, [['base', null, [0, 0, 0]], ['head', 'base', [0, 1.75, 0]], ['gun', 'head', [0.3, 0.42, 0]], ['spin', 'head', [-0.1, 1.0, 0]]], (add) => {
      add(turn([[1.02, 0.34, 1], [1.2, 0.24], [1.28, 0]], 10), M.dark, null, UP); add(turn([[1.05, 0.36], [1.05, 0.31]], 10), G, null, UP); add(turn([[0.42, 1.68, 1], [0.5, 1.55], [0.4, 1.3], [0.52, 0.55], [0.86, 0.34]], 10), M.blue, null, UP); for (let i = 0; i < 4; i++) { const a = i * H + H / 2; add(slab([[0.36, 0.3], [1.3, 0.05], [1.46, 0], [1.42, 0.2], [1.1, 0.34], [0.5, 1.15], [0.36, 1.15]], 0.26, 0.04), M.plate, null, [0, a, 0]); add(box(0.34, 0.12, 0.34, 0.04), M.dark, [Math.sin(a) * 1.42, 0.06, Math.cos(a) * 1.42], [0, a, 0]); }
      add(turn([[0.5, 0.12, 1], [0.58, 0.04], [0.58, -0.08], [0.42, -0.12]], 12), M.steel, null, UP, null, 'head'); add(slab([[0.72, 0.14], [0.86, 0.36], [0.62, 0.72], [-0.5, 0.78], [-0.82, 0.5], [-0.7, 0.12]], 0.9, 0.08), M.plate, null, [0, -H, 0], null, 'head'); for (const s of [-1, 1]) { add(slab([[0.5, 0.2], [0.6, 0.38], [0.36, 0.62], [-0.52, 0.62], [-0.6, 0.24]], 0.1, 0.03), M.blue, [0, 0, s * 0.49], [0, -H, 0], null, 'head'); add(box(0.5, 0.05, 0.02, 0), G, [0, 0.44, s * 0.55], null, null, 'head'); } add(box(0.05, 0.13, 0.5, 0.02), glow(c, 2), [0.78, 0.46, 0], [0, 0, 0.35], null, 'head');
      const barrel = (y, z, r, L) => { add(turn([[r * 0.6, -L + 0.06], [r * 0.66, -L - 0.02], [r * 1.35, -L, 1], [r * 1.35, -L + 0.18], [r, -L + 0.2], [r, -0.35], [r * 1.5, -0.32, 1], [r * 1.5, 0.05]].reverse(), 9), M.steel, [0, y, z], [0, -H, 0], null, 'gun'); add(turn([[r * 1.6, 0.05], [r * 1.6, -0.05]], 9), G, [0.6, y, z], [0, -H, 0], null, 'gun'); };
      if (lv === 1) for (const s of [-1, 1]) barrel(0.02, s * 0.24, 0.075, 1.35);
      if (lv === 2) { for (const s of [-1, 1]) { barrel(0.02, s * 0.27, 0.1, 1.55); add(box(0.8, 0.42, 0.34, 0.05), M.blue, [-0.12, 0.62, s * 0.72], null, null, 'head'); for (let i = 0; i < 4; i++) { add(turn([[0.065, 0.02], [0.065, -0.02]], 7), M.black, [0.3, 0.53 + (i % 2) * 0.18, s * 0.72 + (i > 1 ? 0.085 : -0.085)], [0, -H, 0], null, 'head'); add(blob(0.05, 0.045, 0.045, 6, 4), glow('#ff7a2a', 1.4), [0.3, 0.53 + (i % 2) * 0.18, s * 0.72 + (i > 1 ? 0.085 : -0.085)], null, null, 'head'); } } add(tube([[-0.5, 0.75, 0.25], [-0.55, 1.5, 0.25]], [0.025, 0.01], 5, 1), M.steel, null, null, null, 'head'); }
      if (lv === 3) { barrel(0.05, 0, 0.17, 1.7); for (const s of [-1, 1]) add(slab([[1.5, 0], [1.55, 0.06], [0.2, 0.2], [0.1, -0.02]], 0.07, 0.02), M.plate, [0, 0.0, s * 0.27], [0, -H, 0], null, 'gun'); add(turn([[0.16, 0.2, 1], [0.26, 0.05], [0.3, -0.25]], 9), M.blue, null, UP, null, 'spin'); add(blob(0.25, 0.25, 0.25, 12, 9), glow('#a06aff', 1.7), [0, 0.42, 0], null, null, 'spin'); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; add(tube([[Math.cos(a) * 0.26, 0, Math.sin(a) * 0.26], [Math.cos(a) * 0.46, 0.42, Math.sin(a) * 0.46], [Math.cos(a) * 0.2, 0.84, Math.sin(a) * 0.2]], [0.06, 0.05, 0.012], 5, 6), M.plate, null, null, null, 'spin'); } }
    }, { radius: 3, mid: 1.6, look: { rim: '#2a6ad0' } });
    v.root.scale.setScalar(k); v.kick = 0;
    v.pose = (t, aim, dt) => { v.kick = Math.max(0, v.kick - dt * 6); v.bones.head.rotation.y = aim; v.bones.gun.position.x = 0.3 - v.kick * 0.22; v.bones.spin.rotation.y = t * 2; };
    return v;
  }

  /* ---------------- 아군 반응로(코어) ---------------- */
  function core() {
    const v = make('core', [['base', null, [0, 0, 0]], ['r1', 'base', [0, 3.6, 0]], ['r2', 'base', [0, 3.6, 0]], ['orb', 'base', [0, 3.6, 0]]], (add) => {
      add(turn([[3.0, 0.5, 1], [3.3, 0.34], [3.5, 0]], 16), M.dark, null, UP); add(turn([[3.05, 0.53], [3.05, 0.46]], 16), M.cyan, null, UP); add(turn([[1.1, 1.5, 1], [1.4, 1.3], [1.5, 0.9], [2.2, 0.7, 1], [2.3, 0.5]], 16), M.plate, null, UP); add(turn([[1.12, 1.52], [0, 1.55]], 16), M.black, null, UP); add(turn([[1.43, 1.18], [1.47, 1.02]], 16), M.cyan, null, UP);
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, c = Math.cos(a), s = Math.sin(a); add(tube([[2.6, 0.4, 0], [2.95, 2.2, 0], [2.5, 4.3, 0], [1.5, 5.6, 0]], [0.34, 0.27, 0.2, 0.06], 6, 9), i % 2 ? M.plate : M.blue, null, [0, a, 0]); add(tube([[2.3, 0.9, 0], [2.66, 2.3, 0], [2.26, 4.1, 0]], [0.05, 0.05, 0.03], 4, 7), M.cyan, null, [0, a, 0]); add(box(0.9, 0.5, 0.9, 0.12), M.dark, [c * 2.7, 0.62, s * 2.7], [0, -a, 0]); }
      add(blob(0.95, 0.95, 0.95, 16, 12), glow('#2ac0ff', 1.35), null, null, null, 'orb'); add(gem(0.5, 1.7, 1.7, 6, 0.3), glow('#c0f0ff', 1.6), null, null, null, 'orb');
      for (const [b, r, n] of [['r1', 1.55, 5], ['r2', 1.95, 4]]) { add(ring(r, 0.09, 36, 6), M.steel, null, null, null, b); for (let i = 0; i < n; i++) { const a = i / n * TAU; add(box(0.3, 0.26, 0.34, 0.06), M.blue, [Math.cos(a) * r, Math.sin(a) * r, 0], [0, 0, a], null, b); add(box(0.05, 0.3, 0.12, 0), M.cyan, [Math.cos(a) * (r - 0.16), Math.sin(a) * (r - 0.16), 0], [0, 0, a], null, b); } }
    }, { radius: 7, mid: 3, look: { rim: '#2a90ff', scale: 0.5, bump: 0.01 } });
    v.pose = (t, hurt) => { const b = v.bones; b.r1.rotation.set(t * 0.7, t * 0.4, 0); b.r2.rotation.set(0.6 + t * -0.45, 0, t * 0.5); b.orb.rotation.y = t * 0.6; b.orb.scale.setScalar(1 + Math.sin(t * 2.4) * 0.04 + hurt * 0.12); b.orb.position.y = 3.6 + Math.sin(t * 1.3) * 0.1; };
    return v;
  }

  /* ---------------- 적 방어탑: 꽃잎처럼 닫힌 갑각이 장막이 걷히면 벌어져 수정 핵을 드러낸다 ---------------- */
  const E = { shell: S('#5a1024', 0.15, 0.34, 0, { c2: '#d03050' }), flesh: S('#200810', 0, 0.6, 0), bone: S('#8a6e58', 0, 0.5, 0, { c2: '#eadcc4' }), hot: glow('#ff2a5a', 1.5), gold: S('#b8862a', 0.8, 0.35, 0.3) };
  function tower() {
    const N = 6, v = make('tower', [['base', null, [0, 0, 0]], ['core', 'base', [0, 5.2, 0]], ['r1', 'core', [0, 0, 0]], ['r2', 'core', [0, 0, 0]], ...Array.from({ length: N }, (_, i) => { const a = i / N * TAU; return ['p' + i, 'base', [Math.cos(a) * 1.9, 1.1, Math.sin(a) * 1.9], [0, -a, 0]]; })], (add) => {
      add(turn([[1.5, 1.7, 1], [2.3, 1.3], [2.7, 0.8], [3.9, 0.45, 1], [4.2, 0]], 14), E.flesh, null, UP); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; add(tube([[2.0, 1.45, 0], [3.2, 0.95, 0], [4.7, 0, 0]], [0.4, 0.34, 0.06], 5, 4), i % 2 ? E.shell : E.bone, null, [0, a, 0]); } add(turn([[2.45, 1.14], [2.55, 1.0]], 18), E.hot, null, UP);
      add(tube([[0, 1.4, 0], [0.1, 2.6, 0], [0, 3.6, 0]], [1.0, 0.55, 0.3], 8, 6), E.flesh); for (let i = 0; i < 3; i++) add(tube([[0.7, 1.3, 0], [0.75, 2.5, 0.3], [0.35, 3.7, 0]], [0.16, 0.13, 0.04], 5, 6), E.hot, null, [0, i / 3 * TAU, 0]);
      add(gem(0.95, 2.3, 2.0, 6, 0.4), glow('#ff3a6a', 1.25), null, null, null, 'core'); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; add(gem(0.3, 0.95, 0.6, 5, 0.15), glow('#ff86a8', 1.3), [Math.cos(a) * 0.95, -0.7 + (i % 2) * 0.7, Math.sin(a) * 0.95], [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5], null, 'core'); }
      for (const [b, r, n] of [['r1', 2.1, 6], ['r2', 2.6, 8]]) { add(ring(r, 0.09, 28, 4), E.gold, null, [H, 0, 0], null, b); for (let i = 0; i < n; i++) { const a = i / n * TAU; add(gem(0.13, 0.4, 0.4, 5, 0.05), i % 2 ? E.hot : E.gold, [Math.cos(a) * r, 0, Math.sin(a) * r], null, null, b); } }
      for (let i = 0; i < N; i++) { const p = 'p' + i; add(tube([[0, 0, 0], [0.95, 2.1, 0], [0.75, 4.9, 0], [-0.35, 7.3, 0], [-1.2, 8.4, 0]], [0.62, 0.7, 0.55, 0.3, 0.02], 7, 10), E.shell, null, null, [1, 1, 1.45], p); add(tube([[-0.4, 0.6, 0], [0.38, 2.2, 0], [0.24, 4.7, 0], [-0.62, 6.9, 0]], [0.07, 0.12, 0.1, 0.03], 4, 7), E.hot, null, null, null, p); for (let j = 0; j < 4; j++) add(tube([[0, 0, 0], [0.4, 0.3, 0], [0.75, 0.95 - j * 0.1, 0]], [0.17, 0.11, 0.006], 5, 3), E.bone, [1.28 - j * j * 0.1, 1.9 + j * 1.35, 0], null, null, p); }
    }, { radius: 10, mid: 4, look: { rim: '#ff3a6a', dissolve: true, edge: '#ff5a2a', scale: 0.35, bump: 0.06 } });
    v.height = 9; v.pose = (t, open, hurt) => { const b = v.bones; b.core.position.y = 5.2 + Math.sin(t * 1.2) * 0.15; b.core.rotation.y = t * 0.5; b.r1.rotation.set(0.3 + Math.sin(t * 0.7) * 0.2, 0, t * 0.1); b.r2.rotation.set(-0.35, t * -0.8, Math.sin(t * 0.5) * 0.2); for (let i = 0; i < N; i++) { b['p' + i].rotation.order = 'YZX'; b['p' + i].rotation.z = -open * 0.42 + Math.sin(t * 1.1 + i) * 0.015; } b.core.scale.setScalar(1 + open * 0.12 + Math.sin(t * (3 + hurt * 9)) * (0.02 + hurt * 0.05)); v.u.uPower.value = 0.85 + open * 0.35 + Math.sin(t * (2 + hurt * 14)) * (0.1 + hurt * 0.3); };
    return v;
  }
  function hive() {
    const N = 7, v = make('hive', [['base', null, [0, 0, 0]], ['maw', 'base', [0, 3.2, 3.2]], ['crown', 'base', [0, 7.4, 0]], ...Array.from({ length: N }, (_, i) => { const a = (i + 0.5) / N * TAU; return [['a' + i, 'base', [Math.cos(a) * 4.4, 1.6, Math.sin(a) * 4.4], [0, -a, 0]], ['b' + i, 'a' + i, [1.7, 3.0, 0]], ['c' + i, 'b' + i, [-0.3, 3.0, 0]]]; }).flat()], (add) => {
      const skin = S('#38101e', 0, 0.55, 0, { c2: '#64203a' }), sac = { c: '#ff5a1a', c2: '#ffb04a', m: 0, r: 0.2, g: 0.9, w: 0 };
      const p = [[0, 7.9], [1.3, 7.6], [2.2, 6.4], [2.5, 5], [3.6, 3.6], [4.9, 2], [6.2, 0.7], [7.4, 0]]; add(turn(p, 22), skin, null, UP); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.2; add(tube([[1.4, 7.5, 0], [2.7, 5.2, 0.3], [4.2, 3.0, 0], [6.0, 1.1, 0.3], [8.0, 0, 0]], [0.3, 0.42, 0.5, 0.4, 0.1], 6, 10), E.shell, null, [0, a, 0]); }
      for (let i = 0; i < 16; i++) { const a = i * 2.4, y = 1.2 + (i % 5) * 1.2, r = 6.0 - y * 0.75 + (y > 4.5 ? -0.3 : 0), q = 0.42 + (i % 3) * 0.2; add(blob(q, q * 1.1, q, 9, 5), sac, [Math.cos(a) * r, y, Math.sin(a) * r]); add(ring(q * 0.98, 0.09, 10, 4), E.shell, [Math.cos(a) * (r - 0.1), y, Math.sin(a) * (r - 0.1)], [0, H - a, 0]); }
      // 앞쪽의 이빨 난 입
      add(blob(1.5, 1.7, 0.9, 14, 8), glow('#c81a2a', 0.9), [0, 0, -0.4], null, null, 'maw'); add(ring(1.65, 0.36, 22, 7), E.shell, [0, 0, 0.2], null, [1, 1.12, 1], 'maw'); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; add(tube([[1.6, 0, 0.3], [1.2, 0, 0.75], [0.75, 0, 0.6]], [0.17, 0.12, 0.008], 6, 4), E.bone, null, [0, 0, a], [1, 1.1, 1], 'maw'); }
      add(gem(1.1, 2.6, 1.2, 7, 0.4), glow('#ff3a4a', 1.35), [0, 0.9, 0], null, null, 'crown'); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; add(tube([[1.1, -0.3, 0], [2.0, 1.4, 0], [1.3, 3.4 - (i % 2) * 0.8, 0]], [0.36, 0.26, 0.012], 7, 7), i % 2 ? E.shell : E.bone, null, [0, a, 0], null, 'crown'); }
      for (let i = 0; i < N; i++) { add(tube([[0, 0, 0], [1.2, 1.2, 0], [1.7, 3.0, 0]], [0.75, 0.62, 0.5], 8, 5), skin, null, null, null, 'a' + i); add(tube([[0, 0, 0], [0.2, 1.5, 0], [-0.3, 3.0, 0]], [0.5, 0.42, 0.3], 7, 5), E.shell, null, null, null, 'b' + i); add(tube([[0, 0, 0], [-0.7, 1.2, 0], [-1.9, 1.5, 0], [-2.7, 0.6, 0]], [0.3, 0.26, 0.18, 0.01], 7, 8), E.bone, null, null, null, 'c' + i); add(blob(0.3, 0.3, 0.3, 8, 6), sac, [0.3, 1.4, 0], null, null, 'b' + i); }
    }, { radius: 14, mid: 4, look: { rim: '#ff4a3a', dissolve: true, edge: '#ff8a2a', scale: 0.28, bump: 0.09 } });
    v.height = 11; v.pose = (t, open, hurt) => { const b = v.bones; for (let i = 0; i < N; i++) { const a = t * 1.1 + i * 1.7; b['a' + i].rotation.order = b['b' + i].rotation.order = 'YZX'; b['a' + i].rotation.z = Math.sin(a) * 0.1 - open * 0.12; b['b' + i].rotation.set(Math.sin(a * 0.7) * 0.18, 0, Math.sin(a - 0.7) * 0.16 + open * 0.1); b['c' + i].rotation.z = Math.sin(a - 1.4) * 0.24; } const q = 1 + Math.sin(t * 1.6) * 0.04; b.maw.scale.set(q + open * 0.1, q * (1 + open * 0.15), 1); b.crown.rotation.y = t * 0.2; b.crown.scale.setScalar(1 + open * 0.1 + Math.sin(t * (2.4 + hurt * 8)) * (0.02 + hurt * 0.05)); v.u.uPower.value = 0.8 + open * 0.4 + Math.sin(t * (1.6 + hurt * 10)) * (0.15 + hurt * 0.3); };
    return v;
  }

  /* ---------------- 작은 것들 ---------------- */
  let small = null;
  function pickup(kind) {
    small = small || K.material({ skin: true, scale: 2, bump: 0.002 }); const heal = kind === 'heal', c = heal ? '#28e070' : '#ffb020';
    return make('pickup' + kind, [['base', null, [0, 0, 0]]], (add) => {
      if (heal) { add(box(0.62, 0.42, 0.26, 0.05), S('#dfe6f0', 0.1, 0.4, 0.3)); for (const s of [-1, 1]) { add(box(0.26, 0.085, 0.02, 0), glow(c, 1.8), [0, 0, s * 0.135]); add(box(0.085, 0.26, 0.02, 0), glow(c, 1.8), [0, 0, s * 0.135]); } add(box(0.24, 0.05, 0.08, 0.015), M.dark, [0, 0.24, 0]); }
      else { add(gem(0.26, 0.42, 0.42, 6, 0.1), { c: '#e08a08', c2: '#ffd860', m: 0.2, r: 0.15, g: 0.8, w: 0 }); add(ring(0.36, 0.035, 20, 5), S('#e8c060', 0.9, 0.25, 0), null, [H, 0, 0]); }
    }, { mat: small, radius: 1, mid: 0, shadow: false });
  }
  function drone() {
    small = small || K.material({ skin: true, scale: 2, bump: 0.002 });
    return make('drone', [['base', null, [0, 0, 0]], ['fan', 'base', [0, 0.03, 0]]], (add) => {
      add(blob(0.2, 0.12, 0.15, 10, 7), M.plate); add(blob(0.07, 0.07, 0.07, 8, 6), glow('#ffc02a', 2), [0.16, -0.01, 0]); add(tube([[0.1, -0.1, 0], [0.32, -0.11, 0]], [0.03, 0.022], 6, 1), M.steel); add(box(0.14, 0.03, 0.42, 0.012), M.blue, [-0.03, 0.03, 0]);
      add(ring(0.31, 0.022, 22, 5), glow('#ffb02a', 1.4), null, [H, 0, 0], null, 'fan'); for (let i = 0; i < 4; i++) { const a = i * H; add(box(0.1, 0.03, 0.06, 0.01), M.dark, [Math.cos(a) * 0.31, 0, Math.sin(a) * 0.31], [0, -a, 0], null, 'fan'); }
    }, { mat: small, radius: 1, mid: 0, shadow: false });
  }

  root.NF_PROPS = { ally, turret, core, tower, hive, pickup, drone };
})(window);
