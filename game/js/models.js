/* 성운 전선 — 3D 모델 (전부 코드로 조립한 오리지널). 앞 방향은 +X */
(function (root) {
  'use strict';
  const T = root.THREE;
  const cache = new Map();
  const PI = Math.PI, TAU = PI * 2;
  const solidMat = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, metalness: 0.45, roughness: 0.5 });
  const glowMat = new T.MeshBasicMaterial({ vertexColors: true });

  /* 부품마다 금속·거칠기·자체 발광이 다른 재질. 얼룩과 테두리 빛을 더해 바닥과 구별되게 한다 */
  const skinMat = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.5 });
  skinMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 finish; varying vec3 vFin; varying vec3 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFin = finish; vObj = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vFin; varying vec3 vObj;
      float hash3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float grime(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y), mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat dirt = grime(vObj * 0.55) * 0.65 + grime(vObj * 1.7) * 0.35; diffuseColor.rgb *= mix(0.72 + dirt * 0.5, 1.0, step(0.2, vFin.z) * 0.8) * mix(0.66, 1.0, smoothstep(-8.0, 16.0, vObj.y));')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(vFin.y + (0.5 - dirt) * 0.3, 0.06, 1.0);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vFin.x;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float edge = 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0); totalEmissiveRadiance += diffuseColor.rgb * vFin.z * mix(1.0, 0.35 + 3.2 * edge * edge, step(0.2, vFin.z)); }')
      .replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb += pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0) * vec3(0.10, 0.15, 0.24);\n#include <tonemapping_fragment>');
  };
  const FIN = { paint: [0.35, 0.4, 0], metal: [0.9, 0.3, 0], dark: [0.5, 0.55, 0], rubber: [0, 0.85, 0], flesh: [0, 0.42, 0], shell: [0.15, 0.3, 0], bone: [0, 0.5, 0], gem: [0.25, 0.06, 0.3], stone: [0.05, 0.9, 0], gold: [0.75, 0.28, 0.16] };

  /* ---- 기본 도형 ---- */
  // 볼록한 다면체: 면마다 바깥을 향하게 뒤집고 각진 법선을 준다
  function convex(polys) {
    const p = [], a = new T.Vector3(), b = new T.Vector3(), n = new T.Vector3();
    for (const f of polys) {
      a.set(f[1][0] - f[0][0], f[1][1] - f[0][1], f[1][2] - f[0][2]); b.set(f[2][0] - f[0][0], f[2][1] - f[0][1], f[2][2] - f[0][2]); n.crossVectors(a, b);
      const c = f.reduce((s, v) => [s[0] + v[0], s[1] + v[1], s[2] + v[2]], [0, 0, 0]), out = n.x * c[0] + n.y * c[1] + n.z * c[2] >= 0 ? f : f.slice().reverse();
      for (let i = 1; i < out.length - 1; i++) p.push(...out[0], ...out[i], ...out[i + 1]);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals();
    return g;
  }
  // 모서리를 깎은 상자. kx·kz 는 윗면을 줄이는 비율, lean 은 윗면을 앞뒤로 미는 거리
  function cbox(w, h, d, o) {
    o = o || {};
    const c = o.c || Math.min(w, h, d) * 0.17, x = w / 2, y = h / 2, z = d / 2, kx = o.kx || 1, kz = o.kz || 1;
    const fix = (v) => { const t = (v[1] + y) / h; return [v[0] * (1 + (kx - 1) * t) + (o.lean || 0) * t, v[1], v[2] * (1 + (kz - 1) * t)]; };
    const A = (i, j, k) => [i * x, j * (y - c), k * (z - c)], B = (i, j, k) => [i * (x - c), j * y, k * (z - c)], D = (i, j, k) => [i * (x - c), j * (y - c), k * z], S = [-1, 1], f = [];
    for (const s of S) f.push([A(s, -1, -1), A(s, 1, -1), A(s, 1, 1), A(s, -1, 1)], [B(-1, s, -1), B(1, s, -1), B(1, s, 1), B(-1, s, 1)], [D(-1, -1, s), D(1, -1, s), D(1, 1, s), D(-1, 1, s)]);
    for (const i of S) for (const j of S) f.push([A(i, j, -1), A(i, j, 1), B(i, j, 1), B(i, j, -1)], [A(i, -1, j), A(i, 1, j), D(i, 1, j), D(i, -1, j)], [B(-1, i, j), B(1, i, j), D(1, i, j), D(-1, i, j)]);
    for (const i of S) for (const j of S) for (const k of S) f.push([A(i, j, k), B(i, j, k), D(i, j, k)]);
    return convex(f.map((q) => q.map(fix)));
  }
  // 수정 조각: 가장 넓은 곳의 높이를 k(0~1)로 정한다
  function shard(r, h, n, k) {
    n = n || 6; k = k == null ? 0.35 : k;
    const y = h * (k - 0.5), ring = Array.from({ length: n }, (_, i) => [Math.cos(i / n * TAU) * r, y, Math.sin(i / n * TAU) * r]), f = [];
    for (let i = 0; i < n; i++) f.push([ring[i], ring[(i + 1) % n], [0, h / 2, 0]], [ring[i], ring[(i + 1) % n], [0, -h / 2, 0]]);
    return convex(f);
  }
  const UP = new T.Vector3(0, 1, 0);
  // 두 점을 잇는 원통(팔다리·관·가시)
  function limb(a, b, r0, r1, n) {
    const u = new T.Vector3(...a), d = new T.Vector3(...b).sub(u), len = d.length(), g = new T.CylinderGeometry(r1 == null ? r0 : r1, r0, len, n || 8);
    g.applyMatrix4(new T.Matrix4().compose(u.addScaledVector(d, 0.5), new T.Quaternion().setFromUnitVectors(UP, d.normalize()), new T.Vector3(1, 1, 1)));
    return g;
  }
  // 울퉁불퉁한 살덩이
  function blob(r, amp, seed, detail) {
    const g = new T.IcosahedronGeometry(r, detail == null ? 2 : detail), p = g.attributes.position; seed = seed || 0;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, k = 1 + (amp || 0) * (Math.sin(x * 5 + seed) * Math.cos(z * 4.3 + seed * 2) + Math.sin(y * 6.1 + x * 2 + seed) * 0.6); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
    return g;
  }

  // 갈라진 껍질: 둥근 겉면을 조각내어 틈을 벌린다. 안에 빛나는 덩어리를 넣으면 용암처럼 보인다
  function crust(r, gap, thick, seed) {
    const src = new T.IcosahedronGeometry(1, 1).attributes.position, p = [];
    for (let i = 0; i < src.count; i += 3) {
      const v = [0, 1, 2].map((k) => new T.Vector3().fromBufferAttribute(src, i + k)), c = v[0].clone().add(v[1]).add(v[2]).multiplyScalar(1 / 3), lift = 1 + 0.07 * Math.sin(i * 2.7 + seed), top = v.map((q) => q.clone().lerp(c, gap + 0.05).multiplyScalar(r * lift)), low = v.map((q) => q.clone().lerp(c, gap).multiplyScalar(r * (lift - thick)));
      const tri = (a, b, d) => p.push(a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z); tri(top[0], top[1], top[2]);
      for (let k = 0; k < 3; k++) { const n = (k + 1) % 3; tri(low[k], low[n], top[n]); tri(low[k], top[n], top[k]); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
  }

  const G = {
    box: (w, h, d) => new T.BoxGeometry(w, h, d),
    cyl: (a, b, h, n) => new T.CylinderGeometry(a, b, h, n || 8),
    cone: (r, h, n) => new T.ConeGeometry(r, h, n || 8),
    ball: (r, d) => new T.IcosahedronGeometry(r, d == null ? 1 : d),
    oct: (r) => new T.OctahedronGeometry(r),
    ring: (r, t) => new T.TorusGeometry(r, t, 5, 24),
    cbox, shard, limb, blob,
  };

  // parts: [geometry, color, [x,y,z], [rx,ry,rz], [sx,sy,sz], glow, finish]
  function merge(parts) {
    const out = { solid: { p: [], n: [], c: [], f: [] }, glow: { p: [], n: [], c: [], f: [] } };
    const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), col = new T.Color();
    for (const [geo, color, pos, rot, scl, glow, finish] of parts) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone(), fin = finish || [0.45, 0.5, 0];
      m.compose(new T.Vector3(...(pos || [0, 0, 0])), q.setFromEuler(e.set(...(rot || [0, 0, 0]))), new T.Vector3(...(scl || [1, 1, 1])));
      g.applyMatrix4(m);
      const dst = out[glow ? 'glow' : 'solid'];
      col.set(color);
      if (root.NF_LINEAR) col.convertSRGBToLinear(); // 켜면 색이 물 빠지지 않는다 (조명도 함께 맞춰야 함)
      const p = g.attributes.position.array, n = g.attributes.normal.array;
      for (let i = 0; i < p.length; i += 3) { dst.p.push(p[i], p[i + 1], p[i + 2]); dst.n.push(n[i], n[i + 1], n[i + 2]); dst.c.push(col.r, col.g, col.b); dst.f.push(fin[0], fin[1], fin[2]); }
    }
    const make = (d) => {
      if (!d.p.length) return null;
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(d.p, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(d.n, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(d.c, 3));
      g.setAttribute('finish', new T.Float32BufferAttribute(d.f, 3));
      return g;
    };
    return { solid: make(out.solid), glow: make(out.glow) };
  }

  function mesh(key, build, pos) {
    if (!cache.has(key)) cache.set(key, merge(build()));
    const g = cache.get(key), group = new T.Group();
    if (g.solid) { const m = new T.Mesh(g.solid, skinMat); m.castShadow = true; m.receiveShadow = true; group.add(m); }
    if (g.glow) group.add(new T.Mesh(g.glow, glowMat));
    if (pos) group.position.set(...pos);
    return group;
  }

  /* ---- 색과 부품 줄임말 ---- */
  const DARK = '#232838', GUN = '#3a4156', METAL = '#8d99b5', BONE = '#d9d2b4', FLESH = '#2c4420', STONE = '#6a5d50', GOLD = '#ffc552', AMBER = '#ffb03a';
  const shade = (hex, l, s) => '#' + new T.Color(hex).offsetHSL(0, s || 0, l).getHexString();
  const NAMED = { DARK, GUN, METAL, BONE, FLESH, STONE, GOLD, AMBER }; let dye = null; // 겉모습: 이름 붙은 부품 색을 바꿔 칠한다
  const tint = (c) => (dye && dye[c]) || c;
  const P = (geo, color, fin, pos, rot, scl) => [geo, tint(color), pos, rot, scl, false, FIN[fin]];
  const L = (geo, color, pos, rot, scl) => [geo, tint(color), pos, rot, scl, true]; // 스스로 빛나는 부품
  const both = (fn) => [1, -1].flatMap(fn);
  const around = (n, fn, off) => Array.from({ length: n }, (_, i) => fn(i / n * TAU + (off || 0), i)).flat();
  const ring = (r, t, color, pos, rot, scl) => L(new T.TorusGeometry(r, t, 6, 36), color, pos, rot || [PI / 2, 0, 0], scl);

  /* ---- 이동 유닛 ----
     { group, body, legs[], arms, spinners[], muzzle[x,y,z], gait, float, attack } */
  const TEAMS = ['#4ee1ff', '#ff4a5e']; // 아군·적 불빛 (색 구분 설정이 바꾼다)
  // skin: 지휘관의 겉모습 { id, color, dye }
  function mobile(key, type, color, team, hero, skin) {
    if (!skin || !skin.color) return build(key, type, color, team, hero, '');
    dye = {}; for (const k in skin.dye) dye[NAMED[k]] = skin.dye[k]; try { return build(key, type, skin.color, team, hero, ':skin' + skin.id); } finally { dye = null; }
  }
  function build(key, type, color, team, hero, coat) {
    const teamCol = TEAMS[team === 0 ? 0 : 1], id = `${key}:${hero ? 'hero' + (hero === true ? '' : ':' + hero) : type}:${color}:${teamCol}${coat}`; // hero: true 는 첫 지휘관, 이름이면 그 뒤에 합류한 지휘관
    const root3 = new T.Group(), body = new T.Group(), u = { group: root3, body, legs: [], arms: null, spinners: [], muzzle: [16, 16, 0], gait: 'walk', float: false, attack: 'gun' };
    const lite = shade(color, 0.1), deep = shade(color, -0.14);
    const part = (name, build, pos, parent) => { const o = mesh(id + name, build, pos); (parent || body).add(o); return o; };
    const arms = (build, pos) => { u.arms = part(':arms', build, pos); };
    // 무릎이 굽는 두 다리: 엉덩이 높이 hip, 벌린 폭 z, 굵기 k
    const twoLegs = (hip, z, k, armor) => { for (const s of [-1, 1]) {
      const th = hip * 0.47, sh = hip - th, leg = mesh(id + ':thigh', () => [P(limb([0, 0, 0], [0.5 * k, -th, 0], 2.1 * k, 1.8 * k), DARK, 'rubber'), P(cbox(4.4 * k, th * 0.86, 4.2 * k, { kx: 1.12 }), armor, 'paint', [0.2 * k, -th * 0.45, 0])], [0, hip, s * z]);
      const shin = mesh(id + ':shin', () => [P(limb([0, 0, 0], [0, -sh + 1.5 * k, 0], 1.7 * k, 1.5 * k), DARK, 'rubber'), P(cbox(4.2 * k, sh * 0.8, 4 * k, { kx: 1.18 }), armor, 'paint', [0, -sh * 0.46, 0]), P(cbox(2.2 * k, 2.6 * k, 3.4 * k), METAL, 'metal', [2 * k, -0.3 * k, 0]), P(cbox(7.2 * k, 2.1 * k, 4.6 * k, { kx: 0.8 }), DARK, 'dark', [1.2 * k, -sh + 1.05 * k, 0])], [0.5 * k, -th, 0]);
      leg.add(shin); leg.userData.shin = shin; root3.add(leg); u.legs.push(leg);
    } };
    // 곤충처럼 번갈아 딛는 두 벌의 다리
    const tripod = (n, build) => { u.gait = 'tripod'; for (const set of [0, 1]) { const l = mesh(id + ':set' + set, () => Array.from({ length: n }, (_, i) => i).filter((i) => (Math.floor(i / 2) + i) % 2 === set).flatMap((i) => build(Math.floor(i / 2), i % 2 ? 1 : -1))); root3.add(l); u.legs.push(l); } };

    if (key === 'iron') ironUnit(); else if (key === 'spore') sporeUnit(); else crystalUnit();
    root3.add(body);
    const size = { drone: 0.95, drone2: 0.85, rifle: 1.1, fang: 0.95, spitter: 1.1, lancer: 1.1, orb: 1.05, bulwark: 1.35, cannon: 1.35, ram: 1.45, resonator: 1.5, juggernaut: 1.7, broodmother: 1.75, avatar: 1.75, colossus: 2.4, thornwall: 1.3, mirage: 1.52 }[type] || 1;
    root3.scale.setScalar(hero ? 1.75 : size * 1.15);
    return u;

    function torso(y, k, heavy) { // 갑옷 상체: 허리 높이 y
      return [
        P(cbox(6 * k, 3.2 * k, 8 * k), DARK, 'dark', [0, y + 0.6 * k, 0]), P(limb([0, y, 0], [0, y + 4.5 * k, 0], 3.1 * k, 3.7 * k), DARK, 'rubber'),
        P(cbox(8.4 * k, 8 * k, 11.2 * k, { kx: 1.08, kz: 1.14 }), color, 'paint', [0, y + 7.2 * k, 0]), P(cbox(2.2 * k, 5 * k, 8.4 * k, { kz: 1.12 }), lite, 'paint', [4.2 * k, y + 7.8 * k, 0]),
        L(cbox(0.8 * k, 1.3 * k, 2.6 * k), teamCol, [5.4 * k, y + 8.2 * k, 0]), P(cbox(4.8 * k, 8 * k, 8.4 * k), DARK, 'dark', [-6 * k, y + 7.8 * k, 0]),
        ...both((s) => [P(limb([-8 * k, y + 4 * k, s * 2.4 * k], [-8 * k, y + 11 * k, s * 2.4 * k], 1.3 * k), METAL, 'metal'), L(cbox(1.6 * k, 0.9 * k, 1.6 * k), teamCol, [-8 * k, y + 3.4 * k, s * 2.4 * k]),
          P(cbox((heavy ? 8.6 : 6.4) * k, (heavy ? 6 : 4.4) * k, (heavy ? 6.6 : 5) * k, { kx: 0.78, kz: 0.78 }), color, 'paint', [0, y + 11 * k, s * 8.2 * k], [s * 0.22, 0, 0]), L(cbox(4.2 * k, 0.7 * k, 0.6 * k), teamCol, [0, y + 10.8 * k, s * (heavy ? 11.4 : 10.7) * k], [s * 0.22, 0, 0])]),
      ];
    }
    function helmet(y, k, glow) {
      return [P(cbox(5.8 * k, 5.2 * k, 5.8 * k, { kx: 0.82, kz: 0.8 }), color, 'paint', [0.6 * k, y, 0]), P(cbox(2.6 * k, 2 * k, 4.2 * k), DARK, 'dark', [2.8 * k, y - 1.5 * k, 0]), L(cbox(0.9 * k, 1.4 * k, 4.6 * k), glow || AMBER, [3.3 * k, y + 0.3 * k, 0]), P(cbox(4 * k, 1.1 * k, 1.4 * k), lite, 'paint', [0.2 * k, y + 2.8 * k, 0])];
    }

    function ironUnit() {
      if (hero === 'rowan') { // 공병장 로언: 육중한 공병 장갑복, 충격 망치, 등에 진 기중기
        u.attack = 'melee'; twoLegs(11.5, 4.8, 1.32, deep);
        part(':torso', () => [...torso(11.5, 1.22, true), P(cbox(7.4, 6.4, 7.6, { kx: 0.86, kz: 0.84 }), GUN, 'metal', [1, 28.4, 0]), P(cbox(1.4, 5, 6.2), color, 'paint', [4.8, 28.2, 0]), L(cbox(0.7, 1.5, 4.4), AMBER, [5.6, 29, 0]), ...[-1, 0, 1].map((i) => P(cbox(0.6, 1.8, 0.7), DARK, 'dark', [5.6, 26.2, i * 1.5])),
          ...both((s) => [P(cbox(10.6, 2, 7.6), AMBER, 'paint', [0, 28, s * 10.6], [s * 0.3, 0, 0]), ...[-1, 1].map((i) => P(cbox(2, 2.1, 7.8), DARK, 'dark', [i * 2.8, 28.02, s * 10.6], [s * 0.3, 0.5, 0])), P(new T.CylinderGeometry(2, 2, 9, 12), METAL, 'metal', [-10, 20, s * 4]), L(new T.CylinderGeometry(1.3, 1.3, 0.8, 10), teamCol, [-10, 24.8, s * 4])]),
          P(limb([-10, 25, 0], [-13, 40, 0], 1.5, 1.2), GUN, 'metal'), P(limb([-13, 40, 0], [-1, 45, 0], 1.3, 0.9), AMBER, 'paint'), P(cbox(3, 3, 3), GUN, 'metal', [-13, 40, 0]), P(limb([-1, 45, 0], [-1, 40, 0], 0.25), METAL, 'metal'), P(new T.TorusGeometry(1.3, 0.4, 6, 12, PI * 1.5), METAL, 'metal', [-1, 38.6, 0])]);
        arms(() => [P(limb([0, 1, 11], [6, -5, 9], 2.6, 2.4), DARK, 'rubber'), P(limb([6, -5, 9], [12, -2, 4], 2.9, 2.5), color, 'paint'), P(limb([0, 1, -11], [6, -5.4, -9], 2.6, 2.4), DARK, 'rubber'), P(limb([6, -5.4, -9], [13, -6, -3], 2.9, 2.5), color, 'paint'),
          P(limb([6, -13, -5], [18, 11, 6], 1, 0.9), METAL, 'metal'), P(cbox(9, 9, 17, { c: 1.8 }), GUN, 'metal', [18.6, 13, 6.6], [0.4, 0, -0.45]), ...both((s) => [P(cbox(9.8, 9.8, 2.6, { c: 1.4 }), color, 'paint', [18.6, 13 - s * 2.6, 6.6 + s * 6.4], [0.4, 0, -0.45])]), L(cbox(9.6, 1.5, 9), AMBER, [18.6, 13, 6.6], [0.4, 0, -0.45]), L(cbox(1.4, 9.4, 9), teamCol, [18.6, 13, 6.6], [0.4, 0, -0.45])], [0, 24, 0]);
        u.muzzle = [22, 20, 0];
      } else if (hero === 'harin') { // 군기관 하린: 챙 모자와 긴 외투, 등에 세운 군기, 한 손 총과 신호 나팔
        twoLegs(13.4, 3.5, 0.98, deep);
        part(':torso', () => [...torso(13.4, 0.96), P(cbox(5.4, 5, 5.2, { kx: 0.86, kz: 0.86 }), '#c9a98c', 'rubber', [1, 28.6, 0]), P(cbox(1.6, 1.3, 4.6), DARK, 'dark', [3.5, 29.1, 0]), L(cbox(0.6, 0.7, 4), AMBER, [4.3, 29.1, 0]), P(cbox(3.4, 2, 5), DARK, 'dark', [1.4, 25.8, 0]),
          P(new T.CylinderGeometry(4.6, 3.5, 2.6, 14), color, 'paint', [0.4, 33.4, 0], [0, 0, -0.12]), P(new T.CylinderGeometry(3.6, 3.6, 1.6, 14), DARK, 'dark', [0.6, 31.6, 0], [0, 0, -0.12]), P(cbox(4, 0.7, 6, { kz: 0.7 }), DARK, 'dark', [4.6, 30.9, 0], [0, 0, -0.3]), P(shard(1.2, 3.4, 4, 0.5), GOLD, 'gold', [4.4, 33, 0]),
          ...both((s) => [P(cbox(6.6, 1.3, 6), GOLD, 'gold', [0, 26.6, s * 8.6], [s * 0.24, 0, 0]), ...[0, 1, 2].map((i) => P(limb([-2 + i * 2, 26.2, s * 11.4], [-2 + i * 2, 23.6, s * 12], 0.5, 0.3), GOLD, 'gold')), P(cbox(0.8, 7.4, 0.9), GOLD, 'gold', [5, 20.6, s * 2.8], [0, 0, 0.05]),
            P(cbox(1.1, 13, 6.4, { kz: 1.2 }), color, 'paint', [3.4, 8.6, s * 5.4], [0, s * 0.5, 0.12]), P(cbox(1.1, 14, 6.4, { kz: 1.2 }), deep, 'paint', [-3.8, 8.2, s * 4], [0, s * -0.24, -0.14]), P(cbox(0.6, 1.2, 6.8), GOLD, 'gold', [3.7, 2.6, s * 5.8], [0, s * 0.5, 0.12])]), P(cbox(9, 1.7, 11), DARK, 'dark', [0, 14.6, 0]), P(cbox(1, 2.2, 2.8), GOLD, 'gold', [4.6, 14.6, 0]),
          P(limb([-8.4, 14, 0], [-10.6, 50, 0], 0.7, 0.55), METAL, 'metal'), P(shard(1.7, 6, 4, 0.35), GOLD, 'gold', [-10.8, 53, 0]), P(G.ball(1.2, 1), GOLD, 'gold', [-10.6, 49.6, 0])]);
        const flag = part(':flag', () => [...[0, 1, 2, 3, 4].map((i) => P(cbox(4.7, 14.5 - i * 0.5, 0.7), shade(teamCol, i % 2 ? -0.2 : -0.26), 'rubber', [-2.4 - i * 4.4, -8 - i * 0.5, Math.sin(i * 1.5) * 1.1], [0, Math.cos(i * 1.5) * 0.3, 0])), ...both((s) => [P(shard(3.2, 8, 3, 0.9), shade(teamCol, -0.24), 'rubber', [-25.4, -10 + s * 3.4, 0], [0, 0, PI / 2], [1, 1, 0.24])]), P(shard(3.6, 9, 4, 0.5), GOLD, 'gold', [-9.4, -8.8, 0], null, [1, 1, 0.5]), L(shard(1.7, 4.4, 4, 0.5), teamCol, [-9.4, -8.8, 0], null, [1, 1, 1.4]), P(cbox(23, 0.8, 1), GOLD, 'gold', [-11, -0.8, 0], [0, 0, 0.03])], [-10.3, 48.6, 0]); u.cape = flag;
        arms(() => [P(limb([0, 1, 7.4], [4, -4, 7.4], 1.7, 1.5), DARK, 'rubber'), P(limb([4, -4, 7.4], [11, -1.6, 5.4], 1.8, 1.5), color, 'paint'), P(cbox(2.6, 2.4, 2.6), DARK, 'dark', [12, -1.4, 5.2]), P(cbox(9, 3.2, 2.2), GUN, 'metal', [15.6, 0.6, 5.2]), P(cbox(1.9, 3.4, 1.7), DARK, 'dark', [12.8, -2.2, 5.2], [0, 0, 0.3]), P(limb([19, 0.9, 5.2], [26, 0.9, 5.2], 0.9, 0.75), METAL, 'metal'), L(cbox(6, 0.6, 2.4), teamCol, [15.6, 2, 5.2]),
          P(limb([0, 1, -7.4], [-1, -5, -9], 1.7, 1.5), DARK, 'rubber'), P(limb([-1, -5, -9], [5, -7, -7.4], 1.8, 1.5), color, 'paint'), P(limb([4, -7, -7.4], [9, -5.6, -7.4], 0.7, 0.9), GOLD, 'gold'), P(limb([9, -5.6, -7.4], [12.4, -4.6, -7.4], 0.9, 2.6, 12), GOLD, 'gold')], [0, 22.6, 0]);
        u.muzzle = [27, 23.4, 5.2];
      } else if (hero) { // 세라 대령: 긴 전자포를 든 지휘 장갑복과 망토
        twoLegs(13, 3.8, 1.08, deep);
        part(':torso', () => [...torso(13, 1.08), ...helmet(28.6, 1.05, '#ffe08a'),
          ...both((s) => [P(cbox(5, 1, 5.4), GOLD, 'gold', [0, 27.4, s * 8.8], [s * 0.22, 0, 0]), P(cbox(1, 5.2, 0.8), GOLD, 'gold', [5.6, 21.5, s * 2.6])]),
          P(shard(1.1, 7, 4, 0.2), GOLD, 'gold', [-1.6, 32.4, 0], [0, 0, 0.5]), P(limb([-8, 26, 5], [-10, 36, 5.6], 0.35, 0.2), METAL, 'metal'), L(G.ball(0.8, 0), teamCol, [-10, 36.4, 5.6])]);
        const cape = part(':cape', () => [-1, 0, 1].map((i) => P(cbox(0.9, 16, 4.6, { kz: 0.72 }), i ? shade(teamCol, -0.28) : shade(teamCol, -0.2), 'rubber', [-1.6 - Math.abs(i) * -0.5, -8, i * 4.3], [0, 0, -0.16])), [-8.6, 25, 0]); u.cape = cape;
        arms(() => [...both((s) => [P(limb([0, 1, s * 7.8], [2.6, -3.6, s * 7], 1.7, 1.5), DARK, 'rubber')]), P(limb([2.6, -3.6, 7], [9, -2.6, 4], 1.9, 1.6), color, 'paint'), P(limb([2.6, -3.6, -7], [14, -2, 2.6], 1.8, 1.5), color, 'paint'),
          P(cbox(12, 3.8, 2.8), GUN, 'metal', [8, -1.6, 3.6]), P(cbox(4.6, 2.6, 2), DARK, 'dark', [0.6, -2, 3.6]), ...both((s) => [P(cbox(17, 1.1, 1), METAL, 'metal', [21, -1.4 + s * 1.3, 3.6])]), L(cbox(15, 0.8, 0.7), teamCol, [20.6, -1.4, 3.6]), P(cbox(2, 4.6, 2.6), GUN, 'metal', [15, -1.4, 3.6]), P(cbox(2, 4.2, 2.2), GUN, 'metal', [29, -1.4, 3.6]), P(cbox(4.4, 1.5, 1.4), DARK, 'dark', [8, 1.2, 3.6]), L(cbox(0.4, 0.9, 0.9), AMBER, [10.4, 1.2, 3.6])], [0, 23, 0]);
        u.muzzle = [30, 21.6, 3.6];
      } else if (type === 'cannon') { // 궤도식 공성포
        u.gait = 'tracks';
        part(':hull', () => [...both((s) => [P(cbox(25, 6.4, 6.4), DARK, 'rubber', [0, 3.6, s * 8]), P(cbox(26, 1.4, 7.4), color, 'paint', [0, 7.4, s * 8]), ...[-8.4, -2.8, 2.8, 8.4].map((x) => P(new T.CylinderGeometry(2.5, 2.5, 1, 12), METAL, 'metal', [x, 3.2, s * 11.3], [PI / 2, 0, 0])), L(cbox(5, 0.8, 0.5), teamCol, [0, 7.4, s * 11.8])]),
          P(cbox(20, 5.6, 11, { kx: 0.86 }), deep, 'paint', [-0.5, 8.6, 0]), P(new T.CylinderGeometry(6.4, 7, 2, 14), GUN, 'metal', [-1, 12, 0]), L(cbox(0.6, 1.2, 2), '#fff0c0', [10.2, 8.6, 3.4]), L(cbox(0.6, 1.2, 2), '#fff0c0', [10.2, 8.6, -3.4])]);
        arms(() => [P(cbox(14, 8, 11.6, { kx: 0.74, kz: 0.8 }), color, 'paint', [-1, 3.2, 0]), P(cbox(3, 6.4, 9), lite, 'paint', [5.4, 2.6, 0], [0, 0, 0.24]), P(limb([4, 3.6, 0], [17, 6.6, 0], 2.7, 2.3, 12), GUN, 'metal'), P(limb([16, 6.4, 0], [28, 9.2, 0], 1.8, 1.7, 12), METAL, 'metal'), P(cbox(4, 4.4, 4.8), GUN, 'metal', [28.4, 9.3, 0], [0, 0, 0.23]),
          L(new T.TorusGeometry(2.8, 0.6, 6, 18), AMBER, [16.4, 6.5, 0], [0, PI / 2, 0.23]), ...both((s) => [P(limb([-2, 2, s * 6], [9, 4.6, s * 4], 0.9), METAL, 'metal')]), P(new T.CylinderGeometry(3.4, 3.4, 9, 12), DARK, 'dark', [-8.4, 3.4, 0], [PI / 2, 0, 0]), P(limb([-6, 6, 3.4], [-8, 15, 3.6], 0.3, 0.15), METAL, 'metal')], [-1, 13, 0]);
        u.muzzle = [31, 23, 0];
      } else if (type === 'juggernaut') { // 초중전차: 네 개의 궤도 위에 쌍포와 지휘탑
        u.gait = 'tracks'; u.heavy = true;
        part(':hull', () => [...both((s) => [1, -1].flatMap((f) => [P(cbox(17, 7.4, 7.4, { kx: 0.86, c: 1.6 }), DARK, 'rubber', [f * 11, 4, s * 11.4]), P(cbox(18, 2, 8.6, { c: 0.8 }), color, 'paint', [f * 11, 8.4, s * 11.4]), P(cbox(7, 3, 9, { kx: 0.7 }), lite, 'paint', [f * 19, 7.6, s * 11.4], [0, 0, f * -0.5]), ...[-5, 0, 5].map((x) => P(new T.CylinderGeometry(2.9, 2.9, 1, 12), METAL, 'metal', [f * 11 + x, 3.7, s * 15.3], [PI / 2, 0, 0])), L(cbox(8, 0.8, 0.5), teamCol, [f * 11, 8.6, s * 15.8])])),
          P(cbox(38, 7, 17, { kx: 0.88, kz: 0.9 }), deep, 'paint', [0, 10, 0]), P(cbox(9, 5, 15, { kx: 0.6 }), color, 'paint', [18, 11, 0], [0, 0, -0.35]), P(cbox(10, 6, 14), GUN, 'metal', [-17, 13, 0]), ...both((s) => [L(cbox(0.8, 1.6, 3), '#fff0c0', [22, 9.6, s * 5]), P(limb([-19, 13, s * 5], [-23, 21, s * 5.4], 1.5, 1.2), METAL, 'metal'), L(new T.CylinderGeometry(1, 1, 0.6, 10), AMBER, [-23.2, 21.4, s * 5.4])]), P(new T.CylinderGeometry(9.4, 10.4, 2.6, 18), GUN, 'metal', [0, 14.4, 0]), ring(9.8, 0.5, teamCol, [0, 15.6, 0])]);
        arms(() => [P(cbox(21, 9, 17, { kx: 0.76, kz: 0.78, c: 1.8 }), color, 'paint', [-1, 4, 0]), P(cbox(5, 8, 14, { kz: 0.8 }), lite, 'paint', [8.6, 3.4, 0], [0, 0, 0.26]), ...both((s) => [P(limb([7, 3.6, s * 4.2], [24, 5.6, s * 4.2], 2.5, 2.1, 12), GUN, 'metal'), P(limb([23, 5.5, s * 4.2], [36, 7.2, s * 4.2], 1.7, 1.6, 12), METAL, 'metal'), P(cbox(4.4, 4.2, 4.6), GUN, 'metal', [36.6, 7.2, s * 4.2], [0, 0, 0.12]), L(new T.TorusGeometry(2.6, 0.55, 6, 18), AMBER, [23, 5.6, s * 4.2], [0, PI / 2, 0.12]), P(cbox(9, 5, 4, { kz: 0.8 }), deep, 'paint', [-3, 3.6, s * 9.6]), ...[0, 1, 2].map((i) => P(new T.CylinderGeometry(1, 1, 5, 8), DARK, 'dark', [-0.2 - i * 2.7, 6.4, s * 9.8], [0, 0, -0.5]))]),
          P(cbox(9, 5, 8, { kx: 0.8, kz: 0.8 }), GUN, 'metal', [-4, 10.6, 0]), L(cbox(0.8, 1.6, 5.4), teamCol, [0.4, 11, 0]), P(limb([-6, 12, 0], [-6, 23, 0], 0.7, 0.4), METAL, 'metal'), L(G.ball(1.4, 1), teamCol, [-6, 23.6, 0]), P(limb([-9, 7, -5], [-11, 20, -5.4], 0.35, 0.15), METAL, 'metal')], [0, 15.6, 0]);
        const dish = part(':dish', () => [ring(6.2, 0.55, teamCol, [0, 0, 0]), ...around(3, (a) => [P(limb([0, 0, 0], [Math.cos(a) * 6, 0, Math.sin(a) * 6], 0.4), METAL, 'metal')])], [-6, 35.4, 0]); u.spinners.push([dish, 'y', 1.4]);
        u.muzzle = [39, 23, 4.2];
      } else if (type === 'bulwark') { // 큰 방패와 충격봉
        twoLegs(10.5, 4.4, 1.12, deep); u.attack = 'melee';
        part(':torso', () => [...torso(10.5, 1.08, true), ...helmet(26, 0.98)]);
        arms(() => [P(limb([0, 1, -9], [6.4, -3, -7], 2, 1.8), DARK, 'rubber'), P(limb([0, 1, 9], [6, -4, 9.6], 2, 1.8), DARK, 'rubber'), P(limb([6, -4, 9.6], [11, 6, 9.6], 0.9), METAL, 'metal'), P(cbox(4, 5.4, 4), GUN, 'metal', [11.8, 7.6, 9.6], [0, 0, -0.45]), L(cbox(1, 3.6, 4.4), AMBER, [13.6, 8.4, 9.6], [0, 0, -0.45]),
          P(cbox(2.4, 23, 9, { kz: 0.9 }), color, 'paint', [11, -2.4, -2.6]), P(cbox(2.2, 20, 6.4, { kz: 0.84 }), lite, 'paint', [9.8, -2.4, 4.4], [0, -0.42, 0]), P(cbox(2.2, 20, 6.4, { kz: 0.84 }), lite, 'paint', [9.8, -2.4, -9.6], [0, 0.42, 0]), L(cbox(0.8, 13, 1.3), teamCol, [12.4, -3, -2.6]), L(cbox(0.8, 1.2, 6), teamCol, [12.4, 5.4, -2.6]), P(cbox(3, 2.4, 10), METAL, 'metal', [11, 8.8, -2.6])], [0, 20, 0]);
      } else if (type === 'colossus') golem();
      else if (type === 'sentry') { // 이동 포탑: 세 발 받침 위의 쌍열포
        u.gait = 'none';
        part(':stand', () => [...around(3, (a) => [P(limb([0, 9, 0], [Math.cos(a) * 9, 1, Math.sin(a) * 9], 1.4, 1), METAL, 'metal'), P(cbox(4, 1.4, 4), DARK, 'dark', [Math.cos(a) * 9.4, 0.8, Math.sin(a) * 9.4])], PI / 3), P(new T.CylinderGeometry(3.6, 4.4, 3, 12), GUN, 'metal', [0, 10, 0]), ring(4.4, 0.5, teamCol, [0, 11.8, 0])]);
        arms(() => [P(cbox(9, 6.4, 8.4, { kx: 0.78, kz: 0.8 }), color, 'paint', [0, 1, 0]), P(cbox(4, 4.4, 9.6), AMBER, 'paint', [-3.4, 0.6, 0]), ...both((s) => [P(limb([3, 1, s * 2.6], [15, 1, s * 2.6], 1.1, 0.9), GUN, 'metal'), P(cbox(2.4, 2.4, 2.4), DARK, 'dark', [14, 1, s * 2.6])]), L(cbox(0.8, 1.5, 3), teamCol, [4.4, 2.6, 0]), P(limb([-3, 4, 2.4], [-4, 10, 2.6], 0.3, 0.15), METAL, 'metal')], [0, 14, 0]);
        u.muzzle = [16, 15, 2.6];
      } else if (type === 'drone') { // 톱날 보행기
        u.attack = 'melee'; twoLegs(10, 3.8, 0.8, color);
        part(':pod', () => [P(cbox(11, 8, 10, { kx: 0.7, kz: 0.75 }), color, 'paint', [0, 13.6, 0]), P(cbox(8, 3, 8.6), DARK, 'dark', [0, 9.6, 0]), L(cbox(0.8, 1.6, 4.6), AMBER, [5, 14, 0]), P(cbox(3, 5, 6), GUN, 'metal', [-6, 13, 0]), ...both((s) => [P(limb([2, 11, s * 5], [8, 9.6, s * 3.4], 1.1), METAL, 'metal'), L(cbox(3, 0.6, 0.6), teamCol, [0, 16.4, s * 4])])]);
        const saw = part(':saw', () => [P(new T.CylinderGeometry(4.6, 4.6, 0.8, 12), METAL, 'metal', [0, 0, 0], [PI / 2, 0, 0]), ...around(8, (a) => [P(shard(0.9, 3, 4), METAL, 'metal', [Math.cos(a) * 4.8, Math.sin(a) * 4.8, 0], [0, 0, a - PI / 2 + 0.6])]), L(new T.CylinderGeometry(1.4, 1.4, 1, 8), AMBER, [0, 0, 0], [PI / 2, 0, 0])], [11, 10, 0]); u.spinners.push([saw, 'z', -16]);
      } else if (type === 'drone2') { // 떠다니는 기총
        u.float = true;
        part(':hover', () => [P(cbox(13, 4.6, 8, { kx: 0.7, kz: 0.8 }), color, 'paint', [0, 18, 0]), P(cbox(7, 2.4, 5), DARK, 'dark', [1, 15, 0]), P(limb([3, 14.4, 0], [13, 14.4, 0], 1, 0.8), METAL, 'metal'), L(cbox(0.7, 1.4, 3.6), AMBER, [6, 18.4, 0]), ...both((s) => [P(new T.TorusGeometry(4.2, 1, 6, 16), GUN, 'metal', [-1, 18, s * 8.4], [PI / 2, 0, 0]), L(new T.CylinderGeometry(3, 2.2, 0.6, 12), teamCol, [-1, 17.4, s * 8.4])]), P(limb([-5, 20, 0], [-8, 26, 0], 0.3, 0.15), METAL, 'metal')]);
        u.muzzle = [14, 14.4, 0];
      } else { // 소총병
        twoLegs(11, 3.6, 1, deep);
        part(':torso', () => [...torso(11, 1), ...helmet(25.4, 1), P(limb([-7, 21, -3], [-8, 28.6, -3.4], 0.28, 0.15), METAL, 'metal')]);
        arms(() => [...both((s) => [P(limb([0, 1, s * 7.6], [2.4, -3, s * 6.8], 1.6, 1.4), DARK, 'rubber')]), P(limb([2.4, -3, 6.8], [8, -2.4, 4], 1.8, 1.5), color, 'paint'), P(limb([2.4, -3, -6.8], [11.4, -2.2, 2.6], 1.7, 1.4), color, 'paint'),
          P(cbox(9.4, 3, 2.3), GUN, 'metal', [8, -1.6, 3.6]), P(cbox(4, 2.4, 1.7), DARK, 'dark', [2.4, -2, 3.6]), P(cbox(5, 2.2, 2), DARK, 'dark', [13.4, -1.4, 3.6]), P(limb([14, -1.3, 3.6], [20, -1.3, 3.6], 0.75), METAL, 'metal'), P(cbox(2.1, 3.6, 1.5), DARK, 'dark', [8, -4.4, 3.6], [0, 0, 0.2]), P(cbox(3.2, 1.2, 1.2), DARK, 'dark', [7.6, 0.6, 3.6]), L(cbox(3, 0.5, 2.4), teamCol, [9.4, -0.7, 3.6])], [0, 20.4, 0]);
        u.muzzle = [21, 19, 3.6];
      }
    }

    function golem() { // 거상: 고대 석상에 종족 갑옷을 입힌 모습
      u.attack = 'melee'; twoLegs(10.5, 5, 1.35, color);
      part(':golem', () => [P(cbox(10, 13, 11, { kx: 1.15, kz: 1.5 }), STONE, 'stone', [0, 17.4, 0]), P(cbox(4, 8.6, 11.6, { kz: 1.25 }), color, 'paint', [4.4, 19, 0]), P(cbox(4, 9, 11), deep, 'paint', [-5, 19, 0]), P(cbox(8, 4, 10), '#4f463e', 'stone', [0, 10.8, 0]), P(new T.TorusGeometry(3, 0.8, 6, 16), GOLD, 'gold', [6.6, 19, 0], [0, PI / 2, 0]), L(shard(2.2, 5, 6, 0.5), AMBER, [6.6, 19, 0]), P(cbox(6, 5, 6, { kx: 0.8, kz: 0.8 }), STONE, 'stone', [2.4, 26, 0]), L(cbox(0.8, 1.2, 4), AMBER, [5.2, 26.2, 0]), ...both((s) => [P(cbox(8, 6, 6, { kx: 0.8, kz: 0.75 }), color, 'paint', [0, 23, s * 9.6], [s * 0.25, 0, 0]), P(shard(1.6, 9, 5, 0.25), GOLD, 'gold', [-1, 28, s * 9.6], [s * 0.35, 0, 0]), P(shard(1, 6, 4, 0.2), GOLD, 'gold', [1.6, 30.4, s * 2.2], [s * 0.4, 0, 0.3])]), L(cbox(5, 0.8, 0.8), teamCol, [2, 15.4, 0])]);
      arms(() => both((s) => [P(limb([0, 0, s * 9.8], [2.4, -7, s * 10.6], 2.6, 2.2), STONE, 'stone'), P(limb([2.4, -7, s * 10.6], [8, -11, s * 9.6], 2.8, 3.2), color, 'paint'), P(cbox(6.4, 6.4, 6.4), STONE, 'stone', [10, -12, s * 9.4]), L(cbox(1, 2.6, 4), AMBER, [13.2, -12, s * 9.4])]), [0, 21.5, 0]);
    }

    function eyes(x, y, z, r, col) { return both((s) => [L(G.ball(r, 1), col || '#ffe45c', [x, y, s * z], null, [1, 0.7, 1])]); }
    function sporeUnit() {
      const leg = (x, z, y, r) => (row, s) => { const a = [x[row], y, s * z], k = [x[row] + (row - 1) * 2.4, y + 5 * r, s * (z + 6.4 * r)], f = [x[row] + (row - 1) * 5, 0, s * (z + 9.4 * r)]; return [P(limb(a, k, 1.7 * r, 1.3 * r, 7), FLESH, 'flesh'), P(G.ball(1.6 * r, 1), color, 'shell', k), P(limb(k, f, 1.4 * r, 0.25 * r, 7), BONE, 'bone')]; };
      if (hero === 'sirak') { // 독술사 시라크: 두건처럼 펼친 목덜미와 머리 위로 휜 독침 꼬리
        tripod(6, leg([6, -1, -9], 3.6, 9.4, 0.95));
        part(':caster', () => [P(blob(6.6, 0.05, 3), color, 'shell', [-7, 11.6, 0], [0, 0, -0.15], [1.45, 0.8, 0.95]), P(blob(4.4, 0.04, 5), FLESH, 'flesh', [2, 12, 0], null, [1.2, 0.95, 0.9]), P(limb([2, 12, 0], [5.4, 26, 0], 3.2, 2), FLESH, 'flesh'), ...[0, 1, 2, 3].map((i) => P(cbox(2.2, 2.6, 5.6 - i * 0.7, { kz: 0.86 }), color, 'shell', [4.6 + i * 0.8, 14.6 + i * 3, 0], [0, 0, -0.22])),
          P(blob(3.1, 0.04, 8), color, 'shell', [7.6, 28.4, 0], [0, 0, -0.35], [1.5, 0.8, 0.95]), ...eyes(10.6, 29, 1.7, 0.8, '#e2ff6a'), ...both((s) => [P(limb([10, 26.8, s * 1], [13, 24.4, s * 0.6], 0.6, 0.08), BONE, 'bone'), ...[0, 1, 2, 3].map((i) => P(limb([5, 26.6 - i * 2, s * 2], [0.4 - i * 0.6, 35 - i * 4.6, s * (7.6 + i * 1.2)], 1.2, 0.12, 6), i % 2 ? BONE : shade(color, -0.1), 'bone')), P(new T.CylinderGeometry(6, 2.4, 11, 3, 1), shade(color, -0.16), 'shell', [2.6, 27, s * 4.6], [s * 0.5, 0.4 * s, 0.25], [0.18, 1, 0.8])]),
          ...around(6, (a, i) => [L(G.ball(1.5 + (i % 2) * 0.5, 1), i % 2 ? '#c46bff' : '#d6ff3f', [-8 + Math.cos(a) * 7.4, 14 + Math.sin(a * 2) * 1.6, Math.sin(a) * 5.8])]), L(cbox(3, 0.9, 4), teamCol, [4.6, 23, 0]),
          ...[[-15, 13, -20, 20], [-20, 20, -21, 29], [-21, 29, -16.6, 37], [-16.6, 37, -8.6, 41.4]].map((q, i) => P(limb([q[0], q[1], 0], [q[2], q[3], 0], 3 - i * 0.35, 2.7 - i * 0.35), i % 2 ? color : FLESH, i % 2 ? 'shell' : 'flesh')), ...[[-20, 20], [-21, 29], [-16.6, 37]].map((q) => P(G.ball(3, 1), color, 'shell', [q[0], q[1], 0])), P(blob(3.4, 0.04, 2), color, 'shell', [-7, 41.6, 0], null, [1.3, 0.9, 0.9]), L(G.ball(2, 1), '#c46bff', [-7.4, 43.4, 0]), P(limb([-4, 41, 0], [4.4, 36.4, 0], 1.5, 0.12), BONE, 'bone')]);
        arms(() => both((s) => [P(limb([0, 0, s * 2.6], [4, -4, s * 6.6], 1.2, 1), FLESH, 'flesh'), P(limb([4, -4, s * 6.6], [11, 0.6, s * 4.6], 1.1, 0.8), color, 'shell'), ...[-1, 0, 1].map((i) => P(limb([11, 0.6, s * 4.6], [14.4, 1.6 + i, s * 4.6 + i * 1.5], 0.5, 0.08), BONE, 'bone')), L(G.ball(1.4, 1), '#c46bff', [13, 2.4, s * 4.6])]), [5, 21, 0]);
        u.muzzle = [5, 36, 0];
      } else if (hero === 'morna') { // 숲지기 모르나: 나무껍질 갑옷에 커다란 가지뿔, 등에 꽃이 핀 네발 수호자
        u.attack = 'melee'; const leaf = '#5f8f34', moss = '#7da23e', petal = '#ffd86a';
        tripod(4, (row, s) => { const x = row ? -13 : 5, y = 13; return [P(limb([x, y, s * 5], [x + (row ? -2.4 : 1.8), 6.6, s * 8.4], 3.4, 2.5), color, 'shell'), P(limb([x + (row ? -2.4 : 1.8), 6.6, s * 8.4], [x + (row ? 0.6 : 2.6), 0.8, s * 8.8], 2.5, 2), FLESH, 'flesh'), ...[-1, 0, 1].map((i) => P(limb([x + (row ? 0.6 : 2.6), 1.2, s * 8.8 + i], [x + (row ? 3.4 : 6), 0.3, s * 8.8 + i * 2.6], 1.1, 0.2), BONE, 'bone')), P(blob(2.6, 0.08, row + 2, 1), moss, 'flesh', [x + (row ? -2 : 1.6), 8.6, s * 8.8], null, [1, 0.7, 1])]; });
        part(':keeper', () => [P(blob(8.6, 0.07, 2), FLESH, 'flesh', [-5, 14.6, 0], null, [1.55, 0.86, 0.96]), ...[0, 1, 2, 3].map((i) => P(blob(7.6 - i * 0.7, 0.06, i + 4), i % 2 ? shade(color, -0.1) : color, 'shell', [2 - i * 5.4, 17.6 + (i === 1 ? 1.4 : 0), 0], [0, 0, 0.1 * i], [0.72, 0.84, 1.08])), P(blob(6.4, 0.12, 7), moss, 'flesh', [-6, 22, 0], null, [1.7, 0.5, 1.1]),
          P(limb([4, 15, 0], [9.4, 28, 0], 5.4, 3.8), FLESH, 'flesh'), ...[0, 1, 2].map((i) => P(cbox(3.4, 5.4, 9.4 - i * 1.4, { kz: 0.8 }), i % 2 ? shade(color, 0.05) : color, 'shell', [9.4 + i * 1.5, 16.6 + i * 4.6, 0], [0, 0, -0.34])), ...both((s) => [P(blob(4.4, 0.1, 3 + s), color, 'shell', [7, 26, s * 6.4], null, [1.1, 0.86, 1]), P(blob(3.2, 0.1, 5 + s, 1), moss, 'flesh', [6.4, 29, s * 6.8], null, [1.2, 0.6, 1.1])]),
          P(blob(3.6, 0.05, 8), color, 'shell', [13, 31.4, 0], [0, 0, -0.25], [1.35, 0.95, 0.9]), P(limb([15, 30.4, 0], [19, 28.6, 0], 2, 1.2), BONE, 'bone'), ...eyes(15.8, 32.6, 1.9, 0.85, '#8dffb0'), ...both((s) => [
            // 가지뿔: 굵은 줄기에서 셋으로 갈라지고 끝마다 잎이 달린다
            ...[[[11.6, 33.6, 1.4], [8, 42, 7.4], 1.5, 1.1], [[8, 42, 7.4], [9.6, 51, 14], 1.1, 0.7], [[9.6, 51, 14], [6, 58, 17], 0.7, 0.15], [[8, 42, 7.4], [1, 48.6, 10], 0.9, 0.2], [[9.6, 51, 14], [15, 56, 17], 0.6, 0.12], [[8.8, 46.6, 10.6], [15.6, 47, 13], 0.7, 0.12]].map(([a, b, r0, r1]) => P(limb([a[0], a[1], a[2] * s], [b[0], b[1], b[2] * s], r0, r1, 6), BONE, 'bone')),
            ...[[6, 57, 16.6, 2.2], [1.4, 48.4, 10, 2.2], [14.6, 55.6, 16.8, 1.9], [9.6, 51.6, 14, 1.7]].map(([x, y, z, r], i) => P(blob(r * 1.5, 0.2, i, 1), i % 2 ? leaf : moss, 'flesh', [x, y, z * s], null, [1.15, 0.8, 1.15])), P(limb([12, 31, s * 3], [8, 32.6, s * 7], 1, 0.15), color, 'shell')]),
          ...[[-3, 25.4, 4], [-9.4, 25, -3.6], [-14, 21.8, 3]].flatMap(([x, y, z], i) => [L(G.ball(1.5, 1), petal, [x, y + 1.3, z]), ...around(5, (a) => [P(G.ball(1.5, 0), i % 2 ? '#e0a0d8' : '#f6e9c8', 'flesh', [x + Math.cos(a) * 2, y + 0.7, z + Math.sin(a) * 2], null, [1, 0.5, 1])])]), ...[0, 1, 2].map((i) => P(limb([-16 - i * 4, 15 + i * 1.6, 0], [-20.4 - i * 4, 17 + i * 2.8, 0], 2.6 - i * 0.7, 1.9 - i * 0.7), FLESH, 'flesh')), P(blob(2.6, 0.16, 3, 1), leaf, 'flesh', [-28.6, 23, 0], null, [1.4, 0.7, 1]), L(cbox(4, 1, 1), teamCol, [-3, 21.4, 7.2]), L(cbox(4, 1, 1), teamCol, [-3, 21.4, -7.2])]);
        arms(() => both((s) => [P(limb([0, 0, s * 2], [6, -6, s * 5.6], 2.3, 2), FLESH, 'flesh'), P(limb([6, -6, s * 5.6], [13.4, -12, s * 4.6], 2.4, 3.4), color, 'shell'), P(blob(4, 0.12, 4 + s), shade(color, -0.1), 'shell', [15, -13, s * 4.6]), ...[-1, 0, 1].map((i) => P(limb([15.6, -13, s * 4.6 + i * 1.4], [21.6, -17 + Math.abs(i) * 1.4, s * 4.6 + i * 3], 1.3, 0.12, 5), BONE, 'bone')), P(blob(2.4, 0.16, 6, 1), moss, 'flesh', [10, -7, s * 6.4], null, [1.2, 0.6, 1])]), [7.4, 27, 0]);
        u.muzzle = [22, 16, 0];
      } else if (hero) { // 군락모 베스카: 상체를 세운 어미 개체
        u.attack = 'melee'; tripod(6, leg([8, 0, -9], 4.6, 9, 1.15));
        part(':queen', () => [P(blob(9, 0.06, 2), color, 'shell', [-11, 13, 0], [0, 0, -0.2], [1.5, 0.95, 1.1]), P(blob(5.6, 0.04, 5), FLESH, 'flesh', [0, 12, 0], null, [1.4, 0.9, 1]), P(blob(4.6, 0.05, 7), color, 'shell', [5, 19, 0], [0, 0, -0.3], [0.95, 1.7, 1.05]), P(limb([4, 13, 0], [6.6, 26, 0], 3.4, 2.4), FLESH, 'flesh'),
          P(blob(3.6, 0.04, 9), color, 'shell', [8.6, 29.4, 0], [0, 0, -0.3], [1.35, 0.9, 1]), ...eyes(11.8, 30, 1.9, 0.9, '#ffe45c'), ...both((s) => [P(limb([11, 27.6, s * 1.4], [14.4, 25.6, s * 0.6], 0.8, 0.1), BONE, 'bone')]),
          ...[-2, -1, 0, 1, 2].map((i) => P(limb([6.6, 31, i * 1.3], [0.4 - Math.abs(i), 39 - Math.abs(i) * 2.4, i * 4.4], 1.3, 0.15), i % 2 ? BONE : shade(color, -0.1), 'bone')), ...[0, 1, 2, 3].map((i) => P(limb([-4 - i * 4.6, 20.6 - i * 0.6, 0], [-8 - i * 5, 28 - i * 1.6, 0], 1.5, 0.15), BONE, 'bone')),
          ...around(5, (a) => [L(G.ball(1.9, 1), '#d6ff3f', [-12 + Math.cos(a) * 7, 13.4 + Math.sin(a * 2) * 2, Math.sin(a) * 8.6])]), ...[0, 1, 2, 3].map((i) => P(limb([-22 - i * 3.6, 13 + i * 1.4, 0], [-25.8 - i * 3.6, 14.6 + i * 2.2, 0], 2.8 - i * 0.6, 2.2 - i * 0.6), FLESH, 'flesh')), P(limb([-36, 22, 0], [-39, 30, 0], 1.2, 0.1), BONE, 'bone'), L(cbox(3, 0.9, 5), teamCol, [5, 24, 0])]);
        arms(() => both((s) => [P(limb([0, 0, s * 3.4], [2, 6.4, s * 9], 1.7, 1.4), FLESH, 'flesh'), P(G.ball(1.9, 1), color, 'shell', [2, 6.4, s * 9]), P(limb([2, 6.4, s * 9], [13, 3, s * 8], 1.6, 1.3), color, 'shell'), P(limb([13, 3, s * 8], [20, -10, s * 5.4], 1.9, 0.1, 5), BONE, 'bone'), P(limb([9, 4, s * 8.2], [11, 9, s * 9.4], 0.9, 0.1), BONE, 'bone')]), [6, 22.4, 0]);
        u.muzzle = [22, 16, 0];
      } else if (type === 'colossus') golem();
      else if (type === 'thornwall') { // 가시벽: 땅을 뚫고 올라온 덩굴 기둥
        u.gait = 'none';
        part(':wall', () => [P(blob(8, 0.12, 3), FLESH, 'flesh', [0, 2, 0], null, [1, 0.6, 1.5]), ...[[-1, -7, 0.2, 25], [2, -2.4, -0.1, 33], [-1.4, 3, 0.1, 29], [1, 8, -0.2, 23]].flatMap(([x, z, lean, h], i) => [P(limb([x, 0, z], [x + lean * 14, h * 0.6, z + lean * 10], 4, 3), i % 2 ? color : shade(color, -0.1), 'shell'), P(limb([x + lean * 14, h * 0.6, z + lean * 10], [x + lean * 4, h, z + lean * 16], 3, 0.3), i % 2 ? shade(color, -0.1) : color, 'shell'), ...[0.25, 0.5, 0.75].map((k, q) => P(limb([x + lean * 12 * k, h * k, z + lean * 9 * k], [x + 9 - q, h * k + 5, z + (q % 2 ? 4 : -4)], 1.5, 0.1, 5), BONE, 'bone')), P(limb([x, h * 0.4, z], [x - 7, h * 0.4 + 5, z + 2], 1.3, 0.1, 5), BONE, 'bone')]), ...[[4, 9, -5], [4.4, 13, 2], [3, 6, 8]].map(([x, y, z]) => L(G.ball(1.5, 1), '#d6ff3f', [x, y, z])), ring(11, 0.6, teamCol, [0, 0.8, 0], null, [0.8, 1.3, 1])]);
      } else if (type === 'drone2') { // 떠다니는 포자 주머니
        u.float = true;
        part(':sac', () => [P(blob(6.6, 0.06, 4), color, 'shell', [0, 19, 0], null, [1.1, 0.8, 1.1]), P(blob(4.8, 0.05, 1), FLESH, 'flesh', [0, 15.4, 0], null, [1, 0.8, 1]), L(G.ball(2.6, 1), '#d6ff3f', [5.4, 17.4, 0]), ...around(5, (a) => [P(limb([Math.cos(a) * 3, 13.4, Math.sin(a) * 3], [Math.cos(a) * 5 - 2, 5, Math.sin(a) * 5], 0.9, 0.15), FLESH, 'flesh')]), ...[0, 1, 2].map((i) => P(limb([-2 + i * 2.4, 23, 0], [-4 + i * 2.4, 27.4, 0], 0.9, 0.1), BONE, 'bone')), L(G.ball(1.2, 0), teamCol, [-6, 20, 0])]);
        u.muzzle = [8, 17.4, 0];
      } else if (type === 'spitter') { // 산성벌레: 배를 치켜든 포격 개체
        tripod(6, leg([6, 0, -6], 4, 8.4, 0.95));
        part(':bug', () => [P(blob(6.4, 0.05, 1), color, 'shell', [1, 11.6, 0], null, [1.3, 0.85, 1]), P(blob(4, 0.04, 6), color, 'shell', [9.4, 12, 0]), ...eyes(12.4, 13.6, 2, 0.9), ...both((s) => [P(limb([12, 10.6, s * 2], [16, 8.4, s * 1], 0.9, 0.1), BONE, 'bone')]), ...[0, 1, 2].map((i) => P(limb([4 - i * 4, 16.4, 0], [1 - i * 4.4, 21, 0], 1.1, 0.1), BONE, 'bone')), L(G.ball(1.3, 0), teamCol, [6, 16.6, 0])]);
        arms(() => [P(limb([0, -2, 0], [-2, 6, 0], 3.4, 4), FLESH, 'flesh'), P(blob(6.4, 0.07, 3), color, 'shell', [-1.4, 9, 0], null, [1.05, 0.9, 1]), L(G.ball(4.4, 1), '#c8f531', [-3.6, 11.4, 0]), P(limb([3, 9.6, 0], [10.4, 11.4, 0], 2.6, 1.5), FLESH, 'flesh'), L(new T.CylinderGeometry(1.2, 1.2, 0.8, 8), '#e2ff6a', [10.8, 11.5, 0], [0, 0, -PI / 2])], [-5.4, 13, 0]);
        u.muzzle = [6, 24.5, 0];
      } else if (type === 'broodmother') { // 둥지 어미: 알주머니를 진 여덟 다리 거수
        tripod(8, (row, s) => { const x = 12 - row * 7.4, out = [15, 19, 19, 16][row], fwd = [6, 2, -2, -6][row]; return [P(limb([x, 13, s * 5], [x + fwd * 0.5, 21, s * (out * 0.62)], 2.1, 1.6), color, 'shell'), P(limb([x + fwd * 0.5, 21, s * (out * 0.62)], [x + fwd, 8, s * out], 1.7, 1.1), FLESH, 'flesh'), P(limb([x + fwd, 8, s * out], [x + fwd * 1.2, 0, s * (out + 1.4)], 1.2, 0.15), BONE, 'bone'), P(G.ball(1.9, 1), FLESH, 'flesh', [x + fwd * 0.5, 21, s * (out * 0.62)])]; });
        part(':queen', () => [P(blob(9, 0.05, 2), FLESH, 'flesh', [4, 13, 0], null, [1.5, 0.8, 0.95]), ...[0, 1, 2].map((i) => P(blob(8.4 - i * 0.8, 0.04, i + 3), i % 2 ? shade(color, -0.07) : color, 'shell', [11 - i * 6, 16.4, 0], [0, 0, 0.14], [0.66, 0.78, 1.14])),
          P(blob(13, 0.05, 6), shade(color, -0.12), 'flesh', [-15, 19, 0], [0, 0, -0.32], [1.2, 0.96, 1.02]), ...[[-7.4, 11.4], [-13.6, 13.3], [-20.4, 12.4]].map(([x, q], i) => P(new T.TorusGeometry(q, 1.5, 6, 22), i % 2 ? FLESH : shade(color, -0.24), 'shell', [x, 16.6 - x * 0.16, 0], [0, PI / 2, -0.32], [1.05, 0.98, 1])), ...[[-9, 27, 5], [-15, 31, -4], [-19, 26, 8], [-22, 27, -7], [-13, 25, -10], [-25, 21, 3], [-16, 24, 11]].map(([x, y, z], i) => L(blob(3 - (i % 3) * 0.5, 0.05, i, 1), i % 2 ? '#ffd24a' : '#d8f56a', [x, y, z])), ...[0, 1, 2, 3].map((i) => P(limb([9 - i * 5.4, 22 + i * 0.4, 0], [5 - i * 6, 31 + i * 1.2, 0], 1.7, 0.15), BONE, 'bone')), ...both((s) => [P(limb([-20, 14, s * 6], [-31, 20, s * 11], 1.8, 0.15), BONE, 'bone'), L(cbox(6, 1, 1), teamCol, [6, 21.6, s * 6]), L(cbox(5, 1, 1), teamCol, [-1, 21.4, s * 6.4])])]);
        arms(() => [P(limb([-4, -3, 0], [2, 3, 0], 4, 3.4), FLESH, 'flesh'), P(blob(5.8, 0.05, 9), color, 'shell', [4, 5, 0], null, [1.2, 0.86, 1.05]), ...[-2, -1, 0, 1, 2].map((i) => P(limb([1, 8, i * 2.4], [-6 - Math.abs(i) * -1, 19 - Math.abs(i) * 3, i * 5.2], 1.2, 0.12), BONE, 'bone')), ...both((s) => [P(limb([7, 1.6, s * 3], [14, -1.4, s * 5.2], 1.7, 1.1), BONE, 'bone'), P(limb([14, -1.4, s * 5.2], [18, 1.4, s * 1.8], 1.2, 0.1), BONE, 'bone'), L(G.ball(1.2, 1), '#ffe45c', [9.4, 6, s * 3]), L(G.ball(0.8, 1), '#ffe45c', [8.4, 8, s * 1.8])])], [17, 19, 0]);
        u.muzzle = [32, 22, 0]; u.heavy = true;
      } else if (type === 'ram') { // 파성갑충
        u.attack = 'melee'; tripod(6, leg([8, 0, -8], 6.4, 8.4, 1.1));
        part(':beetle', () => [P(blob(8.4, 0.04, 2), FLESH, 'flesh', [0, 10.4, 0], null, [1.45, 0.7, 1]), ...[0, 1, 2].map((i) => P(blob(9.2 - i * 0.9, 0.03, i), i % 2 ? shade(color, -0.07) : color, 'shell', [4.4 - i * 6.6, 13.4 - i * 0.6, 0], [0, 0, 0.12 * i], [0.72, 0.82, 1.12])), ...[0, 1, 2].map((i) => P(limb([4 - i * 6.6, 20, 0], [0.6 - i * 6.6, 25 - i, 0], 1.6, 0.15), BONE, 'bone')), ...both((s) => [P(limb([4, 16, s * 7], [1, 21, s * 10.6], 1.3, 0.1), BONE, 'bone'), P(limb([-3, 15, s * 7.4], [-6.4, 19.6, s * 11], 1.2, 0.1), BONE, 'bone'), L(cbox(4, 0.9, 0.9), teamCol, [-2, 18.6, s * 5])])]);
        arms(() => [P(blob(5.2, 0.05, 8), color, 'shell', [1, 0, 0], null, [1.1, 0.95, 1.1]), P(limb([3, 1, 0], [18, 8.4, 0], 3.2, 0.3, 7), BONE, 'bone'), ...both((s) => [P(limb([4, -1.6, s * 3], [12, -1.4, s * 5.4], 1.8, 1.1), BONE, 'bone'), P(limb([12, -1.4, s * 5.4], [16, 0.4, s * 2], 1.2, 0.1), BONE, 'bone'), L(G.ball(1.1, 1), '#ffe45c', [5, 2.6, s * 3])])], [11, 11, 0]);
      } else if (type === 'drone') { // 애벌레 병사
        u.attack = 'melee'; tripod(6, (row, s) => { const x = 5 - row * 5; return [P(limb([x, 5, s * 3.4], [x + 0.6, 0.2, s * 6.4], 1.3, 0.3), FLESH, 'flesh')]; });
        part(':grub', () => [...[0, 1, 2, 3].map((i) => P(blob(5.4 - Math.abs(i - 1) * 0.8, 0.04, i), i % 2 ? shade(color, -0.08) : color, 'shell', [4 - i * 4.4, 7 + (i === 1 ? 1 : 0), 0], null, [0.8, 1, 1.05])), ...[0, 1, 2].map((i) => L(G.ball(0.9, 0), teamCol, [2 - i * 4.4, 12.6 - i * 0.7, 0]))]);
        arms(() => [P(blob(4, 0.04, 9), FLESH, 'flesh', [1, 0, 0]), ...both((s) => [P(limb([2.4, -0.6, s * 2.6], [7.4, -1, s * 3], 1.2, 0.8), BONE, 'bone'), P(limb([7.4, -1, s * 3], [9.6, -0.6, s * 0.6], 0.9, 0.1), BONE, 'bone')]), ...eyes(4, 1.6, 1.8, 0.8)], [7.6, 7.4, 0]);
      } else { // 송곳니 무리
        u.attack = 'melee';
        tripod(4, (row, s) => { const x = row ? -7 : 6; return [P(limb([x, 9, s * 3], [x + (row ? -2.6 : 1), 5, s * 4.8], 1.9, 1.2), color, 'shell'), P(limb([x + (row ? -2.6 : 1), 5, s * 4.8], [x + (row ? 0.4 : 2), 0.6, s * 4.8], 1.1, 0.7), FLESH, 'flesh'), P(limb([x + (row ? 0 : 1.6), 0.9, s * 4.8], [x + (row ? 3.4 : 5), 0.2, s * 4.8], 1, 0.1), BONE, 'bone')]; });
        part(':beast', () => [P(blob(5, 0.05, 2), color, 'shell', [4.4, 10.6, 0], null, [1.25, 0.95, 1]), P(blob(4.2, 0.05, 4), FLESH, 'flesh', [-3, 10, 0], null, [1.4, 0.85, 0.9]), P(blob(3.6, 0.04, 6), color, 'shell', [-8.6, 10.2, 0], null, [1.1, 0.95, 1]), ...[0, 1, 2, 3, 4].map((i) => P(limb([6 - i * 3.6, 14 - i * 0.5, 0], [2.6 - i * 3.8, 19 - i * 0.7, 0], 1, 0.1, 6), BONE, 'bone')), ...[0, 1, 2].map((i) => P(limb([-11 - i * 3.4, 10.4 + i, 0], [-14.6 - i * 3.4, 11.6 + i * 1.5, 0], 1.8 - i * 0.5, 1.3 - i * 0.5), FLESH, 'flesh')), L(cbox(5, 0.8, 0.8), teamCol, [-3, 13.8, 2.6]), L(cbox(5, 0.8, 0.8), teamCol, [-3, 13.8, -2.6])]);
        arms(() => [P(blob(3.7, 0.04, 9), color, 'shell', [2, 1.4, 0], null, [1.3, 0.8, 0.95]), P(cbox(6.4, 1.7, 4.2, { kx: 0.8 }), FLESH, 'flesh', [4, -1.8, 0], [0, 0, -0.34]), ...both((s) => [P(limb([5.6, 0.6, s * 1.6], [8.2, -3, s * 1.4], 0.75, 0.08, 5), BONE, 'bone'), P(limb([3.4, 0.2, s * 2], [4.6, -2.6, s * 1.9], 0.6, 0.08, 5), BONE, 'bone'), P(limb([0, 3.4, s * 2], [-4, 7.4, s * 3.4], 1, 0.1), BONE, 'bone')]), ...eyes(5.2, 2.6, 1.9, 0.8)], [9.6, 12.4, 0]);
      }
    }

    function crystalUnit() {
      u.float = true; u.gait = 'float';
      const base = () => [ring(7.6, 0.55, teamCol, [0, 3.4, 0]), L(shard(1.6, 7, 6, 0.75), teamCol, [0, 7, 0])];
      const pale = shade(color, 0.2, -0.1);
      if (hero === 'irion') { // 검무관 이리온: 가면, 쌍검, 등 뒤에 펼친 칼날 날개
        u.attack = 'melee';
        part(':dancer', () => [...around(5, (a, i) => [P(shard(1.9, 13 + (i % 2) * 3, 4, 0.76), i % 2 ? pale : color, 'gem', [Math.cos(a) * 3.6 - 0.6, 9, Math.sin(a) * 3.6], [Math.sin(a) * -0.3, 0, Math.cos(a) * 0.3 + 0.12])]), P(shard(3.6, 14, 6, 0.72), color, 'gem', [0, 19.6, 0]), P(cbox(3.2, 5.4, 6.4, { kz: 1.2 }), GOLD, 'gold', [0.6, 22.4, 0]), L(shard(1.3, 5, 5, 0.5), '#ffffff', [3, 22, 0]), P(new T.TorusGeometry(3.6, 0.6, 6, 18), GOLD, 'gold', [0, 15.4, 0], [PI / 2, 0, 0]),
          ...both((s) => [P(shard(2, 8, 4, 0.4), color, 'gem', [-0.4, 26, s * 5.8], [s * 1, 0, 0])]), P(shard(2.2, 7, 6, 0.5), pale, 'gem', [0.6, 29.6, 0]), P(cbox(1, 5, 3.6, { kz: 0.6 }), '#f6f0ff', 'gold', [2.7, 29.4, 0], [0, 0, 0.08]), L(cbox(0.5, 0.6, 2.8), teamCol, [3.3, 30, 0]), ...both((s) => [P(shard(0.8, 9, 4, 0.2), GOLD, 'gold', [-1.6, 34, s * 1.6], [s * 0.35, 0, 0.55])]), ring(6, 0.5, teamCol, [0, 2.4, 0])]);
        part(':wings', () => both((s) => [0, 1, 2, 3].map((i) => P(shard(1.5, 21 - i * 2.6, 4, 0.3), i % 2 ? pale : color, 'gem', [-6 - i * 1.4, 27 - i * 3.6, s * (6.6 + i * 1.6)], [s * (0.55 + i * 0.36), 0, 0.42]))).concat(both((s) => [L(shard(0.7, 4, 4, 0.5), teamCol, [-5, 24, s * 4])])));
        arms(() => both((s) => [P(limb([0, 0, s * 5], [4.4, -5, s * 8], 1.1, 0.9), color, 'gem'), P(limb([4.4, -5, s * 8], [10, -4, s * 6.6], 1, 0.8), pale, 'gem'), P(cbox(1.4, 1.4, 4.6), GOLD, 'gold', [11, -3.8, s * 6.6]), P(shard(1.7, 25, 4, 0.18), '#f3eaff', 'gem', [22.6, 1.8, s * 7.4], [0, s * -0.08, -PI / 2 + 0.42], [1, 1, 0.42]), L(shard(0.5, 19, 4, 0.2), teamCol, [21.6, 2.2, s * 7.4], [0, s * -0.08, -PI / 2 + 0.42])]), [0, 24.6, 0]);
        u.muzzle = [20, 22, 0];
      } else if (hero === 'orbel' || type === 'mirage') { // 천문관 오르벨: 겹겹이 도는 천구 고리, 별 지도 두루마리, 망원경 지팡이
        part(':sage', () => [...around(6, (a, i) => [P(shard(3, 19 + (i % 2) * 2, 5, 0.8), i % 2 ? deep : color, 'gem', [Math.cos(a) * 4.4, 10, Math.sin(a) * 4.4], [Math.sin(a) * -0.16, 0, Math.cos(a) * 0.16])]), P(new T.ConeGeometry(8.6, 14, 6, 1, true), shade(color, -0.2), 'gem', [-0.6, 11, 0]), P(new T.TorusGeometry(8.2, 0.6, 6, 6), GOLD, 'gold', [-0.6, 4.4, 0], [PI / 2, 0, 0]), P(shard(4.2, 13, 7, 0.66), color, 'gem', [0, 20.6, 0]), P(cbox(2, 9, 3.4, { kz: 0.6 }), GOLD, 'gold', [3.4, 19.4, 0], [0, 0, 0.1]), L(shard(1.2, 4.4, 6, 0.5), '#ffffff', [4.8, 22, 0]),
          ...both((s) => [P(cbox(6.4, 1.6, 7, { kz: 0.8 }), GOLD, 'gold', [-0.6, 26, s * 5.6], [s * 0.34, 0, 0]), P(shard(2.6, 11, 5, 0.4), color, 'gem', [-1, 23, s * 8.2], [s * 0.9, 0, 0])]),
          P(shard(2.6, 7.6, 6, 0.55), pale, 'gem', [0.4, 31, 0]), L(cbox(0.5, 0.9, 2.6), teamCol, [2.9, 31.2, 0]), P(new T.ConeGeometry(4.4, 11, 7), shade(color, -0.16), 'gem', [-1, 38.4, 0], [0, 0, 0.22]), P(new T.TorusGeometry(4.4, 0.7, 6, 16), GOLD, 'gold', [0.1, 33.6, 0], [PI / 2, 0.22, 0]), L(G.ball(1.2, 1), '#fff3cf', [-2.4, 44.4, 0]), ring(7.2, 0.5, teamCol, [0, 2.4, 0])]);
        // 등 뒤의 천구: 서로 다른 축으로 도는 고리 셋과 가운데 별
        part(':star', () => [L(G.ball(3, 2), '#fff3cf', [-13, 34, 0]), P(limb([-3, 24, 0], [-13, 28, 0], 0.7, 0.5), GOLD, 'gold')]);
        const orbA = part(':orbA', () => [P(new T.TorusGeometry(15, 0.7, 6, 44), GOLD, 'gold', [0, 0, 0]), ...around(12, (a) => [P(cbox(1.8, 0.5, 0.9), GOLD, 'gold', [Math.cos(a) * 15.6, Math.sin(a) * 15.6, 0], [0, 0, a])]), P(shard(1.6, 5, 5, 0.5), color, 'gem', [15, 0, 0])], [-13, 34, 0]); orbA.rotation.y = PI / 2; u.spinners.push([orbA, 'z', 0.5]);
        const orbB = part(':orbB', () => [P(new T.TorusGeometry(11.6, 0.55, 6, 38), GOLD, 'gold', [0, 0, 0], [PI / 2 - 0.5, 0, 0]), L(G.ball(1.7, 1), teamCol, [11.6, 0, 0]), P(G.ball(1.3, 1), pale, 'gem', [-11.6, 0, 0])], [-13, 34, 0]); u.spinners.push([orbB, 'y', 1.5]);
        const orbC = part(':orbC', () => [P(new T.TorusGeometry(8, 0.45, 6, 32), GOLD, 'gold', [0, 0, 0], [PI / 2 + 0.7, 0, 0]), L(G.ball(1.1, 1), '#ffffff', [8, 0, 0])], [-13, 34, 0]); u.spinners.push([orbC, 'y', -2.3]);
        arms(() => [P(limb([0, 0, 5], [6, -4, 8], 1.2, 0.9), color, 'gem'), P(limb([5, -17, 8], [8, 9, 8], 0.65), GOLD, 'gold'), P(limb([3, 9.6, 8], [14, 13.6, 8], 1.7, 2.4, 10), GOLD, 'gold'), P(limb([13.6, 13.4, 8], [18.6, 15.2, 8], 2.8, 3.2, 10), shade(color, -0.1), 'gem'), L(limb([18.6, 15.2, 8], [19.2, 15.4, 8], 2.5, 2.5, 10), teamCol), P(limb([0, 0, -5], [6, -2, -8.6], 1.2, 0.8), color, 'gem'), P(cbox(0.6, 8, 9), '#efe6d0', 'rubber', [9.6, 0.4, -9.4], [0, 0.4, -0.3]), ...both((s) => [P(limb([10.6, 0.4 + s * 4.2, -13.6], [8.6, 0.4 + s * 4.2, -5], 0.9), GOLD, 'gold')]), L(G.ball(0.6, 0), '#ffffff', [10.2, 1.4, -10]), L(G.ball(0.5, 0), teamCol, [10.2, -1, -8]), L(G.ball(0.5, 0), '#ffffff', [10, 2.6, -8.2])], [0, 24, 0]);
        u.muzzle = [20, 39, 8]; u.attack = 'beam';
      } else if (hero) { // 섭정 네리스: 수정 옷자락과 후광
        part(':avatar', () => [...around(7, (a, i) => [P(shard(2.7, 17 + (i % 2) * 3, 5, 0.72), i % 2 ? color : deep, 'gem', [Math.cos(a) * 5.4, 9.6, Math.sin(a) * 5.4], [Math.sin(a) * -0.2, 0, Math.cos(a) * 0.2])]), P(shard(4.8, 15, 7, 0.7), color, 'gem', [0, 20.4, 0]), L(shard(1.9, 6, 6, 0.5), '#ffffff', [3.4, 21.4, 0]), P(new T.TorusGeometry(5, 0.7, 6, 20), GOLD, 'gold', [0, 16, 0], [PI / 2, 0, 0]),
          ...both((s) => [P(shard(3.2, 15, 5, 0.3), color, 'gem', [-1, 28, s * 7.4], [s * 0.7, 0, 0]), P(shard(1.6, 8, 5, 0.3), pale, 'gem', [-1, 25, s * 10.6], [s * 1.2, 0, 0]), P(cbox(3, 1.2, 4.6), GOLD, 'gold', [0, 25, s * 5.4], [s * 0.4, 0, 0])]), P(shard(2.7, 8.4, 6, 0.55), pale, 'gem', [0.6, 31.4, 0]), L(cbox(0.5, 0.9, 2.4), teamCol, [3, 31.8, 0]), ...[-1, 0, 1].map((i) => P(shard(0.9, 7 - Math.abs(i) * 2, 4, 0.2), GOLD, 'gold', [-0.6, 37.4 - Math.abs(i), i * 2.2], [i * 0.4, 0, 0.2])), ring(6.6, 0.45, '#fff3cf', [-3.4, 32, 0], [0, PI / 2 + 0.25, 0]), ring(8.6, 0.6, teamCol, [0, 2.4, 0])]);
        const orbit = part(':orbit', () => around(4, (a) => [P(shard(1.7, 13, 4, 0.7), pale, 'gem', [Math.cos(a) * 15, 0, Math.sin(a) * 15], [Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25]), L(shard(0.8, 4, 4, 0.5), teamCol, [Math.cos(a) * 15, 8, Math.sin(a) * 15])]), [0, 18, 0]); u.spinners.push([orbit, 'y', 1.3]);
        arms(() => [P(limb([0, 0, 5], [7, -2.6, 7], 1.2, 0.9), color, 'gem'), P(limb([6.6, -15, 7], [8, 12, 7], 0.6), GOLD, 'gold'), P(shard(2.4, 11, 5, 0.35), '#f3e6ff', 'gem', [8.3, 17, 7]), L(G.ball(1.5, 1), teamCol, [8.1, 11.4, 7]), P(limb([0, 0, -5], [6, -1.4, -6.6], 1.2, 0.8), color, 'gem'), L(G.ball(1.9, 1), '#ffffff', [8.6, 0, -6.8])], [0, 24, 0]);
        u.muzzle = [12, 38, 7]; u.attack = 'beam';
      } else if (type === 'colossus') { u.float = false; u.gait = 'walk'; golem(); }
      else if (type === 'orb') { // 광선구
        u.attack = 'beam';
        part(':orb', () => [...base(), P(shard(6.6, 13, 8, 0.5), color, 'gem', [0, 20, 0]), L(G.ball(3.4, 2), '#ffffff', [5, 20, 0]), ...around(4, (a) => [P(shard(1.8, 9, 5, 0.4), pale, 'gem', [Math.cos(a) * 8, 20 + Math.sin(a) * 8, 0], [0, 0, a - PI / 2])], PI / 4)]);
        const halo = part(':halo', () => [P(new T.TorusGeometry(11.6, 0.8, 6, 36), GOLD, 'gold'), ...around(3, (a) => [L(shard(1.3, 4, 4, 0.5), teamCol, [Math.cos(a) * 11.6, Math.sin(a) * 11.6, 0], [0, 0, a - PI / 2])])], [0, 20, 0]); u.spinners.push([halo, 'y', 1.6]);
        u.muzzle = [9, 20, 0];
      } else if (type === 'avatar') { // 성광 화신: 떠 있는 빛의 거인, 둘레를 도는 여섯 칼날
        u.attack = 'beam'; u.heavy = true;
        part(':being', () => [ring(11, 0.7, teamCol, [0, 2.6, 0]), ring(7, 0.4, teamCol, [0, 5, 0]), ...around(8, (a, i) => [P(shard(2.6, 20 + (i % 2) * 4, 5, 0.76), i % 2 ? color : deep, 'gem', [Math.cos(a) * 5.4, 13, Math.sin(a) * 5.4], [Math.sin(a) * -0.24, 0, Math.cos(a) * 0.24])]), P(shard(7, 24, 8, 0.66), color, 'gem', [0, 30, 0]), P(new T.TorusGeometry(6.4, 1, 6, 24), GOLD, 'gold', [0, 22, 0], [PI / 2, 0, 0]), L(G.ball(3.2, 2), '#ffffff', [4.6, 32, 0]), P(new T.TorusGeometry(4, 0.8, 6, 20), GOLD, 'gold', [4.8, 32, 0], [0, PI / 2, 0]),
          ...both((s) => [P(shard(4.2, 21, 5, 0.3), color, 'gem', [-1, 42, s * 11], [s * 0.72, 0, 0]), P(shard(2.4, 13, 5, 0.3), pale, 'gem', [-1, 36, s * 15.4], [s * 1.25, 0, 0]), P(cbox(5, 1.8, 7), GOLD, 'gold', [0, 38, s * 8], [s * 0.42, 0, 0]), L(shard(1, 6, 4, 0.5), teamCol, [2.6, 39, s * 9.6], [s * 0.6, 0, 0])]), P(shard(3.6, 11, 6, 0.55), pale, 'gem', [0.8, 47, 0]), L(cbox(0.7, 1.2, 3.2), teamCol, [4, 47.6, 0]), ...[-2, -1, 0, 1, 2].map((i) => P(shard(1.1, 11 - Math.abs(i) * 2.4, 4, 0.2), GOLD, 'gold', [-1, 55 - Math.abs(i) * 1.4, i * 2.6], [i * 0.36, 0, 0.16])), ring(6.6, 0.45, '#fff3cf', [-0.4, 57, 0], [PI / 2 + 0.2, 0.12, 0])]);
        const blades = part(':blades', () => around(6, (a, i) => [P(shard(2.3, 19, 4, 0.66), i % 2 ? pale : color, 'gem', [Math.cos(a) * 21, 0, Math.sin(a) * 21], [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3]), L(shard(1, 6, 4, 0.5), teamCol, [Math.cos(a) * 21, 12, Math.sin(a) * 21])]), [0, 25, 0]); u.spinners.push([blades, 'y', 0.9]);
        arms(() => both((s) => [P(limb([0, 0, s * 9], [8, -5, s * 12], 1.9, 1.5), color, 'gem'), P(limb([8, -5, s * 12], [16, -1, s * 8.6], 1.7, 1.2), pale, 'gem'), P(cbox(2.4, 3, 3.4), GOLD, 'gold', [9, -5, s * 12]), L(G.ball(2, 1), '#ffffff', [18.6, 0.6, s * 8])]), [0, 37, 0]);
        u.muzzle = [21, 38, 8];
      } else if (type === 'resonator') { // 공명 거상: 두 갈래 소리굽쇠 포
        part(':resonator', () => [...base(), P(shard(6.8, 22, 7, 0.62), color, 'gem', [-1, 18, 0]), ...around(5, (a) => [P(shard(2, 11, 5, 0.3), deep, 'gem', [-1 + Math.cos(a) * 7, 14, Math.sin(a) * 7], [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5])]), P(new T.TorusGeometry(6.2, 0.9, 6, 20), GOLD, 'gold', [-1, 23, 0], [PI / 2, 0, 0])]);
        arms(() => [...both((s) => [P(shard(3, 27, 5, 0.24), color, 'gem', [7, 4, s * 7.4], [s * -0.08, 0, -PI / 2 + 0.24]), P(cbox(4, 4, 3), GOLD, 'gold', [-3, 1.4, s * 7])]), P(limb([-3, 1.4, -7], [-3, 1.4, 7], 1.1), GOLD, 'gold'), L(shard(2.6, 7, 6, 0.5), '#ffffff', [2, 3, 0], [0, 0, -PI / 2]), ring(4.4, 0.5, teamCol, [6, 4, 0], [0, PI / 2, 0.24])], [0, 30, 0]);
        u.muzzle = [19, 36.6, 0]; u.attack = 'beam';
      } else if (type === 'drone2') { // 떠도는 빛 조각
        part(':mote', () => [P(shard(3.8, 14, 5, 0.6), color, 'gem', [0, 17, 0]), L(shard(1.6, 6, 5, 0.5), '#ffffff', [3.6, 18, 0]), ...around(3, (a) => [P(shard(1.2, 6, 4, 0.4), pale, 'gem', [Math.cos(a) * 6.4, 15, Math.sin(a) * 6.4], [Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4])]), ring(5, 0.4, teamCol, [0, 5, 0])]);
        u.muzzle = [6, 18, 0]; u.attack = 'beam';
      } else { // 파편창병 / 조각병
        const small = type === 'drone'; u.attack = 'melee';
        part(':lancer', () => [...base(), P(shard(small ? 4.2 : 4.8, 18, 6, 0.68), color, 'gem', [0, 16.4, 0]), ...both((s) => [P(shard(2.6, 10, 5, 0.35), color, 'gem', [-0.6, 23.4, s * 6.6], [s * 0.62, 0, 0]), ...(small ? [] : [P(cbox(3.2, 1.1, 3.8), GOLD, 'gold', [0, 21.6, s * 4.6], [s * 0.4, 0, 0])])]), P(shard(2.2, 6.6, 6, 0.55), pale, 'gem', [0.8, 28, 0]), L(cbox(0.5, 0.9, 2), teamCol, [2.8, 28.4, 0]), L(shard(1.4, 4.4, 5, 0.5), '#ffffff', [3.8, 18, 0])]);
        arms(() => small ? both((s) => [P(shard(1.5, 13, 4, 0.3), '#efe2ff', 'gem', [8, -2, s * 5.6], [0, 0, -PI / 2])]) : [P(limb([0, 0, 6], [5, -3.4, 7.4], 1.1, 0.8), color, 'gem'), P(limb([-7, -3.6, 7.4], [16, -3.6, 7.4], 0.65), GOLD, 'gold'), P(shard(2.1, 15, 4, 0.3), '#f1e4ff', 'gem', [22, -3.6, 7.4], [0, 0, -PI / 2]), L(G.ball(1.2, 1), teamCol, [15.4, -3.6, 7.4]), P(shard(4.6, 11, 4, 0.5), pale, 'gem', [6.4, -2, -7.2], [0, 0.3, 0], [0.4, 1, 1])], [0, 20.6, 0]);
      }
    }
  }

  /* ---- 건물: { group, turret, spin, barrel, muzzle, top } ---- */
  function building(key, kind, type, color, team) {
    const teamCol = TEAMS[team === 0 ? 0 : 1], core = kind === 'core', big = kind !== 'turret';
    const id = `b:${key}:${kind}:${type}:${color}:${teamCol}`;
    const lite = shade(color, 0.1), deep = shade(color, -0.14), group = new T.Group(), top = new T.Group();
    const add = (name, build, parent, pos) => { const o = mesh(id + name, build, pos); (parent || group).add(o); return o; };
    let turret = null, spin = null, barrel = null, muzzle = [30, 8, 0];
    if (key === 'iron') {
      add(':base', () => [P(new T.CylinderGeometry(31, 35, 6, 6), DARK, 'dark', [0, 3, 0]), P(new T.CylinderGeometry(26, 28, 3, 6), GUN, 'metal', [0, 7, 0]), ...around(6, (a) => [P(cbox(8, 9, 12, { kx: 0.7 }), deep, 'paint', [Math.cos(a) * 29, 6, Math.sin(a) * 29], [0, -a, 0]), L(cbox(1, 1.4, 20), teamCol, [Math.cos(a + PI / 6) * 28.4, 7, Math.sin(a + PI / 6) * 28.4], [0, -a - PI / 6, 0])])]);
      add(':body', () => [P(new T.CylinderGeometry(13, 17, 34, 8), GUN, 'dark', [0, 25, 0]), ...around(4, (a) => [P(cbox(6, 32, 15, { kz: 0.7, lean: -4 }), color, 'paint', [Math.cos(a) * 18, 24, Math.sin(a) * 18], [0, -a, 0]), P(cbox(2, 12, 9), lite, 'paint', [Math.cos(a) * 20.4, 22, Math.sin(a) * 20.4], [0, -a, 0.12]), L(cbox(0.8, 1.6, 6), AMBER, [Math.cos(a) * 18.4, 35, Math.sin(a) * 18.4], [0, -a, 0.12]), P(limb([Math.cos(a + PI / 4) * 19, 6, Math.sin(a + PI / 4) * 19], [Math.cos(a + PI / 4) * 13, 40, Math.sin(a + PI / 4) * 13], 1.5), METAL, 'metal')], PI / 4), P(new T.CylinderGeometry(18, 15, 5, 12), METAL, 'metal', [0, 43, 0]), P(new T.CylinderGeometry(19, 19, 1.6, 12), DARK, 'dark', [0, 46, 0])]);
      if (type === 'mortar') {
        add(':top', () => [P(cbox(22, 10, 22, { kx: 0.8, kz: 0.85 }), color, 'paint', [-2, 5, 0]), ...both((s) => [P(cbox(12, 13, 4, { kx: 0.6 }), GUN, 'metal', [1, 11, s * 11])]), P(new T.CylinderGeometry(4, 4, 14, 10), DARK, 'dark', [-13, 7, 0], [PI / 2, 0, 0]), L(cbox(0.8, 1.6, 8), AMBER, [8.8, 5, 0])], top);
        barrel = add(':barrel', () => [P(limb([-4, 6, 0], [8, 26, 0], 8, 7.4, 14), GUN, 'metal'), P(limb([6.6, 23.6, 0], [9.4, 28.4, 0], 9, 9, 14), METAL, 'metal'), L(limb([9, 27.8, 0], [9.6, 28.8, 0], 6, 6, 14), '#ff8a2a'), L(limb([0.4, 13.4, 0], [1.4, 15, 0], 8.1, 8.1, 14), teamCol)], top); muzzle = [11, 31, 0];
      } else if (type === 'emp') {
        add(':top', () => [P(new T.CylinderGeometry(11, 15, 8, 10), color, 'paint', [0, 4, 0]), P(new T.CylinderGeometry(3.4, 5, 22, 10), DARK, 'dark', [0, 17, 0]), ...[12, 17, 22].map((y, i) => P(new T.TorusGeometry(8.4 - i * 1.5, 1.3, 7, 22), METAL, 'metal', [0, y, 0], [PI / 2, 0, 0])), L(G.ball(6, 2), '#8ff4ff', [0, 30, 0]), ...around(3, (a) => [P(limb([Math.cos(a) * 11, 8, Math.sin(a) * 11], [Math.cos(a) * 14, 26, Math.sin(a) * 14], 1.6, 1.2), GUN, 'metal'), P(limb([Math.cos(a) * 14, 26, Math.sin(a) * 14], [Math.cos(a) * 8, 34, Math.sin(a) * 8], 1.3, 0.5), METAL, 'metal'), L(G.ball(1.4, 0), '#8ff4ff', [Math.cos(a) * 8, 34, Math.sin(a) * 8])])], top); muzzle = [0, 30, 0];
      } else {
        add(':top', () => [P(cbox(24, 13, 20, { kx: 0.78, kz: 0.8 }), color, 'paint', [-2, 7.5, 0]), P(cbox(6, 9, 13, { kx: 0.7 }), lite, 'paint', [9, 7, 0]), L(cbox(0.9, 2, 5), AMBER, [12, 9, 0]), ...both((s) => [P(new T.CylinderGeometry(5, 5, 6, 12), DARK, 'dark', [-4, 8, s * 12.4], [PI / 2, 0, 0]), L(cbox(6, 0.9, 0.7), teamCol, [-3, 13.6, s * 7])]), P(cbox(8, 3, 8), GUN, 'metal', [-5, 15.4, 0]), P(limb([-9, 16, 5], [-11, big ? 34 : 26, 6], 0.5, 0.2), METAL, 'metal'), L(G.ball(1.1, 0), '#ff6a5a', [-11, big ? 34.4 : 26.4, 6])], top);
        barrel = add(':barrel', () => both((s) => [P(limb([10, 7, s * 5.4], [24, 7, s * 5.4], 3, 2.6, 12), GUN, 'metal'), P(limb([22, 7, s * 5.4], [33, 7, s * 5.4], 1.9, 1.9, 12), METAL, 'metal'), P(cbox(5, 5, 5), GUN, 'metal', [33, 7, s * 5.4]), L(new T.CylinderGeometry(1.2, 1.2, 0.8, 10), '#ffcf8a', [35.6, 7, s * 5.4], [0, 0, PI / 2])]), top); muzzle = [37, 7, 0];
      }
      top.position.y = 46; turret = top;
    } else if (key === 'spore') {
      add(':base', () => [P(blob(30, 0.05, 2, 3), FLESH, 'flesh', [0, 1, 0], null, [1.12, 0.3, 1.12]), ...around(9, (a, i) => { const c = Math.cos(a), s = Math.sin(a), r = 36 + (i % 3) * 3; return [P(limb([c * 16, 9, s * 16], [c * 28, 5, s * 28], 4.6, 3), deep, 'shell'), P(limb([c * 28, 5, s * 28], [c * r, 0, s * r], 3, 0.6), deep, 'shell'), L(G.ball(1.7, 1), '#d6ff3f', [c * 24, 8.6, s * 24])]; }), ring(30, 0.9, teamCol, [0, 6.6, 0])]);
      add(':body', () => [P(blob(17, 0.06, 5, 3), color, 'shell', [0, 19, 0], null, [1, 1.05, 1]), P(limb([0, 26, 0], [0, 46, 0], 12, 7, 12), FLESH, 'flesh'), ...around(type === 'web' ? 8 : 6, (a, i) => { const c = Math.cos(a), s = Math.sin(a); return [P(limb([c * 17, 8, s * 17], [c * 25, 24, s * 25], 3.2, 2.4), BONE, 'bone'), P(limb([c * 25, 24, s * 25], [c * 15, 42 + (i % 2) * 5, s * 15], 2.4, 0.3), BONE, 'bone'), L(G.ball(2.4, 1), '#d6ff3f', [c * 15.6, 23, s * 15.6], null, [1, 1.5, 1])]; })]);
      add(':top', () => type === 'pod'
        ? [L(G.ball(10, 2), '#d6ff3f', [0, 9, 0]), P(blob(9, 0.06, 1), FLESH, 'flesh', [0, 1, 0]), ...around(6, (a) => { const c = Math.cos(a), s = Math.sin(a); return [P(limb([c * 7, 0, s * 7], [c * 16, 9, s * 16], 4.6, 4), color, 'shell'), P(limb([c * 16, 9, s * 16], [c * 13, 22, s * 13], 4, 0.3), lite, 'shell')]; })]
        : type === 'web' ? [L(G.ball(8, 2), '#7affc4', [0, 9, 0]), P(new T.TorusGeometry(14, 2.4, 7, 24), color, 'shell', [0, 5, 0], [PI / 2, 0, 0]), ...around(6, (a) => { const c = Math.cos(a), s = Math.sin(a); return [P(limb([c * 14, 5, s * 14], [c * 24, 1, s * 24], 1.8, 0.8), FLESH, 'flesh'), L(G.ball(1.8, 1), '#7affc4', [c * 24, 0, s * 24], null, [1, 1.7, 1])]; }), ring(20, 0.6, '#7affc4', [0, 5, 0])]
          : [P(blob(9, 0.05, 3), color, 'shell', [0, 5, 0]), P(limb([2, 8, 0], [7, 19, 0], 5, 3.8), FLESH, 'flesh'), P(blob(5, 0.05, 6), color, 'shell', [9, 21, 0], null, [1.3, 0.9, 1]), P(limb([11, 21, 0], [30, 14, 0], 3.6, 0.2, 7), BONE, 'bone'), ...both((s) => [L(G.ball(1.6, 1), '#ffe45c', [12, 24, s * 3]), P(limb([5, 23, s * 3], [-3, 30, s * 7], 1.7, 0.1), BONE, 'bone')])], top);
      muzzle = type === 'thorn' ? [28, 15, 0] : [0, 14, 0]; top.position.y = 46; turret = top;
    } else {
      add(':base', () => [P(new T.CylinderGeometry(29, 33, 6, 8), '#34304c', 'stone', [0, 3, 0], [0, PI / 8, 0]), P(new T.CylinderGeometry(24, 26, 3, 8), '#453f66', 'stone', [0, 7, 0], [0, PI / 8, 0]), P(new T.TorusGeometry(25, 0.9, 5, 8), GOLD, 'gold', [0, 8.6, 0], [PI / 2, 0, PI / 8]), ...around(8, (a, i) => [L(cbox(7, 0.8, 1.2), teamCol, [Math.cos(a) * 28, 6.6, Math.sin(a) * 28], [0, -a, 0]), ...(i % 2 ? [] : [P(shard(4.4, 32, 6, 0.3), color, 'gem', [Math.cos(a) * 23, 20, Math.sin(a) * 23], [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3]), P(shard(2.4, 15, 5, 0.3), lite, 'gem', [Math.cos(a + 0.35) * 25, 12, Math.sin(a + 0.35) * 25], [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6])])])]);
      add(':body', () => [P(shard(10, 30, 7, 0.25), deep, 'gem', [0, 22, 0]), L(shard(3, 16, 6, 0.5), teamCol, [0, 32, 0]), ...around(4, (a) => [P(limb([Math.cos(a) * 18, 8, Math.sin(a) * 18], [Math.cos(a) * 8, 30, Math.sin(a) * 8], 1.3, 0.8), GOLD, 'gold')], PI / 4)]);
      add(':top', () => {
        const c = type === 'stasis' ? '#8ff6ff' : type === 'nova' ? '#ff9be8' : '#ffffff';
        const p = [P(shard(11, 40, 6, 0.5), color, 'gem'), L(shard(3.4, 15, 6, 0.5), c, [0, 24, 0]), P(new T.TorusGeometry(17, 1, 6, 36), GOLD, 'gold', [0, 0, 0], [PI / 2 + 0.25, 0, 0]), ...around(3, (a) => [L(shard(1.8, 6, 5, 0.5), c, [Math.cos(a) * 17, Math.sin(a) * -4.2, Math.sin(a) * 17])])];
        if (type === 'nova') p.push(ring(21, 0.7, c, [0, 0, 0], [PI / 2 - 0.45, 0.35, 0]), ...around(6, (a) => [P(shard(1.5, 9, 4, 0.4), lite, 'gem', [Math.cos(a) * 13, 8, Math.sin(a) * 13], [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6])]));
        if (type === 'stasis') p.push(...[10, -10].map((y) => ring(13, 0.7, c, [0, y, 0])));
        return p;
      }, top);
      muzzle = [0, 24, 0]; top.position.y = 60; spin = top;
    }
    group.add(top);
    if (core) {
      add(':keep', () => key === 'iron' ? around(4, (a) => { const c = Math.cos(a), s = Math.sin(a); return [P(cbox(17, 28, 17, { kx: 0.76, kz: 0.76 }), deep, 'paint', [c * 39, 14, s * 39], [0, -a, 0]), P(cbox(13, 5, 13), METAL, 'metal', [c * 39, 30, s * 39], [0, -a, 0]), L(cbox(1, 2.6, 8), AMBER, [c * 47, 19, s * 47], [0, -a, 0]), P(limb([c * 39, 32, s * 39], [c * 39, 50, s * 39], 1.2, 0.5), METAL, 'metal'), L(shard(2.4, 8, 5, 0.5), teamCol, [c * 39, 53, s * 39]), P(cbox(24, 8, 6), GUN, 'metal', [Math.cos(a + PI / 4) * 34, 6, Math.sin(a + PI / 4) * 34], [0, -a - PI / 4 + PI / 2, 0])]; }, PI / 4)
        : key === 'spore' ? around(5, (a, i) => { const c = Math.cos(a), s = Math.sin(a), h = 42 + (i % 2) * 12; return [P(blob(13, 0.06, i, 2), FLESH, 'flesh', [c * 37, 6, s * 37], null, [1, 0.8, 1]), P(limb([c * 37, 8, s * 37], [c * 34, h, s * 34], 9, 4, 10), color, 'shell'), P(limb([c * 34, h, s * 34], [c * 31, h + 13, s * 31], 4, 0.4, 8), BONE, 'bone'), L(G.ball(2.8, 1), '#d6ff3f', [c * 43, 17, s * 43], null, [1, 1.6, 1]), L(G.ball(2, 1), teamCol, [c * 40, 29, s * 40])]; })
          : around(8, (a, i) => { const c = Math.cos(a), s = Math.sin(a), h = i % 2 ? 40 : 66; return [P(shard(6.4, h, 6, 0.22), i % 2 ? lite : color, 'gem', [c * 39, h * 0.42, s * 39], [s * 0.12, 0, -c * 0.12]), ...(i % 2 ? [] : [L(shard(2.4, 9, 5, 0.5), teamCol, [c * 44, h * 0.95, s * 44])])]; }));
      spin = new T.Group();
      spin.add(mesh(id + ':crown', () => [P(new T.TorusGeometry(43, 1.1, 6, 48), GOLD, 'gold', [0, 0, 0], [PI / 2, 0, 0]), ring(45.4, 0.5, teamCol, [0, 0, 0]), ...around(6, (a, i) => [L(shard(i % 2 ? 2.4 : 4, i % 2 ? 9 : 16, 5, 0.5), teamCol, [Math.cos(a) * 45, 0, Math.sin(a) * 45])])]));
      spin.position.y = 74; group.add(spin);
    }
    group.scale.setScalar(core ? 1.5 : kind === 'tower' ? 1.05 : 0.72);
    return { group, turret, spin, barrel, muzzle, top, float: false };
  }

  /* ---- 용암 거수: 등에 분화구를 진 네발짐승 ---- */
  function magma() {
    const group = new T.Group(), body = new T.Group(), ROCK = '#2c2428', DEEP = '#191417', CRUST = '#43342f', HOT = '#ff5a14', legs = []; group.add(body);
    body.add(mesh('magma:body', () => [L(blob(25, 0.03, 3, 2), HOT, [-3, 34, 0], null, [1.22, 0.76, 1.02]), P(crust(29, 0.09, 0.2, 2), ROCK, 'stone', [-3, 34, 0], null, [1.22, 0.76, 1.02]),
      P(new T.CylinderGeometry(9, 20, 15, 9, 1), CRUST, 'stone', [-7, 57, 0], [0, 0.2, 0.08]), P(new T.TorusGeometry(9.4, 2.8, 5, 9), DEEP, 'stone', [-7.6, 64, 0], [PI / 2, 0, 0]), L(G.ball(8.6, 2), '#ffc04a', [-7.6, 62, 0], null, [1, 0.5, 1]), ...around(5, (a, i) => [L(limb([-7.6 + Math.cos(a) * 9, 63, Math.sin(a) * 9], [-7 + Math.cos(a + 0.2) * 20, 47, Math.sin(a + 0.2) * 20], 1.5, 0.6 + (i % 2) * 0.5, 5), HOT)], 0.5),
      ...around(9, (a, i) => [P(shard(5, 26 + (i % 3) * 8, 5, 0.2), i % 2 ? DEEP : CRUST, 'stone', [-7 + Math.cos(a) * 22, 55 - (i % 2) * 5, Math.sin(a) * 20], [Math.sin(a) * 0.6, a, -Math.cos(a) * 0.6])]),
      P(limb([-30, 32, 0], [-47, 21, 0], 10, 6, 7), ROCK, 'stone'), P(limb([-47, 21, 0], [-62, 25, 0], 5.6, 2.4, 6), DEEP, 'stone'), L(new T.TorusGeometry(6, 1, 5, 12), HOT, [-46, 21.6, 0], [0, PI / 2, 0]), P(shard(6, 19, 5, 0.3), CRUST, 'stone', [-65, 27, 0], [0, 0, 0.9]), ...[0, 1, 2].map((i) => P(shard(2.4, 11 - i * 2, 4, 0.2), CRUST, 'stone', [-34 - i * 9, 41 - i * 6, 0], [0, 0, 0.5]))]));
    const arms = mesh('magma:head', () => [P(limb([-10, 2, 0], [6, 0, 0], 12, 10, 9), DEEP, 'stone'), P(cbox(21, 15, 21, { kx: 0.78, kz: 0.72, c: 3 }), ROCK, 'stone', [12, 3, 0]), P(cbox(14, 7, 15, { kx: 0.8, kz: 0.8 }), CRUST, 'stone', [18, 8, 0], [0, 0, -0.16]), P(cbox(17, 5.6, 16, { kx: 1.1, kz: 1.1 }), DEEP, 'stone', [13, -9, 0], [0, 0, -0.2]), L(cbox(12, 2.6, 12), '#ff8a2a', [14, -4.6, 0], [0, 0, -0.1]),
      ...both((q) => [L(G.ball(2.5, 1), '#ffe08a', [20.4, 5.6, q * 6.4], null, [0.9, 0.7, 1]), P(limb([6, 9, q * 9], [2, 21, q * 17], 4.2, 2.6, 7), CRUST, 'stone'), P(limb([2, 21, q * 17], [13, 31, q * 19], 2.6, 0.3, 7), BONE, 'bone'), ...[0, 1, 2].map((i) => P(shard(1.4, 5.4, 4, 0.7), BONE, 'bone', [12 + i * 4.2, -5.6, q * (7.4 - i * 1.3)], [PI, 0, 0]))])], [24, 36, 0]);
    body.add(arms);
    for (const set of [0, 1]) { const l = mesh('magma:legs' + set, () => [[17, 1], [17, -1], [-22, -1], [-22, 1]].filter((_, i) => i % 2 === set).flatMap(([x, q]) => [P(limb([x * 0.8, 29, q * 19], [x + 3, 14, q * 28], 9.4, 7.6, 8), ROCK, 'stone'), P(limb([x + 3, 15, q * 28], [x + 5, 3, q * 28], 7.4, 8.8, 8), DEEP, 'stone'), L(new T.TorusGeometry(7.5, 1.1, 5, 14), HOT, [x + 3.4, 14.5, q * 28], [PI / 2, 0, 0]), ...[-1, 0, 1].map((i) => P(shard(2.4, 9, 4, 0.3), BONE, 'bone', [x + 13, 2.4, q * 28 + i * 5], [0, 0, -1.5]))])); group.add(l); legs.push(l); }
    group.scale.setScalar(1.12);
    return { group, body, legs, arms, spinners: [], muzzle: [40, 40, 0], gait: 'tripod', float: false, attack: 'gun' };
  }

  /* ---- 서리 파수꾼: 얼음 갑주만 남은 떠 있는 기사 ---- */
  function warden() {
    const group = new T.Group(), body = new T.Group(), ICE = '#a9e2f7', BLUE = '#4d8fbd', STEEL = '#6f83ad', PALE = '#d8f4ff'; group.add(body);
    body.add(mesh('warden:body', () => [P(shard(17, 58, 8, 0.86), BLUE, 'gem', [0, 27, 0]), ...around(8, (a, i) => [P(shard(5.4, 34 + (i % 2) * 10, 5, 0.85), i % 2 ? ICE : BLUE, 'gem', [Math.cos(a) * 13, 25, Math.sin(a) * 15], [Math.sin(a) * -0.16, 0, Math.cos(a) * 0.16])]),
      P(cbox(23, 22, 31, { kx: 1.12, kz: 1.2, c: 4 }), STEEL, 'paint', [0, 60, 0]), P(cbox(7, 17, 20, { kz: 1.35, c: 2 }), '#9db0d6', 'paint', [11, 61, 0]), L(shard(4.4, 15, 6, 0.5), PALE, [15.2, 62, 0]), P(new T.TorusGeometry(6.4, 1, 6, 6), '#c9d6ee', 'metal', [15, 62, 0], [0, PI / 2, 0]),
      ...both((q) => [P(cbox(21, 12, 18, { kx: 0.72, kz: 0.6 }), STEEL, 'paint', [-1, 74, q * 24], [q * 0.35, 0, 0]), ...[0, 1, 2].map((i) => P(shard(4.4 - i * 0.7, 27 - i * 5, 5, 0.22), i % 2 ? PALE : ICE, 'gem', [-3 + i * 5, 84 - i * 2, q * (23 + i * 5)], [q * (0.42 + i * 0.2), 0, 0.16])), L(cbox(15, 1.3, 1.3), '#8fe8ff', [1, 68.5, q * 30], [q * 0.35, 0, 0])]),
      P(cbox(13, 17, 13, { kx: 0.86, kz: 0.8, c: 2.6 }), '#9db0d6', 'paint', [4, 82, 0]), P(cbox(3, 15, 9, { kz: 0.5 }), STEEL, 'paint', [10.6, 81, 0]), L(cbox(1.4, 1.8, 9.5), PALE, [11.6, 84, 0]), L(cbox(1.4, 6, 1.4), '#8fe8ff', [12.2, 79, 0]),
      ...[-2, -1, 0, 1, 2].map((i) => P(shard(2.5, 25 - Math.abs(i) * 5, 5, 0.18), i % 2 ? ICE : PALE, 'gem', [1, 99 - Math.abs(i) * 3, i * 4.4], [i * 0.24, 0, 0.14]))]));
    // 오른손의 얼음 칼과 왼손
    const arms = mesh('warden:arms', () => [...both((q) => [P(cbox(10, 21, 10, { kx: 1.2, kz: 1.2 }), STEEL, 'paint', [9, -16, q * 33], [0, 0, 0.5]), P(cbox(12, 10, 11), '#9db0d6', 'paint', [18, -27, q * 32]), L(new T.TorusGeometry(6.6, 0.9, 5, 14), '#8fe8ff', [12, -20, q * 33], [PI / 2, 0.5, 0])]),
      P(limb([18, -35, 32], [18, -17, 32], 1.9, 1.9, 7), '#c9d6ee', 'metal'), P(cbox(5, 4, 16), '#c9d6ee', 'metal', [18, -14, 32]), P(shard(6.4, 66, 4, 0.2), ICE, 'gem', [21, 18, 32], [0, 0, -0.1], [1, 1, 0.45]), L(limb([18.4, -11, 32], [23.4, 43, 32], 0.8, 0.2, 5), PALE)], [0, 70, 0]); body.add(arms);
    const halo = mesh('warden:halo', () => around(6, (a, i) => [P(shard(i % 2 ? 3 : 4.4, i % 2 ? 17 : 27, 5, 0.4), i % 2 ? PALE : ICE, 'gem', [Math.cos(a) * 45, (i % 2) * 8, Math.sin(a) * 45], [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3]), ...(i % 2 ? [L(shard(1.6, 7, 4, 0.5), '#8fe8ff', [Math.cos(a) * 40, -9, Math.sin(a) * 40])] : [])]).concat([ring(39, 0.6, '#8fe8ff', [0, -3, 0])]), [0, 30, 0]); body.add(halo);
    group.scale.setScalar(1.08);
    return { group, body, legs: [], arms, spinners: [[halo, 'y', -0.8]], muzzle: [22, 60, 0], gait: 'float', float: true, attack: 'melee' };
  }

  /* ---- 관문지기: 정거장의 문을 지키던 떠 있는 고리 기계 ---- */
  function keeper() {
    const group = new T.Group(), body = new T.Group(), HULL = '#39425a', PLATE = '#c4ccdb', DEEP = '#232a3d', HOT = '#ff6ad5', PALE = '#ffd6f3'; group.add(body);
    const at = (a, r, y) => [Math.sin(a) * 0, y + Math.sin(a) * r, Math.cos(a) * r];
    body.add(mesh('keeper:body', () => [L(G.ball(9.5, 2), PALE, [3, 58, 0], null, [0.8, 1, 1]), P(new T.TorusGeometry(15, 4.4, 8, 24), HULL, 'metal', [0, 58, 0], [0, PI / 2, 0]), L(new T.TorusGeometry(19.6, 0.9, 6, 32), HOT, [2, 58, 0], [0, PI / 2, 0]),
      ...around(4, (a) => [P(limb(at(a + 0.78, 17, 58), at(a + 0.78, 33, 58), 4, 3, 7), DEEP, 'metal'), L(limb(at(a + 0.78, 20, 58), at(a + 0.78, 31, 58), 1.1, 1.1, 5), HOT, [4, 0, 0])]),
      ...around(8, (a, i) => { const p = at(a, 38, 58); return [P(cbox(17, 15, 25, { kx: 0.8, c: 2.4 }), i % 2 ? PLATE : HULL, 'paint', p, [-a - PI / 2, 0, 0]), P(cbox(19, 5, 15, { c: 1.4 }), DEEP, 'metal', at(a, 44, 58), [-a - PI / 2, 0, 0]), ...(i % 2 ? [L(cbox(1.6, 2.2, 15), HOT, [9.2, p[1], p[2]], [-a - PI / 2, 0, 0])] : [P(shard(4, 21, 5, 0.25), PLATE, 'metal', at(a, 51, 58), [PI / 2 - a, 0, 0])])]; }),
      P(shard(8, 34, 6, 0.7), HULL, 'metal', [0, 8, 0], [PI, 0, 0]), L(shard(3, 14, 5, 0.5), HOT, [0, 1, 0], [PI, 0, 0]), ...[-1, 0, 1].map((i) => P(shard(2.2, 26 - Math.abs(i) * 7, 5, 0.18), PLATE, 'metal', [-4, 104 - Math.abs(i) * 4, i * 7], [i * 0.3, 0, 0.16]))]));
    const arms = mesh('keeper:arms', () => both((q) => [P(cbox(17, 13, 13, { kx: 0.8, c: 2.4 }), HULL, 'paint', [-2, 2, q * 54]), P(cbox(9, 46, 9, { kx: 1.2, kz: 1.2, c: 2 }), PLATE, 'paint', [4, -18, q * 58], [0, 0, 0.22]), L(cbox(1.4, 30, 2.4), HOT, [9.6, -18, q * 58], [0, 0, 0.22]), P(shard(5, 34, 4, 0.12), '#dfe6f4', 'metal', [15, -48, q * 57], [PI, 0, 0.26], [1, 1, 0.5]), P(G.ball(6.4, 1), DEEP, 'metal', [0, 2, q * 47])]), [0, 58, 0]); body.add(arms);
    const halo = mesh('keeper:halo', () => around(6, (a, i) => [P(cbox(15, 3.4, 8, { c: 1 }), i % 2 ? PLATE : HULL, 'paint', [Math.cos(a) * 41, 0, Math.sin(a) * 41], [0, -a + PI / 2, 0.24]), ...(i % 2 ? [L(shard(1.8, 8, 4, 0.5), HOT, [Math.cos(a) * 41, -8, Math.sin(a) * 41])] : [])]).concat([ring(36, 0.7, HOT, [0, 0, 0])]), [0, 18, 0]); body.add(halo);
    group.scale.setScalar(1.05);
    return { group, body, legs: [], arms, spinners: [[halo, 'y', 1.1]], muzzle: [16, 60, 0], gait: 'float', float: true, attack: 'gun' };
  }

  /* ---- 고대 수호자: 떠 있는 석상 기계 ---- */
  function boss(kind) {
    if (kind === 'magma') return magma(); if (kind === 'warden') return warden(); if (kind === 'keeper') return keeper();
    const group = new T.Group(), body = new T.Group(); group.add(body);
    body.add(mesh('boss:body', () => [P(cbox(22, 27, 22, { kx: 1.15, kz: 1.75, c: 3 }), STONE, 'stone', [0, 41, 0]), P(cbox(9, 20, 17, { kz: 1.5, c: 2.4 }), '#85745c', 'stone', [10.4, 43, 0]), P(cbox(7, 18, 20, { kz: 1.4 }), '#4b4238', 'stone', [-11, 42, 0]), P(shard(10, 26, 6, 0.8), '#4b4238', 'stone', [0, 21, 0]), ...around(5, (a) => [P(shard(3.6, 17, 5, 0.75), '#85745c', 'stone', [Math.cos(a) * 11, 22, Math.sin(a) * 13], [Math.sin(a) * -0.25, 0, Math.cos(a) * 0.25])]), L(G.ball(5.6, 2), '#ffb347', [14.6, 44, 0], null, [0.5, 1, 1]), P(new T.TorusGeometry(7.4, 1.7, 7, 24), GOLD, 'gold', [15.4, 44, 0], [0, PI / 2, 0]), ...around(6, (a) => [L(limb([15.6, 44 + Math.sin(a) * 8.6, Math.cos(a) * 8.6], [14.4, 44 + Math.sin(a) * 13, Math.cos(a) * 13], 0.6), '#ffb347')]),
      ...both((s) => [P(cbox(18, 11, 14, { kx: 0.7, kz: 0.75 }), '#85745c', 'stone', [0, 54, s * 22], [s * 0.3, 0, 0]), P(shard(3.4, 24, 5, 0.2), GOLD, 'gold', [-3, 66, s * 24], [s * 0.4, 0, 0.1]), L(cbox(10, 1.2, 1.2), '#ffb347', [6, 52, s * 16], [s * 0.3, 0, 0])]), P(cbox(13, 12, 12, { kx: 0.75, kz: 0.8 }), STONE, 'stone', [4, 60, 0]), L(cbox(1, 2, 7), '#ffe2a0', [10, 61, 0]), ...[-1, 0, 1].map((i) => P(shard(2.2, 17 - Math.abs(i) * 4, 5, 0.2), GOLD, 'gold', [2, 72 - Math.abs(i) * 2, i * 5], [i * 0.35, 0, 0.12])),
      P(cbox(20, 2.4, 41), GOLD, 'gold', [0, 55.4, 0])]));
    const arms = mesh('boss:arms', () => both((s) => [P(cbox(11, 20, 11, { kx: 1.2, kz: 1.2 }), STONE, 'stone', [6, -14, s * 34], [0, 0, 0.25]), P(cbox(16, 14, 15), '#85745c', 'stone', [13, -29, s * 33]), L(cbox(1.4, 5, 9), '#ffb347', [21, -29, s * 33]), P(new T.TorusGeometry(8, 1.4, 6, 18), GOLD, 'gold', [6, -10, s * 34], [PI / 2, 0, 0])]), [0, 50, 0]); body.add(arms);
    const halo = mesh('boss:halo', () => [P(new T.TorusGeometry(31, 1.5, 6, 48), GOLD, 'gold', [0, 0, 0], [PI / 2, 0, 0]), ...around(8, (a, i) => [P(cbox(9, 5, 6), STONE, 'stone', [Math.cos(a) * 37, (i % 2) * 5 - 2, Math.sin(a) * 37], [0.4, -a, i]), ...(i % 2 ? [L(shard(2, 8, 5, 0.5), '#ffd97a', [Math.cos(a) * 31, 0, Math.sin(a) * 31])] : [])])], [0, 24, 0]); body.add(halo);
    group.scale.setScalar(1.25);
    return { group, body, legs: [], arms, spinners: [[halo, 'y', 0.7]], muzzle: [20, 42, 0], gait: 'float', float: true, attack: 'melee' };
  }

  /* 거점: '' 광맥(가운데 광석과 채굴 팔), 'fire' 화로, 'gen' 발전기 */
  function well(kind) {
    const group = new T.Group();
    if (kind === 'gen') { // 발전기: 세 개의 기둥이 떠 있는 빛을 붙잡고 있다
      group.add(mesh('gen:base', () => [P(new T.CylinderGeometry(27, 32, 5, 6), '#4b566e', 'dark', [0, 2.5, 0]), P(new T.CylinderGeometry(19, 23, 5, 6), '#aeb8cc', 'metal', [0, 7, 0]), P(new T.CylinderGeometry(10, 12, 6, 12), '#262d40', 'metal', [0, 11, 0]), L(new T.TorusGeometry(15.5, 0.9, 5, 24), '#ffe2a6', [0, 9.8, 0], [Math.PI / 2, 0, 0]),
        ...around(3, (a) => [P(limb([Math.cos(a) * 25, 4, Math.sin(a) * 25], [Math.cos(a) * 29, 32, Math.sin(a) * 29], 4.6, 3.6, 6), '#aeb8cc', 'paint'), P(limb([Math.cos(a) * 29, 32, Math.sin(a) * 29], [Math.cos(a) * 15, 53, Math.sin(a) * 15], 3.6, 2, 6), '#5b6680', 'metal'), L(limb([Math.cos(a) * 21.4, 14, Math.sin(a) * 21.4], [Math.cos(a) * 24.6, 31, Math.sin(a) * 24.6], 0.9, 0.9, 5), '#ffe2a6'), P(G.ball(3.6, 1), '#c8702a', 'paint', [Math.cos(a) * 14, 54, Math.sin(a) * 14])], 0.5)]));
      const cell = mesh('gen:cell', () => [L(G.ball(5.4, 2), '#fff4dc', [0, 0, 0]), P(new T.TorusGeometry(10.5, 1.5, 6, 24), '#c4ccdb', 'metal', [0, 0, 0], [0.5, 0, 0]), P(new T.TorusGeometry(13.6, 1.1, 6, 24), '#5b6680', 'metal', [0, 0, 0], [Math.PI / 2 - 0.4, 0, 0])]); cell.position.y = 34; group.add(cell);
      return { group, ore: cell };
    }
    if (kind === 'fire') { // 화로: 돌그릇에 담긴 불씨
      group.add(mesh('fire:base', () => [P(new T.CylinderGeometry(24, 30, 5, 8), '#4a5468', 'dark', [0, 2.5, 0]), P(new T.CylinderGeometry(9, 15, 14, 8), '#39404f', 'metal', [0, 11, 0]), P(new T.CylinderGeometry(21, 11, 9, 10, 1), '#2a2f3c', 'metal', [0, 21, 0]), P(new T.TorusGeometry(20.5, 1.7, 6, 20), GOLD, 'gold', [0, 25.4, 0], [Math.PI / 2, 0, 0]),
        ...around(4, (a) => [P(limb([Math.cos(a) * 26, 2, Math.sin(a) * 26], [Math.cos(a) * 22, 33, Math.sin(a) * 22], 2.8, 1.4, 6), '#6b7690', 'metal'), P(cbox(5, 5, 5), '#8a5a2c', 'paint', [Math.cos(a) * 26, 5, Math.sin(a) * 26], [0, -a, 0])])]));
      const coal = mesh('fire:coal', () => around(7, (a, i) => [i % 2 ? L(G.ball(4.2, 1), '#ff7a2a', [Math.cos(a) * 9, -1, Math.sin(a) * 9]) : P(G.ball(5, 1), '#2a1a16', 'dark', [Math.cos(a) * 10, -1.4, Math.sin(a) * 10])]).concat([L(shard(5, 13, 5, 0.3), '#ffb347', [0, 3, 0])]));
      coal.position.y = 25; group.add(coal);
      return { group, ore: coal };
    }
    group.add(mesh('well:base', () => [P(new T.CylinderGeometry(25, 29, 4, 8), '#39404f', 'metal', [0, 2, 0]), P(new T.CylinderGeometry(17, 20, 3, 8), '#1c2130', 'dark', [0, 5, 0]),
      ...around(4, (a) => [P(limb([Math.cos(a) * 24, 3, Math.sin(a) * 24], [Math.cos(a) * 19, 30, Math.sin(a) * 19], 3, 2, 6), '#596277', 'metal'), P(cbox(9, 5, 6), '#8a5a2c', 'paint', [Math.cos(a) * 24, 5, Math.sin(a) * 24], [0, -a, 0])])]));
    const ore = mesh('well:ore', () => [P(shard(8, 30, 6, 0.35), GOLD, 'gem', [0, 0, 0]), P(shard(4, 15, 5, 0.3), '#ffe08a', 'gem', [8, -5, 3], [0, 0, -0.5]), P(shard(3.6, 13, 5, 0.3), '#ffb03a', 'gem', [-7, -6, -4], [0.3, 0, 0.5])]);
    ore.position.y = 24; group.add(ore);
    return { group, ore };
  }

  root.NF_MODELS = { TEAMS, well, mobile, building, boss, G, merge, solidMat, glowMat, skinMat, shade };
})(window);
