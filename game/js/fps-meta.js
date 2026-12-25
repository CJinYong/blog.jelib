/* 최전선 — 판 사이 성장과 오늘의 작전. 규칙 파일(fps-sim)의 시작 상태만 바꾸므로 전투 규칙은 그대로다 */
(function (root) {
  'use strict';
  const { ko } = typeof module !== 'undefined' && module.exports ? require('./fps-lang.js') : root.NF_FPS_LANG;
  const OPS = typeof module !== 'undefined' && module.exports ? require('./fps-ops.js') : root.NF_FPS_OPS;
  // 미리 놓는 포탑: 작전은 싸움이 벌어지는 자리에서 가까운 곳부터
  const near = (g) => (g.op ? [...g.pads].sort((a, b) => Math.abs(a.z - g.op.def.z) - Math.abs(b.z - g.op.def.z)) : g.pads);
  // base × (지금 단계 + 1) 이 다음 단계의 값, at(n) 은 n 단계의 효과
  const UPGRADES = [
    { id: 'vital', name: ko('강화 신체'), at: (n) => ko`시작 체력 +${8 * n}`, max: 5, base: 20, apply: (g, n) => { g.p.max += 8 * n; g.p.hp = g.p.max; } },
    { id: 'barrier', name: ko('예비 역장'), at: (n) => ko`시작 보호막 +${8 * n}`, max: 5, base: 20, apply: (g, n) => { g.p.maxSh += 8 * n; g.p.sh = g.p.maxSh; } },
    { id: 'fund', name: ko('선발대 보급'), at: (n) => ko`시작 광석 +${40 * n}`, max: 5, base: 15, apply: (g, n) => { g.p.credits += 40 * n; } },
    { id: 'core', name: ko('코어 외벽'), at: (n) => ko`코어 체력 +${100 * n}`, max: 5, base: 15, apply: (g, n) => { g.core.max += 100 * n; g.core.hp = g.core.max; } },
    { id: 'pad', name: ko('사전 배치'), at: (n) => ko`포탑 ${n}기로 시작`, max: 2, base: 60, apply: (g, n) => { for (let i = 0; i < n; i++) near(g)[i].lv = 1; } },
    { id: 'reroll', name: ko('전술 재검토'), at: (n) => ko`판마다 카드 다시 뽑기 ${n}회`, max: 3, base: 45, apply: (g, n) => { g.rerolls = n; } },
    { id: 'veteran', name: ko('노련한 출발'), at: (n) => ko`강화 카드 ${n}장을 고르고 시작`, max: 2, base: 90, apply: (g, n, F) => { for (let i = 0; i < n; i++) F.gainXp(g, F.xpNeed(g.p.level) - g.p.xp); } },
  ];
  const harder = (g, hp, dmg) => { g.diff = Object.assign({}, g.diff, { hp: g.diff.hp * hp, dmg: g.diff.dmg * dmg }); g.tower.hp = g.tower.max = g.tower.max * hp; };
  // 오늘의 작전에 붙는 조건: 얻는 것(good)과 잃는 것(bad)이 함께 있다
  const MUTATORS = [
    { id: 'glass', name: ko('유리 대포'), good: ko('내 피해 +54%'), bad: ko('최대 체력 절반'), apply: (g) => { g.p.perks.dmg = 3; g.p.max = Math.round(g.p.max / 2); g.p.hp = g.p.max; } },
    { id: 'thin', name: ko('얇은 껍질'), good: ko('적 체력 -30%'), bad: ko('적 공격 +50%'), apply: (g) => harder(g, 0.7, 1.5) },
    { id: 'rush', name: ko('황금 전선'), good: ko('시작 광석 +400'), bad: ko('코어 체력 절반'), apply: (g) => { g.p.credits += 400; g.core.max /= 2; g.core.hp = g.core.max; } },
    { id: 'vet', name: ko('숙련병 투입'), good: ko('6레벨로 시작'), bad: ko('적 체력 +8%'), apply: (g) => { g.p.level = 6; harder(g, 1.08, 1); } },
    { id: 'drone', name: ko('드론 편대'), good: ko('드론 3기로 시작'), bad: ko('보호막 없음'), apply: (g) => { g.p.drone = 3; g.p.perks.drone = 3; g.p.sh = g.p.maxSh = 0; } },
    { id: 'fort', name: ko('요새화'), good: ko('포탑 4기로 시작'), bad: ko('시작 광석 없음'), apply: (g, F) => { for (let i = 0; i < 4; i++) g.pads[i].lv = 1; g.p.credits -= F.START_CREDITS; } }, // 황금 전선과 겹쳐도 +400 은 남는다
  ];

  const PRICED = Object.values(OPS.LOOKS).flat().filter((k) => k.cost); // 파편으로 여는 겉모습. 연구소와 달리 돌려받지 않는다
  function unlock(s, id) { const k = PRICED.find((x) => x.id === id); if (!k || s.own.includes(id) || s.shards < k.cost) return false; s.shards -= k.cost; s.own.push(id); return true; }
  const fresh = () => ({ v: 1, shards: 0, earned: 0, up: {}, daily: {}, ach: [], ops: {}, look: {}, own: [], since: '' }); // since: 오늘의 작전을 이어 온 첫날(날짜별 기록은 30일만 남긴다), own: 파편으로 연 겉모습, ach: 보상을 이미 준 업적, ops: 작전마다 받은 별과 달(비트), look: 고른 겉모습
  const KEEP = 30, DAY = /^\d{4}-\d\d-\d\d$/;
  // 깨지거나 조작된 저장값도 안전하게 읽는다
  function load(raw) {
    const s = fresh(); let r = raw;
    if (typeof raw === 'string') { try { r = JSON.parse(raw); } catch (e) { r = null; } }
    if (!r || typeof r !== 'object') return s;
    const n = (v, max) => (Number.isFinite(v) && v > 0 ? Math.min(max, Math.floor(v)) : 0);
    s.shards = n(r.shards, 1e6); s.earned = n(r.earned, 1e7);
    for (const u of UPGRADES) { const lv = n(r.up && r.up[u.id], u.max); if (lv) s.up[u.id] = lv; }
    if (Array.isArray(r.ach)) s.ach = [...new Set(r.ach.filter((x) => typeof x === 'string'))].slice(0, 200);
    if (r.ops && typeof r.ops === 'object') for (const o of OPS.OPS) { const b = n(r.ops[o.id], 15); if (b & 1) s.ops[o.id] = b; } // 깨지 않은 작전에는 별도 달도 없다
    if (r.look && typeof r.look === 'object') for (const kind of Object.keys(OPS.LOOKS)) if (OPS.LOOKS[kind].some((k) => k.id === r.look[kind])) s.look[kind] = r.look[kind];
    if (Array.isArray(r.own)) s.own = [...new Set(r.own.filter((id) => PRICED.some((k) => k.id === id)))];
    if (r.daily && typeof r.daily === 'object') for (const d of Object.keys(r.daily).filter((k) => DAY.test(k) && r.daily[k]).sort().slice(-KEEP)) s.daily[d] = { score: n(r.daily[d].score, 1e7), win: !!r.daily[d].win };
    if (typeof r.since === 'string' && DAY.test(r.since)) s.since = r.since;
    return s;
  }
  const level = (s, id) => s.up[id] || 0;
  const cost = (s, id) => { const u = UPGRADES.find((x) => x.id === id); return level(s, id) >= u.max ? null : u.base * (level(s, id) + 1); };
  function buy(s, id) { const c = cost(s, id); if (c == null || s.shards < c) return false; s.shards -= c; s.up[id] = level(s, id) + 1; return true; }
  // 언제든 전액 돌려받고 다시 고를 수 있다
  function refund(s) { let back = 0; for (const u of UPGRADES) for (let i = 0; i < level(s, u.id); i++) back += u.base * (i + 1); s.up = {}; s.shards += back; return back; }

  function hash(text) { let h = 2166136261; for (const c of text) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const FOUR = '2026-12-26'; // 이날부터 서리 항구도 나온다. 앞선 날의 전장은 바뀌지 않는다
  // 같은 날이면 누구나 같은 전장·조건·적 순서
  function daily(day, F) {
    let h = hash('front:' + day); const next = (n) => { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h = (h ^ (h >>> 13)) >>> 0; return h % n; };
    const maps = Object.keys(F.MAPS).filter((k) => k !== 'harbor' || day >= FOUR), first = next(MUTATORS.length), second = (first + 1 + next(MUTATORS.length - 1)) % MUTATORS.length;
    return { day, seed: next(99999) + 1, map: maps[next(maps.length)], difficulty: ['normal', 'normal', 'hard'][next(3)], mutators: [MUTATORS[first], MUTATORS[second]] };
  }
  // 그날까지 이레의 기록과, 하루도 빠지지 않고 싸운 날의 수(오늘 아직 싸우지 않았으면 어제까지)
  const ago = (day, i) => { const [y, m, d] = day.split('-').map(Number); return dayKey(new Date(y, m - 1, d - i)); };
  function week(s, day) {
    const back = (i) => ago(day, i), list = [6, 5, 4, 3, 2, 1, 0].map((i) => ({ day: back(i), got: s.daily[back(i)] || null }));
    const from = s.daily[day] ? 0 : 1; let row = 0; while (s.daily[back(from + row)]) row++;
    if (row >= KEEP && s.since) row = Math.max(row, Math.round((Date.parse(back(from)) - Date.parse(s.since)) / 864e5) + 1 || 0); // 남은 기록이 빈틈없이 찼으면 이어 온 첫날부터 센다
    return { list, row };
  }
  // 일반 판은 성장 효과를, 오늘의 작전은 모두 같은 조건을 쓴다
  function start(F, s, opt) {
    const d = opt.daily ? daily(opt.daily, F) : null;
    const g = F.createGame(d ? { seed: d.seed, map: d.map, difficulty: d.difficulty } : opt);
    g.rerolls = 0; g.daily = d;
    if (d) for (const m of d.mutators) m.apply(g, F); else for (const u of UPGRADES) if (level(s, u.id)) u.apply(g, level(s, u.id), F);
    return g;
  }
  function reroll(F, g) {
    if (!g.choice || !(g.rerolls > 0)) return false;
    const out = F.deal(g, g.choice);
    if (!out.length) return false;
    g.rerolls--; g.choice = out; return true;
  }
  // 작전의 보상: 처치와 성공, 그리고 처음 받는 별. 별은 여러 판에 나누어 모아도 된다
  function rewardOp(s, g) {
    // 판이 끝난 뒤 처음 부를 때 한 번만 정한다. 도중에 화면을 떠나도 미리 정산하므로, 그때 정해 버리면 이겨도 별을 받지 못한다
    if (g.over && !g.haul) { const bits = OPS.earned(g), had = s.ops[g.op.id] || 0; g.haul = { bits, had, add: bits & ~had }; }
    const { bits, had, add } = g.haul || { bits: 0, had: 0, add: 0 }, before = OPS.progress(s.ops); if (bits) s.ops[g.op.id] = (s.ops[g.op.id] || 0) | bits; /* 다른 탭에서 그사이 받은 별을 지우지 않는다 */ const after = OPS.progress(s.ops), R = OPS.REWARD, stars = OPS.count(add);
    const lines = [[ko('전투 성과'), Math.round(g.stats.kills / R.per)]]; if (bits) lines.push(g.op.night ? [ko('깊은 밤 작전 성공'), R.night] : [ko('작전 성공'), R.win]); if (stars) lines.push([ko`새 별 ${stars}개`, stars * R.star]); if (add & OPS.MOON) lines.push([ko('새 달'), R.moon]);
    if (before.all !== after.all || before.moons !== after.moons) g.haul.open = OPS.opened(before, after);
    const total = lines.reduce((a, l) => a + l[1], 0), pay = Math.max(0, total - (g.paid || 0)); if (g.paid) lines.push([ko('앞서 받은 파편'), pay - total]); g.paid = Math.max(total, g.paid || 0); s.shards += pay; s.earned += pay; return { shards: pay, lines, haul: g.haul };
  }
  // 판이 끝나거나 중간에 나갈 때 성운 파편을 받는다. 몇 번을 불러도 앞서 받은 것을 뺀 만큼만 준다
  function reward(F, s, g) {
    if (g.op) return rewardOp(s, g);
    const r = F.rating(g.over ? g : Object.assign({}, g, { over: { win: false, time: g.t } })), won = !!(r.win || r.endless);
    // 무한 모드에서 코어가 부서지면 점수가 내려가므로 가장 높았던 점수로 센다
    g.peak = Math.max(g.peak || 0, r.score);
    const lines = [[ko('전투 성과'), Math.round(g.peak / 400)]];
    if (won) { lines.push([ko('승리'), 15]); if (g.winWave == null) g.winWave = g.wave; }
    if (r.endless && g.wave > g.winWave) lines.push([ko`무한 모드 ${g.wave - g.winWave}웨이브`, (g.wave - g.winWave) * 2]);
    if (g.daily) {
      const old = s.daily[g.daily.day];
      if (!old) { const day = g.daily.day; if (!s.daily[ago(day, 1)]) s.since = day; else if (!s.since) { let i = 1; while (s.daily[ago(day, i + 1)]) i++; s.since = ago(day, i); } }
      if (won && !(old && old.win)) g.firstWin = true;
      if (g.firstWin) lines.push([ko('오늘의 작전 첫 승리'), 40]);
      s.daily[g.daily.day] = { score: Math.max(r.score, old ? old.score : 0), win: won || !!(old && old.win) };
    }
    const total = lines.reduce((a, l) => a + l[1], 0), before = g.paid || 0, add = Math.max(0, total - before);
    if (before) lines.push([ko('앞서 받은 파편'), add - total]);
    g.paid = Math.max(total, before); s.shards += add; s.earned += add;
    return { shards: add, lines };
  }
  // 달성한 업적의 보상. 이미 준 것은 다시 주지 않으므로 언제 불러도 된다 (예전에 달성한 업적은 이때 소급한다)
  function claim(F, s, got) {
    const list = F.ACHIEVEMENTS.filter((a) => (got || []).includes(a.id) && !s.ach.includes(a.id)), shards = list.reduce((n, a) => n + a.pay, 0);
    s.ach = s.ach.concat(list.map((a) => a.id)); s.shards += shards; s.earned += shards;
    return { shards, count: list.length, fresh: list };
  }
  const api = { claim, UPGRADES, MUTATORS, load, level, cost, buy, unlock, refund, daily, week, dayKey, start, reroll, reward };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NF_META = api;
})(typeof window !== 'undefined' ? window : globalThis);
