/* 성운 전선 — 성운 리그: D 에서 SSS 까지, 연구의 힘 없이 실력으로 오른다. 점수에 따라 상대가 정해지고, 상대를 보고 지휘관을 고른다. 화면과 무관해 Node 에서 시험한다 */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, { FACTIONS, HEROES, MAPS, MUTATORS, STYLES } = node ? require('./data.js') : root.NF_DATA, { ko } = node ? require('./lane-lang.js') : root.NF_LANG;
  const STEP = 100, STEPS = 3, WIDE = STEP * STEPS, LAST = 12; // 한 단계 100점, 한 리그 세 단계, 지난 전적은 12판까지
  /* foe: 상대의 힘. lesson 은 원정과 같은 뜻(hit 덜 아프게, rest 늦게 시작, most 한꺼번에 거느리는 병력) */
  const TIERS = [
    { id: 'D', color: '#a9b3c9', pay: 0, difficulty: 'easy' },
    { id: 'C', color: '#6fd08a', pay: 60, difficulty: 'normal', lesson: { hit: 0.6, rest: 50, most: 8 } },
    { id: 'B', color: '#58b7ff', pay: 90, difficulty: 'normal', lesson: { hit: 0.72, rest: 35, most: 10 } },
    { id: 'A', color: '#b48cff', pay: 130, difficulty: 'normal', lesson: { hit: 0.88, rest: 12, most: 15 } },
    { id: 'S', color: '#ffb84a', pay: 200, difficulty: 'hard', lesson: { hit: 0.97, rest: 5, most: 24 } },
    { id: 'SS', color: '#ff7f5c', pay: 300, difficulty: 'hard', boost: { hp: 0.06, heroHp: 0.08, heroDmg: 0.08, income: 1 } },
    { id: 'SSS', color: '#ff6fd0', pay: 500, difficulty: 'nightmare', boost: { hp: 0.05, heroHp: 0.07, heroDmg: 0.07, income: 1 } },
  ];
  const TOP = (TIERS.length - 1) * WIDE, GRADES = ['F', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
  // 점수 → 리그와 단계. 단계는 3에서 1로 올라가고, SSS 는 단계 없이 점수만 쌓인다
  function at(pts) {
    const v = Math.max(0, Math.floor(pts || 0)), tier = Math.min(TIERS.length - 1, Math.floor(v / WIDE)), top = tier === TIERS.length - 1, into = v - tier * WIDE;
    return { pts: v, tier, id: TIERS[tier].id, color: TIERS[tier].color, top, step: top ? 0 : STEPS - Math.floor(into / STEP), into: top ? into : into % STEP, need: top ? 0 : STEP, name: top ? ko`SSS 리그 ${into}점` : ko`${TIERS[tier].id} 리그 ${STEPS - Math.floor(into / STEP)}단계` };
  }
  const num = (v, max) => (Number.isFinite(v) && v > 0 ? Math.min(max, Math.floor(v)) : 0);
  const clean = (o) => { const q = o && typeof o === 'object' && !Array.isArray(o) ? o : {}, pts = num(q.pts, 1e6); return { pts, best: Math.max(pts, num(q.best, 1e6)), n: num(q.n, 1e5), streak: num(q.streak, 1e6), open: q.open ? 1 : 0, log: typeof q.log === 'string' ? q.log.replace(/[^WL]/g, '').slice(-LAST) : '' }; };
  /* 다음 상대: 점수와 몇 번째 판인지로 정해져, 다시 열어도 바뀌지 않는다. 바로 앞 상대와는 다른 지휘관이 나온다 */
  function match(pts, n) {
    const q = at(pts), t = TIERS[q.tier]; let h = 2166136261; for (const c of 'league' + n) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    const next = (k) => { h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; h ^= h >>> 13; h >>>= 0; return h % k; }, H = Object.keys(HEROES), S = Object.keys(STYLES), M = Object.keys(MAPS);
    const deal = (list, k) => list.map((id, i) => { let v = Math.imul(i + 1, 40503) ^ Math.imul(k + 1, 2654435761); v = Math.imul(v ^ (v >>> 15), 2246822519); v = Math.imul(v ^ (v >>> 13), 3266489917); return [(v ^ (v >>> 16)) >>> 0, id]; }).sort((x, y) => x[0] - y[0]).map((v) => v[1]), order = (k) => deal(H, k), turn = Math.floor(n / H.length); // 지휘관 수만큼 싸우는 동안 모두를 한 번씩 만난다
    let now = order(0); for (let k = 1; k <= turn; k++) { const was = now[H.length - 1]; now = order(k); if (now[0] === was) now.push(now.shift()); } const hero = now[n % H.length], over = q.top ? Math.min(10, Math.floor(q.into / STEP)) : 0, rule = q.tier >= 3 && next(3) === 0 ? [MUTATORS[next(MUTATORS.length)].id] : [], add = Object.assign({}, t.boost);
    if (!q.top) add.heroHp = (add.heroHp || 0) + (STEPS - q.step) * 0.03; else { add.hp += over * 0.02; add.heroHp += over * 0.03; add.heroDmg += over * 0.02; } // 같은 리그에서도 단계마다 조금씩 세진다
    return { n, tier: q.tier, hero, enemy: HEROES[hero].faction, style: S[next(S.length)], map: deal(M, 1000 + Math.floor(n / M.length))[n % M.length], difficulty: t.difficulty, lesson: t.lesson || null, boost: add, rules: rule, seed: next(1e6) };
  }
  // 이기면 25점에 등급 몫과 연승 몫, 지면 20점(S 리그부터 25점)을 잃는다. 한 번 오른 리그에서는 내려가지 않는다
  function change(q, win, grade) {
    const tier = at(q.pts).tier, floor = at(q.best).tier * WIDE; if (!win) return Math.max(floor, q.pts - (tier >= 4 ? 25 : 20)) - q.pts;
    return 25 + Math.max(0, GRADES.indexOf(grade) - 3) * 4 + (q.streak >= 2 ? 10 : 0);
  }
  function put(q, win, grade) { const d = change(q, win, grade); q.pts += d; q.best = Math.max(q.best, q.pts); q.streak = win ? q.streak + 1 : 0; q.n++; q.open = 0; q.log = (q.log + (win ? 'W' : 'L')).slice(-LAST); return d; }
  /* 출격: 끝내지 않고 버린 판이 있으면 먼저 진 것으로 친다. 버린 점수를 돌려준다 */
  function begin(p) { const q = p.league = clean(p.league), lost = q.open ? put(q, false) : null; q.open = 1; return lost; }
  /* 정산: pay 로 새로 오른 리그의 상을 준다 */
  function settle(p, r, pay) {
    const q = p.league = clean(p.league), from = at(q.pts), had = at(q.best).tier, gain = put(q, r.win, r.grade), to = at(q.pts); for (let i = had + 1; i <= to.tier; i++) pay(ko`${TIERS[i].id} 리그 승격`, TIERS[i].pay);
    return { from, to, gain, up: to.tier > had, step: to.tier === from.tier && !to.top && to.step < from.step, streak: q.streak };
  }
  const api = { TIERS, STEP, WIDE, TOP, at, clean, match, change, begin, settle }; if (node) module.exports = api; else root.NF_LANE_LEAGUE = api;
})(typeof window !== 'undefined' ? window : globalThis);
