/* 최전선 전장 「서리 항구」의 풍경: 얼어붙은 부두와 얼음에 갇힌 화물선, 기중기, 오로라, 멀리 꺼진 큰 등대. 모두 코드로 만든 오리지널이다.
   조명·무늬·하늘의 표는 fps-world.js 가, 장식은 fps-scenery.js 의 도구로 만든다. 셰이더 안에는 한글 주석을 넣지 않는다 */
(function (root) {
  'use strict';
  const T = root.THREE, K = root.NF_KIT, TAU = Math.PI * 2, H = Math.PI / 2, { box, slab, turn, tube, gem, blob } = K;
  const { bag, strew, rockGeo, stars, motes, noise, rng, GATES, UP, MOTE } = root.NF_SCENERY_KIT;
  const LAMPS = Array.from({ length: 11 }, (_, i) => 3 - i * 14); // 부두 등불의 앞뒤 자리. 바닥 셰이더의 불빛과 맞춘다

  /* ---------------- 조명과 무늬의 표 ---------------- */
  const LAMP_LIGHT = 'float lz = (fract((10.0 - P.y) / 14.0) - 0.5) * 14.0, lampK = 1.0 / (1.0 + (pow(abs(P.x) - 14.4, 2.0) + lz * lz) * 0.16);';
  const DRIFT = 'float dr = texture2D(tM, vec2(P.x * 0.045 + uTime * 0.095, P.y * 0.15 + uTime * 0.012)).r * texture2D(tM, vec2(P.x * 0.11 + uTime * 0.21, P.y * 0.40)).r; dr = smoothstep(0.27, 0.44, dr);';
  const LOOK = {
    env: { sky: '#143040', horizon: '#6d9ca6', ground: '#26363e', key: '#ffe4bc', rim: '#7fe6cf' },
    hemi: ['#9accd8', '#3a4a52', 0.56], sun: ['#c4dcff', 1.22], sunAt: [-18, 30, 8], exposure: 1.04, fog: [30, 175],
    grade: { contrast: 0.27, sat: 1.05, shade: '#e0f0f4', light: '#fffaf0' },
    stages: [['#05151f', '#24505c', '#2fd6a4'], ['#061526', '#254a62', '#3fc0ee'], ['#06191e', '#2c5852', '#8fe67a'], ['#070f1e', '#2c4256', '#ffbe68']],
  };
  const SURF = {
    // 콘크리트 부두: 큰 판과 이음매, 잔금 위로 다져진 눈이 덮였다. 높이가 0.5 를 넘으면 눈이다
    harbor: `void surf(vec2 p, out float h, out vec3 c, out float r){
      float n = fbm(p, vec2(8.0)), f = fbm(p * 9.0, vec2(72.0)), g2 = fbm(p * 2.0 + 3.0, vec2(16.0)); vec2 q = vec2(mod(p.x, 4.0), mod(p.y + step(4.0, p.x) * 2.0, 4.0)), e = min(q, 4.0 - q); float d = min(e.x, e.y), joint = smoothstep(0.015, 0.06, d);
      vec3 k = cell(p * 0.75 + 0.2 * vec2(vn(p * 2.0, vec2(16.0)), vn(p * 2.0 + 7.0, vec2(16.0))), vec2(6.0)); float crack = smoothstep(0.024, 0.0, k.y - k.x) * step(0.42, vn(p * 0.5 + 3.0, vec2(4.0)));
      float cov = smoothstep(0.49, 0.60, n * 0.62 + g2 * 0.30 + f * 0.12 + (1.0 - joint) * 0.05); vec3 stone = vec3(0.37, 0.43, 0.46) * (0.72 + 0.50 * n) * (0.84 + 0.32 * f) * mix(0.42, 1.0, joint) * (1.0 - crack * 0.5);
      float step_ = smoothstep(0.30, 0.18, cell(p * 1.5, vec2(12.0)).x) * cov; vec3 snow = vec3(0.39, 0.48, 0.55) * (0.86 + 0.24 * f) * (1.0 - step_ * 0.10);
      h = mix(0.26 * joint + f * 0.07 - crack * 0.12, 0.60 + g2 * 0.22 + f * 0.10 - step_ * 0.05, cov); c = mix(stone, snow, cov); r = mix(0.55, 0.92, cov); }`,
    // 바람이 다듬은 눈: 잔물결과 부드러운 둔덕
    snow: `void surf(vec2 p, out float h, out vec3 c, out float r){
      float n = fbm(p * 0.5, vec2(4.0)), f = fbm(p * 10.0, vec2(80.0)), w = vn(p, vec2(8.0)); float rip = sin((p.y + p.x * 0.25 + w * 1.3) * 6.2831853) * 0.5 + 0.5; rip *= smoothstep(0.35, 0.65, vn(p * 0.5 + 5.0, vec2(4.0)));
      h = 0.35 + n * 0.35 + rip * 0.14 + f * 0.08; c = vec3(0.37, 0.46, 0.53) * (0.80 + 0.28 * n) * (0.94 + 0.10 * rip) * (0.93 + 0.12 * f); r = 0.92; }`,
  };
  const MARK = {
    harbor: `{ float ax = abs(P.x), aw = fwidth(P.x) + 0.004; ${LAMP_LIGHT} ${DRIFT} float snow = smoothstep(0.46, 0.60, ht); vec4 m3 = texture2D(tM, P / 7.3 + 0.13);
      float ice = smoothstep(0.47, 0.56, mac2.r * 0.50 + mac.r * 0.38 + m3.r * 0.12) * (1.0 - snow * 0.8);
      float bed = smoothstep(0.30, 0.24, abs(ax - 8.4)), rail = smoothstep(aw, -aw, abs(ax - 8.4) - 0.075); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.045, 0.060, 0.070), bed * (1.0 - snow * 0.7) * 0.75);
      float line = smoothstep(aw, -aw, abs(ax - 10.2) - 0.10) * smoothstep(0.30, 0.50, m3.r) * (1.0 - snow); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.36, 0.08), line * 0.8);
      float vein = smoothstep(0.045, 0.0, abs(m3.r - 0.5)) + 0.7 * smoothstep(0.05, 0.0, abs(texture2D(tM, P / 3.1 + 0.6).r - 0.5)); vec3 icy = mix(vec3(0.010, 0.050, 0.066), vec3(0.030, 0.120, 0.140), m3.g) + vec3(0.20, 0.33, 0.36) * vein * 0.45; diffuseColor.rgb = mix(diffuseColor.rgb, icy, ice);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.38, 0.40), rail * (1.0 - snow * 0.5)); float bank = smoothstep(9.6, 11.0, ax + (mac2.r - 0.5) * 3.0); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.29, 0.36) * (0.70 + 0.5 * ht), bank * 0.9);
      ice *= 1.0 - bank; wet = max(ice, rail * 0.5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.24, 0.34, 0.40), dr * 0.55); wet *= 1.0 - dr * 0.7; gloss = mix(0.10, 1.0, wet); diffuseColor.rgb *= 1.0 + vec3(1.3, 0.5, 0.0) * lampK; glowAdd += diffuseColor.rgb * vec3(1.0, 0.50, 0.16) * lampK * 0.85; }`,
    snow: `{ ${LAMP_LIGHT} ${DRIFT} float sea = smoothstep(-0.55, -1.0, vW.y); vec4 cr = texture2D(tM, P / 31.0), c2 = texture2D(tM, P / 9.0 + 0.3);
      float line = smoothstep(0.030, 0.0, abs(cr.r - 0.5)) + 0.6 * smoothstep(0.03, 0.0, abs(c2.r - 0.5)); vec3 icy = mix(vec3(0.012, 0.062, 0.082), vec3(0.055, 0.150, 0.175), mac.r) + vec3(0.30, 0.42, 0.46) * line * 0.6; float cover = smoothstep(0.46, 0.62, mac2.r * 0.55 + cr.g * 0.20 + mac.r * 0.25); icy = mix(icy, vec3(0.17, 0.25, 0.31), cover);
      diffuseColor.rgb = mix(diffuseColor.rgb, icy, sea); wet = sea * (1.0 - cover) * 0.9; gloss = mix(0.05, 0.9, wet); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.24, 0.34, 0.40), dr * 0.45); diffuseColor.rgb *= 1.0 + vec3(1.5, 0.62, 0.02) * lampK; glowAdd += diffuseColor.rgb * vec3(1.0, 0.52, 0.18) * lampK * 0.75; }`,
  };
  // 젖은 얼음: 오로라의 장막과 양옆 등불이 길게 비친다
  const REFLECT = `vec3 mirror(vec3 R, vec3 W, float rough){ vec3 sky = mix(uHorizon, uZenith, smoothstep(0.02, 0.6, R.y)) * 0.8; float a = atan(R.x, -R.z), band = 0.34 + 0.12 * sin(a * 3.0 + uTime * 0.05); float cur = exp(-pow((R.y - band) / (0.13 + rough * 0.3), 2.0)) * (0.62 + 0.38 * sin(a * 21.0 + sin(a * 7.0) * 2.0 + uTime * 0.3)); sky += mix(vec3(0.06, 0.62, 0.44), vec3(0.08, 0.36, 0.70), smoothstep(0.3, 0.6, R.y)) * cur * 0.75;
        float s = sign(R.x), t = (s * 15.4 - W.x) / (abs(R.x) < 0.001 ? 0.001 * s : R.x); vec3 H = W + R * t; float soft = 0.22 + rough * 2.4 + t * 0.012, f = (fract((10.0 - H.z) / 14.0) - 0.5) * 14.0; float lamp = exp(-pow((H.y - 4.5) / (0.5 + soft * 1.8), 2.0)) * exp(-pow(f / (0.28 + soft * 0.55), 2.0)); return sky + step(0.0, t) * exp(-t * 0.02) * vec3(1.0, 0.56, 0.20) * lamp * 2.6; }`;
  const SKYMASK = 'void main(){ float ray = fbm(vec2(v.x * 90.0, v.y * 2.0), vec2(90.0, 2.0)) * 0.62 + fbm(vec2(v.x * 28.0, v.y * 1.0) + 3.0, vec2(28.0, 1.0)) * 0.45; float fold = fbm(vec2(v.x * 5.0, v.y * 4.0), vec2(5.0, 4.0)); vec2 p = v * vec2(8.0, 6.0); float cl = fbm(p + 0.8 * vec2(fbm(p, vec2(8.0, 6.0)), 0.0), vec2(8.0, 6.0)); gl_FragColor = vec4(smoothstep(0.40, 0.72, cl), clamp(ray, 0.0, 1.0), fold, 1.0); }';
  // 오로라: 접힌 장막 두 겹. 아래 끝은 또렷하고 위로 갈수록 푸르게 사라진다
  const SKYBODY = `float az = atan(d.x, -d.z) * 0.15915494 + 0.5; vec3 au = vec3(0.0); for (int i = 0; i < 2; i++) { float k = float(i), u = az * (1.0 + k) + k * 0.31; vec4 q = texture2D(mask, vec2(u + time * 0.0011 * (1.0 + k), 0.22 + k * 0.4)); vec4 q2 = texture2D(mask, vec2(u * 1.0 - time * 0.0020 * (1.5 - k), 0.55 + 0.2 * k));
          float y = h - (0.13 + k * 0.17 + (q.b - 0.45) * 0.62), low_ = smoothstep(-0.020, 0.016, y), cur = low_ * exp(-max(y, 0.0) * mix(9.0, 3.6, q2.g)) * (0.20 + 1.25 * q2.g * q2.g) * smoothstep(0.30, 0.55, q.b + 0.06); au += cur * (mix(glow, mix(glow, vec3(0.16, 0.42, 1.0), 0.7), smoothstep(0.02, 0.32, y)) + vec3(0.20, 0.24, 0.16) * exp(-abs(y) * 55.0)) * (1.0 - k * 0.38); }
        c += au * 0.95 * smoothstep(0.0, 0.10, h); c = mix(c, fog * 1.15, m.r * 0.40 * smoothstep(0.42, 0.02, h));`;
  const SPEC = [{ gloss: 0.3, bump: 0.8, tint: '#ffffff', shine: 70, spec: '#8aa6b0' }, { gloss: 0.06, bump: 0.9, tint: '#ffffff', shine: 30, spec: '#6a8088' }];
  root.NF_HARBOR_LOOK = { LOOK, SURF, MARK, REFLECT, SKYMASK, SKYBODY, SPEC, hull: (...a) => hull(...a) };

  /* ---------------- 얼음 구멍 ----------------
     보스가 얼음판을 가르면 자리가 바뀌므로, 열리고 닫히는 정도를 하나씩 다룬다 */
  const HOLES = 16, SHARDS = 13;
  // 얼음 조각의 재질: 속에 금이 비친다
  const frost = (m) => { m.onBeforeCompile = (q) => { q.uniforms.tIce = { value: K.noise }; q.vertexShader = 'varying vec3 vI;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vI = position + instanceMatrix[3].xyz;'); q.fragmentShader = 'varying vec3 vI; uniform sampler2D tIce;\n' + q.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n float iq = texture2D(tIce, vI.xy * 0.33 + vI.z * 0.21).r; diffuseColor.rgb = mix(diffuseColor.rgb * (0.55 + 0.9 * iq), vec3(0.62, 0.84, 0.90), 0.55 * smoothstep(0.035, 0.0, abs(iq - 0.5)));'); }; return m; };
  function holes(kit) {
    const N = 34, p = [], e = [], idx = [], disc = new T.InstancedBufferGeometry(); p.push(0, 0, 0); e.push(0);
    for (let i = 0; i < N; i++) { const a = i / N * TAU, r = 1 + 0.06 * Math.sin(a * 5 + 1) + 0.045 * Math.sin(a * 9); p.push(Math.cos(a) * r, 0, Math.sin(a) * r); e.push(1); idx.push(0, 1 + (i + 1) % N, 1 + i); }
    disc.setAttribute('position', new T.Float32BufferAttribute(p, 3)); disc.setAttribute('edge', new T.Float32BufferAttribute(e, 1)); disc.setIndex(idx); const at = new T.InstancedBufferAttribute(new Float32Array(HOLES * 4), 4); at.setUsage(T.DynamicDrawUsage); disc.setAttribute('at', at); disc.instanceCount = 0;
    const water = new T.Mesh(disc, new T.ShaderMaterial({ uniforms: { time: kit.shared.uTime, tM: { value: K.noise }, fog: kit.sky.fog, glow: kit.sky.glow }, vertexShader: 'attribute float edge; attribute vec4 at; varying float e; varying vec2 w; varying float d; varying float o; void main(){ e = edge; o = at.w; vec3 q = vec3(at.x + position.x * at.z * at.w, 0.05, at.y + position.z * at.z * at.w); w = q.xz; vec4 v = viewMatrix * vec4(q, 1.0); d = -v.z; gl_Position = projectionMatrix * v; }',
      fragmentShader: `uniform float time; uniform sampler2D tM; uniform vec3 fog; uniform vec3 glow; varying float e; varying vec2 w; varying float d; varying float o; void main(){ vec2 p = w * 0.5; float a = texture2D(tM, p * 0.45 + vec2(time * 0.012, time * 0.006)).r, b = texture2D(tM, p * 1.1 - vec2(time * 0.020, 0.0)).r; vec3 c = mix(vec3(0.002, 0.012, 0.022), vec3(0.008, 0.055, 0.075), a); c += glow * smoothstep(0.52, 0.72, a * 0.6 + b * 0.5) * 0.16;
        float slush = smoothstep(0.62, 0.74, b * 0.62 + a * 0.20 + e * 0.26); c = mix(c, vec3(0.26, 0.40, 0.46), slush * 0.85); c = mix(c, vec3(0.62, 0.86, 0.92), smoothstep(0.90, 0.975, e) * 0.9); gl_FragColor = vec4(mix(c, fog, smoothstep(40.0, 190.0, d) * 0.7), 1.0); }` }));
    water.frustumCulled = false; water.renderOrder = 2.5; kit.group.add(water);
    // 가장자리로 밀려 올라간 얼음 조각
    const chip = new T.BufferGeometry(), V = [[-0.5, -0.3, 0.16], [0.5, -0.3, 0.2], [0.34, 0.62, 0.02], [-0.22, 0.5, 0.06], [-0.46, -0.3, -0.2], [0.42, -0.3, -0.16], [0.3, 0.5, -0.14], [-0.3, 0.42, -0.12]], F = [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7]], cp = []; for (const f of F) for (const k of [0, 1, 2, 0, 2, 3]) cp.push(...V[f[k]]); chip.setAttribute('position', new T.Float32BufferAttribute(cp, 3)); chip.computeVertexNormals();
    const cc = [], deep = kit.lin('#1c5262'), pale = kit.lin('#b4dbe4'); for (let i = 0; i < cp.length; i += 3) { const t = Math.pow(Math.min(1, (cp[i + 1] + 0.301) / 0.9), 1.4), v = deep.clone().lerp(pale, t); cc.push(v.r, v.g, v.b); } chip.setAttribute('color', new T.Float32BufferAttribute(cc, 3)); // 물에 잠긴 쪽은 깊은 청록, 끝은 서리
    const shards = new T.InstancedMesh(chip, frost(new T.MeshPhongMaterial({ vertexColors: true, emissive: kit.lin('#0d2c36'), specular: kit.lin('#9fd0da'), shininess: 70, flatShading: true })), HOLES * SHARDS); shards.frustumCulled = false; shards.count = 0; shards.receiveShadow = true; kit.group.add(shards);
    const list = [], O = new T.Object3D(); let dirty = true;
    const put = (q, now) => { const old = list.find((h) => Math.abs(h.x - q.x) < 0.01 && Math.abs(h.z - q.z) < 0.01); if (old) { old.to = 1; if (now) old.k = 1; } else if (list.length < HOLES) list.push({ x: q.x, z: q.z, r: q.r, k: now ? 1 : 0, to: 1 }); dirty = true; };
    const draw = () => {
      let n = 0; list.forEach((h, i) => {
        at.setXYZW(i, h.x, h.z, h.r, Math.max(0.001, h.k)); for (let j = 0; j < SHARDS; j++) { const s = Math.sin(h.x * 7 + h.z * 3 + j * 12.9) * 0.5 + 0.5, a = (j + s * 0.6) / SHARDS * TAU, R = h.r * h.k * 1.03 + 0.05, b = (0.34 + s * 0.6) * Math.min(1, h.k * 1.4), flat = j % 3 === 1; O.position.set(h.x + Math.cos(a) * R, 0.06, h.z + Math.sin(a) * R); O.rotation.set(flat ? -1.38 + s * 0.2 : -0.9 + s * 0.75, H - a + (s - 0.5) * 0.7, (s - 0.5) * 0.9, 'YXZ'); O.scale.set(b * (flat ? 1.9 : 1.2), b * (flat ? 1.1 : 0.85), b * 1.3); O.updateMatrix(); shards.setMatrixAt(n++, O.matrix); }
      }); disc.instanceCount = list.length; at.needsUpdate = true; shards.count = n; shards.instanceMatrix.needsUpdate = true;
    };
    kit.moving.push((t, dt) => { for (let i = list.length - 1; i >= 0; i--) { const h = list[i]; if (h.k === h.to) continue; h.k = h.to ? Math.min(1, h.k + (dt || 0) * 2.6) : Math.max(0, h.k - (dt || 0) * 1.4); if (!h.k) list.splice(i, 1); dirty = true; } if (dirty) { dirty = false; draw(); } });
    for (const q of kit.g.map.pools) put(q, true);
    let seen = kit.g.map.pools; return { set(pools, now) { if (pools === seen && !now) return; seen = pools; for (const h of list) if (!pools.some((q) => Math.abs(q.x - h.x) < 0.01 && Math.abs(q.z - h.z) < 0.01)) { h.to = 0; if (now) h.k = 0; } for (const q of pools) put(q, now); if (now) { for (let i = list.length - 1; i >= 0; i--) if (!list[i].to) list.splice(i, 1); dirty = true; } } };
  }

  /* ---------------- 멀리 선 큰 등대 ---------------- */
  // lamp 0 꺼짐, 1 켜짐. 켜지면 빛줄기 둘이 천천히 돈다
  function lighthouse(kit) {
    const X = -20, Z = -232, group = new T.Group(); group.position.set(X, 0, Z);
    const prof = [[0, 0], [15, 0], [13.5, 5], [11, 9], [8.2, 11], [7.4, 11.2], [6.9, 13], [5.9, 30], [5.0, 48], [4.8, 50], [6.8, 51.2], [6.9, 52.4], [5.0, 52.6], [3.9, 52.8], [3.7, 60], [4.7, 60.4], [4.5, 61.2], [3.2, 64], [1.2, 66], [0.5, 66.6], [0.3, 70], [0, 70.2]].map(([r, y]) => new T.Vector2(r, y));
    const u = { fog: kit.sky.fog, glow: kit.sky.glow, lamp: { value: 0 }, time: kit.shared.uTime, tM: { value: K.noise } }, geo = new T.LatheGeometry(prof, 18);
    const body = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: u, side: T.DoubleSide, vertexShader: 'varying vec3 n; varying vec3 q; void main(){ n = normalize(normal); q = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 fog; uniform vec3 glow; uniform float lamp; uniform sampler2D tM; varying vec3 n; varying vec3 q; void main(){ vec3 N = normalize(n); float a = atan(N.x, N.z); float k = texture2D(tM, vec2(a * 0.5, q.y * 0.045)).r, rock = smoothstep(11.4, 10.4, q.y + (k - 0.5) * 3.0); float band = smoothstep(0.0, 0.15, sin(q.y * 0.42 - 0.6)) * step(12.0, q.y) * step(q.y, 48.0); vec3 c = mix(vec3(0.50, 0.60, 0.63), vec3(0.16, 0.27, 0.32), band); c = mix(c, mix(vec3(0.10, 0.15, 0.18), vec3(0.62, 0.74, 0.78), smoothstep(0.42, 0.62, k + N.y * 0.25)), rock); c *= 0.75 + 0.5 * k;
        float roof = step(60.2, q.y); c = mix(c, vec3(0.12, 0.17, 0.19), roof); c = mix(c, vec3(0.62, 0.74, 0.78), smoothstep(0.35, 0.8, N.y) * 0.8); float l = 0.42 + 0.58 * max(0.0, dot(N, normalize(vec3(-0.6, 0.5, 0.62)))); c *= l; c += glow * 0.16 * pow(1.0 - abs(N.z), 2.0);
        float glass = step(52.9, q.y) * step(q.y, 59.9); float bar = smoothstep(0.06, 0.12, abs(fract(a * 1.9099) - 0.5)); vec3 dead = vec3(0.035, 0.075, 0.090) + glow * 0.05; c = mix(c, mix(dead, vec3(2.4, 1.7, 0.85), lamp) * bar + vec3(0.02), glass); float win = step(0.90, cos(a * 1.0 - 0.35)) * step(0.80, sin(q.y * 0.55)) * step(14.0, q.y) * step(q.y, 47.0); c = mix(c, mix(vec3(0.03, 0.05, 0.06), vec3(1.6, 1.0, 0.45), lamp), win);
        c += vec3(1.0, 0.66, 0.30) * lamp * (0.40 * smoothstep(30.0, 52.0, q.y) + 0.12); gl_FragColor = vec4(mix(c, fog, 0.40 + 0.35 * smoothstep(16.0, 0.0, q.y)), 1.0); }` }));
    body.renderOrder = 7; group.add(body); const R = 210, bg = new T.BufferGeometry(), bp = [], be = []; // 빛줄기: 옆에서 본 부채꼴 두 장을 엇갈려 둔다
    for (const s of [0, Math.PI]) for (const tilt of [0, H]) { const c = Math.cos(s), n = Math.sin(s), w = 15, A = [[0, 0.8], [0, -0.8], [R, -w], [0, 0.8], [R, -w], [R, w]]; for (const [d, h] of A) { const y = tilt ? 0 : h, z = tilt ? h : 0; bp.push(c * d - n * z, y, n * d + c * z); be.push(d / R, h / (0.8 + (w - 0.8) * d / R)); } }
    bg.setAttribute('position', new T.Float32BufferAttribute(bp, 3)); bg.setAttribute('e', new T.Float32BufferAttribute(be, 2));
    const beam = new T.Mesh(bg, new T.ShaderMaterial({ uniforms: u, side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'attribute vec2 e; varying vec2 v; void main(){ v = e; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float lamp; varying vec2 v; void main(){ float k = (1.0 - v.y * v.y) * pow(1.0 - v.x, 1.4) * lamp; gl_FragColor = vec4(vec3(1.0, 0.78, 0.46) * k * 0.42, 1.0); }' }));
    beam.position.y = 56.5; beam.renderOrder = 7.5; beam.frustumCulled = false; group.add(beam);
    const halo = new T.Mesh(new T.PlaneGeometry(74, 74), new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'varying vec2 q; void main(){ q = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float lamp; varying vec2 q; void main(){ float d = length(q) * 2.0; float k = pow(max(0.0, 1.0 - d), 2.6) + 0.8 * smoothstep(0.10, 0.0, d); gl_FragColor = vec4(vec3(1.0, 0.72, 0.36) * k * lamp * 0.95, 1.0); }' })); halo.position.set(0, 56.5, 4); halo.renderOrder = 7.6; group.add(halo);
    kit.group.add(group); let to = 0, turn = 0.5; const show = () => { beam.visible = halo.visible = u.lamp.value > 0.005; }; show();
    kit.moving.push((t, dt) => { const v = u.lamp.value; if (v !== to) { u.lamp.value = Math.abs(to - v) < 0.004 ? to : v + (to - v) * Math.min(1, (dt || 0) * 1.8); show(); } turn += (dt || 0) * (0.3 + 0.5 * u.lamp.value * u.lamp.value); beam.rotation.y = turn; });
    return { lamp(v) { to = v; } };
  }

  // 배의 몸: 길이 방향 단면을 이은 곡면. lo~hi 는 물선에서의 높이 비율
  function hull(L, B, deck, keel, lo, hi) {
    const g = { p: [], n: [], e: [], t: [], i: [] }, U = 14, V = Math.max(1, Math.round((hi - lo) * 5)), half = (u) => B * Math.pow(Math.min(1, Math.sin(Math.min(1, u * 1.25 + 0.02) * H)), 0.62) * (u > 0.8 ? 1 - Math.pow((u - 0.8) / 0.2, 2) * 0.22 : 1), top = (u) => deck * (1 + 0.42 * Math.pow(Math.max(0, 1 - u * 2.6), 2) + 0.10 * Math.pow(Math.max(0, u - 0.7) / 0.3, 2));
    const at = (s, u, v) => { const k = lo + (hi - lo) * v, y = keel + (top(u) - keel) * k, w = half(u) * Math.pow(k, 0.42); return [s * w, y, L * (0.5 - u) + (1 - k) * -1.6 * (u < 0.5 ? 1 - u * 2 : 0)]; };
    for (const s of [-1, 1]) for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => at(s, a / U, b / V)), nr = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => { const o = at(s, a / U, b / V), p = at(s, a < U ? a / U + 0.02 : 0.98, b / V), r = at(s, a / U, Math.min(1, b / V + 0.02) === b / V ? b / V - 0.02 : b / V + 0.02), x = [p[0] - o[0], p[1] - o[1], p[2] - o[2]], y = [r[0] - o[0], r[1] - o[1], r[2] - o[2]]; let n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; const l = Math.hypot(...n) || 1; n = n.map((v) => v / l); return n[0] * s < 0 ? n.map((v) => -v) : n; });
      const b = g.p.length / 3; q.forEach((v, k) => { g.p.push(...v); g.n.push(...nr[k]); g.e.push(0); g.t.push((k > 1 ? j + 1 : j) / V); }); if (s > 0) g.i.push(b, b + 1, b + 2, b, b + 2, b + 3); else g.i.push(b, b + 2, b + 1, b, b + 3, b + 2); }
    // 뱃고물: 뒤에서 보면 속이 들여다보이지 않게 막는다
    for (let j = 0; j < V; j++) { const b = g.p.length / 3; for (const [s, k] of [[1, j], [-1, j], [-1, j + 1], [1, j + 1]]) { g.p.push(...at(s, 1, k / V)); g.n.push(0, 0.12, -0.99); g.e.push(0); g.t.push(k / V); } g.i.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    return g;
  }

  /* ---------------- 부두 ---------------- */
  const SNOW = { c: '#7c95a3', m: 0, r: 0.92, w: 0, shade: 0.25 }, ICE = { c: '#8cc6d6', c2: '#d8f2f8', m: 0.05, r: 0.12, g: 0.06, w: 0 };
  const M = { red: { c: '#b8442f', m: 0.35, r: 0.55, w: 0.6, shade: 0.3 }, steel: { c: '#5f7078', m: 0.7, r: 0.45, w: 0.5 }, dark: { c: '#1d272c', m: 0.6, r: 0.55, w: 0.4 }, wood: { c: '#4c3f36', m: 0, r: 0.85, w: 0.35, shade: 0.3 }, stone: { c: '#66757b', m: 0, r: 0.85, w: 0.3, shade: 0.4 }, warm: { c: '#ffb860', g: 1.9, w: 0 }, win: { c: '#ffbe72', g: 1.1, w: 0 }, hull: { c: '#1d3a48', m: 0.35, r: 0.5, w: 0.35 }, keel: { c: '#6a2c26', m: 0.2, r: 0.7, w: 0.3 }, white: { c: '#87969c', m: 0.15, r: 0.6, w: 0.45, shade: 0.35 } };
  const BOXES = ['#a8443a', '#34688a', '#bf9440', '#4a8272', '#7f8f96'];
  const icicles = (A, x0, x1, y, z, n, r, size) => { for (let i = 0; i < n; i++) { const k = 0.35 + r() * r() * 1.1; A(spike(0.06 * size, k * size), ICE, [x0 + (x1 - x0) * (i + r() * 0.8) / n, y, z], [-H, 0, r() * 3], 0, 0.1); } };
  const spike = (w, h) => turn([[w, 0.01], [0, -h]], 4), cap = (w, h, d) => slab([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, 0], [w / 2 - h * 0.6, h / 2], [h * 0.6 - w / 2, h / 2], [-w / 2, 0]], d, 0), LIE = [0, H, 0]; // 고드름, 길게 쌓인 눈

  function harbor(kit, side) {
    const r = rng(61), g = kit.g;
    // 왼쪽은 짐 부리는 마당, 오른쪽은 얼어붙은 바다
    kit.sides(side, (s, x, z) => (s > 0 ? -2.1 + noise(x * 0.2, z * 0.16) * 0.5 : noise(x * 0.16, z * 0.12 + 3) * 1.1 - 0.35), 74, 26);
    const A = bag(kit, true, null, 24), B = A.still;
    // 문형 기중기: 길을 가로지르는 들보와 매달린 갈고리
    GATES.forEach((z, q) => {
      for (const s of [-1, 1]) {
        for (const d of [-1.9, 1.9]) { A(box(0.62, 13.4, 0.62, 0.08), M.red, [s * 16.9, 6.7, z + d * 0.86], [d * 0.035, 0, 0]); A(box(1.15, 0.7, 1.5, 0.06), M.dark, [s * 16.9, 0.35, z + d]); }
        for (const y of [3.4, 8.2]) A(box(0.34, 0.34, 3.4, 0), M.red, [s * 16.9, y, z]); A(box(0.2, 5.4, 0.2, 0), M.steel, [s * 16.9, 5.8, z], [0.62, 0, 0], 0, 0.14); A(box(1.3, 0.24, 1.4, 0.1), SNOW, [s * 16.9, 0.74, z + 1.9], 0, 0, 0.14);
      }
      A(box(36.4, 1.25, 0.5, 0.08), M.red, [0, 13.7, z - 0.95]); A(box(36.4, 1.25, 0.5, 0.08), M.red, [0, 13.7, z + 0.95]); A(box(36.6, 0.26, 2.7, 0.12), SNOW, [0, 14.42, z]); for (let i = -5; i <= 5; i++) A(box(0.2, 0.16, 1.5, 0), M.steel, [i * 3.3, 13.5, z], 0, 0, 0.1);
      const x = [-6, 5.4, -3, 7][q], drop = [3.4, 5, 2.6, 4.2][q]; A(box(3.4, 1.5, 2.7, 0.14), M.dark, [x, 13.0, z]); A(box(2.2, 0.8, 0.06, 0), M.win, [x, 12.9, z + 1.36]); for (const c of [-0.5, 0.5]) A(box(0.05, drop, 0.05, 0), M.steel, [x + c, 12.3 - drop / 2, z]); A(box(1.6, 0.7, 0.8, 0.12), M.red, [x, 12 - drop, z]); A(tube([[0, 0, 0], [0, -0.5, 0], [0.32, -0.85, 0], [0, -1.15, 0], [-0.3, -0.85, 0]], [0.12, 0.12, 0.12, 0.1, 0.05], 6, 8), M.steel, [x, 11.7 - drop, z]);
      icicles(B, -15.5, 15.5, 13.1, z + 0.98, 20, r, 1.4); for (const c of [-12, -4, 4, 12]) { A(box(0.7, 0.16, 0.4, 0), M.warm, [c, 13.02, z + 1.2]); }
      A(box(1.7, 1.7, 0.12, 0.05), M.white, [s4(q), 13.75, z + 1.28]); for (let k = 0; k <= q; k++) A(box(0.16, 0.95, 0.04, 0), M.red, [s4(q) + (k - q / 2) * 0.32, 13.75, z + 1.36]);
    });
    // 부두 가장자리: 나무 방충재, 눈, 배 묶는 기둥, 등불
    for (const s of [-1, 1]) {
      for (let z = 14, i = 0; z > -146; z -= 7, i++) {
        A(box(0.62, 0.62, 6.5, 0), M.stone, [s * 15.7, 0.3, z]); B(cap(0.8, 0.22, 6.3), SNOW, [s * 15.74, 0.66, z], LIE); if (i % 2) B(blob(0.62, 0.30, 1.8 + r(), 7, 4), SNOW, [s * (15.1 - r() * 0.2), 0.05, z + (r() - 0.5) * 4], 0, 0, 0.12);
        if (i % 2) { A(turn([[0, 1.16], [0.36, 1.12, 1], [0.38, 0.94], [0.2, 0.84], [0.24, 0.2], [0.42, 0]], 7), M.dark, [s * 16.7, 0.55, z + 1.6], UP); B(blob(0.34, 0.14, 0.34, 6, 3), SNOW, [s * 16.7, 1.72, z + 1.6], 0, 0, 0.07); }
      }
      for (const z of LAMPS) {
        B(tube([[0, 0, 0], [0, 3.2, 0], [0, 5.0, 0], [-s * 0.5, 5.7, 0], [-s * 1.35, 5.6, 0]], [0.15, 0.11, 0.09, 0.08, 0.06], 5, 5), M.dark, [s * 16.1, 0.4, z]); B(turn([[0.26, 0.5, 1], [0.34, 0.2], [0.26, 0]], 8), M.dark, [s * 16.1, 0.5, z], UP);
        const at = [s * 14.75, 5.35, z]; B(turn([[0.02, 0.72], [0.16, 0.6], [0.42, 0.42, 1], [0.44, 0.36]], 6), M.dark, at, UP); B(turn([[0.30, 0.36], [0.34, 0.0], [0.22, -0.36]], 6), M.warm, at, UP); B(turn([[0.24, -0.36, 1], [0.24, -0.46]], 6), M.dark, at, UP); B(blob(0.36, 0.13, 0.36, 6, 3), SNOW, [at[0], at[1] + 0.62, z], 0, 0, 0.07); icicles(B, at[0] - 0.35, at[0] + 0.35, at[1] + 0.36, z, 4, r, 0.5);
      }
    }
    // 뭍으로 끌어 올린 부표(막는 것): 줄무늬 몸통과 등불 우리, 눈 모자와 고드름
    for (const { x, z, r: k } of g.map.rocks) {
      const lean = Math.sin(x * 9) * 0.1, n = Math.cos(z * 5) * 0.09, rot = [-H + n, lean, 0]; A(turn([[0, 1.46], [k * 0.62, 1.42, 1], [k * 0.98, 1.1], [k * 1.0, 0.36], [k * 0.7, -0.1]], 14), M.red, [x, 0, z], rot); A(turn([[k * 1.015, 0.92], [k * 1.03, 0.6]], 14), M.white, [x, 0, z], rot); A(turn([[k * 1.06, 0.42, 1], [k * 1.06, 0.3]], 14), M.dark, [x, 0, z], rot);
      for (let i = 0; i < 4; i++) { const a = i * H + 0.5; A(tube([[Math.cos(a) * k * 0.6, 1.36, Math.sin(a) * k * 0.6], [Math.cos(a) * 0.3, 2.85, Math.sin(a) * 0.3]], [0.07, 0.05], 4, 1), M.dark, [x, 0, z]); } A(turn([[0, 3.62], [0.22, 3.5], [0.36, 3.34, 1], [0.36, 3.22], [0.3, 2.8]], 8), M.dark, [x, 0, z], UP); A(turn([[0.31, 3.22], [0.31, 2.9]], 8), M.warm, [x, 0, z], UP); B(blob(0.36, 0.16, 0.36, 7, 3), SNOW, [x, 3.5, z], 0, 0, 0.07);
      B(blob(k * 0.86, 0.2, k * 0.8, 9, 4), SNOW, [x - 0.1, 1.42, z]); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + r() * 0.5; B(spike(0.07, 0.3 + r() * 0.5), ICE, [x + Math.cos(a) * k * 1.0, 1.02, z + Math.sin(a) * k * 1.0], UP, 0, 0.1); if (i % 2) B(blob(0.5 + r() * 0.3, 0.26, 0.42, 6, 3), SNOW, [x + Math.cos(a) * k * 1.05, 0.04, z + Math.sin(a) * k * 1.05]); }
    }
    // 왼쪽 마당: 눈 덮인 짐 상자 무더기와 창고
    const crate = (x, y, z, yaw, c) => { const m = { c: BOXES[c % 5], m: 0.3, r: 0.6, w: 0.55, shade: 0.35 }, C = Math.cos(yaw), S = Math.sin(yaw), P = (a, b, d) => [x + C * a + S * d, y + b, z - S * a + C * d]; B(box(2.44, 2.55, 6.1, 0), m, P(0, 1.3, 0), [0, yaw, 0]); for (const d of [-2.95, 2.95]) B(box(2.54, 2.65, 0.2, 0), m, P(0, 1.3, d), [0, yaw, 0]); for (let i = -5; i <= 5; i++) B(box(2.6, 2.3, 0.3, 0.07), m, P(0, 1.3, i * 0.5), [0, yaw, 0], 0, 0.07);
      for (const a of [-1.16, 1.16]) for (const b of [0.1, 2.52]) B(box(0.3, 0.22, 0.3, 0), M.dark, P(a, b, 2.96), [0, yaw, 0], 0, 0.07); for (const a of [-0.86, -0.36, 0.36, 0.86]) B(box(0.07, 2.36, 0.07, 0), M.steel, P(a, 1.3, 3.09), [0, yaw, 0], 0, 0.05); B(box(0.05, 2.4, 0.03, 0), M.dark, P(0, 1.3, 3.06), [0, yaw, 0], 0, 0.05); for (const a of [-0.6, 0.6]) B(box(0.44, 0.07, 0.1, 0), M.steel, P(a, 1.05, 3.12), [0, yaw, 0], 0, 0.03); }; // 문짝의 빗장, 모서리 쇠
    for (let z = 9, i = 0; z > -140; z -= 7.6, i++) { const n = 1 + Math.floor(r() * 2.7), x = -20.6 - r() * 1.4; let y = -0.1; for (let k = 0; k < n; k++) { crate(x + (r() - 0.5) * 0.3, y, z, (r() - 0.5) * 0.07, Math.floor(r() * 5)); y += 2.6; } B(cap(2.5, 0.36, 6.1), SNOW, [x, y + 0.12, z], LIE); if (r() < 0.6) { crate(x - 3.4, -0.1, z + 1, 0.02, Math.floor(r() * 5)); B(cap(2.5, 0.36, 6.1), SNOW, [x - 3.4, 2.64, z + 1], LIE); } }
    for (const [z, L] of [[-14, 26], [-52, 32], [-96, 28]]) {
      const x = -36; B(box(11, 6.4, L, 0.1), M.stone, [x, 3, z]); B(slab([[-6.2, 0], [0, 3.6], [6.2, 0], [6.2, 0.5], [0, 4.2], [-6.2, 0.5]], L + 1.4, 0.05), SNOW, [x, 6.1, z], [0, H, 0]); B(slab([[-5.6, 0], [0, 3.3], [5.6, 0]], L, 0.02), M.wood, [x, 6.1, z], [0, H, 0]);
      for (let d = -L / 2 + 2.4; d < L / 2 - 1; d += 3.4) if (r() < 0.62) B(box(0.1, 1.3, 1.7, 0), M.win, [x + 5.54, 4.2, z + d]); B(box(0.16, 3.6, 4, 0.05), M.dark, [x + 5.55, 1.8, z]); icicles(B, x + 5.9, x + 5.9, 6.1, z, 1, r, 1);
    }
    // 얼음에 갇힌 화물선: 조금 기울었다
    ship(B, r, 35, -2.1, -50, 1, 0.075); ship(B, r, 27.5, -2.1, 2, 0.34, -0.12); ship(B, r, 26, -2.1, -112, 0.4, 0.1);
    A.done();
    // 배 둘레와 물가로 밀려 올라간 얼음 조각들
    const ice = kit.rockMaterial({ scale: 0.3, bump: 0.12, flat: true }), tone = (c, k) => c.setRGB(0.42 * k, 0.60 * k, 0.68 * k);
    strew(kit, [rockGeo(7, 1, 0.55), rockGeo(7, 0, 0.55)], ice, 84, false, (d, i, c) => { const s = i % 3 ? 1 : -1, near = i % 3 === 1, k = 0.5 + r() * r() * 2.6, z = 16 - r() * 176; tone(c, 0.8 + r() * 0.5); if (s > 0) { const edge = near ? 35 + (r() < 0.5 ? -7 - r() * 2 : 7 + r() * 2) : 19 + r() * 40; d.position.set(edge, -2.2 + k * 0.15, near ? -26 - r() * 50 : z); } else d.position.set(-26 - r() * 26, -0.4, z); d.scale.set(k * (0.5 + r()), k * (0.35 + r() * 0.9), k * (0.7 + r() * 0.6)); d.rotation.set(r() * 0.8 - 0.4, r() * 6, r() * 1.2 - 0.6); });
    kit.ridge(170, 14, 36, 3.3, '#8fb4be', 0.62); kit.ridge(118, -2, 16, 6.1, '#16303a', 0.8);
    stars(kit, 620, 5, 0.75); MOTE.snow = MOTE.snow || { n: 420, box: [40, 13, 40], size: 0.05, color: '#bcd8e2', move: 'q.y -= time * (1.0 + a.y * 1.3); q.x += time * (1.5 + a.x * 1.4) + sin(time * 0.8 + a.y * 9.0) * 0.5;', a: 'k = 0.75;' }; motes(kit, 'snow');
    const pit = holes(kit), light = lighthouse(kit); root.NF_HARBOR_SCENE = { group: kit.group, holes: pit, lamp: light.lamp };
  }
  const s4 = (q) => [9, -9.5, 10, -8][q];
  // 화물선 하나. k 크기, tilt 기운 정도. 뱃머리는 이쪽(+Z)을 본다
  function ship(B, r, X, Y, Z, k, tilt) {
    const c = Math.cos(tilt), s = Math.sin(tilt), P = (x, y, z) => [X + (x * c - y * s) * k, Y + (x * s + y * c) * k, Z + z * k], R = [0, 0, tilt], put = (geo, m, x, y, z, lim) => B(geo, m, P(x, y, z), R, k, lim), L = 50, big = k > 0.8;
    put(hull(L, 5.6, 6.6, -2.2, 0.02, 0.36), M.keel, 0, 0, 0); put(hull(L, 5.6, 6.6, -2.2, 0.36, 0.93), M.hull, 0, 0, 0); put(hull(L + 0.1, 5.72, 6.6, -2.2, 0.93, 1), M.white, 0, 0, 0);
    put(slab([[-24, 5.9], [-24, 6.2], [14, 6.2], [22, 7.6], [22, 7.3], [14, 5.9]], 9.6, 0.05), SNOW, 0, 0, 0);
    // 선교와 굴뚝
    put(box(8.6, 3, 9, 0.15), M.white, 0, 7.8, -16); put(box(7.6, 2.6, 7, 0.15), M.white, 0, 10.6, -16.4); put(box(8.8, 2.2, 4.6, 0.15), M.white, 0, 13, -14.8); put(box(9.4, 0.3, 5.2, 0.12), SNOW, 0, 14.25, -14.8); put(box(8.9, 0.26, 9.2, 0.1), SNOW, 0, 9.4, -16);
    put(box(8.86, 0.8, 3.6, 0), { c: '#16303c', m: 0.4, r: 0.15, w: 0, g: 0.05 }, 0, 13.2, -14.3); for (const y of [7.9, 10.6]) for (let q = 0; q < 5; q++) if (r() < 0.55) put(box(8.72 - (y > 9 ? 1 : 0), 0.55, 0.6, 0), M.win, 0, y, -13 - q * 1.5, 0.3); put(box(2.4, 0.6, 0.1, 0), M.win, -2.6, 13.2, -12.44);
    put(turn([[1.1, 4.4, 1], [1.15, 4.1], [1.4, 0]], 12), M.red, 0, 0, 0, 0); B(turn([[1.15, 4.6, 1], [1.2, 4.1], [1.5, 0]], 12), M.red, P(0, 12, -19), [-H, tilt, 0], k); B(turn([[1.26, 3.5], [1.3, 2.7]], 12), M.white, P(0, 12, -19), [-H, tilt, 0], k); put(blob(1.2, 0.35, 1.2, 9, 5), SNOW, 0, 16.6, -19);
    // 짐칸 덮개, 짐, 돛대와 팔
    for (const z of [-6, 2, 10]) { put(box(7.4, 1, 6.4, 0.15), M.steel, 0, 6.7, z); put(box(7.2, 0.4, 6.2, 0.16), SNOW, 0, 7.36, z); } if (big) { put(box(2.44, 2.6, 6, 0.05), { c: BOXES[0], m: 0.3, r: 0.6, w: 0.5 }, -1.6, 8.6, 2); put(box(2.44, 2.6, 6, 0.05), { c: BOXES[2], m: 0.3, r: 0.6, w: 0.5 }, 1.2, 8.6, 2); put(box(2.5, 0.3, 6, 0.12), SNOW, -1.6, 9.98, 2); }
    for (const z of [6, -2]) { put(tube([[0, 6, 0], [0, 17, 0]], [0.32, 0.2], 7, 1), M.steel, 0, 0, z); put(tube([[0, 9, 0], [z > 0 ? 4 : -4.4, 15.4, z > 0 ? 5 : -2]], [0.16, 0.1], 5, 1), M.red, 0, 0, z); put(gem(0.16, 0.2, 0.2, 5), M.warm, 0, 17.3, z); }
    for (const q of [-1, 1]) { for (let i = 0; i < 18; i++) { const z = -23 + i * 2.35, t = 0.4 + r() * r() * 2.2; put(gem(0.10, 0.04, t, 4), ICE, q * (5.65 - (z > 10 ? Math.pow((z - 10) / 13, 2) * 2.6 : 0)), 6.2, z, 0.3); } }
    put(tube([[0, 0, 0], [0.4, -4.6, 2.2], [0.8, -8.2, 5.2]], [0.13, 0.13, 0.13], 5, 6), M.dark, 1.4, 7.4, 21.5);
  }
  root.NF_SCENERY.harbor = harbor;
})(window);
