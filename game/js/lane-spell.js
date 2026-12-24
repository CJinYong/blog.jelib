/* 성운 전선 — 세 번째 지휘관들의 기술 모양: 연막, 치유의 꽃, 숲, 중력 구덩이, 강하 캡슐, 별, 지목 표시. 전투 상태를 보고 그리기만 한다 */
(function (root) {
  'use strict';
  const T = root.THREE, M = root.NF_MODELS, G = M.G, TAU = Math.PI * 2, PI = Math.PI, cache = {};
  const ring = (n, f, off) => Array.from({ length: n }, (_, i) => f(i / n * TAU + (off || 0), i)).flat();
  // 부품을 합친 모양은 한 번만 만든다
  function make(key, build) {
    const g = cache[key] || (cache[key] = M.merge(build())), out = new T.Group();
    if (g.solid) { const m = new T.Mesh(g.solid, M.skinMat); m.castShadow = true; out.add(m); } if (g.glow) out.add(new T.Mesh(g.glow, M.glowMat)); return out;
  }
  const SHAPE = {
    bloom: () => make('bloom', () => [[G.limb([0, 0, 0], [0, 24, 0], 3, 2), '#3f6a2a'], ...ring(5, (a) => [[G.limb([Math.cos(a) * 4, 1, Math.sin(a) * 4], [Math.cos(a) * 22, 6, Math.sin(a) * 22], 1.8, 0.4), '#5f8f34']]),
      ...ring(8, (a, i) => { const r = i % 2 ? 11 : 13; return [[G.ball(8, 1), i % 2 ? '#e58fd0' : '#f7d9ee', [Math.cos(a) * r, 27 + (i % 2) * 2.4, Math.sin(a) * r], [0, -a, 0.5], [1, 0.22, 0.62]]]; }), ...ring(6, (a) => [[G.ball(6, 1), '#ffeef8', [Math.cos(a) * 6, 31, Math.sin(a) * 6], [0, -a, 0.9], [1, 0.24, 0.6]]], 0.3), [G.ball(4.6, 2), '#ffe27a', [0, 32, 0], null, null, true], ...ring(5, (a) => [[G.ball(1.1, 0), '#fff6c0', [Math.cos(a) * 4, 37, Math.sin(a) * 4], null, null, true]])]),
    // 아군을 낫게 하는 숲: 안쪽으로 굽은 뿌리들과 새싹
    grove: () => make('grove', () => [...ring(9, (a, i) => { const c = Math.cos(a), s = Math.sin(a), r = 104 + (i % 3) * 8, h = 34 + (i % 2) * 14; return [[G.limb([c * r, 0, s * r], [c * (r - 6), h * 0.6, s * (r - 6)], 6, 4.4), i % 2 ? '#5a4632' : '#6b5338'], [G.limb([c * (r - 6), h * 0.6, s * (r - 6)], [c * (r - 32), h, s * (r - 32)], 4.4, 0.5), i % 2 ? '#6b5338' : '#5a4632'], [G.blob(5, 0.14, i, 1), i % 2 ? '#7da23e' : '#5f8f34', [c * (r - 7), h * 0.62, s * (r - 7)], null, [1.2, 0.7, 1.2]]]; }),
      ...ring(7, (a, i) => { const r = 30 + (i % 3) * 24, x = Math.cos(a) * r, z = Math.sin(a) * r; return [[G.limb([x, 0, z], [x + 1, 9, z], 1, 0.6), '#4a7a2c'], [G.ball(4, 1), '#7da23e', [x + 4, 9, z], [0, 0, 0.5], [1, 0.3, 0.6]], [G.ball(4, 1), '#6a9634', [x - 3, 10, z], [0, 0, -0.5], [1, 0.3, 0.6]], [G.ball(1.4, 1), '#b8ffb0', [x + 1, 12, z], null, null, true]]; }, 0.4)]),
    pod: () => make('pod', () => [[new T.CylinderGeometry(11, 15, 40, 8), '#3f5878', [0, 24, 0]], [new T.CylinderGeometry(5, 11, 10, 8), '#2b3547', [0, 49, 0]], [new T.CylinderGeometry(15.4, 15.4, 5, 8), '#e0a03a', [0, 10, 0]], [new T.CylinderGeometry(9, 13, 6, 8), '#232838', [0, 2, 0]], ...ring(4, (a) => [[G.box(9, 24, 2), '#55708f', [Math.cos(a) * 13.4, 25, Math.sin(a) * 13.4], [0, PI / 2 - a, 0]], [G.box(5, 2.4, 1), '#8fe9ff', [Math.cos(a) * 14.8, 30, Math.sin(a) * 14.8], [0, PI / 2 - a, 0], null, true], [G.box(1.6, 16, 9), '#2b3547', [Math.cos(a + PI / 4) * 16, 12, Math.sin(a + PI / 4) * 16], [0, -a - PI / 4, 0.2]]])]),
    star: () => make('star', () => [[G.ball(15, 1), '#fff3cf', null, null, null, true], ...ring(5, (a) => [[G.shard(4, 26, 4, 0.4), '#c99bff', [Math.cos(a) * 14, Math.sin(a) * 14, 0], [0, 0, a - PI / 2], null, true]])]),
  };

  function create(o) {
    const { scene, fx, X, Z, C, TEAM } = o, live = new Map(), rests = []; let turn = 0;
    const flat = (geo, color, k) => { const m = new T.Mesh(geo, fx.glow(color, k)); m.rotation.x = -PI / 2; return m; };
    const torus = new T.TorusGeometry(1, 0.035, 5, 44), hole = new T.MeshBasicMaterial({ color: '#07020f', fog: false }), tick = new T.CircleGeometry(1, 3), halo = new T.RingGeometry(0.88, 1, 40);
    const drop = (k) => { const g = live.get(k); if (g) { scene.remove(g); g.traverse((m) => { if (m.isMesh && m.material !== M.skinMat && m.material !== M.glowMat && m.material !== hole) m.material.dispose(); }); live.delete(k); } };
    const keep = (key, build) => { let g = live.get(key); if (!g) { g = build(); scene.add(g); live.set(key, g); } g.userData.seen = turn; return g; };
    const spark = (x, y, z, q) => fx.spark.emit(Object.assign({ x, y, z, power: 1.5 }, q)), many = (n, f) => { for (let i = Math.floor(n + Math.random()); i > 0; i--) f(Math.random() * TAU, Math.sqrt(Math.random())); };

    const ZONE = {
      smoke: { disc: '#5a6472', dim: 0.34, col: '#c4d0e0', draw(q, x, z, k, dt) { many(dt * 85, (a, d) => fx.smoke.emit({ x: x + Math.cos(a) * d * q.r * 0.86, y: 6 + Math.random() * 26, z: z + Math.sin(a) * d * q.r * 0.86, vx: Math.cos(a + 1.6) * 14, vy: 7 + Math.random() * 9, vz: Math.sin(a + 1.6) * 14, life: 1.7, size: 46, grow: 40, color: Math.random() < 0.5 ? '#b8c2d0' : '#8792a2', alpha: 0.52 * k })); } },
      bloom: { disc: '#2f7a3a', dim: 0.3, col: '#a8ff8a', draw(q, x, z, k, dt, time) {
        const g = keep(q, SHAPE.bloom); g.position.set(x, 0, z); g.scale.setScalar(Math.max(0.01, k * (1.05 + Math.sin(time * 4) * 0.04))); g.rotation.y = time * 0.3;
        many(dt * 34, (a, d) => spark(x + Math.cos(a) * d * q.r, 4, z + Math.sin(a) * d * q.r, { vy: 34 + Math.random() * 40, life: 1.1, size: 8, color: Math.random() < 0.3 ? '#ffb8e8' : '#a8ff8a' }));
      } },
      grove: { disc: '#22562c', dim: 0.36, col: '#8dffb0', draw(q, x, z, k, dt) {
        const g = keep(q, SHAPE.grove), s = q.r / 140; g.position.set(x, (k - 1) * 50, z); g.scale.setScalar(s);
        many(dt * 40, (a, d) => spark(x + Math.cos(a) * d * q.r, 4, z + Math.sin(a) * d * q.r, { vy: 26 + Math.random() * 34, life: 1.2, size: 8, color: Math.random() < 0.3 ? '#e8ffb0' : '#8dffb0' }));
      } },
      pull: { disc: '#1b0b3a', dim: 0.6, col: '#c99bff', draw(q, x, z, k, dt, time) {
        const g = keep(q, () => { const out = new T.Group(), core = new T.Mesh(fx.geo.ball, hole); out.add(core); for (const [r, c, t] of [[34, '#c99bff', 0.35], [50, '#7f6bff', -0.25], [26, '#fff3cf', 0.6]]) { const m = new T.Mesh(torus, fx.glow(c, 0.85)); m.scale.setScalar(r); m.rotation.x = PI / 2 + t; m.userData.v = 4 + 60 / r; out.add(m); } return out; });
        g.position.set(x, 36, z); g.scale.setScalar(Math.max(0.01, k)); g.children[0].scale.setScalar(17 + Math.sin(time * 9) * 1.2); g.children.forEach((m, i) => { if (i) { m.rotation.z = time * m.userData.v; m.rotation.y = Math.sin(time * 1.4 + i * 2) * 0.25; } });
        many(dt * 110, (a) => { const d = q.r * (0.55 + Math.random() * 0.45), v = 190; spark(x + Math.cos(a) * d, 8 + Math.random() * 40, z + Math.sin(a) * d, { vx: -Math.cos(a) * v - Math.sin(a) * v * 0.7, vy: (30 - Math.random() * 30), vz: -Math.sin(a) * v + Math.cos(a) * v * 0.7, life: 0.42, size: 11, color: Math.random() < 0.3 ? '#ffffff' : '#c99bff', power: 1.7 }); });
      } },
    };

    // 떨어지는 것: 강하 캡슐과 별
    function fall(p, dt) {
      const k = Math.max(0, p.t) / p.t0, x = X(p.x), z = Z(p.y);
      if (p.look === 'drop') { const y = 720 * k * (0.35 + 0.65 * k), g = keep(p, SHAPE.pod); g.position.set(x, y, z); many(dt * 90, (a) => spark(x + Math.cos(a) * 9, y + 2, z + Math.sin(a) * 9, { vx: Math.cos(a) * 34, vy: 130 + Math.random() * 90, vz: Math.sin(a) * 34, life: 0.4, size: 17, color: Math.random() < 0.4 ? '#fff0c0' : '#ff9a3a', power: 1.8 })); if (Math.random() < dt * 30) fx.puff(x, y + 50, z, '#6a6f7c', 1, { size: 20, grow: 46, rise: 30, life: 1.1, alpha: 0.35 }); }
      else if (p.look === 'star' && p.t < 0.55) { const q = p.t / 0.55, px = x - 230 * q, py = 12 + 560 * q, pz = z - 90 * q, g = keep(p, SHAPE.star); g.position.set(px, py, pz); g.rotation.z += dt * 9; many(dt * 150, () => spark(px + Math.random() * 14 - 7, py + Math.random() * 14 - 7, pz, { vx: -150 - Math.random() * 60, vy: 330, vz: -60, life: 0.34, size: 17, color: Math.random() < 0.4 ? '#fff3cf' : '#c99bff', power: 1.7 })); }
    }

    /* 터질 때 */
    const BLAST = {
      drop(f, x, z, col) { fx.explosion(x, z, f.r * 0.5, '#ffb35a'); fx.shockwave(x, z, f.r * 1.15, col, 0.55); fx.shockwave(x, z, f.r * 0.7, '#ffffff', 0.35); fx.chunks.throw(x, 6, z, '#55506a', 26, 210, 6); fx.puff(x, 5, z, '#7d786e', 16, { size: 28, grow: 60, spread: f.r * 0.5, speed: 90, rise: 16, life: 1.4, alpha: 0.5 }); fx.scorch.put(x, z, f.r * 1.8, 16); fx.jolt(13); const g = SHAPE.pod(); g.position.set(x, 0, z); g.rotation.set(0.04, 0.6, -0.07); scene.add(g); rests.push({ g, t: 2.6 }); },
      grove(f, x, z) { fx.shockwave(x, z, f.r, '#8dffb0', 0.6); fx.shockwave(x, z, f.r * 0.6, '#e8ffb0', 0.4); fx.chunks.throw(x, 4, z, '#4a4236', 26, 190, 5.4); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, px = x + Math.cos(a) * f.r * 0.72, pz = z + Math.sin(a) * f.r * 0.72; fx.puff(px, 4, pz, '#5a5244', 2, { size: 18, grow: 38, spread: 8, speed: 30, rise: 18, life: 1, alpha: 0.5 }); fx.burst(px, 6, pz, '#8dffb0', 7, 130, 0.7, 260, 9); } fx.scorch.put(x, z, f.r * 1.9, 10); fx.jolt(8); },
      star(f, x, z) { fx.shockwave(x, z, f.r * 1.1, '#fff3cf', 0.42); fx.shockwave(x, z, f.r * 0.7, '#c99bff', 0.55); fx.flash(x, 26, z, '#fff3cf', f.r * 2.4, 0.2); fx.burst(x, 14, z, '#fff3cf', 26, 190, 0.6, 160, 11); fx.spikes(x, z, 7, f.r * 0.6, '#9a55ff', 40); fx.scorch.put(x, z, f.r * 1.7, 10); fx.jolt(7); },
    };
    /* 쓰는 순간 */
    function cast(f, x, z, col) {
      if (f.look === 'smoke') { fx.puff(x, 8, z, '#9aa4b4', 26, { size: 40, grow: 80, spread: f.r * 0.5, speed: 110, rise: 20, life: 1.6, alpha: 0.5 }); fx.shockwave(x, z, f.r, '#dfe6f2', 0.45); fx.burst(x, 10, z, '#ffe0a8', 12, 140, 0.3, 120, 9); }
      else if (f.look === 'bloom') { fx.shockwave(x, z, f.r, '#a8ff8a', 0.6); fx.burst(x, 26, z, '#ffb8e8', 34, 140, 0.9, 120, 10); fx.flash(x, 26, z, '#c8ffb0', 130, 0.24); }
      else if (f.look === 'pull') { fx.shockwave(x, z, f.r * 1.1, '#7f6bff', 0.5); fx.flash(x, 36, z, '#c99bff', 190, 0.24); fx.jolt(5); }
      else if (f.look === 'wall') { for (const s of [-44, 0, 44]) { fx.chunks.throw(x, 4, z + s, '#4a4236', 8, 150, 5); fx.puff(x, 4, z + s, '#5a5244', 5, { size: 20, grow: 40, spread: 12, speed: 36, rise: 18, life: 1, alpha: 0.5 }); fx.burst(x, 8, z + s, '#c8f531', 9, 120, 0.5, 260, 8); } fx.jolt(5); }
      else fx.shockwave(x, z, f.r, col, 0.5);
    }
    // 지목: 발밑의 조준 고리와 머리 위 화살표
    const marks = [];
    function mark(list, time) {
      list.forEach((e, i) => {
        let g = marks[i]; if (!g) { g = marks[i] = new T.Group(); const r = flat(halo, '#ffb347', 0.95); r.position.y = 3; g.add(r); for (let n = 0; n < 4; n++) { const t = flat(tick, '#ffb347', 1); t.position.set(Math.cos(n * PI / 2) * 1.06, 3.2, Math.sin(n * PI / 2) * 1.06); t.rotation.z = -n * PI / 2 + PI; t.scale.setScalar(0.24); g.add(t); } const tip = new T.Mesh(G.oct(1), fx.glow('#ffb347', 0.95)); g.add(tip); scene.add(g); }
        const s = (e.r + 15) * (1 + Math.sin(time * 8) * 0.05), h = 58 + e.r * 1.6 + Math.sin(time * 6) * 4; g.visible = true; g.position.set(X(e.x), 0, Z(e.y)); g.rotation.y = time * 1.6; g.children.forEach((m, n) => { if (n === 0) m.scale.setScalar(s); else if (n < 5) { m.position.x = Math.cos((n - 1) * PI / 2) * s * 1.06; m.position.z = Math.sin((n - 1) * PI / 2) * s * 1.06; m.scale.setScalar(s * 0.24); } else { m.position.y = h; m.scale.set(4.4, 8, 4.4); } });
      });
      for (let i = list.length; i < marks.length; i++) marks[i].visible = false;
    }

    return {
      zone: (q) => ZONE[q.look], fall, cast, blast: (f) => BLAST[f.look], marks: mark,
      begin() { turn++; },
      end(dt) { for (const [k, g] of [...live]) if (g.userData.seen !== turn) drop(k); for (let i = rests.length - 1; i >= 0; i--) { const r = rests[i]; r.t -= dt; if (r.t < 0.7) r.g.position.y = -62 * (1 - Math.max(0, r.t) / 0.7); if (r.t <= 0) { scene.remove(r.g); rests.splice(i, 1); } } },
      reset() { for (const k of [...live.keys()]) drop(k); for (const r of rests) scene.remove(r.g); rests.length = 0; for (const m of marks) m.visible = false; },
    };
  }
  root.NF_SPELL = { create };
})(window);
