// 자동 조종으로 난이도별 결과 확인: node tools/fps-balance.js
const F = require('../js/fps-sim.js');
for (const d of Object.keys(F.DIFF)) {
  const out = [];
  for (const seed of [1, 2, 3, 4, 5]) {
    const g = F.createGame({ difficulty: d, seed, map: process.argv[2] });
    while (!g.over && g.t < 1500) { F.step(g, 1 / 30, F.bot(g, 0.6)); g.ev.length = 0; }
    out.push(`${g.over ? (g.over.win ? '승' : '패') : '미결'} 웨이브${g.wave} 탑${g.stats.towers} Lv${g.p.level} 사망${g.stats.deaths} 코어${Math.round(g.core.hp)} ${(g.t / 60).toFixed(1)}분`);
  }
  console.log(d, out.join(' | '));
}
