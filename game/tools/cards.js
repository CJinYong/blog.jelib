// 전술 카드 하나하나의 세기: 한쪽이 그 카드를 반드시 고르게 하고 승률을 본다. node tools/cards.js [카드마다 판수] [동시에 돌릴 수] [카드 id,…]
// 양쪽 자리와 세 종족·세 전장·다섯 성향을 고르게 돌린다. 50% 보다 높으면 센 카드다.
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const S = require('../js/sim.js'), { CARDS, STYLES, MAPS } = require('../js/data.js');
const keys = ['iron', 'spore', 'crystal'], st = Object.keys(STYLES), maps = Object.keys(MAPS);
if (!isMainThread) {
  for (const { id, n } of workerData.jobs) {
    const card = CARDS.find((c) => c.id === id), side = n % 2, mine = card.faction || keys[Math.floor(n / 2) % 3], foe = keys[Math.floor(n / 6) % 3], pair = side ? [foe, mine] : [mine, foe];
    const g = S.createGame({ faction: pair[0], enemy: pair[1], autoplay: true, seed: n * 211 + 5, map: maps[Math.floor(n / 2) % maps.length], styles: [st[n % 5], st[(n * 2 + 1) % 5]] }); let seen = null;
    while (!g.over && g.t < 1500) { // 카드가 나오는 순간 그 단계의 후보 셋을 모두 이 카드로 바꾼다
      S.step(g, 1 / 20); g.fx.length = 0; const s = g.sides[side]; if (s.offer && s.offer !== seen) { seen = s.offer; if (s.offer.tier === card.tier && !s.cards.includes(id)) s.offer.cards = [id, id, id]; }
    }
    parentPort.postMessage({ id, win: g.over && g.over.winner === side ? 1 : 0, got: g.sides[side].cards.includes(id) ? 1 : 0 });
  }
} else {
  const N = Number(process.argv[2] || 36), only = (process.argv[4] || '').split(',').filter(Boolean), jobs = [], res = {};
  for (let n = 0; n < N; n++) for (const c of CARDS) if (!only.length || only.includes(c.id)) jobs.push({ id: c.id, n });
  const cores = Math.min(Number(process.argv[3]) || 4, require('os').cpus().length);
  Promise.all(Array.from({ length: cores }, (_, i) => new Promise((done, fail) => {
    const w = new Worker(__filename, { workerData: { jobs: jobs.filter((_, k) => k % cores === i) } });
    w.on('message', (m) => { const r = res[m.id] = res[m.id] || { n: 0, w: 0 }; if (m.got) { r.n++; r.w += m.win; } }); w.on('error', fail); w.on('exit', done);
  }))).then(() => {
    for (const tier of [1, 2, 3]) console.log(`${tier}단계`, CARDS.filter((c) => c.tier === tier && res[c.id]).map((c) => ({ c, ...res[c.id] })).sort((a, b) => b.w / b.n - a.w / a.n).map((r) => `${r.c.id} ${Math.round(r.w / r.n * 100)}%(${r.n})`).join(', '));
    console.log(`오차 약 ±${Math.round(98 / Math.sqrt(N))}`);
  });
}
