const test = require('node:test');
const assert = require('node:assert');
const S = require('../js/fps-sound.js'), M = require('../js/fps-music.js');

/* 가짜 소리 장치: 무엇이 언제 울리는지만 적는다 */
const log = { starts: [], stops: 0, filters: [] };
const param = (v = 0) => ({ value: v, ev: [], setValueAtTime(x, t) { this.ev.push(['set', x, t]); this.value = x; }, linearRampToValueAtTime(x, t) { this.ev.push(['lin', x, t]); }, exponentialRampToValueAtTime(x, t) { assert.ok(x > 0, '0 으로는 이을 수 없다'); this.ev.push(['exp', x, t]); }, setTargetAtTime(x, t, k) { assert.ok(k > 0); this.ev.push(['to', x, t, k]); this.last = x; }, cancelScheduledValues() { this.ev.length = 0; } });
const node = (kind, more) => Object.assign({ kind, out: [], connect(to) { this.out.push(to); return to; }, disconnect() {}, start(t) { log.starts.push({ kind, t: t || 0, node: this }); }, stop() { log.stops++; } }, more);
function device() {
  const ac = { currentTime: 0, sampleRate: 8000, createGain: () => node('gain', { gain: param(1) }), createOscillator: () => node('osc', { frequency: param(), detune: param(), setPeriodicWave(w) { this.wave = w; } }), createPeriodicWave: (r, i) => ({ r, i }), createBiquadFilter: () => { const f = node('filter', { frequency: param(), Q: param() }); log.filters.push(f); return f; }, createDelay: () => node('delay', { delayTime: param() }), createStereoPanner: () => node('pan', { pan: param() }), createBuffer: (c, n) => { const d = new Float32Array(n); return { d, getChannelData: () => d }; }, createBufferSource: () => node('buffer', { playbackRate: param(1) }) };
  return { ac, music: node('music'), sfx: node('sfx'), hiss: () => ac.createBuffer(1, 8) };
}
const want = (o) => Object.assign({ song: 'field', heat: 0, shift: 0, rage: false, hush: '', place: 'field', soft: false }, o);
const open = (o) => { log.starts.length = 0; const kit = device(); const L = S.open(kit); L.silence(); L.follow(want(o)); return { kit, L }; };
// 한 칸씩 나아가며 지켜본다
function run(o, sec, watch) { const { kit, L } = o, end = L.now.nextT + sec; let a = L.now; while (a.nextT < end) { kit.ac.currentTime = Math.max(0, a.nextT - 0.1); L.pump(Math.max(a.nextT, kit.ac.currentTime + 0.06) + 0.001); const b = L.now; watch && watch(a, b); a = b; } }

test('곡은 마디가 끝난 자리에서만 바뀌고, 바뀌는 동안에도 박자가 끊기지 않는다', () => {
  const o = open(); run(o, 12); let swaps = 0; const songs = ['canyon', 'boss', 'city', 'title'];
  for (const song of songs) { o.L.follow(want({ song })); run(o, 8, (a, b) => { if (a.song && a.song !== b.song) { swaps++; assert.equal(a.step, 0, `${a.song} → ${b.song} 가 ${a.step}칸에서`); } assert.ok(b.nextT > a.nextT && b.nextT - a.nextT < 0.3, `${b.nextT - a.nextT}`); }); assert.equal(o.L.now.song, song); }
  assert.equal(swaps, songs.length);
});

test('단계는 마디 첫 박에서 바뀌고, 오를 때는 바로, 내릴 때는 숨을 고른 뒤에 내려간다', () => {
  const o = open(); run(o, 6); assert.equal(o.L.now.stage, 0); let ups = [];
  const see = (a, b) => { if (a.stage !== b.stage) { assert.equal(a.step, 0); ups.push(b.stage); } }; o.L.follow(want({ heat: 1 })); run(o, 5, see); assert.deepEqual(ups, [2]);
  ups = []; o.L.follow(want({ heat: 0 })); run(o, 2.5, see); assert.deepEqual(ups, [], '잠깐 비었다고 바로 식지 않는다'); run(o, 8, see); assert.deepEqual(ups, [0]);
});

test('돌아온 전장의 곡은 하던 대목의 다음 대목부터 잇는다', () => {
  const o = open({ heat: 0.3 }); run(o, 40); const at = o.L.now.turn; o.L.follow(want({ song: 'boss', heat: 0.6 })); run(o, 10); o.L.follow(want({ heat: 0.3 })); run(o, 4); const back = o.L.now; assert.equal(back.song, 'field'); assert.ok(back.turn >= at, `${at} → ${back.turn}`);
});

