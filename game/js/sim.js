/* 성운 전선 — 시뮬레이션 (화면과 무관, Node에서도 실행) */
(function rules(root) {
  'use strict';
  const { FACTIONS, RANKS, MIX, MATCH, DIFFICULTY, KINDS, GEAR, CARDS, MAPS, STYLES, HEROES, GUARDIANS, HORDE, AWAKEN } = typeof module !== 'undefined' ? require('./data.js') : root.NF_DATA, { ko } = typeof module !== 'undefined' ? require('./lane-lang.js') : root.NF_LANG;

  const W = 3200, H = 640, LANE_Y = 380;
  const BASE_X = [170, W - 170];
  const CARD_T = [45, 165, 300, 450]; // 전술 카드를 고르는 때(초)
  const ARMOR_T = 300, COLLAPSE_T = 720, END_T = 1080, WELL_INCOME = 1.2, WARM = 150, SHOP_R = 190; // 초반 보호 장갑이 사라지는 때, 전장 붕괴가 시작되는 때

  const len = (x, y) => Math.sqrt(x * x + y * y); // Math.hypot 은 느리고 브라우저마다 끝자리가 달라, 다른 기기에서 다시 보기와 도전장이 어긋날 수 있다
  const even = (v) => Math.round(v * 1e6) / 1e6; // sin·cos·pow 도 브라우저마다 끝자리가 달라 반올림해 쓴다
  const dist = (a, b) => len(a.x - b.x, a.y - b.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dirOf = (team) => (team === 0 ? 1 : -1);

  const doomed = (g) => g.t > COLLAPSE_T && !g.rules.horde; // 무한 방어에는 붕괴도 판정도 없다

  function createGame(opt) {
    const horde = !!(opt.rules && opt.rules.horde);
    const g = {
      forts: [], t: 0, seed: (opt.seed || 1) >>> 0, nextId: 1, ents: [], fx: [], pending: [], zones: [], wards: [], over: null,
      waveT: horde ? HORDE.first : 5, waveN: 0, bossT: (opt.rules && opt.rules.bossT) || 110, rules: opt.rules || {}, difficulty: opt.difficulty || 'normal', sides: [], slots: [], cardN: 0,
      map: MAPS[opt.map] || MAPS.plain, ventT: 50, ventN: 0, stormT: 0, stormN: 0, cannonT: 0, cannonN: 0, track: [], log: [], trackT: 5, line: 0.5, early: 0, calls: 0,
    };
    const map = g.map; g.stormWait = map.storm ? map.storm.first : 1e9; g.cannonT = map.cannon ? map.cannon.first : 1e9; g.wells = map.wells.map((w) => ({ x: w.x, y: w.y, owner: -1, hold: 0 }));
    [opt.faction, opt.enemy].forEach((key, team) => {
      const isAI = team === 1 || !!opt.autoplay;
      const pick = HEROES[opt.heroes && opt.heroes[team]], f = pick && pick.faction === key ? Object.assign({}, FACTIONS[key], { hero: pick }) : FACTIONS[key];
      const diff = DIFFICULTY[team === 1 ? g.difficulty : (opt.allyDifficulty || 'normal')];
      g.sides.push({
        team, key, f, isAI, diff, gold: 250, eco: 0, atkUp: 0, unitCd: {}, aiT: 0, buffT: 0,
        mix: false, cards: [], gear: [], buys: {}, mods: {}, offer: null, rerolls: 1, path: 0, pathN: team,
        stats: { kills: 0, deaths: 0, lastHits: 0, towers: 0, bosses: 0, slain: 0, shots: 0, units: 0, dmg: { hero: 0, unit: 0, fort: 0 }, by: {} },
        style: opt.styles && STYLES[opt.styles[team]] ? opt.styles[team] : null, want: null, push: false,
      });
      const s = g.sides[team], b = s.boost = (opt.boost && opt.boost[team]) || {}; // 연구로 얻은 힘: 카드 효과와 같은 이름을 쓴다
      s.gold += b.gold || 0; s.rerolls += b.rerolls || 0; for (const k of ['income', 'cdr']) if (b[k]) s.mods[k] = b[k];
      const x = BASE_X[team], d = dirOf(team);
      addBuilding(g, team, 'core', { x, y: LANE_Y, hp: 4200, dmg: 60, range: 230, atk: 0.8, r: 56, tier: 3 }).gate = horde && team === 1; // 무한 방어의 적 본진은 부술 수 없는 관문이다
      if (!horde || !team) for (const [i, hp, dmg, r] of [[0, 2500, 85, 30], [1, 2000, 72, 28]]) addBuilding(g, team, 'tower', { x: x + d * map.towers[i], y: LANE_Y, hp, dmg, range: 235, atk: 1.0, r, tier: 2 - i });
      map.slotX.forEach((off, i) => horde && team && off < 420 ? 0 : g.slots.push({
        team: horde ? 0 : team, x: x + d * off, y: LANE_Y + (i % 2 ? 1 : -1) * map.slotY, id: g.slots.length, ent: null,
      }));
      spawnHero(g, team);
    });
    const ids = Object.keys(STYLES); for (const s of g.sides) if (!s.style) s.style = ids[Math.floor(rand(g) * ids.length)];
    return g;
  }

  function rand(g) {
    g.seed = (g.seed + 0x6D2B79F5) >>> 0;
    let t = g.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // 개체는 모두 같은 칸을 같은 차례로 갖는다. 모양이 하나뿐이면 칸을 읽는 일이 훨씬 빠르다(재 보니 전투 계산의 3분의 1이 여기에 들었다)
  const u = undefined, blank = () => ({ x: 0, y: 0, hp: 0, sh: 0, dmg: 0, range: 0, atk: 0, spd: 0, r: 0, id: 0, maxHp: 0, maxSh: 0, cool: 0, slowT: 0, slow: 0, stunT: 0, markT: 0, hitT: 0, face: 0, grade: 0, team: u, kind: u, type: u, armor: u, splash: u, vsBuilding: u, vsHeavy: u, bounty: u, ward: u, wardR: u, brood: u, broodT: u, chain: u, revealT: u, cold: u, path: u, slow_: u, lv: u, cost: u, slot: u, tier: u, recallT: u, gate: u, level: u, xp: u, skillCd: u, order: u, hasteT: u, aggroT: u, dead: u, hid: u, cleave: u, tough: u, drain: u, hideT: u, guardT: u, modeT: u, retreat: u, dotT: u, dot: u, dotTeam: u, dotKind: u, ramp: u, rampId: u, castT: u, foe: u, mode: u, mom: u, guard: u, ambush: u, life: u, combo: u, wake: u, gone: u, lead: u, sap: u, tune: u, boom: u });
  function add(g, o) {
    const e = Object.assign(blank(), o); e.id = g.nextId++;
    e.maxHp = e.hp;
    e.maxSh = e.sh = e.sh || 0;
    e.cool = 0; e.slowT = 0; e.slow = 0; e.stunT = 0; e.hitT = 99; e.face = dirOf(e.team);
    g.ents.push(e);
    return e;
  }

  function addBuilding(g, team, kind, o) {
    const fort = g.sides[team].key === 'iron' ? 1.08 : 1;
    const crystal = g.sides[team].key === 'crystal';
    const hp = Math.round((crystal && kind !== 'turret' ? o.hp * 0.8 : o.hp) * fort * (1 + (g.sides[team].boost.towerHp || 0)) * (kind !== 'turret' && g.rules.fort || 1));
    const sh = o.sh != null ? o.sh : (crystal ? Math.round(o.hp * 0.28) : 0);
    const e = add(g, Object.assign({}, o, { team, kind, hp, sh, armor: 'building', spd: 0 }));
    if (kind !== 'turret') g.forts.push(e);
    return e;
  }

  function spawnUnit(g, team, def, x, y, extra) {
    const s = g.sides[team];
    const e = add(g, Object.assign({
      team, kind: 'unit', type: def.id, x, y, hp: def.hp, sh: def.sh || 0, dmg: def.dmg * (1 + 0.12 * s.atkUp),
      range: def.range, atk: def.atk, spd: def.spd, armor: def.armor, r: def.r, splash: def.splash,
      vsBuilding: def.vsBuilding, vsHeavy: def.vsHeavy, bounty: Math.round(def.cost * 0.22 / (def.count || 1)) + 4, ward: def.ward, wardR: def.wardR, brood: def.brood, broodT: def.brood, chain: def.chain,
    }, extra));
    outfit(e, s.boost); for (const id of s.cards) outfit(e, cardOf(id).mods); for (const q of stepsOf(s)) outfit(e, q.mods);
    const lv = rankOf(s, e.type); if (lv) promote(e, lv, def);
    if (g.map.lake) e.path = s.path || (s.pathN++ % 2 ? 1 : -1); // 갈림길에서 갈 쪽 (-1 북쪽, 1 남쪽)
    return e;
  }

  /* ---- 병과 승급: 0 신참, 1 고참, 2 에이스 ---- */
  const needOf = (s, u, lv) => Math.round(u.rank[lv - 1] * (1 - (s.mods.school || 0))); // lv 단계가 되려면 사야 하는 수
  function rankOf(s, id) { const u = s.f.units.find((q) => q.id === id), n = s.buys[id] || 0; return !u ? 0 : n >= needOf(s, u, 2) ? 2 : n >= needOf(s, u, 1) ? 1 : 0; }
  function promote(e, lv, u) {
    while (e.grade < lv) {
      const q = RANKS[e.grade++]; for (const k of ['hp', 'maxHp', 'sh', 'maxSh']) e[k] *= 1 + q.hp; e.dmg *= 1 + q.dmg; if (e.grade < RANKS.length) continue;
      const a = u.ace; if (a.range) e.range += a.range; if (a.splash) e.splash = (e.splash || 0) + a.splash; if (a.ward) { e.ward = a.ward; e.wardR = a.wardR; } if (a.back) { e.guard = { cut: 0, back: a.back }; e.guardT = 1e9; } if (a.drain) e.drain = a.drain; if (a.slow) e.slow_ = a.slow; if (a.chain) e.chain = a.chain;
    }
  }
  function enlist(g, s, u) { if (!u.rank) return; const was = rankOf(s, u.id); s.buys[u.id] = (s.buys[u.id] || 0) + 1; raise(g, s, u, was); } // 병과를 한 번 샀다
  function raise(g, s, u, was) { // 단계가 오르면 전장에 있는 같은 병과도 함께 오른다
    const lv = rankOf(s, u.id); if (lv === was) return;
    for (const e of g.ents) if (e.team === s.team && e.type === u.id && living(e)) promote(e, lv, u);
    g.fx.push({ type: 'rank', x: s.hero.x, y: s.hero.y, t: 0.5, team: s.team, id: u.id, lv });
  }

  /* ---- 전술 카드 ---- */
  const cardOf = (id) => CARDS.find((c) => c.id === id);
  const times = (e, k, v) => { if (e[k]) e[k] *= 1 + v; };
  // 카드 한 장이 병사·지휘관 한 명의 능력치를 바꾼다
  function outfit(e, m) {
    const unit = e.kind === 'unit', wave = e.type === 'drone' || e.type === 'drone2';
    const hp = unit ? (1 + (m.hp || 0)) * (1 + (wave && m.waveHp || 0)) : 1;
    e.maxHp *= hp; e.hp *= hp;
    if (m.spd) e.spd *= 1 + m.spd;
    if (m.shield) { e.maxSh *= 1 + m.shield; e.sh *= 1 + m.shield; }
    if (unit && e.range > 60) { times(e, 'range', m.range || 0); times(e, 'dmg', m.shot || 0); }
    if (unit) times(e, 'dmg', m.unitDmg || 0); if (e.kind === 'hero') { times(e, 'dmg', m.heroDmg || 0); e.maxHp *= 1 + (m.heroHp || 0); e.hp *= 1 + (m.heroHp || 0); e.atk /= 1 + (m.heroAtk || 0); e.spd *= 1 + (m.heroSpd || 0); if (m.heroSh) { e.maxSh += m.heroSh; if (!e.dead) e.sh += m.heroSh; } }
    if (m.type && e.type === m.type) { times(e, 'dmg', m.typeDmg); times(e, 'splash', m.typeSplash); }
  }
  function outfitTower(e, m) {
    const hp = 1 + (m.towerHp || 0); e.maxHp *= hp; e.hp *= hp;
    times(e, 'range', m.towerRange || 0); times(e, 'dmg', m.towerDmg || 0);
  }
  function towerUp(e) { e.lv++; e.dmg *= 1.45; e.range += 15; e.maxHp *= 1.3; e.hp = e.maxHp; e.maxSh *= 1.3; e.sh = e.maxSh; }

  const TIER_ODDS = [[0.75, 1], [0.3, 0.9], [0, 0.6], [0, 0.25]]; // 차례마다 기본/정예가 나올 확률 경계
  function drawCards(g, s, tier, skip) {
    const pool = CARDS.filter((c) => c.tier === tier && (!c.faction || c.faction === s.key) && !s.cards.includes(c.id) && !skip.includes(c.id)), out = [];
    while (out.length < 3 && pool.length) {
      const w = pool.map((c) => (c.faction ? 1.8 : 1)); let r = rand(g) * w.reduce((a, b) => a + b, 0), i = 0;
      while (i < pool.length - 1 && (r -= w[i]) > 0) i++;
      out.push(pool.splice(i, 1)[0].id);
    }
    return out;
  }
  // 양쪽이 같은 등급의 카드를 받는다. 고르지 않은 채 다음 차례가 오면 첫 장을 받은 것으로 친다
  function offerCards(g, n) {
    const r = rand(g), odds = TIER_ODDS[Math.min(n, 3)], tier = r < odds[0] ? 1 : r < odds[1] ? 2 : 3;
    for (const s of g.rules.horde ? [g.sides[0]] : g.sides) {
      if (s.offer) takeCard(g, s, 0); let level = tier, cards = drawCards(g, s, tier, []);
      for (const q of [3, 2, 1]) if (!cards.length) cards = drawCards(g, s, level = q, []); // 오래 버텨 그 등급을 다 모았으면 다른 등급에서
      if (cards.length) s.offer = { cards, tier: level, t: g.t };
    }
  }
  function takeCard(g, s, i) {
    const id = s.offer && s.offer.cards[i]; if (!id) return false;
    const c = cardOf(id), kind = KINDS[c.kind]; s.offer = null; s.cards.push(id); endow(g, s, c.mods);
    const step = kind.steps.find((q) => q.n === kinOf(s)[c.kind]); if (step) endow(g, s, step.mods); // 같은 계열을 모은 보람
    g.fx.push({ type: 'card', x: s.hero.x, y: s.hero.y, t: 1.2, team: s.team, id, kin: step ? c.kind : '' });
    return true;
  }
  const kinOf = (s) => { const n = {}; for (const id of s.cards) { const k = cardOf(id).kind; n[k] = (n[k] || 0) + 1; } return n; };
  const stepsOf = (s) => { const n = kinOf(s), out = []; for (const k in n) for (const q of KINDS[k].steps) if (n[k] >= q.n) out.push(q); return out; };
  function endow(g, s, m) { // 효과를 나라 살림과 지금 서 있는 모두에게 더한다
    const ranks = m.school && s.f.units.map((u) => rankOf(s, u.id));
    for (const k in m) if (typeof m[k] === 'number') s.mods[k] = (s.mods[k] || 0) + m[k]; else if (k === 'extra') s.mods.extra = m[k];
    s.gold += m.gold || 0;
    for (const e of g.ents) if (e.team === s.team) { if (e.kind === 'unit' || e.kind === 'hero') outfit(e, m); else if (e.kind === 'turret') { outfitTower(e, m); if (m.towerLv && e.lv < 3) towerUp(e); } }
    if (ranks) s.f.units.forEach((u, i) => raise(g, s, u, ranks[i]));
    for (let n = 0; n < (m.titan || 0); n++) { const c = spawnColossus(g, s.team); c.y += n ? 45 : -45; }
  }
  /* ---- 지휘관 장비 ---- */
  const canShop = (s) => !!s.hero.dead || Math.abs(s.hero.x - BASE_X[s.team]) < SHOP_R;
  function gearCost(s, i) { const q = GEAR[i], own = q && s.gear.find((o) => o.id === q.id); return !q || (own ? own.lv >= 2 : s.gear.length >= 3) ? 0 : q.cost[own ? 1 : 0]; } // 0: 더 살 수 없다
  function buyGear(g, s, i) {
    const cost = gearCost(s, i); if (!cost || s.gold < cost || !canShop(s)) return false;
    const q = GEAR[i], own = s.gear.find((o) => o.id === q.id); s.gold -= cost; if (own) own.lv++; else s.gear.push({ id: q.id, lv: 1 }); endow(g, s, q.mods);
    g.fx.push({ type: 'gear', x: s.hero.x, y: s.hero.y, t: 0.8, team: s.team, id: q.id }); return true;
  }
  // 인공지능이 다음에 맞출 장비: 성향이 고른 하나, 지휘관에게 어울리는 둘, 다 갖추면 두 번째 단계. 신병과 무한 방어의 적은 사지 않고, 배우는 단계의 적은 두 번까지만 산다
  function nextGear(g, s) {
    const got = s.gear.reduce((a, q) => a + q.lv, 0), ease = g.rules.lesson; if (s.team && (g.rules.horde || s.diff.lift || ease && ease.rest > 0 && got >= 2)) return -1;
    const st = STYLES[s.style], list = st.kit || [st.gear, ...s.f.hero.gear.filter((k) => k !== st.gear)].slice(0, 3), id = list.find((k) => !s.gear.some((q) => q.id === k)) || (s.gear.find((q) => q.lv < 2) || {}).id; return id ? GEAR.findIndex((q) => q.id === id) : -1;
  }
  function pickCard(g, s) { // 인공지능의 선택: 상황에 맞는 카드에 점수를 더 준다
    const foe = g.sides[1 - s.team], behind = foe.stats.towers - s.stats.towers, turrets = g.slots.filter((q) => q.team === s.team && q.ent).length;
    const like = { comeback: behind * 0.6 - 0.2, phoenix: s.stats.deaths * 0.15 - 0.1, siege: s.stats.towers * 0.2 + 0.2, kit: turrets * 0.08, longgun: turrets * 0.1, fortress: turrets * 0.12 + behind * 0.2, golden: 0.2, titan: 0.3, legion: 0.3, vein: g.t < 60 ? 0.3 : 0, interest: -0.3, hunter: s.diff.skill - 0.7, warden: s.hero.level >= 6 ? 0.1 : -0.2 };
    let best = 0, top = -9; const kin = kinOf(s);
    s.offer.cards.forEach((id, i) => { const v = (like[id] || 0) * s.diff.skill + (cardOf(id).faction ? 0.2 : 0) + Math.min(2, kin[cardOf(id).kind] || 0) * 0.35 * s.diff.skill + rand(g) * 0.8; if (v > top) { top = v; best = i; } });
    takeCard(g, s, best);
  }
  function burst(g, src, x, y, r, dmg, slow) {
    g.fx.push({ type: 'pop', x, y, r, t: 0.3, team: src.team, slow: !!slow });
    for (const o of g.ents.filter((e) => e.team !== src.team && e.kind !== 'boss' && living(e) && len(e.x - x, e.y - y) < r + e.r)) { if (slow && !isBuilding(o)) { o.slowT = 1.5; o.slow = slow; } damage(g, { team: src.team, kind: 'burst' }, o, isBuilding(o) ? dmg * 0.4 : dmg); }
  }
  const spawnColossus = (g, team) => spawnUnit(g, team, { id: 'colossus', hp: 1000 + g.t * 3.4, dmg: 50 + g.t * 0.09, range: 40, atk: 1.3, spd: 55, armor: 'heavy', r: 26, vsBuilding: 1.9, splash: 60, cost: 500 }, BASE_X[team] + dirOf(team) * 90, LANE_Y);

  function spawnHero(g, team) {
    const h = g.sides[team].f.hero, b = g.sides[team].boost, k = g.rules.hero || 1;
    const e = add(g, {
      team, kind: 'hero', x: BASE_X[team] + dirOf(team) * 90, y: LANE_Y, hp: h.hp * k * (1 + (b.heroHp || 0)), sh: h.sh || 0, dmg: h.dmg * k * (1 + (b.heroDmg || 0)),
      range: h.range, atk: h.atk, spd: h.spd, armor: 'heavy', r: 17, level: 1, xp: 0, skillCd: [0, 0, 0, 0],
      order: null, recallT: 0, hasteT: 0, aggroT: 0, dead: 0, hid: h.id, splash: h.splash || 0, cleave: h.splash || 0, tough: h.tough || 0, drain: h.drain || 0, lead: h.lead || 0, sap: h.sap || 0, tune: h.tune || 0, vsBuilding: h.vsBuilding || 1, hideT: 0, guardT: 0, modeT: 0,
    });
    g.sides[team].hero = e;
    return e;
  }

  const living = (e) => e.hp > 0 && !e.dead;
  const isBuilding = (e) => e.armor === 'building';

  function vulnerable(g, e) {
    if (e.kind !== 'tower' && e.kind !== 'core') return true;
    if (e.gate) return false;
    return !g.forts.some((o) => o.team === e.team && o.hp > 0 && o.tier < e.tier);
  }

  function bushOf(g, e) { // 가장 자주 불리는 셈이라, 가로로 먼 것은 거리를 재지 않는다
    const l = g.map.bushes; for (let i = 0; i < l.length; i++) { const b = l[i], x = e.x - b.x, y = e.y - b.y; if (x < b.r && x > -b.r && len(x, y) < b.r) return i; } return -1;
  }

  const veiled = (g, e) => e.hideT > 0 || g.zones.length > 0 && g.zones.some((z) => z.smoke && z.team === e.team && len(e.x - z.x, e.y - z.y) < z.r); // 은신했거나 연막 속
  function visibleTo(g, team, e) {
    if (e.team === team || isBuilding(e)) return true;
    const b = bushOf(g, e), hid = veiled(g, e);
    if ((b < 0 && !hid) || e.revealT > g.t) return true;
    return g.ents.some((o) => o.team === team && living(o) && (dist(o, e) < 75 || (!hid && bushOf(g, o) === b)));
  }

  function canHit(g, src, e) {
    return e.team !== src.team && living(e) && !(e.kind === 'boss' && src.kind !== 'hero' && src.kind !== 'unit') &&
      vulnerable(g, e) && visibleTo(g, src.team, e);
  }

  function nearest(g, src, radius, filter) {
    let best = null, bd = radius;
    for (const e of g.ents) {
      if (e.team === src.team) continue;
      const d = dist(src, e) - e.r - (e.markT > 0 && src.kind === 'unit' ? 120 : 0); // 지목된 적부터 노린다
      if (d >= bd || (filter && !filter(e)) || !canHit(g, src, e)) continue;
      bd = d; best = e;
    }
    return best;
  }

  function multiplier(src, tgt) {
    let m = 1;
    if (isBuilding(tgt)) m *= src.vsBuilding || 1;
    if (tgt.armor === 'heavy') m *= src.vsHeavy || 1;
    return m;
  }

  const NONE = {}, MARK = 0.25, AURA = 190; // 지목된 적이 더 받는 피해, 지휘관의 힘이 미치는 거리
  const PROPS = { sentry: 1, thornwall: 1, mirage: 1 }; // 지휘관이 세운 것: 병력으로 세지 않는다
  const aura = (g, e, k) => { const h = e.kind === 'unit' && e.team < 2 ? g.sides[e.team].hero : null; return h && h[k] && !h.dead && dist(e, h) < AURA ? h[k] : 0; };
  // 혼성 편제: 세 병과가 모두 살아 있는가
  const mixed = (g, team) => g.sides[team].f.units.every((u) => g.ents.some((e) => e.type === u.id && e.team === team && living(e)));
  // 병과별 활약: 준 피해와 처치
  function deeds(g, src) { const st = g.sides[src.team].stats, by = st.by || (st.by = {}); return by[src.type] || (by[src.type] = { dmg: 0, kills: 0 }); }
  function damage(g, src, tgt, amount) {
    if (!living(tgt) || !vulnerable(g, tgt)) return;
    tgt.hitT = 0; if (src && src.team === 1 && tgt.team === 0) amount *= (g.rules.lesson || DIFFICULTY[g.difficulty]).hit || 1; // 쉬운 난이도에서는 적이 덜 아프게 때린다
    if (isBuilding(tgt) && g.t > 480) amount *= 1 + (g.t - 480) / 240;
    if (tgt.kind === 'tower' || tgt.kind === 'core') amount *= Math.min(1, 0.3 + 0.7 * g.t / ARMOR_T);
    if (g.rules.lesson && g.rules.lesson.soft && tgt.team === 1 && isBuilding(tgt)) amount *= g.t < 170 ? 0.35 : 1 + (g.t - 170) / g.rules.lesson.soft; // 첫 전투: 카드와 스킬을 겪기 전에 끝나지 않고, 오래 끌지도 않는다
    if (tgt.kind === 'core' && tgt.team && g.sides[1].hero.wake) amount *= 0.5; // 각성한 지휘관이 살아 있는 동안
    if (tgt.recallT > 0) tgt.recallT = 0;
    if (g.rules.frail && !isBuilding(tgt) && tgt.kind !== 'boss') amount *= g.rules.frail;
    const m = src && src.team < 2 ? g.sides[src.team].mods : NONE, hero = src && src.kind === 'hero';
    if (src && src.kind === 'unit' && src.team < 2 && g.sides[src.team].mix) amount *= 1 + MIX.dmg;
    if (m.siege && isBuilding(tgt) && (hero || src.kind === 'unit')) amount *= 1 + m.siege;
    if (m.heroSiege && hero && isBuilding(tgt)) amount *= 1 + m.heroSiege;
    if (m.boss && tgt.kind === 'boss') amount *= 1 + m.boss;
    if (!isBuilding(tgt) && powerOf(g, tgt.team) === 'warden') amount *= 0.8;
    if (isBuilding(tgt) && src && (hero || src.kind === 'unit') && powerOf(g, src.team) === 'magma') amount *= 1.25;
    if (m.comeback && g.sides[1 - src.team].stats.towers > g.sides[src.team].stats.towers) amount *= 1 + m.comeback;
    if (m.overcharge && src.sh > 0) amount *= 1 + m.overcharge;
    if (tgt.team < 2 && !isBuilding(tgt)) { const k = g.sides[tgt.team].mods.guard; if (k) amount *= 1 - k; }
    if (tgt.tough) amount *= 1 - tgt.tough; if (tgt.markT > 0) amount *= 1 + MARK;
    if (tgt.kind === 'unit' && !tgt.ward && g.wards.length) { const w = g.wards.find((o) => o.team === tgt.team && living(o) && dist(o, tgt) < o.wardR); if (w) amount *= 1 - w.ward; }
    if (tgt.guardT > 0 && src && src.kind !== 'reflect') {
      const back = amount * tgt.guard.back; amount *= 1 - tgt.guard.cut;
      if (src.id && living(src)) damage(g, { team: tgt.team, kind: 'reflect' }, src, isBuilding(src) ? back * 0.3 : back);
    }
    if (src && src.team < 2 && src.team !== tgt.team) { // 준 피해를 지휘관·병력·방어탑 몫으로 나눠 센다 (스킬, 독, 이동 포탑은 지휘관 몫)
      const k = hero || src.kind === 'dot' || src.kind === 'reflect' || PROPS[src.type] ? 'hero' : isBuilding(src) ? 'fort' : 'unit';
      const dealt = Math.max(0, Math.min(amount, tgt.hp + tgt.sh)); g.sides[src.team].stats.dmg[k] += dealt; if (k === 'unit' && src.type) deeds(g, src).dmg += dealt;
    }
    if (hero && src.team !== tgt.team) g.fx.push({ type: 'num', x: tgt.x, y: tgt.y, t: 0.05, team: src.team, id: tgt.id, v: Math.min(amount, tgt.hp + tgt.sh) });
    const drink = (hero ? m.leech || 0 : 0) + (src && src.drain || 0);
    if (drink && src.hp > 0) src.hp = Math.min(src.maxHp, src.hp + Math.min(amount, tgt.hp + tgt.sh) * drink);
    if (tgt.sh > 0) {
      const a = Math.min(tgt.sh, amount); tgt.sh -= a; amount -= a;
      if (tgt.sh <= 0 && tgt.team < 2 && !isBuilding(tgt)) { const e = g.sides[tgt.team].mods.echo; if (e) burst(g, tgt, tgt.x, tgt.y, 85, e); }
    }
    tgt.hp -= amount;
    if (src && src.kind === 'hero' && tgt.kind === 'hero') src.aggroT = 2.5;
    if (tgt.kind === 'boss') tgt.foe = src;
    if (tgt.hp <= 0 && !tgt.gone && !tgt.dead) kill(g, src, tgt);
  }

  // 지금 누리고 있는 수호자의 힘
  function powerOf(g, team) { const s = g.sides[team]; return s && s.buffT > 0 ? s.buff : ''; }
  // 불붙이기: 더 센 독이 돌고 있으면 그대로 둔다
  function ignite(o, dps, sec, team) { if (isBuilding(o) || o.kind === 'boss' || !living(o) || (o.dotT > 0 && o.dot > dps)) return; o.dotT = sec; o.dot = dps; o.dotTeam = team; o.dotKind = 'burn'; }

  function gainXp(g, team, x, y, xp) {
    const h = g.sides[team].hero;
    if (!h || h.dead || len(h.x - x, h.y - y) > 520) return;
    h.xp += xp;
    while (h.level < 12 && h.xp >= 80 + h.level * 45) {
      h.xp -= 80 + h.level * 45;
      h.level++;
      const def = g.sides[team].f.hero;
      h.maxHp += def.hpUp; h.hp = Math.min(h.maxHp, h.hp + def.hpUp + h.maxHp * 0.12); h.dmg += def.dmgUp;
      g.fx.push({ type: 'level', x: h.x, y: h.y, t: 1, team });
    }
  }

  // 변신: 끝나거나 쓰러지면 늘어난 만큼 되돌린다
  function endMode(e) { if (!e.mode) return; e.maxHp -= e.mode.hp; e.hp = Math.min(e.hp, e.maxHp); e.splash = e.wake ? Math.max(e.cleave, 60) : e.cleave; e.mode = null; e.modeT = 0; }
  // 스킬에 딸린 중독·감속
  function afflict(o, sk, lv, team) {
    if (isBuilding(o) || o.kind === 'boss' || !living(o)) return;
    if (sk.dot) { o.dotT = sk.dotT; o.dot = sk.dot + (sk.dotUp || 0) * (lv - 1); o.dotTeam = team; o.dotKind = 'dot'; }
    if (sk.slow) { o.slowT = Math.max(o.slowT, sk.slowT || 0.3); o.slow = sk.slow; }
    if (sk.stun) o.stunT = Math.max(o.stunT, sk.stun);
  }
  // 남아 있는 구역(늪, 구름, 지휘관을 따라다니는 파편)
  function thinkZones(g, dt) {
    for (const z of g.zones) {
      z.t -= dt; const h = g.sides[z.team].hero; if (z.follow) { if (h.dead) { z.t = 0; continue; } z.x = h.x; z.y = h.y; }
      for (const o of g.ents.filter((e) => e.team !== z.team && living(e) && vulnerable(g, e) && len(e.x - z.x, e.y - z.y) < z.r + e.r)) { if (z.pull && !isBuilding(o) && o.kind !== 'boss' && o.type !== 'colossus') { const dx = z.x - o.x, dy = z.y - o.y, d = len(dx, dy); if (d > 10) { o.x += dx / d * z.pull * dt; o.y += dy / d * z.pull * dt; o.recallT = 0; } } if (z.dps) damage(g, h.dead ? { team: z.team, kind: 'dot' } : z.follow ? h : { team: z.team, kind: 'dot' }, o, z.dps * dt * (isBuilding(o) ? 0.3 : 1)); afflict(o, z, 1, z.team); }
      if (z.heal) for (const o of g.ents) if (o.team === z.team && living(o) && !isBuilding(o) && len(o.x - z.x, o.y - z.y) < z.r + o.r) o.hp = Math.min(o.maxHp, o.hp + o.maxHp * z.heal * dt * (o.kind === 'hero' ? 0.6 : 1));
    }
    g.zones = g.zones.filter((z) => z.t > 0);
  }

  /* ---- 결전: 적 지휘관의 각성 ---- */
  function awaken(g) {
    const a = g.rules.awaken, h = g.sides[1].hero; if (!a || g.awoke) return; g.awoke = true; endMode(h);
    if (h.dead) { h.dead = 0; h.x = BASE_X[1] + dirOf(1) * 160; h.y = LANE_Y; }
    h.wake = { hp: h.maxHp * (a.hp - 1), dmg: h.dmg * (a.dmg - 1), every: a.every, cd: 3 }; h.maxHp += h.wake.hp; h.hp = h.maxHp; h.sh = h.maxSh; h.dmg += h.wake.dmg; h.splash = Math.max(h.cleave, 60); h.r = 26;
    h.order = null; h.retreat = false; h.recallT = h.stunT = h.slowT = h.dotT = 0; g.log.push({ t: g.t, type: 'awaken', team: 1, by: 1 });
    g.fx.push({ type: 'awaken', x: h.x, y: h.y, t: 0.6, team: 1, id: h.id, hero: h.hid });
  }
  function endWake(g, h, side) {
    h.maxHp -= h.wake.hp; h.dmg -= h.wake.dmg; h.splash = h.cleave; h.r = 17; h.wake = undefined; h.dead = 45; // 본진을 칠 틈이 길게 난다
    if (side) { side.gold += 500; side.stats.slain++; } g.pending = g.pending.filter((p) => !p.wake);
    g.fx.push({ type: 'slain', x: h.x, y: h.y, t: 0.6, team: 0, id: h.id, hero: h.hid });
  }
  // 바닥에 예고가 차오른 뒤 터진다. 예고를 보고 비켜서면 맞지 않는다
  function wakeCast(g, h, dt) {
    if ((h.wake.cd -= dt) > 0 || h.stunT > 0) return; const eh = g.sides[1 - h.team].hero, w = AWAKEN[h.hid], near = (e) => dist(e, h) < 620 && canHit(g, h, e);
    const to = !eh.dead && near(eh) ? eh : g.ents.filter((e) => !isBuilding(e) && e.kind !== 'boss' && near(e)).sort((a, b) => dist(a, h) - dist(b, h))[0]; if (!to) return;
    h.wake.cd = h.wake.every; const d = Math.max(1, dist(to, h)), ux = (to.x - h.x) / d, uy = (to.y - h.y) / d, spin = rand(g) * Math.PI * 2;
    for (let i = 0; i < w.n; i++) {
      const a = w.shape === 'rain' ? rand(g) * Math.PI * 2 : spin + i / Math.max(1, w.n - 1) * Math.PI * 2, far = i ? w.gap * (w.shape === 'rain' ? 0.35 + rand(g) * 0.65 : 1) : 0, c = even(Math.cos(a)) * far, s = even(Math.sin(a)) * far, t = w.warn + i * w.step;
      const at = w.shape === 'self' ? h : w.shape === 'row' ? { x: h.x + ux * w.gap * (i + 1), y: h.y + uy * w.gap * (i + 1) } : { x: to.x + c, y: to.y + s };
      g.pending.push({ team: h.team, wake: true, x: at.x, y: clamp(at.y, 40, H - 40), t, t0: t, radius: w.radius, dmg: h.dmg * w.blow, ...w.hit });
    }
    g.fx.push({ type: 'wakecast', x: h.x, y: h.y, t: 0.5, team: h.team, id: h.id, hero: h.hid, name: w.name });
  }

  function kill(g, src, e) {
    e.hp = 0; if (e.kind !== 'hero') e.gone = true;
    g.fx.push({ type: 'die', x: e.x, y: e.y, t: 0.5, team: e.team, r: e.r, id: e.id, kind: e.kind });
    const team = src ? src.team : 1 - e.team;
    const side = g.sides[team];
    if (side && src && src.kind === 'unit' && src.type && !PROPS[src.type] && !isBuilding(e)) deeds(g, src).kills++;
    if (e.kind !== 'unit') g.log.push({ t: g.t, type: e.kind, team: e.team, by: team });
    if (e.kind === 'unit') {
      if (side) {
        const last = src && (src.kind === 'hero' || src.kind === 'dot' || src.kind === 'reflect'); // 독과 되받기도 지휘관의 공
        const prize = last ? Math.round(e.bounty * 2 * (1 + (side.mods.lastHit || 0))) : Math.round(e.bounty * 0.5);
        side.gold += prize;
        side.stats.kills++;
        if (last) { side.stats.lastHits++; g.fx.push({ type: 'gold', x: e.x, y: e.y, t: 0.9, v: prize, team }); }
        gainXp(g, team, e.x, e.y, 14 + e.bounty);
      }
      const m = e.team < 2 && g.sides[e.team].mods;
      if (e.boom) burst(g, e, e.x, e.y, 90, e.boom);
      if (m && m.burst && src && src.kind !== 'burst') burst(g, e, e.x, e.y, 60, m.burst, m.burstSlow);
    } else if (e.kind === 'hero') {
      const s = g.sides[e.team];
      s.stats.deaths++;
      e.dead = (7 + e.level * 2.2) * (1 - (s.mods.revive || 0));
      e.order = null; e.recallT = 0; e.hideT = e.guardT = e.dotT = 0; endMode(e); if (e.wake) endWake(g, e, side);
      if (side) { side.gold += 150 + e.level * 20; side.stats.kills++; gainXp(g, team, e.x, e.y, 90 + e.level * 20); }
    } else if (e.kind === 'boss') {
      g.bossT = g.rules.bossEvery || 120;
      if (side) {
        side.stats.bosses++; side.gold += 250; side.buffT = 60 * (1 + (side.mods.bossBuff || 0)); side.buff = e.type;
        spawnColossus(g, team);
        g.fx.push({ type: 'banner', t: 3.5, team, text: ko`${side.f.name} — ${GUARDIANS[e.type].name} 처치! ${GUARDIANS[e.type].power}을(를) 얻었습니다` });
      }
    } else {
      if (e.kind === 'tower' && side) {
        side.gold += 300; side.stats.towers++;
        g.fx.push({ type: 'banner', t: 3, team, text: ko`${side.f.name}이(가) 방어탑을 파괴했습니다` });
      }
      if (e.kind === 'tower' && e.team && !g.forts.some((q) => q.team && q.kind === 'tower' && q.hp > 0)) awaken(g);
      if (e.kind === 'turret') { if (side) side.gold += 60; g.slots[e.slot].ent = null; }
      if (e.kind === 'core' && !g.over) g.over = { winner: 1 - e.team, time: g.t };
    }
  }

  /* 용암 호수와 빙벽: 안으로 들어가지 못하고, 건너편으로 가려면 끝을 돌아간다 */
  for (const m of Object.values(MAPS)) m.blocks = m.lake ? [m.lake] : m.rocks || [];
  const inLake = (L, x, y, pad) => len((x - L.x) / (L.rx + pad), (y - L.y) / (L.ry + pad));
  function shore(L, p, pad) { // 호수 안의 점을 물가로 민다
    let k = inLake(L, p.x, p.y, pad); if (k >= 1) return;
    if (k < 0.02) { p.y -= 2; k = inLake(L, p.x, p.y, pad); }
    // 길쭉한 호수라서 위아래로 밀어야 가장 가깝다
    const u = clamp((p.x - L.x) / (L.rx + pad), -0.999, 0.999), side = p.y < L.y ? -1 : 1; p.y = L.y + side * Math.sqrt(1 - u * u) * (L.ry + pad);
  }
  function crosses(L, ax, ay, bx, by, pad) { // pad: 밀어내는 크기와 같아야 끝에서 멈추지 않는다
    const rx = L.rx + pad, k = rx / (L.ry + pad), x = ax - L.x, y = (ay - L.y) * k, dx = bx - ax, dy = (by - ay) * k, q = dx * dx + dy * dy; if (!q) return false;
    const t = clamp(-(x * dx + y * dy) / q, 0, 1); return len(x + dx * t, y + dy * t) < rx * 0.985;
  }
  function moveToward(g, e, x, y, dt) {
    for (const L of g.map.blocks) if ((e.y - L.y) * (y - L.y) <= 0 && Math.abs(e.x - L.x) < L.rx + 90 && crosses(L, e.x, e.y, x, y, Math.min(18, e.r))) { // 건너편이면 가까운 쪽 끝으로 돌아간다
      const end = L.rx + 40, cost = (v) => Math.abs(e.x - L.x - v) + Math.abs(x - L.x - v), way = cost(-end) < cost(end) || (cost(-end) === cost(end) && e.team === 0) ? -1 : 1;
      if ((e.x - L.x) * way < L.rx + 24) step1(g, e, L.x + way * end, L.y, dt); else step1(g, e, e.x, L.y + (y > L.y ? 12 : -12), dt);
      return false;
    }
    return step1(g, e, x, y, dt);
  }
  function step1(g, e, x, y, dt) {
    const dx = x - e.x, dy = y - e.y, d = len(dx, dy);
    if (d < 2) return true;
    const sp = e.spd * (g.rules.speed || 1) * (e.cold ? 0.8 : 1) * (e.slowT > 0 ? 1 - e.slow : 1) * (e.hasteT > 0 ? 1.3 : 1) * (powerOf(g, e.team) === 'golem' ? 1.12 : 1);
    const step = Math.min(d, sp * dt);
    e.x += (dx / d) * step; e.y += (dy / d) * step;
    if (Math.abs(dx) > 1) e.face = dx > 0 ? 1 : -1;
    return d - step < 2;
  }

  const reach = (e) => (e.cold && e.range > 100 ? e.range * 0.75 : e.range); // 눈보라 속에서는 멀리 쏘지 못한다
  function tryAttack(g, e, tgt) {
    if (dist(e, tgt) - tgt.r > reach(e)) return false;
    e.face = tgt.x >= e.x ? 1 : -1;
    if (e.cool > 0) return true;
    e.cool = e.atk * (e.hasteT > 0 ? (e.kind === 'unit' ? 0.74 : 0.6) : 1) / (1 + aura(g, e, 'lead')) / (!isBuilding(e) && powerOf(g, e.team) === 'keeper' ? 1.18 : 1);
    e.revealT = g.t + 1.2;
    const power = isBuilding(e) ? '' : powerOf(g, e.team), buff = powerOf(g, e.team) === 'golem' ? 1.2 : 1;
    let amount = e.dmg * buff * (e.mode ? 1 + e.mode.power : 1);
    if (e.hideT > 0) { e.hideT = 0; amount *= 1 + e.ambush; g.fx.push({ type: 'crit', x: tgt.x, y: tgt.y, t: 0.5, team: e.team }); }
    const crit = e.kind === 'hero' && g.sides[e.team].mods.crit;
    if (crit && (e.combo = (e.combo || 0) + 1) % 5 === 0) { amount *= 1 + crit; g.fx.push({ type: 'crit', x: tgt.x, y: tgt.y, t: 0.5, team: e.team }); }
    if (e.kind === 'tower' && tgt.kind === 'hero') { e.ramp = e.rampId === tgt.id ? Math.min(2.2, e.ramp + 0.3) : 1; e.rampId = tgt.id; amount *= e.ramp; }
    g.fx.push({ type: e.range > 60 ? 'shot' : 'slash', x: e.x, y: e.y, tx: tgt.x, ty: tgt.y, t: 0.14, team: e.team, big: !!e.splash && (e.kind !== 'hero' || !!e.mode), id: e.id, tid: tgt.id });
    const hits = e.splash ? g.ents.filter((o) => dist(o, tgt) <= e.splash && canHit(g, e, o)) : [tgt];
    for (const o of hits) {
      if (e.slow_) { o.slowT = 1.4; o.slow = o.kind === 'hero' ? e.slow_ * 0.6 : e.slow_; }
      if (power === 'warden' && !isBuilding(o) && o.kind !== 'boss' && !(o.slowT > 0 && o.slow > 0.22)) { o.slowT = 1.2; o.slow = 0.22; }
      if (power === 'magma') ignite(o, amount / e.atk * 0.22, 3, e.team);
      damage(g, e, o, amount * multiplier(e, o) * (o === tgt ? 1 : 0.6));
    }
    if (e.chain) chain(g, e, tgt, amount);
    return true;
  }

  function thinkBuilding(g, e) {
    if (doomed(g)) return; // 무너지는 건물은 쏘지 못한다
    let tgt = null;
    if (e.kind === 'tower' || e.kind === 'core') {
      // 적 지휘관이 우리 지휘관을 때리면 타워가 지휘관을 노린다
      tgt = nearest(g, e, reach(e), (o) => o.kind === 'hero' && o.aggroT > 0) ||
        nearest(g, e, reach(e), (o) => o.kind === 'unit') || nearest(g, e, reach(e), (o) => o.kind === 'hero');
    } else tgt = nearest(g, e, reach(e), (o) => o.kind !== 'boss');
    if (tgt) tryAttack(g, e, tgt);
  }

  function thinkUnit(g, e, dt) {
    if (!e.dmg && !e.spd) return; // 벽은 서 있기만 한다
    const tgt = nearest(g, e, Math.max(reach(e), 170), (o) => o.kind !== 'boss');
    if (tgt) {
      if (!tryAttack(g, e, tgt)) moveToward(g, e, tgt.x, tgt.y, dt);
      return;
    }
    const d = dirOf(e.team), L = g.map.lake, half = g.map.half * 0.6;
    if (L && (e.x - L.x) * d < L.rx + 40 && (e.x - L.x) * d > -L.rx - 420) { moveToward(g, e, e.x + d * 100, L.y + e.path * (g.map.pathY + (e.id % 3 - 1) * 14), dt); return; }
    moveToward(g, e, e.x + d * 100, clamp(e.y, LANE_Y - half, LANE_Y + half), dt);
  }

  function thinkHero(g, e, dt) {
    if (e.recallT > 0) {
      e.recallT -= dt;
      if (e.recallT <= 0) { e.x = BASE_X[e.team] + dirOf(e.team) * 90; e.y = LANE_Y; e.order = null; }
      return;
    }
    const o = e.order;
    if (o && o.type === 'move') {
      if (moveToward(g, e, o.x, o.y, dt)) e.order = null;
      const t = nearest(g, e, reach(e)); // 이동 중 사거리 안의 적은 지나가며 사격
      if (t && e.range > 100) tryAttack(g, e, t);
      return;
    }
    if (o && o.type === 'attack') {
      const t = g.ents.find((x) => x.id === o.id);
      if (!t || !canHit(g, e, t)) e.order = null;
      else { if (!tryAttack(g, e, t)) moveToward(g, e, t.x, t.y, dt); return; }
    }
    const t = nearest(g, e, reach(e) + 40, (x) => x.kind !== 'boss');
    if (t && !tryAttack(g, e, t)) moveToward(g, e, t.x, t.y, dt);
  }

  // 수호자의 기술: 바닥에 예고가 차오른 뒤 터진다. 불덩이(volley)는 발밑과 그 둘레에 잇달아 떨어진다
  function guardianCast(g, e, foe) {
    const d = GUARDIANS[e.type], at = d.around ? e : foe; e.castT = d.every;
    if (d.row) { // 상대에게로 곧게 뻗는 줄. 맞으면 줄 밖으로 밀려난다
      const far = Math.max(1, dist(foe, e)), ux = (foe.x - e.x) / far, uy = (foe.y - e.y) / far;
      for (let i = 0; i < d.row; i++) { const t = d.warn + i * 0.14; g.pending.push({ team: 2, look: e.type, x: e.x + ux * d.gap * (i + 0.8), y: clamp(e.y + uy * d.gap * (i + 0.8), 40, H - 40), t, t0: t, radius: d.radius, dmg: e.dmg * d.blow, push: d.push, ux, uy }); }
    } else for (let i = 0; i < (d.volley || 1); i++) {
      const a = rand(g) * Math.PI * 2, r = i ? 70 : 0, t = d.warn + i * 0.35;
      g.pending.push({ team: 2, look: e.type, x: at.x + even(Math.cos(a)) * r, y: clamp(at.y + even(Math.sin(a)) * r, 40, H - 40), t, t0: t, radius: d.radius, dmg: e.dmg * d.blow, ...d.hit });
    }
    g.fx.push({ type: 'cast', x: e.x, y: e.y, t: 0.5, team: 2, id: e.id, look: e.type });
  }
  function thinkBoss(g, e, dt) {
    const foe = e.foe && living(e.foe) && dist(e, e.foe) < 260 ? e.foe : null;
    if (foe) { if ((e.castT -= dt) <= 0) guardianCast(g, e, foe); if (!tryAttack(g, e, foe)) moveToward(g, e, foe.x, foe.y, dt); return; }
    e.foe = null;
    moveToward(g, e, g.map.pit.x, g.map.pit.y, dt);
    e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.05 * dt);
  }

  /* ---- 결전 병기: 5분 뒤부터 한 번에 하나 ---- */
  const finisherOf = (g, s) => g.ents.find((e) => e.team === s.team && e.type === s.f.finisher.id && living(e)), finisherReady = (g, s) => g.t >= s.f.finisher.from && !finisherOf(g, s);
  function hatch(g, e, dt) { // 둥지 어미: 새끼는 한 번에 여덟까지
    if ((e.broodT -= dt) > 0) return; e.broodT = e.brood; const kid = g.sides[e.team].f.units[0]; let n = g.ents.filter((o) => o.mom === e.id && living(o)).length;
    for (let i = 0; i < 2 && n < 8; i++, n++) spawnUnit(g, e.team, kid, e.x + dirOf(e.team) * 18, e.y + (i ? 24 : -24), { bounty: 4, mom: e.id });
    g.fx.push({ type: 'hatch', x: e.x, y: e.y, t: 0.4, team: e.team, id: e.id });
  }
  // 튀는 광선: 맞은 적 가까이의 다른 적에게 차례로 옮겨 간다
  function chain(g, e, tgt, amount) {
    const hit = [tgt]; let from = tgt;
    for (let i = 0; i < e.chain; i++) {
      const next = g.ents.filter((o) => !hit.includes(o) && !isBuilding(o) && canHit(g, e, o) && dist(o, from) < 120).sort((a, b) => dist(a, from) - dist(b, from))[0]; if (!next) return;
      g.fx.push({ type: 'arc', id: from.id, x: from.x, y: from.y, tx: next.x, ty: next.y, t: 0.2, team: e.team, tid: next.id }); damage(g, e, next, amount * multiplier(e, next) * 0.6); hit.push(next); from = next;
    }
  }

  /* ---- 플레이어 명령 ---- */
  function command(g, team, c) {
    if (g.over) return false;
    const s = g.sides[team], h = s.hero;
    if (c.type === 'move' || c.type === 'attack') {
      if (h.dead) return false;
      h.recallT = 0;
      h.order = c.type === 'move' ? { type: 'move', x: clamp(c.x, 20, W - 20), y: clamp(c.y, 40, H - 40) } : { type: 'attack', id: c.id };
      if (c.type === 'move') for (const L of g.map.blocks) shore(L, h.order, h.r + 2);
      return true;
    }
    if (c.type === 'path') { // 진군로: 아직 갈림길에 닿지 않은 병사도 함께 따른다
      if (!g.map.lake || ![-1, 0, 1].includes(c.v)) return false;
      s.path = c.v; const L = g.map.lake, d = dirOf(team);
      if (c.v) for (const e of g.ents) if (e.team === team && e.kind === 'unit' && (e.x - L.x) * d < -L.rx) e.path = c.v;
      return true;
    }
    if (c.type === 'recall') { if (h.dead || h.recallT > 0) return false; h.order = null; h.recallT = 4 - (s.mods.recall || 0); return true; }
    if (c.type === 'skill') return castSkill(g, team, c.i, c.x, c.y);
    if (c.type === 'card') return takeCard(g, s, c.i);
    if (c.type === 'gear') return buyGear(g, s, c.i);
    if (c.type === 'reroll') {
      if (!s.offer || s.rerolls <= 0) return false;
      s.rerolls--; s.offer.cards = drawCards(g, s, s.offer.tier, s.offer.cards); return true;
    }
    if (c.type === 'unit') {
      const def = c.i === 3 ? s.f.finisher : s.f.units[c.i];
      if (c.i === 3 && !finisherReady(g, s)) return false;
      if (!def || s.gold < unitCost(s, def) || (s.unitCd[def.id] || 0) > 0 || room(g, s, def) <= 0) return false;
      s.gold -= unitCost(s, def); s.unitCd[def.id] = unitCd(s, def); s.stats.units += def.count || 1; enlist(g, s, def);
      for (let i = 0; i < (def.count || 1) + (s.mods.extra === def.id ? 1 : 0) + (def.ace && def.ace.count && rankOf(s, def.id) === RANKS.length ? def.ace.count : 0); i++) spawnUnit(g, team, def, BASE_X[team] + dirOf(team) * (70 + i * 14), LANE_Y + (rand(g) - 0.5) * 120);
      if (c.i === 3) { const e = finisherOf(g, s); g.fx.push({ type: 'finisher', x: e.x, y: e.y, t: 0.5, team, id: e.id, name: def.name }); }
      return true;
    }
    if (c.type === 'call') { if (team || !callable(g)) return false; s.gold += callGold(g.waveT); g.early += g.waveT; g.calls++; g.waveT = 0; return true; }
    if (c.type === 'build') {
      const slot = g.slots[c.slot], def = s.f.towers[c.i];
      if (doomed(g) || !slot || !def || slot.team !== team || slot.ent || s.gold < towerCost(s, def)) return false;
      s.gold -= towerCost(s, def);
      slot.ent = addBuilding(g, team, 'turret', { x: slot.x, y: slot.y, type: def.id, hp: def.hp, sh: def.sh, dmg: def.dmg, range: def.range, atk: def.atk, splash: def.splash, slow_: def.slow, r: 20, lv: 1, cost: def.cost, slot: slot.id });
      for (const id of s.cards) outfitTower(slot.ent, cardOf(id).mods);
      if (s.mods.towerLv) towerUp(slot.ent);
      return true;
    }
    if (c.type === 'upgradeTower') {
      const slot = g.slots[c.slot], e = slot && slot.ent;
      if (doomed(g) || !e || slot.team !== team || e.lv >= 3) return false;
      const cost = upgradeCost(e);
      if (s.gold < cost) return false;
      s.gold -= cost; towerUp(e);
      return true;
    }
    if (c.type === 'eco') {
      const cost = ecoCost(s);
      if (s.eco >= 4 || s.gold < cost) return false;
      s.gold -= cost; s.eco++; return true;
    }
    if (c.type === 'weapon') {
      const cost = weaponCost(s);
      if (s.atkUp >= 3 || s.gold < cost) return false;
      s.gold -= cost; s.atkUp++;
      for (const e of g.ents) if (e.team === team && e.kind === 'unit') e.dmg *= 1.12;
      return true;
    }
    return false;
  }

  const ecoCost = (s) => 200 + s.eco * 150;
  const weaponCost = (s) => 250 + s.atkUp * 200;
  const upgradeCost = (e) => Math.round(e.cost * (e.lv === 1 ? 0.8 : 1.2));
  const unitCost = (s, def) => Math.round(def.cost * (1 - (s.mods.cheap || 0)));
  const towerCost = (s, def) => Math.round(def.cost * (1 - (s.mods.towerCost || 0)));
  const unitCd = (s, def) => def.cd * (1 - (s.mods.prod || 0));
  const skillCd = (s, sk) => sk.cd * (1 - Math.min(0.4, s.mods.cdr || 0));
  // 신병 난이도의 적은 몰리면 수입이 늘고(lift), 앞서면 느슨하다. 0: 가운데거나 이기는 중, 1: 본진 가까이 몰렸다
  const pressed = (g, s) => clamp(((s.team ? g.line : 1 - g.line) - 0.5) * 4, 0, 1);
  const incomeRate = (g, s) => ((8 + s.eco * 3 + Math.min(8, g.t / 90)) * (g.rules.income || 1) + (s.mods.income || 0) + (g.map.fire || g.map.cannon ? 0 : g.wells.filter((w) => w.owner === s.team).length * WELL_INCOME)) * (s.isAI ? s.diff.income + (s.diff.lift || 0) * pressed(g, s) : 1) + (s.mods.interest ? Math.min(s.mods.interest, Math.floor(s.gold / 100)) : 0);

  function castSkill(g, team, i, x, y) {
    const s = g.sides[team], h = s.hero, sk = s.f.hero.skills[i];
    if (!sk || h.dead || h.stunT > 0 || h.skillCd[i] > 0 || h.level < (sk.minLv || 1)) return false;
    if (x == null) { x = h.x + h.face * 100; y = h.y; }
    const dx = x - h.x, dy = y - h.y, d = len(dx, dy) || 1, ux = dx / d, uy = dy / d;
    const power = ((sk.dmg || 0) + (sk.up || 0) * (h.level - 1)) * (1 + (s.mods.skill || 0));
    const reach = Math.min(d, sk.range || 0);
    const src = { team, kind: 'hero', id: h.id, x: h.x, y: h.y, aggroT: 0 };
    const hurt = (o, amt) => { damage(g, h, o, isBuilding(o) ? amt * 0.3 : amt); };
    const px = h.x, py = h.y, show = (r) => g.fx.push({ type: 'skill', kind: sk.type, id: h.id, x: h.x, y: h.y, px, py, r: r || 60, t: 0.5, team }); // 화면에 보여 줄 일
    const bomb = (bx, by, t, more) => g.pending.push(Object.assign({ t, t0: t, team, x: bx, y: by, radius: sk.radius, dmg: power, stun: sk.stun || 0, tune: h.tune || 0 }, more)); // 예고 뒤에 터진다
    let prey = null; if (sk.type === 'mark') { // 겨눈 곳에서 가장 가까운 적. 지휘관을 먼저 본다
      let bd = 130; for (const o of g.ents) { if (isBuilding(o) || !canHit(g, src, o) || dist(o, h) > sk.range + o.r) continue; const v = len(o.x - x, o.y - y) - o.r - (o.kind === 'hero' ? 45 : 0); if (v < bd) { bd = v; prey = o; } } if (!prey) return false;
    }
    let again = false; h.recallT = 0; h.revealT = g.t + 1.2; h.face = ux >= 0 ? 1 : -1;
    if (sk.type === 'line') {
      for (const o of g.ents.filter((e) => canHit(g, src, e))) {
        const along = (o.x - h.x) * ux + (o.y - h.y) * uy;
        const off = Math.abs((o.x - h.x) * uy - (o.y - h.y) * ux);
        if (along > 0 && along < sk.range && off < sk.width + o.r) { afflict(o, sk, h.level, team); hurt(o, power); }
      }
      g.fx.push({ type: 'beam', x: h.x, y: h.y, tx: h.x + ux * sk.range, ty: h.y + uy * sk.range, w: sk.width, t: 0.25, team });
    } else if (sk.type === 'area') {
      bomb(h.x + ux * reach, h.y + uy * reach, sk.delay);
    } else if (sk.type === 'dash') {
      h.x = clamp(h.x + ux * reach, 20, W - 20); h.y = clamp(h.y + uy * reach, 40, H - 40);
      h.order = null; show(sk.radius);
      if (power) {
        const n = s.stats.kills; for (const o of g.ents.filter((e) => canHit(g, h, e) && dist(e, h) < sk.radius + e.r)) hurt(o, power);
        again = sk.reset && s.stats.kills > n;
        g.fx.push({ type: 'blast', x: h.x, y: h.y, r: sk.radius, t: 0.35, team });
      }
    } else if (sk.type === 'hook') { // 맨 앞의 적 하나를 끌어온다
      let hit = null, bd = sk.range;
      for (const o of g.ents) { if (isBuilding(o) || !canHit(g, src, o)) continue; const along = (o.x - h.x) * ux + (o.y - h.y) * uy, off = Math.abs((o.x - h.x) * uy - (o.y - h.y) * ux); if (along > 0 && along < bd && off < sk.width + o.r) { bd = along; hit = o; } }
      g.fx.push({ type: 'hook', x: h.x, y: h.y, tx: h.x + ux * bd, ty: h.y + uy * bd, t: 0.4, team, hit: !!hit });
      if (hit) { if (hit.kind !== 'boss' && hit.type !== 'colossus') { const gap = Math.min(bd, h.r + hit.r + 6); hit.x = h.x + ux * gap; hit.y = clamp(h.y + uy * gap, 40, H - 40); hit.stunT = Math.max(hit.stunT, sk.stun); hit.recallT = 0; if (hit.kind === 'hero') hit.order = null; } hurt(hit, power); }
    } else if (sk.type === 'sentry') {
      const e = spawnUnit(g, team, { id: 'sentry', hp: 240 + h.level * 45, dmg: 15 + h.level * 3, range: 195, atk: 0.5, spd: 0, armor: 'heavy', r: 13, cost: 60 }, h.x + ux * reach, clamp(h.y + uy * reach, 40, H - 40), { life: sk.life });
      g.fx.push({ type: 'blast', x: e.x, y: e.y, r: 40, t: 0.35, team, soft: true });
    } else if (sk.type === 'mode') {
      endMode(h); h.mode = { hp: h.maxHp * sk.hp, power: sk.power }; h.modeT = sk.dur; h.maxHp += h.mode.hp; h.hp += h.mode.hp; h.splash = sk.splash; show();
    } else if (sk.type === 'stealth') { h.hideT = h.hasteT = sk.dur; h.ambush = sk.ambush; h.revealT = 0; h.aggroT = 0; g.fx.push({ type: 'veil', x: h.x, y: h.y, t: 0.5, team }); }
    else if (sk.type === 'guard') { h.guardT = sk.dur; h.guard = { cut: sk.cut, back: sk.back }; g.fx.push({ type: 'guard', x: h.x, y: h.y, t: 0.5, team }); }
    else if (sk.type === 'zone' || sk.type === 'storm') {
      const on = sk.type === 'storm'; g.zones.push({ x: on ? h.x : h.x + ux * reach, y: on ? h.y : h.y + uy * reach, r: sk.radius, t: sk.dur, t0: sk.dur, dps: power, slow: sk.slow || 0, team, follow: on, big: sk.radius > 120 });
    } else if (sk.type === 'haste') { h.hasteT = sk.dur; show(); }
    else if (sk.type === 'heal') { h.hp = Math.min(h.maxHp, h.hp + h.maxHp * sk.frac); show(); }
    else if (sk.type === 'shield') {
      for (const o of g.ents) if (o.team === team && living(o) && !isBuilding(o) && dist(o, h) < sk.radius) o.sh = Math.max(o.sh, sk.amount + h.level * 12);
      show(sk.radius);
    } else if (sk.type === 'mark') { g.fx.push({ type: 'mark', id: prey.id, x: prey.x, y: prey.y, r: sk.radius, px, py, t: 0.6, team }); const cx = prey.x, cy = prey.y; for (const o of g.ents.filter((e) => !isBuilding(e) && canHit(g, src, e) && len(e.x - cx, e.y - cy) < sk.radius + e.r)) { hurt(o, power); o.markT = sk.dur; o.revealT = g.t + sk.dur; } }
    else if (sk.type === 'rally') { for (const o of g.ents) if (o.team === team && living(o) && (o === h || o.kind === 'unit' && dist(o, h) < sk.radius)) o.hasteT = sk.dur; show(sk.radius); }
    else if (sk.type === 'smoke' || sk.type === 'bloom' || sk.type === 'pull') {
      const k = sk.type; g.zones.push({ x: h.x + ux * reach, y: h.y + uy * reach, r: sk.radius, t: sk.dur, t0: sk.dur, dps: power, slow: sk.slow || 0, team, follow: false, big: false, look: k, smoke: k === 'smoke', heal: sk.heal || 0, pull: sk.pull || 0 }); g.fx.push({ type: 'zone', look: k, x: h.x + ux * reach, y: h.y + uy * reach, r: sk.radius, t: 0.5, team });
    } else if (sk.type === 'drop') bomb(h.x + ux * reach, h.y + uy * reach, sk.delay, { look: 'drop', drop: sk.count });
    else if (sk.type === 'grove') bomb(h.x + ux * reach, h.y + uy * reach, sk.delay, { look: 'grove', leave: { r: sk.radius, t: sk.dur, t0: sk.dur, dps: 0, slow: sk.slow, team, follow: false, big: false, look: 'grove', heal: sk.heal } });
    else if (sk.type === 'rain') { for (let n = 0; n < sk.n; n++) { const f = (n + 1) / sk.n * sk.range; bomb(clamp(h.x + ux * f, 20, W - 20), clamp(h.y + uy * f, 40, H - 40), sk.delay + n * sk.step, { look: 'star' }); } }
    else if (sk.type === 'wall') { // 겨눈 쪽을 가로막는 세 그루
      const wx = h.x + ux * reach, wy = h.y + uy * reach; for (let n = 0; n < sk.count; n++) { const q = (n - (sk.count - 1) / 2) * 44, e = spawnUnit(g, team, { id: 'thornwall', hp: 230 + h.level * 48, dmg: 0, range: 0, atk: 1, spd: 0, armor: 'heavy', r: 17, cost: 0 }, wx - uy * q, clamp(wy + ux * q, 40, H - 40), { life: sk.life, bounty: 0 }); e.guard = { cut: 0, back: sk.back }; e.guardT = 99; }
      g.fx.push({ type: 'zone', look: 'wall', x: wx, y: wy, r: 60, t: 0.5, team });
    } else if (sk.type === 'decoy') { // 허상을 세우고 겨눈 반대쪽으로 물러난다
      spawnUnit(g, team, { id: 'mirage', hp: 210 + h.level * 42, dmg: 10 + h.level * 2, range: 180, atk: 1.1, spd: 0, armor: 'light', r: h.r, cost: 0 }, h.x, h.y, { life: sk.life, bounty: 0, boom: power });
      h.x = clamp(h.x - ux * sk.range, 20, W - 20); h.y = clamp(h.y - uy * sk.range, 40, H - 40); h.order = null; h.aggroT = 0; show(sk.radius);
    } else if (sk.type === 'summon') {
      show(90);
      for (let n = 0; n < sk.count; n++) {
        const a = (n / sk.count) * Math.PI * 2;
        spawnUnit(g, team, s.f.units[0], h.x + even(Math.cos(a)) * 45, h.y + even(Math.sin(a)) * 45, { dmg: 18 + h.level * 3 });
      }
    }
    h.skillCd[i] = again ? 1 : skillCd(s, sk);
    return true;
  }

  /* 광맥 거점: 한쪽 병력만 곁에 있으면 그쪽으로 넘어간다. hold 는 -1(아군 0) ~ 1(적 1) */
  function thinkWells(g, dt) {
    for (const w of g.wells) {
      const n = [0, 0]; for (const e of g.ents) if (e.team < 2 && !isBuilding(e) && living(e) && len(e.x - w.x, e.y - w.y) < 80) n[e.team]++;
      const pull = n[0] && !n[1] ? -1 : n[1] && !n[0] ? 1 : 0, home = w.owner < 0 ? 0 : w.owner ? 1 : -1;
      if (pull) w.hold = clamp(w.hold + pull * dt * (0.17 + 0.03 * Math.min(4, Math.max(n[0], n[1]))), -1, 1);
      else if (!n[0] && !n[1]) w.hold += clamp(home - w.hold, -dt * 0.15, dt * 0.15);
      w.busy = n[0] > 0 && n[1] > 0;
      const was = w.owner; if (w.owner === 0 && w.hold > 0 || w.owner === 1 && w.hold < 0) w.owner = -1;
      if (Math.abs(w.hold) === 1) w.owner = w.hold < 0 ? 0 : 1;
      if (w.owner !== was && w.owner >= 0) g.fx.push({ type: 'well', x: w.x, y: w.y, t: 1, team: w.owner });
    }
  }
  // 눈보라: 화로 곁에 있는 주인 편만 추위를 타지 않고, 화로는 언제나 주인 편을 조금씩 낫게 한다
  function thinkStorm(g, dt) {
    const st = g.map.storm, before = g.stormWait;
    if (g.stormT > 0) { if ((g.stormT -= dt) <= 0) { g.stormT = 0; g.stormWait = st.every - st.dur; g.fx.push({ type: 'storm', phase: 'end', x: W / 2, y: LANE_Y, t: 0.5, team: 2 }); } }
    else if ((g.stormWait -= dt) <= 0) { g.stormT = st.dur; g.stormN++; g.fx.push({ type: 'storm', phase: 'start', x: W / 2, y: LANE_Y, t: 0.5, team: 2, first: g.stormN === 1 }); }
    else if (before > st.warn && g.stormWait <= st.warn) g.fx.push({ type: 'storm', phase: 'warn', x: W / 2, y: LANE_Y, t: 0.5, team: 2, first: !g.stormN });
    for (const e of g.ents) {
      const warm = g.wells.some((w) => w.owner === e.team && len(e.x - w.x, e.y - w.y) < WARM); e.cold = g.stormT > 0 && !warm && powerOf(g, e.team) !== 'warden';
      if (warm && living(e) && !isBuilding(e)) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.012 * dt);
    }
  }
  /* 궤도포: 때가 되면 발전기를 더 많이 쥔 쪽을 위해 쏜다. 같으면 침묵하고 다음 때를 기다린다 */
  const powered = (g) => { const n = [0, 1].map((t) => g.wells.filter((w) => w.owner === t).length); return n[0] > n[1] ? 0 : n[1] > n[0] ? 1 : 2; };
  function cannonAim(g, team) {
    if (g.rules.horde && !team) { const all = g.ents.filter((e) => e.team === 1 && e.kind === 'unit' && living(e)), crowd = (e) => all.filter((o) => dist(o, e) < g.map.cannon.r).length; let best = null, n = 0; for (const e of all) { const k = crowd(e); if (k > n) { n = k; best = e; } } return best; } // 방어전: 부술 탑이 없으니 가장 몰린 곳
    return g.forts.find((f) => f.team !== team && f.kind === 'tower' && living(f) && vulnerable(g, f)) || g.forts.find((f) => f.team !== team && f.kind === 'core' && living(f));
  }
  function thinkCannon(g, dt) {
    const c = g.map.cannon, before = g.cannonT; g.cannonT = Math.max(0, g.cannonT - dt); if (before > c.warn && g.cannonT <= c.warn) g.fx.push({ type: 'cannon', phase: 'warn', x: W / 2, y: LANE_Y, t: 0.5, team: 2, first: !g.cannonN });
    if (g.cannonT > 0) return; const team = powered(g), to = team < 2 ? cannonAim(g, team) : null; if (team < 2 && !to) return; // 쏠 데가 없으면 장전한 채 기다린다
    g.cannonT = c.every; g.cannonN++; if (!to) { g.fx.push({ type: 'cannon', phase: 'idle', x: W / 2, y: LANE_Y, t: 0.5, team: 2 }); return; }
    g.sides[team].stats.shots++; g.pending.push({ team, look: 'cannon', cannon: true, x: to.x, y: to.y, t: c.aim, t0: c.aim, radius: c.r, dmg: c.hit + g.t * 0.25 }); g.log.push({ t: g.t, type: 'cannon', team: 1 - team, by: team }); g.fx.push({ type: 'cannon', phase: 'aim', x: to.x, y: to.y, t: c.aim, team });
  }
  // 용암 분출: 한쪽 길에 세 군데, 2.4초 전에 예고한다
  function erupt(g) {
    g.ventT += g.rules.ventEvery || 34; g.ventN++;
    const L = g.map.lake || { x: W / 2, y: LANE_Y, rx: 900 }, pathY = g.map.pathY || 60, side = rand(g) < 0.5 ? -1 : 1, mid = L.x + (rand(g) - 0.5) * L.rx * 0.9;
    for (let i = -1; i <= 1; i++) g.pending.push({ t: 2.4 + Math.abs(i) * 0.25, t0: 2.4 + Math.abs(i) * 0.25, team: 2, x: mid + i * 118, y: L.y + side * (pathY + (rand(g) - 0.5) * 30), radius: 54, dmg: 130 + g.t * 0.35, stun: 0 });
    g.fx.push({ type: 'vent', x: mid, y: L.y + side * pathY, t: 2.4, team: 2, first: g.ventN === 1, side });
  }

  /* ---- 무한 방어 ---- */
  // n번째 물결에 오는 것: 네 가지가 돌아가고, 다섯 번째마다 결전 병기가 이끈다
  function hordePlan(g, n) {
    const f = g.sides[1].f, boss = n % HORDE.boss === 0, kind = HORDE.kinds[(n - 1 - Math.floor((n - 1) / HORDE.boss)) % HORDE.kinds.length], big = boss ? 1 + Math.floor(n / 15) : 0;
    return { n, boss, big, mix: boss ? HORDE.kinds[3].mix : kind.mix, name: boss ? `${f.finisher.name}${big > 1 ? ko` ${big}기` : ''}` : kind.name };
  }
  function hordeWave(g) {
    const n = g.waveN, s = g.sides[1], plan = hordePlan(g, n), k = HORDE.power[g.difficulty] || 1, hp = (1 + 0.04 * (n - 1)) * even(Math.pow(1.03, n - 1) * Math.pow(k, 0.8)), dmg = (1 + 0.035 * (n - 1)) * even(Math.pow(k, 0.4)); // 난이도는 수보다 단단함으로: 수가 늘면 광석도 늘어 오히려 쉬워진다
    const budget = (60 + 66 * n) * Math.sqrt(k); let left = budget * (plan.boss ? 0.55 : 1), i = 0; const crowd = g.ents.filter((e) => e.team === 1 && e.kind === 'unit' && living(e)).length, cap = Math.max(8, Math.min(30, 60 - crowd)), list = [];
    while (left > 0 && list.length < cap) { const u = s.f.units[weighted(g, plan.mix)]; for (let c = 0; c < (u.count || 1); c++) list.push(u); left -= u.cost; }
    for (let c = 0; c < (g.rules.wave || 0); c++) list.push(s.f.units[0]);
    const extra = left > 0 ? 1 + left / budget : 1; // 자리가 모자라 못 나온 몫만큼 튼튼해진다
    for (let c = 0; c < plan.big; c++) list.unshift(s.f.finisher);
    for (const u of list) {
      const big = u === s.f.finisher, e = spawnUnit(g, 1, u, BASE_X[1] - 80 - (i % 6) * 22, LANE_Y + ((i * 47) % 150) - 75), m = hp * extra * (big ? 0.04 + 0.06 * n : 1); i++;
      e.maxHp *= m; e.hp *= m; e.maxSh *= m; e.sh *= m; e.dmg *= dmg; e.bounty = Math.round(e.bounty * 0.8);
      if (big) g.fx.push({ type: 'finisher', x: e.x, y: e.y, t: 0.5, team: 1, id: e.id, name: u.name, quiet: true });
    }
    g.fx.push({ type: 'horde', x: BASE_X[1], y: LANE_Y, t: 0.5, team: 1, n, name: plan.name, boss: plan.boss });
    if (lastWave(g)) awaken(g);
    if (n % HORDE.cards === 2) offerCards(g, g.cardN++);
  }

  // 물결이 온 지 5초가 지나고 적이 셋 이하로 남으면 다음 물결을 일찍 부를 수 있다. 남은 시간만큼 광석을 더 받는다
  const callGold = (t) => Math.round(t * 3), attackers = (g) => g.ents.filter((e) => e.team === 1 && e.kind === 'unit' && !PROPS[e.type] && living(e)).length;
  const lastWave = (g) => !!g.rules.hold && g.waveN >= g.rules.hold, callable = (g) => !!g.rules.horde && g.waveN > 0 && g.waveT > 2 && g.waveT <= HORDE.every - 5 && !lastWave(g) && attackers(g) <= 3;

  function spawnWave(g) {
    g.waveN++;
    const horde = g.rules.horde, grow = 1 + g.waveN * 0.04 + (horde ? 0 : Math.max(0, g.t - 480) / 160); // 8분 이후 총력전
    if (horde) hordeWave(g);
    for (let team = 0; team < (horde ? 1 : 2); team++) {
      const s = g.sides[team], d = dirOf(team);
      const melee = { id: 'drone', hp: 190 * grow, dmg: 13 * grow, range: 24, atk: 1.0, spd: 58, armor: 'light', r: 9, cost: 60 };
      const ranged = { id: 'drone2', hp: 120 * grow, dmg: 17 * grow, range: 140, atk: 1.3, spd: 58, armor: 'light', r: 8, cost: 60 };
      for (let i = 0; i < 3 + (s.mods.wave || 0) + (g.rules.wave || 0); i++) spawnUnit(g, team, melee, BASE_X[team] + d * (100 - i * 6), LANE_Y - 45 + (i % 3) * 45 + (i > 2 ? 22 : 0));
      for (let i = 0; i < 2 + (s.buffT > 0 ? 2 : 0) + (s.mods.waveR || 0); i++) spawnUnit(g, team, ranged, BASE_X[team] + d * 55, LANE_Y - 30 + i * 30);
    }
  }

  /* ---- AI ---- */
  function weighted(g, list) { let r = rand(g) * list.reduce((a, b) => a + b, 0); for (let i = 0; i < list.length; i++) if ((r -= list[i]) < 0) return i; return list.length - 1; }
  const room = (g, s, u) => (u.cap ? u.cap - g.ents.filter((e) => e.team === s.team && e.type === u.id && living(e)).length : Infinity); // 공성 병과를 더 세울 수 있는 수
  // 전장을 보고 다음에 뽑을 병력을 고른다. 실력이 좋을수록 상황에 맞춘다
  function pickUnit(g, team) {
    const s = g.sides[team], d = dirOf(team), foes = g.ents.filter((e) => e.team === 1 - team && living(e) && e.kind === 'unit'), mine = g.ents.filter((e) => e.team === team && living(e) && e.kind === 'unit');
    const heavy = foes.filter((e) => e.armor === 'heavy').length, light = foes.length - heavy, invade = foes.filter((e) => (e.x - W / 2) * d < -250).length, fort = g.forts.filter((f) => f.team !== team && f.hp > 0 && vulnerable(g, f))[0];
    const count = {}, paid = foes.filter((e) => MATCH[e.type]); for (const e of paid) count[e.type] = (count[e.type] || 0) + 1; const top = Object.keys(count).sort((a, b) => count[b] - count[a])[0], rival = count[top] >= 3 && count[top] * 2 >= paid.length ? MATCH[top][s.key] : ''; // 물결의 병사를 빼고, 한 병과로 몰려오면 맞서는 병과
    const siege = !!fort && mine.some((e) => Math.abs(e.x - fort.x) < 620), w = s.f.units.map((u, i) => {
      let k = STYLES[s.style].units[i]; if (room(g, s, u) <= 0) return 0;
      const like = (v) => { k *= Math.max(0.05, 1 + (v - 1) * s.diff.skill); };
      if (u.id === rival) like(1.8);
      if (mine.length >= 3 && !mine.some((e) => e.type === u.id)) like(1.6); // 혼성 편제를 채운다
      if (u.splash && light >= 5) like(light >= 8 ? 2.6 : 1.8);
      if (u.vsHeavy && heavy >= 3) like(2.6);
      if (u.vsBuilding) like(invade > 3 ? 0.3 : siege ? 2 : 0.8);
      if (invade > 3 && u.cd <= 6) like(1.5);
      if (mine.length < 4 && i === 2) k *= 0.2;
      const lv = rankOf(s, u.id), left = lv < 2 ? needOf(s, u, lv + 1) - (s.buys[u.id] || 0) : 99; if (left <= 2) like(1.7); // 승급이 코앞이다
      return k;
    });
    return weighted(g, w);
  }
  function pickTower(g, team, slots) {
    const s = g.sides[team], light = g.ents.filter((e) => e.team === 1 - team && e.kind === 'unit' && e.armor === 'light' && living(e)).length, slow = slots.some((q) => q.ent && q.ent.slow_);
    return weighted(g, s.f.towers.map((t) => (t.splash ? 1 + (light > 5 ? 1.6 : 0) * s.diff.skill : t.slow ? (slow ? 0.25 : 0.9) : 1.2)));
  }
  function thinkAI(g, team) {
    const s = g.sides[team], h = s.hero, d = dirOf(team), enemy = g.sides[1 - team];
    const skill = s.diff.skill;
    const foes = g.ents.filter((e) => e.team === 1 - team && living(e));
    const mine = g.ents.filter((e) => e.team === team && living(e));
    const invaders = foes.filter((e) => !isBuilding(e) && (e.x - W / 2) * d < -250);

    const st = STYLES[s.style], slots = g.slots.filter((sl) => sl.team === team);
    const turrets = slots.filter((sl) => sl.ent).length;
    const wantTurrets = Math.min(slots.length, st.towers[0] + Math.floor(g.t / st.towers[1]) + (invaders.length > 5 ? 1 : 0));
    const kit = nextGear(g, s), price = kit < 0 ? 0 : gearCost(s, kit), calm = invaders.length < 4; const dig = s.eco < st.eco[0] && g.t > s.eco * st.eco[1]; if (price && calm && g.t > 60 && !dig) command(g, team, { type: 'gear', i: kit }); // 채굴을 올릴 때가 가까우면 장비보다 먼저
    if (g.rules.horde && team) s.push = false; // 무한 방어의 적은 물결로만 오고 지휘관만 생각한다
    else if (s.eco < st.eco[0] && g.t > 20 + s.eco * st.eco[1] && invaders.length < 4) command(g, team, { type: 'eco' });
    else if (turrets < wantTurrets && !(team && s.diff.lift && turrets && invaders.length > 5)) { // 신병은 몰리면 포탑보다 병력을 먼저 부른다
      const front = slots.filter((sl) => !sl.ent && g.ents.some((t) => t.team === team && t.kind === 'tower' && living(t) && Math.abs(t.x - sl.x) < 320));
      const sl = front[front.length - 1] || slots.find((x) => !x.ent);
      if (sl) command(g, team, { type: 'build', slot: sl.id, i: pickTower(g, team, slots) });
    } else if (g.t > st.arms && s.atkUp < Math.floor(g.t / st.arms)) command(g, team, { type: 'weapon' });
    else {
      const up = slots.find((sl) => sl.ent && sl.ent.lv < 3);
      if (up && rand(g) < (st.towers[0] > 1 ? 0.24 : 0.12)) command(g, team, { type: 'upgradeTower', slot: up.id });
      // 모으는 성향은 광석을 쌓았다가 한꺼번에 내보낸다. 밀리는 중이면 바로 쓴다
      if (st.sync) s.push = invaders.length > 3 || g.waveT < 8 || g.waveT > 21 || s.gold > 420; // 물결과 함께 몰려간다
      else if (!st.save || invaders.length > 3 || s.gold >= st.save + g.t * 0.25) s.push = true; else if (s.gold < 110) s.push = false;
      if (st.save && s.gold > 150 && (g.stormT > 4 || g.stormWait < 3)) s.push = true; // 눈보라가 치면 탑이 짧아지니 모아 둔 병력을 푼다
      const fin = s.f.finisher; // 결전 병기는 밀리지 않을 때 광석을 모아 뽑는다
      if (finisherReady(g, s) && !(s.unitCd[fin.id] > 0) && invaders.length <= 5) { if (command(g, team, { type: 'unit', i: 3 })) s.want = null; else if (s.gold > unitCost(s, fin) * 0.35) s.push = false; }
      const ease = team && (g.rules.lesson || s.diff); if (ease && (g.t < (ease.rest || 0) && invaders.length < 4 || (ease.most && mine.filter((e) => e.kind === 'unit' && e.type !== 'drone' && e.type !== 'drone2').length >= ease.most + (invaders.length > 3 ? 4 : 0)))) s.push = false; // 쉬운 난이도: 배울 틈을 준다
      if (price && calm && (h.dead || h.retreat) && s.gold > price * 0.4) s.push = false; // 돌아온 김에 장비 값을 모은다
      if (s.push) {
        if (s.want == null || room(g, s, s.f.units[s.want]) <= 0 || invaders.length > 3 || rand(g) < 0.1) s.want = pickUnit(g, team);
        if (command(g, team, { type: 'unit', i: s.want })) s.want = null;
      }
    }

    // 갈림길: 적이 적은 쪽으로 몰아가거나 고르게 나눈다
    if (g.map.lake && rand(g) < 0.04) {
      const n = (v) => foes.filter((e) => e.kind === 'unit' && Math.sign(e.y - LANE_Y) === v).length;
      command(g, team, { type: 'path', v: rand(g) < skill * 0.6 ? (n(-1) < n(1) ? -1 : 1) : 0 });
    }

    if (h.dead || h.recallT > 0) return;
    const hpf = h.hp / h.maxHp;
    const eh = enemy.hero;
    const near = (r, f) => foes.filter((e) => dist(e, h) < r && visibleTo(g, team, e) && (!f || f(e)));
    const danger = near(280, (e) => !isBuilding(e));

    // 뛰어들어도 되는 곳: 적 건물의 사거리 밖이고, 곁에 적이 너무 많지 않다
    const safe = (p) => !foes.some((e) => isBuilding(e) && dist(e, p) < e.range + 20) && foes.filter((e) => !isBuilding(e) && dist(e, p) < 120).length <= 3 + mine.filter((e) => e.kind === 'unit' && dist(e, p) < 160).length;
    // 스킬
    s.f.hero.skills.forEach((sk, i) => {
      if (h.skillCd[i] > 0 || h.level < (sk.minLv || 1) || rand(g) > skill * 0.6) return;
      const heroNear = !eh.dead && dist(eh, h) < (sk.range || 200) && visibleTo(g, team, eh);
      const pool = near((sk.range || 200) * 0.9, (e) => e.kind === 'unit');
      const crowd = (e) => pool.filter((o) => dist(o, e) < (sk.radius || 60)).length, aim = heroNear ? eh : skill > 0.5 && pool.length > 1 ? pool.reduce((a, b) => (crowd(b) > crowd(a) ? b : a)) : pool[0];
      if (sk.type === 'heal' && hpf < 0.6) command(g, team, { type: 'skill', i });
      else if (sk.type === 'haste' && danger.length > 1) command(g, team, { type: 'skill', i });
      else if (sk.type === 'shield' && danger.length > 1) command(g, team, { type: 'skill', i });
      else if (sk.type === 'summon' && (heroNear || pool.length > 3)) command(g, team, { type: 'skill', i });
      else if (sk.type === 'dash') {
        if (hpf < 0.3 && danger.length) command(g, team, { type: 'skill', i, x: h.x - d * 300, y: h.y });
        else if (sk.dmg && hpf > 0.6 && heroNear && eh.hp / eh.maxHp < 0.5 && safe(eh)) command(g, team, { type: 'skill', i, x: eh.x, y: eh.y });
        else if (sk.reset && hpf > 0.45) { const weak = pool.find((e) => e.hp + e.sh < (sk.dmg + sk.up * (h.level - 1)) && dist(e, h) < sk.range && safe(e)); if (weak) command(g, team, { type: 'skill', i, x: weak.x, y: weak.y }); }
      } else if (sk.type === 'hook') { const tgt = heroNear && hpf > 0.4 ? eh : pool.find((e) => dist(e, h) > 90); if (tgt) command(g, team, { type: 'skill', i, x: tgt.x, y: tgt.y }); }
      else if (sk.type === 'mark') { if (aim && (heroNear || crowd(aim) > 1)) command(g, team, { type: 'skill', i, x: aim.x, y: aim.y }); }
      else if (sk.type === 'rally') { if (danger.length > 1 && mine.filter((e) => e.kind === 'unit' && dist(e, h) < sk.radius).length > 2) command(g, team, { type: 'skill', i }); }
      else if (sk.type === 'smoke') { const shot = foes.some((e) => isBuilding(e) && e.range && dist(e, h) < e.range + 60), pack = mine.filter((e) => e.kind === 'unit' && dist(e, h) < 150); if (hpf < 0.4 && danger.length) command(g, team, { type: 'skill', i, x: h.x - d * 40, y: h.y }); else if (pack.length > 2 && (shot || danger.length > 3)) command(g, team, { type: 'skill', i, x: pack[0].x, y: pack[0].y }); }
      else if (sk.type === 'bloom') { const sore = mine.filter((e) => !isBuilding(e) && dist(e, h) < sk.range && e.hp < e.maxHp * 0.65); if (sore.length > 2 || hpf < 0.55) { const to = hpf < 0.55 ? h : sore[0]; command(g, team, { type: 'skill', i, x: to.x, y: to.y }); } }
      else if (sk.type === 'wall') { if (danger.length > 2 || (hpf < 0.45 && danger.length)) command(g, team, { type: 'skill', i, x: h.x + d * 90, y: h.y }); }
      else if (sk.type === 'decoy') { if (danger.length && (hpf < 0.55 || danger.some((e) => dist(e, h) < 90))) command(g, team, { type: 'skill', i, x: danger[0].x, y: danger[0].y }); }
      else if (sk.type === 'pull') { if (aim && (heroNear || crowd(aim) > 2)) command(g, team, { type: 'skill', i, x: aim.x, y: aim.y }); }
      else if (sk.type === 'sentry') { if (heroNear || pool.length > 1) command(g, team, { type: 'skill', i, x: h.x + d * 60, y: h.y }); }
      else if (sk.type === 'mode' || sk.type === 'storm') { if ((heroNear && dist(eh, h) < 170) || near(sk.radius || 160, (e) => e.kind === 'unit').length > 3) command(g, team, { type: 'skill', i }); }
      else if (sk.type === 'guard') { if (danger.length > 1 && h.hitT < 0.6 && hpf < 0.85) command(g, team, { type: 'skill', i }); }
      else if (sk.type === 'stealth') { if ((hpf < 0.35 && danger.length) || (hpf > 0.6 && !eh.dead && dist(eh, h) < 420 && dist(eh, h) > h.range)) command(g, team, { type: 'skill', i }); }
      else if ((sk.type === 'line' || sk.type === 'area' || sk.type === 'zone' || sk.type === 'drop' || sk.type === 'grove' || sk.type === 'rain') && aim && (heroNear || pool.length > 2)) {
        command(g, team, { type: 'skill', i, x: aim.x, y: aim.y });
      }
    });

    // 이동
    const zone = g.pending.concat(g.zones.filter((z) => z.dps || z.pull).map((z) => ({ team: z.team, x: z.x, y: z.y, radius: z.r }))).find((p) => p.team !== team && len(h.x - p.x, h.y - p.y) < p.radius + 30);
    if (zone && rand(g) < skill) { const away = Math.abs(h.x - zone.x) < 6 ? -d : Math.sign(h.x - zone.x); command(g, team, { type: 'move', x: zone.x + away * (zone.radius + 70), y: h.y }); return; }
    if (h.wake) { // 각성하면 물러나지 않고 본진 앞을 지키며, 다가온 지휘관부터 덮친다. 방어전에서는 우리 본진까지 온다
      const reachX = g.rules.horde ? 1e9 : 900, ours = (e) => Math.abs(e.x - BASE_X[team]) < reachX && canHit(g, h, e), to = !eh.dead && dist(eh, h) < 460 && ours(eh) ? eh : near(460, (e) => ours(e) && (!isBuilding(e) || g.rules.horde)).sort((a, b) => dist(a, h) - dist(b, h))[0];
      if (to) command(g, team, { type: 'attack', id: to.id }); else command(g, team, { type: 'move', x: g.rules.horde ? h.x + d * 200 : BASE_X[team] + d * 330, y: LANE_Y }); return;
    }
    const home = { x: BASE_X[team] + d * 80, y: LANE_Y };
    if (hpf < (price && calm && s.gold >= price ? 0.55 : st.brave) || (h.retreat && hpf < 0.85)) {
      h.retreat = true;
      if (dist(h, home) < 120) return;
      if (!danger.length && Math.abs(h.x - home.x) > 700) command(g, team, { type: 'recall' });
      else command(g, team, { type: 'move', x: home.x, y: home.y });
      return;
    }
    h.retreat = false;
    const threat = !doomed(g) && foes.find((e) => (e.kind === 'tower' || e.kind === 'core' || e.kind === 'turret') && dist(e, h) < e.range + 40 && vulnerable(g, e));
    const tanks = threat ? mine.filter((e) => e.kind === 'unit' && dist(e, threat) < threat.range).length : 0;
    if (threat && (tanks < 2 || h.aggroT > 0 && hpf < 0.6)) { command(g, team, { type: 'move', x: threat.x - d * (threat.range + 110), y: LANE_Y }); return; }

    const boss = g.ents.find((e) => e.kind === 'boss' && living(e));
    if (boss && hpf > 0.75 && h.level >= st.boss && !invaders.length && (eh.dead || rand(g) < (st.boss < 5 ? 0.35 : 0.15) || h.order && h.order.id === boss.id)) {
      command(g, team, { type: 'attack', id: boss.id }); return;
    }
    if (!eh.dead && dist(eh, h) < h.range + 130 && visibleTo(g, team, eh) && hpf > eh.hp / eh.maxHp + (s.style === 'hunter' ? -0.08 : 0.1 - skill * 0.1) && !threat) {
      command(g, team, { type: 'attack', id: eh.id }); return;
    }
    // 궤도포가 곧 쏠 때인데 발전기가 모자라면, 막고 선 적이 많지 않은 한 가까운 발전기부터 뒤집는다
    if (g.map.cannon && g.cannonT < 24 && hpf > 0.5 && powered(g) !== team && rand(g) < skill + 0.2) {
      const w = g.wells.filter((q) => q.owner !== team && Math.abs(q.x - h.x) < 900 && safe(q)).sort((a, b) => dist(a, h) - dist(b, h))[0]; if (w) { if (dist(w, h) > 40) { command(g, team, { type: 'move', x: w.x, y: w.y }); return; } }
    }
    const low = near(h.range + 80, (e) => e.kind === 'unit' && e.hp < h.dmg * 1.1)[0];
    if (low && rand(g) < skill) { command(g, team, { type: 'attack', id: low.id }); return; }
    if (threat) { command(g, team, { type: 'attack', id: threat.id }); return; }
    const prey = doomed(g) && near(h.range + 200, (e) => isBuilding(e) && vulnerable(g, e))[0];
    if (prey) { command(g, team, { type: 'attack', id: prey.id }); return; }

    // 빼앗을 만한 광맥 거점이 가까우면 들른다
    const well = !invaders.length && hpf > 0.5 && g.wells.filter((w) => w.owner !== team && (w.x - h.x) * d < 520 && (w.x - h.x) * d > -260 && !near(330, (e) => !isBuilding(e) && len(e.x - w.x, e.y - w.y) < 260).length).sort((a, b) => dist(a, h) - dist(b, h))[0];
    if (well && g.ents.some((e) => e.team === team && e.kind === 'unit' && (e.x - well.x) * d > -260)) { command(g, team, { type: 'move', x: well.x, y: well.y }); return; }
    // 아군 선두 뒤를 따라간다
    let front = null;
    for (const e of mine) if (e.kind === 'unit' && e.spd > 0 && (!front || (e.x - front.x) * d > 0)) front = e;
    if (invaders.length > 2) {
      const t = invaders.reduce((a, b) => ((a.x - b.x) * d < 0 ? a : b));
      command(g, team, { type: 'move', x: t.x - d * (h.range * 0.7), y: t.y });
    } else {
      const x = front ? front.x - d * (h.range > 100 ? 90 : 30) : BASE_X[team] + d * 650;
      command(g, team, { type: 'move', x, y: (g.map.lake && front ? front.y : LANE_Y) + (h.range > 100 && !g.map.lake ? 40 : 0) });
    }
  }

  // 전선 위치: 양쪽에서 가장 앞선 병사의 가운데. 0 은 우리 본진, 1 은 적 본진
  function trackLine(g) {
    const front = [0, 1].map((team) => {
      const d = dirOf(team), list = g.ents.filter((e) => e.team === team && living(e) && !isBuilding(e) && !PROPS[e.type]), units = list.filter((e) => e.kind === 'unit');
      return (units.length ? units : list).reduce((x, e) => ((e.x - x) * d > 0 ? e.x : x), BASE_X[team]);
    });
    const v = clamp(((front[0] + front[1]) / 2 - BASE_X[0]) / (BASE_X[1] - BASE_X[0]), 0, 1); g.line += (v - g.line) * 0.5; g.track.push({ t: g.t, v: g.line });
  }

  function step(g, dt) {
    if (g.over) return;
    g.t += dt; if ((g.trackT -= dt) <= 0) { g.trackT += 5; trackLine(g); }
    if (g.t >= END_T && !g.rules.horde) { // 최종 판정: 부순 탑 → 본진에 남은 체력 → 처치 수
      const v = g.sides.map((s) => s.stats.towers * 1e6 + g.forts.find((f) => f.team === s.team && f.kind === 'core').hp / 50 * 1e3 + s.stats.kills);
      g.over = { winner: v[0] >= v[1] ? 0 : 1, time: g.t, judged: true }; return;
    }
    // 방어전: 마지막 물결까지 모두 쓰러뜨리면 이긴다
    if (lastWave(g)) { g.waveT = HORDE.every; if (!attackers(g) && !g.sides[1].hero.wake) { g.over = { winner: 0, time: g.t, held: true }; return; } }
    for (const s of g.sides) { const on = mixed(g, s.team); if (on && !s.mix) g.fx.push({ type: 'mix', t: 0.1, team: s.team, x: s.hero.x, y: s.hero.y }); s.mix = on; }
    g.waveT -= dt;
    if (g.waveT <= 0) { g.waveT += g.rules.horde ? HORDE.every : 24; spawnWave(g); }

    if (!g.ents.some((e) => e.kind === 'boss' && living(e))) {
      g.bossT -= dt;
      if (g.bossT <= 0) {
        const d = GUARDIANS[g.map.guardian]; add(g, { team: 2, kind: 'boss', type: d.id, x: g.map.pit.x, y: g.map.pit.y, hp: d.hp + g.t * 3, dmg: d.dmg + g.t / 15, range: d.range, atk: d.atk, spd: d.spd, armor: 'heavy', r: 38, castT: 3.5 });
        g.fx.push({ type: 'banner', t: 3.5, team: 2, text: ko`${d.wake} 깨어났습니다 (전장 위쪽)` });
      }
    }

    const cardT = g.rules.cardT || CARD_T; if (!g.rules.horde && g.cardN < cardT.length && g.t >= cardT[g.cardN]) offerCards(g, g.cardN++);
    for (const s of g.sides) {
      if (s.isAI && s.offer && g.t - s.offer.t > 1) pickCard(g, s);
      s.gold += incomeRate(g, s) * dt;
      s.buffT = Math.max(0, s.buffT - dt);
      for (const k in s.unitCd) s.unitCd[k] = Math.max(0, s.unitCd[k] - dt);
      if (s.isAI) { s.aiT -= dt; if (s.aiT <= 0) { s.aiT = s.diff.think; thinkAI(g, s.team); } }
    }

    // 전장 붕괴: 건물이 점점 빨리 무너진다. 본진은 1 아래로는 저절로 내려가지 않는다
    const crumble = doomed(g) ? 0.002 + (g.t - COLLAPSE_T) * 0.00005 : 0;
    if (crumble) {
      if (!g.collapse) { g.collapse = true; g.fx.push({ type: 'banner', t: 4, team: 2, text: ko('전장 붕괴! 모든 건물이 무너져 내립니다') }); }
      for (const e of g.ents) if (isBuilding(e) && e.hp > 0) { e.hitT = 0; e.sh = 0; e.hp -= e.maxHp * crumble * (e.kind === 'turret' ? 2 : 1) * dt; if (e.kind === 'core') e.hp = Math.max(1, e.hp); else if (e.hp <= 0) kill(g, null, e); }
    }

    if (g.wells.length) thinkWells(g, dt);
    if (g.map.storm) thinkStorm(g, dt);
    if (g.map.cannon) thinkCannon(g, dt);
    if ((g.map.lake || g.rules.ventEvery) && (g.ventT -= dt) <= 0) erupt(g);

    for (const p of g.pending) {
      p.t -= dt;
      if (p.t > 0) continue;
      const src = p.cannon ? { team: p.team, kind: 'cannon', armor: 'building' } : { team: p.team, kind: p.team < 2 ? 'hero' : 'lava' }, hero = p.team < 2 && !p.cannon ? g.sides[p.team].hero : src, share = p.cannon && g.map.cannon;
      let hits = 0; for (const o of g.ents.filter((e) => e.team !== p.team && living(e) && !(p.team > 1 && isBuilding(e)) && len(e.x - p.x, e.y - p.y) < p.radius + e.r)) {
        hits++;
        if (p.stun && !isBuilding(o) && o.kind !== 'boss') o.stunT = p.stun;
        if (p.slow && !isBuilding(o) && !(o.slowT > 0 && o.slow > p.slow)) { o.slowT = 2; o.slow = p.slow; }
        if (p.burn) ignite(o, p.burn + g.t / 40, 3, p.team);
        if (p.push && !isBuilding(o)) { const s = (o.y - p.y) * p.ux - (o.x - p.x) * p.uy >= 0 ? 1 : -1; o.x = clamp(o.x - p.uy * s * p.push, 20, W - 20); o.y = clamp(o.y + p.ux * s * p.push, 40, H - 40); o.recallT = 0; }
        damage(g, hero.dead ? src : hero, o, share && isBuilding(o) ? o.maxHp * (o.kind === 'core' ? share.core : share.fort) : isBuilding(o) ? p.dmg * 0.3 : p.dmg);
      }
      if (p.tune && hits) for (let k = 0; k < 4; k++) hero.skillCd[k] = Math.max(0, hero.skillCd[k] - p.tune * Math.min(3, hits));
      if (p.leave) g.zones.push(Object.assign({ x: p.x, y: p.y }, p.leave));
      for (let n = 0; n < (p.drop || 0); n++) { const a = n / p.drop * Math.PI * 2; spawnUnit(g, p.team, g.sides[p.team].f.units[0], p.x + even(Math.cos(a)) * 42, clamp(p.y + even(Math.sin(a)) * 42, 40, H - 40)); }
      g.fx.push({ type: 'blast', x: p.x, y: p.y, r: p.radius, t: 0.45, team: p.team, look: p.look, wake: p.wake });
    }
    g.pending = g.pending.filter((p) => p.t > 0);
    if (g.zones.length) thinkZones(g, dt);

    g.wards = g.ents.filter((e) => e.ward);
    for (let i = 0; i < g.ents.length && !g.over; i++) {
      const e = g.ents[i];
      if (e.brood && living(e)) hatch(g, e, dt);
      if (e.kind === 'hero' && e.dead) {
        e.dead -= dt;
        if (e.dead <= 0) {
          e.dead = 0; e.hp = e.maxHp; e.sh = e.maxSh + (g.sides[e.team].mods.reviveSh || 0); e.stunT = 0; e.slowT = 0;
          e.x = BASE_X[e.team] + dirOf(e.team) * 90; e.y = LANE_Y;
        }
        continue;
      }
      if (!living(e)) continue;
      e.cool -= dt; e.hitT += dt; e.slowT -= dt; e.stunT -= dt; if (e.markT > 0) e.markT -= dt;
      if (e.dotT > 0) { e.dotT -= dt; damage(g, { team: e.dotTeam, kind: e.dotKind || 'dot' }, e, e.dot * dt); if (!living(e)) continue; }
      if (e.life && (e.life -= dt) <= 0) { if (e.boom) burst(g, e, e.x, e.y, 90, e.boom); e.hp = 0; e.gone = true; g.fx.push({ type: 'die', x: e.x, y: e.y, t: 0.5, team: e.team, r: e.r, id: e.id, kind: e.kind }); continue; } // 이동 포탑의 수명
      const key = e.team < 2 ? g.sides[e.team].key : null, m = e.team < 2 ? g.sides[e.team].mods : NONE;
      if (e.sh < e.maxSh && e.hitT > 5 - (m.shDelay && !isBuilding(e) ? m.shDelay : 0)) e.sh = Math.min(e.maxSh, e.sh + e.maxSh * 0.2 * dt);
      if (e.kind === 'unit') { if (e.hasteT > 0) e.hasteT -= dt; const sap = aura(g, e, 'sap'); if (sap && !PROPS[e.type]) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * sap * dt); }
      if (key === 'spore' && e.kind === 'unit') e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.032 * (1 + (m.regen || 0)) * dt);
      if (key === 'iron' && e.kind === 'turret' && e.hitT > 4 && !doomed(g)) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.012 * dt);
      if (m.repair && isBuilding(e) && !doomed(g)) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * m.repair * dt);
      if (e.kind === 'hero') {
        e.hasteT -= dt; e.aggroT -= dt; e.hideT -= dt; e.guardT -= dt; if (e.mode && (e.modeT -= dt) <= 0) endMode(e); if (e.wake) wakeCast(g, e, dt);
        const quick = powerOf(g, e.team) === 'keeper' ? 1.4 : 1; for (let k = 0; k < 4; k++) e.skillCd[k] = Math.max(0, e.skillCd[k] - dt * quick);
        const atHome = Math.abs(e.x - BASE_X[e.team]) < 190;
        if (!e.wake) e.hp = Math.min(e.maxHp, e.hp + (atHome ? e.maxHp * 0.18 : e.hitT > 5 ? e.maxHp * 0.012 : 2) * dt);
      }
      if (e.stunT > 0) continue;
      if (isBuilding(e)) thinkBuilding(g, e);
      else if (e.kind === 'unit') thinkUnit(g, e, dt);
      else if (e.kind === 'hero') thinkHero(g, e, dt);
      else thinkBoss(g, e, dt);
    }

    // 겹침 분리, 용암 밖으로 밀어내기
    const mob = g.ents.filter((e) => !isBuilding(e) && living(e));
    mob.sort((a, b) => a.x - b.x);
    for (let i = 0; i < mob.length; i++) for (let j = i + 1; j < mob.length && mob[j].x - mob[i].x < 72; j++) {
      const a = mob[i], b = mob[j];
      if (a.team !== b.team) continue;
      // 겹치면 세게, 그 밖에서는 모델이 뭉개져 보이지 않을 만큼 살살 벌린다(걷는 힘보다 약해서 싸움을 막지 않는다)
      const min = (a.r + b.r) * 0.8, wide = a.kind === 'unit' && b.kind === 'unit' && a.spd > 0 && b.spd > 0 ? min * 1.7 : min, dy = b.y - a.y, d = len(b.x - a.x, dy);
      if (d >= wide) continue;
      const push = Math.max(0, min - d) * 0.25 + (wide > min ? (wide - Math.max(d, min)) * 0.05 : 0), ny = d > 0.01 ? dy / d : 1, nx = d > 0.01 ? (b.x - a.x) / d : 0;
      a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
    }
    for (const w of mob) if (w.type === 'thornwall') for (const e of mob) { // 가시벽은 적의 길만 막는다
      if (e.team === w.team || e.kind === 'boss' || e.type === 'colossus') continue; const min = w.r + 8, dx = e.x - w.x, dy = e.y - w.y, d = len(dx, dy); if (d >= min) continue;
      const nx = d > 0.01 ? dx / d : 1, ny = d > 0.01 ? dy / d : 0; e.x += nx * (min - d); e.y += ny * (min - d);
    }
    for (const L of g.map.blocks) for (const e of mob) shore(L, e, Math.min(18, e.r));
    g.ents = g.ents.filter((e) => e.hp > 0 || e.kind === 'hero');
  }

  const GRADE_AT = [['SSS', 14000], ['SS', 11000], ['S', 9000], ['A', 7000], ['B', 5000], ['C', 3000], ['D', 1500], ['F', 0]];
  function rating(g) {
    if (!g.over) return null;
    const win = g.over.winner === 0, st = g.sides[0].stats, diff = DIFFICULTY[g.difficulty];
    const graded = (n) => { const score = Math.max(0, Math.round(n * diff.score)), grade = GRADE_AT.find((r) => score >= r[1])[0]; return { win, score, grade: !win && ['SSS', 'SS', 'S', 'A'].includes(grade) ? 'B' : grade }; };
    if (g.rules.hold) { // 방어전: 본진을 얼마나 지켰는지, 물결을 얼마나 일찍 불렀는지
      const core = g.forts.find((e) => e.team === 0 && e.kind === 'core'), part = Math.max(0, core.hp / core.maxHp);
      return graded((win ? 4500 + part * 3500 + Math.min(3000, g.early * 25) : g.waveN / g.rules.hold * 2500) + st.bosses * 300 + st.lastHits * 12 - st.deaths * 250);
    }
    if (g.rules.horde) { const wave = g.waveN; return { win: false, wave, grade: HORDE.grades.find((q) => wave >= q[1])[0], score: Math.round((wave * 400 + st.kills * 6 + st.lastHits * 10 + st.bosses * 300) * diff.score) }; }
    let score = win ? 5000 + Math.max(0, 900 - g.over.time) * 6 : Math.min(2000, g.over.time * 2);
    return graded(score + st.towers * 500 + st.bosses * 400 + st.lastHits * 12 - st.deaths * 250);
  }

  const api = { powered, text: () => rules.toString(), W, H, LANE_Y, BASE_X, createGame, step, command, rating, visibleTo, veiled, vulnerable, ecoCost, weaponCost, upgradeCost, incomeRate, damage, spawnUnit, rankOf, needOf, room, mixed, WELL_INCOME, CARD_T, COLLAPSE_T, END_T, spawnColossus, offerCards, kinOf, unitCost, canShop, gearCost, nextGear, towerCost, unitCd, skillCd, pickUnit, finisherReady, hordePlan, callable, lastWave, callGold, reach, WARM };
  if (typeof module !== 'undefined') module.exports = api; else root.NF_SIM = api;
})(typeof window !== 'undefined' ? window : globalThis);
