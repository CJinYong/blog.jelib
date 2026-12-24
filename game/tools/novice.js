// 처음 온 사람이 이길 만한가: 서툰 조작을 흉내 내 쉬운 단계의 승률과 버틴 시간을 센다. node tools/novice.js [판수] [단계 번호들: 1-1,1-2 …]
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
    if (n % 1500 === 900) S.command(g, 0, { type: 'eco' }); if (n % 1800 === 1200 && slot(g)) S.command(g, 0, { type: 'build', slot: slot(g).id, i: (n / 1800 | 0) % 2 });
    if (n % 60) return; if (h.hp < h.maxHp * 0.3) return S.command(g, 0, { type: 'move', x: 260, y: 380 });
    const f = near(g, 340); if (f[0]) { if (n % 180 === 0) for (let i = 0; i < 3; i++) S.command(g, 0, { type: 'skill', i, x: f[0].x, y: f[0].y }); S.command(g, 0, { type: 'attack', id: f[0].id }); } else S.command(g, 0, { type: 'move', x: Math.min(2800, front(g) - 60), y: 400 });
  },
};
function play(no, who, seed) {
  const st = STAGES.find((q) => q.no === no), g = S.createGame(Object.assign(M.stageGame(st), { faction: ['iron', 'spore', 'crystal'][seed % 3], seed: seed * 97 + 13 })); let n = 0;
  while (!g.over && g.t < 1200) { if (g.sides[0].offer) S.command(g, 0, { type: 'card', i: seed % 3 }); WHO[who](g, n++); S.step(g, 1 / 30); g.fx.length = 0; }
  return { no, who, win: !!g.over && g.over.winner === 0, t: g.t };
}
if (!isMainThread) { for (const j of workerData) parentPort.postMessage(play(...j)); } else if (require.main === module) {
  const N = Number(process.argv[2] || 6), list = (process.argv[3] || '1-1,1-2,1-3,2-1').split(','), jobs = [], res = [], cores = Math.min(4, require('os').cpus().length), mm = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  for (const no of list) for (const who in WHO) for (let s = 0; s < N; s++) jobs.push([no, who, s]);
  Promise.all(Array.from({ length: cores }, (_, i) => new Promise((done, fail) => { const w = new Worker(__filename, { workerData: jobs.filter((_, k) => k % cores === i) }); w.on('message', (m) => res.push(m)); w.on('error', fail); w.on('exit', done); }))).then(() => {
    for (const no of list) console.log(no, STAGES.find((q) => q.no === no).name, '·', Object.keys(WHO).map((who) => { const r = res.filter((x) => x.no === no && x.who === who), t = r.map((x) => x.t).sort((a, b) => a - b); return `${who} 승 ${r.filter((x) => x.win).length}/${r.length} (${mm(t[0])}~${mm(t[t.length >> 1])}~${mm(t[t.length - 1])})`; }).join(' · '));
  });
}
module.exports = { play, WHO };
