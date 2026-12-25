// 강화 카드: 등급, 결합, 무기 진화
const test = require('node:test');
const assert = require('node:assert');
const F = require('../js/fps-sim.js'), C = require('../js/fps-cards.js');
const quiet = () => { const g = F.createGame({ seed: 7 }); g.waveT = 1e9; g.core.cool = 1e9; g.allies = []; return g; };
const run = (g, sec, input) => { for (let i = 0; i < sec * 60; i++) F.step(g, 1 / 60, input); };
const face = (g, e, k) => { const p = g.p; p.yaw = Math.atan2(-(e.x - p.x), -(e.z - p.z)); p.pitch = Math.atan2(e.y + e.h * (k || 0.48) - 1.7, Math.hypot(e.x - p.x, e.z - p.z)); };
const tank = (g, x, z, type) => { const e = F.spawnEnemy(g, type || 'ram', x, z); e.hp = e.max = 1e5; e.spd = 0; e.cool = 1e9; e.elite = null; return e; };
const shoot = (g, e) => { g.p.cool = 0; g.p.reloadT = 0; g.p.ammo[g.p.weapon] = 9; face(g, e); return F.fire(g); };
const lost = (e) => 1e5 - e.hp;
// 카드를 뽑아 고르는 대신 바로 배운다
const learn = (g, id, n) => { for (let i = 0; i < (n || 1); i++) F.learn(g, F.card(id)); };
const evolve = (g, id) => { const c = F.card(id), i = F.WEAPONS.findIndex((w) => w.id === c.weapon); g.p.level = 20; learn(g, id); F.switchWeapon(g, i); g.p.weapon = i; return i; };

test('카드마다 등급·짧은 이름·설명이 있고, 결합과 진화의 조건은 실제 카드로 채울 수 있다', () => {
  assert.ok(C.PERKS.length >= 20); assert.equal(C.EVOS.length, F.WEAPONS.length * 2);
  const ids = new Set([...C.PERKS, ...C.EVOS].map((k) => k.id)); assert.equal(ids.size, C.PERKS.length + C.EVOS.length);
  for (const k of [...C.PERKS, ...C.EVOS]) {
    assert.ok(C.TIERS[k.tier], k.id); assert.ok(k.name && k.desc && k.desc.length <= 40, k.id); assert.ok(k.tier !== 'evo' || k.tag.length <= 3, k.id);
    for (const [id, n] of k.need || []) { const n0 = C.PERKS.find((p) => p.id === id); assert.ok(n0 && n <= n0.max && !n0.need, `${k.id} <- ${id}`); }
  }
  for (const w of F.WEAPONS) assert.equal(C.EVOS.filter((e) => e.weapon === w.id).length, 2, w.id);
  assert.ok(C.PERKS.filter((k) => k.tier === 'combo').every((k) => k.need.length));
});

test('결합 카드는 재료를 배운 뒤에만 나온다', () => {
  const seen = (setup) => { const g = quiet(); setup(g); const s = new Set(); for (let i = 0; i < 300; i++) for (const k of F.deal(g)) s.add(k.id); return s; };
  const none = seen(() => {}); for (const k of C.PERKS) assert.equal(none.has(k.id), k.tier !== 'combo', k.id);
  assert.ok(!seen((g) => learn(g, 'burn')).has('shatter')); assert.ok(seen((g) => { learn(g, 'burn'); learn(g, 'frost'); }).has('shatter'));
  assert.ok(seen((g) => learn(g, 'drone')).has('link')); assert.ok(seen((g) => learn(g, 'turret')).has('link')); // 둘 중 하나면 된다
});

test('진화는 무기가 열리고 조건을 채우면 바로 카드에 나오고, 무기마다 하나만 고른다', () => {
  const g = quiet(); learn(g, 'rate', 1); g.pendingLevels = 1; g.choice = null;
  assert.ok(!F.deal(g).some((k) => k.tier === 'evo'));
  learn(g, 'rate', 1); learn(g, 'crit', 2);
  for (let i = 0; i < 20; i++) assert.equal(F.deal(g).filter((k) => k.tier === 'evo').length, 1);
  g.choice = [F.card('rifle_twin'), F.card('dmg'), F.card('hp')]; assert.equal(F.choose(g, 0), true);
  assert.equal(g.p.evo.rifle, 'rifle_twin'); assert.equal(g.stats.evos, 1); assert.match(F.arm(g, 0).name, /쌍열/);
  for (let i = 0; i < 50; i++) assert.ok(!F.deal(g).some((k) => k.weapon === 'rifle')); // 같은 무기의 다른 진화는 닫힌다
  learn(g, 'mag', 2); g.p.level = 1; for (let i = 0; i < 50; i++) assert.ok(!F.deal(g).some((k) => k.weapon === 'shotgun')); // 아직 없는 무기
  g.p.level = 3; assert.ok(F.deal(g).some((k) => k.id === 'shotgun_slug'));
  assert.equal(F.WEAPONS[0].pellets, 1); assert.equal(F.arm(quiet(), 0).pellets, 1); // 원래 무기 표와 다른 판은 그대로다
});

