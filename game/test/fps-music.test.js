const test = require('node:test');
const assert = require('node:assert');
const M = require('../js/fps-music.js');
const IDS = Object.keys(M.SONGS), NAME = 'C C# D Eb E F F# G Ab A Bb B'.split(' '), say = (n) => NAME[M.mod(n, 12)] + (Math.floor(n / 12) - 1);
const each = (fn, passes = 2) => { for (const id of IDS) for (const stage of [0, 1, 2]) for (let n = 0; n < M.plan(id).length * passes; n++) fn(M.bar(id, n, stage), id, stage, n); };
const where = (id, stage, n, B) => `${id} ${stage}단계 ${n + 1}마디(${B.part} ${B.chords.map((c) => c.name).join(' ')})`;
const chordAt = (B, s) => B.chords.reduce((a, c) => (c.s <= s ? c : a), B.chords[0]);
const pitched = (B) => B.ev.filter((e) => e.n != null);

test('첫 화면, 전장 셋, 거대 개체의 곡이 따로 있고 조와 빠르기가 서로 다르다', () => {
  for (const k of ['title', 'field', 'canyon', 'city', 'boss']) assert.ok(IDS.includes(k), k);
  assert.equal(new Set(IDS.map((k) => M.SONGS[k].bpm)).size, IDS.length); assert.equal(new Set(['field', 'canyon', 'city'].map((k) => M.SONGS[k].key)).size, 3);
  for (const k of ['field', 'canyon', 'city']) assert.ok(k in M.BOSS_KEY, k);
});

test('한 곡은 1분 30초 안에 똑같이 되풀이되지 않는다 (네 마디 묶음끼리 견주어)', () => {
  for (const id of IDS) for (const stage of [0, 1, 2]) {
    const total = M.plan(id).length, near = Math.ceil(90 / M.barSec(id)), seen = new Map(), print = (n) => JSON.stringify(M.bar(id, n, stage).ev);
    assert.ok(M.length(id) >= 90, `${id} ${M.length(id).toFixed(0)}초`);
    for (let n = 0; n < total * 2; n += 4) { const key = [0, 1, 2, 3].map((k) => print(n + k)).join(); if (seen.has(key)) assert.ok(n - seen.get(key) >= near, `${id} ${stage}단계: ${seen.get(key) + 1}마디와 ${n + 1}마디가 같다`); seen.set(key, n); }
  }
});

test('쉬어 가는 대목이 있고, 전투가 격해질수록 음이 촘촘해진다', () => {
  for (const id of IDS) {
    const sum = (stage) => { let k = 0; for (let n = 0; n < M.plan(id).length; n++) k += M.bar(id, n, stage).ev.length; return k; }, a = [0, 1, 2].map(sum); assert.ok(a[0] < a[1] && a[1] < a[2], `${id} ${a}`);
    const den = (quiet) => { let k = 0, c = 0; for (let n = 0; n < M.plan(id).length; n++) { const B = M.bar(id, n, 1); if (B.quiet === quiet) { k += B.ev.length; c++; } } return c ? k / c : 0; }; assert.ok(den(true) > 0 && den(true) < den(false) * 0.9, `${id} 쉼 ${den(true)} 보통 ${den(false)}`);
  }
});

test('조에서 벗어난 음이 없다: 모든 음은 그 대목의 음계나 지금 울리는 화음에 든다', () => {
  each((B, id, stage, n) => { for (const e of pitched(B)) { const c = chordAt(B, e.s), p = M.mod(e.n, 12); assert.ok(B.scale.includes(p) || c.pcs.includes(p) || c.bass === p, `${where(id, stage, n, B)} ${e.p} ${say(e.n)}`); } });
});

test('부딪히는 음이 없다: 반음이나 단9도로 한 박 넘게 겹치지 않는다', () => {
  each((B, id, stage, n) => {
    const beat = M.SONGS[id].beat, list = pitched(B);
    for (let i = 0; i < list.length; i++) for (let k = i + 1; k < list.length; k++) {
      const a = list[i], b = list[k], over = Math.min(a.s + a.d, b.s + b.d) - Math.max(a.s, b.s); if (over < beat) continue;
      const d = Math.abs(a.n - b.n), harsh = d === 1 || (d > 11 && M.mod(d, 12) === 1); assert.ok(!harsh, `${where(id, stage, n, B)} ${a.p} ${say(a.n)} 와 ${b.p} ${say(b.n)} 가 ${over}칸 겹친다`);
    }
  });
});

test('가락은 화음에 기댄다: 두 박 넘게 끄는 음은 화음음이나 9도·7도이고, 큰 박의 음 넷에 셋은 화음음이다', () => {
  for (const id of IDS) {
    let on = 0, all = 0; const beat = M.SONGS[id].beat;
    M.plan(id).forEach((b, n) => { const B = M.bar(id, n, 2); for (const e of B.ev.filter((q) => q.p === 'lead')) { const c = chordAt(B, e.s), d = M.mod(e.n - c.root, 12), tone = c.pcs.includes(M.mod(e.n, 12)) || c.bass === M.mod(e.n, 12); if (e.d >= beat * 2) assert.ok(tone || [2, 9, 10, 11].includes(d), `${where(id, 2, n, B)} 긴 음 ${say(e.n)}`); if (e.s % (beat * 2) === 0) { all++; if (tone) on++; } } });
    assert.ok(on / all >= 0.75, `${id} 큰 박의 화음음 ${(on / all * 100).toFixed(0)}%`);
  }
});

