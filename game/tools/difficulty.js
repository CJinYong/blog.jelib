// 정예 수준의 아군 AI가 난이도별 적을 상대한 승률: node tools/difficulty.js
const S = require('../js/sim.js');
const keys = ['iron', 'spore', 'crystal'];
for (const d of ['easy', 'normal', 'hard', 'nightmare']) {
  let win = 0, time = 0;
  keys.forEach((a, i) => keys.forEach((b, j) => {
    const g = S.createGame({ faction: a, enemy: b, autoplay: true, difficulty: d, seed: i * 31 + j * 7 + 1 });
    while (!g.over && g.t < 1500) { S.step(g, 1 / 20); g.fx.length = 0; }
    time += g.t; if (g.over && g.over.winner === 0) win++;
  }));
  console.log(d, `아군 ${win}/9 승, 평균 ${(time / 9 / 60).toFixed(1)}분`);
}
