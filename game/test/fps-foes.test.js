// 새 거대 개체 「등불 나방」의 규칙
const test = require('node:test');
const assert = require('node:assert');
const F = require('../js/fps-sim.js');
const FOES = require('../js/fps-foes.js');
const DT = 1 / 60;

// 나방만 있는 도심. 나는 다치기만 하고 죽지 않는다
function arena(opt) {
  const g = F.createGame(Object.assign({ map: 'city', seed: 5 }, opt)); g.wave = 4; g.waveT = 1e9; g.core.cool = 1e9; g.task = null; g.nextTask = 1e9; g.p.z = -14; g.p.x = 0;
  const e = F.spawnEnemy(g, 'boss', 0, -60); e.sum = 1e9; return { g, e };
}
const run = (g, sec, each) => { for (let i = 0; i < Math.round(sec / DT); i++) { g.wave = 4; g.waveT = 1e9; F.step(g, DT, {}); if (each && each() === false) return true; g.ev.length = 0; if (g.choice) F.choose(g, 0); } return false; };
const until = (g, sec, ok) => run(g, sec, () => !ok());

test('등불 나방은 도심에만, 첫 거대 개체와 마지막 거대 개체로 나온다', () => {
  assert.deepEqual([4, 8, 12, 16].map((n) => FOES.bossOf('city', n, 4)), ['moth', 'colossus', null, 'moth']);
  for (const m of ['field', 'canyon']) assert.deepEqual([4, 8, 12, 16].map((n) => FOES.bossOf(m, n, 4)), [null, 'colossus', null, 'colossus']);
  const { e } = arena(); assert.equal(e.variant, 'moth');
});

test('등불에 옮겨 앉으며 싸운다: 앉은 자리는 늘 등불이고 한곳에 머물지 않는다', () => {
  const { g, e } = arena(), at = new Set(), list = FOES.perches(g.map);
  run(g, 60, () => { g.p.hp = g.p.max; if (e.mode === 'sit' && e.modeD === 0.55) { assert.ok(list.some((q) => Math.hypot(q.x - e.x, q.z - e.z) < 0.1 && Math.abs(q.y - e.y) < 0.1)); at.add(e.x + ',' + e.z); } });
  assert.ok(at.size >= 3, '앉은 자리 ' + at.size);
});

test('날개를 접으면 거의 안 다치고, 등불을 마실 때 가슴의 심장이 약점이다', () => {
  const { g, e } = arena(); assert.ok(until(g, 20, () => e.mode === 'sit')); let hp = e.hp; F.hitEnemy(g, e, 100, false, false, null, 'gun'); const shut = hp - e.hp;
  assert.ok(until(g, 30, () => e.mode === 'drink')); hp = e.hp; F.hitEnemy(g, e, 100, false, false, null, 'gun'); const open = hp - e.hp;
  assert.ok(shut <= open * 0.25, `접음 ${shut} 폄 ${open}`); assert.ok(e.modeT > 3, '노릴 시간이 충분하다');
  const w = F.weak(e); assert.ok(w.y < e.y + e.h * 0.7 && w.r >= 0.8); const o = { x: w.x, y: w.y, z: w.z + 12 }, hit = F.trace(g, o, { x: 0, y: 0, z: -1 }, 60)[0];
  assert.ok(hit && hit.e === e && hit.head, '심장을 쏘면 약점 판정이 난다');
});

test('심장을 충분히 맞히면 땅에 떨어져 더 크게 다치고, 다시 날아오른다', () => {
  const { g, e } = arena(); until(g, 40, () => e.mode === 'drink'); let n = 0; while (e.mode === 'drink' && n++ < 200) F.hitEnemy(g, e, e.max * 0.01, true, false, null, 'gun');
  assert.equal(e.mode, 'down'); assert.equal(g.stats.falls, 1); assert.ok(e.hp > e.max * 0.85, '떨어뜨리는 데 체력을 다 깎을 필요는 없다');
  run(g, 1.2); assert.equal(e.y, 0); const hp = e.hp; F.hitEnemy(g, e, 10, false, false, null, 'gun'); assert.ok(hp - e.hp > 10);
  assert.ok(until(g, 6, () => e.mode === 'fly'));
});

test('모든 공격은 1초 넘게 예고하고, 체력이 줄면 덮치기와 정전이 더해진다', () => {
  const { g, e } = arena(), seen = [new Set(), new Set(), new Set()], had = new Set(); let hurt = 0;
  for (const [ph, hp] of [[0, 1], [1, 0.6], [2, 0.25]]) run(g, 45, () => {
    e.hp = e.max * hp; g.p.hp = g.p.max; g.p.dead = 0;
    for (const h of g.hazards) if (h.kind && h.kind !== 'fire' && !h.live && !had.has(h)) { had.add(h); assert.ok(h.max >= 1.2, h.kind + ' 예고 ' + h.max); if (e.phase === ph) seen[ph].add(h.kind); }
    for (const v of g.ev) if (v.type === 'hurt') hurt++;
  });
  assert.deepEqual([...seen[0]].sort(), ['ember', 'net']); assert.ok(seen[1].has('swoop')); assert.ok(seen[2].has('dark')); assert.ok(e.enraged); assert.ok(hurt > 0, '가만히 서 있으면 맞는다');
});

