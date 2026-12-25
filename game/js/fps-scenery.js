/* 최전선 전장 장식: 소행성 활주로 기지, 용암 협곡, 비 내리는 네온 거리. 모두 코드로 만든 오리지널 풍경이며 실제 건물·상표는 쓰지 않는다.
   움직이지 않는 것은 한 덩어리로 합쳐 그리기 호출을 줄인다. 셰이더 안에는 한글 주석을 넣지 않는다 */
(function (root) {
  'use strict';
  const T = root.THREE, K = root.NF_KIT, TAU = Math.PI * 2, H = Math.PI / 2;
  const { box, rib, slab, turn, tube, gem, blob } = K;
  const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const GATES = [-21, -51, -85, -117];
  const UP = [-H, 0, 0]; // turn 으로 만든 통을 세운다 (단면은 위에서 아래로 적는다)
  // 부드러운 잡음(지형용): 정수 격자 값을 이어 붙인다
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };

  /* ---------------- 공용 조각 ---------------- */
  /* 길이 방향으로 토막 내어 합친다: 토막마다 그리기 한 번이고, 지나온 토막은 그리지 않는다. 먼 토막은 화면에서 한 점 안쪽으로만 달라지는 간단한 모양으로 바뀐다(NF_WORLD 가 고른다).
     길 위를 돌아다니는 눈에는 절대 보이지 않는 뒷면과 밑면은 뺀다 */
  const EYE = K.EYE;
  function layer(kit, mat, size) {
    // 그림자는 해를 등진 면만 그리므로 해를 보는 면은 뺀다
    const [X, Y, Z] = kit.sun, dark = (ax, ay, az, bx, by, bz, cx, cy, cz) => { const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az; return (uy * vz - uz * vy) * X + (uz * vx - ux * vz) * Y + (ux * vy - uy * vx) * Z <= 1e-7; }, list = []; return {
      add(z, item, cast) { const k = Math.floor((18 - z) / size), q = list[k] = list[k] || { all: [], cast: [] }; q.all.push(item); if (cast) q.cast.push(item); },
      done(build) { list.forEach(({ all, cast }, k) => kit.lod({ mat, shadow: cast.length > 0, mixed: cast.length > 0 && cast.length < all.length, z0: 18 - k * size, z1: 18 - (k + 1) * size, *make(e, shade) { return yield* K.trimming(yield* build(shade ? cast : all, e), shade ? dark : EYE); } })); },
    };
  }
  function bag(kit, shadow, opt, size) {
    const L = layer(kit, K.material(Object.assign({ scale: 0.35, bump: 0.012 }, opt)), size || 18), put = (cast) => (g, s, at, rot, scl, lim) => L.add(at ? at[2] : 0, [g, s, at, rot, scl, 0, lim], cast), add = put(!!shadow); // lim: 허용 오차가 이만큼 커지면(그만큼 멀면) 빼는 부품
    add.still = put(false); // 그림자를 드리우지 않는 부품. 같은 토막에 넣어 한 번에 그린다
    add.done = () => L.done((items, e) => K.building(items.filter((q) => !(q[6] <= e)), 0, e)); return add;
  }
  // 울퉁불퉁한 바위. 이웃 면의 법선을 반쯤 섞어 각과 둥긂을 함께 낸다
  function rockGeo(seed, detail, rough) {
    const g = new T.IcosahedronGeometry(1, detail), p = g.attributes.position, sum = new Map(), key = (i) => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`, v = new T.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + rough * (noise(v.x * 1.7 + seed + v.z, v.y * 1.7 + v.z * 1.3) * 1.5 - 0.75) + rough * 0.5 * (noise(v.x * 4 + seed, v.y * 4 - v.z * 4) - 0.5); p.setXYZ(i, v.x * k, v.y * k, v.z * k); }
    g.computeVertexNormals(); const n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { const k = key(i), s = sum.get(k) || new T.Vector3(); s.x += n.getX(i); s.y += n.getY(i); s.z += n.getZ(i); sum.set(k, s); }
    const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const s = sum.get(key(i)).clone().normalize(); v.fromBufferAttribute(n, i).multiplyScalar(0.55).add(s).normalize(); n.setXYZ(i, v.x, v.y, v.z); const c = 0.75 + 0.25 * v.y; col.set([c, c, c], i * 3); }
    g.setAttribute('color', new T.BufferAttribute(col, 3)); g.deleteAttribute('uv'); return g;
  }
  // 육각 기둥(밑면은 땅에 묻혀 없다). 반지름 1, 높이 1
  function prism() {
    const p = [], n = [], P = (k, y, r) => [Math.sin(k / 6 * TAU) * r, y, Math.cos(k / 6 * TAU) * r], put = (q, m) => { p.push(...q); n.push(...m); };
    for (let k = 0; k < 6; k++) { const m = [Math.sin((k + 0.5) / 6 * TAU), 0.03, Math.cos((k + 0.5) / 6 * TAU)], a = P(k, -0.5, 1.04), b = P(k + 1, -0.5, 1.04), c = P(k + 1, 0.5, 1), d = P(k, 0.5, 1); for (const q of [a, b, c, a, c, d]) put(q, m); }
    for (let k = 1; k < 5; k++) for (const q of [P(0, 0.5, 1), P(k, 0.5, 1), P(k + 1, 0.5, 1)]) put(q, [0, 1, 0]);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(p.length).fill(1), 3)); return g;
  }
  // 많이 흩뿌린 것을 자리마다 놓아 합친다. shapes 는 세밀한 것부터이고, 다음 모양으로 바꿨을 때 크기의 loss 배만큼 벌어진다
  function strew(kit, shapes, mat, n, shadow, place, size) {
    const L = layer(kit, mat, size || 36), d = new T.Object3D(), c = new T.Color(), loss = 0.13;
    for (let i = 0; i < n; i++) { d.rotation.set(0, 0, 0); c.setRGB(1, 1, 1); place(d, i, c); d.updateMatrix(); L.add(d.position.z, [d.matrix.clone(), [c.r, c.g, c.b], Math.max(d.scale.x, d.scale.y, d.scale.z)], !!shadow); }
    L.done(function* (items, e) {
      const pick = items.map((q) => { let k = 0; while (k + 1 < shapes.length && q[2] * loss * (k + 1) < e) k++; return shapes[k]; }), count = pick.reduce((s, g) => s + g.attributes.position.count, 0), out = [0, 1, 2].map(() => new Float32Array(count * 3)), v = new T.Vector3(), nm = new T.Matrix3(); let o = 0;
      for (let j = 0; j < items.length; j++) { if (j % 12 === 11) yield; const [m, tone] = items[j], { position: P, normal: N, color: C } = pick[j].attributes; nm.getNormalMatrix(m); for (let i = 0; i < P.count; i++, o += 3) { v.fromBufferAttribute(P, i).applyMatrix4(m).toArray(out[0], o); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray(out[1], o); out[2][o] = C.getX(i) * tone[0]; out[2][o + 1] = C.getY(i) * tone[1]; out[2][o + 2] = C.getZ(i) * tone[2]; } }
      const g = new T.BufferGeometry(); ['position', 'normal', 'color'].forEach((k, i) => g.setAttribute(k, new T.BufferAttribute(out[i], 3))); g.setIndex(new T.BufferAttribute(Uint32Array.from({ length: count }, (_, i) => i), 1)); return g;
    });
  }
  function scatter(kit, geo, mat, n, shadow, place) {
    const m = new T.InstancedMesh(geo, mat, n), d = new T.Object3D(), c = new T.Color();
    for (let i = 0; i < n; i++) { d.rotation.set(0, 0, 0); c.setRGB(1, 1, 1); place(d, i, c); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, c); }
    m.castShadow = !!shadow; m.receiveShadow = true; m.frustumCulled = false; kit.group.add(m); return m;
  }
  // 하늘의 별: 크기와 색이 저마다 다르고 가만히 반짝인다
  function stars(kit, n, seed, bright) {
    const r = rng(seed), p = [], s = [];
    for (let i = 0; i < n; i++) { const a = r() * TAU, y = 0.04 + Math.pow(r(), 1.3) * 0.94, q = Math.sqrt(1 - y * y); p.push(Math.cos(a) * q * 560, y * 560, Math.sin(a) * q * 560); const k = Math.pow(r(), 6); s.push(1.1 + k * 3.4, 0.25 + r() * 0.5 + k * 0.5, r(), r() * TAU); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('s', new T.Float32BufferAttribute(s, 4));
    const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { time: kit.shared.uTime, k: { value: bright } },
      vertexShader: 'attribute vec4 s; uniform float time; uniform float k; varying vec3 c; void main(){ c = mix(vec3(0.65, 0.78, 1.0), vec3(1.0, 0.86, 0.72), s.z) * s.y * k * (0.82 + 0.18 * sin(time * 1.7 + s.w)) * smoothstep(0.03, 0.22, normalize(position).y); gl_PointSize = s.x * 1.25; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec3 c; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(c * smoothstep(0.5, 0.12, d), 1.0); }' }));
    m.renderOrder = -1.9; m.frustumCulled = false; kit.group.add(m);
  }
  function planet(kit, r, at, look, ring) {
    const seg = Math.min(32, Math.max(14, Math.round(r * 0.45))), m = new T.Mesh(new T.SphereGeometry(r, seg, Math.round(seg * 0.6)), kit.planetMaterial(look)); m.position.set(...at); m.renderOrder = -1.8; m.frustumCulled = false; m.rotation.z = 0.35; m.updateMatrix(); { const e = new T.Vector3(0, 2, -60).applyMatrix4(m.matrix.clone().invert()); K.trim(m.geometry, K.facing([e.x - 80, e.y - 80, e.z - 80, e.x + 80, e.y + 80, e.z + 80])); } kit.group.add(m); // 보이지 않는 뒤쪽 반은 뺀다
    if (ring) {
      const b = new T.Mesh(new T.RingGeometry(r * ring.from, r * ring.to, 64, 1), new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, uniforms: { tone: { value: kit.raw(ring.color) }, a: { value: r * ring.from }, b: { value: r * ring.to } }, vertexShader: 'varying vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform vec3 tone; uniform float a; uniform float b; varying vec2 q; void main(){ float t = (length(q) - a) / (b - a); float k = 0.45 + 0.35 * sin(t * 34.0) + 0.2 * sin(t * 91.0 + 1.0); k *= smoothstep(0.0, 0.06, t) * smoothstep(1.0, 0.9, t) * (1.0 - 0.85 * smoothstep(0.02, 0.0, abs(t - 0.62))); gl_FragColor = vec4(tone, k * 0.75); }' }));
      b.position.copy(m.position); b.rotation.set(...ring.rot); b.renderOrder = -1.7; b.frustumCulled = false; kit.group.add(b);
    }
    return m;
  }
  // 카메라를 따라다니며 이어지는 알갱이: 먼지(떠다님), 불티(솟음), 비(선)
  const MOTE = {
    dust: { n: 260, box: [44, 11, 44], size: 0.06, color: '#a8bcf0', move: 'q.x += sin(time * 0.3 + a.y * 6.0) * 1.2; q.y += sin(time * 0.4 + a.x * 6.0) * 0.6;', a: 'k = 0.55;' },
    ember: { n: 320, box: [44, 14, 44], size: 0.085, color: '#ff8a30', move: 'q.y += time * (0.6 + a.y * 1.6); q.x += sin(time * 1.1 + a.y * 9.0) * 0.9 + time * 0.5;', a: 'k = (0.5 + 0.5 * sin(time * 7.0 + a.x * 40.0)) * 1.3 * smoothstep(1.0, 0.6, h);' },
  };
  function motes(kit, kind) {
    const o = MOTE[kind], r = rng(17), p = [], a = [], B = o.box;
    for (let i = 0; i < o.n; i++) { p.push(r() * B[0], r() * B[1], r() * B[2]); a.push(r(), r()); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('a', new T.Float32BufferAttribute(a, 2));
    const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { time: kit.shared.uTime, c: { value: kit.raw(o.color) }, B: { value: new T.Vector3(...B) } },
      vertexShader: `attribute vec2 a; uniform float time; uniform vec3 B; varying float k; void main(){ vec3 q = position; ${o.move} q.y = mod(q.y, B.y); q.xz = mod(q.xz - cameraPosition.xz, B.xz) - B.xz * 0.5 + cameraPosition.xz; float h = q.y / B.y; ${o.a} vec4 v = viewMatrix * vec4(q, 1.0); k *= smoothstep(22.0, 12.0, -v.z) * smoothstep(0.6, 1.8, -v.z); gl_PointSize = clamp(${o.size.toFixed(3)} * (0.6 + a.y) * 700.0 / max(0.5, -v.z), 1.5, 14.0); gl_Position = projectionMatrix * v; }`,
      fragmentShader: 'uniform vec3 c; varying float k; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(c * k * smoothstep(0.5, 0.0, d), 1.0); }' }));
    m.frustumCulled = false; kit.group.add(m);
  }
  function rain(kit) {
    const r = rng(23), N = 620, p = [], e = [];
    for (let i = 0; i < N; i++) { const x = r() * 32, y = r() * 15, z = r() * 32, v = r(); for (const k of [0, 1]) { p.push(x, y, z); e.push(k, v); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('e', new T.Float32BufferAttribute(e, 2));
    const m = new T.LineSegments(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { time: kit.shared.uTime },
      vertexShader: 'attribute vec2 e; uniform float time; varying float k; void main(){ vec3 q = position; float v = 17.0 + e.y * 6.0; q.y = mod(q.y - time * v, 15.0); q.x += q.y * 0.07; q.xz = mod(q.xz - cameraPosition.xz, 32.0) - 16.0 + cameraPosition.xz; q.y += e.x * (0.35 + e.y * 0.3); q.x += e.x * 0.03; vec4 w = viewMatrix * vec4(q, 1.0); k = (0.16 + 0.22 * e.y) * e.x * smoothstep(17.0, 7.0, -w.z) * smoothstep(0.4, 2.0, -w.z); gl_Position = projectionMatrix * w; }',
      fragmentShader: 'varying float k; void main(){ gl_FragColor = vec4(vec3(0.66, 0.78, 1.0) * k, 1.0); }' }));
    m.frustumCulled = false; kit.group.add(m);
  }

  /* ---------------- 소행성 평원: 달 표면에 놓인 활주로 기지 ---------------- */
  function field(kit, side) {
    const r = rng(5);
    const rise = (s, x, z) => (x - 16) * 0.16 + noise(x * 0.09 + s * 9, z * 0.05) * (x - 14) * 0.42 + noise(x * 0.3, z * 0.25 + s * 4) * 0.9, ground = (s, x, z) => (x <= 16 ? 0 : rise(s, x, z) * Math.min(1, (x - 16) / 5)); // ground: 그 자리의 땅 높이. 바위와 결정이 떠 있거나 묻히지 않게
    kit.sides(side, rise, 58, 28);
    const CRATES = [[19.6, 5, 0.2, 0.1, 'warn'], [19.9, 1.6, 0.2, -0.05, 'hull'], [19.7, 4.0, 2.2, 0.3, 'plate'], [19.8, -34, 0.2, 0.2, 'hull'], [20.2, -37.6, 0.2, 0, 'warn'], [19.8, -68, 0.2, -0.2, 'plate'], [20, -71.5, 0.2, 0.06, 'warn'], [20, -98, 0.2, 0.2, 'hull']];
    const rock = kit.rockMaterial({ scale: 0.16 }), tone = (c, k) => c.setRGB(0.32 * k, 0.29 * k, 0.36 * k);
    strew(kit, [rockGeo(3, 1, 0.5), rockGeo(3, 0, 0.5)], rock, 100, false, (d, i, c) => {
      const s = i % 2 ? 1 : -1, big = r() < 0.4, k = big ? 2.6 + r() * 3.6 : 0.4 + r() * 1.2, z = 26 - (i / 100) * 176; let x = big ? 23 + r() * 20 : 17 + r() * 9; tone(c, 0.55 + r() * 0.4); const w = z + r() * 3;
      if (CRATES.some((q) => Math.abs((s > 0 ? q[1] : q[1] - 13) - w) < 2.2 + k && x < 21.5 + k)) x = 21.8 + k * 1.2; // 쌓아 둔 상자를 뚫지 않게 뒤로 물린다
      d.position.set(s * x, ground(s, x, w) - k * 0.05, w); d.scale.set(k * (0.8 + r() * 0.5), k * (0.6 + r() * 0.9), k * (0.8 + r() * 0.5)); d.rotation.set(r() * 6, r() * 6, r() * 6);
    });
    // 떠다니는 소행성: 무리째 아주 천천히 돈다. 여러 개를 한 번에 그리는 것과 재질을 나눠 쓰면 매 장면 셰이더를 다시 고르므로 따로 둔다
    const rocky = kit.rockMaterial({ scale: 0.16 }), sizes = Array.from({ length: 34 }, () => 2 + r() * r() * 11), belts = [[1, sizes.filter((k) => k > 4.5)], [0, sizes.filter((k) => k <= 4.5)]].filter((q) => q[1].length).map(([detail, list]) => scatter(kit, rockGeo(11, detail, 0.62), rocky, list.length, false, (d, i, c) => { const a = -2.6 + r() * 2.1, q = 95 + r() * 90, k = list[i]; tone(c, 0.75); d.position.set(Math.cos(a) * q * 1.1, 34 + r() * 62, -40 + Math.sin(a) * q); d.scale.set(k, k * (0.6 + r() * 0.4), k * (0.7 + r() * 0.4)); d.rotation.set(r() * 6, r() * 6, r() * 6); }));
    // 저화질은 큰 것도 간단한 모양으로 그린다
    const big = belts[0], plain = new T.InstancedMesh(rockGeo(11, 0, 0.62), rocky, big.count); plain.instanceMatrix = big.instanceMatrix; plain.instanceColor = big.instanceColor; plain.frustumCulled = false; kit.group.add(plain); belts.push(plain);
    kit.moving.push((t) => { big.visible = K.high; plain.visible = !K.high; for (const m of belts) { m.position.y = Math.sin(t * 0.12) * 1.6; m.rotation.y = Math.sin(t * 0.02) * 0.06; } });
    // 결정 무리
    const c1 = bag(kit, false, { rim: '#5a78ff', scale: 0.8, bump: 0.02 }, 36);
    for (let i = 0; i < 26; i++) {
      const s = i % 2 ? 1 : -1, x = s * (17.4 + r() * 6), z = 14 - i * 6.1 + r() * 3, n = 2 + Math.floor(r() * 3);
      for (let k = 0; k < n; k++) { const h = (0.7 + r() * 1.8) * (k ? 0.65 : 1), w = h * 0.2, u = x + (r() - 0.5) * 1.3 * (k ? 1 : 0), v = z + (r() - 0.5) * 1.3 * (k ? 1 : 0); c1(gem(w, h, h * 0.35, 6, h * 0.24), { c: '#1c34b0', c2: '#6f9cff', m: 0.1, r: 0.16, g: 0.22, w: 0 }, [u, ground(s, Math.abs(u), v) + h * 0.22, v], [(r() - 0.5) * 0.9, r() * 6, (r() - 0.5) * 0.9]); }
    }
    c1.done();
    const M = { hull: { c: '#5a6276', m: 0.75, r: 0.42, w: 0.6 }, dark: { c: '#23283a', m: 0.7, r: 0.5, w: 0.5 }, plate: { c: '#a0a8ba', m: 0.55, r: 0.45, w: 0.7 }, warn: { c: '#c98a1e', m: 0.3, r: 0.5, w: 0.8 }, black: { c: '#15171f', m: 0.4, r: 0.6, w: 0.3 }, cyan: { c: '#0a9cff', g: 1.2, w: 0 }, warm: { c: '#ffb45a', g: 1.4, w: 0 } };
    const A = bag(kit, true);
    // 고리 관문: 장갑 마디와 안쪽 빛줄
    GATES.forEach((z, q) => {
      const col = ['#12b0ff', '#6a5aff', '#e048b8', '#ff3048'][q], glow = { c: col, g: 1.15, w: 0 }, N = 13;
      for (let i = 0; i < N; i++) {
        const a = Math.PI * (i + 0.5) / N, x = Math.cos(a) * 19, y = Math.sin(a) * 15, t = Math.atan2(Math.cos(a) * 15, -Math.sin(a) * 19), L = Math.PI * Math.hypot(Math.sin(a) * 19, Math.cos(a) * 15) / N;
        A(box(L * 0.98, 1.3, 1.7, 0.22), M.dark, [x, y, z], [0, 0, t]); A(box(L * 0.7, 0.34, 2.05, 0.1), i % 2 ? M.plate : M.hull, [x * 1.02, y * 1.022, z], [0, 0, t]);
        A(box(L * 0.8, 0.1, 0.34, 0), glow, [x * 0.962, y * 0.952, z + 0.45], [0, 0, t]); A(box(L * 0.8, 0.1, 0.34, 0), glow, [x * 0.962, y * 0.952, z - 0.45], [0, 0, t], 0, 0.07);
        if (i && i < N) { const b = Math.PI * i / N, u = Math.atan2(Math.cos(b) * 15, -Math.sin(b) * 19); A(box(0.7, 1.75, 2.3, 0.16), M.hull, [Math.cos(b) * 19, Math.sin(b) * 15, z], [0, 0, u]); }
      }
      for (const s of [-1, 1]) { A(box(3.4, 2.6, 4.2, 0.4), M.hull, [s * 19.2, 1, z]); A(box(2.4, 1.2, 3.2, 0.3), M.dark, [s * 19.1, 2.7, z]); A(box(0.12, 0.5, 2.4, 0), glow, [s * 17.46, 1.3, z]); for (const k of [-1, 1]) A(slab([[0, 0], [2.6, 0], [0, 2.4]], 0.5, 0.08), M.dark, [s * 19.2, 0, z + k * 2.05], [0, k > 0 ? 0 : Math.PI, 0]); }
    });
    // 활주로 가장자리 방벽과 등
    for (const s of [-1, 1]) {
      for (let z = 18, i = 0; z > -140; z -= 7, i++) {
        A(slab([[2.9, 0], [2.9, 0.42], [2.6, 0.78], [-2.6, 0.78], [-2.9, 0.42], [-2.9, 0]], 0.42, 0.07), i % 3 ? M.hull : M.warn, [s * 15.55, 0, z]); A(box(0.05, 0.09, 1.5, 0), M.cyan, [s * 15.32, 0.52, z]);
        if (i % 2) continue;
        A(box(0.34, 3.5, 0.5, 0.08), M.dark, [s * 16.3, 1.75, z - 3.5]); A(box(0.62, 0.5, 0.8, 0.1), M.hull, [s * 16.3, 0.25, z - 3.5]); A(slab([[0.2, 0], [0.2, 0.16], [-0.2, 0.2], [-0.2, 0]], 1.5, 0.04), M.hull, [s * 15.75, 3.45, z - 3.5]); A(box(1.0, 0.06, 0.26, 0), M.cyan, [s * 15.55, 3.42, z - 3.5]);
      }
      // 겹쳐 쌓은 보급 상자
      for (const [x, z, y, yaw, m] of CRATES) {
        const q = s > 0 ? z : z - 13, c = Math.cos(yaw), n = Math.sin(yaw); A(box(2, 1.95, 3, 0.09), M[m], [s * x, y + 0.98, q], [0, yaw, 0]); for (const k of [-1, 0, 1]) A(box(2.12, 2.05, 0.18, 0), M.dark, [s * x + n * k * 1.15, y + 0.98, q + c * k * 1.15], [0, yaw, 0]);
      }
    }
    // 거주 돔과 통신 접시 (그림자는 생략)
    const B = A.still, dome = (x, z, R) => {
      const p = []; for (let k = 0; k <= 7; k++) { const a = H * k / 7; p.push([Math.sin(a) * R, Math.cos(a) * R * 0.86]); } B(turn(p, 18), M.plate, [x, 2.4, z], UP); B(turn([[R * 1.06, 2.6, 1], [R * 1.12, 2.3], [R * 1.12, -1.5]], 18), M.dark, [x, 0, z], UP); B(turn([[R * 1.13, 1.9], [R * 1.13, 1.5]], 18), M.warm, [x, 0, z], UP);
      for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; B(tube([[Math.cos(a) * R * 1.02, 2.4, Math.sin(a) * R * 1.02], [Math.cos(a) * R * 0.74, 2.4 + R * 0.63, Math.sin(a) * R * 0.74], [0, 2.4 + R * 0.9, 0]], [0.16, 0.16, 0.12], 4, 5), M.dark, [x, 0, z]); } B(tube([[0, 0, 0], [0, 3, 0]], [0.09, 0.04], 5, 1), M.hull, [x, 2.4 + R * 0.86, z]); B(gem(0.16, 0.2, 0.2, 6), { c: '#ff3a4a', g: 2.4, w: 0 }, [x, 5.6 + R * 0.86, z]);
    };
    dome(-31, -8, 6); dome(-38, -22, 4.4); dome(33, -44, 6.4); dome(-32, -92, 5.6); dome(40, -30, 4);
    for (const [x, z, yaw, k] of [[29, -12, 0.9, 1], [-29, -58, 5.6, 1.2], [30, -76, 0.5, 1.1]]) {
      B(turn([[0.7 * k, 7 * k], [1.3 * k, 0]], 8), M.hull, [x, 1.4, z], UP); const p = []; for (let j = 0; j <= 6; j++) { const q = 1 - j / 6; p.push([q * 4.2 * k, q * q * 1.5 * k]); } const back = p.slice().reverse().map(([a, b]) => [a, b - 0.16]);
      B(turn(p.concat(back), 16), M.plate, [x, 1.4 + 8 * k, z], [-0.75, yaw, 0, 'YXZ']); B(tube([[0, 0, 0], [0, 0, 3 * k]], [0.1, 0.06], 4, 1), M.dark, [x, 1.4 + 8 * k, z], [-0.75, yaw, 0]);
    }
    A.done();
    kit.ridge(150, 10, 34, 2.1, '#1c1a36', 0.72); kit.ridge(100, 4, 17, 5.4, '#232040', 0.95);
    stars(kit, 1500, 7, 1); motes(kit, 'dust');
    planet(kit, 72, [-150, 138, -430], { a: '#c79a7e', b: '#5a3c74', air: '#8ab4ff', sun: [-0.4, 0.65, 0.55], bands: 15 }, { from: 1.32, to: 1.95, color: '#c8b4d8', rot: [-1.12, 0.42, 0.1] });
    planet(kit, 15, [172, 176, -430], { a: '#8e93a6', b: '#4c5064', air: '#404a60', sun: [-0.4, 0.65, 0.55] });
  }

  /* ---------------- 용암 협곡 ---------------- */
  const FLOW = 'float n1 = texture2D(tM, vec2(u.x * 0.16, u.y * 0.05 + time * 0.10)).r, n2 = texture2D(tM, vec2(u.x * 0.40 + n1 * 0.12, u.y * 0.13 + time * 0.22)).r; float crust = smoothstep(0.42, 0.66, n2 * 0.6 + n1 * 0.45 + edge * 0.35); vec3 c = mix(mix(vec3(1.0, 0.24, 0.02), vec3(1.0, 0.80, 0.28), smoothstep(0.35, 0.8, n1)), vec3(0.16, 0.03, 0.02), crust * 0.9);';
  function canyon(kit, side) {
    const r = rng(9), g = kit.g;
    const floor = kit.sides(side, (s, x, z) => noise(x * 0.4, z * 0.3 + s * 5) * 1.3 + (x - 16) * 0.2, 27, 40);
    // 양옆 절벽: 지층이 드러난 높은 벽
    const wx = (s, z, y) => s * (18.6 + noise(z * 0.10 + s * 31, y * 0.10) * 5.5 + noise(z * 0.36 + s * 7, y * 0.3) * 2.2 + y * 0.16 + (Math.floor(y / 5.2) % 2) * 0.9), top = (s, z) => 15 + noise(z * 0.07 + s * 13, 2) * 17 + noise(z * 0.3 + s, 9) * 4;
    K.trim(floor.geometry, (ax, ay, az, bx, by, bz, cx) => Math.min(Math.abs(ax), Math.abs(bx), Math.abs(cx)) < 27 && Math.min(Math.abs(ax), Math.abs(bx), Math.abs(cx)) < Math.max(Math.abs(wx(Math.sign(ax), az, 4)), Math.abs(wx(Math.sign(ax), bz, 4))) + 1.5); // 절벽 뒤에 가려진 땅은 뺀다
    const rock = kit.rockMaterial({ scale: 0.11, bump: 0.14, strata: 0.8, hot: '#ff5010' }), cols = 66, rows = 9;
    for (const s of [-1, 1]) {
      const p = [], c = [], idx = [];
      for (let j = 0; j <= cols; j++) for (let i = 0; i <= rows; i++) { const z = 34 - j * 3.5, h = top(s, z), y = -1 + (h + 1) * Math.min(1, i / (rows - 1)), back = i === rows ? 14 : 0; p.push(wx(s, z, y) + s * back, back ? h - 2 : y, z); const k = 0.6 + 0.4 * i / rows, u = noise(z * 0.2, y * 0.4); c.push((0.125 + u * 0.03) * k, (0.09 + u * 0.018) * k, 0.09 * k); }
      for (let j = 0; j < cols; j++) for (let i = 0; i < rows; i++) { const a = j * (rows + 1) + i, b = a + 1, q = a + rows + 1, d = q + 1; if (s > 0) idx.push(a, b, q, b, d, q); else idx.push(a, q, b, b, q, d); }
      const w = new T.BufferGeometry(); w.setAttribute('position', new T.Float32BufferAttribute(p, 3)); w.setAttribute('color', new T.Float32BufferAttribute(c, 3)); w.setIndex(idx); w.computeVertexNormals();
      const m = new T.Mesh(K.trim(w, EYE), rock); m.receiveShadow = true; m.renderOrder = 4; kit.group.add(m);
    }
    // 육각 현무암 기둥 무리
    const column = kit.rockMaterial({ scale: 0.3, bump: 0.12, hot: '#7a1c02' });
    strew(kit, [prism()], column, 190, true, (d, i, c) => {
      const s = i % 2 ? 1 : -1, cl = Math.floor(i / 10), z = 20 - cl * 8.6 + (r() - 0.5) * 5, x = 16.7 + r() * 3.4, h = 0.6 + r() * 1.4 + (x - 16.5) * 1.25, k = 0.42 + r() * 0.3, u = 0.8 + r() * 0.5;
      c.setRGB(0.14 * u, 0.118 * u, 0.13 * u); d.position.set(s * x, h / 2 - 0.2, z); d.scale.set(k, h, k); d.rotation.set((r() - 0.5) * 0.08, r() * 1.05, (r() - 0.5) * 0.08);
    });
    // 길 위의 엄폐 바위: 갈라진 틈에서 빛이 샌다
    const boulder = kit.rockMaterial({ scale: 0.24, bump: 0.2, hot: '#c83c08' });
    strew(kit, [rockGeo(21, 2, 0.5), rockGeo(21, 1, 0.5)], boulder, g.map.rocks.length * 3, true, (d, i, c) => { const q = g.map.rocks[Math.floor(i / 3)], j = i % 3, a = i * 2.1; c.setRGB(0.19, 0.155, 0.165); if (!j) { d.position.set(q.x, 1.25, q.z); d.scale.set(q.r * 1.02, 2.25, q.r * 1.02); } else { const k = q.r * (0.62 - j * 0.12); d.position.set(q.x + Math.cos(a) * q.r * 0.75, k * 0.4, q.z + Math.sin(a) * q.r * 0.75); d.scale.set(k, k * 0.9, k); } d.rotation.set(j ? a : 0, i * 1.7, j ? a * 2 : 0.12); });
    // 거대한 짐승의 갈비뼈가 이룬 문
    const A = bag(kit, true, { scale: 0.3, bump: 0.035 }), bone = { c: '#4a4040', c2: '#a89a88', m: 0, r: 0.72, w: 0 }, spine = { c: '#8e8272', m: 0, r: 0.75, w: 0, shade: 0.45 }, disc = { c: '#4e4440', m: 0, r: 0.85, w: 0 };
    GATES.forEach((z, q) => {
      for (let i = 0; i < 3; i++) {
        const k = 1 - Math.abs(i - 1) * 0.1 - q * 0.02, zz = z + (i - 1) * 5.2;
        for (const s of [-1, 1]) { const broken = (q * 3 + i + (s > 0 ? 1 : 0)) % 5 === 4, pts = [[17.8, -1, 1.4], [18.6, 5, 0.4], [16.4, 10.6, -0.2], [10.4, 14.4, 0], [0.5, 15.9, 0.3]], n = broken ? 3 : 5; A(tube(pts.slice(0, n).map(([x, y, w]) => [s * x * k, y * k, w]), [1.08, 0.74, 0.62, 0.54, 0.5].slice(0, n - 1).concat(broken ? 0.12 : 0.42), 8, broken ? 5 : 9), bone, [0, 0, zz]); }
      }
      // 등뼈: 갈비뼈가 만나는 높이를 따라 휘고, 마디마다 위와 양옆으로 돌기가 솟는다
      for (let i = -3; i <= 3; i++) {
        const d = i * 2.5, y = 15.85 * (1 - Math.abs(d) / 52 - q * 0.02), tip = 1 - Math.abs(i) * 0.05, at = [0, y, z + d], lean = [Math.sign(i) * 0.3, 0, 0];
        A(blob(1.02 * tip, 0.92 * tip, 1.05 * tip, 10, 7, (e) => 1 - 0.2 * Math.max(0, 1 - Math.abs(e[0]) * 1.6) + 0.1 * Math.max(0, -e[1])), spine, at, [0, H, 0]); A.still(blob(0.86, 0.6, 0.62, 7, 4), disc, [0, y - Math.sign(i + 0.5) * 0.1, z + d + 1.25], [0, H, 0], 0, 0.16);
        A(tube([[0, 0.5, 0], [0, 1.5, 0.5], [0, 2.5 - Math.abs(i) * 0.2, 1.3]], [0.46, 0.3, 0.06], 6, 5), bone, at, lean); for (const s of [-1, 1]) A.still(tube([[s * 0.6, 0.1, 0], [s * 1.5, 0.35, 0.25], [s * 2.2, 0.2, 0.7]], [0.42, 0.26, 0.05], 5, 3), bone, at, 0, 0, 0.16);
      }
    });
    A.done();
    // 벽을 타고 흐르는 용암 폭포
    const p = [], uv = [], idx = [];
    for (const [s, z, w] of [[-1, -30, 3.4], [1, -58, 4.2], [-1, -78, 3], [1, -103, 4], [-1, -124, 5]]) { const b = p.length / 3, h = top(s, z) - 0.4; for (let j = 0; j <= 10; j++) for (let i = 0; i <= 4; i++) { const y = h * (1 - j / 10), q = z + (i / 4 - 0.5) * w * (1 + 0.5 * j / 10); p.push(Math.sign(s) * Math.min(Math.abs(wx(s, q, y)), Math.abs(wx(s, z, y)) + 0.3) - s * (0.55 + j * 0.06), y, q); uv.push(i / 4 * w, y, Math.abs(i / 2 - 1)); } for (let j = 0; j < 10; j++) for (let i = 0; i < 4; i++) { const a = b + j * 5 + i; idx.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); } }
    const f = new T.BufferGeometry(); f.setAttribute('position', new T.Float32BufferAttribute(p, 3)); f.setAttribute('q', new T.Float32BufferAttribute(uv, 3)); f.setIndex(idx);
    kit.group.add(new T.Mesh(f, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { time: kit.shared.uTime, tM: { value: K.noise }, fog: kit.sky.fog }, vertexShader: 'attribute vec3 q; varying vec3 u; varying float d; void main(){ u = q; vec4 w = modelViewMatrix * vec4(position, 1.0); d = -w.z; gl_Position = projectionMatrix * w; }', fragmentShader: `uniform float time; uniform sampler2D tM; uniform vec3 fog; varying vec3 u; varying float d; void main(){ float edge = u.z; if (edge > 0.80 + 0.4 * (texture2D(tM, u.xy * 0.2).r - 0.5)) discard; ${FLOW} gl_FragColor = vec4(mix(c, fog, smoothstep(40.0, 190.0, d) * 0.65), 1.0); }` })));
    // 멀리 연기를 뿜는 화산
    const cone = new T.Mesh(new T.CylinderGeometry(15, 150, 112, 32, 8, true), new T.ShaderMaterial({ uniforms: { time: kit.shared.uTime, tM: { value: K.noise }, fog: kit.sky.fog }, vertexShader: 'varying vec3 p; void main(){ vec3 q = position; float t = q.y / 112.0 + 0.5; float a = atan(q.x, q.z); q.xz *= 1.0 - 0.32 * sin(t * 3.14159) + 0.05 * sin(a * 9.0) * (1.0 - t) + 0.03 * sin(a * 21.0); p = vec3(a, t, 0.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.0); }',
      fragmentShader: 'uniform float time; uniform sampler2D tM; uniform vec3 fog; varying vec3 p; void main(){ float n = texture2D(tM, vec2(p.x * 0.9, p.y * 0.35 + time * 0.006)).r, m = texture2D(tM, vec2(p.x * 2.6 + n * 0.3, p.y * 0.5)).g; vec3 c = mix(fog, vec3(0.10, 0.035, 0.035), smoothstep(0.05, 0.75, p.y) * 0.85) * (0.82 + 0.36 * n); float s = smoothstep(0.09, 0.0, abs(n - 0.5)) * smoothstep(0.25, 0.95, p.y) + smoothstep(0.93, 1.0, p.y) * 0.9; c += vec3(1.0, 0.34, 0.06) * s * (0.7 + 0.3 * m); gl_FragColor = vec4(c, 1.0); }' }));
    cone.position.set(34, 26, -330); cone.renderOrder = -1.6; cone.frustumCulled = false; kit.group.add(cone);
    const plume = new T.Mesh(new T.PlaneGeometry(130, 150), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: kit.shared.uTime, tM: { value: K.noise }, fog: kit.sky.fog, glow: kit.sky.glow }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float time; uniform sampler2D tM; uniform vec3 fog; uniform vec3 glow; varying vec2 u; void main(){ float y = u.y, x = (u.x - 0.5 - y * y * 0.16) / (0.10 + y * 0.34); float n = texture2D(tM, vec2(u.x * 0.9, y * 0.8 - time * 0.012)).r, m = texture2D(tM, vec2(u.x * 2.1 + n * 0.2, y * 1.7 - time * 0.026)).r; float a = smoothstep(1.0, 0.25, abs(x) + (0.5 - n) * 1.1 + (0.5 - m) * 0.5) * smoothstep(1.0, 0.55, y) * smoothstep(0.0, 0.04, y); vec3 c = mix(fog * 0.55, fog * 1.15, m) + glow * (smoothstep(0.42, 0.0, y) * 0.8 + 0.10 * m); gl_FragColor = vec4(c, a * 0.92); }' }));
    plume.position.set(40, 154, -331); plume.renderOrder = -1.5; plume.frustumCulled = false; kit.group.add(plume);
    kit.ridge(170, 16, 46, 3.3, '#2a0f10', 0.75); stars(kit, 260, 3, 0.55); motes(kit, 'ember');
  }

  /* ---------------- 네온 도심 ---------------- */
  const NEON = ['#ff2a8c', '#18c4ff', '#ffb01c', '#35e85a', '#8a4cff'];
  const WORDS = [['분식', '노래방', '꽃집', '떡볶이', '화실', '극장'], ['서점', '사진관', '세탁소', '수족관', '시계방', '얼음'], ['국밥', '빵집', '찻집', '만두', '호떡', '여관'], ['약방', '만화방', '당구장', '채소', '공방', '낚시'], ['오락실', '음반', '양복점', '점집', '전파사', '다방']];
  function signAtlas() {
    const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'); x.fillStyle = '#0a0612'; x.fillRect(0, 0, 1024, 1024); x.textAlign = 'center'; x.textBaseline = 'middle';
    WORDS.forEach((list, k) => list.forEach((w, i) => {
      const X = (k * 2 + (i % 2)) * 102, Y = Math.floor(i / 2) * 340, h = w.length * 98 + 26; x.save(); x.translate(X, Y); x.fillStyle = '#140a20'; x.fillRect(4, 4, 94, h); x.shadowColor = NEON[k]; x.shadowBlur = 9; x.strokeStyle = NEON[k]; x.lineWidth = 5; x.strokeRect(9, 9, 84, h - 10); x.font = '900 70px sans-serif';
      [...w].forEach((ch, j) => { x.fillStyle = NEON[k]; x.fillText(ch, 51, 62 + j * 98); x.shadowBlur = 0; x.fillStyle = 'rgba(255,255,255,.62)'; x.font = '900 68px sans-serif'; x.globalAlpha = 0.55; x.fillText(ch, 51, 62 + j * 98); x.globalAlpha = 1; x.shadowBlur = 9; x.font = '900 70px sans-serif'; }); x.restore();
    }));
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
  }
  function city(kit, side) {
    const r = rng(41), g = kit.g;
    kit.sides(side, () => 0, 24, 2);
    const M = { wall: ['#4a3648', '#3a3850', '#51403c', '#33404c'], roof: { c: '#232c42', m: 0.15, r: 0.42, w: 0.3 }, tile: { c: '#34405c', m: 0.15, r: 0.4, w: 0.5 }, ridge: { c: '#161b2a', m: 0.1, r: 0.5, w: 0.4 }, wood: { c: '#4e2a20', m: 0, r: 0.7, w: 0.2 }, dark: { c: '#1a1d2a', m: 0.5, r: 0.5, w: 0.5 }, steel: { c: '#8a90a2', m: 0.8, r: 0.35, w: 0.5 }, win: { c: '#ffb45c', c2: '#ffd08a', g: 0.95, w: 0 }, stone: { c: '#777a88', m: 0, r: 0.85, w: 0.35, shade: 0.35 }, red: { c: '#8e2320', m: 0.05, r: 0.5, w: 0.35 } };
    const A = bag(kit, true), S = A.still, quads = { p: [], uv: [], i: [] };
    // 간판: 그림 한 장에서 낱말마다 오려 쓴다
    const sign = (k, i, at, w, yaw) => {
      const word = WORDS[k][i % 6], px = word.length * 98 + 26, h = w * px / 94, u0 = ((k * 2 + (i % 6) % 2) * 102 + 4) / 1024, u1 = u0 + 94 / 1024, v1 = 1 - (Math.floor((i % 6) / 2) * 340 + 4) / 1024, v0 = v1 - px / 1024, c = Math.cos(yaw), s = Math.sin(yaw), b = quads.p.length / 3;
      for (const [x, y, u, v] of [[-0.5, -0.5, u0, v0], [0.5, -0.5, u1, v0], [0.5, 0.5, u1, v1], [-0.5, 0.5, u0, v1]]) { quads.p.push(at[0] + c * x * w + s * 0.09, at[1] + y * h, at[2] - s * x * w + c * 0.09); quads.uv.push(u, v); } quads.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
      S(box(w * 1.06, h + 0.08, 0.16, 0), M.dark, at, [0, yaw, 0]); return h;
    };
    // 종이 등: 가운데가 불룩하고 속에서 비치는 빛은 위아래 끝으로 갈수록 어둡다. 마구리와 술은 가까이서만 보인다
    const PAPER = [['#9c0812', '#ff3c22'], ['#1030b0', '#4a98ff']].map(([c, c2]) => [{ c, c2, k: 1, g: 1.2, w: 0 }, { c: c2, c2: c, k: 1, g: 1.2, w: 0 }]), CAP = turn([[0.075, 0.07, 1], [0.13, 0.045], [0.13, -0.02]], 6), HALF = [turn([[0.11, 0.3], [0.2, 0.24], [0.255, 0.12], [0.27, 0]], 8), turn([[0.27, 0], [0.255, -0.12], [0.2, -0.24], [0.11, -0.3]], 8)], TASSEL = turn([[0.02, 0], [0.035, -0.05], [0.05, -0.26]], 4);
    const lamp = (at, hue, k) => { HALF.forEach((g, i) => S(g, PAPER[hue][i], at, UP, k)); S(CAP, M.dark, [at[0], at[1] + 0.31 * k, at[2]], UP, k, 0.06); S(CAP, M.dark, [at[0], at[1] - 0.3 * k, at[2]], [H, 0, 0], k, 0.06); S(TASSEL, { c: '#c8902a', m: 0.2, r: 0.6, w: 0, g: 0.25 }, [at[0], at[1] - 0.34 * k, at[2]], UP, k, 0.03); };
    const DIM = { c: '#54260f', g: 0.35, w: 0 }, GLOW = [{ c: '#ff9a44', g: 0.62, w: 0 }, { c: '#ffc070', g: 0.85, w: 0 }], CLOTH = ['#24406e', '#7a2a30', '#2c5a48', '#6a4a1c'];
    const roofLine = [[-3.5, -0.02], [-3.62, 0.16], [-2.5, 0.5], [-1.2, 1.0], [0, 1.62], [1.2, 1.0], [2.5, 0.5], [3.62, 0.16], [3.5, -0.02]];
    // 자동판매기: 진열창 안의 음료 세 줄과 고르는 단추, 돈 넣는 곳, 꺼내는 구멍
    const vend = (x, z, s, k) => {
      const P = (d, y, u) => [x - s * d, y, z + u], paint = { c: ['#9c2450', '#1c6a94', '#a8741c', '#2a7a44', '#5a3a9c'][k], m: 0.25, r: 0.38, w: 0.5 };
      S(box(0.8, 1.9, 1.05, 0.06), paint, P(0, 1.01, 0)); S(box(0.7, 0.08, 0.95, 0), M.dark, P(0, 0.04, 0)); S(box(0.05, 1.1, 0.86, 0.02), M.dark, P(0.39, 1.33, 0)); S(box(0.03, 0.98, 0.76, 0), { c: '#a8c8e0', g: 0.42, w: 0 }, P(0.405, 1.34, 0)); S(box(0.05, 0.15, 0.98, 0), { c: NEON[k], g: 1.5, w: 0 }, P(0.4, 1.88, 0)); // 이름판
      for (let j = 0; j < 3; j++) { const y = 1.0 + j * 0.31; S(box(0.05, 0.035, 0.76, 0), M.steel, P(0.42, y - 0.02, 0), 0, 0, 0.06); for (let i = 0; i < 6; i++) { S(turn([[0.02, 0.2], [0.043, 0.17], [0.045, 0]], 6), { c: ['#d83030', '#2a8ad0', '#e8b030', '#38a850', '#e8e4d8', '#7a3ab0'][(i * 5 + j * 2 + k) % 6], m: 0.3, r: 0.3, w: 0, g: 0.28 }, P(0.43, y, -0.3 + i * 0.12), UP, 0, 0.05); S(box(0.03, 0.028, 0.06, 0), { c: (i + j) % 4 ? '#5ad8ff' : '#ff5a4a', g: 1.2, w: 0 }, P(0.435, y - 0.05, -0.3 + i * 0.12), 0, 0, 0.02); } }
      S(box(0.04, 0.24, 0.6, 0.015), M.dark, P(0.4, 0.4, -0.08)); S(box(0.05, 0.05, 0.62, 0.015), M.steel, P(0.41, 0.54, -0.08), 0, 0, 0.05); S(box(0.04, 0.2, 0.16, 0.015), M.steel, P(0.4, 0.62, 0.38), 0, 0, 0.05); S(box(0.05, 0.04, 0.1, 0), { c: '#5aff8a', g: 1.4, w: 0 }, P(0.41, 0.66, 0.38), 0, 0, 0.04);
    };
    for (const s of [-1, 1]) for (let i = 0; i < 17; i++) {
      const z = 14 - i * 9.5, x = s * 20, h = 3.5 + r() * 0.9, k = (i + (s > 0 ? 2 : 0)) % 5, neon = { c: NEON[k], g: 1.9, w: 0 }, f = x - s * 2.3; // f: 가게 앞면
      S(box(4.6, h, 8.2, 0.1), { c: M.wall[Math.floor(r() * 4)], m: 0, r: 0.8, w: 0.1, shade: 0.4 }, [x, h / 2, z]);
      // 앞면: 나무 기둥, 창살이 있는 창, 미닫이문, 차양
      for (const q of [-4, -1.3, 1.3, 4]) S(box(0.22, h, 0.24, 0), M.wood, [f - s * 0.06, h / 2, z + q]);
      for (const q of [-2.65, 2.65]) {
        S(box(0.06, 0.62, 2.3, 0), GLOW[0], [f - s * 0.03, 2.19, z + q]); S(box(0.06, 1.08, 2.3, 0), GLOW[1], [f - s * 0.03, 1.34, z + q]); for (const u of [-0.75, 0, 0.75]) S(box(0.09, 1.7, 0.06, 0), M.wood, [f - s * 0.06, 1.65, z + q + u], 0, 0, 0.16); S(box(0.09, 0.07, 2.3, 0), M.wood, [f - s * 0.06, 1.95, z + q], 0, 0, 0.16); S(box(0.2, 0.14, 2.5, 0), M.wood, [f - s * 0.09, 0.74, z + q]);
        // 창 안의 그림자: 선반의 병과 상자, 매달린 것, 이따금 사람
        const w = noise(i * 3.7 + q, s * 9 + 1), at = (u, y) => [f - s * 0.075, y, z + q + u], dim = (a, b, u, y) => S(box(0.03, b, a, 0), DIM, at(u, y), 0, 0, 0.05);
        dim(2.2, 0.05, 0, 1.12); for (let j = 0; j < 7; j++) { const e = hash(i * 7 + j, q * 3 + s), b = 0.12 + e * 0.26; if (e > 0.18) dim(e > 0.7 ? 0.22 : 0.09, b, -0.98 + j * 0.32 + e * 0.1, 1.14 + b / 2); } for (let j = 0; j < 3; j++) { const e = hash(j + 3, i + q * s); dim(0.1 + e * 0.12, 0.16 + e * 0.2, -0.8 + j * 0.75 + e * 0.2, 2.42 - e * 0.1); }
        if (w > 0.62) { const u = (w - 0.8) * 3; S(blob(0.02, 0.15, 0.13, 8, 5), DIM, at(u, 1.86), 0, 0, 0.06); S(slab([[-0.3, 0], [-0.26, 0.42], [-0.12, 0.54], [0.12, 0.54], [0.26, 0.42], [0.3, 0]], 0.03, 0), DIM, at(u, 1.16), 0, 0, 0.06); }
      }
      // 미닫이문과 문 위에 드리운 천
      S(box(0.05, 1.7, 2.2, 0), { c: '#ff9a48', g: 0.42, w: 0 }, [f - s * 0.02, 1.38, z]); S(box(0.07, 0.54, 2.3, 0), M.wood, [f - s * 0.03, 0.27, z]); S(box(0.09, 2.2, 0.1, 0), M.wood, [f - s * 0.06, 1.12, z]); for (const y of [0.98, 1.44, 1.9]) S(box(0.07, 0.04, 2.2, 0), M.wood, [f - s * 0.05, y, z], 0, 0, 0.06); for (const u of [-0.55, 0.55]) S(box(0.07, 1.7, 0.04, 0), M.wood, [f - s * 0.05, 1.38, z + u], 0, 0, 0.06);
      { const c = { c: CLOTH[(i * 3 + (s > 0 ? 1 : 0)) % 4], m: 0, r: 0.9, w: 0, shade: 0.3 }; S(tube([[0, 0, -1.25], [0, 0, 1.25]], [0.03, 0.03], 5, 1), M.wood, [f - s * 0.3, 2.42, z], 0, 0, 0.1); for (let u = -1; u < 2; u++) S(slab([[-0.38, 0], [0.38, 0], [0.36, -0.62], [0, -0.56], [-0.36, -0.62]], 0.02, 0), c, [f - s * 0.3, 2.4, z + u * 0.78], [0, 0, s * (0.05 + 0.04 * u)], 0, 0.16); S(turn([[0, 0.012], [0.13, 0.012]], 10), { c: '#e8dcc0', m: 0, r: 0.9, w: 0, g: 0.1 }, [f - s * 0.325, 2.12, z], [0, -s * H, 0], 0, 0.05); }
      if (r() < 0.55) S(slab([[0, 0], [0, 0.1], [1.35, -0.42], [1.35, -0.5]], 2.8, 0.02), { c: ['#7a2430', '#24506a', '#5a4a24'][Math.floor(r() * 3)], m: 0, r: 0.85, w: 0 }, [f, h - 0.85, z + (r() < 0.5 ? 2.65 : -2.65)], [0, -s * H, 0]);
      S(box(0.1, 0.1, 7.6, 0), neon, [f - s * 0.16, h - 0.34, z]); S(box(0.1, 0.05, 7.6, 0), neon, [f - s * 0.16, h - 0.56, z]);
      // 끝이 들린 기와지붕
      S(slab(roofLine, 8.9, 0.05, 0.6), M.roof, [x, h, z], [0, H, 0]); for (let q = -4.1; q <= 4.2; q += 1.02) S(rib([[-s * 3.61, 0.17, 0], [-s * 2.5, 0.5, 0], [-s * 1.2, 1.0, 0], [0, 1.6, 0]], 0.1, 0.12), M.tile, [x, h + 0.02, z + q], 0, 0, 0.16);
      S(tube([[0, 0.55, -4.7], [0, 0.12, -3.4], [0, 0, 0], [0, 0.12, 3.4], [0, 0.55, 4.7]], [0.1, 0.2, 0.2, 0.2, 0.1], 4, 6), M.ridge, [x, h + 1.7, z]);
      for (let q = -3; q <= 3; q += 2) lamp([f - s * 1.05, h - 0.4 - (Math.abs(q) < 2 ? 0.1 : 0), z + q], q % 4 ? 0 : 1, 0.9);
      sign(k, i + (s > 0 ? 3 : 0), [f - s * 1.25, h + 1.25, z + 3.9], 1.35, -s * 0.5);
      // 길가 소품: 자동판매기, 실외기, 상자
      const pick = r(); if (pick < 0.3) { vend(f - s * 0.5, z - 4.4, s, (k + 2) % 5); } else if (pick < 0.65) { for (let q = 0; q < 3; q++) S(box(0.75, 0.5, 0.62, 0.04), { c: ['#6a4a2a', '#2c5a78', '#7a3030'][q], m: 0, r: 0.8, w: 0.3 }, [f - s * 0.5, 0.25 + (q > 1 ? 0.5 : 0), z - 4.4 + (q > 1 ? 0 : q * 0.7 - 0.35)], [0, r() * 0.3, 0]); }
      S(box(0.6, 0.65, 1, 0), M.steel, [x + s * 0.6, h + 1.4, z + (r() - 0.5) * 4]);
    }
    // 길을 가로지르는 등불 줄
    for (let i = 0; i < 9; i++) { const z = 4 - i * 15.6, y = 6.6 + (i % 3) * 0.5, C = (t) => [-17 + 34 * t, y - Math.sin(t * Math.PI) * 1.1, z + (i % 2 ? 1 : -1) * (t - 0.5) * 3]; S(tube([0, 0.25, 0.5, 0.75, 1].map((t) => { const q = C(t); return [q[0], q[1], q[2] - z]; }), [0.025, 0.025, 0.025, 0.025, 0.025], 3, 9), M.dark, [0, 0, z]); for (let q = 1; q < 11; q++) { const at = C(q / 11); at[1] -= 0.38; lamp(at, q % 2 ? 0 : 1, 1); } }
    // 홍살문을 닮은 관문과 돌등
    GATES.forEach((z, q) => {
      const glow = { c: NEON[[1, 4, 0, 2][q]], g: 2, w: 0 };
      for (const s of [-1, 1]) { A(turn([[0, 13.2], [0.34, 13.1, 1], [0.46, 12.7], [0.52, 0]], 12), M.red, [s * 16.3, 0, z], UP); A(turn([[0.72, 0.95, 1], [0.9, 0.7], [1.0, 0]], 8), M.stone, [s * 16.3, 0, z], UP); A(turn([[0.56, 2.2], [0.56, 2.05]], 12), glow, [s * 16.3, 0, z], UP); A(turn([[0.54, 9.0], [0.54, 8.85]], 12), glow, [s * 16.3, 0, z], UP); }
      for (const [y, t] of [[11.9, 0.52], [10.3, 0.44]]) { A(box(35.4, t, t * 0.9, 0.08), M.red, [0, y, z]); A(box(32, 0.07, 0.07, 0), glow, [0, y - t * 0.62, z + 0.2]); }
      for (let i = -15; i <= 15; i++) { A(box(0.13, 3.1, 0.13, 0), M.red, [i * 1.04, 11.75, z]); A(gem(0.15, 0.5, 0.1, 4), M.steel, [i * 1.04, 13.35, z], 0, 0, 0.16); }
      A(K.ring(1.3, 0.14, 26, 6), glow, [0, 11.2, z + 0.42]); A(turn([[0, 0.12], [1.16, 0.1, 1], [1.18, -0.1]], 22), M.dark, [0, 11.2, z + 0.36]); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + H, c = Math.cos(a), n = Math.sin(a); A(blob(0.42, 0.42, 0.1, 9, 5), { c: ['#ff2c3c', '#2a7cff', '#ffc02a'][i], g: 1.5, w: 0 }, [c * 0.5, 11.2 + n * 0.5, z + 0.5]); }
    });
    const MOSS = { c: '#4c5058', m: 0, r: 0.95, w: 0.2 };
    for (const { x, z, r: k } of g.map.rocks) {
      A(turn([[k * 0.4, 0.74], [k * 0.62, 0.7, 1], [k * 0.7, 0.6], [k * 0.84, 0.56, 1], [k * 0.98, 0.46], [k * 1.0, 0.2, 1], [k * 1.06, 0.14], [k * 1.08, 0]], 8), M.stone, [x, 0, z], UP); A(turn([[k * 0.46, 1.98], [k * 0.4, 1.86, 1], [k * 0.33, 1.78], [k * 0.31, 1.36], [k * 0.38, 1.32, 1], [k * 0.38, 1.22, 1], [k * 0.32, 1.18], [k * 0.4, 0.84], [k * 0.5, 0.7]], 8), M.stone, [x, 0, z], UP); A(turn([[k * 0.42, 2.32], [k * 0.7, 2.28, 1], [k * 0.74, 2.12], [k * 0.6, 2.02, 1], [k * 0.36, 1.92]], 8), M.stone, [x, 0, z], UP);
      for (let i = 0; i < 8; i++) { const a = (i + 0.5) * H / 2; S(box(k * 0.34, 0.16, 0.05, 0.02), MOSS, [x + Math.cos(a) * k * 0.95, 0.33, z + Math.sin(a) * k * 0.95], [0, H - a, 0], 0, 0.05); } // 받침의 새김
      A(turn([[k * 0.4, 2.95], [k * 0.4, 2.28]], 8), { c: '#ffb04a', g: 1.5, w: 0 }, [x, 0, z], UP); for (let i = 0; i < 4; i++) { const a = i * H + H / 2; A(box(k * 0.2, 0.7, k * 0.2, 0.03), M.stone, [x + Math.cos(a) * k * 0.46, 2.62, z + Math.sin(a) * k * 0.46], [0, -a, 0]); }
      A(turn([[0, 4.1], [k * 0.12, 3.95], [k * 0.14, 3.75], [k * 0.3, 3.6], [k * 0.75, 3.22], [k * 1.12, 3.1, 1], [k * 1.14, 2.98], [k * 0.4, 2.92]], 8), M.stone, [x, 0, z], UP);
    }
    // 뒤편 고층 건물: 창과 층마다의 띠를 셰이더로 그린다
    const bp = [], bu = [], bi = [], tower = (x, z, w, d, y0, h, id) => {
      const X = w / 2, Z = d / 2, q = [[[-X, Z], [X, Z]], [[X, Z], [X, -Z]], [[X, -Z], [-X, -Z]], [[-X, -Z], [-X, Z]]];
      for (const [a, b] of q) { const o = bp.length / 3, L = Math.hypot(a[0] - b[0], a[1] - b[1]); for (const [e, u, y] of [[a, 0, y0], [b, L, y0], [b, L, y0 + h], [a, 0, y0 + h]]) { bp.push(x + e[0], y, z + e[1]); bu.push(u, y - y0, id, h); } bi.push(o, o + 1, o + 2, o, o + 2, o + 3); }
      const o = bp.length / 3; for (const [e, f] of [[-X, Z], [X, Z], [X, -Z], [-X, -Z]]) { bp.push(x + e, y0 + h, z + f); bu.push(-9, -9, id, h); } bi.push(o, o + 1, o + 2, o, o + 2, o + 3);
    };
    for (const s of [-1, 1]) for (let i = 0; i < 20; i++) {
      const z = 20 - i * 8.8, h = 12 + r() * 17, x = s * (29 + r() * 4), id = r() * 97; tower(x, z, 8, 7.4, 0, h, id); if (r() < 0.6) { const e = 3 + r() * 7; tower(x + s, z, 5, 4.6, h, e, id + 3); S(tube([[0, 0, 0], [0, 5, 0]], [0.09, 0.03], 4, 1), M.steel, [x + s, h + e, z]); S(gem(0.18, 0.22, 0.22, 5), { c: '#ff2a3a', g: 2.4, w: 0 }, [x + s, h + e + 5, z]); }
      if (i % 2 && r() < 0.75) sign(Math.floor(r() * 5), Math.floor(r() * 6), [x - s * 4.3, 7 + r() * 5, z + (r() - 0.5) * 3], 2.3, -s * 0.9);
      if (i % 2 === 0) tower(s * (44 + r() * 8), z - 4, 11, 12, 0, 26 + r() * 30, r() * 97);
    }
    A.done();
    const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(bp, 3)); bg.setAttribute('q', new T.Float32BufferAttribute(bu, 4)); bg.setIndex(bi);
    kit.group.add(new T.Mesh(bg, new T.ShaderMaterial({ uniforms: { fog: kit.sky.fog, glow: kit.sky.glow, tM: { value: K.noise } }, vertexShader: 'attribute vec4 q; varying vec4 u; varying float d; varying float y; void main(){ u = q; y = position.y; vec4 w = modelViewMatrix * vec4(position, 1.0); d = -w.z; gl_Position = projectionMatrix * w; }',
      fragmentShader: `uniform vec3 fog; uniform vec3 glow; uniform sampler2D tM; varying vec4 u; varying float d; varying float y; float hs(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){ vec3 base = mix(vec3(0.060, 0.062, 0.120), vec3(0.105, 0.085, 0.135), fract(u.z * 0.37)) * (0.75 + 0.5 * texture2D(tM, u.xy * 0.07).r); base += glow * 0.16 * exp(-y * 0.11) + fog * 0.18; vec3 c = base; if (u.x > -5.0) {
        vec2 sz = vec2(1.15 + 0.5 * fract(u.z * 0.71), 1.65), cell = u.xy / sz, i = floor(cell), f = fract(cell); float aw = fwidth(cell.x), ah = fwidth(cell.y); float wide = step(0.55, fract(u.z * 0.53)); vec2 lo = mix(vec2(0.24, 0.26), vec2(0.06, 0.30), wide);
        float m = smoothstep(lo.x - aw, lo.x + aw, f.x) * smoothstep(1.0 - lo.x + aw, 1.0 - lo.x - aw, f.x) * smoothstep(lo.y - ah, lo.y + ah, f.y) * smoothstep(0.86 + ah, 0.86 - ah, f.y); float lit = hs(i + floor(u.z * 7.0)); float floorLit = step(0.90, hs(vec2(i.y, floor(u.z * 3.0)))); float on = step(0.66, lit) + floorLit * 0.8; float hue = hs(i.yx + u.z);
        vec3 w = hue < 0.68 ? vec3(1.0, 0.76, 0.42) : hue < 0.92 ? vec3(0.56, 0.80, 1.0) : vec3(1.0, 0.42, 0.72); float top = step(1.0, u.w - u.y); vec3 win = mix(vec3(0.030, 0.035, 0.075) + glow * 0.05, w * (0.28 + 0.52 * hs(i * 1.7 + u.z)), clamp(on, 0.0, 1.0)); float far = smoothstep(0.5, 1.3, max(aw, ah)); c = mix(c, mix(win, base + vec3(0.16, 0.12, 0.08), far), max(m, far) * top); c *= 0.86 + 0.14 * smoothstep(0.0, 0.08, f.y); c += glow * 0.35 * smoothstep(0.25, 0.0, u.w - u.y); }
        gl_FragColor = vec4(mix(c, fog, smoothstep(30.0, 175.0, d) * 0.86), 1.0); }` })));
    const qg = new T.BufferGeometry(); qg.setAttribute('position', new T.Float32BufferAttribute(quads.p, 3)); qg.setAttribute('uv', new T.Float32BufferAttribute(quads.uv, 2)); qg.setIndex(quads.i);
    kit.group.add(new T.Mesh(qg, new T.MeshBasicMaterial({ map: signAtlas(), toneMapped: false })));
    // 먼 산과 산 위의 전파탑
    kit.ridge(165, 8, 30, 1.2, '#15132e', 0.85); kit.ridge(115, 0, 17, 4.6, '#1c1838', 0.95);
    const mast = { p: [], c: [], i: [] }, tw = (geo, color, y) => { const P = geo.attributes.position, c = kit.lin(color), o = mast.p.length / 3; for (let k = 0; k < P.count; k++) { mast.p.push(P.getX(k) - 34, P.getY(k) + y, P.getZ(k) - 236); mast.c.push(c.r, c.g, c.b); } if (geo.index) for (const k of geo.index.array) mast.i.push(o + k); else for (let k = 0; k < P.count; k++) mast.i.push(o + k); }; // 여섯 부품을 한 번에 그린다
    tw(new T.CylinderGeometry(1, 2.2, 34, 8), '#54588c', 44); tw(new T.CylinderGeometry(4.6, 3, 4, 12), '#8a8fc8', 62); tw(new T.CylinderGeometry(4.8, 4.8, 0.9, 12), '#ff4ab0', 62.6); tw(new T.CylinderGeometry(3.4, 3.8, 2, 12), '#28c8ff', 65.4); tw(new T.CylinderGeometry(0.3, 0.8, 20, 6), '#7a7fb8', 76); tw(new T.OctahedronGeometry(1.1), '#ff3a4a', 87);
    const tg = new T.BufferGeometry(); tg.setAttribute('position', new T.Float32BufferAttribute(mast.p, 3)); tg.setAttribute('color', new T.Float32BufferAttribute(mast.c, 3)); tg.setIndex(mast.i); kit.group.add(new T.Mesh(tg, new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false })));
    planet(kit, 26, [120, 190, -420], { a: '#e8e2f0', b: '#b0a4c8', air: '#c8b4ff', sun: [-0.5, 0.5, 0.7] });
    stars(kit, 260, 3, 0.5); rain(kit);
  }

  root.NF_SCENERY = { field, canyon, city };
  root.NF_SCENERY_KIT = { bag, strew, scatter, rockGeo, stars, planet, motes, noise, rng, GATES, UP, MOTE }; // 다른 파일의 전장(fps-harbor-scenery.js)도 쓴다
})(window);