test('가락은 부를 수 있는 폭에서 움직이고 한 번에 한 옥타브 넘게 뛰지 않는다', () => {
  for (const id of IDS) { let last = null; for (const b of M.plan(id)) for (const q of b.lead) { assert.ok(q.n >= 55 && q.n <= 88, `${id} ${say(q.n)}`); if (last != null && last.name === b.name) assert.ok(Math.abs(q.n - last.n) <= 12, `${id} ${b.name} ${b.i + 1}마디 ${say(last.n)} → ${say(q.n)}`); last = { n: q.n, name: b.name }; } }
});

test('베이스는 화음이 바뀌는 자리마다 그 화음의 밑음을 치고, 낮은 북과 발을 맞춘다', () => {
  let hit = 0, all = 0;
  each((B, id, stage, n) => {
    const bass = B.ev.filter((e) => e.p === 'bass'), low = new Set(B.ev.filter((e) => e.p === 'drum' && (e.k === 'k' || e.k === 'd')).map((e) => e.s));
    for (const c of B.chords) assert.ok(bass.some((e) => e.s === c.s && M.mod(e.n, 12) === c.bass), `${where(id, stage, n, B)} ${c.name} 의 밑음`);
    for (const e of bass) assert.ok(e.n >= 32 && e.n <= 58, `${where(id, stage, n, B)} 베이스 ${say(e.n)}`);
    if (!stage) return; assert.ok(low.has(0), `${where(id, stage, n, B)} 첫 박의 북`); for (const e of bass) { all++; if (low.has(e.s)) hit++; }
  });
  assert.ok(hit / all > 0.55, `베이스와 북이 함께 치는 자리 ${(hit / all * 100).toFixed(0)}%`);
});

test('한 번에 울리는 음의 수가 정해진 만큼을 넘지 않는다', () => {
  each((B, id, stage, n) => { for (let s = 0; s < M.SONGS[id].steps; s++) { const k = B.ev.filter((e) => e.s === s).length; assert.ok(k <= 18, `${where(id, stage, n, B)} ${s}칸에서 ${k}개`); } });
});

test('짧은 반응(웨이브 시작·끝, 분노, 탑 붕괴)은 지금 울리는 화음 안의 음만 쓴다', () => {
  for (const id of IDS) for (const b of M.plan(id)) for (const c of b.chords) for (const k in M.CUES) { const ev = M.cue(k, id, c); assert.ok(ev.some((e) => e.n != null)); for (const e of ev) if (e.n != null) assert.ok(c.pcs.includes(M.mod(e.n, 12)), `${id} ${c.name} ${k} ${say(e.n)}`); }
});

test('승리와 패배의 마무리: 4초에서 13초, 이기면 장조로 지면 단조로 끝나고 부딪히는 음이 없다', () => {
  for (const k of ['win', 'lose']) {
    const E = M.ending(k), ev = E.ev.filter((e) => e.n != null); assert.ok(E.sec > 4 && E.sec < 13, `${k} ${E.sec}`); assert.ok(ev.length > 12);
    const c = (s) => { const b = Math.min(2, Math.floor(s / E.steps)), l = E.chords[b]; return l[Math.floor((s - b * E.steps) / (E.steps / l.length))] || l[l.length - 1]; };
    for (const e of ev) { const p = M.mod(e.n, 12); assert.ok(E.scale.includes(p) || c(e.s).pcs.includes(p), `${k} ${say(e.n)}`); }
    for (const a of ev) for (const b of ev) { const over = Math.min(a.s + a.d, b.s + b.d) - Math.max(a.s, b.s), d = a.n - b.n; if (over >= 4) assert.ok(!(d === 1 || (d > 11 && M.mod(d, 12) === 1)), `${k} ${say(a.n)} 와 ${say(b.n)}`); }
  }
  assert.ok(M.ending('win').chords[2][0].pcs.includes(6)); assert.ok(!M.ending('lose').chords[2][0].pcs.some((p) => p === 6));
});

test('거대 개체의 곡은 전장의 조로 옮겨도 악기가 낼 수 있는 높이에 머문다', () => {
  for (const k in M.BOSS_KEY) { const up = M.BOSS_KEY[k]; assert.equal(M.mod(M.pc(M.SONGS.boss.key) + up, 12), M.pc(M.SONGS[k].key), k); for (let n = 0; n < M.plan('boss').length; n++) for (const e of pitched(M.bar('boss', n, 2))) assert.ok(e.n + up >= 28 && e.n + up + M.RAGE <= 88, `${k} ${e.p} ${say(e.n + up)}`); }
});
