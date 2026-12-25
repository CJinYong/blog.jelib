// 병과끼리의 상성: 같은 광석어치를 빈 전선에서 맞붙여, 남은 값의 몫(−100 ~ +100)을 본다. node tools/duel.js [광석] | match
const S = require('../js/sim.js'), D = require('../js/data.js'), ORE = 1100;
const ALL = Object.entries(D.FACTIONS).flatMap(([key, f]) => f.units.map((u) => ({ key, u })));
// a 와 b 를 한 번 붙인다. 자리(왼쪽·오른쪽)를 바꿔 두 번 재고 평균을 낸다
function fight(a, b, ore = ORE) {
  const once = (l, r) => {
    const g = S.createGame({ faction: l.key, enemy: r.key, seed: 11, styles: ['balanced', 'balanced'] }), pay = [0, 0]; g.waveT = g.bossT = 1e9; g.cardN = 9; g.sides.forEach((s) => { s.isAI = false; s.hero.x = s.team ? 3150 : 50; s.hero.hp = s.hero.maxHp = 1e9; });
    for (const f of g.ents) if (f.kind === 'tower' || f.kind === 'core') f.dmg = 0;
    [l, r].forEach((q, t) => { const n = Math.max(1, Math.round(ore / q.u.cost)) * (q.u.count || 1), rows = Math.min(n, 6); for (let i = 0; i < n; i++) { const e = S.spawnUnit(g, t, q.u, 1600 + (t ? 1 : -1) * (230 + Math.floor(i / rows) * 30), 380 + (i % rows - (rows - 1) / 2) * 34); pay[t] += e.maxHp + e.maxSh; } });
    const left = (t) => g.ents.filter((e) => e.team === t && e.kind === 'unit' && e.hp > 0).reduce((s, e) => s + e.hp + e.sh, 0) / pay[t]; for (let i = 0; i < 30 * 60 && left(0) > 0 && left(1) > 0; i++) { S.step(g, 1 / 30); g.fx.length = 0; } return left(0) - left(1);
  };
  return Math.round((once(a, b) - once(b, a)) * 50);
}
// 병과마다, 세 종족에서 가장 잘 맞서는 병과 (js/data.js 의 MATCH)
function match() { const out = {}; for (const foe of ALL) { out[foe.u.id] = {}; for (const key in D.FACTIONS) out[foe.u.id][key] = ALL.filter((q) => q.key === key).map((q) => [q.u.id, q === foe ? 0 : [700, 1100, 1800].reduce((a, o) => a + fight(q, foe, o), 0) / 3]).sort((a, b) => b[1] - a[1]); } return out; }
module.exports = { ALL, fight, match };
if (require.main === module && process.argv[2] === 'match') { const m = match(); for (const id in m) console.log(`    ${id}: { ${Object.entries(m[id]).map(([k, l]) => `${k}: '${l[0][0]}'`).join(', ')} }, // ${Object.values(m[id]).map((l) => l.map((q) => Math.round(q[1])).join('/')).join(' · ')}`); }
else if (require.main === module) {
  const ore = Number(process.argv[2]) || ORE; console.log('줄의 병과가 칸의 병과를 이길수록 +'); console.log(''.padEnd(11) + ALL.map((q) => q.u.id.slice(0, 7).padStart(8)).join(''));
  for (const a of ALL) console.log(a.u.id.padEnd(11) + ALL.map((b) => String(a === b ? '·' : fight(a, b, ore)).padStart(8)).join(''));
}
