// 무한 방어에서 인공지능이 몇 번째 물결까지 버티는지: node tools/horde.js [판수] [난이도]
const S = require('../js/sim.js'), D = require('../js/data.js'), keys = Object.keys(D.FACTIONS), maps = Object.keys(D.MAPS), N = Number(process.argv[2] || 9), res = [];
for (let n = 0; n < N; n++) {
  const o = { faction: keys[n % 3], enemy: keys[Math.floor(n / 3) % 3], map: maps[(n + Math.floor(n / maps.length)) % maps.length], seed: n * 53 + 7, autoplay: true, rules: { horde: true }, allyDifficulty: 'hard', difficulty: process.argv[3] || 'normal' }, g = S.createGame(o); let most = 0, slow = 0;
  while (!g.over && g.t < 3000) { const a = process.hrtime.bigint(); S.step(g, 1 / 20); slow = Math.max(slow, Number(process.hrtime.bigint() - a) / 1e6); g.fx.length = 0; most = Math.max(most, g.ents.length); }
  res.push({ who: `${o.faction}/${o.enemy}/${o.map}`, wave: g.waveN, min: +(g.t / 60).toFixed(1), most, slow: +slow.toFixed(1), kills: g.sides[0].stats.kills });
}
console.table(res); const w = res.map((r) => r.wave).sort((a, b) => a - b); console.log('물결 중앙', w[w.length >> 1], '최소', w[0], '최대', w[w.length - 1]);
