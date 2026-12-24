/* 성운 전선 — 다시 보기: 시작 조건과 명령을 짧은 글로 적고, 그대로 되살린다. 화면과 무관해 Node에서 시험한다 */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined', D = node ? require('./data.js') : root.NF_DATA, S = node ? require('./sim.js') : root.NF_SIM, SAVE = node ? require('./lane-save.js') : root.NF_LANE_SAVE;
  const KEEP = 10, SNAP = 1200, DT = 1 / 30; // 남기는 판 수, 되감기용 중간 상태의 간격(걸음)

  /* 규칙이나 숫자가 바뀌면 같은 명령도 다른 전투가 된다. 규칙의 지문이 같을 때만 다시 보여 준다 */
  let print = '';
  function mark(fresh) {
    if (print && !fresh) return print; const s = S.text() + JSON.stringify(D, (k, v) => (typeof v === 'string' ? undefined : v)); let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0;
    return (print = h.toString(36));
  }

  /* 명령 하나는 "걸음 차이 + 글자 + 값". 좌표는 정수로 다듬어, 적은 것과 실제로 내린 것이 같다 */
  const CODE = { move: ['m', 'x', 'y'], attack: ['a', 'id'], skill: ['s', 'i', 'x', 'y'], unit: ['u', 'i'], build: ['b', 'slot', 'i'], upgradeTower: ['g', 'slot'], card: ['c', 'i'], gear: ['q', 'i'], reroll: ['r'], eco: ['e'], weapon: ['w'], recall: ['h'], path: ['p', 'v'], call: ['l'] };
  const TYPE = Object.fromEntries(Object.entries(CODE).map(([k, v]) => [v[0], k]));
  function tidy(c) { const o = { type: c.type }; for (const k of CODE[c.type].slice(1)) if (Number.isFinite(c[k])) o[k] = Math.round(c[k]); return o; }
  const begin = (o) => ({ rules: mark(), o: JSON.parse(JSON.stringify(o)), n: 0, at: 0, s: '' }); // n: 지금까지 흐른 걸음, at: 마지막 명령의 걸음
  function note(tape, c) { const [ch, ...keys] = CODE[c.type]; tape.s += `${tape.s ? ';' : ''}${tape.n - tape.at},${ch}${keys.map((k) => ',' + (c[k] === undefined ? '' : c[k])).join('')}`; tape.at = tape.n; }
  function read(s) {
    let n = 0; return s ? s.split(';').map((q) => { const [d, ch, ...v] = q.split(','), type = TYPE[ch], c = { type }; n += Number(d); CODE[type].slice(1).forEach((k, i) => { if (v[i] !== '') c[k] = Number(v[i]); }); return { n, c }; }) : [];
  }

  /* 되살리기. step 은 한 걸음, seek 는 그때로 옮기기(work 를 여러 번 불러 나눠서 한다) */
  function player(tape) {
    const cmds = read(tape.s), snaps = []; let i = 0, goal = -1;
    const p = {
      g: S.createGame(JSON.parse(JSON.stringify(tape.o))), n: 0, end: tape.n,
      get done() { return p.n >= p.end || !!p.g.over; }, get seeking() { return goal >= 0; }, get goal() { return goal; },
      step() {
        if (p.n % SNAP === 0 && !snaps[p.n / SNAP]) snaps[p.n / SNAP] = SAVE.pack(p.g, {});
        while (i < cmds.length && cmds[i].n <= p.n) S.command(p.g, 0, cmds[i++].c);
        S.step(p.g, DT); p.n++;
      },
      seek(n) {
        goal = Math.max(0, Math.min(p.end, Math.round(n))); let k = Math.floor(goal / SNAP); while (k > 0 && !snaps[k]) k--;
        if (goal < p.n || k * SNAP > p.n) { if (!snaps[k]) { p.g = S.createGame(JSON.parse(JSON.stringify(tape.o))); k = 0; } else p.g = SAVE.unpack(snaps[k]).g; p.n = k * SNAP; i = cmds.findIndex((q) => q.n >= p.n); if (i < 0) i = cmds.length; }
      },
      work(ms) { const until = Date.now() + ms; while (goal >= 0) { if (p.n >= goal || p.done) { goal = -1; break; } p.step(); p.g.fx.length = 0; if (p.n % 20 === 0 && Date.now() >= until) break; } return goal < 0; },
    };
    return p;
  }

  /* 전투 기록 목록: 최근 판부터 */
  function entry(tape, r, now) {
    const pickOf = ['mode', 'stage', 'day', 'win', 'grade', 'score', 'faction', 'enemy', 'map', 'difficulty', 'time', 'kills', 'deaths', 'lastHits', 'wave', 'hold', 'heroes', 'dared'], e = { at: now || Date.now(), rules: mark(), tape: tape && tape.rules === mark() ? { o: tape.o, n: tape.n, at: tape.at, s: tape.s } : null };
    for (const k of pickOf) if (r[k] !== undefined && r[k] !== null) e[k] = r[k]; e.log = (r.log || []).filter((q) => ['tower', 'hero', 'boss', 'core'].includes(q.type)).map((q) => ({ t: Math.round(q.t), type: q.type, by: q.by })); return e;
  }
  const valid = (e) => !!e && typeof e === 'object' && D.FACTIONS[e.faction] && D.FACTIONS[e.enemy] && D.MAPS[e.map] && Number.isFinite(e.time) && Array.isArray(e.log);
  function list(raw) { try { const a = JSON.parse(raw); return Array.isArray(a) ? a.filter(valid) : []; } catch (e) { return []; } }
  const add = (raw, e) => JSON.stringify([e, ...list(raw)].slice(0, KEEP));
  const ready = (e) => !!e.tape && e.rules === mark();
  const api = { KEEP, mark, tidy, begin, note, read, player, entry, list, add, ready };
  if (node) module.exports = api; else root.NF_LANE_REPLAY = api;
})(typeof window !== 'undefined' ? window : globalThis);
