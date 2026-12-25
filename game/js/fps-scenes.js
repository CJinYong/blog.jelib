/* 최전선 — 연출 장면: 작전의 시작, 이긴 순간, 이야기의 배경, 화면 사이의 어두워짐.
   앞쪽은 화면과 무관한 계획(어디서 어디로, 몇 초 동안 보는가)이라 Node에서도 실행되고, 뒤쪽 create 가 카메라와 글과 건너뛰기를 맡는다.
   장면은 진짜 판(g)을 읽기만 한다. 배우가 필요하면 따로 만든 판(stage)을 세워 보여 주므로 기록과 별에 영향이 없다 */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, LANG = node ? require('./fps-lang.js') : root.NF_FPS_LANG, { ko } = LANG;
  const TAU = Math.PI * 2, H = Math.PI / 2, clamp = (v) => Math.max(0, Math.min(1, v)), mix = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k), rnd = (a, b) => a + Math.random() * (b - a);
  const EYE = 1.7, CORE_Z = 12, HIVE_Z = -134;

  /* ---------------- 카메라 길 ----------------
     점들을 매끄럽게 잇는다. 먼 구간일수록 오래 지나 빠르기가 고르다. path(점들)(0~1) → [x, y, z] */
  function times(list) { const at = [0]; for (let i = 1; i < list.length; i++) at.push(at[i - 1] + Math.pow(Math.max(0.3, Math.hypot(list[i][0] - list[i - 1][0], list[i][1] - list[i - 1][1], list[i][2] - list[i - 1][2])), 0.7)); const all = at[at.length - 1] || 1; return at.map((v) => v / all); }
  function path(list, at) {
    at = at || times(list); const n = list.length - 1, slope = (i, q) => { const a = Math.max(0, i - 1), b = Math.min(n, i + 1); return (list[b][q] - list[a][q]) / Math.max(1e-6, at[b] - at[a]); };
    return (k) => {
      if (n < 1 || k <= 0) return list[0].slice(); if (k >= 1) return list[n].slice(); let i = 0; while (i < n - 1 && k > at[i + 1]) i++;
      const w = at[i + 1] - at[i], u = (k - at[i]) / w, u2 = u * u, u3 = u2 * u; return [0, 1, 2].map((q) => (2 * u3 - 3 * u2 + 1) * list[i][q] + (u3 - 2 * u2 + u) * w * slope(i, q) + (-2 * u3 + 3 * u2) * list[i + 1][q] + (u3 - u2) * w * slope(i + 1, q));
    };
  }
  // 빠르기: fly 느리게 떠나 빠르게 지나고 느리게 앉는다, land 움직이는 채로 들어와 느리게 앉는다, drift 고르게
  const PACE = { fly: (t) => mix(ease(t), 1 - (1 - t) * (1 - t), 0.14), land: (t) => 1 - Math.pow(1 - t, 2.4), drift: (t) => t };
  // 바라보는 곳을 카메라의 각도로
  const angles = (pos, look) => { const x = look[0] - pos[0], y = look[1] - pos[1], z = look[2] - pos[2]; return { yaw: Math.atan2(-x, -z), pitch: Math.atan2(y, Math.hypot(x, z)) }; };

  /* ---------------- 시작 장면의 계획 ---------------- */
  // 전장마다 들어오는 쪽과 높이가 다르다. 모르는 전장은 기본값을 쓴다
  const WAY = { field: { side: 1, high: 5.4 }, canyon: { side: -1, high: 3.8 }, city: { side: 1, high: 6.2 }, harbor: { side: -1, high: 4.6 } }, PLAIN = { side: 1, high: 4.8 };
  const giantOf = (d) => { if (d.phases.some((p) => p.hunt)) return 'ray'; const m = /boss(?::(\w+))? \d/.exec(JSON.stringify([d.phases, d.kit || 0])); return m ? m[1] || 'boss' : null; };
  // 이 판에서 무엇을 소개할까
  function kind(g) {
    const o = g.op; if (!o) return 'tower'; const d = o.def, ph = d.phases[0] || {}, ward = o.wards && o.wards[0], towers = d.phases.filter((p) => p.tower).length;
    if (d.guide) return 'first'; if (ward) return ward.kind === 'cart' ? 'cart' : ward.kind === 'ship' ? 'ship' : 'pair'; if (ph.beacon) return 'buoy'; if (ph.carry) return 'ember';
    if (towers > 1 && d.stage + towers - 1 === 3) return 'hive'; if (giantOf(d)) return 'giant'; if (towers) return 'tower'; return 'horde';
  }
  // 적을 미리 보여 줄 자리: 내 앞쪽 멀리, 방어탑에 겹치지 않게
  const lead = (g) => Math.max(g.p.z - 31, (g.tower && g.tower.hp > 0 ? g.tower.z : -999) + 15);
  // 1인칭으로 이어질 때의 눈과 시선. 마지막 점은 언제나 이것이라 이어질 때 튀지 않는다
  function eyes(p) { const c = Math.cos(p.pitch), far = 40; return { pos: [p.x, p.y + EYE, p.z], look: [p.x - Math.sin(p.yaw) * c * far, p.y + EYE + Math.sin(p.pitch) * far, p.z - Math.cos(p.yaw) * c * far] }; }

  /* 장면 하나 { t 초, pace, cast 배우, pos·look 점들, fov [처음, 끝] 시야각의 배율, still 멈춘 그림으로 쓸 때의 자리(0~1) } 의 목록을 돌려준다.
     how: full 처음 보는 작전, short 이미 아는 작전(1초), calm 움직이지 않는 그림 */
  function intro(g, how, tall) {
    const s = (WAY[g.mapKey] || PLAIN).side, a = intros(g, how, tall, s), n = free(a, g); if (n > 0.3) return a;
    const b = intros(g, how, tall, -s); return free(b, g) > n ? b : a; // 바위나 포대가 가리지 않는 쪽으로 내려온다
  }
  function intros(g, how, tall, s) {
    const p = g.p, end = eyes(p), w = WAY[g.mapKey] || PLAIN, y = w.high, tz = g.tower ? g.tower.z : p.z - 40, px = p.x, pz = p.z, k = kind(g), ward = g.op && g.op.wards && g.op.wards[0];
    if (how === 'short') return { kind: k, how, t: 1, shots: [{ t: 1, pace: 'land', pos: [[px + s * 2.4, 4.4, pz - 6.5], [px + s * 1.4, 3.6, pz - 3], end.pos], look: [[px, 3, pz - 50], end.look], fov: [1.06, 1] }] };
    const down = { t: 2.3, pace: 'land', pos: [[px + s * 4.6, y, pz - 9], [px + s * 3.2, y * 0.8, pz - 4.5], end.pos], look: [[px * 0.5, 2.4, pz - 46], end.look], fov: [0.96, 1] }, front = lead(g);
    let shots;
    if (k === 'cart') { // 불씨를 앞에서 마주 보다가 옆으로 돌아 뒤에 선다
      const x = ward.x, z = ward.z; shots = [{ t: 4.2, pace: 'fly', still: 0.12, pos: [[x - s * 2.3, 1.25, z - 5.2], [x - s * 5.2, 1.9, z - 1.6], [x - s * 4.6, 2.9, z + 4], end.pos], look: [[x, 2, z], [x, 2, z], [x, 2, z - 5], end.look], fov: [0.72, 1] }];
    } else if (k === 'ship') { const x = ward.x, z = ward.z; shots = [{ t: 4.3, pace: 'fly', still: 0.1, pos: [[x - s * 8, 1.4, z - 8.5], [x - s * 10, 2.6, z + 1], [x - s * 5.5, 3.6, z + 7], end.pos], look: [[x, 2.2, z - 1], [x, 2.2, z], [x, 2.2, z], end.look], fov: [0.86, 1] }];
    } else if (k === 'pair') { // 지킬 것 둘을 왼쪽에서 오른쪽으로 훑는다
      const [a, b] = g.op.wards, hi = a.kind === 'lamp' ? 5 : 1.9; shots = [{ t: 4.4, pace: 'fly', still: 0.04, pos: [[a.x + 4.6, 1.3, a.z + 5.4], [-1, 2.6, a.z + 7.4], [b.x - 4.8, 2.4, b.z + 7], end.pos], look: [[a.x, hi, a.z], [0, hi * 0.7, a.z - 9], [b.x, hi, b.z], end.look], fov: [0.8, 1] }];
    } else if (k === 'giant') { shots = [{ t: 2, pace: 'drift', cast: 'giant', still: 0.4, pos: [[s * 3.4, 0.8, front + 10.4], [s * 2.6, 1.25, front + 9.2]], look: [[0, 3.5, front], [0, 4, front]], fov: [0.92, 0.84] }, down];
    } else if (k === 'horde') { const gun = g.sites && g.sites.find((q) => q.kind === 'battery' && q.z < pz + 2); shots = [gun ? { t: 1.9, pace: 'drift', still: 0.3, pos: [[gun.x * 0.45, 1.2, gun.z + 3.4], [gun.x * 0.32, 1.7, gun.z + 4.4]], look: [[gun.x, 1.1, gun.z], [gun.x, 1.2, gun.z]], fov: [0.8, 0.86] } : { t: 2, pace: 'drift', cast: 'horde', still: 0.5, pos: [[s * 2.8, 0.7, front + 3.4], [s * 2.2, 1.25, front + 7.6]], look: [[-s * 0.6, 1.3, front - 8], [0, 1.4, front - 6]], fov: [0.84, 0.88] }, down];
    } else if (k === 'hive') { shots = [{ t: 2.2, pace: 'drift', cast: 'hive', still: 0.5, pos: [[s * 7.4, 1.4, HIVE_Z + 17.5], [s * 4.8, 2.6, HIVE_Z + 21]], look: [[0, 7, HIVE_Z], [0, 7.4, HIVE_Z]], fov: [0.96, 0.88] }, down];
    } else if (k === 'buoy') { const at = g.op.def.phases[0].beacon, a = at[at.length - 1], b = at[0]; shots = [{ t: 2.2, pace: 'drift', cast: 'op', still: 0, pos: [[a[0] * 0.32, 2.1, a[1] - 4.6], [0, 3.4, (a[1] + b[1]) / 2 - 4]], look: [[a[0], 1.4, a[1]], [b[0] * 0.6, 1.4, b[1]]], fov: [0.8, 0.9] }, down];
    } else if (k === 'ember') { shots = [{ t: 2.2, pace: 'drift', cast: 'op', still: 0.5, pos: [[-2.4, 1.6, -111], [-1.4, 2.8, -119]], look: [[-20, 36, -232], [-20, 37, -232]], fov: [0.66, 0.56] }, down]; // 켜야 할 큰 등대
    } else {
      const far = Math.abs(tz - pz), back = [[s * 7.4, 2.2, tz + 14], [s * 6, y, tz + 21], [s * 2.4, y * 0.92, mix(tz, pz, 0.72)], end.pos], shot = { t: 3 + far / 70, pace: 'fly', still: 0, pos: back, look: [[0, 5.6, tz], [0, 5.2, tz], [0, 3.6, tz], end.look], fov: [0.8, 1] };
      shots = k === 'first' ? [{ t: 1.9, pace: 'drift', cast: 'home', still: 0.6, pos: [[-4.6, 1.2, 2.2], [-3.2, 1.9, 1.6]], look: [[0, 3.1, CORE_Z], [0, 3.5, CORE_Z]], fov: [0.9, 0.84] }, Object.assign(shot, { t: 2.6 })] : [shot];
    }
    if (tall) for (const q of shots) { q.pos = q.pos.map((a, i) => (q === shots[shots.length - 1] && i === q.pos.length - 1 ? a : wider(a, q.look[Math.min(i, q.look.length - 1)], 1.16))); }
    if (how === 'calm') { const a = shots[0], at = a.still || 0, pos = path(a.pos)(at), look = path(a.look, a.look.length === a.pos.length ? times(a.pos) : null)(at); shots = [{ t: 2.7, pace: 'drift', cast: a.cast, pos: [pos], look: [look], fov: [a.fov[0], a.fov[0]] }, { t: 0.3, pace: 'drift', pos: [end.pos], look: [end.look], fov: [1, 1] }]; }
    return { kind: k, how, t: shots.reduce((n, q) => n + q.t, 0), shots };
  }
  // 세로 화면은 옆이 좁으므로 보는 것에서 조금 물러난다. 길 밖으로는 나가지 않는다
  const wider = (a, l, k) => [Math.max(-11, Math.min(11, l[0] + (a[0] - l[0]) * k)), Math.max(0.7, a[1]), l[2] + (a[2] - l[2]) * k];

  /* 장면의 어느 순간: { i 몇째 장면, k 그 안의 진행, pos, look, fov, dip 바뀌는 순간의 어두움 0~1 } */
  const CUT = 0.17, HUSH = 1000; // HUSH: 싸움이 끝난 뒤 건너뛰기를 받기까지(밀리초)
  function at(plan, t) {
    let i = 0, from = 0; while (i < plan.shots.length - 1 && t >= from + plan.shots[i].t) from += plan.shots[i++].t;
    const q = plan.shots[i], u = clamp((t - from) / q.t), k = PACE[q.pace || 'drift'](u), when = q.when || (q.when = times(q.pos)), look = (q.eyes || (q.eyes = path(q.look, q.look.length === q.pos.length ? when : null)))(k), pos = (q.way || (q.way = path(q.pos, when)))(k), cut = plan.how === 'calm' ? 0.3 : CUT;
    const dip = Math.max(i < plan.shots.length - 1 ? clamp(1 - (from + q.t - t) / cut) : 0, i ? clamp(1 - (t - from) / cut) : 0);
    return { i, k, u, pos, look, fov: mix(q.fov[0], q.fov[1], ease(k)), dip };
  }
  // 바위와 구조물 곁을 지날 때 살짝 비켜 간다. 끝으로 갈수록 힘을 빼 1인칭의 자리를 바꾸지 않는다
  function block(g) { const hard = (g.solids || []).map((q) => [q.x, q.z, q.r + 0.8]); if (g.tower && g.tower.hp > 0) hard.push([0, g.tower.z, 6]); for (const w of (g.op && g.op.wards) || []) hard.push([w.x, w.z, (w.r || 1.5) + 0.7]); return hard; }
  const room = (list, g) => { const f = path(list), hard = block(g); let m = 99; for (let k = 0; k < 0.95; k += 0.05) { const q = f(k); for (const [x, z, r] of hard) m = Math.min(m, Math.hypot(q[0] - x, q[2] - z) - r); } return m; };
  // 보여 줄 것과 카메라 사이를 바위나 탐조등이 가리는가. 보여 줄 것 자신(배, 불씨 수레)은 세지 않는다
  const hides = (q, g) => (g.solids || []).filter((o) => !q.look.some((a) => Math.hypot(a[0] - o.x, a[2] - o.z) < o.r)).map((o) => ({ x: o.x, z: o.z, r: (g.sites || []).some((l) => l.kind === 'light' && l.x === o.x && l.z === o.z) ? 1.5 : o.r }));
  function sight(q, g) { const list = hides(q, g); let m = 99; for (let t = 0.05; t < q.t * 0.7; t += q.t / 8) { const f = at({ shots: [q] }, t), a = f.pos, b = f.look; for (const o of list) for (let k = 0; k < 0.8; k += 0.1) m = Math.min(m, Math.hypot(mix(a[0], b[0], k) - o.x, mix(a[2], b[2], k) - o.z) - o.r); } return m; }
  const free = (plan, g) => Math.min(plan.how === 'calm' ? 99 : room(plan.shots[plan.shots.length - 1].pos, g), plan.how === 'short' ? 99 : sight(plan.shots[0], g));
  function dodge(pos, g, k) {
    if (pos[1] > 6) return pos; const hard = block(g);
    let [x, y, z] = pos; const f = 1 - k * k * k; for (const [a, b, r] of hard) { const dx = x - a, dz = z - b, d = Math.hypot(dx, dz); if (d < r) { const m = (r - d) * f, n = d || 1; x += (d ? dx / n : 1) * m; z += dz / n * m; } } return [x, y, z];
  }

  /* 처음 보는 작전만 길게 보여 준다. 이미 깼거나 이번에 한 번 본 것, 자유 출격으로 가 본 전장은 짧게 */
  function length(o) { return o.calm ? (o.known ? 'none' : 'calm') : o.known ? 'short' : 'full'; }
  const nameOf = (g) => (g.op ? 'op:' + g.op.id : g.daily ? 'day' : 'map:' + g.mapKey);
  // 설정과 기기가 움직임을 줄여 달라고 했는가
  const calmOf = (o) => !!(o.still || o.flash || o.shake < 0.35);

  /* ---------------- 이긴 순간 ----------------
     마지막 한 발의 여운을 잠깐 보고, 내 등대로 넘어가 불이 커지고 병사들이 기뻐하는 모습을 본다 */
  function victory(g, how, tall) {
    const z = CORE_Z, c = how === 'calm', q = c ? 1.18 : 1;
    const home = { t: c ? 2 : 2.1, pace: 'land', cast: 'cheer', pos: c ? [[4.4, 1.7, z - 11 * q]] : [[5.6, 0.9, z - 9.6], [4.4, 1.7, z - 11]], look: c ? [[0, 3, z]] : [[0, 2.6, z], [0, 3.2, z]], fov: [0.86, c ? 0.86 : 0.8] };
    if (tall) home.pos = home.pos.map((a) => [a[0] * 0.72, a[1], z + (a[2] - z) * 1.12]);
    return { kind: 'win', how, t: 0.95 + home.t, shots: [{ t: 0.95, free: true, pos: [[0, 0, 0]], look: [[0, 0, -1]], fov: [1, 1] }, home] };
  }

  /* ---------------- 이야기 ----------------
     글 한 장마다 장면 하나. 천천히 움직이다가 멈추고, 다음 장으로 넘길 때까지 그대로 살아 있다.
     open 은 처음 하는 사람이 첫 작전을 누를 때 한 번 들려준다. n4 와 h4 는 마지막 작전의 이야기라 글이 fps-ops.js 에 있다 */
  const OPENING = [
    ko('성운을 건너는 먼 길에는 등대가 서 있습니다. 배들은 그 불빛을 보고 집을 찾아갑니다.'),
    ko('어느 날 불빛을 먹는 벌레 떼가 길을 덮었습니다. 등대가 꺼지자 배들도 돌아오지 못했습니다.'),
    ko('그래도 불씨 하나가 남아 있습니다. 그 불씨를 들고 나선 사람들을 첫불대라고 부릅니다.'),
  ];
  const TALE = {
    open: [
      { cast: 'harbour', pos: [[-6.4, 1, 0.6], [-4.4, 1.7, -0.6]], look: [[1.6, 4.6, CORE_Z], [1, 5.2, CORE_Z]], fov: [0.94, 0.86] },
      { cast: 'swarm', pos: [[3.6, 0.9, -25.5], [2.4, 1.5, -23.5]], look: [[-0.6, 2.4, -44], [0, 2.8, -44]], fov: [0.9, 0.82] },
      { cast: 'crew', pos: [[3.6, 1.5, -2.2], [-1.6, 1.7, -3]], look: [[0.6, 1.9, 6], [-0.2, 2, 6]], fov: [0.74, 0.72] },
    ],
    n4: [
      { cast: 'ember', pos: [[5, 2.8, -112.4], [3, 1.9, -115.6]], look: [[0, 0.9, -122], [0, 0.8, -122]], fov: [0.8, 0.7] },
      { cast: 'rising', pos: [[-5.4, 0.9, 1.4], [-4.2, 1.5, 0.2]], look: [[0.8, 5, CORE_Z], [0.6, 7, CORE_Z]], fov: [0.94, 0.98] },
      { cast: 'fleet', pos: [[-3, 2.2, -36], [2, 3.4, -42]], look: [[4, 24, -110], [2, 25, -116]], fov: [0.86, 0.8] },
      { cast: 'farewell', pos: [[3.4, 1.2, 1.6], [2, 1.55, 2.4]], look: [[-0.8, 5, -22], [-1, 5.6, -22]], fov: [0.86, 0.82] },
    ],
    h4: [
      { cast: 'sleeping', pos: [[-1, 2.2, -112], [-1.6, 3, -120]], look: [[-20, 40, -232], [-20, 42, -232]], fov: [0.62, 0.5] },
      { cast: 'waking', pos: [[3, 1.5, -89.5], [1.4, 2.2, -92.5]], look: [[-10, 17, -160], [-11, 19, -160]], fov: [0.96, 0.9] },
      { cast: 'winter', pos: [[4.6, 1.1, -70], [3.2, 1.5, -71.6]], look: [[-1, 3.4, -84], [-1, 3.8, -84]], fov: [0.88, 0.82] },
      { cast: 'naming', pos: [[5, 1.4, -84], [3.4, 1.8, -83]], look: [[-8, 15, -160], [-9, 16, -160]], fov: [0.9, 0.86] },
    ],
  };
  function tale(name, i, how, tall) {
    const q = TALE[name] && TALE[name][i]; if (!q) return null; const c = how === 'calm', pos = tall ? q.pos.map((a, n) => wider(a, q.look[n], 1.12)) : q.pos;
    return { kind: 'tale', how, t: 16, shots: [{ t: 16, pace: 'land', cast: q.cast, pos: c ? [pos[1]] : pos, look: c ? [q.look[1]] : q.look, fov: c ? [q.fov[1], q.fov[1]] : q.fov }] };
  }

  const api = { free, OPENING, TALE, tale, path, times, angles, kind, intro, at, dodge, length, nameOf, calmOf, victory, eyes, giantOf, WAY, CUT, HUSH };

  /* ================ 화면 ================ */
  /* ctx: { F, K, S, touch, still, store, camera, view() 시야각, battle, world, dusk(값), fx, light(세기), sound(이름), shake(세기), lock(), game() 지금 판 } */
  function create(ctx) {
    const d = root.document, $ = (id) => d.getElementById(id), { F, K, S } = ctx, V = (x, y, z) => new root.THREE.Vector3(x, y, z);
    let on = null, no = 0; const cam = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, fov: 1, lookZ: 0 }, set = (k, def) => { const v = S.get(k); return v === undefined ? def : v; };
    const calm = () => calmOf({ still: ctx.still, flash: set('flash', false), shake: set('shake', 1) }), tall = () => root.innerWidth < root.innerHeight;
    // 한 번 길게 본 것. 자유 출격으로 가 본 전장은 다음에 열어도 기억한다
    let known; try { known = new Set(JSON.parse(ctx.store.get('nf_scenes') || '[]')); } catch (e) { known = new Set(); }
    const met = (g, had) => (g.op ? !!(had & 1) || known.has(nameOf(g)) : known.has(nameOf(g)) && !g.daily || known.has(nameOf(g) + (g.daily ? g.daily.day : ''))), meet = (g) => { known.add(nameOf(g) + (g.daily ? g.daily.day : '')); if (!g.op) ctx.store.set('nf_scenes', JSON.stringify([...known].filter((k) => k.startsWith('map:')))); };

    /* ---- 배우: 따로 만든 판 ---- */
    function stage(opt) { const s = F.createGame(Object.assign({ seed: 7 }, opt)); s.p.dead = 1e9; s.choice = null; s.waveT = 1e9; s.seed0 = 'scene' + ++no; s.ev.length = 0; s.p.drone = 0; return s; }
    const bug = (s, type, x, z, o) => { s.enemies.length = Math.min(s.enemies.length, 60); const e = F.spawnEnemy(s, type, x, z) || s.enemies[s.enemies.length - 1]; e.elite = null; e.dir = -H; return Object.assign(e, o); };
    const men = (s, list) => { for (const [i, [x, z, dir, post]] of list.entries()) s.allies.push({ id: 91001 + i * 7, post: post == null ? i : post, x, z, hp: 100, max: 100, cool: 9, dir: dir == null ? H : dir, show: 5 }); };
    const at_ = (g) => ({ map: g.mapKey }), pads = (s, g) => { if (g.pads) s.pads.forEach((q, i) => { q.lv = g.pads[i] ? g.pads[i].lv : 0; }); s.stage = g.stage; };
    const CAST = {
      // 작전 그대로, 규칙을 조금 돌려 표시와 구조물이 선 모습
      op(g) { const s = stage({ op: g.op.id, night: g.op.night }); s.waveT = 9; for (let i = 0; i < 6; i++) F.step(s, 1 / 60, {}); s.enemies.length = s.queue.length = s.ev.length = 0; if (s.op.ember) s.op.ember = null; return { s }; },
      home(g) { const s = stage(at_(g)); pads(s, g); return { s }; },
      hive(g) { const s = stage(at_(g)); s.stage = 3; s.tower = { x: 0, z: HIVE_Z, hp: 1, max: 1, open: false, cool: 9, hive: true }; for (const [x, z, y] of [[-6, 9, 3], [5, 12, 4.4], [-2, 15, 2.6], [8, 6, 5]]) bug(s, 'wisp', x, HIVE_Z + z, { y }); const home = s.enemies.map((e) => [e.x, e.z, e.y]); return { s, pre: 1, tick(t) { s.enemies.forEach((e, i) => { const a = t * 0.5 + i * 2; e.x = home[i][0] + Math.cos(a) * 1.4; e.z = home[i][1] + Math.sin(a) * 1.4; e.y = home[i][2] + Math.sin(a * 1.7) * 0.3; e.dir = -a - H; }); } }; },
      giant(g) {
        const s = stage(at_(g)), z = lead(g), v = giantOf(g.op.def); s.stage = g.stage; s.tower = Object.assign({}, g.tower); const e = bug(s, 'ram', 0, z - 1.5, { variant: v, h: 4, r: 2.4, hp: 1e6, max: 1e6 }), ray = v === 'ray'; let said = 0;
        const from = [-8, z - 7], to = [1.4, z - 0.6], splash = (x, q, n) => { ctx.fx.one('wave', x, 0.1, q, '#bfeaf2', { size: 7, life: 0.9 }); ctx.fx.spray('smoke', x, 0.4, q, '#a9c8d0', n, { speed: 3.4, life: 1.1, size: 0.8, drag: 2, up: 2.6, jitter: 1.4 }); ctx.fx.spray('goo', x, 0.4, q, '#9ae0ec', n * 2, { speed: 6, life: 0.9, size: 0.1, grav: 14, up: 5, jitter: 1.6 }); };
        if (ray) Object.assign(e, { under: true, mode: 'swim', modeT: 1, modeD: 1, scare: 0, slap: 9, y: -1.7, x: from[0], z: from[1], dir: Math.atan2(from[1] - to[1], to[0] - from[0]) }); if (v === 'moth') Object.assign(e, { y: 3.4, mode: 'fly' });
        // 빙하 가오리는 얼음을 뚫고 솟아 눈앞으로 떨어진다
        const leap = (t) => { const k = clamp((t - 0.4) / 1.05); if (t < 0.4) return; if (!said) { said = 1; ctx.sound('raybreach', { x: from[0], z: from[1] }); ctx.shake(0.5); splash(from[0], from[1], 14); } e.under = false; e.x = mix(from[0], to[0], k); e.z = mix(from[1], to[1], k); if (k < 1) Object.assign(e, { mode: 'air', modeD: 1, modeT: 1 - k, y: Math.sin(k * Math.PI) * 4.4 - (1 - k) * 0.6 }); else { if (said < 2) { said = 2; ctx.sound('rayslap', { x: to[0], z: to[1] }); ctx.shake(0.8); splash(to[0], to[1], 18); } Object.assign(e, { mode: 'strand', modeD: 9, modeT: 8, y: 0 }); } };
        return { s, pre: ray ? 0.2 : 1.1, tick(t, dt) { if (ray) { leap(t); return; } e.z = Math.min(z, e.z + dt * 0.8); if (!said && t > 0.45) { said = 1; ctx.sound('roar', { x: 0, z }); ctx.shake(0.5); ctx.fx.one('wave', e.x, 0.12, e.z, v === 'colossus' ? '#4ab8ff' : '#d03af0', { size: 9, life: 1 }); } } };
      },
      horde(g) {
        const s = stage(at_(g)), z = lead(g), list = first(g); s.stage = g.stage; if (g.op && g.op.def.dark) s.op = { def: g.op.def, dark: true, wards: [], marks: [] }; list.forEach((t, i) => { const row = Math.floor(i / 5), x = ((i % 5) - 2) * 2.1 + (row % 2) * 1 + Math.sin(i * 5) * 0.4; bug(s, t, x, z - 3.8 - row * 2.3 - Math.abs(x) * 0.25 + Math.sin(i * 9) * 0.5); });
        return { s, pre: 0.4, tick(t, dt) { for (const e of s.enemies) { e.z += dt * 3; e.x += Math.sin(t * 3 + e.id) * dt * 0.3; } } };
      },
      // 이긴 뒤의 등대: 불이 커지고 병사들이 기뻐한다
      cheer(g) {
        const s = stage(at_(g)); pads(s, g); s.core.hp = s.core.max * 0.35; men(s, [[0.2, 5.2, H, 2], [-2.6, 6.4, H, 0], [3.1, 7, H, 0], [-4.6, 8.4, H + 0.3, 2], [5, 9.6, H - 0.3, 1]]); let lit = false, beat = 0;
        return { s, pre: 1.1, tick(t, dt, pre) {
          cheer(s, pre ? pre - 0.7 : t + 0.4); if (t < 0.05) return; s.core.hp = s.core.max * mix(0.35, 1, clamp(t / 0.5)); const f = ctx.fx, z = CORE_Z, soft = calm();
          if (!lit) { lit = true; ctx.sound('unlock', { x: 0, z }); f.one('flash', 0, 3.4, z - 0.6, '#ffd890', { size: soft ? 1.6 : 4.6, life: 0.4 }); for (const [r, w] of [[7, 0], [12, 0.14], [19, 0.3]]) f.one('wave', 0, 0.12, z, '#ffc46a', { size: r, life: 1.3, delay: w }); ctx.battle.beam(V(0, 3.2, z), V(0, 80, z), 0.55, '#ffb850', 2.2); f.spray('glow', 0, 3.2, z, '#ffd890', 60, { speed: 4.5, life: 2.4, size: 0.11, drag: 1.2, up: 3.6, jitter: 1 }); f.spray('spark', 0, 3.2, z, '#ffe0a0', 50, { speed: 9, life: 1.3, size: 0.03, grav: 7, drag: 0.8, up: 6 }); }
          if ((beat -= dt) < 0) { beat = 0.035; for (let i = 0; i < 2; i++) f.one('fire', rnd(-0.35, 0.35), rnd(3, 3.6), z + rnd(-0.35, 0.35), i ? '#ff9a34' : '#ffc860', { v: [rnd(-0.3, 0.3), rnd(2.4, 4.6), rnd(-0.3, 0.3)], life: rnd(0.5, 0.95), size: rnd(0.5, 0.95) }); f.one('glow', rnd(-7, 7), rnd(0.2, 1), rnd(1, 11), '#ffc870', { v: [0, rnd(0.6, 1.6), 0], life: 2, size: rnd(0.04, 0.09) }); }
          f.put('glow', 0, 3.6, z, 6.4, '#5a2c08'); ctx.light(1 + 0.7 * clamp(t / 0.5));
        } };
      },
    };
    /* 이야기의 배우. 배들은 하늘을 지나는 등롱 배로, 필요할 때 만든다 */
    const empty = (g) => { const s = stage(at_(g)); s.tower.hp = 0; return s; }, warm = (x, y, z, k) => ctx.glow(x, y, z, '#ffb060', k), fire = (x, y, z, k) => { ctx.fx.put('glow', x, y, z, 1.9 * k, '#9a4a10'); if (Math.random() < 0.6) ctx.fx.one('fire', x + rnd(-0.2, 0.2) * k, y, z + rnd(-0.2, 0.2) * k, '#ff9a34', { v: [0, rnd(1, 2) * k, 0], life: 0.6, size: rnd(0.3, 0.6) * k }); };
    const crowd = (s, x, z, n, r, side) => { for (let i = 0; i < n; i++) { const a = side + 0.95 + i / (n - 1) * (TAU - 1.9) + Math.sin(i * 7) * 0.1, q = r + (i % 3) * 0.7, e = bug(s, ['crawler', 'spitter', 'crawler', 'bomber', 'crawler'][i % 5], x + Math.cos(a) * q, z + Math.sin(a) * q * 0.8); e.dir = Math.atan2(e.z - z, x - e.x); } };
    let ships = null; // [x, y, z, 빠르기, 크기]
    function sail(list, t, wink) {
      if (!ships) ships = []; while (ships.length < list.length) { const v = vessel(); v.ready(); ships.push(v); } const f = ctx.fx;
      list.forEach(([x, y, z, v, k], i) => { const m = ships[i], X = x + v * t, Y = y + Math.sin(t * 0.7 + i * 2) * 0.35 * k, dir = v > 0 ? 0 : Math.PI, b = wink ? (Math.sin(t * 2.6 + i * 1.9) > 0.1 ? 1.5 : 0.45) : 1; if (!m.root.parent) ctx.scene.add(m.root); m.root.position.set(X, Y, z); m.root.rotation.set(Math.sin(t * 0.6 + i) * 0.03, dir, 0); m.root.scale.setScalar(k); m.detail(9); m.u.uPower.value = 0.7 + 0.5 * b; const s = Math.sign(v);
        f.put('glow', X, Y + 1.5 * k, z, 3.4 * k * b, '#8a4a12'); f.put('glow', X, Y + 1.5 * k, z + 0.6 * k, 1.5 * k * b, '#d08a3a'); f.put('glow', X - s * 4.4 * k, Y + 0.2 * k, z, 1.7 * k, '#1a5a7a'); if (Math.random() < 0.4) f.one('glow', X - s * 4.6 * k, Y + 0.2 * k, z, '#4ac8ff', { v: [-s * 1.4, 0, 0], life: 1.1, size: 0.3 * k }); });
    }
    const dock = () => { for (const m of ships || []) if (m.root.parent) ctx.scene.remove(m.root); };
    // 등롱 배: 배 모양의 몸통 위에 붉은 지붕의 큰 등을 얹었다
    function vessel() {
      const KIT = root.NF_KIT, { box, turn, tube, ring, gem, blob } = KIT, up = [-H, 0, 0], M = (c, m, r, w) => ({ c, m, r, w }), lit = (c, g) => ({ c, g, w: 0 }), WOOD = M('#5a3624', 0, 0.7, 0.5), RED = M('#a02a22', 0.05, 0.5, 0.4), GOLD = M('#c08a34', 0.6, 0.35, 0.3), IRON = M('#2a3550', 0.5, 0.5, 0.5), shapes = new Map();
      const shape = (n) => { let g = shapes.get(n); if (g) return g; const parts = [], add = (geo, m, at, rot) => parts.push([geo, m, at, rot, null, 0]);
        add(blob(4.2, 1.15, 1.35, 16, 9, (q) => (q[1] > 0 ? 0.62 : 1) * (1 - 0.16 * q[0] * q[0])), WOOD, [0, 0, 0]); add(box(7, 0.22, 2.3, 0.08), RED, [0, 0.56, 0]); add(box(7.3, 0.09, 2.46, 0.03), GOLD, [0, 0.72, 0]); add(tube([[3.2, 0.3, 0], [4.7, 0.9, 0], [5.3, 1.9, 0], [4.9, 2.3, 0]], [0.36, 0.26, 0.16, 0.06], 7, 7), RED); add(tube([[-3.2, 0.2, 0], [-4.4, 0.7, 0], [-4.8, 1.5, 0]], [0.4, 0.3, 0.12], 7, 5), RED);
        add(turn([[0.72, 0], [0.95, 0.2], [1.02, 0.7], [0.95, 1.2], [0.72, 1.4]], 10), lit('#ffb648', 1.7), [0, 0.8, 0], up); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; add(tube([[Math.cos(a) * 0.8, 0.8, Math.sin(a) * 0.8], [Math.cos(a) * 1.1, 1.5, Math.sin(a) * 1.1], [Math.cos(a) * 0.8, 2.2, Math.sin(a) * 0.8]], [0.05, 0.05, 0.05], 5, 4), GOLD); } add(turn([[0, 3.3], [0.1, 3.1], [0.4, 2.7], [1.5, 2.3], [1.42, 2.2, 1], [0.1, 2.24]], 8), RED, null, up);
        for (const z of [-1.24, 1.24]) for (let i = -2; i <= 2; i++) add(blob(0.17, 0.17, 0.07, 7, 5), lit('#ffd890', 1.5), [i * 1.15, 0.1, z * (1 - 0.05 * i * i)]); add(ring(0.55, 0.12, 16, 6), IRON, [-4.05, 0.15, 0], [0, H, 0]); add(gem(0.4, 0.4, 0.5, 6, 0.1), lit('#4ac8ff', 1.8), [-4.1, 0.15, 0]);
        g = KIT.build(parts, 5.4, KIT.STEPS[n]); g.boundingSphere.center.y = 1; shapes.set(n, g); return g; };
      return KIT.model('scenevessel', { bones: [['hull', null, [0, 0, 0]]], shape, look: { rim: '#7a4a18', scale: 0.8, bump: 0.006 }, max: 3, radius: 5.4, mid: 1, shadow: false });
    }
    Object.assign(CAST, {
      harbour(g) { const s = stage(at_(g)); return { s, fleet: true, tick(t) { sail([[-14, 12, 40, 0.8, 1.1], [10, 21, 80, -1.1, 1.5], [66, 25, 72, -1.5, 1.6]], t); fire(0, 3.2, CORE_Z, 1); } }; },
      swarm(g) { const s = stage(at_(g)); s.core.hp = 1; for (let i = 0; i < 20; i++) bug(s, ['crawler', 'crawler', 'spitter', 'crawler', 'charger'][i % 5], ((i % 5) - 2) * 2.2 + Math.sin(i * 5) * 0.7, -37 - Math.floor(i / 5) * 3.4 - Math.sin(i * 3)); for (let i = 0; i < 4; i++) bug(s, 'wisp', (i - 1.5) * 4, -41 - i, { y: 3 + i % 2 }); return { s, pre: 0.4, tick(t, dt) { for (const e of s.enemies) { const v = Math.exp(-t / 3); e.z += dt * v * 2.7; e.x += Math.sin(t * 2 + e.id) * dt * 0.3 * v; } } }; },
      crew(g) { const s = stage(at_(g)); s.stage = 0; men(s, [[-2.9, 5.4, H + 0.15, 1], [-0.9, 3.9, H, 2], [1.2, 4.6, H - 0.1, 0], [3.2, 5.8, H - 0.2, 1], [-4.8, 7.4, H + 0.2, 0]]); return { s, pre: 1.1, tick() { fire(0, 3.3, CORE_Z, 1); } }; },
      ember(g) { const s = empty(g); s.stage = 3; crowd(s, 0, -122, 11, 2.5, 1.15); for (let i = 0; i < 3; i++) bug(s, 'wisp', -3 + i * 3, -125 - i, { y: 2.6 + i * 0.5, dir: H }); return { s, pre: 0.5, tick(t) { const k = 0.75 + 0.25 * Math.sin(t * 2.4), f = ctx.fx; f.put('glow', 0, 0.55, -122, 2.4 * k, '#a85a14'); f.put('glow', 0, 0.55, -122, 0.7 * k, '#ffd08a'); f.put('wave', 0, 0.08, -122, 5 + k, '#6a3408'); if (Math.random() < 0.2) f.one('spark', rnd(-0.2, 0.2), 0.6, -122 + rnd(-0.2, 0.2), '#ffd890', { v: [rnd(-0.2, 0.2), rnd(0.4, 1.1), rnd(-0.2, 0.2)], life: 1.6, size: 0.03 }); warm(0, 1.4, -121.4, 3.2 * k); s.enemies.forEach((e) => { if (e.type === 'wisp') e.y += Math.sin(t * 1.3 + e.id) * 0.004; }); } }; },
      rising(g) { const s = empty(g); for (let i = 0; i < 12; i++) bug(s, 'wisp', Math.sin(i * 2.4) * (3.6 + i % 4), 7 + Math.cos(i * 2.4) * 4, { y: 0.6 + (i * 1.9) % 9, dir: i }); const home = s.enemies.map((e) => [e.x, e.z, e.y]); return { s, tick(t, dt) { ctx.light(1.35); fire(0, 3.3, CORE_Z, 1.2); ctx.fx.put('glow', 0, 3.5, CORE_Z, 5.4, '#5a2c08'); s.enemies.forEach((e, i) => { const a = t * 0.35 + i; e.y = home[i][2] + (t * 0.85) % 26; e.x = home[i][0] + Math.sin(a) * 1.2; e.z = home[i][1] + Math.cos(a) * 1.2; e.dir = -a; }); if (Math.random() < dt * 12) ctx.fx.one('glow', rnd(-7, 7), rnd(0, 2), rnd(4, 14), Math.random() < 0.5 ? '#ffc870' : '#7ae0ff', { v: [rnd(-0.2, 0.2), rnd(1, 2.2), 0], life: 4, size: rnd(0.05, 0.12) }); } }; },
      fleet(g) { const s = empty(g); s.stage = 1; return { s, fleet: true, tick(t) { sail([[-24, 19, -84, 1.9, 1.5], [26, 28, -108, -1.7, 1.8], [-6, 35, -132, 1.6, 2], [8, 15.5, -76, 2, 1.1]], t); } }; },
      farewell(g) { const s = empty(g); s.stage = 1; men(s, [[-2.8, -3.4, H, 2], [-0.7, -4.4, H, 2], [1.5, -3.6, H - 0.1, 0], [-4.9, -4.8, H + 0.1, 0], [3.5, -4.8, H, 2]]); return { s, fleet: true, pre: 1.1, tick(t, dt, pre) { cheer(s, pre ? pre - 0.5 : t + 0.6); sail([[-15, 12.5, -40, 1, 1.2], [13, 17, -52, -0.9, 1.4], [-2, 23, -70, 1, 1.7]], t, true); warm(0, 3.4, 0, 2.6); } }; },
      sleeping(g) { const s = lamp(g, 0.06); return { s, tick(t) { const q = t % 3.4; s.op.glow = q < 0.35 || (q > 0.7 && q < 0.95) ? 0.55 : 0.03; } }; },
      waking(g) { const s = lamp(g, 1); crowd(s, -3, -104, 12, 2.6, 1); s.enemies.forEach((e, i) => { e.x = -9 + (i % 6) * 2.6 + (i > 5 ? 1.2 : 0); e.z = -103 - Math.floor(i / 6) * 3 - Math.sin(i * 3); e.dir = H + 0.35; }); return { s, tick() { s.op.glow = 1; } }; },
      winter(g) { const s = lamp(g, 1); crowd(s, -1, -80, 9, 2.9, 1); return { s, fleet: true, tick(t) { s.op.glow = 1; fire(-1, 0.9, -80, 1.5); ctx.fx.put('wave', -1, 0.08, -80, 7, '#5a2c08'); warm(-1, 1.6, -79.4, 3); sail([[-16, 17, -116, 1.2, 1.4], [15, 25, -134, -1.2, 1.7]], t); } }; },
      naming(g) { const s = lamp(g, 1); men(s, [[-1.8, -91, H, 2], [0.4, -92.4, H, 0], [2.4, -91.4, H, 2], [-4, -93, H, 1]]); return { s, fleet: true, pre: 1.1, tick(t, dt, pre) { s.op.glow = 1; cheer(s, pre ? pre - 0.5 : t + 0.6); warm(0, 3, -88, 1.6); sail([[14, 15, -130, -1, 1.5]], t, true); } }; },
    });
    const lamp = (g, k) => { const s = empty(g); s.stage = 2; s.op = { def: { id: '' }, wards: [], marks: null, glow: k, ember: null }; return s; };
    // 병사들이 되풀이해 기뻐한다: 싸움이 끝난 순간을 만들어 준다
    const cheer = (s, t) => { s.queue.length = 0; if (t % 3.7 < 0.14) s.queue.push('crawler'); };
    // 첫 웨이브에 올 적의 종류
    function first(g) { const ph = g.op ? g.op.def.phases[0] : {}, w = [].concat(ph.hold || ph.stream || ph.waves || [])[0], out = []; for (const m of String(typeof w === 'string' ? w : 'crawler 12').matchAll(/(\w+) (\d+)/g)) for (let i = 0; i < Math.min(10, Number(m[2])); i++) if (F.ENEMIES[m[1]] && m[1] !== 'boss') out.push(m[1]); return out.slice(0, 15).sort((a, b) => (a === 'crawler') - (b === 'crawler') || 0).reverse(); }

    /* ---- 장면 바꾸기 ---- */
    const swap = (s) => { const k = ctx.dusk(); ctx.battle.reset(s); ctx.dusk(k); ctx.world.snap(); };
    function enter(i) {
      const q = on.plan.shots[i]; on.i = i; on.st = 0; const had = on.act; on.act = null; dock();
      if (q.cast && CAST[q.cast]) { on.act = CAST[q.cast](on.g); swap(on.act.s); const n = on.act.pre || 0; for (let t = 0; t < n; t += 0.1) { if (on.act.tick) on.act.tick(0, 0.1, t); peek(() => ctx.battle.sync(0.1)); } } else if (had) swap(on.g);
    }
    function run(o) { if (on && on.act && on.g === o.g && o.plan.shots[0].cast) { dock(); on = null; } else clear(); on = Object.assign({ t: 0, st: 0, was: 0, i: 0, act: null }, o); d.body.classList.add('cine'); $('cine').hidden = false; $('cine').className = o.plan.kind + ' ' + o.plan.how + (calm() ? ' soft' : ''); aim(); enter(0); aim(); }
    // 장면을 거두고 진짜 판으로 돌아간다
    function clear() { if (!on) return; const was = on; on = null; dock(); if (was.act) swap(was.g); d.body.classList.remove('cine'); $('cine').hidden = true; dark(0); }
    function finish() { if (!on) return; const o = on, f = o.done; o.done = null; o.skip = false; if (o.stay) { $('cine').hidden = true; dark(0); if (o.i < o.plan.shots.length - 1) { o.t = o.plan.t - 0.9; enter(o.plan.shots.length - 1); } } else clear(); if (f) f(); }
    let darkness = -1; function dark(v) { v = Math.round(v * 100) / 100; if (v !== darkness) { darkness = v; const e = $('dip'); e.style.opacity = v; e.hidden = v <= 0; } }

    /* ---- 매 화면 ---- */
    function aim() {
      const f = at(on.plan, Math.min(on.t, on.plan.t)), q = on.plan.shots[f.i]; on.free = !!q.free; if (on.free) return f; const last = on.plan.shots.length - 1, pos = dodge(f.pos, on.act ? on.act.s : on.g, f.i === last && on.plan.kind !== 'win' ? f.k : 0), a = angles(pos, f.look), land = f.i === last && on.hold ? 1 - ease(clamp((f.k - 0.55) / 0.45)) : 1;
      Object.assign(cam, { x: pos[0], y: pos[1], z: pos[2], yaw: a.yaw, pitch: a.pitch - (on.low || 0) * land * f.fov, fov: f.fov, lookZ: f.look[2] }); return f;
    }
    function tick(dt) {
      if (!on || on.watch) return; on.t += dt; on.st += dt; const end = on.t >= on.plan.t;
      if (end && !on.stay) { finish(); return; } const f = aim(); if (f.i !== on.i) { enter(f.i); aim(); } if (on.plan.kind === 'tale') dark(clamp(1 - on.t / 0.45) * 0.96); else if (on.done || !on.stay) dark(on.hold ? Math.max(f.dip, 1 - clamp(on.t / 0.3)) : f.dip);
      if (on.out && on.t > on.plan.t - on.out) $('cine').classList.add('out'); if (end && on.done) finish();
    }
    // 카메라가 선 곳에서 보는 것처럼 battle 을 그리게 한다. 판의 값은 바꾸지 않고 잠깐 다른 눈을 끼웠다가 돌려놓는다
    function peek(fn) {
      const s = on.act ? on.act.s : on.g, own = s.p, left = on.i === on.plan.shots.length - 1 && on.hold && on.t > on.plan.t - 0.25;
      s.p = Object.assign(Object.create(own), { x: cam.x, y: Math.max(0, cam.y - EYE), z: cam.z, yaw: cam.yaw, pitch: cam.pitch, dead: left ? own.dead : 1, drone: left ? own.drone : 0 }); try { fn(); } finally { s.p = own; }
    }
    // 배우는 장면의 시계로 움직인다. 느린 기기에서 화면이 띄엄띄엄 그려져도 카메라와 어긋나지 않는다
    function see(dt, fn) {
      if (!on || on.watch) return fn(dt); if (on.free) { const all = on.g.enemies; on.g.enemies = all.slice(Math.floor(on.t * 24)); on.was = on.t; try { fn(dt); } finally { on.g.enemies = all; } return; } // 이긴 순간 남은 적은 차례로 쓰러진다
      const step = Math.max(0, Math.min(0.25, on.t - on.was)); on.was = on.t; peek(() => fn(step)); if (on.act && on.act.tick) on.act.tick(on.st, step, 0);
    }
    function pose(camera) { if (!on || on.watch || on.free) return; camera.position.set(cam.x, cam.y, cam.z); camera.rotation.set(cam.pitch, cam.yaw, 0); }

    /* ---- 글 ---- */
    const word = (id, v) => { const e = $(id); e.textContent = v || ''; e.hidden = !v; };
    const hint = () => { $('cineSkip').textContent = K.usePad ? ko('아무 버튼이나 누르면 건너뜁니다') : ctx.touch ? ko('화면을 누르면 건너뜁니다') : ko('아무 키나 누르면 건너뜁니다'); };
    function card(where, name, goal) { word('cineWhere', where); word('cineName', name); word('cineGoal', goal); hint(); }

    /* 작전 시작. text: { where, name, goal }, had: 전에 받은 별. 얼마나 길게 보여 줬는지(full·short·calm·none)를 돌려준다 */
    function begin(g, text, had, done) {
      const how = length({ calm: calm(), known: met(g, had) }); meet(g); if (how === 'none') { if (done) done(); return how; }
      const plan = intro(g, how, tall()); card(text.where, text.name, how === 'short' ? '' : text.goal); run({ kind: 'intro', plan, g, hold: true, skip: true, low: tall() ? 0.12 : 0.1, out: how === 'short' ? 0.3 : 0.55, done }); return how;
    }
    /* 이긴 순간. 기록은 이미 저장된 뒤에 부른다 */
    function win(g, text, done) { card(text.where, text.name, ''); run({ kind: 'win', plan: victory(g, calm() ? 'calm' : 'full', tall()), g, skip: true, stay: true, low: 0.13, done }); }
    /* 이야기의 i 번째 글에 맞는 장면. 없는 이야기이거나 그 전장이 아니면 아무것도 하지 않는다 */
    function tell(name, i, g) {
      if (!name) { if (on && on.plan.kind === 'tale') { clear(); curtain(300); } return false; } const plan = tale(name, i, calm() ? 'calm' : 'full', tall()); if (!plan || !g || (name === 'n4' && g.mapKey !== 'city') || (name === 'h4' && g.mapKey !== 'harbor')) return false;
      run({ kind: 'tale', plan, g, stay: true, low: tall() ? 0.3 : 0.22 }); $('cine').hidden = true; return true;
    }
    // 다른 곳에서 도는 장면(코어를 잃었을 때)도 같은 방법으로 건너뛴다
    function watch(done) { clear(); on = { watch: true, skip: true, done, t: 0, plan: { t: 1e9, shots: [] } }; }

    /* ---- 건너뛰기: 아무 키, 누르기, 패드 단추 ---- */
    const IDLE = /^(Shift|Control|Alt|Meta|OS|CapsLock|NumLock|ScrollLock|PrintScreen|Audio|Volume|Media|Brightness|F\d)/; let shut = 0, born = 0;
    const early = () => root.performance.now() - born < (on.watch || on.plan.kind === 'win' ? HUSH : 260); // 단추를 두 번 누른 사람의 두 번째 누름과, 싸움이 끝난 줄 모르고 누르던 점프와 사격은 세지 않는다
    function skip() { if (!on || !on.skip) return false; if (on.watch) { const f = on.done; on = null; if (f) f(); } else finish(); return true; }
    const stop = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
    root.addEventListener('keydown', (e) => { if (!on || !on.skip || IDLE.test(e.key) || IDLE.test(e.code) || e.ctrlKey || e.metaKey || e.altKey) return; stop(e); if (e.repeat) return; if (e.code) K.down.add(e.code); /* 누르고 있던 방향으로 바로 달린다 */ if (!early()) skip(); }, true);
    root.addEventListener('pointerdown', (e) => { if (!on || !on.skip) return; stop(e); shut = root.performance.now() + 400; if (early()) return; skip(); }, true);
    for (const t of ['mousedown', 'click', 'touchstart']) root.addEventListener(t, (e) => { if ((on && on.skip) || root.performance.now() < shut) { if (e.cancelable) e.preventDefault(); e.stopImmediatePropagation(); if (t === 'mousedown' && !(on && on.skip)) ctx.lock(); } }, { capture: true, passive: false });
    function pad(raw, prev) { if (!on || !on.skip) return false; hint(); if (!early() && Object.keys(raw).some((b) => !(prev && prev[b]))) skip(); return true; }

    /* ---- 화면 사이의 어두워짐: 누른 즉시 바뀌고, 어둠이 걷히며 새 화면이 나타난다 ---- */
    let anim = null; function curtain(ms) { const e = $('veil'); if (!e.animate) return; if (anim) anim.cancel(); e.hidden = false; anim = e.animate([{ opacity: 1 }, { opacity: 1, offset: 0.12 }, { opacity: 0 }], { duration: ms || 380, easing: 'ease-out' }); anim.onfinish = () => { e.hidden = true; anim = null; }; }

    const live = { begin(...a) { born = root.performance.now(); return begin(...a); }, win(...a) { born = root.performance.now(); return win(...a); }, tell, watch(...a) { born = root.performance.now(); return watch(...a); }, clear, skip, tick, see, pose, pad, curtain, cam,
      get on() { return !!on; }, get hold() { return !!(on && on.hold); }, get view() { return !!(on && !on.watch && !on.free); }, get hide() { return !!(on && !on.watch); }, get game() { return on && on.act ? on.act.s : null; }, get plan() { return on && on.plan; },
      get at() { return on ? on.t : 0; }, set at(v) { if (on) { on.t = v; } }, get done() { return !(on && on.done); }, get telling() { return !!(on && on.plan.kind === 'tale'); }, focus: () => (cam.lookZ > cam.z ? cam.z + 28 : cam.z), lens: (v) => v * cam.fov };
    return live;
  }
  api.create = create;
  if (node) module.exports = api; else root.NF_FPS_SCENES = api;
})(typeof window !== 'undefined' ? window : globalThis);
