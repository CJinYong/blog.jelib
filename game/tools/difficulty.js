// 정예 수준의 아군 AI가 난이도별 적을 상대한 승률: node tools/difficulty.js [판수] [전장]
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const S = require('../js/sim.js'), keys = ['iron', 'spore', 'crystal'], levels = ['easy', 'normal', 'hard', 'nightmare'];
if (!isMainThread) {
  for (const j of workerData.jobs) {
    const g = S.createGame({ faction: j.a, enemy: j.b, autoplay: true, difficulty: j.d, seed: j.seed, map: workerData.map });
    while (!g.over && g.t < 1500) { S.step(g, 1 / 20); g.fx.length = 0; }
    parentPort.postMessage({ d: j.d, t: g.t, win: !!g.over && g.over.winner === 0 });
  }
} else {
  const N = Number(process.argv[2] || 2), jobs = [], res = [], cores = Math.min(4, require('os').cpus().length);
  levels.forEach((d) => keys.forEach((a, i) => keys.forEach((b, k) => { for (let n = 0; n < N; n++) jobs.push({ d, a, b, seed: i * 31 + k * 7 + n * 211 + 1 }); })));
  Promise.all(Array.from({ length: cores }, (_, i) => new Promise((done, fail) => {
    const w = new Worker(__filename, { workerData: { jobs: jobs.filter((_, k) => k % cores === i), map: process.argv[3] } });
    w.on('message', (m) => res.push(m)); w.on('error', fail); w.on('exit', done);
  }))).then(() => { for (const d of levels) { const r = res.filter((x) => x.d === d); console.log(d, `아군 ${r.filter((x) => x.win).length}/${r.length} 승, 평균 ${(r.reduce((s, x) => s + x.t, 0) / r.length / 60).toFixed(1)}분`); } });
}
