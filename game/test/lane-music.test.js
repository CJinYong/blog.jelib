// 전략 게임의 음악: 악보와 편곡, 지휘, 연주. node --test
const test = require('node:test'), assert = require('node:assert'), M = require('../js/lane-music.js'), B = require('../js/lane-band.js'), S = require('../js/sim.js');
const each = (f) => { for (const id in M.SONGS) for (let b = 0; b < M.length(id); b++) f(id, b); }, mod = (n) => ((n % 12) + 12) % 12;

test('곡 다섯: 첫 화면, 종족 셋, 결전. 박자와 조와 화음이 저마다 다르고 한 바퀴가 길다', () => {
  assert.deepEqual(Object.keys(M.SONGS), ['home', 'iron', 'spore', 'crystal', 'showdown']); const L = Object.entries(M.SONGS);
  assert.equal(new Set(L.map(([, s]) => s.bpm)).size, 5); assert.equal(new Set(L.map(([, s]) => s.key)).size, 5);
  assert.equal(new Set(L.map(([, s]) => s.parts.A.c)).size, 5); for (const [id] of L) { let sec = 0; for (let b = 0; b < M.length(id); b++) sec += M.bar(id, b, 1).sec; assert.ok(sec > 60, id + ' ' + sec); }
});
test('가락은 마디를 꼭 채우고, 음계나 그때의 화음 안에 있으며, 부를 수 있는 높이다', () => {
  each((id, b) => {
    const s = M.SONGS[id], q = M.bar(id, b, 1), lead = M.melody(id, b), at = id + ' ' + b; assert.equal(lead.reduce((a, n) => a + n.d, 0), s.steps, at);
    for (const n of lead) if (n.n) { assert.ok(s.scale.includes(mod(n.n)) || q.chord.pcs.includes(mod(n.n)), at + ' ' + n.n); assert.ok(n.n >= 55 && n.n <= 88, at + ' ' + n.n); }
    const sung = lead.filter((n) => n.n); for (let i = 1; i < sung.length; i++) assert.ok(Math.abs(sung[i].n - sung[i - 1].n) <= 12, at + ' 도약');
    for (const n of lead) if (n.n && n.d >= s.beat && n.s % s.beat === 0) { const next = lead[lead.indexOf(n) + 1]; if (n.d < s.beat * 2 && next && next.n && Math.abs(next.n - n.n) <= 2) continue; assert.ok(q.chord.pcs.includes(mod(n.n)) || !q.chord.pcs.some((c) => [1, 11].includes(mod(n.n - c))), at + ' 센박에서 화음과 부딪힘 ' + n.n); } // 화음 밖이라면 반음으로 부딪히지는 않는다. 다음 음으로 한 걸음 흘러가는 한 박짜리는 된다
  });
});
test('함께 울리는 음끼리 한 박 넘게 반음으로 부딪히지 않는다', () => {
  each((id, b) => { const s = M.SONGS[id], e = M.bar(id, b, 2).notes.filter((n) => n.n && ['pad', 'lead', 'harm', 'bass'].includes(n.role)); for (let i = 0; i < e.length; i++) for (let j = i + 1; j < e.length; j++) { const lap = Math.min(e[i].s + e[i].d, e[j].s + e[j].d) - Math.max(e[i].s, e[j].s), d = Math.abs(e[i].n - e[j].n); if (lap >= s.beat) assert.ok(d !== 1 && d !== 13, `${id} ${b} ${e[i].role}${e[i].n} ${e[j].role}${e[j].n}`); } });
});
test('자리마다 음역이 갈라져 있어 낮은 쪽이 탁해지지 않는다', () => {
  each((id, b) => { const l = M.bar(id, b, 2).notes, of = (r) => l.filter((n) => n.role === r).map((n) => n.n); for (const n of of('bass')) assert.ok(n >= 28 && n <= 52, id + ' bass ' + n); const pad = of('pad'); assert.ok(pad.length >= 3 && pad.length <= 5, id + b); for (const n of pad) assert.ok(n >= 48 && n <= 74, id + ' pad ' + n); for (const n of of('ost')) assert.ok(n >= 45 && n <= 72, id + ' ost ' + n); for (const n of of('arp')) assert.ok(n >= 55 && n <= 96, id + ' arp ' + n); });
});
test('싸움이 거세질수록 악기가 더해지고, 잔잔할 때는 북이 없다', () => {
  for (const id in M.SONGS) { const sum = [0, 1, 2].map((v) => { let n = 0; for (let b = 0; b < M.length(id); b++) n += M.bar(id, b, v).notes.length; return n; }), roles = (v) => { const r = new Set(); for (let b = 0; b < M.length(id); b++) M.bar(id, b, v).notes.forEach((n) => r.add(n.role)); return r; }; assert.ok(sum[0] < sum[1] && sum[1] < sum[2], id + sum); if (id !== 'showdown') assert.ok(!roles(0).has('drum'), id); for (const r of ['pad', 'bass', 'drum', 'lead', 'harm', 'ost']) assert.ok(roles(2).has(r), id + r); }
  each((id, b) => { for (const v of [0, 1, 2]) for (const n of M.bar(id, b, v).notes) assert.ok(n.s >= 0 && n.s < M.SONGS[id].steps && n.d > 0 && n.v > 0 && n.v <= 1.01, id + b); });
});
test('지휘: 메뉴는 첫 화면 곡, 전투는 두 종족의 곡을 번갈아, 각성하면 결전 곡, 끝나면 멎었다가 첫 화면 곡', () => {
  assert.equal(M.direct({}).list[0], 'home'); const g = S.createGame({ faction: 'spore', enemy: 'crystal', seed: 1 }); let d = M.direct({ g, heat: 0.12 }); assert.deepEqual(d.list, ['spore', 'crystal']); assert.equal(d.level, 0);
  assert.equal(M.direct({ g, heat: 0.45 }).level, 1); assert.equal(M.direct({ g, heat: 0.85 }).level, 2); assert.equal(M.direct({ g, heat: 0.5, halted: true }).hush, true);
  const same = M.direct({ g: S.createGame({ faction: 'iron', enemy: 'iron', seed: 1 }), heat: 0.3 }).list; assert.equal(new Set(same).size, 2); assert.equal(same[0], 'iron');
  g.sides[1].hero.wake = { hp: 1 }; d = M.direct({ g, heat: 1 }); assert.deepEqual([d.list[0], d.level, d.now], ['showdown', 2, true]); g.sides[1].hero.dead = 3; assert.equal(M.direct({ g, heat: 1 }).list[0], 'spore');
  g.over = { winner: 0 }; assert.equal(M.direct({ g, heat: 0 }).list.length, 0); assert.equal(M.direct({ g, heat: 0, after: 5 }).list[0], 'home');
});
test('세기는 문턱에서 오락가락하지 않는다', () => { const g = S.createGame({ faction: 'iron', enemy: 'spore', seed: 1 }); assert.equal(M.direct({ g, heat: 0.24, was: 1 }).level, 1); assert.equal(M.direct({ g, heat: 0.24, was: 0 }).level, 0); assert.equal(M.direct({ g, heat: 0.1, was: 1 }).level, 0); assert.equal(M.direct({ g, heat: 0.6, was: 2 }).level, 2); assert.equal(M.direct({ g, heat: 0.6, was: 1 }).level, 1); });

