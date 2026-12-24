/* 최전선 — 업적과 누적 기록, 웨이브 사이의 짧은 임무. 화면과 무관하며 Node에서도 실행된다 */
(function (root) {
  'use strict';
  const { ko } = typeof module !== 'undefined' && module.exports ? require('./fps-lang.js') : root.NF_FPS_LANG;
  /* ---------------- 업적 ---------------- */
  // ok(g 이번 판, t 누적, rating) 이면 달성. pay 는 한 번만 주는 성운 파편, at 은 누적 업적의 진행도
  const won = (g) => !!(g.over && g.over.win && !g.op), // 전장 전체를 이긴 것만 센다. 작전 지도의 작전은 별로 따로 센다
     kinds = (g) => Object.keys(g.p.evo).length, sum = (key, n) => ({ at: (t) => [Math.min(n, t[key]), n], ok: (g, t) => t[key] >= n });
  const COMBOS = ['shatter', 'link', 'mine', 'nova', 'frenzy'];
  const ACHIEVEMENTS = [
    { id: 'win', name: ko('첫 승리'), desc: ko('적 둥지를 파괴'), pay: 20, ok: (g) => g.endless || won(g) },
    { id: 'plain', name: ko('평원 개척'), desc: ko('소행성 평원에서 승리'), pay: 15, ok: (g) => g.mapKey === 'field' && won(g) },
    { id: 'canyon', name: ko('용암 정복'), desc: ko('용암 협곡에서 승리'), pay: 15, ok: (g) => g.mapKey === 'canyon' && won(g) },
    { id: 'city', name: ko('도심 수호자'), desc: ko('네온 도심에서 승리'), pay: 15, ok: (g) => g.mapKey === 'city' && won(g) },
    { id: 'harbor', name: ko('북쪽 끝까지'), desc: ko('서리 항구에서 승리'), pay: 15, ok: (g) => g.mapKey === 'harbor' && won(g) },
    { id: 'hero', name: ko('영웅의 길'), desc: ko('영웅 이상 난이도에서 승리'), pay: 40, ok: (g) => won(g) && (g.diffKey === 'hard' || g.diffKey === 'nightmare') },
    { id: 'nightmare', name: ko('악몽을 넘어'), desc: ko('SSS 악몽 난이도에서 승리'), pay: 80, ok: (g) => won(g) && g.diffKey === 'nightmare' },
    { id: 'daily', name: ko('오늘도 출격'), desc: ko('오늘의 작전에서 승리'), pay: 20, ok: (g) => won(g) && !!g.daily },
    { id: 'clean', name: ko('불사신'), desc: ko('한 번도 쓰러지지 않고 승리'), pay: 40, ok: (g) => won(g) && g.stats.deaths === 0 },
    { id: 'fast', name: ko('속전속결'), desc: ko('정예 이상 난이도에서 10분 안에 승리'), pay: 40, ok: (g) => won(g) && g.diffKey !== 'easy' && g.over.time <= 600 },
    { id: 'nofort', name: ko('맨몸의 전선'), desc: ko('포탑 없이 승리'), pay: 30, ok: (g) => won(g) && !g.stats.built && g.pads.every((p) => !p.lv) },
    { id: 'sss', name: 'SSS', desc: ko('SSS 등급 달성'), pay: 40, ok: (g, t, rating) => !!g.over && !g.op && rating(g).grade === 'SSS' },
    { id: 'evo', name: ko('첫 진화'), desc: ko('무기를 처음 진화'), pay: 10, ok: (g) => kinds(g) >= 1 || g.stats.evos >= 1 },
    { id: 'evo3', name: ko('무기 장인'), desc: ko('한 판에 무기 3종을 진화'), pay: 25, ok: (g) => g.stats.evos >= 3 },
    { id: 'mix', name: ko('조합의 달인'), desc: ko('한 판에 결합 카드 3종 습득'), pay: 25, ok: (g) => COMBOS.filter((id) => g.p.perks[id]).length >= 3 },
    { id: 'shatter', name: ko('불과 얼음'), desc: ko('한 판에 열충격 20회'), pay: 20, ok: (g) => g.stats.shatters >= 20 },
    { id: 'boss', name: ko('거대 사냥꾼'), desc: ko('한 판에 거대 개체 4마리 처치'), pay: 20, ok: (g) => g.stats.bosses >= 4 },
    { id: 'elite', name: ko('정예 파괴자'), desc: ko('한 판에 정예 적 20마리 처치'), pay: 20, ok: (g) => g.stats.elites >= 20 },
    { id: 'head', name: ko('명사수'), desc: ko('한 판에 머리를 맞혀 50마리 처치'), pay: 20, ok: (g) => g.stats.heads >= 50 },
    { id: 'combo', name: ko('폭풍'), desc: ko('30연속 처치'), pay: 15, ok: (g) => g.bestCombo >= 30 },
    { id: 'combo100', name: ko('태풍'), desc: ko('100연속 처치'), pay: 40, ok: (g) => g.bestCombo >= 100 },
    { id: 'fort', name: ko('철벽'), desc: ko('3단계 포탑 4기 완성'), pay: 25, ok: (g) => g.pads.filter((p) => p.lv >= 3).length >= 4 },
    { id: 'endless', name: ko('끝없는 전선'), desc: ko('무한 모드에서 웨이브 25 도달'), pay: 40, ok: (g) => g.wave >= 25 },
    { id: 'task', name: ko('첫 임무'), desc: ko('웨이브 사이 임무 완료'), pay: 10, ok: (g) => g.stats.tasks >= 1 },
    { id: 'moth', name: ko('등불 사냥꾼'), desc: ko('등불 나방 처치'), pay: 20, ok: (g) => g.stats.moths >= 1 },
    { id: 'dark', name: ko('꺼지지 않는 빛'), desc: ko('정전에 맞지 않고 등불 나방 처치'), pay: 25, ok: (g) => g.stats.moths >= 1 && !g.stats.darkHits },
    { id: 'ray', name: ko('얼음 밑의 그림자'), desc: ko('빙하 가오리를 뒤집은 뒤 처치'), pay: 20, ok: (g) => g.stats.rays >= 1 && g.stats.flips >= 1 }, { id: 'beam', name: ko('북쪽의 눈'), desc: ko('한 판에 탐조등 빛 속에서 적 60마리 처치'), pay: 25, ok: (g) => g.stats.beam >= 60 },
    { id: 'gear', name: ko('전장의 주인'), desc: ko('한 판에 장치로 적 30마리 처치'), pay: 20, ok: (g) => g.stats.gear >= 30 },
    { id: 'flank', name: ko('빗장 따기'), desc: ko('한 판에 철문게 8마리를 옆이나 뒤에서 처치'), pay: 20, ok: (g) => g.stats.flanks >= 8 },
    { id: 'spend', name: ko('큰손'), desc: ko('한 판에 보급과 정비로 광석 8000 사용'), pay: 20, ok: (g) => g.stats.spent >= 8000 },
    Object.assign({ id: 'task30', name: ko('해결사'), desc: ko('누적 임무 30회'), pay: 30 }, sum('tasks', 30)),
    Object.assign({ id: 'thousand', name: ko('천 마리 학살'), desc: ko('누적 1000마리 처치'), pay: 20 }, sum('kills', 1000)),
    Object.assign({ id: 'eagle', name: ko('매의 눈'), desc: ko('머리를 맞혀 누적 1000마리 처치'), pay: 30 }, sum('heads', 1000)),
    Object.assign({ id: 'veteran', name: ko('역전의 용사'), desc: ko('누적 10승'), pay: 40 }, sum('wins', 10)),
  ];

  /* ---------------- 누적 기록 ---------------- */
  const SUMS = ['kills', 'heads', 'bosses', 'elites', 'tasks', 'gear'];
  // 예전 저장이나 깨진 저장도 안전하게 읽는다
  function totals(raw) {
    const r = raw && typeof raw === 'object' ? raw : {}, t = { got: Array.isArray(r.got) ? [...new Set(r.got.filter((x) => typeof x === 'string'))] : [] };
    for (const k of ['games', 'wins', 'bestWave'].concat(SUMS)) t[k] = Number.isFinite(r[k]) && r[k] > 0 ? Math.floor(r[k]) : 0;
    t.foes = {}; if (r.foes && typeof r.foes === 'object') for (const k of Object.keys(r.foes).slice(0, 60)) if (/^[a-z]{2,16}$/.test(k) && Number.isFinite(r.foes[k]) && r.foes[k] > 0) t.foes[k] = Math.floor(r.foes[k]);
    t.arms = {}; if (r.arms && typeof r.arms === 'object') for (const k of Object.keys(r.arms).slice(0, 60)) if (/^[a-z]{2,10}(_[a-z]{2,10})?$/.test(k) && Number.isFinite(r.arms[k]) && r.arms[k] > 0) t.arms[k] = Math.floor(r.arms[k]);
    return t;
  }
  // 처치 하나를 종류별로 센다(적 도감). 정예는 본래 종류와 정예의 이름에 함께 센다
  function tally(box, e) { const k = e.variant || e.type; if (k === 'spike') return; box[k] = (box[k] || 0) + 1; if (e.elite) box[e.elite] = (box[e.elite] || 0) + 1; }
  // 무기로 쓰러뜨린 수. 진화한 무기(rifle_twin)는 본래 무기(rifle)에도 함께 센다
  function credit(box, tool) { if (!tool) return; box[tool] = (box[tool] || 0) + 1; const base = tool.split('_')[0]; if (base !== tool) box[base] = (box[base] || 0) + 1; }
  // 판이 끝날 때 호출. 무한 모드로 이어 한 판은 두 번 세지 않는다
  function record(prev, g, rating) {
    const t = totals(prev), before = g.recorded;
    if (!before) t.games++;
    if (!(before && before.won) && won(g)) t.wins++;
    for (const k of SUMS) t[k] += g.stats[k] - (before ? before[k] : 0);
    t.bestWave = Math.max(t.bestWave, g.wave); // met, armed: 도감에 새로 적힌 적과 무기
    const add = (box) => { const fresh = []; for (const [k, n] of Object.entries(g.stats[box] || {})) { const more = n - (before && before[box][k] || 0); if (more <= 0) continue; if (!t[box][k]) fresh.push(k); t[box][k] = (t[box][k] || 0) + more; } return fresh; }, met = add('foes'), armed = add('arms').filter((k) => k !== 'rifle'); // 소총은 처음부터 적혀 있다
    g.recorded = { won: won(g) || !!(before && before.won), foes: Object.assign({}, g.stats.foes), arms: Object.assign({}, g.stats.arms) }; for (const k of SUMS) g.recorded[k] = g.stats[k];
    const fresh = ACHIEVEMENTS.filter((a) => !t.got.includes(a.id) && a.ok(g, t, rating));
    t.got = t.got.concat(fresh.map((a) => a.id));
    return { total: t, fresh, met, armed };
  }

  /* ---------------- 웨이브 사이의 임무 ----------------
     쉬는 동안 하나씩 저절로 나온다. 해내면 광석과 폭격 충전을 받고, 못 해도 조용히 사라진다 */
  const TASKS = {
    scout: { name: ko('정찰체 격추'), sec: 30 },
    guard: { name: ko('체력 잃지 않기'), sec: 20, wait: true }, // wait: 다음 웨이브가 시작된 뒤부터 잰다
    head: { name: ko('머리 맞히기'), sec: 30, goal: 8, wait: true },
  };
  // 쓰는 규칙 함수: { rand, spawnEnemy, makeElite, ev, resting(g) }
  function offer(g, R) {
    const list = Object.keys(TASKS).filter((id) => id !== g.lastTask), id = list[Math.floor(R.rand(g) * list.length)], d = TASKS[id];
    g.task = { id, left: d.sec, wait: !!d.wait, pay: 100 + g.wave * 10, from: 0 }; g.lastTask = id; g.taskWave = g.wave;
    if (id !== 'scout') return;
    const e = R.spawnEnemy(g, 'wisp', R.rand(g) < 0.5 ? -12 : 12, g.p.z - 40); R.makeElite(g, e, 'swift');
    e.scout = true; e.hp = e.max = e.max * 1.6; e.seen = 0; g.task.target = e.id;
  }
  function done(g, R) {
    const pay = g.task.pay; g.stats.tasks++; g.p.credits += pay; g.p.ult = Math.min(100, g.p.ult + 25);
    R.ev(g, 'task', { pay, name: TASKS[g.task.id].name }); g.task = null;
  }
  function tick(g, dt, R) {
    const t = g.task, s = g.stats;
    if (!t) {
      const next = g.wave + 1; // 거대 개체가 오는 웨이브 앞에서는 쉬게 둔다
      if (g.wave >= 2 && !g.lesson && !g.hold && g.taskWave !== g.wave && next % R.perStage && !g.p.dead && R.resting(g)) offer(g, R);
      return;
    }
    if (t.wait) { if (!g.queue.length) return; t.wait = false; t.from = t.id === 'head' ? s.headHits : s.hpLost; }
    t.left -= dt;
    if (t.id === 'scout') {
      const e = g.enemies.find((q) => q.id === t.target);
      if (!e || e.hp <= 0) done(g, R); else if (t.left <= 0) { e.leave = true; g.task = null; }
    } else if (t.id === 'guard') { if (s.hpLost > t.from) g.task = null; else if (t.left <= 0) done(g, R); }
    else if (s.headHits - t.from >= TASKS.head.goal) done(g, R); else if (t.left <= 0) g.task = null;
  }
  // 정찰체는 싸우지 않는다. 앞을 가로지르며 맴돌다가 시간이 지나면 위로 달아난다
  function fly(g, e, dt) {
    e.seen += dt;
    if (e.leave) { e.y += 14 * dt; e.z -= 16 * dt; if (e.y > 34) e.gone = true; return; }
    const tx = Math.sin(e.seen * 0.8 + e.id) * 11, tz = g.p.z - 19 + Math.sin(e.seen * 1.3) * 4, dx = tx - e.x, dz = tz - e.z, d = Math.hypot(dx, dz) || 1, v = Math.min(d / dt, 10 * (e.chillT > 0 ? 1 - e.chill : 1));
    e.x += dx / d * v * dt; e.z += dz / d * v * dt; e.dir = Math.atan2(-(g.p.z - e.z), g.p.x - e.x);
  }
  // 보여 줄 것: { id, name, left, wait, pay, have, goal }
  function view(g) {
    const t = g.task; if (!t) return null; const goal = TASKS[t.id].goal || 0;
    return { id: t.id, name: TASKS[t.id].name, left: Math.max(0, t.left), max: TASKS[t.id].sec, wait: t.wait, pay: t.pay, goal, have: goal && !t.wait ? Math.min(goal, g.stats.headHits - t.from) : 0 };
  }

  const api = { tally, credit, ACHIEVEMENTS, totals, record, tick, fly, view };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NF_FPS_GOALS = api;
})(typeof window !== 'undefined' ? window : globalThis);
