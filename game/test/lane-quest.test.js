// 오늘의 임무 검증: node --test
const test = require('node:test'), assert = require('node:assert'), M = require('../js/lane-meta.js'), Q = require('../js/lane-quest.js');
const days = Array.from({ length: 400 }, (_, i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10));
const r = (o) => Object.assign({ mode: 'free', win: true, grade: 'S', score: 9000, difficulty: 'normal', faction: 'iron', hero: 'sera', enemy: 'spore', map: 'plain', time: 400, kills: 60, lastHits: 30, towers: 2, lost: 1, bosses: 1, deaths: 1, wells: 0, cards: ['scope', 'siege', 'martyr'], wave: 0, hold: 0, eco: 2 }, o);
const dayWith = (...ids) => days.find((d) => ids.every((id) => Q.of(d).some((q) => q.id === id)));

test('임무는 날마다 세 개이고, 같은 날은 같으며, 모든 임무가 언젠가 나온다', () => {
  const seen = new Set(); for (const d of days) { const l = Q.of(d); assert.equal(l.length, 3); assert.equal(new Set(l.map((q) => q.id)).size, 3); assert.deepEqual(l.map((q) => q.id), Q.of(d).map((q) => q.id)); l.forEach((q) => seen.add(q.id)); }
  assert.equal(seen.size, Q.POOL.flat().length); const next = days.slice(1).filter((d, i) => Q.of(d).map((q) => q.id).join() !== Q.of(days[i]).map((q) => q.id).join()); assert.ok(next.length > days.length * 0.9);
  for (const q of Q.POOL.flat()) assert.ok(q.text(q.need).length < 34, q.id);
});
test('판마다 쌓이고, 채우면 한 번만 상을 준다', () => {
  const day = dayWith('hit', 'boss'), p = M.load({}); let pay = M.settle(p, r({ today: day })); const at = (id) => Q.state(p, day).find((q) => q.id === id); assert.equal(at('hit').now, 30); assert.ok(pay.quests.some((q) => q.id === 'hit' && q.now === 30)); assert.ok(!pay.lines.some(([k]) => k.includes('막타 60번')));
  pay = M.settle(p, r({ today: day })); assert.ok(at('hit').done && at('boss').done); assert.ok(pay.lines.some(([k, v]) => k.includes('막타 60번') && v === Q.PAY)); pay = M.settle(p, r({ today: day })); assert.ok(!pay.lines.some(([k]) => k.includes('막타 60번'))); assert.equal(at('hit').now, 60);
});
test('세 개를 다 하면 상을 더 주고, 날이 바뀌면 새로 시작한다', () => {
  const day = dayWith('kill', 'win', 'kin'), p = M.load({}); let all = 0; for (let i = 0; i < 4; i++) all += M.settle(p, r({ today: day })).lines.filter(([k, v]) => k === '오늘의 임무를 모두 마침' && v === Q.ALL).length; assert.equal(all, 1); assert.ok(Q.state(p, day).every((q) => q.done));
  const next = days[days.indexOf(day) + 1]; assert.ok(Q.state(p, next).every((q) => !q.now)); M.settle(p, r({ today: next })); assert.equal(p.quest.day, next);
});
test('무한 방어와 도전장도 쌓이지만, 진 판은 승리로 치지 않는다', () => {
  const w = dayWith('wave'), p = M.load({}); M.settle(p, r({ mode: 'horde', wave: 13, today: w })); assert.ok(Q.state(p, w).find((q) => q.id === 'wave').done);
  const v = dayWith('win'), s = M.load({}); M.settle(s, r({ win: false, grade: 'B', today: v })); M.settle(s, r({ mode: 'horde', wave: 3, today: v })); assert.equal(Q.state(s, v).find((q) => q.id === 'win').now, 0);
});
test('저장하고 읽어도 남고, 깨진 값은 버린다. 날짜를 모르면 쌓지 않는다', () => {
  const day = days[5], p = M.load({}); M.settle(p, r({ today: day })); assert.deepEqual(M.load(JSON.stringify(p)).quest, p.quest); assert.deepEqual(M.unpack(M.pack(p)).quest, p.quest);
  for (const bad of [null, 5, { day: 'x', n: [1, 2, 3] }, { day, n: 'a' }, { day, n: [-1, 'b', Infinity] }]) assert.deepEqual(M.load({ quest: bad }).quest.n, [0, 0, 0]);
  const q = M.load({}); assert.deepEqual(M.settle(q, r()).quests, []); assert.equal(q.quest.day, '');
});
