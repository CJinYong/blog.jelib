// 처음 온 사람이 이길 만한가: 서툰 조작을 흉내 내 쉬운 단계의 승률과 버틴 시간을 센다. node tools/novice.js [판수] [단계 번호들: 1-1,1-2 …]
// 한 사람이 연구를 사 가며 원정을 이어 갈 때: node tools/novice.js career [사람 수] [마지막 단계]
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const S = require('../js/sim.js'), M = require('../js/lane-meta.js'), { STAGES } = require('../js/data.js');
/* 세 사람. n 은 지금까지의 계산 횟수(1초 30번)
   idle  : 카드만 고르고 아무것도 하지 않는다
   new   : 6초에 한 번 병력을 뽑고, 4초에 한 번 가까운 적을 때리거나 조금 나아간다. 물러날 줄 모르고, 1분 반에 포탑을 하나 짓는다
   learn : 3초에 한 번 병력을 뽑고, 2초에 한 번 겨누며, 스킬을 쓰고, 체력이 낮으면 돌아간다. 포탑과 채굴도 챙긴다 */
const near = (g, r) => { const h = g.sides[0].hero; return g.ents.filter((e) => e.team === 1 && e.hp > 0 && (e.kind === 'unit' || e.kind === 'hero' && !e.dead || S.vulnerable(g, e)) && e.kind !== 'boss' && Math.hypot(e.x - h.x, e.y - h.y) < r).sort((a, b) => a.hp - b.hp); };
const slot = (g) => g.slots.find((q) => q.team === 0 && !q.ent), front = (g) => Math.max(300, ...g.ents.filter((e) => e.team === 0 && e.kind === 'unit' && e.hp > 0).map((e) => e.x));
const WHO = {
  idle() {},
  new(g, n) {
    const s = g.sides[0]; if (n % 180 === 60) S.command(g, 0, { type: 'unit', i: (n / 180 | 0) % 2 });
    if (n % 120 === 0 && n > 240) { const f = near(g, 420)[0]; S.command(g, 0, f ? { type: 'attack', id: f.id } : { type: 'move', x: Math.min(2600, s.hero.x + 220), y: 380 }); }
    if (n >= 2700 && n % 900 === 0 && slot(g)) S.command(g, 0, { type: 'build', slot: slot(g).id, i: 0 });
  },
  learn(g, n) {
    const s = g.sides[0], h = s.hero; if (n % 90 === 30) S.command(g, 0, { type: 'unit', i: (n / 90 | 0) % 3 });
    if (n % 30 === 0 && S.canShop(s) && g.t > 60) { const i = S.nextGear(g, s); if (i >= 0) S.command(g, 0, { type: 'gear', i }); } // 돌아온 김에 장비를 산다
    if (n % 1500 === 900) S.command(g, 0, { type: 'eco' }); if (n % 1800 === 1200 && slot(g)) S.command(g, 0, { type: 'build', slot: slot(g).id, i: (n / 1800 | 0) % 2 });
    if (n % 60) return; if (h.hp < h.maxHp * 0.3) return S.command(g, 0, { type: 'move', x: 260, y: 380 });
    const f = near(g, 340); if (f[0]) { if (n % 180 === 0) for (let i = 0; i < 3; i++) S.command(g, 0, { type: 'skill', i, x: f[0].x, y: f[0].y }); S.command(g, 0, { type: 'attack', id: f[0].id }); } else S.command(g, 0, { type: 'move', x: Math.min(2800, front(g) - 60), y: 400 });
  },
};
// 단계 하나를 끝까지. p 를 주면 그 사람의 연구가 붙고, aid 면 지원을 받는다
function run(st, who, seed, faction, p, aid) {
  const o = Object.assign(M.stageGame(st, aid), { faction, seed }), g = S.createGame(p ? Object.assign(o, { boost: [M.boost(p), o.boost && o.boost[1]] }) : o); let n = 0;
  while (!g.over && g.t < 1200) { if (g.sides[0].offer) S.command(g, 0, { type: 'card', i: seed % 3 }); WHO[who](g, n++); S.step(g, 1 / 30); g.fx.length = 0; }
  return g;
}
function play(no, who, seed) { const g = run(STAGES.find((q) => q.no === no), who, seed * 97 + 13, ['iron', 'spore', 'crystal'][seed % 3]); return { no, who, win: !!g.over && g.over.winner === 0, t: g.t }; }
/* 한 사람의 원정: 빈 기록으로 1-1 부터 시작해 이길 때까지 다시 하고, 모은 성운석으로 싼 연구부터 산다.
   두 번 질 때마다 지원이 한 단계씩 는다. 단계마다 몇 번 만에 이겼는지 돌려준다(limit 번 안에 못 이기면 거기서 멈춘다) */
