/* 최전선 — 전장에 놓인 것과 모양으로 알아보는 예고 (오리지널). 규칙은 fps-foes.js 와 fps-gear.js 에 있고 여기서는 읽어서 그리기만 한다.
   예고는 색을 가리지 못해도 알 수 있게 저마다 모양이 다르다. 셰이더 안에는 한글 주석을 넣지 않는다 */
(function (root) {
  'use strict';
  const T = root.THREE, K = root.NF_KIT, PI = Math.PI, TAU = PI * 2, H = PI / 2, UP = [-H, 0, 0];
  const { box, turn, tube, ring, gem, slab } = K, clamp = (v) => Math.max(0, Math.min(1, v)), rnd = (a, b) => a + Math.random() * (b - a);
  const S = (c, m, r, w, o) => Object.assign({ c, m, r, w }, o), glow = (c, g) => ({ c, g: g || 1.4, w: 0 });

  /* 예고 무늬. kind 1 톱니 원(불씨), 2 불길, 3 지그재그 줄(빛 그물), 4 화살표 길(덮치기), 5 안쪽을 가리키는 고리(안전한 곳),
     6 십자 원(포격), 7 포대 둘레(len: 0 주인 없음 / 1 우리 / -1 적, fill 고친 정도), 8 갈라진 땅(len: 0 잠잠 / 1 예고 물결 / 2 분출), 9 번개 테두리(감전), 10 소용돌이(땅에서 솟음) */
  const MARK = `uniform float fill; uniform float kind; uniform float len; uniform float snow; float zig(float v){ return abs(fract(v) - 0.5) * 2.0; }
    void main(){ vec2 q = u * 2.0 - 1.0; float a = 0.0, d = length(q), an = atan(q.y, q.x), w = fwidth(d) * 1.5; vec3 c = tone;
      if (kind < 1.5) { float r = 0.80 + 0.17 * zig(an * 1.90986 + time * 0.25); if (d > r + w) discard; float edge = smoothstep(r - 0.075 - w, r - 0.075, d) * smoothstep(r + w, r, d); float in_ = 1.0 - fill; float ring = smoothstep(0.05, 0.0, abs(d - in_ * 0.8)); float body = smoothstep(in_ * 0.8 - w, in_ * 0.8, d); float x = min(abs(q.x + q.y), abs(q.x - q.y)); float cross_ = smoothstep(0.05 + w, 0.05, x) * step(d, 0.26); a = edge * 1.1 + ring * 0.9 + body * 0.22 + cross_ * 0.9; }
      else if (kind < 2.5) { float m = texture2D(tM, q * 0.28 + vec2(time * 0.05, time * 0.11)).r, m2 = texture2D(tM, q * 0.7 - vec2(time * 0.16, time * 0.09)).g; float r = 0.62 + 0.38 * m; if (d > r) discard; float t = smoothstep(r, r - 0.35, d) * (0.45 + 0.9 * m2 * m); float lick = smoothstep(0.10, 0.0, abs(d - r + 0.06)); c = mix(vec3(1.0, 0.20, 0.02), vec3(1.0, 0.72, 0.25), smoothstep(0.35, 0.8, m2 * m * 1.7)); a = (t * 0.9 + lick * 0.8) * smoothstep(0.0, 0.18, 1.0 - fill); }
      else if (kind < 3.5) { float z = zig(u.y * len * 0.42) * 2.0 - 1.0; float line = smoothstep(0.22, 0.10, abs(q.x - z * 0.55)); float edge = smoothstep(0.90, 0.95, abs(q.x)); float on = step(abs(u.y - 0.5) * 2.0, fill); float dots = smoothstep(0.25, 0.15, abs(fract(u.y * len * 0.42 - time * 2.0) - 0.5)) * smoothstep(0.5, 0.2, abs(q.x)); a = line * (0.35 + 0.85 * on) + edge * 0.5 + dots * 0.25 * on + 0.07; }
      else if (kind < 4.5) { float ch = fract(u.y * len * 0.30 - abs(q.x) * 0.45 - time * 1.6); float head = smoothstep(0.55, 0.60, ch) * smoothstep(0.98, 0.93, ch) * step(abs(q.x), 0.86); float edge = smoothstep(0.90 - fwidth(q.x) * 1.5, 0.93, abs(q.x)); a = head * (0.35 + 0.6 * step(u.y, fill)) + edge * 0.95 + 0.08 + 0.12 * step(u.y, fill); }
      else if (kind > 5.5 && kind < 6.5) { if (d > 1.0) discard; float edge = smoothstep(0.90 - w, 0.91, d) * smoothstep(1.0, 0.99 - w, d); float x = min(abs(q.x), abs(q.y)); float cr = smoothstep(0.035 + w, 0.035, x) * step(0.16, d); float in_ = 1.0 - fill; float rg = smoothstep(0.045 + w, 0.045, abs(d - 0.16 - in_ * 0.74)); float bar = step(abs(d - 0.52), 0.02 + w) * step(x, 0.13); a = edge * 1.1 + cr * 0.7 + rg * 1.0 + bar + 0.10 + 0.16 * fill; }
      else if (kind > 6.5 && kind < 7.5) { if (d > 1.0) discard; float ph = fract(an / 6.2831853 + 0.75), done = step(ph, fill); float body = smoothstep(0.80 - w, 0.80, d) * smoothstep(0.88 + w, 0.88, d); a = body * (0.16 + 0.95 * done); float s = zig(an * 1.90986 + 0.25); if (len > 0.5) a += step(s * 0.16, (0.99 - d) * 0.9) * step(0.90, d) + body * 0.2; else if (len < -0.5) a += step(s * 0.16, (d - 0.70) * 1.3) * step(d, 0.80) * step(0.70, d) * 1.1 + smoothstep(0.93, 0.94, d) * step(d, 0.98); else a += smoothstep(0.93, 0.94, d) * step(d, 0.98) * step(0.5, fract(an * 3.8197 + time * 0.2)) * 0.7; }
      else if (kind > 7.5 && kind < 8.5) { if (d > 1.0) discard; float m = texture2D(tM, q * 0.21 + p.xz * 0.037).r, m2 = texture2D(tM, q * 0.5 + vec2(time * 0.03, -time * 0.05)).g; float hot = step(1.5, len), warn = step(0.5, len) * (1.0 - hot); float cr = smoothstep(0.075 + 0.10 * warn + 0.05 * hot, 0.0, abs(m - 0.5)) * smoothstep(0.98, 0.7, d); float core = smoothstep(0.42 + 0.5 * max(warn * fill, hot), 0.0, d); c = mix(vec3(1.0, 0.16, 0.02), vec3(1.0, 0.75, 0.28), clamp(cr * 0.6 + core * m2 * (0.4 + hot), 0.0, 1.0)); a = cr * (0.55 + warn * 0.8 + hot) + core * (0.25 + 0.5 * m2) * (0.7 + warn + hot * 1.6); float wv = fract(d * 2.5 - time * 1.5); float edge = smoothstep(0.90 - w, 0.915, d) * smoothstep(1.0, 0.985 - w, d); a += warn * (smoothstep(0.62, 0.72, wv) * smoothstep(1.0, 0.92, wv) * 0.75 * step(0.2, d) + edge * 1.5) + hot * edge * 0.8; }
      else if (kind > 9.5) { if (d > 1.0) discard; float ph = fract(an * 0.477465 + d * 1.3 + time * 0.9); float arm = smoothstep(0.08, 0.16, ph) * smoothstep(0.50, 0.42, ph) * smoothstep(0.12, 0.22, d) * step(d, 0.88); float edge = smoothstep(0.90 - w, 0.915, d) * smoothstep(1.0, 0.985 - w, d); a = arm * (0.35 + 0.65 * step(1.0 - fill, d + 0.02)) + edge * 1.1 + 0.08 + 0.10 * fill; }
      else if (kind > 8.5) { float j = (zig(an * 3.5014 + floor(time * 9.0) * 0.37) - 0.5) * 0.13; float r = 0.90 + j; if (d > 1.0) discard; float edge = smoothstep(0.045 + w, 0.02, abs(d - r)); float sp = zig(d * 4.0 + time * 1.3) - 0.5; float sector = (fract(an * 0.95493 + 0.5) - 0.5) / 0.95493 * d; float bolt = smoothstep(0.035 + w, 0.012, abs(sector - sp * 0.12)) * step(d, r) * step(d, fill * 1.05); a = edge * 1.15 + bolt * 0.95 + step(d, r) * (0.07 + 0.13 * fill); }
      else { if (d > 1.0) discard; float s = an * 2.54648 + 0.5; float tri = step(zig(s) * 0.17, (0.95 - d) * 0.75) * step(0.72, d) * step(d, 0.95); float ring = smoothstep(0.955 - w, 0.965, d) * smoothstep(1.0, 0.99 - w, d); float left = step(fract(an / 6.2831853 + 0.75), 1.0 - fill) * smoothstep(0.60 - w, 0.61, d) * smoothstep(0.67, 0.66 - w, d); a = tri * (0.55 + 0.35 * sin(time * 7.0)) + ring * 1.2 + left * 1.1 + 0.09; }
      if (kind < 1.5 || (kind > 2.5 && kind < 4.5) || (kind > 5.5 && kind < 6.5) || kind > 8.5) a *= 0.80 + 0.35 * step(0.6, fill) * sin(time * 24.0) + 0.12; gl_FragColor = vec4(mix(c, vec3(1.0, 0.92, 0.84), clamp(a - 0.8, 0.0, 0.5)) * a * k, snow * clamp(0.28 + a, 0.0, 0.88)); }`;
  const KIND = { ember: 1, fire: 2, net: 3, swoop: 4, dark: 5, shell: 6, burrow: 10 }, SAFE = '#ffe9a8';
  // 솟는 용암의 기둥
  const JET = 'uniform float fence; void main(){ if (fence > 0.0) { float tx = abs(fract(u.x * 12.0) - 0.5) * 2.0; float y = u.y * 2.2 - fract(time * 1.6) * 1.1; float ch = fract(y - tx * 0.45); float a = smoothstep(0.55, 0.62, ch) * smoothstep(0.98, 0.92, ch) * (1.0 - u.y) * (0.35 + 0.8 * fence) + smoothstep(0.06, 0.0, u.y) * 0.8; gl_FragColor = vec4(tone * a * k, 1.0); return; } float f = abs(dot(normalize(n), normalize(e))); float m = texture2D(tM, vec2(u.x * 2.0, u.y * 0.7 - time * 1.5)).r, m2 = texture2D(tM, vec2(u.x * 4.0 + 0.3, u.y * 1.3 - time * 2.6)).g; float a = smoothstep(0.30 + u.y * 0.45, 0.75 + u.y * 0.2, m * 0.7 + m2 * 0.5) * pow(f, 0.8) * (1.0 - u.y * u.y); gl_FragColor = vec4(mix(vec3(1.0, 0.22, 0.03), vec3(1.0, 0.80, 0.36), a * (1.0 - u.y)) * a * k, 1.0); }';
  // 안전한 등불의 빛기둥
  const SHAFT = 'void main(){ float f = abs(dot(normalize(n), normalize(e))); float m = texture2D(tM, vec2(u.x * 1.5, u.y * 0.4 - time * 0.05)).r; gl_FragColor = vec4(tone * (0.25 + 0.9 * pow(f, 1.2)) * (0.6 + 0.7 * m) * pow(1.0 - u.y, 1.4) * k, 1.0); }';

  /* ---------------- 도심의 가로등: 나방이 앉는 자리 ---------------- */
  function lamps(list, more) {
    const iron = S('#1c2236', 0.6, 0.45, 0.5), gold = S('#a87a2a', 0.6, 0.35, 0.3), red = S('#8e2320', 0.05, 0.5, 0.35), parts = more, add = (g, s, at, rot, scl) => parts.push([g, s, at, rot, scl, 0]);
    for (const q of list) if (!q.lamp) {
      const s = Math.sign(q.x), x = s * 15.7, y = q.y, z = q.z; add(turn([[0.1, y + 0.9], [0.13, y * 0.5], [0.16, 0.5, 1], [0.3, 0.32], [0.36, 0]], 8), iron, [x, 0, z], UP); add(turn([[0.02, 0.4], [0.14, 0.12], [0.02, -0.02]], 6), gold, [x, y + 0.9, z], UP);
      add(tube([[0, 0.42, 0], [-s * 1.1, 0.28, 0], [-s * 2.4, 0.02, 0], [-s * 4.1, -0.12, 0]], [0.12, 0.11, 0.1, 0.07], 6, 7), iron, [x, y, z]); add(tube([[0, -0.9, 0], [-s * 0.5, -0.2, 0], [-s * 1.5, 0.1, 0]], [0.05, 0.05, 0.04], 5, 4), gold, [x, y, z]); // 앉는 가로대
      const lx = q.x; add(tube([[0, 0, 0], [0, -0.4, 0]], [0.02, 0.02], 4, 1), iron, [lx, y - 0.1, z]); add(turn([[0.08, 0.5], [0.3, 0.42, 1], [0.34, 0.34], [0.3, 0.3]], 8), red, [lx, y - 0.95, z], UP); add(turn([[0.28, 0.3], [0.4, 0.05], [0.28, -0.34]], 8), glow('#ffa840', 1.35), [lx, y - 0.95, z], UP); add(turn([[0.3, -0.3], [0.3, -0.38], [0.05, -0.46]], 8), red, [lx, y - 0.95, z], UP); add(tube([[0, 0, 0], [0, -0.42, 0]], [0.035, 0.008], 4, 2), gold, [lx, y - 1.4, z]);
    }
  }

  /* ---------------- 전장마다 다른 장치 ---------------- */
  const shapes = new Map();
  function make(key, bones, fill, opt) {
    const names = bones.map((b) => b[0]), shape = (n) => { const id = key + n; let g = shapes.get(id); if (g) return g; const parts = []; fill((g, s, at, rot, scl, bone) => parts.push([g, s, at, rot, scl, names.indexOf(bone || names[0])])); g = K.build(parts, opt.radius, K.STEPS[n]); g.boundingSphere.center.y = opt.mid; shapes.set(id, g); return g; };
    return K.model(key, { bones, shape, look: { rim: opt.rim, scale: 0.8, bump: 0.008 }, max: 3, radius: opt.radius, mid: opt.mid });
  }
  const EMBER = glow('#ff5a18', 0.9), PLATE = S('#5f6878', 0.35, 0.55, 0.95), RUST = S('#54301f', 0.25, 0.8, 0.9), IRON = S('#1d2433', 0.5, 0.5, 0.6), STEEL = S('#8f98aa', 0.9, 0.3, 0.5), THORN = S('#3a1a34', 0.05, 0.45, 0.2);
  // 평원: 버려진 자동 포대. 우리 것이면 고개를 들고 등에 날개판을 펴고, 적의 것이면 가시 덩굴이 휘감는다
  function battery() {
    const v = make('battery', [['base', null, [0, 0, 0]], ['head', 'base', [0, 1.62, 0]], ['gun', 'head', [0.25, 0.3, 0]], ['fl', 'head', [-0.35, 0.5, -0.42]], ['fr', 'head', [-0.35, 0.5, 0.42]], ['thorn', 'base', [0, 0, 0]]], (add) => {
      const HOLE = S('#07080a', 0, 1, 0), spin = (i, n, r, y, q = 0) => { const a = i / n * TAU + q; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
      // 받침: 볼트로 죈 판, 도는 자리의 두꺼운 고리, 그 사이를 떠받치는 유압 기둥 셋
      add(turn([[0, 0.36], [0.62, 0.36, 1], [0.66, 0.3], [0.8, 0.3, 1], [1.0, 0.2], [1.1, 0]], 12), IRON, null, UP); add(turn([[0.83, 0.33], [0.83, 0.27]], 12), glow('#ffb03a', 1.4), null, UP); for (let i = 0; i < 6; i++) add(turn([[0, 0.05], [0.045, 0.05, 1], [0.055, 0]], 6), STEEL, spin(i, 6, 0.93, 0.235, 0.05), UP);
      add(turn([[0.3, 1.5], [0.3, 0.8], [0.42, 0.74, 1], [0.5, 0.5], [0.58, 0.34]], 12), RUST, null, UP); add(turn([[0.2, 1.68], [0.44, 1.66, 1], [0.5, 1.58], [0.5, 1.44, 1], [0.42, 1.36], [0.28, 1.34]], 12), PLATE, null, UP); add(turn([[0.515, 1.54], [0.515, 1.49]], 12), IRON, null, UP); for (const y of [0.92, 1.06, 1.2]) add(turn([[0.29, 0.035], [0.35, 0.02, 1], [0.35, -0.02, 1], [0.29, -0.035]], 10), IRON, [0, y, 0], UP);
      for (let i = 0; i < 3; i++) { const q = 0.5 + TAU / 6, p = (r, y) => spin(i, 3, r, y, q); add(tube([p(0.64, 0.32), p(0.52, 0.86)], [0.075, 0.07], 7, 1), IRON); add(tube([p(0.53, 0.82), p(0.41, 1.4)], [0.04, 0.04], 6, 1), STEEL); }
      for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; add(slab([[0.4, 0.3], [1.5, 0.05], [1.72, 0.05], [1.7, 0.2], [0.95, 0.5], [0.48, 0.9]], 0.26, 0.04), i ? PLATE : RUST, null, [0, a, 0]); add(slab([[0.62, 0.34], [1.3, 0.16], [0.9, 0.42], [0.62, 0.62]], 0.31, 0.02), IRON, null, [0, a, 0]); add(slab([[1.38, 0], [1.86, 0], [1.8, 0.09], [1.44, 0.09]], 0.5, 0.02), IRON, null, [0, a, 0]); }
      // 옆에 놓인 탄약 상자와 거기서 올라가는 급탄 줄
      add(box(0.52, 0.34, 0.36, 0.03), RUST, [-1.0, 0.18, 0.9], [0, 0.6, 0]); add(box(0.56, 0.07, 0.4, 0.02), PLATE, [-1.0, 0.37, 0.9], [0, 0.6, 0]); for (const k of [-0.15, 0.15]) add(box(0.05, 0.4, 0.42, 0), IRON, [-1.0 + Math.cos(0.6) * k, 0.2, 0.9 - Math.sin(0.6) * k], [0, 0.6, 0]); add(tube([[-0.3, 1.1, 0.18], [-0.62, 0.7, 0.5], [-0.78, 0.5, 0.68], [-0.9, 0.36, 0.82]], [0.055, 0.055, 0.055, 0.055], 6, 6), IRON);
      // 머리: 몸통, 양옆 덧댄 철판, 위의 통풍구, 앞의 조준 창, 뒤의 탄통
      add(slab([[0.6, 0.05], [0.72, 0.3], [0.4, 0.62], [-0.5, 0.66], [-0.75, 0.35], [-0.6, 0.02]], 0.62, 0.05), PLATE, null, [0, -H, 0], null, 'head'); for (const s of [-1, 1]) { add(slab([[0.5, 0.1], [0.58, 0.3], [0.32, 0.5], [-0.36, 0.52], [-0.56, 0.32], [-0.46, 0.08]], 0.09, 0.03), IRON, [0, 0, s * 0.34], [0, -H, 0], null, 'head'); for (const [x, y] of [[-0.42, 0.28], [0.4, 0.3]]) add(turn([[0, 0.03], [0.04, 0.03, 1], [0.05, 0]], 6), STEEL, [x, y, s * 0.385], [0, s > 0 ? 0 : Math.PI, 0], null, 'head'); }
      add(slab([[0.4, 0.62], [0.2, 0.76], [-0.36, 0.78], [-0.48, 0.65]], 0.4, 0.04), RUST, null, [0, -H, 0], null, 'head'); for (let i = 0; i < 3; i++) add(box(0.05, 0.05, 0.3, 0.01), HOLE, [-0.16 + i * 0.12, 0.765 + i * 0.004, 0], null, null, 'head');
      add(box(0.12, 0.2, 0.52, 0.03), IRON, [0.6, 0.45, 0], [0, 0, 0.5], null, 'head'); add(box(0.05, 0.08, 0.4, 0.01), glow('#ffd070', 1.7), [0.655, 0.475, 0], [0, 0, 0.5], null, 'head'); add(turn([[0, 0.24], [0.2, 0.22, 1], [0.23, 0.17], [0.23, -0.17], [0.2, -0.22, 1], [0, -0.24]], 12), RUST, [-0.74, 0.36, 0], null, null, 'head'); add(turn([[0.245, 0.05], [0.245, -0.05]], 12), IRON, [-0.74, 0.36, 0], null, null, 'head'); add(tube([[-0.5, 0.6, -0.2], [-0.54, 1.25, -0.24]], [0.016, 0.006], 4, 1), STEEL, null, null, null, 'head');
      // 총열: 뚫린 총구와 식히는 덮개. 날개는 경첩에 달린 두 겹 철판이다
      for (const s of [-1, 1]) { const at = [0, 0, s * 0.2], ro = [0, -H, 0]; add(turn([[0.075, -1.26], [0.085, -1.36], [0.125, -1.35, 1], [0.13, -1.17, 1], [0.08, -1.14], [0.08, -0.74]].reverse(), 9), STEEL, at, ro, null, 'gun'); add(turn([[0.08, -1.25], [0, -1.26]], 9), HOLE, at, ro, null, 'gun'); add(turn([[0.08, -0.78], [0.125, -0.76, 1], [0.135, -0.3], [0.15, -0.28, 1], [0.15, 0.05]].reverse(), 9), IRON, at, ro, null, 'gun'); for (const x of [0.42, 0.55, 0.68]) add(turn([[0.12, 0.025], [0.155, 0.015, 1], [0.155, -0.015, 1], [0.12, -0.025]], 9), STEEL, [x, 0, s * 0.2], ro, null, 'gun');
        const b = s < 0 ? 'fl' : 'fr'; add(slab([[0.1, 0.04], [0.16, 0.55], [-0.12, 0.95], [-0.5, 0.9], [-0.35, 0.04]], 0.05, 0.02), PLATE, null, [0, -H, 0], null, b); add(slab([[0.04, 0.16], [0.08, 0.52], [-0.12, 0.78], [-0.38, 0.75], [-0.28, 0.16]], 0.05, 0.015), RUST, [0, 0, s * 0.035], [0, -H, 0], null, b); add(box(0.3, 0.05, 0.03, 0), glow('#ffd070', 1.6), [0.14, 0.5, s * 0.055], null, null, b); add(tube([[-0.12, 0, 0], [0.38, 0, 0]], [0.055, 0.055], 7, 1), IRON, null, null, null, b); }
      add(box(0.34, 0.22, 0.6, 0.04), IRON, [0, 0, 0], null, null, 'gun');
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, p = (r, y, q) => [Math.cos(a + q) * r, y, Math.sin(a + q) * r]; add(tube([p(1.5, 0, 0), p(1.1, 0.5, 0.5), p(0.7, 1.1, 1.1), p(0.9, 1.7, 1.6), p(1.35, 2.35, 1.8)], [0.24, 0.2, 0.16, 0.11, 0.02], 6, 9), THORN, null, null, null, 'thorn'); add(K.blob(0.19, 0.19, 0.19, 8, 6), glow('#ff3a7a', 1.6), p(1.08, 0.75, 0.75), null, null, 'thorn'); }
    }, { radius: 2.4, mid: 1.3, rim: '#7a5020' });
    v.rise = 0; v.grow = 0; v.pose = (s, now, dt) => {
      const b = v.bones, on = s.own ? 1 : Math.abs(s.fix) * 0.5, q = Math.min(1, dt * 5); v.rise += (on - v.rise) * q; v.grow += ((s.own < 0 ? 1 : s.fix < 0 ? -s.fix * 0.6 : 0) - v.grow) * q; v.aim = v.aim == null ? s.aim : v.aim + Math.atan2(Math.sin(s.aim - v.aim), Math.cos(s.aim - v.aim)) * Math.min(1, dt * 9);
      b.head.rotation.set(0, s.own ? v.aim : v.aim + Math.sin(now * 0.7 + s.id) * 0.03, (1 - v.rise) * -0.42 + (s.fix && !s.own ? Math.sin(now * 31) * 0.02 : 0)); b.gun.rotation.z = (1 - v.rise) * -0.25 + (s.own < 0 ? 0.55 * v.rise : 0); b.gun.position.x = 0.25 - (s.own > 0 ? clamp((s.cool - 0.2) / 0.22) * 0.2 : s.own < 0 ? clamp((s.cool - 2.7) / 0.5) * 0.35 : 0);
      const w = s.own > 0 ? v.rise : 0; b.fl.rotation.x = -1.15 * w; b.fr.rotation.x = 1.15 * w; b.thorn.scale.setScalar(Math.max(0.001, v.grow)); b.thorn.scale.y = Math.max(0.001, v.grow * (0.96 + Math.sin(now * 3) * 0.04)); v.u.uPower.value = s.own ? 1.1 : s.rest > 0 ? 0.08 : 0.35 + Math.abs(s.fix) * 0.6 + Math.max(0, Math.sin(now * 5)) * 0.25;
    };
    return v;
  }
  // 도심: 변압기. 차오르면 가운데 구슬이 떠올라 빛나고, 쉬는 동안에는 가라앉아 어둡다
  function coil() {
    const red = S('#8e2320', 0.05, 0.5, 0.45), gold = S('#a87a2a', 0.6, 0.35, 0.35), clay = S('#c9c2b0', 0, 0.35, 0.2), v = make('coil', [['base', null, [0, 0, 0]], ['core', 'base', [0, 2.1, 0]], ['ring', 'base', [0, 2.1, 0]]], (add) => {
      add(turn([[0.42, 0.42, 1], [0.6, 0.3], [0.66, 0]], 8), IRON, null, UP); add(box(0.62, 0.72, 0.62, 0.06), red, [0, 0.76, 0]); for (let i = 0; i < 4; i++) add(box(0.3, 0.4, 0.05, 0.01), IRON, [Math.cos(i * H) * 0.32, 0.76, Math.sin(i * H) * 0.32], [0, H - i * H, 0]); for (let i = 0; i < 3; i++) add(turn([[0.16, 0.08], [0.34 - i * 0.05, 0.02, 1], [0.34 - i * 0.05, -0.02], [0.16, -0.07]], 10), clay, [0, 1.2 + i * 0.15, 0], UP);
      for (let i = 0; i < 4; i++) { const a = i * H + H / 2, c = Math.cos(a), s = Math.sin(a); add(tube([[c * 0.3, 1.1, s * 0.3], [c * 0.72, 1.6, s * 0.72], [c * 0.74, 2.5, s * 0.74], [c * 0.3, 2.95, s * 0.3]], [0.06, 0.06, 0.05, 0.04], 5, 8), gold); }
      add(turn([[0.03, 0.55], [0.12, 0.3], [0.7, 0.02, 1], [0.76, -0.06], [0.2, -0.02]], 8), IRON, [0, 2.98, 0], UP); add(turn([[0.73, 0.03], [0.79, -0.05], [0.73, -0.08]], 8), gold, [0, 2.98, 0], UP);
      add(K.blob(0.33, 0.33, 0.33, 12, 9), glow('#5ad0ff', 1.5), null, null, null, 'core'); add(gem(0.24, 1.9, 1.9, 6, 0.3), glow('#e8f8ff', 1.7), null, null, null, 'core'); add(ring(0.5, 0.035, 24, 5), gold, null, null, null, 'ring'); for (let i = 0; i < 3; i++) add(box(0.12, 0.1, 0.1, 0.02), STEEL, [Math.cos(i / 3 * TAU) * 0.5, Math.sin(i / 3 * TAU) * 0.5, 0], [0, 0, i / 3 * TAU], null, 'ring');
    }, { radius: 1.9, mid: 1.6, rim: '#5ad0ff' });
    v.pose = (s, now) => { const b = v.bones, q = s.state === 'rest' ? clamp(1 - s.t / s.max) : 1, hot = s.state === 'warn' ? 1 : 0; b.core.position.y = 1.78 + 0.32 * q + (q >= 1 ? Math.sin(now * 2 + s.id) * 0.05 : 0); b.core.scale.setScalar(0.45 + 0.55 * q + hot * (0.35 + Math.sin(now * 40) * 0.12)); b.core.rotation.y = now * (q >= 1 ? 1.4 : 0.2); b.ring.rotation.set(now * (hot ? 9 : q >= 1 ? 1.1 : 0.1), 0.4 + now * 0.3 * q, 0); v.u.uPower.value = s.state === 'rest' ? 0.05 + q * q * 0.35 : 1 + hot * 1.2; };
    return v;
  }
  /* 정으로 쪼갠 듯한 돌: 둥근 덩어리를 여러 방향의 평평한 면으로 깎는다. 면은 반듯하고 모서리는 조금 닳아 보인다. 앞(+X)이 분출구 쪽이라 열기에 붉게 그을었다 */
  const stone = (seed, r, nu, nv) => {
    const q = (k) => { const v = Math.sin(seed * 91.7 + k * 47.3) * 43758.5; return v - Math.floor(v); }, cut = Array.from({ length: 10 }, (_, i) => { const y = 1 - (i + 0.5) / 10 * 2, c = Math.sqrt(1 - y * y), a = i * 2.4 + q(i) * 1.1; return [Math.cos(a) * c, y, Math.sin(a) * c, 0.6 + q(i + 20) * 0.38]; });
    return K.blob(r, r, r, nu, nv, (d) => { let k = 1.2; for (const [x, y, z, h] of cut) { const e = d[0] * x + d[1] * y + d[2] * z; if (e > 0.1 && h / e < k) k = h / e; } return k; });
  }, STONES = [1, 2, 3, 4].map((k) => stone(k, 0.5, 10, 6)), GRIT = [5, 6, 7].map((k) => stone(k, 0.12, 7, 4)); // 놓일 크기로 만들어야 멀어질 때 칸이 알맞게 준다
  // 분출구 둘레: 밀려 올라와 바깥으로 기운 바위와 튀어나온 자갈. [모양, 색, x, z, 폭, 높이, 두께, 돌린 각, 기운 각]
  const rims = new Map(), HOT = [S('#74301c', 0, 0.8, 0, { c2: '#2c2428', k: 0.32, shade: 0.55 }), S('#6a3a28', 0, 0.85, 0, { c2: '#41363a', k: 0.3, shade: 0.55 }), S('#5c281a', 0, 0.75, 0, { c2: '#1f1a20', k: 0.36, shade: 0.5 })];
  function rim(s) {
    const id = `${s.id}:${s.x}:${s.z}`; if (rims.has(id)) return rims.get(id); const list = [], q = (k) => { const v = Math.sin(k * 12.9898 + s.id * 7.13 + s.x) * 43758.5; return v - Math.floor(v); };
    for (let i = 0; i < 12; i++) { const a = (i + q(i) * 0.5) / 12 * TAU + s.id, r = s.r * (1 + q(i + 30) * 0.09), big = i % 3 !== 1; list.push([STONES[i % 4], HOT[i % 3], s.x + Math.cos(a) * r, s.z + Math.sin(a) * r, 0.42 + q(i + 60) * 0.2 + (big ? 0.16 : 0), 0.26 + q(i + 90) * 0.16 + (big ? 0.12 : 0), 0.36 + q(i + 120) * 0.16, PI - a + (q(i + 150) - 0.5) * 0.7, 0.12 + q(i + 180) * 0.4]); }
    for (let i = 0; i < 8; i++) { const a = q(i + 210) * TAU, r = s.r * (1.12 + q(i + 240) * 0.22), k = 0.08 + q(i + 270) * 0.13; list.push([STONES[i % 4], HOT[i % 3], s.x + Math.cos(a) * r, s.z + Math.sin(a) * r, k, k * 0.7, k * 1.2, a * 3, 0]); }
    rims.set(id, list); return list;
  }
  // 협곡의 분출구 둘레 돌, 도심의 변압기에서 물웅덩이로 뻗은 전선: 움직이지 않으므로 한 덩어리로 만든다
  function fixed(sites) {
    const parts = [], add = (g, s, at, rot, scl) => parts.push([g, s, at, rot, scl, 0]), wire = S('#141824', 0.2, 0.6, 0.2);
    for (const s of sites) {
      if (s.kind === 'vent') { for (const [g, m, x, z, w, h, d, yaw, lean] of rim(s)) { const u = lean ? 2 : 8.3; add(g, m, [x, h * 0.45, z], [0, yaw, lean, 'YZX'], [d * u, h * u, w * u]); } for (let i = 0; i < 5; i++) { const a = (i + 0.5) / 5 * TAU + s.id * 2, r = s.r * 0.94; add(GRIT[i % 3], EMBER, [s.x + Math.cos(a) * r, 0.03, s.z + Math.sin(a) * r], [0, a * 2, 0], [1.6, 0.75, 1.2 + (i % 3) * 0.4]); } }
      if (s.kind === 'coil' && s.pool) { const dx = s.pool.x - s.x, dz = s.pool.z - s.z, L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L; for (const o of [-0.16, 0.16]) add(tube(Array.from({ length: 7 }, (_, i) => { const q = i / 6, w = Math.sin(q * PI * 2.2 + o * 6) * 0.35 + o; return [s.x + dx * q * 0.92 + nx * w, 0.05, s.z + dz * q * 0.92 + nz * w]; }), Array(7).fill(0.055), 5, 14), wire); }
    }
    return parts;
  }

  function create(k) {
    const { scene, fx, geo, light, uni, calm, ctx, V, near, dust } = k, marks = [], pal = new T.Color();
    const mark = () => { const m = new T.Mesh(geo.quad, light(MARK, uni('#ff3a52', 1.1, { fill: { value: 0 }, kind: { value: 1 }, len: { value: 1 }, snow: k.SNOW }), k.OVER)); m.renderOrder = 1; m.frustumCulled = false; m.visible = false; scene.add(m); marks.push(m); return m; };
    for (let i = 0; i < 6; i++) mark();
    // 정전: 화면을 어둡게 누르는 막. 총과 화면 글자는 그대로 보인다
    const dark = new T.Mesh(geo.quad, new T.ShaderMaterial({ uniforms: { a: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv * 2.0 - 1.0; gl_Position = vec4(u, 0.0, 1.0); }', fragmentShader: 'uniform float a; varying vec2 u; void main(){ gl_FragColor = vec4(0.012, 0.010, 0.035, a * (0.86 + 0.14 * dot(u, u))); }', transparent: true, depthTest: false, depthWrite: false }));
    dark.frustumCulled = false; dark.renderOrder = 0.5; dark.visible = false; scene.add(dark);
    const shaft = new T.Mesh(geo.beam, light(SHAFT, uni(SAFE, 0.34))); shaft.renderOrder = 2; shaft.visible = false; scene.add(shaft);
    const mat = K.material({ scale: 0.6, bump: 0.01 }), posts = K.strips(mat, 24); let made = null, gloom = 0, tick = 0, first = 2, siteOf = null, spark = 0;
    const stock = { battery: [], coil: [] }, units = [], jets = [0, 1, 2].map(() => { const m = new T.Mesh(geo.beam, light(JET, uni('#ff7a2a', 1.5, { fence: { value: 0 } }))); m.renderOrder = 2; m.visible = false; scene.add(m); return m; }), sound = (n, at) => ctx.sound && ctx.sound(n, at), ALLY = '#4ac8ff', IDLE = '#ffc060';

    // 장치의 바닥 표시와 움직임. 다음에 쓸 표시 번호를 돌려준다
    function devices(g, now, dt, n) {
      const show = (id, x, z, r, fill, len, tone, power) => { const m = marks[n] || mark(), u = m.material.uniforms; n++; m.visible = true; u.kind.value = id; u.fill.value = fill; u.len.value = len; u.tone.value.copy(pal.set(tone)); u.k.value = power; m.rotation.set(0, 0, 0); m.position.set(x, 0.09 + n * 0.004, z); m.scale.set(r, 1, r); return m; };
      spark -= dt; const fly = spark <= 0; if (fly) spark = 0.06; for (const v of units) { const s = v.site; v.detail(Math.hypot(s.x - g.p.x, s.z - g.p.z)); v.pose(s, now, dt); if (s.kind === 'battery') K.veil(v, dt, g, s.x, s.z, 1.1, 2.9, s.own >= 0) /* 적의 것은 쏘아야 하니 또렷하게 둔다 */; v.root.visible = s.z - g.p.z < 14 && g.p.z - s.z < 95; } let j = 0;
      for (const s of g.sites) {
        const d = Math.hypot(s.x - g.p.x, s.z - g.p.z); if (d > 75 || s.kind === 'light') continue; // 탐조등은 fps-harbor-view.js 가 그린다
        if (s.kind === 'battery') {
          const tone = s.own > 0 || (!s.own && s.fix > 0) ? ALLY : s.own < 0 || s.fix < 0 ? k.tone() : IDLE; if (s.rest <= 0) show(7, s.x, s.z, s.r, s.own ? s.ammo / s.full : Math.abs(s.fix), s.own, tone, d < 30 ? 0.75 : 0.4);
          if (!s.own && Math.abs(s.fix) > 0 && s.rest <= 0) { const m = show(7, s.x, s.z, 0.55, Math.abs(s.fix), s.fix > 0 ? 0 : -1, tone, 1); m.position.y = 3.5; m.rotation.set(H, Math.atan2(g.p.x - s.x, g.p.z - s.z), 0, 'YXZ'); if (fly) fx.spray('spark', s.x + rnd(-0.5, 0.5), rnd(0.8, 2.2), s.z + rnd(-0.5, 0.5), s.fix > 0 ? '#ffd08a' : '#ff5a9a', 1, { speed: 3, life: 0.35, size: 0.02, grav: 9 }); }
          if (fly && s.rest > 0 && Math.random() < 0.5) fx.one('smoke', s.x + rnd(-0.3, 0.3), 2.2, s.z + rnd(-0.3, 0.3), '#6a6670', { v: [0.2, 1.1, 0], life: 1.3, size: 0.45 });
        } else if (s.kind === 'vent') {
          const st = s.state === 'warn' ? 1 : s.state === 'hot' ? 2 : 0; show(8, s.x, s.z, s.r, clamp(1 - s.t / s.max), st, '#ff7a2a', st ? 1 : 0.55); if (st) fx.put('glow', s.x, 0.8, s.z, st > 1 ? 4.6 : 2.4, st > 1 ? '#a03a08' : '#5a1c04');
          if (st === 1 && j < jets.length) { const m = jets[j++], u = m.material.uniforms; m.visible = true; m.position.set(s.x, 0.8, s.z); m.scale.set(s.r, 1.6, s.r); u.fence.value = 0.15 + 0.85 * clamp(1 - s.t / s.max); u.tone.value.copy(pal.set(k.tone())); u.k.value = 0.95; }
          if (st === 1 && fly) { const a = rnd(0, TAU), q = rnd(0, 1.8); fx.one('smoke', s.x + Math.cos(a) * q, 0.3, s.z + Math.sin(a) * q, '#4a3430', { v: [0, 1.8, 0], life: 1, size: 0.6 }); fx.one('fire', s.x + Math.cos(a) * q, 0.2, s.z + Math.sin(a) * q, '#ff6a1a', { v: [0, 2.4, 0], life: 0.4, size: 0.35 }); }
          if (st === 2 && j < jets.length) { const m = jets[j++], up = Math.min(1, (s.max - s.t) / 0.18) * Math.min(1, s.t / 0.35), h = 7.5 * up + 0.01; m.visible = true; m.position.set(s.x, h / 2, s.z); m.scale.set(s.r * 0.72, h, s.r * 0.72); m.material.uniforms.fence.value = 0; m.material.uniforms.k.value = calm() ? 0.9 : 1.5; if (fly) for (let i = 0; i < 4; i++) { const a = rnd(0, TAU), q = rnd(0, 1.5); fx.one('fire', s.x + Math.cos(a) * q, rnd(0.2, 3), s.z + Math.sin(a) * q, '#ff5a12', { v: [Math.cos(a), rnd(5, 10), Math.sin(a)], life: 0.6, size: rnd(0.5, 1), grav: 6 }); fx.one('spark', s.x, rnd(1, 5), s.z, '#ffb050', { v: [Math.cos(a) * rnd(2, 5), rnd(4, 9), Math.sin(a) * rnd(2, 5)], life: 1.1, size: 0.045, grav: 14 }); } }
        } else if (s.state === 'warn') { const q = clamp(1 - s.t / s.max); show(9, s.x, s.z, s.r, q, 0, k.tone(), 0.95); if (s.pool) show(9, s.pool.x, s.pool.z, s.pool.r + 0.6, q, 0, k.tone(), 0.95); fx.put('glow', s.x, s.y, s.z, 1.4 + q * 1.4, '#2a7ab0'); if (fly) { const a = rnd(0, TAU), r = rnd(0.8, 2); k.zap(V(s.x, s.y, s.z), V(s.x + Math.cos(a) * r, rnd(0.2, 2.6), s.z + Math.sin(a) * r)); } }
        else if (s.state === 'ready') fx.put('glow', s.x, s.y, s.z, 1.15, '#1c5a80'); else if (fly && s.t > s.max - 3 && Math.random() < 0.6) fx.one('smoke', s.x, 2.4, s.z, '#565c6c', { v: [0.2, 1, 0], life: 1.2, size: 0.4 });
      }
      for (; j < jets.length; j++) jets[j].visible = false; return n;
    }
    function event(e) {
      if (e.type !== 'gear') return false; const w = e.what, at = { x: e.x, z: e.z };
      if (w === 'own') { sound('gearup', at); fx.wave(e.x, 0.12, e.z, 5, ALLY, 0.7); fx.spray('spark', e.x, 2, e.z, '#bfe8ff', 16, { speed: 6, life: 0.6, size: 0.022, grav: 9 }); }
      else if (w === 'lost') { sound('gearlost', at); fx.wave(e.x, 0.12, e.z, 5, '#ff3a7a', 0.7); fx.spray('goo', e.x, 1.2, e.z, '#8a2a5a', 12, { speed: 5, life: 0.7, size: 0.09, grav: 12 }); }
      else if (w === 'loose') fx.spray('spark', e.x, 1.8, e.z, '#ffd08a', 10, { speed: 5, life: 0.5, size: 0.02, grav: 9 }); else if (w === 'empty') { sound('geardown', at); fx.spray('smoke', e.x, 2, e.z, '#6a6670', 6, { speed: 1, life: 1.4, size: 0.6, up: 1 }); }
      else if (w === 'shell') { sound('shell', at); fx.one('flash', e.x, 2.8, e.z, '#ff6a9a', { size: calm() ? 0.8 : 1.6, life: 0.14 }); dust(e.x, e.z, 1.2); } else if (w === 'warn') sound('ventwarn', at);
      else if (w === 'erupt') { sound('erupt', at); k.boom(e.x, 0.6, e.z, 2.6, '#ff6a1a', true); fx.shards(e.x, 0.5, e.z, '#5a3a30', 7, 9, 0.4); fx.stain(e.x, e.z, 2.6, '#1a0c08', 7); ctx.shake(near(e.x, e.z, 4) * 0.5, 0.05); }
      else if (w === 'charge') sound('charge', at); else if (w === 'ready') { if (Math.hypot(e.x - k.game().p.x, e.z - k.game().p.z) < 30) sound('gearready', at); }
      else if (w === 'zap') {
        sound('discharge', at); const c = V(e.x, e.y, e.z), n = calm() ? 5 : 9; for (let i = 0; i < n; i++) { const a = i / n * TAU + 0.3; k.zap(c, V(e.x + Math.cos(a) * e.r * 0.9, 0.15, e.z + Math.sin(a) * e.r * 0.9)); } if (e.pool) { const p = e.pool, m = V(p.x, 0.2, p.z); k.zap(c, m); for (let i = 0; i < n; i++) { const a = i / n * TAU; k.zap(m, V(p.x + Math.cos(a) * p.r, 0.15, p.z + Math.sin(a) * p.r)); } fx.wave(p.x, 0.12, p.z, p.r + 0.6, '#8ae0ff', 0.5); }
        for (const q of k.game().enemies) if (q.held > 1.5 && Math.hypot(q.x - e.x, q.z - e.z) < 16) k.zap(V(q.x, q.y + q.h * 0.8, q.z), V(q.x + rnd(-1, 1), 0.1, q.z + rnd(-1, 1))); fx.one('flash', e.x, e.y, e.z, '#bfeaff', { size: calm() ? 1.4 : 3.4, life: 0.2 }); fx.wave(e.x, 0.12, e.z, e.r, '#8ae0ff', 0.45); fx.spray('spark', e.x, e.y, e.z, '#d0f0ff', 18, { speed: 8, life: 0.6, size: 0.02, grav: 9 }); ctx.shake(near(e.x, e.z, 6) * 0.45, 0.04);
      }
      return true;
    }

    function sync(dt) {
      const g = k.game(), now = k.now(), city = g.mapKey === 'city'; if (made !== g.map) { made = g.map; const parts = fixed(g.sites); mat.userData.u.uDetail.value.set(city ? 0.6 : 0.75, city ? 0.01 : 0.05); if (city) lamps(root.NF_FPS_FOES.perches(g.map), parts); posts.set(parts); if (!posts.root.parent) scene.add(posts.root); } posts.root.visible = city || g.mapKey === 'canyon'; if (posts.root.visible) posts.look(g.p.z);
      if (siteOf !== g.sites) { siteOf = g.sites; for (const v of units.splice(0)) scene.remove(v.root); const used = { battery: 0, coil: 0 }; for (const s of g.sites) if (stock[s.kind]) { const list = stock[s.kind], v = list[used[s.kind]++] || (list.push(s.kind === 'battery' ? battery() : coil()), list[list.length - 1]); v.root.position.set(s.x, 0, s.z); v.ready(); v.site = s; scene.add(v.root); units.push(v); } }
      let n = 0, safe = null; tick -= dt; const puff = tick <= 0; if (puff) tick = 0.07;
      for (const h of g.hazards) {
        const id = KIND[h.kind]; if (!id) continue; const m = marks[n] || mark(), u = m.material.uniforms; n++; m.visible = true; u.kind.value = id; u.fill.value = h.live ? 1 : clamp(1 - h.t / h.max); u.tone.value.copy(pal.set(id === 5 ? SAFE : k.tone())); u.k.value = id === 5 ? 0.9 : 0.85;
        if (h.x2 != null) { const dx = h.x2 - h.x, dz = h.z2 - h.z, L = Math.hypot(dx, dz) || 1; u.len.value = L; m.position.set((h.x + h.x2) / 2, 0.11 + n * 0.004, (h.z + h.z2) / 2); m.rotation.y = Math.atan2(-dx, -dz); m.scale.set(h.r, 1, L / 2); }
        else { m.rotation.y = 0; m.position.set(h.x, 0.11 + n * 0.004, h.z); m.scale.set(h.r, 1, h.r); }
        if (id === 6) { const q = 1 - h.t / h.max, y = 26 * (1 - q) + 0.4, a = 1 - q; fx.put('glow', h.x + (h.sx - h.x) * a * 0.4, y, h.z + (h.sz - h.z) * a * 0.4, 0.55 + q * 0.4, '#ff5a8a'); if (puff) fx.one('smoke', h.x + (h.sx - h.x) * a * 0.4, y, h.z + (h.sz - h.z) * a * 0.4, '#5a3a4a', { life: 0.6, size: 0.4 }); }
        if (id === 1) { const q = 1 - h.t / h.max; fx.put('glow', h.x, 9 * (1 - q) * (1 - q) + 0.4, h.z, 0.7 + q * 0.5, '#ff8a2a'); if (puff) fx.one('fire', h.x, 9 * (1 - q) * (1 - q) + 0.5, h.z, '#ff7a1a', { v: [0, 1, 0], life: 0.35, size: 0.45 }); }
        else if (id === 2) { if (puff) for (let i = 0; i < 2; i++) { const a = rnd(0, TAU), q = Math.sqrt(Math.random()) * h.r * 0.85; fx.one('fire', h.x + Math.cos(a) * q, 0.25, h.z + Math.sin(a) * q, '#ff6a1a', { v: [0, rnd(1, 2), 0], life: 0.55, size: rnd(0.35, 0.65) }); } }
        else if (id === 5) safe = h;
      }
      n = devices(g, now, dt, n);
      for (let i = n; i < marks.length; i++) marks[i].visible = false;
      if (first > 0) { first--; for (const m of [marks[0], dark, shaft, jets[0]]) m.visible = true; marks[0].scale.setScalar(0.001); jets[0].scale.setScalar(0.001); dark.material.uniforms.a.value = 0; shaft.scale.setScalar(0.001); return; } // 메뉴 화면에서 셰이더를 미리 만들어 처음 나올 때 끊기지 않게
      const want = safe ? clamp((safe.max - safe.t) / 1.1) * 0.66 : 0; gloom += (want - gloom) * Math.min(1, dt * (want > gloom ? 6 : 2.4)); dark.visible = gloom > 0.01; dark.material.uniforms.a.value = gloom;
      shaft.visible = !!safe; if (safe) { shaft.position.set(safe.x, 4.5, safe.z); shaft.scale.set(safe.r, 9, safe.r); fx.put('glow', safe.x, 3, safe.z, 2.6 + (calm() ? 0 : Math.sin(now * 5) * 0.25), '#8a5a1a'); fx.put('glow', safe.x, 2.7, safe.z, 0.8, '#ffe0a0'); }
    }
    return { sync, event, reset() { gloom = 0; dark.visible = shaft.visible = false; for (const m of jets) m.visible = false; for (const m of marks) m.visible = false; } };
  }
  /* ---------------- 소리 ---------------- */
  const A = root.NF_AUDIO;
  if (A && A.add) {
    A.add('gearup', ({ tone, sweep }) => { sweep(0.4, 0.12, 300, 1500, 'bandpass', 0, 0.2); [392, 523, 784].forEach((f, i) => tone(f, 0.22, 'triangle', 0.12, 0, 0.12 + i * 0.09)); }, 1.2, true);
    A.add('gearlost', ({ tone, noise }) => { tone(311, 0.5, 'sawtooth', 0.07, 0.5); tone(207, 0.7, 'triangle', 0.13, 0.5, 0.14); noise(0.3, 0.1, 420, 0.05); }, 1.1);
    A.add('geardown', ({ tone, sweep }) => { sweep(0.6, 0.1, 1400, 200, 'bandpass'); tone(196, 0.6, 'triangle', 0.1, 0.45); }, 0.9);
    A.add('shell', ({ tone, noise, sweep }) => { noise(0.18, 0.24, 520); tone(120, 0.25, 'sine', 0.28, 0.5); sweep(1.1, 0.09, 2400, 700, 'bandpass', 0.3, 0.1); }, 1.1);
    A.add('ventwarn', ({ tone, noise, sweep }) => { tone(58, 1.4, 'sine', 0.3, 1.5); noise(1.2, 0.12, 180, 0.1); sweep(1.3, 0.07, 200, 900, 'bandpass', 0.2, 0.5); }, 1.1);
    A.add('erupt', ({ tone, noise, sweep }) => { noise(0.5, 0.34, 380); sweep(1.6, 0.2, 1500, 260, 'lowpass', 0, 0.04); tone(52, 0.8, 'sine', 0.36, 0.6); }, 1.1);
    A.add('charge', ({ tone, sweep }) => { tone(220, 0.9, 'sawtooth', 0.06, 4); tone(222, 0.9, 'square', 0.035, 4); sweep(0.9, 0.08, 900, 5200, 'highpass', 0, 0.6); }, 1.2);
    A.add('discharge', ({ tone, noise, sweep }) => { noise(0.12, 0.3, 3200); sweep(0.6, 0.22, 6000, 500, 'bandpass'); tone(1760, 0.2, 'sawtooth', 0.07, 0.2); tone(74, 0.6, 'square', 0.13, 0.7); }, 1.1);
    A.add('gearready', ({ tone }) => { tone(988, 0.14, 'sine', 0.07); tone(1319, 0.3, 'sine', 0.07, 0, 0.1); }, 1.2, true);
  }
  // 장치와 돌이 땅에 닿는 자리 [x, z, 가로, 세로]. 접지 그림자를 놓는다(fps-battle.js)
  const feet = (g) => g.sites.flatMap((s) => (s.kind === 'vent' ? rim(s).slice(0, 12).map((q) => [q[2], q[3], q[4] * 1.5, q[4] * 1.5]) : s.kind === 'battery' ? [[s.x, s.z, 1.5, 1.5]] : s.kind === 'coil' ? [[s.x, s.z, 0.9, 0.9]] : [[s.x, s.z, 1.2, 1.2]]));
  root.NF_FPS_SITES = { create, feet };
})(window);