test('소총 진화: 쌍열은 두 발, 도탄은 옆의 적까지 맞힌다', () => {
  let g = quiet(); evolve(g, 'rifle_twin'); g.p.weapon = 0; g.ev.length = 0; shoot(g, tank(g, 0, -10)); assert.equal(g.ev.find((e) => e.type === 'fire').ends.length, 2);
  g = quiet(); evolve(g, 'rifle_bounce'); g.p.weapon = 0; const a = tank(g, 0, -10), b = tank(g, 5, -12), c = tank(g, 9, -12); shoot(g, a);
  assert.ok(lost(a) > 0 && lost(b) > 0 && lost(c) > 0); assert.ok(lost(b) < lost(a));
});

test('산탄총 진화: 화염은 불태우고, 철갑탄은 멀리서도 줄지어 꿰뚫는다', () => {
  let g = quiet(); evolve(g, 'shotgun_flame'); const a = tank(g, 0, -4); shoot(g, a); const hp = a.hp; run(g, 2, {}); assert.ok(hp - a.hp > 30, `${hp - a.hp}`);
  g = quiet(); evolve(g, 'shotgun_slug'); const far = tank(g, 0, -30), back = tank(g, 0, -38); shoot(g, far); assert.ok(lost(far) > 100 && lost(back) > 100);
});

test('레일건 진화: 삼지창은 세 줄기, 폭열은 꿰뚫은 적마다 터진다', () => {
  let g = quiet(); evolve(g, 'rail_fork'); const list = [-1, 0, 1].map((k) => tank(g, k * 16 * 0.12, -12, 'crawler')); shoot(g, list[1]); assert.ok(list.every((e) => lost(e) > 0));
  g = quiet(); evolve(g, 'rail_burst'); const a = tank(g, 0, -12), side = tank(g, 3, -12); shoot(g, a); assert.ok(lost(side) > 0);
});

test('발사기 진화: 분열은 세 발을 쏘고, 중력 탄두는 끌어모은 뒤 터진다', () => {
  let g = quiet(); evolve(g, 'rocket_split'); shoot(g, tank(g, 0, -20)); assert.equal(g.shots.length, 3);
  g = quiet(); evolve(g, 'rocket_pull'); const a = tank(g, 0, -20, 'crawler'), b = tank(g, 5, -20, 'crawler'); shoot(g, a); run(g, 0.9, {});
  assert.equal(g.wells.length, 1); assert.equal(lost(a), 0); run(g, 1.5, {}); assert.ok(lost(a) > 50 && lost(b) > 50); assert.ok(Math.abs(b.x) < 2.5);
});

test('전격포 진화: 폭풍은 더 많이 옮겨 붙으며 굳히고, 창은 한 줄로 꿰뚫는다', () => {
  let g = quiet(); evolve(g, 'arc_storm'); const list = Array.from({ length: 7 }, (_, i) => tank(g, i * 1.7 - 5.1, -12, 'crawler')); shoot(g, list[3]); assert.ok(list.every((e) => lost(e) > 0)); assert.ok(list[3].held > 0);
  g = quiet(); evolve(g, 'arc_lance'); const row = [-10, -25, -40].map((z) => tank(g, 0, z)); shoot(g, row[0]); assert.ok(row.every((e) => lost(e) > 0));
});

test('중력닻 진화: 지평선은 오래 붙잡으며 깎고, 쌍둥이는 둘을 던진다', () => {
  let g = quiet(); evolve(g, 'anchor_horizon'); const e = tank(g, 0, -14, 'crawler'); shoot(g, e); run(g, 2.5, {}); assert.ok(lost(e) > 20); assert.equal(g.wells.length, 1); run(g, 1.5, {}); assert.equal(g.wells.length, 1);
  g = quiet(); evolve(g, 'anchor_twin'); shoot(g, tank(g, 0, -14)); assert.equal(g.shots.length, 2);
});

