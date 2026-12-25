/* 성운 리그의 난이도: 리그마다 이길 확률과, 한 사람이 어디까지 오르는지
   node tools/league.js [리그마다 판 수] [실력,…]  실력: learn(배워 가는 사람) normal hard(인공지능 실력)
   node tools/league.js climb [사람 수] [판 수] [실력] : 판 수만큼 이어서 싸워 도착한 리그 */
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const S = require('../js/sim.js'), M = require('../js/lane-meta.js'), L = require('../js/lane-league.js'), D = require('../js/data.js'), H = Object.values(D.HEROES);
function play(pts, n, who, k) {
  const p = M.load({ league: { pts, best: pts, n } }), o = Object.assign(M.leagueGame(p), { faction: H[k % H.length].faction }); o.heroes[0] = H[k % H.length].id; o.seed += k * 977; if (who !== 'learn') Object.assign(o, { autoplay: true, allyDifficulty: who });
  const N = require('./novice.js'), g = S.createGame(o); let i = 0;
  while (!g.over && g.t < 1300) { if (who === 'learn') { if (g.sides[0].offer) S.command(g, 0, { type: 'card', i: k % 3 }); N.WHO.learn(g, i++); S.step(g, 1 / 30); } else S.step(g, 1 / 20); g.fx.length = 0; }
  const r = S.rating(g) || {}; return { win: !!g.over && g.over.winner === 0, grade: r.grade || 'F' };
}
function climb(who, k, games) { const p = M.load(null); let up = 0; for (let i = 0; i < games; i++) { L.begin(p); const r = play(p.league.pts, p.league.n, who, k + i); up += r.win; L.settle(p, r, () => {}); } return { who, k, pts: p.league.pts, best: p.league.best, wins: up }; }
if (!isMainThread && workerData && workerData.league) { for (const j of workerData.league) parentPort.postMessage(j[0] === 'climb' ? climb(...j.slice(1)) : Object.assign({ tier: j[1], who: j[2] }, play(L.WIDE * j[1] + 150, j[3], j[2], j[3]))); }
else if (require.main === module) {
  const up = process.argv[2] === 'climb', jobs = [], res = [], cores = Math.min(4, require('os').cpus().length);
  if (up) for (let k = 0; k < Number(process.argv[3] || 6); k++) jobs.push(['climb', process.argv[5] || 'learn', k, Number(process.argv[4] || 40)]);
  else for (const who of (process.argv[3] || 'learn,normal,hard').split(',')) for (let t = 0; t < L.TIERS.length; t++) for (let n = 0; n < Number(process.argv[2] || 12); n++) jobs.push(['play', t, who, n]);
  let left = cores; for (let c = 0; c < cores; c++) new Worker(__filename, { workerData: { league: jobs.filter((_, k) => k % cores === c) } }).on('message', (m) => res.push(m)).on('exit', () => {
    if (--left) return; if (up) return res.sort((a, b) => a.k - b.k).forEach((q) => console.log(`${q.who} ${q.k}번 사람 · ${L.at(q.pts).name} · 이긴 판 ${q.wins}`));
    for (const who of [...new Set(res.map((q) => q.who))]) console.log(who, L.TIERS.map((t, i) => { const r = res.filter((q) => q.who === who && q.tier === i); return `${t.id} ${Math.round(r.filter((q) => q.win).length / r.length * 100)}%`; }).join(' · '));
  });
}
module.exports = { play, climb };
