/* 성운 전선 — 오늘의 임무: 날마다 바뀌는 작은 목표 세 개. 어떤 방식으로 싸워도 쌓이고, 다 하면 상을 더 준다. 화면과 무관해 Node에서 시험한다 */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, { FACTIONS, CARDS } = node ? require('./data.js') : root.NF_DATA, { ko } = node ? require('./lane-lang.js') : root.NF_LANG;
  const PAY = 40, ALL = 80, GRADES = ['A', 'S', 'SS', 'SSS'], won = (r) => r.win && r.mode !== 'horde', one = (v) => (v ? 1 : 0);
  const most = (r) => { const n = {}; for (const id of r.cards || []) { const c = CARDS.find((q) => q.id === id); if (c) n[c.kind] = (n[c.kind] || 0) + 1; } return Math.max(0, ...Object.values(n)); };
  /* 세 무리에서 하나씩 뽑아, 쌓는 것·이기는 것·색다른 것이 고루 나온다. add 는 한 판이 보탠 몫 */
  const POOL = [
    [{ id: 'hit', need: 60, text: (n) => ko`막타 ${n}번`, add: (r) => r.lastHits }, { id: 'kill', need: 150, text: (n) => ko`적 ${n}명 처치`, add: (r) => r.kills },
      { id: 'tower', need: 4, text: (n) => ko`적 방어탑 ${n}개 부수기`, add: (r) => r.towers }, { id: 'play', need: 3, text: (n) => ko`전투 ${n}번 끝까지 치르기`, add: (r) => one(r.time >= 90) }],
    [{ id: 'win', need: 2, text: (n) => ko`전투 ${n}번 승리`, add: (r) => one(won(r)) }, { id: 'alive', need: 1, text: () => ko('지휘관이 한 번도 쓰러지지 않고 승리'), add: (r) => one(won(r) && !r.deaths) },
      { id: 'grade', need: 1, text: () => ko('A등급 이상으로 승리'), add: (r) => one(won(r) && GRADES.includes(r.grade)) },
      { id: 'league', need: 1, text: () => ko('성운 리그에서 승리'), add: (r) => one(won(r) && r.mode === 'league') },
      ...Object.keys(FACTIONS).map((k) => ({ id: 'as-' + k, need: 1, text: () => ko`${FACTIONS[k].name}(으)로 승리`, add: (r) => one(won(r) && r.faction === k) }))],
    [{ id: 'ace', need: 1, text: () => ko('한 병과를 에이스로 승급'), add: (r) => one(r.aces >= 1) }, { id: 'kin', need: 1, text: () => ko('한 전투에서 같은 계열 카드 3장 모으기'), add: (r) => one(most(r) >= 3) }, { id: 'boss', need: 2, text: (n) => ko`고대 수호자 ${n}번 처치`, add: (r) => r.bosses },
      { id: 'wave', need: 12, text: (n) => ko`무한 방어에서 물결 ${n}개 막기`, add: (r) => (r.mode === 'horde' ? r.wave : 0) }, { id: 'gear', need: 3, text: (n) => ko`지휘관 장비 ${n}번 사기`, add: (r) => (r.gear ? r.gear[0].reduce((a, q) => a + q.lv, 0) : 0) }, { id: 'eco', need: 5, text: (n) => ko`채굴 강화 ${n}번`, add: (r) => r.eco }],
  ];
  const isDay = (d) => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d);
  function of(day) {
    let h = 2166136261; for (const c of 'quest' + day) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    return POOL.map((list) => { h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; h ^= h >>> 13; h >>>= 0; return list[h % list.length]; });
  }
  const clean = (q) => (q && isDay(q.day) && Array.isArray(q.n) ? { day: q.day, n: [0, 1, 2].map((i) => (Number.isFinite(q.n[i]) && q.n[i] > 0 ? Math.min(9999, Math.floor(q.n[i])) : 0)) } : { day: '', n: [0, 0, 0] });
  function state(p, day) { const n = p.quest && p.quest.day === day ? p.quest.n : [0, 0, 0]; return of(day).map((q, i) => ({ id: q.id, text: q.text(q.need), need: q.need, now: Math.min(q.need, n[i]), done: n[i] >= q.need })); }
  // 한 판을 보태고, 막 끝낸 임무의 상을 준다. 이번에 움직인 임무만 돌려준다
  function advance(p, r, day, pay) {
    if (!isDay(day)) return []; const was = state(p, day), list = of(day); p.quest = { day, n: list.map((q, i) => Math.min(9999, was[i].now + Math.max(0, Math.floor(q.add(r) || 0)))) };
    const now = state(p, day); now.forEach((q, i) => { if (q.done && !was[i].done) pay(ko`임무 「${q.text}」`, PAY); }); if (now.every((q) => q.done) && !was.every((q) => q.done)) pay(ko('오늘의 임무를 모두 마침'), ALL);
    return now.filter((q, i) => q.now > was[i].now);
  }
  const api = { PAY, ALL, POOL, of, state, advance, clean }; if (node) module.exports = api; else root.NF_LANE_QUEST = api;
})(typeof window !== 'undefined' ? window : globalThis);