test('소이·냉각: 맞은 적이 불타고 느려지며, 거대 개체는 덜 느려진다', () => {
  const g = quiet(); learn(g, 'burn', 1); const e = tank(g, 0, -10); shoot(g, e); const hp = e.hp; run(g, 4, {}); assert.ok(hp - e.hp > 10); const end = e.hp; run(g, 2, {}); assert.equal(e.hp, end);
  const walk = (type, cold) => { const q = quiet(); if (cold) learn(q, 'frost', 2); q.p.z = 8; const w = F.spawnEnemy(q, type, 0, -25); w.hp = w.max = 1e6; w.sum = w.stomp = w.cool = 1e9; w.lane = 0; shoot(q, w); const z = w.z; run(q, 1.5, {}); return w.z - z; };
  assert.ok(walk('ram', true) < walk('ram', false) * 0.7); assert.ok(walk('boss', true) > walk('boss', false) * 0.7);
});

test('열충격: 불타면서 언 적을 맞히면 주변까지 터진다', () => {
  const g = quiet(); learn(g, 'burn'); learn(g, 'frost'); learn(g, 'shatter'); const a = tank(g, 0, -10), b = tank(g, 3.5, -10);
  shoot(g, a); assert.equal(lost(b), 0); shoot(g, a); assert.ok(lost(b) > 40); assert.equal(g.stats.shatters, 1);
  const hp = b.hp; shoot(g, a); assert.equal(b.hp, hp); // 잠시 쉬었다가 다시 터진다
});

test('처형·방열: 약해진 적과 재장전 직후에 더 아프다', () => {
  const one = (fn) => { const g = quiet(), e = tank(g, 0, -10); fn(g, e); const hp = e.hp; shoot(g, e); return hp - e.hp; };
  const base = one(() => {}); assert.ok(one((g, e) => { learn(g, 'exec'); e.hp = e.max * 0.2; }) > base * 1.3); assert.ok(Math.abs(one((g) => learn(g, 'exec')) - base) < 0.01);
  const g = quiet(); learn(g, 'vent'); const e = tank(g, 0, -10); g.p.ammo[0] = 3; F.reload(g); run(g, 1.6, {}); face(g, e); const hp = e.hp; g.p.cool = 0; F.fire(g); assert.ok(hp - e.hp > base * 1.2);
  run(g, 5, {}); const hp2 = e.hp; face(g, e); g.p.cool = 0; F.fire(g); assert.ok(Math.abs(hp2 - e.hp - base) < 0.01);
});

test('표적 공유: 내가 맞힌 적은 포탑에게 더 아프고, 포탑이 먼저 노린다', () => {
  const g = quiet(); learn(g, 'turret'); learn(g, 'link'); g.pads[0].lv = 1; const near = tank(g, -10, -6), far = tank(g, 0, -10); shoot(g, far);
  const hp = far.hp; g.pads[0].cool = 0; run(g, 0.1, {}); const marked = hp - far.hp; assert.ok(marked > 0); assert.equal(lost(near), 0);
  far.mark = 0; g.pads[0].cool = 0; run(g, 0.1, {}); assert.ok(lost(near) > 0 && lost(near) < marked);
});

test('잔상 지뢰·역장 폭발·과부하 순환', () => {
  let g = quiet(); learn(g, 'speed'); learn(g, 'mine'); let e = tank(g, 0, 2); g.p.z = 4; run(g, 0.05, { dash: true, mx: 1 }); run(g, 1, {}); assert.ok(lost(e) > 50);
  g = quiet(); learn(g, 'shield', 2); learn(g, 'nova'); e = tank(g, 0, -1, 'crawler'); const z = e.z; F.hurtPlayer(g, 5, 0, 0); assert.equal(lost(e), 0); F.hurtPlayer(g, 500, 0, 0); assert.ok(lost(e) > 80); assert.ok(e.z < z);
  const over = (n) => { const q = quiet(); if (n) learn(q, 'frenzy', n); for (let i = 0; i < 10; i++) F.hitEnemy(q, F.spawnEnemy(q, 'crawler', 0, -30), 1e5); q.choice = null; q.pendingLevels = 0; q.p.nadeCd = 5; const t = q.over_; run(q, 1, {}); return [t, q.p.nadeCd]; };
  const [t0, c0] = over(0), [t1, c1] = over(1); assert.ok(t1 > t0 + 3); assert.ok(c1 < c0 - 0.8);
});

test('조합 힌트는 모자란 재료와, 고르면 열리는 진화를 알려 준다', () => {
  const g = quiet(); let h = F.hints(g, 'rate'); const twin = h.find((x) => x.id === 'rifle_twin'); assert.deepEqual([twin.have, twin.want, twin.opens], [0, 2, false]);
  learn(g, 'rate'); h = F.hints(g, 'rate').find((x) => x.id === 'rifle_twin'); assert.equal(h.opens, true);
  learn(g, 'burn'); h = F.hints(g, 'frost').find((x) => x.id === 'shatter'); assert.equal(h.opens, true);
  h = F.hints(quiet(), 'frost').find((x) => x.id === 'shatter'); assert.equal(h.opens, false); assert.deepEqual(h.missing, ['소이 탄두']);
  h = F.hints(quiet(), 'rate'); assert.equal(h[0].id, 'rifle_twin'); assert.equal(h.find((x) => x.id === 'arc_lance').locked, 12); // 지금 가진 무기의 진화를 먼저 알린다
  learn(g, 'rate'); learn(g, 'rifle_twin'); assert.ok(!F.hints(g, 'crit').some((x) => x.id === 'rifle_bounce'));
});

