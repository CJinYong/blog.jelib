/* 최전선 전용 적 모델 (오리지널). 단위: 미터, 앞 방향 +X. animate(시간, 걷기 위상, 이동 중, 적) */
(function (root) {
  'use strict';
  const T = root.THREE, M = root.NF_MODELS, G = M.G;
  const cache = new Map(), PI = Math.PI;
  const part = (key, build, shadow) => {
    if (!cache.has(key)) cache.set(key, M.merge(build()));
    const g = cache.get(key), o = new T.Group();
    if (g.solid) { const m = new T.Mesh(g.solid, M.solidMat); m.castShadow = shadow !== false; o.add(m); }
    if (g.glow) o.add(new T.Mesh(g.glow, M.glowMat));
    return o;
  };
  const lin = (hex) => new T.Color(hex).convertSRGBToLinear(), tint = (color, hex) => color.set(hex).convertSRGBToLinear();
  const EYE = '#ffe45c', BONE = '#e9e2c8', DARK = '#2a1a2c';

  // 두 마디 다리: 고관절에서 바깥-위로 뻗었다가 아래로 꺾인다
  function legs(root3, key, color, pairs, xs, hipY, hipZ, len, thick) {
    const list = [];
    for (let i = 0; i < pairs; i++) for (const s of [-1, 1]) {
      const hip = part(`${key}:leg${s}`, () => {
        const kx = len * 0.55, ky = len * 0.3;
        return [[G.box(thick, thick, Math.hypot(kx, ky)), DARK, [0, ky / 2, s * kx / 2], [-s * Math.atan2(ky, kx), 0, 0]],
          [G.ball(thick * 0.85, 0), color, [0, ky, s * kx]],
          [G.cone(thick * 0.8, hipY + ky, 5), BONE, [0, ky - (hipY + ky) / 2, s * (kx + len * 0.12)], [PI, 0, 0]]];
      }, false);
      hip.position.set(xs[i], hipY, s * hipZ); hip.userData.phase = (i + (s > 0 ? 1 : 0)) % 2 * PI; hip.userData.side = s;
      root3.add(hip); list.push(hip);
    }
    return list;
  }
  const walk = (list, w, moving, amp) => {
    for (const l of list) { const p = w + l.userData.phase; l.rotation.y = moving ? Math.cos(p) * 0.4 * (amp || 1) * l.userData.side : 0; l.rotation.x = moving ? -l.userData.side * Math.max(0, Math.sin(p)) * 0.35 : 0; }
  };

  const BUILD = {
    crawler(r) {
      const body = part('crawler', () => [[G.ball(0.42), '#c04a62', [0, 0, 0], null, [1.2, 0.75, 1]], [G.ball(0.36), '#7a2a48', [-0.45, 0.08, 0], null, [1.3, 0.9, 1]],
        [G.ball(0.26), '#d85a6a', [0.5, 0.02, 0]], [G.ball(0.07, 0), EYE, [0.72, 0.1, 0.12], null, null, true], [G.ball(0.07, 0), EYE, [0.72, 0.1, -0.12], null, null, true],
        ...[0, 1, 2].map((i) => [G.cone(0.08, 0.34, 5), BONE, [-0.2 - i * 0.24, 0.42 - i * 0.04, 0], [0, 0, 0.7]])]);
      body.position.y = 0.65; r.add(body);
      const jaws = [-1, 1].map((s) => { const j = part('crawler:jaw' + s, () => [[G.cone(0.07, 0.46, 5), BONE, [0.2, 0, -s * 0.03], [0, s * 0.35, -PI / 2]]]); j.position.set(0.62, 0.55, s * 0.17); r.add(j); return j; });
      const l = legs(r, 'crawler', '#c04a62', 3, [0.3, -0.05, -0.4], 0.6, 0.25, 0.75, 0.09);
      return (t, w, moving, e) => { walk(l, w, moving); body.position.y = 0.65 + Math.abs(Math.sin(w)) * 0.06; jaws.forEach((j, i) => { j.rotation.y = (i ? -1 : 1) * (0.15 + Math.sin(t * 9 + e.id) * 0.15); }); };
    },
    spitter(r) {
      const base = part('spitter', () => [[G.ball(0.45), '#8a3a86', [-0.1, 0.7, 0], null, [1.2, 0.85, 1]], [G.cone(0.2, 0.9, 6), '#6a2a68', [-0.75, 0.75, 0], [0, 0, 1.25]]]);
      const neck = part('spitter:neck', () => [[G.cyl(0.13, 0.2, 0.75, 6), '#a84a9c', [0.18, 0.36, 0], [0, 0, -0.45]], [G.ball(0.27), '#e06ad0', [0.42, 0.78, 0], null, [1.3, 0.9, 1]],
        [G.cone(0.13, 0.35, 6), BONE, [0.74, 0.7, 0], [0, 0, -PI / 2 - 0.3]], [G.ball(0.06, 0), EYE, [0.6, 0.9, 0.17], null, null, true], [G.ball(0.06, 0), EYE, [0.6, 0.9, -0.17], null, null, true]]);
      neck.position.set(0.15, 0.85, 0);
      const sac = part('spitter:sac', () => [[G.ball(0.3), '#d6ff3f', [0, 0, 0], null, null, true]]); sac.position.set(-0.3, 1.12, 0);
      r.add(base, neck, sac);
      const l = legs(r, 'spitter', '#8a3a86', 2, [0.2, -0.35], 0.65, 0.3, 0.7, 0.1);
      return (t, w, moving, e) => { walk(l, w, moving); const charge = Math.max(0, 1 - e.cool / 0.5); neck.rotation.z = charge * 0.45 + Math.sin(t * 2 + e.id) * 0.05; sac.scale.setScalar(1 + charge * 0.45 + Math.sin(t * 5) * 0.05); };
    },
    bomber(r) {
      const sac = part('bomber', () => [[G.ball(0.55), '#c86a1a'], [G.ball(0.2), '#fff0a0', [0.48, 0.1, 0], null, null, true],
        ...Array.from({ length: 9 }, (_, i) => { const a = i * 2.4, y = 0.45 - (i % 3) * 0.3; return [G.ball(0.13, 0), '#ffb02a', [Math.cos(a) * 0.5, y, Math.sin(a) * 0.5], null, null, true]; })]);
      sac.position.y = 0.8; r.add(sac);
      const l = legs(r, 'bomber', '#c86a1a', 2, [0.25, -0.25], 0.45, 0.3, 0.55, 0.08);
      return (t, w, moving, e) => { walk(l, w, moving, 1.3); const near = 1 + Math.sin(t * 16 + e.id) * 0.07; sac.scale.set(near, 2 - near, near); };
    },
    charger(r) {
      const body = part('charger', () => [[G.ball(0.6), '#a87a1a', [0, 0, 0], null, [1.35, 0.9, 1]], [G.ball(0.42), '#ffd23a', [0.75, 0.05, 0], null, [0.9, 1, 1.25]],
        [G.cone(0.2, 0.9, 6), BONE, [1.3, 0.3, 0], [0, 0, -PI / 2 + 0.35]], [G.cone(0.11, 0.55, 5), BONE, [0.95, -0.05, 0.45], [0.3, -0.35, -PI / 2]], [G.cone(0.11, 0.55, 5), BONE, [0.95, -0.05, -0.45], [-0.3, 0.35, -PI / 2]],
        [G.ball(0.08, 0), '#ff3a3a', [1.1, 0.2, 0.22], null, null, true], [G.ball(0.08, 0), '#ff3a3a', [1.1, 0.2, -0.22], null, null, true],
        ...[0, 1, 2, 3].map((i) => [G.cone(0.1, 0.45, 5), '#5a3a10', [0.25 - i * 0.32, 0.6 - i * 0.04, 0], [0, 0, 0.8]])]);
      body.position.y = 0.95; r.add(body);
      const l = legs(r, 'charger', '#a87a1a', 2, [0.45, -0.45], 0.8, 0.45, 0.8, 0.17);
      return (t, w, moving, e) => { walk(l, e.rush > 0 ? t * 24 : w, moving || e.rush > 0, 1.2); body.rotation.z = e.wind > 0 ? -0.3 : e.rush > 0 ? -0.15 : 0; };
    },
    ram(r) {
      const body = part('ram', () => [[G.ball(0.95), '#7a2a40', [0, 0, 0], null, [1.35, 0.85, 1.1]], [G.ball(0.55), '#c04860', [1.25, -0.1, 0]],
        ...[0, 1, 2].map((i) => [G.ball(0.8 - i * 0.08), '#4a1a30', [0.45 - i * 0.62, 0.4, 0], null, [0.55, 0.75, 1.3]]),
        [G.cone(0.24, 1.0, 6), BONE, [1.8, 0.1, 0.35], [0, -0.25, -PI / 2 + 0.4]], [G.cone(0.24, 1.0, 6), BONE, [1.8, 0.1, -0.35], [0, 0.25, -PI / 2 + 0.4]],
        [G.ball(0.1, 0), EYE, [1.72, 0, 0.2], null, null, true], [G.ball(0.1, 0), EYE, [1.72, 0, -0.2], null, null, true]]);
      body.position.y = 1.35; r.add(body);
      const l = legs(r, 'ram', '#7a2a40', 3, [0.8, 0, -0.8], 1.15, 0.7, 1.1, 0.26);
      return (t, w, moving) => { walk(l, w, moving, 0.8); body.position.y = 1.35 + Math.abs(Math.sin(w)) * 0.1; body.rotation.x = moving ? Math.sin(w) * 0.06 : 0; };
    },
    wisp(r) {
      const bell = part('wisp', () => [[G.ball(0.45), '#c03a70', [0, 0.1, 0], null, [1, 0.75, 1]], [G.ball(0.2), '#ff9ac0', [0.3, 0.05, 0], null, null, true], [G.ring(0.55, 0.05), '#ff5d8a', [0, 0, 0], [PI / 2, 0, 0], null, true]]);
      bell.position.y = 0.75; r.add(bell);
      const tails = Array.from({ length: 5 }, (_, i) => { const a = i / 5 * PI * 2, k = part('wisp:tail', () => [[G.cone(0.07, 0.8, 5), '#ff7aaa', [0, -0.4, 0], [PI, 0, 0]], [G.ball(0.05, 0), '#ffd0e0', [0, -0.82, 0], null, null, true]], false); k.position.set(Math.cos(a) * 0.28, 0.62, Math.sin(a) * 0.28); r.add(k); return k; });
      return (t, w, moving, e) => { const pulse = 1 + Math.sin(t * 5 + e.id) * 0.1; bell.scale.set(pulse, 2 - pulse, pulse); tails.forEach((k, i) => { k.rotation.x = Math.sin(t * 4 + i) * 0.25; k.rotation.z = -0.35 + Math.cos(t * 3 + i * 2) * 0.2; }); };
    },
    boss(r) {
      const body = part('boss', () => [[G.ball(1.55), '#4a1650', [0, 0, 0], null, [1.25, 1, 1.15]], [G.ball(0.9), '#a03a9a', [1.6, -0.2, 0]],
        ...[0, 1, 2, 3].map((i) => [G.ball(1.25 - i * 0.14), '#2a0a34', [0.7 - i * 0.8, 0.75, 0], null, [0.55, 0.8, 1.3]]),
        ...Array.from({ length: 7 }, (_, i) => [G.cone(0.24, 1.5 - Math.abs(i - 3) * 0.2, 6), BONE, [0.9 - i * 0.45, 2.0 - Math.abs(i - 2) * 0.1, (i % 2 ? 0.45 : -0.45)], [(i % 2 ? 0.4 : -0.4), 0, 0.45]]),
        ...[-1, 1].flatMap((s) => [[G.cone(0.34, 2.2, 6), BONE, [2.45, 0.2, s * 0.8], [s * 0.2, -s * 0.3, -PI / 2 + 0.55]], [G.ball(0.17, 0), EYE, [2.4, 0.05, s * 0.35], null, null, true], [G.ball(0.12, 0), EYE, [2.3, 0.4, s * 0.5], null, null, true]])]);
      body.position.y = 2.6; r.add(body);
      if (!cache.has('boss:core')) cache.set('boss:core', new T.IcosahedronGeometry(0.55, 1));
      const core = new T.Mesh(cache.get('boss:core'), new T.MeshBasicMaterial({ toneMapped: false, color: lin('#ff5ae0') })); core.userData.own = true; core.position.set(1.0, -1.0, 0); body.add(core);
      const l = legs(r, 'boss', '#a03a9a', 3, [1.3, 0, -1.3], 2.2, 1.2, 2.0, 0.42);
      return (t, w, moving, e) => {
        walk(l, w, moving, 0.7); body.position.y = 2.6 + Math.sin(t * 2) * 0.12; body.rotation.z = Math.max(0, 1 - e.stomp / 0.7) * 0.2;
        tint(core.material.color, e.enraged ? '#ff2a3a' : '#ff5ae0'); core.scale.setScalar(1 + Math.sin(t * (e.enraged ? 12 : 4)) * 0.2);
      };
    },
  };

  // 장막충: 등에 솟은 돛대 끝의 등불로 장막을 펴는 느린 갑각 생물. 장막이 꺼지면 등불이 식는다
  BUILD.veil = (r) => {
    const body = part('veil', () => [[G.ball(0.62), '#2c2458', [0, 0, 0], null, [1.3, 0.7, 1.15]], [G.ball(0.3), '#4a3c90', [0.82, -0.1, 0]],
      [G.ball(0.07, 0), '#c8b8ff', [1.08, -0.04, 0.12], null, null, true], [G.ball(0.07, 0), '#c8b8ff', [1.08, -0.04, -0.12], null, null, true],
      [G.cyl(0.07, 0.13, 1.25, 6), BONE, [-0.15, 0.85, 0], [0, 0, 0.12]],
      // 돛대를 감싸 오르는 갈빗대
      ...[-1, 1].flatMap((s) => [[G.cone(0.1, 1.2, 5), '#8a78d8', [-0.2, 0.75, s * 0.5], [-s * 0.45, 0, 0.1]], [G.cone(0.08, 0.8, 5), '#8a78d8', [-0.6, 0.5, s * 0.45], [-s * 0.6, 0, 0.6]]])]);
    body.position.y = 0.85; r.add(body);
    if (!cache.has('veil:lamp')) cache.set('veil:lamp', new T.OctahedronGeometry(0.26));
    const lamp = new T.Mesh(cache.get('veil:lamp'), new T.MeshBasicMaterial({ toneMapped: false, color: lin('#b89aff') })); lamp.userData.own = true; lamp.position.set(-0.23, 1.65, 0); lamp.scale.y = 1.4; body.add(lamp);
    const halo = part('veil:halo', () => [[G.ring(0.5, 0.035), '#b89aff', [0, 0, 0], [PI / 2, 0, 0], null, true], ...[0, 1, 2].map((i) => [G.ball(0.07, 0), '#e8dcff', [Math.cos(i * 2.09) * 0.5, 0, Math.sin(i * 2.09) * 0.5], null, null, true])], false);
    halo.position.copy(lamp.position); body.add(halo);
    const l = legs(r, 'veil', '#4a3c90', 3, [0.45, 0, -0.45], 0.75, 0.42, 0.85, 0.1);
    return (t, w, moving, e) => {
      const on = e.veilOff <= 0;
      walk(l, w, moving, 0.7); body.position.y = 0.85 + Math.abs(Math.sin(w)) * 0.05;
      halo.visible = on; halo.rotation.y = t * 2; halo.rotation.z = Math.sin(t * 1.3 + e.id) * 0.3;
      lamp.rotation.y = t * 1.5; tint(lamp.material.color, on ? '#b89aff' : '#4a4466');
    };
  };

  // 수정 거상: 떠 있는 결정체 거인
  BUILD.colossus = (r) => {
    const body = part('colossus', () => [[G.oct(1.4), '#3a3a8a', [0, 0, 0], null, [1, 1.5, 1.2]], [G.oct(0.6), '#8fa8ff', [0.2, 2.5, 0], null, [1, 1.3, 1]],
      [G.ball(0.18, 0), '#ffffff', [0.72, 2.6, 0.22], null, null, true], [G.ball(0.18, 0), '#ffffff', [0.72, 2.6, -0.22], null, null, true],
      ...[-1, 1].flatMap((s) => [[G.oct(0.75), '#6a5ad0', [0, 1.3, s * 2.1], [s * 0.4, 0, 0], [1, 1.4, 1]], [G.oct(0.55), '#b88aff', [0.4, -0.6, s * 2.5], [-s * 0.2, 0, 0], [1, 2.2, 1]]]),
      [G.cone(0.9, 2.2, 5), '#24245a', [0, -2.6, 0], [PI, 0, 0]]]);
    body.position.y = 3.6; r.add(body);
    const core = new T.Mesh(cache.get('boss:core') || cache.set('boss:core', new T.IcosahedronGeometry(0.55, 1)).get('boss:core'), new T.MeshBasicMaterial({ toneMapped: false, color: lin('#8ff0ff') }));
    core.userData.own = true; core.position.set(1.35, 0, 0); body.add(core);
    const orbit = new T.Group(); body.add(orbit);
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2, s = part('colossus:shard', () => [[G.oct(0.28), '#aee8ff', [0, 0, 0], null, [1, 2.4, 1], true]], false); s.position.set(Math.cos(a) * 3.1, Math.sin(a * 2) * 0.5, Math.sin(a) * 3.1); orbit.add(s); }
    if (!cache.has('colossus:dome')) cache.set('colossus:dome', new T.IcosahedronGeometry(3.6, 2));
    const dome = new T.Mesh(cache.get('colossus:dome'), new T.MeshBasicMaterial({ toneMapped: false, color: lin('#8fe8ff'), transparent: true, opacity: 0.22, blending: T.AdditiveBlending, depthWrite: false }));
    dome.userData.own = true; body.add(dome);
    return (t, w, moving, e) => {
      body.position.y = 3.6 + Math.sin(t * 1.6) * 0.35; orbit.rotation.y = t * (e.enraged ? 2.4 : 0.9);
      tint(core.material.color, e.enraged ? '#ff5a8a' : '#8ff0ff'); core.scale.setScalar(1 + Math.sin(t * 5) * 0.2);
      dome.visible = e.shield > 0;
    };
  };

  function enemy(type) {
    const r = new T.Group(), animate = BUILD[type](r);
    return { root: r, animate };
  }
  root.NF_FPS_MODELS = { enemy, types: Object.keys(BUILD) };
})(window);
