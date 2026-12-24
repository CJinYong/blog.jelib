/* 성운 전선 — Three.js 3D 렌더러 */
(function (root) {
  'use strict';
  const T = root.THREE, S = root.NF_SIM, M = root.NF_MODELS, W3 = root.NF_WORLD, C = W3.C;
  const TEAM = ['#39d6ff', '#ff4a56', '#ffb84a'];
  // 상대 진영은 같은 종족이라도 한눈에 구별되는 붉은 계열로 칠한다
  const FOE = { iron: '#b5403a', spore: '#c0602a', crystal: '#d8407c' }, ALLY = { iron: '#3f86d8', spore: '#6fb53a', crystal: '#a56bf0' };
  const X = (x) => x - S.W / 2, Z = (y) => y - S.LANE_Y;
  const TAU = Math.PI * 2;
  let renderer, scene, camera, sun, overlay, octx, rec = new Map(), effects = [], game = null, time = 0;
  let slotMeshes = [], selRing, selRange, moveMark, telegraphs = [], particles, shake = 0;
  const geo = {};
  let bloom = null, useBloom = true, world = null, blobs = null;
  const v = new T.Vector3(), ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0);

  function addMat(color, opacity) {
    return new T.MeshBasicMaterial({ color: C(color), transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false });
  }
  function ringMesh(r0, r1, color, opacity) {
    const m = new T.Mesh(new T.RingGeometry(r0, r1, 48), addMat(color, opacity));
    m.rotation.x = -Math.PI / 2;
    return m;
  }

  function glowTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, '#fff'); g.addColorStop(0.3, 'rgba(255,255,255,.65)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(c);
  }

  function makeParticles(tex) {
    const N = 2000, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    const pts = new T.Points(g, new T.PointsMaterial({ size: 17, map: tex, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
    pts.frustumCulled = false;
    const data = Array.from({ length: N }, () => ({ life: 0 }));
    let next = 0;
    const c = new T.Color();
    return {
      points: pts,
      burst(x, y, z, color, n, speed, life, gravity) {
        c.set(color).convertSRGBToLinear();
        for (let i = 0; i < n; i++) {
          const p = data[next]; next = (next + 1) % N;
          const a = Math.random() * TAU, u = Math.random(), s = speed * (0.3 + Math.random() * 0.7);
          Object.assign(p, { x, y, z, vx: Math.cos(a) * s * (1 - u * 0.5), vy: u * s, vz: Math.sin(a) * s * (1 - u * 0.5), life: life * (0.5 + Math.random() * 0.5), max: life, r: c.r, g: c.g, b: c.b, gr: gravity || 0 });
        }
      },
      update(dt) {
        for (let i = 0; i < N; i++) {
          const p = data[i];
          if (p.life <= 0) { col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0; pos[i * 3 + 1] = -999; continue; }
          p.life -= dt; p.vy -= p.gr * dt; p.x += p.vx * dt; p.y = Math.max(1, p.y + p.vy * dt); p.z += p.vz * dt;
          const k = Math.max(0, p.life / p.max);
          pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
          col[i * 3] = p.r * k; col[i * 3 + 1] = p.g * k; col[i * 3 + 2] = p.b * k;
        }
        g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
      },
    };
  }

  /* 발밑 그림자 얼룩: 유닛이 바닥에 붙어 보이게 한다 */
  function makeBlobs(tex) {
    const g = new T.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
    const m = new T.InstancedMesh(g, new T.MeshBasicMaterial({ map: tex, color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 400), mat = new T.Matrix4();
    m.frustumCulled = false; m.renderOrder = 1; m.count = 0;
    return { mesh: m, begin() { m.count = 0; }, put(x, z, size) { if (m.count >= 400) return; mat.makeScale(size, 1, size); mat.setPosition(x, 1.3, z); m.setMatrixAt(m.count++, mat); }, end() { m.instanceMatrix.needsUpdate = true; } };
  }

  function init(canvas, over) {
    renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.outputEncoding = T.sRGBEncoding;
    overlay = over; octx = over.getContext('2d');
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(40, 1, 120, 6000); // 가까운 한계를 크게: 빛 번짐 버퍼의 16비트 깊이에서도 바닥 무늬가 겹쳐 떨리지 않는다
    sun = new T.DirectionalLight('#ffffff', 2.4);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -800, right: 800, top: 600, bottom: -600, near: 100, far: 2000 });
    sun.shadow.camera.updateProjectionMatrix(); sun.shadow.bias = -0.0012; sun.shadow.normalBias = 1.6;
    scene.add(sun, sun.target);
    for (const t of [0, 1]) { const l = new T.PointLight(C(TEAM[t]), 1.6, 520, 1.6); l.position.set(X(S.BASE_X[t]), 120, 0); scene.add(l); }
    try { bloom = root.NF_BLOOM.create(renderer, { threshold: 0.9, strength: 0.35 }); } catch (e) { bloom = null; console.warn(e); }
    M.glowMat.toneMapped = false;
    const tex = glowTexture(); geo.tex = tex;
    blobs = makeBlobs(W3.softDot()); scene.add(blobs.mesh);
    particles = makeParticles(tex); scene.add(particles.points);
    geo.ball = new T.IcosahedronGeometry(1, 1);
    geo.beam = new T.CylinderGeometry(1, 1, 1, 10, 1, true);
    geo.ring = new T.RingGeometry(0.8, 1, 48);
    geo.dome = new T.IcosahedronGeometry(1, 2);
    selRing = ringMesh(34, 39, '#ffd24a', 0.9); selRange = ringMesh(0.97, 1, '#ffd24a', 0.6); moveMark = ringMesh(9, 13, '#4ee1ff', 0.9);
    selRing.visible = selRange.visible = moveMark.visible = false;
    scene.add(selRing, selRange, moveMark);
  }

  function setQuality(high) {
    useBloom = high;
    renderer.shadowMap.enabled = high; sun.castShadow = high;
    scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
  }

  // 전장이 바뀔 때만 지형을 새로 만든다
  function setWorld(g) {
    const info = { theme: 'plain', bushes: S.BUSHES, pit: S.PIT, slots: g.slots }, key = info.theme;
    if (world && world.key === key) return;
    if (world) world.dispose();
    world = W3.build(scene, renderer, info); world.key = key;
    sun.color.copy(C(world.theme.sun)); sun.intensity = world.theme.sunPower;
  }
  // 영토 경계 = 양쪽에서 가장 앞에 살아 있는 건물의 가운데
  function border(g) {
    const front = [S.BASE_X[0], S.BASE_X[1]];
    for (const f of g.forts) if (f.hp > 0) front[f.team] = f.team === 0 ? Math.max(front[0], f.x) : Math.min(front[1], f.x);
    return X((front[0] + front[1]) / 2);
  }

  // 유닛이 사라질 때 그 유닛만 쓰던 재질(방어막)을 정리
  function forget(r) { if (r.dome) r.dome.material.dispose(); scene.remove(r.group); }

  function reset(g) {
    game = g; time = 0; shake = 0; setWorld(g);
    for (const r of rec.values()) forget(r);
    rec = new Map();
    for (const e of effects) { scene.remove(e.mesh); e.mesh.material.dispose(); }
    effects = [];
    for (const m of slotMeshes.concat(telegraphs)) {
      scene.remove(m);
      m.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    }
    telegraphs = [];
    slotMeshes = g.slots.map((sl) => {
      const grp = new T.Group(), col = sl.team === 0 ? TEAM[0] : TEAM[1];
      grp.add(ringMesh(22, 26, col, sl.team === 0 ? 0.8 : 0.2));
      if (sl.team === 0) for (const rot of [0, Math.PI / 2]) { const bar = new T.Mesh(new T.PlaneGeometry(22, 5), addMat(col, 0.8)); bar.rotation.set(-Math.PI / 2, 0, rot); grp.add(bar); }
      grp.position.set(X(sl.x), 2, Z(sl.y)); scene.add(grp); return grp;
    });
  }

  /* ---- 카메라 ---- */
  function resize(view) {
    renderer.setPixelRatio(view.dpr); renderer.setSize(view.cw, view.ch, false);
    overlay.width = view.cw * view.dpr; overlay.height = view.ch * view.dpr;
    camera.aspect = view.cw / view.ch;
    camera.setViewOffset(view.cw, view.ch, 0, (view.bottom - view.top) / 2, view.cw, view.ch);
    camera.updateProjectionMatrix();
    if (bloom) bloom.resize(Math.round(view.cw * view.dpr), Math.round(view.ch * view.dpr));
  }
  function distance(view) {
    const tan = Math.tan(20 * Math.PI / 180);
    const byH = 500 / (2 * tan), byW = (view.cw < view.ch ? 560 : 860) / (2 * tan * (view.cw / view.ch));
    return Math.min(1500, Math.max(byH, byW)) * view.zoom;
  }
  const unitsPerPixel = (view) => (2 * distance(view) * Math.tan(20 * Math.PI / 180)) / view.ch;
  function aimCamera(view) {
    const d = distance(view), tx = X(view.cam);
    const sx = shake * (Math.random() - 0.5), sy = shake * (Math.random() - 0.5);
    camera.position.set(tx + sx, d * 0.8 + sy, d * 0.6 - 5);
    camera.lookAt(tx + sx, sy, -5);
    camera.updateMatrixWorld();
    sun.position.set(tx - 300, 700, 380); sun.target.position.set(tx, 0, 0);
  }
  function project(view, x, y, h) {
    v.set(X(x), h || 0, Z(y)).project(camera);
    return { x: (v.x + 1) / 2 * view.cw, y: (1 - v.y) / 2 * view.ch, front: v.z < 1 };
  }
  function toWorld(view, px, py) {
    ray.setFromCamera({ x: px / view.cw * 2 - 1, y: 1 - py / view.ch * 2 }, camera);
    if (!ray.ray.intersectPlane(plane, v)) return { x: view.cam, y: S.LANE_Y };
    return { x: v.x + S.W / 2, y: v.z + S.LANE_Y };
  }

  /* ---- 효과 ---- */
  function effect(mesh, life, update) { scene.add(mesh); effects.push({ mesh, life, max: life, update }); }
  function orb(color, size) { const s = new T.Sprite(new T.SpriteMaterial({ map: geo.tex, color: C(color), toneMapped: false, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); s.scale.set(size, size, 1); return s; }
  function shockwave(x, z, r, color, life) {
    const m = new T.Mesh(geo.ring, addMat(color, 1)); m.rotation.x = -Math.PI / 2; m.position.set(x, 4, z);
    effect(m, life, (k) => { const s = r * (0.2 + k * 0.85); m.scale.set(s, s, 1); m.material.opacity = 1 - k; });
  }
  function laser(a, b, w, color, life) {
    const m = new T.Mesh(geo.beam, addMat(color, 0.9)), dir = b.clone().sub(a), len = dir.length();
    m.position.copy(a).addScaledVector(dir, 0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
    effect(m, life, (k) => { m.scale.set(w * (1 - k) + 0.3, len, w * (1 - k) + 0.3); m.material.opacity = 1 - k * 0.7; });
  }
  function explosion(x, z, r, color) {
    particles.burst(x, 14, z, color, Math.min(120, 14 + r), 90 + r * 1.6, 0.7, 220);
    particles.burst(x, 14, z, '#ffb35a', Math.min(60, r * 0.6), 60 + r, 0.5, 80);
    shockwave(x, z, r * 1.6 + 10, color, 0.4);
    const flash = orb(color, r * 3.2 + 20); flash.position.set(x, 20, z);
    effect(flash, 0.3, (k) => { flash.material.opacity = 1 - k; });
  }
  function nearestRec(x, z) {
    let best = null, bd = 14;
    for (const r of rec.values()) { const d = Math.hypot(r.group.position.x - x, r.group.position.z - z); if (d < bd) { bd = d; best = r; } }
    return best;
  }

  function spawnFx(f, view) {
    const col = TEAM[f.team] || '#ffffff', x = X(f.x), z = Z(f.y);
    if (f.type === 'shot' || f.type === 'slash') {
      const src = nearestRec(x, z), tx = X(f.tx), tz = Z(f.ty);
      if (src) { src.aim = Math.atan2(-(tz - z), tx - x); src.aimT = 0.6; src.recoil = 0.18; }
      if (f.type === 'slash') { particles.burst(tx, 16, tz, '#ffffff', 5, 90, 0.22); particles.burst(tx, 16, tz, col, 3, 60, 0.3); return; }
      const h0 = src && src.building ? 62 * src.group.scale.x : 22;
      const bolt = orb(col, f.big ? 30 : 15), core = orb('#ffffff', f.big ? 13 : 7); bolt.add(core);
      core.scale.set(0.45, 0.45, 1);
      const arc = f.big ? 55 : 0;
      effect(bolt, f.big ? 0.26 : 0.14, (k) => {
        bolt.position.set(x + (tx - x) * k, h0 + (16 - h0) * k + Math.sin(k * Math.PI) * arc, z + (tz - z) * k);
        particles.burst(bolt.position.x, bolt.position.y, bolt.position.z, col, 1, 8, 0.18);
        if (k >= 0.95) particles.burst(tx, 16, tz, col, f.big ? 16 : 4, f.big ? 120 : 60, 0.3, 120);
      });
    } else if (f.type === 'beam') {
      const a = new T.Vector3(x, 30, z), b = new T.Vector3(X(f.tx), 22, Z(f.ty));
      laser(a, b, f.w * 0.55, col, 0.35); laser(a, b, f.w * 0.18, '#ffffff', 0.3);
      for (let i = 0; i <= 14; i++) particles.burst(x + (b.x - x) * i / 14, 25, z + (b.z - z) * i / 14, col, 4, 70, 0.45);
    } else if (f.type === 'blast') {
      explosion(x, z, f.r * 0.6, col); shockwave(x, z, f.r, col, 0.55);
      if (f.r >= 85) {
        laser(new T.Vector3(x, 700, z), new T.Vector3(x, 0, z), f.r * 0.3, col, 0.5);
        laser(new T.Vector3(x, 700, z), new T.Vector3(x, 0, z), f.r * 0.1, '#ffffff', 0.45);
        shake = Math.max(shake, 9);
      }
    } else if (f.type === 'die') {
      explosion(x, z, f.r, col);
      if (f.r >= 20) { explosion(x + 20, z - 10, f.r * 1.4, '#ff9b3a'); explosion(x - 18, z + 14, f.r, '#ffd27a'); particles.burst(x, 40, z, '#ffd27a', 140, 280, 1.3, 240); shake = Math.max(shake, f.r * 0.6); }
    } else if (f.type === 'level') { particles.burst(x, 10, z, '#ffd24a', 60, 100, 1, -60); shockwave(x, z, 70, '#ffd24a', 0.7); }
  }

  /* ---- 매 프레임 ---- */
  function sync(g, view, dt) {
    const seen = new Set();
    blobs.begin();
    for (const e of g.ents) {
      if (e.hp <= 0) continue;
      seen.add(e.id);
      let r = rec.get(e.id);
      if (!r) {
        const side = g.sides[e.team];
        const color = side && (e.team === 0 ? ALLY : FOE)[side.key];
        const building = e.armor === 'building';
        r = e.kind === 'boss' ? M.boss() : building ? M.building(side.key, e.kind, e.type || (e.kind === 'core' ? (side.key === 'iron' ? 'gun' : side.key === 'spore' ? 'pod' : 'prism') : { iron: 'gun', spore: 'thorn', crystal: 'prism' }[side.key]), color, e.team)
          : M.mobile(side.key, e.type, color, e.team, e.kind === 'hero');
        r.building = building; r.yaw = e.team === 1 ? Math.PI : 0; r.px = e.x; r.py = e.y; r.walk = 0; r.aimT = 0; r.recoil = 0; r.scale = r.group.scale.x; r.born = e.kind === 'unit' || e.kind === 'turret' ? 0 : 1;
        r.group.position.set(X(e.x), 0, Z(e.y));
        if (building) {
          r.dome = new T.Mesh(geo.dome, addMat(TEAM[e.team], 0.09)); r.dome.scale.setScalar(52); r.dome.position.y = 30; r.group.add(r.dome);
          if (e.kind === 'turret') shockwave(X(e.x), Z(e.y), 55, TEAM[e.team], 0.5);
        }
        scene.add(r.group); rec.set(e.id, r);
      }
      const visible = !e.dead && S.visibleTo(g, 0, e);
      r.group.visible = visible;
      if (!visible) continue;
      const dx = e.x - r.px, dy = e.y - r.py, moved = Math.hypot(dx, dy);
      r.px = e.x; r.py = e.y;
      r.group.position.x = X(e.x); r.group.position.z = Z(e.y);
      r.born = Math.min(1, r.born + dt * 4);
      r.aimT -= dt; r.recoil = Math.max(0, r.recoil - dt);
      blobs.put(X(e.x), Z(e.y), (r.building ? (e.kind === 'core' ? 190 : e.kind === 'tower' ? 128 : 88) : e.r * 4.2) * r.born);
      let want = r.yaw;
      if (r.aimT > 0) want = r.aim; else if (moved > 0.05) want = Math.atan2(-dy, dx);
      let diff = ((want - r.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI;
      r.yaw += diff * Math.min(1, dt * 14);
      if (r.building) {
        r.group.scale.setScalar(r.scale * r.born * (1 + ((e.lv || 1) - 1) * 0.14));
        if (r.turret) r.turret.rotation.y = r.yaw;
        if (r.spin) r.spin.rotation.y += dt * 0.9;
        r.dome.visible = !S.vulnerable(g, e);
        r.dome.material.opacity = 0.07 + Math.sin(time * 3) * 0.025;
        if (e.hp < e.maxHp * 0.45 && Math.random() < dt * 10) particles.burst(X(e.x) + Math.random() * 30 - 15, 40, Z(e.y), '#ff7a2a', 2, 30, 0.9, -40);
      } else {
        r.group.scale.setScalar(r.scale * (0.3 + 0.7 * r.born));
        r.group.rotation.y = e.kind === 'boss' ? r.group.rotation.y + dt * 0.4 : r.yaw;
        if (moved > 0.05) r.walk += dt * 13;
        r.legs.forEach((l, i) => { l.rotation.z = moved > 0.05 ? Math.sin(r.walk + (i % 2 ? Math.PI : 0) + i * 0.7) * 0.55 : 0; });
        if (r.body !== r.group) {
          r.body.position.y = r.float ? 3 + Math.sin(time * 3 + e.id) * 2.5 : moved > 0.05 ? Math.abs(Math.sin(r.walk)) * 1.5 : Math.sin(time * 2 + e.id) * 0.4;
          r.body.position.x = -r.recoil * 14;
        } else r.group.position.y = Math.sin(time * 2) * 6;
        if (e.stunT > 0 && Math.random() < dt * 30) particles.burst(X(e.x), 55, Z(e.y), '#ffffff', 2, 30, 0.35);
        if (e.kind === 'hero') {
          if (e.recallT > 0 && Math.random() < dt * 60) particles.burst(X(e.x) + Math.cos(time * 9) * 25, 4, Z(e.y) + Math.sin(time * 9) * 25, '#8ff', 2, 14, 1, -110);
          if ((e.hasteT > 0 || g.sides[e.team].buffT > 0) && Math.random() < dt * 30) particles.burst(X(e.x), 8, Z(e.y), e.hasteT > 0 ? '#ffd24a' : '#ff9b3a', 2, 40, 0.6, -70);
        }
      }
    }
    for (const [id, r] of rec) if (!seen.has(id)) { forget(r); rec.delete(id); }
    blobs.end();
  }

  function draw(g, view, dt) {
    if (g !== game) reset(g);
    time += dt;
    shake = Math.max(0, shake - dt * 30);
    aimCamera(view);
    world.update(time); world.setBorder(border(g));
    sync(g, view, dt);
    for (const f of view.fx) if (!f.seen) { f.seen = true; spawnFx(f, view); }
    for (let i = effects.length - 1; i >= 0; i--) {
      const e = effects[i];
      e.life -= dt;
      if (e.life <= 0) { scene.remove(e.mesh); e.mesh.material.dispose(); effects.splice(i, 1); } else e.update(1 - e.life / e.max);
    }
    particles.update(dt);

    g.slots.forEach((sl, i) => { slotMeshes[i].visible = !sl.ent; });
    const sel = view.selected && (view.selected.ent || view.selected);
    selRing.visible = !!sel; selRange.visible = !!(sel && sel.range);
    if (sel) { selRing.position.set(X(sel.x), 3, Z(sel.y)); selRange.position.set(X(sel.x), 3, Z(sel.y)); if (sel.range) selRange.scale.set(sel.range, sel.range, 1); }
    const o = g.sides[0].hero.order;
    moveMark.visible = !!(o && o.type === 'move');
    if (moveMark.visible) { moveMark.position.set(X(o.x), 3, Z(o.y)); moveMark.scale.setScalar(1 + (time * 2) % 0.6); }
    while (telegraphs.length < g.pending.length) { const m = ringMesh(0.9, 1, '#fff', 0.9); scene.add(m); telegraphs.push(m); }
    telegraphs.forEach((m, i) => {
      const p = g.pending[i]; m.visible = !!p;
      if (p) { m.material.color.copy(C(TEAM[p.team])); m.position.set(X(p.x), 5, Z(p.y)); m.scale.set(p.radius, p.radius, 1); }
    });
    if (useBloom && bloom) bloom.render(scene, camera); else { renderer.setRenderTarget(null); renderer.render(scene, camera); }
    drawOverlay(g, view);
  }

  function drawOverlay(g, view) {
    const x = octx;
    x.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); x.clearRect(0, 0, view.cw, view.ch);
    const k = Math.max(0.6, Math.min(1.2, 0.75 / unitsPerPixel(view)));
    for (const e of g.ents) {
      if (e.hp <= 0 || e.dead || !S.visibleTo(g, 0, e) || (e.kind === 'unit' && e.hp >= e.maxHp && e.sh >= e.maxSh)) continue;
      const h = e.kind === 'unit' ? e.r * 3.2 : e.kind === 'hero' ? 84 : e.kind === 'core' ? 150 : e.kind === 'tower' ? 110 : e.kind === 'boss' ? 110 : 80;
      const p = project(view, e.x, e.y, h);
      if (!p.front || p.x < -80 || p.x > view.cw + 80) continue;
      const w = (e.kind === 'unit' ? 24 : e.kind === 'hero' ? 56 : e.kind === 'core' ? 120 : 68) * k, bh = (e.kind === 'unit' ? 3.5 : 7) * k;
      const x0 = p.x - w / 2, total = e.maxHp + e.maxSh, hw = w * Math.max(0, e.hp) / total;
      x.fillStyle = 'rgba(0,0,0,.65)'; x.fillRect(x0 - 1, p.y - 1, w + 2, bh + 2);
      x.fillStyle = e.team === 0 ? '#3ddc84' : e.team === 1 ? '#ff5d6c' : '#ffc95a'; x.fillRect(x0, p.y, hw, bh);
      if (e.sh > 0) { x.fillStyle = '#d9b8ff'; x.fillRect(x0 + hw, p.y, w * e.sh / total, bh); }
      if (e.kind === 'hero') { x.fillStyle = '#ffd24a'; x.font = `bold ${13 * k}px sans-serif`; x.textAlign = 'right'; x.fillText(e.level, x0 - 4, p.y + bh); }
      if (e.lv > 1) { x.fillStyle = '#ffd24a'; x.font = `${11 * k}px sans-serif`; x.textAlign = 'center'; x.fillText('★'.repeat(e.lv - 1), p.x, p.y - 3); }
    }
    x.textAlign = 'center';
    for (const f of view.fx) {
      if (f.type !== 'gold' && f.type !== 'level') continue;
      const p = project(view, f.x, f.y, 50 + (1 - f.t / f.max) * 40);
      x.globalAlpha = Math.min(1, f.t * 3); x.fillStyle = '#ffd24a'; x.strokeStyle = '#000'; x.lineWidth = 3;
      const text = f.type === 'gold' ? '+' + f.v : 'LEVEL UP'; x.font = `900 ${f.type === 'gold' ? 17 : 21}px sans-serif`;
      x.strokeText(text, p.x, p.y); x.fillText(text, p.x, p.y); x.globalAlpha = 1;
    }
  }

  function minimap(ctx, g, view, w, h) {
    ctx.clearRect(0, 0, w, h);
    const sx = w / S.W, sy = h / S.H;
    ctx.fillStyle = '#2a2d4a'; ctx.fillRect(0, (S.LANE_Y - S.LANE_HALF) * sy, w, S.LANE_HALF * 2 * sy);
    for (const e of g.ents) {
      if (e.hp <= 0 || e.dead || !S.visibleTo(g, 0, e)) continue;
      const s = e.kind === 'unit' ? 6 : e.kind === 'hero' ? 14 : e.kind === 'core' ? 22 : 11;
      ctx.fillStyle = e.kind === 'hero' && e.team === 0 ? '#fff' : TEAM[e.team];
      ctx.fillRect(e.x * sx - s / 2, e.y * sy - s / 2, s, s);
    }
    const half = view.cw * unitsPerPixel(view) / 2;
    ctx.strokeStyle = '#ffffffaa'; ctx.lineWidth = 2; ctx.strokeRect((view.cam - half) * sx, 1, half * 2 * sx, h - 2);
  }

  const memory = () => Object.assign({}, renderer.info.memory, renderer.info.render);
  root.NF_RENDER = { get scene() { return scene; }, init, reset, resize, draw, minimap, project, toWorld, unitsPerPixel, setQuality, memory };
})(window);
