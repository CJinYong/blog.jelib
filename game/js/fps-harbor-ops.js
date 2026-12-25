/* 최전선 — 서리 항구의 작전 넷: 자료와 새 단계의 규칙. 화면과 무관하며 Node에서도 실행된다. fps-ops.js 가 합쳐 쓴다
   새 단계: beacon 탐조등으로 부표를 비춰 깨운다 / rounds 배를 조이는 얼음 기둥을 깬다 / hunt 달아나는 가오리를 쫓는다 / carry 식어 가는 불씨를 화톳불을 따라 나른다 / kindle 등대에 불을 옮긴다 */
(function (root) {
  'use strict';
  const { ko } = typeof module !== 'undefined' && module.exports ? require('./fps-lang.js') : root.NF_FPS_LANG;
  const HARBOR = typeof module !== 'undefined' && module.exports ? require('./fps-harbor.js') : root.NF_FPS_HARBOR;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pct = (n) => Math.floor(n * 100 + 1e-6);
  const BUOY = { need: 36, fade: 0.004, r: 1.3, near: 10 }, SHIP = { key: 'ship', r: 2.4, name: [ko('구조선')], crush: 0.0048 }, CHASE = { t: 21, near: 15, heal: 0.09, again: 11 };
  const EMBER = { cool: 1 / 34, hit: 0.055, warm: 0.3, low: 0.3, light: 7, r: 3.6, foe: 5.5, each: 2 }, LAMPUP = { t: 62, r: 4.6, end: 6, look: [-20, -232] };

  const STARS = {
    beam: { type: 'up', text: (n) => ko`탐조등 빛 속에서 적 ${n}마리 처치`, have: (g) => g.stats.beam },
    shells: { type: 'up', text: (n) => ko`얼음고둥의 껍데기 ${n}개 깨기`, have: (g) => g.stats.shells },
    ship: { type: 'floor', text: (n) => ko`구조선 체력 ${pct(n)}% 이상 남기기`, have: (g) => g.op.wards.reduce((m, w) => Math.min(m, Math.max(0, w.hp) / w.max), 1) },
    flips: { type: 'up', text: (n) => ko`빙하 가오리를 ${n}번 뒤집기`, have: (g) => g.stats.flips },
    slips: { type: 'max', text: () => ko('달아난 가오리를 한 번도 놓치지 않기'), have: (g) => g.op.slips },
    cold: { type: 'max', text: () => ko('불씨의 온기를 30% 아래로 떨어뜨리지 않기'), have: (g) => g.op.cold },
  };
  const LOST = { ship: ko('구조선이 얼음에 부서졌습니다'), ember: ko('불씨가 꺼졌습니다') };
  const HELP = {
    ship: ko('얼음 기둥이 서 있는 동안 배가 조여 듭니다. 벌레보다 기둥을 먼저, 수류탄으로 깨세요.'),
    ember: ko('불씨는 화톳불 곁에서 다시 데워집니다. 적을 줄인 뒤 다음 화톳불까지 단숨에 달리세요.'),
  };

  const OPS = [
    { id: 'h1', map: 'harbor', name: ko('먼 북쪽의 신호'), stage: 2, z: -36, power: [2.3, 1.05], deep: 3, kit: { level: 10, picks: 3, credits: 800 },
      goal: ko('탐조등으로 얼어붙은 부표 다섯을 비추어 깨우세요'), teach: ko('탐조등 곁에 서면 보는 쪽을 비춥니다. 빛 속의 적은 느려지고 더 크게 다칩니다'),
      intro: ko('도심의 등대가 켜진 지 사흘째 밤, 지도에도 없는 북쪽 끝에서 아주 오래된 신호가 왔습니다. 얼어붙은 항구입니다. 답을 보내려면 잠든 부표들을 빛으로 깨워야 합니다.'), outro: ko('부표들이 함께 깜박였어요. 그러자 저쪽에서도 바로 답이 왔어요. 저 끝에 무언가 아직 깨어 있어요.'),
      phases: [{ beacon: [[9.5, -57], [-11, -64], [-0.5, -73], [-11, -82], [9.2, -100]], waves: ['crawler 14, spitter 4', 'whelk 3, crawler 13', 'crawler 15, charger 4, wisp 3', 'whelk 4, crawler 12, bomber 5', 'veil 1, crawler 14, ram 2', 'crawler 16, whelk 3, spitter 5', 'whelk 5, crawler 14, charger 3', 'crawler 18, bomber 6, ram 3'] }],
      stars: [['beam', 55], ['deaths', 1]] },
    { id: 'h2', map: 'harbor', name: ko('얼음에 갇힌 배'), stage: 1, z: -33, power: [2.45, 2.1], night: [1.14, 1.12], deep: 5, wards: { kind: SHIP, hp: 1500, at: [[0, -44]] }, kit: { level: 10, picks: 3, credits: 900 },
      goal: ko('구조선이 부서지기 전에 얼음 기둥을 모두 깨세요'), teach: ko('얼음 기둥에는 총보다 수류탄과 폭발이 잘 듭니다. 탐조등을 비추면 녹습니다'),
      intro: ko('이 항구를 마지막으로 떠나려던 구조선이 부두 앞에 얼어붙어 있습니다. 얼음 기둥이 자라나 배를 조여 옵니다. 부서지기 전에 풀어 주세요.'), outro: ko('배 안에서 항해 일지를 찾았어요. 「가장 오래된 등대가 첫 불을 켰고, 다른 등대는 모두 그 불을 나눠 받았다」고 적혀 있어요.'),
      phases: [{ rounds: [
        { ice: [[-4.4, -48.6], [4.6, -46.8]], wave: 'crawler 14, spitter 4, whelk 2' }, { ice: [[4.2, -39.4], [-3.2, -38.2], [0.4, -50.6]], wave: 'crawler 14, bomber 5, charger 3' },
        { ice: [[-4.6, -48.8], [4.8, -45], [-2.8, -38]], wave: 'whelk 4, crawler 13, ram 2' }, { ice: [[4.4, -48.4], [3.6, -39], [-3.8, -39.2], [-1.2, -50.8]], wave: 'crawler 16, gate 2, wisp 4, spitter 4' },
        { ice: [[-4.4, -48.6], [4.6, -47.4], [4.2, -39.4], [-3.2, -38.2]], wave: 'whelk 4, crawler 14, charger 4, bomber 5' }, { ice: [[-4.8, -46.6], [4.8, -46.4], [2.4, -50.4], [-2.4, -50.6], [3.6, -38.8]], wave: 'whelk 5, crawler 16, ram 3, gate 2, spitter 5' }] }],
      stars: [['ship', 0.6], ['shells', 12]] },
    { id: 'h3', map: 'harbor', name: ko('얼음 밑의 사냥'), stage: 2, z: -28, power: [3.1, 3.3], night: [1.04, 1.04, 1], deep: 6, giant: 1.06, brk: 0.028, kit: { level: 11, picks: 3, credits: 1000 },
      goal: ko('달아나는 빙하 가오리를 쫓아가 쓰러뜨리세요'), teach: ko('금이 도는 원에서 벗어나세요. 솟은 가오리는 한동안 얼음 위에 얹혀 아가미를 드러냅니다'),
      intro: ko('배를 가둔 것은 추위가 아니었습니다. 얼음 밑을 도는 빙하 가오리가 물길을 얼립니다. 다치면 북쪽으로 달아날 테니, 숨을 고르기 전에 쫓아가세요.'), outro: ko('얼음 밑이 조용해졌어요. 이상해요. 가오리는 다칠 때마다 등대 쪽으로만 갔어요. 저 애도 추웠던 걸까요.'),
      phases: [{ hold: ['crawler 14, spitter 5, whelk 3'] }, { hunt: [-38, -64, -92], say: ko('얼음 밑에서 큰 그림자가 다가옵니다'), stream: ['crawler 9, spitter 2', 'whelk 2, crawler 7', 'crawler 8, charger 3', 'crawler 9, bomber 4', 'whelk 2, crawler 7, wisp 2'], call: ['crawler 13, spitter 4, whelk 2', 'whelk 4, crawler 12, ram 2'] }],
      stars: [['slips', 0], ['flips', 3]] },
    { id: 'h4', map: 'harbor', name: ko('가장 오래된 등대'), last: true, stage: 2, z: -12, bare: true, power: [2.15, 1.05], night: [1.05, 1.05, 1], deep: 6, giant: 0.75, kit: { level: 12, picks: 3, credits: 1200 },
      goal: ko('불씨를 꺼뜨리지 말고 등대까지 데려가 불을 켜세요'), teach: ko('불씨는 들고 있는 동안 식습니다. 화톳불을 켜면 다시 데워지고, 쓰러져도 그곳에서 일어납니다'),
      intro: ko('첫 등대에 되돌린 불씨에서 한 조각을 나눠 왔습니다. 이 불은 본래 이곳에서 태어났습니다. 식기 전에 화톳불을 이어 가며 등대까지 데려가세요.'),
      outro: ko('등대지기의 방에는 아무도 없었습니다. 낡은 태엽만이 혼자 신호를 보내고 있었습니다. 누구든 불을 가져와 달라고, 아주 오래, 한 번도 쉬지 않고.'),
      ending: [ko('가장 오래된 등대가 천천히 눈을 떴습니다. 빛이 얼음 위를 한 바퀴 돌자, 벌레들은 싸움을 멈추고 그 아래에 모여 앉았습니다.'), ko('이제 배들은 북쪽 길로도 다닙니다. 겨울이면 등대 아래에서 벌레들이 몸을 녹입니다.'), ko('나래: 첫불대, 지도에 새 등대를 그려 넣었어요. 이름은 비워 뒀어요. 여러분이 지어 주세요.')],
      phases: [{ carry: [[0, -36], [-2.5, -55], [2.5, -80]], waves: ['crawler 14, spitter 4', 'whelk 3, crawler 12, charger 2', 'crawler 15, gate 2, bomber 5', 'whelk 4, crawler 13, wisp 4', 'veil 1, crawler 15, charger 4, ram 2', 'whelk 4, gate 3, crawler 13, spitter 5', 'crawler 18, ram 3, bomber 6, charger 3', 'whelk 5, crawler 15, gate 3, wisp 4'] },
        { kindle: [0, -98.5], say: ko('등대의 불받이에 닿았습니다. 곁에 서서 불을 옮기세요'), stream: ['crawler 10, spitter 3', 'whelk 3, crawler 8', 'crawler 9, charger 3, wisp 2', 'gate 2, crawler 8, bomber 3'], giant: 'boss:ray 1, crawler 8' }],
      stars: [['cold', 0], ['deaths', 3]] },
  ];

  // 판의 상태에 더하는 것. marks: 비출 부표와 켤 화톳불, den: 가오리가 숨은 자리, ember: 불씨
  const state = () => ({ marks: [], den: null, chase: 0, slips: 0, cold: 0, ember: null, base: null, focus: null, wait: 0, glow: 0, done: 0 });
  const mark = (kind, id, x, z, r) => ({ kind, id, x, z, r, k: 0, on: false, now: false });

  /* C: fps-ops.js 의 도구 { say, muster, alive, end, next, hurt } */
  function make(R, C) {
    const { ev } = R, say = C.say, near = (a, x, z, r) => Math.hypot(a.x - x, a.z - z) < r, foes = (g, x, z, r) => g.enemies.some((e) => e.hp > 0 && !e.under && !e.still && !e.air && near(e, x, z, r));
    const refill = (g, list, dt) => { const o = g.op; if (g.queue.length || g.enemies.filter((e) => !e.still).length > 2) return; if (!g.hold) g.waveT -= dt; if (g.waveT <= 0) { C.muster(g, list[o.k++ % list.length], true); g.waveT = 4; } };
    const ENTER = {
      beacon(g, ph) { g.op.marks = ph.beacon.map(([x, z], i) => mark('buoy', i, x, z, BUOY.r)); },
      rounds(g) { g.op.wait = 3; },
      hunt(g, ph) { const o = g.op; o.den = ph.hunt[0]; o.focus = o.den; o.k = 0; o.wait = 3; o.squads = 0; o.t = 14; o.base = Math.min(g.p.z, o.den + 12); },
      carry(g, ph) { const o = g.op; o.marks = [mark('fire', 0, 0, o.def.z - 3, EMBER.r)].concat(ph.carry.map(([x, z], i) => mark('fire', i + 1, x, z, EMBER.r))); o.marks[0].on = true; o.marks[0].k = 1; o.ember = { heat: 1, held: true, x: 0, z: o.def.z, low: false }; o.base = o.def.z; o.focus = o.def.z - 14; g.waveT = 5; },
      kindle(g, ph) { const o = g.op; o.marks.push(mark('altar', o.marks.length, ph.kindle[0], ph.kindle[1], LAMPUP.r)); o.wait = 5; o.squads = 0; o.t = 9; o.focus = ph.kindle[1]; o.pulse = 0; },
    };
    // 얼음 기둥: 움직이지 않는 적으로 다룬다
    function grow(g, list) { const o = g.op; for (const [x, z] of list) { const e = R.spawnEnemy(g, 'spike', x, z); e.still = true; e.dir = x * 1.7 + z; g.solids = g.solids.concat({ x, z, r: e.r, ice: e.id }); if (Math.hypot(g.p.x - x, g.p.z - z) < e.r + 0.6) g.p.z += 1.8; ev(g, 'ice', { what: 'grow', x, z, r: 1.6 }); } }
    const thawed = (g) => { if (g.solids.some((s) => s.ice && !g.enemies.some((e) => e.id === s.ice && e.hp > 0))) g.solids = g.solids.filter((s) => !s.ice || g.enemies.some((e) => e.id === s.ice && e.hp > 0)); };

    const FLOW = {
      /* 부표: 탐조등 빛이 닿아 있는 동안 차오르고, 떠나면 조금씩 식는다. 깨어난 부표는 둘레의 적을 눈부시게 한다 */
      beacon(g, ph, dt) {
        const o = g.op, left = () => o.marks.filter((m) => !m.on).length;
        for (const m of o.marks) {
          if (m.on) continue; m.now = g.sites.some((s) => s.kind === 'light' && HARBOR.shone(s, m.x, m.z, 1.2)); m.k = clamp(m.k + (m.now ? dt / BUOY.need : -dt * BUOY.fade), 0, 1); if (m.k < 1) continue;
          m.on = true; m.now = false; o.lit = (o.lit || 0) + 1; o.base = Math.min(o.def.z, m.z + 24); o.focus = Math.min(o.focus == null ? 0 : o.focus, m.z - 14); for (const e of g.enemies) if (e.hp > 0 && near(e, m.x, m.z, BUOY.near) && e.type !== 'boss') { e.held = Math.max(e.held, 2.5); e.lit = 2.5; }
          ev(g, 'opMark', { kind: 'buoy', id: m.id, x: m.x, z: m.z, r: BUOY.near }); say(g, left() ? ko`부표가 깨어났습니다. ${left()}곳 남았습니다` : ko('부표가 모두 깨어났습니다. 남은 적을 물리치세요'), 'wave');
        }
        if (left()) refill(g, ph.waves, dt); else if (!g.queue.length && !C.alive(g)) C.next(g);
      },
      /* 얼음 기둥: 서 있는 수만큼 배가 조여 든다. 모두 깨고 적을 물리치면 다음 기둥이 자란다 */
      rounds(g, ph, dt) {
        const o = g.op, w = o.wards[0], up = g.enemies.filter((e) => e.type === 'spike' && e.hp > 0).length; thawed(g); o.pillars = up;
        if (up) { w.hp -= w.max * SHIP.crush * up * dt; o.creak = (o.creak || 0) + dt; if (o.creak > 2.6) { o.creak = 0; ev(g, 'wardHit', { id: w.id, kind: 'ship', x: w.x, y: 1.4, z: w.z, creak: true }); } if (w.hp <= 0) { w.hp = 1; C.hurt(g, w, 1e6); return; } }
        if (o.wait > 0) { if (!g.hold) o.wait -= dt; if (o.wait <= 0) { const r = ph.rounds[o.k++]; grow(g, r.ice); C.muster(g, r.wave, true); say(g, ko('얼음 기둥이 배를 조여 옵니다. 기둥을 깨세요'), 'boss'); } return; }
        if (up || g.queue.length || C.alive(g)) return; if (o.k >= ph.rounds.length) { ev(g, 'opMark', { kind: 'ship', id: 0, x: w.x, z: w.z, r: 8 }); C.next(g); return; }
        o.wait = 10; w.hp = Math.min(w.max, w.hp + w.max * 0.1); say(g, ko('배가 조금 풀렸습니다. 곧 다시 얼어붙습니다'), 'wave');
      },
      /* 사냥: 체력이 줄 때마다 가오리가 북쪽 숨구멍으로 달아난다. 늦으면 숨을 고르며 체력을 되찾는다 */
      hunt(g, ph, dt) {
        const o = g.op, p = g.p; if (o.wait > 0) { o.wait -= dt; if (o.wait <= 0) C.muster(g, 'boss:ray 1, crawler 8', true); return; }
        const e = g.enemies.find((q) => q.variant === 'ray' && q.hp > 0); if (!e) { if (!g.queue.some((q) => q.type === 'boss')) { if (o.chase) o.chase = 0; if (!g.queue.length && !C.alive(g)) C.next(g); } return; }
        if (e.phase > o.leg) { o.leg = e.phase; o.den = o.focus = ph.hunt[o.leg]; o.chase = CHASE.t; C.muster(g, ph.call[o.leg - 1], false); say(g, ko('가오리가 북쪽으로 달아납니다. 숨을 고르기 전에 쫓아가세요'), 'boss'); ev(g, 'opMark', { kind: 'den', id: o.leg, x: 0, z: o.den, r: 6 }); }
        if (o.chase > 0) {
          if (!p.dead && Math.abs(p.z - o.den) < CHASE.near) { o.chase = 0; o.base = o.den + 12; say(g, ko('따라잡았습니다'), 'wave'); return; }
          o.chase -= dt; if (o.chase <= 0) { o.chase = CHASE.again; o.slips++; e.hp = Math.min(e.max * (o.leg === 1 ? 0.66 : 0.33), e.hp + e.max * CHASE.heal); ev(g, 'ray', { what: 'heal', x: e.x, y: 0, z: e.z }); say(g, ko('가오리가 숨을 고르며 체력을 되찾습니다'), 'boss'); } return;
        }
        o.t -= dt; if (o.t > 0 || g.queue.length) return; o.t = 11; if (g.enemies.length > 9) return; g.lot = { seed: g.seedOf(60 + o.squads) }; C.muster(g, ph.stream[o.squads++ % ph.stream.length], false); if (o.squads % 3 === 0) R.enlist(g, 170 + o.deep * 8);
      },
      /* 불씨: 들고 있는 동안 식는다. 켜진 화톳불 곁에서 데워지고, 다음 화톳불은 곁에 적이 없어야 붙는다 */
      carry(g, ph, dt) {
        const o = g.op, p = g.p; if (warmth(g, dt)) return; const m = o.marks.find((q) => q.kind === 'fire' && !q.on);
        if (m && !p.dead && o.ember.held) { m.now = near(p, m.x, m.z, m.r) && !foes(g, m.x, m.z, EMBER.foe); m.k = clamp(m.k + (m.now ? dt / EMBER.light : -dt * 0.05), 0, 1);
          if (m.k >= 1) { m.on = true; m.now = false; o.base = m.z + 2.4; o.focus = m.z - 12; g.core.hp = Math.min(g.core.max, g.core.hp + 200); ev(g, 'opMark', { kind: 'fire', id: m.id, x: m.x, z: m.z, r: 7 }); R.enlist(g, 160 + o.deep * 8); const far = !o.marks.some((q) => q.kind === 'fire' && !q.on); say(g, far ? ko('마지막 화톳불입니다. 등대가 눈앞입니다') : ko('화톳불을 켰습니다. 다음 불까지 이어 가세요'), 'wave'); g.waveT = Math.min(g.waveT, 1.5); } }
        else if (!m) { const t = ph.waves.length; if (o.k >= t && !g.queue.length && g.enemies.length <= 3) { C.next(g); return; } }
        const want = Math.min(ph.waves.length, o.marks.filter((q) => q.on).length * EMBER.each); if (o.k >= want || g.queue.length) return; if (!g.hold) g.waveT -= dt; if (g.waveT <= 0) { C.muster(g, ph.waves[o.k++], true); g.waveT = 6; }
      },
      /* 점등: 불받이 곁에 서 있는 동안 등대에 불이 옮겨 간다. 3분의 1마다 첫 빛이 길을 훑는다 */
      kindle(g, ph, dt) {
        const o = g.op, p = g.p, m = o.marks[o.marks.length - 1]; if (o.done > 0) { o.done -= dt; p.safe = g.t + 1; o.glow = Math.min(1, o.glow + dt * 0.45); if (!p.dead) { const q = Math.min(1, dt * 2.2), to = Math.atan2(p.x - LAMPUP.look[0], p.z - LAMPUP.look[1]) - p.yaw; p.yaw += Math.atan2(Math.sin(to), Math.cos(to)) * q; p.pitch += (0.16 - p.pitch) * q; } /* 켜지는 등대를 함께 올려다본다 */ for (const e of g.enemies) { e.held = 1; e.calm = true; } if (o.done <= 0) C.end(g, true); return; }
        if (warmth(g, dt)) return; if (o.wait > 0) { o.wait -= dt; if (o.wait <= 0) C.muster(g, ph.giant, true); }
        m.now = !p.dead && o.ember.held && near(p, m.x, m.z, m.r); if (m.now) m.k = Math.min(1, m.k + dt / LAMPUP.t); o.glow = m.k * 0.45;
        const step = Math.floor(m.k * 3 + 1e-6); if (step > o.pulse && step < 3) { o.pulse = step; flash(g, m, 26, 0.35); say(g, step === 1 ? ko('등대가 숨을 쉽니다. 첫 빛이 길을 훑습니다') : ko('등대가 깨어납니다. 조금만 더 버티세요'), 'wave'); }
        if (m.k >= 1) { m.on = true; o.done = LAMPUP.end; o.ember.held = false; g.queue = []; g.hazards = []; g.shots = g.shots.filter((s) => s.kind !== 'enemy'); ev(g, 'opMark', { kind: 'altar', id: m.id, x: m.x, z: m.z, r: 40 }); return; }
        o.t -= dt; if (o.t > 0 || g.queue.length) return; o.t = 10; if (g.enemies.length > 10) return; g.lot = { seed: g.seedOf(80 + o.squads) }; C.muster(g, ph.stream[o.squads++ % ph.stream.length], false); if (o.squads % 3 === 0) R.enlist(g, 170 + o.deep * 8);
      },
    };
    function flash(g, m, r, part) { ev(g, 'opMark', { kind: 'pulse', id: m.id, x: m.x, z: m.z, r }); for (const e of g.enemies.slice()) if (e.hp > 0 && !e.under && near(e, m.x, m.z, r)) { e.lit = 3; if (e.type !== 'boss') { e.held = Math.max(e.held, 1.6); R.hitEnemy(g, e, e.max * part, false, true, null, 'gear'); } else R.hitEnemy(g, e, e.max * 0.06, false, true, null, 'gear'); } }
    // 불씨의 온기. 다 식으면 진다
    function warmth(g, dt) {
      const o = g.op, p = g.p, b = o.ember; if (!b || o.done) return false; if (p.dead && b.held) { b.held = false; ev(g, 'opMark', { kind: 'drop', id: 0, x: b.x, z: b.z, r: 2 }); say(g, ko('불씨를 떨어뜨렸습니다. 다시 집으세요'), 'boss'); }
      if (b.held) { b.x = p.x; b.z = p.z; } else if (!p.dead && near(p, b.x, b.z, 1.8)) { b.held = true; ev(g, 'pickup', { kind: 'charge' }); }
      const at = o.marks.some((m) => (m.kind === 'fire' && m.on || m.kind === 'altar') && near(b, m.x, m.z, m.r + 0.6)); b.warm = at; b.heat = clamp(b.heat + dt * (at ? EMBER.warm : -EMBER.cool * (b.held ? 1 : 0.6)), 0, 1);
      if (b.heat < EMBER.low && !b.low) { b.low = true; o.cold++; say(g, ko('불씨가 식어 갑니다. 화톳불로 가세요'), 'boss'); } else if (b.heat > EMBER.low + 0.15) b.low = false;
      if (b.heat <= 0) { ev(g, 'opMark', { kind: 'out', id: 0, x: b.x, z: b.z, r: 3 }); C.end(g, false, 'ember'); return true; } return false;
    }
    // 맞으면 불씨도 식는다
    function taken(g) { const b = g.op.ember; if (b && b.held && !g.op.done) b.heat = Math.max(0.01, b.heat - EMBER.hit); }

    /* 자동 조종: 서 있을 자리와 바라볼 곳 */
    function spot(g) {
      const o = g.op, ph = o.def.phases[o.n];
      if (ph.beacon) { const m = o.marks.find((q) => !q.on), s = m && g.sites.filter((q) => q.kind === 'light' && q.state !== 'broken' && Math.hypot(q.x - m.x, q.z - m.z) < HARBOR.LIGHT.len).sort((a, b) => Math.abs(a.z - g.p.z) - Math.abs(b.z - g.p.z))[0]; return s ? { x: s.x + (s.x < 0 ? 1.5 : -1.5), z: s.z + 0.8, tight: 1.6 } : null; }
      if (ph.hunt) return o.wait > 0 ? null : { x: 0, z: o.den + (o.chase > 0 ? 8 : 10) }; if (ph.carry) { const b = o.ember; if (!b.held) return { x: b.x, z: b.z, tight: 0.8 }; const m = o.marks.find((q) => !q.on), last = o.marks.filter((q) => q.on).pop(), busy = g.enemies.filter((e) => e.hp > 0 && near(e, g.p.x, g.p.z, 26)).length; const go = m && (g.op.k >= Math.min(ph.waves.length, o.marks.filter((q) => q.on).length * EMBER.each) && busy < 5 && b.heat > 0.5 || near(g.p, m.x, m.z, 6)); const t = go ? m : last; return { x: t.x + 1, z: t.z + 1.2, tight: 1.6 }; }
      if (ph.kindle) { const b = o.ember, m = o.marks[o.marks.length - 1]; return b.held ? { x: m.x + 1, z: m.z + 2, tight: 2 } : { x: b.x, z: b.z, tight: 0.8 }; } return null;
    }
    function gaze(g) { const o = g.op, ph = o.def.phases[o.n]; if (!ph.beacon) return null; const m = o.marks.find((q) => !q.on), s = g.sites.find((q) => q.held); return m && s && !g.enemies.some((e) => e.hp > 0 && near(e, g.p.x, g.p.z, 9)) ? { x: m.x, y: 1.6, z: m.z, h: 0 } : null; }
    return { ENTER, FLOW, taken, spot, gaze };
  }
  /* 화면에 적을 것: 지금 할 일 한 줄, 위쪽 두 막대, 가리킬 곳. 다른 작전이면 null */
  function hud(F) {
    const foes = (g) => ko`남은 적 ${g.enemies.filter((e) => !e.still).length + g.queue.length}`, ray = (g) => g.enemies.find((e) => e.variant === 'ray' && e.hp > 0), far = (g, x, z) => Math.hypot(g.p.x - x, g.p.z - z);
    // 이 탐조등의 빛이 닿는, 아직 잠든 부표 가운데 가장 가까운 것
    const asleep = (g, s) => g.op.marks.filter((m) => !m.on && Math.hypot(s.x - m.x, s.z - m.z) < HARBOR.LIGHT.len).sort((a, b) => far(g, a.x, a.z) - far(g, b.x, b.z))[0], mine = (g) => g.sites.find((s) => s.kind === 'light' && s.held);
    function line(g) {
      const o = g.op, ph = o.def.phases[o.n]; if (!ph) return null;
      if (ph.beacon) { const n = o.marks.filter((m) => m.on).length, cur = o.marks.find((m) => m.now), s = mine(g); return n >= o.marks.length ? `${ko`깨운 부표 ${n}/${o.marks.length}`} · ${foes(g)}` : `${ko`깨운 부표 ${n}/${o.marks.length}`} · ${cur ? ko`비추는 중 ${pct(cur.k)}%` : !s ? ko('탐조등 곁에 서세요') : asleep(g, s) ? ko('부표를 비추세요') : ko('다음 탐조등으로 가세요')}`; }
      if (ph.rounds) { const head = ko`웨이브 ${Math.max(1, o.k)}/${ph.rounds.length}`; return `${head} · ${o.pillars ? ko`얼음 기둥 ${o.pillars}` : o.wait > 0 && !g.hold ? ko`다음 얼음까지 ${Math.ceil(o.wait)}초` : foes(g)}`; }
      if (ph.hunt) { const e = ray(g); return o.chase > 0 ? ko`달아난 가오리를 쫓으세요 · ${Math.ceil(o.chase)}초` : e ? `${ko`사냥터 ${o.leg + 1}/${ph.hunt.length}`} · ${foes(g)}` : foes(g); }
      if (ph.carry) { const n = o.marks.filter((m) => m.on).length, m = o.marks.find((q) => !q.on), head = ko`화톳불 ${n}/${o.marks.length}`; return !o.ember.held ? `${head} · ${ko('떨어진 불씨를 집으세요')}` : m && m.now ? `${head} · ${ko`불 붙이는 중 ${pct(m.k)}%`}` : m && far(g, m.x, m.z) < m.r ? `${head} · ${ko('둘레의 적을 먼저 물리치세요')}` : m ? `${head} · ${ko`다음 화톳불까지 ${Math.round(far(g, m.x, m.z))}m`}` : `${head} · ${foes(g)}`; }
      if (ph.kindle) { const m = o.marks[o.marks.length - 1]; return m.on ? ko('등대가 켜집니다') : `${ko`등대에 옮긴 불 ${pct(m.k)}%`} · ${!o.ember.held ? ko('떨어진 불씨를 집으세요') : m.now ? ko('버티세요') : ko('불받이 곁으로 가세요')}`; }
      return null;
    }
    function gauges(g) {
      const o = g.op, ph = o.def.phases[o.n]; if (!ph) return null; const core = [ko('내 코어'), g.core.hp / g.core.max, true];
      if (ph.beacon) { const s = g.sites.filter((q) => q.kind === 'light').sort((a, b) => (b.held ? 1 : 0) - (a.held ? 1 : 0) || far(g, a.x, a.z) - far(g, b.x, b.z))[0]; return [core, [ko('탐조등 온기'), s && s.state !== 'broken' ? s.heat / s.max : 0, true, !s || s.state === 'broken']]; }
      if (o.ember) return [core, [ko('불씨의 온기'), o.done ? 1 : o.ember.heat, true, !o.ember.held]]; return null;
    }
    // 가리킬 곳. away 이면 화면 밖일 때만 알린다
    function goal(g) {
      const o = g.op, ph = o.def.phases[o.n], at = (x, z, name, y, away) => ({ x, y: y || 2.4, z, name, away: !!away }); if (!ph) return null;
      if (ph.beacon) { const on = mine(g), m = on && asleep(g, on); if (m) return at(m.x, m.z, ko('부표'), 3); const s = g.sites.filter((q) => q.kind === 'light' && q !== on && q.state !== 'broken' && asleep(g, q)).sort((a, b) => far(g, a.x, a.z) - far(g, b.x, b.z))[0]; return s ? at(s.x, s.z, ko('탐조등'), 3.4) : null; }
      if (ph.rounds) { const e = g.enemies.filter((q) => q.type === 'spike' && q.hp > 0).sort((a, b) => far(g, a.x, a.z) - far(g, b.x, b.z))[0]; return e ? at(e.x, e.z, ko('얼음 기둥'), 3.2) : at(o.wards[0].x, o.wards[0].z, o.wards[0].name, 4, true); }
      if (ph.hunt) return o.chase > 0 ? at(0, o.den, ko('가오리의 숨구멍'), 2) : null;
      if (ph.carry || ph.kindle) { if (o.done) return null; if (!o.ember.held) return at(o.ember.x, o.ember.z, ko('떨어진 불씨'), 1.4); const m = o.marks.find((q) => !q.on); return m && far(g, m.x, m.z) > m.r ? at(m.x, m.z, m.kind === 'altar' ? ko('등대의 불받이') : ko('화톳불'), 2.6) : null; }
      return null;
    }
    return { line, gauges, goal };
  }
  const kindOf = (ph) => ['beacon', 'rounds', 'hunt', 'carry', 'kindle'].find((k) => ph[k]) || null;
  const waves = (ph) => (ph.rounds ? ph.rounds.length : ph.carry ? ph.waves.length : 0);

  const api = { OPS, STARS, LOST, HELP, BUOY, SHIP, CHASE, EMBER, LAMPUP, state, make, hud, kindOf, waves };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NF_FPS_HARBOR_OPS = api;
})(typeof window !== 'undefined' ? window : globalThis);
