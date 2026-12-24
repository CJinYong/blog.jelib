// AI끼리 대전시켜 종족·전술 카드 승률과 경기 시간을 확인: node tools/balance.js [판수] [전장]
// 코어 수만큼 나눠서 동시에 돌린다.
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const S = require('../js/sim.js'), { CARDS } = require('../js/data.js');
const keys = ['iron', 'spore', 'crystal'];
if (!isMainThread) {
  for (const j of workerData.jobs) {
    const g = S.createGame({ faction: j.a, enemy: j.b, autoplay: true, seed: j.seed, map: workerData.map });
    while (!g.over && g.t < 1500) { S.step(g, 1 / 20); g.fx.length = 0; }
    parentPort.postMessage({ a: j.a, b: j.b, t: g.t, win: g.over ? g.over.winner : -1, cards: g.sides.map((s) => s.cards), bosses: g.sides.map((s) => s.stats.bosses) });
  }
} else {
  const N = Number(process.argv[2] || 10), map = process.argv[3], jobs = [], res = [];
  for (const a of keys) for (const b of keys) for (let n = 0; n < N; n++) jobs.push({ a, b, seed: n * 97 + 13 });
  const cores = Math.min(4, require('os').cpus().length);
  Promise.all(Array.from({ length: cores }, (_, i) => new Promise((done, fail) => {
    const w = new Worker(__filename, { workerData: { jobs: jobs.filter((_, k) => k % cores === i), map } });
    w.on('message', (m) => res.push(m)); w.on('error', fail); w.on('exit', done);
  }))).then(() => {
    const win = {}, all = {}, pair = {}, cw = {}, cn = {}; let left = 0;
    for (const r of res) {
      if (r.win >= 0) r.cards.forEach((list, t) => list.forEach((c) => { cn[c] = (cn[c] || 0) + 1; if (r.win === t) cw[c] = (cw[c] || 0) + 1; }));
      if (r.win === 0) left++;
      if (r.win < 0 || r.a === r.b) continue;
      const w = [r.a, r.b][r.win], k = [r.a, r.b].sort().join('-'); all[r.a] = (all[r.a] || 0) + 1; all[r.b] = (all[r.b] || 0) + 1; win[w] = (win[w] || 0) + 1;
      pair[k] = pair[k] || {}; pair[k][w] = (pair[k][w] || 0) + 1;
    }
    for (const k of keys) console.log(k, 'win', ((win[k] || 0) / all[k] * 100).toFixed(1) + '%');
    console.log('상성', JSON.stringify(pair));
    const ts = res.map((r) => r.t).sort((x, y) => x - y), at = (q) => (ts[Math.floor(q * (ts.length - 1))] / 60).toFixed(1);
    console.log('시간(분) 최소', at(0), '10%', at(0.1), '중앙', at(0.5), '90%', at(0.9), '· 미결', res.filter((r) => r.win < 0).length, '/', res.length, '· 왼쪽 승', left);
    console.log('카드', CARDS.filter((c) => cn[c.id]).map((c) => [c.id, Math.round((cw[c.id] || 0) / cn[c.id] * 100), cn[c.id]]).sort((x, y) => y[1] - x[1]).map((x) => `${x[0]} ${x[1]}%(${x[2]})`).join(', '));
  });
}