function career(who, seed, last, limit) {
  const p = M.load(null), faction = ['iron', 'spore', 'crystal'][seed % 3], out = [];
  for (const st of STAGES) {
    let n = 0, win = false, aided = 0; while (!win && n < (limit || 12)) {
      const aid = M.aidLevel(p, st.id), g = run(st, who, seed * 977 + out.length * 131 + n * 17 + 5, faction, p, aid), r = M.summary(g, { mode: 'stage', stage: st.id }); n++; aided += aid ? 1 : 0; M.settle(p, r); win = r.win;
      for (;;) { const q = M.RESEARCH.filter((x) => M.level(p, x.id) < x.max).sort((a, b) => M.cost(a.id, M.level(p, a.id)) - M.cost(b.id, M.level(p, b.id)))[0]; if (!q || !M.buy(p, q.id)) break; }
    }
    out.push({ no: st.no, tries: n, win, aided, lab: M.RESEARCH.reduce((a, x) => a + M.level(p, x.id), 0) }); if (!win || st.no === last) break;
  }
  return out;
}
const each = (jobs, then) => { const res = [], cores = Math.min(4, require('os').cpus().length); Promise.all(Array.from({ length: cores }, (_, i) => new Promise((done, fail) => { const w = new Worker(__filename, { workerData: jobs.filter((_, k) => k % cores === i) }); w.on('message', (m) => res.push(m)); w.on('error', fail); w.on('exit', done); }))).then(() => then(res)); };
if (!isMainThread && Array.isArray(workerData)) { for (const j of workerData) parentPort.postMessage(j[0] === 'career' ? career(...j.slice(1)) : play(...j)); } else if (require.main === module && process.argv[2] === 'career') {
  // node tools/novice.js career [사람 수] [마지막 단계] [learn|new] : 단계마다 이긴 사람 수, 도전 횟수(가운데·가장 많이), 지원받은 판, 그때의 연구 단계 합
  const N = Number(process.argv[3] || 8), last = process.argv[4] || '3-1', who = process.argv[5] || 'learn';
  each(Array.from({ length: N }, (_, s) => ['career', who, s, last]), (res) => { for (const st of STAGES) { const r = res.map((x) => x.find((q) => q.no === st.no)).filter(Boolean); if (!r.length) break; const t = r.map((q) => q.tries).sort((a, b) => a - b), sum = (k) => r.reduce((a, q) => a + q[k], 0); console.log(st.no, st.name, `· 넘은 사람 ${r.filter((q) => q.win).length}/${r.length} · 도전 ${t[t.length >> 1]}번(최대 ${t[t.length - 1]}) · 첫판에 ${r.filter((q) => q.win && q.tries === 1).length} · 지원 ${sum('aided')}판 · 연구 ${Math.round(sum('lab') / r.length)}`); } });
} else if (require.main === module) {
  const N = Number(process.argv[2] || 6), list = (process.argv[3] || '1-1,1-2,1-3,2-1').split(','), jobs = [], mm = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  for (const no of list) for (const who in WHO) for (let s = 0; s < N; s++) jobs.push([no, who, s]);
  each(jobs, (res) => {
    for (const no of list) console.log(no, STAGES.find((q) => q.no === no).name, '·', Object.keys(WHO).map((who) => { const r = res.filter((x) => x.no === no && x.who === who), t = r.map((x) => x.t).sort((a, b) => a - b); return `${who} 승 ${r.filter((x) => x.win).length}/${r.length} (${mm(t[0])}~${mm(t[t.length >> 1])}~${mm(t[t.length - 1])})`; }).join(' · '));
  });
}
module.exports = { play, career, WHO };
