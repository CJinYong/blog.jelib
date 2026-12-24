/* 성운 전선 — 도전장: 방금 싸운 판의 조건과 점수를 짧은 코드로 적어 보낸다. 받은 사람은 같은 적, 같은 전장, 같은 지휘관, 같은 연구로 싸워 점수를 겨룬다 */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, D = node ? require('./data.js') : root.NF_DATA, META = node ? require('./lane-meta.js') : root.NF_LANE_META, TAPE = node ? require('./lane-replay.js') : root.NF_LANE_REPLAY;
  const HEAD = 'NFD1', GRADES = ['F', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'], MODES = ['free', 'stage', 'daily', 'horde', 'league'];
  const whole = (v, max) => (Number.isInteger(v) && v >= 0 && v <= max ? v : null), has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);

  // run: 어떤 판이었나, o: 전투를 만들 때 쓴 값, r: 결과 요약
  function write(run, o, r) {
    const mode = run.dare ? run.dare.mode : run.mode, ref = run.dare ? run.dare.ref : mode === 'stage' ? run.stage : mode === 'daily' ? run.day : mode === 'league' ? `${run.pts}-${run.n}` : '';
    return META.seal(HEAD, [TAPE.mark(), MODES.indexOf(mode), ref || '', o.faction, o.heroes[0] || D.FACTIONS[o.faction].heroes[0].id, o.enemy, o.heroes[1] || D.FACTIONS[o.enemy].heroes[0].id, o.map, o.difficulty, o.seed, (o.boost && o.boost[0]) || {}, r.score, GRADES.indexOf(r.grade), r.time, r.win ? 1 : 0, r.wave || 0]);
  }
  /* 받은 코드를 전투로 바꾼다. 모르는 값이 하나라도 있으면 받지 않는다 */
  function read(code) {
    const text = String(code || ''), find = (s) => META.open(HEAD, (s.match(/NFD1\.[\w-]+\.\w+/) || [''])[0]), a = find(text) || find(text.replace(/\s+/g, '')); // 인사말이 함께 붙어 오거나 줄이 바뀐 것도 읽는다
    if (!Array.isArray(a) || a.length !== 16) return null;
    const [rules, m, ref, faction, hero, enemy, foe, map, difficulty, seed, power, score, grade, time, win, wave] = a, mode = MODES[m];
    if (!mode || !has(D.FACTIONS, faction) || !has(D.FACTIONS, enemy) || !has(D.MAPS, map) || !has(D.DIFFICULTY, difficulty) || !has(D.HEROES, hero) || D.HEROES[hero].faction !== faction || !has(D.HEROES, foe) || D.HEROES[foe].faction !== enemy) return null;
    if ([whole(seed, 1e9), whole(score, 1e6), whole(grade, 7), whole(time, 36000), whole(win, 1), whole(wave, 9999)].includes(null) || !power || typeof power !== 'object') return null;
    const o = { faction, enemy, difficulty, map, seed }, d = { mode, ref: '', rules: [], hold: 0, score, grade: GRADES[grade], time, win: !!win, wave, same: rules === TAPE.mark() };
    if (mode === 'stage') { const s = META.stage(ref); if (!s) return null; Object.assign(o, META.stageGame(s)); Object.assign(d, { ref, rules: s.rules, hold: s.hold || 0 }); }
    else if (mode === 'daily') { if (!/^\d{4}-\d{1,2}-\d{1,2}$/.test(ref)) return null; const q = META.daily(ref); Object.assign(o, { enemy: q.enemy, difficulty: q.difficulty, map: q.map, styles: [null, q.style] }, META.ruleGame(q.rules)); Object.assign(d, { ref, rules: q.rules }); }
    else if (mode === 'league') { const m = /^(\d{1,6})-(\d{1,6})$/.exec(ref); if (!m) return null; const q = META.leagueGame({ league: { pts: +m[1], n: +m[2] } }); if (q.seed !== seed) return null; Object.assign(o, q); Object.assign(d, { ref, rules: META.leagueRules(+m[1], +m[2]) }); }
    else if (mode === 'horde') o.rules = { horde: true };
    if (o.enemy !== enemy || o.map !== map || o.difficulty !== difficulty) return null; // 단계의 내용이 바뀌었거나 손댄 코드
    const mine = {}; for (const r of META.RESEARCH) { const v = power[r.key]; if (Number.isFinite(v) && v > 0) mine[r.key] = Math.min(v, r.per * r.max); }
    o.heroes = [hero, foe]; o.boost = [mine, o.boost ? o.boost[1] : null]; d.o = o; return d;
  }
  /* 누가 이겼나: 무한 방어는 버틴 물결, 나머지는 점수. 1 이면 받은 사람이 이겼다 */
  const judge = (d, r) => { const v = d.mode === 'horde' ? r.wave - d.wave || r.score - d.score : r.score - d.score; return Math.sign(v); };
  const api = { write, read, judge }; if (node) module.exports = api; else root.NF_LANE_DARE = api;
})(typeof window !== 'undefined' ? window : globalThis);
