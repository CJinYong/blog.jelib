// AI끼리 대전시켜 종족 승률과 경기 시간을 확인: node tools/balance.js [판수]
const S = require('../js/sim.js');
const keys = ['iron', 'spore', 'crystal'];
const N = Number(process.argv[2] || 10);
const wins = {}, games = {};
let time = 0, total = 0, draws = 0;
for (const a of keys) for (const b of keys) for (let n = 0; n < N; n++) {
  const g = S.createGame({ faction: a, enemy: b, autoplay: true, seed: n * 97 + 13 });
  while (!g.over && g.t < 1500) { S.step(g, 1 / 20); g.fx.length = 0; }
  total++; time += g.t;
  if (!g.over) { draws++; continue; }
  if (a === b) continue;
  games[a] = (games[a] || 0) + 1; games[b] = (games[b] || 0) + 1;
  const w = [a, b][g.over.winner];
  wins[w] = (wins[w] || 0) + 1;
}
for (const k of keys) console.log(k, 'win', ((wins[k] || 0) / games[k] * 100).toFixed(1) + '%');
console.log('avg', (time / total / 60).toFixed(1), 'min, unfinished', draws, '/', total);
