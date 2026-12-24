// 무기와 진화의 실제 화력 비교: 같은 무리를 한 무기로만 상대해 초당 깎은 체력을 잰다
//   node tools/fps-weapons.js [판 수]          무기와 진화
//   node tools/fps-weapons.js [판 수] arc      그 무기로 카드 한 장(결합은 재료까지)의 효과
const F = require('../js/fps-sim.js');
const n = Number(process.argv[2]) || 12;
const PACK = { 무리: ['crawler', 'crawler', 'spitter', 'crawler', 'bomber', 'crawler', 'spitter', 'crawler', 'charger', 'wisp'], 덩치: ['ram'], 보스: ['boss'] };
function dps(weapon, evo, pack, seed, cards) {
  const g = F.createGame({ seed }), i = F.WEAPONS.findIndex((w) => w.id === weapon); g.waveT = 1e9; g.wave = 8; g.core.cool = 1e9; g.p.level = 14;
  if (evo) F.learn(g, F.card(evo)); for (const id of cards || []) F.learn(g, F.card(id)); g.p.weapon = i;
  let dealt = 0, k = 0; const hp = new Map();
  for (let t = 0; t < 40; t += 1 / 30) {
    g.p.hp = g.p.max; g.p.dead = 0; g.core.hp = g.core.max; g.choice = null; g.pendingLevels = 0; g.p.level = 14; g.p.xp = 0; g.p.ult = 0; g.p.nadeCd = 9; g.wave = 8;
    while (g.enemies.length < (pack.length > 1 ? 12 : pack[0] === 'boss' ? 1 : 3)) { const type = pack[k++ % pack.length], e = F.spawnEnemy(g, type, (k * 37 % 19) - 9, g.p.z - 24 - (k % 5) * 2); if (type === 'boss') e.sum = 1e9; hp.set(e, e.hp); }
    const { cool, reloadT } = g.p, inp = F.bot(g, 0.6); if (g.p.weapon !== i) Object.assign(g.p, { weapon: i, cool, reloadT }); // 자동 조종이 바꾼 무기를 되돌린다
    g.shots = g.shots.filter((s) => s.kind !== 'nade'); if (weapon === 'anchor' && g.wells.length > 1) inp.fire = false;
    F.step(g, 1 / 30, inp); g.ev.length = 0;
    for (const [e, was] of hp) { const now = Math.max(0, e.hp); if (now < was) dealt += was - now; if (now <= 0) hp.delete(e); else hp.set(e, now); }
  }
  return dealt / 40;
}
const mean = (...a) => { let s = 0; for (let i = 1; i <= n; i++) s += dps(a[0], a[1], a[2], i, a[3]); return s / n; };
if (process.argv[3]) {
  const base = Object.values(PACK).map((p) => mean(process.argv[3], null, p, ['dmg', 'dmg', 'dmg']));
  for (const k of F.PERKS) {
    const need = (k.any ? k.need.slice(0, 1) : k.need || []).flatMap(([id, c]) => Array(c).fill(id)), row = (cards) => Object.entries(PACK).map(([name, p], i) => `${name} ${Math.round(mean(process.argv[3], null, p, ['dmg', 'dmg', 'dmg', ...cards]) / base[i] * 100)}%`).join('  ');
    console.log(k.name.padEnd(8), row([...need, k.id]), need.length ? `   재료만: ${row(need)}` : '');
  }
} else for (const w of F.WEAPONS) {
  const base = {};
  for (const id of [null, ...F.EVOS.filter((e) => e.weapon === w.id).map((e) => e.id)]) {
    const row = Object.entries(PACK).map(([name, pack]) => { let s = 0; for (let i = 1; i <= n; i++) s += dps(w.id, id, pack, i); s /= n; if (!id) base[name] = s; return `${name} ${Math.round(s)}${id ? ` (${Math.round(s / base[name] * 100)}%)` : ''}`; });
    console.log((id ? '  → ' + F.card(id).name : w.name).padEnd(14), row.join('\t'));
  }
}
