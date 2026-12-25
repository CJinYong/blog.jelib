const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), I = require('../js/fps-icons.js'), F = require('../js/fps-sim.js'), C = require('../js/fps-cards.js'), G = require('../js/fps-goals.js'), M = require('../js/fps-meta.js');

test('그림 기호: 모든 무기와 강화 카드, 화면이 부르는 단추에 기호가 있다', () => {
  for (const w of F.WEAPONS) assert.ok(I.GUNS[w.id], w.id); for (const k of C.PERKS) assert.ok(I.ICONS[k.id], k.id); for (const d of F.DEPOT) assert.ok(d.id === 'mod' || I.has({ tower: 'turret', gear: 'depot' }[d.id] || d.id), d.id); for (const s of F.SHOP) assert.ok(I.has(s.id), s.id); for (const e of C.EVOS) assert.ok(I.GUNS[e.weapon], e.id);
  for (const a of G.ACHIEVEMENTS) assert.ok(I.has(I.AWARD[a.id]), a.id); for (const u of M.UPGRADES) assert.ok(I.has(I.LAB[u.id]), u.id); for (const m of M.MUTATORS) assert.ok(I.has(I.DAY[m.id]), m.id); for (const id of Object.values(I.MENU)) assert.ok(I.has(id), id);
  const hud = fs.readFileSync(path.join(__dirname, '../js/fps-hud.js'), 'utf8'), used = [...(/for \(const \[id, name\] of (\[\[.*?\]\])\)/.exec(hud)[1]).matchAll(/'(\w+)'\]/g)].map((m) => m[1]); assert.equal(used.length, 6); for (const id of used) assert.ok(I.has(id), id);
});

test('그림 기호: 틀 밖으로 나가지 않고 셀 수 없는 값이 없다', () => {
  for (const [box, W, H] of [[I.GUNS, 48, 20], [I.ICONS, 24, 24]]) for (const [id, d] of Object.entries(box)) {
    assert.ok(!/NaN|undefined|null/.test(d), id); let x = 0, y = 0, sx = 0, sy = 0;
    const need = { M: 2, L: 2, h: 1, H: 1, v: 1, V: 1, a: 7, A: 7, q: 4, c: 6, C: 6, l: 2, s: 4, z: 0 }; // 끝점만 본다
    for (const [, c, rest] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
      const v = []; let s = rest; const n = need[c]; assert.ok(n != null, `${id} ${c}`); while (/[\d.]/.test(s)) { const flag = /[aA]/.test(c) && (v.length % 7 === 3 || v.length % 7 === 4), m = (flag ? /^[\s,]*([01])/ : /^[\s,]*(-?\d*\.?\d+)/).exec(s); assert.ok(m, `${id} ${c}${rest}`); v.push(Number(m[1])); s = s.slice(m[0].length); }
      assert.equal(n ? v.length % n : v.length, 0, `${id} ${c}${rest}`);
      for (let i = 0; i < Math.max(1, v.length); i += n || 1) { const p = v.slice(i, i + n), e = p.slice(-2); if (c === 'z') { x = sx; y = sy; } else if (c === 'h') x += p[0]; else if (c === 'H') x = p[0]; else if (c === 'v') y += p[0]; else if (c === 'V') y = p[0]; else if (c === c.toUpperCase()) [x, y] = e; else { x += e[0]; y += e[1]; } if (c === 'M' && !i) { sx = x; sy = y; } assert.ok(x >= -0.6 && x <= W + 0.6 && y >= -0.6 && y <= H + 0.6, `${id} ${x.toFixed(1)},${y.toFixed(1)}`); }
    }
  }
});
