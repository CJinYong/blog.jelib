/* 전략 게임의 판 사이 진행: 연구, 원정, 오늘의 작전, 도전 과제 (화면과 무관) */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const { FACTIONS, DIFFICULTY, MAPS, MUTATORS, STAGES, STYLES, HEROES } = node ? require('./data.js') : root.NF_DATA;
  const STORY = node ? require('./lane-story.js') : root.NF_LANE_STORY, QUEST = node ? require('./lane-quest.js') : root.NF_LANE_QUEST, LEAGUE = node ? require('./lane-league.js') : root.NF_LANE_LEAGUE;
  const S = node ? require('./sim.js') : root.NF_SIM, { ko } = node ? require('./lane-lang.js') : root.NF_LANG;
  const GRADES = ['F', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];

  /* 연구: 이긴 만큼 조금씩 강해진다. 다 올려도 난이도 한 단계를 넘지 않는 크기로 둔다 */
  const RESEARCH = [
    { id: 'stock', name: ko('초기 비축'), key: 'gold', per: 30, max: 5, base: 50, text: (v) => ko`시작 광석 +${v}`, icon: 'M12 3l8 6-8 12L4 9zM4 9h16M9 9l3 12 3-12' },
    { id: 'mine', name: ko('채굴 효율'), key: 'income', per: 0.3, max: 5, base: 60, text: (v) => ko`수입 +${v.toFixed(1)}/초`, icon: 'M4 20L14 10M9 4c5-1 9 2 11 7M6 8l10 10' },
    { id: 'train', name: ko('병사 훈련'), key: 'hp', per: 0.02, max: 5, base: 60, text: (v) => ko`병사 체력 +${Math.round(v * 100)}%`, icon: 'M12 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM5 21v-3a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v3' },
    { id: 'plate', name: ko('지휘관 장갑'), key: 'heroHp', per: 0.03, max: 5, base: 50, text: (v) => ko`지휘관 체력 +${Math.round(v * 100)}%`, icon: 'M12 2l8 3v7c0 5-4 8-8 10-4-2-8-5-8-10V5z' },
    { id: 'blade', name: ko('지휘관 무기'), key: 'heroDmg', per: 0.03, max: 5, base: 50, text: (v) => ko`지휘관 공격력 +${Math.round(v * 100)}%`, icon: 'M19 3L9 13M19 3l1 4L12 15M6 12l6 6M8 16l-4 5' },
    { id: 'wall', name: ko('방벽 공학'), key: 'towerHp', per: 0.03, max: 5, base: 50, text: (v) => ko`모든 건물 체력 +${Math.round(v * 100)}%`, icon: 'M4 21V8h3V5h3v3h4V5h3v3h3v13zM4 13h16M10 21v-4h4v4' },
    { id: 'chrono', name: ko('전투 연산'), key: 'cdr', per: 0.02, max: 5, base: 60, text: (v) => ko`스킬 대기 시간 -${Math.round(v * 100)}%`, icon: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 7v5l4 2' },
    { id: 'insight', name: ko('전술 통찰'), key: 'rerolls', per: 1, max: 2, base: 300, text: (v) => ko`카드 다시 뽑기 +${v}`, icon: 'M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5' },
  ];
  const item = (id) => RESEARCH.find((r) => r.id === id);
  const level = (p, id) => p.research[id] || 0;
  const cost = (id, lv) => Math.round(item(id).base * (1 + lv * 0.8) / 10) * 10;

  const ZERO = { games: 0, wins: 0, kills: 0, lastHits: 0, towers: 0, bosses: 0, slain: 0, time: 0, streak: 0, bestStreak: 0, dailies: 0 };
  const bitCount = (n) => (n & 1) + (n >> 1 & 1) + (n >> 2 & 1);
  function load(raw) {
    let o = null; try { o = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { /* 깨진 저장값 */ }
    o = o && typeof o === 'object' && !Array.isArray(o) ? o : {};
    const num = (v, max) => (Number.isFinite(v) && v > 0 ? Math.min(max || 1e12, Math.floor(v)) : 0), obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    const pickNum = (src, ids, max) => { const r = {}; for (const id of ids) { const v = num(obj(src)[id], typeof max === 'function' ? max(id) : max); if (v) r[id] = v; } return r; };
    const p = { shards: num(o.shards), xp: num(o.xp), stats: {}, best: {}, flags: {} };
    p.research = pickNum(o.research, RESEARCH.map((r) => r.id), (id) => item(id).max);
    p.stars = pickNum(o.stars, STAGES.map((s) => s.id), 7);
    p.fails = pickNum(o.fails, STAGES.map((s) => s.id), 99); // 원정 단계마다 연달아 진 횟수
    p.league = LEAGUE.clean(o.league);
    p.done = pickNum(o.done, ACHIEVEMENTS.map((a) => a.id), 1);
    for (const k in ZERO) p.stats[k] = num(obj(o.stats)[k]);
    p.factionWins = pickNum(o.factionWins, Object.keys(FACTIONS)); p.mapWins = pickNum(o.mapWins, Object.keys(MAPS)); p.diffWins = pickNum(o.diffWins, Object.keys(DIFFICULTY));
    p.best = pickNum(o.best, ['score', 'lastHits', 'kills', 'fast', 'grade']);
    p.flags = pickNum(o.flags, ['perfect', 'nodeath', 'comeback', 'wells', 'legend', 'geared', 'gunner', 'aces', 'guide', 'menu', ...STORY.FLAGS], 1);
    p.horde = pickNum(o.horde, Object.keys(MAPS), 999); // 무한 방어: 전장마다 가장 멀리 간 물결
    p.mastery = pickNum(o.mastery, Object.keys(SKINS), 1e6); p.skins = pickNum(o.skins, Object.keys(SKINS)); for (const id in p.skins) if (p.skins[id] > 3) delete p.skins[id];
    p.day = typeof o.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(o.day) ? o.day : ''; p.quest = QUEST.clean(o.quest);
    return p;
  }

  // 첫 화면에 보일 메뉴: 처음에는 필요한 것만, 해 볼수록 늘어난다. '모든 메뉴 보기'를 누르면 처음부터 다 보인다
  const OPEN = [['free', 0], ['help', 0], ['stages', 1], ['heroes', 1], ['lab', 1], ['daily', 1], ['league', 3], ['horde', 3], ['log', 3], ['feats', 3]];
  const navOpen = (p, id) => { const q = OPEN.find((v) => v[0] === id); return !q || !!p.flags.menu || p.stats.games >= q[1]; }, navAll = (p) => OPEN.every((q) => navOpen(p, q[0]));

  function buy(p, id) {
    const r = item(id); if (!r) return false;
    const lv = level(p, id), c = cost(id, lv); if (lv >= r.max || p.shards < c) return false;
    p.shards -= c; p.research[id] = lv + 1; return true;
  }
  const boost = (p) => { const b = {}; for (const r of RESEARCH) if (level(p, r.id)) b[r.key] = r.per * level(p, r.id); return b; };

  /* 지휘관 숙련도와 겉모습: 색만 바뀌고 능력은 같다. dye 는 모델의 부품 색 이름을 바꿔 칠한다 */
  const SKIN_AT = [1, 3, 6, 10], SKINS = Object.fromEntries(Object.entries({
    sera: [[ko('사막 정찰'), '#c2a56e', { DARK: '#3a3226', GUN: '#5a4d38', GOLD: '#f0e2b8' }], [ko('설원'), '#dfe6ee', { DARK: '#2b3a52', GUN: '#4a5f80', GOLD: '#7fb4e8' }], [ko('검은 별'), '#2c303c', { DARK: '#14161d', GUN: '#20232e', METAL: '#b9973f', GOLD: '#ffd24a' }]],
    rowan: [[ko('조선소'), '#2f8f86', { DARK: '#16302f', AMBER: '#ffe08a' }], [ko('은빛 갑판'), '#c3ccd8', { DARK: '#26304a', AMBER: '#4aa3ff' }], [ko('용광로'), '#33302f', { DARK: '#17120f', GUN: '#3d2a1e', METAL: '#c08a48' }]],
    veska: [[ko('심해 산호'), '#2b9aa0', { FLESH: '#123a4a', BONE: '#cfeee6' }], [ko('백골'), '#d8d0b4', { FLESH: '#3c4a38', BONE: '#8a7f62' }], [ko('밤의 여왕'), '#2d2a44', { FLESH: '#17131f', BONE: '#e0c46a' }]],
    sirak: [[ko('푸른 독'), '#3a78c8', { FLESH: '#14264a', BONE: '#d6e6ff' }], [ko('이끼 돌'), '#8f9a86', { FLESH: '#39423a', BONE: '#5f6a52' }], [ko('검은 늪'), '#26302a', { FLESH: '#101611', BONE: '#b8f06a' }]],
    neris: [[ko('새벽빛'), '#58a8f0', { GOLD: '#e6f4ff' }], [ko('백수정'), '#e4e9f7', { GOLD: '#9fb4dc' }], [ko('한밤의 별'), '#2b2d5e', { GOLD: '#ffd24a' }]],
    irion: [[ko('비취 칼날'), '#37b592', { GOLD: '#e8f5d8' }], [ko('은의 가면'), '#b7c3d6', { GOLD: '#6f86b4' }], [ko('흑요석'), '#2a2636', { GOLD: '#ffc552' }]],
    harin: [[ko('야전 상의'), '#5f8a4a', { DARK: '#2c3020', GOLD: '#f0dca0' }], [ko('의장대'), '#e6e2d6', { DARK: '#23315a', GUN: '#3d4d78', GOLD: '#e8b84a' }], [ko('그림자 부대'), '#2f3a36', { DARK: '#141a18', GUN: '#22302a', GOLD: '#a8ff9a' }]],
    morna: [[ko('은행나무'), '#d4c04a', { FLESH: '#4a3a18', BONE: '#fff2c8' }], [ko('자작나무'), '#dcd8c4', { FLESH: '#4a4a3c', BONE: '#8f8a72' }], [ko('흑단'), '#30281f', { FLESH: '#16120d', BONE: '#7fe0c0' }]],
    orbel: [[ko('새벽 하늘'), '#3fb0c8', { GOLD: '#ffe9c2' }], [ko('은하수'), '#cfd8ff', { GOLD: '#8a9be0' }], [ko('월식'), '#2c2140', { GOLD: '#ff7a4a' }]],
  }).map(([id, list]) => [id, [{ id: 0, name: ko('기본'), at: 1 }, ...list.map(([name, color, dye], i) => ({ id: i + 1, name, at: SKIN_AT[i + 1], color, dye }))]]));
  const MASTER = 10;
  function mastery(p, id) { let level = 1, now = p.mastery[id] || 0; for (;;) { const next = 100 + (level - 1) * 50; if (level >= MASTER) return { level, now: 0, next: 0 }; if (now < next) return { level, now, next }; now -= next; level++; } }
  const skinOpen = (p, id, i) => !!(SKINS[id] && SKINS[id][i]) && mastery(p, id).level >= SKINS[id][i].at;
  const skinOf = (p, id) => (skinOpen(p, id, p.skins[id] || 0) ? p.skins[id] || 0 : 0);
  function wear(p, id, i) { if (!skinOpen(p, id, i)) return false; p.skins[id] = i; return true; }
  function train(p, r, n) { // 그 판을 이끈 지휘관이 익숙해진다
    if (!SKINS[r.hero]) return null; const from = mastery(p, r.hero).level, gain = Math.max(5, Math.round(n * (DIFF_PAY[r.difficulty] || 1))); p.mastery[r.hero] = Math.min(1e6, (p.mastery[r.hero] || 0) + gain);
    const to = mastery(p, r.hero).level, s = SKINS[r.hero].find((q) => q.at > from && q.at <= to); return { id: r.hero, gain, from, to, skin: s ? s.name : '' };
  }

  /* 계급 */
  const RANKS = [ko('훈련병'), ko('정찰병'), ko('분대장'), ko('소대장'), ko('중대장'), ko('대대장'), ko('연대장'), ko('여단장'), ko('사단장'), ko('군단장'), ko('함대 사령관'), ko('성운 원수')];
  function rank(xp) {
    let lv = 1, now = xp, need = 200;
    while (now >= need) { now -= need; lv++; need = 200 + (lv - 1) * 120; }
    return { level: lv, name: RANKS[Math.min(RANKS.length - 1, Math.floor((lv - 1) / 2))], now, need };
  }

  /* 원정 목표 */
  const mmss = (t) => (t % 60 ? ko`${Math.floor(t / 60)}분 ${t % 60}초` : ko`${Math.floor(t / 60)}분`);
  const GOAL = {
    time: [(v) => ko`${mmss(v)} 안에 승리`, (r, v) => r.time <= v], lost: [(v) => (v ? ko`잃은 방어탑 ${v}개 이하` : ko('방어탑을 하나도 잃지 않기')), (r, v) => r.lost <= v],
    deaths: [(v) => (v ? ko`지휘관 사망 ${v}번 이하` : ko('지휘관이 쓰러지지 않기')), (r, v) => r.deaths <= v], lastHits: [(v) => ko`막타 ${v}번`, (r, v) => r.lastHits >= v],
    kills: [(v) => ko`적 ${v}명 처치`, (r, v) => r.kills >= v], bosses: [(v) => ko`고대 수호자 ${v}번 처치`, (r, v) => r.bosses >= v],
    slain: [() => ko('각성한 적 지휘관 쓰러뜨리기'), (r) => r.slain > 0], shots: [(v) => ko`궤도포 ${v}번 쏘기`, (r, v) => r.shots >= v],
    core: [(v) => ko`본진 체력 ${v}% 이상 지키기`, (r, v) => r.core >= v], calls: [(v) => ko`다음 물결을 ${v}번 일찍 부르기`, (r, v) => r.calls >= v],
    wells: [(v) => ko`거점 ${v}곳을 쥐고 승리`, (r, v) => r.wells >= v], grade: [(v) => ko`${v}등급 이상`, (r, v) => GRADES.indexOf(r.grade) >= GRADES.indexOf(v)],
  };
  const goalText = ([k, v]) => GOAL[k][0](v), goalMet = (r, [k, v]) => GOAL[k][1](r, v);
  // 전투 중 보여 줄 상태: done 이룸, fail 놓침, open 진행 중
  function goalState(r, [k, v]) {
    const met = goalMet(r, [k, v]), cap = k === 'time' || k === 'lost' || k === 'deaths', name = { lost: ko('잃은 방어탑'), deaths: ko('지휘관 사망'), lastHits: ko('막타'), kills: ko('처치'), bosses: ko('수호자'), wells: ko('거점'), calls: ko('일찍 부르기'), slain: ko('각성 지휘관'), shots: ko('궤도포') }[k];
    if (k === 'core') return { state: met ? 'open' : 'fail', text: ko`본진 체력 ${r.core}% (${v}% 이상)` };
    return { state: k === 'grade' ? 'open' : cap ? (met ? 'open' : 'fail') : met && k !== 'wells' ? 'done' : 'open', text: name ? `${name} ${cap ? r[k] : Math.min(r[k], v)}/${v}` : goalText([k, v]) };
  }
  const stage = (id) => STAGES.find((s) => s.id === id);
  const stageBits = (s, r) => (r.win ? 1 | (goalMet(r, s.goals[0]) ? 2 : 0) | (goalMet(r, s.goals[1]) ? 4 : 0) : 0);
  function unlocked(p, id) { const i = STAGES.findIndex((s) => s.id === id); return i === 0 || (i > 0 && !!((p.stars[STAGES[i - 1].id] || 0) & 1)); }
  // 첫 지휘관은 처음부터, 두 번째와 세 번째는 그 종족으로 need 번 이기면
  const heroNeed = (id) => (HEROES[id] ? HEROES[id].need : Infinity), heroOpen = (p, id) => { const h = HEROES[id]; return !!h && (p.factionWins[h.faction] || 0) >= h.need; };
  const starCount = (p) => Object.values(p.stars).reduce((a, b) => a + bitCount(b), 0);
  const ruleGame = (ids) => ({ rules: Object.assign({}, ...ids.map((id) => MUTATORS.find((m) => m.id === id).rules)) });
  // 지원: 같은 단계에서 두 번 연달아 지면 받을 수 있다. 적이 덜 아프게 때리고 늦게, 적게 온다. 별과 보상은 그대로다
  // 지원: 같은 단계에서 두 번 질 때마다 한 단계씩 두터워진다. hit 적이 주는 피해, rest 적이 병력을 사지 않는 처음 몇 초, most 적이 거느리는 수
  const AID = [{ hit: 0.7, rest: 45, most: 10 }, { hit: 0.55, rest: 60, most: 8 }, { hit: 0.4, rest: 75, most: 6 }], aidLevel = (p, id) => Math.min(AID.length, Math.floor((p.fails[id] || 0) / 2));
  function lessonOf(s, aid) { if (!aid) return s.lesson; const b = s.lesson || DIFFICULTY[s.difficulty], a = AID[Math.min(AID.length, +aid) - 1]; return Object.assign({}, s.lesson, { hit: Math.round((b.hit || 1) * a.hit * 100) / 100, rest: Math.max(a.rest, b.rest || 0), most: Math.min(a.most, b.most || a.most) }); }
  const aidText = (n) => ko`${n}단계 지원: 적이 주는 피해가 ${Math.round((1 - AID[n - 1].hit) * 100)}% 줄고, 처음 ${AID[n - 1].rest}초 동안 적이 병력을 사지 않습니다. 별과 보상은 그대로입니다.`;
  const stageGame = (s, aid) => Object.assign({ enemy: s.enemy, map: s.map, difficulty: s.difficulty, styles: [null, s.style], heroes: [null, s.hero || null], boost: [null, s.foe] }, { rules: Object.assign(ruleGame(s.rules).rules, s.hold ? { horde: true, hold: s.hold } : null, s.awaken ? { awaken: Object.assign({}, s.awaken) } : null, s.lesson || aid ? { lesson: lessonOf(s, aid) } : null) });

  /* 오늘의 작전: 날짜로 정해지는 전장·상대·특수 규칙 두 가지 */
  function daily(day) {
    let h = 2166136261; for (const c of day) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    const next = (n) => { h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; h ^= h >>> 13; h >>>= 0; return h % n; }, of = (o) => Object.keys(o)[next(Object.keys(o).length)];
    const a = next(MUTATORS.length), b = (a + 1 + next(MUTATORS.length - 1)) % MUTATORS.length;
    const r = { day, map: of(MAPS), enemy: of(FACTIONS), difficulty: ['normal', 'normal', 'hard'][next(3)], rules: [MUTATORS[a].id, MUTATORS[b].id], style: of(STYLES), seed: next(1e6) };
    r.hero = FACTIONS[r.enemy].heroes[next(3)].id; return r;
  }

  // 성운 리그의 다음 판. 연구의 힘은 붙지 않는다
  function leagueGame(p) { const q = LEAGUE.match(p.league.pts, p.league.n), o = ruleGame(q.rules); if (q.lesson) o.rules.lesson = Object.assign({}, q.lesson); return Object.assign(o, { enemy: q.enemy, map: q.map, difficulty: q.difficulty, styles: [null, q.style], heroes: [null, q.hero], boost: [null, q.boost], seed: q.seed }); }

  const leagueRules = (pts, n) => LEAGUE.match(pts, n).rules;

  /* 도전 과제: at 은 [지금 값, 목표 값] */
  const flag = (k) => (p) => [p.flags[k] || 0, 1], stat = (k, n) => (p) => [p.stats[k], n], allWins = (o, src) => (p) => [Object.keys(src).filter((k) => p[o][k]).length, Object.keys(src).length];
  const topWave = (p) => Math.max(0, ...Object.values(p.horde));
  const ACHIEVEMENTS = [
    { id: 'first', name: ko('첫 승전보'), desc: ko('한 번 이기기'), pay: 50, at: stat('wins', 1) },
    { id: 'win10', name: ko('노련한 지휘관'), desc: ko('10번 이기기'), pay: 100, at: stat('wins', 10) },
    { id: 'win50', name: ko('전선의 전설'), desc: ko('50번 이기기'), pay: 300, at: stat('wins', 50) },
    { id: 'streak3', name: ko('연승 가도'), desc: ko('세 판 이어서 이기기'), pay: 80, at: stat('bestStreak', 3) },
    { id: 'streak7', name: ko('멈출 수 없다'), desc: ko('일곱 판 이어서 이기기'), pay: 200, at: stat('bestStreak', 7) },
    { id: 'threefold', name: ko('세 갈래 길'), desc: ko('세 종족으로 모두 이기기'), pay: 120, at: allWins('factionWins', FACTIONS) },
    { id: 'traveler', name: ko('전장 순례'), desc: ko('모든 전장에서 이기기'), pay: 80, at: allWins('mapWins', MAPS) },
    { id: 'hero', name: ko('영웅의 이름'), desc: ko('영웅 난이도에서 이기기'), pay: 120, at: (p) => [(p.diffWins.hard || 0) + (p.diffWins.nightmare || 0), 1] },
    { id: 'nightmare', name: ko('악몽을 넘어'), desc: ko('SSS 악몽 난이도에서 이기기'), pay: 250, at: (p) => [p.diffWins.nightmare || 0, 1] },
    { id: 'gradeS', name: ko('S급 지휘'), desc: ko('S등급 이상 받기'), pay: 60, at: (p) => [p.best.grade || 0, 5] },
    { id: 'gradeSSS', name: ko('SSS급 지휘'), desc: ko('SSS등급 받기'), pay: 250, at: (p) => [p.best.grade || 0, 7] },
    { id: 'fast', name: ko('번개 공세'), desc: ko('6분 안에 이기기'), pay: 100, at: (p) => [p.best.fast && p.best.fast <= 360 ? 1 : 0, 1] },
    { id: 'perfect', name: ko('철벽'), desc: ko('방어탑을 하나도 잃지 않고 이기기'), pay: 120, at: flag('perfect') },
    { id: 'nodeath', name: ko('불사신'), desc: ko('지휘관이 쓰러지지 않고 이기기'), pay: 100, at: flag('nodeath') },
    { id: 'comeback', name: ko('역전의 명수'), desc: ko('방어탑 2개를 모두 잃고도 이기기'), pay: 120, at: flag('comeback') },
    { id: 'wells', name: ko('거점의 주인'), desc: ko('두 거점을 모두 쥔 채 이기기'), pay: 60, at: flag('wells') },
    { id: 'gunner', name: ko('궤도 포수'), desc: ko('한 전투에서 궤도포를 5번 쏘고 이기기'), pay: 80, at: flag('gunner') },
    { id: 'legend', name: ko('전설을 쥐다'), desc: ko('전설 카드를 고른 판에서 이기기'), pay: 60, at: flag('legend') },
    { id: 'geared', name: ko('완전 무장'), desc: ko('장비 세 개를 모두 2단계로 맞추고 이기기'), pay: 80, at: flag('geared') },
    { id: 'aces', name: ko('최정예 부대'), desc: ko('세 병과를 모두 에이스로 올리고 이기기'), pay: 100, at: flag('aces') },
    { id: 'hits60', name: ko('마지막 한 방'), desc: ko('한 판에서 막타 60번'), pay: 80, at: (p) => [p.best.lastHits || 0, 60] },
    { id: 'hits1000', name: ko('광석 사냥꾼'), desc: ko('막타 모두 1,000번'), pay: 200, at: stat('lastHits', 1000) },
    { id: 'kills2000', name: ko('전쟁 기계'), desc: ko('적 모두 2,000명 처치'), pay: 200, at: stat('kills', 2000) },
    { id: 'boss10', name: ko('수호자 사냥꾼'), desc: ko('고대 수호자 10번 처치'), pay: 120, at: stat('bosses', 10) },
    { id: 'slain5', name: ko('각성을 넘어'), desc: ko('각성한 적 지휘관 5번 쓰러뜨리기'), pay: 150, at: stat('slain', 5) },
    { id: 'daily5', name: ko('매일의 전장'), desc: ko('오늘의 작전 5번 승리'), pay: 150, at: stat('dailies', 5) },
    { id: 'leagueA', name: ko('A 리그의 문'), desc: ko('성운 리그에서 A 리그에 오르기'), pay: 100, at: (p) => [p.league.best, LEAGUE.WIDE * 3] },
    { id: 'leagueS', name: ko('S 리그의 문'), desc: ko('성운 리그에서 S 리그에 오르기'), pay: 200, at: (p) => [p.league.best, LEAGUE.WIDE * 4] },
    { id: 'leagueSSS', name: ko('성운의 정점'), desc: ko('성운 리그에서 SSS 리그에 오르기'), pay: 500, at: (p) => [p.league.best, LEAGUE.TOP] },
    { id: 'horde10', name: ko('굳건한 방벽'), desc: ko('무한 방어에서 10번째 물결까지 버티기'), pay: 80, at: (p) => [topWave(p), 10] },
    { id: 'horde20', name: ko('무너지지 않는 전선'), desc: ko('무한 방어에서 20번째 물결까지 버티기'), pay: 200, at: (p) => [topWave(p), 20] },
    { id: 'horde30', name: ko('성운의 방패'), desc: ko('무한 방어에서 30번째 물결까지 버티기'), pay: 400, at: (p) => [topWave(p), 30] },
    { id: 'stars15', name: ko('별을 모으는 자'), desc: ko('원정 별 15개'), pay: 120, at: (p) => [starCount(p), 15] },
    { id: 'stars45', name: ko('성운의 주인'), desc: ko('원정의 별을 모두 모으기'), pay: 500, at: (p) => [starCount(p), STAGES.length * 3] },
  ];

  /* 전투 결과 요약과 정산 */
  function summary(g, ctx) {
    const home = g.forts.find((e) => e.team === 0 && e.kind === 'core'), [a, b] = g.sides, r = S.rating(g) || { win: false, score: 0, grade: 'F' };
    return Object.assign({ mode: 'free' }, ctx, {
      win: r.win, grade: r.grade, score: r.score, difficulty: g.difficulty, faction: a.key, hero: a.f.hero.id, enemy: b.key, map: g.map.id, time: Math.round(g.over ? g.over.time : g.t),
      kills: a.stats.kills, lastHits: a.stats.lastHits, towers: a.stats.towers, lost: b.stats.towers, bosses: a.stats.bosses, deaths: a.stats.deaths, wells: g.wells.filter((w) => w.owner === 0).length, cards: a.cards.slice(), gear: [a.gear, b.gear].map((l) => l.map((q) => Object.assign({}, q))),
      wave: g.rules.horde ? g.waveN : 0, hold: g.rules.hold || 0, calls: g.calls, slain: a.stats.slain, shots: a.stats.shots, foeShots: b.stats.shots, awoke: !!g.awoke, core: Math.max(0, Math.floor(home.hp / home.maxHp * 100)), eco: a.eco, ranks: [a, b].map((s) => s.f.units.map((u) => ({ id: u.id, lv: S.rankOf(s, u.id), n: s.buys[u.id] || 0, dmg: Math.round(deed(s, u.id).dmg), kills: deed(s, u.id).kills }))), aces: a.f.units.filter((u) => S.rankOf(a, u.id) > 1).length, built: g.slots.filter((q) => q.team === 0 && q.ent).length, foeBosses: b.stats.bosses, dmg: [a.stats.dmg, b.stats.dmg], track: g.track, log: g.log,
    });
  }
  function guided(p) { if (p.flags.guide) return 0; p.flags.guide = 1; p.shards += 40; return 40; } // 첫 전투 길잡이를 마친 상. 한 번만
  const deed = (s, id) => (s.stats.by || {})[id] || { dmg: 0, kills: 0 };
  // 우리 편에서 가장 많이 때린 병과
  function star(r) { const l = ((r.ranks || [])[0] || []).filter((q) => q.dmg > 0).sort((a, b) => b.dmg - a.dmg); return l[0] || null; }
  // 적이 에이스로 키운 병과에 잘 맞서는 내 병과를 거의 안 뽑았으면 알려 준다
  function answer(r) {
    if (!r.ranks) return ''; const { MATCH } = node ? require('./data.js') : root.NF_DATA, mine = r.ranks[0], all = mine.reduce((a, q) => a + q.n, 0), top = r.ranks[1].filter((q) => q.lv > 1).sort((a, b) => b.n - a.n)[0]; if (!top) return '';
    const best = mine.find((q) => q.id === MATCH[top.id][r.faction]); if (!best || best.n * 4 >= all) return ''; const name = (id) => Object.values(FACTIONS).flatMap((f) => f.units).find((u) => u.id === id).name;
    return ko`적이 ${name(top.id)}을(를) 에이스로 키웠습니다. 가장 잘 맞서는 ${name(best.id)}을(를) 더 뽑아 보세요. 적이 키우는 병과는 전투 화면 오른쪽 아래에 보입니다.`;
  }
  // 졌을 때 가장 크게 모자랐던 것 하나를 짚어 준다
  function advice(r) {
    const min = r.time / 60, d = r.dmg[0], sum = d.hero + d.unit + d.fort || 1, map = MAPS[r.map], back = r.track.filter((p) => p.v < 0.42).length / (r.track.length || 1);
    if (r.awoke && !r.slain) return ko('각성한 적 지휘관을 넘지 못했습니다. 바닥에 예고가 차오르면 비켜서고, 결전 병기와 스킬을 아껴 두었다가 한꺼번에 쏟아부으세요.');
    if (r.deaths >= 3) return ko`지휘관이 ${r.deaths}번 쓰러졌습니다. 체력이 3분의 1쯤 남으면 귀환하세요.`;
    if (!r.eco && min > 3) return ko('채굴 강화를 한 번도 하지 않았습니다. 1~2분쯤 첫 강화를 하면 뒤로 갈수록 차이가 커집니다.');
    if (r.shop && min > 6 && !r.gear[0].length) return ko('지휘관 장비를 하나도 사지 않았습니다. 귀환했을 때 본진에서 장비부터 맞추면 싸움이 한결 쉬워집니다.');
    const rival = answer(r); if (rival) return rival;
    if (r.foeBosses > r.bosses) return ko('적이 수호자를 가져갔습니다. 수호자가 깨어나면 병력과 함께 먼저 잡으세요.');
    if (r.lastHits < min * 4) return ko`막타가 ${r.lastHits}번이었습니다. 적 병사의 체력이 바닥일 때 때리면 광석을 네 배로 받습니다.`;
    if (map.fire && !r.wells) return ko('화로를 하나도 쥐지 못했습니다. 화로를 먼저 차지하고, 눈보라가 칠 때 짧아진 탑을 노리세요.');
    if (map.cannon && r.foeShots > r.shots) return ko`궤도포를 적이 ${r.foeShots}번, 우리가 ${r.shots}번 쏘았습니다. 쏘기 직전에 병력과 함께 가운데 발전기를 차지하세요.`;
    if (map.wells.length && !map.cannon && !r.wells) return ko('광맥 거점을 하나도 쥐지 못했습니다. 병사를 한쪽 길로 몰아 한 곳부터 차지하세요.');
    if (d.unit / sum < 0.2) return ko`준 피해 가운데 병력의 몫이 ${Math.round(d.unit / sum * 100)}%뿐입니다. 광석이 남지 않게 병력을 꾸준히 내보내세요.`;
    if (d.hero / sum < 0.15) return ko`준 피해 가운데 지휘관의 몫이 ${Math.round(d.hero / sum * 100)}%뿐입니다. 스킬을 아끼지 말고 병사가 몰린 곳에 쓰세요.`;
    if (back > 0.5) return ko('전투의 절반 넘게 전선이 우리 쪽에 있었습니다. 첫 충돌이 벌어지기 전에 병력을 모아 물결과 함께 내보내세요.');
    return r.built < 2 ? ko('방어탑이 적었습니다. + 자리에 두 개쯤 세우면 지휘관이 자리를 비워도 버팁니다.') : ko('연구소에서 성운석으로 연구하면 다음 전투가 쉬워집니다.');
  }
  const DIFF_PAY = { easy: 0.7, normal: 1, hard: 1.4, nightmare: 1.9 };
  // 무한 방어: 버틴 물결만큼 받는다. 승패가 없으므로 연승과 등급 기록은 그대로 둔다
  function settleHorde(p, r, lines, pay, before, had) {
    const st = p.stats, old = p.horde[r.map] || 0, d = DIFF_PAY[r.difficulty] || 1, record = !r.dare && r.wave > old; st.games++; for (const k of ['kills', 'lastHits', 'bosses', 'time']) st[k] += r[k];
    pay(ko`${r.wave}번째 물결까지 버팀`, (r.wave * 5 + Math.max(0, r.wave - 10) * 3) * d); if (record) { p.horde[r.map] = r.wave; if (old) pay(ko('새 기록'), (r.wave - old) * 6); }
    const quests = QUEST.advance(p, r, r.today, pay), fresh = grant(p, pay), xp = Math.round(r.wave * 9 * d); p.xp += xp;
    return { quests, joined: null, mastery: train(p, r, r.wave * 8), lines, shards: p.shards - had, xp, newStars: 0, bits: 0, fresh, record, old, rankUp: rank(p.xp).level > before };
  }
  function grant(p, pay) { const fresh = ACHIEVEMENTS.filter((a) => { if (p.done[a.id]) return false; const [n, max] = a.at(p); return n >= max; }); for (const a of fresh) { p.done[a.id] = 1; pay(ko`도전 과제 「${a.name}」`, a.pay); } return fresh; }
  function settle(p, r) {
    const st = p.stats, before = rank(p.xp).level, lines = [], pay = (name, n) => { n = Math.round(n); if (n > 0) { lines.push([name, n]); p.shards += n; } }, had = p.shards;
    if (r.mode === 'horde') return settleHorde(p, r, lines, pay, before, had);
    st.games++; for (const k of ['kills', 'lastHits', 'towers', 'bosses', 'time']) st[k] += r[k]; st.slain += r.slain || 0;
    const grade = Math.max(0, GRADES.indexOf(r.grade)), d = DIFF_PAY[r.difficulty] || 1;
    pay(r.win ? ko('승리') : ko('참전'), (r.win ? 50 : 15 + Math.min(15, r.time / 40)) * d);
    if (r.win) pay(ko`${r.grade}등급`, grade * 7 * d);
    p.best.score = Math.max(p.best.score || 0, r.score); p.best.lastHits = Math.max(p.best.lastHits || 0, r.lastHits); p.best.kills = Math.max(p.best.kills || 0, r.kills); p.best.grade = Math.max(p.best.grade || 0, grade);
    for (const k in p.best) if (!p.best[k]) delete p.best[k];
    let newStars = 0; if (r.mode === 'stage' && stage(r.stage)) { if (r.win) delete p.fails[r.stage]; else p.fails[r.stage] = (p.fails[r.stage] || 0) + 1; }
    if (r.win) {
      const inc = (o, k) => { o[k] = (o[k] || 0) + 1; }; st.wins++; st.streak++; st.bestStreak = Math.max(st.bestStreak, st.streak);
      inc(p.factionWins, r.faction); inc(p.mapWins, r.map); inc(p.diffWins, r.difficulty);
      if (!r.hold) p.best.fast = Math.max(1, Math.min(p.best.fast || 1e9, r.time));
      const f = { perfect: r.lost === 0, nodeath: r.deaths === 0, comeback: r.lost >= 2, wells: r.wells >= 2, gunner: r.shots >= 5, aces: r.aces >= 3, geared: !!r.gear && r.gear[0].length > 2 && r.gear[0].every((q) => q.lv > 1), legend: r.cards.some((id) => { const c = (node ? require('./data.js') : root.NF_DATA).CARDS.find((x) => x.id === id); return c && c.tier === 3; }) };
      for (const k in f) if (f[k]) p.flags[k] = 1;
      if (r.mode === 'stage' && stage(r.stage)) {
        const old = p.stars[r.stage] || 0, all = old | stageBits(stage(r.stage), r); newStars = bitCount(all) - bitCount(old); p.stars[r.stage] = all; pay(ko`새 별 ${newStars}개`, newStars * 40);
      }
      if (r.mode === 'daily' && r.day && r.day !== p.day) { p.day = r.day; st.dailies++; pay(ko('오늘의 작전 첫 승리'), 120); }
    } else st.streak = 0;
    const league = r.mode === 'league' ? LEAGUE.settle(p, r, pay) : null, quests = QUEST.advance(p, r, r.today, pay), fresh = grant(p, pay);
    const recruit = r.win && FACTIONS[r.faction].heroes.find((h) => h.need && h.need === p.factionWins[r.faction]), joined = recruit ? recruit.id : null; // 이긴 횟수가 차면 새 지휘관이 합류
    const xp = Math.round((r.win ? 90 + grade * 10 : 35) * d + newStars * 30); p.xp += xp;
    return { league, quests, joined, mastery: train(p, r, r.win ? 90 + grade * 6 : 45), lines, shards: p.shards - had, xp, newStars, bits: r.mode === 'stage' && stage(r.stage) ? stageBits(stage(r.stage), r) : 0, fresh, rankUp: rank(p.xp).level > before };
  }

  /* 기록 옮기기: 저장값을 짧은 글로 바꾸고 되살린다. 끝의 검사 값이 맞지 않으면(잘리거나 바뀌면) 받지 않는다 */
  const check = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h.toString(36); };
  const seal = (head, v) => { const s = btoa(JSON.stringify(v)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); return `${head}.${s}.${check(s)}`; };
  function open(head, code) {
    const m = /^(\w+)\.([\w-]+)\.(\w+)$/.exec(String(code || '').replace(/\s+/g, '')); if (!m || m[1] !== head || check(m[2]) !== m[3]) return null;
    try { return JSON.parse(atob(m[2].replace(/-/g, '+').replace(/_/g, '/'))); } catch (e) { return null; }
  }
  function pack(p) { const o = {}; for (const k in p) if (typeof p[k] !== 'object' || Object.keys(p[k]).length) o[k] = p[k]; return seal('NF1', o); }
  function unpack(code) { const o = open('NF1', code); return o && typeof o === 'object' ? load(o) : null; }

  const api = { star, deed, seal, open, pack, unpack, SKINS, mastery, skinOpen, skinOf, wear, RESEARCH, ACHIEVEMENTS, load, level, cost, buy, boost, rank, goalText, goalMet, goalState, unlocked, heroOpen, heroNeed, starCount, bitCount, ruleGame, stageGame, leagueGame, leagueRules, stage, daily, summary, settle, advice, guided, navOpen, navAll, AID, aidLevel, aidText };
  if (node) module.exports = api; else root.NF_LANE_META = api;
})(typeof window !== 'undefined' ? window : globalThis);
