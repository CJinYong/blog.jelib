/* 최전선 전장: 조명과 주변 반사, 하늘, 가까이서도 또렷한 바닥, 용암·빗물 웅덩이, 접지 그림자. 무늬는 처음 한 번 그래픽 카드로 굽는다.
   셰이더 안에는 한글 주석을 넣지 않는다(일부 기기에서 거부) */
(function (root) {
  'use strict';
  const T = root.THREE, K = root.NF_KIT, lin = K.lin, NORTH = root.NF_HARBOR_LOOK; // NORTH: 서리 항구의 표 (fps-harbor-scenery.js)
  const raw = (hex) => new T.Color(hex); // 안개와 하늘은 화면 색을 그대로 쓴다

  // stages: 단계마다 [하늘 위, 지평선(안개), 지평선의 빛]
  const LOOKS = {
    field: {
      env: { sky: '#262c4c', horizon: '#74709c', ground: '#1c1a24', key: '#ffeedd', rim: '#7fd8f5' },
      hemi: ['#b9c4f0', '#3a3446', 0.55], sun: ['#ffe2c4', 2.5], sunAt: [-20, 30, 6], exposure: 1.05, fog: [34, 175],
      grade: { contrast: 0.25, sat: 1.05, shade: '#eceeff', light: '#fffaf2' },
      stages: [['#0b1030', '#2a2450', '#8a4fc0'], ['#06182c', '#143446', '#2fae98'], ['#1c1026', '#3e2230', '#d8743a'], ['#1a0820', '#3a1030', '#e02a6a']],
    },
    canyon: {
      env: { sky: '#332a38', horizon: '#94705f', ground: '#2a1a18', key: '#ffe2bc', rim: '#ff9a5a' },
      hemi: ['#b0a2c6', '#5a2c1c', 0.55], sun: ['#ffd8b4', 2.3], sunAt: [-14, 26, -10], exposure: 1.05, fog: [26, 160],
      grade: { contrast: 0.25, sat: 1.05, shade: '#fbeef0', light: '#fff8ec' },
      stages: [['#1c1220', '#5a3024', '#ff7a24'], ['#1e0e16', '#64281a', '#ff5a14'], ['#1c0c22', '#4e2034', '#f03a5a'], ['#200810', '#6a2210', '#ff6a08']],
    },
    city: {
      env: { sky: '#1c2036', horizon: '#74507c', ground: '#16161e', key: '#ffe4f0', rim: '#62d0f5' },
      hemi: ['#98a6e0', '#46304a', 0.5], sun: ['#c4d0f6', 1.35], sunAt: [16, 32, 4], exposure: 1.12, fog: [30, 165],
      grade: { contrast: 0.28, sat: 1.06, shade: '#e9ecff', light: '#fff8fc' },
      stages: [['#0a0c26', '#241a48', '#c03aa0'], ['#081226', '#152c52', '#2a9ad0'], ['#120a26', '#381a4c', '#e0567a'], ['#160614', '#3a0f30', '#f0306a']],
    },
  };

  LOOKS.harbor = NORTH.LOOK;

  /* ---------------- 무늬 굽기 ---------------- */
  const LIB = `
    precision highp float; varying vec2 v;
    float h21(vec2 p){ p = fract(p * vec2(0.12334, 0.34545)); p += dot(p, p + 34.345); return fract(p.x * p.y * 95.4307); }
    vec2 h22(vec2 p){ return vec2(h21(p), h21(p + 57.13)); }
    float vn(vec2 p, vec2 n){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(mod(i, n)), h21(mod(i + vec2(1.0, 0.0), n)), f.x), mix(h21(mod(i + vec2(0.0, 1.0), n)), h21(mod(i + 1.0, n)), f.x), f.y); }
    float fbm(vec2 p, vec2 n){ float s = 0.0, w = 0.5; for (int i = 0; i < 5; i++) { s += w * vn(p, n); p = p * 2.0 + 7.0; n *= 2.0; w *= 0.52; } return s; }
    vec3 cell(vec2 p, vec2 n){ vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0, id = 0.0; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 o = vec2(float(x), float(y)), c = mod(i + o, n), q = o + 0.1 + 0.8 * h22(c) - f; float d = dot(q, q); if (d < a) { b = a; a = d; id = h21(c + 3.7); } else if (d < b) b = d; } return vec3(sqrt(a), sqrt(b), id); }
  `;
  let quad = null;
  // 그림 하나를 굽는 일감: mat 은 셰이더를 미리 준비하게 드러내 두고, paint() 가 실제로 칠한다
  function bake(renderer, w, h, body, uniforms, wrap) {
    if (!quad) { const s = new T.Scene(), m = new T.Mesh(new T.PlaneGeometry(2, 2)); m.frustumCulled = false; s.add(m); quad = { s, m, cam: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1) }; }
    const mat = new T.ShaderMaterial({ vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: LIB + body, uniforms: uniforms || {}, depthTest: false, depthWrite: false, toneMapped: false });
    const rt = new T.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: wrap || T.RepeatWrapping, wrapT: wrap || T.RepeatWrapping, anisotropy: 8 });
    // y 줄부터 n 줄만 칠한다. 마지막 띠까지 칠하면 작은 그림들(밉맵)을 만든다
    return { rt, mat, w, h, paint(y, n) { const old = renderer.getRenderTarget(), last = y + n >= h; quad.m.material = mat; rt.scissorTest = true; rt.scissor.set(0, y, w, n); rt.texture.generateMipmaps = last; renderer.setRenderTarget(rt); renderer.render(quad.s, quad.cam); renderer.setRenderTarget(old); if (last) mat.dispose(); } };
  }
  /* 그림 하나가 수백만 번의 잡음 계산이라 한 번에 칠하면 뒤에서 짓는 동안 첫 화면이 길게 멈춘다. 가로 띠로 나누어 맡기고, 앞 띠가 빨리 끝나면 다음 띠를 두 배로, 오래 걸리면 반으로 한다.
     막대를 보며 기다리는 동안(run.bar)에는 멈출 화면이 없으므로 한 번에 칠해 빨리 끝낸다 */
  let band = 131072; // 한 띠의 점 수
  function* paint(renderer, run, job, k) {
    for (let y = 0; y < job.h;) {
      const whole = run.hurry || run.bar, t = performance.now(), n = whole ? job.h - y : Math.min(job.h - y, Math.ceil(band / job.w)); yield* K.heavy(renderer, run, k, () => job.paint(y, n)); y += n; if (whole) continue;
      while (!run.hurry && !K.idle()) yield -k; const took = performance.now() - t; if (took > 40) band = Math.max(65536, band / 2); else if (took < 20) band = Math.min(1048576, band * 2);
    }
  }

  // 주변 반사 그림. 기기가 섞어 읽을 수 있는 형식으로 옮겨 재질이 읽는 횟수를 4분의 1로 줄인다(NF_KIT.soft)
  function reflection(renderer, palette) {
    const made = root.NF_LOOK.environment(renderer, palette, () => K.keep(renderer)); if (!K.soft) return made;
    const { width, height } = made.texture.image, rt = new T.WebGLRenderTarget(width, height, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false, depthBuffer: false }), old = renderer.getRenderTarget(); rt.texture.mapping = made.texture.mapping;
    const mat = quad.m.material = new T.ShaderMaterial({ uniforms: { t: { value: made.texture } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D t; varying vec2 v; void main(){ vec4 c = texture2D(t, v); gl_FragColor = vec4(c.rgb * exp2(c.a * 255.0 - 128.0), 1.0); }', depthTest: false, depthWrite: false, toneMapped: false });
    renderer.setRenderTarget(rt); renderer.render(quad.s, quad.cam); renderer.setRenderTarget(old); K.keep(renderer); mat.dispose(); made.dispose(); return { texture: rt.texture, dispose: () => rt.dispose() };
  }

  // 바닥 무늬: 미터 좌표 p 에서 높이 h, 색 c(감마 2), 거칠기 r. 이웃 칸과 이어지도록 주기 함수만 쓴다
  const TILE = 8;
  const SURF = {
    // 활주로 철판: 크기가 섞인 판, 볼트, 미끄럼 방지 돌기, 배수 틈
    field: `void surf(vec2 p, out float h, out vec3 c, out float r){
      float row = floor(p.y / 2.0), odd = mod(row, 2.0); vec2 q = vec2(mod(p.x + odd * 1.3, 8.0), mod(p.y, 2.0)); float w = 4.0, k = floor(q.x / w), id = h21(vec2(k + 1.0, row + 5.0)); q.x = mod(q.x, w);
      if (id < 0.55) { float s = floor(q.x / 2.0); id = h21(vec2(k * 2.0 + s, row + 9.0)); q.x = mod(q.x, 2.0); w = 2.0; }
      vec2 e = min(q, vec2(w, 2.0) - q); float d = min(e.x, e.y), n = fbm(p * 1.5, vec2(12.0)), f = fbm(p * 8.0, vec2(64.0));
      float plate = smoothstep(0.012, 0.05, d); h = plate * 0.8 + f * 0.05 * plate;
      float bolt = length(e - 0.16); h += smoothstep(0.045, 0.03, bolt) * 0.16; float ringD = smoothstep(0.07, 0.05, bolt) * (1.0 - smoothstep(0.045, 0.03, bolt));
      float inset = 0.0; if (id > 0.62) { inset = smoothstep(0.26, 0.29, d); vec2 t = p * 5.0; float a = mod(floor(t.x) + floor(t.y), 2.0); vec2 g = fract(t) - 0.5; g = a > 0.5 ? vec2(g.x + g.y, g.x - g.y) : vec2(g.x - g.y, g.x + g.y); h += inset * (smoothstep(0.42, 0.3, abs(g.x) * 0.72) * smoothstep(0.16, 0.08, abs(g.y) * 0.72) * 0.18 - 0.08); }
      float slot = 0.0; if (id > 0.40 && id < 0.52) { slot = smoothstep(0.34, 0.36, d) * smoothstep(0.34, 0.26, abs(fract(q.x * 5.0) - 0.5)); h -= slot * 0.7; }
      float scr = smoothstep(0.66, 0.74, vn(vec2(p.x * 1.0 + p.y * 6.0, p.y * 30.0 - p.x * 5.0), vec2(8.0 + 48.0, 240.0 - 40.0))) * smoothstep(0.5, 0.65, n);
      c = mix(vec3(0.42, 0.44, 0.50), vec3(0.56, 0.57, 0.62), h21(vec2(id * 91.0, 3.0))) * (0.82 + 0.36 * n);
      c = mix(c, vec3(0.44, 0.40, 0.46), smoothstep(0.52, 0.72, fbm(p * 0.75 + 3.0, vec2(6.0))) * 0.6);
      c *= mix(0.30, 1.0, plate) * (1.0 - slot * 0.75) * (1.0 - ringD * 0.5); c += scr * 0.10 * plate; c += smoothstep(0.05, 0.07, d) * smoothstep(0.12, 0.07, d) * 0.07; c *= 0.86 + 0.14 * smoothstep(0.0, 0.35, d);
      r = mix(0.78, 0.36, plate * (0.45 + 0.55 * n)) - scr * 0.12 + inset * 0.08; }`,
    // 소행성 흙: 크고 작은 구덩이와 자갈
    regolith: `void surf(vec2 p, out float h, out vec3 c, out float r){
      float n = fbm(p, vec2(8.0)), f = fbm(p * 6.0, vec2(48.0)); vec3 a = cell(p * 0.5, vec2(4.0)), b = cell(p * 1.75, vec2(14.0)), g = cell(p * 7.0, vec2(56.0));
      float R1 = 0.24 + a.z * 0.14, R2 = 0.20 + b.z * 0.18; float c1 = a.x / R1, c2 = b.x / R2;
      float bowl = smoothstep(0.1, 1.0, c1) * step(a.z, 0.75) + step(0.75, a.z), rim = exp(-pow((c1 - 1.05) * 5.0, 2.0)) * step(a.z, 0.75); float bowl2 = mix(1.0, smoothstep(0.1, 1.0, c2), step(b.z, 0.5)), rim2 = exp(-pow((c2 - 1.05) * 4.0, 2.0)) * step(b.z, 0.5);
      float peb = smoothstep(0.34, 0.12, g.x) * step(0.72, g.z); h = 0.30 + bowl * 0.16 + rim * 0.12 + bowl2 * 0.09 + rim2 * 0.06 + n * 0.24 + f * 0.10 + peb * 0.12;
      c = mix(vec3(0.38, 0.36, 0.42), vec3(0.55, 0.52, 0.56), n) * (0.78 + 0.34 * f) * (0.70 + 0.30 * bowl) * (0.84 + 0.16 * bowl2); c += rim * 0.07 + peb * 0.10; r = 0.92; }`,
    // 갈라진 현무암 길: 틈이 낮을수록 아래 용암이 비친다
    canyon: `void surf(vec2 p, out float h, out vec3 c, out float r){
      vec2 w = p + 0.10 * vec2(vn(p * 2.0, vec2(16.0)), vn(p * 2.0 + 5.0, vec2(16.0))); vec3 a = cell(w * 0.875, vec2(7.0)); float e = a.y - a.x, n = fbm(p * 2.0, vec2(16.0)), f = fbm(p * 9.0, vec2(72.0));
      float slab = smoothstep(0.03, 0.13, e); vec3 b = cell(p * 2.5, vec2(20.0)); float crack = smoothstep(0.05, 0.0, b.y - b.x) * step(0.45, vn(p * 1.0, vec2(8.0)));
      h = slab * (0.62 + a.z * 0.22) + n * 0.12 * slab + f * 0.09 - crack * 0.10 * slab; c = mix(vec3(0.27, 0.25, 0.28), vec3(0.42, 0.38, 0.40), a.z) * (0.72 + 0.5 * n) * (0.86 + 0.26 * f);
      c = mix(c, vec3(0.50, 0.47, 0.48), smoothstep(0.56, 0.72, n) * 0.35); c *= mix(0.22, 1.0, slab) * (1.0 - crack * 0.4); c += smoothstep(0.10, 0.16, e) * smoothstep(0.26, 0.16, e) * 0.05; r = mix(0.95, 0.62, slab * f * 1.4); }`,
    lavarock: `void surf(vec2 p, out float h, out vec3 c, out float r){
      vec2 w = p + 0.35 * vec2(vn(p, vec2(8.0)), vn(p + 3.0, vec2(8.0))); vec3 a = cell(w * 0.5, vec2(4.0)), b = cell(w * 1.5, vec2(12.0)); float n = fbm(p * 1.0, vec2(8.0)), f = fbm(p * 7.0, vec2(56.0));
      float rope = sin((p.y + vn(p, vec2(8.0)) * 1.6) * 6.2831853 * 2.0 + vn(p * 2.0, vec2(16.0)) * 5.0) * 0.5 + 0.5; float e = a.y - a.x, plateK = smoothstep(0.0, 0.16, e);
      h = plateK * 0.45 + smoothstep(0.0, 0.14, b.y - b.x) * 0.10 + rope * 0.10 * plateK + n * 0.22 + f * 0.12; c = mix(vec3(0.23, 0.20, 0.22), vec3(0.38, 0.32, 0.32), n) * (0.75 + 0.45 * f) * (0.35 + 0.65 * plateK); c += rope * 0.03; r = 0.86; }`,
    // 비에 젖은 아스팔트: 잔돌, 금, 덧댄 자국, 맨홀
    city: `void surf(vec2 p, out float h, out vec3 c, out float r){
      float n = fbm(p * 1.0, vec2(8.0)), f = fbm(p * 16.0, vec2(128.0)); vec3 g = cell(p * 22.0, vec2(176.0)), k = cell(p * 0.75 + 0.25 * vec2(vn(p * 3.0, vec2(24.0)), vn(p * 3.0 + 9.0, vec2(24.0))), vec2(6.0));
      float stone = smoothstep(0.55, 0.2, g.x); h = 0.6 + stone * 0.13 * (0.4 + g.z) + f * 0.06; float crack = smoothstep(0.030, 0.0, k.y - k.x) * step(0.42, vn(p * 0.75 + 2.0, vec2(6.0))); h -= crack * 0.35;
      c = vec3(0.30, 0.31, 0.35) * (0.72 + 0.5 * n) * (0.80 + 0.40 * stone * g.z + 0.18 * f);
      vec2 q = abs(p - vec2(5.9, 2.1)) - vec2(1.1, 0.75); float pd = max(q.x, q.y), patchK = smoothstep(0.02, -0.02, pd); c *= mix(1.0, 0.72, patchK); h += patchK * 0.05; c = mix(c, vec3(0.13), smoothstep(0.035, 0.0, abs(pd)) * 0.8);
      vec2 m = p - vec2(2.0, 5.8); float mr = length(m), lid = smoothstep(0.46, 0.44, mr); float grid = smoothstep(0.30, 0.42, max(abs(fract(m.x * 8.0) - 0.5), abs(fract(m.y * 8.0) - 0.5)));
      c = mix(c, vec3(0.38, 0.38, 0.41) * (0.65 + 0.35 * grid), lid); h = mix(h, 0.62 + grid * 0.14, lid); float gap = smoothstep(0.03, 0.0, abs(mr - 0.47)); h -= gap * 0.4; c *= 1.0 - gap * 0.7; c *= 1.0 - crack * 0.6;
      r = mix(0.80, 0.42, lid) - stone * 0.10; }`,
    // 보도블록
    paver: `void surf(vec2 p, out float h, out vec3 c, out float r){
      vec2 s = vec2(0.5, 0.25); float row = floor(p.y / s.y); vec2 q = vec2(p.x + mod(row, 2.0) * 0.25, p.y); vec2 i = floor(q / s), l = fract(q / s) * s; i.x = mod(i.x, 16.0); vec2 e = min(l, s - l); float d = min(e.x, e.y), id = h21(i + 11.0), n = fbm(p * 1.0, vec2(8.0)), f = fbm(p * 12.0, vec2(96.0));
      float k = smoothstep(0.004, 0.022, d); h = k * (0.6 + id * 0.16) + f * 0.10; vec3 tone = id < 0.30 ? vec3(0.50, 0.37, 0.36) : id < 0.62 ? vec3(0.44, 0.44, 0.47) : vec3(0.36, 0.37, 0.42); c = tone * (0.72 + 0.42 * n) * (0.84 + 0.3 * f) * mix(0.30, 1.0, k); r = 0.72 - id * 0.15; }`,
  };
  Object.assign(SURF, NORTH.SURF);
  function bakeSurface(renderer, key, size) {
    const src = SURF[key] + `uniform float mode; void main(){ vec2 p = v * ${TILE}.0; float h, r; vec3 c; surf(p, h, c, r); if (mode < 0.5) { gl_FragColor = vec4(sqrt(clamp(c * c, 0.0, 1.0)), clamp(h, 0.0, 1.0)); return; }
      float e = ${(TILE / size).toFixed(5)}, hx, hy, r2; vec3 c2; surf(p + vec2(e, 0.0), hx, c2, r2); surf(p + vec2(0.0, e), hy, c2, r2); vec2 g = clamp((vec2(hx, hy) - h) / e * 0.035, -1.0, 1.0);
      gl_FragColor = vec4(0.5 - g * 0.5, clamp(r, 0.05, 1.0), 1.0); }`;
    return [0, 1].map((mode) => bake(renderer, size, size, src, { mode: { value: mode } }));
  }

  /* ---------------- 바닥 재질 ---------------- */
  // 전장마다 다른 표시와 반사. 길 좌표 P(세계 xz), 결과는 diffuseColor, gloss(반사 세기), wet, glowAdd
  const MARK = {
    field: `{ float ax = abs(P.x), z = P.y; float aw = fwidth(P.x) + 0.004;
      float haz = smoothstep(aw, -aw, abs(ax - 10.55) - 0.22); float dg = fract((P.x * sign(P.x) + z) * 0.9); float az = fwidth(z) * 0.9 + 0.01; float stripe = smoothstep(0.0, az, dg) * smoothstep(0.5 + az, 0.5, dg);
      vec3 paint = mix(vec3(0.030), vec3(0.72, 0.42, 0.03), stripe); float chip = smoothstep(0.34, 0.52, mac.r * 0.55 + ht * 0.45); diffuseColor.rgb = mix(diffuseColor.rgb, paint, haz * chip * 0.85);
      float cz = mod(z, 12.0) - 6.0, cv = abs(cz + ax * 0.9 - 0.9), chev = smoothstep(0.17 + az, 0.17 - az, cv) * step(ax, 1.5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02, 0.05, 0.07), chev * 0.8); glowAdd += chev * uAccent * (0.32 + 0.30 * sin(z * 0.26 + uTime * 2.4)) * chip;
      float strip = smoothstep(aw, -aw, abs(ax - 11.0) - 0.05); glowAdd += strip * uAccent * 1.3; glowAdd += uAccent * 0.045 / (1.0 + pow((ax - 11.0) * 2.4, 2.0)); }`,
    canyon: `{ float ax = abs(P.x); float hot = smoothstep(0.50, 0.70, mac2.r * 0.5 + mac.r * 0.5 + smoothstep(6.0, 11.5, ax) * 0.10); float gap = smoothstep(0.30, 0.10, ht);
      float pulse = 0.75 + 0.25 * sin(uTime * 1.3 + P.x * 0.7 + P.y * 0.45); glowAdd += vec3(1.0, 0.20, 0.02) * gap * hot * pulse * 1.9; diffuseColor.rgb += vec3(0.05, 0.010, 0.0) * hot * (1.0 - gap); }`,
    city: `{ float ax = abs(P.x), z = P.y, aw = fwidth(P.x) + 0.004, az = fwidth(z) + 0.004; float chip = smoothstep(0.30, 0.50, mac2.r * 0.5 + ht * 0.6);
      float edge = smoothstep(aw, -aw, abs(ax - 10.4) - 0.07); float dash = smoothstep(aw, -aw, abs(ax - 5.4) - 0.07) * smoothstep(0.0, az, mod(z, 7.0)) * smoothstep(3.6 + az, 3.6, mod(z, 7.0)); float mid = smoothstep(aw, -aw, abs(ax - 0.16) - 0.06);
      float cw = mod(z + 20.0, 44.0), cross_ = smoothstep(0.0, az, cw) * smoothstep(3.6 + az, 3.6, cw) * smoothstep(0.30 - aw, 0.30 + aw, abs(fract(P.x / 1.2) - 0.5) + 0.05) * step(ax, 9.6); float inC = step(0.0, cw + 0.6) * step(cw, 4.2);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.60), max(max(edge, dash * (1.0 - inC)), cross_) * chip * 0.8); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.36, 0.04), mid * (1.0 - inC) * chip * 0.8);
      wet = smoothstep(0.47, 0.60, mac2.r * 0.62 + mac.r * 0.30 + (1.0 - ht) * 0.16); wet = max(wet, smoothstep(0.9, 0.0, abs(ax - 10.9)) * 0.6); gloss = mix(0.30, 1.0, wet); diffuseColor.rgb *= mix(0.85, 0.42, wet); }`,
    regolith: '{ }',
    lavarock: `{ float hot = smoothstep(0.56, 0.74, mac2.r * 0.6 + mac.r * 0.4); float gap = smoothstep(0.34, 0.16, ht); glowAdd += vec3(1.0, 0.18, 0.015) * gap * hot * (0.8 + 0.2 * sin(uTime * 1.1 + P.y * 0.5)) * 1.8; }`,
    paver: `{ float ax = abs(P.x), aw = fwidth(P.x) + 0.004; float band = smoothstep(aw, -aw, abs(ax - 12.9) - 0.30); vec2 dt = fract(vec2(P.x, P.y) * 6.0) - 0.5; float dot_ = smoothstep(0.30, 0.20, length(dt)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.38, 0.05) * (0.45 + 0.55 * dot_) * (0.7 + 0.5 * mac.r), band);
      float curb = smoothstep(aw, -aw, abs(ax - 11.25) - 0.24); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.35, 0.38) * (0.7 + 0.5 * mac2.r) * smoothstep(0.0, 0.03, abs(fract(P.y * 0.5) - 0.5)), curb); wet = smoothstep(0.55, 0.70, mac2.r * 0.6 + mac.r * 0.4) * 0.75; gloss = mix(0.18, 0.85, wet); diffuseColor.rgb *= mix(0.9, 0.55, wet); }`,
  };
  Object.assign(MARK, NORTH.MARK);
  const REFLECT = {
    ice: NORTH.REFLECT,
    // 철판과 바위: 하늘빛만 은은하게
    plain: 'vec3 mirror(vec3 R, vec3 W, float rough){ return mix(uHorizon, uZenith, smoothstep(0.0, 0.7, R.y)) * 0.9; }',
    // 젖은 길: 양옆 가게의 간판과 창이 길게 번져 비친다
    street: `vec3 neon(float k){ k = mod(k, 5.0); return k < 0.5 ? vec3(1.0, 0.10, 0.42) : k < 1.5 ? vec3(0.08, 0.72, 1.0) : k < 2.5 ? vec3(1.0, 0.62, 0.10) : k < 3.5 ? vec3(0.18, 1.0, 0.32) : vec3(0.48, 0.24, 1.0); }
      vec3 mirror(vec3 R, vec3 W, float rough){ vec3 sky = mix(uHorizon, uZenith, smoothstep(0.02, 0.6, R.y)) * 0.8; float s = sign(R.x), t = (s * 17.6 - W.x) / (abs(R.x) < 0.001 ? 0.001 * s : R.x); vec3 H = W + R * t; float soft = 0.25 + rough * 3.0 + t * 0.010;
        float u = (14.0 - H.z) / 9.5 + 0.5, k = floor(u), f = (fract(u) - 0.5) * 9.5; vec3 col = neon(k + (s > 0.0 ? 2.0 : 0.0));
        float strip = exp(-pow((H.y - 3.4) / (0.5 + soft * 0.5), 2.0)) * smoothstep(4.3, 3.0, abs(f)); float win = exp(-pow((H.y - 1.5) / (0.8 + soft * 0.4), 2.0)) * smoothstep(1.5 + soft, 0.5, abs(abs(f) - 1.6)); float sg = exp(-pow((H.y - 5.4) / 1.6, 2.0)) * exp(-pow((f + 3.9) / (0.8 + soft), 2.0));
        vec3 far = H.y > 6.5 ? vec3(0.30, 0.20, 0.09) * step(0.62, fract(sin(dot(floor(H.yz * vec2(0.6, 0.45)), vec2(12.99, 78.23))) * 437.5)) * smoothstep(26.0, 8.0, H.y) : vec3(0.0);
        return sky + step(0.0, t) * exp(-t * 0.012) * (col * strip * 1.5 + vec3(1.0, 0.58, 0.20) * win * 0.9 + col * sg * 1.4 + far * 0.7); }`,
  };

  function groundMaterial(shared, tex, mark, mirror, opt) {
    const m = new T.MeshPhongMaterial({ color: '#ffffff', specular: lin(opt.spec || '#9aa0b0'), shininess: opt.shine || 26 });
    const u = Object.assign({ tA: { value: tex[0].texture }, tN: { value: tex[1].texture }, tM: { value: K.noise }, uBump: { value: opt.bump == null ? 1 : opt.bump }, uGloss: { value: opt.gloss || 0.2 }, uTint: { value: lin(opt.tint || '#ffffff') }, uAccent: { value: lin(opt.accent || '#000000') } }, shared);
    m.customProgramCacheKey = () => `ground:${mark}:${mirror}:${K.high ? 1 : 0}`;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = 'varying vec3 vW; varying vec3 vNW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = (modelMatrix * vec4(position, 1.0)).xyz; vNW = normalize(mat3(modelMatrix) * normal);');
      const put = (a, b) => { if (!sh.fragmentShader.includes(a)) console.warn('셰이더 조각 없음', a); sh.fragmentShader = sh.fragmentShader.replace(a, b); };
      sh.fragmentShader = `${K.high ? '#define HQ\n' : ''}varying vec3 vW; varying vec3 vNW; uniform sampler2D tA; uniform sampler2D tN; uniform sampler2D tM; uniform float uBump; uniform float uGloss; uniform float uTime; uniform vec3 uTint; uniform vec3 uAccent; uniform vec3 uHorizon; uniform vec3 uZenith;\n#ifdef HQ\n${REFLECT[mirror]}\n#endif\n` + sh.fragmentShader;
      put('#include <map_fragment>', `vec2 P = vW.xz; vec4 ga = texture2D(tA, P / ${TILE}.0), mac = texture2D(tM, P / 53.0), mac2 = texture2D(tM, P.yx / 17.0 + 0.37);
        float ht = ga.a, wet = 0.0, gloss = uGloss, rough = 0.6; vec3 glowAdd = vec3(0.0); diffuseColor.rgb = ga.rgb * ga.rgb * uTint * (0.60 + 0.80 * mac.r) * (0.80 + 0.40 * mac2.r);
        #ifdef HQ
        vec4 gn = texture2D(tN, P / ${TILE}.0), fine = texture2D(tM, P * 1.9); rough = gn.b; diffuseColor.rgb *= 0.90 + 0.20 * fine.a;
        #endif
        ${MARK[mark]}`);
      put('#include <specularmap_fragment>', 'float specularStrength = gloss * (1.2 - rough);');
      put('#include <normal_fragment_maps>', `vec3 Nw = normalize(vNW);
        #ifdef HQ
        Nw = normalize(Nw + vec3(gn.r * 2.0 - 1.0, 0.0, gn.g * 2.0 - 1.0) * uBump * (1.0 - wet * 0.88) + vec3(fine.r - 0.5, 0.0, fine.g - 0.5) * 0.05 * (1.0 - wet * 0.6)); normal = normalize((viewMatrix * vec4(Nw, 0.0)).xyz);
        #endif`);
      put('#include <emissivemap_fragment>', `#ifdef HQ
        { vec3 E = normalize(vW - cameraPosition); float fr = pow(1.0 - clamp(dot(-E, Nw), 0.0, 1.0), 4.0); vec3 R = reflect(E, Nw); R.y = abs(R.y); float rg = mix(rough, 0.06, wet); totalEmissiveRadiance += mirror(R, vW, rg) * (0.05 + 0.95 * fr) * gloss * (1.0 - rg * 0.75); }
        #else
        totalEmissiveRadiance += uHorizon * gloss * 0.12;
        #endif
        totalEmissiveRadiance += glowAdd;`);
    };
    return m;
  }

  // 바위·절벽: 세 방향에서 무늬를 입히고, 전장에 따라 틈에 빛이 샌다. 정점 색을 곱한다
  function rockMaterial(shared, opt) {
    const m = new T.MeshPhongMaterial({ color: '#ffffff', vertexColors: true, specular: lin('#6a6a78'), shininess: 18, flatShading: !!opt.flat });
    const u = Object.assign({ tM: { value: K.noise }, uSlope: { value: K.slope }, uScale: { value: new T.Vector2(opt.scale || 0.22, opt.bump || 0.3) }, uHot: { value: lin(opt.hot || '#000000') }, uStrata: { value: opt.strata || 0 } }, shared);
    m.customProgramCacheKey = () => `rock:${K.high ? 1 : 0}`;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = 'varying vec3 vW; varying vec3 vNW;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vW = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz; vNW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        #else
          vW = (modelMatrix * vec4(position, 1.0)).xyz; vNW = normalize(mat3(modelMatrix) * normal);
        #endif`);
      const put = (a, b) => { sh.fragmentShader = sh.fragmentShader.replace(a, b); };
      sh.fragmentShader = `${K.high ? '#define HQ\n' : ''}varying vec3 vW; varying vec3 vNW; uniform sampler2D tM; uniform sampler2D uSlope; uniform vec2 uScale; uniform vec3 uHot; uniform float uStrata; uniform float uTime;\n` + sh.fragmentShader;
      put('#include <color_fragment>', `#include <color_fragment>
        vec3 kw = pow(abs(normalize(vNW)), vec3(3.0)); kw /= kw.x + kw.y + kw.z; vec3 q = vW * uScale.x; 
        #ifdef HQ
        vec4 nz = texture2D(tM, q.zy) * kw.x + texture2D(tM, q.xz) * kw.y + texture2D(tM, q.xy) * kw.z;
        vec3 q2 = vW * uScale.x * 4.3; vec4 n2 = texture2D(tM, q2.zy) * kw.x + texture2D(tM, q2.xz) * kw.y + texture2D(tM, q2.xy) * kw.z; diffuseColor.rgb *= 0.72 + 0.56 * n2.r;
        #else
        vec4 nz = texture2D(tM, vec2(q.x + q.y * 0.7, q.z + q.y * 0.6));
        #endif
        diffuseColor.rgb *= 0.55 + 0.9 * nz.r; float band = sin((vW.y + nz.r * 2.4) * 2.6) * 0.5 + 0.5; diffuseColor.rgb *= mix(1.0, 0.62 + 0.62 * band, uStrata); diffuseColor.rgb *= 0.74 + 0.26 * smoothstep(-0.6, 0.6, vNW.y);`);
      put('#include <normal_fragment_maps>', `#ifdef HQ
        ${K.BUMP('vW', 'kw', 'uScale')}
        #endif`);
      put('#include <emissivemap_fragment>', 'totalEmissiveRadiance += uHot * smoothstep(0.10, 0.0, abs(nz.r - 0.52)) * smoothstep(0.35, 0.75, nz.g) * (0.7 + 0.3 * sin(uTime * 1.2 + vW.x + vW.z)) * smoothstep(9.0, 0.5, vW.y);');
    };
    return m;
  }

  /* ---------------- 하늘 ---------------- */
  const SKYMASK = {
    field: 'void main(){ vec2 p = v * vec2(6.0, 3.0); vec2 w = p + 0.9 * vec2(fbm(p, vec2(6.0, 3.0)), fbm(p + 4.0, vec2(6.0, 3.0))); float a = fbm(w, vec2(6.0, 3.0)), b = fbm(w * 2.0 + 3.0, vec2(12.0, 6.0)), d = fbm(p * 2.0 + 9.0, vec2(12.0, 6.0)); float band = exp(-pow((v.y - 0.34 - 0.16 * sin(v.x * 6.2831853 + 1.0)) * 5.0, 2.0)); gl_FragColor = vec4(smoothstep(0.38, 0.78, a) * (0.35 + band), smoothstep(0.44, 0.74, b) * band, smoothstep(0.42, 0.62, d), 1.0); }',
    canyon: 'void main(){ vec2 p = v * vec2(5.0, 4.0); vec2 w = p + 1.2 * vec2(fbm(p + 2.0, vec2(5.0, 4.0)), fbm(p, vec2(5.0, 4.0))); float a = fbm(w, vec2(5.0, 4.0)), b = fbm(w * 3.0, vec2(15.0, 12.0)); gl_FragColor = vec4(smoothstep(0.30, 0.72, a), smoothstep(0.36, 0.7, a * 0.6 + b * 0.4), b, 1.0); }',
    city: 'void main(){ vec2 p = v * vec2(8.0, 6.0); vec2 w = p + 0.7 * vec2(fbm(p, vec2(8.0, 6.0)), fbm(p + 5.0, vec2(8.0, 6.0))); float a = fbm(w, vec2(8.0, 6.0)), b = fbm(w * 2.0, vec2(16.0, 12.0)); gl_FragColor = vec4(smoothstep(0.40, 0.72, a), smoothstep(0.40, 0.70, b), a, 1.0); }',
  };
  SKYMASK.harbor = NORTH.SKYMASK;
  const SKYBODY = {
    harbor: NORTH.SKYBODY,
    field: 'c += glow * m.r * 0.55 * smoothstep(0.0, 0.25, h); c += mix(glow, vec3(0.45, 0.6, 1.0), 0.55) * m.g * 0.42; c *= 1.0 - 0.45 * m.b * smoothstep(0.1, 0.4, h);',
    canyon: 'c = mix(c, fog * 1.25 + glow * 0.10, m.r * 0.75 * smoothstep(0.75, 0.05, h)); c += glow * m.g * 0.42 * smoothstep(0.42, 0.0, h) * (0.35 + 0.65 * max(0.0, -d.z)); c *= 0.72 + 0.5 * m.b;',
    city: 'c = mix(c, fog * 1.3 + glow * 0.18, m.r * 0.55 * smoothstep(0.7, 0.05, h)); c += glow * m.g * 0.20 * smoothstep(0.35, 0.0, h);',
  };
  function skyMaterial(u, key) {
    return new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: u,
      vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 zen; uniform vec3 fog; uniform vec3 glow; uniform float time; uniform sampler2D mask; varying vec3 p; void main(){ vec3 d = normalize(p); float h = max(d.y, 0.0); vec3 c = mix(fog, zen, smoothstep(0.0, 0.62, h)); vec4 m = texture2D(mask, vec2(atan(d.x, -d.z) * 0.15915494 + 0.5, h * 0.98 + 0.01));
        ${SKYBODY[key]} float low = pow(max(0.0, 1.0 - h * 4.6), 2.2); c += glow * low * (0.16 + 0.62 * pow(max(0.0, -d.z), 3.0)); c = mix(c, fog, smoothstep(0.035, 0.0, d.y)); c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 200.0; gl_FragColor = vec4(c, 1.0); }` });
  }
  // 하늘의 천체: 띠 무늬와 밝은 면·그늘, 가장자리 대기
  function planetMaterial(u, o) {
    return new T.ShaderMaterial({ fog: false, transparent: true, uniforms: Object.assign({ a: { value: raw(o.a) }, b: { value: raw(o.b) }, air: { value: raw(o.air) }, sunDir: { value: new T.Vector3(...o.sun).normalize() }, bands: { value: o.bands || 0 }, tM: { value: K.noise } }, u),
      vertexShader: 'varying vec3 n; varying vec3 e; varying vec3 q; void main(){ n = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); e = normalize(cameraPosition - w.xyz); q = normalize(position); gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform vec3 a; uniform vec3 b; uniform vec3 air; uniform vec3 sunDir; uniform float bands; uniform sampler2D tM; varying vec3 n; varying vec3 e; varying vec3 q; void main(){ vec3 N = normalize(n); float lon = atan(q.x, q.z) * 0.32; float k = texture2D(tM, vec2(lon * 0.6, q.y * 0.8)).r, k2 = texture2D(tM, vec2(lon * 2.0, q.y * 2.2 + 0.3)).r; float s = bands > 0.0 ? 0.5 + 0.5 * sin(q.y * bands + (k - 0.5) * 5.0) : smoothstep(0.35, 0.65, k); vec3 c = mix(a, b, s) * (0.72 + 0.56 * k2); float l = dot(N, sunDir), day = smoothstep(-0.12, 0.55, l); c *= 0.05 + 1.05 * day; float r = pow(1.0 - max(0.0, dot(N, normalize(e))), 3.0); c += air * r * (0.15 + 1.1 * smoothstep(-0.3, 0.5, l)); gl_FragColor = vec4(c, 1.0); }' });
  }

  /* ---------------- 웅덩이 ---------------- */
  const POOL = {
    canyon: 'vec2 p = w * 0.55; float t = time * 0.10; float a = texture2D(tM, p * 0.35 + vec2(t * 0.4, t)).r, b = texture2D(tM, p * 0.8 - vec2(t, t * 0.6) + a * 0.25).r, k = texture2D(tM, p * 0.55 + a * 0.12 + t * 0.2).g; float crust = smoothstep(0.30, 0.62, b * 0.55 + k * 0.55) * smoothstep(0.42, 1.0, e + 0.38); vec3 hot = mix(vec3(1.0, 0.20, 0.01), vec3(1.0, 0.72, 0.16), smoothstep(0.35, 0.75, a)); vec3 c = mix(hot, vec3(0.10, 0.02, 0.01), crust * 0.92); c += hot * smoothstep(0.80, 1.0, e) * 0.55; c *= 0.92 + 0.14 * sin(time * 1.7 + w.x);',
    city: 'vec2 p = w * 0.5; float t = time; float a = texture2D(tM, p * 0.5 + vec2(t * 0.02, 0.0)).r, b = texture2D(tM, p * 0.9 - vec2(0.0, t * 0.03)).r; float tick = floor(t * 9.0); vec2 j = vec2(fract(sin(tick * 12.9) * 43.7), fract(sin(tick * 78.2) * 91.3)); float n1 = texture2D(tM, p * 0.42 + j).r, n2 = texture2D(tM, p * 0.75 + j.yx + 0.3).r; float arc = smoothstep(0.035, 0.0, abs(n1 - 0.5)) + 0.6 * smoothstep(0.03, 0.0, abs(n2 - 0.5)); arc *= step(0.35, fract(sin(tick * 3.7) * 57.1)); vec3 c = mix(vec3(0.010, 0.05, 0.12), vec3(0.03, 0.18, 0.32), a * b * 1.6); c += vec3(0.20, 0.80, 1.0) * arc * smoothstep(1.0, 0.55, e) * 0.95; c += vec3(0.05, 0.55, 0.85) * smoothstep(0.86, 0.96, e) * (0.7 + 0.3 * sin(t * 6.0 + w.x * 3.0));',
  };
  function pools(list, u, mapKey) {
    const p = [], uv = [], idx = [], N = 40;
    for (const q of list) {
      const b = p.length / 3; p.push(q.x, 0.045, q.z); uv.push(0);
      for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, r = q.r * (1 + 0.05 * Math.sin(a * 5 + q.x) + 0.03 * Math.sin(a * 9 + q.z)); p.push(q.x + Math.cos(a) * r, 0.045, q.z + Math.sin(a) * r); uv.push(1); idx.push(b, b + 1 + (i + 1) % N, b + 1 + i); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('edge', new T.Float32BufferAttribute(uv, 1)); g.setIndex(idx);
    const m = new T.ShaderMaterial({ uniforms: u, vertexShader: 'attribute float edge; varying float e; varying vec2 w; varying float d; void main(){ e = edge; w = position.xz; vec4 q = viewMatrix * modelMatrix * vec4(position, 1.0); d = -q.z; gl_Position = projectionMatrix * q; }',
      fragmentShader: `uniform float time; uniform sampler2D tM; uniform vec3 fog; varying float e; varying vec2 w; varying float d; void main(){ ${POOL[mapKey]} gl_FragColor = vec4(mix(c, fog, smoothstep(40.0, 190.0, d) * 0.7), 1.0); }` });
    return new T.Mesh(g, m);
  }

  /* ---------------- 접지 그림자 ---------------- */
  function blobShadows(scene) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 2, 32, 32, 32);
    r.addColorStop(0, 'rgba(0,0,0,.82)'); r.addColorStop(0.45, 'rgba(0,0,0,.45)'); r.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64);
    const MAX = 120, m = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }), MAX), d = new T.Object3D();
    m.frustumCulled = false; m.renderOrder = -1; m.count = 0; scene.add(m); d.rotation.order = 'YXZ';
    return {
      begin() { m.count = 0; },
      // h: 땅에서 뜬 높이. 높을수록 옅고 넓다
      put(px, pz, rx, rz, yaw, h) { if (m.count >= MAX) return; const k = 1 + (h || 0) * 0.12, y = h ? Math.max(0, 1 - h / 9) : 1; if (y <= 0) return; d.position.set(px, 0.03 + (m.count % 8) * 0.0012, pz); d.rotation.set(-Math.PI / 2, yaw || 0, 0); d.scale.set(rx * 2.6 * k * y, rz * 2.6 * k * y, 1); d.updateMatrix(); m.setMatrixAt(m.count++, d.matrix); },
      end() { m.instanceMatrix.needsUpdate = true; },
    };
  }

  /* ---------------- 전장 만들기 ---------------- */
  /* renderer, 장면과 총 장면, 조명을 받아 전장을 만든다. 새 전장은 옆에서 조금씩 짓고(build), 다 되면 앞의 것과 바꾼 뒤(show) 앞의 것을 해제한다 */
  function create({ renderer, scene, gunScene, camera, target, hemi, sun, gunHemi, gunSun, bloom }) {
    const none = { key: '', env: null, group: null, targets: [], themes: [], moving: [], lods: [] }; let now = none, first = true, job = null;
    const time = { value: 0 }, sky = { zen: { value: raw('#0b1030') }, fog: { value: scene.fog.color }, glow: { value: raw('#8a4fc0') }, mask: { value: null }, time };
    const shared = { uTime: time, uHorizon: { value: lin('#74709c') }, uZenith: { value: lin('#262c4c') } };
    K.soft = renderer.capabilities.isWebGL2 && !!(renderer.getContext().getExtension('EXT_color_buffer_float') || renderer.getContext().getExtension('EXT_color_buffer_half_float'));
    K.prepare(); // 공용 잡음 그림을 먼저 만든다
    const shadows = blobShadows(scene);
    // 저화질에서는 반사 그림을 끄고 셰이더가 계산한 하늘빛으로 대신한다
    function apply() {
      const L = LOOKS[now.key]; if (!L) return;
      scene.environment = K.high && now.env ? now.env.texture : null; gunScene.environment = scene.environment;
      hemi.color.copy(lin(L.hemi[0])); hemi.groundColor.copy(lin(L.hemi[1])); hemi.intensity = L.hemi[2] * (K.high ? 1 : 1.9);
      sun.color.copy(lin(L.sun[0])); sun.intensity = L.sun[1];
      gunHemi.color.copy(hemi.color); gunHemi.groundColor.copy(hemi.groundColor); gunHemi.intensity = L.hemi[2] * (K.high ? 0.55 : 1.4);
      gunSun.color.copy(sun.color); gunSun.intensity = 1.8;
      for (const t of now.targets) K.filter(renderer, t.texture, K.high ? 8 : 2); K.filter(renderer, K.noise, K.high ? 4 : 1);
      renderer.toneMappingExposure = L.exposure;
      if (bloom) bloom.grade(L.grade);
    }
    function drop(m) {
      if (m.group) { scene.remove(m.group); const seen = new Set(); m.group.traverse((o) => { if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } if (o.dispose) o.dispose(); }); }
      for (const o of m.lods) for (const g of [...o.g, o.shade]) if (g) g.dispose(); for (const t of m.targets) t.dispose(); if (m.env) m.env.dispose();
    }
    /* 토막 안의 삼각형을 길을 따라 늘어놓고 6m 남짓한 조각으로 나누어, 조각마다 길 왼쪽과 오른쪽을 감싸는 상자를 적어 둔다. 그릴 때는 화면에 걸치는 조각의 범위만 그린다(그리기 호출은 그대로 한 번).
       내가 서 있는 토막은 가장 세밀한데 대개 반 넘게 등 뒤에 있다 */
    function cut(g) {
      const P = g.attributes.position.array, I = g.index.array, n = I.length / 3, z = new Float32Array(n); let lo = 1e9, hi = -1e9;
      for (let k = 0; k < n; k++) { const v = z[k] = (P[I[k * 3] * 3 + 2] + P[I[k * 3 + 1] * 3 + 2] + P[I[k * 3 + 2] * 3 + 2]) / 3; if (v < lo) lo = v; if (v > hi) hi = v; }
      const m = Math.max(1, Math.min(8, Math.round((hi - lo) / 6))), slot = (k) => Math.max(0, Math.min(m - 1, Math.floor((hi - z[k]) / (hi - lo + 1e-6) * m))), list = Array.from({ length: m }, () => ({ at: 0, n: 0, box: [0, 1].map(() => [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]) })), out = new I.constructor(I.length);
      for (let k = 0; k < n; k++) list[slot(k)].n += 3; for (let i = 1; i < m; i++) list[i].at = list[i - 1].at + list[i - 1].n; const to = list.map((q) => q.at);
      for (let k = 0; k < n; k++) { const i = slot(k), b = list[i].box[P[I[k * 3] * 3] + P[I[k * 3 + 1] * 3] + P[I[k * 3 + 2] * 3] < 0 ? 0 : 1]; for (let j = 0; j < 3; j++) { const v = out[to[i]++] = I[k * 3 + j]; for (let a = 0; a < 3; a++) { const w = P[v * 3 + a]; if (w < b[a]) b[a] = w; if (w > b[a + 3]) b[a + 3] = w; } } }
      g.setIndex(new T.BufferAttribute(out, 1)); for (const q of list) q.box = q.box.filter((b) => b[0] <= b[3]); g.userData.cuts = list.filter((q) => q.n); return g;
    }
    // 화면에(shade 이면 그림자가) 걸치는 조각의 범위를 고른다. 하나도 없으면 거짓
    function span(g, shade) {
      const C = g.userData.cuts; let a = -1, b = -1; for (let i = 0; i < C.length; i++) { const q = C[i].box; if (K.sees(q[0], shade) || (q.length > 1 && K.sees(q[1], shade))) { if (a < 0) a = i; b = i; } }
      if (a >= 0) g.setDrawRange(C[a].at, C[b].at + C[b].n - C[a].at); return a >= 0;
    }
    function* making(o, n) { return cut(yield* n ? o.make(n === 1 ? 0.008 : K.STEPS[n]) : o.make(0.11, true)); }
    /* 토막 하나: o = { mat, shadow, mixed 그림자를 드리우지 않는 부품도 섞여 있다, z0, z1, make(허용 오차, 그림자용) 조금씩 만든다 }. 모양은 단계 1~6 을 필요할 때 만들어 둔다 */
    const FAR = 6, reach = (o, z) => Math.max(0, z - o.z0, o.z1 - z), fine = (n) => Math.max(K.high ? 1 : 2, n), form = (o, n) => (o.g[n] = o.g[n] || K.whole(making(o, n)));
    let eye = 4;
    const aim = (o) => fine(K.level(reach(o, eye), o.level, FAR)), wear = (o, n) => { o.level = n; o.mesh.geometry = form(o, n); o.mesh.visible = true; };
    function pickForms(z) { eye = z; for (const o of now.lods) { const n = aim(o); if (n !== o.level && o.g[n]) wear(o, n); } }
    // 아직 없는 모양을 조금 만든다(부를 때마다 짧게). 지금 거리에 맞는 것과 그림자용부터, 다음에 쓸 이웃 단계 순서다. must 이면 지금 당장 필요한 것만. 만들 것이 없으면 false
    let piece = null; // 만들고 있는 모양 { o, kind, it }
    function prepareForm(must) {
      if (piece) {
        const { o, kind, it } = piece; if (!now.lods.includes(o)) { piece = null; return true; } const q = it.next(); if (!q.done) return true; piece = null;
        if (kind ? o.g[kind] : o.shade) q.value.dispose(); else if (kind) o.g[kind] = q.value; else o.shade = q.value; return true;
      }
      let best = null, kind = 0, score = must ? 5 : 1e9;
      for (const o of now.lods) {
        const d = reach(o, eye), n = aim(o); if (K.high && o.shadow && !o.shade && d < 60 && d * 0.01 < score) { score = d * 0.01; best = o; kind = 0; }
        for (let k = K.high ? 1 : 2; k <= FAR; k++) if (!o.g[k]) { const q = Math.abs(k - n) * 10 + d * 0.02; if (q < score) { score = q; best = o; kind = k; } }
      }
      if (best) piece = { o: best, kind, it: making(best, kind) }; return !!best;
    }
    // 짓고 있는 전장 m 에 장식을 붙이는 도구
    function toolbox(m, g) {
      function lod(o) { o.g = []; o.shade = null; o.level = 0; const q = o.mesh = new T.Mesh(K.stub(), o.mat); q.visible = false; q.castShadow = o.shadow; q.receiveShadow = true; q.matrixAutoUpdate = false; if (o.mat.isMeshPhongMaterial) q.renderOrder = 2; m.group.add(q); m.lods.push(o); return q; }
      // 길과 양옆 땅. rise(거리) 만큼 바깥이 솟는다
      function sides(mat, rise, far, seg) {
        const p = [], n = [], idx = [], rows = seg || 32, cols = 10, Z0 = 34, Z1 = -196, X = Array.from({ length: cols + 1 }, (_, i) => 11 + Math.pow(i / cols, 1.7) * (far - 11));
        const at = (s, x, z) => (x <= 16 ? 0 : rise(s, x, z) * Math.min(1, (x - 16) / 5));
        for (const s of [-1, 1]) for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
          const x = X[i], z = Z0 + (Z1 - Z0) * Math.pow(j / rows, 1.35), y = at(s, x, z), e = 0.6, dx = (at(s, x + e, z) - at(s, x - e, z)) / (2 * e) * s, dz = (at(s, x, z + e) - at(s, x, z - e)) / (2 * e), l = Math.hypot(dx, 1, dz);
          p.push(s * x, y, z); n.push(-dx / l, 1 / l, -dz / l);
        }
        for (const k of [0, 1]) for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const o = k * (rows + 1) * (cols + 1), a = o + j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1; if (k) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setIndex(idx);
        const q = new T.Mesh(g, mat); q.receiveShadow = true; q.renderOrder = 3; m.group.add(q); return q; // 넓고 비싼 땅은 다른 물체를 그린 뒤에 그려, 가려진 곳을 칠하지 않는다
      }
      function lane(mat) { const q = new T.Mesh(new T.PlaneGeometry(22.02, 230), mat); q.rotation.x = -Math.PI / 2; q.position.z = -81; q.receiveShadow = true; q.renderOrder = 3; m.group.add(q); return q; }
      // 안개 속으로 사라지는 먼 산등성이: 겹겹이 놓아 깊이를 만든다
      function ridge(dist, base, height, seed, color, mixFog) {
        const p = [], h = [], idx = [], N = 90; let r = seed; const f = (a) => { let v = 0, w = 1; for (let k = 0; k < 5; k++) { v += Math.abs(Math.sin(a * (3 + k * 4.7) + r * (k + 1.3))) * w; w *= 0.5; } return v / 1.94; };
        for (let i = 0; i <= N; i++) { const a = -Math.PI * 0.8 + i / N * Math.PI * 1.6, x = Math.sin(a) * dist, z = -80 - Math.cos(a) * dist, e = Math.min(1, Math.min(i, N - i) / 14), y = (base + f(a) * height + 4) * e * e * (3 - 2 * e) - 4; /* 양 끝은 땅으로 잦아든다. 잘린 벼랑처럼 보이지 않게 */ p.push(x, -4, z, x, y, z); h.push(0, 1); if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('up', new T.Float32BufferAttribute(h, 1)); g.setIndex(idx);
        const q = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { fog: sky.fog, zen: sky.zen, tone: { value: raw(color) }, k: { value: mixFog } }, vertexShader: 'attribute float up; varying float h; void main(){ h = up * smoothstep(0.0, 40.0, position.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 fog; uniform vec3 zen; uniform vec3 tone; uniform float k; varying float h; void main(){ gl_FragColor = vec4(mix(fog, tone, clamp(k * (0.25 + 1.5 * h), 0.0, 1.0)), 1.0); }' }));
        q.renderOrder = 8; m.group.add(q); return q;
      }
      return { T, K, sun: LOOKS[m.key].sunAt, group: m.group, moving: m.moving, lod, sides, lane, ridge, shared, sky, lin, raw, rockMaterial: (o) => rockMaterial(shared, o), planetMaterial: (o) => planetMaterial({}, o), g };
    }
    const SPEC = { field: [{ gloss: 0.42, bump: 1.0, accent: '#38b8ff', tint: '#b8bccc', shine: 34 }, { gloss: 0.05, bump: 1.1, tint: '#a8a0b4', shine: 8, spec: '#50505a' }],
      canyon: [{ gloss: 0.16, bump: 1.2, tint: '#c8bcc4', shine: 18, spec: '#8a7468' }, { gloss: 0.08, bump: 1.2, tint: '#c0b0b0', shine: 12, spec: '#6a5448' }],
      city: [{ gloss: 0.4, bump: 0.8, tint: '#b8bccc', shine: 60, spec: '#8a94b0' }, { gloss: 0.3, bump: 0.9, tint: '#b8b8c4', shine: 40, spec: '#707a94' }], harbor: NORTH.SPEC };
    // 전장 하나를 조금씩 짓는다. yield 할 때마다 화면을 그릴 틈을 주고, 넘기는 값은 진행 정도(0~1)다. 다 지은 전장을 돌려준다
    // run.hurry 가 켜지면 기기가 셰이더를 준비하기를 기다리지 않고 끝까지 간다. 음수를 넘기면 잠시 기다리라는 뜻이다
    function* build(g, run) {
      const key = g.mapKey, L = LOOKS[key], m = { key, env: null, group: new T.Group(), targets: [], themes: L.stages.map((s) => s.map(raw)), moving: [], lods: [] }, size = Math.min(1024, renderer.capabilities.maxTextureSize), pick = { field: ['field', 'regolith'], canyon: ['canyon', 'lavarock'], city: ['city', 'paver'], harbor: ['harbor', 'snow'] }[key];
      let ok = false;
      try {
        const A = bakeSurface(renderer, pick[0], size), B = bakeSurface(renderer, pick[1], size / 2), mask = bake(renderer, 1024, 512, SKYMASK[key], null, null), jobs = [...A, ...B, mask]; mask.rt.texture.wrapT = T.ClampToEdgeWrapping; m.targets.push(...jobs.map((q) => q.rt)); m.mask = mask.rt.texture;
        if (root.NF_LOOK && K.high) m.env = yield* K.heavy(renderer, run, 0.03, () => reflection(renderer, L.env));
        const kit = toolbox(m, g), tex = (q) => q.map((x) => x.rt), mir = key === 'city' ? 'street' : key === 'harbor' ? 'ice' : 'plain', road = groundMaterial(shared, tex(A), pick[0], mir, SPEC[key][0]), side = groundMaterial(shared, tex(B), pick[1], mir, SPEC[key][1]);
        const dome = new T.Mesh(new T.IcosahedronGeometry(800, 0).rotateY(0.3).rotateX(0.2), skyMaterial(sky, key)); dome.renderOrder = 9; m.group.add(dome); // 다른 물체를 다 그린 뒤 남은 자리만 칠한다. 조금 돌려 두어, 정면을 볼 때 꼭짓점이 카메라와 같은 면에 놓여 면이 빠지지 않게 한다
        kit.lane(road); yield 0.05;
        root.NF_SCENERY[key](kit, side); if (POOL[key] && g.map.pools.length) m.group.add(pools(g.map.pools, { time, tM: { value: K.noise }, fog: sky.fog }, key)); yield 0.12;
        // 셰이더는 먼저 한꺼번에 맡겨 두고, 기기가 준비하는 동안 모양을 만든다
        const wait = run.hurry ? [] : [K.compile(renderer, quad.s, quad.cam, jobs.map((q) => { const o = new T.Mesh(quad.m.geometry, q.mat); o.userData.flat = true; return o; })), K.compile(renderer, scene, camera, [m.group], K.high && m.env ? m.env.texture : null)]; let n = 0;
        for (const w of wait) for (let q = w.next(); !q.done && q.value !== 'wait'; q = w.next()) yield 0.12; // 맡기기만 한다
        for (const o of m.lods) { const k = aim(o), it = making(o, k); let q; while (!(q = it.next()).done) yield 0.15 + 0.4 * n / m.lods.length; o.g[k] = q.value; wear(o, k); yield 0.15 + 0.4 * ++n / m.lods.length;
          if (K.high && o.mixed && reach(o, eye) < 60) { const s = making(o, 0); while (!(q = s.next()).done) yield 0.15 + 0.4 * n / m.lods.length; o.shade = q.value; } } // 섞인 토막은 그림자용이 있어야 그림자를 드리운다
        for (const w of wait) while (!run.hurry && !w.next().done) yield -0.55;
        n = 0; for (const q of jobs) yield* paint(renderer, run, q, 0.6 + 0.15 * ++n / jobs.length);
        // 화면에 내보이기 전에 구석에 몇 점씩 그려, 모양과 무늬를 올리고 셰이더를 마무리하는 시간을 나눈다
        if (!run.hurry) { m.group.updateMatrixWorld(true); const all = []; m.group.traverse((o) => { if (o.isMesh || o.isPoints || o.isLine) all.push(o); }); for (const k of K.touch(renderer, scene, camera, target(), all, K.high, run)) yield Math.sign(k) * (0.75 + 0.25 * Math.abs(k)); }
        ok = true; return m;
      } finally { if (!ok) drop(m); }
    }
    function show(m) {
      const old = now, L = LOOKS[m.key]; now = m; scene.add(m.group); drop(old); first = true; sky.mask.value = m.mask; K.sky(L.env.sky, L.env.horizon, L.env.ground); shared.uHorizon.value.copy(lin(L.env.horizon)); shared.uZenith.value.copy(lin(L.env.sky)); K.light(L.sunAt); scene.fog.near = L.fog[0]; scene.fog.far = L.fog[1]; if (K.high) api.reflect(); apply();
    }
    const api = {
      shadows, sky, shared, time, get lods() { return now.lods; }, get key() { return now.key; },
      // 바로 바꾼다. 이미 그 전장이면 그대로 쓴다
      setMap(g) {
        if (job && job.key !== g.mapKey) { job.it.return(); job = null; } if (g.mapKey === now.key) return;
        const run = job || { hurry: true }; run.hurry = true; run.it = run.it || build(g, run); let q; do q = run.it.next(); while (!q.done); job = null; if (q.value) show(q.value);
      },
      // 조금씩 지어서 바꾼다. 다 지을 때까지 yield 로 진행 정도를 알린다. 도중에 setMap 을 부르면 남은 일을 바로 끝낸다. bar: 막대를 보며 기다리는 중(next(켜짐) 으로 도중에 바꿀 수 있다)
      *load(g, bar) {
        if (job) { job.it.return(); job = null; } if (g.mapKey === now.key) return;
        const run = job = { key: g.mapKey, hurry: false, bar: !!bar }; run.it = build(g, run); for (;;) { const q = run.it.next(); if (job !== run) return; if (q.done) { job = null; show(q.value); return; } const v = yield q.value; if (v !== undefined) run.bar = v; }
      },
      setQuality(v) { K.high = v; apply(); pickForms(eye); },
      // 저화질로 지은 전장에는 주변 반사가 없다. 고화질로 바꾸기 전에 만든다
      reflect() { if (now.key && !now.env && root.NF_LOOK) now.env = reflection(renderer, LOOKS[now.key].env); return now.env && now.env.texture; },
      prepare: prepareForm,
      // 그림자를 그리는 동안만 간단한 모양으로 바꾼다
      shadow(on) { for (const o of now.lods) if (o.shadow && o.level) o.mesh.visible = !(on && o.mixed && !o.shade) && span(o.mesh.geometry = (on && o.shade) || o.g[o.level], on); },
      snap() { first = true; }, // 다음 장면에서 하늘과 안개를 서서히 바꾸지 않고 바로 맞춘다
      sunAt: () => LOOKS[now.key].sunAt,
      update(dt, stage, z) {
        if (z != null) pickForms(z); K.look(camera); for (const o of now.lods) if (o.level) o.mesh.visible = span(o.g[o.level], false); // 카메라의 자리는 이미 정해져 있다
        time.value += dt; const t = now.themes[stage % 4], k = first ? 1 : Math.min(1, dt * 0.6); if (!t) return; first = false;
        sky.zen.value.lerp(t[0], k); scene.fog.color.lerp(t[1], k); sky.glow.value.lerp(t[2], k);
        for (const f of now.moving) f(time.value, dt);
      },
    };
    return api;
  }
  root.NF_WORLD = { create, lin, LOOKS };
})(window);
