/* 최전선 — 전선 정비소: 웨이브 사이에 광석을 크게 쓰는 곳의 규칙과 글. 화면과 무관하며 Node에서도 실행된다.
   한 판에 버는 광석으로 전부 살 수는 없으므로 무엇을 먼저 할지 골라야 한다. 상점과 똑같이 거대 개체와 싸우는 동안에는 닫힌다(fps-sim.js 의 shopOpen) */
(function (root) {
  'use strict';
  const { ko } = typeof module !== 'undefined' && module.exports ? require('./fps-lang.js') : root.NF_FPS_LANG;
  const LIFT = { mod: 0.18, squad: 0.35, body: 0.25, tower: 0.4, wall: 450 }, pct = (n, v) => Math.round(n * v * 100);
  // cost: 단계별 값. say(n): n단계에서 얻는 것 (한 문장)
  const DEPOT = [
    { id: 'mod', name: ko('무기 개조'), cost: [600, 1000, 1500], say: (n) => ko`지금 든 무기의 피해가 ${pct(n, LIFT.mod)}% 늘어납니다`, level: (g) => mod(g, g.p.weapon), use: (g) => { const m = g.p.mods; m[g.p.weapon] = mod(g, g.p.weapon) + 1; } },
    { id: 'tower', name: ko('포탑 과급'), cost: [700, 1200, 1700], say: (n) => ko`모든 포탑의 피해가 ${pct(n, LIFT.tower)}% 늘어납니다`, level: (g) => g.towerLv, use: (g) => { g.towerLv++; } },
    { id: 'gear', name: ko('장치 강화'), cost: [500, 900, 1400], say: (n) => ko`이 전장의 장치가 ${pct(n, 0.4)}% 더 셉니다`, level: (g) => g.gearLv, use: (g) => { g.gearLv++; } },
    { id: 'squad', name: ko('병사 장비'), cost: [500, 950, 1500], say: (n) => ko`병사의 공격이 ${pct(n, LIFT.squad)}%, 체력이 ${pct(n, LIFT.body)}% 늘어납니다`, level: (g) => g.squadLv, use: (g) => { const was = body(g); g.squadLv++; for (const a of g.allies) { a.max = Math.round(a.max / was * body(g)); a.hp = a.max; } } },
    { id: 'wall', name: ko('코어 방벽'), cost: [600, 1000, 1500], say: () => ko`코어의 최대 체력이 ${LIFT.wall} 늘고 그만큼 고칩니다`, level: (g) => g.wallLv, use: (g) => { g.wallLv++; g.core.max += LIFT.wall; g.core.hp = Math.min(g.core.max, g.core.hp + LIFT.wall); } },
    // 쓰고 나면 다시 살 수 있다
    { id: 'spare', name: ko('비상 재투입'), cost: [800], say: () => ko('한 번은 쓰러진 자리에서 바로 일어납니다'), level: (g) => g.p.spare, use: (g) => { g.p.spare = 1; } },
  ];
  const mod = (g, i) => g.p.mods[i] || 0, body = (g) => 1 + LIFT.body * g.squadLv;
  const start = (g) => { g.gearLv = g.squadLv = g.towerLv = g.wallLv = 0; g.p.mods = []; g.p.spare = 0; };
  // 다음 단계의 값. 끝까지 올렸으면 null
  const cost = (g, i) => { const d = DEPOT[i], c = d && d.cost[d.level(g)]; return c == null ? null : c; };
  function buy(g, i) { const c = cost(g, i); if (c == null || g.p.credits < c) return false; g.p.credits -= c; g.stats.spent += c; g.stats.bought++; DEPOT[i].use(g); return true; }
  // 지금 살 수 있는 강화의 수
  const ready = (g) => DEPOT.reduce((n, d, i) => { const c = cost(g, i); return n + (c != null && c <= g.p.credits ? 1 : 0); }, 0);
  // 광석을 많이 남기고 졌을 때 결과 화면에 적는 말. 어려운 난이도는 정비소를 쓰지 않으면 거의 이길 수 없다
  const advice = (g, win) => (win || g.p.credits < 1500 ? '' : ko`광석이 ${g.p.credits.toLocaleString('en-US')} 남았습니다. 다음 판에는 웨이브 사이에 정비소를 열어 무기와 병사를 강화해 보세요.`);
  // 자동 조종의 장보기: 급한 것부터, 아니면 값에 견주어 쓸모가 큰 것부터
  function pick(g) {
    const want = { mod: 1.5, tower: 1.1 * Math.min(1, g.pads.filter((p) => p.lv).length / 4), gear: 0.7, squad: 0.8, wall: g.core.hp < g.core.max * 0.6 ? 2 : 0.55, spare: g.stats.deaths > 1 ? 0.8 : 0.3 }; let best = -1, top = 0;
    DEPOT.forEach((d, i) => { const c = cost(g, i); if (c == null || c > g.p.credits) return; const s = want[d.id] / c; if (s > top) { top = s; best = i; } }); return best;
  }
  const api = { DEPOT, LIFT, start, cost, buy, pick, ready, advice, mod, gun: (g) => 1 + LIFT.mod * mod(g, g.p.weapon), body, arms: (g) => 1 + LIFT.squad * g.squadLv, tower: (g) => 1 + LIFT.tower * g.towerLv };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NF_FPS_DEPOT = api;
})(typeof window !== 'undefined' ? window : globalThis);
