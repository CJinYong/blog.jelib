// AI끼리 대전시켜 종족·전술 카드 승률과 경기 시간을 확인: node tools/balance.js [판수] [전장] [동시에 돌릴 수]
// 코어 수만큼 나눠서 동시에 돌린다.
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const S = require('../js/sim.js'), { CARDS, STYLES, FACTIONS } = require('../js/data.js');
const keys = ['iron', 'spore', 'crystal'];
if (!isMainThread) {
  for (const j of workerData.jobs) {
    const g = S.createGame({ faction: j.a, enemy: j.b, autoplay: true, seed: j.seed, map: workerData.map, styles: j.styles, heroes: j.heroes });
    while (!g.over && g.t < 1500) { S.step(g, 1 / 20); g.fx.length = 0; }
    parentPort.postMessage({ a: j.a, b: j.b, t: g.t, win: g.over ? g.over.winner : -1, cards: g.sides.map((s) => s.cards), style: g.sides.map((s) => s.style), hero: g.sides.map((s) => s.f.hero.id), bosses: g.sides.map((s) => s.stats.bosses) });
  }
} else {
  const N = Number(process.argv[2] || 10), map = process.argv[3], jobs = [], res = [];
  // 씨앗은 판마다 다르게, 성향은 모든 조합이 고르게 나오도록 돌아가며 정한다 (같은 조합만 되풀이되면 종족과 성향의 영향이 섞인다)
  const st = Object.keys(STYLES);
  for (let n = 0; n < N; n++) for (const a of keys) for (const b of keys) { const k = jobs.length; jobs.push({ a, b, seed: k * 97 + 13, styles: [st[k % 5], st[(Math.floor(k / 5) + k) % 5]], heroes: [FACTIONS[a].heroes[n % 3].id, FACTIONS[b].heroes[Math.floor(n / 3) % 3].id] }); } // 아홉 판마다 지휘관 조합이 모두 한 번씩
  const cores = Math.min(Number(process.argv[4]) || 4, require('os').cpus().length);
  Promise.all(Array.from({ length: cores }, (_, i) => new Promise((done, fail) => {
    const w = new Worker(__filename, { workerData: { jobs: jobs.filter((_, k) => k % cores === i), map } });
    w.on('message', (m) => res.push(m)); w.on('error', fail); w.on('exit', done);
  }))).then(() => {
    const win = {}, all = {}, pair = {}, cw = {}, cn = {}, sw = {}, sn = {}, hw = {}, hn = {}; let left = 0;
    for (const r of res) {
      if (r.win >= 0) r.cards.forEach((list, t) => list.forEach((c) => { cn[c] = (cn[c] || 0) + 1; if (r.win === t) cw[c] = (cw[c] || 0) + 1; }));
      if (r.win === 0) left++;
      if (r.win >= 0) r.hero.forEach((k, t) => { hn[k] = (hn[k] || 0) + 1; if (r.win === t) hw[k] = (hw[k] || 0) + 1; });
      if (r.win >= 0 && r.style[0] !== r.style[1]) r.style.forEach((k, t) => { sn[k] = (sn[k] || 0) + 1; if (r.win === t) sw[k] = (sw[k] || 0) + 1; });
      if (r.win < 0 || r.a === r.b) continue;
      const w = [r.a, r.b][r.win], k = [r.a, r.b].sort().join('-'); all[r.a] = (all[r.a] || 0) + 1; all[r.b] = (all[r.b] || 0) + 1; win[w] = (win[w] || 0) + 1;
      pair[k] = pair[k] || {}; pair[k][w] = (pair[k][w] || 0) + 1;
    }
    for (const k of keys) { const w = (win[k] || 0) / all[k]; console.log(k, 'win', (w * 100).toFixed(1) + '% ± ' + (Math.sqrt(w * (1 - w) / all[k]) * 196).toFixed(0), `(${all[k]}판)`); } // ± 는 95% 범위
    console.log('상성', JSON.stringify(pair));
    const ts = res.map((r) => r.t).sort((x, y) => x - y), at = (q) => (ts[Math.floor(q * (ts.length - 1))] / 60).toFixed(1);
    console.log('시간(분) 최소', at(0), '10%', at(0.1), '중앙', at(0.5), '90%', at(0.9), '· 미결', res.filter((r) => r.win < 0).length, '/', res.length, '· 왼쪽 승', left);
    console.log('지휘관', Object.keys(hn).map((k) => `${k} ${Math.round((hw[k] || 0) / hn[k] * 100)}%(${hn[k]})`).join(', '));
    console.log('성향', Object.keys(sn).map((k) => `${k} ${Math.round((sw[k] || 0) / sn[k] * 100)}%(${sn[k]})`).join(', '));
    console.log('카드', CARDS.filter((c) => cn[c.id]).map((c) => [c.id, Math.round((cw[c.id] || 0) / cn[c.id] * 100), cn[c.id]]).sort((x, y) => y[1] - x[1]).map((x) => `${x[0]} ${x[1]}%(${x[2]})`).join(', '));
  });
}