test('예고를 보고 0.5초 뒤에 움직여도 모두 피할 수 있다', () => {
  for (const hp of [1, 0.6, 0.25]) {
    const { g, e } = arena(); let hit = [];
    for (let i = 0; i < 45 / DT; i++) {
      g.wave = 4; g.waveT = 1e9; e.hp = e.max * hp; g.p.yaw = 0; let v = null; for (const h of g.hazards) if (h.kind && !v && (h.kind === 'fire' || h.live || h.max - h.t > 0.5)) v = F.escape(g, h);
      const l = v ? Math.hypot(v.x, v.z) || 1 : 1; F.step(g, DT, v ? { mx: v.x / l, mz: -v.z / l } : { mx: -g.p.x * 0.1, mz: (g.p.z + 14) * 0.1 }); for (const q of g.ev) if (q.type === 'hurt') hit.push(q.why); g.ev.length = 0; g.p.hp = g.p.max;
    }
    assert.ok(hit.filter((w) => w === 'dark' || w === 'swoop' || w === 'net').length === 0, '맞은 까닭 ' + hit.join());
  }
});

test('정전에는 켜진 등불 곁이 안전하고, 멀리 있으면 다친다', () => {
  for (const near of [true, false]) {
    const { g, e } = arena(); let h = null; until(g, 200, () => { e.hp = e.max * 0.2; g.p.hp = g.p.max; return (h = g.hazards.find((x) => x.kind === 'dark')); });
    assert.ok(Math.hypot(h.x - g.p.x, h.z - g.p.z) < 24, '뛰어서 닿을 거리'); g.hazards = [h]; g.p.x = Math.max(-15, Math.min(15, h.x + 2)); g.p.z = h.z + (near ? 2 : 12); const before = g.stats.darkHits; let why = null; run(g, h.t + 0.05, () => { for (const v of g.ev) if (v.type === 'hurt') why = v.why; });
    assert.equal(g.stats.darkHits - before, near ? 0 : 1); assert.equal(why, near ? null : 'dark');
  }
});

test('쓰러지면 예고하던 공격은 사라지고 남은 불길만 꺼질 때까지 탄다', () => {
  const { g, e } = arena(); until(g, 60, () => { g.p.hp = g.p.max; return g.hazards.some((h) => h.kind === 'net') || g.hazards.some((h) => h.kind === 'ember'); }); g.hazards.push({ kind: 'fire', id: e.id, x: 9, z: 9, r: 2, t: 3, max: 3, dmg: 5, tick: 1 });
  F.hitEnemy(g, e, 1e9, false, false, null, 'gun'); assert.ok(e.hp <= 0); assert.deepEqual([...new Set(g.hazards.map((h) => h.kind))], ['fire']);
});

test('쓰러뜨리지 않고 버틸 수 없다: 코어를 계속 공격한다', () => {
  const { g } = arena(); const hp = g.core.hp; run(g, 90, () => { g.p.hp = g.p.max; }); assert.ok(g.core.hp < hp);
});

test('쓰러진 까닭을 온전한 한 문장으로 남긴다', () => {
  const { g } = arena(); g.p.shield = 0; F.hurtPlayer(g, 1e6, 0, 0, 'net'); assert.equal(g.p.why, 'net'); assert.ok(F.WHY.net.length > 10);
  for (const [k, v] of Object.entries(F.WHY)) { assert.ok(/[가-힣]/.test(v) && v.length <= 44, k); assert.ok(!/\$\{/.test(v)); }
});

test('같은 seed 의 나방은 걸음마다 똑같다', () => {
  const play = () => { const { g, e } = arena(); const log = []; run(g, 50, () => { g.p.hp = g.p.max; log.push(e.x.toFixed(4), e.z.toFixed(4), g.hazards.length); }); return log.join(); };
  assert.equal(play(), play());
});

test('피해를 주는 것마다 쓰러진 까닭이 적혀 있다: 재투입을 기다리는 동안 빈 줄이 나오지 않는다', () => {
  const fs = require('node:fs'), path = require('node:path'), dir = path.join(__dirname, '../js'), seen = new Set();
  for (const f of fs.readdirSync(dir).filter((n) => /^fps-(sim|foes|harbor|gear|ops|harbor-ops)\.js$/.test(n))) { const s = fs.readFileSync(path.join(dir, f), 'utf8'); for (const m of s.matchAll(/why: '(\w+)'|hurtPlayer\([^;]*?, '(\w+)'\)/g)) seen.add(m[1] || m[2]); }
  assert.ok(seen.size > 14, [...seen].join()); for (const k of [...seen, ...Object.keys(F.ENEMIES).filter((t) => t !== 'spike')]) { assert.ok(F.WHY[k], k); assert.notEqual(F.byName(k), '알 수 없음', k); }
});
