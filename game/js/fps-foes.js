/* 최전선 — 새 적의 규칙: 도심의 거대 개체 「등불 나방」. 화면과 무관하며 Node에서도 실행된다. 쓰는 규칙 함수(R)는 fps-sim.js 가 넘겨준다 */
(function (root) {
  'use strict';
  const { ko } = typeof module !== 'undefined' && module.exports ? require('./fps-lang.js') : root.NF_FPS_LANG;
  const HARBOR = typeof module !== 'undefined' && module.exports ? require('./fps-harbor.js') : root.NF_FPS_HARBOR;
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (k) => k * k * (3 - 2 * k);

  /* ---------------- 이름과 쓰러진 까닭 ---------------- */
  const NAMES = { crawler: ko('톱니벌레'), spitter: ko('산성벌레'), bomber: ko('폭탄벌레'), wisp: ko('빛해파리'), charger: ko('돌격충'), ram: ko('철갑충'), veil: ko('장막충'), gate: ko('철문게'), digger: ko('땅거미'), boss: ko('공허의 모체'), colossus: ko('수정 거상'), moth: ko('등불 나방') }; Object.assign(NAMES, HARBOR.NAMES);
  const nameOf = (e) => NAMES[e.variant || e.type] || NAMES.crawler;
  // 쓰러졌을 때 보여 주는 한 문장. 나중에 통째로 옮겨 적을 수 있게 조각내지 않는다
  const WHY = {
    crawler: ko('톱니벌레에게 물려 쓰러졌습니다. 달라붙기 전에 쏘세요'), spitter: ko('산성벌레의 탄을 맞고 쓰러졌습니다. 옆으로 움직이며 싸우세요'), bomber: ko('폭탄벌레가 곁에서 터졌습니다. 멀리 있을 때 먼저 쏘세요'), wisp: ko('빛해파리의 탄을 맞고 쓰러졌습니다. 옆으로 움직이며 싸우세요'),
    charger: ko('돌격충에게 들이받혔습니다. 노란 선 밖으로 피하세요'), ram: ko('철갑충에게 받혔습니다. 거리를 두고 등 위의 수정을 쏘세요'), veil: ko('장막충에게 맞았습니다. 등불을 쏘아 먼저 쓰러뜨리세요'),
    boss: ko('거대 개체의 탄막에 쓰러졌습니다. 탄 사이의 틈으로 움직이세요'), slam: ko('지면 강타에 맞았습니다. 붉은 원이 차오르기 전에 벗어나세요'), laser: ko('거상의 광선에 맞았습니다. 붉은 띠에서 옆으로 벗어나세요'), tower: ko('적 방어탑의 포격에 쓰러졌습니다. 멈추지 말고 옆으로 움직이세요'), pool: ko('바닥의 웅덩이에 타서 쓰러졌습니다. 빛나는 웅덩이를 밟지 마세요'),
    moth: ko('등불 나방이 코어로 쏜 탄에 맞았습니다. 나방과 코어 사이에서 비켜서세요'), ember: ko('등불 나방이 떨어뜨린 불씨에 맞았습니다. 톱니 모양 원에서 벗어나세요'), fire: ko('남은 불길에 타서 쓰러졌습니다. 불길이 꺼질 때까지 돌아가세요'), net: ko('등불 나방의 빛줄에 걸렸습니다. 줄 사이로 피하거나 점프로 넘으세요'), swoop: ko('등불 나방이 덮쳤습니다. 화살표 길에서 옆으로 벗어나세요'), dark: ko('정전 속에서 쓰러졌습니다. 켜진 등불 곁으로 피하세요'),
    shell: ko('적이 차지한 포대의 포격에 맞았습니다. 십자 원에서 벗어나세요'), vent: ko('솟아오른 용암에 데었습니다. 갈라진 땅이 끓으면 물러나세요'), coil: ko('변압기가 방전해 감전됐습니다. 불꽃이 튀면 멀어지세요'),
    gate: ko('철문게의 문에 치였습니다. 문이 열리면 물러나거나 옆으로 도세요'), digger: ko('땅거미에게 물렸습니다. 솟은 직후 비틀거릴 때 쏘세요'), burrow: ko('발밑에서 땅거미가 솟았습니다. 바닥이 들썩이는 원에서 벗어나세요'),
  };

  Object.assign(WHY, HARBOR.WHY);
  // 결과 화면에 적는 짧은 이름. 여기 없으면 그 적의 이름
  const BY = { boss: ko('거대 개체의 탄막'), slam: ko('지면 강타'), laser: ko('거상의 광선'), tower: ko('적 방어탑'), pool: ko('바닥 웅덩이'), ember: ko('나방의 불씨'), fire: ko('남은 불길'), net: ko('나방의 빛줄'), swoop: ko('나방의 덮치기'), dark: ko('정전'), shell: ko('포대의 포격'), vent: ko('솟은 용암'), coil: ko('변압기 감전'), burrow: ko('솟은 땅거미') }; Object.assign(BY, HARBOR.BY);
  const byName = (why) => BY[why] || NAMES[why] || ko('알 수 없음');

  /* ---------------- 전장마다 다른 거대 개체의 차례 ---------------- */
  const BOSSES = { city: ['moth', 'colossus', null], harbor: ['ray', null, 'colossus'] };
  // 4, 8, 12… 번째 웨이브의 거대 개체. null 은 공허의 모체
  function bossOf(map, wave, perStage) { const k = Math.floor(wave / perStage); if (k < 1) return null; const list = BOSSES[map]; return list ? list[(k - 1) % list.length] : k >= 2 && k % 2 === 0 ? 'colossus' : null; }

  /* ---------------- 등불 나방 ----------------
     등불에서 등불로 옮겨 앉는다. 날개를 접고 있을 때는 탄이 거의 튕기고, 등불을 마시느라 날개를 펼 때만 가슴의 심장이 드러난다.
     그동안 심장을 충분히 맞히면 땅에 떨어져 더 크게 다친다
     mode: fly 옮겨 앉기, sit 숨 고르기, cast 공격 예고, dive 덮치기, drink 날개를 펴고 마시기, down 떨어짐 */
  const MOTH = { h: 4.4, r: 2.1, hp: 1.05, shut: 0.2, air: 0.5, down: 1.5, drink: [4.6, 4.2, 3.8], fall: 3.6, brk: 0.07, stun: 2.6 };
  const EMBER = { r: 3, t: 1.5, dmg: 24, burn: 3.4 }, NET = { r: 0.8, t: 1.5, dmg: 26 }, SWOOP = { r: 2.3, t: 1.25, dmg: 36, v: 34 }, DARK = { r: 5.5, t: 3.8, dmg: 42 };
  /* ---------------- 철문게와 땅거미 ----------------
     철문게: 앞을 막은 채 느리게 돌아선다. 때리려고 문을 열거나 붙잡혔을 때만 앞이 빈다. mode: walk 걷기, swing 문을 열며 휘두를 준비, rest 문이 열린 채 숨 고르기
     땅거미: 등가시만 내놓고 땅속으로 다니다 병사나 내 뒤에서 솟는다. mode: sink 파고들기, dig 땅속, rise 솟을 준비, daze 비틀거림, fight 땅 위에서 싸움 */
  const GATE = { turn: 0.42, arc: 1.05, shut: 0.12, rail: 0.45, swing: 0.95, rest: 1.35, reach: 3, dmg: 24 }, DIG = { spd: 5.4, sink: 0.9, rise: 1.25, r: 2.3, dmg: 20, daze: 1.15, knock: 2.4, fight: 6.5, depth: -1.25 };
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  // 앉는 곳: 길 위의 석등과, 길 양쪽 가로등의 팔
  const spots = new Map();
  function perches(map) {
    if (!spots.has(map)) spots.set(map, map.rocks.map((r) => ({ x: r.x, z: r.z, y: 3.5, lamp: true })).concat(Array.from({ length: 10 }, (_, i) => ({ x: i % 2 ? 12.4 : -12.4, z: -6 - i * 13, y: 4.7, lamp: false }))));
    return spots.get(map);
  }
  const PATTERN = [['ember', 'net'], ['ember', 'swoop', 'net'], ['dark', 'swoop', 'ember', 'net']];

  function make(R) {
    const { ev, rand, hurtPlayer, HALF, CORE_Z } = R, ICE = HARBOR.makeFoes(R); // ICE: 서리 항구의 적 (fps-harbor.js)
    const face = (e, x, z) => { e.dir = Math.atan2(-(z - e.z), x - e.x); };
    const say = (g, text, hazard) => ev(g, 'banner', { kind: 'boss', text, hazard }); // hazard: 그 예고가 남아 있을 때만 보여 준다

    // 새로 나온 적의 처음 상태
    function born(g, e) {
      if (ICE.mine(e)) { ICE.born(g, e); return; }
      if (e.variant === 'moth') Object.assign(e, { h: MOTH.h, r: MOTH.r, air: true, mode: null, modeT: 0, modeD: 1, from: null, to: null, left: 0, beat: 0, phase: 0, brk: 0, sum: 10, past: [] });
      else if (e.type === 'gate') Object.assign(e, { mode: 'walk', modeT: 0, modeD: 1, dir: -Math.PI / 2 }); else if (e.type === 'digger') Object.assign(e, { mode: 'sink', modeT: DIG.sink, modeD: DIG.sink, under: false, dir: -Math.PI / 2 });
    }
    /* 맞는 정도: 1 이면 그대로, 작으면 튕겨 낸다. from 은 공격이 온 자리 */
    function guard(g, e, from, src) {
      if (ICE.mine(e)) return ICE.guard(e, src);
      if (e.type === 'gate') return from && !gateOpen(e) && Math.abs(wrap(Math.atan2(-(from.z - e.z), from.x - e.x) - e.dir)) < GATE.arc ? (src === 'gun' && g.p.weapon === 2 ? GATE.rail : GATE.shut) : 1;
      if (e.variant === 'moth') return e.mode === 'down' ? MOTH.down : e.mode === 'drink' ? 1 : e.mode === 'fly' || e.mode === 'dive' ? MOTH.air : MOTH.shut;
      return 1;
    }
    const gateOpen = (e) => e.mode !== 'walk' || e.held > 0;
    // 약점의 자리와 크기. 대부분은 머리지만 등불 나방은 가슴의 심장이다
    function weak(e, from) {
      if (ICE.mine(e)) return ICE.weak(e);
      if (e.type === 'gate') { const c = Math.cos(e.dir), s = -Math.sin(e.dir), behind = from && !gateOpen(e) && Math.abs(wrap(Math.atan2(-(from.z - e.z), from.x - e.x) - e.dir)) < GATE.arc; return { x: e.x - c * 0.55, y: e.y + 1.75, z: e.z - s * 0.55, r: behind ? 0 : 0.5 }; } // 등 위의 등불
      if (e.variant === 'moth') return { x: e.x, y: e.y + e.h * 0.5, z: e.z, r: e.mode === 'drink' || e.mode === 'down' ? 0.95 : 0 };
      return { x: e.x, y: e.y + e.h * 0.92, z: e.z, r: e.r * 0.42 };
    }
    // 맞은 뒤에 생기는 일: 날개를 편 나방의 심장을 충분히 맞히면 떨어진다
    function struck(g, e, dmg, head, src) {
      if (ICE.mine(e)) { ICE.struck(g, e, dmg, head, src); return; }
      if (e.variant === 'moth' && e.mode === 'drink' && head && (e.brk += dmg) >= e.max * MOTH.brk) { knock(g, e, MOTH.fall); g.stats.falls++; }
    }
    // 감전되면 날개가 억지로 펴진다
    function jolt(g, e) { if (e.variant !== 'moth' || !['sit', 'cast'].includes(e.mode)) return; died(g, e); e.left = 0; open(g, e); e.modeT = e.modeD = 3.2; }
    // 쓰러지면 그 적이 예고한 공격도 사라진다
    function died(g, e) { if (e.variant === 'ray') { ICE.died(g, e); return; } g.hazards = g.hazards.filter((h) => h.id !== e.id || h.kind === 'fire'); }
    function knock(g, e, sec) { e.mode = 'down'; e.modeT = e.modeD = sec; e.brk = 0; died(g, e); ev(g, 'moth', { what: 'fall', x: e.x, y: e.y, z: e.z }); }

    /* ---------------- 철문게 ---------------- */
    function gate(g, e, dt) {
      const p = g.p, d = R.stat(e), H2 = GATE.reach; let tx = e.lane, tz = CORE_Z - 1.5, who = 'core', reach = H2 + 1; const w = R.ward && R.ward(g, e); if (w) { tx = w.x; tz = w.z; who = 'ward'; reach = H2 - 0.6 + w.r; } const dp = Math.hypot(p.x - e.x, p.z - e.z); if (!p.dead && dp < 8) { tx = p.x; tz = p.z; who = 'player'; reach = H2 - 0.4; } else for (const a of g.allies) if (a.hp > 0 && Math.hypot(a.x - e.x, a.z - e.z) < 5) { tx = a.x; tz = a.z; who = 'ally'; reach = H2 - 0.6; break; }
      const dx = tx - e.x, dz = tz - e.z, dist = Math.hypot(dx, dz) || 1, off = wrap(Math.atan2(-dz, dx) - e.dir), fx = Math.cos(e.dir), fz = -Math.sin(e.dir);
      if (e.mode !== 'walk') {
        e.modeT -= dt; if (e.modeT > 0) return; if (e.mode === 'rest') { e.mode = 'walk'; return; }
        e.mode = 'rest'; e.modeT = e.modeD = GATE.rest; e.cool = d.rate; ev(g, 'gate', { what: 'slam', x: e.x + fx * 1.6, z: e.z + fz * 1.6 }); const hit = (x, z) => { const X = x - e.x, Z = z - e.z, q = Math.hypot(X, Z); return q < H2 + 0.3 && (q < 0.8 || (X * fx + Z * fz) / q > 0.25); };
        if (!p.dead && p.y < 1.2 && hit(p.x, p.z)) hurtPlayer(g, GATE.dmg, e.x, e.z, 'gate'); for (const a of g.allies) if (a.hp > 0 && hit(a.x, a.z)) a.hp -= GATE.dmg; if (who === 'core' && dist < reach + 0.6) R.hurtCore(g, GATE.dmg); if (who === 'ward' && dist < reach + 0.6) R.hurtWard(g, w, GATE.dmg); return;
      }
      e.dir = wrap(e.dir + clamp(off, -GATE.turn * dt, GATE.turn * dt)); if (dist <= reach && Math.abs(off) < 0.7) { if (e.cool <= 0) { e.mode = 'swing'; e.modeT = e.modeD = GATE.swing; ev(g, 'gate', { what: 'open', x: e.x, z: e.z }); } return; }
      const s = d.spd * e.spd * (1 + g.wave * 0.012) * (R.inPool(g, e.x, e.z) ? 0.6 : 1) * (e.chillT > 0 ? 1 - e.chill : 1) * (e.lit > 0 ? HARBOR.LIGHT.slow : 1) * (Math.abs(off) > 1.2 ? 0.35 : 1), k = Math.abs(off) < 0.5 ? 1 : 0.6, mx = fx * (1 - k) + dx / dist * k, mz = fz * (1 - k) + dz / dist * k; if (dist > reach) { e.x += mx * s * dt; e.z += mz * s * dt; } R.pushOut(g, e, e.r * 0.7, d.spd * dt * 1.5, dx, dz); e.x = clamp(e.x, -HALF, HALF);
    }

    /* ---------------- 땅거미 ---------------- */
    const digMode = (e, m, t) => { e.mode = m; e.modeT = e.modeD = t; };
    // 솟을 곳: 가까운 병사의 뒤, 없으면 내 뒤, 그것도 없으면 코어 앞
    function burrowAt(g, e) {
      const w = R.ward && R.ward(g, e); let best = null, bd = w ? 24 : 60; for (const a of g.allies) { const q = Math.hypot(a.x - e.x, a.z - e.z); if (a.hp > 0 && q < bd) { bd = q; best = a; } }
      const p = g.p, to = best ? { x: best.x, z: best.z + 1.5 } : !p.dead && Math.hypot(p.x - e.x, p.z - e.z) < 60 ? { x: p.x, z: p.z + 1.7 } : w ? { x: w.x + 3, z: w.z + 1 } : { x: e.lane, z: CORE_Z - 5 }; to.z = Math.min(to.z, CORE_Z - 4); R.pushOut(g, to, e.r + 0.3); return to;
    }
    function digger(g, e, dt) {
      if (e.mode === 'fight') { e.modeT -= dt; if (e.modeT <= 0) { digMode(e, 'sink', DIG.sink); ev(g, 'dig', { what: 'sink', x: e.x, z: e.z }); return true; } return false; }
      if (e.mode === 'daze' || e.mode === 'sink') { e.modeT -= dt; e.cool = Math.max(e.cool, 0.35); if (e.modeT <= 0) { if (e.mode === 'daze') digMode(e, 'fight', DIG.fight); else { digMode(e, 'dig', 14); e.under = true; e.y = DIG.depth; e.burnT = 0; e.mark = 0; } } return true; }
      if (e.mode === 'rise') return true; // 솟는 때는 예고(burrow)가 정한다
      e.modeT -= dt; const to = burrowAt(g, e), dx = to.x - e.x, dz = to.z - e.z, q = Math.hypot(dx, dz) || 1, s = Math.min(q, DIG.spd * e.spd * dt); e.dir = Math.atan2(-dz, dx); e.x += dx / q * s; e.z += dz / q * s;
      if (q < 0.4 || e.modeT <= 0) { R.pushOut(g, e, e.r + 0.3); digMode(e, 'rise', DIG.rise); g.hazards.push({ kind: 'burrow', id: e.id, x: e.x, z: e.z, r: DIG.r, t: DIG.rise, max: DIG.rise, dmg: DIG.dmg }); ev(g, 'dig', { what: 'warn', x: e.x, z: e.z }); }
      return true;
    }
    // 위에서 폭발하거나 감전되면 튀어나와 비틀거린다
    function unearth(g, e) { if (!e.under) return; if (e.variant === 'ray') { ICE.dazzle(g, e, 0.45); return; } died(g, e); e.under = false; e.y = 0; R.pushOut(g, e, e.r * 0.7); digMode(e, 'daze', DIG.knock); ev(g, 'dig', { what: 'out', x: e.x, z: e.z }); }

    /* 다음에 앉을 곳: 내 앞 17m 쯤에서, 되도록 지금과 반대쪽 */
    function nextPerch(g, e) {
      const p = g.p, want = clamp(p.dead ? e.z + 14 : p.z - 17, g.endless ? -90 : g.tower.z + 6, CORE_Z - 22); let best = null, low = Infinity;
      for (const q of perches(g.map)) {
        if (Math.hypot(q.x - e.x, q.z - e.z) < 3) continue;
        const s = Math.abs(q.z - want) + (q.x * e.x > 0 ? 7 : 0) + (Math.hypot(q.x - p.x, q.z - p.z) < 7 && !p.dead ? 14 : 0) + (e.past.includes(q) ? 12 : 0) + rand(g) * 6;
        if (s < low) { low = s; best = q; }
      }
      return best;
    }
    function hop(g, e) {
      const q = nextPerch(g, e); e.past = [q].concat(e.past).slice(0, 3); const d = Math.hypot(q.x - e.x, q.z - e.z);
      e.mode = 'fly'; e.from = { x: e.x, y: e.y, z: e.z }; e.to = q; e.modeT = e.modeD = clamp(0.5 + d / 22, 1, 2.4);
      ev(g, 'moth', { what: 'go', x: q.x, y: q.y, z: q.z });
    }
    const safeLamp = (g) => g.map.rocks.reduce((a, r) => { const d = Math.hypot(r.x - g.p.x, r.z - g.p.z); return !a || d < a.d ? { x: r.x, z: r.z, d } : a; }, null) || { x: clamp(g.p.x + 6, -HALF, HALF), z: g.p.z };

    // 공격 하나를 예고한다
    function cast(g, e) {
      const p = g.p, x = p.x, z = p.z, put = (kind, d, o) => g.hazards.push(Object.assign({ kind, id: e.id, r: d.r, t: d.t, max: d.t, dmg: d.dmg }, o));
      e.mode = 'cast';
      if (p.dead) { // 내가 없는 동안은 코어를 노린다
        volley(g, e, 5); e.modeT = e.modeD = 1.2; return;
      }
      const list = PATTERN[e.phase], what = list[e.beat++ % list.length]; e.what = what;
      if (what === 'ember') {
        const n = 2 + e.phase + (g.stage > 1 ? 1 : 0), a0 = rand(g) * TAU; put('ember', EMBER, { x, z });
        for (let i = 1; i < n; i++) { const a = a0 + i / (n - 1) * TAU, q = 5.5 + rand(g) * 2.5; put('ember', EMBER, { x: clamp(x + Math.cos(a) * q, -HALF, HALF), z: z + Math.sin(a) * q, t: EMBER.t + i * 0.12 }); }
        e.modeT = e.modeD = EMBER.t;
      } else if (what === 'net') {
        // 길을 비스듬히 가로지르는 빛줄 두 가닥이 내 자리에서 엇갈린다. 마지막 단계에는 한 가닥 더
        const lines = [0.42, -0.42].map((k) => [-HALF, z - (x + HALF) * k, HALF, z + (HALF - x) * k]); if (e.phase > 1) lines.push([-HALF, z - 5, HALF, z - 5]);
        for (const [x1, z1, x2, z2] of lines) put('net', NET, { x: x1, z: z1, x2, z2 });
        e.modeT = e.modeD = NET.t;
      } else if (what === 'swoop') {
        const dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz) || 1; let x2 = clamp(x + dx / d * 9, -HALF + 2, HALF - 2), z2 = clamp(z + dz / d * 9, g.tower.z + 8, CORE_Z - 4);
        for (const r of g.map.rocks) { const q = Math.hypot(x2 - r.x, z2 - r.z), m = r.r + 2.6; if (q < m) { x2 = r.x + (q > 0.01 ? (x2 - r.x) / q : 1) * m; z2 = r.z + (q > 0.01 ? (z2 - r.z) / q : 0) * m; } } // 석등에 박히지 않게
        e.to = { x: x2, y: 0.3, z: z2 }; put('swoop', SWOOP, { x: e.x, z: e.z, x2, z2 }); e.modeT = e.modeD = SWOOP.t;
      } else {
        const s = safeLamp(g); put('dark', DARK, { x: s.x, z: s.z }); e.modeT = e.modeD = DARK.t;
        say(g, ko('등불이 하나만 남습니다. 켜진 등불 곁으로 가세요'), 'dark');
      }
      ev(g, 'moth', { what: 'cast', kind: what, x: e.x, y: e.y, z: e.z });
    }
    function volley(g, e, n) {
      const y = e.y + 2, dx = -e.x, dz = CORE_Z - e.z, d = Math.hypot(dx, dz) || 1;
      for (let i = 0; i < n; i++) { const a = Math.atan2(dz, dx) + (i - (n - 1) / 2) * 0.07, v = 17; g.shots.push({ kind: 'enemy', x: e.x, y, z: e.z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: (2.5 - y) / (d / v), core: true, life: 8, dmg: 9, grav: 0, why: 'moth' }); }
      ev(g, 'enemyShot', { x: e.x, y, z: e.z });
    }

    function moth(g, e, dt) {
      const p = g.p, ph = e.hp > e.max * 0.66 ? 0 : e.hp > e.max * 0.33 ? 1 : 2;
      if (e.mode === null) { e.y = 13; hop(g, e); }
      if (ph > e.phase) {
        e.phase = ph; e.beat = ph === 1 ? 1 : 0; // 새 공격부터 보여 준다
        if (ph === 1) { say(g, ko('등불 나방이 낮게 날아 덮칩니다. 화살표 길을 비키세요')); ev(g, 'moth', { what: 'rage', x: e.x, y: e.y, z: e.z }); }
        else { e.enraged = true; ev(g, 'enrage', { x: e.x, y: e.y, z: e.z }); say(g, ko('등불 나방 광폭화')); }
      }
      e.modeT -= dt;
      if (e.mode === 'fly') {
        const k = clamp(1 - e.modeT / e.modeD, 0, 1), s = ease(k), a = e.from, b = e.to; e.x = a.x + (b.x - a.x) * s; e.z = a.z + (b.z - a.z) * s; e.y = a.y + (b.y - a.y) * s + Math.sin(k * Math.PI) * 2.6; face(e, k < 0.8 ? b.x + (b.x - a.x) * 0.01 : p.x, k < 0.8 ? b.z + (b.z - a.z) * 0.01 : p.z);
        if (e.modeT <= 0) { e.mode = 'sit'; e.modeT = e.modeD = 0.55; e.left = e.phase ? 2 : 1; ev(g, 'moth', { what: 'land', x: e.x, y: e.y, z: e.z }); if (e.z > -52) volley(g, e, 1 + g.stage); }
      } else if (e.mode === 'sit') {
        face(e, p.x, p.z);
        if (e.modeT <= 0) { if (e.left > 0) { e.left--; cast(g, e); } else open(g, e); }
      } else if (e.mode === 'cast') {
        face(e, p.x, p.z);
        if (e.modeT <= 0) { if (e.what === 'swoop' && !p.dead) dive(g, e); else { e.mode = 'sit'; e.modeT = e.modeD = 0.4; } }
      } else if (e.mode === 'dive') {
        const k = clamp(1 - e.modeT / e.modeD, 0, 1), a = e.from, b = e.to; e.x = a.x + (b.x - a.x) * k; e.z = a.z + (b.z - a.z) * k; e.y = b.y + (a.y - b.y) * Math.pow(1 - k, 3); face(e, e.x + b.x - a.x, e.z + b.z - a.z);
        if (!e.hitDone && !p.dead && p.y < 1.8 && Math.hypot(p.x - e.x, p.z - e.z) < SWOOP.r) { e.hitDone = true; hurtPlayer(g, SWOOP.dmg, a.x, a.z, 'swoop'); }
        for (const s of g.allies) if (s.hp > 0 && s.dived !== e.beat && Math.hypot(s.x - e.x, s.z - e.z) < SWOOP.r) { s.dived = e.beat; s.hp -= SWOOP.dmg; }
        if (e.modeT <= 0) { e.left = 0; open(g, e); }
      } else if (e.mode === 'drink') {
        face(e, p.x, p.z); if (e.modeT <= 0) hop(g, e);
      } else if (e.mode === 'down') {
        e.y = Math.max(0, e.y - 16 * dt); if (e.modeT <= 0) hop(g, e);
      }
      e.x = clamp(e.x, -HALF, HALF);
      e.sum -= dt; if (e.sum <= 0) { e.sum = 13; if (g.enemies.length < 16) for (const s of [-3, 3]) R.spawnEnemy(g, 'wisp', clamp(e.x + s, -HALF, HALF), e.z + 2); }
    }
    function open(g, e) { e.mode = 'drink'; e.modeT = e.modeD = MOTH.drink[e.phase]; e.brk = 0; ev(g, 'moth', { what: 'open', x: e.x, y: e.y, z: e.z }); }
    function dive(g, e) { e.mode = 'dive'; e.from = { x: e.x, y: e.y, z: e.z }; e.hitDone = false; e.modeT = e.modeD = Math.max(0.35, Math.hypot(e.to.x - e.x, e.to.z - e.z) / SWOOP.v); g.hazards.push({ kind: 'swoop', id: e.id, live: true, x: e.x, z: e.z, x2: e.to.x, z2: e.to.z, r: SWOOP.r, t: e.modeD, max: e.modeD, dmg: 0 });
      ev(g, 'moth', { what: 'dive', x: e.x, y: e.y, z: e.z }); }

    /* ---------------- 예고가 끝난 공격 ---------------- */
    const segDist = (x, z, h) => { const dx = h.x2 - h.x, dz = h.z2 - h.z, k = clamp(((x - h.x) * dx + (z - h.z) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x - h.x - dx * k, z - h.z - dz * k); };
    // 남는 불길: 타오르는 동안 밟으면 덴다
    function fires(g, dt) {
      const p = g.p; for (const h of g.hazards) {
        if (h.kind !== 'fire') continue; h.tick -= dt;
        if (h.tick <= 0 && !p.dead && p.y < 0.5 && Math.hypot(p.x - h.x, p.z - h.z) < h.r) { h.tick = 0.5; hurtPlayer(g, h.dmg, h.x, h.z, 'fire'); }
      }
    }
    const more = [];
    function strike(g, h) {
      if (ICE.KINDS[h.kind]) { ICE.strike(g, h); return; } const p = g.p, alive = !p.dead;
      if (h.kind === 'ember') {
        ev(g, 'boom', { x: h.x, y: 0.4, z: h.z, r: h.r }); if (alive && p.y < 0.9 && Math.hypot(p.x - h.x, p.z - h.z) < h.r) hurtPlayer(g, h.dmg, h.x, h.z, 'ember');
        more.push({ kind: 'fire', id: h.id, x: h.x, z: h.z, r: h.r * 0.8, t: EMBER.burn, max: EMBER.burn, dmg: 5, tick: 0.35 });
      } else if (h.kind === 'net') {
        ev(g, 'zapline', { x: h.x, z: h.z, x2: h.x2, z2: h.z2 }); // 두 가닥이 겹친 곳에서도 한 번만 다친다
        if (alive && p.y < 0.9 && !(g.t - p.netT < 0.2) && segDist(p.x, p.z, h) < h.r) { p.netT = g.t; hurtPlayer(g, h.dmg, p.x, p.z - 2, 'net'); }
      } else if (h.kind === 'burrow') {
        const e = g.enemies.find((q) => q.id === h.id); if (!e || e.hp <= 0) return; e.under = false; e.y = 0; digMode(e, 'daze', DIG.daze); ev(g, 'dig', { what: 'burst', x: h.x, z: h.z, r: h.r });
        if (alive && p.y < 0.9 && Math.hypot(p.x - h.x, p.z - h.z) < h.r) hurtPlayer(g, h.dmg, h.x, h.z, 'burrow'); for (const a of g.allies) if (a.hp > 0 && Math.hypot(a.x - h.x, a.z - h.z) < h.r) a.hp -= h.dmg;
      } else if (h.kind === 'dark') {
        const out = Math.hypot(p.x - h.x, p.z - h.z) > h.r; ev(g, 'moth', { what: 'dark', x: h.x, y: 3, z: h.z, r: h.r, safe: !out });
        if (alive && out) { g.stats.darkHits++; hurtPlayer(g, h.dmg, p.x, p.z - 3, 'dark'); }
      }
    }
    // 지금 자리가 위험하면 피할 방향, 아니면 null (자동 조종과 시험이 쓴다)
    function escape(g, h) {
      if (ICE.KINDS[h.kind]) return ICE.escape(g, h);
      const p = g.p, dx = p.x - h.x, dz = p.z - h.z, d = Math.hypot(dx, dz);
      if (h.kind === 'dark') return d > h.r - 1.5 ? { x: -dx, z: -dz } : null;
      if (h.kind === 'net') return segDist(p.x, p.z, h) < h.r + 0.5 ? { x: 0, z: 1 } : null;
      if (h.kind === 'swoop') { if (segDist(p.x, p.z, h) > h.r + 0.6) return null; const lx = h.x2 - h.x, lz = h.z2 - h.z; let side = dx * lz - dz * lx >= 0 ? 1 : -1; if (Math.abs(p.x) > 9 && lz * side * p.x > 0) side = -side; return { x: lz * side, z: -lx * side }; } // 길 끝에서는 안쪽으로
      return d < h.r + 0.6 ? (d < 0.3 ? { x: p.x > 0 ? -1 : 1, z: 0.4 } : { x: dx, z: dz }) : null;
    }
    // 이번 걸음에 새로 생긴 위험(남은 불길)을 더한다
    function settle(g) { if (more.length) g.hazards.push(...more.splice(0)); }

    return { born, guard, weak, struck, died, jolt, knock, unearth, melt: ICE.melt, dazzle: ICE.dazzle, step: (g, e, dt) => { if (ICE.mine(e)) return ICE.step(g, e, dt); if (e.variant === 'moth') moth(g, e, dt); else if (e.type === 'gate') gate(g, e, dt); else if (e.type === 'digger') return digger(g, e, dt); else return false; return true; }, fires, strike, settle, escape };
  }

  const api = { NAMES, nameOf, byName, WHY, BOSSES, bossOf, MOTH, GATE, DIG, perches, make };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NF_FPS_FOES = api;
})(typeof window !== 'undefined' ? window : globalThis);
