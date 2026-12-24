/* 최전선의 구조물과 아군 (오리지널): 병사, 포탑 3단계, 아군 반응로, 적 방어탑과 둥지, 보급품, 호위 드론. 앞 방향 +X, 단위 미터.
   움직이는 부품은 뼈로 묶어 하나를 한 번에 그린다 */
(function (root) {
  'use strict';
  const T = root.THREE, K = root.NF_KIT, PI = Math.PI, TAU = PI * 2, H = PI / 2, UP = [-H, 0, 0];
  const { slab, gem, ring, box, tube, blob, plate, turn } = K;
  const S = (c, m, r, w, o) => Object.assign({ c, m, r, w }, o), glow = (c, g) => ({ c, g: g || 1.4, w: 0 });
  const M = { plate: S('#a9b6cc', 0.35, 0.42, 0.8), blue: S('#24468c', 0.35, 0.42, 0.7), dark: S('#1d2433', 0.5, 0.5, 0.5), steel: S('#8f98aa', 0.9, 0.3, 0.4), black: S('#101319', 0.4, 0.55, 0.3), cyan: glow('#18b4ff', 1.5), warn: S('#c8901c', 0.3, 0.5, 0.6) };
  // 단계 0(코앞)~4(아주 멀리). 단계마다 화면에서 한 점 안쪽으로만 달라진다. fix 는 거리와 상관없이 늘 쓰는 단계
  const shapes = new Map();
  function make(key, bones, fill, opt) {
    const names = bones.map((b) => b[0]), max = opt.max || 3, shape = (n) => { const id = key + '-' + n; let g = shapes.get(id); if (g) return g; const parts = []; fill((g, s, at, rot, scl, bone) => { const k = names.indexOf(bone || names[0]); if (k < 0) throw new Error(`뼈 없음 ${key}:${bone}`); parts.push([g, s, at, rot, scl, k]); }); g = K.build(parts, opt.radius || 4, K.STEPS[n]); g.boundingSphere.center.y = opt.mid == null ? 1.5 : opt.mid; shapes.set(id, g); return g; };
    return K.model(key, { bones, shape, look: Object.assign({ scale: 0.8, bump: 0.008 }, opt.look), max, radius: opt.radius, mid: opt.mid, shadow: opt.shadow });
  }

  /* ---------------- 아군 반응로(코어) ---------------- */
  function core() {
    const v = make('core', [['base', null, [0, 0, 0]], ['r1', 'base', [0, 3.6, 0]], ['r2', 'base', [0, 3.6, 0]], ['orb', 'base', [0, 3.6, 0]]], (add) => {
      add(turn([[3.0, 0.5, 1], [3.3, 0.34], [3.5, 0]], 16), M.dark, null, UP); add(turn([[3.05, 0.53], [3.05, 0.46]], 16), M.cyan, null, UP); add(turn([[1.1, 1.5, 1], [1.4, 1.3], [1.5, 0.9], [2.2, 0.7, 1], [2.3, 0.5]], 16), M.plate, null, UP); add(turn([[1.12, 1.52], [0, 1.55]], 16), M.black, null, UP); add(turn([[1.43, 1.18], [1.47, 1.02]], 16), M.cyan, null, UP);
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, c = Math.cos(a), s = Math.sin(a); add(tube([[2.6, 0.4, 0], [2.95, 2.2, 0], [2.5, 4.3, 0], [1.5, 5.6, 0]], [0.34, 0.27, 0.2, 0.06], 6, 9), i % 2 ? M.plate : M.blue, null, [0, a, 0]); add(tube([[2.3, 0.9, 0], [2.66, 2.3, 0], [2.26, 4.1, 0]], [0.05, 0.05, 0.03], 4, 7), M.cyan, null, [0, a, 0]); add(box(0.9, 0.5, 0.9, 0.12), M.dark, [c * 2.7, 0.62, s * 2.7], [0, -a, 0]); }
      add(blob(0.95, 0.95, 0.95, 16, 12), glow('#2ac0ff', 1.35), null, null, null, 'orb'); add(gem(0.5, 1.7, 1.7, 6, 0.3), glow('#c0f0ff', 1.6), null, null, null, 'orb');
      for (const [b, r, n] of [['r1', 1.55, 5], ['r2', 1.95, 4]]) { add(ring(r, 0.09, 36, 6), M.steel, null, null, null, b); for (let i = 0; i < n; i++) { const a = i / n * TAU; add(box(0.3, 0.26, 0.34, 0.06), M.blue, [Math.cos(a) * r, Math.sin(a) * r, 0], [0, 0, a], null, b); add(box(0.05, 0.3, 0.12, 0), M.cyan, [Math.cos(a) * (r - 0.16), Math.sin(a) * (r - 0.16), 0], [0, 0, a], null, b); } }
    }, { radius: 7, mid: 3, max: 4, look: { rim: '#2a90ff', scale: 0.5, bump: 0.01 } });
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
    }, { radius: 10, mid: 4, max: 4, look: { rim: '#ff3a6a', dissolve: true, edge: '#ff5a2a', scale: 0.35, bump: 0.06 } });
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
    }, { radius: 14, mid: 4, max: 4, look: { rim: '#ff4a3a', dissolve: true, edge: '#ff8a2a', scale: 0.28, bump: 0.09 } });
    v.height = 11; v.pose = (t, open, hurt) => { const b = v.bones; for (let i = 0; i < N; i++) { const a = t * 1.1 + i * 1.7; b['a' + i].rotation.order = b['b' + i].rotation.order = 'YZX'; b['a' + i].rotation.z = Math.sin(a) * 0.1 - open * 0.12; b['b' + i].rotation.set(Math.sin(a * 0.7) * 0.18, 0, Math.sin(a - 0.7) * 0.16 + open * 0.1); b['c' + i].rotation.z = Math.sin(a - 1.4) * 0.24; } const q = 1 + Math.sin(t * 1.6) * 0.04; b.maw.scale.set(q + open * 0.1, q * (1 + open * 0.15), 1); b.crown.rotation.y = t * 0.2; b.crown.scale.setScalar(1 + open * 0.1 + Math.sin(t * (2.4 + hurt * 8)) * (0.02 + hurt * 0.05)); v.u.uPower.value = 0.8 + open * 0.4 + Math.sin(t * (1.6 + hurt * 10)) * (0.15 + hurt * 0.3); };
    return v;
  }

  /* ---------------- 작은 것들 ---------------- */
  const small = { scale: 2, bump: 0.002 };
  function pickup(kind) {
    const heal = kind === 'heal', c = heal ? '#28e070' : '#ffb020';
    return make('pickup' + kind, [['base', null, [0, 0, 0]]], (add) => {
      if (heal) { add(box(0.62, 0.42, 0.26, 0.05), S('#dfe6f0', 0.1, 0.4, 0.3)); for (const s of [-1, 1]) { add(box(0.26, 0.085, 0.02, 0), glow(c, 1.8), [0, 0, s * 0.135]); add(box(0.085, 0.26, 0.02, 0), glow(c, 1.8), [0, 0, s * 0.135]); } add(box(0.24, 0.05, 0.08, 0.015), M.dark, [0, 0.24, 0]); }
      else { add(gem(0.26, 0.42, 0.42, 6, 0.1), { c: '#e08a08', c2: '#ffd860', m: 0.2, r: 0.15, g: 0.8, w: 0 }); add(ring(0.36, 0.035, 20, 5), S('#e8c060', 0.9, 0.25, 0), null, [H, 0, 0]); }
    }, { look: small, radius: 1, mid: 0, shadow: false });
  }
  function drone() {
    return make('drone', [['base', null, [0, 0, 0]], ['fan', 'base', [0, 0.03, 0]]], (add) => {
      add(blob(0.2, 0.12, 0.15, 10, 7), M.plate); add(blob(0.07, 0.07, 0.07, 8, 6), glow('#ffc02a', 2), [0.16, -0.01, 0]); add(tube([[0.1, -0.1, 0], [0.32, -0.11, 0]], [0.03, 0.022], 6, 1), M.steel); add(box(0.14, 0.03, 0.42, 0.012), M.blue, [-0.03, 0.03, 0]);
      add(ring(0.31, 0.022, 22, 5), glow('#ffb02a', 1.4), null, [H, 0, 0], null, 'fan'); for (let i = 0; i < 4; i++) { const a = i * H; add(box(0.1, 0.03, 0.06, 0.01), M.dark, [Math.cos(a) * 0.31, 0, Math.sin(a) * 0.31], [0, -a, 0], null, 'fan'); }
    }, { look: small, radius: 1, mid: 0, shadow: false });
  }

  // 모든 종류를 등록해, 모양을 틈틈이 만들 수 있게 한다(NF_KIT.shapeNext)
  function warm() { for (const v of [core(), tower(), hive(), pickup('heal'), pickup('other'), drone()]) K.forget(v); root.NF_FPS_ALLIES.warm(); }
  root.NF_PROPS = { core, tower, hive, pickup, drone, warm };
})(window);
