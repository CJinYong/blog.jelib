/* 최전선(1인칭) — 게임 규칙. 화면과 무관하며 Node에서도 실행된다. 단위: 미터, 적은 -Z에서 온다 */
(function (root) {
  'use strict';
  const { ko } = typeof module !== 'undefined' && module.exports ? require('./fps-lang.js') : root.NF_FPS_LANG;
  const C = typeof module !== 'undefined' ? require('./fps-cards.js') : root.NF_FPS_CARDS, PERKS = C.PERKS;
  const GOALS = typeof module !== 'undefined' ? require('./fps-goals.js') : root.NF_FPS_GOALS;
  const FOES = typeof module !== 'undefined' ? require('./fps-foes.js') : root.NF_FPS_FOES;
  const HARBOR = typeof module !== 'undefined' ? require('./fps-harbor.js') : root.NF_FPS_HARBOR;
  const GEARS = typeof module !== 'undefined' ? require('./fps-gear.js') : root.NF_FPS_GEAR;
  const DEP = typeof module !== 'undefined' ? require('./fps-depot.js') : root.NF_FPS_DEPOT;
  const OPS = typeof module !== 'undefined' ? require('./fps-ops.js') : root.NF_FPS_OPS;
  const CORE_Z = 12, HALF = 15, LANE = 11, START_CREDITS = 150;
  const STAGES = [{ towerZ: -46, spawnZ: -62 }, { towerZ: -80, spawnZ: -96 }, { towerZ: -112, spawnZ: -128 }, { towerZ: -134, spawnZ: -126, hive: true }];
  // 정예: 접두사에 따라 강해지고 보상이 크다
  const ELITES = {
    swift: { name: ko('신속'), hp: 1.3, spd: 1.55, color: '#4ee1ff' },
    armored: { name: ko('중갑'), hp: 2.8, spd: 0.85, color: '#ffd24a' },
    regen: { name: ko('재생'), hp: 1.8, spd: 1, color: '#3ddc84' },
  };
  const WAVES_PER_STAGE = 4, LAST_WAVE = STAGES.length * WAVES_PER_STAGE;
  const PADS = [[-13, -4], [13, -4], [-13, -24], [13, -24], [-13, -58], [13, -58], [-13, -92], [13, -92]];

  // 전장: 장애물은 이동과 탄환을 막고, 용암은 플레이어를 태우고 적을 늦춘다
  // giant: 거대 개체의 체력. 협곡은 피할 자리가 좁아 줄이고, 막는 것이 없거나 약점이 자주 드러나는 곳은 늘렸다
  const MAPS = {
    field: { name: ko('소행성 평원'), giant: 1.05, rocks: [], pools: [] },
    canyon: {
      name: ko('용암 협곡'), giant: 0.88,
      rocks: [[-6, -12, 1.8], [6.5, -30, 2], [-7, -52, 2], [5, -68, 1.8], [-5, -88, 2], [7, -104, 1.8]].map(([x, z, r]) => ({ x, z, r })),
      pools: [[7, -10, 3], [-7, -34, 3.2], [3, -46, 2.6], [-8, -72, 3], [6, -90, 3], [-4, -108, 2.8]].map(([x, z, r]) => ({ x, z, r })),
    },
    city: {
      name: ko('네온 도심'), giant: 1.15,
      // 바위 자리에는 석등, 웅덩이는 전기가 흐르는 빗물
      rocks: [[-4.5, -9, 1.1], [4.5, -9, 1.1], [-7, -38, 1.3], [7, -38, 1.3], [0, -58, 1.4], [-6, -78, 1.2], [6, -96, 1.2], [-5, -106, 1.2]].map(([x, z, r]) => ({ x, z, r })),
      pools: [[0, -24, 2.6], [8, -54, 3], [-8, -62, 3], [2, -86, 2.8]].map(([x, z, r]) => ({ x, z, r })),
    },
  };
  MAPS.harbor = HARBOR.MAP;
  const DIFF = {
    easy: { name: ko('신병'), hp: 0.7, dmg: 0.55, score: 0.6 },
    normal: { name: ko('정예'), hp: 1, dmg: 1, score: 1 },
    hard: { name: ko('영웅'), hp: 2.06, dmg: 1.93, score: 1.4 },
    nightmare: { name: ko('SSS 악몽'), hp: 2.45, dmg: 2.35, score: 2 },
  };
  const ENEMIES = {
    crawler: { hp: 42, spd: 4.0, dmg: 8, range: 1.7, rate: 1.0, h: 1.3, r: 0.75, xp: 7, cr: 5 },
    spitter: { hp: 65, spd: 2.5, dmg: 9, range: 19, rate: 2.2, h: 1.8, r: 0.8, xp: 11, cr: 8, shot: 15 },
    bomber: { hp: 38, spd: 5.2, dmg: 28, range: 1.8, rate: 1, h: 1.4, r: 0.75, xp: 10, cr: 8, boom: 4 },
    wisp: { hp: 50, spd: 3.0, dmg: 7, range: 17, rate: 1.8, h: 1.2, r: 0.75, xp: 12, cr: 9, shot: 19, fly: 2.8 },
    charger: { hp: 110, spd: 2.8, dmg: 24, range: 15, rate: 3.2, h: 1.9, r: 1.0, xp: 20, cr: 14, rush: 19 },
    ram: { hp: 330, spd: 1.7, dmg: 34, range: 2.6, rate: 1.6, h: 2.6, r: 1.5, xp: 34, cr: 25 },
    // 장막충: 주변 적을 감싸는 장막 — 밖에서 쏜 공격을 대부분 막는다. 플레이어를 쫓지 않고 코어로 기어간다
    // 철문게는 정면을 막고 느리게 돈다. 땅거미는 땅속으로 다니다 뒤에서 솟는다 (움직임은 fps-foes.js)
    gate: { hp: 185, spd: 1.9, dmg: 24, range: 3, rate: 2.2, h: 1.9, r: 1.15, xp: 30, cr: 20 },
    digger: { hp: 95, spd: 3.6, dmg: 11, range: 1.9, rate: 1.1, h: 1.5, r: 0.9, xp: 18, cr: 13 },
    // 얼음고둥은 껍데기에 숨어 미끄러지다 머리를 내밀고 고드름을 던진다. 폭발과 불, 탐조등에 껍데기가 깨진다 (fps-harbor.js)
    whelk: { hp: 105, spd: 2.4, dmg: 10, range: 18, rate: 2.4, h: 1.7, r: 1.0, xp: 22, cr: 15, shot: 17 },
    spike: { hp: 380, spd: 0, dmg: 0, range: 0, rate: 9, h: 3, r: 1.3, xp: 14, cr: 12 }, // 작전에서 배를 조이는 얼음 기둥
    veil: { hp: 120, spd: 2.2, dmg: 10, range: 2, rate: 1.4, h: 2.4, r: 1.0, xp: 30, cr: 22, veil: 6 },
    boss: { hp: 1500, spd: 1.35, dmg: 30, range: 24, rate: 2.6, h: 5.2, r: 2.4, xp: 200, cr: 150, shot: 15 },
  };
  // 무기마다 잘하는 상대가 다르다: 전격포는 흩어진 무리, 발사기는 뭉친 무리와 덩치, 레일건은 덩치와 거대 개체, 소총은 먼 곳과 머리, 산탄총은 코앞 (tools/fps-weapons.js)
  const WEAPONS = [
    { id: 'rifle', name: ko('돌격 소총'), lv: 1, dmg: 15, rate: 0.11, mag: 32, reload: 1.3, spread: 0.012, pellets: 1, auto: true },
    { id: 'shotgun', name: ko('분쇄 산탄총'), fit: ko('코앞의 적을 세게 밀어냅니다'), lv: 3, dmg: 19, rate: 0.7, mag: 7, reload: 1.7, spread: 0.075, pellets: 9, range: 26, pierce: 1, shove: 0.16, flare: 1.6 },
    { id: 'rail', name: ko('관통 레일건'), fit: ko('덩치와 거대 개체에 강합니다'), lv: 6, dmg: 215, rate: 1.05, mag: 5, reload: 2.0, spread: 0, pellets: 1, pierce: 9 },
    { id: 'rocket', name: ko('유성 발사기'), fit: ko('뭉친 떼에 강합니다'), lv: 9, dmg: 165, rate: 0.85, mag: 4, reload: 2.3, spread: 0.004, pellets: 1, rocket: 38 },
    { id: 'arc', name: ko('연쇄 전격포'), fit: ko('흩어진 떼에 강합니다'), lv: 12, dmg: 38, rate: 0.26, mag: 24, reload: 1.8, spread: 0.01, pellets: 1, range: 45, chain: 3, auto: true },
    // 특이점 중력닻: 피해는 작지만 적을 한 점에 모아 붙잡는다 (anchor = 탄속)
    { id: 'anchor', name: ko('특이점 중력닻'), fit: ko('적을 한곳에 모읍니다'), lv: 8, dmg: 60, rate: 1.4, mag: 3, reload: 2.4, spread: 0, pellets: 1, anchor: 30 },
  ];
  const SLOTS = WEAPONS.map((w, i) => i).sort((a, b) => WEAPONS[a].lv - WEAPONS[b].lv); // 화면의 칸과 숫자 키는 열리는 순서대로 놓는다
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (g) => {
    g.seed = (g.seed + 0x6D2B79F5) >>> 0;
    let t = Math.imul(g.seed ^ (g.seed >>> 15), g.seed | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // opt: { seed, map, difficulty } 자유 출격, { seed, op, night } 작전 지도의 작전 하나와 깊은 밤 (fps-ops.js)
  function createGame(opt) {
    const def = opt && opt.op ? OPS.byId(opt.op) : null; if (def) opt = { seed: opt.seed, map: def.map, night: opt.night };
    const g = {
      op: def ? OPS.state(def, opt.night) : null, t: 0, mapKey: (opt && MAPS[opt.map]) ? opt.map : 'field', recorded: null, seed: (opt && opt.seed) || 1, diffKey: (opt && opt.difficulty) || 'normal', nextId: 1,
      enemies: [], allies: [], wells: [], shots: [], strikes: [], hazards: [], pickups: [], endless: false, combo: 0, comboT: 0, bestCombo: 0, over_: 0, mends: 0, ev: [], queue: [], spawnT: 0,
      wave: 0, waveT: 5, stage: 0, over: null, choice: null, pendingLevels: 0,
      core: { hp: 1500, max: 1500, cool: 0 }, burnT: 0,
      pads: PADS.map((p, i) => ({ id: i, x: p[0], z: p[1], lv: 0, cool: 0, aim: 0 })),
      stats: { kills: 0, heads: 0, headHits: 0, deaths: 0, towers: 0, elites: 0, bosses: 0, built: 0, bought: 0, evos: 0, shatters: 0, tasks: 0, hpLost: 0, falls: 0, darkHits: 0, gear: 0, fixed: 0, flanks: 0, spent: 0, moths: 0, rays: 0, flips: 0, shells: 0, dazzles: 0, beam: 0, why: {}, foes: {}, arms: {} }, tool: null, hold: false, task: null,
      p: {
        x: 0, z: 4, y: 0, vy: 0, yaw: 0, pitch: 0, hp: 100, max: 100, sh: 50, maxSh: 50, hitT: 9, dead: 0,
        level: 1, xp: 0, credits: START_CREDITS, weapon: 0, last: -1, ammo: WEAPONS.map((w) => w.mag), rest: WEAPONS.map(() => 0), cool: 0, reloadT: 0,
        nadeCd: 0, dashCd: 0, dashT: 0, ult: 0, drone: 0, droneT: 0, perks: {}, evo: {}, arms: WEAPONS.slice(), ventT: 0, novaCd: 0, why: null, safe: 0, rise: null,
      },
    };
    g.seedOf = (n) => (((opt && opt.seed) || 1) + n * 7919) >>> 0; g.lot = { seed: g.seedOf(0) }; // 웨이브마다 따로 뽑는 운
    g.diff = DIFF[g.diffKey]; if (def) { g.stage = def.stage; const [hp, dmg] = OPS.power(def, g.op.night); g.diff = Object.assign({}, g.diff, { hp, dmg }); }
    g.map = MAPS[g.mapKey]; g.sites = GEARS.place(g.mapKey, g.map); DEP.start(g);
    g.solids = g.map.rocks.concat(g.sites.filter((s) => s.solid).map((s) => ({ x: s.x, z: s.z, r: s.solid }))); // 몸이 지나갈 수 없는 것
    g.tower = makeTower(g);
    if (def) { OP.begin(g); dry(g); }
    return g;
  }

  function makeTower(g) {
    const s = STAGES[g.stage];
    const hp = [1100, 1800, 2600, 4200][g.stage] * g.diff.hp * ((g.op && g.op.def.tower) || 1);
    return { x: 0, z: s.towerZ, hp, max: hp, open: false, cool: 2, hive: !!s.hive };
  }

  const perk = (g, id) => g.p.perks[id] || 0;
  const arm = (g, i) => g.p.arms[i]; // 진화를 반영한 무기
  const magSize = (g, i) => Math.round(arm(g, i).mag * (1 + 0.35 * perk(g, 'mag')));
  const dmgMul = (g) => (1 + 0.18 * perk(g, 'dmg')) * (1 + 0.02 * (g.p.level - 1)) * (g.p.ventT > 0 ? 1 + 0.25 * perk(g, 'vent') : 1);
  const xpNeed = (lv) => 50 + lv * 45;
  const weaponTier = (g) => (g.p.level >= 10 ? 3 : g.p.level >= 5 ? 2 : 1);
  const unlocked = (g, i) => (g.op && g.op.def.only != null ? g.op.def.only === i : g.p.level >= WEAPONS[i].lv);

  function ev(g, type, o) { g.ev.push(Object.assign({ type }, o)); }

  function gainXp(g, n) {
    const p = g.p;
    p.xp += n;
    while (p.xp >= xpNeed(p.level)) {
      const mk = weaponTier(g); p.xp -= xpNeed(p.level); p.level++; g.pendingLevels++;
      if (weaponTier(g) > mk) ev(g, 'banner', { kind: 'news', arm: true, text: ko`모든 무기가 Mk.${weaponTier(g)}로 승급. 재장전이 빨라집니다` });
      for (const w of WEAPONS) if (w.lv === p.level && unlocked(g, WEAPONS.indexOf(w))) ev(g, 'banner', { kind: 'news', arm: true, text: ko`새 무기 ${w.name}. ${w.fit}` });
      ev(g, 'level', {});
    }
    offer(g);
  }
  function offer(g) {
    if (g.choice || !g.pendingLevels) return;
    const out = deal(g);
    if (out.length) g.choice = out; else g.pendingLevels = 0;
  }
  const owns = (g) => (id) => unlocked(g, WEAPONS.findIndex((w) => w.id === id));
  // 작전이 꼭 보여 줄 카드(offer)가 남아 있으면 첫 칸에 넣는다. 배워야 할 것이 운에 달리지 않게 한다
  function deal(g, skip) {
    const out = C.deal(g.p, owns(g), () => rand(g), skip), want = g.op && !Object.keys(g.p.evo).length && (g.op.def.offer || []).find((id) => !(g.p.perks[id] >= (id === 'mag' ? 2 : 1)));
    if (want && out.length && !out.some((k) => k.id === want || k.tier === 'evo')) out[0] = PERKS.find((k) => k.id === want); return out;
  }
  const hints = (g, id) => C.hints(g.p, id, owns(g), (w) => WEAPONS.find((x) => x.id === w).lv);
  function learn(g, k) {
    const p = g.p;
    if (k.tier === 'evo') {
      const i = WEAPONS.findIndex((w) => w.id === k.weapon), full = p.ammo[i] >= magSize(g, i);
      p.evo[k.weapon] = k.id; p.arms[i] = Object.assign({}, WEAPONS[i], k.set, { name: k.name, tag: k.tag }); g.stats.evos++;
      if (full) p.ammo[i] = magSize(g, i);
      ev(g, 'evolve', { weapon: k.weapon, name: k.name });
      return;
    }
    p.perks[k.id] = perk(g, k.id) + 1;
    if (k.id === 'hp') { p.max += 30; p.hp = p.max; }
    if (k.id === 'shield') { p.maxSh += 30; p.sh = p.maxSh; }
    if (k.id === 'drone') p.drone++;
    if (k.id === 'turret') g.core.hp = Math.min(g.core.max, g.core.hp + 250);
    if (k.id === 'mag') p.ammo = WEAPONS.map((w, n) => magSize(g, n));
  }
  function choose(g, i) {
    const k = g.choice && g.choice[i];
    if (!k) return false;
    learn(g, k);
    g.choice = null; g.pendingLevels--; offer(g);
    return true;
  }

  // 웨이브가 지날수록 늘어나는 적 체력의 배율
  const growth = (n) => 1 + n * 0.13 + n * n * 0.018;
  const might = (g) => g.wave + (g.op ? g.op.deep : 0); // 작전은 짧은 대신 몇 웨이브만큼 더 센 적이 온다
  // 폭격 충전: 준 피해에 비례하지만, 무한 모드에서는 적 체력이 늘어난 만큼 나눠 폭격이 폭격을 부르지 않게 한다
  function charge(g, amount) { g.p.ult = Math.min(100, g.p.ult + amount / Math.max(1, growth(might(g)) / growth(LAST_WAVE))); }
  // lot: 운을 뽑는 곳. 웨이브로 오는 적은 싸움과 상관없이 정해진 운을 쓴다
  function spawnEnemy(g, type, x, z, lot) {
    const d = ENEMIES[type], late = g.op && g.op.night; lot = lot || g;
    const grow = growth(might(g));
    const variant = type === 'boss' ? g.op ? g.op.giant : FOES.bossOf(g.mapKey, g.wave, WAVES_PER_STAGE) : null;
    const hp = d.hp * g.diff.hp * grow * (type === 'boss' ? (1 + g.stage * 0.8) * (g.op ? g.op.def.giant || 1 : g.map.giant) : g.op ? 1 : g.map.tough || 1) * (variant === 'moth' ? FOES.MOTH.hp : variant === 'ray' ? HARBOR.RAY.hp : 1);
    const e = { id: g.nextId++, type, x, z, y: d.fly || 0, hp, max: hp, cool: rand(lot) * d.rate, h: d.h, r: d.r, lane: (rand(lot) - 0.5) * LANE * 1.6, dir: 0, sum: 6, stomp: 3, wind: 0, rush: 0, vx: 0, vz: 0, hitDone: false, enraged: false, nova: 1.5, elite: null, spd: 1, variant, shield: 0, shieldCd: 7, held: 0, veilOff: 0, burnT: 0, burnD: 0, burnTick: 0, chillT: 0, chill: 0, mark: 0, stunCd: 0, shatterCd: 0 };
    if (type !== 'boss' && type !== 'veil' && type !== 'spike' && g.wave >= (late ? OPS.NIGHT.from : 3) && rand(lot) < (late ? Math.min(OPS.NIGHT.top, 0.04 + OPS.NIGHT.elite + might(g) * 0.008) : Math.min(0.2, 0.04 + might(g) * 0.008))) makeElite(g, e, Object.keys(ELITES)[Math.floor(rand(lot) * 3)]);
    FOE.born(g, e);
    g.enemies.push(e);
    return e;
  }

  function makeElite(g, e, kind) {
    const k = ELITES[kind];
    e.elite = kind; e.spd = k.spd; e.hp = e.max = e.max * k.hp;
  }

  function startWave(g) {
    g.wave++;
    const n = g.wave, q = [];
    g.lot = { seed: g.seedOf(n) }; // 같은 씨앗이면 어떻게 싸우든 같은 적이 온다 (오늘의 작전)
    const add = (type, c) => { for (let i = 0; i < c; i++) q.push(type); };
    const gates = n >= 7 ? Math.min(6, Math.floor((n - 4) / 3)) : 0, digs = n >= 9 ? Math.min(6, Math.floor((n - 7) / 2)) : 0; // 7웨이브에 철문게, 9웨이브에 땅거미를 처음 만난다
    const ice = g.mapKey === 'harbor' ? (n >= 2 ? Math.min(6, 1 + Math.floor((n - 1) / 3)) : 0) : g.diffKey === 'nightmare' ? (n >= 14 ? 2 : n >= 10 ? 1 : 0) : g.diffKey === 'hard' && n >= 13 ? 1 : 0; // 얼음고둥은 항구에서 처음 만나고, 다른 전장에는 영웅과 악몽의 뒤쪽에만 섞인다
    add('crawler', 8 + Math.round(n * 2.2) - gates * 2 - digs * 2 - ice * 2); add('gate', gates); add(g.mapKey === 'harbor' ? 'whelk' : 'digger', digs); add('whelk', ice);
    if (n >= 2) add('spitter', 2 + Math.floor(n / 1.7));
    if (n >= 3) add('bomber', Math.floor(n / 2));
    if (n >= 5) add('wisp', Math.floor((n - 3) / 2));
    if (n >= 4) add('charger', Math.floor((n - 2) / 2.5));
    if (n >= 3) add('ram', Math.floor((n - 1) / 2.2) - Math.floor(gates / 2));
    for (let i = q.length - 1; i > 0; i--) { const j = Math.floor(rand(g.lot) * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; }
    if (n % WAVES_PER_STAGE === 0) q.splice(Math.floor(q.length / 2), 0, 'boss');
    // 장막충은 앞쪽에 끼워 넣어 뒤따르는 무리가 장막을 지나게 한다
    if (n >= 6) q.splice(2, 0, 'veil');
    g.queue = q; g.spawnT = 0;
    if (g.allies.length > 6) g.allies.splice(0, g.allies.length - 6);
    enlist(g, 110 + n * 8);
    ev(g, 'banner', { text: n % WAVES_PER_STAGE === 0 ? ko`웨이브 ${n} · 거대 개체가 옵니다` : ko`웨이브 ${n}` });
  }

  // 병사 셋을 보탠다. 저마다 설 자리가 따로 있어 겹쳐 보이지 않는다
  const POSTS = [-9, -7, 8.5, -10.4, -5.6, 7, -8, 10, 5.4];
  function enlist(g, hp) {
    hp *= DEP.body(g); const base = g.op ? Math.min(CORE_Z - 4, g.op.def.z + 8) : CORE_Z - 4; if (g.op && g.allies.length > 6) g.allies.splice(0, g.allies.length - 6);
    for (let i = 0, n = 0; i < POSTS.length && n < 3; i++) {
      if (g.allies.some((a) => a.post === i)) continue;
      n++; hp = Math.round(hp); g.allies.push({ id: g.nextId++, post: i, x: POSTS[i], z: base + Math.floor(i / 3) * 0.6, hp, max: hp, cool: rand(g), dir: 0 });
    }
  }

  /* ---- 장막: 장막 안의 적은 장막 밖(from)에서 온 공격을 대부분 막는다 ---- */
  const VEIL_PASS = 0.15;
  const veiled = (g, e, from) => g.enemies.some((v) => {
    const r = ENEMIES[v.type].veil;
    return !!r && v.hp > 0 && v.veilOff <= 0 && Math.hypot(e.x - v.x, e.z - v.z) <= r && Math.hypot(from.x - v.x, from.z - v.z) > r;
  });

  /* ---- 피해 ---- */
  // src: gun(내 총), boom(내 폭발), blast(연쇄 폭발), burn, turret, drone, ally, core. 내 공격만 상태 이상을 건다
  // head 는 머리 명중, crit 은 치명타. 둘 다 크게 보여 주지만 약점 처치와 보호막 관통은 머리만 된다
  function hitEnemy(g, e, dmg, head, noBlast, from, src, crit) {
    if (e.hp <= 0 || e.under) return;
    const blockedByVeil = !!from && veiled(g, e, from);
    if (blockedByVeil) dmg *= VEIL_PASS;
    if (e.shield > 0 && !head) dmg *= 0.2;
    if (e.lit > 0) dmg *= HARBOR.LIGHT.hurt + 0.1 * (g.gearLv || 0); // 탐조등 빛 속에서는 더 크게 다친다
    const guard = FOE.guard(g, e, from, src), stopped = blockedByVeil || guard < 0.4; dmg *= guard; // 날개나 방패로 튕겨 낸다
    const mine = src === 'gun' || src === 'boom';
    if (mine && e.hp < e.max * 0.3) dmg *= 1 + 0.4 * perk(g, 'exec');
    if (e.mark > 0 && (src === 'turret' || src === 'drone' || src === 'ally')) dmg *= 1 + 0.5 * perk(g, 'link');
    e.hp -= dmg;
    charge(g, dmg * 0.021);
    ev(g, 'hit', { id: e.id, x: e.x, y: e.y + e.h * (head ? 0.95 : 0.6), z: e.z, dmg: Math.round(dmg), head: !!(head || crit), veiled: stopped, src });
    if (e.hp > 0) { FOE.struck(g, e, dmg, head, src); if (mine && !stopped) afflict(g, e); return; }
    const d = ENEMIES[e.type]; GOALS.tally(g.stats.foes, e); GOALS.credit(g.stats.arms, g.tool);
    g.stats.kills++; if (head) g.stats.heads++; if (src === 'gear') g.stats.gear++; if (e.lit > 0) g.stats.beam++; if (e.type === 'gate' && from && Math.abs(Math.atan2(Math.sin(Math.atan2(e.z - from.z, from.x - e.x) - e.dir), Math.cos(Math.atan2(e.z - from.z, from.x - e.x) - e.dir))) > 1.05) g.stats.flanks++;
    // 3초 안에 이어서 처치하면 콤보: 광석 보너스, 10콤보마다 과부하
    g.combo++; g.comboT = 3; g.bestCombo = Math.max(g.bestCombo, g.combo);
    g.p.credits += Math.round(d.cr * (1 + Math.min(0.5, g.combo * 0.02)) * (e.elite ? 3 : 1));
    if (e.elite) { g.stats.elites++; g.pickups.push({ x: e.x, z: e.z, t: 14, kind: 'heal' }); }
    if (g.combo % 10 === 0) { g.over_ = 6 + 4 * perk(g, 'frenzy'); ev(g, 'overdrive', { combo: g.combo }); }
    // 가끔 보급품을 떨어뜨린다
    if (e.type === 'boss' || e.type === 'ram' || rand(g) < 0.05) g.pickups.push({ x: e.x, z: e.z, t: 14, kind: rand(g) < 0.6 ? 'heal' : 'charge' });
    if (perk(g, 'leech') && !g.p.dead) g.p.hp = Math.min(g.p.max, g.p.hp + 4 * perk(g, 'leech'));
    if (e.type === 'boss') { g.stats.bosses++; if (e.variant === 'moth') g.stats.moths++; if (e.variant === 'ray') g.stats.rays++; FOE.died(g, e); }
    ev(g, 'kill', { x: e.x, y: e.y + e.h * 0.5, z: e.z, r: e.r, kind: e.type });
    if (perk(g, 'blast') && !noBlast) {
      ev(g, 'boom', { x: e.x, y: e.y + 1, z: e.z, r: 3 });
      for (const o of g.enemies) if (o.hp > 0 && Math.hypot(o.x - e.x, o.z - e.z) < 3 + o.r) hitEnemy(g, o, 22 * perk(g, 'blast') * dmgMul(g), false, true, e, 'blast');
    }
    gainXp(g, d.xp * (e.elite ? 2 : 1) * (g.op ? OPS.XP : 1));
  }
  // 내 공격에 맞은 적에게 불·냉기·표식을 남긴다. 불타면서 언 적은 터진다
  function afflict(g, e) {
    const burn = perk(g, 'burn'), frost = perk(g, 'frost'), hot = e.burnT > 0, cold = e.chillT > 0;
    if (perk(g, 'shatter') && hot && cold && e.shatterCd <= 0) {
      e.shatterCd = 4; g.stats.shatters++;
      ev(g, 'shatter', { x: e.x, y: e.y + e.h * 0.5, z: e.z, r: 4.5 });
      for (const o of g.enemies) if (o.hp > 0 && Math.hypot(o.x - e.x, o.z - e.z) < 4.5 + o.r) hitEnemy(g, o, 45 * perk(g, 'shatter') * dmgMul(g), false, false, e, 'blast');
      if (e.hp <= 0) return;
    }
    if (burn) ignite(g, e, 10 * burn * dmgMul(g), 3);
    if (frost) { if (!cold) ev(g, 'chill', { x: e.x, y: e.y + e.h * 0.5, z: e.z }); e.chillT = 2; e.chill = 0.25 * frost; }
    if (perk(g, 'link')) e.mark = 4;
  }
  function ignite(g, e, dps, sec) { e.burnBy = g.tool; e.burnD = e.burnT > 0 ? Math.max(e.burnD, dps) : dps; e.burnT = Math.max(e.burnT, sec); }
  function smolder(g, dt) {
    for (const e of g.enemies) {
      if (e.hp <= 0) continue;
      e.chillT -= dt; e.mark -= dt; e.stunCd -= dt; e.shatterCd -= dt; if (e.lit > 0) e.lit -= dt;
      if (e.burnT <= 0) continue;
      e.burnT -= dt; e.burnTick -= dt;
      if (e.burnTick <= 0) { e.burnTick += 0.5; g.tool = e.burnBy; hitEnemy(g, e, e.burnD * 0.5, false, false, null, 'burn'); g.tool = null; }
    }
  }
  function stun(g, e, sec) { if (e.stunCd <= 0 && e.type !== 'boss' && e.type !== 'ram' && e.hp > 0) { e.stunCd = 2.5; e.held = Math.max(e.held, sec); } }
  function hitTower(g, dmg) {
    const w = g.tower;
    if (!w.open || w.hp <= 0 || g.over) return false; // 코어가 먼저 부서졌으면 같은 순간에 무너진 탑이 결과를 뒤집지 않는다
    w.hp -= dmg;
    charge(g, dmg * 0.008);
    ev(g, 'hit', { x: w.x, y: 5, z: w.z + 2, dmg: Math.round(dmg) });
    if (g.op && OP.called(g)) return true;
    if (w.hp > 0) return true;
    w.hp = 0;
    g.stats.towers++;
    ev(g, 'boom', { x: w.x, y: 4, z: w.z, r: 11, big: true });
    g.p.credits += 250; gainXp(g, 180);
    if (g.op) OP.felled(g);
    else if (w.hive) g.over = { win: true, time: g.t };
    else {
      g.stage++; g.tower = makeTower(g); g.waveT = 8;
      g.core.hp = Math.min(g.core.max, g.core.hp + 400);
      ev(g, 'banner', { text: ko('방어탑 파괴. 전선이 앞으로 나아갑니다') });
    }
    return true;
  }
  // why: 쓰러졌을 때 보여 줄 까닭 (fps-foes.js 의 WHY)
  function hurtPlayer(g, dmg, fromX, fromZ, why) {
    const p = g.p;
    if (p.dead || g.over || p.dashT > 0 || p.safe > g.t) return;
    dmg *= g.diff.dmg * (1 + might(g) * 0.06); if (g.op) OP.taken(g, why);
    p.hitT = 0;
    ev(g, 'hurt', { x: fromX, z: fromZ, why: why || null });
    const a = Math.min(p.sh, dmg); p.sh -= a; p.hp -= dmg - a; g.stats.hpLost += dmg - a;
    if (a > 0 && p.sh <= 0 && perk(g, 'nova') && p.novaCd <= 0) nova(g);
    if (p.hp <= 0) { g.combo = 0; g.over_ = 0; p.hp = 0; p.dead = 5 + g.stage; p.rise = null; if (p.spare) { p.spare = 0; p.dead = 1.6; p.rise = { x: p.x, z: p.z }; } p.why = why || null; g.stats.deaths++; if (why) g.stats.why[why] = (g.stats.why[why] || 0) + 1; }
  }
  function nova(g) {
    const p = g.p; p.novaCd = 8;
    ev(g, 'nova', { x: p.x, z: p.z, r: 9 });
    for (const e of g.enemies) {
      const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1;
      if (e.hp <= 0 || e.under || d > 9) continue;
      if (e.type !== 'boss' && !e.still) { const push = e.type === 'ram' ? 1.5 : 5; e.x = clamp(e.x + dx / d * push, -HALF, HALF); e.z += dz / d * push; e.wind = e.rush = 0; }
      hitEnemy(g, e, 120 * perk(g, 'nova') * dmgMul(g), false, false, p, 'blast');
    }
  }
  function hurtCore(g, dmg) {
    if (g.over) return;
    g.core.hp -= dmg * g.diff.dmg * (1 + might(g) * 0.05);
    ev(g, 'coreHit', {});
    if (g.core.hp <= 0) { g.core.hp = 0; g.over = { win: false, time: g.t }; if (g.op) g.over.why = 'core'; }
  }
  function explode(g, x, y, z, radius, dmg) {
    ev(g, 'boom', { x, y, z, r: radius }); GEAR.blast(g, x, z, radius);
    for (const e of g.enemies) {
      if (e.under && e.hp > 0 && Math.hypot(e.x - x, e.z - z) < radius) FOE.unearth(g, e);
      const d = Math.hypot(e.x - x, e.z - z, e.y + e.h * 0.5 - y) - e.r;
      if (e.hp > 0 && d < radius) hitEnemy(g, e, dmg * (1 - Math.max(0, d) / radius * 0.4), false, false, { x, z }, 'boom');
    }
    if (g.tower.hp > 0 && Math.hypot(g.tower.x - x, g.tower.z - z) < radius + 3) hitTower(g, dmg * 0.7);
  }

  /* ---- 중력장 ---- */
  // o: { t 버티는 시간, boom 폭발 반경, grind 초당 피해 }
  function openWell(g, x, z, radius, dmg, o) {
    o = Object.assign({ t: 2.6, boom: radius * 0.6, grind: 0 }, o);
    x = clamp(x, -HALF, HALF);
    g.wells.push({ x, z, r: radius, t: o.t, max: o.t, dmg, boom: o.boom, grind: o.grind, tick: 0.5, tool: g.tool });
    ev(g, 'well', { x, z, r: radius });
  }
  // 거대 개체는 끄떡없고, 중갑 덩치(ram)는 천천히 끌릴 뿐 멈추지 않는다
  function pullWells(g, dt) {
    for (const w of g.wells) {
      w.t -= dt; w.tick -= dt; g.tool = w.tool;
      const grind = w.grind && w.tick <= 0; if (grind) w.tick += 0.5;
      for (const e of g.enemies) {
        if (e.hp <= 0) continue;
        const dx = w.x - e.x, dz = w.z - e.z, d = Math.hypot(dx, dz);
        if (d > w.r) continue; if (e.under) FOE.unearth(g, e);
        if (grind) hitEnemy(g, e, w.grind * 0.5 * dmgMul(g), false, false, w, 'boom');
        if (e.type === 'boss' || e.still) continue;
        const heavy = e.type === 'ram', m = Math.min(1, (heavy ? 1.5 : 10) * dt / (d || 1));
        e.x += dx * m; e.z += dz * m;
        if (ENEMIES[e.type].veil) e.veilOff = 0.2;
        if (!heavy) e.held = 0.15;
      }
      if (w.t <= 0) explode(g, w.x, 0.8, w.z, w.boom || w.r * 0.6, w.dmg);
    }
    g.tool = null; g.wells = g.wells.filter((w) => w.t > 0);
  }

  // 날아간 것이 닿은 자리: 중력닻은 중력장을 열고, 나머지는 터진다
  function land(g, s, x, y, z) {
    g.tool = s.tool || null;
    if (s.kind === 'anchor') openWell(g, x, z, s.radius, s.dmg, s.well);
    else if (s.pull) openWell(g, x, z, s.radius + 1.5, s.dmg, { t: 1.1, boom: s.radius });
    else explode(g, x, y, z, s.radius, s.dmg);
    g.tool = null;
  }

  /* ---- 사격 ---- */
  const aimDir = (yaw, pitch) => ({ x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) });
  const eye = (p) => ({ x: p.x, y: p.y + 1.7, z: p.z });
  function raySphere(o, d, cx, cy, cz, r) {
    const lx = cx - o.x, ly = cy - o.y, lz = cz - o.z, t = lx * d.x + ly * d.y + lz * d.z;
    if (t < 0) return -1;
    const q = lx * lx + ly * ly + lz * lz - t * t;
    return q > r * r ? -1 : Math.max(0, t - Math.sqrt(r * r - q));
  }
  // 조준선이 바위에 막히는 거리 (바위는 높이 3.2m 기둥)
  function wallDist(g, o, d) {
    let best = Infinity;
    const a = d.x * d.x + d.z * d.z;
    if (a < 1e-6) return best;
    for (const r of g.map.rocks) {
      const ox = o.x - r.x, oz = o.z - r.z, b = ox * d.x + oz * d.z, q = b * b - a * (ox * ox + oz * oz - r.r * r.r);
      if (q < 0) continue;
      const t = (-b - Math.sqrt(q)) / a;
      if (t > 0 && t < best && o.y + d.y * t < 3.2) best = t;
    }
    return best;
  }
  const inPool = (g, x, z) => g.map.pools.some((q) => Math.hypot(x - q.x, z - q.z) < q.r);
  // 시작하거나 다시 투입되는 자리가 웅덩이 위라면 옆으로 비켜 세운다
  function dry(g) { const p = g.p; while (p.x < HALF && inPool(g, p.x, p.z)) p.x += 0.5; if (p.x) p.x += 0.5; }
  const blocked = (g, x, y, z) => y < 3.2 && g.map.rocks.some((r) => Math.hypot(x - r.x, z - r.z) < r.r);
  // slide: 바위에 닿은 채 (tx, tz) 쪽으로 돌아가는 거리
  function pushOut(g, o, radius, slide, tx, tz) {
    for (const r of g.solids) {
      let dx = o.x - r.x, dz = o.z - r.z, d = Math.hypot(dx, dz);
      const min = r.r + radius;
      if (d >= min) continue;
      if (d < 1e-4) { dx = 1; dz = 0; d = 1; }
      o.x = r.x + dx / d * min; o.z = r.z + dz / d * min;
      if (!slide) continue;
      const nx = -dz / d, nz = dx / d, side = nx * tx + nz * tz >= 0 ? slide : -slide; // 바위 둘레를 따라 목표에 가까워지는 쪽
      o.x += nx * side; o.z += nz * side;
    }
  }
  // 두 자리 사이를 바위가 가로막지 않는가. wide 는 지나갈 몸의 너비 (목표 1m 앞까지만 본다)
  function clear(g, a, x, z, wide) {
    const dx = x - a.x, dz = z - a.z, q = dx * dx + dz * dz || 1, end = Math.max(0, 1 - 1 / Math.sqrt(q));
    return g.map.rocks.every((r) => { const t = clamp(((r.x - a.x) * dx + (r.z - a.z) * dz) / q, 0, end); return Math.hypot(a.x + dx * t - r.x, a.z + dz * t - r.z) >= r.r + wide; });
  }

  function trace(g, o, d, maxDist) {
    const hits = [];
    for (const e of g.enemies) {
      if (e.hp <= 0 || e.under) continue;
      const w = FOE.weak(e, o), head = raySphere(o, d, w.x, w.y, w.z, w.r);
      const body = raySphere(o, d, e.x, e.y + e.h * 0.48, e.z, e.r * 0.95);
      const t = head >= 0 ? head : body;
      if (t >= 0 && t < maxDist) hits.push({ t, e, head: head >= 0 });
    }
    for (const cy of g.tower.hp > 0 ? [2, 5, 8] : []) {
      const t = raySphere(o, d, g.tower.x, cy, g.tower.z, 2.6);
      if (t >= 0 && t < maxDist) { hits.push({ t, tower: true }); break; }
    }
    const wall = wallDist(g, o, d);
    return hits.filter((h) => h.t < wall).sort((a, b) => a.t - b.t);
  }

  // 맞은 적에서 가까운 적으로 전류가 옮겨 붙는다
  function chain(g, from, dmg, jumps, hold) {
    const done = new Set([from.id]), points = [{ x: from.x, y: from.y + from.h * 0.5, z: from.z }];
    let cur = from;
    for (let i = 0; i < jumps; i++) {
      let best = null, bd = 8;
      for (const e of g.enemies) { const d = Math.hypot(e.x - cur.x, e.z - cur.z); if (e.hp > 0 && !e.under && !done.has(e.id) && d < bd) { bd = d; best = e; } }
      if (!best) break;
      done.add(best.id); cur = best;
      points.push({ x: best.x, y: best.y + best.h * 0.5, z: best.z });
      hitEnemy(g, best, dmg, false, false, g.p, 'gun');
      if (hold) stun(g, best, hold);
    }
    if (points.length > 1) ev(g, 'chain', { points });
  }
  // 도탄: 맞은 적에서 가까운 적으로 튄다
  function ricochet(g, from, dmg, jumps) {
    const done = new Set([from.id]);
    for (let cur = from, i = 0; i < jumps; i++) {
      let best = null, bd = 10;
      for (const e of g.enemies) { const d = Math.hypot(e.x - cur.x, e.z - cur.z); if (e.hp > 0 && !e.under && !done.has(e.id) && d < bd) { bd = d; best = e; } }
      if (!best) return;
      done.add(best.id); ev(g, 'bolt', { x: cur.x, y: cur.y + cur.h * 0.5, z: cur.z, tx: best.x, ty: best.y + best.h * 0.5, tz: best.z, drone: true });
      hitEnemy(g, best, dmg, false, false, g.p, 'gun'); cur = best;
    }
  }

  const reloadTime = (g, i) => arm(g, i).reload * (1 - 0.15 * perk(g, 'mag')) * (1 - 0.06 * (weaponTier(g) - 1));
  function reload(g) {
    const p = g.p;
    if (p.reloadT > 0 || p.ammo[p.weapon] >= magSize(g, p.weapon)) return false;
    p.reloadT = reloadTime(g, p.weapon);
    ev(g, 'reload', {});
    return true;
  }
  function switchWeapon(g, i) {
    if (i === g.p.weapon || !WEAPONS[i] || !unlocked(g, i)) return false;
    g.p.last = g.p.weapon; g.p.weapon = i; g.p.reloadT = 0; g.p.cool = 0.25; g.p.rest[i] = 0;
    return true;
  }
  // 넣어 둔 무기는 손으로 할 때의 1.5배쯤 걸려 저절로 장전된다. 상황에 맞게 돌려 쓰라고
  function rested(g, dt) {
    const p = g.p; for (let i = 0; i < WEAPONS.length; i++) { if (i === p.weapon || p.ammo[i] >= magSize(g, i)) { p.rest[i] = 0; continue; } p.rest[i] += dt; if (p.rest[i] >= reloadTime(g, i) * 1.5) { p.ammo[i] = magSize(g, i); p.rest[i] = 0; } }
  }
  // 가까이서 맞은 산탄이 적을 뒤로 민다. 덩치와 거대 개체, 박혀 있는 것은 밀리지 않는다
  function shove(g, e, d, by) {
    if (e.hp <= 0 || e.type === 'boss' || e.type === 'ram' || e.still || e.under) return;
    e.px = (e.px || 0) + d.x * by * 10; e.pz = (e.pz || 0) + d.z * by * 10;
  }
  function fire(g) {
    const p = g.p, i = p.weapon, w = arm(g, i);
    if (p.dead || g.over || p.cool > 0 || p.reloadT > 0) return false;
    if (p.ammo[i] <= 0) { reload(g); return false; }
    p.ammo[i]--;
    p.cool = w.rate / (1 + 0.14 * perk(g, 'rate')) / (g.over_ > 0 ? 1.4 : 1);
    const o = eye(p), tier = weaponTier(g), power = dmgMul(g) * DEP.gun(g);
    const ends = []; g.tool = p.evo[w.id] || w.id; // 이 무기로 쓰러뜨린 수를 센다(도감)
    for (let n = 0; n < w.pellets; n++) {
      const fan = w.fan ? (n - (w.pellets - 1) / 2) * w.fan : 0;
      const d = aimDir(p.yaw - fan + (rand(g) - 0.5) * w.spread * 2 * (w.flat ? 1 : w.flare || 1) /* 산탄은 옆으로 넓게 */, p.pitch + (rand(g) - 0.5) * w.spread * 2);
      const shot = (kind, v, o2) => g.shots.push(Object.assign({ kind, x: o.x, y: o.y - 0.25, z: o.z, vx: d.x * v, vy: d.y * v, vz: d.z * v, dmg: w.dmg * power, grav: 0, tool: g.tool }, o2));
      if (w.anchor) { shot('anchor', w.anchor, { life: 1.6, radius: 6.5 + tier * 0.5 + (w.wide || 0), well: w.hold ? { t: w.hold, grind: w.grind } : null }); continue; }
      if (w.rocket) { shot('rocket', w.rocket, { life: 4, radius: (w.radius || 5.5) + tier * 0.5, pull: w.pull }); continue; }
      const max = Math.min(w.range || 110, wallDist(g, o, d));
      let pierce = w.pierce || 0, end = max;
      for (const h of trace(g, o, d, max)) {
        const crit = rand(g) < 0.12 * perk(g, 'crit');
        let dmg = w.dmg * power * (crit ? 2 : 1) * (h.head ? 2 : 1);
        if (w.shove && !w.flat) dmg *= 1 - 0.72 * clamp((h.t - 6) / (w.range - 6), 0, 1); // 6m 안에서는 온전히, 멀수록 약하게
        if (h.tower) { hitTower(g, dmg); end = h.t; break; }
        if (h.head) g.stats.headHits++;
        hitEnemy(g, h.e, dmg, h.head, false, p, 'gun', crit);
        if (w.burn && h.e.hp > 0 && !veiled(g, h.e, p)) ignite(g, h.e, w.burn * dmgMul(g), 4);
        if (w.stun) stun(g, h.e, w.stun);
        if (w.shove && !w.flat && h.t < 11) shove(g, h.e, d, w.shove);
        if (w.chain) chain(g, h.e, dmg * 0.7, w.chain + tier - 1, w.stun);
        if (w.bounce) ricochet(g, h.e, dmg * 0.55, w.bounce);
        if (w.burst) explode(g, h.e.x, h.e.y + h.e.h * 0.5, h.e.z, 3.5, dmg * w.burst);
        if (pierce-- <= 0) { end = h.t; break; }
      }
      if (n === 0 || n % 3 === 0) GEAR.shot(g, o, d, end);
      ends.push({ x: o.x + d.x * end, y: o.y + d.y * end, z: o.z + d.z * end });
    }
    g.tool = null; ev(g, 'fire', { weapon: w.id, evo: p.evo[w.id], ends });
    if (p.ammo[i] <= 0) reload(g);
    return true;
  }
  function grenade(g) {
    const p = g.p;
    if (p.dead || g.over || p.nadeCd > 0) return false;
    p.nadeCd = 9 * (1 - 0.25 * perk(g, 'nade'));
    const o = eye(p), d = aimDir(p.yaw, p.pitch);
    g.shots.push({ kind: 'nade', x: o.x, y: o.y, z: o.z, vx: d.x * 22, vy: d.y * 22 + 5, vz: d.z * 22, life: 3, dmg: 110 * (1 + 0.3 * perk(g, 'nade')) * dmgMul(g), radius: 6, grav: 18 });
    return true;
  }
  function ultimate(g) {
    const p = g.p;
    if (p.dead || g.over || p.ult < 100) return false;
    const o = eye(p), d = aimDir(p.yaw, p.pitch);
    let t = d.y < -0.02 ? Math.min(60, -o.y / d.y) : 30;
    const h = trace(g, o, d, 90)[0];
    if (h) t = h.t;
    p.ult = 0;
    g.strikes.push({ x: o.x + d.x * t, z: o.z + d.z * t, t: 1.0, radius: 11, dmg: 520 * dmgMul(g) });
    ev(g, 'mark', { x: o.x + d.x * t, z: o.z + d.z * t, r: 11 });
    return true;
  }
  const turretCost = (pad) => [120, 160, 240][pad.lv];
  const padOpen = (g, pad) => pad.z > g.tower.z + 6;
  function nearPad(g) {
    let best = null, bd = 6;
    for (const pad of g.pads) { const d = Math.hypot(pad.x - g.p.x, pad.z - g.p.z); if (d < bd && padOpen(g, pad)) { bd = d; best = pad; } }
    return best;
  }
  function build(g, pad) {
    pad = pad || nearPad(g);
    if (!pad || pad.lv >= 3 || !padOpen(g, pad) || g.p.credits < turretCost(pad) || g.over) return false;
    g.p.credits -= turretCost(pad); if (!pad.lv) pad.own = true; pad.lv++; g.stats.built++;
    ev(g, 'build', { x: pad.x, z: pad.z });
    return true;
  }

  /* ---- 보급 상점: 웨이브 사이에만 열린다 ---- */
  const SHOP = [
    { id: 'heal', name: ko('응급 치료'), cost: 80, ok: (g) => !g.p.dead && g.p.hp < g.p.max, use: (g) => { g.p.hp = g.p.max; g.p.sh = g.p.maxSh; } },
    { id: 'ult', name: ko('폭격 충전'), cost: 200, ok: (g) => g.p.ult < 100 && g.struck !== g.wave, use: (g) => { g.p.ult = 100; g.struck = g.wave; } }, // 웨이브마다 한 번
    { id: 'core', name: ko('코어 수리'), cost: 180, more: 70, ok: (g) => g.core.hp < g.core.max, use: (g) => { g.mends++; g.core.hp = Math.min(g.core.max, g.core.hp + 350); } },
    { id: 'squad', name: ko('병사 증원'), cost: 120, ok: (g) => g.allies.length < 9, use: (g) => enlist(g, 130 + g.wave * 10) },
  ];
  const price = (g, i) => SHOP[i].cost + (SHOP[i].more || 0) * g.mends; // 코어 수리는 할 때마다 비싸진다. 싼 수리를 되풀이해 버티지 못하게 한다
  const shopOpen = (g) => !g.over && g.wave > 0 && !g.queue.length && g.enemies.length <= 2 && !g.enemies.some((e) => e.type === 'boss' && e.hp > 0);
  function buy(g, i) {
    const item = SHOP[i];
    if (!item || !shopOpen(g) || g.p.credits < price(g, i) || !item.ok(g)) return false;
    g.p.credits -= price(g, i); g.stats.spent += price(g, i); item.use(g); g.stats.bought++;
    ev(g, 'pickup', { kind: item.id === 'ult' ? 'charge' : 'heal' });
    return true;
  }

  // 정비소에서 한 단계 올린다. 상점이 닫혀 있으면 살 수 없다
  function refit(g, i) { if (!shopOpen(g) || !DEP.buy(g, i)) return false; ev(g, 'pickup', { kind: 'charge' }); return true; }
  // 자동 조종의 장보기: 급한 보급을 먼저, 남는 광석은 정비소에
  function shopping(g) {
    const p = g.p; if (p.dead || !shopOpen(g)) return;
    if (p.hp < p.max * 0.5) buy(g, 0); if (g.core.hp < g.core.max * 0.65) buy(g, 2); if (g.allies.length < 5 && p.credits > 300) buy(g, 3); if (p.ult < 50 && g.wave >= 5 && p.credits > 500) buy(g, 1);
    const i = DEP.pick(g); if (i >= 0) refit(g, i);
  }

  /* ---- 진행 ---- */
  // 몸속으로 걸어 들어갈 수 없는 큰 적: 그 둘레(m). 날거나 얼음 밑에 있으면 0
  const bulk = (e) => (e.hp <= 0 || e.under || e.y > 1.2 ? 0 : e.type === 'ram' ? 2 : e.type !== 'boss' || (e.variant === 'ray' && e.mode !== 'strand' && e.mode !== 'flip') || (e.variant === 'moth' && e.mode !== 'down') ? 0 : 3.2);
  function movePlayer(g, dt, input) {
    const p = g.p;
    if (p.dead) {
      p.dead -= dt;
      if (p.dead <= 0) { p.dead = 0; p.hp = p.max; p.sh = p.maxSh; p.x = p.rise ? p.rise.x : 0; p.z = p.rise ? p.rise.z : g.op ? OP.home(g) : 4; p.y = 0; if (!p.rise) dry(g); if (p.rise) { p.safe = g.t + 1.2; ev(g, 'pickup', { kind: 'heal' }); } p.ammo = WEAPONS.map((w, i) => magSize(g, i)); }
      return;
    }
    let mx = input.mx || 0, mz = input.mz || 0;
    const len = Math.hypot(mx, mz);
    if (len > 1) { mx /= len; mz /= len; }
    const spd = 7 * (1 + 0.1 * perk(g, 'speed')) * (input.sprint && mz > 0 ? 1.4 : 1);
    if (input.dash && p.dashCd <= 0) { p.dashCd = 3 * (1 - 0.2 * perk(g, 'speed')); p.dashT = 0.18; p.dx = len ? mx : 0; p.dz = len ? mz : 1; ev(g, 'dash', {});
      if (perk(g, 'mine')) g.shots.push({ kind: 'nade', x: p.x, y: 0.5, z: p.z, vx: 0, vy: 0, vz: 0, life: 0.7, dmg: 90 * perk(g, 'mine') * dmgMul(g), radius: 5, grav: 0 }); }
    if (p.dashT > 0) { mx = p.dx; mz = p.dz; }
    const s = p.dashT > 0 ? 28 : spd;
    p.x += (Math.cos(p.yaw) * mx - Math.sin(p.yaw) * mz) * s * dt;
    p.z += (-Math.sin(p.yaw) * mx - Math.cos(p.yaw) * mz) * s * dt;
    for (const e of g.enemies) { const r = bulk(e); if (!r) continue; const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz); if (d < r) { const k = Math.min(r - d, 14 * dt) / (d || 1); p.x += dx * k; p.z += (d ? dz : 1) * k; } }
    p.x = clamp(p.x, -HALF, HALF); p.z = clamp(p.z, g.tower.z + 6, CORE_Z - 3); pushOut(g, p, 0.5);
    if (input.jump && p.y <= 0) p.vy = 6.5;
    p.vy -= 18 * dt; p.y = Math.max(0, p.y + p.vy * dt); if (p.y === 0 && p.vy < 0) p.vy = 0;
  }

  const OP = OPS.make({ ev, rand, spawnEnemy, makeTower, enlist, offer, hitEnemy, LANE, spawnZ: (g) => STAGES[g.stage].spawnZ });
  const FOE = FOES.make({ ev, rand, spawnEnemy, hurtPlayer, hurtCore, inPool, pushOut, stat: (e) => ENEMIES[e.type], HALF, CORE_Z, ward: (g, e) => (g.op ? OP.target(g, e) : null), hurtWard: OP.hurt, hitEnemy });
  const GEAR = GEARS.make({ ev, hitEnemy, hurtPlayer, raySphere, jolt: FOE.jolt, unearth: FOE.unearth, melt: FOE.melt, dazzle: FOE.dazzle, wallDist });
  const RULES = { rand, spawnEnemy, makeElite, ev, perStage: WAVES_PER_STAGE, resting: (g) => shopOpen(g) && !g.tower.open && (g.endless || g.wave < (g.stage + 1) * WAVES_PER_STAGE) };
  function step(g, dt, input) {
    if (g.over || g.choice) return;
    input = input || {};
    g.t += dt;
    const p = g.p;
    p.cool -= dt; p.hitT += dt; p.dashT -= dt; p.ventT -= dt; p.novaCd -= dt;
    const fast = g.over_ > 0 ? 1 + perk(g, 'frenzy') : 1;
    p.dashCd -= dt * fast; p.nadeCd = Math.max(0, p.nadeCd - dt * fast);
    if (p.reloadT > 0) { p.reloadT -= dt; if (p.reloadT <= 0) { p.ammo[p.weapon] = magSize(g, p.weapon); if (perk(g, 'vent')) p.ventT = 4; } }
    rested(g, dt); movePlayer(g, dt, input);
    g.over_ = Math.max(0, g.over_ - dt);
    if (g.comboT > 0) { g.comboT -= dt; if (g.comboT <= 0) g.combo = 0; }
    for (const u of g.pickups) {
      u.t -= dt;
      const dist = Math.hypot(u.x - p.x, u.z - p.z);
      if (dist >= 7) pushOut(g, u, 0.3);
      if (p.dead) continue;
      if (dist < 7) { u.x += (p.x - u.x) / dist * 9 * dt; u.z += (p.z - u.z) / dist * 9 * dt; } // 가까우면 끌려온다
      if (dist < 1.3) {
        u.t = 0;
        if (u.kind === 'heal') p.hp = Math.min(p.max, p.hp + 35); else p.ult = Math.min(100, p.ult + 25);
        ev(g, 'pickup', { kind: u.kind });
      }
    }
    g.pickups = g.pickups.filter((u) => u.t > 0);
    if (!p.dead && p.y < 0.3 && inPool(g, p.x, p.z)) {
      g.burnT -= dt;
      if (g.burnT <= 0) { g.burnT = 0.5; hurtPlayer(g, 5, p.x, p.z - 1, g.map.burn || 'pool'); }
    } else g.burnT = 0;
    if (!p.dead && p.hitT > 4) { p.sh = Math.min(p.maxSh, p.sh + 25 * dt); p.hp = Math.min(p.max, p.hp + 3 * dt); }
    if (input.fire) fire(g);
    if (g.choice || g.over) return;

    // 웨이브: 4웨이브를 막으면 적 방어탑의 보호막이 풀린다
    const stageDone = !g.endless && g.wave >= (g.stage + 1) * WAVES_PER_STAGE;
    if (g.op) { OP.flow(g, dt); if (g.over) return; }
    else if (g.queue.length) {
      g.spawnT -= dt;
      if (g.spawnT <= 0) {
        const type = g.queue.shift();
        spawnEnemy(g, type, type === 'boss' ? 0 : (rand(g.lot) - 0.5) * LANE * 1.8, (g.endless ? -96 : STAGES[g.stage].spawnZ) - rand(g.lot) * 4, g.lot);
        g.spawnT = Math.max(0.2, 0.9 - g.wave * 0.05);
      }
    } else if (!stageDone && g.enemies.length <= 2) {
      if (!g.hold) g.waveT -= dt; // 첫 판 안내가 다음 웨이브를 붙잡아 둘 수 있다
      if (g.waveT <= 0) { startWave(g); g.waveT = 6; }
    } else if (stageDone && !g.tower.open && !g.enemies.length) {
      g.tower.open = true;
      ev(g, 'banner', { text: g.tower.hive ? ko('적 둥지가 드러났습니다. 나아가 부수세요') : ko('방어탑 보호막 해제. 나아가 부수세요') });
    }

    pullWells(g, dt); smolder(g, dt); if (!g.op) GOALS.tick(g, dt, RULES); GEAR.step(g, dt);
    if (g.choice || g.over) return;

    // 적
    for (const e of g.enemies) {
      if (e.hp <= 0) continue;
      const d = ENEMIES[e.type];
      e.cool -= dt;
      if (e.elite === 'regen') e.hp = Math.min(e.max, e.hp + e.max * 0.05 * dt);
      e.veilOff = Math.max(0, e.veilOff - dt);
      if (e.px || e.pz) { e.x = clamp(e.x + e.px * dt, -HALF, HALF); e.z += e.pz * dt; pushOut(g, e, e.r * 0.7); const k = Math.exp(-10 * dt); e.px *= k; e.pz *= k; if (Math.abs(e.px) + Math.abs(e.pz) < 0.1) e.px = e.pz = 0; } // 산탄에 밀려난다
      // 중력장에 붙잡히면 걷지도 공격하지도 못하고, 돌진이 끊기며, 비행체는 끌려 내려온다
      if (e.held > 0) { e.held -= dt; e.wind = 0; e.rush = 0; e.cool = Math.max(e.cool, 0.4); if (d.fly) e.y += (0.7 - e.y) * Math.min(1, dt * 6); continue; }
      if (e.scout) { GOALS.fly(g, e, dt); continue; }
      if (FOE.step(g, e, dt)) continue;
      if (d.fly && e.y < d.fly) e.y = Math.min(d.fly, e.y + dt * 3);
      // 돌진: 예비 동작 뒤 정해 둔 방향으로 질주한다 (옆으로 피할 수 있다)
      if (e.wind > 0) { e.wind -= dt; if (e.wind <= 0) { e.rush = 0.95; e.hitDone = false; } continue; }
      if (e.rush > 0) {
        e.rush -= dt; e.x = clamp(e.x + e.vx * dt, -HALF, HALF); e.z += e.vz * dt;
        // 바위에 들이받으면 돌진이 끊긴다
        const bx = e.x, bz = e.z; pushOut(g, e, e.r * 0.7);
        if (e.x !== bx || e.z !== bz) e.rush = 0;
        if (!e.hitDone && !p.dead && p.y < 1.4 && Math.hypot(p.x - e.x, p.z - e.z) < e.r + 0.7) { e.hitDone = true; hurtPlayer(g, d.dmg, e.x - e.vx, e.z - e.vz, 'charger'); }
        if (e.z > CORE_Z - 3) { e.rush = 0; e.z = CORE_Z - 3; hurtCore(g, d.dmg * 2); }
        continue;
      }
      let tx = e.lane, tz = CORE_Z - 1.5, kind = 'core'; const ward = g.op ? OP.target(g, e) : null; if (ward) { tx = ward.x; tz = ward.z; kind = ward; }
      const dp = Math.hypot(p.x - e.x, p.z - e.z);
      if (!p.dead && e.type !== 'ram' && !d.veil && dp < Math.max(d.range, 11)) { tx = p.x; tz = p.z; kind = 'player'; }
      for (const a of g.allies) if (a.hp > 0 && kind !== 'player' && Math.hypot(a.x - e.x, a.z - e.z) < Math.max(3, d.range * 0.7)) { tx = a.x; tz = a.z; kind = a; break; }
      const dx = tx - e.x, dz = tz - e.z, dist = Math.hypot(dx, dz) || 1;
      e.dir = Math.atan2(-dz, dx);
      const open = dist > d.range || clear(g, e, tx, tz, d.rush ? e.r * 0.7 : 0); // 바위에 가렸으면 쏘거나 돌진하지 않고 돌아간다
      if (d.rush && open && kind === 'player' && dist < d.range && e.cool <= 0) {
        e.cool = d.rate; e.wind = 0.8; e.vx = dx / dist * d.rush; e.vz = dz / dist * d.rush;
        ev(g, 'wind', { x: e.x, z: e.z, tx: e.x + e.vx * 0.95, tz: e.z + e.vz * 0.95 });
        continue;
      }
      const near = d.rush && kind !== 'player' ? 1.8 : d.range, reach = kind === ward && ward ? (d.shot ? near * 0.8 : near + ward.r) : kind === 'core' ? (d.shot ? near * 0.8 : near + 1.5) : near; // 돌격충의 range 는 돌진 거리라서 코어와 병사에게는 바짝 다가간다
      if (dist > reach || !open) {
        const s = d.spd * e.spd * (1 + g.wave * 0.012) * (!d.fly && inPool(g, e.x, e.z) ? 0.6 : 1) * (e.chillT > 0 ? 1 - e.chill * (e.type === 'boss' ? 0.4 : 1) : 1) * (e.lit > 0 && e.type !== 'boss' ? HARBOR.LIGHT.slow : 1);
        e.x += dx / dist * s * dt; e.z += dz / dist * s * dt;
      } else if (e.cool <= 0) {
        e.cool = d.rate;
        if (d.boom) { e.hp = 0; ev(g, 'boom', { x: e.x, y: 1, z: e.z, r: d.boom }); if (dp < d.boom) hurtPlayer(g, d.dmg, e.x, e.z, 'bomber'); if (kind === 'core') hurtCore(g, d.dmg * 2); else if (kind === ward) OP.hurt(g, ward, d.dmg * 2); else if (kind !== 'player') kind.hp -= d.dmg * 3; }
        else if (d.shot) {
          const oy = e.y + e.h * 0.8, ty = kind === 'player' ? p.y + 1.3 : kind === 'core' ? 2.5 : 1;
          const n = e.type === 'boss' ? 5 : 1;
          for (let i = 0; i < n; i++) {
            const a = Math.atan2(dz, dx) + (i - (n - 1) / 2) * 0.13;
            g.shots.push({ kind: 'enemy', x: e.x, y: oy, z: e.z, vx: Math.cos(a) * d.shot, vz: Math.sin(a) * d.shot, vy: (ty - oy) / (dist / d.shot), core: kind === 'core', life: 3, dmg: e.type === 'boss' ? 14 : d.dmg, grav: 0, why: e.type });
          }
          ev(g, 'enemyShot', { x: e.x, y: oy, z: e.z });
        } else if (kind === 'player') { if (p.y < 1.2) hurtPlayer(g, d.dmg, e.x, e.z, e.type); }
        else if (kind === 'core') hurtCore(g, d.dmg);
        else if (kind === ward) OP.hurt(g, ward, d.dmg);
        else kind.hp -= d.dmg;
      }
      if (e.type === 'boss' && e.variant === 'colossus') {
        // 수정 거상: 직선 광선(옆으로 피해야 한다)과 주기적인 보호막
        e.stomp -= dt;
        if (e.stomp <= 0 && !p.dead && dp < 55) {
          e.stomp = 5;
          for (const off of e.enraged ? [0, -6, 6] : [0]) g.hazards.push({ line: true, x: clamp(p.x + off, -HALF, HALF), z: e.z, r: 1.8, t: 1.3, max: 1.3, dmg: 45 });
          ev(g, 'warn', {});
        }
        e.shield = Math.max(0, e.shield - dt); e.shieldCd -= dt;
        if (e.shieldCd <= 0) { e.shieldCd = 12; e.shield = 3.5; e.shields = (e.shields || 0) + 1; if (e.shields < 3) ev(g, 'banner', { kind: 'boss', text: ko('보호막 전개. 머리를 노리세요') }); }
        if (!e.enraged && e.hp < e.max * 0.5) { e.enraged = true; ev(g, 'enrage', { x: e.x, z: e.z }); ev(g, 'banner', { kind: 'boss', text: ko('거대 개체 광폭화') }); }
        e.sum -= dt;
        if (e.sum <= 0) { e.sum = 9; for (const sx of [-4, 4]) spawnEnemy(g, 'wisp', clamp(e.x + sx, -LANE, LANE), e.z + 2); }
      } else if (e.type === 'boss') {
        // 지면 강타: 플레이어 발밑에 경고 원이 생기고 잠시 뒤 폭발
        e.stomp -= dt;
        if (e.stomp <= 0 && !p.dead && dp < 45) {
          e.stomp = 5.5;
          for (let i = 0; i < 1 + g.stage; i++) g.hazards.push({ x: p.x + (i ? (rand(g) - 0.5) * 12 : 0), z: p.z + (i ? (rand(g) - 0.5) * 9 : 0), r: 4, t: 1.4, max: 1.4, dmg: 40 });
          ev(g, 'warn', {});
        }
        // 2단계: 체력이 절반 아래면 광폭화해 사방으로 탄막을 뿌린다 (점프로 넘거나 틈으로 피한다)
        if (!e.enraged && e.hp < e.max * 0.5) { e.enraged = true; ev(g, 'enrage', { x: e.x, z: e.z }); ev(g, 'banner', { kind: 'boss', text: ko('거대 개체 광폭화') }); }
        if (e.enraged) {
          e.nova -= dt;
          if (e.nova <= 0) {
            e.nova = 4.2; e.turn = (e.turn || 0) + 0.11;
            for (let i = 0; i < 18; i++) { const a = e.turn + i / 18 * Math.PI * 2; g.shots.push({ kind: 'enemy', x: e.x, y: 1.1, z: e.z, vx: Math.cos(a) * 10, vz: Math.sin(a) * 10, vy: 0, life: 4, dmg: 12, grav: 0, why: 'boss' }); }
            ev(g, 'enemyShot', { x: e.x, y: 2, z: e.z });
          }
        }
        e.sum -= dt;
        if (e.sum <= 0) { e.sum = 8; for (let i = 0; i < 3; i++) spawnEnemy(g, 'crawler', clamp(e.x - 4 + i * 4, -LANE, LANE), e.z + 3); }
      }
      if (!d.fly) pushOut(g, e, e.r * 0.7, d.spd * dt * 1.5, dx, dz);
      e.x = clamp(e.x, -HALF, HALF);
    }
    // 적끼리 겹치지 않게
    for (let i = 0; i < g.enemies.length; i++) for (let j = i + 1; j < g.enemies.length; j++) {
      const a = g.enemies[i], b = g.enemies[j]; if (a.air || b.air || a.under || b.under || a.still || b.still) continue; const dx = b.x - a.x, dz = b.z - a.z, min = (a.r + b.r) * 0.8, q = dx * dx + dz * dz;
      if (q >= min * min || q < 1e-6) continue;
      const d = Math.sqrt(q), push = (min - d) / d * 0.25;
      a.x -= dx * push; a.z -= dz * push; b.x += dx * push; b.z += dz * push;
    }

    // 표식이 있는 적은 가까운 것으로 쳐서 먼저 노린다
    const nearestEnemy = (x, z, range) => { let best = null, bd = range; for (const e of g.enemies) { const real = Math.hypot(e.x - x, e.z - z), d = e.still ? real + 30 : e.mark > 0 ? real - 30 : real; if (e.hp > 0 && !e.under && real < range && d < bd) { bd = d; best = e; } } return best; };
    const row = (a) => Math.floor(a.post / 3) * 1.4; // 뒤에 온 병사는 한 줄 뒤에 선다
    for (const a of g.allies) {
      if (a.hp <= 0) continue;
      a.cool -= dt;
      const t = nearestEnemy(a.x, a.z, 16);
      if (t) {
        a.dir = Math.atan2(-(t.z - a.z), t.x - a.x);
        if (a.cool <= 0) { a.cool = 0.8; ev(g, 'bolt', { x: a.x, y: 1.3, z: a.z, tx: t.x, ty: t.y + t.h * 0.5, tz: t.z }); hitEnemy(g, t, (7 + g.wave) * DEP.arms(g), false, false, a, 'ally'); }
      } else if (a.z - row(a) > g.tower.z + 14 && (g.op && !(g.tower.open && !g.op.cart) ? a.z - row(a) > OP.front(g) : g.tower.open || a.z - row(a) > -20 - g.stage * 32)) { a.x += clamp(POSTS[a.post] - a.x, -dt, dt); a.z -= 3 * dt; pushOut(g, a, 0.4, 3 * dt, 0, -1); a.dir = Math.PI / 2; }
      else if (g.tower.open && a.cool <= 0 && a.z <= g.tower.z + 18) { a.cool = 0.8; ev(g, 'bolt', { x: a.x, y: 1.3, z: a.z, tx: 0, ty: 5, tz: g.tower.z }); hitTower(g, (7 + g.wave) * DEP.arms(g)); }
    }
    g.allies = g.allies.filter((a) => a.hp > 0);

    for (const pad of g.pads) {
      if (!pad.lv) continue;
      pad.cool -= dt;
      const t = nearestEnemy(pad.x, pad.z, 20 + pad.lv * 2);
      if (!t) continue;
      pad.aim = Math.atan2(-(t.z - pad.z), t.x - pad.x);
      if (pad.cool <= 0) {
        pad.cool = 0.5 - pad.lv * 0.07;
        ev(g, 'bolt', { x: pad.x, y: 2.4, z: pad.z, tx: t.x, ty: t.y + t.h * 0.5, tz: t.z, turret: true });
        hitEnemy(g, t, (6 + pad.lv * 4) * (1 + 0.35 * perk(g, 'turret')) * DEP.tower(g), false, false, pad, 'turret');
      }
    }
    g.core.cool -= dt;
    const ct = nearestEnemy(0, CORE_Z, 16);
    if (ct && g.core.cool <= 0) { g.core.cool = 0.8; ev(g, 'bolt', { x: 0, y: 6, z: CORE_Z, tx: ct.x, ty: ct.y + ct.h * 0.5, tz: ct.z, turret: true }); hitEnemy(g, ct, 10, false, false, { x: 0, z: CORE_Z }, 'core'); }

    if (p.drone && !p.dead) {
      p.droneT -= dt;
      const t = nearestEnemy(p.x, p.z, 24);
      if (t && p.droneT <= 0) {
        p.droneT = 0.6 / p.drone;
        ev(g, 'bolt', { x: p.x + Math.cos(g.t * 2) * 1.6, y: p.y + 2.3, z: p.z + Math.sin(g.t * 2) * 1.6, tx: t.x, ty: t.y + t.h * 0.5, tz: t.z, drone: true });
        hitEnemy(g, t, 8 * dmgMul(g), false, false, p, 'drone');
      }
    }

    const w = g.tower;
    w.cool -= dt;
    if (w.open && w.cool <= 0 && !p.dead && Math.hypot(p.x - w.x, p.z - w.z) < 34) {
      w.cool = w.hive ? 0.8 : 1.4;
      const dx = p.x - w.x, dz = p.z - w.z, d = Math.hypot(dx, dz);
      g.shots.push({ kind: 'enemy', x: w.x, y: 7, z: w.z, vx: dx / d * 18, vz: dz / d * 18, vy: (p.y + 1.3 - 7) / (d / 18), life: 3, dmg: 16, grav: 0, why: 'tower' });
      ev(g, 'enemyShot', { x: w.x, y: 7, z: w.z });
      if (w.hive && rand(g) < 0.3 && g.enemies.length < 14) spawnEnemy(g, 'crawler', (rand(g) - 0.5) * LANE * 2, w.z + 4);
    }

    FOE.fires(g, dt);
    for (const h of g.hazards) {
      h.t -= dt;
      if (h.t > 0) continue;
      if (h.kind) { if (h.kind === 'shell') GEAR.land(g, h); else FOE.strike(g, h); continue; }
      if (h.line) {
        ev(g, 'laser', { x: h.x, z: h.z });
        if (!p.dead && p.z > h.z && Math.abs(p.x - h.x) < h.r) hurtPlayer(g, h.dmg, h.x, h.z, 'laser');
        continue;
      }
      ev(g, 'boom', { x: h.x, y: 0.5, z: h.z, r: h.r });
      if (!p.dead && p.y < 0.9 && Math.hypot(p.x - h.x, p.z - h.z) < h.r) hurtPlayer(g, h.dmg, h.x, h.z, 'slam');
    }
    g.hazards = g.hazards.filter((h) => h.t > 0); FOE.settle(g);
    for (const s of g.shots) {
      s.life -= dt; s.vy -= s.grav * dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      if (blocked(g, s.x, s.y, s.z)) { s.life = 0; if (s.kind !== 'enemy') land(g, s, s.x - s.vx * dt, s.y, s.z - s.vz * dt); continue; }
      if (s.kind === 'enemy') {
        if (!p.dead && Math.hypot(s.x - p.x, s.z - p.z) < 0.7 && s.y > p.y && s.y < p.y + 2.1) { hurtPlayer(g, s.dmg, s.x - s.vx, s.z - s.vz, s.why); s.life = 0; }
        else if (g.op && OP.struck(g, s)) s.life = 0;
        else if (s.z > CORE_Z - 2.5 && (s.core || Math.abs(s.x) < 5)) { hurtCore(g, s.dmg); s.life = 0; }
        else if (g.allies.some((a) => a.hp > 0 && Math.hypot(s.x - a.x, s.z - a.z) < 0.7 && s.y < 2.2 && (a.hp -= s.dmg, true))) s.life = 0;
        else if (s.y < 0) s.life = 0;
      } else {
        const touch = g.enemies.some((e) => e.hp > 0 && !e.under && Math.hypot(s.x - e.x, s.z - e.z, s.y - e.y - e.h * 0.5) < e.r + 0.25) ||
          (w.hp > 0 && Math.hypot(s.x - w.x, s.z - w.z) < 2.8 && s.y < 10);
        if (touch || s.y <= 0 || s.life <= 0) { s.life = 0; land(g, s, s.x, Math.max(0.3, s.y), s.z); }
      }
    }
    g.shots = g.shots.filter((s) => s.life > 0);
    for (const s of g.strikes) { s.t -= dt; if (s.t <= 0) { const had = g.p.ult; explode(g, s.x, 0.5, s.z, s.radius, s.dmg); g.p.ult = had; /* 폭격으로 준 피해는 다음 폭격을 채우지 않는다 */ ev(g, 'strike', { x: s.x, z: s.z, r: s.radius }); } }
    g.strikes = g.strikes.filter((s) => s.t > 0);
    g.enemies = g.enemies.filter((e) => e.hp > 0 && !e.gone);
  }

  // 승리한 뒤 끝없이 이어지는 웨이브에 도전
  function goEndless(g) {
    if (!g.over || !g.over.win) return false;
    g.over = null; g.endless = true; g.tower.hp = 0; g.tower.open = false; g.waveT = 6;
    g.hazards = []; g.shots = []; g.wells = [];
    ev(g, 'banner', { text: ko('무한 모드. 버틸수록 파편을 더 받습니다') });
    return true;
  }

  /* ---- 업적과 누적 기록 ---- */
  const record = (prev, g) => GOALS.record(prev, g, rating);
  function rating(g) {
    if (!g.over) return null;
    const st = g.stats;
    let score = st.kills * 12 + st.heads * 15 + g.wave * 200 + st.towers * 900 - st.deaths * 400;
    if (g.over.win || g.endless) score += 4000 + (g.core.hp / g.core.max) * 3000 + Math.max(0, 1000 - g.t) * 4;
    score = Math.max(g.endless && g.peak || 0, Math.round(score * g.diff.score)); // 무한 모드로 이어 갔다가 코어를 잃어도 이겼을 때 받은 점수보다 내려가지 않는다
    const table = [['SSS', 27000], ['SS', 23500], ['S', 18000], ['A', 12000], ['B', 8000], ['C', 4500], ['D', 2000], ['F', 0]];
    let grade = table.find((r) => score >= r[1])[0];
    if (!g.over.win && !g.endless && ['SSS', 'SS', 'S', 'A'].includes(grade)) grade = 'B';
    return { grade, score, win: g.over.win, endless: g.endless };
  }

  // 자동 조종도 예고를 보고 0.5초쯤 뒤에 몸을 피한다: 가야 할 방향을 조작 값으로 바꾼다
  function dodge(g, skill) {
    if (g.p.dead || (skill == null ? 0.6 : skill) < 0.5) return null;
    for (const h of g.hazards) {
      if (g.op && !h.kind && h.max - h.t > 0.6) { const x = g.p.x - h.x, z = h.line ? 0 : g.p.z - h.z, d = Math.hypot(x, z); if (d < h.r + 0.6) return walk(g, d < 0.2 ? { x: g.p.x > 0 ? -1 : 1, z: 0.3 } : { x, z }); } // 작전의 자동 조종은 붉은 원과 띠도 피한다
      if (!h.kind || (h.kind !== 'fire' && !h.live && h.max - h.t < 0.5)) continue;
      const v = FOE.escape(g, h); if (v) return walk(g, v);
    }
    const v = GEAR.escape(g); return v && walk(g, v);
  }
  const walk = (g, v) => { const l = Math.hypot(v.x, v.z) || 1, x = v.x / l, z = v.z / l, a = g.p.yaw; return { mx: Math.cos(a) * x - Math.sin(a) * z, mz: -Math.sin(a) * x - Math.cos(a) * z }; };
  // 자동 조종도 사람처럼 웅덩이를 돌아간다: 발밑이나 바로 앞이 웅덩이면 가장자리를 따라 비켜선다
  function bot(g, skill) {
    const c = think(g, skill), p = g.p; if (p.dead || (skill == null ? 0.6 : skill) < 0.5 || !g.map.pools.length) return c;
    const mx = c.mx || 0, mz = c.mz || 0, a = p.yaw, x = Math.cos(a) * mx - Math.sin(a) * mz, z = -Math.sin(a) * mx - Math.cos(a) * mz, l = Math.hypot(x, z) || 1;
    const q = g.map.pools.find((o) => Math.hypot(p.x + x / l * 1.4 - o.x, p.z + z / l * 1.4 - o.z) < o.r + 0.3 || Math.hypot(p.x - o.x, p.z - o.z) < o.r + 0.1); if (!q) return c;
    const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz) || 1, side = -dz * x + dx * z >= 0 ? 1 : -1, out = d < q.r + 0.4 ? 1 : 0.15; return Object.assign(c, walk(g, { x: dx / d * out - dz / d * side * 0.8, z: dz / d * out + dx / d * side * 0.8 }));
  }
  /* 밸런스 검증용 자동 조종: 가장 가까운 적을 조준해 쏜다 */
  function think(g, skill) {
    const p = g.p;
    if (g.choice) { const i = g.choice.findIndex((k) => k.tier === 'evo'); choose(g, Math.max(0, i)); return {}; }
    let t = null, bd = 60; const spot = g.op ? OP.spot(g) : null;
    // 장막에 가린 적은 뒤로 미룬다 (장막충이 있으면 그쪽이 먼저 잡힌다)
    for (const e of g.enemies) { if (e.under || !OPS.seen(g, e)) continue; const d = Math.hypot(e.x - p.x, e.z - p.z) - (e.type === 'bomber' ? 6 : 0) + (veiled(g, e, p) ? 12 : 0) + (FOE.guard(g, e, p) < 0.4 ? 24 : 0); if (d < bd) { bd = d; t = e; } }
    const tower = g.tower.open && (!t || bd > 14);
    const luck = tower ? null : GEAR.chance(g), gaze = g.op && OP.gaze(g), aim = gaze ? gaze : tower ? { x: 0, y: 5, z: g.tower.z, h: 0 } : luck && luck.shoot ? { x: luck.shoot.x, y: luck.shoot.y, z: luck.shoot.z, h: 0 } : t;
    // 중력닻: 셋 이상 뭉쳤거나 장막이 가렸을 때
    const hidden = !!t && veiled(g, t, p);
    const bunch = !!t && !tower && t.type !== 'boss' && (hidden || g.enemies.filter((e) => e.type !== 'boss' && Math.hypot(e.x - t.x, e.z - t.z) < 6).length >= 3);
    const anchor = bunch && !g.wells.length && unlocked(g, 5) && p.ammo[5] > 0;
    if (anchor || (unlocked(g, 5) && p.ammo[5] <= 0 && !g.enemies.length)) { switchWeapon(g, 5); if (p.ammo[5] <= 0) reload(g); }
    else {
      // 무리와 거대 개체에게 센 정도가 다르다 (tools/fps-weapons.js 로 잰 값). 진화한 무기는 절반만큼 더 세다
      const alone = !!t && t.max > 300 && g.enemies.filter((e) => e !== t && Math.hypot(e.x - t.x, e.z - t.z) < 8).length < 3, power = t && t.type === 'boss' ? [1, 1.2, 1.7, 1.4, 1.05] : alone ? [1, 1.2, 2.2, 2, 1.7] : [1, 1.1, 1.5, 3.3, 4.2];
      let best = 0, top = -1;
      for (let i = 0; i < 5; i++) { const s = power[i] * (p.evo[WEAPONS[i].id] ? 1.5 : 1); if (unlocked(g, i) && (i !== 1 || bd < 10 || arm(g, 1).flat) && (i !== 3 || bd > 7) && s > top) { top = s; best = i; } }
      switchWeapon(g, best);
    }
    if (g.op) { const at = OP.home(g), pad = g.pads.filter((q) => q.lv < 2 && padOpen(g, q) && Math.abs(q.z - at) < 34).sort((a, b) => Math.abs(a.z - at) - Math.abs(b.z - at))[0]; if (pad) build(g, pad); }
    else for (const pad of g.pads) if (pad.lv < 2 && padOpen(g, pad)) { build(g, pad); break; }
    shopping(g);
    let fire = false;
    if (aim) {
      const dx = aim.x - p.x, dz = aim.z - p.z, flat = Math.hypot(dx, dz);
      const y = tower ? aim.y : aim.y + aim.h * 0.55;
      const err = (1 - (skill == null ? 0.6 : skill)) * 0.09;
      p.yaw = Math.atan2(-dx, -dz) + (rand(g) - 0.5) * err;
      p.pitch = Math.atan2(y - p.y - 1.7, flat) + (rand(g) - 0.5) * err;
      fire = flat < 55;
      if (p.ult >= 100 && (flat < 30)) ultimate(g);
      const mound = p.nadeCd <= 0 && g.enemies.find((e) => e.under && e.mode === 'dig' && Math.hypot(e.x - p.x, e.z - p.z) < 12); if (mound) { const a = p.yaw, b = p.pitch; p.yaw = Math.atan2(-(mound.x - p.x), -(mound.z - p.z)); p.pitch = -0.2; grenade(g); p.yaw = a; p.pitch = b; }
      if ((flat < 14 || (hidden && flat < 22)) && !tower) grenade(g);
    }
    const away = dodge(g, skill); if (away) return Object.assign({ fire }, away);
    if (t && t.type === 'gate' && bd - 24 < 13 && FOE.guard(g, t, p) < 0.4) { const x = p.x - t.x, z = p.z - t.z, side = Math.sin(t.dir) * x + Math.cos(t.dir) * z >= 0 ? 1 : -1, near = Math.hypot(x, z) < 5 ? 0.6 : 0; return Object.assign({ fire }, walk(g, { x: Math.sin(t.dir) * side + x * near * 0.2, z: Math.cos(t.dir) * side - 0.35 + z * near * 0.2 })); }
    if (luck && luck.go) { const v = { x: luck.go.x - p.x, z: luck.go.z - p.z }; return Math.hypot(v.x, v.z) > 2.6 ? Object.assign({ fire }, walk(g, v)) : { fire }; }
    if (spot && Math.hypot(spot.x - p.x, spot.z - p.z) > (spot.tight || 5.5)) return Object.assign({ fire }, walk(g, { x: spot.x - p.x, z: spot.z - p.z }));
    if (spot && spot.tight) return { fire };
    const goal = spot ? spot.z + 1.5 : g.tower.open ? g.tower.z + 24 : g.op ? g.op.def.z - 6 : Math.max(g.tower.z + 26, -14 - g.stage * 30);
    // 가려진 적밖에 없으면 장막 안으로 파고든다
    const forward = hidden ? (Math.hypot(t.x - p.x, t.z - p.z) > 5 ? 1 : 0) : t && bd < 7 ? -1 : p.z > goal ? 1 : p.z < goal - 3 ? -1 : 0;
    const side = Math.sin(g.t * 1.7);
    return { fire, mx: Math.cos(p.yaw) * side, mz: Math.cos(p.yaw) * forward };
  }

  const api = { OPS: OPS.OPS, ops: OPS, might, weak: FOE.weak, guard: FOE.guard, escape: FOE.escape, nameOf: FOES.nameOf, byName: FOES.byName, WHY: FOES.WHY, CORE_Z, HALF, LANE, START_CREDITS, STAGES, ENEMIES, WEAPONS, SLOTS, PERKS, DIFF, WAVES_PER_STAGE, SHOP, price, shopOpen, buy, DEPOT: DEP.DEPOT, depotCost: DEP.cost, depotReady: DEP.ready, depotAdvice: DEP.advice, modLevel: DEP.mod, refit, hurtCore, veiled, MAPS, ACHIEVEMENTS: GOALS.ACHIEVEMENTS, record, totals: GOALS.totals, taskView: GOALS.view, wallDist, ELITES, makeElite, createGame, goEndless, step, fire, reload, switchWeapon, grenade, ultimate, build, nearPad, padOpen, turretCost, choose, learn, deal, hints, card: C.card, TIERS: C.TIERS, EVOS: C.EVOS, arm, gainXp, hitEnemy, spawnEnemy, hurtPlayer, trace, rating, bot, magSize, xpNeed, unlocked, weaponTier, aimDir };
  if (typeof module !== 'undefined') module.exports = api; else root.NF_FPS = api;
})(typeof window !== 'undefined' ? window : globalThis);