test('자동 조종은 진화 카드를 고르고, 새 카드로 끝까지 싸운다', () => {
  const g = quiet(); learn(g, 'rate', 2); g.pendingLevels = 1; g.choice = [F.card('hp'), F.card('rifle_twin'), F.card('dmg')]; F.bot(g, 0.6); assert.equal(g.p.evo.rifle, 'rifle_twin');
  const seen = new Set(); let evos = 0;
  for (let seed = 1; seed <= 12; seed++) { const q = F.createGame({ seed, difficulty: 'easy' }); while (!q.over && q.t < 1200) { F.step(q, 1 / 30, F.bot(q, 0.6)); q.ev.length = 0; } assert.ok(q.over, `seed ${seed}`); evos += Object.keys(q.p.evo).length; for (const id in q.p.perks) seen.add(id); }
  assert.ok(evos >= 12, `진화 ${evos}`); assert.ok(seen.size >= 19, [...seen].join());
});

test('산탄총은 가까울수록 세고, 가벼운 적을 뒤로 밀어낸다', () => {
  const hit = (z, type) => { const g = quiet(); g.p.weapon = 1; g.p.level = 3; const e = tank(g, 0, g.p.z - z, type); const at = e.z; let sum = 0; for (let i = 0; i < 6; i++) { const was = e.hp; e.x = 0; e.z = at; e.px = e.pz = 0; shoot(g, e); sum += was - e.hp; } const from = e.z; run(g, 0.5, {}); return { dmg: sum / 6, back: from - e.z }; };
  const near = hit(4, 'ram'), far = hit(22, 'ram'); assert.ok(near.dmg > far.dmg * 2.2, `${near.dmg} ${far.dmg}`); assert.ok(Math.abs(near.back) < 0.05);
  const crawl = hit(4, 'crawler'); assert.ok(crawl.back > 0.5, String(crawl.back)); assert.ok(hit(18, 'crawler').back < 0.05); assert.ok(Math.abs(hit(5, 'boss').back) < 0.05);
});

test('새 무기는 쓰임새와 함께, 레벨 5와 10은 무기 승급으로 알린다', () => {
  const g = quiet(), said = []; for (let n = 0; n < 12; n++) { g.ev.length = 0; F.gainXp(g, F.xpNeed(g.p.level)); while (g.choice) F.choose(g, 0); said.push(...g.ev.filter((e) => e.type === 'banner').map((e) => [g.p.level, e.text, !!e.arm])); }
  for (const w of F.WEAPONS.slice(1)) { assert.ok(w.fit, w.id); assert.ok(said.some(([lv, t, arm]) => arm && lv === w.lv && t.includes(w.name) && t.includes(w.fit)), w.id); }
  assert.ok(said.some(([lv, t]) => lv === 5 && t.includes('Mk.2'))); assert.ok(said.some(([lv, t]) => lv === 10 && t.includes('Mk.3')));
  const wait = (lv) => { const q = quiet(); q.p.level = lv; q.p.ammo[0] = 0; F.reload(q); return q.p.reloadT; }; assert.ok(wait(10) < wait(5) && wait(5) < wait(1));
});

test('넣어 둔 무기는 천천히 저절로 장전되고, 직전 무기로 돌아갈 수 있다', () => {
  const g = quiet(); g.p.level = 9; g.p.ammo[0] = 0; g.p.ammo[2] = 1; F.reload(g); assert.ok(F.switchWeapon(g, 2)); assert.equal(g.p.last, 0); assert.equal(g.p.reloadT, 0);
  run(g, 1, {}); assert.equal(g.p.ammo[0], 0); run(g, 1.5, {}); assert.equal(g.p.ammo[0], F.magSize(g, 0)); assert.equal(g.p.ammo[2], 1); // 들고 있는 무기는 그대로
  assert.ok(F.switchWeapon(g, g.p.last)); assert.equal(g.p.weapon, 0); assert.equal(g.p.last, 2); run(g, 4, {}); assert.equal(g.p.ammo[2], F.magSize(g, 2));
  const fresh = quiet(); assert.ok(!F.switchWeapon(fresh, fresh.p.last)); // 아직 바꾼 적이 없다
});
