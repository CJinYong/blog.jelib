/* 성운 전선 — 전투 효과: 입자, 연기, 파편, 그을음, 탄도, 광선 */
(function (root) {
  'use strict';
  const T = root.THREE, M = root.NF_MODELS, C = root.NF_WORLD.C, TAU = Math.PI * 2;
  const UP = new T.Vector3(0, 1, 0), V = (x, y, z) => new T.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a);

  function puffTexture() { // 뭉게뭉게한 연기 한 덩이
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i / 26) * 34, px = 64 + Math.cos(a) * r, py = 64 + Math.sin(a) * r, s = 30 - r * 0.35, g = x.createRadialGradient(px, py, 0, px, py, s); g.addColorStop(0, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
    return new T.CanvasTexture(c);
  }

  function ringTexture() { // 앞은 또렷하고 뒤는 흐려지는 충격파
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    [[0, 0], [0.55, 0.02], [0.8, 0.16], [0.91, 0.5], [0.945, 1], [0.965, 0.7], [1, 0]].forEach(([k, a]) => g.addColorStop(k, `rgba(255,255,255,${a})`)); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    return new T.CanvasTexture(c);
  }
  function beamTexture() { // 양 끝이 스러지고 결이 있는 광선
    const c = document.createElement('canvas'); c.width = 32; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
    [[0, 0], [0.05, 0.7], [0.12, 1], [0.88, 1], [0.95, 0.7], [1, 0]].forEach(([k, a]) => g.addColorStop(k, `rgba(255,255,255,${a})`)); x.fillStyle = g; x.fillRect(0, 0, 32, 256);
    x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(0,0,0,${0.1 + (i % 4) * 0.06})`; x.fillRect((i * 13) % 32, (i * 71) % 256, 3 + i % 4, 30 + (i * 17) % 50); }
    return new T.CanvasTexture(c);
  }

  /* 입자마다 크기·투명도가 다른 점 구름 */
  function particles(tex, max, additive) {
    const pos = new Float32Array(max * 3), col = new Float32Array(max * 3), info = new Float32Array(max * 2), g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('info', new T.BufferAttribute(info, 2));
    const mat = new T.ShaderMaterial({
      uniforms: { map: { value: tex }, scale: { value: 900 } }, transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending,
      vertexShader: 'attribute vec3 color; attribute vec2 info; uniform float scale; varying vec4 c; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); c = vec4(color, info.y); gl_PointSize = info.x * scale / -p.z; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform sampler2D map; varying vec4 c; void main(){ float a = texture2D(map, gl_PointCoord).a * c.a; if (a < 0.004) discard; gl_FragColor = vec4(c.rgb, a);\n#include <encodings_fragment>\n}',
    });
    const pts = new T.Points(g, mat), data = Array.from({ length: max }, () => ({ life: 0 })), c = new T.Color(); let next = 0, live = 0;
    pts.frustumCulled = false; pts.renderOrder = additive ? 4 : 3;
    return {
      points: pts, mat,
      emit(o) {
        const p = data[next]; next = (next + 1) % max; c.set(o.color).convertSRGBToLinear();
        p.x = o.x; p.y = o.y; p.z = o.z; p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0; p.life = p.max = o.life; p.size = o.size; p.grow = o.grow || 0; p.alpha = o.alpha == null ? 1 : o.alpha; p.gr = o.gravity || 0; p.drag = o.drag || 0;
        const k = o.power || 1; p.r = c.r * k; p.g = c.g * k; p.b = c.b * k; live = Math.max(live, 1);
      },
      update(dt) {
        if (!live) return; let n = 0;
        for (let i = 0; i < max; i++) {
          const p = data[i], j = i * 3;
          if (p.life <= 0) { if (info[i * 2 + 1]) { info[i * 2] = info[i * 2 + 1] = 0; pos[j + 1] = -9999; } continue; }
          n++; p.life -= dt; const d = Math.max(0, 1 - p.drag * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.gr * dt;
          p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 1.5) { p.y = 1.5; p.vy *= -0.3; }
          const k = Math.max(0, p.life / p.max);
          pos[j] = p.x; pos[j + 1] = p.y; pos[j + 2] = p.z; col[j] = p.r; col[j + 1] = p.g; col[j + 2] = p.b;
          info[i * 2] = p.size + p.grow * (1 - k); info[i * 2 + 1] = p.alpha * (additive ? k : Math.min(1, k * 1.6) * Math.min(1, (1 - k) * 8));
        }
        live = n; for (const a of ['position', 'color', 'info']) g.attributes[a].needsUpdate = true;
      },
      clear() { for (const p of data) p.life = 0; live = 1; },
    };
  }

  /* 튀고 구르다 가라앉는 조각 */
  function debris(scene, geo, mat, max) {
    const m = new T.InstancedMesh(geo, mat, max), list = Array.from({ length: max }, () => ({ life: 0 })), o = new T.Object3D(), c = new T.Color(); let next = 0, live = true;
    m.castShadow = true; m.frustumCulled = false; for (let i = 0; i < max; i++) { o.position.y = -999; o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c); } scene.add(m);
    return {
      throw(x, y, z, color, n, speed, size) {
        live = true;
        for (let i = 0; i < n; i++) { const p = list[next], a = Math.random() * TAU, s = speed * rnd(0.35, 1); Object.assign(p, { x, y, z, vx: Math.cos(a) * s, vy: speed * rnd(0.5, 1.4), vz: Math.sin(a) * s, rx: rnd(0, 6), ry: rnd(0, 6), sx: rnd(-9, 9), sy: rnd(-9, 9), size: size * rnd(0.5, 1.3), life: rnd(1.6, 2.8) }); m.setColorAt(next, c.set(color).convertSRGBToLinear().multiplyScalar(rnd(0.22, 0.75))); next = (next + 1) % max; }
        m.instanceColor.needsUpdate = true;
      },
      update(dt) {
        if (!live) return; live = false;
        for (let i = 0; i < max; i++) {
          const p = list[i]; if (p.life <= -1) continue; live = true; p.life -= dt;
          p.vy -= 520 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
          const floor = p.size * 0.4; if (p.y < floor) { p.y = floor; p.vy = p.vy < -40 ? -p.vy * 0.35 : 0; p.vx *= 0.6; p.vz *= 0.6; p.sx *= 0.6; p.sy *= 0.6; }
          p.rx += p.sx * dt; p.ry += p.sy * dt; o.position.set(p.x, p.y, p.z); o.rotation.set(p.rx, p.ry, 0); o.scale.setScalar(p.life <= 0 ? 0.0001 : p.size * Math.min(1, p.life * 2)); if (p.life <= 0) p.life = -1;
          o.updateMatrix(); m.setMatrixAt(i, o.matrix);
        }
        m.instanceMatrix.needsUpdate = true;
      },
      clear() { for (const p of list) p.life = Math.min(p.life, 0); live = true; },
    };
  }

  /* 바닥에 남는 자국 */
  function marks(scene, tex, max) {
    const g = new T.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
    const m = new T.InstancedMesh(g, new T.MeshBasicMaterial({ map: tex, color: 0x000000, transparent: true, opacity: 0.62, depthWrite: false }), max), list = Array.from({ length: max }, () => ({ life: 0 })), o = new T.Object3D(); let next = 0;
    m.frustumCulled = false; m.renderOrder = 1; o.scale.setScalar(0.0001); o.updateMatrix(); for (let i = 0; i < max; i++) m.setMatrixAt(i, o.matrix); scene.add(m);
    return {
      put(x, z, size, life) { Object.assign(list[next], { x, z, size, life: life || 14, rot: Math.random() * TAU }); next = (next + 1) % max; },
      update(dt) { let any = false; for (let i = 0; i < max; i++) { const p = list[i]; if (p.life <= 0) continue; any = true; p.life -= dt; const s = p.size * Math.max(0.0001, Math.min(1, p.life / 3)); o.position.set(p.x, 1.1 + i * 0.006, p.z); o.rotation.set(0, p.rot, 0); o.scale.set(s, 1, s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } if (any) m.instanceMatrix.needsUpdate = true; },
      clear() { for (const p of list) p.life = Math.min(p.life, 0.001); },
    };
  }

  function create(scene, dot) {
    const spark = particles(dot, 2200, true), smoke = particles(puffTexture(), 700, false); scene.add(spark.points, smoke.points);
    const chunkGeo = M.G.cbox(1.5, 1, 1.2, { kx: 0.7, kz: 0.8, c: 0.2 }), shardGeo = M.G.shard(0.55, 2.4, 5, 0.35);
    const chunks = debris(scene, chunkGeo, new T.MeshStandardMaterial({ roughness: 0.6, metalness: 0.4, flatShading: true }), 220);
    const shards = debris(scene, shardGeo, new T.MeshStandardMaterial({ roughness: 0.1, metalness: 0.2, flatShading: true, emissive: C('#6a3aa8'), emissiveIntensity: 0.35 }), 180);
    const scorch = marks(scene, dot, 48);
    const geo = { ring: new T.PlaneGeometry(2.1, 2.1), disc: new T.CircleGeometry(1, 40), beam: new T.CylinderGeometry(1, 1, 1, 10, 1, true), ball: new T.IcosahedronGeometry(1, 2), swipe: new T.RingGeometry(0.62, 1, 24, 1, -0.9, 1.8), spike: M.G.shard(1, 1, 5, 0.25) };
    const tex = { ring: ringTexture(), beam: beamTexture() }; let effects = []; const opt = { shake: 1, calm: false }, out = { spark, smoke, chunks, shards, scorch, opt, shake: 0 };

    const glow = (color, opacity, map) => new T.MeshBasicMaterial({ map: map || null, color: C(color), transparent: true, opacity: opacity == null ? 1 : opacity, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false });
    const effect = (mesh, life, update) => { scene.add(mesh); effects.push({ mesh, life, max: life, update }); update(0); return mesh; };
    const orb = (color, size) => { const s = new T.Sprite(new T.SpriteMaterial({ map: dot, color: C(color), transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false })); s.scale.set(size, size, 1); return s; };
    out.effect = effect; out.glow = glow; out.geo = geo;
    out.jolt = (v) => { out.shake = Math.max(out.shake, v * opt.shake); };

    out.burst = (x, y, z, color, n, speed, life, gravity, size) => { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, u = Math.random(), s = speed * rnd(0.3, 1); spark.emit({ x, y, z, vx: Math.cos(a) * s * (1 - u * 0.5), vy: u * s, vz: Math.sin(a) * s * (1 - u * 0.5), life: life * rnd(0.5, 1), size: (size || 9) * rnd(0.6, 1.3), color, gravity: gravity || 0, drag: 1.5, power: 1.6 }); } };
    out.puff = (x, y, z, color, n, o) => { o = o || {}; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = (o.speed || 20) * Math.random(); smoke.emit({ x: x + Math.cos(a) * (o.spread || 6), y: y + Math.random() * 6, z: z + Math.sin(a) * (o.spread || 6), vx: Math.cos(a) * s, vy: (o.rise || 22) * rnd(0.5, 1.2), vz: Math.sin(a) * s, life: (o.life || 1.2) * rnd(0.7, 1.2), size: (o.size || 22) * rnd(0.7, 1.2), grow: o.grow || 34, color, alpha: o.alpha || 0.42, drag: 1.4 }); } };
    out.shockwave = (x, z, r, color, life, y) => { const m = new T.Mesh(geo.ring, glow(color, 1, tex.ring)); m.rotation.x = -Math.PI / 2; m.position.set(x, y || 4, z); return effect(m, life, (k) => { const e = 1 - (1 - k) * (1 - k), s = r * (0.15 + e * 0.9); m.scale.set(s, s, 1); m.material.opacity = (1 - k * k) * 0.95; }); };
    out.flash = (x, y, z, color, size, life) => { if (opt.calm) size *= 0.45; const s = orb(color, size), top = Math.min(1, 130 / size) * (opt.bright ? 0.7 : 1); s.position.set(x, y, z); return effect(s, life || 0.12, (k) => { const q = size * (1 - k * 0.5); s.scale.set(q, q, 1); s.material.opacity = (1 - k) * top; }); }; // 큰 번쩍임은 옅게: 밝은 눈밭에서 화면이 하얗게 날아가지 않도록
    out.laser = (a, b, w, color, life) => { const m = new T.Mesh(geo.beam, glow(color, 0.9, tex.beam)), d = b.clone().sub(a), len = d.length() || 1; m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(UP, d.normalize()); return effect(m, life, (k) => { const q = w * (1 - k) + 0.15; m.scale.set(q, len, q); m.material.opacity = 1 - k * 0.7; }); };
    out.lightning = (a, b, color, life) => { const n = 5; let p = a; for (let i = 1; i <= n; i++) { const q = a.clone().lerp(b, i / n); if (i < n) q.add(V(rnd(-9, 9), rnd(-7, 9), rnd(-9, 9))); out.laser(p, q, 1.5, color, life); out.laser(p, q, 0.5, '#ffffff', life); p = q; } };
    out.explosion = (x, z, r, color, o) => {
      o = o || {}; const y = o.y || 12;
      out.burst(x, y, z, color, Math.min(70, 10 + r * 0.7), 90 + r * 1.8, 0.7, 240, 8); out.burst(x, y, z, '#ffb35a', Math.min(40, r * 0.5), 60 + r, 0.45, 60, 13);
      out.puff(x, y * 0.6, z, o.smoke || '#3a3640', Math.min(14, 3 + r * 0.14), { size: 14 + r * 0.45, grow: 26 + r * 0.8, spread: r * 0.35, speed: 18 + r * 0.5, rise: 26, life: 1.1, alpha: 0.5 });
      out.shockwave(x, z, r * 1.5 + 8, color, 0.42); out.flash(x, 18, z, color, r * 3 + 24, 0.22); if (r > 18) scorch.put(x, z, r * 2.1);
    };
    // 휘두르기 자국
    out.swipe = (x, z, yaw, r, color) => { const m = new T.Mesh(geo.swipe, glow(color, 0.85)); m.rotation.set(-Math.PI / 2, 0, yaw); m.position.set(x, 15, z); effect(m, 0.2, (k) => { const s = r * (0.7 + k * 0.5); m.scale.set(s, s, 1); m.material.opacity = (1 - k) * 0.85; m.rotation.z = yaw + 0.5 - k; }); };
    // 탄: style 은 tracer(직선) / shell(곡사) / glob(산성) / beam(광선) / arc(번개)
    out.shoot = (style, a, b, color, big) => {
      if (style === 'beam') { out.laser(a, b, big ? 4 : 2.1, color, big ? 0.3 : 0.2); out.laser(a, b, big ? 1 : 0.55, color, big ? 0.26 : 0.16); out.flash(a.x, a.y, a.z, color, big ? 44 : 24, 0.14); hit('beam'); return; }
      if (style === 'arc') { out.lightning(a, b, color, 0.18); out.flash(a.x, a.y, a.z, color, 46, 0.16); hit('arc'); return; }
      const d = b.clone().sub(a), len = d.length() || 1, arc = style === 'shell' ? 26 + len * 0.22 : style === 'glob' ? 14 + len * 0.1 : 0, life = style === 'tracer' ? Math.max(0.06, len / 2600) : 0.16 + len / 900;
      const mesh = style === 'tracer' ? new T.Mesh(geo.beam, glow(color, 1)) : new T.Mesh(geo.ball, new T.MeshBasicMaterial({ color: C(style === 'shell' ? '#ffcf8a' : color).multiplyScalar(1.3), toneMapped: false }));
      const size = style === 'tracer' ? 1 : big ? 4.2 : 2.8; if (style === 'tracer') mesh.quaternion.setFromUnitVectors(UP, d.clone().normalize());
      out.flash(a.x, a.y, a.z, style === 'glob' ? color : '#ffd9a0', style === 'tracer' ? 22 : 40, 0.08);
      if (style === 'shell') out.puff(a.x, a.y, a.z, '#8a8694', 4, { size: 12, grow: 26, life: 0.6, speed: 26, rise: 10, alpha: 0.4 });
      effect(mesh, life, (k) => {
        const y = Math.sin(k * Math.PI) * arc; mesh.position.copy(a).addScaledVector(d, Math.min(1, k)); mesh.position.y += y;
        if (style === 'tracer') mesh.scale.set(big ? 1.6 : 0.9, Math.min(30, len * 0.4), big ? 1.6 : 0.9);
        else { mesh.scale.setScalar(size * (1 + Math.sin(k * 40) * 0.12)); if (k > 0) { const p = mesh.position; if (style === 'shell') smoke.emit({ x: p.x, y: p.y, z: p.z, life: 0.55, size: 8, grow: 14, color: '#75717f', alpha: 0.35 }); spark.emit({ x: p.x, y: p.y, z: p.z, vx: rnd(-8, 8), vz: rnd(-8, 8), life: 0.28, size: size * 2.6, color: style === 'shell' ? '#ff9a3a' : color, gravity: style === 'glob' ? 120 : 0 }); } }
      }).userData.end = () => hit(style);
      function hit(s) {
        if (s === 'shell') { out.explosion(b.x, b.z, big ? 26 : 16, '#ffa040'); out.chunks.throw(b.x, 4, b.z, '#4a4658', 5, 90, 3); return; }
        if (s === 'glob') { out.burst(b.x, b.y, b.z, color, big ? 26 : 12, big ? 120 : 80, 0.5, 260, 8); out.puff(b.x, 6, b.z, '#5d8a2a', 2, { size: 12, grow: 22, life: 0.7, alpha: 0.3 }); const m = new T.Mesh(geo.disc, glow(color, 0.4)); m.rotation.x = -Math.PI / 2; m.position.set(b.x, 1.9, b.z); effect(m, 1.1, (k) => { const q = (big ? 26 : 12) * (0.6 + k * 0.4); m.scale.set(q, q, 1); m.material.opacity = 0.4 * (1 - k); }); return; }
        if (s === 'beam') { out.burst(b.x, b.y, b.z, color, big ? 18 : 7, big ? 110 : 70, 0.35, 60, 8); if (big) out.shockwave(b.x, b.z, 34, color, 0.3); return; }
        out.burst(b.x, b.y, b.z, s === 'arc' ? color : '#ffd9a0', big ? 14 : 5, 90, 0.25, 160, 6);
      }
    };
    // 땅에서 솟는 수정 창
    out.spikes = (x, z, n, r, color, h) => { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, d = r * Math.sqrt(Math.random()), m = new T.Mesh(geo.spike, new T.MeshStandardMaterial({ color: C(color), emissive: C(color), emissiveIntensity: 0.22, roughness: 0.25, metalness: 0.1, transparent: true, flatShading: true })), s = rnd(4, 8), hh = h * rnd(0.6, 1.2); m.position.set(x + Math.cos(a) * d, 0, z + Math.sin(a) * d); m.rotation.set(rnd(-0.35, 0.35), rnd(0, 6), rnd(-0.35, 0.35)); effect(m, rnd(0.5, 0.8), (k) => { const up = Math.min(1, k * 6); m.scale.set(s, hh * up + 0.01, s); m.position.y = hh * up * 0.25; m.material.opacity = Math.min(1, (1 - k) * 2.5); }); } };

    out.update = (dt) => {
      for (let i = effects.length - 1; i >= 0; i--) {
        const e = effects[i]; e.life -= dt;
        if (e.life <= 0) { effects.splice(i, 1); scene.remove(e.mesh); if (e.mesh.userData.end) e.mesh.userData.end(); e.mesh.material.dispose(); } else e.update(1 - e.life / e.max);
      }
      spark.update(dt); smoke.update(dt); chunks.update(dt); shards.update(dt); scorch.update(dt); out.shake = Math.max(0, out.shake - dt * 30);
    };
    out.clear = () => { for (const e of effects) { scene.remove(e.mesh); e.mesh.material.dispose(); } effects = []; spark.clear(); smoke.clear(); chunks.clear(); shards.clear(); scorch.clear(); out.shake = 0; };
    out.resize = (h, fov) => { spark.mat.uniforms.scale.value = smoke.mat.uniforms.scale.value = h / (2 * Math.tan(fov * Math.PI / 360)); };
    return out;
  }
  root.NF_FX = { create };
})(window);
