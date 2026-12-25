/* 최전선 — 작전의 장면: 지킬 것(불씨 수레, 냉각 펌프, 등탑)의 모형과 어둠. 규칙은 fps-ops.js 에 있고 여기서는 읽어서 그리기만 한다.
   모형은 셋뿐이고 다른 것과 함께 묶어 그린다. 셰이더 안에는 한글 주석을 넣지 않는다 */
(function (root) {
  'use strict';
  const T = root.THREE, K = root.NF_KIT, OPS = root.NF_FPS_OPS, PI = Math.PI, TAU = PI * 2, H = PI / 2, UP = [-H, 0, 0], { ko } = root.NF_FPS_LANG;
  const { box, turn, tube, ring, gem, slab } = K, clamp = (v) => Math.max(0, Math.min(1, v)), rnd = (a, b) => a + Math.random() * (b - a);
  const S = (c, m, r, w) => ({ c, m, r, w }), glow = (c, g) => ({ c, g: g || 1.4, w: 0 });
  const RED = S('#8e2320', 0.05, 0.5, 0.45), GOLD = S('#b08030', 0.6, 0.35, 0.35), WOOD = S('#4a2f20', 0, 0.8, 0.5), IRON = S('#1d2433', 0.5, 0.5, 0.6), STEEL = S('#8f98aa', 0.8, 0.35, 0.6), STONE = S('#7d8292', 0, 0.85, 0.5);
  const SAFE = '#ffe9a8', FIRE = '#ffa840', COOL = '#5ad0ff';

  const shapes = new Map();
  function make(key, bones, fill, opt) {
    const names = bones.map((b) => b[0]), shape = (n) => { const id = key + n; let g = shapes.get(id); if (g) return g; const parts = []; fill((g, s, at, rot, scl, bone) => parts.push([g, s, at, rot, scl, names.indexOf(bone || names[0])])); g = K.build(parts, opt.radius, K.STEPS[n]); g.boundingSphere.center.y = opt.mid; shapes.set(id, g); return g; };
    return K.model('op' + key, { bones, shape, look: { rim: opt.rim, scale: 0.8, bump: 0.008 }, max: 3, radius: opt.radius, mid: opt.mid });
  }
  const round = (n, r, fn) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + PI / n; fn(Math.cos(a) * r, Math.sin(a) * r, a, i); } };

  // 불씨 수레: 붉은 차체 위의 등롱에 큰 불씨가 타오른다. 앞은 -z
  function cart() {
    const v = make('cart', [['base', null, [0, 0, 0]], ['wf', 'base', [0, 0.56, -0.95]], ['wb', 'base', [0, 0.56, 0.95]], ['fire', 'base', [0, 2.05, 0.1]]], (add) => {
      add(box(1.5, 0.2, 3.0, 0.05), WOOD, [0, 0.84, 0]); add(box(0.5, 0.18, 2.6, 0.04), IRON, [0, 0.66, 0]);
      for (const s of [-1, 1]) { add(box(0.1, 0.36, 3.1, 0.03), RED, [s * 0.78, 1.0, 0]); add(box(0.13, 0.05, 3.16, 0.012), GOLD, [s * 0.78, 1.2, 0]); add(slab([[-0.75, 1.0], [-1.55, 0.95], [-1.95, 0.42], [-1.85, 0.36], [-1.4, 0.7], [-0.75, 0.72]], 0.09, 0.02), IRON, [s * 0.62, 0, 0], [0, s * -0.22, 0]); }
      for (const z of [-1.52, 1.52]) { add(box(1.5, 0.36, 0.1, 0.03), RED, [0, 1.0, z]); add(box(1.56, 0.05, 0.13, 0.012), GOLD, [0, 1.2, z]); }
      for (const [b, z] of [['wf', 0], ['wb', 0]]) for (const s of [-1, 1]) { add(turn([[0, 0.07], [0.5, 0.07, 1], [0.56, 0.05, 1], [0.56, -0.05, 1], [0.5, -0.07, 1], [0, -0.07]], 14), IRON, [s * 0.94, 0, z], [0, H, 0], null, b); add(ring(0.42, 0.03, 18, 5), GOLD, [s * 1.02, 0, z], [0, H, 0], null, b); for (let i = 0; i < 3; i++) add(box(0.05, 0.8, 0.07, 0.015), WOOD, [s * 1.02, 0, z], [i / 3 * PI, 0, 0], null, b); add(turn([[0, 0.09], [0.1, 0.06], [0.12, -0.04]], 8), GOLD, [s * 1.04, 0, z], [0, s * H, 0], null, b); }
      add(turn([[0.6, 1.72, 1], [0.74, 1.7], [0.56, 1.36], [0.34, 1.2], [0.5, 0.96], [0.66, 0.92]], 10), GOLD, [0, 0, 0.1], UP); round(6, 0.6, (x, z) => add(tube([[x, 1.66, z + 0.1], [x * 1.16, 2.2, z * 1.16 + 0.1], [x * 1.02, 2.78, z * 1.02 + 0.1]], [0.035, 0.03, 0.035], 5, 5), GOLD));
      add(turn([[0, 3.42], [0.08, 3.36], [0.2, 3.12], [0.62, 2.92], [1.02, 2.8], [0.96, 2.74, 1], [0.1, 2.78]], 6), RED, [0, 0, 0.1], UP); add(gem(0.09, 0.3, 0.1, 6, 0.04), GOLD, [0, 3.5, 0.1]); round(6, 0.98, (x, z) => add(turn([[0.02, 0.1], [0.07, 0.02], [0.02, -0.08]], 6), GOLD, [x, 2.72, z + 0.1], UP));
      add(K.blob(0.4, 0.44, 0.4, 12, 9), glow(FIRE, 1.7), null, null, null, 'fire'); add(gem(0.26, 0.62, 0.4, 6, 0.06), glow('#fff0c0', 1.9), null, null, null, 'fire');
      for (const s of [-1, 1]) { add(tube([[0, 0, 0], [0, 0.34, -0.04], [0, 0.42, -0.24]], [0.03, 0.03, 0.02], 5, 4), IRON, [s * 0.72, 1.2, -1.42]); add(turn([[0.05, 0.14], [0.12, 0.08], [0.12, -0.08], [0.05, -0.14]], 8), glow(FIRE, 1.4), [s * 0.72, 1.46, -1.66], UP); }
      for (let i = 0; i < 3; i++) add(K.blob(0.3, 0.2, 0.24, 8, 6), WOOD, [-0.42 + i * 0.42, 1.06, 1.14]);
    }, { radius: 2.7, mid: 1.7, rim: '#7a4a18' });
    v.roll = 0; v.last = null; v.pose = (w, now, dt) => {
      const b = v.bones, go = v.last == null ? 0 : v.last - w.z; v.last = w.z; v.roll += go / 0.56; b.wf.rotation.x = b.wb.rotation.x = -v.roll; v.yaw = v.yaw == null ? w.dir : v.yaw + (w.dir - v.yaw) * Math.min(1, dt * 4);
      const k = w.hp / w.max, move = go > 0; b.base.position.y = move ? Math.abs(Math.sin(v.roll * 2)) * 0.025 : 0; b.base.rotation.set(w.hp > 0 ? 0 : 0.12, -v.yaw, w.hp > 0 ? 0 : 0.3); const beat = 0.8 + 0.2 * k + Math.sin(now * 5) * 0.05; b.fire.scale.setScalar(w.hp > 0 ? beat : 0.3); b.fire.rotation.y = now * 0.8; b.fire.position.y = 2.05 + Math.sin(now * 2.2) * 0.05;
      v.u.uPower.value = w.hp > 0 ? 0.6 + 0.6 * k : 0.05;
    };
    return v;
  }
  // 냉각 펌프: 피스톤이 오르내리고 옆 바퀴가 돈다. 약해질수록 느려진다
  function pump() {
    const v = make('pump', [['base', null, [0, 0, 0]], ['rod', 'base', [0, 2.3, 0]], ['wheel', 'base', [0, 1.35, 1.12]]], (add) => {
      add(turn([[0, 0.36], [1.15, 0.36, 1], [1.5, 0.28], [1.62, 0]], 8), IRON, null, UP); add(turn([[1.3, 0.35], [1.3, 0.29]], 8), glow(COOL, 1.3), null, UP);
      add(turn([[0, 2.36], [0.4, 2.34], [0.78, 2.12], [0.88, 1.84], [0.88, 0.7], [0.98, 0.36]], 12), STEEL, null, UP); for (const y of [0.62, 1.12, 1.9]) add(turn([[0.9, 0.07, 1], [0.94, 0.05], [0.94, -0.05], [0.9, -0.07, 1]], 12), y === 1.12 ? GOLD : RED, [0, y, 0], UP);
      round(4, 0.86, (x, z, a) => { add(box(0.2, 0.52, 0.06, 0.02), IRON, [x, 1.5, z], [0, H - a, 0]); add(box(0.12, 0.42, 0.05, 0.01), glow(COOL, 1.6), [x * 1.05, 1.5, z * 1.05], [0, H - a, 0]); });
      for (const s of [-1, 1]) { add(tube([[s * 0.7, 1.75, 0], [s * 1.25, 1.7, 0], [s * 1.36, 1.1, 0], [s * 1.34, 0.1, 0]], [0.15, 0.16, 0.16, 0.18], 8, 9), RED); add(turn([[0.2, 0.06, 1], [0.24, 0.03], [0.24, -0.03], [0.2, -0.06, 1]], 8), GOLD, [s * 1.35, 0.95, 0], UP); }
      add(turn([[0.4, 0.16, 1], [0.46, 0.1], [0.46, -0.05]], 10), GOLD, null, UP, null, 'base'); for (const s of [-1, 1]) add(tube([[s * 0.42, 2.2, 0], [s * 0.42, 3.5, 0]], [0.05, 0.05], 5, 1), IRON); add(box(1.02, 0.12, 0.22, 0.03), RED, [0, 3.5, 0]);
      add(turn([[0, 0.72], [0.11, 0.72], [0.11, -0.3]], 8), STEEL, null, UP, null, 'rod'); add(turn([[0, 0.92], [0.3, 0.88], [0.34, 0.74], [0.3, 0.62], [0.1, 0.6]], 10), GOLD, null, UP, null, 'rod');
      add(ring(0.5, 0.055, 20, 6), RED, null, null, null, 'wheel'); for (let i = 0; i < 3; i++) add(box(0.06, 0.96, 0.05, 0.015), GOLD, null, [0, 0, i / 3 * PI], null, 'wheel'); add(turn([[0, 0.09], [0.12, 0.06], [0.12, -0.2]], 8), GOLD, null, null, null, 'wheel');
    }, { radius: 2.4, mid: 1.7, rim: '#2a6a8a' });
    v.t = 0; v.pose = (w, now, dt) => { const b = v.bones, k = w.hp / w.max, on = w.hp > 0; v.t += dt * (on ? 1.2 + 2.4 * k : 0); b.rod.position.y = on ? 2.34 + Math.sin(v.t * 2) * 0.24 : 2.02; b.wheel.rotation.z = v.t * 1.4; b.base.rotation.set(on ? 0 : 0.07, 0, on ? 0 : -0.13); b.base.position.y = on ? 0 : -0.12; v.u.uPower.value = on ? 0.35 + 0.9 * k : 0.03; };
    return v;
  }
  // 등탑: 높은 돌기둥 위의 큰 등불. 꺼지면 어둡고 기운다
  function lamp() {
    const v = make('lamp', [['base', null, [0, 0, 0]], ['light', 'base', [0, 5.2, 0]]], (add) => {
      add(turn([[0, 0.5], [1.1, 0.5, 1], [1.32, 0.42], [1.5, 0]], 6), STONE, null, UP); add(turn([[0.44, 4.4], [0.52, 2.6], [0.78, 0.5]], 6), STONE, null, UP); for (const [y, r] of [[0.7, 0.82], [2.1, 0.62], [3.6, 0.54]]) add(turn([[r, 0.08, 1], [r + 0.05, 0.05], [r + 0.05, -0.05], [r, -0.08, 1]], 6), GOLD, [0, y, 0], UP);
      for (let i = 0; i < 3; i++) add(box(0.34, 0.62, 0.05, 0.02), RED, [0, 1.4 + i * 1.5, 0.62 - i * 0.07], [-0.06, 0, 0]); add(turn([[0, 4.66], [1.0, 4.66, 1], [1.1, 4.56], [0.82, 4.36], [0.46, 4.2]], 8), RED, null, UP); add(turn([[1.02, 4.72], [1.12, 4.68], [1.02, 4.62]], 8), GOLD, null, UP);
      round(6, 0.74, (x, z) => add(tube([[x, 4.62, z], [x, 5.84, z]], [0.05, 0.05], 5, 1), GOLD)); add(turn([[0, 7.0], [0.08, 6.9], [0.24, 6.5], [0.78, 6.12], [1.34, 5.9], [1.26, 5.82, 1], [0.1, 5.86]], 6), RED, null, UP); add(gem(0.12, 0.42, 0.12, 6, 0.05), GOLD, [0, 7.05, 0]); round(6, 1.28, (x, z) => add(turn([[0.02, 0.14], [0.09, 0.02], [0.02, -0.1]], 6), GOLD, [x, 5.78, z], UP));
      add(turn([[0, 0.5], [0.34, 0.46], [0.46, 0.2], [0.46, -0.2], [0.34, -0.46], [0, -0.5]], 10), glow('#ffb850', 1.8), null, UP, null, 'light'); add(gem(0.22, 0.5, 0.5, 6, 0.1), glow('#fff6d8', 2), null, null, null, 'light');
    }, { radius: 4.2, mid: 3.5, rim: '#7a5a20' });
    v.pose = (w, now) => { const b = v.bones, on = w.hp > 0, k = w.hp / w.max; b.light.scale.setScalar(on ? 0.75 + 0.25 * k + Math.sin(now * 4 + w.id) * 0.02 : 0.001); b.light.rotation.y = now * 0.6; b.base.rotation.set(on ? 0 : -0.05, 0, on ? 0 : w.side * -0.07); v.u.uPower.value = on ? 0.5 + 0.7 * k : 0.02; };
    return v;
  }
  const MAKE = { cart, pump, lamp }, HIGH = { cart: 4.2, pump: 4.2, lamp: 7.8 }; // 다른 파일의 지킬 것도 여기에 더한다(fps-harbor-view.js 의 구조선)

  // 바닥 표시. kind 0 점선 고리(곁에 있을 자리), 1 등불이 비추는 둥근 자리
  const FLOOR = 'uniform float kind; uniform float thin; void main(){ vec2 q = u * 2.0 - 1.0; float d = length(q); if (d > 1.0) discard; if (kind > 0.5) { float m = texture2D(tM, q * 0.6).r; gl_FragColor = vec4(tone * pow(1.0 - d, 1.5) * (0.75 + 0.5 * m) * k, 1.0); return; } float w = fwidth(d) * 1.5, an = atan(q.y, q.x) * 0.15915494; float edge = smoothstep(1.0 - thin - w, 1.0 - thin, d) * smoothstep(1.0, 1.0 - w, d); float dash = smoothstep(0.30, 0.36, abs(fract(an * 24.0 + time * 0.12) - 0.5) + 0.2); gl_FragColor = vec4(tone * edge * (0.25 + 0.75 * dash) * k, 1.0); }';

  /* ---------------- 어둠 ----------------
     안개를 당기고 빛을 낮추고 화면을 한 겹 누른다. 등불·총구·적의 눈은 그 위에 그려져 그대로 밝다. 안개와 빛은 fps-world.js 의 것이므로 그 갱신 앞에서 돌려놓고(lift) 뒤에서 다시 낮춘다(fall) */
  const LATE = 0.46; // 깊은 밤: 앞이 보이는 만큼만 어둡다
  const dusk = { k: 0, kept: new T.Color(), lights: [], on: false, left: false }, NIGHT = new T.Color('#04050f').convertSRGBToLinear();
  function lift(scene) { if (!dusk.on) return; dusk.on = false; scene.fog.color.copy(dusk.kept); for (const l of dusk.lights) if (l.o.intensity === l.set) l.o.intensity = l.base; }
  function fall(scene, g, dt, calm) {
    const o = g.op, want = !o ? 0 : o.dark ? (OPS.lit(g) ? 0.12 : 1) : o.night ? LATE : 0; dusk.k += (want - dusk.k) * Math.min(1, dt * (want < dusk.k ? (calm ? 1.4 : 5) : 1.3)); if (Math.abs(want - dusk.k) < 0.004) dusk.k = want;
    const k = dusk.k, F = root.NF_WORLD.LOOKS[g.mapKey].fog; if (k <= 0 && !dusk.left) return; dusk.left = k > 0; scene.fog.near = F[0] + (6 - F[0]) * k; scene.fog.far = F[1] + (OPS.SIGHT * 1.75 - F[1]) * k; if (k <= 0) return;
    dusk.on = true; dusk.kept.copy(scene.fog.color); scene.fog.color.lerp(NIGHT, k * 0.88); if (!dusk.lights.length) scene.traverse((l) => { if (l.isHemisphereLight || l.isDirectionalLight) dusk.lights.push({ o: l, base: 0, set: 0 }); });
    for (const l of dusk.lights) { l.base = l.o.intensity; l.set = l.o.intensity = l.base * (1 - 0.72 * k); }
  }

  /* 화면 글자판에 그리는 이름과 체력. project 는 자리를 화면으로 옮긴다 */
  function tags(x, g, project, font, col, ui) {
    if (!g.op) return;
    for (const w of g.op.wards) {
      if (w.hp <= 0) continue; const s = project(w.x, HIGH[w.kind], w.z); if (!s || s.y < 60 * ui) continue; /* 화면 위쪽의 같은 체력 칸과 겹치면 적지 않는다 */ const d = Math.hypot(w.x - g.p.x, w.z - g.p.z), bw = Math.max(46, Math.min(96, 900 / Math.max(1, d))) * ui, k = w.hp / w.max, hurt = w.hitT < 0.5;
      x.fillStyle = 'rgba(0,0,0,.65)'; x.fillRect(s.x - bw / 2 - 2, s.y - 2, bw + 4, 9 * ui + 2); x.fillStyle = k < 0.35 ? col.warn : col.ally; x.fillRect(s.x - bw / 2, s.y, bw * k, 9 * ui - 2); if (hurt) { x.strokeStyle = '#fff'; x.lineWidth = 2; x.strokeRect(s.x - bw / 2 - 2, s.y - 2, bw + 4, 9 * ui + 2); }
      x.font = font(12, 800); x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,.75)'; const name = w.mend ? ko`${w.name} · 고치는 중` : w.name; x.strokeText(name, s.x, s.y - 6 * ui); x.fillStyle = w.mend ? '#8ff0b8' : '#fff'; x.fillText(name, s.x, s.y - 6 * ui);
    }
  }

  function create(k) {
    const { scene, fx, geo, light, uni, calm, ctx, near } = k, stock = {}, units = [], pal = new T.Color(), floors = [], sound = (n, at) => ctx.sound && ctx.sound(n, at);
    const floor = () => { const m = new T.Mesh(geo.quad, light(FLOOR, uni(SAFE, 1, { kind: { value: 0 }, thin: { value: 0.02 } }))); m.renderOrder = 1; m.frustumCulled = false; m.visible = false; scene.add(m); floors.push(m); return m; };
    const veil = new T.Mesh(geo.quad, new T.ShaderMaterial({ uniforms: { a: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv * 2.0 - 1.0; gl_Position = vec4(u, 0.0, 1.0); }', fragmentShader: 'uniform float a; varying vec2 u; void main(){ gl_FragColor = vec4(0.006, 0.008, 0.026, a * (0.8 + 0.2 * dot(u, u))); }', transparent: true, depthTest: false, depthWrite: false }));
    veil.frustumCulled = false; veil.renderOrder = 0.4; veil.visible = false; scene.add(veil); let of = null, tick = 0;
    const show = (n, id, x, z, r, tone, power) => { const m = floors[n] || floor(), u = m.material.uniforms; m.visible = true; u.kind.value = id; u.thin.value = 0.16 / r; u.tone.value.copy(pal.set(tone)); u.k.value = power; m.position.set(x, 0.07 + n * 0.004, z); m.scale.set(r, 1, r); return n + 1; };

    function sync(dt) {
      const g = k.game(), o = g.op, now = k.now(); if (of !== g) { of = g; for (const v of units.splice(0)) scene.remove(v.root); const used = {}; for (const w of o ? o.wards : []) { const list = stock[w.kind] || (stock[w.kind] = []), n = used[w.kind] || 0, v = list[n] || (list.push(MAKE[w.kind]()), list[list.length - 1]); used[w.kind] = n + 1; v.ready(); v.ward = w; v.last = v.yaw = null; scene.add(v.root); units.push(v); } }
      let n = 0; tick -= dt; const puff = tick <= 0 && dt > 0; if (puff) tick = 0.09;
      for (const v of units) {
        const w = v.ward, d = Math.hypot(w.x - g.p.x, w.z - g.p.z), on = w.hp > 0, low = w.hp < w.max * 0.45; v.root.position.set(w.x, 0, w.z); v.detail(d); v.pose(w, now, dt); v.root.visible = w.z - g.p.z < 16; const top = w.kind === 'cart' ? 2.1 : w.kind === 'pump' ? 2.4 : 5.2, veil = 1 - 0.75 * K.veil(v, dt, g, w.x, w.z, w.r, (HIGH[w.kind] || 4.2) - 0.7);
        if (w.kind === 'cart' && on) { fx.put('glow', w.x, 2.1, w.z + 0.1, 1.9 * veil, '#7a3c0c'); if (puff && veil > 0.6) fx.one('fire', w.x + rnd(-0.2, 0.2), 2.3, w.z + 0.1, '#ff8a2a', { v: [0, 1.4, 0], life: 0.5, size: 0.3 }); const near_ = !g.p.dead && d < 11; if (w.state !== 'rest' && w.state !== 'wait') n = show(n, 0, w.x, w.z, 11, near_ ? '#4ac8ff' : FIRE, near_ ? 0.22 : 0.7); const to = o.def.phases[0].cart[o.k]; if (to && w.z > to.to + 1) n = show(n, 0, OPS.bend(o.def.cart.path, to.to), to.to, 2.6, SAFE, 0.4); }
        if (w.kind === 'pump' && on && puff && Math.random() < 0.5) fx.one('smoke', w.x + w.side * 1.35, 0.3, w.z, '#b8d8e8', { v: [w.side * 0.5, 0.7, 0], life: 1.1, size: 0.35 });
        if (w.kind === 'lamp' && on) { fx.put('glow', w.x, 5.2, w.z, 3.4 + (calm() ? 0 : Math.sin(now * 4 + w.id) * 0.2), '#8a5a1a'); fx.put('glow', w.x, 5.2, w.z, 1, '#ffe0a0'); if (dusk.k > 0.05) n = show(n, 1, w.x, w.z, OPS.GLOW, '#ffb45a', 0.5 * dusk.k); }
        if (on && w.kind !== 'cart' && (w.mend || w.hp < w.max) && d < 12) n = show(n, 0, w.x, w.z, 5, w.mend ? '#5af0a0' : '#4ac8ff', w.mend ? 1 : 0.5); if (w.mend && puff) fx.one('spark', w.x + rnd(-0.8, 0.8), rnd(0.8, 2.2), w.z + rnd(-0.8, 0.8), '#8ff0b8', { v: [0, 1.5, 0], life: 0.6, size: 0.03 });
        if ((low || !on) && puff && Math.random() < (on ? 0.4 : 0.6)) fx.one('smoke', w.x + rnd(-0.4, 0.4), top, w.z + rnd(-0.4, 0.4), '#3a3640', { v: [0.2, 1.2, 0], life: 1.6, size: 0.6 });
      }
      for (let i = n; i < floors.length; i++) floors[i].visible = false; veil.visible = dusk.k > 0.01; veil.material.uniforms.a.value = dusk.k * 0.5;
      // 어둠 속의 붉은 눈. 멀수록 조금 크게 그려 작은 화면에서도 보이고, 등탑 곁의 적은 불빛을 받는다
      if (dusk.k > 0.1) for (const e of g.enemies) {
        if (e.under || e.type === 'boss' || e.hp <= 0) continue; const d = Math.hypot(e.x - g.p.x, e.z - g.p.z), a = Math.atan2(g.p.x - e.x, g.p.z - e.z), y = e.y + e.h * 0.78, s = (0.13 + Math.min(d, 60) * 0.0065) * (0.4 + 0.6 * dusk.k), w = Math.max(0.12, e.r * 0.3), t = k.tone(), blink = Math.sin(now * 0.9 + e.id * 2.3) > 0.985; if (blink) continue;
        fx.put('glow', e.x + Math.cos(a) * w, y, e.z - Math.sin(a) * w, s, t); fx.put('glow', e.x - Math.cos(a) * w, y, e.z + Math.sin(a) * w, s, t); if (o.wards.some((q) => q.kind === 'lamp' && q.hp > 0 && Math.hypot(e.x - q.x, e.z - q.z) < OPS.GLOW)) fx.put('glow', e.x, e.y + e.h * 0.55, e.z, e.r * 2.6, '#5a3a10');
      }
    }
    function event(e) {
      const at = { x: e.x, z: e.z };
      if (e.type === 'wardHit') { sound('wardhit', at); fx.spray('spark', e.x + rnd(-1, 1), rnd(0.9, 2), e.z + rnd(-1, 1), '#ffd08a', 6, { speed: 5, life: 0.4, size: 0.022, grav: 9 }); return true; }
      if (e.type === 'wardDown') { sound('warddown', at); fx.shards(e.x, 1.4, e.z, '#8e2320', 8, 7, 0.4); fx.shards(e.x, 1.4, e.z, '#b08030', 6, 7, 0.3); fx.stain(e.x, e.z, 3, '#0a0808', 60); ctx.shake(near(e.x, e.z, 8) * 0.8, 0.12); return true; }
      return false;
    }
    return { sync, event, samples: () => [light(FLOOR, uni('#fff', 1, { kind: { value: 0 }, thin: { value: 0.1 } }))], reset() { of = null; dusk.k = 0; veil.visible = false; for (const m of floors) m.visible = false; } };
  }

  /* ---------------- 소리 ---------------- */
  const A = root.NF_AUDIO;
  if (A && A.add) {
    A.add('wardhit', ({ tone, noise }) => { noise(0.08, 0.16, 1800); tone(420, 0.16, 'square', 0.05, 0.6); tone(630, 0.1, 'triangle', 0.06, 0.7); }, 1.2);
    A.add('warddown', ({ tone, noise, sweep }) => { noise(0.6, 0.3, 300); sweep(1.4, 0.16, 1200, 120, 'lowpass'); [392, 311, 233].forEach((f, i) => tone(f, 0.5, 'triangle', 0.12, 0.8, 0.1 + i * 0.16)); }, 1.1);
    A.add('star', ({ tone }) => { [784, 1047, 1319].forEach((f, i) => tone(f, 0.28, 'triangle', 0.12, 0, i * 0.07)); }, 1.1, true);
  }
  root.NF_FPS_OPS_VIEW = { create, lift, fall, tags, MAKE, HIGH, warm() { for (const v of [cart(), pump(), lamp()]) K.forget(v); }, get dusk() { return dusk.k; }, set dusk(v) { dusk.k = v; } };
})(window);
