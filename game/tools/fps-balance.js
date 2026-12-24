// 자동 조종으로 전장 × 난이도별 승률 확인
//   node tools/fps-balance.js            전장 세 곳을 30판씩
//   node tools/fps-balance.js 10 canyon  용암 협곡만 10판씩
const { fork } = require('child_process');
const F = require('../js/fps-sim.js');
const SKILL = 0.6;
if (process.send) process.on('message', ({ map, d, seed }) => {
  const g = F.createGame({ difficulty: d, seed, map });
  while (!g.over && g.t < 1800) { F.step(g, 1 / 30, F.bot(g, SKILL)); g.ev.length = 0; }
  process.send({ map, d, win: !!(g.over && g.over.win), stuck: !g.over, wave: g.wave, deaths: g.stats.deaths, t: g.t, lv: g.p.level, core: g.core.hp / g.core.max, tasks: g.stats.tasks || 0, evo: g.p.evo ? Object.values(g.p.evo) : [] });
});
else {
  const n = Number(process.argv[2]) || 30, maps = process.argv[3] ? [process.argv[3]] : Object.keys(F.MAPS), jobs = [], out = [];
  for (const map of maps) for (const d of Object.keys(F.DIFF)) for (let seed = 1; seed <= n; seed++) jobs.push({ map, d, seed });
  const avg = (list, f) => list.reduce((a, r) => a + f(r), 0) / Math.max(1, list.length);
  const line = (name, d, rows) => `${name}\t${F.DIFF[d].name}\t승률 ${Math.round(avg(rows, (r) => (r.win ? 100 : 0)))}%\t웨이브 ${avg(rows, (r) => r.wave).toFixed(1)}\tLv${avg(rows, (r) => r.lv).toFixed(0)}\t사망 ${avg(rows, (r) => r.deaths).toFixed(1)}\t코어 ${Math.round(avg(rows, (r) => r.core * 100))}%\t${avg(rows, (r) => r.t / 60).toFixed(1)}분${rows.some((r) => r.stuck) ? '\t미결 ' + rows.filter((r) => r.stuck).length : ''}`;
  function report() {
    for (const map of maps) for (const d of Object.keys(F.DIFF)) console.log(line(F.MAPS[map].name, d, out.filter((r) => r.map === map && r.d === d)));
    if (maps.length > 1) for (const d of Object.keys(F.DIFF)) console.log(line('전체', d, out.filter((r) => r.d === d)));
  }
  let busy = 0;
  for (let i = 0; i < Math.min(4, jobs.length); i++) { const c = fork(__filename); busy++; const next = () => { if (jobs.length) c.send(jobs.shift()); else { c.disconnect(); if (!--busy) report(); } }; c.on('message', (r) => { out.push(r); next(); }); next(); }
}
