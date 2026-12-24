// 오늘의 작전이 이길 수 있는 조건인지 자동 조종으로 확인: node tools/daily-balance.js 2027-01-01 14
const { fork } = require('child_process');
const F = require('../js/fps-sim.js'), M = require('../js/fps-meta.js');
if (process.send) process.on('message', (day) => {
  const g = M.start(F, M.load(null), { daily: day });
  while (!g.over && g.t < 1500) { F.step(g, 1 / 30, F.bot(g, 0.6)); g.ev.length = 0; }
  process.send(`${day} ${g.over ? (g.over.win ? '승' : '패') : '미결'} ${F.MAPS[g.mapKey].name}/${F.DIFF[g.diffKey].name} [${g.daily.mutators.map((m) => m.name).join(', ')}] 웨이브${g.wave} 사망${g.stats.deaths} ${(g.t / 60).toFixed(1)}분`);
});
else {
  const days = [], d = new Date((process.argv[2] || M.dayKey(new Date())) + 'T00:00:00'), n = Number(process.argv[3] || 14);
  for (let i = 0; i < n; i++) { days.push(M.dayKey(d)); d.setDate(d.getDate() + 1); }
  for (let i = 0; i < Math.min(3, n); i++) { const c = fork(__filename); const next = () => (days.length ? c.send(days.shift()) : c.disconnect()); c.on('message', (m) => { console.log(m); next(); }); next(); }
}
