/* 장비 하나하나의 값어치: 한쪽만 그 장비를 사고(두 단계까지) 다른 쪽은 그 광석을 병력에 쓴다.
   node tools/gear.js [장비마다 판 수] [장비 id,…] — 50% 면 값만큼, 그보다 높으면 살수록 이득, 낮으면 사면 손해.
   지휘관·전장·왼쪽 오른쪽이 고르게 돌아간다. 판 수 120 이면 ±4.5%쯤 흔들린다 */
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads'), D = require('../js/data.js'), S = require('../js/sim.js'), H = Object.keys(D.HEROES), M = Object.keys(D.MAPS);
D.STYLES.none = Object.assign({}, D.STYLES.balanced, { kit: [] }); for (const q of D.GEAR) D.STYLES['only_' + q.id] = Object.assign({}, D.STYLES.balanced, { kit: [q.id] });
function play(id, i) {
  const me = i % 2, n = H.length, mine = H[(i >> 1) % n], foe = H[((i >> 1) + 1 + Math.floor(i / (2 * n)) % (n - 1)) % n], h = me ? [foe, mine] : [mine, foe], g = S.createGame({ faction: D.HEROES[h[0]].faction, enemy: D.HEROES[h[1]].faction, heroes: h, styles: me ? ['none', 'only_' + id] : ['only_' + id, 'none'], autoplay: true, seed: 7000 + i * 53, map: M[Math.floor(i / 2) % M.length] });
  while (!g.over && g.t < 1300) { S.step(g, 1 / 20); g.fx.length = 0; } return { id, hero: mine, win: !!g.over && g.over.winner === me, lv: (g.sides[me].gear[0] || { lv: 0 }).lv };
}
if (!isMainThread) for (const j of workerData) parentPort.postMessage(play(...j));
else if (require.main === module) {
  const N = Number(process.argv[2] || 60), ids = process.argv[3] ? process.argv[3].split(',') : D.GEAR.map((q) => q.id), jobs = [], res = [], cores = Math.min(4, require('os').cpus().length); for (const id of ids) for (let i = 0; i < N; i++) jobs.push([id, i]);
  let left = cores; for (let c = 0; c < cores; c++) new Worker(__filename, { workerData: jobs.filter((_, k) => k % cores === c) }).on('message', (m) => res.push(m)).on('exit', () => {
    if (--left) return; const pct = (l) => (l.length ? (l.filter((q) => q.win).length / l.length * 100).toFixed(0) : '-') + '%';
    for (const id of ids) { const r = res.filter((q) => q.id === id), d = D.GEAR.find((q) => q.id === id); console.log(d.name, id, d.cost.join('+'), '· 승', pct(r), `(${r.length})`, '· 지휘관', H.map((h) => `${h} ${pct(r.filter((q) => q.hero === h))}`).join(' '), '· 두 단계까지', pct(r.map((q) => ({ win: q.lv > 1 })))); }
  });
}
