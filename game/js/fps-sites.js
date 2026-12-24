/* 최전선 — 전장에 놓인 것과 모양으로 알아보는 예고 (오리지널). 규칙은 fps-foes.js 와 fps-gear.js 에 있고 여기서는 읽어서 그리기만 한다.
   예고는 색을 가리지 못해도 알 수 있게 저마다 모양이 다르다. 셰이더 안에는 한글 주석을 넣지 않는다 */
(function (root) {
  'use strict';
  const T = root.THREE, K = root.NF_KIT, PI = Math.PI, TAU = PI * 2, H = PI / 2, UP = [-H, 0, 0];
  const { box, turn, tube, ring, gem } = K, clamp = (v) => Math.max(0, Math.min(1, v)), rnd = (a, b) => a + Math.random() * (b - a);
  const S = (c, m, r, w, o) => Object.assign({ c, m, r, w }, o), glow = (c, g) => ({ c, g: g || 1.4, w: 0 });

  /* 예고 무늬. kind 1 톱니 원(불씨), 2 불길, 3 지그재그 줄(빛 그물), 4 화살표 길(덮치기), 5 안쪽을 가리키는 고리(안전한 곳) */
  const MARK = `uniform float fill; uniform float kind; uniform float len; float zig(float v){ return abs(fract(v) - 0.5) * 2.0; }
    void main(){ vec2 q = u * 2.0 - 1.0; float a = 0.0, d = length(q), an = atan(q.y, q.x), w = fwidth(d) * 1.5; vec3 c = tone;
      if (kind < 1.5) { float r = 0.80 + 0.17 * zig(an * 1.90986 + time * 0.25); if (d > r + w) discard; float edge = smoothstep(r - 0.075 - w, r - 0.075, d) * smoothstep(r + w, r, d); float in_ = 1.0 - fill; float ring = smoothstep(0.05, 0.0, abs(d - in_ * 0.8)); float body = smoothstep(in_ * 0.8 - w, in_ * 0.8, d); float x = min(abs(q.x + q.y), abs(q.x - q.y)); float cross_ = smoothstep(0.05 + w, 0.05, x) * step(d, 0.26); a = edge * 1.1 + ring * 0.9 + body * 0.22 + cross_ * 0.9; }
      else if (kind < 2.5) { float m = texture2D(tM, q * 0.28 + vec2(time * 0.05, time * 0.11)).r, m2 = texture2D(tM, q * 0.7 - vec2(time * 0.16, time * 0.09)).g; float r = 0.62 + 0.38 * m; if (d > r) discard; float t = smoothstep(r, r - 0.35, d) * (0.45 + 0.9 * m2 * m); float lick = smoothstep(0.10, 0.0, abs(d - r + 0.06)); c = mix(vec3(1.0, 0.20, 0.02), vec3(1.0, 0.72, 0.25), smoothstep(0.35, 0.8, m2 * m * 1.7)); a = (t * 0.9 + lick * 0.8) * smoothstep(0.0, 0.18, 1.0 - fill); }
      else if (kind < 3.5) { float z = zig(u.y * len * 0.42) * 2.0 - 1.0; float line = smoothstep(0.22, 0.10, abs(q.x - z * 0.55)); float edge = smoothstep(0.90, 0.95, abs(q.x)); float on = step(abs(u.y - 0.5) * 2.0, fill); float dots = smoothstep(0.25, 0.15, abs(fract(u.y * len * 0.42 - time * 2.0) - 0.5)) * smoothstep(0.5, 0.2, abs(q.x)); a = line * (0.35 + 0.85 * on) + edge * 0.5 + dots * 0.25 * on + 0.07; }
      else if (kind < 4.5) { float ch = fract(u.y * len * 0.30 - abs(q.x) * 0.45 - time * 1.6); float head = smoothstep(0.55, 0.60, ch) * smoothstep(0.98, 0.93, ch) * step(abs(q.x), 0.86); float edge = smoothstep(0.90 - fwidth(q.x) * 1.5, 0.93, abs(q.x)); a = head * (0.35 + 0.6 * step(u.y, fill)) + edge * 0.95 + 0.08 + 0.12 * step(u.y, fill); }
      else { if (d > 1.0) discard; float s = an * 2.54648 + 0.5; float tri = step(zig(s) * 0.17, (0.95 - d) * 0.75) * step(0.72, d) * step(d, 0.95); float ring = smoothstep(0.955 - w, 0.965, d) * smoothstep(1.0, 0.99 - w, d); float left = step(fract(an / 6.2831853 + 0.75), 1.0 - fill) * smoothstep(0.60 - w, 0.61, d) * smoothstep(0.67, 0.66 - w, d); a = tri * (0.55 + 0.35 * sin(time * 7.0)) + ring * 1.2 + left * 1.1 + 0.09; }
      if (kind < 1.5 || (kind > 2.5 && kind < 4.5)) a *= 0.80 + 0.35 * step(0.6, fill) * sin(time * 24.0) + 0.12; gl_FragColor = vec4(mix(c, vec3(1.0, 0.92, 0.84), clamp(a - 0.8, 0.0, 0.5)) * a * k, 1.0); }`;
  const KIND = { ember: 1, fire: 2, net: 3, swoop: 4, dark: 5 }, SAFE = '#ffe9a8';
  // 안전한 등불의 빛기둥
  const SHAFT = 'void main(){ float f = abs(dot(normalize(n), normalize(e))); float m = texture2D(tM, vec2(u.x * 1.5, u.y * 0.4 - time * 0.05)).r; gl_FragColor = vec4(tone * (0.25 + 0.9 * pow(f, 1.2)) * (0.6 + 0.7 * m) * pow(1.0 - u.y, 1.4) * k, 1.0); }';

  /* ---------------- 도심의 가로등: 나방이 앉는 자리 ---------------- */
  function lamps(list) {
    const iron = S('#1c2236', 0.6, 0.45, 0.5), gold = S('#a87a2a', 0.6, 0.35, 0.3), red = S('#8e2320', 0.05, 0.5, 0.35), parts = [], add = (g, s, at, rot, scl) => parts.push([g, s, at, rot, scl, 0]);
    for (const q of list) if (!q.lamp) {
      const s = Math.sign(q.x), x = s * 15.7, y = q.y, z = q.z; add(turn([[0.1, y + 0.9], [0.13, y * 0.5], [0.16, 0.5, 1], [0.3, 0.32], [0.36, 0]], 8), iron, [x, 0, z], UP); add(turn([[0.02, 0.4], [0.14, 0.12], [0.02, -0.02]], 6), gold, [x, y + 0.9, z], UP);
      add(tube([[0, 0.42, 0], [-s * 1.1, 0.28, 0], [-s * 2.4, 0.02, 0], [-s * 4.1, -0.12, 0]], [0.12, 0.11, 0.1, 0.07], 6, 7), iron, [x, y, z]); add(tube([[0, -0.9, 0], [-s * 0.5, -0.2, 0], [-s * 1.5, 0.1, 0]], [0.05, 0.05, 0.04], 5, 4), gold, [x, y, z]); // 앉는 가로대
      const lx = q.x; add(tube([[0, 0, 0], [0, -0.4, 0]], [0.02, 0.02], 4, 1), iron, [lx, y - 0.1, z]); add(turn([[0.08, 0.5], [0.3, 0.42, 1], [0.34, 0.34], [0.3, 0.3]], 8), red, [lx, y - 0.95, z], UP); add(turn([[0.28, 0.3], [0.4, 0.05], [0.28, -0.34]], 8), glow('#ffa840', 1.35), [lx, y - 0.95, z], UP); add(turn([[0.3, -0.3], [0.3, -0.38], [0.05, -0.46]], 8), red, [lx, y - 0.95, z], UP); add(tube([[0, 0, 0], [0, -0.42, 0]], [0.035, 0.008], 4, 2), gold, [lx, y - 1.4, z]);
    }
    return K.build(parts, 0, K.STEPS[1]);
  }

  function create(k) {
    const { scene, fx, geo, light, uni, calm, ctx, V } = k, marks = [], pal = new T.Color();
    const mark = () => { const m = new T.Mesh(geo.quad, light(MARK, uni('#ff3a52', 1.1, { fill: { value: 0 }, kind: { value: 1 }, len: { value: 1 } }))); m.renderOrder = 1; m.frustumCulled = false; m.visible = false; scene.add(m); marks.push(m); return m; };
    for (let i = 0; i < 6; i++) mark();
    // 정전: 화면을 어둡게 누르는 막. 총과 화면 글자는 그대로 보인다
    const dark = new T.Mesh(geo.quad, new T.ShaderMaterial({ uniforms: { a: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv * 2.0 - 1.0; gl_Position = vec4(u, 0.0, 1.0); }', fragmentShader: 'uniform float a; varying vec2 u; void main(){ gl_FragColor = vec4(0.012, 0.010, 0.035, a * (0.86 + 0.14 * dot(u, u))); }', transparent: true, depthTest: false, depthWrite: false }));
    dark.frustumCulled = false; dark.renderOrder = 0.5; dark.visible = false; scene.add(dark);
    const shaft = new T.Mesh(geo.beam, light(SHAFT, uni(SAFE, 0.34))); shaft.renderOrder = 2; shaft.visible = false; scene.add(shaft);
    const mat = K.material({ scale: 0.6, bump: 0.01 }), posts = new T.Mesh(new T.BufferGeometry(), mat); posts.visible = false; posts.frustumCulled = false; posts.receiveShadow = true; let made = null, gloom = 0, tick = 0, first = 2;

    function sync(dt) {
      const g = k.game(), now = k.now(), city = g.mapKey === 'city'; if (city && made !== g.map) { made = g.map; posts.geometry.dispose(); posts.geometry = lamps(root.NF_FPS_FOES.perches(g.map)); if (!posts.parent) scene.add(posts); } posts.visible = city;
      let n = 0, safe = null; tick -= dt; const puff = tick <= 0; if (puff) tick = 0.07;
      for (const h of g.hazards) {
        const id = KIND[h.kind]; if (!id) continue; const m = marks[n] || mark(), u = m.material.uniforms; n++; m.visible = true; u.kind.value = id; u.fill.value = h.live ? 1 : clamp(1 - h.t / h.max); u.tone.value.copy(pal.set(id === 5 ? SAFE : k.tone())); u.k.value = id === 5 ? 0.9 : 0.85;
        if (h.x2 != null) { const dx = h.x2 - h.x, dz = h.z2 - h.z, L = Math.hypot(dx, dz) || 1; u.len.value = L; m.position.set((h.x + h.x2) / 2, 0.11 + n * 0.004, (h.z + h.z2) / 2); m.rotation.y = Math.atan2(-dx, -dz); m.scale.set(h.r, 1, L / 2); }
        else { m.rotation.y = 0; m.position.set(h.x, 0.11 + n * 0.004, h.z); m.scale.set(h.r, 1, h.r); }
        if (id === 1) { const q = 1 - h.t / h.max; fx.put('glow', h.x, 9 * (1 - q) * (1 - q) + 0.4, h.z, 0.7 + q * 0.5, '#ff8a2a'); if (puff) fx.one('fire', h.x, 9 * (1 - q) * (1 - q) + 0.5, h.z, '#ff7a1a', { v: [0, 1, 0], life: 0.35, size: 0.45 }); }
        else if (id === 2) { if (puff) for (let i = 0; i < 2; i++) { const a = rnd(0, TAU), q = Math.sqrt(Math.random()) * h.r * 0.85; fx.one('fire', h.x + Math.cos(a) * q, 0.25, h.z + Math.sin(a) * q, '#ff6a1a', { v: [0, rnd(1, 2), 0], life: 0.55, size: rnd(0.35, 0.65) }); } }
        else if (id === 5) safe = h;
      }
      for (let i = n; i < marks.length; i++) marks[i].visible = false;
      if (first > 0) { first--; for (const m of [marks[0], dark, shaft]) m.visible = true; marks[0].scale.setScalar(0.001); dark.material.uniforms.a.value = 0; shaft.scale.setScalar(0.001); return; } // 메뉴 화면에서 셰이더를 미리 만들어 처음 나올 때 끊기지 않게
      const want = safe ? clamp((safe.max - safe.t) / 1.1) * 0.66 : 0; gloom += (want - gloom) * Math.min(1, dt * (want > gloom ? 6 : 2.4)); dark.visible = gloom > 0.01; dark.material.uniforms.a.value = gloom;
      shaft.visible = !!safe; if (safe) { shaft.position.set(safe.x, 4.5, safe.z); shaft.scale.set(safe.r, 9, safe.r); fx.put('glow', safe.x, 3, safe.z, 2.6 + (calm() ? 0 : Math.sin(now * 5) * 0.25), '#8a5a1a'); fx.put('glow', safe.x, 2.7, safe.z, 0.8, '#ffe0a0'); }
    }
    return { sync, reset() { gloom = 0; dark.visible = shaft.visible = false; for (const m of marks) m.visible = false; } };
  }
  root.NF_FPS_SITES = { create };
})(window);
