/* 최전선 — 새 적의 모형과 장면 (오리지널): 도심의 거대 개체 「등불 나방」, 정면을 막는 「철문게」, 땅속으로 다니는 「땅거미」. 규칙은 fps-foes.js 에 있고 여기서는 읽기만 한다.
   앞 방향 +X, 단위 미터. 모형은 fps-models.js 의 목록에 더하고, 장면은 fps-battle.js 가 불러 쓴다. 셰이더 안에는 한글 주석을 넣지 않는다 */
(function (root) {
  'use strict';
  const K = root.NF_KIT, M = root.NF_FPS_MODELS, PI = Math.PI, TAU = PI * 2, H = PI / 2;
  const { plate, gem, turn, box, slab, tube, ring, blob } = K, { S, glow, BONE, eyes, spikes, legParts, gait } = M.tools, DEF = M.DEF;
  const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (k) => k * k * (3 - 2 * k), rnd = (a, b) => a + Math.random() * (b - a), SIDE = [[-1, 'l'], [1, 'r']];
  // 자세가 바뀔 때 값을 부드럽게 따라가게 한다. s 는 적마다 따로 있는 상태
  function soft(s) {
    const e = s.e || {}; if (s.who !== e.id) { s.who = e.id; s.last = s.t; s.q = {}; }
    const dt = Math.min(0.1, Math.max(0, s.t - s.last)); s.last = s.t;
    return (name, to, rate) => { const v = s.q[name]; return (s.q[name] = v == null ? to : v + (to - v) * Math.min(1, dt * (rate || 7))); };
  }

  /* ---------------- 철문게: 두 집게가 무쇠 문짝이 되어 앞을 막는다. 등에는 숨구멍 같은 등불이 있다 ---------------- */
  {
    const L = { n: 3, xs: [0.3, -0.1, -0.5], y: 0.62, z: 0.62, out: 0.5, up: 0.26, r: 0.085, shell: S('#1f6a62'), flesh: S('#0e2a2c', 0.6), foot: S('#174a46', 0.45, { c2: '#cfe6cf', k: 2 }), fan: 0.3, turn: [-0.3, 0, 0.3] }, shell = S('#0f3f3e', 0.36, { c2: '#4fae9a' }), skin = S('#123034', 0.6), iron = S('#30363c', 0.42, { m: 0.55 }), trim = S('#7a5a24', 0.35, { c2: '#d0a452', m: 0.6 });
    DEF.gate = {
      legs: L, rim: '#4fd8c0', goo: '#4ae0c0', shell: '#2a8478', stride: 2.6,
      bones: [['body', null, [0, 0.82, 0]], ['lamp', 'body', [-0.5, 0.62, 0]], ...SIDE.map(([s, k]) => ['d' + k, 'body', [0.62, 0.1, s * 0.98]])],
      make(add) {
        add(blob(0.72, 0.42, 0.82, 10, 7), skin, null, null, null, 'body'); add(plate(0.82, 0.58, 0.96, 0.5, 2.4, 1.1, 0.12, 10, 5), shell, [-0.06, 0, 0], null, null, 'body'); add(plate(0.6, 0.62, 0.7, 0.5, 2.2, 1.0, 0.12, 8, 3), shell, [-0.36, 0.0, 0], [0, 0, 0.3], null, 'body');
        eyes(add, [[0.66, 0.3, 0.22]], '#ffd24a', 0.07, 'body'); for (const s of [-1, 1]) add(tube([[0.35, 0.32, s * 0.2], [0.55, 0.42, s * 0.22], [0.66, 0.3, s * 0.22]], [0.05, 0.045, 0.05], 5, 3), skin, null, null, null, 'body');
        // 등불: 뒤로 돌아가면 드러나는 약점
        add(turn([[0.2, 0.12, 1], [0.32, 0.02], [0.36, -0.2]], 8), trim, null, [-H, 0, 0], null, 'lamp'); add(blob(0.26, 0.28, 0.26, 10, 7), glow('#ff8a2a', 1.6), [0, 0.3, 0], null, null, 'lamp'); for (let i = 0; i < 4; i++) add(tube([[0.24, 0.06, 0], [0.32, 0.3, 0], [0.06, 0.62, 0]], [0.045, 0.04, 0.02], 4, 4), trim, null, [0, i * H + 0.4, 0], null, 'lamp');
        for (const [s, k] of SIDE) {
          const b = 'd' + k, z = -s * 0.5; add(tube([[-0.5, -0.02, -s * 0.24], [-0.24, 0.12, s * 0.06], [0, 0.05, 0]], [0.17, 0.15, 0.13], 6, 4), shell, null, null, null, b); add(slab([[-0.47, -0.62], [0.47, -0.62], [0.47, 0.7], [s * 0.47, 0.98], [-s * 0.1, 1.06], [-s * 0.47, 0.86], [-0.47, 0.7]].filter((q, i, l) => i === 0 || Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) > 0.02), 0.15, 0.03), iron, [0.1, 0, z], null, null, b);
          for (const y of [-0.46, 0.12, 0.62]) add(box(0.06, 0.1, 0.9, 0.012), trim, [0.2, y, z], null, null, b); for (const y of [-0.46, 0.62]) for (const q of [-0.34, 0.34]) add(gem(0.05, 0.06, 0.06, 5), trim, [0.23, y, z + q], null, null, b); add(box(0.05, 1.0, 0.09, 0.012), trim, [0.2, 0.1, z], [s * 0.62, 0, 0], null, b); add(box(0.05, 1.5, 0.05, 0), glow('#5affd8', 1.3), [0.13, 0.12, -s * 0.965], null, null, b);
          for (let i = 0; i < 2; i++) add(tube([[0.1, -0.5 + i * 0.9, 0.02 * s], [0.12, -0.46 + i * 0.9, s * 0.14], [0.3, -0.4 + i * 0.9, s * 0.24]], [0.07, 0.05, 0.004], 5, 3), BONE, null, null, null, b);
        }
        legParts(add, L);
      },
      move(b, s) {
        gait(b, L, s.w, s.on, 0.34, 0.36); const e = s.e, to = soft(s), open = to('open', e.mode === 'swing' ? 0.55 + (1 - e.modeT / e.modeD) * 0.75 : e.mode === 'rest' ? 1 : e.held > 0 ? 0.8 : 0, e.mode === 'rest' ? 9 : 6), slam = e.mode === 'rest' ? clamp(1 - (e.modeD - e.modeT) / 0.3) : 0;
        b.body.position.y = 0.82 + Math.sin(s.w * 2) * 0.03 * s.on + (e.mode === 'swing' ? 0.14 * open : 0) - slam * 0.18; b.body.rotation.set(Math.sin(s.w) * 0.04 * s.on, 0, (e.mode === 'swing' ? 0.2 * open : 0) - slam * 0.3 + s.hit * 0.08); for (const [q, k] of SIDE) { b['d' + k].rotation.y = q * -1.45 * open * (1 - slam * 0.5); b['d' + k].rotation.x = q * Math.sin(s.w) * 0.03 * s.on; b['d' + k].position.x = 0.62 + slam * 0.3; } b.lamp.scale.setScalar(1 + Math.sin(s.t * 3 + s.seed) * 0.06 + open * 0.15); s.mat.uPower.value = 1 + open * 0.5;
      },
    };
  }

  /* ---------------- 땅거미: 삽 같은 앞발로 땅을 헤치고, 등가시만 땅 위로 내놓는다 ---------------- */
  {
    const L = { n: 2, xs: [0.0, -0.42], y: 0.42, z: 0.32, out: 0.42, up: 0.24, r: 0.07, shell: S('#4a4614'), flesh: S('#1e1c0a', 0.6), foot: S('#3a3410', 0.45, { c2: '#b0a070', k: 2 }), fan: 0.24, turn: [0.1, -0.5] }, shell = S('#2e2a0c', 0.42, { c2: '#837a24' }), skin = S('#241f0c', 0.7), claw = S('#3a2a1a', 0.5, { c2: '#9a8358' });
    DEF.digger = {
      legs: L, rim: '#b0a030', goo: '#d0e04a', shell: '#8a8430', stride: 4,
      bones: [['body', null, [0, 0.5, 0]], ['head', 'body', [0.5, 0.02, 0]], ['tail', 'body', [-0.46, 0, 0]], ...SIDE.flatMap(([s, k]) => [['s' + k, 'body', [0.36, 0, s * 0.34]], ['w' + k, 's' + k, [0.2, 0.12, s * 0.34]]])],
      make(add) {
        add(blob(0.56, 0.34, 0.42, 10, 7), skin, null, null, null, 'body'); for (let i = 0; i < 3; i++) add(plate(0.4 - i * 0.03, 0.42 - i * 0.03, 0.5 - i * 0.05, 0.5, 2.1, 1.1, 0.13, 9, 4), shell, [0.26 - i * 0.28, 0.01, 0], [0, 0, 0.1 + i * 0.06], null, 'body');
        add(blob(0.3, 0.2, 0.26, 9, 6), skin, null, null, null, 'tail'); add(plate(0.36, 0.28, 0.32, 0.6, 2.2, 1.1, 0.13, 8, 4), shell, [-0.02, 0, 0], [0, 0, 0.3], null, 'tail'); for (const s of [-1, 1]) add(tube([[-0.2, 0, s * 0.1], [-0.5, 0.04, s * 0.24], [-0.74, 0.18, s * 0.2]], [0.06, 0.045, 0.004], 5, 4), claw, null, null, null, 'tail');
        // 땅속에 있을 때 이것만 보인다: 끝이 빛나는 등가시 셋
        for (const [x, h, r] of [[0.16, 1.02, 0.1], [-0.14, 1.28, 0.115], [-0.44, 0.98, 0.095]]) { add(tube([[x, 0.26, 0], [x - 0.08, h * 0.62, 0], [x - 0.26, h, 0]], [r, r * 0.72, 0.012], 6, 5), claw, null, null, [1, 1, 0.7], 'body'); add(gem(0.05, 0.15, 0.05, 5, 0.02), glow('#ffb02a', 1.7), [x - 0.21, h - 0.1, 0], [0, 0, 0.7], null, 'body'); }
        add(blob(0.3, 0.2, 0.27, 9, 6), skin, [0.04, 0, 0], null, null, 'head'); add(plate(0.36, 0.26, 0.33, 0.3, 2.3, 1.15, 0.12, 9, 4), shell, [0.03, 0.02, 0], [0, 0, 0.12], null, 'head'); add(slab([[-0.3, 0.02], [0, 0.12], [0.3, 0.02], [0.2, -0.1], [-0.2, -0.1]], 0.3, 0.03), claw, [0.32, -0.04, 0], null, null, 'head'); eyes(add, [[0.22, 0.14, 0.16], [0.28, 0.06, 0.2, 0.7]], '#ffb02a', 0.05, 'head');
        for (const [s, k] of SIDE) { add(tube([[0, 0, 0], [0.12, 0.1, s * 0.2], [0.2, 0.12, s * 0.34]], [0.12, 0.12, 0.1], 6, 3), shell, null, null, null, 's' + k); add(blob(0.13, 0.13, 0.13, 6, 4), skin, null, null, null, 'w' + k); add(slab([[-0.17, 0.1], [0.17, 0.1], [0.24, -0.2], [0.15, -0.5], [-0.15, -0.5], [-0.24, -0.2]], 0.09, 0.025), claw, [0.24, -0.05, 0], [0, 0, 0.9], null, 'w' + k); for (const z of [-0.13, 0, 0.13]) add(tube([[0.44, -0.36, z], [0.6, -0.42, z * 1.2], [0.74, -0.38, z * 1.3]], [0.05, 0.035, 0.004], 4, 2), claw, null, null, null, 'w' + k); }
        legParts(add, L);
      },
      move(b, s) {
        const e = s.e, dig = e.mode === 'dig' || e.mode === 'sink' || e.mode === 'rise', daze = e.mode === 'daze', q = s.t * (dig ? 15 : 0) + s.seed; gait(b, L, dig ? q : s.w, dig ? 1 : s.on, 0.42); b.body.position.y = 0.5 + Math.sin(s.w * 2) * 0.03 * s.on - s.hit * 0.1; b.body.rotation.set(dig ? Math.sin(q * 0.5) * 0.12 : daze ? Math.sin(s.t * 9) * 0.16 : 0, 0, e.mode === 'sink' ? -0.55 * clamp(1 - e.modeT / e.modeD) : daze ? 0.12 : s.hit * 0.3 - s.bite * 0.25);
        b.head.rotation.set(daze ? Math.sin(s.t * 7) * 0.3 : 0, daze ? Math.sin(s.t * 5) * 0.4 : Math.sin(s.t * 1.5 + s.seed) * 0.12, s.bite * -0.3 - (dig ? 0.3 : 0)); b.tail.rotation.set(0, Math.sin(s.t * 2.4 + s.seed) * 0.15, 0.1); for (const [d, k] of SIDE) { const a = Math.sin(q + (d > 0 ? PI : 0)); b['s' + k].rotation.set(0, d * (dig ? a * 0.6 : 0.1 - s.bite * 0.4), dig ? a * 0.5 : daze ? -0.3 : Math.sin(s.w + (d > 0 ? PI : 0)) * 0.2 * s.on + s.bite * 0.9); b['w' + k].rotation.z = dig ? -a * 0.6 : -s.bite * 0.8; } s.mat.uPower.value = dig ? 1.35 + Math.sin(s.t * 6) * 0.25 : 1;
      },
    };
  }

  /* ---------------- 등불 나방: 날개를 접으면 옻칠한 등갓처럼 닫히고, 펴면 종이 날개와 가슴의 등불이 드러난다 ---------------- */
  {
    const body = S('#d8c9a8', 0.75, { c2: '#fff2d2' }), hide = S('#1a2140', 0.32, { c2: '#4a5c9c' }), gold = S('#b07c22', 0.3, { c2: '#f2cf78', m: 0.65 }), lacquer = S('#1c2344', 0.24, { m: 0.25 }), edge = S('#8e2622', 0.35, { m: 0.1 });
    const paper = (c, g) => ({ c, g, r: 0.8, m: 0, w: 0 }), spot = glow('#ffdc8a', 1.1), iris = S('#1a1230', 0.4), seam = glow('#ff9a2a', 0.7); // 접은 날개의 이음새로 빛이 샌다
    // 날개 조각의 테두리 [옆, 위]
    const INNER = [[-0.05, -0.2], [0, 0.35], [0.35, 0.95], [0.9, 1.25], [1.4, 1.35], [1.46, 0.5], [1.4, -0.35], [0.95, -0.62], [0.4, -0.55]], OUTER = [[-0.05, 1.35], [0.5, 1.55], [1.1, 1.85], [1.75, 2.0], [1.62, 1.3], [1.7, 0.75], [1.35, 0.3], [1.3, -0.2], [0.85, -0.45], [0.6, -0.8], [-0.05, -0.35], [0.02, 0.5]];
    const HIND = [[-0.05, 0.3], [0.6, 0.42], [1.35, 0.3], [1.72, -0.15], [1.55, -0.62], [1.62, -1.0], [1.15, -1.32], [0.98, -1.85], [0.86, -2.55], [0.66, -1.75], [0.42, -1.15], [0, -0.5]];
    DEF.moth = {
      rim: '#ffb45a', goo: '#ffb43a', shell: '#39487e', stride: 0, big: true, fly: true, perch: true, halo: '#4a2c08', chest: [0.6, 2.2],
      bones: [['body', null, [0, 2.2, 0]], ['heart', 'body', [0.5, 0.02, 0]], ['head', 'body', [0.3, 1.22, 0]], ['tail', 'body', [-0.12, -0.72, 0]], ['t2', 'tail', [-0.16, -0.72, 0]], ...SIDE.flatMap(([s, k]) => [['a' + k, 'head', [0.16, 0.26, s * 0.16]], ['f' + k, 'body', [-0.12, 0.42, s * 0.4]], ['g' + k, 'f' + k, [0, 0, s * 1.42]], ['h' + k, 'body', [-0.2, -0.25, s * 0.36]], ['c' + k, 'h' + k, [0, -2.45, s * 0.86]], ['p' + k, 'body', [0.16, -0.5, s * 0.3]], ['q' + k, 'body', [-0.1, -0.72, s * 0.3]]])],
      make(add) {
        const flat = (list, s) => list.map(([z, y]) => [z * s, y]), disc = [0, H, 0];
        // 몸통: 털목도리를 두른 가슴, 등불 심장과 금빛 살
        add(blob(0.5, 0.86, 0.52, 12, 9), hide, null, null, null, 'body'); add(plate(0.6, 0.95, 0.62, 1.7, 2.9, 1.5, 0.1, 9, 4), hide, null, null, null, 'body');
        for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU, c = Math.cos(a), n = Math.sin(a); add(tube([[c * 0.22, 0.1, n * 0.24], [c * 0.5, 0.02, n * 0.54], [c * 0.62, -0.3, n * 0.66]], [0.17, 0.15, 0.02], 5, 4), body, [0.02, 0.82, 0], null, null, 'body'); }
        add(blob(0.34, 0.46, 0.36, 12, 9), glow('#ffc258', 1.75), null, null, null, 'heart'); add(gem(0.16, 0.34, 0.34, 6, 0.05), glow('#fff6d8', 2.2), [0.24, 0, 0], null, null, 'heart');
        for (let i = -2; i <= 2; i++) add(tube([[-0.05, 0.58, 0], [0.36, 0.34, 0], [0.44, 0, 0], [0.36, -0.34, 0], [-0.05, -0.58, 0]], [0.03, 0.04, 0.045, 0.04, 0.03], 5, 8), gold, null, [0, i * 0.52, 0], null, 'heart'); for (const s of [-1, 1]) add(turn([[0.12, 0.16], [0.3, 0.08, 1], [0.34, -0.06]], 10), gold, [0, s * 0.56, 0], [-H * s, 0, 0], null, 'heart');
        // 머리: 큰 겹눈과 빗살 더듬이
        add(blob(0.32, 0.3, 0.32, 10, 8), hide, null, null, null, 'head'); add(plate(0.36, 0.36, 0.36, 0.9, 2.6, 1.2, 0.1, 8, 4), body, [-0.05, 0.02, 0], [0, 0, 0.3], null, 'head'); add(tube([[0.22, -0.12, 0], [0.4, -0.3, 0], [0.34, -0.52, 0]], [0.05, 0.035, 0.012], 5, 4), gold, null, null, null, 'head'); add(slab([[-0.2, 0.0], [-0.3, 0.2], [0, 0.42], [0.3, 0.2], [0.2, 0.0], [0, 0.1]], 0.05, 0.015), gold, [0.3, 0.14, 0], [0, 0, 0.25], null, 'head'); // 이마의 금빛 관
        for (const [s, k] of SIDE) {
          add(blob(0.17, 0.21, 0.15, 10, 7), glow('#4ff0dc', 1.15), [0.17, 0.03, s * 0.2], null, null, 'head'); add(blob(0.07, 0.09, 0.05, 7, 5), iris, [0.3, 0.02, s * 0.25], null, null, 'head');
          add(tube([[0, 0, 0], [0.18, 0.5, s * 0.24], [0.1, 0.98, s * 0.62]], [0.04, 0.035, 0.012], 5, 6), gold, null, null, null, 'a' + k); for (let i = 0; i < 7; i++) { const q = (i + 1) / 7, y = q * 0.94, z = s * (0.05 + q * q * 0.55), l = 0.34 * Math.sin(0.5 + q * 2.3); for (const d of [-1, 1]) add(tube([[0, 0, 0], [0, l * 0.55, d * l * 0.6], [0, l * 0.75, d * l]], [0.022, 0.018, 0.004], 3, 1), body, [0.17 - q * q * 0.06, y, z], null, null, 'a' + k); }
          // 날개: 앞면은 빛이 비치는 종이, 뒷면은 옻칠한 판과 금빛 살
          for (const [bone, line, at] of [['f' + k, INNER, 0], ['g' + k, OUTER, 0.015], ['h' + k, HIND, -0.05]]) { add(slab(flat(line, s), 0.035, 0.012), paper(bone[0] === 'f' ? '#ff8a2e' : bone[0] === 'g' ? '#e85a22' : '#c8381e', 0.34), [at + 0.03, 0, 0], null, null, bone); add(slab(flat(line, s), 0.05, 0.02), lacquer, [at - 0.022, 0, 0], null, [1, 1.03, 1.03], bone); }
          const rib = (bone, pts, r) => { for (const x of [0.055, -0.06]) add(tube(pts.map(([z, y]) => [x, y, z * s]), pts.map((_, i) => r * (1 - i * 0.22)), 4, 6), x > 0 ? gold : seam, null, null, null, bone); };
          rib('f' + k, [[0, 0.1], [0.7, 0.9], [1.4, 1.3]], 0.05); rib('f' + k, [[0, 0], [0.75, 0.3], [1.44, 0.45]], 0.04); rib('f' + k, [[0, -0.1], [0.7, -0.3], [1.4, -0.34]], 0.036); rib('g' + k, [[0, 1.3], [0.8, 1.6], [1.7, 1.97]], 0.045); rib('g' + k, [[0, 0.45], [0.8, 0.62], [1.68, 0.76]], 0.036); rib('g' + k, [[0, -0.3], [0.5, -0.35], [1.28, -0.2]], 0.03);
          rib('h' + k, [[0, 0.1], [0.8, 0.18], [1.7, -0.13]], 0.04); rib('h' + k, [[0, 0], [0.7, -0.35], [1.6, -0.98]], 0.036); rib('h' + k, [[0, -0.2], [0.45, -1.0], [0.86, -2.5]], 0.034);
          // 눈 무늬: 멀리서도 날개를 편 것을 알아보게 한다
          for (const [bone, z, y, r] of [['g' + k, 0.62, 0.62, 0.5], ['h' + k, 0.92, -0.42, 0.36]]) { add(turn([[0, 0.05], [r, 0.04, 1], [r, 0]], 18), edge, [0.05, y, z * s], disc, null, bone); add(turn([[0, 0.05], [r * 0.74, 0.04], [r * 0.74, 0]], 16), spot, [0.07, y, z * s], disc, null, bone); add(turn([[0, 0.05], [r * 0.34, 0.04], [r * 0.34, 0]], 10), iris, [0.09, y, z * s], disc, null, bone); }
          // 뒷날개 끝에 매단 등 장식
          add(tube([[0, 0.05, 0], [0, -0.16, 0]], [0.014, 0.014], 4, 1), gold, null, null, null, 'c' + k); add(turn([[0.05, 0.2], [0.15, 0.06], [0.15, -0.06], [0.05, -0.2]], 8), glow('#ff4a34', 1.5), [0, -0.36, 0], [-H, 0, 0], null, 'c' + k); add(tube([[0, 0, 0], [0.02, -0.2, 0], [0, -0.42, 0]], [0.035, 0.05, 0.01], 5, 3), edge, [0, -0.56, 0], null, null, 'c' + k);
          add(tube([[0, 0, 0], [0.32, -0.42, s * 0.34], [0.22, -1.0, s * 0.26], [0.36, -1.62, s * 0.18]], [0.09, 0.075, 0.05, 0.015], 5, 7), hide, null, null, null, 'p' + k); add(tube([[0, 0, 0], [-0.06, -0.4, s * 0.46], [0.02, -0.95, s * 0.36], [0.1, -1.42, s * 0.26]], [0.09, 0.07, 0.05, 0.015], 5, 7), hide, null, null, null, 'q' + k);
        }
        // 배: 마디마다 새어 나오는 빛
        for (let i = 0; i < 3; i++) { add(blob(0.36 - i * 0.03, 0.27, 0.38 - i * 0.03, 10, 6), hide, [-i * 0.05, -i * 0.3, 0], null, null, 'tail'); add(ring(0.31 - i * 0.03, 0.05, 14, 5), glow('#ffa63a', 1.2), [-i * 0.05 - 0.02, -i * 0.3 - 0.16, 0], [H, 0, 0], null, 'tail'); }
        for (let i = 0; i < 2; i++) { add(blob(0.27 - i * 0.05, 0.25, 0.28 - i * 0.05, 9, 5), hide, [0.02 + i * 0.06, -0.12 - i * 0.28, 0], null, null, 't2'); add(ring(0.22 - i * 0.05, 0.04, 12, 5), glow('#ffa63a', 1.2), [0.03 + i * 0.06, -0.27 - i * 0.28, 0], [H, 0, 0], null, 't2'); } add(tube([[0.1, -0.52, 0], [0.18, -0.74, 0], [0.3, -0.92, 0]], [0.12, 0.07, 0.006], 6, 4), gold, null, null, null, 't2');
      },
      move(b, s) {
        const t = s.t, e = s.e || {}, m = e.mode, go = soft(s), rage = e.enraged ? 1 : 0, fly = m === 'fly' || m == null, dive = m === 'dive', down = m === 'down' && e.y < 0.4, cast = m === 'cast';
        const open = go('open', m === 'drink' ? 1 : fly || dive ? 0.92 : m === 'down' ? 0.8 : 0, m === 'drink' ? 5 : 8), flap = go('flap', fly ? 1 : 0), sw = go('sweep', dive ? 1 : 0, 9), lie = go('lie', down ? 1 : 0, 6), load = cast ? clamp(1 - e.modeT / e.modeD) : 0, up = go('up', cast ? 1 : 0), shut = 1 - open;
        const wing = Math.sin(t * 10) * flap, breathe = Math.sin(t * 1.7) * 0.05, shiver = Math.sin(t * 46) * 0.03 * load * (1 - lie);
        b.body.position.y = 2.2 + wing * -0.22 + Math.sin(t * 1.4) * 0.05 * (1 - lie) - lie * 1.02 + up * 0.12 - s.hit * 0.05; b.body.rotation.set(Math.sin(t * 0.9) * 0.03 + lie * 0.14, 0, -0.5 * flap - 1.05 * sw - 0.34 * lie + 0.1 * up + s.hit * 0.08);
        b.head.rotation.set(0, Math.sin(t * 0.8) * 0.16 * (1 - sw), 0.3 * flap + 0.7 * sw - 0.2 * lie + Math.sin(t * 1.2) * 0.05); b.tail.rotation.z = Math.sin(t * 1.1) * 0.06 - 0.25 * flap - 0.5 * sw + 0.5 * lie; b.t2.rotation.z = Math.sin(t * 1.1 - 0.7) * 0.1 - 0.3 * flap + 0.4 * lie;
        for (const [g, k] of SIDE) {
          b['f' + k].position.y = 0.42 - 0.78 * shut; b['h' + k].position.y = -0.25 + 0.3 * shut; b['f' + k].rotation.set(-g * (wing * 0.55 + 0.14 * open + breathe * open - lie * 0.5 - up * 0.1), g * (1.5 * shut - 0.12 * open - 0.7 * sw + shiver), 0); b['g' + k].rotation.set(-g * wing * 0.4, g * (1.6 * shut - 0.08 * open + 0.1 * breathe - 0.35 * sw + shiver * 1.5 + (g > 0 ? 0.06 * shut : 0)), 0);
          b['h' + k].rotation.set(-g * (Math.sin(t * 10 - 0.7) * flap * 0.4 - lie * 0.35 + 0.04 * open), g * (1.95 * shut - 0.2 * open - 0.5 * sw + (g > 0 ? 0.07 * shut : 0)), -0.35 * sw); b['c' + k].rotation.set(Math.sin(t * 2.1 + g) * 0.16, 0, 0.4 * flap + 0.9 * sw + Math.sin(t * 1.8) * 0.1);
          b['a' + k].rotation.set(g * (Math.sin(t * 2.3 + g) * 0.07 + load * 0.25), 0, -0.1 + Math.sin(t * 1.9 + g) * 0.08 - 0.5 * sw - load * 0.3); b['p' + k].rotation.set(0, 0, 0.7 * flap + 1.1 * sw - 0.3 * lie); b['q' + k].rotation.set(0, 0, -0.6 * flap - 0.8 * sw + 0.3 * lie);
        }
        const beat = 0.5 + 0.5 * Math.sin(t * (rage ? 11 : 6)); b.heart.scale.setScalar(0.86 + open * 0.34 + beat * 0.1 * open + load * 0.1); s.mat.uPower.value = 0.35 + open * 0.85 + beat * 0.18 * open + load * 0.5 - lie * 0.25;
      },
    };
  }

  /* ---------------- 소리 ---------------- */
  const A = root.NF_AUDIO;
  if (A && A.add) {
    A.add('gateopen', ({ tone, noise, sweep }) => { sweep(0.7, 0.13, 260, 900, 'bandpass', 0, 0.35); tone(92, 0.7, 'sawtooth', 0.07, 1.5); for (let i = 0; i < 4; i++) noise(0.05, 0.12, 2400, i * 0.13); }, 1.1);
    A.add('gateslam', ({ tone, noise }) => { noise(0.22, 0.32, 620); tone(70, 0.45, 'sine', 0.36, 0.5); tone(415, 0.5, 'triangle', 0.09, 0.9); tone(622, 0.4, 'triangle', 0.05, 0.9); }, 1);
    A.add('digwarn', ({ tone, noise }) => { tone(66, 1.2, 'sine', 0.26, 1.7); for (let i = 0; i < 8; i++) noise(0.08, 0.05 + i * 0.012, 520 + i * 60, i * 0.14); }, 1.2);
    A.add('digburst', ({ tone, noise, sweep }) => { noise(0.4, 0.3, 480); tone(82, 0.4, 'sine', 0.3, 0.5); sweep(0.35, 0.12, 700, 2200, 'bandpass', 0, 0.12); }, 1);
    A.add('digsink', ({ noise, sweep }) => { sweep(0.8, 0.13, 1200, 180, 'bandpass'); for (let i = 0; i < 5; i++) noise(0.09, 0.08, 420, i * 0.15); }, 0.9);
    A.add('mothcry', ({ tone, noise, sweep }) => { tone(410, 1.1, 'sawtooth', 0.07, 0.42); tone(617, 1.2, 'triangle', 0.11, 0.38, 0.05); tone(98, 1.4, 'sine', 0.26, 0.6); sweep(1.1, 0.12, 2600, 480, 'bandpass', 0, 0.08); noise(0.5, 0.1, 500, 0.1); }, 0.9);
    A.add('mothwing', ({ noise, sweep }) => { for (let i = 0; i < 3; i++) { sweep(0.2, 0.18, 900, 260, 'bandpass', i * 0.17, 0.04); noise(0.12, 0.09, 340, i * 0.17); } }, 1.2);
    A.add('mothopen', ({ tone, sweep }) => { [587, 784, 1175].forEach((f, i) => tone(f, 0.5, 'sine', 0.09, 0, i * 0.07)); sweep(0.5, 0.08, 700, 3400, 'bandpass', 0, 0.2); }, 1.4, true);
    A.add('mothfall', ({ tone, noise }) => { tone(740, 0.6, 'triangle', 0.12, 0.25); noise(0.35, 0.3, 700, 0.42); tone(62, 0.5, 'sine', 0.36, 0.5, 0.42); [1568, 1319, 1047].forEach((f, i) => tone(f, 0.16, 'sine', 0.06, 0, 0.1 + i * 0.07)); }, 1.1);
    A.add('ember', ({ noise, tone, sweep }) => { sweep(0.9, 0.1, 500, 1900, 'bandpass', 0, 0.5); tone(233, 0.5, 'triangle', 0.08, 1.6); noise(0.3, 0.07, 1500, 0.2); }, 1.1);
    A.add('netzap', ({ tone, sweep }) => { tone(1480, 0.18, 'sawtooth', 0.07, 0.3); sweep(0.3, 0.16, 5200, 900, 'highpass'); tone(110, 0.25, 'square', 0.08, 0.6); }, 1);
    A.add('netwarn', ({ tone }) => { [0, 0.2, 0.4, 0.6].forEach((d, i) => tone(660 + i * 90, 0.11, 'square', 0.045, 0, d)); }, 1.2, true);
    A.add('swoop', ({ tone, sweep }) => { sweep(0.85, 0.24, 300, 2400, 'bandpass', 0, 0.45); tone(196, 0.8, 'sawtooth', 0.06, 2.4); }, 1.1);
    A.add('darken', ({ tone, sweep }) => { tone(330, 2.4, 'sine', 0.13, 0.25); tone(220, 2.6, 'triangle', 0.1, 0.3, 0.1); sweep(2.4, 0.09, 2200, 160, 'lowpass', 0, 0.4); }, 1, true);
    A.add('lamp', ({ tone }) => { tone(1319, 0.7, 'sine', 0.08); tone(1976, 0.9, 'sine', 0.05, 0, 0.09); }, 1.3, true);
  }

  /* ---------------- 장면: 등장·처치·분노와 공격의 빛 ---------------- */
  // k: fps-battle.js 가 넘겨주는 도구 (fx, boom, beam, dust, near, splash, crumble, finale, later, V, game, now, ctx …)
  function create(k) {
    const { fx, boom, beam, dust, near, splash, crumble, finale, later, V, ctx, calm } = k, GOLD = '#ffb43a', sound = (n, at) => ctx.sound && ctx.sound(n, at), lifts = (x, y, z, n, w) => { for (let i = 0; i < n; i++) fx.one('glow', x + rnd(-w, w), y + rnd(-1, 1.5), z + rnd(-w, w), i % 3 ? '#ffb85a' : '#ff6a3a', { v: [rnd(-0.6, 0.6), rnd(1.6, 4.6), rnd(-0.6, 0.6)], life: rnd(1.4, 2.8), size: rnd(0.12, 0.3), delay: rnd(0, 0.5) }); };
    let dust_ = 0;
    const death = {
      // 철문게: 문짝이 떨어져 나가고 등불이 꺼진다
      gate: { T: 1.7, start(c, v) { splash(v, 12, 1.2); fx.shards(c.x, 1.3, c.z, '#4a5258', 7, 6, 0.5, c.d); fx.one('flash', c.x, 1.7, c.z, '#ff9a3a', { size: calm() ? 1 : 2.2, life: 0.25 }); sound('gateslam', c); }, step(c, q, dt, v) { const a = clamp(c.t / 0.5), s = a * a, b = v.bones; v.splay(s); b.body.position.y = 0.82 - s * 0.42; b.lamp.scale.setScalar(Math.max(0.05, 1 - s)); for (const [d, n] of SIDE) { const g = b['d' + n]; g.rotation.y = d * -(0.5 + s); g.rotation.z = -s * 1.35; g.position.x = 0.62 + s * 0.5; g.position.y = 0.1 - s * 0.3; } if (a >= 1 && !c.land) { c.land = 1; dust(c.x, c.z, 1.6); ctx.shake(near(c.x, c.z, 4) * 0.35, 0.04); } v.u.uPower.value = 1 - q; crumble(v, q, 0.6); } },
      // 땅거미: 뒤집혀 다리를 오므리고 흙으로 무너진다
      digger: { T: 1.3, start(c, v) { splash(v, 9, 0.9); fx.shards(c.x, 0.8, c.z, '#c8bc7a', 5, 5, 0.3, c.d); }, step(c, q, dt, v) { const a = clamp(c.t / 0.45), s = ease(a); c.x += c.d[0] * 2.6 * dt * (1 - q); c.z += c.d[2] * 2.6 * dt * (1 - q); v.root.position.set(c.x, Math.sin(a * PI) * 0.6 + s * 0.62, c.z); v.root.rotation.x = c.side * PI * s; v.curl(s * 0.9); crumble(v, q, 0.55); }, end(c) { dust(c.x, c.z, 1.3); } },
      // 나방: 날개가 가장자리부터 타들어 가며 떨어지고, 심장이 깨지면 갇혀 있던 빛이 하늘로 올라간다
      moth: { T: 3.3, start(c, v) { c.y0 = v.root.position.y; splash(v, 16, 1.4); ctx.shake(0.7, 0.4); sound('mothcry', c); c.next = 0; c.dir = v.root.rotation.y; },
        step(c, q, dt, v) {
          const t = c.t, a = clamp(t / 1.15), b = v.bones, y = c.y0 * (1 - a * a), e = v.s.e; if (e) { e.mode = 'down'; e.modeT = 1; e.y = y; } v.s.hit = 0.6 * Math.abs(Math.sin(t * 24)) * (1 - q); v.pose(); v.root.position.set(c.x, y, c.z); v.root.rotation.set(0, c.dir + ease(a) * c.side * TAU, c.side * 0.12 * a);
          if (a >= 1 && !c.land) { c.land = 1; ctx.shake(near(c.x, c.z, 6) * 0.8, 0.2); fx.wave(c.x, 0.1, c.z, 6, GOLD, 0.7); for (let i = 0; i < 10; i++) { const w = i / 10 * TAU; dust(c.x + Math.cos(w) * 2.2, c.z + Math.sin(w) * 2.2, 1.7); } fx.stain(c.x, c.z, 4, '#140c08', 16); sound('mothfall', c); }
          c.next -= dt; if (c.next <= 0 && t < 2.8) { c.next = 0.035; const s = Math.random() < 0.5 ? -1 : 1, w = rnd(0.8, 2.9) * (1 - q * 0.5), r = v.root.rotation.y, x = c.x - Math.sin(r) * -s * w * -1, z = c.z + Math.cos(r) * s * w; fx.one('fire', x, y + rnd(0.6, 2.6), z, '#ff7a1a', { v: [0, 2, 0], life: 0.5, size: rnd(0.4, 0.8) }); fx.one('glow', x, y + rnd(0.6, 2.6), z, GOLD, { v: [rnd(-0.5, 0.5), rnd(1, 3), rnd(-0.5, 0.5)], life: 1.2, size: 0.14 }); }
          for (const n of ['gl', 'gr', 'hl', 'hr']) b[n].scale.setScalar(Math.max(0.05, 1 - clamp((t - 0.7) / 1.8) * 0.75)); b.heart.scale.setScalar(1.1 + clamp((t - 1.4) / 1.6) * 0.9 + Math.sin(t * 34) * 0.06); v.u.uPower.value = 1 + q * 3; crumble(v, q, 0.55);
        }, end(c, v) { finale(c, GOLD, v.def.shell); lifts(c.x, 2, c.z, 90, 5); sound('lamp', c); } },
    };

    // 등장: 거리의 등불이 차례로 켜지며 그림자가 내려온다
    function arrive(e) {
      if (e.variant !== 'moth') return false; const g = k.game(), list = root.NF_FPS_FOES.perches(g.map).filter((q) => Math.abs(q.z - e.z) < 40).sort((a, b) => b.z - a.z);
      list.forEach((q, i) => later(0.08 * i, () => { fx.one('flash', q.x, q.y - 0.8, q.z, GOLD, { size: calm() ? 1 : 2.4, life: 0.5 }); fx.spray('glow', q.x, q.y - 0.6, q.z, GOLD, 5, { speed: 1.6, life: 1.2, size: 0.16, up: 1.4, drag: 1 }); }));
      beam(V(e.x, 60, e.z), V(e.x, 12, e.z), 1.4, GOLD, 1.3); for (const [r, d] of [[8, 0.3], [14, 0.5]]) fx.one('wave', e.x, 0.12, e.z, GOLD, { size: r, life: 1.2, delay: d }); lifts(e.x, 9, e.z, 40, 5); ctx.shake(0.9, 0.4); ctx.pulse(GOLD, 0.4); ctx.onBoss(e); sound('mothcry', e); return true;
    }
    const WARN = { ember: 'ember', net: 'netwarn', swoop: 'swoop', dark: 'darken' };
    function event(e) {
      if (e.type === 'zapline') { const n = 5, a = V(e.x, 0.35, e.z), b = V(e.x2, 0.35, e.z2); let prev = a; for (let i = 1; i <= n; i++) { const p = a.clone().lerp(b, i / n); if (i < n) p.y += rnd(-0.2, 0.6); beam(prev, p, 0.09, '#ffd27a', 0.3); prev = p; } for (let i = 0; i <= 8; i++) { const p = a.clone().lerp(b, i / 8); fx.spray('spark', p.x, 0.3, p.z, '#ffe0a0', 3, { speed: 6, life: 0.4, size: 0.018, grav: 9, up: 3 }); } sound('netzap', { x: (e.x + e.x2) / 2, z: (e.z + e.z2) / 2 }); return true; }
      if (e.type === 'gate') { if (e.what === 'open') sound('gateopen', e); else { sound('gateslam', e); fx.wave(e.x, 0.1, e.z, 3, '#8affe0', 0.4); fx.spray('spark', e.x, 0.7, e.z, '#ffd08a', 12, { speed: 7, life: 0.5, size: 0.022, grav: 10 }); dust(e.x, e.z, 1.4); ctx.shake(near(e.x, e.z, 4) * 0.5, 0.05); } return true; }
      if (e.type === 'dig') {
        if (e.what === 'warn') sound('digwarn', e); else if (e.what === 'sink') { sound('digsink', e); for (let i = 0; i < 5; i++) dust(e.x + rnd(-0.8, 0.8), e.z + rnd(-0.8, 0.8), 1.2); }
        else { sound('digburst', e); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; dust(e.x + Math.cos(a) * 1.3, e.z + Math.sin(a) * 1.3, 1.6); } fx.shards(e.x, 0.4, e.z, k.game().mapKey === 'canyon' ? '#6e564e' : '#77727e', 8, 7, 0.34); fx.wave(e.x, 0.1, e.z, e.r || 2, '#e8dcb0', 0.4); ctx.shake(near(e.x, e.z, 4) * 0.4, 0.04); }
        return true;
      }
      if (e.type !== 'moth') return false; const w = e.what, y = e.y + 2.2;
      if (w === 'cast') { sound(WARN[e.kind], e); if (e.kind === 'dark') { for (const q of root.NF_FPS_FOES.perches(k.game().map)) if (Math.abs(q.z - e.z) < 45) { const v = [(e.x - q.x) / 1.1, (y - q.y) / 1.1, (e.z - q.z) / 1.1]; for (let i = 0; i < 5; i++) fx.one('glow', q.x, q.y - 0.7, q.z, GOLD, { v, life: 1.1, size: 0.26, delay: i * 0.12 }); } } else fx.spray('glow', e.x, y, e.z, GOLD, 10, { speed: 3, life: 0.7, size: 0.18, drag: 1.5 }); }
      else if (w === 'go') { sound('mothwing', e); lifts(e.x, e.y, e.z, 6, 0.8); } else if (w === 'land') { fx.spray('spark', e.x, e.y + 0.3, e.z, GOLD, 12, { speed: 5, life: 0.6, size: 0.02, grav: 9 }); dust(e.x, e.z, 1.2); }
      else if (w === 'open') { sound('mothopen', e); fx.one('flash', e.x, y, e.z, GOLD, { size: calm() ? 1.6 : 3.6, life: 0.4 }); fx.one('wave', e.x, y - 2, e.z, GOLD, { size: 5, life: 0.7 }); }
      else if (w === 'fall') { sound('mothfall', e); boom(e.x, y, e.z, 2.6, GOLD, true); fx.shards(e.x, y, e.z, '#ffb45a', 10, 6, 0.5); later(0.42, () => { fx.wave(e.x, 0.1, e.z, 5.5, GOLD, 0.6); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; dust(e.x + Math.cos(a) * 2, e.z + Math.sin(a) * 2, 1.6); } ctx.shake(near(e.x, e.z, 6) * 0.7, 0); }); }
      else if (w === 'dive') { sound('mothwing', e); ctx.shake(0.25, 0); } else if (w === 'rage') { sound('mothcry', e); lifts(e.x, y, e.z, 26, 2.4); fx.one('wave', e.x, y, e.z, GOLD, { size: 7, life: 0.9 }); ctx.pulse(GOLD, 0.3); }
      else if (w === 'dark') { sound('lamp', e); for (const [r, d] of [[e.r * 1.6, 0], [e.r * 3, 0.1]]) fx.one('wave', e.x, 0.14, e.z, '#8a6aff', { size: r, life: 0.8, delay: d }); if (!e.safe) ctx.pulse('#4a1a8a', 0.6); }
      return true;
    }
    // 날아다니는 동안 빛가루를 흘리고, 다음에 앉을 등불이 먼저 밝아진다
    function sync(dt) {
      const g = k.game(), now = k.now(); dust_ -= dt; const shed = dust_ <= 0; if (shed) dust_ = 0.05;
      for (const e of g.enemies) {
        if (e.type === 'digger' && e.hp > 0) { // 땅속으로 드나드는 높이와 흙먼지
          const v = k.view(e.id); if (!v) continue; const depth = root.NF_FPS_FOES.DIG.depth, p = e.modeT / e.modeD; v.rise = Math.max(0, (v.rise || 0) - dt * 2.2); if (v.was && !e.under) v.rise = 1; v.was = e.under;
          v.root.position.y = e.mode === 'sink' ? depth * ease(1 - p) : e.under ? depth + Math.sin(now * 9) * 0.05 - (e.mode === 'rise' ? 0.35 : 0) : depth * v.rise * v.rise * v.rise * 0.8 + Math.sin(v.rise * PI) * 0.9; if (e.mode === 'rise') v.root.position.x += Math.sin(now * 50) * 0.05;
          if (shed && (e.under || e.mode === 'sink')) { const c = g.mapKey === 'canyon' ? '#7a5f54' : g.mapKey === 'city' ? '#6f7488' : '#9a94a2', a = rnd(0, TAU), hot = e.mode === 'rise' ? 1.6 : 0.6; fx.one('dirt', e.x + Math.cos(a) * hot, 0.1, e.z + Math.sin(a) * hot, c, { v: [Math.cos(a) * 1.4, rnd(2, 4), Math.sin(a) * 1.4], life: 0.6, size: 0.09, grav: 13 }); if (Math.random() < 0.6) fx.one('smoke', e.x, 0.25, e.z, c, { v: [0, 0.5, 0], life: 1.2, size: 0.55 }); }
          continue;
        }
        if (e.variant !== 'moth' || e.hp <= 0) continue; const air = e.mode === 'fly' || e.mode === 'dive';
        if (shed && air) fx.one('glow', e.x + rnd(-1.6, 1.6), e.y + rnd(1, 3.4), e.z + rnd(-1, 1), GOLD, { v: [rnd(-0.4, 0.4), -0.7, rnd(-0.4, 0.4)], life: 1.3, size: rnd(0.08, 0.2) });
        if (e.mode === 'fly' && e.to) { const p = 1 - e.modeT / e.modeD; fx.put('glow', e.to.x, e.to.y - 0.7, e.to.z, (1.6 + p * 2.4) * (calm() ? 1 : 1 + Math.sin(now * 14) * 0.12), '#a05a12'); fx.put('wave', e.to.x, 0.1, e.to.z, 2.2 + p * 2.4, '#a06a1a'); }
        if (e.mode === 'drink') { fx.put('glow', e.x, e.y + 2.2, e.z, 3.4, '#6a3a0a'); if (shed) { const a = rnd(0, TAU), q = rnd(2.4, 4); fx.one('glow', e.x + Math.cos(a) * q, e.y + rnd(0.4, 4), e.z + Math.sin(a) * q, '#ffd07a', { v: [-Math.cos(a) * q * 1.4, 0, -Math.sin(a) * q * 1.4], life: 0.65, size: 0.13 }); } }
      }
    }
    return { death, arrive, event, sync };
  }
  root.NF_FPS_BOSS = { create };
})(window);