test('거대 개체가 분노하면 다음 마디에서 반음 올라가고 가장 격한 단계가 된다', () => {
  const o = open({ song: 'boss', heat: 0.5, shift: 2 }); run(o, 6); assert.equal(o.L.now.shift, 2); assert.ok(o.L.now.stage >= 1); let when = null; o.L.follow(want({ song: 'boss', heat: 1, shift: 2, rage: true })); run(o, 4, (a, b) => { if (!a.rage && b.rage) when = a.step; }); assert.equal(when, 0); assert.equal(o.L.now.shift, 3); assert.equal(o.L.now.stage, 2);
});

test('승패의 마무리는 하던 곡을 바로 거두고, 끝나면 첫 화면 곡으로 넘어간다', () => {
  const o = open({ heat: 1 }); run(o, 9); o.L.end('win'); o.L.follow(want({ song: 'title' })); run(o, 0.5); assert.ok(o.L.now.tail); run(o, 14); assert.ok(!o.L.now.tail); assert.equal(o.L.now.song, 'title');
  o.L.end('lose'); o.kit.ac.currentTime += 60; o.L.pump(); assert.ok(!o.L.now.tail, '음소거로 한참 지난 마무리는 내지 않는다');
});

test('함께 울리는 음의 수에 한도가 있고, 한 번에 조금씩만 예약한다', () => {
  for (const song of ['field', 'canyon', 'city', 'boss']) { const o = open({ song, heat: 1, place: song === 'boss' ? 'city' : song }); let most = 0; run(o, 60, (a, b) => { most = Math.max(most, b.voices); }); assert.ok(most <= S.VOICES + 8, `${song} ${most}`); }
  const o = open({ heat: 1 }); let worst = 0; for (let i = 0; i < 400; i++) { o.kit.ac.currentTime = i * 0.1; const before = log.starts.length; o.L.pump(); worst = Math.max(worst, log.starts.length - before); if (i > 4) assert.ok(o.L.now.nextT > o.kit.ac.currentTime + 0.15, `${i} 예약이 밀렸다`); } assert.ok(worst < 60, `한 번에 ${worst}개`);
});

// 시계를 흉내 내어 '한 번에 한 걸음밖에 못 가는 느린 기기'로 본다. 이 컴퓨터가 바쁜지는 상관없다
test('북과 주변 소리의 재료는 첫 화면에서부터 조금씩 만들어, 느린 기기에서도 몇 초 안에 끝난다', () => {
  const file = require.resolve('../js/fps-sound.js'), kept = require.cache[file], real = performance.now; delete require.cache[file]; let t = 0; performance.now = () => (t += 50);
  try {
    const L = require(file); assert.equal(L.cooked, false); let frames = 0; while (!L.cooked && frames < 2000) { L.follow(want({ song: 'title' })); frames++; }
    assert.ok(frames > 100, `한 번에 몰아서 하지 않는다 (${frames}장)`); assert.ok(frames < 360, `초당 60장이면 6초 안 (${frames}장)`);
    log.starts.length = 0; const kit = device(), live = L.open(kit); live.follow(want({ heat: 1 })); assert.ok(live.now.baked, '소리 장치가 켜질 때는 이미 다 되어 있다');
    kit.ac.currentTime = 0.1; live.pump(); assert.ok(log.starts.some((s) => s.node.loop), '주변 소리도 바로 난다');
  } finally { performance.now = real; require.cache[file] = kept; }
});

test('전장마다 다른 주변 소리가 효과음 쪽으로 나가고, 옮기면 앞의 것은 멎는다', () => {
  const kinds = {}; for (const place of ['field', 'canyon', 'city']) { const o = open({ place, song: place }); log.filters.length = 0; for (let i = 0; i < 80; i++) { o.kit.ac.currentTime = i * 0.1; o.L.pump(); } assert.equal(o.L.now.place, place); const loops = log.starts.filter((s) => s.node.loop); assert.ok(loops.length >= 2, place); const seen = new Set(), reach = (n) => { if (!n || seen.has(n)) return false; seen.add(n); return n === o.kit.sfx || (n.out || []).some(reach); }; assert.ok(loops.every((s) => { seen.clear(); return reach(s.node); }), place); kinds[place] = loops.map((s) => s.node.out[0].frequency.value).join(); }
  assert.equal(new Set(Object.values(kinds)).size, 3);
  const o = open(); for (let i = 0; i < 80; i++) { o.kit.ac.currentTime = i * 0.1; o.L.pump(); } const before = log.stops; o.L.follow(want({ place: 'city' })); assert.ok(log.stops > before);
});

