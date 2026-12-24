/* 최전선 전투 화면: 게임 상태를 읽어 적·아군·구조물·탄환을 그리고, 피격·처치·보스 연출을 만든다. 규칙(fps-sim.js)은 건드리지 않는다.
   셰이더 안에는 한글 주석을 넣지 않는다 */
(function (root) {
  'use strict';
  const T = root.THREE, K = root.NF_KIT, F = root.NF_FPS, MOB = root.NF_FPS_MODELS, PROP = root.NF_PROPS, TAU = Math.PI * 2, H = Math.PI / 2;
  const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v) => Math.max(0, Math.min(1, v)), ease = (k) => k * k * (3 - 2 * k);

  /* ---------------- 빛으로 된 면의 재질 ---------------- */
  const VERT = 'varying vec3 p; varying vec3 n; varying vec3 e; varying vec2 u; void main(){ p = position; u = uv; n = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); e = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
  const light = (frag, uniforms, opt) => new T.ShaderMaterial(Object.assign({ uniforms, vertexShader: VERT, fragmentShader: 'varying vec3 p; varying vec3 n; varying vec3 e; varying vec2 u; uniform float time; uniform vec3 tone; uniform float k; uniform sampler2D tM;\n' + frag, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }, opt));
  // 장막과 보호막: 가장자리가 밝고 벌집 무늬가 흐르며, 맞으면 물결이 인다
  const DOME = `uniform float hit; float hex(vec2 q){ q.x *= 1.1547; q.y += mod(floor(q.x), 2.0) * 0.5; q = abs(mod(q, 1.0) - 0.5); return abs(max(q.x * 1.5 + q.y, q.y * 2.0) - 1.0); }
    void main(){ vec3 d = normalize(p); float f = pow(1.0 - abs(dot(normalize(n), normalize(e))), 2.4); float m = texture2D(tM, vec2(atan(d.z, d.x) * 0.32 + time * 0.012, d.y * 0.6 - time * 0.03)).r; float g = smoothstep(0.10, 0.0, hex(vec2(atan(d.z, d.x) * 5.0, d.y * 7.0)));
      float band = smoothstep(0.10, 0.0, abs(fract(d.y * 0.5 - time * 0.16) - 0.5) - 0.02); float low = smoothstep(0.10, 0.0, abs(d.y)); float a = f * (0.42 + 0.35 * m) + g * (0.035 + 0.10 * m * f + 0.10 * band) + low * 0.55 + hit * (0.10 + g * 0.35); gl_FragColor = vec4(tone * a * k, 1.0); }`;
  // 땅의 위험 예고: 바깥 테두리, 차오르는 안쪽, 흐르는 빗금
  const MARK = `uniform float fill; uniform float line; uniform float snow; void main(){ vec2 q = u * 2.0 - 1.0; float a; if (line > 0.5) { float x = abs(q.x), w = fwidth(q.x) * 1.5; float edge = smoothstep(0.90 - w, 0.92, x); float in_ = step(x, fill); float ch = smoothstep(0.42, 0.5, abs(fract(u.y * line * 0.5 - time * 1.8 + x * 0.35) - 0.5)); a = edge * 0.9 + in_ * (0.20 + 0.35 * ch); }
      else { float d = length(q); if (d > 1.0) discard; float w = fwidth(d) * 1.5; float edge = smoothstep(0.93 - w, 0.95, d) * smoothstep(1.0, 0.99 - w, d); float in_ = smoothstep(fill, fill - 0.02 - w, d); float front = smoothstep(0.05, 0.0, abs(d - fill)); float an = atan(q.y, q.x); float tick = smoothstep(0.80, 0.82, d) * step(0.5, fract(an * 3.8197 + time * 0.5)) * step(d, 0.90); float st = smoothstep(0.38, 0.5, abs(fract((q.x + q.y) * 3.0 - time * 0.6) - 0.5)); a = edge * 1.1 + tick * 0.5 + in_ * (0.20 + 0.20 * st) + front * 0.7; }
      a *= 0.75 + 0.35 * step(0.6, fill) * sin(time * 26.0) + 0.15; gl_FragColor = vec4(mix(tone, vec3(1.0, 0.85, 0.8), clamp(a - 0.75, 0.0, 0.6)) * a * k, snow * clamp(0.28 + a, 0.0, 0.88)); }`;
  // 더하면서 뒤를 가릴 수도 있는 섞기. 알파가 0 이면 더하기와 같다
  const OVER = { blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }, SNOW = { value: 0 }; // SNOW: 눈밭에서는 예고 밑을 어둡게 눌러 또렷하게 한다
  // 광선: 가운데가 희고 결이 흐른다
  const BEAM = 'void main(){ float f = abs(dot(normalize(n), normalize(e))); float m = texture2D(tM, vec2(u.x * 0.5, u.y * 1.4 - time * 1.5)).r; float c = pow(f, 1.6); gl_FragColor = vec4((tone * c * (0.7 + 0.6 * m) + vec3(1.0) * pow(f, 7.0) * 0.85) * k, 1.0); }';
  // 포탑을 지을 자리 표시
  const SITE = 'void main(){ vec2 q = u * 2.0 - 1.0; float d = length(q); if (d > 1.0) discard; float a = atan(q.y, q.x), w = fwidth(d) * 1.5; float r = smoothstep(0.86 - w, 0.88, d) * smoothstep(0.96, 0.94 - w, d) * step(0.25, fract(a * 0.95493 + time * 0.12)); float r2 = smoothstep(0.62 - w, 0.63, d) * smoothstep(0.66, 0.65 - w, d) * step(0.4, fract(a * 1.90986 - time * 0.2)); float pl = max(smoothstep(0.09, 0.07, abs(q.x)) * step(abs(q.y), 0.34), smoothstep(0.09, 0.07, abs(q.y)) * step(abs(q.x), 0.34)); float pu = smoothstep(0.12, 0.0, abs(d - fract(time * 0.5))) * (1.0 - fract(time * 0.5)); gl_FragColor = vec4(tone * (r + r2 * 0.7 + pl * (0.7 + 0.3 * sin(time * 4.0)) + pu * 0.5 + 0.05) * k, 1.0); }';

  function create(ctx) {
    const { scene, world, fx, calm } = ctx, time = { value: 0 }, tM = { value: K.noise }, col = (c) => new T.Color(c);
    let g = null, now = 0;
    const geo = { dome: new T.SphereGeometry(1, 24, 6, 0, TAU, 0, H), ball: new T.SphereGeometry(1, 18, 10), quad: new T.PlaneGeometry(2, 2), beam: new T.CylinderGeometry(1, 1, 1, 12, 1, true), gem: new T.OctahedronGeometry(0.3) };
    geo.quad.rotateX(-H);
    const uni = (tone, k, more) => Object.assign({ time, tM, tone: { value: col(tone) }, k: { value: k } }, more);
    const enemies = new Map(), allies = new Map(), freeAllies = [], corpses = [], effects = [], hazards = [], wells = [], domes = [], pickups = { heal: [], other: [] }, drones = [], pads = [], ruins = [];
    const spares = []; let warnTone = null;
    let tower = null, towerKey = '', shell = null, core = null, coreHurt = 0;

    /* ---------------- 잠깐 나타나는 것 ---------------- */
    const beams = [];
    function beam(a, b, w, color, life) {
      const m = beams.pop() || new T.Mesh(geo.beam, light(BEAM, uni('#ffffff', 1))), d = b.clone().sub(a), len = d.length(); m.material.uniforms.tone.value.set(color); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(up, d.normalize()); m.scale.set(w, len, w); m.material.uniforms.k.value = 1; scene.add(m);
      effects.push({ t: 0, life, step(k) { const q = w * (1 - k * k) + 0.003; m.scale.set(q, len, q); m.material.uniforms.k.value = 1 - k; }, end() { scene.remove(m); beams.push(m); } });
    }
    const up = new T.Vector3(0, 1, 0), V = (x, y, z) => new T.Vector3(x, y, z);
    const later = (delay, fn) => effects.push({ t: 0, life: delay, step() {}, end: fn });
    function near(x, z, r) { const d = Math.hypot(x - g.p.x, z - g.p.z); return d < r * 4 ? (1 - d / (r * 4)) * Math.min(1, r / 6) : 0; }

    // 폭발: 섬광 → 화염 → 불꽃 → 연기 → 그을음 (r 은 반경 m)
    function boom(x, y, z, r, color, soft) {
      const c = color || '#ff8a2a', q = calm() ? 0.45 : 1; ctx.flashAt(x, y + 1, z, c, Math.min(9, 2.5 + r * 0.8) * (calm() ? 0.4 : 1));
      fx.one('flash', x, y, z, c, { size: r * 0.95 * q, life: 0.16 }); fx.spray('fire', x, y, z, c, Math.round(5 + r * 1.5), { speed: r * 1.5, life: 0.38 + r * 0.03, size: r * 0.36, drag: 4, jitter: r * 0.3 });
      fx.spray('spark', x, y, z, '#ffc46a', Math.round(8 + r * 3), { speed: r * 5 + 3, life: 0.6, size: 0.022 + r * 0.003, grav: 14, drag: 1.6, up: r }); fx.wave(x, 0.08, z, r * 1.25, c, 0.5);
      if (!soft) { fx.spray('smoke', x, y + r * 0.15, z, '#5a5458', Math.round(3 + r * 0.6), { speed: r * 0.8, life: 0.9 + r * 0.07, size: r * 0.34, drag: 2.2, up: 2.4, jitter: r * 0.4, delay: 0.12 }); if (y < r * 1.4) { fx.stain(x, z, r * 0.7, '#0c0a0c', 10); fx.spray('dirt', x, 0.2, z, '#6a5c58', Math.round(3 + r * 1.4), { speed: r * 1.6, life: 1.1, size: 0.05 + r * 0.008, grav: 15, up: 3.5 }); } }
      const s = near(x, z, r); if (s > 0) ctx.shake(s, s * 0.6);
    }
    function zap(a, b) {
      let prev = a; for (let i = 1; i <= 5; i++) { const n = a.clone().lerp(b, i / 5); if (i < 5) n.add(V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.7)); beam(prev, n, 0.045, '#5ad0ff', 0.14); prev = n; }
      fx.spray('spark', b.x, b.y, b.z, '#9ae8ff', 7, { speed: 6, life: 0.35, size: 0.016, grav: 6, drag: 3 }); fx.one('flash', b.x, b.y, b.z, '#4ab8ff', { size: 0.5, life: 0.12 });
    }
    // 탄이 닿은 자리: 땅과 엄폐물에서 흙·불꽃·물방울이 튄다
    function ground(x, y, z, k) {
      const wet = g.mapKey === 'city', d = g.mapKey === 'canyon' ? '#6a4a40' : g.mapKey === 'harbor' ? '#b4cbd6' : '#8a8690';
      fx.spray('spark', x, y, z, '#ffd08a', Math.ceil(4 * k), { speed: 5, life: 0.28, size: 0.014, grav: 12, drag: 2, up: 2 }); fx.one('glow', x, y + 0.03, z, '#ffb060', { size: 0.22 * k, life: 0.1 });
      if (wet) fx.spray('goo', x, y, z, '#7a90b8', Math.ceil(3 * k), { speed: 2, life: 0.4, size: 0.03, grav: 12, up: 2.4 }); else fx.spray('dirt', x, y, z, d, Math.ceil(2 * k), { speed: 2, life: 0.6, size: 0.03, grav: 12, up: 2.6 });
      fx.spray('smoke', x, y + 0.1, z, wet ? '#8a96b0' : d, k > 1 ? 2 : 1, { speed: 0.5, life: 0.7, size: 0.24 * k, drag: 2, up: 0.8 }); if (y < 0.3) fx.stain(x, z, 0.16 * k, '#100c0e', 5);
    }
    const inRock = (x, z) => g.map.rocks.some((r) => Math.hypot(x - r.x, z - r.z) < r.r + 0.35);
    const COLORS = { rifle: '#ffc46a', shotgun: '#ffb04a', rail: '#5ad8ff' };
    function shot(e, from) {
      for (const end of e.ends) {
        const b = V(end.x, end.y, end.z); if (e.weapon === 'arc') { zap(from, b); continue; }
        const rail = e.weapon === 'rail'; beam(from, b, rail ? 0.1 : 0.016, COLORS[e.weapon] || '#ffc46a', rail ? 0.4 : 0.07);
        if (rail) { const d = b.clone().sub(from), L = d.length(), n = Math.min(46, Math.round(L * 1.1)); d.normalize(); const sx = V(0, 1, 0).cross(d).normalize(), sy = d.clone().cross(sx); for (let i = 1; i < n; i++) { const p = from.clone().addScaledVector(d, i / n * L), a = i * 0.9, c = Math.cos(a), s = Math.sin(a); fx.one('glow', p.x + (sx.x * c + sy.x * s) * 0.12, p.y + (sx.y * c + sy.y * s) * 0.12, p.z + (sx.z * c + sy.z * s) * 0.12, '#7ae0ff', { v: [(sx.x * c + sy.x * s) * 0.5, (sx.y * c + sy.y * s) * 0.5, (sx.z * c + sy.z * s) * 0.5], life: 0.45 + i / n * 0.3, size: 0.075 }); } }
        if (b.y < 0.3) ground(b.x, 0.06, b.z, rail ? 2.4 : 1); else if (b.y < 3.4 && inRock(b.x, b.z)) ground(b.x, b.y, b.z, rail ? 2.4 : 1);
      }
    }

    /* ---------------- 적 ---------------- */
    function toward(x, z) { const dx = g.p.x - x, dz = g.p.z - z, l = Math.hypot(dx, dz) || 1; return [dx / l, 0, dz / l]; }
    // how: 쏜 무기의 느낌(fps-feel.js 의 spark) [불꽃 색, 알갱이 배수, 번쩍임 크기]
    function hit(e, how) {
      const v = enemies.get(e.id), d = toward(e.x, e.z), r = v ? v.r * 0.75 : 0.6, x = e.x + d[0] * r, z = e.z + d[2] * r, out = [d[0], 0.35, d[2]];
      if (e.veiled) { fx.one('flash', x, e.y, z, '#8a6aff', { size: 0.4, life: 0.14 }); fx.spray('spark', x, e.y, z, '#b8a0ff', 5, { speed: 6, life: 0.3, size: 0.014, grav: 6, drag: 3, dir: out, cone: 0.8 }); for (const w of enemies.values()) if (w.dome) w.dome.hit = 1; return; }
      if (!v) { fx.spray('spark', x + d[0] * 2, e.y, z + d[2] * 2, '#ffb07a', 7, { speed: 8, life: 0.35, size: 0.02, grav: 10, drag: 2, dir: out, cone: 0.8 }); fx.one('flash', x + d[0] * 2, e.y, z + d[2] * 2, '#ff6a7a', { size: 0.7, life: 0.12 }); return; }
      v.hit = Math.min(1, v.hit + (e.head ? 0.9 : 0.5)); const def = v.def, crystal = def.crystal, q = Math.min(1.8, 0.7 + e.dmg / 60);
      fx.spray(crystal ? 'dirt' : 'goo', x, e.y, z, def.goo, Math.round((e.head ? 6 : 3) * q), { speed: 3.4, life: 0.7, size: crystal ? 0.05 : 0.045, grav: 12, dir: out, cone: 0.9 });
      fx.spray('spark', x, e.y, z, e.head ? '#fff0a0' : how ? how[0] : '#ffb868', Math.round((e.head ? 9 : 4) * q * (how ? how[1] : 1)), { speed: e.head ? 9 : 6.5, life: 0.32, size: 0.016, grav: 9, drag: 2.4, dir: out, cone: 0.9 }); fx.one('flash', x, e.y, z, e.head ? '#ffd84a' : def.goo, { size: (e.head ? 0.62 : 0.34) * (how ? how[2] : 1) * (calm() ? 0.6 : 1), life: 0.1 });
    }
    // 처치 순간의 공통 물보라. 나머지는 종류마다 다른 장면이 맡는다
    function splash(v, n, k) { const p = v.root.position, y = p.y + v.h * 0.5; fx.spray('goo', p.x, y, p.z, v.def.goo, n, { speed: 5 * k, life: 1, size: 0.09 * k, grav: 13, up: 2.4, jitter: v.r * 0.6 }); fx.spray('smoke', p.x, y, p.z, v.def.goo, 3, { speed: 1, life: 0.8, size: 0.5 * k, drag: 2, jitter: v.r * 0.5 }); fx.one('flash', p.x, y, p.z, v.def.goo, { size: 1.1 * k * (calm() ? 0.5 : 1), life: 0.16 }); fx.stain(p.x, p.z, v.r * 1.1, v.def.goo, 7); }
    const crumble = (v, k, from) => { v.u.uGone.value = clamp((k - from) / (1 - from)); };
    /* 처치 장면. start 는 쓰러지는 순간, step(c, k 진행 0~1, dt) 는 매 장면. c.d 는 밀려나는 방향 */
    const DEATH = {
      // 뒤로 튕겨 뒤집히고 다리를 오므린다
      crawler: { T: 1.15, start(c, v) { splash(v, 9, 0.9); fx.shards(c.x, 0.9, c.z, v.def.shell, 4, 4, 0.34, c.d); }, step(c, k, dt, v) { const a = clamp(c.t / 0.42), s = ease(a), b = v.root; c.x += c.d[0] * 4.4 * dt * (1 - k); c.z += c.d[2] * 4.4 * dt * (1 - k); b.position.set(c.x, Math.sin(a * Math.PI) * 0.8 + s * 0.86, c.z); b.rotation.x = c.side * Math.PI * s; v.curl(s * (0.85 + 0.15 * Math.sin(c.t * 34) * (1 - k))); if (a >= 1 && !c.land) { c.land = 1; dust(c.x, c.z, 0.7); } crumble(v, k, 0.5); } },
      // 산성 주머니가 터지고 긴 목이 무너진다
      spitter: { T: 1.25, start(c, v) { const y = 1.1; splash(v, 8, 0.8); fx.spray('goo', c.x, y, c.z, '#a8f02a', 22, { speed: 6.5, life: 1.1, size: 0.1, grav: 13, up: 3 }); fx.spray('smoke', c.x, y, c.z, '#86b83a', 6, { speed: 1.6, life: 1.4, size: 0.8, drag: 1.6, up: 0.6 }); fx.stain(c.x, c.z, 1.7, '#7ac81a', 8); fx.wave(c.x, 0.07, c.z, 2.2, '#b8ff3a', 0.45); }, step(c, k, dt, v) { const a = ease(clamp(c.t / 0.55)), b = v.bones; v.splay(a); b.body.position.y = 0.72 - a * 0.42; b.sac.scale.setScalar(Math.max(0.15, 1 - a * 1.6)); b.n1.rotation.z = -a * 1.1; b.n2.rotation.z = -a * 0.7; b.head.rotation.z = -a * 0.5; b.jaw.rotation.z = -0.5; v.root.rotation.x = c.side * a * 0.3; crumble(v, k, 0.5); } },
      // 부풀어 올라 산산조각
      bomber: { T: 0.17, start(c, v) { v.u.uFlash.value.set(1, 0.6, 0.1, 0.4); }, step(c, k, dt, v) { v.bones.sac.scale.setScalar(1 + k * 0.75); v.u.uPower.value = 1 + k * 2.4; }, end(c, v) { boom(c.x, 0.9, c.z, 2.1, '#ff8a1a'); fx.shards(c.x, 0.9, c.z, v.def.shell, 8, 7, 0.36); fx.spray('goo', c.x, 0.9, c.z, '#ffa01a', 14, { speed: 7, life: 1, size: 0.09, grav: 13, up: 3 }); } },
      // 달리던 힘으로 앞으로 구른다
      charger: { T: 1.35, start(c, v) { splash(v, 10, 1.1); fx.shards(c.x, 1.2, c.z, v.def.shell, 5, 5, 0.5); const a = v.root.rotation.y, q = c.rush ? 11 : 5; c.vel = [Math.cos(a) * q, -Math.sin(a) * q]; }, step(c, k, dt, v) { const f = Math.pow(1 - k, 1.6), turns = ease(clamp(c.t / 0.95)); c.x += c.vel[0] * f * dt; c.z += c.vel[1] * f * dt; v.root.rotation.z = -turns * TAU * (c.rush ? 1.5 : 0.5) ; const a = v.root.rotation.z; v.root.position.set(c.x, 0.95 * (1 - Math.cos(a)) * 0.95 + Math.abs(Math.sin(a)) * 0.35, c.z); v.curl(turns * 0.5); c.puff = (c.puff || 0) - dt; if (c.puff < 0 && f > 0.25) { c.puff = 0.07; dust(c.x, c.z, 0.9); } crumble(v, k, 0.6); } },
      // 다리가 풀리며 무너지고, 땅이 울린다
      ram: { T: 1.8, start(c, v) { splash(v, 12, 1.3); fx.spray('spark', c.x, 2.4, c.z, '#ffa04a', 18, { speed: 9, life: 0.8, size: 0.03, grav: 12, up: 4 }); fx.shards(c.x, 2.2, c.z, '#ff7a2a', 4, 6, 0.3); }, step(c, k, dt, v) { const a = clamp(c.t / 0.5), s = a * a; v.splay(s * 1.1); v.bones.body.position.y = 1.32 - s * 0.62 + (a >= 1 ? Math.abs(Math.sin((c.t - 0.5) * 11)) * 0.12 * Math.max(0, 1 - (c.t - 0.5) * 2.5) : 0); v.bones.body.rotation.set(c.side * s * 0.16, 0, -s * 0.12); v.bones.head.rotation.z = -s * 0.4; v.bones.core.scale.setScalar(Math.max(0.05, 1 - s)); if (a >= 1 && !c.land) { c.land = 1; fx.wave(c.x, 0.08, c.z, 4.4, '#ff8a5a', 0.6); for (let i = 0; i < 6; i++) { const q = i / 6 * TAU; dust(c.x + Math.cos(q) * 1.5, c.z + Math.sin(q) * 1.5, 1.5); } fx.shards(c.x, 1.3, c.z, v.def.shell, 9, 5.5, 0.72); fx.stain(c.x, c.z, 2.4, '#120a0c', 10); const n = near(c.x, c.z, 5); ctx.shake(n * 0.6, 0); ctx.sound && ctx.sound('land', c); } v.u.uPower.value = 1 - s * 0.9; crumble(v, k, 0.58); } },
      // 빛을 잃고 맴돌며 떨어진다
      wisp: { T: 1.0, start(c, v) { splash(v, 6, 0.7); c.y0 = v.root.position.y; c.a = rnd(0, TAU); }, step(c, k, dt, v) { const a = clamp(c.t / 0.62), y = c.y0 * (1 - a * a); c.a += dt * 9; v.root.position.set(c.x + Math.cos(c.a) * 0.4 * (1 - a), Math.max(-0.45 * a, y - 0.35 * a), c.z + Math.sin(c.a) * 0.4 * (1 - a)); v.root.rotation.z = a * 1.3 * c.side; v.root.rotation.y += dt * 11 * (1 - a); if (a < 1) fx.one('glow', v.root.position.x, v.root.position.y + 0.7, v.root.position.z, '#ff7ab8', { size: 0.26, life: 0.5 }); else if (!c.land) { c.land = 1; const p = v.root.position; fx.spray('goo', p.x, 0.2, p.z, '#ff6ab0', 12, { speed: 4, life: 0.7, size: 0.07, grav: 12, up: 2.4 }); fx.one('flash', p.x, 0.4, p.z, '#ff6ab0', { size: 1.2, life: 0.2 }); fx.wave(p.x, 0.07, p.z, 1.9, '#ff8ac8', 0.4); } v.u.uPower.value = 1.6 - a * 1.4; crumble(v, k, 0.6); } },
      // 등불이 깨지며 장막이 오므라든다
      veil: { T: 1.4, start(c, v) { splash(v, 8, 0.9); const y = 2.25; fx.one('flash', c.x, y, c.z, '#a07aff', { size: 2.2 * (calm() ? 0.5 : 1), life: 0.26 }); fx.shards(c.x, y, c.z, '#a88aff', 7, 5, 0.26); fx.spray('spark', c.x, y, c.z, '#c8b0ff', 22, { speed: 9, life: 0.8, size: 0.022, grav: 7, drag: 1.4 }); fx.wave(c.x, 0.08, c.z, 6.4, '#8a6aff', 0.8); fx.wave(c.x, 0.1, c.z, 3.4, '#d8c8ff', 0.5); }, step(c, k, dt, v) { const a = ease(clamp(c.t / 0.6)), b = v.bones; v.splay(a * 0.9); b.body.position.y = 0.82 - a * 0.42; b.mast.rotation.z = a * 1.5; b.mast.rotation.x = c.side * a * 0.4; b.lamp.scale.setScalar(0.05); b.head.rotation.z = -a * 0.4; v.u.uPower.value = 0.1; crumble(v, k, 0.5); } },
      // 모체: 몸 곳곳이 터지다 다리가 꺾이고, 안에서 새어 나온 빛에 삼켜진다
      boss: { T: 3.5, start(c, v) { splash(v, 26, 2); ctx.shake(0.9, 0.5); c.next = 0.1; ctx.sound && ctx.sound('roar', c); }, step(c, k, dt, v) { const t = c.t, b = v.bones; c.next -= dt; if (c.next <= 0 && t < 2.7) { c.next = 0.2 - k * 0.09; const q = toward(c.x, c.z), w = rnd(-2.2, 2.2), x = c.x + q[0] * 1.9 + q[2] * w, y = rnd(1.2, 4.8), z = c.z + q[2] * 1.9 - q[0] * w; boom(x, y, z, rnd(1.3, 2.1), Math.random() < 0.5 ? '#ff5ad0' : '#ff9a3a', true); fx.spray('goo', x, y, z, v.def.goo, 7, { speed: 6, life: 1.1, size: 0.13, grav: 13, up: 2 }); fx.shards(x, y, z, v.def.shell, 1, 5, 0.6); ctx.shake(near(c.x, c.z, 5) * 0.4, 0); }
        const fall = ease(clamp((t - 1.5) / 0.7)); v.s.hit = 0.5 + 0.5 * Math.sin(t * 31); v.s.w += dt * 3; v.pose(); b.body.rotation.x += Math.sin(t * 23) * 0.05 * (1 - fall); b.n1.rotation.z += 0.35 * (1 - fall) - fall * 0.9; b.n2.rotation.z -= fall * 0.5; b.jaw.rotation.z = -0.65; if (fall > 0) { v.splay(fall); b.body.position.y -= fall * 1.35; } if (fall >= 1 && !c.land) { c.land = 1; ctx.shake(1, 0.4); fx.wave(c.x, 0.1, c.z, 9, '#ff8ae0', 0.8); for (let i = 0; i < 12; i++) { const q = i / 12 * TAU; dust(c.x + Math.cos(q) * 2.8, c.z + Math.sin(q) * 2.8, 2.2); } fx.stain(c.x, c.z, 5.5, '#140812', 16); }
        v.u.uPower.value = 1.2 + k * 3 + Math.sin(t * 40) * 0.4 * (calm() ? 0.2 : 1); if (t > 2 && Math.random() < dt * 60) fx.one('glow', c.x + rnd(-1.8, 1.8), rnd(0.4, 2.6), c.z + rnd(-1.5, 1.5), '#ff9af0', { v: [0, rnd(2, 6), 0], life: 0.8, size: 0.22 }); crumble(v, k, 0.62); }, end(c, v) { finale(c, '#ff4ad8', v.def.shell); } },
      // 거상: 떨어져 나간 조각들이 핵으로 빨려 들었다가 한꺼번에 터진다
      colossus: { T: 2.7, start(c, v) { splash(v, 20, 1.8); ctx.shake(0.8, 0.4); c.next = 0; }, step(c, k, dt, v) { const t = c.t, b = v.bones, out = ease(clamp(t / 0.9)), inn = Math.pow(clamp((t - 1.3) / 1.3), 2.2), r = (1 + out * 0.75) * (1 - inn * 0.92); v.s.hit = 0; v.pose(); for (const n of ['head', 'hip', 'sl', 'sr', 'fl', 'fr', 'wl', 'wr']) { const q = b[n]; q.position.multiplyScalar(r); q.rotation.x += Math.sin(t * 5 + q.id) * out * 0.7; q.rotation.y += t * out * 0.9; q.scale.setScalar(1 - inn * 0.7); } b.orbit.rotation.y = t * (3 + t * 5); b.orbit.scale.setScalar(Math.max(0.1, (1 + out * 0.5) * (1 - inn))); b.core.scale.setScalar(1 + out * 0.6 + inn * 1.5 + Math.sin(t * 30) * 0.1); v.u.uPower.value = 1 + k * 2.6; c.next -= dt; if (c.next <= 0) { c.next = 0.05; const a = rnd(0, TAU), q = rnd(3, 5), y = rnd(0.5, 6); fx.one(t < 1.3 ? 'spark' : 'glow', c.x + Math.cos(a) * q, y, c.z + Math.sin(a) * q, '#8fe8ff', { v: [-Math.cos(a) * q * 2, (3 - y) * 2, -Math.sin(a) * q * 2], life: 0.5, size: t < 1.3 ? 0.03 : 0.2 }); } ctx.shake(near(c.x, c.z, 5) * 0.25 * inn, 0); }, end(c, v) { finale(c, '#5ad0ff', '#8fb4ff'); } },
    };
    const dust = (x, z, r) => { const c = g.mapKey === 'canyon' ? '#6e564e' : g.mapKey === 'city' ? '#6a7088' : g.mapKey === 'harbor' ? '#a9c0cc' : '#8c8794'; fx.spray('smoke', x, 0.25, z, c, 2, { speed: 0.9, life: 0.9, size: 0.6 * r, drag: 1.6, up: 0.7, jitter: 0.3 }); fx.spray('dirt', x, 0.1, z, c, 2, { speed: 2 * r, life: 0.7, size: 0.045 * r, grav: 13, up: 2.6 }); };
    // 거대 개체의 마지막 폭발
    function finale(c, color, shell) {
      boom(c.x, 2.4, c.z, 8, color); fx.one('flash', c.x, 2.6, c.z, '#ffffff', { size: calm() ? 2 : 5, life: 0.35 }); for (const [r, d] of [[9, 0], [14, 0.12], [20, 0.26]]) fx.one('wave', c.x, 0.12, c.z, color, { size: r, life: 1.1, delay: d });
      fx.shards(c.x, 2.4, c.z, shell, 26, 11, 0.95); fx.spray('spark', c.x, 2.4, c.z, color, 70, { speed: 20, life: 1.5, size: 0.05, grav: 10, drag: 0.9, up: 6 }); fx.spray('glow', c.x, 2.4, c.z, color, 46, { speed: 6, life: 2.6, size: 0.2, drag: 1.4, up: 1.5, jitter: 3 }); fx.stain(c.x, c.z, 6, '#0e080e', 20); beam(V(c.x, 0, c.z), V(c.x, 60, c.z), 0.9, color, 0.9); ctx.shake(1.5, 0.5); ctx.pulse(color, 0.5); ctx.sound && ctx.sound('blast', c);
    }

    // 보스 등장: 하늘이 찢기고 땅이 갈라진다
    function arrive(e) {
      if (extra.some((x) => x.arrive && x.arrive(e))) return; const crystal = e.variant === 'colossus', c = crystal ? '#4ab8ff' : '#d03af0'; beam(V(e.x, 90, e.z), V(e.x, 0, e.z), 2.0, c, 1.5); beam(V(e.x, 90, e.z), V(e.x, 0, e.z), 0.35, '#ffffff', 1.0);
      for (const [r, d] of [[8, 0], [13, 0.18], [19, 0.4]]) fx.one('wave', e.x, 0.12, e.z, c, { size: r, life: 1.2, delay: d }); fx.stain(e.x, e.z, 5.5, '#120a14', 18); fx.spray('spark', e.x, 1, e.z, c, 60, { speed: 15, life: 1.3, size: 0.045, grav: 11, drag: 1, up: 6 });
      if (crystal) for (let i = 0; i < 60; i++) { const a = rnd(0, TAU), q = rnd(5, 10), y = rnd(0, 9), d = rnd(0, 0.7); fx.one('glow', e.x + Math.cos(a) * q, y, e.z + Math.sin(a) * q, '#9ae8ff', { v: [-Math.cos(a) * q * 1.3, (3.4 - y) * 1.3, -Math.sin(a) * q * 1.3], life: 0.8, size: 0.24, delay: d }); }
      else { fx.shards(e.x, 0.6, e.z, '#4a4048', 16, 8, 0.7); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; dust(e.x + Math.cos(a) * 2.6, e.z + Math.sin(a) * 2.6, 2.4); } }
      ctx.shake(1.4, 0.8); ctx.pulse(c, 0.5); ctx.onBoss(e);
    }
    function enrage(e) {
      const v = [...enemies.values()].find((q) => q.def.big && Math.hypot(q.root.position.x - e.x, q.root.position.z - e.z) < 3); if (v) { v.rage(true); v.roar = 1.3; }
      boom(e.x, 2.6, e.z, 4, '#ff2a4a', true); for (const [r, d] of [[9, 0], [15, 0.2]]) fx.one('wave', e.x, 0.12, e.z, '#ff2a4a', { size: r, life: 0.9, delay: d }); fx.spray('spark', e.x, 3, e.z, '#ff5a4a', 50, { speed: 14, life: 1.1, size: 0.04, grav: 6, drag: 1 }); fx.spray('smoke', e.x, 2, e.z, '#5a1a26', 10, { speed: 4, life: 1.6, size: 1.6, drag: 2 }); ctx.shake(0.9, 0.5); ctx.pulse('#ff2038', 0.7);
    }

    /* 장막·보호막 */
    function dome(r, tone, k, full) { const d = domes.pop() || { mesh: new T.Mesh(geo.dome, light(DOME, uni(tone, k, { hit: { value: 0 } }))), hit: 0 }; d.mesh.geometry = full ? geo.ball : geo.dome; d.mesh.material.uniforms.tone.value.set(tone); d.k = k; d.r = r; d.hit = 0; d.mesh.renderOrder = 2; scene.add(d.mesh); return d; }
    function showDome(d, x, y, z, on, dt) { d.on = (d.on || 0) + ((on ? 1 : 0) - (d.on || 0)) * Math.min(1, dt * 6); d.hit = Math.max(0, d.hit - dt * 3.5); d.mesh.visible = d.on > 0.02; d.mesh.position.set(x, y, z); d.mesh.scale.setScalar(d.r * (0.85 + 0.15 * d.on)); d.mesh.material.uniforms.k.value = d.k * d.on; d.mesh.material.uniforms.hit.value = d.hit * (calm() ? 0.4 : 1); }
    const dropDome = (d) => { if (d) { scene.remove(d.mesh); d.on = 0; domes.push(d); } };

    let turn = 0; const len = (x, z) => Math.sqrt(x * x + z * z), gone = (v, id) => { if (v.turn !== turn) { dropDome(v.dome); v.dome = null; enemies.delete(id); fell(v); } }; // 이번 장면에 없던 적
    function syncEnemies(dt) {
      turn++;
      for (const e of g.enemies) {
        let v = enemies.get(e.id);
        if (!v) {
          v = MOB.enemy(e.variant || e.type); Object.assign(v, { born: 0, hit: 0, bite: 0, roar: 0, cool: e.cool, px: e.x, pz: e.z, r: e.r, h: e.h, dome: null, tick: 0, ice: 0, heat: 0 }); enemies.set(e.id, v); scene.add(v.root); if (e.type === 'boss') arrive(e); else fx.spray('glow', e.x, e.y + 0.8, e.z, v.def.goo, 7, { speed: 2.4, life: 0.6, size: 0.2, drag: 2, jitter: 0.8 }); if (e.enraged) v.rage(true);
        }
        v.turn = turn; const moved = len(e.x - v.px, e.z - v.pz), sp = dt > 0 ? moved / dt : 0, big = v.def.big, s = v.s; v.px = e.x; v.pz = e.z; if (moved < 3) s.w += moved * v.def.stride;
        v.born = Math.min(1, v.born + dt * (big ? 0.72 : 2.4)); v.hit = Math.max(0, v.hit - dt * 5.5); v.roar = Math.max(0, v.roar - dt);
        if (e.cool > v.cool + 0.25) v.bite = 1; v.cool = e.cool; v.bite = Math.max(0, v.bite - dt * 3.4);
        s.t = now; s.e = e; s.on += (clamp(sp / 0.8) - s.on) * Math.min(1, dt * 9); s.hit = v.hit * (big ? 0.5 : 1); s.bite = Math.sin(v.bite * Math.PI); v.detail(len(e.x - g.p.x, e.z - g.p.z)); if (v.seen || v.mesh.castShadow) { if (big || s.near < 24 || (e.id + turn) % 2) v.pose(); } // 화면 밖에서는 뼈를 움직이지 않고, 멀리 있는 것은 두 장면에 한 번만 움직인다
        // 맞은 쪽 반대로 밀리며 몸이 흔들린다
        const d = v.hit > 0 ? toward(e.x, e.z) : null, push = v.hit * (big ? 0.06 : 0.22) * (e.type === 'ram' ? 0.35 : 1), R = v.root; R.position.set(e.x - (d ? d[0] * push : 0), e.y + (e.y && !v.def.perch ? Math.sin(now * 3 + e.id) * 0.25 : 0), e.z - (d ? d[2] * push : 0)); R.rotation.set(v.hit > 0 ? Math.sin(now * 52) * 0.05 * v.hit : 0, e.dir, 0);
        if (e.wind > 0) R.position.x += Math.sin(now * 60) * 0.05; v.u.uGone.value = 1 - v.born;
        if (big && v.born < 1) { const k = 1 - ease(v.born); if (v.def.crystal) for (const n of ['head', 'hip', 'sl', 'sr', 'fl', 'fr', 'wl', 'wr']) { const b = v.bones[n]; b.position.multiplyScalar(1 + k * 3); b.rotation.y += k * 4; } else if (!v.def.perch) R.position.y -= k * 3.4; }
        if (v.roar > 0 && v.bones.jaw) { const k = Math.sin(Math.min(1, v.roar) * Math.PI); v.bones.n2.rotation.z += k * 0.35; v.bones.head.rotation.z += k * 0.45; v.bones.jaw.rotation.z -= k * 0.6; }
        const f = v.u.uFlash.value; f.set(1, 1, 1, v.hit * v.hit * (calm() ? 0.14 : 0.28));
        // 언 적은 푸르게 서리가 앉고, 불타는 적은 달아오르며 불티를 흘린다
        v.ice = Math.max(0, Math.min(1, (v.ice || 0) + (e.chillT > 0 ? dt * 5 : -dt * 3))); v.heat = Math.max(0, Math.min(1, (v.heat || 0) + (e.burnT > 0 ? dt * 5 : -dt * 3)));
        if (v.ice > 0.01 && f.w < 0.05) f.set(0.12, 0.42, 1, 0.2 * v.ice); else if (v.heat > 0.01 && f.w < 0.05) f.set(1, 0.3, 0.04, (0.1 + Math.sin(now * 17 + e.id) * 0.03) * v.heat);
        if (e.chillT > 0 && Math.random() < dt * 9) fx.one('glow', e.x + rnd(-1, 1) * e.r, e.y + rnd(0.2, 1) * e.h, e.z + rnd(-1, 1) * e.r, '#9adcff', { v: [0, -0.5, 0], life: 0.7, size: 0.07 });
        if (e.burnT > 0 && Math.random() < dt * 16) { const w = rnd(-0.8, 0.8) * e.r, q = toward(e.x, e.z); fx.one('fire', e.x + q[0] * e.r * 0.6 + q[2] * w, e.y + rnd(0.3, 0.9) * e.h, e.z + q[2] * e.r * 0.6 - q[0] * w, '#ff6a1a', { v: [0, 1.7, 0], life: 0.45, size: 0.2 + e.r * 0.22 }); } if (e.type === 'bomber') { const n = clamp(1 - (s.near - 2) / 8); fx.put('glow', e.x, 0.95, e.z, 0.95 + n * 0.5 + Math.sin(now * (8 + n * 14)) * 0.12, '#7a3a08'); if (n > 0.55 && Math.sin(now * 28) > 0.3) f.w = Math.max(f.w, 0.22); }
        if (big) { fx.put('glow', e.x, e.y + v.def.chest[1], e.z, 4.4, e.enraged ? '#4a0a14' : v.def.halo ? v.def.halo : v.def.crystal ? '#0c2a48' : '#38083c'); v.tick -= dt; if (e.enraged && v.tick < 0) { v.tick = 0.05; const a = rnd(0, TAU); fx.one('glow', e.x + Math.cos(a) * 1.8, e.y + rnd(0.6, 4), e.z + Math.sin(a) * 1.8, '#ff4a3a', { v: [Math.cos(a), rnd(1.5, 3.5), Math.sin(a)], life: 0.9, size: 0.13 }); } }
        if (e.rush > 0) { v.tick -= dt; if (v.tick < 0) { v.tick = 0.05; dust(e.x - Math.cos(e.dir) * 0.8, e.z + Math.sin(e.dir) * 0.8, 0.9); } }
        const veil = F.ENEMIES[e.type].veil; if (veil) { if (!v.dome) v.dome = dome(veil, '#7a5aff', 0.72); showDome(v.dome, e.x, 0.02, e.z, e.veilOff <= 0 && v.born > 0.5, dt); if (e.veilOff > 0 && Math.random() < dt * 12) fx.spray('spark', e.x, 2.2, e.z, '#8a7aff', 2, { speed: 3, life: 0.3, size: 0.016, grav: 8 }); }
        if (v.def.crystal) { if (!v.dome) v.dome = dome(3.7, '#3ab8ff', 0.8, true); showDome(v.dome, e.x, 3.1, e.z, e.shield > 0, dt); }
        // 정예: 발밑의 고리와 머리 위 빛
        if (e.elite) { const c = F.ELITES[e.elite].color; fx.put('wave', e.x, e.y + 0.08, e.z, e.r * (6.6 + Math.sin(now * 5) * 0.6), c); fx.put('flash', e.x, e.y + e.h + 0.55, e.z, 0.42, c); fx.put('glow', e.x, e.y + e.h * 0.5, e.z, e.r * 1.7, elite(c)); }
      }
      enemies.forEach(gone);
      for (let i = corpses.length - 1; i >= 0; i--) { const c = corpses[i], q = DEATH[c.v.type]; c.t += dt; const k = Math.min(1, c.t / q.T); c.v.s.t = now; q.step(c, k, dt, c.v); const f = c.v.u.uFlash.value; if (c.v.type !== 'bomber') f.w = Math.max(0, f.w - dt * 2.4); if (k >= 1) { if (q.end) q.end(c, c.v); MOB.release(c.v); corpses.splice(i, 1); } }
    }
    const dim = new Map(), elite = (c) => { if (!dim.has(c)) dim.set(c, col(c).multiplyScalar(0.28)); return dim.get(c); };
    function fell(v) {
      const p = v.root.position, d = toward(p.x, p.z), blow = ctx.blow ? ctx.blow() : 1, c = { v, t: 0, x: p.x, z: p.z, d: [-d[0] * blow, 0, -d[2] * blow], side: Math.random() < 0.5 ? -1 : 1, rush: v.s.e && v.s.e.rush > 0 }; v.root.rotation.x = 0; v.u.uGone.value = 0; v.u.uFlash.value.set(1, 1, 1, calm() ? 0.12 : 0.35); v.detail(v.s.near); if (v.type !== 'bomber') ctx.flashAt(p.x, 1.6, p.z, v.def.goo, v.def.big ? 5 : 1.1);
      if (corpses.length > 14) { MOB.release(corpses[0].v); corpses.shift(); } corpses.push(c); DEATH[v.type].start(c, v);
    }

    /* ---------------- 위험 예고·중력장 ---------------- */
    // 모양이 다른 예고(h.kind)는 fps-sites.js 가 그린다
    function syncHazards() {
      const list = g.hazards.some((h) => h.kind) ? g.hazards.filter((h) => !h.kind) : g.hazards; while (hazards.length < list.length) { const m = new T.Mesh(geo.quad, light(MARK, uni('#ff3a52', 1.1, { fill: { value: 0 }, line: { value: 0 }, snow: SNOW }), OVER)); m.renderOrder = 1; m.frustumCulled = false; scene.add(m); hazards.push(m); }
      hazards.forEach((m, i) => { const h = list[i]; m.visible = !!h; if (!h) return; const u = m.material.uniforms; if (m.userData.tone !== warnTone && warnTone) { m.userData.tone = warnTone; u.tone.value.set(warnTone); } u.fill.value = 1 - h.t / h.max; if (h.line) { const L = F.CORE_Z - h.z; u.line.value = L; m.position.set(h.x, 0.1, h.z + L / 2); m.scale.set(h.r, 1, L / 2); } else { u.line.value = 0; m.position.set(h.x, 0.1, h.z); m.scale.set(h.r, 1, h.r); } });
    }
    const HOLE = 'void main(){ float f = abs(dot(normalize(n), normalize(e))); float r = pow(1.0 - f, 1.6); float m = texture2D(tM, vec2(atan(p.z, p.x) * 0.5 + time * 0.9, p.y * 0.5)).r; vec3 c = tone * r * (0.5 + 1.2 * m) * k; gl_FragColor = vec4(c, smoothstep(0.1, 0.45, f)); }', DISK = 'void main(){ vec2 q = u * 2.0 - 1.0; float d = length(q); if (d > 1.0 || d < 0.16) discard; float a = atan(q.y, q.x); float m = texture2D(tM, vec2(a * 0.4774 + time * 0.7 + 1.2 / (d + 0.1), d * 0.7 + time * 0.25)).r; float w = smoothstep(0.35, 0.8, m) * smoothstep(1.0, 0.5, d) * smoothstep(0.14, 0.30, d); vec3 c = mix(tone, vec3(1.0, 0.9, 1.0), smoothstep(0.45, 0.2, d) * 0.35); gl_FragColor = vec4(c * w * 0.62 * k, 0.5 * smoothstep(1.0, 0.45, d)); }', HOLD = { blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }; // 바닥을 어둡게 누르며 빛나서 밝은 땅에서도 하얗게 타지 않는다
    function syncWells(dt) {
      while (wells.length < g.wells.length) { const o = new T.Group(), ball = new T.Mesh(geo.ball, light(HOLE, uni('#b05aff', 1.3), Object.assign({ side: T.FrontSide }, HOLD))), disk = new T.Mesh(geo.quad, light(DISK, uni('#8a3aff', 0.6), HOLD)), floor = new T.Mesh(geo.quad, disk.material); ball.position.y = disk.position.y = 1.2; floor.position.y = 0.09; ball.renderOrder = 4; disk.renderOrder = 3; o.add(ball, disk, floor); o.userData = { ball, disk, floor }; scene.add(o); wells.push(o); }
      wells.forEach((o, i) => { const w = g.wells[i]; o.visible = !!w; if (!w) return; const u = o.userData, k = 1 - w.t / w.max; o.position.set(w.x, 0, w.z); u.ball.scale.setScalar(0.42 + 0.42 * k + Math.sin(now * 22) * 0.03); u.disk.scale.setScalar(w.r * 0.42); u.disk.rotation.set(0.35 + Math.sin(now * 2) * 0.12, now * 1.5, 0); u.floor.scale.setScalar(w.r);
        if (Math.random() < dt * 50) { const a = Math.random() * TAU, q = w.r * rnd(0.6, 1), y = rnd(0.1, 2.4), v = 2.6; fx.one('spark', w.x + Math.cos(a) * q, y, w.z + Math.sin(a) * q, '#c08aff', { v: [(-Math.cos(a) - Math.sin(a) * 0.6) * q * v, (1.2 - y) * v, (-Math.sin(a) + Math.cos(a) * 0.6) * q * v], life: 0.36, size: 0.02 }); } });
    }

    /* ---------------- 아군·구조물 ---------------- */
    function syncAllies(dt) {
      const seen = new Set(); for (const a of g.allies) { seen.add(a.id); let v = allies.get(a.id); if (!v) { v = freeAllies.pop() || PROP.ally(); Object.assign(v, { w: Math.random() * 6, on: 0, kick: 0, px: a.x, pz: a.z, cool: a.cool }); allies.set(a.id, v); scene.add(v.root); fx.one('flash', a.x, 1, a.z, '#4ab0ff', { size: 1.2, life: 0.3 }); }
        const moved = Math.hypot(a.x - v.px, a.z - v.pz); v.px = a.x; v.pz = a.z; if (moved < 3) v.w += moved * 2.6; v.on += (clamp(moved / Math.max(dt, 0.001) / 1.2) - v.on) * Math.min(1, dt * 9); if (a.cool > v.cool + 0.2) v.kick = 1; v.cool = a.cool; v.kick = Math.max(0, v.kick - dt * 6); v.root.position.set(a.x, 0, a.z); v.root.rotation.y = a.dir || H; const far = Math.hypot(a.x - g.p.x, a.z - g.p.z); v.mesh.castShadow = far < 18; v.detail(far); if (v.seen || far < 18) v.pose(now + a.id, v.w, v.on, v.kick); }
      for (const [id, v] of allies) if (!seen.has(id)) { scene.remove(v.root); allies.delete(id); freeAllies.push(v); const p = v.root.position; fx.spray('spark', p.x, 1, p.z, '#7ac0ff', 12, { speed: 5, life: 0.5, size: 0.02, grav: 10 }); fx.spray('smoke', p.x, 0.8, p.z, '#5a6070', 3, { speed: 1, life: 1, size: 0.6, drag: 2 }); }
    }
    const stock = [[], [], []]; // 포탑은 단계별로 모아 두었다 다시 쓴다
    const putBack = (o) => { if (o.turret) { scene.remove(o.turret.root); stock[o.lv - 1].push(o.turret); o.turret = null; } };
    function syncPads(dt) {
      g.pads.forEach((pad, i) => { const o = pads[i] || (pads[i] = site(pad)); o.mark.visible = !pad.lv && F.padOpen(g, pad); o.gem.rotation.y += dt; o.gem.position.y = 1.3 + Math.sin(now * 2 + i) * 0.1;
        if (o.lv !== pad.lv) { putBack(o); o.lv = pad.lv; if (pad.lv) { o.turret = stock[pad.lv - 1].pop() || PROP.turret(pad.lv); o.turret.root.position.set(pad.x, 0, pad.z); o.turret.rise = 0; scene.add(o.turret.root); } }
        if (o.turret) { const v = o.turret; v.rise = Math.min(1, v.rise + dt * 2.2); v.root.position.y = -2.4 * (1 - ease(v.rise)); v.pose(now, pad.aim || 0, dt); const far = Math.hypot(pad.x - g.p.x, pad.z - g.p.z); v.mesh.castShadow = far < 34; v.detail(far); } });
    }
    const GEM = 'void main(){ float f = pow(1.0 - abs(dot(normalize(n), normalize(e))), 1.5); gl_FragColor = vec4(tone * (0.45 + f) * k, 1.0); }'; let siteMat = null, gemMat = null;
    function site(pad) { siteMat = siteMat || light(SITE, uni('#2ab8ff', 1)); gemMat = gemMat || light(GEM, uni('#4ac8ff', 0.9)); const mark = new T.Group(), a = new T.Mesh(geo.quad, siteMat), b = new T.Mesh(geo.gem, gemMat); a.position.y = 0.07; a.scale.setScalar(1.7); b.scale.y = 1.7; mark.add(a, b); mark.position.set(pad.x, 0, pad.z); scene.add(mark); return { mark, gem: b, lv: 0, turret: null }; }
    // 포탑 발사: 총신이 물러나고 총구에 불꽃
    function bolt(e) {
      const c = e.drone ? '#ffc23a' : '#3ac0ff'; beam(V(e.x, e.y, e.z), V(e.tx, e.ty, e.tz), e.turret ? 0.06 : 0.03, c, 0.1); const d = V(e.tx - e.x, e.ty - e.y, e.tz - e.z).normalize();
      if (e.turret) { g.pads.forEach((p, i) => { if (Math.abs(p.x - e.x) < 0.1 && Math.abs(p.z - e.z) < 0.1 && pads[i] && pads[i].turret) pads[i].turret.kick = 1; }); fx.one('flash', e.x + d.x * 1.7, e.y - 0.15, e.z + d.z * 1.7, c, { size: 0.7, life: 0.09 }); } else fx.one('flash', e.x + d.x * 0.5, e.y, e.z + d.z * 0.5, c, { size: 0.3, life: 0.07 });
      fx.spray('spark', e.tx, e.ty, e.tz, c, 3, { speed: 5, life: 0.25, size: 0.014, grav: 8 });
    }
    const towers = {};
    function syncTower(dt) {
      const t = g.tower, key = g.stage + ':' + g.seed0, kind = t.hive ? 'hive' : 'tower';
      if (key !== towerKey) { if (tower) { scene.remove(tower.root); tower = null; } towerKey = key; tower = towers[kind] = towers[kind] || (kind === 'tower' && spares.pop()) || PROP[kind](); tower.root.position.set(0, 0, t.z); tower.root.rotation.set(0, 0, 0); tower.u.uGone.value = 0; tower.kind = kind; tower.open = t.open ? 1 : 0; tower.fall = t.hp > 0 ? 0 : 9; /* 처음부터 없는 탑은 무너지는 장면도 없다 */ tower.tick = 0; scene.add(tower.root); if (!shell) shell = dome(1, '#ff3a6a', 0.55); shell.r = t.hive ? 9.5 : 6.4; shell.on = 0; }
      const hurt = 1 - t.hp / t.max; tower.open += ((t.open ? 1 : 0) - tower.open) * Math.min(1, dt * 1.6);
      if (t.hp <= 0) { // 무너지는 둥지·탑
        tower.fall += dt; const k = clamp(tower.fall / 2.6); tower.pose(now, 1, 1); tower.root.position.y = -k * k * 2.6; tower.root.rotation.x = Math.sin(now * 37) * 0.012; tower.u.uGone.value = clamp((k - 0.25) / 0.75); tower.tick -= dt; if (k < 1 && tower.tick < 0) { tower.tick = 0.18; boom(rnd(-4, 4), rnd(1, tower.height), t.z + rnd(-2, 4), rnd(2, 4), '#ff7a2a', true); } tower.root.visible = k < 1;
      } else { tower.mesh.castShadow = Math.abs(g.p.z - t.z) < 48; tower.root.visible = true; tower.pose(now, tower.open, hurt * tower.open); }
      tower.detail(Math.max(4, Math.hypot(g.p.x, g.p.z - t.z) - 4)); // 폭이 넓어 가장 가까운 가지까지의 거리로 고른다
      showDome(shell, 0, 0, t.z, !t.open && t.hp > 0, dt); fx.put('glow', 0, tower.kind === 'hive' ? 8 : 5.4, t.z, 5, t.hp > 0 ? '#4a0818' : '#000000');
      if (t.open && t.hp > 0 && hurt > 0.35 && Math.random() < dt * (6 + hurt * 26)) { const a = rnd(0, TAU), y = rnd(1, tower.height * 0.7); fx.spray('fire', Math.cos(a) * 2.4, y, t.z + Math.sin(a) * 2.4, '#ff6a1a', 1, { speed: 0.6, life: 0.7, size: 0.8, up: 1.6 }); fx.spray('smoke', Math.cos(a) * 2.4, y + 0.6, t.z + Math.sin(a) * 2.4, '#33262a', 1, { speed: 0.5, life: 2, size: 1.4, up: 2 }); }
      if (!core) { core = PROP.core(); core.root.position.set(0, 0, F.CORE_Z); scene.add(core.root); } core.mesh.castShadow = g.p.z > F.CORE_Z - 30; core.detail(Math.max(2, Math.hypot(g.p.x, g.p.z - F.CORE_Z) - 3)); coreHurt = Math.max(0, coreHurt - dt * 2.5); core.pose(now, coreHurt);
      if (g.core.hp < g.core.max * 0.4 && Math.random() < dt * 5) { const a = rnd(0, TAU); fx.spray('smoke', Math.cos(a) * 2.4, 2, F.CORE_Z + Math.sin(a) * 2.4, '#3a3a44', 1, { speed: 0.5, life: 1.8, size: 1, up: 1.8 }); }
    }
    // 방어탑이 무너질 때: 전선이 바로 다음 탑으로 넘어가므로, 앞 탑은 따로 무너뜨린다
    function towerFell(e) {
      ctx.shake(1.2, 0.8); ctx.pulse('#ff8a3a', 0.5); for (const [r, d] of [[12, 0], [20, 0.2]]) fx.one('wave', e.x, 0.12, e.z, '#ff7a3a', { size: r, life: 1.2, delay: d }); boom(e.x, 4, e.z, 11, '#ff9a3a'); fx.shards(e.x, 5, e.z, '#b02a44', 24, 13, 1.3); for (let i = 1; i < 6; i++) later(i * 0.17, () => boom(e.x + rnd(-3, 3), rnd(1, 8), e.z + rnd(-1, 3), rnd(3, 5), '#ff7a2a', i % 2 === 0));
      const v = tower; if (!v || v.kind !== 'tower' || Math.abs(v.root.position.z - e.z) > 1) return; towers.tower = null; tower = null; towerKey = ''; ruins.push({ v, t: 0 });
    }
    function syncRuins(dt) { for (let i = ruins.length - 1; i >= 0; i--) { const q = ruins[i], v = q.v; q.t += dt; const k = clamp(q.t / 2.4); v.pose(now, 1 + k * 1.6, 1); v.root.position.y = -k * k * 3; v.root.rotation.z = k * k * 0.22; v.u.uGone.value = clamp((k - 0.2) / 0.8); if (k >= 1) { clearRuin(v); ruins.splice(i, 1); } } }
    const clearRuin = (v) => { scene.remove(v.root); v.u.uGone.value = 0; if (!towers.tower) towers.tower = v; else spares.push(v); };

    /* ---------------- 탄환·보급품·드론 ---------------- */
    const SHOT = { enemy: ['#ff2a90', 0.42, 0.17], anchor: ['#9a4aff', 0.5, 0.2], rocket: ['#ff8a2a', 0.36, 0.13] };
    const out = (s) => (s.kind === 'enemy' ? 1 : Math.max(0.1, Math.min(1, Math.hypot(s.x - g.p.x, s.z - g.p.z) / 9))); // 내 탄은 코앞에서 눈을 가리지 않게 멀어지며 커진다
    function syncShots(dt) {
      for (const s of g.shots) { const q = SHOT[s.kind] || ['#7ae04a', 0.34, 0.13], near_ = (1 + Math.sin(now * 30 + s.x) * 0.1) * out(s); fx.put('glow', s.x, s.y, s.z, q[1] * 1.5 * near_, q[0]); fx.put('glow', s.x, s.y, s.z, q[2] * 1.7 * out(s), '#ffffff'); if (s.kind === 'enemy') fx.put('flash', s.x, s.y, s.z, 0.75, q[0]);
        s.trail_ = (s.trail_ || 0) - dt; if (s.trail_ < 0) { s.trail_ = 0.022; fx.one('glow', s.x, s.y, s.z, q[0], { size: q[1] * 0.62 * out(s), life: s.kind === 'rocket' ? 0.24 : 0.32 }); if (s.kind === 'rocket') fx.one('smoke', s.x, s.y, s.z, '#8a8690', { size: 0.26, life: 0.9, v: [rnd(-0.3, 0.3), rnd(0, 0.5), rnd(-0.3, 0.3)] }); } }
      const used = { heal: 0, other: 0 };
      g.pickups.forEach((u, i) => { const kind = u.kind === 'heal' ? 'heal' : 'other', list = pickups[kind], n = used[kind]++; if (!list[n]) { list[n] = PROP.pickup(kind); scene.add(list[n].root); } const v = list[n]; v.detail(Math.hypot(u.x - g.p.x, u.z - g.p.z)); const show = u.t > 3 || Math.sin(now * 18) > 0; v.root.visible = show; v.root.position.set(u.x, 0.85 + Math.sin(now * 3 + i) * 0.12, u.z); v.root.rotation.y = now * 1.8 + i; if (show) { const c = kind === 'heal' ? '#1a8a4a' : '#9a6410'; fx.put('glow', u.x, 0.85, u.z, 1.1, c); fx.put('wave', u.x, 0.07, u.z, 3.4 + Math.sin(now * 4 + i) * 0.4, c); } });
      for (const kind of ['heal', 'other']) for (let i = used[kind]; i < pickups[kind].length; i++) pickups[kind][i].root.visible = false;
      const p = g.p; while (drones.length < p.drone) { const v = PROP.drone(); scene.add(v.root); drones.push(v); }
      drones.forEach((v, i) => { v.root.visible = i < p.drone && !p.dead; if (!v.root.visible) return; const a = now * 2 + i * TAU / Math.max(1, p.drone); v.root.position.set(p.x + Math.cos(a) * 1.6, p.y + 2.3 + Math.sin(a * 2) * 0.1, p.z + Math.sin(a) * 1.6); v.root.rotation.set(0, p.yaw + H, Math.sin(now * 3 + i) * 0.12); v.bones.fan.rotation.y = now * 9; v.detail(2.2); });
    }

    // 발밑 그림자: 몸이 땅에 붙어 보이게 한다 (한 번에 모아 그린다)
    function blobs() {
      const s = world.shadows; s.begin();
      for (const e of g.enemies) { if (e.under) continue; const v = enemies.get(e.id), b = v ? v.born : 1; s.put(e.x, e.z, e.r * 1.25 * b, e.r * b, e.dir, e.y); }
      for (const c of corpses) { const k = 1 - c.v.u.uGone.value; if (k > 0.05) s.put(c.x, c.z, c.v.r * 1.2 * k, c.v.r * k, 0, Math.max(0, c.v.root.position.y - 1)); }
      for (const a of g.allies) s.put(a.x, a.z, 0.5, 0.5, 0, 0); for (const pad of g.pads) if (pad.lv) s.put(pad.x, pad.z, 1.5, 1.5, 0, 0); if (g.tower.hp > 0) s.put(0, g.tower.z, 6, 6, 0, 0); s.put(0, F.CORE_Z, 4, 4, 0, 0); s.end();
    }

    // 새 적과 전장 장치의 장면은 따로 둔 파일이 맡는다 (fps-boss.js, fps-sites.js, fps-ops-view.js, fps-harbor-view.js)
    const tools = { ctx, scene, fx, calm, geo, light, uni, beam, boom, zap, dust, near, toward, splash, crumble, finale, later, V, game: () => g, now: () => now, OVER, SNOW, view: (id) => enemies.get(id), tone: () => warnTone || '#ff3a52' };
    const extra = [root.NF_FPS_HARBOR_VIEW, root.NF_FPS_BOSS, root.NF_FPS_SITES, root.NF_FPS_OPS_VIEW].filter(Boolean).map((m) => m.create(tools)); for (const x of extra) Object.assign(DEATH, x.death);

    // 셰이더를 미리 준비할 때 쓰는 본보기: 전투 중에 처음 나타나는 빛들. 따로 둔 파일은 samples() 로 재질을 보탠다
    const samples = () => [light(BEAM, uni('#fff', 1)), light(DOME, uni('#fff', 1, { hit: { value: 0 } })), light(MARK, uni('#fff', 1, { fill: { value: 0 }, line: { value: 0 }, snow: SNOW }), OVER), light(HOLE, uni('#fff', 1), Object.assign({ side: T.FrontSide }, HOLD)), light(DISK, uni('#fff', 1), HOLD), light(SITE, uni('#fff', 1)), light(GEM, uni('#fff', 1)), ...extra.flatMap((x) => (x.samples ? x.samples() : []))].map((m) => { const o = new T.Mesh(geo.quad, m); o.userData.sample = true; return o; });

    return {
      samples,
      event(e) { return extra.some((x) => x.event && x.event(e)); },
      beam, boom, zap, shot, hit, arrive, enrage, bolt, towerFell, ring: (x, y, z, r, c, life) => fx.wave(x, y, z, r * 1.05, c, life * 1.2),
      coreHit() { coreHurt = 1; fx.spray('spark', rnd(-2, 2), 3, F.CORE_Z - 2.6, '#ffa04a', 9, { speed: 8, life: 0.6, size: 0.025, grav: 11, up: 2 }); fx.spray('fire', rnd(-2, 2), 2.4, F.CORE_Z - 2.8, '#ff7a2a', 2, { speed: 1, life: 0.4, size: 0.7 }); },
      // 궤도 폭격: 예고 → 빛기둥 → 큰 폭발
      strike(e) { const soft = calm(); beam(V(e.x, 90, e.z), V(e.x, 0, e.z), soft ? 1.6 : 2.6, soft ? '#1c4c80' : '#3a9aff', 0.8); if (!soft) beam(V(e.x, 90, e.z), V(e.x, 0, e.z), 0.9, '#ffffff', 0.6); boom(e.x, 1, e.z, e.r, '#4aa8ff'); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; dust(e.x + Math.cos(a) * e.r * 0.5, e.z + Math.sin(a) * e.r * 0.5, 2); } fx.spray('spark', e.x, 1, e.z, '#9ad8ff', 40, { speed: 18, life: 1, size: 0.035, grav: 12, up: 6 }); ctx.shake(1.3, 0.8); },
      laser(e) { const a = V(e.x, 3.2, e.z + 0.8), b = V(e.x, 0.4, F.CORE_Z); beam(a, b, 1.2, '#ff3a7a', 0.5); beam(a, b, 0.4, '#ffffff', 0.4); for (let z = e.z + 3; z < F.CORE_Z; z += 3) { fx.spray('fire', e.x, 0.3, z, '#ff5a3a', 1, { speed: 1, life: 0.6, size: 1, up: 1.4 }); fx.stain(e.x, z, 1.3, '#140a0e', 7); } fx.one('flash', a.x, a.y, a.z, '#ff6a9a', { size: 3, life: 0.3 }); ctx.shake(0.5, 0.3); },
      well(e) { fx.wave(e.x, 0.1, e.z, e.r, '#8a4aff', 0.6); fx.one('flash', e.x, 1.2, e.z, '#a05aff', { size: 2.4, life: 0.25 }); fx.spray('spark', e.x, 1.2, e.z, '#b88aff', 26, { speed: 9, life: 0.5, size: 0.022, drag: 3 }); },
      implode(w) { fx.one('flash', w.x, 1.2, w.z, '#b87aff', { size: calm() ? 1.4 : 3.4, life: 0.22 }); fx.wave(w.x, 0.1, w.z, w.r * 1.1, '#a06aff', 0.5); fx.spray('spark', w.x, 1.2, w.z, '#d0b0ff', 34, { speed: 13, life: 0.6, size: 0.026, grav: 5, drag: 1.6 }); },
      sync(dt) { now += dt; time.value = now; fx.begin(); syncEnemies(dt); syncHazards(); for (const x of extra) x.sync(dt); syncWells(dt); syncAllies(dt); syncPads(dt); syncTower(dt); syncRuins(dt); syncShots(dt); blobs(); },
      update(dt) { for (let i = effects.length - 1; i >= 0; i--) { const e = effects[i]; e.t += dt; if (e.t >= e.life) { effects.splice(i, 1); e.end(); } else e.step(e.t / e.life); } fx.update(dt); },
      shadow: K.herdShadow,
      // 새 판: 앞 판의 물체를 모두 거두어 다시 쓸 수 있게 둔다
      reset(next) {
        g = next; SNOW.value = g.mapKey === 'harbor' ? 1 : 0; for (const v of enemies.values()) { dropDome(v.dome); v.dome = null; MOB.release(v); } enemies.clear(); for (const c of corpses) MOB.release(c.v); corpses.length = 0; for (const v of allies.values()) { scene.remove(v.root); freeAllies.push(v); } allies.clear();
        for (const e of effects.splice(0)) if (e.step.length) e.end(); for (const o of pads) { putBack(o); scene.remove(o.mark); } pads.length = 0; for (const q of ruins.splice(0)) clearRuin(q.v); for (const v of drones) v.root.visible = false; for (const m of [...hazards, ...wells]) m.visible = false; towerKey = ''; coreHurt = 0; for (const x of extra) if (x.reset) x.reset(); fx.clear();
      },
      // 색 구분 설정: 위험 표시와 적 탄환을 고른 색으로 칠한다 (null 이면 기본 색)
      palette(c) { const warn = c ? c.warn : '#ff3a52'; if (warn === warnTone) return; warnTone = warn; SHOT.enemy[0] = c ? c.enemy : '#ff2a90'; },
    };
  }
  root.NF_BATTLE = { create };
})(window);
