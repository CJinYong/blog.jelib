// 자동 조종으로 작전 지도의 작전 열여섯을 확인: 승률, 걸린 시간, 별마다 딴 비율, 진 까닭
//   node tools/fps-ops.js            작전마다 20판
//   node tools/fps-ops.js 40 c2      「끓는 땅」만 40판
//   node tools/fps-ops.js 20 all max 연구소를 끝까지 올린 채로 (half 는 절반)
//   node tools/fps-ops.js 20 all half night 깊은 밤으로
const { fork } = require('child_process');
const F = require('../js/fps-sim.js'), M = require('../js/fps-meta.js'), O = F.ops;
const SKILL = 0.6, LIMIT = 1500;
function play(op, seed, max, night) {
  const s = M.load(null); if (max) for (const u of M.UPGRADES) s.up[u.id] = max === 'half' ? Math.ceil(u.max / 2) : u.max;
  const g = M.start(F, s, { op, seed, night }); while (!g.over && g.t < LIMIT) { F.step(g, 1 / 30, F.bot(g, SKILL)); g.ev.length = 0; }
  return { op, seed, win: !!(g.over && g.over.win), stuck: !g.over, why: g.over && g.over.why, bits: O.earned(g), t: g.t, deaths: g.stats.deaths, kills: g.stats.kills, lv: g.p.level, evo: Object.keys(g.p.evo).length, have: [1, 2].map((i) => O.star(g, i).have) };
}
if (process.send) process.on('message', (j) => process.send(play(j.op, j.seed, j.max, j.night)));
else {
  const n = Number(process.argv[2]) || 20, pick = process.argv[3] && process.argv[3] !== 'all' ? process.argv[3].split(',') : null, max = ['max', 'half'].includes(process.argv[4]) && process.argv[4], night = process.argv.includes('night'), jobs = [], out = [];
  const ops = O.OPS.filter((o) => !pick || pick.some((p) => o.id.startsWith(p))); for (const o of ops) for (let seed = 1; seed <= n; seed++) jobs.push({ op: o.id, seed, max, night });
  const report = () => {
    for (const o of ops) {
      const r = out.filter((x) => x.op === o.id), avg = (f) => r.reduce((a, x) => a + f(x), 0) / r.length, pct = (f) => Math.round(avg((x) => (f(x) ? 100 : 0))) + '%', why = {}; for (const x of r) if (!x.win) why[x.stuck ? '미결' : x.why] = (why[x.stuck ? '미결' : x.why] || 0) + 1;
      const med = (k) => { const v = r.map((x) => x.have[k]).sort((a, b) => a - b); return `${v[Math.floor(v.length * 0.1)]}/${v[Math.floor(v.length / 2)]}/${v[Math.floor(v.length * 0.9)]}`; };
      console.log(`${o.id} ${o.name}\t승률 ${pct((x) => x.win)}\t${(avg((x) => x.t) / 60).toFixed(1)}분\t별2 ${pct((x) => x.bits & 2)} [${o.stars[1].text}: ${med(0)}]\t별3 ${pct((x) => x.bits & 4)} [${o.stars[2].text}: ${med(1)}]\t셋 모두 ${pct((x) => (x.bits & 7) === 7)}\t사망 ${avg((x) => x.deaths).toFixed(1)}\t처치 ${avg((x) => x.kills).toFixed(0)}\tLv${avg((x) => x.lv).toFixed(0)}\t진화 ${avg((x) => x.evo).toFixed(1)}\t${Object.entries(why).map(([k, v]) => k + ' ' + v).join(', ')}`);
    }
  };
  let busy = 0;
  for (let i = 0; i < Math.min(4, jobs.length); i++) { const c = fork(__filename); busy++; const next = () => { if (jobs.length) c.send(jobs.shift()); else { c.disconnect(); if (!--busy) report(); } }; c.on('message', (r) => { out.push(r); next(); }); next(); }
}