test('가까운 폭발에 음악이 물러났다 돌아오고, 큰 물러남을 작은 것이 덮지 않는다', () => {
  const o = open(), g = o.kit; let duck = null; for (const f of log.filters) for (const n of f.out) if (n.kind === 'gain' && n.out[0] && n.out[0].out && n.out[0].out[0] === g.music) duck = n; assert.ok(duck, '물러남 단이 음악 앞에 있다');
  o.L.duck(0.6, 0.1, 0.6); assert.deepEqual(duck.gain.ev.map((e) => e[1]), [0.4, 1]); o.L.duck(0.2, 0.1, 0.6); assert.equal(duck.gain.ev[0][1], 0.4); g.ac.currentTime = 1; o.L.duck(0.2, 0.1, 0.6); assert.equal(duck.gain.ev[0][1], 0.8);
});

test('상황을 보고 곡과 세기를 고른다', () => {
  const g = (o) => Object.assign({ mapKey: 'canyon', p: { x: 0, z: 0, dead: 0 }, enemies: [], over: null, over_: 0, tower: {}, choice: null }, o), foe = (o) => Object.assign({ type: 'crawler', x: 30, z: 30, hp: 5 }, o);
  assert.equal(S.direct(g(), { demo: true }).song, 'title'); assert.equal(S.direct(g(), {}).song, 'canyon'); assert.equal(S.direct(g(), {}).place, 'canyon'); assert.equal(S.stageOf(S.direct(g(), {}).heat, 0), 0);
  const few = S.direct(g({ enemies: Array.from({ length: 5 }, () => foe()) }), {}), many = S.direct(g({ enemies: Array.from({ length: 22 }, () => foe()) }), {}), close = S.direct(g({ enemies: Array.from({ length: 5 }, () => foe({ x: 3, z: 3 })) }), {}); assert.equal(S.stageOf(few.heat, 0), 1); assert.equal(S.stageOf(many.heat, 0), 2); assert.ok(close.heat > few.heat);
  const boss = S.direct(g({ enemies: [foe({ type: 'boss' })] }), {}); assert.equal(boss.song, 'boss'); assert.equal(boss.shift, M.BOSS_KEY.canyon); assert.equal(S.stageOf(boss.heat, 0), 1); assert.ok(S.direct(g({ enemies: [foe({ type: 'boss', enraged: true })] }), {}).rage);
  assert.equal(S.direct(g({ over: { win: true } }), {}).song, 'title'); assert.equal(S.direct(g({ p: { x: 0, z: 0, dead: 3 } }), {}).hush, 'dead'); assert.equal(S.direct(g(), { paused: true }).hush, 'pause');
});

test('쓰는 악기와 북이 모두 준비되어 있다', () => {
  for (const id in M.SONGS) { assert.ok(S.MIX[id], id); for (const stage of [0, 1, 2]) for (let n = 0; n < M.plan(id).length; n++) for (const e of M.bar(id, n, stage).ev) assert.ok(e.p === 'drum' ? S.DRUMS[e.k] : S.INST[e.w] && S.WAVES[S.INST[e.w].w], `${id} ${e.k || e.w}`); for (const k in M.CUES) for (const e of M.cue(k, id, M.plan(id)[0].chords[0])) assert.ok(e.p === 'drum' ? S.DRUMS[e.k] : S.INST[e.w], `${k} ${e.k || e.w}`); }
  for (const k of ['win', 'lose']) for (const e of M.ending(k).ev) assert.ok(e.p === 'drum' ? S.DRUMS[e.k] : S.INST[e.w], `${k} ${e.k || e.w}`);
});

test('휴대폰에서는 같은 곡을 더 적은 음으로 연주하고, 음의 한도도 낮다', () => {
  const count = (v) => { S.setLight(v); const o = open({ song: 'boss', heat: 1 }); let most = 0; run(o, 30, (a, b) => { most = Math.max(most, b.voices); }); return [log.starts.filter((s) => s.kind === 'osc').length, most]; };
  const full = count(false), lite = count(true); S.setLight(false); assert.ok(lite[0] < full[0] * 0.8, `${lite} ${full}`); assert.ok(lite[1] <= full[1]);
});
