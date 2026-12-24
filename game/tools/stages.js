// 원정 단계의 난이도 확인: 정예 실력의 아군 AI로 세 종족을 돌려 이긴 비율, 걸린 시간, 별 목표를 채운 비율을 센다
// node tools/stages.js [판수] [연구: 0 없음 | 1 모두 완료] [장: 4- 처럼 번호의 앞부분]
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const S = require('../js/sim.js'), M = require('../js/lane-meta.js'), { STAGES: ALL, FACTIONS } = require('../js/data.js'), STAGES = ALL.filter((s) => s.no.startsWith(process.argv[4] || ''));
if (!isMainThread) {
  const p = M.load(null); if (workerData.full) { p.shards = 1e9; for (const r of M.RESEARCH) while (M.buy(p, r.id)); }
  for (const j of workerData.jobs) {
    const st = M.stage(j.id), o = M.stageGame(st); o.boost = [M.boost(p), o.boost[1]];
    const g = S.createGame(Object.assign(o, { faction: j.f, autoplay: true, seed: j.seed })); while (!g.over) { S.step(g, 1 / 20); g.fx.length = 0; }
    const r = M.summary(g, {}); parentPort.postMessage({ id: j.id, win: r.win, t: r.time, goals: st.goals.map((q) => r.win && M.goalMet(r, q)) });
  }
} else {
  const N = Number(process.argv[2] || 3), full = process.argv[3] === '1', jobs = [], res = [], cores = Math.min(3, require('os').cpus().length);
  for (const s of STAGES) for (const f of Object.keys(FACTIONS)) for (let n = 0; n < N; n++) jobs.push({ id: s.id, f, seed: n * 131 + 7 });
  Promise.all(Array.from({ length: cores }, (_, i) => new Promise((done, fail) => { const w = new Worker(__filename, { workerData: { jobs: jobs.filter((_, k) => k % cores === i), full } }); w.on('message', (m) => res.push(m)); w.on('error', fail); w.on('exit', done); }))).then(() => {
    for (const s of STAGES) { const r = res.filter((x) => x.id === s.id), w = r.filter((x) => x.win), pct = (n) => Math.round(n / r.length * 100) + '%'; console.log(s.no, s.name, '·', s.difficulty, '· 승', pct(w.length), '· 이긴 판', w.length ? (w.reduce((a, x) => a + x.t, 0) / w.length / 60).toFixed(1) + '분' : '-', '· 목표', s.goals.map((q, i) => `${M.goalText(q)} ${pct(r.filter((x) => x.goals[i]).length)}`).join(' / ')); }
  });
}
