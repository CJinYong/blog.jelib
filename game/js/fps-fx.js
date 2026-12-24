/* 최전선 전투 효과: 불꽃·연기·화염·충격파·땅 자국을 그림 조각으로 모아 그리기 한 번에 끝낸다. 움직임은 셰이더가 계산하고, 새로 생긴 조각만 보낸다.
   껍질 파편은 따로 한 번. 셰이더 안에는 한글 주석을 넣지 않는다 */
(function (root) {
  'use strict';
  const T = root.THREE, K = root.NF_KIT, TAU = Math.PI * 2;
  // 코앞에서 화면을 크게 차지하는 빛·연기·화염·섬광은 옅게 한다 (c.a). 폭발 한가운데서도 적과 조준점이 보이게
  // 조각 종류: 0 불꽃 줄기, 1 빛 알갱이, 2 연기, 3 화염, 4 땅 자국, 5 땅 고리, 6 흙덩이, 7 끈적한 방울, 8 섬광
  const KIND = { spark: 0, glow: 1, smoke: 2, fire: 3, stain: 4, wave: 5, dirt: 6, goo: 7, flash: 8 };
  const VERT = `attribute vec4 a0; attribute vec4 a1; attribute vec4 a2; attribute vec4 a3; uniform float time; varying vec2 u; varying vec4 c; varying vec4 k;
    void main(){ float t = time - a0.w, life = max(a1.w, 0.001), n = t / life; if (t < 0.0 || n >= 1.0) { gl_Position = vec4(0.0, 0.0, 9.0, 1.0); return; }
      float kind = a3.x, drag = max(a3.z, 0.001), seed = a3.w, e = (1.0 - exp(-drag * t)) / drag; vec3 v = a1.xyz * exp(-drag * t) - vec3(0.0, a3.y * t, 0.0); vec3 p = a0.xyz + a1.xyz * e - vec3(0.0, 0.5 * a3.y * t * t, 0.0);
      bool flat_ = kind == 4.0 || kind == 5.0; if (!flat_ && a3.y > 0.0) { if (p.y < 0.05) { p.y = 0.05; v *= 0.15; } }
      u = position.xy; c = vec4(a2.rgb, 1.0); k = vec4(kind, n, seed, t); float s = a2.w;
      if (kind == 2.0) s *= 0.45 + 1.25 * sqrt(n); else if (kind == 3.0) s *= 0.55 + 0.75 * sqrt(n); else if (kind == 1.0) s *= 1.0 - n * 0.75; else if (kind == 5.0) s *= 0.15 + 0.95 * (1.0 - pow(1.0 - n, 2.6)); else if (kind == 8.0) s *= 0.7 + 0.5 * n; else if (kind == 7.0) s *= 1.0 - n * 0.4;
      if (flat_) { float a = seed * 6.2831853, q = cos(a), w = sin(a); vec2 r = mat2(q, w, -w, q) * position.xy * s; gl_Position = projectionMatrix * viewMatrix * vec4(p.x + r.x, p.y, p.z + r.y, 1.0); return; }
      vec4 m = viewMatrix * vec4(p, 1.0); if (kind == 1.0 || kind == 2.0 || kind == 3.0 || kind == 8.0) c.a = 1.0 - 0.85 * smoothstep(0.28, 1.1, s / max(0.4, -m.z));
      if (kind == 0.0 || kind == 7.0) { vec3 w = (viewMatrix * vec4(v, 0.0)).xyz; float l = length(w.xy); vec2 d = l > 0.001 ? w.xy / l : vec2(0.0, 1.0); float len = s * (1.0 + min(l * (kind == 0.0 ? 0.9 : 0.12), kind == 0.0 ? 14.0 : 1.6)); m.xy += d * position.y * len + vec2(d.y, -d.x) * position.x * s * (1.0 - n * 0.6); }
      else { float a = seed * 6.2831853 + (kind == 2.0 || kind == 6.0 ? (seed - 0.5) * t * (kind == 6.0 ? 14.0 : 1.3) : 0.0), q = cos(a), w = sin(a); m.xy += mat2(q, w, -w, q) * position.xy * s; }
      gl_Position = projectionMatrix * m; }`;
  const FRAG = `uniform sampler2D tM; uniform vec3 lit; varying vec2 u; varying vec4 c; varying vec4 k; float puff(vec2 q){ return texture2D(tM, q).r * 0.62 + texture2D(tM, q * 2.7 + 0.3).g * 0.38; }
    void main(){ float kd = floor(k.x + 0.5); float d = length(u), n = k.y, f = 1.0 - n; if (d > 1.0 && kd != 6.0) discard; vec3 col; float a = 0.0;
      if (kd == 0.0) { float w = smoothstep(1.0, 0.0, abs(u.x)) * smoothstep(1.0, 0.1, abs(u.y)); col = mix(c.rgb, vec3(1.0, 0.95, 0.85), smoothstep(0.5, 1.0, w) * f * 0.7) * w * f * 2.0; }
      else if (kd == 1.0) { float w = pow(1.0 - d, 2.0); col = (c.rgb + vec3(0.5) * smoothstep(0.55, 1.0, w)) * w * f * 1.6; }
      else if (kd == 2.0) { float m = puff(u * 0.20 + k.z * 7.0 + n * 0.05), w = smoothstep(1.0, 0.15, d + (0.5 - m) * 1.1) * smoothstep(1.0, 0.72, d); a = w * smoothstep(0.0, 0.14, n) * f * 0.42; col = c.rgb * lit * (0.45 + 1.1 * m + 0.25 * u.y) * a; }
      else if (kd == 3.0) { float m = puff(u * 0.17 + k.z * 5.0 - vec2(0.0, n * 0.10)), w = (1.0 - d + (m - 0.5) * (1.4 - 0.7 * n) - n * 0.62) * smoothstep(1.0, 0.6, d); float b = smoothstep(0.0, 0.34 + 0.2 * n, w); vec3 h = mix(c.rgb * vec3(0.5, 0.26, 0.2), c.rgb * vec3(1.0, 0.86, 0.8), smoothstep(0.05, 0.6, w)); h = mix(h, vec3(1.0, 0.84, 0.52), smoothstep(0.55, 1.05, w) * f); a = b * (0.74 + 0.18 * smoothstep(0.0, 0.5, n)) * smoothstep(1.0, 0.7, n); col = h * b * smoothstep(1.0, 0.35, n) * 0.95; }
      else if (kd == 4.0) { vec4 m = texture2D(tM, u * 0.30 + k.z * 9.0); float w = smoothstep(1.0, 0.45, d + (0.5 - m.r) * 1.2); float hot = smoothstep(0.12, 0.0, n) ; a = w * smoothstep(1.0, 0.6, n) * 0.72; col = c.rgb * a * (0.35 + 0.35 * m.g) + c.rgb * hot * w * 0.8; }
      else if (kd == 5.0) { float r = smoothstep(0.62, 0.95, d) * smoothstep(1.0, 0.95, d); float m = texture2D(tM, vec2(atan(u.y, u.x) * 0.32, d * 0.4 + k.z)).r; col = (c.rgb * r * (0.6 + 0.8 * m) + vec3(1.0) * smoothstep(0.90, 0.95, d) * smoothstep(1.0, 0.965, d) * 0.45) * f * f * 1.8; }
      else if (kd == 6.0) { vec2 q = abs(u); if (q.x + q.y * 0.7 > 0.95) discard; a = smoothstep(1.0, 0.7, n); col = c.rgb * lit * (0.55 + 0.5 * step(0.0, u.x + u.y * 0.4)) * a; }
      else if (kd == 7.0) { float w = smoothstep(1.0, 0.6, d); a = w * smoothstep(1.0, 0.7, n) * 0.9; col = c.rgb * (0.55 + 0.9 * smoothstep(0.6, 0.0, length(u - vec2(-0.2, 0.3)))) * a; }
      else { float w = pow(1.0 - d, 3.0); float ray = pow(max(0.0, 1.0 - abs(u.x) * 6.0), 2.0) * (1.0 - abs(u.y)) + pow(max(0.0, 1.0 - abs(u.y) * 6.0), 2.0) * (1.0 - abs(u.x)); col = (c.rgb * (w * 1.5 + ray * 0.7) + vec3(1.0) * w * w * 0.7) * f * f * 1.2; }
      gl_FragColor = vec4(col, a) * c.a; }`;

  function quads(n) {
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const A = [0, 1, 2, 3].map((k) => { const a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute('a' + k, a); return a; });
    return { g, A };
  }

  function create(scene) {
    K.prepare();
    const N = 1800, L = 160, u = { time: { value: 0 }, tM: { value: K.noise }, lit: { value: new T.Color(0.6, 0.6, 0.65) } };
    const mat = new T.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor });
    const pool = quads(N), live = quads(L), mk = (q, order) => { const m = new T.Mesh(q.g, mat); m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m; };
    const poolMesh = mk(pool, 5), liveMesh = mk(live, 6); for (let i = 0; i < N; i++) pool.A[0].array[i * 4 + 3] = -99; live.g.instanceCount = 0;
    let last = 0, used = 0; // 살아 있는 조각이 없으면 그리지 않고 앞에서부터 다시 채운다
    let next = 0, from = N, to = -1, wrapped = false, time = 1, count = 0;
    const c = new T.Color(), hex = new Map(), tone = (v) => { if (v && v.isColor) return v; if (!hex.has(v)) hex.set(v, new T.Color(v)); return hex.get(v); };
    const write = (A, i, x, y, z, b, vx, vy, vz, life, col, size, kind, grav, drag) => { const o = i * 4; let a = A[0].array; a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = b; a = A[1].array; a[o] = vx; a[o + 1] = vy; a[o + 2] = vz; a[o + 3] = life; a = A[2].array; a[o] = col.r; a[o + 1] = col.g; a[o + 2] = col.b; a[o + 3] = size; a = A[3].array; a[o] = kind; a[o + 1] = grav; a[o + 2] = drag; a[o + 3] = Math.random(); };
    // 조각 하나. o: { v 속도, life, size, grav, drag, delay }
    function one(kind, x, y, z, color, o) {
      const i = next; next++; if (next >= N) { next = 0; wrapped = true; } from = Math.min(from, i); to = Math.max(to, i); used = Math.max(used, i + 1); last = Math.max(last, time + (o.delay || 0) + (o.life || 1)); const v = o.v || [0, 0, 0];
      write(pool.A, i, x, y, z, time + (o.delay || 0), v[0], v[1], v[2], o.life || 1, tone(color), o.size || 0.1, KIND[kind], o.grav || 0, o.drag || 0);
    }
    // n 개를 둥글게(또는 dir 쪽 원뿔로) 뿌린다. o: { speed, life, size, grav, drag, dir, cone, up, jitter }
    function spray(kind, x, y, z, color, n, o) {
      const d = o.dir, sp = o.speed || 0, j = o.jitter || 0;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, w = Math.random() * 2 - 1, q = Math.sqrt(1 - w * w), s = sp * (0.25 + Math.random() * 0.75); let vx = Math.cos(a) * q, vy = w, vz = Math.sin(a) * q;
        if (d) { const cn = o.cone == null ? 0.5 : o.cone; vx = d[0] + vx * cn; vy = d[1] + vy * cn; vz = d[2] + vz * cn; }
        const f = 0.55 + Math.random() * 0.45; one(kind, x + (Math.random() - 0.5) * j, y + (Math.random() - 0.5) * j, z + (Math.random() - 0.5) * j, color, { v: [vx * s, vy * s + (o.up || 0), vz * s], life: (o.life || 1) * f, size: (o.size || 0.1) * (0.65 + Math.random() * 0.7), grav: o.grav, drag: o.drag, delay: o.delay ? Math.random() * o.delay : 0 });
      }
    }

    /* 껍질 파편: 튀어 올라 땅에 구르다 사라진다 */
    const G = 72, shard = K.build([[K.plate(0.5, 0.34, 0.42, 0.75, 1.9, 0.72, 0.16, 5, 3), { c: '#ffffff', m: 0.1, r: 0.4, w: 0 }, [0, -0.3, 0]], [K.plate(0.44, 0.29, 0.37, 0.8, 1.85, 0.66, 0.05, 4, 2), { c: '#59303a', m: 0, r: 0.8, w: 0 }, [0, -0.3, 0], null, [1, 0.94, 1]]]);
    const gibMat = K.material({ scale: 1.4, bump: 0.02 }), gibs = new T.InstancedMesh(shard, gibMat, G), D = Array.from({ length: G }, () => ({ life: 0 })), o3 = new T.Object3D(); let gn = 0, active = 0;
    gibs.frustumCulled = false; scene.add(gibs); gibs.setColorAt(0, c.set('#ffffff')); gibs.count = 0; // 색의 자리는 그때의 개수만큼 잡히므로 개수를 0 으로 하기 전에 잡는다
    function shards(x, y, z, color, n, speed, size, dir) {
      const col = K.lin(color); for (let i = 0; i < n; i++) { const p = D[gn]; gn = (gn + 1) % G; const a = Math.random() * TAU, s = speed * (0.4 + Math.random() * 0.8), k = 0.75 + Math.random() * 0.5; Object.assign(p, { x: x + Math.cos(a) * size * 0.4, y: y + (Math.random() - 0.3) * size, z: z + Math.sin(a) * size * 0.4, vx: Math.cos(a) * s + (dir ? dir[0] * speed * 0.6 : 0), vy: speed * (0.35 + Math.random() * 0.7), vz: Math.sin(a) * s + (dir ? dir[2] * speed * 0.6 : 0), rx: Math.random() * 6, ry: Math.random() * 6, rz: Math.random() * 6, sx: (Math.random() - 0.5) * 16, sy: (Math.random() - 0.5) * 16, size: size * (0.45 + Math.random() * 0.8), life: 1.5 + Math.random() * 1.1, r: col.r * k, g: col.g * k, b: col.b * k }); }
      active = 3;
    }
    function moveShards(dt) {
      active -= dt; if (active <= 0) { gibs.count = 0; return; } let n = 0;
      for (const p of D) { if (p.life <= 0) continue; p.life -= dt; p.vy -= 17 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const fl = p.size * 0.12; if (p.y < fl) { p.y = fl; if (p.vy < -1.2) p.vy *= -0.32; else p.vy = 0; p.vx *= 0.62; p.vz *= 0.62; p.sx *= 0.5; p.sy *= 0.5; } p.rx += p.sx * dt; p.ry += p.sy * dt;
        o3.position.set(p.x, p.y, p.z); o3.rotation.set(p.rx, p.ry, p.rz); o3.scale.setScalar(p.size * Math.min(1, p.life * 2.5)); o3.updateMatrix(); gibs.setMatrixAt(n, o3.matrix); gibs.setColorAt(n, c.setRGB(p.r, p.g, p.b)); n++; }
      gibs.count = n; gibs.instanceMatrix.needsUpdate = true; gibs.instanceColor.needsUpdate = true;
    }

    const api = {
      one, spray, shards,
      // 예전 방식의 호출: 빠르고 무거우면 불꽃 줄기, 느리면 빛 알갱이
      burst(x, y, z, color, n, speed, life, grav) { const fast = speed > 2.5 && grav > 0; spray(fast ? 'spark' : 'glow', x, y, z, color, Math.ceil(n * (fast ? 0.55 : 0.6)), { speed: speed * (fast ? 1.5 : 1), life, size: fast ? 0.022 : 0.1, grav: (grav || 0) * 1.4, drag: fast ? 1.6 : 1.2, up: fast ? speed * 0.35 : 0 }); },
      wave(x, y, z, r, color, life) { one('wave', x, y, z, color, { size: r, life: life || 0.6 }); },
      stain(x, z, r, color, life) { one('stain', x, 0.035 + Math.random() * 0.01, z, color, { size: r, life: life || 9 }); },
      // 매 장면 새로 적는 빛(탄환, 보급품 등)
      begin() { count = 0; },
      put(kind, x, y, z, size, color) { if (count >= L) return; write(live.A, count++, x, y, z, time - 0.001, 0, 0, 0, 1e4, tone(color), size, KIND[kind], 0, 0); live.A[3].array[(count - 1) * 4 + 3] = (count * 0.37) % 1; },
      light(color, k) { u.lit.value.copy(color).multiplyScalar(k); },
      update(dt) {
        moveShards(dt); u.time.value = time;
        if (to >= 0) { for (const a of pool.A) { if (wrapped) { a.updateRange.offset = 0; a.updateRange.count = -1; } else { a.updateRange.offset = from * 4; a.updateRange.count = (to - from + 1) * 4; } a.needsUpdate = true; } from = N; to = -1; wrapped = false; }
        poolMesh.visible = time < last; pool.g.instanceCount = used; if (time >= last) next = used = 0;
        liveMesh.visible = count > 0; live.g.instanceCount = count; for (const a of live.A) { a.updateRange.offset = 0; a.updateRange.count = Math.max(4, count * 4); a.needsUpdate = true; }
        time += dt;
      },
      // 새 판: 남은 조각을 모두 지운다
      clear() { const a = pool.A[0].array; for (let i = 0; i < N; i++) a[i * 4 + 3] = -99; from = 0; to = N - 1; wrapped = true; last = next = used = 0; for (const p of D) p.life = 0; },
    };
    return api;
  }
  root.NF_FX = { create };
})(window);
