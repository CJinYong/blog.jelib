/* 최전선(1인칭) — 3D 화면, 조작, HUD */
(function () {
  'use strict';
  const T = window.THREE, F = window.NF_FPS, M = window.NF_MODELS, S = window.NF_SETTINGS, U = window.NF_FPS_UI, META = window.NF_META;
  // 첫 화면의 배경 전투는 소리를 내지 않는다. 전투음은 일어난 곳(src)의 방향과 거리에 맞춰 들려준다
  let src = null;
  const A = Object.assign({}, window.NF_AUDIO, { play(name) { if (!demo || name === 'click' || name === 'unlock') window.NF_AUDIO.play(name, src && U.FAR[name] ? U.hear(g.p, src.x, src.z, U.FAR[name]) : undefined); } });
  const $ = (id) => document.getElementById(id);
  const TAU = Math.PI * 2;
  const touch = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 저장 불가 */ } } };
  let g = null, paused = false, demo = false, lastStart = {}, high = true, slow = 0;
  let renderer, scene, camera, vScene, vCamera, octx, sun, ok3d = true, shake = 0, time = 0, last = 0, acc = 0, kick = 0, hurtA = 0, hitA = 0, hitHead = false, walk = 0;
  S.defaults({ autoFire: touch }); // 휴대폰은 조준하면 자동 사격이 기본
  const pad = window.NF_PAD.open(U.PADS), K = U.controls(S, F, { touch, pad }), input = { mx: 0, mz: 0, fire: false, sprint: false, jump: false, dash: false };
  const enemies = new Map(), allies = new Map(), pickupMeshes = [], corpses = [], hazardMeshes = [], wellMeshes = [], effects = [], texts = [], hurtDirs = [];
  const THEMES = [['#33204f', '#1d1234', '#592048'], ['#10404f', '#0d2633', '#1f7a6a'], ['#52261a', '#33161a', '#a0522a'], ['#4a0f2e', '#2a0a1f', '#c01850']]
    .map((t) => t.map((c) => new T.Color(c)));
  const CANYON = [['#5a2410', '#2c130c', '#d0601a'], ['#601a10', '#300e0a', '#e04a10'], ['#48102a', '#240a18', '#d02a50'], ['#601408', '#300804', '#ff5a00']]
    .map((t) => t.map((c) => new T.Color(c)));
  const CITY = [['#2a1c5a', '#140e30', '#c0308a'], ['#14305e', '#0a1430', '#2090c0'], ['#3a1650', '#180a2a', '#d0486a'], ['#40102e', '#1c0616', '#e02060']]
    .map((t) => t.map((c) => new T.Color(c)));
  const themeOf = () => (g.mapKey === 'canyon' ? CANYON : g.mapKey === 'city' ? CITY : THEMES)[g.stage % 4];
  // 접근성 설정 (설정 모듈이 없으면 기본값): 흔들림 0~1, 번쩍임 줄이기
  const setting = (k, def) => { const v = S && S.get ? S.get(k) : undefined; return v === undefined ? def : v; };
  let shock = 0; // 피격·큰 폭발 때 화면 가장자리 색이 잠깐 갈라지는 세기
  let groundMat, mapGroup = null, nature = null, city = null, world = null;
  // 화면에 보이는 색(sRGB)을 셰이더가 쓰는 선형 색으로 바꾼다
  const lin = (hex) => new T.Color(hex).convertSRGBToLinear(), tint = (color, hex) => color.set(hex).convertSRGBToLinear();
  // 전장에 맞춰 바닥색을 바꾸고 바위와 용암을 배치
  function applyMap() {
    if (mapGroup) {
      scene.remove(mapGroup);
      mapGroup.traverse((o) => { if (!o.isMesh) return; o.geometry.dispose(); if (o.material !== M.solidMat && o.material !== M.glowMat) o.material.dispose(); });
    }
    mapGroup = new T.Group(); scene.add(mapGroup);
    const isCity = g.mapKey === 'city';
    world.setMap(g.mapKey);
    tint(groundMat.color, g.mapKey === 'canyon' ? '#c8988a' : isCity ? '#90929e' : '#b0b0ba');
    // 도심에서는 소행성 대신 거리 풍경 (처음 고를 때 한 번만 만든다)
    if (isCity && !city) { city = window.NF_CITY.create(); scene.add(city); }
    if (city) city.visible = isCity;
    nature.visible = !isCity;
    for (const q of g.map.pools) {
      const [deep, edge, mid] = isCity ? ['#0b3a66', '#3ad8ff', '#8ff0ff'] : ['#a02e08', '#ff7a10', '#ff9a20'];
      const lava = new T.Mesh(new T.CircleGeometry(q.r, 28), new T.MeshBasicMaterial({ color: lin(deep), toneMapped: false })), rim = new T.Mesh(new T.RingGeometry(q.r * 0.86, q.r * 1.08, 28), additive(edge, 0.45)), core = new T.Mesh(new T.CircleGeometry(q.r * 0.45, 20), additive(mid, 0.2));
      for (const [m, y] of [[lava, 0.04], [rim, 0.06], [core, 0.07]]) { m.rotation.x = -Math.PI / 2; m.position.set(q.x, y, q.z); mapGroup.add(m); }
    }
    for (const [i, rk] of g.map.rocks.entries()) {
      const k = rk.r;
      const m = M.merge(isCity ? [ // 석등
        [M.G.cyl(k * 0.95, k, 0.5, 8), '#6a6c80', [0, 0.25, 0]], [M.G.cyl(k * 0.38, k * 0.5, 1.5, 8), '#80839a', [0, 1.2, 0]], [M.G.cyl(k * 0.75, k * 0.5, 0.35, 8), '#6a6c80', [0, 2.1, 0]],
        [M.G.box(k * 0.8, 0.65, k * 0.8), '#ffc86a', [0, 2.6, 0], null, null, true], [M.G.cone(k * 1.15, 0.75, 6), '#3a3e56', [0, 3.3, 0]], [M.G.ball(k * 0.18, 0), '#80839a', [0, 3.8, 0]],
      ] : [[new T.DodecahedronGeometry(1), '#3a2420', [0, 1.3, 0], [i, i * 2, 0], [rk.r, 2, rk.r]], [new T.DodecahedronGeometry(1), '#2a1814', [rk.r * 0.4, 0.5, rk.r * 0.3], [1, i, 2], [rk.r * 0.7, 0.8, rk.r * 0.7]], [M.G.oct(0.3), '#ff8a2a', [0, 3.3, 0], null, [1, 2, 1], true]]);
      const o = new T.Group(), a = new T.Mesh(m.solid, M.solidMat); a.castShadow = true; o.add(a, new T.Mesh(m.glow, M.glowMat)); o.position.set(rk.x, 0, rk.z); mapGroup.add(o);
    }
  }
  const skyU = { low: { value: THEMES[0][0].clone() }, glow: { value: THEMES[0][2].clone() } };
  let bloom = null, muzzleLight, boomLight, dust;
  let pads = [], shotMeshes = [], towerObj = null, towerKey = '', coreObj, drones = [], guns = null, muzzle, flashLight, particles;
  const geo = {};

  /* ---------------- 장면 ---------------- */
  const additive = (color, opacity) => new T.MeshBasicMaterial({ color: lin(color), toneMapped: false, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
  function glowTex() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, '#fff'); r.addColorStop(0.3, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = r; x.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(c);
  }
  // 뾰족한 갈래가 뻗은 총구 불꽃
  function flashTex() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'); x.translate(64, 64); x.globalCompositeOperation = 'lighter';
    const spike = (a, len, w, o) => { const q = x.createLinearGradient(0, 0, len, 0); q.addColorStop(0, `rgba(255,255,255,${o})`); q.addColorStop(1, 'rgba(255,255,255,0)'); x.save(); x.rotate(a); x.fillStyle = q; x.beginPath(); x.moveTo(0, -w); x.quadraticCurveTo(len * 0.5, -w * 0.5, len, 0); x.quadraticCurveTo(len * 0.5, w * 0.5, 0, w); x.fill(); x.restore(); };
    [[0.2, 62, 9], [1.35, 46, 7], [2.3, 58, 8], [3.5, 60, 9], [4.4, 40, 6], [5.4, 54, 8], [0.8, 30, 5], [2.9, 32, 5]].forEach(([a, l, w]) => spike(a, l, w, 0.75));
    const r = x.createRadialGradient(0, 0, 0, 0, 0, 40); r.addColorStop(0, '#fff'); r.addColorStop(0.35, 'rgba(255,255,255,.75)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(-64, -64, 128, 128);
    return new T.CanvasTexture(c);
  }
  function sprite(color, size) { const s = new T.Sprite(new T.SpriteMaterial({ map: geo.tex, color: lin(color), toneMapped: false, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); s.scale.set(size, size, 1); return s; }
  function scaled(obj, k) { const w = new T.Group(); obj.scale.multiplyScalar(k); w.add(obj); return w; }

  function makeParticles() {
    const N = 2400, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), bg = new T.BufferGeometry();
    bg.setAttribute('position', new T.BufferAttribute(pos, 3)); bg.setAttribute('color', new T.BufferAttribute(col, 3));
    const pts = new T.Points(bg, new T.PointsMaterial({ size: 0.45, toneMapped: false, map: geo.tex, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
    pts.frustumCulled = false;
    const d = Array.from({ length: N }, () => ({ life: 0 })), c = new T.Color();
    let next = 0;
    return {
      pts,
      burst(x, y, z, color, n, speed, life, grav) {
        tint(c, color);
        for (let i = 0; i < n; i++) {
          const p = d[next]; next = (next + 1) % N;
          const a = Math.random() * TAU, u = Math.random() * 2 - 1, s = speed * (0.3 + Math.random() * 0.7), q = Math.sqrt(1 - u * u);
          Object.assign(p, { x, y, z, vx: Math.cos(a) * q * s, vy: u * s + speed * 0.3, vz: Math.sin(a) * q * s, life: life * (0.5 + Math.random() * 0.5), max: life, r: c.r, g: c.g, b: c.b, gr: grav || 0 });
        }
      },
      update(dt) {
        for (let i = 0; i < N; i++) {
          const p = d[i];
          if (p.life <= 0) { pos[i * 3 + 1] = -99; continue; }
          p.life -= dt; p.vy -= p.gr * dt; p.x += p.vx * dt; p.y = Math.max(0.05, p.y + p.vy * dt); p.z += p.vz * dt;
          const k = Math.max(0, p.life / p.max);
          pos.set([p.x, p.y, p.z], i * 3); col.set([p.r * k, p.g * k, p.b * k], i * 3);
        }
        bg.attributes.position.needsUpdate = true; bg.attributes.color.needsUpdate = true;
      },
    };
  }

  function groundTex() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 2048;
    const x = c.getContext('2d'), px = 512 / 56, pz = 2048 / 180; // 56m x 180m
    let seed = 9; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    x.fillStyle = '#22233c'; x.fillRect(0, 0, 512, 2048);
    for (let i = 0; i < 5000; i++) { x.fillStyle = r() < 0.5 ? `rgba(130,135,200,${r() * 0.12})` : `rgba(0,0,0,${r() * 0.3})`; x.fillRect(r() * 512, r() * 2048, 2 + r() * 9, 2 + r() * 9); }
    x.fillStyle = '#3a3d63'; x.fillRect((28 - F.LANE) * px, 0, F.LANE * 2 * px, 2048);
    x.strokeStyle = 'rgba(8,9,24,.6)'; x.lineWidth = 2;
    for (let j = 0; j < 90; j++) for (let i = -6; i < 6; i++) x.strokeRect((28 + i * 2 + (j % 2)) * px, j * 2 * pz, 2 * px, 2 * pz);
    for (let i = 0; i < 1600; i++) { x.fillStyle = `rgba(0,0,0,${r() * 0.25})`; x.fillRect((28 - F.LANE + r() * F.LANE * 2) * px, r() * 2048, 2 + r() * 14, 2); }
    x.fillStyle = 'rgba(255,201,90,.5)';
    for (let z = 0; z < 2048; z += 6 * pz) x.fillRect(254, z, 4, 3 * pz);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t;
  }

  function buildWorld() {
    let seed = 5; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    groundMat = new T.MeshStandardMaterial({ map: groundTex(), color: lin('#a4a8cc'), roughness: 0.72, metalness: 0.15 });
    const ground = new T.Mesh(new T.PlaneGeometry(56, 180), groundMat);
    ground.rotation.x = -Math.PI / 2; ground.position.z = -65; ground.receiveShadow = true; scene.add(ground);
    nature = new T.Group(); scene.add(nature);
    const rock = new T.MeshStandardMaterial({ color: lin('#4a4a68'), flatShading: true, roughness: 0.92 });
    const inst = (gm, mat, n, place) => {
      const m = new T.InstancedMesh(gm, mat, n), d = new T.Object3D();
      for (let i = 0; i < n; i++) { place(d, i); d.updateMatrix(); m.setMatrixAt(i, d.matrix); }
      m.castShadow = true; nature.add(m);
    };
    inst(new T.DodecahedronGeometry(1), rock, 260, (d, i) => {
      const side = i % 2 ? 1 : -1, s = 1.5 + r() * 4;
      d.position.set(side * (20 + r() * 9), s * 0.3, 24 - (i / 260) * 180 + r() * 3); d.scale.set(s, s * (0.7 + r() * 1.6), s); d.rotation.set(r() * 3, r() * 3, r() * 3);
    });
    inst(new T.OctahedronGeometry(1), new T.MeshStandardMaterial({ color: lin('#9fb4ff'), emissive: lin('#4a5cf0'), flatShading: true, roughness: 0.25, metalness: 0.1 }), 90, (d, i) => {
      const side = i % 2 ? 1 : -1, s = 0.25 + r() * 0.6;
      d.position.set(side * (16.5 + r() * 3), s * 1.5, 16 - r() * 165); d.scale.set(s, s * 3, s); d.rotation.set(r() * 0.5 - 0.25, r() * 3, r() * 0.5 - 0.25);
    });
    for (const s of [-1, 1]) {
      const strip = new T.Mesh(new T.BoxGeometry(0.18, 0.08, 180), new T.MeshBasicMaterial({ color: lin('#6f7dff'), toneMapped: false })); strip.position.set(s * (F.LANE + 0.3), 0.04, -65); scene.add(strip);
      for (let z = 8; z > -140; z -= 14) {
        const post = M.merge([[M.G.box(0.5, 3.4, 0.5), '#2a3050', [0, 1.7, 0]], [M.G.oct(0.3), '#7fe8ff', [0, 3.7, 0], null, [1, 1.6, 1], true]]);
        const a = new T.Mesh(post.solid, M.solidMat), b = new T.Mesh(post.glow, M.glowMat);
        for (const m of [a, b]) { m.position.set(s * 15.8, 0, z); scene.add(m); }
      }
    }
    // 하늘
    const sky = new T.Mesh(new T.SphereGeometry(600, 24, 16), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false, uniforms: skyU,
      vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 low; uniform vec3 glow; varying vec3 p; void main(){ float h = max(p.y, 0.0); vec3 c = mix(low, vec3(0.015,0.02,0.07), pow(h,0.45)); c += glow * pow(max(0.0, 1.0 - abs(p.y - 0.02) * 6.0), 2.0) * max(0.0, -p.z); gl_FragColor = vec4(c, 1.0); }',
    }));
    scene.add(sky);
    const star = new Float32Array(1800 * 3);
    for (let i = 0; i < 1800; i++) { const a = r() * TAU, y = 0.05 + r() * 0.95, q = Math.sqrt(1 - y * y); star.set([Math.cos(a) * q * 560, y * 560, Math.sin(a) * q * 560], i * 3); }
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(star, 3));
    scene.add(new T.Points(sg, new T.PointsMaterial({ color: lin('#c8d4ff'), toneMapped: false, size: 1.8, sizeAttenuation: false, fog: false })));
    const planet = new T.Mesh(new T.IcosahedronGeometry(60, 3), new T.MeshStandardMaterial({ color: lin('#8a5fc0'), emissive: lin('#2a1250'), roughness: 1, flatShading: true, fog: false }));
    planet.position.set(-150, 130, -460); scene.add(planet);
    const belt = new T.Mesh(new T.RingGeometry(78, 100, 64), additive('#a88ae8', 0.3)); belt.material.fog = false; belt.position.copy(planet.position); belt.rotation.x = -1.25; scene.add(belt);
    // 전선을 가로지르는 거대 아치: 전진하는 거리감을 준다
    for (const [z, col] of [[-18, '#4ee1ff'], [-48, '#9a7bff'], [-82, '#ff7ad0'], [-114, '#ff5d6c']]) {
      const parts = [];
      for (let i = 0; i <= 16; i++) {
        const a = Math.PI * i / 16, px = Math.cos(a) * 19, py = Math.sin(a) * 15;
        parts.push([M.G.box(4.2, 1.5, 1.8), '#252a48', [px, py, 0], [0, 0, a + Math.PI / 2]], [M.G.box(3.4, 0.18, 0.3), col, [px * 0.955, py * 0.945, 0.9], [0, 0, a + Math.PI / 2], null, true]);
      }
      const m = M.merge(parts);
      for (const [gm, mat] of [[m.solid, M.solidMat], [m.glow, M.glowMat]]) { const o = new T.Mesh(gm, mat); o.position.z = z - 3; scene.add(o); }
    }
    // 공중에 떠다니는 빛 입자
    const dp = new Float32Array(450 * 3);
    for (let i = 0; i < 450; i++) dp.set([r() * 40 - 20, r() * 10, r() * 40 - 20], i * 3);
    const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.BufferAttribute(dp, 3));
    dust = new T.Points(dg, new T.PointsMaterial({ color: lin('#8fa8ff'), toneMapped: false, size: 0.09, map: geo.tex, transparent: true, opacity: 0.7, blending: T.AdditiveBlending, depthWrite: false }));
    dust.frustumCulled = false; scene.add(dust);
    // 아군 코어
    coreObj = scaled(M.building('iron', 'core', 'gun', '#4ea1ff', 0).group, 0.075); coreObj.position.set(0, 0, F.CORE_Z); scene.add(coreObj);
  }

  function init() {
    renderer = new T.WebGLRenderer({ canvas: $('game'), antialias: true, powerPreference: 'high-performance' });
    renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; M.glowMat.toneMapped = false; renderer.autoClear = false; renderer.info.autoReset = false;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    scene = new T.Scene(); scene.fog = new T.Fog('#1d1234', 45, 170);
    camera = new T.PerspectiveCamera(75, 1, 0.25, 900); camera.rotation.order = 'YXZ';
    const hemi = new T.HemisphereLight('#ffffff', '#ffffff', 0.5); scene.add(hemi);
    sun = new T.DirectionalLight('#ffffff', 2.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35, near: 1, far: 120 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.bias = -0.001;
    scene.add(sun, sun.target);
    const coreLight = new T.PointLight(lin('#4ee1ff'), 2.6, 26, 2); coreLight.position.set(0, 6, F.CORE_Z - 3); scene.add(coreLight);
    geo.tex = glowTex(); geo.ball = new T.IcosahedronGeometry(1, 1); geo.beam = new T.CylinderGeometry(1, 1, 1, 8, 1, true); geo.ring = new T.RingGeometry(0.82, 1, 48);
    buildWorld();
    // 조명 개수를 고정해 두면 셰이더를 다시 만들지 않는다
    muzzleLight = new T.PointLight('#ffc070', 0, 14, 2); boomLight = new T.PointLight('#ff9a4a', 0, 22, 2); scene.add(muzzleLight, boomLight);
    try { bloom = window.NF_BLOOM.create(renderer); } catch (e) { bloom = null; console.warn(e); }
    particles = makeParticles(); scene.add(particles.pts);
    vScene = new T.Scene(); vCamera = new T.PerspectiveCamera(55, 1, 0.01, 10);
    const gunHemi = new T.HemisphereLight('#ffffff', '#ffffff', 0.4), gunSun = new T.DirectionalLight('#ffffff', 2); gunSun.position.set(-1, 2, 1); vScene.add(gunHemi, gunSun);
    world = window.NF_WORLD.create({ renderer, scene, gunScene: vScene, hemi, sun, gunHemi, gunSun, bloom });
    guns = window.NF_GUNS.create(vScene);
    // 총구 불꽃과, 그 빛이 총 몸체에 비치는 조명
    geo.flash = flashTex(); muzzle = sprite('#ffd27a', 0.3); muzzle.material.map = geo.flash; muzzle.visible = false; vScene.add(muzzle);
    flashLight = new T.PointLight('#ffc070', 0, 2.2, 2); vScene.add(flashLight);
    octx = $('overlay').getContext('2d');
    resize();
  }

  // 세로 화면은 좌우가 좁으므로 더 넓게 본다
  const viewAngle = () => S.get('fov') + (window.innerWidth < window.innerHeight ? 17 : 0);
  function resize() {
    if (!renderer) return;
    const w = window.innerWidth, h = window.innerHeight, dpr = high ? Math.min(2, window.devicePixelRatio || 1) : 0.85;
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    $('overlay').width = w * dpr; $('overlay').height = h * dpr;
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    camera.aspect = vCamera.aspect = w / h;
    camera.fov = viewAngle();
    camera.updateProjectionMatrix(); vCamera.updateProjectionMatrix();
    if (bloom) bloom.resize(Math.round(w * dpr), Math.round(h * dpr));
  }

  /* ---------------- 적 ---------------- */
  function fit(model, h) {
    const box = new T.Box3().setFromObject(model), k = h / Math.max(1, box.max.y - Math.min(0, box.min.y));
    model.scale.multiplyScalar(k);
    const w = new T.Group(); w.add(model); return w;
  }
  // 적마다 따로 만든 발광 재질은 함께 해제한다
  function drop(root) { root.traverse((o) => { if (o.isSprite || (o.isMesh && (o.geometry === geo.ring || o.userData.own))) o.material.dispose(); }); scene.remove(root); }
  function enemyModel(type, variant) {
    const m = window.NF_FPS_MODELS.enemy(variant || type), root = new T.Group();
    root.add(m.root);
    if (type === 'bomber' || type === 'boss') { const sp = sprite(type === 'boss' ? '#ff3ad0' : '#ff8a1a', type === 'boss' ? 5 : 1.7); sp.position.y = type === 'boss' ? 2 : 0.9; sp.material.opacity = 0.6; root.add(sp); }
    return { root, halo: null, animate: m.animate, walk: Math.random() * 6, born: 0, px: 0, pz: 0 };
  }

  // 장막: 옅은 반구와 바닥 테두리 (반지름이 곧 판정 거리)
  function makeVeil(r) {
    const o = new T.Group(), half = [0, TAU, 0, Math.PI / 2];
    const dome = new T.Mesh(new T.SphereGeometry(r, 24, 8, ...half), additive('#7a5cff', 0.07));
    const net = new T.Mesh(new T.SphereGeometry(r, 14, 5, ...half), additive('#b89aff', 0.08)); net.material.wireframe = true; dome.add(net);
    const edge = new T.Mesh(geo.ring, additive('#b89aff', 0.4)); edge.rotation.x = -Math.PI / 2; edge.position.y = 0.09; edge.scale.set(r, r, 1);
    o.add(dome, edge); o.userData = { dome, net, edge }; scene.add(o); return o;
  }
  function dropVeil(v) {
    if (!v.veil) return;
    const u = v.veil.userData;
    u.dome.geometry.dispose(); u.net.geometry.dispose(); for (const m of [u.dome, u.net, u.edge]) m.material.dispose();
    scene.remove(v.veil); v.veil = null;
  }
  // 중력장: 검은 핵과 엇갈려 도는 고리, 안으로 빨려 드는 입자
  function syncWells(dt) {
    while (wellMeshes.length < g.wells.length) {
      const o = new T.Group(), core = new T.Mesh(geo.ball, new T.MeshBasicMaterial({ color: lin('#12061f'), toneMapped: false })), halo = sprite('#8a3aff', 3.4), edge = new T.Mesh(geo.ring, additive('#b070ff', 0.25)), spin = [];
      core.position.y = halo.position.y = 1.2; edge.rotation.x = -Math.PI / 2; edge.position.y = 0.1; o.add(halo, core, edge);
      for (let i = 0; i < 3; i++) { const s = new T.Mesh(geo.ring, additive('#c89aff', 0.55)); s.position.y = 1.2; s.scale.setScalar(0.85 + i * 0.35); o.add(s); spin.push(s); }
      o.userData = { core, halo, edge, spin }; scene.add(o); wellMeshes.push(o);
    }
    wellMeshes.forEach((o, i) => {
      const w = g.wells[i]; o.visible = !!w;
      if (!w) return;
      const u = o.userData;
      o.position.set(w.x, 0, w.z);
      u.core.scale.setScalar(0.35 + 0.35 * (1 - w.t / w.max)); u.halo.material.opacity = 0.55 + Math.sin(time * 20) * 0.2;
      u.edge.scale.setScalar(w.r * (1 - 0.75 * ((time * 1.6) % 1))); // 바깥에서 안으로 조여든다
      u.spin.forEach((s, n) => { s.rotation.x = time * (3 + n) + n; s.rotation.y = time * (2 + n * 1.7); });
      if (Math.random() < dt * 40) { const a = Math.random() * TAU, q = w.r * 0.7; particles.burst(w.x + Math.cos(a) * q, 0.3 + Math.random() * 1.8, w.z + Math.sin(a) * q, '#b070ff', 2, 0.8, 0.5); }
    });
  }

  function buildTower() {
    const t = g.tower;
    if (towerObj) { towerObj.userData.dome.geometry.dispose(); towerObj.userData.dome.material.dispose(); scene.remove(towerObj); }
    towerObj = new T.Group();
    const b = M.building(t.hive ? 'spore' : 'crystal', t.hive ? 'core' : 'tower', t.hive ? 'pod' : 'nova', '#d0466a', 1);
    const model = scaled(b.group, t.hive ? 0.1 : 0.12);
    const dome = new T.Mesh(new T.IcosahedronGeometry(t.hive ? 9 : 6, 2), additive('#ff5d8a', 0.12)); dome.position.y = 3;
    const light = new T.PointLight(lin('#ff4a6a'), 3, 30, 2); light.position.y = 8;
    towerObj.add(model, dome, light); towerObj.userData = { dome, b };
    towerObj.position.set(0, 0, t.z); scene.add(towerObj);
    towerKey = g.stage + ':' + g.seed0;
  }

  /* ---------------- 효과 ---------------- */
  function effect(mesh, life, update) { scene.add(mesh); effects.push({ mesh, life, max: life, update }); }
  function beam(a, b, w, color, life) {
    const m = new T.Mesh(geo.beam, additive(color, 0.9)), d = b.clone().sub(a), len = d.length();
    m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
    effect(m, life, (k) => { m.scale.set(w * (1 - k) + 0.004, len, w * (1 - k) + 0.004); m.material.opacity = 0.9 * (1 - k); });
  }
  function ring(x, y, z, r, color, life) {
    const m = new T.Mesh(geo.ring, additive(color, 1)); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z);
    effect(m, life, (k) => { const s = r * (0.2 + 0.85 * k); m.scale.set(s, s, 1); m.material.opacity = 1 - k; });
  }
  function boom(x, y, z, r, color) {
    boomLight.position.set(x, y + 1, z); tint(boomLight.color, color || '#ff9a3a'); boomLight.intensity = Math.min(9, 2.5 + r * 0.8) * (setting('flash', false) ? 0.4 : 1);
    particles.burst(x, y, z, color || '#ff9a3a', Math.round(20 + r * 9), r * 2.6, 0.7, 8);
    particles.burst(x, y, z, '#ffe29a', Math.round(10 + r * 4), r * 1.4, 0.4, 2);
    ring(x, 0.1, z, r * 1.2, color || '#ffb05a', 0.45);
    const s = sprite(color || '#ffb05a', r * 2.4); s.position.set(x, y, z);
    effect(s, 0.28, (k) => { s.material.opacity = 1 - k; });
    const d = Math.hypot(x - g.p.x, z - g.p.z);
    if (d < r * 4) { const near = (1 - d / (r * 4)) * Math.min(1, r / 6); shake = Math.max(shake, near); shock = Math.max(shock, near); }
  }

  // 지그재그 전류
  function zap(a, b) {
    let prev = a;
    for (let i = 1; i <= 5; i++) {
      const next = a.clone().lerp(b, i / 5);
      if (i < 5) next.add(new T.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.7));
      beam(prev, next, 0.05, '#8fe8ff', 0.14); prev = next;
    }
    particles.burst(b.x, b.y, b.z, '#8fe8ff', 8, 4, 0.3);
  }

  const muzzleWorld = () => guns.tipWorld(camera, vCamera, 0.9);

  function events() {
    const V = (x, y, z) => new T.Vector3(x, y, z);
    for (const e of g.ev) {
      src = e.x != null ? e : g.enemies.find((b) => b.type === 'boss') || null; // 자리가 없는 경고는 거대 개체가 낸다
      if (e.type === 'fire') {
        A.play(e.weapon);
        kick = { rifle: 0.35, shotgun: 1, rail: 1.2, rocket: 1, arc: 0.3, anchor: 0.9 }[e.weapon];
        const from = muzzleWorld();
        if (e.weapon === 'rifle' || e.weapon === 'shotgun') {
          const c = new T.Vector3(0.3, -0.16, -0.55).applyQuaternion(camera.quaternion).add(camera.position);
          particles.burst(c.x, c.y, c.z, '#ffcc55', e.weapon === 'shotgun' ? 3 : 1, 1.6, 0.45, 9);
        }
        guns.fire(e.weapon);
        const hot = { rifle: '#ffc070', shotgun: '#ffb050', rail: '#8fe8ff', rocket: '#ff9a4a', arc: '#8fe8ff', anchor: '#b070ff' }[e.weapon], calm = setting('flash', false);
        muzzle.visible = true; muzzle.userData.t = 0.045; muzzle.userData.size = { rifle: 0.2, shotgun: 0.42, rail: 0.34, rocket: 0.4, arc: 0.2, anchor: 0.3 }[e.weapon] * (0.8 + Math.random() * 0.5) * (calm ? 0.45 : 1);
        tint(muzzle.material.color, hot); muzzle.material.rotation = Math.random() * TAU; tint(flashLight.color, hot); flashLight.intensity = calm ? 1.5 : 5;
        muzzleLight.position.copy(from); tint(muzzleLight.color, hot); muzzleLight.intensity = calm ? 2 : 5;
        const col = e.weapon === 'rail' ? '#8fe8ff' : '#ffd27a';
        for (const end of e.ends) {
          const b = V(end.x, end.y, end.z);
          if (e.weapon === 'arc') { zap(from, b); continue; }
          beam(from, b, e.weapon === 'rail' ? 0.13 : 0.018, col, e.weapon === 'rail' ? 0.35 : 0.07);
          if (e.weapon === 'rail') for (let i = 1; i < 16; i++) { const p = from.clone().lerp(b, i / 16); particles.burst(p.x, p.y, p.z, col, 2, 1.2, 0.5); }
          if (b.y < 0.3) particles.burst(b.x, 0.1, b.z, '#ffd9a0', 4, 3, 0.3, 9);
        }
      } else if (e.type === 'chain') {
        for (let i = 1; i < e.points.length; i++) { const a = e.points[i - 1], b = e.points[i]; zap(V(a.x, a.y, a.z), V(b.x, b.y, b.z)); }
      } else if (e.type === 'well') {
        ring(e.x, 0.2, e.z, e.r, '#b070ff', 0.5); particles.burst(e.x, 1, e.z, '#b070ff', 70, 7, 0.6); A.play('well');
      } else if (e.type === 'laser') {
        beam(new T.Vector3(e.x, 3.6, e.z), new T.Vector3(e.x, 0.6, F.CORE_Z), 1.6, '#ff5a8a', 0.45);
        beam(new T.Vector3(e.x, 3.6, e.z), new T.Vector3(e.x, 0.6, F.CORE_Z), 0.5, '#ffffff', 0.4);
        shake = Math.max(shake, 0.5); A.play('blast');
      } else if (e.type === 'hit') {
        const hv = enemies.get(e.id); if (hv) hv.flinch = e.head ? 0.16 : 0.09;
        hitA = 1; hitHead = e.head; A.play(e.veiled ? 'deflect' : e.head ? 'head' : 'hit');
        particles.burst(e.x, e.y, e.z, e.head ? '#ffe45c' : '#ff5d8a', e.head ? 12 : 5, 4, 0.35, 8);
        texts.push({ x: e.x + Math.random() * 0.6 - 0.3, y: e.y + 0.5, z: e.z, text: e.veiled ? `막힘 ${e.dmg}` : String(e.dmg), color: e.veiled ? '#b89aff' : e.head ? '#ffe45c' : '#fff', t: 0.7, size: e.veiled ? 12 : e.head ? 22 : 15 });
        if (texts.length > 40) texts.shift();
      } else if (e.type === 'kill') { boom(e.x, e.y, e.z, e.r * 1.4, '#ff5d8a'); A.play('kill'); }
      else if (e.type === 'boom') { boom(e.x, e.y, e.z, e.r, e.big ? '#ffd27a' : '#ff9a3a'); if (e.big) { for (let i = 0; i < 5; i++) boom(e.x + Math.random() * 8 - 4, 2 + Math.random() * 8, e.z, 6); shake = 1.2; } A.play('blast'); }
      else if (e.type === 'bolt') { const col = e.drone ? '#ffd24a' : '#4ee1ff'; beam(V(e.x, e.y, e.z), V(e.tx, e.ty, e.tz), e.turret ? 0.07 : 0.035, col, 0.1); if (e.turret) A.play('shot'); }
      else if (e.type === 'enemyShot') particles.burst(e.x, e.y, e.z, '#ff4ab0', 8, 3, 0.3);
      else if (e.type === 'mark') { ring(e.x, 0.15, e.z, e.r, '#ffd24a', 1); ring(e.x, 0.2, e.z, e.r * 0.6, '#fff', 1); A.play('banner'); }
      else if (e.type === 'strike') { beam(V(e.x, 90, e.z), V(e.x, 0, e.z), 3.4, '#8fd8ff', 0.7); beam(V(e.x, 90, e.z), V(e.x, 0, e.z), 1.1, '#ffffff', 0.6); boom(e.x, 1, e.z, e.r, '#8fd8ff'); shake = 1.3; }
      else if (e.type === 'hurt') { hurtA = 1; shock = Math.max(shock, 0.6); shake = Math.max(shake, 0.25); A.play('hurt'); hurtDirs.push({ x: e.x, z: e.z, t: 1 }); }
      else if (e.type === 'warn') A.play('warn');
      else if (e.type === 'pickup') { A.play('pickup'); particles.burst(g.p.x, 1, g.p.z - 1.5, e.kind === 'heal' ? '#3ddc84' : '#ffd24a', 25, 3, 0.6, -3); }
      else if (e.type === 'overdrive') { banner(`${e.combo}연속 처치! 과부하 — 발사 속도 상승`); A.play('level'); }
      else if (e.type === 'enrage') { A.play('roar'); ring(e.x, 0.2, e.z, 14, '#ff2a5a', 0.9); particles.burst(e.x, 3, e.z, '#ff2a5a', 150, 12, 1.2, 4); shake = 0.8; }
      else if (e.type === 'wind') { beam(V(e.x, 0.3, e.z), V(e.tx, 0.3, e.tz), 0.7, '#ffd23a', 0.8); A.play('warn'); }
      else if (e.type === 'coreHit') { if (Math.random() < 0.4) particles.burst(Math.random() * 4 - 2, 3, F.CORE_Z - 2.5, '#ff7a2a', 10, 5, 0.6, 6); }
      else if (e.type === 'banner') { banner(e.text); A.play('banner'); }
      else if (e.type === 'level') { A.play('level'); particles.burst(g.p.x, 0.5, g.p.z - 2, '#ffd24a', 60, 5, 1, -3); }
      else if (e.type === 'build') { A.play('build'); ring(e.x, 0.2, e.z, 4, '#4ee1ff', 0.6); }
      else if (e.type === 'reload') A.play('reload');
      else if (e.type === 'dash') A.play('dash');
    }
    src = null; g.ev.length = 0;
  }
  /* 내 상태가 바뀌는 순간의 소리: 보호막, 위험한 체력, 무기 교체, 빈 탄창, 중력장이 터질 때 */
  const was = { game: null, sh: 0, drained: false, weapon: 0, beat: 0, trigger: false, wells: [] };
  function cues(dt, trigger) {
    const p = g.p, alive = !p.dead;
    if (was.game !== g) Object.assign(was, { game: g, sh: p.sh, drained: false, weapon: p.weapon, beat: 0, wells: [] });
    if (alive && was.sh > 0 && p.sh <= 0) A.play('shieldbreak');
    if (p.sh < p.maxSh * 0.7) was.drained = true; // 살짝 긁힌 정도로는 알리지 않는다
    else if (was.drained && p.sh >= p.maxSh) { was.drained = false; if (alive) A.play('shieldup'); }
    was.sh = p.sh;
    was.beat -= dt;
    if (alive && p.hp <= p.max * 0.25 && was.beat <= 0) { was.beat = 1.2; A.play('lowhp'); }
    if (was.weapon !== p.weapon) { was.weapon = p.weapon; A.play('swap'); }
    if (trigger && !was.trigger && alive && p.ammo[p.weapon] <= 0) A.play('empty');
    was.trigger = trigger;
    for (const w of was.wells) if (w.t <= 0) { src = w; A.play('implode'); src = null; }
    was.wells = g.wells.slice();
  }

  /* ---------------- 동기화 & 렌더 ---------------- */
  function sync(dt) {
    const p = g.p;
    const seen = new Set();
    for (const e of g.enemies) {
      seen.add(e.id);
      let v = enemies.get(e.id);
      if (!v) {
        v = enemyModel(e.type, e.variant); v.px = e.x; v.pz = e.z; enemies.set(e.id, v); scene.add(v.root); particles.burst(e.x, e.y + 1, e.z, '#c04ad0', 14, 4, 0.6);
        // 보스 등장 연출: 하늘에서 빛기둥, 충격파, 지진
        if (e.type === 'boss') { beam(new T.Vector3(e.x, 90, e.z), new T.Vector3(e.x, 0, e.z), 4, '#c03ae0', 1.4); ring(e.x, 0.2, e.z, 16, '#ff3ad0', 1.2); ring(e.x, 0.3, e.z, 9, '#ffffff', 0.9); particles.burst(e.x, 2, e.z, '#c03ae0', 200, 14, 1.6, 5); shake = 1.4; src = e; A.play('blast'); A.play('roar'); src = null; $('bossIntro').querySelector('b').textContent = e.variant === 'colossus' ? '거대 개체 「수정 거상」' : '거대 개체 「공허의 모체」'; $('bossIntro').hidden = false; bossIntroT = 2.6; }
      }
      const moved = Math.hypot(e.x - v.px, e.z - v.pz); v.px = e.x; v.pz = e.z;
      v.born = Math.min(1, v.born + dt * (e.type === 'boss' ? 0.9 : 3));
      v.root.position.set(e.x, e.y + (e.y ? Math.sin(time * 3 + e.id) * 0.25 : 0), e.z);
      // 피격 반응: 잠깐 움찔하며 눌린다
      v.flinch = Math.max(0, (v.flinch || 0) - dt);
      const squash = v.flinch * (e.type === 'boss' ? 0.25 : 1), size = 0.2 + 0.8 * v.born;
      v.root.rotation.y = e.dir; v.root.rotation.z = squash * 1.4; v.root.scale.set(size * (1 + squash * 0.9), size * (1 - squash), size * (1 + squash * 0.9));
      if (moved > 0.002) v.walk += dt * (e.type === 'ram' || e.type === 'boss' ? 6 : 13);
      v.animate(time, v.walk, moved > 0.002, e);
      // 장막은 몸의 움찔거림을 따라 찌그러지지 않도록 따로 둔다
      const veil = F.ENEMIES[e.type].veil;
      if (veil) {
        if (!v.veil) v.veil = makeVeil(veil);
        v.veil.position.set(e.x, 0, e.z); v.veil.visible = e.veilOff <= 0; v.veil.scale.setScalar(v.born);
        v.veil.userData.dome.rotation.y += dt * 0.25;
      }
      if (e.elite && !v.halo) {
        const col = F.ELITES[e.elite].color;
        v.halo = new T.Mesh(geo.ring, additive(col, 0.85)); v.halo.rotation.x = -Math.PI / 2; v.halo.position.y = 0.1; v.halo.scale.setScalar(e.r * 1.6);
        const glow = sprite(col, 1.1); glow.position.y = e.h + 0.7; v.root.add(v.halo, glow);
      }
      if (e.wind > 0) v.root.position.x += Math.sin(time * 60) * 0.08;
      if (e.type === 'bomber') v.root.children[1].material.opacity = 0.35 + Math.sin(time * 14) * 0.3;
    }
    for (const [id, v] of enemies) if (!seen.has(id)) { dropVeil(v); enemies.delete(id); corpses.push({ v, t: 0.45, side: Math.random() < 0.5 ? -1 : 1 }); }
    // 쓰러지는 연출: 옆으로 넘어가며 가라앉는다
    for (let i = corpses.length - 1; i >= 0; i--) {
      const c = corpses[i]; c.t -= dt;
      const k = Math.max(0, c.t / 0.45);
      c.v.root.rotation.x = (1 - k) * 1.5 * c.side; c.v.root.position.y += dt * (k > 0.5 ? 2.5 : -4); c.v.root.scale.setScalar(0.3 + 0.7 * k);
      if (c.t <= 0) { drop(c.v.root); corpses.splice(i, 1); }
    }
    while (hazardMeshes.length < g.hazards.length) {
      const m = new T.Group(), edge = new T.Mesh(geo.ring, additive('#ff3a5a', 0.55)), fill = new T.Mesh(new T.CircleGeometry(1, 40), additive('#ff3a5a', 0.16));
      m.add(edge, fill); m.rotation.x = -Math.PI / 2; m.userData.fill = fill; scene.add(m); hazardMeshes.push(m);
    }
    hazardMeshes.forEach((m, i) => {
      const h = g.hazards[i]; m.visible = !!h;
      // 직선 광선 예고는 긴 띠, 지면 강타는 원
      const strip = m.userData.strip;
      if (strip) strip.visible = !!(h && h.line);
      if (!h) return;
      m.children[0].visible = m.userData.fill.visible = !h.line;
      if (h.line) {
        if (!strip) { const q = new T.Mesh(new T.PlaneGeometry(1, 1), additive('#ff3a5a', 0.3)); m.add(q); m.userData.strip = q; q.visible = true; }
        const len = F.CORE_Z - h.z;
        m.position.set(h.x, 0.12, h.z + len / 2); m.scale.set(1, 1, 1);
        m.userData.strip.scale.set(h.r * 2 * (0.4 + 0.6 * (1 - h.t / h.max)), len, 1);
      } else { m.position.set(h.x, 0.12, h.z); m.scale.set(h.r, h.r, 1); m.userData.fill.scale.setScalar(Math.max(0.02, 1 - h.t / h.max)); }
    });
    syncWells(dt);
    seen.clear();
    for (const a of g.allies) {
      seen.add(a.id);
      let v = allies.get(a.id);
      if (!v) { const m = M.mobile('iron', 'rifle', '#4ea1ff', 0, false); v = { root: fit(m.group, 1.7), m, walk: 0, px: a.x, pz: a.z }; allies.set(a.id, v); scene.add(v.root); }
      const moved = Math.hypot(a.x - v.px, a.z - v.pz); v.px = a.x; v.pz = a.z;
      v.root.position.set(a.x, 0, a.z); v.root.rotation.y = a.dir || Math.PI / 2;
      if (moved > 0.002) v.walk += dt * 11;
      v.m.legs.forEach((l, i) => { l.rotation.z = moved > 0.002 ? Math.sin(v.walk + i * Math.PI) * 0.6 : 0; });
    }
    for (const [id, v] of allies) if (!seen.has(id)) { scene.remove(v.root); allies.delete(id); }

    // 포탑 자리
    g.pads.forEach((pad, i) => {
      const o = pads[i];
      o.marker.visible = !pad.lv && F.padOpen(g, pad);
      o.marker.rotation.y += dt;
      if (o.lv !== pad.lv) {
        if (o.turret) scene.remove(o.turret.root);
        o.turret = null; o.lv = pad.lv;
        if (pad.lv) {
          const b = M.building('iron', 'turret', pad.lv === 3 ? 'emp' : 'gun', '#4ea1ff', 0), root = scaled(b.group, 0.055 * (1 + pad.lv * 0.13));
          root.position.set(pad.x, 0, pad.z); scene.add(root); o.turret = { root, b };
        }
      }
      if (o.turret && o.turret.b.turret) o.turret.b.turret.rotation.y = pad.aim;
    });

    const key = g.stage + ':' + g.seed0;
    if (key !== towerKey) buildTower();
    const theme = themeOf(), k = Math.min(1, dt * 0.6);
    skyU.low.value.lerp(theme[0], k); skyU.glow.value.lerp(theme[2], k); scene.fog.color.lerp(theme[1], k);
    // 발소리와 착지음
    const gp = g.p, walked = Math.hypot(gp.x - stepX, gp.z - stepZ);
    stepX = gp.x; stepZ = gp.z;
    if (!gp.dead && gp.y <= 0.01) {
      if (inAir) A.play('land');
      stride += walked < 2 ? walked : 0;
      if (stride > 2.1) { stride = 0; A.play('step'); }
    }
    inAir = gp.y > 0.3 || (inAir && gp.y > 0.01);
    A.setIntensity(g.enemies.some((e) => e.type === 'boss') ? 1 : Math.min(0.9, g.enemies.length / 18));

    const w = g.tower;
    towerObj.visible = w.hp > 0;
    towerObj.userData.dome.visible = !w.open;
    towerObj.userData.dome.rotation.y += dt * 0.4;
    if (towerObj.userData.b.spin) towerObj.userData.b.spin.rotation.y += dt;
    if (w.open && w.hp < w.max * 0.5 && Math.random() < dt * 20) particles.burst(Math.random() * 4 - 2, 3 + Math.random() * 5, w.z, '#ff7a2a', 4, 2, 1, -3);

    while (shotMeshes.length < g.shots.length) { const s = sprite('#fff', 1); const c = sprite('#fff', 0.45); s.add(c); scene.add(s); shotMeshes.push(s); }
    shotMeshes.forEach((m, i) => {
      const s = g.shots[i]; m.visible = !!s;
      if (!s) return;
      const col = s.kind === 'enemy' ? '#ff3aa8' : s.kind === 'anchor' ? '#b070ff' : s.kind === 'rocket' ? '#ffa03a' : '#8be04e';
      m.position.set(s.x, s.y, s.z); tint(m.material.color, col); m.scale.setScalar(s.kind === 'enemy' ? 0.95 : 0.7);
      if (Math.random() < 0.8) particles.burst(s.x, s.y, s.z, col, 1, 0.4, 0.3);
    });

    while (pickupMeshes.length < g.pickups.length) { const s = sprite('#fff', 1.1), c = sprite('#fff', 0.4); s.add(c); scene.add(s); pickupMeshes.push(s); }
    pickupMeshes.forEach((m, i) => {
      const u = g.pickups[i]; m.visible = !!u && (u.t > 3 || Math.sin(time * 18) > 0);
      if (u) { m.position.set(u.x, 0.8 + Math.sin(time * 4 + i) * 0.15, u.z); tint(m.material.color, u.kind === 'heal' ? '#3ddc84' : '#ffd24a'); }
    });
    while (drones.length < p.drone) {
      const m = M.merge([[M.G.oct(0.22), '#8a94c0', [0, 0, 0], null, [1.3, 0.7, 1]], [M.G.ring(0.3, 0.025), '#ffd24a', [0, 0, 0], [Math.PI / 2, 0, 0], null, true]]);
      const d = new T.Group(); d.add(new T.Mesh(m.solid, M.solidMat), new T.Mesh(m.glow, M.glowMat)); scene.add(d); drones.push(d);
    }
    drones.forEach((d, i) => { d.visible = i < p.drone && !p.dead; const a = time * 2 + i * TAU / Math.max(1, p.drone); d.position.set(p.x + Math.cos(a) * 1.6, p.y + 2.3 + Math.sin(a * 2) * 0.1, p.z + Math.sin(a) * 1.6); d.rotation.y = a; });
  }

  function draw(dt, moving) {
    const p = g.p;
    shake = Math.max(0, shake - dt * 2.2);
    const sh = shake * 0.12 * setting('shake', 1), calm = setting('flash', false);
    shock = Math.max(0, shock - dt * 3.5);
    if (bloom) bloom.effect(calm ? 0 : shock * 0.07, hurtA > 0 ? S.colors().warn : null, hurtA * (calm ? 0.35 : 0.8));
    camera.position.set(p.x + (Math.random() - 0.5) * sh, (p.dead ? 0.5 : p.y + 1.7) + (Math.random() - 0.5) * sh, p.z);
    camera.rotation.set(p.pitch + (p.dead ? 0.3 : 0), p.yaw, p.dead ? 0.35 : -input.mx * 0.012);
    if (demo) titleCam();
    camera.updateMatrixWorld();
    sun.position.set(p.x - 20, 34, p.z + 4); sun.target.position.set(p.x, 0, p.z - 14);

    const w = F.WEAPONS[p.weapon], tier = F.weaponTier(g);
    if (!guns.has(w.id, tier)) guns.set(w.id, tier);
    kick = Math.max(0, kick - dt * 6);
    guns.update({ dt, time, moving, sprint: input.sprint, firing: input.fire, aim: zoom, reloadT: p.reloadT, ammo: p.ammo[p.weapon] / F.magSize(g, p.weapon), side: input.mx, yaw: p.yaw, pitch: p.pitch, y: p.y, narrow: vCamera.aspect < 1, dead: p.dead > 0 || demo });
    if (muzzle.visible) {
      const k = muzzle.userData.t / 0.045; guns.root.updateMatrixWorld(); muzzle.position.set(...guns.pose.tip).applyMatrix4(guns.root.matrixWorld);
      muzzle.scale.setScalar(muzzle.userData.size * (1.25 - k * 0.35)); flashLight.position.copy(muzzle.position); flashLight.position.y += 0.06; flashLight.position.z += 0.1;
      muzzle.userData.t -= dt; if (muzzle.userData.t <= 0 || p.dead) muzzle.visible = false;
    }
    flashLight.intensity = Math.max(0, flashLight.intensity - dt * 70);

    for (let i = effects.length - 1; i >= 0; i--) {
      const e = effects[i]; e.life -= dt;
      if (e.life <= 0) { scene.remove(e.mesh); e.mesh.material.dispose(); effects.splice(i, 1); } else e.update(1 - e.life / e.max);
    }
    particles.update(dt);
    muzzleLight.intensity = Math.max(0, muzzleLight.intensity - dt * 64); boomLight.intensity = Math.max(0, boomLight.intensity - dt * 24);
    dust.position.set(p.x, Math.sin(time * 0.4) * 0.4, p.z - 12); dust.rotation.y = time * 0.02;
    renderer.info.reset();
    if (high && bloom) bloom.render(scene, camera, vScene, vCamera);
    else { renderer.setRenderTarget(null); renderer.clear(); renderer.render(scene, camera); renderer.clearDepth(); renderer.render(vScene, vCamera); }
    overlay(dt);
  }

  const v3 = new T.Vector3();
  function project(x, y, z) {
    v3.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
    if (v3.z > -0.3) return null;
    v3.applyMatrix4(camera.projectionMatrix);
    return { x: (v3.x + 1) / 2 * window.innerWidth, y: (1 - v3.y) / 2 * window.innerHeight };
  }
  function overlay(dt) {
    const x = octx, W = window.innerWidth, H = window.innerHeight, p = g.p, cx = W / 2, cy = H / 2;
    x.clearRect(0, 0, W, H); x.textAlign = 'center';
    if (demo) return;
    const col = S.colors(), ui = S.get('uiScale'), font = (px, weight) => `${weight || 900} ${Math.round(px * ui)}px system-ui,'Apple SD Gothic Neo','Malgun Gothic',sans-serif`;
    for (const e of g.enemies) {
      // 장막충은 먼저 노려야 하므로 늘 이름표를 띄운다
      if (F.ENEMIES[e.type].veil) { const n = project(e.x, e.y + e.h * 1.55, e.z); if (n) { x.fillStyle = '#c8b0ff'; x.font = font(12); x.fillText('◈ 장막충', n.x, n.y); } }
      if (e.hp >= e.max && e.type !== 'boss' && !e.elite) continue;
      const s = project(e.x, e.y + e.h * 1.25, e.z); if (!s) continue;
      const d = Math.hypot(e.x - p.x, e.z - p.z), bw = Math.max(22, Math.min(e.type === 'boss' ? 180 : 70, (e.type === 'boss' ? 1400 : 500) / d));
      x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(s.x - bw / 2 - 1, s.y - 1, bw + 2, 6); x.fillStyle = col.enemy; x.fillRect(s.x - bw / 2, s.y, bw * e.hp / e.max, 4);
      if (e.elite && d < 45) { x.fillStyle = F.ELITES[e.elite].color; x.font = font(12); x.fillText('★ ' + F.ELITES[e.elite].name, s.x, s.y - 4); }
    }
    for (const a of g.allies) { const s = project(a.x, 2.3, a.z); if (s && a.hp < a.max) { x.fillStyle = col.ally; x.fillRect(s.x - 14, s.y, 28 * a.hp / a.max, 3); } }
    for (let i = texts.length - 1; i >= 0; i--) {
      const t = texts[i]; t.t -= dt; if (t.t <= 0) { texts.splice(i, 1); continue; }
      const s = project(t.x, t.y + (0.7 - t.t) * 1.4, t.z); if (!s) continue;
      x.globalAlpha = Math.min(1, t.t * 3); x.font = font(t.size); x.lineWidth = 3; x.strokeStyle = '#000'; x.strokeText(t.text, s.x, s.y); x.fillStyle = t.color; x.fillText(t.text, s.x, s.y); x.globalAlpha = 1;
    }
    // 적 탑/둥지 방향 표시
    if (g.tower.open) {
      const s = project(0, 11, g.tower.z);
      if (s) { x.fillStyle = '#ffd24a'; x.font = font(15); x.fillText(`▼ 목표 ${Math.round(p.z - g.tower.z)}m`, Math.max(70, Math.min(W - 70, s.x)), Math.max(96, s.y)); }
    }
    // 조준점
    if (!p.dead) {
      const spread = 6 + F.WEAPONS[p.weapon].spread * 260 + kick * 10;
      x.strokeStyle = '#fff'; x.lineWidth = 2;
      x.beginPath(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { x.moveTo(cx + dx * spread, cy + dy * spread); x.lineTo(cx + dx * (spread + 7), cy + dy * (spread + 7)); } x.stroke();
      x.fillStyle = col.ally; x.fillRect(cx - 1.5, cy - 1.5, 3, 3);
      if (hitA > 0) { x.strokeStyle = hitHead ? '#ffe45c' : '#ff6a7a'; x.globalAlpha = hitA; x.lineWidth = 3; x.beginPath(); for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { x.moveTo(cx + dx * 7, cy + dy * 7); x.lineTo(cx + dx * 15, cy + dy * 15); } x.stroke(); x.globalAlpha = 1; }
      if (p.reloadT > 0) { x.fillStyle = '#ffd24a'; x.font = font(14, 700); x.fillText('재장전 중', cx, cy + 28 + 14 * ui); }
    }
    hitA = Math.max(0, hitA - dt * 5);
    // 피격 방향 & 비네트
    for (let i = hurtDirs.length - 1; i >= 0; i--) {
      const h = hurtDirs[i]; h.t -= dt; if (h.t <= 0) { hurtDirs.splice(i, 1); continue; }
      const dx = h.x - p.x, dz = h.z - p.z, rx = dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw), fz = -dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw), a = Math.atan2(rx, fz) - Math.PI / 2;
      x.globalAlpha = h.t; x.strokeStyle = col.warn; x.lineWidth = 7; x.beginPath(); x.arc(cx, cy, 70, a - 0.35, a + 0.35); x.stroke(); x.globalAlpha = 1;
    }
    hurtA = Math.max(0, hurtA - dt * 2);
    // 번쩍임 줄이기: 점멸 대신 옅은 테두리를 그대로 둔다
    const calm = S.get('flash'), low = p.hp < p.max * 0.3 && !p.dead ? (calm ? 0.25 : 0.35 + Math.sin(time * 6) * 0.15) : 0, a = Math.max(hurtA * (calm ? 0.2 : 0.55), low);
    if (a > 0) { const r = x.createRadialGradient(cx, cy, Math.min(W, H) * 0.3, cx, cy, Math.max(W, H) * 0.65); r.addColorStop(0, col.warn + '00'); r.addColorStop(1, col.warn); x.globalAlpha = a; x.fillStyle = r; x.fillRect(0, 0, W, H); x.globalAlpha = 1; }
  }

  /* ---------------- HUD ---------------- */
  let stepX = 0, stepZ = 0, stride = 0, inAir = false;
  let bannerT = 0, bossIntroT = 0, choiceShown = null;
  function banner(text) { const b = $('banner'); b.textContent = text; b.hidden = false; bannerT = 3; }
  function hud() {
    const p = g.p, w = F.WEAPONS[p.weapon], tw = g.tower;
    $('hpBar').style.width = p.hp / p.max * 100 + '%'; $('shBar').style.width = p.sh / p.maxSh * 100 + '%';
    $('hpText').textContent = `${Math.ceil(p.hp)} + ${Math.ceil(p.sh)}`;
    $('ammo').textContent = p.ammo[p.weapon]; $('mag').textContent = '/ ' + F.magSize(g, p.weapon);
    $('wname').textContent = `${w.name} · Mk.${F.weaponTier(g)}`;
    $('level').textContent = 'Lv.' + p.level; $('xpBar').style.width = p.xp / F.xpNeed(p.level) * 100 + '%';
    $('credits').textContent = p.credits;
    $('wave').textContent = g.wave ? `웨이브 ${g.wave}${g.endless ? ' (무한)' : '/16'} · 남은 적 ${g.enemies.length + g.queue.length}` : `${Math.ceil(g.waveT)}초 후 시작`;
    $('coreBar').style.width = g.core.hp / g.core.max * 100 + '%';
    $('towerName').parentElement.hidden = g.endless;
    $('towerName').textContent = tw.hive ? '적 둥지' : `적 방어탑 ${g.stage + 1}/3`;
    $('towerBar').style.width = tw.hp / tw.max * 100 + '%'; $('towerBar').style.opacity = tw.open ? 1 : 0.35;
    document.querySelectorAll('.wp').forEach((b, i) => { b.classList.toggle('on', i === p.weapon); b.classList.toggle('locked', !F.unlocked(g, i)); b.lastElementChild.textContent = F.unlocked(g, i) ? F.WEAPONS[i].name.split(' ').pop() : 'Lv.' + F.WEAPONS[i].lv; });
    $('nade').lastElementChild.textContent = p.nadeCd > 0 ? Math.ceil(p.nadeCd) : '수류탄';
    $('ult').lastElementChild.textContent = p.ult >= 100 ? '폭격' : Math.floor(p.ult) + '%'; $('ult').classList.toggle('ready', p.ult >= 100);
    const site = F.nearPad(g), bb = $('buildBtn');
    bb.hidden = !site || site.lv >= 3 || p.dead > 0;
    if (!bb.hidden) { bb.textContent = `${K.tag('build')}${site.lv ? '포탑 강화 Mk.' + (site.lv + 1) : '포탑 건설'} · ${F.turretCost(site)}◆`; bb.classList.toggle('poor', p.credits < F.turretCost(site)); }
    const shop = $('shop'); shop.hidden = !F.shopOpen(g);
    if (!shop.hidden) F.SHOP.forEach((it, i) => { shop.children[i].classList.toggle('poor', p.credits < it.cost || !it.ok(g)); });
    const cb = $('combo'); cb.hidden = g.combo < 3;
    if (!cb.hidden) { cb.textContent = `${g.combo} 연속 처치` + (g.over_ > 0 ? ' · 과부하!' : ''); cb.style.opacity = Math.min(1, g.comboT / 1.5); }
    $('dead').hidden = !p.dead; if (p.dead) $('dead').textContent = `재투입까지 ${Math.ceil(p.dead)}초`;
    $('perks').textContent = Object.entries(p.perks).map(([id, n]) => F.PERKS.find((k) => k.id === id).name + (n > 1 ? ' ×' + n : '')).join(' · ');
  }
  function showChoice() {
    const want = g.over ? null : g.choice;
    if (choiceShown === want) return;
    choiceShown = want;
    if (!want) { if (ui.open === 'choice') { ui.show(null); lock(); } return; }
    unlock(); release(); ui.choice(g);
  }
  function pickCard(i) {
    const b = $('cards').children[i];
    if (!g || !g.choice || !b || b.disabled) return;
    F.choose(g, i); A.play('build'); showChoice();
  }
  function reroll() {
    if (!g || $('reroll').disabled || !META.reroll(F, g)) return;
    g.rerolled = true; A.play('swap'); showChoice();
  }

  /* ---------------- 입력 ---------------- */
  let locked = false, dragLook = null, mouseHeld = false;
  const canvas = $('game');
  function lock() {
    if (touch || K.usePad || !live() || g.over) return;
    try { const r = canvas.requestPointerLock && canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* 잠금 불가: 끌어서 조준 */ }
  }
  function unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  function release() { mouseHeld = false; input.fire = false; input.jump = false; stick.x = stick.y = 0; touchFire = false; }
  function look(dx, dy, k) {
    if (!live() || paused || g.choice || g.over) return;
    const s = k * S.get('sens');
    g.p.yaw -= dx * s; g.p.pitch = Math.max(-1.25, Math.min(1.25, g.p.pitch - dy * s * (S.get('invertY') ? -1 : 1)));
  }
  let hadLock = false;
  document.addEventListener('pointerlockchange', () => {
    locked = document.pointerLockElement === canvas;
    if (locked) hadLock = true;
    else if (hadLock && live() && !g.over && !g.choice && !paused) togglePause(); // Esc
  });
  // 일부 브라우저는 잠금 직후 큰 값을 한 번 보내 시점이 튀므로 버린다
  document.addEventListener('mousemove', (e) => { if (locked && Math.abs(e.movementX) < 300 && Math.abs(e.movementY) < 300) look(e.movementX, e.movementY, 0.0022); });
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || !live()) return;
    if (e.button === 2) { zoom = true; return; }
    if (!locked) { lock(); dragLook = { x: e.clientX, y: e.clientY }; }
    mouseHeld = true;
  });
  window.addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') { if (e.button === 2) zoom = false; else { mouseHeld = false; dragLook = null; } } });
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !locked && dragLook) { look(e.clientX - dragLook.x, e.clientY - dragLook.y, 0.005); dragLook = { x: e.clientX, y: e.clientY }; } });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  let zoom = false;
  function cycle(dir) { for (let n = 1; n < F.WEAPONS.length; n++) if (F.switchWeapon(g, (g.p.weapon + dir * n + F.WEAPONS.length * 4) % F.WEAPONS.length)) break; }
  window.addEventListener('wheel', (e) => { if (live() && !paused && !g.choice && !g.over) cycle(e.deltaY > 0 ? 1 : -1); }, { passive: true });
  // 누르고 있는 키는 늘 기억한다: 카드를 고른 뒤에도 누르던 방향으로 계속 달린다
  window.addEventListener('keyup', (e) => { K.down.delete(e.code); });
  window.addEventListener('keydown', (e) => {
    if (!live() || e.ctrlKey || e.metaKey) return;
    const c = e.code, id = K.idOf(c);
    if (!paused && !g.choice && !g.over && (id || c === 'Space' || c === 'Tab')) e.preventDefault();
    K.down.add(c);
    if (e.repeat) return;
    if (g.choice) { const n = ['Digit1', 'Digit2', 'Digit3'].indexOf(c); if (n >= 0) pickCard(n); else if (c === 'Digit4') reroll(); return; }
    if (ui.open && ui.open !== 'pause') return; // 일시정지에서 연 다른 창
    if (id === 'pause') { if (!g.over) { e.preventDefault(); togglePause(); } return; }
    if (!paused && !g.over) act(id);
  });
  function act(id) {
    if (!id) return;
    if (id === 'weaponNext' || id === 'weaponPrev') { cycle(id === 'weaponNext' ? 1 : -1); return; }
    if (id === 'dash') { dashQ = true; return; }
    if (id === 'reload') F.reload(g);
    else if (id === 'nade') F.grenade(g);
    else if (id === 'ult') { if (!F.ultimate(g)) A.play('deny'); }
    else if (id === 'build') { if (!F.build(g)) A.play('deny'); }
    else if (id.startsWith('shop')) { if (!F.buy(g, Number(id[4]) - 1)) A.play('deny'); }
    else if (/^w[1-6]$/.test(id)) F.switchWeapon(g, Number(id[1]) - 1);
  }
  window.addEventListener('blur', () => { K.down.clear(); release(); });

  /* 게임패드: 마지막으로 만진 장치에 맞춰 안내를 바꾼다 */
  const stale = new Set(); // 메뉴에서 누른 단추는 뗄 때까지 전투 동작으로 치지 않는다
  let ps = null, padRun = false, padAim = false, jolt = 0;
  const padHeld = (id) => K.usePad && !!ps && ps.held.has(id) && !stale.has(id);
  function usePad(on) {
    if (K.usePad === on) return;
    K.usePad = on; document.body.classList.toggle('pad', on); padRun = false;
    if (!on && padAim) { padAim = false; zoom = false; }
    if (on) A.init();
    keyLabels();
  }
  window.addEventListener('keydown', () => usePad(false), true);
  window.addEventListener('pointerdown', () => usePad(false), true);
  window.addEventListener('mousemove', (e) => { if (Math.hypot(e.movementX, e.movementY) > 4) usePad(false); });
  function readPad(dt, running) {
    const prev = ps; ps = pad.poll();
    if (prev && prev.connected && !ps.connected) {
      if (!K.usePad) return;
      usePad(false); ui.toast('게임패드 연결이 끊겼습니다');
      if (running) togglePause();
      return;
    }
    if (Object.keys(ps.raw).length || Math.max(Math.hypot(ps.move.x, ps.move.y), Math.hypot(ps.look.x, ps.look.y)) > 0.4) usePad(true);
    if (!K.usePad || !ps.connected) return;
    if (ui.padMenu(ps, prev)) { for (const id of ps.held) stale.add(id); return; }
    for (const id of stale) if (!ps.held.has(id)) stale.delete(id);
    if (!running) return;
    look(ps.look.x, ps.look.y * 0.75, 2.8 * dt * (zoom ? 0.5 : 1));
    if (padAim !== padHeld('aim')) zoom = padAim = !padAim;
    if (Math.hypot(ps.move.x, ps.move.y) < 0.5) padRun = false; // 달리기는 한 번 누르면 멈출 때까지
    for (const id of ps.pressed) { if (id === 'sprint') padRun = true; else if (id === 'pause') { togglePause(); return; } else act(id); }
  }
  // 화면이 크게 흔들릴 때 손에도 전한다. 흔들림 설정이 0이면 울리지 않는다
  function rumble() {
    if (shake > jolt + 0.1 && K.usePad && S.get('shake') > 0) pad.rumble(Math.min(1, 0.25 + shake * 0.6) * S.get('shake'), 90 + 150 * Math.min(1, shake));
    jolt = shake;
  }

  // 터치
  const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
  let lookId = null, lx = 0, ly = 0, touchFire = false;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    e.preventDefault();
    if (e.clientX < window.innerWidth * 0.42 && stick.id === null) { stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; const s = $('stick'); s.hidden = false; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; }
    else if (lookId === null) { lookId = e.pointerId; lx = e.clientX; ly = e.clientY; }
  });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerId === stick.id) {
      const dx = (e.clientX - stick.ox) / 50, dy = (e.clientY - stick.oy) / 50, m = Math.max(1, Math.hypot(dx, dy));
      stick.x = dx / m; stick.y = dy / m;
      $('stick').firstElementChild.style.transform = `translate(${stick.x * 36}px,${stick.y * 36}px)`;
    } else if (e.pointerId === lookId) { look(e.clientX - lx, e.clientY - ly, 0.0058); lx = e.clientX; ly = e.clientY; }
  });
  const endTouch = (e) => {
    if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; $('stick').hidden = true; $('stick').firstElementChild.style.transform = ''; }
    if (e.pointerId === lookId) lookId = null;
  };
  window.addEventListener('pointerup', endTouch); window.addEventListener('pointercancel', endTouch);
  const hold = (id, down, up) => {
    const b = $(id);
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (live() && !paused) down(e); });
    if (up) for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, up);
  };
  // 사격 버튼은 누른 채 끌면 조준도 된다
  hold('fireBtn', (e) => { touchFire = true; if (lookId === null) { lookId = e.pointerId; lx = e.clientX; ly = e.clientY; } try { $('fireBtn').releasePointerCapture(e.pointerId); } catch (x) { /* 무시 */ } });
  window.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') touchFire = false; });
  let jumpQ = false, dashQ = false;
  hold('jumpBtn', () => { jumpQ = true; }); hold('dashBtn', () => { dashQ = true; });
  hold('reloadBtn', () => F.reload(g)); hold('nade', () => F.grenade(g)); hold('ult', () => F.ultimate(g)); hold('buildBtn', () => F.build(g));
  document.querySelectorAll('.wp').forEach((b, i) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (live()) F.switchWeapon(g, i); }));

  F.SHOP.forEach((it, i) => {
    const b = document.createElement('button');
    b.innerHTML = `<i></i>${it.name}<em>${it.cost}◆</em>`;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (live() && !paused && !F.buy(g, i)) A.play('deny'); });
    $('shop').appendChild(b);
  });

  // 조준이 적에게 닿으면 자동 사격 (터치 기본)
  function onTarget() {
    const p = g.p, d = F.aimDir(p.yaw, p.pitch), ox = p.x, oy = p.y + 1.7, oz = p.z;
    const near = (x, y, z, r, max) => { const t = (x - ox) * d.x + (y - oy) * d.y + (z - oz) * d.z; return t > 0 && t < max && Math.hypot(x - ox - d.x * t, y - oy - d.y * t, z - oz - d.z * t) < r; };
    const max = F.WEAPONS[p.weapon].range || 60;
    return g.enemies.some((e) => near(e.x, e.y + e.h * 0.55, e.z, e.r * 1.1, max)) || (g.tower.open && [2, 5, 8].some((y) => near(0, y, g.tower.z, 2.6, max)));
  }

  // 휴대폰과 게임패드: 조준점 근처의 적에게 부드럽게 끌어당긴다
  function aimAssist(dt) {
    const p = g.p;
    let best = null, score = 0.13;
    for (const e of g.enemies) {
      const dx = e.x - p.x, dz = e.z - p.z, flat = Math.hypot(dx, dz);
      if (flat > 45) continue;
      let dy = Math.atan2(-dx, -dz) - p.yaw; dy = ((dy + Math.PI) % TAU + TAU) % TAU - Math.PI;
      const dp = Math.atan2(e.y + e.h * 0.55 - p.y - 1.7, flat) - p.pitch, a = Math.hypot(dy, dp);
      if (a < score) { score = a; best = { dy, dp }; }
    }
    if (best) { const k = Math.min(1, dt * 4); p.yaw += best.dy * k; p.pitch += best.dp * k; }
  }

  let trigger = false; // 직접 당긴 방아쇠 (자동 사격 제외)
  function readInput() {
    input.mx = K.held('right') - K.held('left') + stick.x + (K.usePad && ps ? ps.move.x : 0);
    input.mz = K.held('forward') - K.held('back') - stick.y - (K.usePad && ps ? ps.move.y : 0);
    input.sprint = K.held('sprint') || stick.y < -0.95 || padRun;
    input.jump = K.held('jump') || jumpQ || padHeld('jump');
    input.dash = K.held('dash') || dashQ;
    jumpQ = dashQ = false;
    // 중력닻은 장이 살아 있는 동안 자동 사격으로 낭비하지 않는다
    const spent = F.WEAPONS[g.p.weapon].anchor && (g.wells.length || g.shots.some((s) => s.kind === 'anchor'));
    trigger = mouseHeld || touchFire || K.held('fire') || padHeld('fire');
    input.fire = trigger || (S.get('autoFire') && !spent && onTarget());
  }

  /* ---------------- 흐름 ---------------- */
  const live = () => !!g && !demo; // 첫 화면의 배경 전투는 조작·기록 대상이 아니다
  let gameNo = 0;
  // 앞 판의 물체를 치우고 새 판의 장면을 준비한다
  function enter(next) {
    g = next; g.seed0 = ++gameNo; applyMap();
    paused = false; choiceShown = null; towerKey = ''; acc = 0; shake = 0; shock = 0; texts.length = 0; hurtDirs.length = 0;
    for (const v of enemies.values()) { dropVeil(v); drop(v.root); } enemies.clear();
    for (const m of wellMeshes) m.visible = false;
    for (const v of allies.values()) scene.remove(v.root); allies.clear();
    for (const c of corpses) drop(c.v.root); corpses.length = 0;
    for (const m of pickupMeshes) m.visible = false;
    bossIntroT = 0; $('bossIntro').hidden = true;
    for (const m of hazardMeshes) m.visible = false;
    for (const d of drones) scene.remove(d); drones = [];
    for (const o of pads) { scene.remove(o.marker); if (o.turret) scene.remove(o.turret.root); }
    pads = g.pads.map((pad) => {
      const marker = new T.Group(), a = new T.Mesh(geo.ring, additive('#4ee1ff', 0.8)), b = new T.Mesh(M.G.oct(0.35), additive('#4ee1ff', 0.9));
      a.rotation.x = -Math.PI / 2; a.scale.set(1.7, 1.7, 1); a.position.y = 0.08; b.position.y = 1.4; b.scale.y = 1.6;
      marker.add(a, b); marker.position.set(pad.x, 0, pad.z); scene.add(marker); return { marker, lv: 0, turret: null };
    });
    release(); $('dead').hidden = true; $('hint').hidden = true; hintT = 0;
  }
  // opt: {} 또는 { daily: '2026-12-25' }
  function start(opt) {
    if (!ok3d) return;
    settle();
    lastStart = opt || {}; demo = false;
    enter(ui.start(lastStart.daily ? lastStart : { difficulty: ui.picked.difficulty, map: ui.picked.map, seed: (Date.now() % 100000) + 1 }));
    ui.show(null); $('hud').hidden = false;
    A.init(); lock(); resize();
    banner(g.daily ? `오늘의 작전: ${g.daily.mutators.map((m) => m.name).join(' · ')}` : '적이 정면에서 몰려옵니다. 코어를 지키며 전진하세요!');
  }
  /* 첫 화면: 병사와 포탑이 싸우는 전장을 카메라가 천천히 훑는다 */
  function title() {
    g = null; demo = true;
    const d = F.createGame({ map: ui.picked.map, seed: 11 });
    d.p.dead = 1e9; d.p.z = -14; d.wave = 1; d.waveT = 0; for (const [i, lv] of [[0, 2], [1, 3], [3, 1]]) d.pads[i].lv = lv;
    enter(d); $('hud').hidden = true;
    for (let i = 0; i < 60 * 14; i++) demoStep(1 / 60); // 이미 싸우고 있는 장면에서 시작한다
    g.ev.length = 0;
    skyU.low.value.copy(themeOf()[0]); scene.fog.color.copy(themeOf()[1]); skyU.glow.value.copy(themeOf()[2]);
  }
  function demoStep(dt) {
    g.choice = null; g.pendingLevels = 0; g.core.hp = g.core.max; g.p.dead = 1e9;
    if (g.wave >= 3 && !g.queue.length && g.enemies.length < 3) g.wave = 1;
    F.step(g, dt, {}); g.ev.length = Math.min(g.ev.length, 60);
  }
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function titleCam() {
    const t = still ? 0 : time * 0.06, tall = camera.aspect < 1;
    camera.position.set(-1 + Math.sin(t) * 4, 2.7 + Math.sin(t * 1.7) * 0.6, -1 + Math.cos(t * 0.8) * 4);
    camera.rotation.set(tall ? -0.3 : -0.02, (tall ? 0 : 0.3) - Math.sin(t) * 0.14, 0);
  }
  function togglePause() {
    if (!live() || g.over || g.choice) return;
    paused = !paused; release();
    if (paused) { unlock(); hadLock = false; ui.pause(g); } else { ui.show(null); lock(); }
  }
  // 지금까지의 성과를 파편으로 정산한다. 여러 번 불러도 늘어난 만큼만 더한다
  const settle = () => (live() ? ui.edit((prof) => META.reward(F, prof, g)) : { shards: 0, lines: [] });
  function record() { const rec = F.record(loadTotal(), g); store.set('nf_total', JSON.stringify(rec.total)); return rec.fresh; }
  // 도중에 그만둔 판도 누적 처치와 업적, 파편에 남긴다
  function leave() {
    if (live() && !g.over) { settle(); if (g.t > 30) record(); if (g.paid) ui.toast(`작전을 중단하고 파편 ${g.paid}개를 받았습니다`); }
    paused = false; unlock(); hadLock = false; title(); ui.show('menu');
  }
  function finish() {
    shown = g; unlock(); hadLock = false; release();
    const r = F.rating(g), pay = settle(), fresh = record();
    // 오늘의 작전은 조건이 달라 따로 기록한다
    const newBest = !g.daily && r.score > Number(store.get('nf_fps_score') || 0);
    if (newBest) { store.set('nf_fps_score', r.score); store.set('nf_fps_best', `${r.grade} (${r.score}점, ${F.DIFF[g.diffKey].name})`); }
    ui.result({ g, rating: r, pay, fresh, newBest });
    A.play(r.win || r.endless ? 'win' : 'lose');
    if (fresh.length) { const done = g; setTimeout(() => { if (g === done) A.play('unlock'); }, 2000); } // 결과 음악이 지나간 뒤 새 업적을 알린다
  }
  let shown = null; // 결과를 이미 보여 준 판
  function goEndless() {
    if (!live() || !F.goEndless(g)) return;
    shown = null; ui.show(null); release(); lock();
  }

  /* 상황에 맞는 조작 안내: 처음 한 번씩만 */
  const HINTS = [
    ['aim', () => g.t > 0.5, () => K.hands() ? '왼쪽을 끌어 이동, 오른쪽을 끌어 조준하세요' : K.usePad ? '왼쪽 스틱 이동 · 오른쪽 스틱 조준 · RT 사격 (머리는 2배 피해)' : `${['forward', 'left', 'back', 'right'].map(K.name).join(' ')} 이동 · 마우스 조준 · 클릭 사격 (머리는 2배 피해)`],
    ['build', () => g.wave >= 1 && g.p.credits >= 120, () => K.tag('build') + '옆의 빛나는 표식 가까이에서 포탑을 지을 수 있습니다'],
    ['nade', () => g.wave >= 2, () => K.tag('nade') + '적이 뭉치면 수류탄을 던지세요'],
    ['ult', () => g.p.ult >= 100, () => K.hands() ? '궤도 폭격 준비! 노란 버튼을 누르세요' : `${K.tag('ult')}궤도 폭격 준비! 바닥을 겨누고 누르세요`],
    ['boss', () => g.hazards.some((h) => !h.line), () => '붉은 원에서 벗어나거나 점프하세요'],
    ['laser', () => g.hazards.some((h) => h.line), () => '붉은 띠는 광선 예고입니다. 옆으로 피하세요'],
    ['veil', () => g.enemies.some((e) => e.type === 'veil'), () => '보랏빛 장막 밖에서 쏘면 막힙니다. 안으로 파고들거나 안에서 폭발을 일으키세요'],
    ['anchor', () => F.unlocked(g, 5), () => K.tag('w6') + '중력닻: 적을 끌어모으고 장막도 끕니다'],
    ['charge', () => g.enemies.some((e) => e.wind > 0), () => '노란 선은 돌진 경고입니다. 옆으로 피하세요' + (K.hands() ? '' : ` (${K.tag('dash')}대시)`)],
  ];
  let hintT = 0;
  const seenHints = new Set((store.get('nf_hints') || '').split(','));
  function hints(dt) {
    if (hintT > 0) { hintT -= dt; if (hintT <= 0) $('hint').hidden = true; return; }
    const h = HINTS.find((x) => !seenHints.has(x[0]) && x[1]());
    if (!h) return;
    seenHints.add(h[0]); store.set('nf_hints', [...seenHints].join(','));
    $('hint').textContent = h[2](); $('hint').hidden = false; hintT = 4;
  }

  function loadTotal() { try { return JSON.parse(store.get('nf_total') || 'null'); } catch (e) { return null; } }
  function frame(now) {
    requestAnimationFrame(frame);
    if (!g || (ui.open && now - last < 30)) return; // 메뉴에서는 초당 30번이면 충분하다
    const raw = (now - last) / 1000 || 0, dt = Math.min(0.1, raw); last = now;
    countFps(raw);
    readPad(dt, !demo && !paused && !g.over && !g.choice);
    const running = !demo && !paused && !g.over && !g.choice;
    time += dt;
    if (demo) demoStep(dt * 0.7);
    if (running) {
      acc += dt;
      while (acc >= 1 / 60 && !g.over && !g.choice) { acc -= 1 / 60; readInput(); if ((touch || K.usePad) && input.fire) aimAssist(1 / 60); F.step(g, 1 / 60, input); }
      // 느린 기기는 자동으로 화질을 낮춘다
      if (high && S.get('quality') === 'auto' && !document.hidden) { slow = raw > 1 / 32 ? slow + dt : Math.max(0, slow - dt * 2); if (slow > 4) toggleQuality(); }
    } else acc = 0;
    if (running) cues(dt, trigger);
    events();
    camera.fov += ((viewAngle() - (zoom ? 30 : 0) + (input.sprint && running ? 6 : 0)) - camera.fov) * Math.min(1, dt * 12);
    camera.updateProjectionMatrix();
    sync(running || demo ? dt : 0); paint();
    draw(running || demo || g.choice ? dt : 0, running && g.p.y <= 0 && Math.hypot(input.mx, input.mz) > 0.1 ? 1 : 0);
    rumble();
    if (demo) { A.setIntensity(0); return; }
    showChoice();
    if (bossIntroT > 0) { bossIntroT -= dt; if (bossIntroT <= 0) $('bossIntro').hidden = true; }
    if (running) hints(dt);
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) $('banner').hidden = true; }
    hud();
    if (g.over && shown !== g) finish();
  }

  // 색 구분 설정: 위험 표시와 적 탄환을 고른 색으로 칠한다
  let painted = false;
  function paint() {
    const c = S.colors(), special = S.get('palette') !== 'normal';
    if (!special && !painted) return;
    painted = special;
    for (const m of hazardMeshes) m.traverse((o) => { if (o.material && o.material.color) tint(o.material.color, c.warn); });
    shotMeshes.forEach((m, i) => { if (g.shots[i] && g.shots[i].kind === 'enemy') tint(m.material.color, c.enemy); });
  }
  let fpsN = 0, fpsT = 0;
  function countFps(raw) { fpsN++; fpsT += raw; if (fpsT >= 0.5) { $('fps').textContent = Math.round(fpsN / fpsT) + ' FPS'; fpsN = fpsT = 0; } }

  function toggleQuality() { high = !high; slow = 0; renderer.shadowMap.enabled = high; sun.castShadow = high; world.setQuality(high); scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); resize(); }

  /* ---------------- 메뉴 연결 ---------------- */
  const ui = U.create({
    F, META, S, A, K, PAD: window.NF_PAD, touch, store, totals: loadTotal,
    on: {
      start, again: () => start(lastStart), resume: togglePause, quit: leave, endless: goEndless, menu: leave, pick: pickCard, reroll,
      map: () => title(),
      payNow: () => (g.paid || 0) + META.reward(F, META.load(store.get('nf_meta')), Object.assign({}, g)).shards,
    },
  });
  $('pauseBtn').onclick = togglePause;
  /* ---------------- 설정 ---------------- */
  // 바뀐 키를 화면의 모든 안내에 다시 적는다
  function keyLabels() {
    const put = (el, id) => { el.firstElementChild.textContent = K.name(id).replace('오른쪽 스틱', 'RS'); };
    // 패드에는 무기별 단추가 없으므로 줄의 양 끝에 앞뒤로 넘기는 단추를 적는다
    document.querySelectorAll('.wp').forEach((b, i, all) => put(b, K.usePad ? (i === 0 ? 'weaponPrev' : i === all.length - 1 ? 'weaponNext' : '') : 'w' + (i + 1)));
    [...$('shop').children].forEach((b, i) => put(b, 'shop' + (i + 1)));
    put($('nade'), 'nade'); put($('ult'), 'ult');
    $('pauseBtn').title = K.tag('pause') + '일시정지';
    ui.labels();
  }
  S.on((k, v) => {
    if (k === 'master') A.setVolume(v.master);
    else if (k === 'music') A.setMusicVolume(v.music);
    else if (k === 'sfx') A.setSfxVolume(v.sfx);
    else if (k === 'quality') { if (renderer && ok3d && high !== (v.quality !== 'low')) toggleQuality(); slow = 0; }
    else if (k === 'showFps') $('fps').hidden = !v.showFps;
    else if (k === 'uiScale') document.documentElement.style.setProperty('--ui', v.uiScale);
    else if (k === 'palette') for (const [name, c] of Object.entries(S.colors())) document.documentElement.style.setProperty('--' + name, c);
    else if (k === 'keys') keyLabels();
  });
  keyLabels();
  document.addEventListener('visibilitychange', () => {
    A.setVolume(document.hidden ? 0 : S.get('master'));
    if (!document.hidden || !live()) return;
    if (!paused && !g.over && !g.choice) togglePause();
    settle(); // 휴대폰은 이대로 닫힐 수 있으므로 미리 정산한다
  });
  window.addEventListener('pagehide', (e) => { if (!live()) return; settle(); if (!e.persisted && !g.over && g.t > 30) record(); });
  window.addEventListener('resize', resize);
  document.body.classList.toggle('touch', touch);
  // 브라우저는 첫 조작이 있어야 소리를 허락한다
  for (const t of ['pointerup', 'keydown']) window.addEventListener(t, () => A.init(), { once: true });

  /* ---------------- 시작 ---------------- */
  async function boot() {
    const L = window.NF_LOAD, rest = () => new Promise((r) => setTimeout(r, 40)); // 화면을 그릴 틈
    L.step(0.72, '전장을 만드는 중'); await rest();
    if (!L.ok()) return; // 빠진 파일이 있으면 이유를 알리고 멈춘다
    try { init(); } catch (e) {
      ok3d = false; console.warn(e);
      L.fail(renderer ? '' : '이 브라우저에서 3D 화면(WebGL)을 켤 수 없습니다. 브라우저 설정에서 하드웨어 가속을 켜거나 다른 브라우저로 열어 주세요.'); return;
    }
    if (S.get('quality') === 'low' && high) toggleQuality();
    L.step(0.88, '병력을 배치하는 중'); await rest();
    title(); frame(performance.now()); await rest(); // 첫 장면을 그려 셰이더까지 준비한다
    L.step(1, '준비 끝'); L.done(); ui.show('menu');
  }
  boot().catch((e) => { console.warn(e); window.NF_LOAD.fail('게임을 준비하는 중 문제가 생겼습니다. 다시 시도해도 같으면 다른 브라우저로 열어 주세요. (' + e.message + ')'); });
  window.NF_DEBUG = { get game() { return live() ? g : null; }, pick: pickCard, get info() { return renderer.info.render; }, get memory() { return renderer.info.memory; }, get programs() { return renderer.info.programs.length; }, get ui() { return ui; } };
})();
