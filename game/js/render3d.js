/* 성운 전선 — Three.js 3D 렌더러 */
(function (root) {
  'use strict';
  const T = root.THREE, S = root.NF_SIM, M = root.NF_MODELS, W3 = root.NF_WORLD, C = W3.C;
  const { GUARDIANS } = window.NF_DATA;
  const TEAM = ['#39d6ff', '#ff4a56', '#ffb84a'];
  // 상대 진영은 같은 종족이라도 한눈에 구별되는 붉은 계열로 칠한다
  const FOE = { iron: '#b5403a', spore: '#c0602a', crystal: '#d8407c' }, ALLY = { iron: '#3f86d8', spore: '#6fb53a', crystal: '#a56bf0' };
  const X = (x) => x - S.W / 2, Z = (y) => y - S.LANE_Y;
  const TAU = Math.PI * 2;
  let renderer, scene, camera, crowd, sun, overlay, octx, rec = new Map(), lost = new Map(), fallen = [], game = null, time = 0;
  let slotMeshes = [], selRing, selRange, moveMark, telegraphs = [], fx;
  const geo = {};
  let bloom = null, useBloom = true, world = null, blobs = null;
  const v = new T.Vector3(), ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0);

  function addMat(color, opacity) {
    return new T.MeshBasicMaterial({ color: C(color), transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false });
  }
  // 바닥에 그리는 고리는 빛을 더하지 않고 덮어 칠한다: 눈밭에서도 제 색이 보이게
  function inkMat(color, opacity) { const m = addMat(color, opacity); m.blending = T.NormalBlending; return m; }
  function ringMesh(r0, r1, color, opacity) {
    const m = new T.Mesh(new T.RingGeometry(r0, r1, 48), inkMat(color, opacity));
    m.rotation.x = -Math.PI / 2;
    return m;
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
    for (const t of [0, 1]) { const l = new T.PointLight(C(TEAM[t]), 1.6, 520, 1.6); l.position.set(X(S.BASE_X[t]), 120, 0); scene.add(l); baseLights.push(l); }
    try { bloom = root.NF_BLOOM.create(renderer, { threshold: 0.9, strength: 0.35 }); } catch (e) { bloom = null; console.warn(e); }
    M.glowMat.toneMapped = false; makeCrowd();
    const dot = W3.softDot();
    blobs = makeBlobs(dot); scene.add(blobs.mesh);
    fx = root.NF_FX.create(scene, dot);
    geo.dome = new T.IcosahedronGeometry(1, 2);
    selRing = ringMesh(34, 39, '#ffd24a', 0.9); selRange = ringMesh(0.97, 1, '#ffd24a', 0.6); moveMark = ringMesh(9, 13, '#4ee1ff', 0.9);
    selRing.visible = selRange.visible = moveMark.visible = false;
    scene.add(selRing, selRange, moveMark);
  }

  function setQuality(high) {
    useBloom = high; if (world) world.setQuality(high);
    renderer.shadowMap.enabled = high; sun.castShadow = high;
    scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
  }

  // 전장이 바뀔 때만 지형을 새로 만든다
  function setWorld(g) {
    const info = Object.assign({}, g.map, { slots: g.slots, teams: TEAM.slice(0, 2) }), key = g.map.id + TEAM[0] + TEAM[1];
    if (world && world.key === key) return;
    if (world) world.dispose();
    world = W3.build(scene, renderer, info); world.key = key; world.setQuality(useBloom);
    sun.color.copy(C(world.theme.sun)); sun.intensity = world.theme.sunPower; fx.opt.bright = !!world.theme.snow; if (bloom) bloom.grade(world.theme.grade);
  }
  const restore = () => { if (world) world.dispose(); world = null; }; // 그래픽 연결이 되살아난 뒤: 다음 reset 에서 전장을 새로 만든다
  // 영토 경계 = 양쪽에서 가장 앞에 살아 있는 건물의 가운데
  function border(g) {
    const front = [S.BASE_X[0], S.BASE_X[1]];
    for (const f of g.forts) if (f.hp > 0) front[f.team] = f.team === 0 ? Math.max(front[0], f.x) : Math.min(front[1], f.x);
    return X((front[0] + front[1]) / 2);
  }

  // 유닛이 사라질 때 그 유닛만 쓰던 재질(방어막·발밑 고리)을 정리
  function forget(r) { if (r.kit) scene.remove(r.kit); if (r.aura) scene.remove(r.aura); if (r.dome) r.dome.material.dispose(); if (r.mark) { scene.remove(r.mark); r.mark.geometry.dispose(); r.mark.material.dispose(); } crowd.remove(r.group); }

  function reset(g) {
    game = g; time = 0; setWorld(g); fx.clear(); if (!spell) spell = root.NF_SPELL.create({ scene, fx, X, Z, C, TEAM }); spell.reset();
    for (const r of rec.values()) forget(r);
    rec = new Map();
    for (const f of fallen) forget(f.r);
    fallen = []; lost.clear(); nums = [];
    for (const m of slotMeshes.concat(telegraphs)) {
      scene.remove(m);
      m.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    }
    telegraphs = []; buildWells(g);
    slotMeshes = g.slots.map((sl) => {
      const grp = new T.Group(), col = sl.team === 0 ? TEAM[0] : TEAM[1];
      grp.add(ringMesh(22, 26, col, sl.team === 0 ? 0.8 : 0.2));
      if (sl.team === 0) for (const rot of [0, Math.PI / 2]) { const bar = new T.Mesh(new T.PlaneGeometry(22, 5), inkMat(col, 0.8)); bar.rotation.set(-Math.PI / 2, 0, rot); grp.add(bar); }
      grp.position.set(X(sl.x), 2, Z(sl.y)); scene.add(grp); return grp;
    });
  }

  /* 길잡이 표시: 가야 할 곳에 고리와 화살표 */
  let mark = null;
  function drawMark(view) {
    if (!mark) { mark = new T.Group(); const tip = new T.Mesh(new T.ConeGeometry(15, 34, 4), new T.MeshBasicMaterial({ color: C('#ffb31a'), toneMapped: false })); tip.rotation.x = Math.PI; mark.add(ringMesh(38, 44, '#ffd24a', 0.95), ringMesh(38, 41, '#ffd24a', 0.6), tip); scene.add(mark); }
    const p = view.mark; mark.visible = !!p; if (!p) return;
    const k = time * 0.9 % 1; mark.position.set(X(p.x), 4, Z(p.y)); mark.children[1].scale.setScalar(1 + k * 0.7); mark.children[1].material.opacity = 0.6 * (1 - k); mark.children[2].position.y = 78 + Math.sin(time * 5) * 9; mark.children[2].rotation.y = time * 1.6;
  }
  function edgeArrow(view, x) { // 가야 할 곳이 화면 밖이면 가장자리에 방향을 알린다
    const p = view.mark && project(view, view.mark.x, view.mark.y, 0); if (!p || (p.x > 30 && p.x < view.cw - 30)) return;
    const d = view.mark.x > view.cam ? 1 : -1, ax = d > 0 ? view.cw - 34 : 34, ay = view.top + (view.ch - view.top - view.bottom) * 0.5, s = 1 + Math.sin(time * 5) * 0.12;
    x.save(); x.translate(ax, ay); x.scale(d * s, s); x.fillStyle = '#0b0f22d9'; x.strokeStyle = '#ffd24a'; x.lineWidth = 2; x.beginPath(); x.arc(0, 0, 21, 0, 7); x.fill(); x.stroke(); x.lineWidth = 4; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(-4, -9); x.lineTo(6, 0); x.lineTo(-4, 9); x.stroke(); x.restore();
  }

  /* 광맥 거점: 주인 색 고리와 차지하는 정도를 보여 주는 호 */
  let wells = [];
  function buildWells(g) {
    for (const w of wells) { scene.remove(w.grp); w.ring.geometry.dispose(); w.ring.material.dispose(); w.arc.geometry.dispose(); w.arc.material.dispose(); w.beam.geometry.dispose(); w.beam.material.dispose(); if (w.warm) { w.warm.geometry.dispose(); w.warm.material.dispose(); } if (w.orb) { w.orb.material.dispose(); w.wire.geometry.dispose(); w.wire.material.dispose(); } }
    wells = g.wells.map((w) => {
      const m = M.well(g.map.fire ? 'fire' : g.map.cannon ? 'gen' : ''), grp = new T.Group(), ring = ringMesh(76, 80, '#ffffff', 0.5), arc = ringMesh(66, 73, '#ffffff', 0.95), beam = new T.Mesh(new T.CylinderGeometry(3, 9, 150, 10, 1, true), addMat('#ffffff', 0.16));
      ring.position.y = 2.4; arc.position.y = 2.6; beam.position.y = 95; grp.add(m.group, ring, arc, beam); let warm = null, orb = null, wire = null; if (g.map.cannon) { orb = new T.Mesh(fx.geo.ball, addMat('#ffffff', 0.5)); orb.position.y = 34; wire = new T.Mesh(new T.BoxGeometry(5, 1.4, Z(w.y) + 330), addMat('#ffffff', 0.5)); wire.position.set(0, 1.6, -(Z(w.y) + 330) / 2 - 26); grp.add(orb, wire); } if (g.map.fire) { warm = ringMesh(S.WARM - 3, S.WARM, '#ffffff', 0.3); warm.position.y = 2.5; grp.add(warm); }
      grp.position.set(X(w.x), 0, Z(w.y)); scene.add(grp); return { grp, ring, arc, beam, warm, orb, wire, ore: m.ore };
    });
  }
  function drawWells(g) {
    g.wells.forEach((w, i) => {
      const o = wells[i], c = w.owner < 0 ? '#ffd24a' : TEAM[w.owner], k = Math.abs(w.hold);
      o.ring.material.color.copy(C(c)); o.beam.material.color.copy(C(c)); o.beam.visible = w.owner >= 0; o.ring.material.opacity = w.busy ? 0.4 + Math.sin(time * 14) * 0.3 : 0.5;
      o.arc.visible = k > 0.01 && k < 1; o.arc.material.color.copy(C(TEAM[w.hold < 0 ? 0 : 1])); o.arc.geometry.setDrawRange(0, Math.round(48 * k) * 6);
      if (g.map.fire) { // 불꽃: 주인이 없으면 불씨만 남는다
        const n = w.owner >= 0 ? 0.95 : 0.25, hot = g.stormT > 0 ? 1.35 : 1;
        for (let q = 0; q < 2; q++) if (Math.random() < n) { const a = Math.random() * TAU, d = Math.random() * 13; fx.spark.emit({ x: X(w.x) + Math.cos(a) * d, y: 27, z: Z(w.y) + Math.sin(a) * d, vx: g.stormT > 0 ? 40 : 0, vy: 50 + Math.random() * 50 * hot, life: 0.55 + Math.random() * 0.3, size: (13 + Math.random() * 9) * hot, color: Math.random() < 0.5 ? '#ff7a2a' : '#ffc05a', power: 1.4 }); }
        if (w.owner >= 0) { o.warm.visible = true; o.warm.material.color.copy(C(TEAM[w.owner])); o.warm.material.opacity = g.stormT > 0 ? 0.55 + Math.sin(time * 4) * 0.12 : 0.22; } else o.warm.visible = false;
        o.ore.rotation.y = time * 0.1; return;
      }
      if (g.map.cannon) { // 발전기: 주인 색으로 달아오르고, 쏠 때가 가까우면 빨라진다
        const near = Math.max(0, 1 - g.cannonT / g.map.cannon.warn), on = w.owner >= 0, beat = 0.5 + 0.5 * Math.sin(time * (3 + near * 9)); o.ore.rotation.set(time * (on ? 1.1 : 0.3), time * (on ? 1.7 + near * 4 : 0.4), 0);
        o.orb.material.color.copy(C(c)); o.orb.material.opacity = on ? 0.45 + 0.35 * beat : 0.16; o.orb.scale.setScalar(9 + (on ? 4 * beat + near * 5 : 0)); o.wire.material.color.copy(C(c)); o.wire.material.opacity = on ? 0.35 + near * 0.5 * beat : 0.07;
        if (on && Math.random() < 0.1 + near * 0.4) fx.spark.emit({ x: X(w.x) + Math.random() * 20 - 10, y: 34, z: Z(w.y) + Math.random() * 20 - 10, vx: Math.random() * 60 - 30, vy: 40 + near * 90, vz: Math.random() * 60 - 30, life: 0.7, size: 7 + near * 4, color: c, power: 1.6 }); return;
      }
      o.ore.rotation.y = time * 0.8; o.ore.position.y = 26 + Math.sin(time * 1.6 + i) * 3;
      if (w.owner >= 0 && Math.random() < 0.12) fx.spark.emit({ x: X(w.x) + Math.random() * 24 - 12, y: 14, z: Z(w.y) + Math.random() * 24 - 12, vy: 46, life: 1.1, size: 7, color: '#ffd24a', power: 1.4 });
    });
  }

  /* 스킬 조준 표시: 사거리 고리, 직선 띠, 떨어질 자리 */
  let aim = null, spell = null; const SPOT = { area: 1, zone: 1, sentry: 1, mark: 1, smoke: 1, bloom: 1, pull: 1, drop: 1, grove: 1, wall: 1 }; // 한 곳을 겨누는 기술
  function drawAim(g, view) {
    const a = view.aim, h = g.sides[0].hero;
    if (!a || h.dead) { if (aim) aim.grp.visible = false; return; }
    if (!aim) {
      const band = new T.PlaneGeometry(1, 1); band.rotateX(-Math.PI / 2); band.translate(0.5, 0, 0); const disc = new T.CircleGeometry(1, 48); disc.rotateX(-Math.PI / 2);
      aim = { grp: new T.Group(), reach: ringMesh(0.985, 1, '#ffffff', 0.55), band: new T.Mesh(band, addMat('#ffffff', 0.3)), disc: new T.Mesh(disc, addMat('#ffffff', 0.24)), edge: ringMesh(0.94, 1, '#ffffff', 0.9) }; aim.grp.add(aim.reach, aim.band, aim.disc, aim.edge); scene.add(aim.grp);
    }
    const o = at(h, view), x = X(o.x), z = Z(o.y); aim.grp.visible = true; for (const m of aim.grp.children) { m.material.color.copy(C(TEAM[0])); m.position.set(x, 4, z); }
    aim.reach.visible = a.range > 0; aim.reach.scale.set(a.range || 1, 1, a.range || 1);
    const dx = (a.x == null ? h.x : a.x) - h.x, dz = (a.y == null ? h.y : a.y) - h.y, d = Math.hypot(dx, dz), aimed = a.x != null && d > 1, near = Math.min(d, a.range);
    const line = a.type === 'line' || a.type === 'hook' || a.type === 'rain'; aim.band.visible = aimed && !SPOT[a.type]; aim.band.rotation.y = -Math.atan2(dz, dx); aim.band.scale.set(line ? a.range : Math.max(1, near), 1, line ? a.width * 2 : 10);
    const r = line ? 0 : a.radius || (a.type === 'dash' ? 26 : 0), here = !a.range, on = r > 0 && (aimed || here);
    aim.disc.visible = aim.edge.visible = on; if (on) for (const m of [aim.disc, aim.edge]) { m.position.set(here ? x : x + dx / d * near, 4.5, here ? z : z + dz / d * near); m.scale.set(r, 1, r); }
  }

  /* ---- 카메라 ---- */
  function resize(view) {
    renderer.setPixelRatio(view.dpr); renderer.setSize(view.cw, view.ch, false);
    overlay.width = view.cw * view.dpr; overlay.height = view.ch * view.dpr;
    camera.aspect = view.cw / view.ch;
    camera.setViewOffset(view.cw, view.ch, view.cine && view.cw > 900 ? -view.cw * 0.12 : 0, view.cine ? 0 : (view.bottom - view.top) / 2, view.cw, view.ch);
    camera.updateProjectionMatrix();
    fx.resize(view.ch * view.dpr, 40);
    if (bloom) bloom.resize(Math.round(view.cw * view.dpr), Math.round(view.ch * view.dpr));
  }
  function distance(view) {
    const tan = Math.tan(20 * Math.PI / 180);
    const byH = (500 + (game ? game.map.half - 120 : 0) * 1.1) / (2 * tan), byW = (view.cw < view.ch ? 500 : 860) / (2 * tan * (view.cw / view.ch));
    return Math.min(1500, Math.max(byH, byW)) * view.zoom;
  }
  const unitsPerPixel = (view) => (2 * distance(view) * Math.tan(20 * Math.PI / 180)) / view.ch;
  function aimCamera(view) {
    const d = distance(view), tx = X(view.cam);
    const sx = fx.shake * (Math.random() - 0.5), sy = fx.shake * (Math.random() - 0.5);
    if (view.cine) { // 타이틀: 낮은 곳에서 천천히 흔들리며 바라본다
      const a = Math.sin(time * 0.05) * 0.42, r = 640 * view.zoom; camera.position.set(tx + Math.sin(a) * r, 235 + Math.sin(time * 0.07) * 40, Math.cos(a) * r); camera.lookAt(tx, 38, -30);
    } else { const oz = (view.lift || 0) - 5, k = view.tilt || 0; camera.position.set(tx + sx - k * d * 0.3, d * (0.8 - 0.5 * k) + sy, d * (0.6 + 0.12 * k) + oz); camera.lookAt(tx + sx, sy + k * 40, oz); } // lift: 지휘관이 전선 위아래로 벗어나면 따라간다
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

  /* ---- 규칙에서 온 사건을 효과로 ---- */
  const flashMat = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.2, roughness: 0.6, emissive: C('#ffb890'), emissiveIntensity: 0.32 });
  flashMat.onBeforeCompile = M.skinMat.onBeforeCompile;
  const ghostMat = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.2, roughness: 0.3, transparent: true, opacity: 0.26, emissive: C('#7affc4'), emissiveIntensity: 0.25 }); ghostMat.onBeforeCompile = M.skinMat.onBeforeCompile;
  const mirageMat = ghostMat.clone(); mirageMat.onBeforeCompile = M.skinMat.onBeforeCompile; mirageMat.opacity = 0.62; mirageMat.emissive = C('#a06bff'); mirageMat.emissiveIntensity = 0.55; // 허상
  const SKINS = new Set([M.skinMat, flashMat, ghostMat, mirageMat]);
  function makeCrowd() { crowd = root.NF_CROWD.create(scene, [M.skinMat, flashMat, ghostMat, M.glowMat, mirageMat]); }
  function lit(r, on, ghost) { // 맞은 순간 번쩍이고, 숨으면 흐려진다
    const m = ghost ? ghostMat : on ? flashMat : r.type === 'mirage' ? mirageMat : M.skinMat; if ((r.skin || M.skinMat) === m) return; r.skin = m;
    r.group.traverse((o) => { if (o.isMesh && SKINS.has(o.material)) o.material = m; });
  }
  const muzzleOf = (r, out) => { const m = r.muzzle; out.set(m[0], m[1], m[2] * (r.shots % 2 ? -1 : 1)); return (r.building ? r.top : r.body).localToWorld(out); };
  const SHOT = { iron: { col: ['#8fe9ff', '#ff9a7a'] }, spore: { col: ['#c8f531', '#ffb02e'] }, crystal: { col: ['#c99bff', '#ff7ab8'] } };

  function spawnFx(f) {
    const col = TEAM[f.team] || '#ffffff', x = X(f.x), z = Z(f.y), side = game.sides[f.team], key = side ? side.key : 'boss';
    if (f.type === 'shot' || f.type === 'slash') {
      const src = rec.get(f.id), dst = rec.get(f.tid) || lost.get(f.tid), tx = X(f.tx), tz = Z(f.ty);
      if (src) { src.aim = Math.atan2(-(tz - z), tx - x); src.aimT = 0.6; src.recoil = 1; src.shots = (src.shots || 0) + 1; src.group.updateMatrixWorld(true); if (src.heavy) fx.jolt(1.6); }
      const h = dst ? (dst.building ? 26 : 9 + dst.scale * 7) : 16, dir = Math.atan2(tz - z, tx - x), gap = dst ? (dst.building ? 22 : 6) : 0, b = new T.Vector3(tx - Math.cos(dir) * gap, h, tz - Math.sin(dir) * gap);
      if (f.type === 'slash') {
        shove(dst, dir, f.big ? 1.6 : src && src.hero ? 1.1 : 0.6);
        fx.burst(b.x, b.y, b.z, key === 'crystal' ? '#e6ccff' : src && src.type === 'warden' ? '#d8f4ff' : '#ffe0b0', f.big ? 16 : 5, f.big ? 130 : 85, 0.25, 120, 6);
        fx.swipe(x + Math.cos(dir) * 8, z + Math.sin(dir) * 8, -dir, f.big ? 46 : 21, key === 'boss' ? (src ? GUARDIANS[src.type].color : '#ffb347') : col);
        if (f.big) { fx.shockwave(tx, tz, 50, '#ffb347', 0.35); fx.puff(tx, 3, tz, '#5d5566', 5, { size: 16, grow: 30, life: 0.8 }); fx.jolt(5); }
        return;
      }
      const a = new T.Vector3(x, 22, z); if (src) muzzleOf(src, a);
      const c = (SHOT[key] || SHOT.crystal).col[f.team] || col, sub = src && src.type, lobbed = sub === 'magma' || (key === 'spore' || (f.big && key === 'iron')) && sub !== 'emp', power = f.big || (src && src.heavy) ? 1.7 : src && (src.hero || src.building) ? 1 : 0.5;
      shove(dst, dir, power, lobbed ? 0.16 + a.distanceTo(b) / 900 : 0);
      if (sub === 'magma') { fx.shoot('glob', a, b, '#ff7a2a', true); return; }
      if (src && src.heavy && key === 'crystal') { fx.laser(a, b, 13, c, 0.3); fx.flash(a.x, a.y, a.z, c, 90, 0.2); }
      if (key === 'crystal') fx.shoot(sub === 'stasis' ? 'arc' : 'beam', a, b, sub === 'stasis' ? '#8ff6ff' : c, f.big || (src && src.building));
      else if (key === 'spore') fx.shoot('glob', a, b, sub === 'web' ? '#7affc4' : c, f.big);
      else if (sub === 'emp') fx.shoot('arc', a, b, '#8ff4ff');
      else fx.shoot(f.big ? 'shell' : 'tracer', a, b, c, src && (src.building || src.hero));
    } else if (f.type === 'arc') { // 적에서 적으로 튀는 광선
      const c = SHOT.crystal.col[f.team] || col, hop = (id) => { const r = rec.get(id); return r ? 20 + r.scale * 9 : 30; }, a = new T.Vector3(x, hop(f.id), z), b = new T.Vector3(X(f.tx), hop(f.tid), Z(f.ty)); fx.laser(a, b, 5, c, 0.3); fx.lightning(a, b, '#f3e4ff', 0.26); fx.burst(X(f.tx), hop(f.tid), Z(f.ty), '#f3e4ff', 6, 90, 0.3, 120, 7);
    } else if (f.type === 'hatch') { const r = rec.get(f.id); if (r) r.recoil = 1; fx.burst(x, 22, z, '#d8f56a', 18, 110, 0.55, 240, 9); fx.puff(x, 8, z, '#5c7a2a', 5, { size: 16, grow: 30, spread: 18, speed: 26, rise: 14, life: 0.8, alpha: 0.4 }); fx.shockwave(x, z, 56, '#c8f531', 0.4);
    } else if (f.type === 'finisher') { // 결전 병기 출격
      fx.laser(new T.Vector3(x, 0, z), new T.Vector3(x, 300, z), 34, col, 0.9); fx.shockwave(x, z, 170, col, 0.9); fx.shockwave(x, z, 90, '#ffffff', 0.5); fx.flash(x, 40, z, col, 220, 0.3); fx.jolt(10);
      for (let i = 0; i < 60; i++) { const a = i / 60 * TAU * 2; fx.spark.emit({ x: x + Math.cos(a) * 52, y: 3 + i, z: z + Math.sin(a) * 52, vy: 80, life: 1.1, size: 12, color: i % 3 ? col : '#ffffff', power: 1.6 }); }
    } else if (f.type === 'awaken') { // 각성: 빛기둥이 떨어지고 땅이 갈라지며 거대해진다
      const top = new T.Vector3(x, 620, z), low = new T.Vector3(x, 0, z); fx.laser(top, low, 74, WAKE, 1.3); fx.laser(top, low, 26, '#fff0d8', 1.1); fx.flash(x, 70, z, WAKE, 420, 0.5); fx.jolt(18);
      [230, 160, 90].forEach((q, i) => fx.shockwave(x, z, q, i ? WAKE : '#ffd9a0', 1.1 - i * 0.2)); fx.chunks.throw(x, 6, z, '#5a4a4e', 34, 260, 8); fx.scorch.put(x, z, 210, 30); fx.puff(x, 4, z, '#6a4a44', 18, { size: 26, grow: 60, spread: 70, speed: 90, rise: 18, life: 1.5, alpha: 0.45 }); shoveAll(x, z, 260, f.team, 3);
      for (let i = 0; i < 90; i++) { const a = i / 90 * TAU * 3; fx.spark.emit({ x: x + Math.cos(a) * 64, y: 3 + i * 1.3, z: z + Math.sin(a) * 64, vx: -Math.sin(a) * 60, vz: Math.cos(a) * 60, vy: 70, life: 1.4, size: 14, color: i % 3 ? WAKE : '#fff0d8', power: 1.8 }); }
    } else if (f.type === 'slain') { // 각성한 지휘관이 무너진다
      fx.explosion(x, z, 130, WAKE); [260, 170, 90].forEach((q, i) => fx.shockwave(x, z, q, i % 2 ? '#fff0d8' : WAKE, 1.2 - i * 0.25)); fx.flash(x, 50, z, '#ffd9a0', 460, 0.45); fx.jolt(20); fx.chunks.throw(x, 14, z, '#5a4a4e', 40, 280, 8);
      for (let i = 0; i < 80; i++) { const a = Math.random() * TAU, k = 60 + Math.random() * 190; fx.spark.emit({ x, y: 30, z, vx: Math.cos(a) * k, vz: Math.sin(a) * k, vy: 120 + Math.random() * 220, life: 1.6, size: 13, gravity: 260, color: i % 3 ? '#ffb347' : '#fff0d8', power: 1.7 }); }
    } else if (f.type === 'wakecast') { const r = rec.get(f.id); if (r) r.recoil = 1; fx.shockwave(x, z, 120, WAKE, 0.55); fx.jolt(5); for (let i = 0; i < 40; i++) { const a = Math.random() * TAU; fx.spark.emit({ x: x + Math.cos(a) * 90, y: 10 + Math.random() * 90, z: z + Math.sin(a) * 90, vx: -Math.cos(a) * 130, vy: 40, vz: -Math.sin(a) * 130, life: 0.65, size: 13, color: i % 3 ? WAKE : '#ffd9a0', power: 1.7 }); }
    } else if (f.type === 'cast') { // 수호자가 기술을 준비한다
      const r = rec.get(f.id), c = GUARDIANS[f.look].color; if (r) r.recoil = 1; fx.shockwave(x, z, 90, c, 0.5); fx.jolt(3);
      for (let i = 0; i < 30; i++) { const a = Math.random() * TAU; fx.spark.emit({ x: x + Math.cos(a) * 46, y: 10 + Math.random() * 60, z: z + Math.sin(a) * 46, vx: -Math.cos(a) * 60, vy: 40, vz: -Math.sin(a) * 60, life: 0.7, size: 12, color: c, power: 1.6 }); }
    } else if (f.type === 'beam') castLine(f, key, col, x, z);
    else if (f.type === 'hook') { // 견인 사슬
      const r = rec.get(game.sides[f.team].hero.id), a = new T.Vector3(x, 26, z), b = new T.Vector3(X(f.tx), 18, Z(f.ty)); if (r) { r.recoil = 1; r.aim = Math.atan2(-(b.z - z), b.x - x); r.aimT = 0.6; }
      const d = a.distanceTo(b), n = Math.max(4, Math.round(d / 13)); fx.laser(a, b, 5, '#ffcf8a', 0.32); for (let i = 0; i <= n; i++) { const k = i / n; fx.spark.emit({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * 5, z: a.z + (b.z - a.z) * k, vx: (a.x - b.x) * 0.5, vz: (a.z - b.z) * 0.5, life: 0.4, size: 9, color: i % 2 ? '#ffcf8a' : '#c8d2e8', power: 1.3 }); }
      if (f.hit) { fx.shockwave(b.x, b.z, 44, '#ffb347', 0.4); fx.burst(b.x, 18, b.z, '#ffe0b0', 18, 130, 0.35, 160, 8); fx.jolt(6); }
    } else if (f.type === 'veil') { fx.puff(x, 14, z, '#3f6a4c', 14, { size: 26, grow: 44, spread: 20, speed: 40, rise: 20, life: 1, alpha: 0.5 }); fx.burst(x, 20, z, '#7affc4', 26, 90, 0.7, -20, 8); }
    else if (f.type === 'guard') { fx.shockwave(x, z, 62, '#e6ccff', 0.5); fx.flash(x, 26, z, '#e6ccff', 90, 0.18); }
    else if (f.type === 'blast' && f.soft) { fx.shockwave(x, z, f.r * 1.4, col, 0.4); fx.puff(x, 4, z, '#6a6478', 8, { size: 16, grow: 30, spread: 16, speed: 40, rise: 12, life: 0.9 }); fx.burst(x, 12, z, '#ffd9a0', 16, 100, 0.4, 200, 7); }
    else if (f.type === 'zone') spell.cast(f, x, z, col);
    else if (f.type === 'mark') { const r = rec.get(game.sides[f.team].hero.id), a = new T.Vector3(X(f.px), 30, Z(f.py)); if (r) { r.recoil = 1; r.aim = Math.atan2(-(z - a.z), x - a.x); r.aimT = 0.6; } fx.laser(a, new T.Vector3(x, 20, z), 3, '#ffb347', 0.4); fx.shockwave(x, z, 70, '#ffb347', 0.45); fx.shockwave(x, z, 40, '#ffffff', 0.3); fx.flash(x, 24, z, '#ffb347', 90, 0.2); }
    else if (f.type === 'blast') castBlast(f, key, col, x, z);
    else if (f.type === 'skill') castSelf(f, key, x, z);
    else if (f.type === 'pop') { shoveAll(x, z, f.r + 8, f.team, 1.2); const c = key === 'crystal' ? '#c99bff' : key === 'spore' ? '#c8f531' : '#ffa040'; fx.shockwave(x, z, f.r * 1.2, c, 0.32); fx.burst(x, 14, z, c, 12, 110, 0.4, 200, 8); }
    else if (f.type === 'well') { fx.shockwave(x, z, 120, col, 0.7); fx.burst(x, 22, z, '#ffd24a', 34, 130, 0.8, 120, 9); fx.laser(new T.Vector3(x, 0, z), new T.Vector3(x, 240, z), 14, col, 0.6); }
    else if (f.type === 'cannon') { if (f.phase === 'aim') { const top = new T.Vector3(x, 1100, z), low = new T.Vector3(x, 0, z); fx.laser(top, low, 7, col, f.t); fx.laser(top, low, 2.4, '#ffffff', f.t); powerUp(f, col); } }
    else if (f.type === 'crit') { fx.flash(x, 24, z, '#fff0b0', 62, 0.16); fx.burst(x, 24, z, '#ffd24a', 14, 140, 0.35, 80, 9); }
    else if (f.type === 'card') { for (let i = 0; i < 46; i++) { const a = i / 46 * TAU * 2; fx.spark.emit({ x: x + Math.cos(a) * 34, y: 3 + i * 1.2, z: z + Math.sin(a) * 34, vy: 60, life: 1, size: 10, color: col, power: 1.6 }); } fx.shockwave(x, z, 110, col, 0.8); fx.laser(new T.Vector3(x, 0, z), new T.Vector3(x, 260, z), 18, col, 0.6); }
    else if (f.type === 'gear') { const c = kitCol[f.id]; for (let i = 0; i < 36; i++) { const a = i / 36 * TAU * 3, d = 46 - i * 0.7; fx.spark.emit({ x: x + Math.cos(a) * d, y: 4 + i * 1.6, z: z + Math.sin(a) * d, vx: -Math.cos(a) * 26, vy: 34, vz: -Math.sin(a) * 26, life: 0.9, size: 9, color: c, power: 1.7 }); } fx.shockwave(x, z, 80, c, 0.6); fx.flash(x, 26, z, c, 90, 0.2); }
    else if (f.type === 'die') {
      const color = side ? (f.team === 0 ? ALLY : FOE)[key] : { magma: '#4a3630', warden: '#a9e2f7', keeper: '#8a94a8' }[game.map.guardian] || '#8a7a60', y = Math.min(40, f.r);
      if (f.kind === 'unit' || f.kind === 'hero') {
        const n = f.kind === 'hero' ? 26 : Math.round(4 + f.r * 0.4);
        if (key === 'crystal') { fx.shards.throw(x, y, z, color, n + 5, 110, 4 + f.r * 0.12); fx.burst(x, y, z, '#ecd9ff', 14, 120, 0.5, 60, 9); fx.flash(x, y, z, color, 46, 0.16); }
        else if (key === 'spore') { fx.burst(x, y * 0.7, z, '#b6e03a', 16 + n, 110, 0.6, 320, 9); fx.puff(x, 4, z, '#4c6b24', 4, { size: 14, grow: 26, life: 0.9, alpha: 0.35 }); fx.scorch.put(x, z, f.r * 3.4, 8); }
        else { fx.burst(x, y, z, '#ffb35a', 14, 110, 0.45, 160, 9); fx.chunks.throw(x, y, z, color, n, 95, 3 + f.r * 0.12); fx.puff(x, y * 0.6, z, '#3d3a46', 4, { size: 14, grow: 28, life: 1 }); }
        if (f.kind === 'hero') { fx.shockwave(x, z, 120, col, 0.6); fx.flash(x, 24, z, '#ffffff', 150, 0.2); fx.jolt(8); }
        if (f.r >= 20) { fx.explosion(x, z, f.r * 1.4, '#ffb347'); fx.jolt(9); }
      } else {
        const big = f.kind === 'core' ? 3 : f.kind === 'tower' || f.kind === 'boss' ? 1.8 : 1;
        fx.explosion(x, z, 34 * big, '#ff9b3a', { y: 24 }); fx.explosion(x + 16 * big, z - 9 * big, 22 * big, '#ffd27a', { y: 44 }); fx.explosion(x - 15 * big, z + 12 * big, 20 * big, col, { y: 34 });
        (key === 'crystal' ? fx.shards : fx.chunks).throw(x, 34, z, color, Math.round(20 * big), 150 + 30 * big, key === 'crystal' ? 9 : 7); fx.chunks.throw(x, 24, z, '#3a4156', Math.round(12 * big), 140, 7);
        fx.puff(x, 14, z, '#2f2c36', Math.round(12 * big), { size: 34, grow: 60, spread: 26 * big, speed: 40, rise: 46, life: 2.4, alpha: 0.6 }); fx.jolt(8 + big * 7);
      }
    } else if (f.type === 'level') { for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; fx.spark.emit({ x: x + Math.cos(a) * 24, y: 3, z: z + Math.sin(a) * 24, vy: 70 + Math.random() * 60, life: 0.9, size: 9, color: '#ffd24a', power: 1.6 }); } fx.shockwave(x, z, 76, '#ffd24a', 0.7); fx.laser(new T.Vector3(x, 0, z), new T.Vector3(x, 190, z), 15, '#ffd24a', 0.55); }
  }
  // 발전기에서 하늘로 솟는 빛: 이제 쏜다는 신호
  function powerUp(f, col) { for (const w of game.wells) if (w.owner === f.team) { const a = X(w.x), b = Z(w.y); fx.laser(new T.Vector3(a, 34, b), new T.Vector3(a, 1100, b), 12, col, f.t * 0.8); fx.shockwave(a, b, 90, col, 0.6); fx.burst(a, 36, b, '#ffffff', 24, 160, 0.6, -80, 9); } }
  // 직선 기술
  function castLine(f, key, col, x, z) {
    const h = rec.get(game.sides[f.team].hero.id), a = new T.Vector3(x, 24, z), b = new T.Vector3(X(f.tx), 20, Z(f.ty)); if (h) { h.group.updateMatrixWorld(true); muzzleOf(h, a); h.recoil = 1; h.aim = Math.atan2(-(b.z - z), b.x - x); h.aimT = 0.6; }
    fx.jolt(4); { const len = Math.hypot(b.x - x, b.z - z) || 1, ux = (b.x - x) / len, uz = (b.z - z) / len; for (const m of [rec, lost]) for (const r of m.values()) if (!r.building && r.team !== f.team) { const qx = r.group.position.x - x, qz = r.group.position.z - z, k = qx * ux + qz * uz; if (k > 0 && k < len && Math.abs(qx * uz - qz * ux) < f.w * 0.5 + 14) shove(r, Math.atan2(uz, ux), 1.5); } }
    if (key === 'crystal') { const n = 9; for (let i = 1; i <= n; i++) fx.spikes(x + (b.x - x) * i / n, z + (b.z - z) * i / n, 3, f.w * 0.55, '#9a55ff', 30 + i * 3); fx.laser(a, b, f.w * 0.2, '#8a4dff', 0.3); }
    else if (key === 'spore') { fx.laser(a, b, f.w * 0.3, '#9ad02a', 0.34); fx.laser(a, b, f.w * 0.1, '#e8b0ff', 0.28); for (let i = 1; i <= 8; i++) fx.puff(x + (b.x - x) * i / 8, 14, z + (b.z - z) * i / 8, '#6a3f8a', 2, { size: 12, grow: 26, life: 1, alpha: 0.35, speed: 10, rise: 10 }); }
    else { fx.laser(a, b, f.w * 0.42, col, 0.38); fx.laser(a, b, f.w * 0.12, '#c8f6ff', 0.32); fx.flash(a.x, a.y, a.z, '#ffffff', 80, 0.12); }
    for (let i = 0; i <= 14; i++) fx.burst(x + (b.x - x) * i / 14, 20, z + (b.z - z) * i / 14, col, 3, 60, 0.45);
  }
  // 광역 기술
  // 잔상: 지금 모습을 그 자리에 빛으로 잠깐 남긴다
  function ghost(r, x, z, color, life, opacity) {
    const out = new T.Group(), m = fx.glow(color, opacity); r.group.updateMatrixWorld(true);
    r.group.traverse((o) => { if (o.isMesh && o.visible && SKINS.has(o.material)) { const q = new T.Mesh(o.geometry, m); q.matrixAutoUpdate = false; q.matrix.copy(o.matrixWorld); out.add(q); } });
    out.position.set(x - r.group.position.x, 0, z - r.group.position.z); out.material = m; fx.effect(out, life, (k) => { m.opacity = opacity * (1 - k) * (1 - k); });
  }
  const GLOW = { iron: '#8fe9ff', spore: '#c8f531', crystal: '#c99bff' }, spiral = (x, z, r, n, color) => { for (let i = 0; i < n; i++) { const a = i / n * TAU * 3; fx.spark.emit({ x: x + Math.cos(a) * r, y: 3 + i * 0.7, z: z + Math.sin(a) * r, vx: -Math.sin(a) * 40, vz: Math.cos(a) * 40, vy: 80, life: 0.8, size: 11, color, power: 1.7 }); } };
  // 제 몸에 쓰는 스킬: 각성, 돌진, 회복, 보호막, 변신, 부르기
  function castSelf(f, key, x, z) {
    const tone = GLOW[key], r = rec.get(f.id), k = f.kind;
    if (k === 'haste') { spiral(x, z, 26, 54, '#ffd24a'); fx.shockwave(x, z, 78, '#ffd24a', 0.45); fx.shockwave(x, z, 46, '#ffffff', 0.3); fx.flash(x, 26, z, '#ffd24a', 130, 0.26); if (r) ghost(r, x, z, '#ffd24a', 0.45, 0.8); }
    else if (k === 'dash') { // 지나간 길에 잔상을 남긴다
      const ax = X(f.px), az = Z(f.py), dx = x - ax, dz = z - az, len = Math.hypot(dx, dz), n = Math.max(2, Math.min(5, Math.round(len / 46)));
      if (r) for (let i = 0; i < n; i++) ghost(r, ax + dx * i / n, az + dz * i / n, tone, 0.22 + i / n * 0.3, 0.26);
      if (key === 'crystal') { fx.lightning(new T.Vector3(ax, 24, az), new T.Vector3(x, 24, z), tone, 0.28); fx.spikes(ax, az, 7, 20, '#9a55ff', 34); fx.flash(ax, 24, az, tone, 100, 0.24); fx.burst(ax, 20, az, '#ecd9ff', 24, 120, 0.6, 30, 10); fx.shockwave(x, z, 58, tone, 0.4); fx.flash(x, 24, z, '#ffffff', 80, 0.18); }
      else for (let i = 0; i <= n; i++) { const px = ax + dx * i / n, pz = az + dz * i / n; if (key === 'spore') { fx.burst(px, 12, pz, '#b6e03a', 8, 90, 0.5, 260, 9); fx.puff(px, 5, pz, '#5c7a2a', 2, { size: 14, grow: 28, spread: 8, speed: 24, rise: 12, life: 0.7, alpha: 0.4 }); } else { fx.burst(px, 6, pz, '#ffb35a', 7, 80, 0.35, 120, 9); fx.puff(px, 5, pz, '#8a8694', 2, { size: 16, grow: 34, spread: 8, speed: 28, rise: 12, life: 0.8, alpha: 0.4 }); } }
    } else if (k === 'heal') { fx.chunks.throw(x, 20, z, '#a9bd5a', 18, 120, 4.5); spiral(x, z, 24, 40, '#9cff6a'); fx.shockwave(x, z, 70, '#9cff6a', 0.5); fx.flash(x, 24, z, '#9cff6a', 120, 0.26); fx.puff(x, 8, z, '#5c7a2a', 6, { size: 18, grow: 34, spread: 14, speed: 30, rise: 14, life: 0.9, alpha: 0.4 }); if (r) ghost(r, x, z, '#d8f56a', 0.6, 0.7); }
    else if (k === 'shield') { // 둥근 막이 퍼지고, 감싸인 아군이 하나씩 반짝인다
      const dome = new T.Mesh(fx.geo.ball, fx.glow(tone, 0.3)); dome.position.set(x, 0, z); fx.effect(dome, 0.7, (q) => { const s = f.r * (0.15 + 0.85 * (1 - Math.pow(1 - q, 3))); dome.scale.set(s, s * 0.55, s); dome.material.opacity = 0.34 * (1 - q); });
      fx.shockwave(x, z, f.r, tone, 0.6); fx.flash(x, 26, z, tone, 110, 0.22); for (const e of game.ents) if (e.team === f.team && e.hp > 0 && !e.dead && e.armor !== 'building' && Math.hypot(e.x - f.x, e.y - f.y) < f.r) { fx.flash(X(e.x), 18, Z(e.y), tone, 46, 0.34); fx.shockwave(X(e.x), Z(e.y), 24, tone, 0.5); }
    } else if (k === 'mode') { fx.shockwave(x, z, 92, '#ffb347', 0.5); fx.shockwave(x, z, 50, '#ffffff', 0.3); fx.flash(x, 30, z, '#ffb347', 150, 0.28); fx.burst(x, 26, z, '#ffd9a0', 40, 170, 0.5, 220, 9); fx.puff(x, 8, z, '#c9ccd8', 14, { size: 20, grow: 46, spread: 20, speed: 60, rise: 26, life: 1, alpha: 0.5 }); fx.scorch.put(x, z, 120, 8); fx.jolt(7); if (r) ghost(r, x, z, '#ffb347', 0.5, 0.9); }
    else if (k === 'rally') { // 나팔 소리가 퍼지고 병사들이 하나씩 빛난다
      [0.35, 0.7, 1].forEach((q, i) => fx.shockwave(x, z, f.r * q, i % 2 ? '#ffffff' : '#ffd24a', 0.4 + i * 0.22)); fx.flash(x, 34, z, '#ffd24a', 130, 0.24); spiral(x, z, 24, 40, '#ffd24a'); fx.jolt(3); if (r) r.recoil = 1;
      for (const e of game.ents) if (e.team === f.team && e.kind === 'unit' && e.hp > 0 && e.hasteT > 0) { const ex = X(e.x), ez = Z(e.y); fx.shockwave(ex, ez, 26, '#ffd24a', 0.5); for (let i = 0; i < 8; i++) fx.spark.emit({ x: ex + Math.random() * 20 - 10, y: 4, z: ez + Math.random() * 20 - 10, vy: 90 + Math.random() * 60, life: 0.7, size: 9, color: '#ffd24a', power: 1.6 }); }
    } else if (k === 'decoy') { const ax = X(f.px), az = Z(f.py); fx.lightning(new T.Vector3(ax, 28, az), new T.Vector3(x, 28, z), tone, 0.3); fx.shockwave(ax, az, 62, '#fff3cf', 0.5); fx.flash(ax, 30, az, '#ffffff', 110, 0.22); fx.burst(ax, 24, az, '#ecd9ff', 22, 120, 0.6, 30, 10); fx.shockwave(x, z, 50, tone, 0.4); fx.flash(x, 26, z, tone, 80, 0.2); }
    else if (k === 'summon') { fx.shockwave(x, z, f.r, '#c8f531', 0.5); fx.jolt(4); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, px = x + Math.cos(a) * 45, pz = z + Math.sin(a) * 45; fx.burst(px, 5, pz, '#c8f531', 8, 120, 0.6, 280, 9); fx.chunks.throw(px, 3, pz, '#4a4236', 3, 110, 3.6); fx.puff(px, 4, pz, '#5a5244', 2, { size: 14, grow: 30, spread: 8, speed: 26, rise: 16, life: 0.9, alpha: 0.5 }); fx.scorch.put(px, pz, 42, 7); } }
  }
  function castBlast(f, key, col, x, z) {
    if (f.r >= 60) shoveAll(x, z, f.r + 12, f.team, 2);
    const own = spell.blast(f); if (own) { own(f, x, z, col); return; }
    if (f.look === 'golem') { // 지진
      fx.shockwave(x, z, f.r * 1.25, '#ffcf8a', 0.5); fx.shockwave(x, z, f.r * 0.7, '#ffb347', 0.35); fx.chunks.throw(x, 4, z, '#6a5d50', 20, 170, 7); fx.puff(x, 4, z, '#7a6a58', 12, { size: 22, grow: 46, spread: f.r * 0.5, speed: 60, rise: 16, life: 1.2, alpha: 0.5 }); fx.scorch.put(x, z, f.r * 1.9, 10); fx.jolt(9); return;
    }
    if (f.look === 'warden') { // 서리 고리
      fx.shockwave(x, z, f.r * 1.1, '#bff2ff', 0.6); fx.shockwave(x, z, f.r * 0.6, '#7fd8ff', 0.45); fx.flash(x, 24, z, '#bff2ff', f.r * 1.6, 0.22); fx.spikes(x, z, 26, f.r * 0.92, '#8fdcff', 46); fx.puff(x, 6, z, '#cfeaf6', 14, { size: 26, grow: 50, spread: f.r * 0.6, speed: 50, rise: 14, life: 1.3, alpha: 0.4 }); fx.burst(x, 16, z, '#e6faff', 40, 200, 0.7, 60, 9); fx.jolt(7); return;
    }
    if (f.look === 'keeper') { // 번개 줄의 한 마디
      const low = new T.Vector3(x, 0, z); fx.lightning(new T.Vector3(x + (Math.random() - 0.5) * 60, 210, z - 30), low, '#ff9be4', 0.22); fx.laser(new T.Vector3(x, 130, z), low, f.r * 0.22, '#ff6ad5', 0.25); fx.shockwave(x, z, f.r * 1.1, '#ff8ade', 0.4); fx.flash(x, 20, z, '#ffd6f3', f.r * 2, 0.18); fx.burst(x, 12, z, '#ffb0ea', 20, 170, 0.45, 160, 9); fx.scorch.put(x, z, f.r * 1.5, 8); fx.jolt(4); return;
    }
    if (f.look === 'cannon') { // 궤도포: 하늘에서 내리꽂히는 기둥
      const top = new T.Vector3(x, 1100, z), low = new T.Vector3(x, 0, z); fx.laser(top, low, f.r * 0.62, col, 1.1); fx.laser(top, low, f.r * 0.34, '#ffffff', 0.8); fx.laser(top, low, f.r * 0.16, '#ffffff', 1.15);
      for (const [k, t] of [[1.1, 0.5], [1.7, 0.75], [2.4, 1]]) fx.shockwave(x, z, f.r * k, k > 2 ? '#ffffff' : col, t); fx.flash(x, 40, z, '#ffffff', f.r * 4, 0.35); fx.explosion(x, z, f.r * 0.7, '#ffb060'); fx.explosion(x + 50, z - 26, f.r * 0.45, col, { y: 30 }); fx.explosion(x - 46, z + 24, f.r * 0.4, '#ffd9a0', { y: 20 });
      fx.chunks.throw(x, 10, z, '#5a647c', 34, 260, 8); fx.burst(x, 20, z, '#ffffff', 60, 300, 0.7, 240, 11); fx.puff(x, 10, z, '#3a4052', 18, { size: 34, grow: 80, spread: f.r * 0.7, speed: 90, rise: 40, life: 2, alpha: 0.5 }); fx.scorch.put(x, z, f.r * 2.2, 24); fx.jolt(24); return;
    }
    if (key === 'boss') { // 용암 분출
      const low = new T.Vector3(x, 0, z); fx.laser(low, new T.Vector3(x, 150, z), f.r * 0.42, '#ff6a1a', 0.5); fx.explosion(x, z, f.r * 0.8, '#ff7a2a', { smoke: '#2a1a1a' }); fx.jolt(5);
      for (let i = 0; i < 46; i++) { const a = Math.random() * TAU, k = 20 + Math.random() * 70; fx.spark.emit({ x, y: 6, z, vx: Math.cos(a) * k, vz: Math.sin(a) * k, vy: 170 + Math.random() * 190, life: 1.3, size: 13, gravity: 420, color: i % 3 ? '#ff5a14' : '#ffb84a', power: 1.7 }); }
      fx.chunks.throw(x, 8, z, '#3a2422', 9, 170, 6); fx.scorch.put(x, z, f.r * 2.1, 12); return;
    }
    if (f.r < 60) { fx.shockwave(x, z, f.r * 1.4, col, 0.5); for (let i = 0; i < 26; i++) { const a = Math.random() * TAU, d = Math.random() * f.r * 0.6; fx.spark.emit({ x: x + Math.cos(a) * d, y: 4, z: z + Math.sin(a) * d, vy: 60 + Math.random() * 50, life: 0.9, size: 9, color: '#9cff6a', power: 1.4 }); } return; }
    if (key === 'spore') { fx.explosion(x, z, f.r * 0.55, '#c8f531', { smoke: '#46661e' }); fx.shockwave(x, z, f.r, '#c8f531', 0.55); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; fx.burst(x + Math.cos(a) * f.r * 0.6, 8, z + Math.sin(a) * f.r * 0.6, '#b6e03a', 7, 120, 0.7, 300, 10); } fx.scorch.put(x, z, f.r * 1.7, 8); fx.jolt(6); }
    else if (key === 'crystal') { fx.shockwave(x, z, f.r, '#c99bff', 0.6); if (f.r < 160) fx.spikes(x, z, Math.round(f.r / 5), f.r * 0.9, '#9a55ff', 62); fx.burst(x, 20, z, '#ecd9ff', 40, 150, 0.8, 40, 10); fx.flash(x, 26, z, '#c99bff', f.r * 2, 0.24); fx.jolt(6); }
    else {
      const top = new T.Vector3(x, 760, z), low = new T.Vector3(x, 0, z); fx.laser(top, low, f.r * 0.26, col, 0.55); fx.laser(top, low, f.r * 0.09, '#ffffff', 0.5);
      fx.explosion(x, z, f.r * 0.7, '#ffa040'); fx.shockwave(x, z, f.r, col, 0.6); fx.chunks.throw(x, 6, z, '#55506a', 22, 190, 6); fx.scorch.put(x, z, f.r * 1.9, 20); fx.jolt(f.wake ? 6 : 16);
    }
  }

  // 색 구분: 아군·적 색을 바꾸고 다음에 그릴 때 전장과 유닛을 새로 만든다
  let foeTint = null, baseLights = [];
  function setTeams(ally, enemy) {
    const normal = ally === '#4ee1ff'; TEAM[0] = normal ? '#39d6ff' : ally; TEAM[1] = normal ? '#ff4a56' : enemy; M.TEAMS[0] = ally; M.TEAMS[1] = normal ? '#ff4a5e' : enemy; foeTint = normal ? null : enemy;
    baseLights.forEach((l, i) => l.color.copy(C(TEAM[i]))); if (game) { const g = game; game = null; reset(g); }
  }

  /* 늪·독구름·파편 폭풍: 바닥 원판과 알갱이 */
  const pools = [];
  function drawZones(g, dt) {
    g.zones.forEach((q, i) => {
      let p = pools[i]; if (!p) { const d = new T.CircleGeometry(1, 40); d.rotateX(-Math.PI / 2); p = pools[i] = { disc: new T.Mesh(d, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false })), edge: ringMesh(0.95, 1, '#ffffff', 0.7) }; p.disc.renderOrder = 2; scene.add(p.disc, p.edge); }
      const x = X(q.x), z = Z(q.y), k = Math.min(1, (q.t0 - q.t) * 5, q.t * 2.5), foe = q.team === 1, own = spell.zone(q), col = own ? own.col : q.follow ? '#c99bff' : q.big ? '#a24bd8' : '#9ad02a';
      p.disc.visible = p.edge.visible = true; p.disc.position.set(x, 1.6, z); p.edge.position.set(x, 2.2, z); p.disc.scale.setScalar(q.r * k); p.edge.scale.setScalar(q.r * k); p.disc.material.color.copy(C(q.follow ? '#5a2c9a' : q.big ? '#4a1f66' : '#3f6a12')); p.disc.material.opacity = q.follow ? 0.16 : 0.42 + Math.sin(time * 3) * 0.05; p.edge.material.color.copy(C(foe ? TEAM[1] : col)); p.edge.rotation.z = time * 0.4;
      if (own) { p.disc.material.color.copy(C(own.disc)); p.disc.material.opacity = own.dim; own.draw(q, x, z, k, dt, time); return; }
      if (!dt) return; const n = dt * (q.follow ? 130 : q.big ? 80 : 34);
      for (let c = Math.floor(n + Math.random()); c > 0; c--) {
        const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * q.r * 0.95, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
        if (q.follow) { const v = 150; fx.spark.emit({ x: px, y: 10 + Math.random() * 34, z: pz, vx: -Math.sin(a) * v, vz: Math.cos(a) * v, life: 0.35, size: 11, color: Math.random() < 0.4 ? '#ffffff' : col, power: 1.5 }); }
        else if (Math.random() < (q.big ? 0.22 : 0.12)) fx.smoke.emit({ x: px, y: 8, z: pz, vy: 12 + Math.random() * 14, life: 1.5, size: 20, grow: 34, color: q.big ? '#5a2f78' : '#4a6a1e', alpha: 0.34 });
        else fx.spark.emit({ x: px, y: 3, z: pz, vy: 24 + Math.random() * 30, life: 0.8, size: 7, color: Math.random() < 0.3 && q.big ? '#d6ff3f' : col, power: 1.3 });
      }
      if (q.follow && Math.random() < dt * 14) { const a = Math.random() * TAU; fx.swipe(x + Math.cos(a) * q.r * 0.55, z + Math.sin(a) * q.r * 0.55, a, 34, '#e0c4ff'); }
    });
    for (let i = g.zones.length; i < pools.length; i++) pools[i].disc.visible = pools[i].edge.visible = false;
  }

  /* ---- 매 프레임 ---- */
  const TYPE0 = { iron: 'gun', spore: 'thorn', crystal: 'prism' }, CORE0 = { iron: 'gun', spore: 'pod', crystal: 'prism' };
  const WAKE = '#ff5a2c'; // 각성한 지휘관의 빛
  const kitGeo = new T.OctahedronGeometry(3.8), kitMats = {}, kitMat = (c) => kitMats[c] || (kitMats[c] = new T.MeshBasicMaterial({ color: new T.Color(c).convertSRGBToLinear(), toneMapped: false, fog: false })); kitGeo.scale(0.72, 1.35, 0.72);
  const kitCol = Object.fromEntries(window.NF_DATA.GEAR.map((q) => [q.id, window.NF_DATA.GEAR_KINDS[q.kind].color]));
  const look = (hid) => { const h = window.NF_DATA.HEROES[hid]; return h && window.NF_DATA.FACTIONS[h.faction].heroes[0] !== h ? hid : true; }; // 첫 지휘관은 true
  let worn = {}; const dress = (o) => { worn = o; }; // 내 지휘관이 입은 겉모습: { 지휘관: { id, color, dye } }
  function born(e, g) {
    const side = g.sides[e.team], color = side && (e.team === 0 ? ALLY[side.key] : foeTint || FOE[side.key]), building = e.armor === 'building', type = e.type || (building ? (e.kind === 'core' ? CORE0 : TYPE0)[side.key] : undefined);
    const r = e.kind === 'boss' ? M.boss(e.type) : building ? M.building(side.key, e.kind, type, color, e.team) : M.mobile(side.key, type, color, e.team, e.kind === 'hero' && look(e.hid), e.kind === 'hero' && e.team === 0 && worn[e.hid]);
    Object.assign(r, { building, type, key: side ? side.key : 'boss', kind: e.kind, team: e.team, hero: e.kind === 'hero', yaw: e.team === 1 ? Math.PI : 0, px: e.x, py: e.y, walk: Math.random() * 6, speed: 0, aimT: 0, recoil: 0, flash: 0, vital: e.hp + e.sh, scale: r.group.scale.x, born: e.kind === 'unit' || e.kind === 'turret' ? 0 : 1, shots: 0 });
    r.group.rotation.order = 'YXZ'; r.group.position.set(X(e.x), 0, Z(e.y)); if (r.arms) r.armX = r.arms.position.x;
    if (building) { r.dome = new T.Mesh(geo.dome, addMat(TEAM[e.team], 0.09)); r.dome.scale.setScalar(52); r.dome.position.y = 30; r.group.add(r.dome); if (e.kind === 'turret') { fx.shockwave(X(e.x), Z(e.y), 60, TEAM[e.team], 0.6); fx.puff(X(e.x), 4, Z(e.y), '#6a6478', 10, { size: 20, grow: 40, spread: 22, speed: 40, rise: 14, life: 1.3 }); } }
    else if (r.hero) { r.mark = ringMesh(25, 28.5, e.team === 0 ? '#ffd24a' : '#ff5a4a', 0.85); r.mark.position.y = 2.6; scene.add(r.mark); }
    else if (e.wardR > 150) { r.mark = ringMesh(e.wardR - 4, e.wardR, TEAM[e.team], 0.3); r.mark.position.y = 2.4; scene.add(r.mark); } // 초중전차가 지켜 주는 둘레
    else if (e.kind === 'unit' && Math.abs(e.x - S.BASE_X[e.team]) < 160 && e.type !== 'drone' && e.type !== 'drone2') fx.laser(new T.Vector3(X(e.x), 0, Z(e.y)), new T.Vector3(X(e.x), 130, Z(e.y)), 8, TEAM[e.team], 0.35);
    if (!building) crowd.add(r.group); else scene.add(r.group); rec.set(e.id, r); return r;
  }

  function moveBuilding(r, e, g, dt) {
    const up = r.born * r.born * (3 - 2 * r.born), x = X(e.x), z = Z(e.y), hurt = e.hp / e.maxHp;
    r.group.scale.setScalar(r.scale * (1 + ((e.lv || 1) - 1) * 0.14)); r.group.position.y = -62 * r.scale * (1 - up);
    if (r.born < 1 && Math.random() < dt * 40) fx.burst(x + Math.random() * 40 - 20, 3, z + Math.random() * 40 - 20, '#ffd9a0', 2, 60, 0.4, 160, 6);
    if (e.lv > (r.lv || 1)) { fx.shockwave(x, z, 70, '#ffd24a', 0.6); fx.burst(x, 40, z, '#ffd24a', 40, 110, 0.8, 60); } r.lv = e.lv;
    if (r.turret) r.turret.rotation.y = r.yaw;
    if (r.barrel) r.barrel.position.x = -r.kick * 6; else if (r.turret) r.turret.scale.setScalar(1 + r.kick * 0.08); else if (r.spin && r.kind !== 'core') r.spin.scale.setScalar(1 + r.kick * 0.12);
    if (r.spin) r.spin.rotation.y += dt * (0.7 + r.kick * 3);
    r.dome.visible = !S.vulnerable(g, e); r.dome.material.opacity = 0.05 + Math.sin(time * 3) * 0.02;
    if (hurt < 0.6 && Math.random() < dt * 7) fx.smoke.emit({ x: x + Math.random() * 30 - 15, y: 46 * r.scale + 10, z, vx: 8, vy: 34, life: 1.7, size: 16, grow: 40, color: hurt < 0.3 ? '#1d1a20' : '#4a4652', alpha: 0.5 });
    if (hurt < 0.35 && Math.random() < dt * 26) fx.spark.emit({ x: x + Math.random() * 28 - 14, y: 30 * r.scale + 8, z: z + 8, vy: 46, life: 0.5, size: 15, color: '#ff7a2a', power: 1.5 });
  }

  function moveMobile(r, e, g, moved, dt) {
    const x = X(r.x), z = Z(r.y), k = r.scale, kick = r.kick, going = Math.min(1, r.speed / 40);
    r.walk += moved * 0.2 / k; const w = r.walk;
    r.grow = (r.grow || 1) + ((e.wake ? 1.75 : e.mode ? 1.34 : 1 + e.grade * 0.08) - (r.grow || 1)) * Math.min(1, dt * (e.wake ? 2.6 : 7));
    r.group.scale.setScalar(k * r.grow * (0.3 + 0.7 * r.born)); r.group.rotation.y = r.yaw;
    if (r.gait === 'walk') r.legs.forEach((l, i) => { const a = w + i * Math.PI; l.rotation.z = Math.sin(a) * 0.68 * going; const s = l.userData.shin; if (s) s.rotation.z = -Math.max(0, Math.cos(a)) * 0.95 * going - 0.08; });
    else if (r.gait === 'tripod') r.legs.forEach((l, i) => { const a = w * 1.3 + i * Math.PI; l.position.x = Math.sin(a) * 3 * going; l.position.y = Math.max(0, Math.cos(a)) * 2.4 * going; });
    const b = r.body, idle = Math.sin(time * 2 + e.id), t = 1 - kick, swing = t < 0.2 ? t / 0.2 : (1 - t) * (1 - t) / 0.64; // 빠르게 내지르고 천천히 거둔다
    if (r.float) { b.position.y = 2.5 + Math.sin(time * 2.6 + e.id) * 2.2; b.rotation.z = -0.16 * going; b.rotation.x = Math.sin(time * 1.7 + e.id) * 0.05; }
    else if (r.gait === 'tracks') { b.position.y = going * Math.sin(time * 34) * 0.25; b.rotation.z = kick * 0.07; if (going > 0.4 && Math.random() < dt * 14) fx.puff(x, 2, z, '#6a6272', 1, { size: 9, grow: 18, life: 0.7, speed: 8, rise: 8, alpha: 0.3 }); }
    else { b.position.y = Math.abs(Math.cos(w)) * 1.3 * going + idle * 0.25 * (1 - going); b.rotation.z = -0.1 * going; b.rotation.x = Math.sin(w) * 0.05 * going; }
    // 원거리는 뒤로 밀리고, 근접은 앞으로 달려들며 무기를 휘두른다
    if (r.attack === 'melee') { b.position.x = swing * 5.5; if (r.arms) { r.arms.rotation.z = -swing * 0.75 + idle * 0.03; r.arms.position.x = r.armX + swing * 3; } }
    else { b.position.x = -kick * 1.2; if (r.arms) { r.arms.rotation.z = kick * 0.12 + idle * 0.025; r.arms.position.x = r.armX - kick * 3; } }
    if (r.hit) { // 맞은 쪽으로 밀리며 휘청
      const q = r.hit; if (q.wait > 0) q.wait -= dt; else if ((q.k -= dt * 5) <= 0) r.hit = null; else { const f = q.k * q.k * q.amt; r.group.position.x += Math.cos(q.dir) * f * 5; r.group.position.z += Math.sin(q.dir) * f * 5; b.rotation.z -= Math.cos(q.dir + r.yaw) * f * 0.3; b.rotation.x += Math.sin(q.dir + r.yaw) * f * 0.3; }
    }
    if (r.cape) { r.cape.rotation.z = -0.1 - going * 0.5 + Math.sin(time * 5) * 0.05 * (0.4 + going); r.cape.rotation.x = Math.sin(time * 3.1) * 0.05; }
    for (const [o, axis, v] of r.spinners) o.rotation[axis] += v * dt * (1 + kick * 2);
    if (e.stunT > 0 && Math.random() < dt * 30) fx.burst(x, 26 * k, z, '#bfefff', 2, 30, 0.35);
    if (e.dotT > 0 && Math.random() < dt * 12) fx.spark.emit({ x: x + Math.random() * 16 - 8, y: 10 + Math.random() * 14 * k, z: z + Math.random() * 16 - 8, vy: 26, life: 0.7, size: 7, color: e.dotKind === 'burn' ? (Math.random() < 0.5 ? '#ff7a2a' : '#ffc04a') : Math.random() < 0.5 ? '#c46bff' : '#b6e03a', power: 1.3 });
    const gift = g.sides[e.team], power = gift && gift.buffT > 0 && gift.buff; // 수호자의 힘을 얻은 쪽은 그 색 불티가 오른다
    if (power && Math.random() < dt * (r.hero ? 26 : 7)) fx.spark.emit({ x: x + Math.random() * 22 - 11, y: 5, z: z + Math.random() * 22 - 11, vy: 52 + Math.random() * 30, life: 0.7, size: 9, color: GUARDIANS[power].color, power: 1.5 });
    if (e.slowT > 0 && Math.random() < dt * 8) fx.spark.emit({ x: x + Math.random() * 16 - 8, y: 4, z: z + Math.random() * 16 - 8, vy: 14, life: 0.6, size: 7, color: '#7fdcff' });
    if (r.mark) { r.mark.position.x = x; r.mark.position.z = z; }
    if (r.hero) {
      if (e.guardT > 0 && Math.random() < dt * 60) { const a = time * 7 + Math.floor(Math.random() * 6) * TAU / 6; fx.spark.emit({ x: x + Math.cos(a) * 30, y: 8 + Math.random() * 40, z: z + Math.sin(a) * 30, vy: 10, life: 0.35, size: 13, color: Math.random() < 0.5 ? '#ffffff' : '#c99bff', power: 1.6 }); }
      if (e.mode && Math.random() < dt * 40) fx.spark.emit({ x: x + Math.random() * 40 - 20, y: 10 + Math.random() * 40, z: z + Math.random() * 40 - 20, vy: 60, life: 0.5, size: 10, color: '#ffb347', power: 1.6 });
      if (gift.gear.length && !r.kit) { r.kit = new T.Group(); scene.add(r.kit); } // 갖춘 장비마다 그 갈래 색의 결정이 지휘관을 돈다
      if (r.kit) { while (r.kit.children.length < gift.gear.length) r.kit.add(new T.Mesh(kitGeo, kitMat(kitCol[gift.gear[r.kit.children.length].id]))); r.kit.position.set(x, 0, z); r.kit.children.forEach((m, i) => { const a = time * 1.5 + i * TAU / 3; m.position.set(Math.cos(a) * 31, 32 + Math.sin(time * 2.3 + i * 2) * 5, Math.sin(a) * 31); m.rotation.y = time * 3; m.scale.setScalar(gift.gear[i].lv > 1 ? 1.5 : 1); }); }
      if (e.wake) { // 각성: 발밑의 문양과 도는 결정, 솟는 불티
        if (!r.aura) { r.aura = new T.Group(); r.aura.add(ringMesh(0.93, 1, WAKE, 0.9), ringMesh(0.7, 0.74, WAKE, 0.6)); for (let i = 0; i < 6; i++) { const m = new T.Mesh(kitGeo, kitMat(i % 2 ? '#ffd9a0' : WAKE)); m.scale.setScalar(2.3); r.aura.add(m); } scene.add(r.aura); }
        r.aura.visible = true; r.aura.position.set(x, 3, z); r.aura.children.forEach((m, i) => { if (i < 2) { m.scale.setScalar(66 + Math.sin(time * 4 + i) * 2.5); return; } const a = time * 1.1 + i * TAU / 6; m.position.set(Math.cos(a) * 60, 22 + Math.sin(time * 2 + i * 2) * 9, Math.sin(a) * 60); m.rotation.y = time * 2; });
        if (Math.random() < dt * 60) { const a = Math.random() * TAU, d = 20 + Math.random() * 44; fx.spark.emit({ x: x + Math.cos(a) * d, y: 4, z: z + Math.sin(a) * d, vy: 90 + Math.random() * 70, life: 0.9, size: 11, color: Math.random() < 0.6 ? WAKE : '#ffd9a0', power: 1.7 }); }
      } else if (r.aura) r.aura.visible = false;
      const haste = e.hasteT > 0;
      r.mark.position.x = x; r.mark.position.z = z; r.mark.rotation.z = time * 0.6; r.mark.scale.setScalar(1 + Math.sin(time * 3) * 0.03);
      if (e.recallT > 0) { if (Math.random() < dt * 90) { const a = time * 9 + Math.random(); fx.spark.emit({ x: x + Math.cos(a) * 26, y: 3, z: z + Math.sin(a) * 26, vy: 120, life: 0.9, size: 9, color: '#8ff4ff', power: 1.5 }); } if (Math.random() < dt * 3) fx.shockwave(x, z, 44, '#8ff4ff', 0.5); }
      if (haste && Math.random() < dt * 34) fx.spark.emit({ x: x + Math.random() * 22 - 11, y: 6, z: z + Math.random() * 22 - 11, vy: 74, life: 0.6, size: 10, color: '#ffd24a', power: 1.5 });
    }
  }

  // 규칙은 1초에 30번만 움직인다. 한 걸음 전 자리를 적어 두고 그 사이를 이어 그려, 빠른 화면에서도 매끄럽게 움직인다
  function before(g) { if (g === game) for (const e of g.ents) { const r = rec.get(e.id); if (r) { r.ox = e.x; r.oy = e.y; } } }
  function at(e, view) { const r = rec.get(e.id), a = view.alpha == null ? 1 : view.alpha; return !r || r.ox == null || a >= 1 || a < 0 || Math.hypot(e.x - r.ox, e.y - r.oy) > 40 ? { x: e.x, y: e.y } : { x: r.ox + (e.x - r.ox) * a, y: r.oy + (e.y - r.oy) * a }; } // 점멸·귀환은 잇지 않는다
  // 맞은 쪽으로 밀리고 휘청인다. wait: 포탄이 날아가는 동안
  function shove(r, dir, amt, wait) { if (!r || r.building || (r.hit && r.hit.k > 0.35 && r.hit.amt >= amt)) return; r.hit = { dir, amt: amt / Math.max(1, r.scale * 0.8), k: 1, wait: wait || 0 }; }
  function shoveAll(x, z, radius, team, amt) { for (const m of [rec, lost]) for (const r of m.values()) if (!r.building && r.team !== team) { const dx = r.group.position.x - x, dz = r.group.position.z - z; if (dx * dx + dz * dz < radius * radius) shove(r, Math.atan2(dz, dx), amt); } }

  function sync(g, view, dt) {
    const seen = new Set(); lost.clear();
    blobs.begin();
    for (const e of g.ents) {
      if (e.hp <= 0) { const r = rec.get(e.id); if (r && e.kind === 'hero') { seen.add(e.id); r.group.visible = r.mark.visible = false; if (r.kit) r.kit.visible = false; if (r.aura) r.aura.visible = false; r.down = true; } continue; }
      seen.add(e.id);
      const r = rec.get(e.id) || born(e, g);
      if (r.down) { r.down = false; r.px = e.x; r.py = e.y; fx.laser(new T.Vector3(X(e.x), 0, Z(e.y)), new T.Vector3(X(e.x), 240, Z(e.y)), 20, TEAM[e.team], 0.6); fx.shockwave(X(e.x), Z(e.y), 80, TEAM[e.team], 0.6); }
      const visible = !e.dead && (view.all || S.visibleTo(g, 0, e));
      r.group.visible = visible; if (r.kit) r.kit.visible = visible; if (r.aura && !visible) r.aura.visible = false; if (r.mark) r.mark.visible = visible;
      const q = r.building ? e : at(e, view); r.x = q.x; r.y = q.y;
      const dx = q.x - r.px, dy = q.y - r.py; let moved = Math.hypot(dx, dy);
      r.px = q.x; r.py = q.y;
      if (!visible) continue;
      r.group.position.x = X(q.x); r.group.position.z = Z(q.y);
      if (moved > 60) moved = 0; // 점멸·귀환은 걸음으로 치지 않는다
      if (dt > 0) r.speed += (moved / dt - r.speed) * Math.min(1, dt * 12);
      r.born = Math.min(1, r.born + dt * (r.building ? 1.1 : 3.5));
      // 반동은 1에서 0으로, 맞으면 잠깐 번쩍
      if (r.recoil > 0) { r.kick = 1; r.recoil = 0; } r.kick = Math.max(0, (r.kick || 0) - dt * (r.attack === 'melee' ? 4.2 : 6));
      const vital = e.hp + e.sh; if (vital < r.vital - e.maxHp * 0.012 && !fx.opt.calm && e.kind !== 'core' && r.flash < -0.3) r.flash = 0.06; r.vital = vital; r.flash -= dt; lit(r, r.flash > 0, e.team < 2 && S.veiled(g, e) && !(e.revealT > g.t));
      blobs.put(X(q.x), Z(q.y), (r.building ? (e.kind === 'core' ? 190 : e.kind === 'tower' ? 128 : 88) : e.r * 4.2) * r.born);
      r.aimT -= dt; let want = r.yaw;
      if (r.aimT > 0) want = r.aim; else if (moved > 0.05) want = Math.atan2(-dy, dx);
      r.yaw += (((want - r.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI) * Math.min(1, dt * 12);
      if (r.building) moveBuilding(r, e, g, dt); else moveMobile(r, e, g, moved, dt);
    }
    for (const [id, r] of rec) if (!seen.has(id)) { rec.delete(id); lit(r, false); if (r.group.visible && !(r.key === 'crystal' && !r.building)) { if (r.dome) r.dome.visible = false; lost.set(id, r); fallen.push({ r, t: 0, core: r.kind === 'core', life: r.kind === 'core' ? FINALE + 0.08 : r.building ? 2.2 : 1.5, dir: Math.random() < 0.5 ? 1 : -1 }); } else forget(r); }
    // 쓰러짐: 사람형은 넘어지고, 건물은 기울며 가라앉고, 벌레는 주저앉는다
    for (let i = fallen.length - 1; i >= 0; i--) {
      const f = fallen[i], q = f.r.group; f.t += dt; const k = Math.min(1, f.t / f.life);
      if (k >= 1) { forget(f.r); fallen.splice(i, 1); continue; }
      if (f.core) { q.rotation.z = k * k * 0.12 * f.dir; q.position.y = -k * k * 12; q.position.x += (Math.random() - 0.5) * 3 * k; if (Math.random() < dt * 30) fx.puff(q.position.x, 40, q.position.z, '#3a3642', 1, { size: 30, grow: 60, spread: 60, life: 1.4 }); }
      else if (f.r.building) { q.rotation.x = f.dir * k * k * 0.5; q.rotation.z = k * k * 0.28; q.position.y = -k * k * 80 * f.r.scale; q.position.x += (Math.random() - 0.5) * 1.6 * (1 - k); if (Math.random() < dt * 24) fx.puff(q.position.x, 6, q.position.z, '#3a3642', 1, { size: 26, grow: 50, spread: 24, life: 1.6 }); }
      else { // 마지막으로 맞은 쪽으로 날아가 쓰러진다. 세게 맞을수록 높이, 멀리
        const h = f.r.hit, dir = h ? h.dir : f.dir > 0 ? 0 : Math.PI, pow = Math.min(2.2, h ? h.amt : 0.5), fall = Math.min(1, f.t / (0.34 + pow * 0.1)), back = -Math.cos(dir + f.r.yaw) >= 0 ? 1 : -1, v = 70 * pow * (1 - fall) * dt;
        q.position.x += Math.cos(dir) * v; q.position.z += Math.sin(dir) * v; if (f.r.key === 'spore') q.scale.set(f.r.scale * (1 + fall * 0.2), f.r.scale * (1 - fall * 0.7), f.r.scale * (1 + fall * 0.2)); else { q.rotation.z = fall * (2 - fall) * 1.5 * back; q.rotation.x = Math.sin(dir + f.r.yaw) * fall * 0.5; }
        q.position.y = Math.sin(fall * Math.PI) * 13 * Math.max(0, pow - 0.4) - Math.max(0, f.t - 0.85) * 18;
      }
    }
    blobs.end();
  }

  /* 본진 파괴: 잇달아 터지다가 FINALE 초에 크게 터진다 */
  const FINALE = 2.2; let fin = null;
  function finale(g, loser) { fin = { g, x: X(S.BASE_X[loser]), t: 0, n: 0, key: g.sides[loser].key, col: TEAM[loser], win: TEAM[1 - loser] }; }
  function drawFinale(dt) {
    const f = fin, rnd = (n) => (Math.random() - 0.5) * n, heat = Math.min(1, f.t / FINALE); f.t += dt;
    for (let i = Math.floor(dt * (60 + heat * 260) + Math.random()); i > 0; i--) { const c = Math.random(); fx.spark.emit({ x: f.x + rnd(110), y: 6 + Math.random() * 60, z: rnd(90), vx: rnd(30), vy: 70 + Math.random() * 130 * heat, vz: rnd(30), life: 0.5 + Math.random() * 0.4, size: 14 + Math.random() * 20 * heat, color: c < 0.45 ? '#ff7a2a' : c < 0.8 ? '#ffb347' : f.col, power: 1.4 }); }
    if (Math.random() < dt * 22) fx.puff(f.x + rnd(80), 50, rnd(60), '#2f2c36', 1, { size: 34, grow: 80, spread: 30, rise: 70, life: 1.6, alpha: 0.5 });
    while (f.n < 9 && f.t > f.n * 0.24) { f.n++; const x = f.x + rnd(150), z = rnd(120); fx.explosion(x, z, 24 + Math.random() * 26, f.n % 2 ? '#ff9b3a' : f.col, { y: 14 + Math.random() * 60 }); (f.key === 'crystal' ? fx.shards : fx.chunks).throw(x, 40, z, f.col, 8, 170, 6); fx.jolt(5 + f.n * 0.7); }
    if (f.t > FINALE) {
      fx.flash(f.x, 50, 0, '#ffe9c8', 380, 0.35); fx.explosion(f.x, 0, 120, '#ffb347', { y: 40 }); for (const [r, t, c] of [[520, 1.1, f.win], [330, 0.8, '#ffb35a'], [210, 0.6, f.col]]) fx.shockwave(f.x, 0, r, c, t);
      fx.laser(new T.Vector3(f.x, 0, 0), new T.Vector3(f.x, 900, -60), 30, '#ffd9a0', 0.9); fx.laser(new T.Vector3(f.x, 0, 0), new T.Vector3(f.x, 900, -60), 9, '#ffffff', 0.7); (f.key === 'crystal' ? fx.shards : fx.chunks).throw(f.x, 40, 0, f.col, 46, 300, 10); fx.chunks.throw(f.x, 40, 0, '#3a4156', 30, 260, 9);
      fx.puff(f.x, 16, 0, '#2f2c36', 26, { size: 50, grow: 90, spread: 90, speed: 90, rise: 40, life: 2.6, alpha: 0.55 }); fx.jolt(26); fin = null;
    }
  }

  function draw(g, view, dt) {
    if (g !== game) reset(g);
    time += dt; if (fin) { if (fin.g !== g) fin = null; else drawFinale(dt); }
    aimCamera(view);
    world.update(time, { cx: camera.position.x, storm: g.stormT > 0 ? 1 : 0, scale: view.ch * view.dpr / (2 * Math.tan(camera.fov * Math.PI / 360)) }); world.setBorder(border(g));
    sync(g, view, dt); drawWells(g); spell.begin(); drawZones(g, dt); for (const p of g.pending) if (p.look) spell.fall(p, dt); spell.end(dt); spell.marks(g.ents.filter((e) => e.markT > 0 && e.hp > 0 && !e.dead && (view.all || S.visibleTo(g, 0, e))), time); drawAim(g, view);
    for (const f of view.fx) if (!f.seen) { f.seen = true; spawnFx(f); }
    fx.update(dt); lagStep = dt; for (const n of nums) { n.age += dt; n.idle += dt; n.pop = Math.max(0, n.pop - dt * 7); }

    g.slots.forEach((sl, i) => { slotMeshes[i].visible = !sl.ent && !view.cine; });
    const sel = view.selected && (view.selected.ent || view.selected);
    selRing.visible = !!sel; selRange.visible = !!(sel && sel.range);
    if (sel) { const o = sel.kind ? at(sel, view) : sel; selRing.position.set(X(o.x), 3, Z(o.y)); selRange.position.set(X(o.x), 3, Z(o.y)); if (sel.range) { const q = sel.kind ? S.reach(sel) : sel.range; selRange.scale.set(q, q, 1); } }
    drawMark(view);
    const o = g.sides[0].hero.order;
    moveMark.visible = !!(o && o.type === 'move');
    if (moveMark.visible) { moveMark.position.set(X(o.x), 3, Z(o.y)); moveMark.scale.setScalar(1 + (time * 2) % 0.6); }
    // 광역 기술 예고: 테두리와 함께 안쪽이 차오른다
    while (telegraphs.length < g.pending.length) { const m = new T.Group(); m.add(ringMesh(0.94, 1, '#ffffff', 0.95), new T.Mesh(new T.CircleGeometry(1, 40), addMat('#ffffff', 0.28))); m.children[1].rotation.x = -Math.PI / 2; scene.add(m); telegraphs.push(m); }
    telegraphs.forEach((m, i) => {
      const p = g.pending[i]; m.visible = !!p; if (!p) return;
      const k = 1 - Math.max(0, p.t) / p.t0; m.children.forEach((c) => c.material.color.copy(C(GUARDIANS[p.look] ? GUARDIANS[p.look].color : TEAM[p.team]))); m.position.set(X(p.x), 5, Z(p.y)); m.scale.set(p.radius, 1, p.radius); m.children[1].scale.setScalar(Math.max(0.01, k));
    });
    crowd.flush(camera);
    if (useBloom && bloom) bloom.render(scene, camera); else { renderer.setRenderTarget(null); renderer.render(scene, camera); }
    drawOverlay(g, view);
  }

  const GIANT = { juggernaut: 96, broodmother: 92, avatar: 138 }; // 결전 병기의 키 (체력 막대를 머리 위에)
  /* 내 지휘관이 준 피해를 숫자로 띄운다. 잇달아 들어간 피해는 한 숫자에 더한다 */
  let nums = [], lagStep = 0;
  function number(f) {
    const n = nums.find((q) => q.id === f.id && q.idle < 0.3 && q.age < 0.9); if (n) { n.v += f.v; n.idle = 0; n.pop = 1; n.x = f.x; n.y = f.y; return; }
    nums.push({ id: f.id, v: f.v, x: f.x, y: f.y, age: 0, idle: 0, pop: 1, side: f.id % 2 ? 1 : -1 }); if (nums.length > 26) nums.shift();
  }
  function bounty(f) { nums = nums.filter((n) => n.x !== f.x || n.y !== f.y); } // 막타로 받은 광석을 보여 줄 때는 그 숫자를 거둔다
  let put = []; // 이번 화면에 놓은 글자 자리
  function drawNums(x, view) {
    nums = nums.filter((n) => n.idle < 0.75); // 뭉친 적을 함께 맞혀도 숫자가 겹치지 않게 위로 비킨다
    for (const n of nums) { if (n.v < 1) continue; const p = project(view, n.x, n.y, 42 + Math.min(1, n.age) * 34); if (!p.front) continue; const big = Math.min(11, n.v / 32); x.globalAlpha = Math.min(1, (0.75 - n.idle) * 4); x.font = `800 ${(13 + big) * (1 + n.pop * 0.35)}px sans-serif`; x.lineWidth = 3; x.strokeStyle = 'rgba(8,10,24,.85)'; x.fillStyle = n.v >= 150 ? '#ffb35a' : '#ffffff'; const s = Math.round(n.v), dx = p.x + n.side * (16 + n.age * 14), wide = String(s).length * (13 + big) * 0.6 + 4, tall = 14 + big; let y = p.y; for (let k = 0, hit; k < 6 && (hit = put.find((q) => Math.abs(q.x - dx) < (q.w + wide) / 2 && Math.abs(q.y - y) < (q.h + tall) / 2)); k++) y = hit.y - (hit.h + tall) / 2; put.push({ x: dx, y, w: wide, h: tall }); x.strokeText(s, dx, y); x.fillText(s, dx, y); }
    x.globalAlpha = 1;
  }

  // 고참은 갈매기 하나, 에이스는 둘
  const vets = [];
  function chevrons(x, k) { // vets: [가로, 세로, 단계] 를 이어 붙인 것. 모두를 두 획으로 긋는다
    if (!vets.length) return; x.lineCap = x.lineJoin = 'round'; x.beginPath();
    for (let j = 0; j < vets.length; j += 3) for (let i = 0; i < vets[j + 2]; i++) { const cx = vets[j], v = vets[j + 1] - i * 4.6 * k; x.moveTo(cx - 5.5 * k, v); x.lineTo(cx, v - 4 * k); x.lineTo(cx + 5.5 * k, v); }
    x.lineWidth = 4.6 * k; x.strokeStyle = 'rgba(8,10,24,.8)'; x.stroke(); x.lineWidth = 2.2 * k; x.strokeStyle = '#ffd24a'; x.stroke(); x.lineCap = 'butt'; x.lineJoin = 'miter'; vets.length = 0;
  }
  // 승급한 병과의 병사마다 금빛 기둥이 솟는다
  function promoted(f) {
    const ace = f.lv > 1; for (const r of rec.values()) { if (r.type !== f.id || r.team !== f.team || r.kind !== 'unit' || r.x == null) continue; const x = X(r.x), z = Z(r.y); fx.shockwave(x, z, ace ? 46 : 34, '#ffd24a', 0.5); fx.laser(new T.Vector3(x, 0, z), new T.Vector3(x, ace ? 120 : 70, z), ace ? 9 : 5, '#ffd24a', 0.4);
      for (let i = 0; i < (ace ? 14 : 7); i++) { const a = i * TAU / 7; fx.spark.emit({ x: x + Math.cos(a) * 13, y: 3 + i, z: z + Math.sin(a) * 13, vy: 70, life: 0.7, size: 8, color: i % 3 ? '#ffd24a' : '#fff6d8', power: 1.6 }); } }
  }

  function drawOverlay(g, view) {
    const x = octx;
    x.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); x.clearRect(0, 0, view.cw, view.ch); if (view.cine || view.outro) return;
    edgeArrow(view, x);
    const k = Math.max(0.6, Math.min(1.2, 0.75 / unitsPerPixel(view)));
    for (const e of g.ents) {
      if (e.hp <= 0 || e.dead || !(view.all || S.visibleTo(g, 0, e)) || (e.kind === 'unit' && !e.grade && e.hp >= e.maxHp && e.sh >= e.maxSh)) continue;
      const h = GIANT[e.type] || (e.kind === 'unit' ? e.r * 3.2 : e.kind === 'hero' ? (e.wake ? 142 : 84) : e.kind === 'core' ? 150 : e.kind === 'tower' ? 110 : e.kind === 'boss' ? 110 : 80);
      const r = rec.get(e.id), o = r && r.x != null ? r : e, p = project(view, o.x, o.y, h);
      if (!p.front || p.x < -80 || p.x > view.cw + 80) continue;
      if (e.grade) { vets.push(p.x, p.y - 3.5 * k, e.grade); if (e.hp >= e.maxHp && e.sh >= e.maxSh) continue; }
      const giant = GIANT[e.type], w = (giant ? 60 : e.kind === 'unit' ? 24 : e.kind === 'hero' ? (e.wake ? 84 : 56) : e.kind === 'core' ? 120 : 68) * k, bh = (giant ? 6 : e.kind === 'unit' ? 3.5 : 7) * k;
      const x0 = p.x - w / 2, total = e.maxHp + e.maxSh, hw = w * Math.max(0, e.hp) / total;
      x.fillStyle = 'rgba(0,0,0,.65)'; x.fillRect(x0 - 1, p.y - 1, w + 2, bh + 2);
      x.fillStyle = e.team === 0 ? (foeTint ? TEAM[0] : '#3ddc84') : TEAM[e.team]; x.fillRect(x0, p.y, hw, bh);
      if (r && e.kind !== 'unit' || giant) { const now = (Math.max(0, e.hp) + e.sh) / total; r.lag = r.lag == null || r.lag < now ? now : Math.max(now, r.lag - lagStep * (0.25 + (r.lag - now) * 2.2)); if (r.lag > now + 0.004) { x.fillStyle = '#fff2c4'; x.fillRect(x0 + w * now, p.y, w * (r.lag - now), bh); } } // 방금 깎인 만큼이 잠깐 남는다
      if (e.sh > 0) { x.fillStyle = '#d9b8ff'; x.fillRect(x0 + hw, p.y, w * e.sh / total, bh); }
      if (e.kind === 'hero') { x.fillStyle = '#ffd24a'; x.font = `bold ${13 * k}px sans-serif`; x.textAlign = 'right'; x.fillText(e.level, x0 - 4, p.y + bh); }
      if (e.lv > 1) { x.fillStyle = '#ffd24a'; x.font = `${11 * k}px sans-serif`; x.textAlign = 'center'; x.fillText('★'.repeat(e.lv - 1), p.x, p.y - 3); }
    }
    chevrons(x, k); x.textAlign = 'center'; put = [];
    for (const f of view.fx) {
      if (f.type !== 'gold' && f.type !== 'level') continue;
      if (f.row === undefined) { const used = view.fx.filter((o) => o !== f && o.type === 'gold' && o.row >= 0 && Math.abs(o.x - f.x) < 60 && Math.abs(o.y - f.y) < 40).map((o) => o.row); f.row = 0; while (f.type === 'gold' && used.includes(f.row)) f.row++; } // 한꺼번에 받은 광석은 층층이 쌓아 겹치지 않게
      const p = project(view, f.x, f.y, 50 + (1 - f.t / f.max) * 40); p.y -= f.row * 17;
      x.globalAlpha = Math.min(1, f.t * 3); x.fillStyle = '#ffd24a'; x.strokeStyle = '#000'; x.lineWidth = 3;
      const text = f.type === 'gold' ? '+' + f.v : 'LEVEL UP'; x.font = `900 ${f.type === 'gold' ? 17 : 21}px sans-serif`;
      x.strokeText(text, p.x, p.y); x.fillText(text, p.x, p.y); x.globalAlpha = 1; put.push({ x: p.x, y: p.y, w: text.length * 10 + 4, h: 16 });
    }
    drawNums(x, view);
  }

  /* 초상화: 실제 모델을 작은 그림으로 찍어 버튼에 쓴다 */
  const shots = {};
  function portrait(key, type, o) {
    const team = o && o.team || 0, hero = o && o.hero ? (o.hero === true ? true : look(o.hero)) : false, tower = !!(o && o.tower), N = o && o.size || 144, skin = hero && !team ? (o.skin || worn[o.hero]) : null, id = [key, type, team, hero, tower, TEAM[team], N, skin ? skin.id : ''].join(); if (shots[id]) return shots[id];
    const m = tower ? M.building(key, 'turret', type, team ? foeTint || FOE[key] : ALLY[key], team) : M.mobile(key, type, team ? foeTint || FOE[key] : ALLY[key], team, hero, skin), stage = new T.Scene(), big = N > 200, rt = new (big && renderer.capabilities.isWebGL2 ? T.WebGLMultisampleRenderTarget : T.WebGLRenderTarget)(N, N, { stencilBuffer: true }), px = new Uint8Array(N * N * 4), box = new T.Box3(), size = new T.Vector3(), mid = new T.Vector3();
    rt.texture.encoding = T.sRGBEncoding; stage.environment = scene.environment; m.group.rotation.y = -0.62; stage.add(m.group); m.group.updateMatrixWorld(true); box.setFromObject(m.group); box.getSize(size); box.getCenter(mid);
    const key1 = new T.DirectionalLight('#fff2dc', 3), rim = new T.DirectionalLight(C(TEAM[team]), 2.6); key1.position.set(-3, 5, 6); rim.position.set(4, 3, -5); stage.add(key1, rim, new T.HemisphereLight('#aab8ff', '#30283a', 0.7));
    const r = Math.max(size.y, size.x * 0.8) * (big ? 0.6 : hero ? 0.47 : 0.56), cam = new T.OrthographicCamera(-r, r, r, -r, 1, 2000), up = hero && !big ? size.y * 0.1 : 0; cam.position.set(mid.x + 60, mid.y + up + 130, mid.z + 380); cam.lookAt(mid.x, mid.y + up, mid.z);
    const shadow = renderer.shadowMap.enabled, col = new T.Color(), a = renderer.getClearAlpha(); renderer.getClearColor(col); renderer.shadowMap.enabled = false;
    renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(stage, cam); renderer.readRenderTargetPixels(rt, 0, 0, N, N, px); renderer.setRenderTarget(null); renderer.setClearColor(col, a); renderer.shadowMap.enabled = shadow; rt.dispose();
    const c = document.createElement('canvas'), x = c.getContext('2d'), img = x.createImageData(N, N); c.width = c.height = N;
    for (let y = 0; y < N; y++) img.data.set(px.subarray((N - 1 - y) * N * 4, (N - y) * N * 4), y * N * 4);
    x.putImageData(img, 0, 0); return shots[id] = c.toDataURL();
  }

  function minimap(ctx, g, view, w, h) {
    ctx.clearRect(0, 0, w, h);
    const sx = w / S.W, sy = h / S.H;
    const m = g.map; ctx.fillStyle = '#2a2d4a'; ctx.fillRect(0, (S.LANE_Y - m.half) * sy, w, m.half * 2 * sy);
    if (m.lake) { ctx.fillStyle = '#d2491a'; ctx.beginPath(); ctx.ellipse(m.lake.x * sx, m.lake.y * sy, m.lake.rx * sx, m.lake.ry * sy, 0, 0, TAU); ctx.fill(); }
    for (const q of m.rocks || []) { ctx.fillStyle = m.cannon ? '#b4602a' : '#a9cbe8'; ctx.beginPath(); ctx.ellipse(q.x * sx, q.y * sy, q.rx * sx, q.ry * sy, 0, 0, TAU); ctx.fill(); }
    for (const q of g.wells) { ctx.fillStyle = q.owner < 0 ? (m.fire ? '#ff9a3c' : '#ffd24a') : TEAM[q.owner]; ctx.strokeStyle = '#0b0f22'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(q.x * sx, q.y * sy - 11); ctx.lineTo(q.x * sx + 9, q.y * sy); ctx.lineTo(q.x * sx, q.y * sy + 11); ctx.lineTo(q.x * sx - 9, q.y * sy); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    for (const p of g.pending) if (p.team > 1 || p.wake || p.cannon) { ctx.fillStyle = p.cannon ? TEAM[p.team] + 'aa' : '#ffb84a88'; ctx.beginPath(); ctx.arc(p.x * sx, p.y * sy, p.radius * sx * (p.cannon ? 1.2 + 1.6 * Math.max(0, p.t / p.t0) : 1.6), 0, TAU); ctx.fill(); }
    for (const e of g.ents) {
      if (e.hp <= 0 || e.dead || !(view.all || S.visibleTo(g, 0, e))) continue;
      const s = e.kind === 'unit' ? 6 : e.kind === 'hero' ? (e.wake ? 24 : 14) : e.kind === 'core' ? 22 : 11;
      ctx.fillStyle = e.kind === 'hero' && e.team === 0 ? '#fff' : TEAM[e.team];
      ctx.fillRect(e.x * sx - s / 2, e.y * sy - s / 2, s, s);
    }
    const half = view.cw * unitsPerPixel(view) / 2;
    ctx.strokeStyle = '#ffffffaa'; ctx.lineWidth = 2; ctx.strokeRect((view.cam - half) * sx, 1, half * 2 * sx, h - 2);
  }

  const memory = () => Object.assign({}, renderer.info.memory, renderer.info.render);
  root.NF_RENDER = { dress, FINALE, finale, before, at, number, bounty, promoted, restore, get scene() { return scene; }, get renderer() { return renderer; }, init, reset, resize, draw, options: (o) => Object.assign(fx.opt, o), setTeams, portrait, minimap, project, toWorld, unitsPerPixel, setQuality, memory };
})(window);
