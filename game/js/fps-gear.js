/* 최전선 — 전장마다 다른 장치의 규칙. 화면과 무관하며 Node에서도 실행된다. 쓰는 규칙 함수(R)는 fps-sim.js 가 넘겨준다.
   평원 battery: 버려진 자동 포대. 곁에 서 있는 쪽이 차지한다 / 협곡 vent: 정해진 때마다 솟는 용암 / 도심 coil: 쏘거나 터뜨리면 방전하는 변압기
   셋 다 나, 병사, 적을 가리지 않는다. 항구 light: 곁에 서면 보는 쪽을 비추는 탐조등 (fps-harbor.js) */
(function (root) {
  'use strict';
  const HARBOR = typeof module !== 'undefined' && module.exports ? require('./fps-harbor.js') : root.NF_FPS_HARBOR;
  const PLACES = {
    harbor: HARBOR.PLACE,
    field: { kind: 'battery', at: [[-4.5, -18], [4.5, -50], [-4.5, -84], [4.5, -118]] },
    canyon: { kind: 'vent', at: [[1.5, -20], [-2.5, -29], [2, -39], [-1, -56], [0.5, -65.5], [-1, -80], [0.5, -97.5], [1, -114]] },
    city: { kind: 'coil', at: [[-5.6, -25, 0], [8, -15], [4, -52, 1], [-4, -66, 2], [6.4, -84, 3], [2, -103], [-4, -118]] },
  };
  const BATTERY = { r: 4, fix: 2.6, solid: 1.1, range: 27, rate: 0.42, dmg: 17, full: 34, rest: 14, shell: { r: 2.6, t: 1.5, dmg: 20, every: 3.2, n: 6 } };
  const VENT = { r: 2.7, idle: 9, warn: 1.9, quick: 0.9, hot: 2, dmg: 24, tick: 9, hit: 95, burn: 34 };
  const COIL = { r: 5.6, y: 2.1, size: 0.85, solid: 0.5, warn: 1, rest: 15, dmg: 24, hit: 95, stun: 1.9 };

  // 새 판의 장치들
  function place(mapKey, map) {
    const p = PLACES[mapKey]; if (!p) return [];
    return p.at.map(([x, z, q], i) => p.kind === 'light' ? HARBOR.lightAt(i, x, z) : p.kind === 'battery' ? { kind: 'battery', id: i, x, z, own: 0, fix: 0, ammo: 0, full: BATTERY.full, cool: 0, rest: 0, aim: Math.PI / 2, state: 'idle', t: 0, solid: BATTERY.solid, r: BATTERY.r }
      : p.kind === 'vent' ? { kind: 'vent', id: i, x, z, state: 'idle', t: 5 + (i * 3.7) % 9, max: VENT.idle, tick: 0, r: VENT.r } : { kind: 'coil', id: i, x, y: COIL.y, z, state: 'ready', t: 0, max: 1, pool: q == null ? null : map.pools[q], solid: COIL.solid, r: COIL.r });
  }
  // 변압기를 건드린다. 차오른 것만 반응한다
  function shock(g, s) { if (s.kind !== 'coil' || s.state !== 'ready') return false; s.state = 'warn'; s.t = s.max = COIL.warn; g.ev.push({ type: 'gear', what: 'charge', kind: 'coil', x: s.x, y: s.y, z: s.z }); return true; }

  function make(R) {
    const { ev, hitEnemy, hurtPlayer } = R, near = (a, s, r) => Math.hypot(a.x - s.x, a.z - s.z) < r;
    const force = (g, n = g.wave + (g.op ? g.op.deep : 0)) => (1 + n * 0.14 + n * n * 0.008) * (1 + 0.4 * (g.gearLv || 0)); // 웨이브와 장치 강화에 따라 세진다
    const strike = (g, e, dmg) => { if (e.hp > 0) hitEnemy(g, e, dmg * force(g) * (e.type === 'boss' ? 0.7 : 1), false, false, null, 'gear'); };
    const says = (g, s, what) => ev(g, 'gear', { what, kind: s.kind, x: s.x, y: s.y || 1.5, z: s.z, r: s.r, pool: s.pool || null });

    function battery(g, s, dt) {
      const p = g.p; if (s.rest > 0) { s.rest -= dt; s.fix = 0; return; }
      const mine = (!p.dead && p.y < 1.5 && near(p, s, BATTERY.r) ? 1 : 0) + Math.min(0.6, g.allies.filter((a) => a.hp > 0 && near(a, s, BATTERY.r)).length * 0.2), foes = g.enemies.filter((e) => e.hp > 0 && !e.scout && !e.under && e.y < 1 && near(e, s, BATTERY.r)).length;
      const pull = mine && !foes ? mine : foes && !mine ? -Math.min(1, foes * 0.3) : 0, was = s.fix; s.pull = pull; if (s.own !== Math.sign(pull) || Math.abs(s.fix) < 1) s.fix = Math.max(-1, Math.min(1, s.fix + pull * dt / BATTERY.fix));
      if (s.own && s.own * s.fix <= 0) { s.own = 0; s.ammo = 0; says(g, s, 'loose'); }
      if (!s.own && Math.abs(s.fix) >= 1 && Math.abs(was) < 1) { s.own = s.fix > 0 ? 1 : -1; s.full = s.own > 0 ? ((g.op && g.op.def.ammo) || BATTERY.full) + 10 * (g.gearLv || 0) : BATTERY.shell.n; s.ammo = s.full; s.cool = s.own > 0 ? 0.3 : 1.2; says(g, s, s.own > 0 ? 'own' : 'lost'); if (s.own > 0) g.stats.fixed++; }
      s.cool -= dt; if (!s.own || s.cool > 0) return;
      if (s.own > 0) {
        let t = null, bd = BATTERY.range; for (const e of g.enemies) { const d = Math.hypot(e.x - s.x, e.z - s.z); if (e.hp > 0 && !e.under && d < bd) { bd = d; t = e; } } if (!t) return;
        s.cool = BATTERY.rate; s.ammo--; s.aim = Math.atan2(-(t.z - s.z), t.x - s.x); ev(g, 'bolt', { x: s.x, y: 2.2, z: s.z, tx: t.x, ty: t.y + t.h * 0.5, tz: t.z, turret: true, site: s.id }); strike(g, t, BATTERY.dmg);
      } else {
        // 적이 차지하면 가장 가까운 우리 편의 발밑을 예고하고 쏜다
        const q = BATTERY.shell; let t = !p.dead && near(p, s, 34) ? p : null; if (!t) for (const a of g.allies) if (a.hp > 0 && near(a, s, 30)) { t = a; break; } if (!t) return;
        s.cool = q.every; s.ammo--; s.aim = Math.atan2(-(t.z - s.z), t.x - s.x); g.hazards.push({ kind: 'shell', x: t.x, z: t.z, r: q.r, t: q.t, max: q.t, dmg: q.dmg, sx: s.x, sz: s.z }); says(g, s, 'shell');
      }
      if (s.ammo <= 0) { s.own = 0; s.fix = 0; s.rest = BATTERY.rest; says(g, s, 'empty'); }
    }

    function vent(g, s, dt) {
      s.t -= dt;
      if (s.state === 'hot') {
        s.tick -= dt; if (s.tick <= 0) { const first = s.first; s.first = false; s.tick = 0.5; burn(g, s, first); }
        if (s.t <= 0) { s.state = 'idle'; s.t = s.max = VENT.idle; }
      } else if (s.t <= 0) { if (s.state === 'idle') { s.state = 'warn'; s.t = s.max = VENT.warn; says(g, s, 'warn'); } else { s.state = 'hot'; s.t = s.max = VENT.hot; s.first = true; s.tick = 0; says(g, s, 'erupt'); } }
    }
    function burn(g, s, first) {
      const p = g.p; if (!p.dead && p.y < 2.5 && near(p, s, s.r)) hurtPlayer(g, first ? VENT.dmg : VENT.tick, s.x, s.z, 'vent');
      for (const a of g.allies) if (a.hp > 0 && near(a, s, s.r)) a.hp -= first ? VENT.dmg : VENT.tick;
      for (const e of g.enemies) if (e.y < 4 && !e.under && near(e, s, s.r + e.r * 0.5)) strike(g, e, first ? VENT.hit : VENT.burn);
    }

    const wet = (s, a, r) => near(a, s, COIL.r + r) || (s.pool && Math.hypot(a.x - s.pool.x, a.z - s.pool.z) < s.pool.r + 0.6 + r);
    function coil(g, s, dt) {
      if (s.state === 'ready') return; s.t -= dt; if (s.t > 0) return;
      if (s.state === 'rest') { s.state = 'ready'; says(g, s, 'ready'); return; }
      s.state = 'rest'; s.t = s.max = COIL.rest; says(g, s, 'zap'); const p = g.p;
      if (!p.dead && p.y < 1.5 && wet(s, p, 0)) hurtPlayer(g, COIL.dmg, s.x, s.z, 'coil'); for (const a of g.allies) if (a.hp > 0 && wet(s, a, 0)) a.hp -= COIL.dmg;
      for (const e of g.enemies) {
        if (e.hp <= 0 || e.scout) continue; if (e.under && wet(s, e, 0)) R.unearth(g, e); if (e.type === 'boss') { if (near(e, s, 10)) { strike(g, e, COIL.hit); R.jolt(g, e); } continue; }
        if (!wet(s, e, e.r * 0.5)) continue; strike(g, e, COIL.hit); if (e.hp > 0) e.held = Math.max(e.held, COIL.stun + 0.3 * (g.gearLv || 0));
      }
    }

    const LIGHT = HARBOR.makeLight(R), STEP = { battery, vent, coil, light: LIGHT.step };
    function step(g, dt) {
      for (const s of g.sites) STEP[s.kind](g, s, dt);
      if (g.mapKey === 'city') for (const q of g.shots) if (q.kind === 'enemy') for (const s of g.sites) if (s.state === 'ready' && Math.hypot(q.x - s.x, q.y - s.y, q.z - s.z) < 1.1) { shock(g, s); q.life = 0; }
    }
    // 폭발이 닿은 장치: 분출구는 일찍 솟고 변압기는 방전한다
    function blast(g, x, z, radius) { for (const s of g.sites) { const d = Math.hypot(s.x - x, s.z - z); if (s.kind === 'coil' && d < radius + 0.6) shock(g, s); else if (s.kind === 'vent' && s.state === 'idle' && s.t > VENT.quick && s.t < VENT.idle - 1.5 && d < radius * 0.6 + s.r) { s.state = 'warn'; s.t = s.max = VENT.quick; says(g, s, 'warn'); } } }
    // 총알이 닿은 변압기. reach 는 탄이 멈춘 거리
    function shot(g, o, d, reach) { for (const s of g.sites) if (s.state === 'ready' && s.kind === 'coil') { const t = R.raySphere(o, d, s.x, s.y, s.z, COIL.size); if (t >= 0 && t < reach) shock(g, s); } }
    // 적이 차지한 포대의 포격이 떨어진다
    function land(g, h) {
      const p = g.p; ev(g, 'boom', { x: h.x, y: 0.4, z: h.z, r: h.r }); if (!p.dead && p.y < 0.9 && near(p, h, h.r)) hurtPlayer(g, h.dmg, h.sx, h.sz, 'shell');
      for (const a of g.allies) if (a.hp > 0 && near(a, h, h.r)) a.hp -= h.dmg; for (const e of g.enemies) if (e.y < 2 && near(e, h, h.r + e.r * 0.5)) strike(g, e, 40);
    }
    // 지금 자리가 위험하면 피할 방향, 아니면 null (자동 조종과 시험이 쓴다)
    function escape(g) {
      const p = g.p; for (const s of g.sites) { if ((s.state !== 'warn' && s.state !== 'hot') || s.max - s.t < 0.35) continue; const from = s.kind === 'vent' ? near(p, s, s.r + 0.6) && s : s.kind === 'coil' && (near(p, s, s.r + 0.6) ? s : wet(s, p, 0.6) && s.pool); if (from) { const x = p.x - from.x, z = p.z - from.z; return Math.hypot(x, z) < 0.2 ? { x: p.x > 0 ? -1 : 1, z: 0.6 } : { x, z }; } } return null;
    }
    // 자동 조종이 쓸 만한 장치: 적이 모인 변압기는 쏘고, 비어 있는 포대는 가서 고친다
    function chance(g) {
      const p = g.p; if (p.dead) return null; for (const s of g.sites) {
        if (s.kind === 'light') { const c = LIGHT.chance(g, s); if (c) return c; continue; }
        const d = Math.hypot(s.x - p.x, s.z - p.z);
        if (s.kind === 'coil' && s.state === 'ready' && d > COIL.r + 1.5 && d < 40 && !(s.pool && wet(s, p, 1)) && g.enemies.filter((e) => e.hp > 0 && e.type !== 'boss' && e.y < 3 && !e.under && wet(s, e, 0)).length >= 3) return { shoot: s };
        if (s.kind === 'battery' && s.own < 1 && s.rest <= 0 && d < 15 && !g.enemies.some((e) => e.hp > 0 && near(e, s, 9))) return { go: s };
      } return null;
    }
    return { step, blast, shot, land, escape, chance };
  }
  const api = { PLACES, BATTERY, VENT, COIL, place, shock, make };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NF_FPS_GEAR = api;
})(typeof window !== 'undefined' ? window : globalThis);
