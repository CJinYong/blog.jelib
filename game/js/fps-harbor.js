/* 최전선 — 네 번째 전장 「서리 항구」의 규칙: 자리 배치, 탐조등, 얼음고둥, 빙하 가오리. 화면과 무관하며 Node에서도 실행된다.
   쓰는 규칙 함수(R)는 fps-foes.js 와 fps-gear.js 가 넘겨준다 */
(function (root) {
  'use strict';
  const { ko } = typeof module !== 'undefined' && module.exports ? require('./fps-lang.js') : root.NF_FPS_LANG;
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), round = (list) => list.map(([x, z, r]) => ({ x, z, r }));

  /* ---------------- 전장 ---------------- */
  // 바위 자리에는 뭍으로 끌어 올린 부표, 웅덩이는 깨진 얼음 구멍. burn: 구멍에 빠졌을 때의 까닭
  const MAP = {
    name: ko('서리 항구'), giant: 1.05, burn: 'icewater',
    rocks: round([[-5.5, -12, 1.4], [4.5, -31, 1.5], [3, -57, 1.5], [-6, -63, 1.4], [-4.5, -86, 1.5], [6.5, -96, 1.4], [4, -114, 1.5]]),
    pools: round([[-0.5, -20, 2.4], [-8, -27, 2.8], [7.5, -50, 2.8], [-1, -74, 2.5], [8.5, -84, 2.7], [-8, -95, 2.6], [0, -106, 2.4]]),
  };
  /* ---------------- 탐조등 ----------------
     곁에 서면 켜지고 내가 보는 쪽을 비춘다. 떠난 뒤에도 데운 만큼은 그쪽을 계속 비춘다.
     빛줄기 안의 적은 느려지고 더 크게 다치며, 장막과 얼음 껍데기가 녹고 얼음 밑의 것이 떠오른다. 비워 두면 적이 다가와 부순다 */
  const LIGHT = { r: 3, y: 2.7, solid: 0.7, len: 38, wide: 1.7, flare: 0.045, turn: 3.2, warm: 0.6, fill: 3.4, full: 11, near: 2.4, bite: 2.6, rest: 11, slow: 0.55, hurt: 1.2 };
  const PLACE = { kind: 'light', at: [[7, -13], [-7, -42], [6.5, -72], [-6.5, -102]] };
  const lightAt = (i, x, z) => ({ kind: 'light', id: i, x, y: LIGHT.y, z, state: 'off', t: 0, max: 1, aim: Math.PI / 2, heat: 0, len: 0, bite: 0, held: false, solid: LIGHT.solid, r: LIGHT.r });
  const dirOf = (a) => ({ x: Math.cos(a), y: 0, z: -Math.sin(a) });
  // 빛줄기 안인가. 멀수록 넓게 퍼진다
  function shone(s, x, z, r) { if (s.state !== 'on') return false; const d = dirOf(s.aim), dx = x - s.x, dz = z - s.z, k = dx * d.x + dz * d.z; return k > 0.4 && k < s.len + r && Math.abs(dx * d.z - dz * d.x) < LIGHT.wide + k * LIGHT.flare + r * 0.6; }

  /* ---------------- 이름과 쓰러진 까닭 ---------------- */
  const NAMES = { whelk: ko('얼음고둥'), ray: ko('빙하 가오리') };
  const WHY = {
    whelk: ko('얼음고둥의 고드름에 맞았습니다. 폭발이나 탐조등으로 껍데기를 깨세요'), icewater: ko('얼음 구멍에 빠져 쓰러졌습니다. 검은 물을 밟지 마세요'), breach: ko('빙하 가오리가 발밑에서 솟았습니다. 금이 도는 원에서 벗어나세요'),
    fin: ko('얼음을 가르는 지느러미에 베였습니다. 금이 간 길에서 옆으로 비키세요'), leap: ko('뛰어오른 빙하 가오리에 깔렸습니다. 내려앉을 자리에서 벗어나세요'), tail: ko('빙하 가오리의 꼬리에 맞았습니다. 원이 차오르면 물러났다가 다시 쏘세요'), thaw: ko('갈라진 얼음판과 함께 빠졌습니다. 금이 번지는 자리에서 벗어나세요'),
  };
  const BY = { icewater: ko('얼음 구멍'), breach: ko('솟은 가오리'), fin: ko('가오리의 지느러미'), leap: ko('가오리의 도약'), tail: ko('가오리의 꼬리'), thaw: ko('갈라진 얼음판') };

  /* ---------------- 얼음고둥과 빙하 가오리의 값 ----------------
     얼음고둥 mode: slide 껍데기에 숨어 미끄러짐, peek 머리를 내밀고 고드름을 던짐, bare 껍데기를 잃음
     빙하 가오리 mode: swim 얼음 밑, aim 공격 예고, run 지느러미로 가르기, air 뛰어오름, strand 얼음 위에 얹혀 아가미가 드러남, flip 뒤집혀 배를 보임, sink 다시 파고듦 */
  const WHELK = { shut: 0.12, ice: 0.42, boom: 3.2, burn: 2.4, gun: 0.6, melt: 0.95, burst: 3.4, bang: 48, bare: 1.35, regrow: 7, slide: 1.05, peek: 1.9, throwAt: 1.1, fast: 2 };
  const RAY = { h: 2.1, r: 2.5, hp: 1.7, depth: -1.7, swim: [2.5, 2.2, 1.9], strand: [4.8, 4.3, 3.9], flip: 3.4, brk: 0.075, belly: 1.5, air: 0.95, sink: 0.85, shy: 0.35, fast: 11 };
  const BREACH = { r: 3.4, t: 1.65, dmg: 34 }, FIN = { r: 1.35, t: 1.35, dmg: 28, v: 27 }, LEAP = { r: 3.9, t: 1.75, dmg: 38 }, TAIL = { r: 4.3, t: 1.3, dmg: 24 }, THAW = { t: 2.6, dmg: 14 };
  const PATTERN = [['breach', 'fin'], ['leap', 'fin', 'breach'], ['trio', 'fin', 'leap', 'fin']];

  /* ---------------- 탐조등의 움직임 ---------------- */
  function makeLight(R) {
    const { ev } = R, near = (a, s, r) => Math.hypot(a.x - s.x, a.z - s.z) < r;
    const says = (g, s, what) => ev(g, 'gear', { what, kind: 'light', x: s.x, y: s.y, z: s.z, r: s.r, site: s.id });
    function step(g, s, dt) {
      const p = g.p, lv = g.gearLv || 0;
      if (s.state === 'broken') { s.t -= dt; if (s.t <= 0) { s.state = 'off'; s.bite = 0; says(g, s, 'ready'); } return; }
      s.held = !p.dead && p.y < 1.5 && near(p, s, LIGHT.r);
      const full = LIGHT.full * (1 + 0.35 * lv);
      if (s.held) {
        s.heat = Math.min(full, s.heat + dt * LIGHT.fill * (1 + 0.35 * lv)); s.bite = Math.max(0, s.bite - dt);
        const want = wrap(p.yaw + Math.PI / 2 - s.aim); s.aim = wrap(s.aim + clamp(want, -LIGHT.turn * dt, LIGHT.turn * dt)); // 시선을 조금 늦게 따라온다
        if (s.state === 'off' && s.heat >= LIGHT.warm * LIGHT.fill) { s.state = 'on'; says(g, s, 'on'); }
      } else {
        s.heat = Math.max(0, s.heat - dt); if (s.state === 'on' && s.heat <= 0) { s.state = 'off'; says(g, s, 'off'); }
        const foes = g.enemies.filter((e) => e.hp > 0 && !e.scout && !e.under && e.type !== 'boss' && !e.still && e.y < 1.5 && near(e, s, LIGHT.near)).length;
        s.bite = foes ? s.bite + dt * Math.min(2, foes) : Math.max(0, s.bite - dt * 0.5); if (s.bite >= LIGHT.bite) { s.state = 'broken'; s.heat = 0; s.t = s.max = LIGHT.rest; says(g, s, 'broken'); return; }
      }
      s.t = s.heat; s.max = full; if (s.state !== 'on') return;
      s.len = Math.min(LIGHT.len, R.wallDist(g, s, dirOf(s.aim)));
      for (const e of g.enemies) {
        if (e.hp <= 0 || !shone(s, e.x, e.z, e.r)) continue; e.lit = 0.3; e.veilOff = Math.max(e.veilOff, 0.25);
        if (e.type === 'whelk') R.melt(g, e, dt * WHELK.melt * (1 + 0.3 * lv)); else if (e.type === 'spike') { s.drip = (s.drip || 0) + dt; if (s.drip > 0.4) { s.drip = 0; R.hitEnemy(g, e, e.max * 0.03, false, true, null, 'burn'); } } else if (e.variant === 'ray') R.dazzle(g, e, dt / 1.15 * (1 + 0.3 * lv));
      }
    }
    // 자동 조종: 식어 있는 탐조등이 가깝고 곁에 적이 없으면 데우러 간다
    function chance(g, s) { const p = g.p, d = Math.hypot(s.x - p.x, s.z - p.z); if (s.state === 'broken' || d > 12 || g.enemies.some((e) => e.hp > 0 && !e.under && Math.hypot(e.x - s.x, e.z - s.z) < 5) || !g.enemies.length) return null; if (s.held ? s.heat < LIGHT.full * 0.9 : s.heat < 2.5) return { go: s }; return null; }
    return { step, chance };
  }

  /* ---------------- 적의 움직임 ---------------- */
  function makeFoes(R) {
    const { ev, rand, hurtPlayer, HALF, CORE_Z } = R;
    const face = (e, x, z) => { e.dir = Math.atan2(-(z - e.z), x - e.x); }, mode = (e, m, t) => { e.mode = m; e.modeT = e.modeD = t; };
    const say = (g, text, hazard) => ev(g, 'banner', { kind: 'boss', text, hazard });
    function born(g, e) {
      if (e.type === 'spike') { e.still = true; e.lane = e.x; return; }
      if (e.type === 'whelk') Object.assign(e, { mode: 'slide', modeT: WHELK.slide, modeD: WHELK.slide, ice: 1, bareT: 0, threw: false, side: rand(g) < 0.5 ? 1 : -1, dir: -Math.PI / 2 });
      else Object.assign(e, { h: RAY.h, r: RAY.r, under: true, y: RAY.depth, mode: null, modeT: 0, modeD: 1, phase: 0, beat: 0, brk: 0, scare: 0, sum: 9, from: null, to: null, next: 0, holes: false });
    }
    function guard(e, src) {
      if (e.type === 'spike') return src === 'boom' || src === 'blast' || src === 'gear' ? 1.6 : src === 'burn' ? 1.3 : 0.55;
      if (e.type === 'whelk') return e.ice <= 0 ? WHELK.bare : e.mode === 'peek' ? 1 : WHELK.shut;
      return e.mode === 'flip' ? RAY.belly : e.mode === 'strand' || e.mode === 'air' ? 1 : RAY.shy;
    }
    function weak(e) {
      if (e.type === 'spike') return { x: e.x, y: e.y, z: e.z, r: 0 };
      const c = Math.cos(e.dir), s = -Math.sin(e.dir);
      if (e.type === 'whelk') return e.ice > 0 && e.mode !== 'peek' ? { x: e.x, y: e.y, z: e.z, r: 0 } : { x: e.x + c * 0.95, y: e.y + 0.85, z: e.z + s * 0.95, r: 0.46 };
      return e.mode === 'flip' ? { x: e.x, y: e.y + 1.7, z: e.z, r: 1.15 } : { x: e.x + c * 0.7, y: e.y + 1.75, z: e.z + s * 0.7, r: e.mode === 'strand' ? 0.95 : 0 };
    }
    function struck(g, e, dmg, head, src) {
      if (e.type === 'spike') return;
      if (e.type === 'whelk') { if (e.ice > 0 && e.mode !== 'peek') melt(g, e, dmg / WHELK.shut * (src === 'boom' || src === 'blast' || src === 'gear' ? WHELK.boom : src === 'burn' ? WHELK.burn : WHELK.gun) / (e.max * WHELK.ice)); else if (e.ice > 0 && (src === 'boom' || src === 'blast')) melt(g, e, dmg * WHELK.boom / (e.max * WHELK.ice)); return; }
      if (e.mode === 'strand' && head && (e.brk += dmg) >= e.max * RAY.brk) { mode(e, 'flip', RAY.flip); e.brk = 0; g.stats.falls++; g.stats.flips++; clean(g, e); ev(g, 'ray', { what: 'flip', x: e.x, y: 1, z: e.z }); }
    }

    /* ---------------- 얼음고둥 ---------------- */
    // 껍데기가 k 만큼 녹는다. 다 녹으면 터지면서 곁의 적도 다친다
    function melt(g, e, k) {
      if (e.type !== 'whelk' || e.ice <= 0 || e.hp <= 0) return; e.ice -= k; if (e.ice > 0) return;
      e.ice = 0; e.bareT = 0; e.mode = 'bare'; g.stats.shells++; ev(g, 'whelk', { what: 'crack', x: e.x, y: e.y + 1, z: e.z, r: WHELK.burst });
      const n = g.wave + (g.op ? g.op.deep : 0); for (const o of g.enemies) if (o !== e && o.hp > 0 && Math.hypot(o.x - e.x, o.z - e.z) < WHELK.burst + o.r) R.hitEnemy(g, o, WHELK.bang * (1 + n * 0.12), false, true, null, 'blast');
    }
    function whelk(g, e, dt) {
      const p = g.p, d = R.stat(e);
      if (e.ice <= 0) { e.bareT += dt; if (e.bareT > WHELK.regrow && !(e.lit > 0) && !(e.burnT > 0)) { e.ice = 0.6; mode(e, 'slide', WHELK.slide); ev(g, 'whelk', { what: 'freeze', x: e.x, y: e.y + 1, z: e.z }); } return false; }
      let tx = e.lane, tz = CORE_Z - 1.5, to = null, stop = d.range * 0.8; const w = R.ward && R.ward(g, e); if (w) { tx = w.x; tz = w.z; to = w; } const dp = Math.hypot(p.x - e.x, p.z - e.z);
      if (!p.dead && dp < d.range + 3) { tx = p.x; tz = p.z; to = p; stop = 11; } else for (const a of g.allies) if (a.hp > 0 && Math.hypot(a.x - e.x, a.z - e.z) < 12) { tx = a.x; tz = a.z; to = a; stop = 9; break; }
      const dx = tx - e.x, dz = tz - e.z, q = Math.hypot(dx, dz) || 1, turn = wrap(Math.atan2(-dz, dx) - e.dir); e.dir = wrap(e.dir + clamp(turn, -5 * dt, 5 * dt)); e.modeT -= dt;
      if (e.mode === 'slide') {
        if (q > stop) { const s = d.spd * WHELK.fast * e.spd * (1 + g.wave * 0.012) * (e.lit > 0 ? LIGHT.slow : 1) * (e.chillT > 0 ? 1 - e.chill : 1) * Math.min(1, 0.25 + 1.5 * Math.sin(Math.PI * clamp(e.modeT / e.modeD, 0.02, 1))), a = q > 14 ? 0.3 * e.side : 0; e.x += (dx / q - dz / q * a) * s * dt; e.z += (dz / q + dx / q * a) * s * dt; R.pushOut(g, e, e.r * 0.7, d.spd * dt * 1.5, dx, dz); e.x = clamp(e.x, -HALF, HALF); }
        if (e.modeT <= 0) { mode(e, 'peek', WHELK.peek); e.threw = false; e.side = -e.side; } return true;
      }
      if (!e.threw && e.modeT <= WHELK.peek - WHELK.throwAt) {
        e.threw = true; if (q < d.range + 4) { const oy = e.y + 1, ty = to === p ? p.y + 1.3 : to ? 1 : 2.5, v = d.shot; g.shots.push({ kind: 'enemy', x: e.x, y: oy, z: e.z, vx: dx / q * v, vz: dz / q * v, vy: (ty - oy) / (q / v), core: !to, life: 3, dmg: d.dmg, grav: 0, why: 'whelk' }); ev(g, 'enemyShot', { x: e.x, y: oy, z: e.z, ice: true }); }
      }
      if (e.modeT <= 0) mode(e, 'slide', WHELK.slide * (0.9 + rand(g) * 0.3)); return true;
    }

    /* ---------------- 빙하 가오리 ---------------- */
    const clean = (g, e) => { g.hazards = g.hazards.filter((h) => h.id !== e.id || h.kind === 'thaw'); };
    // 쓰러지면 금 간 얼음판이 다시 언다
    function died(g, e) { g.hazards = g.hazards.filter((h) => h.id !== e.id); if (e.holes) { g.map = MAP; ev(g, 'ice', { what: 'heal' }); } }
    // 얼음판이 갈라진다: 내 둘레의 구멍이 닫히고 새 자리에 열린다
    const den = (g) => (g.op && g.op.den != null ? g.op.den : null); // 작전에서 숨은 자리
    function split(g, e, n) {
      const p = g.p, z0 = clamp(den(g) != null ? den(g) + 6 : p.dead ? e.z : p.z, g.tower.z + 18, CORE_Z - 14), spots = []; let guardN = 0;
      while (spots.length < n && guardN++ < 90) {
        const r = 2.3 + rand(g) * 0.7, x = (rand(g) - 0.5) * 19, z = z0 - 17 + rand(g) * 24; if (z > CORE_Z - 8 || Math.hypot(x - p.x, z - p.z) < 1.2 && !spots.length) continue;
        if (spots.some((q) => Math.hypot(q.x - x, q.z - z) < 7.4) || g.map.rocks.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + r + 1.3) || g.sites.some((q) => Math.hypot(q.x - x, q.z - z) < r + 1.8)) continue; spots.push({ x, z, r });
      }
      const wards = g.op ? g.op.wards.concat(g.op.marks || []) : [], free = spots.filter((q) => !wards.some((w) => Math.hypot(w.x - q.x, w.z - q.z) < q.r + 2));
      e.fresh = free; for (const q of free) g.hazards.push({ kind: 'thaw', id: e.id, x: q.x, z: q.z, r: q.r, t: THAW.t, max: THAW.t, dmg: THAW.dmg }); ev(g, 'ice', { what: 'split', x: p.x, z: p.z, list: free });
    }
    // 금이 다 번지면 한꺼번에 바뀐다
    function reopen(g, id) { const e = g.enemies.find((q) => q.id === id); if (!e || !e.fresh) return; const f = e.fresh; e.fresh = null; e.holes = true; g.map = Object.assign({}, g.map, { pools: g.map.pools.filter((q) => Math.abs(q.z - (f[0] ? f[0].z : 0)) > 30).concat(f) }); // 전장은 모든 판이 함께 쓰니 고치지 않고 새로 만든다
      ev(g, 'ice', { what: 'open', list: f }); }
    const depth = (e, y, dt, v) => { e.y += clamp(y - e.y, -v * dt, v * dt); };
    // 빛이나 폭발에 놀라면 바로 떠올라 얹힌다
    function dazzle(g, e, k) { if (!e.under || (e.mode !== 'swim' && e.mode !== 'aim') || e.hp <= 0) return; e.scare += k; if (e.scare < 1) return; e.scare = 0; clean(g, e); g.stats.dazzles++; surface(g, e, 1.4); ev(g, 'ray', { what: 'dazzle', x: e.x, y: 0, z: e.z, r: 3 }); }
    function surface(g, e, more) { e.under = false; e.y = 0; e.brk = 0; e.slap = e.phase ? 1.1 : 9; R.pushOut(g, e, e.r * 0.8); mode(e, 'strand', RAY.strand[e.phase] + (more || 0)); }
    const put = (g, e, kind, d, o) => g.hazards.push(Object.assign({ kind, id: e.id, r: d.r, t: d.t, max: d.t, dmg: d.dmg }, o));
    function free(g, x, z) { const to = { x: clamp(x, -HALF + 3, HALF - 3), z: clamp(z, g.tower.z + 8, CORE_Z - 5) }; R.pushOut(g, to, RAY.r * 0.8); return to; }
    function cast(g, e) {
      const p = g.p, list = PATTERN[e.phase], what = p.dead ? 'breach' : list[e.beat++ % list.length]; e.what = what; e.scare = Math.min(e.scare, 0.6);
      let x = p.x, z = p.z; if (p.dead) { const a = g.allies.find((q) => q.hp > 0 && Math.abs(q.z - e.z) < 30); x = a ? a.x : e.x; z = a ? a.z : e.z + 6; }
      if (what === 'fin') {
        // 얼음을 비스듬히 가로지르는 금. 지느러미만 내놓고 그 길을 따라 지나간다
        const s = e.x < x ? -1 : 1, k = (rand(g) < 0.5 ? 1 : -1) * (0.25 + rand(g) * 0.35), a = { x: s * HALF, z: z - (HALF - s * x) * k }, b = { x: -s * HALF, z: z + (HALF + s * x) * k }; e.from = a; e.to = b;
        put(g, e, 'fin', FIN, { x: a.x, z: a.z, x2: b.x, z2: b.z }); if (e.phase > 1) put(g, e, 'fin', FIN, { x: -a.x, z: a.z, x2: -b.x, z2: b.z, t: FIN.t + 0.55, ghost: true }); mode(e, 'aim', FIN.t);
      } else if (what === 'leap') {
        const dx = x - e.x, dz = z - e.z, q = Math.hypot(dx, dz) || 1, to = free(g, x + dx / q * 1.5, z + dz / q * 1.5); e.to = to; put(g, e, 'leap', LEAP, to); mode(e, 'aim', LEAP.t - RAY.air);
      } else {
        const n = what === 'trio' ? 3 : 1, a = Math.atan2(p.x - (e.lastX || p.x), p.z - (e.lastZ || p.z)), to = []; for (let i = 0; i < n; i++) to.push(free(g, x + Math.sin(a) * i * 4.2, z + Math.cos(a) * i * 4.2));
        to.forEach((q, i) => put(g, e, 'breach', BREACH, { x: q.x, z: q.z, t: BREACH.t + i * 0.6, max: BREACH.t + i * 0.6, last: i === n - 1 })); e.to = to[n - 1]; mode(e, 'aim', BREACH.t + (n - 1) * 0.6 + 0.4);
      }
      ev(g, 'ray', { what: 'cast', kind: what, x: e.x, y: 0, z: e.z });
    }
    function volley(g, e, n) {
      const y = 2.2, dx = -e.x, dz = CORE_Z - e.z, d = Math.hypot(dx, dz) || 1, v = 17; if (e.z < -52) return;
      for (let i = 0; i < n; i++) { const a = Math.atan2(dz, dx) + (i - (n - 1) / 2) * 0.07; g.shots.push({ kind: 'enemy', x: e.x, y, z: e.z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: (2.5 - y) / (d / v), core: true, life: 8, dmg: 9, grav: 0, why: 'whelk' }); } ev(g, 'enemyShot', { x: e.x, y, z: e.z, ice: true });
    }
    function ray(g, e, dt) {
      const p = g.p, ph = e.hp > e.max * 0.66 ? 0 : e.hp > e.max * 0.33 ? 1 : 2;
      if (e.mode === null) { mode(e, 'swim', 9); e.next = 0; }
      if (ph > e.phase) {
        e.phase = ph; e.beat = 0; if (den(g) != null) { clean(g, e); if (!e.under) { mode(e, 'sink', RAY.sink); ev(g, 'ray', { what: 'sink', x: e.x, y: 0, z: e.z }); } else mode(e, 'swim', 2); } else split(g, e, ph === 1 ? 4 : 6); if (den(g) == null) say(g, ph === 1 ? ko('얼음판이 갈라집니다. 금이 번지는 자리에서 벗어나세요') : ko('빙하 가오리 광폭화. 세 번 잇달아 솟습니다'), ph === 1 ? 'thaw' : null);
        if (ph === 2) { e.enraged = true; ev(g, 'enrage', { x: e.x, y: e.y, z: e.z }); }
      }
      e.modeT -= dt; if (g.t - (e.markT || 0) > 0.6) { e.markT = g.t; e.lastX = p.x; e.lastZ = p.z; }
      if (e.mode === 'swim') {
        // 내 앞쪽을 빙 돌며 기회를 본다
        const D = den(g), far = D != null && (p.dead || g.op.chase > 0 || Math.abs(p.z - D) > 24); if (far) e.modeT = Math.max(e.modeT, 1.2);
        const want = { x: clamp((p.dead || far ? 0 : p.x) + Math.cos(g.t * 0.9 + e.id) * 8, -HALF + 2, HALF - 2), z: clamp((far ? D : p.dead ? e.z + 12 : p.z - 9) + Math.sin(g.t * 0.9 + e.id) * 6, g.endless ? -90 : g.tower.z + 8, CORE_Z - 10) }, dx = want.x - e.x, dz = want.z - e.z, q = Math.hypot(dx, dz) || 1, s = Math.min(q, (q > 24 ? 24 : RAY.fast) * dt);
        e.x += dx / q * s; e.z += dz / q * s; e.dir = wrap(e.dir + clamp(wrap(Math.atan2(-dz, dx) - e.dir), -3 * dt, 3 * dt)); depth(e, RAY.depth, dt, 3); e.scare = Math.max(0, e.scare - dt * 0.12);
        if (q > 16 && e.modeT < 1 && e.modeT > -6) e.modeT = 1; if (e.modeT <= 0) cast(g, e);
      } else if (e.mode === 'aim') {
        const a = e.what === 'fin' ? e.from : e.what === 'leap' ? null : e.to; if (a) { const dx = a.x - e.x, dz = a.z - e.z, q = Math.hypot(dx, dz) || 1, s = Math.min(q, 20 * dt); e.x += dx / q * s; e.z += dz / q * s; if (q > 0.5) face(e, a.x, a.z); }
        if (e.modeT <= 0) {
          if (e.what === 'fin') { const b = e.to; e.from = { x: e.x, z: e.z }; mode(e, 'run', Math.hypot(b.x - e.x, b.z - e.z) / FIN.v); face(e, b.x, b.z); ev(g, 'ray', { what: 'run', x: e.x, y: 0, z: e.z, x2: b.x, z2: b.z }); }
          else if (e.what === 'leap') { e.from = { x: e.x, z: e.z }; e.under = false; mode(e, 'air', RAY.air); face(e, e.to.x, e.to.z); ev(g, 'ray', { what: 'leap', x: e.x, y: 0, z: e.z, r: 2.6 }); }
          else mode(e, 'swim', 0.6); // 솟는 때는 예고(breach)가 정한다
        }
      } else if (e.mode === 'run') {
        const k = clamp(1 - e.modeT / e.modeD, 0, 1); e.x = e.from.x + (e.to.x - e.from.x) * k; e.z = e.from.z + (e.to.z - e.from.z) * k; depth(e, -1.05, dt, 6); if (e.modeT <= 0) { e.beat += 0; mode(e, 'swim', 0.9); }
      } else if (e.mode === 'air') {
        const k = clamp(1 - e.modeT / e.modeD, 0, 1); e.x = e.from.x + (e.to.x - e.from.x) * k; e.z = e.from.z + (e.to.z - e.from.z) * k; e.y = Math.sin(k * Math.PI) * 4.6 - (1 - k) * 0.6; if (e.modeT <= 0) { surface(g, e); volley(g, e, 1 + g.stage); }
      } else if (e.mode === 'strand' || e.mode === 'flip') {
        depth(e, 0, dt, 14); if (e.mode === 'strand' && (e.slap -= dt) <= 0) { e.slap = 9; put(g, e, 'tail', TAIL, { x: e.x, z: e.z }); }
        if (e.modeT <= 0) { mode(e, 'sink', RAY.sink); ev(g, 'ray', { what: 'sink', x: e.x, y: 0, z: e.z }); }
      } else if (e.mode === 'sink') { depth(e, RAY.depth, dt, 2.4); if (e.modeT <= 0) { e.under = true; mode(e, 'swim', RAY.swim[e.phase]); } }
      e.x = clamp(e.x, -HALF, HALF);
      // 얼음 구멍에서 벌레가 기어 나온다
      e.sum -= dt; if (e.sum <= 0) { e.sum = 13; if (g.enemies.length < 16) for (const q of g.map.pools.slice().sort((a, b) => Math.hypot(a.x - e.x, a.z - e.z) - Math.hypot(b.x - e.x, b.z - e.z)).slice(0, 2)) { R.spawnEnemy(g, 'crawler', q.x, q.z); ev(g, 'ice', { what: 'climb', x: q.x, z: q.z, r: q.r }); } }
    }

    /* ---------------- 예고가 끝난 공격 ---------------- */
    const segDist = (x, z, h) => { const dx = h.x2 - h.x, dz = h.z2 - h.z, k = clamp(((x - h.x) * dx + (z - h.z) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x - h.x - dx * k, z - h.z - dz * k); };
    const KINDS = { breach: 1, fin: 1, leap: 1, tail: 1, thaw: 1 };
    function strike(g, h) {
      const p = g.p, line = h.kind === 'fin', hit = (x, z) => (line ? segDist(x, z, h) : Math.hypot(x - h.x, z - h.z)) < h.r, e = g.enemies.find((q) => q.id === h.id);
      if (h.kind === 'thaw') reopen(g, h.id);
      else if (h.kind === 'breach') { ev(g, 'ray', { what: 'breach', x: h.x, y: 0, z: h.z, r: h.r, last: h.last }); if (h.last && e && e.hp > 0 && e.under) { e.x = h.x; e.z = h.z; surface(g, e); volley(g, e, 1 + g.stage); } }
      else if (h.kind === 'fin') ev(g, 'ray', { what: 'cut', x: h.x, y: 0, z: h.z, x2: h.x2, z2: h.z2 }); else ev(g, 'ray', { what: h.kind === 'tail' ? 'slap' : 'land', x: h.x, y: 0, z: h.z, r: h.r });
      if (!p.dead && p.y < 0.9 && hit(p.x, p.z)) hurtPlayer(g, h.dmg, line ? p.x : h.x, line ? p.z - 2 : h.z, h.kind);
      if (h.kind !== 'thaw') for (const a of g.allies) if (a.hp > 0 && hit(a.x, a.z)) a.hp -= h.dmg;
    }
    // 지금 자리가 위험하면 피할 방향
    function escape(g, h) {
      const p = g.p, dx = p.x - h.x, dz = p.z - h.z, d = Math.hypot(dx, dz);
      if (h.kind === 'fin') { if (segDist(p.x, p.z, h) > h.r + 0.6) return null; const lx = h.x2 - h.x, lz = h.z2 - h.z; return { x: lz * (lx > 0 ? -1 : 1) * 0.6, z: Math.abs(lx) }; }
      return d < h.r + 0.6 ? (d < 0.3 ? { x: p.x > 0 ? -1 : 1, z: 0.4 } : { x: dx, z: dz }) : null;
    }
    const mine = (e) => e.type === 'whelk' || e.type === 'spike' || e.variant === 'ray';
    return { mine, born, guard, weak, struck, died, melt, dazzle, KINDS, strike, escape, step: (g, e, dt) => (e.type === 'whelk' ? whelk(g, e, dt) : (e.type === 'spike' || ray(g, e, dt), true)) };
  }

  // 다 만들기 전에는 고르는 화면에 나타나지 않는다
  const OPEN = typeof process !== 'undefined' && process.env ? process.env.NF_HARBOR === '1' : /[?&]harbor/.test(root.location ? root.location.search : '');
  const api = { OPEN, MAP, LIGHT, PLACE, WHELK, RAY, NAMES, WHY, BY, lightAt, shone, makeLight, makeFoes };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NF_FPS_HARBOR = api;
})(typeof window !== 'undefined' ? window : globalThis);
