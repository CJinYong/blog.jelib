/* 성운 전선 — 3D 모델 (전부 코드로 조립한 오리지널). 앞 방향은 +X */
(function (root) {
  'use strict';
  const T = root.THREE;
  const cache = new Map();
  const solidMat = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, metalness: 0.45, roughness: 0.5 });
  const glowMat = new T.MeshBasicMaterial({ vertexColors: true });

  const G = {
    box: (w, h, d) => new T.BoxGeometry(w, h, d),
    cyl: (a, b, h, n) => new T.CylinderGeometry(a, b, h, n || 8),
    cone: (r, h, n) => new T.ConeGeometry(r, h, n || 8),
    ball: (r, d) => new T.IcosahedronGeometry(r, d == null ? 1 : d),
    oct: (r) => new T.OctahedronGeometry(r),
    ring: (r, t) => new T.TorusGeometry(r, t, 5, 24),
  };

  // parts: [geometry, color, [x,y,z], [rx,ry,rz], [sx,sy,sz], glow]
  function merge(parts) {
    const out = { solid: { p: [], n: [], c: [] }, glow: { p: [], n: [], c: [] } };
    const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), col = new T.Color();
    for (const [geo, color, pos, rot, scl, glow] of parts) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      m.compose(new T.Vector3(...(pos || [0, 0, 0])), q.setFromEuler(e.set(...(rot || [0, 0, 0]))), new T.Vector3(...(scl || [1, 1, 1])));
      g.applyMatrix4(m);
      const dst = out[glow ? 'glow' : 'solid'];
      col.set(color);
      if (root.NF_LINEAR) col.convertSRGBToLinear(); // 켜면 색이 물 빠지지 않는다 (조명도 함께 맞춰야 함)
      const p = g.attributes.position.array, n = g.attributes.normal.array;
      for (let i = 0; i < p.length; i += 3) { dst.p.push(p[i], p[i + 1], p[i + 2]); dst.n.push(n[i], n[i + 1], n[i + 2]); dst.c.push(col.r, col.g, col.b); }
    }
    const make = (d) => {
      if (!d.p.length) return null;
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(d.p, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(d.n, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(d.c, 3));
      return g;
    };
    return { solid: make(out.solid), glow: make(out.glow) };
  }

  function mesh(key, build) {
    if (!cache.has(key)) cache.set(key, merge(build()));
    const g = cache.get(key), group = new T.Group();
    if (g.solid) { const m = new T.Mesh(g.solid, solidMat); m.castShadow = true; m.receiveShadow = true; group.add(m); }
    if (g.glow) group.add(new T.Mesh(g.glow, glowMat));
    return group;
  }

  const DARK = '#232a3d', METAL = '#aab8d6', BONE = '#e9ffd0', FLESH = '#2f5222';
  const PI = Math.PI;

  /* ---- 이동 유닛: { body, legs[] } ---- */
  function mobile(key, type, color, team, hero) {
    const teamCol = team === 0 ? '#4ee1ff' : '#ff4a5e';
    const root3 = new T.Group(), body = new T.Group(), legs = [];
    const addLeg = (k, x, y, z, parts) => { const l = mesh(k, parts); l.position.set(x, y, z); root3.add(l); legs.push(l); };
    const id = `${key}:${type}:${color}:${team}`;
    if (key === 'iron') {
      for (const s of [-1, 1]) addLeg('iron-leg', 0, 9, s * 4.5, () => [[G.box(5, 10, 4.5), DARK, [0, -4, 0]], [G.box(8, 3, 5.5), METAL, [1.5, -8.5, 0]]]);
      body.add(mesh(id, () => {
        const p = [[G.box(10, 11, 13), color, [0, 15, 0]], [G.box(11, 3, 14), DARK, [0, 10, 0]], [G.box(6, 6, 7), METAL, [1, 24, 0]],
          [G.box(2, 2, 6), '#ffb03a', [4.2, 24.5, 0], null, null, true], [G.box(4, 5, 5), teamCol, [-1, 18, 9]], [G.box(4, 5, 5), teamCol, [-1, 18, -9]], [G.box(5, 8, 8), DARK, [-7, 17, 0]]];
        if (type === 'cannon') p.push([G.cyl(2.6, 3.4, 26), DARK, [9, 25, 0], [0, 0, -PI / 2 + 0.18]], [G.ball(2.6), '#ffb03a', [22, 27.4, 0], null, null, true], [G.box(14, 7, 17), color, [-2, 8, 0]]);
        else if (type === 'bulwark') p.push([G.box(3, 22, 17), METAL, [10, 14, 0]], [G.box(1, 14, 3), teamCol, [11.8, 15, 0], null, null, true], [G.box(8, 7, 7), color, [-1, 23, 9]], [G.box(8, 7, 7), color, [-1, 23, -9]]);
        else p.push([G.box(17, 3, 3), DARK, [9, 16, 6]], [G.box(3, 2, 2), '#9fe8ff', [18, 16, 6], null, null, true]);
        return p;
      }));
    } else if (key === 'spore') {
      for (let i = 0; i < 6; i++) {
        const s = i % 2 ? 1 : -1, x = (Math.floor(i / 2) - 1) * 6.5;
        addLeg('spore-leg' + s, x, 9, s * 6, () => [[G.cyl(1.2, 1.8, 10, 5), FLESH, [0, -1, s * 3], [-s * 0.9, 0, 0]], [G.cone(1.3, 9, 5), BONE, [0, -5.5, s * 7], [PI + s * 0.25, 0, 0]]]);
      }
      body.add(mesh(id, () => {
        const p = [[G.ball(9), color, [0, 12, 0], null, [1.3, 0.75, 1]], [G.ball(7), FLESH, [-8, 14, 0], null, [1.2, 0.9, 1]], [G.ball(5), color, [11, 14, 0]],
          [G.ball(1.4, 0), '#ffe45c', [14.5, 16, 2.6], null, null, true], [G.ball(1.4, 0), '#ffe45c', [14.5, 16, -2.6], null, null, true],
          [G.cone(1.5, 8, 5), BONE, [16, 11, 3], [0, 0.3, -PI / 2 - 0.4]], [G.cone(1.5, 8, 5), BONE, [16, 11, -3], [0, -0.3, -PI / 2 - 0.4]], [G.ball(2.2, 0), teamCol, [-4, 20, 0], null, null, true]];
        for (let i = 0; i < 4; i++) p.push([G.cone(1.8, 9, 5), BONE, [-10 + i * 4.5, 20 - Math.abs(i - 1.5), 0], [0, 0, 0.6]]);
        if (type === 'spitter') p.push([G.ball(6), '#d6ff3f', [-9, 23, 0], null, null, true], [G.cyl(1.5, 3, 12, 6), FLESH, [8, 20, 0], [0, 0, -1]]);
        if (type === 'ram') p.push([G.ball(11), '#4d7a2e', [-3, 16, 0], null, [1.2, 0.8, 1.1]], [G.cone(5, 20, 6), BONE, [19, 17, 0], [0, 0, -PI / 2 + 0.25]]);
        return p;
      }));
    } else {
      body.add(mesh(id, () => {
        const p = [[G.ring(8, 0.9), teamCol, [0, 4, 0], [PI / 2, 0, 0], null, true]];
        if (type === 'orb') p.push([G.ball(9), color, [0, 20, 0]], [G.ball(4), '#ffffff', [8, 20, 0], null, null, true], [G.ring(14, 0.8), '#e9d4ff', [0, 20, 0], [1.1, 0.4, 0], null, true]);
        else {
          p.push([G.oct(9), color, [0, 17, 0], null, [0.9, 1.5, 1]], [G.oct(4.5), '#efe2ff', [2, 33, 0], null, null, true], [G.oct(3), '#ffffff', [7, 19, 0], null, null, true]);
          for (const s of [-1, 1]) p.push([G.oct(4), color, [-1, 23, s * 12], null, [1, 1.6, 0.7]], [G.oct(2), teamCol, [-1, 14, s * 12], null, null, true]);
          if (type === 'lancer') p.push([G.cone(2, 28, 4), '#f5ecff', [15, 17, 11], [0, 0, -PI / 2], null, true]);
          if (type === 'resonator') p.push([G.cone(4, 24, 4), color, [8, 32, 10], [0, 0, -PI / 2 + 0.3]], [G.cone(4, 24, 4), color, [8, 32, -10], [0, 0, -PI / 2 + 0.3]], [G.ball(4), '#ffffff', [14, 30, 0], null, null, true], [G.ring(13, 1.1), '#c58bff', [0, 30, 0], [0, PI / 2, 0], null, true]);
        }
        return p;
      }));
    }
    if (hero) body.add(mesh('crown:' + teamCol, () => [
      [G.ring(8, 1.2), '#ffd24a', [0, 36, 0], [PI / 2, 0, 0], null, true],
      ...[0, 1, 2, 3, 4].map((i) => [G.cone(1.8, 6, 4), '#ffd24a', [Math.cos(i * 1.256) * 8, 39, Math.sin(i * 1.256) * 8], null, null, true]),
      [G.box(2, 14, 14), teamCol, [-10, 20, 0], [0, 0, -0.25]],
    ]));
    root3.add(body);
    const size = { drone: 0.95, drone2: 0.85, rifle: 1.1, fang: 0.95, spitter: 1.1, lancer: 1.1, orb: 1.05, bulwark: 1.35, cannon: 1.35, ram: 1.45, resonator: 1.5, colossus: 2.4 }[type] || 1;
    root3.scale.setScalar(hero ? 1.75 : size * 1.15);
    return { group: root3, body, legs, float: key === 'crystal' };
  }

  /* ---- 건물: { group, turret, spin } ---- */
  function building(key, kind, type, color, team) {
    const teamCol = team === 0 ? '#4ee1ff' : '#ff4a5e';
    const id = `b:${key}:${kind}:${type}:${color}:${team}`;
    const group = new T.Group();
    group.add(mesh(id + ':base', () => [
      [G.cyl(30, 36, 8, key === 'crystal' ? 4 : key === 'spore' ? 9 : 6), DARK, [0, 4, 0], [0, PI / 4, 0]],
      [G.ring(31, 1.4), teamCol, [0, 9, 0], [PI / 2, 0, 0], null, true],
    ]));
    let turret = null, spin = null;
    const top = new T.Group();
    if (key === 'iron') {
      group.add(mesh(id + ':body', () => [[G.cyl(15, 23, 34, 8), color, [0, 25, 0]], [G.cyl(19, 19, 5, 8), METAL, [0, 43, 0]],
        ...[0, 1, 2, 3].map((i) => [G.box(8, 26, 8), DARK, [Math.cos(i * PI / 2 + PI / 4) * 23, 18, Math.sin(i * PI / 2 + PI / 4) * 23]])]));
      top.add(mesh(id + ':top', () => {
        const p = [[G.box(22, 14, 22), METAL, [0, 7, 0]], [G.box(3, 4, 14), '#ffb03a', [11.5, 9, 0], null, null, true]];
        if (type === 'mortar') p.push([G.cyl(9, 11, 24, 10), DARK, [5, 20, 0], [0, 0, -0.55]], [G.cyl(6, 6, 2, 10), '#ff8a2a', [11.5, 30, 0], [0, 0, -0.55], null, true]);
        else if (type === 'emp') p.push([G.ball(9), '#9fffff', [0, 26, 0], null, null, true], [G.ring(16, 1.5), METAL, [0, 24, 0], [PI / 2, 0, 0]], [G.ring(12, 1.2), '#9fffff', [0, 32, 0], [PI / 2, 0, 0], null, true]);
        else for (const s of [-1, 1]) p.push([G.cyl(2.8, 2.8, 30, 8), DARK, [20, 8, s * 6], [0, 0, -PI / 2]], [G.cyl(4, 4, 6, 8), METAL, [33, 8, s * 6], [0, 0, -PI / 2]]);
        return p;
      }));
      top.position.y = 45; turret = top;
    } else if (key === 'spore') {
      group.add(mesh(id + ':body', () => {
        const p = [[G.ball(20), FLESH, [0, 17, 0], null, [1, 1.1, 1]], [G.cyl(8, 17, 24, 7), color, [0, 34, 0]]];
        const n = type === 'web' ? 8 : 6;
        for (let i = 0; i < n; i++) { const a = i / n * PI * 2; p.push([G.cone(5, 40, 6), color, [Math.cos(a) * 24, 17, Math.sin(a) * 24], [Math.sin(a) * 0.85, 0, -Math.cos(a) * 0.85]], [G.ball(2.6, 0), '#e6ff7a', [Math.cos(a) * 38, 31, Math.sin(a) * 38], null, null, true]); }
        return p;
      }));
      top.add(mesh(id + ':top', () => type === 'pod'
        ? [[G.ball(14), '#d6ff3f', [0, 8, 0], null, null, true], ...[0, 1, 2, 3, 4].map((i) => [G.cone(4, 14, 6), color, [Math.cos(i * 1.256) * 12, 4, Math.sin(i * 1.256) * 12], [Math.sin(i * 1.256) * 0.7, 0, -Math.cos(i * 1.256) * 0.7]])]
        : type === 'web' ? [[G.ball(11), '#7affc4', [0, 8, 0], null, null, true], [G.ring(17, 2), color, [0, 6, 0], [PI / 2, 0, 0]], [G.ring(22, 0.8), '#7affc4', [0, 6, 0], [PI / 2, 0, 0], null, true]]
          : [[G.ball(10), color, [0, 6, 0]], [G.cone(5, 30, 6), BONE, [16, 14, 0], [0, 0, -1.1]], [G.ball(3, 0), '#ffe45c', [8, 10, 6], null, null, true], [G.ball(3, 0), '#ffe45c', [8, 10, -6], null, null, true]]));
      top.position.y = 46; turret = top;
    } else {
      group.add(mesh(id + ':body', () => [[G.cyl(10, 24, 18, 4), color, [0, 17, 0], [0, PI / 4, 0]],
        ...[0, 1, 2, 3].map((i) => [G.oct(8), color, [Math.cos(i * PI / 2) * 25, 22, Math.sin(i * PI / 2) * 25], null, [0.8, 2.2, 0.8]])]));
      top.add(mesh(id + ':top', () => {
        const c = type === 'stasis' ? '#8ff6ff' : type === 'nova' ? '#ff9be8' : '#ffffff';
        const p = [[G.oct(15), color, [0, 0, 0], null, [1, 1.7, 1]], [G.oct(6), c, [0, 30, 0], null, null, true], [G.ring(22, 1.2), c, [0, 0, 0], [PI / 2 + 0.3, 0, 0], null, true]];
        if (type === 'nova') p.push([G.ring(28, 0.9), c, [0, 0, 0], [PI / 2 - 0.5, 0.4, 0], null, true]);
        return p;
      }));
      top.position.y = 56; spin = top;
    }
    group.add(top);
    if (kind === 'core') {
      spin = new T.Group();
      spin.add(mesh(id + ':crown', () => [[G.ring(46, 2.5), teamCol, [0, 0, 0], [PI / 2, 0, 0], null, true],
        ...[0, 1, 2].map((i) => [G.oct(8), teamCol, [Math.cos(i * 2.094) * 46, 0, Math.sin(i * 2.094) * 46], null, [1, 1.8, 1], true])]));
      spin.position.y = 58;
      group.add(spin, mesh(id + ':pillars', () => [0, 1, 2, 3].flatMap((i) => { const x = Math.cos(i * PI / 2 + PI / 4) * 40, z = Math.sin(i * PI / 2 + PI / 4) * 40; return [[G.cyl(5, 8, 46, 6), DARK, [x, 23, z]], [G.oct(6), teamCol, [x, 52, z], null, null, true]]; })));
      spin.position.y = 72;
    }
    group.scale.setScalar(kind === 'core' ? 1.5 : kind === 'tower' ? 1.05 : 0.72);
    return { group, turret, spin, float: false };
  }

  function boss() {
    const group = new T.Group();
    group.add(mesh('boss', () => [[G.ball(22, 0), '#6d5a2e', [0, 34, 0]], [G.ball(9), '#ff9b3a', [15, 38, 0], null, null, true], [G.ring(34, 2), '#ffd97a', [0, 34, 0], [PI / 2, 0, 0], null, true],
      ...[0, 1, 2, 3, 4, 5].map((i) => [G.cone(7, 30, 5), '#c9a752', [Math.cos(i * 1.047) * 24, 52, Math.sin(i * 1.047) * 24], [Math.sin(i * 1.047) * 0.6, 0, -Math.cos(i * 1.047) * 0.6]]),
      ...[-1, 1].map((s) => [G.box(12, 30, 10), '#57482a', [4, 22, s * 30], [s * 0.35, 0, 0]])]));
    group.scale.setScalar(1.25);
    return { group, body: group.children[0], legs: [], float: true };
  }

  root.NF_MODELS = { mobile, building, boss, G, merge, solidMat, glowMat };
})(window);