/* ---- 연주: 가짜 소리 장치로 ---- */
function fake() {
  const ac = { currentTime: 0, sampleRate: 44100, state: 'running', live: [], made: 0, early: 0 }, par = () => ({ value: 1, setValueAtTime() { return this; }, linearRampToValueAtTime() { return this; }, exponentialRampToValueAtTime(v) { assert.ok(v > 0); return this; }, setTargetAtTime() { return this; }, cancelScheduledValues() { return this; } });
  const node = () => ({ gain: par(), frequency: par(), detune: par(), Q: par(), pan: par(), delayTime: par(), playbackRate: par(), connect(o) { return o; }, disconnect() {}, start(t) { ac.made++; assert.ok(t >= ac.currentTime - 1e-6, '지난 시각에 예약'); this.t0 = t; }, stop(t) { this.t1 = t; if (this.t0 != null) ac.live.push(this); } });
  for (const k of ['createGain', 'createOscillator', 'createBiquadFilter', 'createStereoPanner', 'createDelay', 'createBufferSource']) ac[k] = node; ac.createBuffer = (c, n) => ({ getChannelData: () => new Float32Array(n) }); return ac;
}
const play = (list) => { const ac = fake(), b = B.open({ ac, music: ac.createGain() }), out = []; let max = 0; for (const [sec, want] of list) { B.set(want); B.cook(1e9); for (const end = ac.currentTime + sec; ac.currentTime < end; ac.currentTime += 0.1) { const m = ac.made; b.pump(); out.push(ac.made - m); ac.live = ac.live.filter((q) => q.t1 > ac.currentTime); max = Math.max(max, ac.live.filter((q) => q.t0 <= ac.currentTime).length); } } return { ac, b, out, max }; };
test('쉬지 않고 이어지며, 한꺼번에 울리는 소리와 한 번에 예약하는 수에 한도가 있다', () => {
  for (const id of ['iron', 'spore', 'crystal', 'showdown']) { const r = play([[40, { list: [id], level: 2 }]]); assert.ok(r.max <= 60 && r.max >= 8, id + ' ' + r.max); assert.ok(Math.max(...r.out) < 90, id + Math.max(...r.out)); assert.ok(r.out.slice(10).join().split(/(?:0,){25,}/).length === 1, '2초 넘게 멎지 않는다'); }
});
test('곡이 바뀌면 곧 새 곡이 시작되고, 한 바퀴가 끝나면 다음 종족의 곡으로 넘어간다', () => {
  const r = play([[6, { list: ['home'], level: 0 }], [4, { list: ['iron', 'spore'], level: 1 }]]); assert.equal(r.b.now().song, 'iron'); const q = play([[6, { list: ['iron', 'spore'], level: 1 }], [1.2, { list: ['showdown'], level: 2, now: true }]]); assert.equal(q.b.now().song, 'showdown');
  let sec = 0; for (let b = 0; b < M.length('iron'); b++) sec += M.bar('iron', b, 1).sec; const p = play([[sec + 4, { list: ['iron', 'spore'], level: 1 }]]); assert.equal(p.b.now().song, 'spore'); const e = play([[5, { list: ['iron'], level: 1 }], [3, { list: [], level: 0 }]]); assert.equal(e.b.now().song, null); assert.equal(e.out.slice(-10).reduce((a, v) => a + v, 0), 0);
});
test('소리 장치가 멈췄다 돌아와도 밀린 음을 한꺼번에 쏟지 않는다', () => { const r = play([[4, { list: ['iron'], level: 2 }]]); r.ac.currentTime += 60; const m = r.ac.made; r.b.pump(); assert.ok(r.ac.made - m < 90); });
test('구운 소리: 높이가 맞고, 되풀이하는 이음새가 매끄럽고, 다 굽는 데 오래 걸리지 않는다', () => {
  for (const [k, n] of [['strings', 60], ['horn', 64], ['drive', 36], ['choir', 52], ['bell', 72]]) {
    const q = B.noteData(k, n), want = 440 * Math.pow(2, (n - 69) / 12); assert.ok(Math.abs(1200 * Math.log2(q.f / want)) < 4, k + ' ' + q.f); let top = 0, jump = 0; for (let i = 1; i < q.data.length; i++) { top = Math.max(top, Math.abs(q.data[i])); jump = Math.max(jump, Math.abs(q.data[i] - q.data[i - 1])); } assert.ok(top > 0.3 && top < 12, k + top);
    if (q.loop) { const [a, z] = q.loop.map((t) => Math.round(t * q.rate)); const seam = Math.abs(q.data[z - 1] - q.data[a]); assert.ok(seam <= jump * 1.05, k + ' 이음새 ' + seam + ' ' + jump); }
  }
  const t = performance.now(); for (const id in M.SONGS) B.need(id); B.cook(1e9); let size = 0; for (const k in B.tray) size += B.tray[k].data ? B.tray[k].data.length * 4 : 0; assert.ok(performance.now() - t < 4000); assert.ok(size < 40e6, size);
});
