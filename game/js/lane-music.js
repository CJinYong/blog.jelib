/* 성운 전선 — 곡 다섯(전부 새로 지은 우리 곡)과 편곡, 지휘. 악보와 규칙만 있고 소리는 내지 않는다: 소리는 lane-band.js 가 낸다.
   다섯 곡 모두 같은 네 음의 부름(5 1 2 3도)으로 가락을 연다: 첫 화면에서는 멀리서 종으로, 결전에서는 쇠나팔과 합창으로 */
(function (root) {
  'use strict';
  const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, mod = (n) => ((n % 12) + 12) % 12, sharp = (s) => (s === '#' ? 1 : s === 'b' ? -1 : 0);
  const pc = (s) => mod(PC[s[0]] + sharp(s[1])), midi = (s) => { const m = /^([A-G])([#b]?)(\d)$/.exec(s); if (!m) throw new Error('음? ' + s); return 12 * (Number(m[3]) + 1) + PC[m[1]] + sharp(m[2]); };
  const KIND = { '': [0, 4, 7], m: [0, 3, 7], m7: [0, 3, 7, 10], 7: [0, 4, 7, 10], add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14], sus4: [0, 5, 7], sus2: [0, 2, 7] };
  function chord(s) { const m = /^([A-G][#b]?)([a-z0-9]*)(?:\/([A-G][#b]?))?$/.exec(s); if (!m || !KIND[m[2]]) throw new Error('화음? ' + s); const r = pc(m[1]), pcs = KIND[m[2]].map((n) => mod(r + n)); return { name: s, root: r, pcs, core: pcs.slice(0, 3), bass: m[3] ? pc(m[3]) : r }; }
  const list = (s) => s.split('|').map((q) => q.trim());

  /* ---------------- 악보 ----------------
     c: 마디마다의 화음, v: 가락(음:칸 수, - 는 쉼). 무늬는 한 칸이 한 글자
     arp·ost: 화음을 쌓은 사다리의 몇 번째 음(0부터), bass: r 밑음 5 다섯째 8 옥타브 n 다음 화음으로 가는 길, drum: X 세게 x 보통 o 여리게 */
  const SONGS = {
    // 첫 화면: 라단조, 느린 네 박자. 하프와 종, 아주 멀리 있는 전선
    home: {
      key: 'D', bpm: 72, steps: 16, beat: 4, scale: 'D E F G A Bb C C#', form: 'I A B A C', pad: [50, 69],
      who: { pad: 'strings', arp: 'harp', lead: 'bell', soft: 'bell', harm: 'cello', ost: 'stac', bass: 'round' },
      arp: ['0.1.2.3.4.3.2.1.', '0...2...3...4.3.'], ost: ['0...0...1...0...'], bass: ['r...............', 'r.......5.......'],
      drum: { a: { d: 'x.......o.......' }, fill: { d: 'x.......o...x.x.', w: 'o...............' } }, hard: { a: { d: 'X.....x.o.......', q: '..o...o...o...o.' }, fill: { d: 'X.......x...x.x.' } },
      parts: {
        I: { c: 'Dm | Bbadd9 | Gm | A', v: '-:16 | -:16 | -:16 | -:16', arp: 1, bass: 0, still: true },
        A: { c: 'Dm | Bb | F | C | Dm | Bb | Gm | A', v: 'A4:4 D5:4 E5:4 F5:4 | D5:12 -:4 | C5:6 A4:2 C5:4 F5:4 | E5:12 -:4 | A4:4 D5:4 E5:4 F5:4 | G5:2 F5:10 D5:4 | Bb4:6 C5:2 D5:4 G5:4 | E5:8 C#5:8', arp: 0, bass: 0, calm: true },
        B: { c: 'Bbadd9 | C | Dm | F | Bb | C | F | A', v: 'D5:4 F5:4 Bb5:8 | G5:6 E5:2 C5:8 | F5:4 E5:4 D5:4 A4:4 | C5:12 -:4 | D5:4 F5:4 Bb5:6 A5:2 | G5:8 E5:4 G5:4 | A5:8 F5:4 C5:4 | E5:8 C#5:4 -:4', arp: 0, bass: 1, calm: true },
        C: { c: 'Gm | Dm | Bb | F | Gm | Dm/F | Asus4 | A', v: '-:8 D5:4 G5:4 | F5:12 -:4 | -:8 D5:4 F5:4 | A5:12 -:4 | -:8 Bb4:4 D5:4 | A4:12 -:4 | D5:16 | C#5:12 -:4', arp: 1, bass: 0, calm: true },
      },
    },
    // 철갑 연합: 사단조 행진곡. 작은북이 앞서고 쇠나팔이 부른다
    iron: {
      key: 'G', bpm: 104, steps: 16, beat: 4, scale: 'G A Bb C D Eb F F#', form: 'I A B C A B', pad: [50, 68],
      who: { pad: 'strings', arp: 'pluck', lead: 'horn', soft: 'horn', harm: 'brass', ost: 'stac', bass: 'drive' },
      arp: ['0...2...3...2...', '0.2.3.2.4.2.3.2.'], ost: ['0.0002000.000200', '0.020.030.020.02'], bass: ['r...r...r...5.n.', 'r..rr...5...r.n.', 'r.......r.......'],
      drum: { a: { k: 'X.......x.......', s: '....x..oo.o.x.oo', q: '..o...o...o...o.' }, b: { k: 'X.....x.x.......', s: '....X..oo.o.x.oo', q: 'x.o.x.o.x.o.x.o.' }, c: { d: 'X.......x.....x.', s: 'o.oo..o.o.oo..o.' }, fill: { k: 'X.......x.......', s: 'x.oox.oox.xxxxXX' } },
      hard: { a: { k: 'X...x...X...x.x.', s: '..o.X..oo.o.X.oo', d: 'X.....x.x.......', q: 'x.o.x.o.x.o.x.o.' }, b: { k: 'X..xx...X..xx...', s: '..o.X..oo.o.X.ox', d: 'X.....x.x.....x.', q: 'xoxoxoxoxoxoxoxo' }, c: { d: 'X..x..x.X..x..xx', s: 'x.oox.oox.oox.oo', q: 'x.o.x.o.x.o.x.o.' }, fill: { k: 'X...x...X...x...', s: 'x.oox.oox.xxXXXX', t: '........x.x.xxXX' } },
      parts: {
        I: { c: 'Gm | Gm | Eb | D', v: '-:16 | -:16 | -:16 | -:16', arp: 0, ost: 0, bass: 2, drum: 'c', still: true },
        A: { c: 'Gm | Gm | Eb | F | Gm | Cm | D | Gm', v: 'D4:3 G4:1 G4:4 A4:4 Bb4:4 | Bb4:3 A4:1 G4:4 D4:8 | Eb4:3 G4:1 Bb4:4 C5:4 Bb4:4 | A4:6 G4:2 F4:8 | D4:3 G4:1 G4:4 A4:4 Bb4:4 | C5:3 D5:1 Eb5:4 D5:4 C5:4 | D5:6 C5:2 A4:4 F#4:4 | G4:12 -:4', arp: 0, ost: 0, bass: 0, drum: 'a', calm: true },
        B: { c: 'Bb | F | Cm | Gm | Eb | Bb | D | D', v: 'F4:4 Bb4:4 D5:6 C5:2 | C5:6 A4:2 F4:8 | G4:4 C5:4 Eb5:6 D5:2 | D5:6 Bb4:2 G4:8 | Bb4:4 G4:4 Eb4:4 G4:4 | F4:4 Bb4:4 D5:8 | D5:3 D5:1 C5:4 A4:4 C5:4 | A4:4 F#4:4 D4:8', arp: 1, ost: 1, bass: 1, drum: 'b' },
        C: { c: 'Gm | Gm | Eb | Eb | Cm | Cm | D | D', v: '-:16 | G4:2 A4:2 Bb4:4 A4:4 G4:4 | -:16 | Bb4:2 C5:2 Bb4:4 G4:8 | -:16 | C5:2 D5:2 Eb5:4 D5:4 C5:4 | D5:8 A4:8 | F#4:8 A4:8', arp: 0, ost: 0, bass: 2, drum: 'c', calm: true },
      },
    },
    // 포자 군락: 미 프리지아, 셋잇단으로 구르는 가죽북과 갈대 피리. 땅 밑에서 울리는 낮은 음
    spore: {
      key: 'E', bpm: 92, steps: 12, beat: 3, scale: 'E F G A B C D', form: 'I A B C A B', pad: [48, 67],
      who: { pad: 'dark', arp: 'pluck', lead: 'reed', soft: 'reed', harm: 'cello', ost: 'thumb', bass: 'round' },
      arp: ['0..2..3.2...', '0.23..4.2..3'], ost: ['0.10.20.10.2', '0010020010.2'], bass: ['r....rr.....', 'r..r..5..r.n', 'r...........'],
      drum: { a: { d: 'X..x..x..x.o', w: '..o..o..o.oo', q: 'o.oo.oo.oo.o' }, b: { d: 'X..x.xX..x.x', w: '..o..x..o.xo', q: 'x.ox.ox.ox.o' }, c: { d: 'x.....o.....', w: '...o..o..o.o' }, fill: { d: 'X..x.xX.xx.x', t: '......x.xx.X' } },
      hard: { a: { d: 'X.xx.xX.xx.x', k: 'X.....X.....', w: 'o.xo.xo.xoxo', q: 'xoxxoxxoxxox' }, b: { d: 'X.xx.xX.xx.x', k: 'X..x..X..x..', w: 'o.xo.xo.xoxx', q: 'xoxxoxxoxxox', t: '.........x.x' }, c: { d: 'X..x..X..x.x', w: '..xo.x..xo.x', q: 'x.ox.ox.ox.o' }, fill: { d: 'X.xxxxX.xxxx', k: 'X..X..X..X..', t: 'x.xx.xX.xXXX' } },
      parts: {
        I: { c: 'Em | Em | F | Em', v: '-:12 | -:12 | -:12 | -:12', arp: 0, ost: 0, bass: 2, drum: 'c', still: true },
        A: { c: 'Em | Em | F | Em | Em | G | F | Em', v: 'B4:3 E5:3 F5:2 G5:4 | G5:2 F5:1 E5:3 B4:6 | C5:3 F5:3 G5:2 A5:4 | B5:3 G5:3 E5:6 | B4:3 E5:3 F5:2 G5:4 | D5:3 G5:3 A5:2 B5:4 | C6:3 A5:3 F5:3 A5:3 | G5:2 F5:1 E5:9', arp: 0, ost: 0, bass: 0, drum: 'a', calm: true },
        B: { c: 'Am | F | G | Em | Am | F | Dm | Em', v: 'E5:3 A5:3 B5:2 C6:4 | C6:3 A5:3 F5:6 | D5:3 G5:3 A5:2 B5:4 | B5:3 G5:3 E5:6 | E5:3 A5:3 C6:3 A5:3 | A5:6 F5:3 C5:3 | D5:3 F5:3 A5:3 F5:3 | E5:6 F5:1 G5:2 E5:3', arp: 1, ost: 1, bass: 1, drum: 'b' },
        C: { c: 'Em | Em | F | F | Em | Em | F | Em', v: '-:12 | E5:1 F5:1 E5:1 D5:3 B4:6 | -:12 | F5:1 G5:1 F5:1 A5:3 C5:6 | -:12 | G5:1 A5:1 G5:1 D5:3 E5:6 | A5:6 C6:6 | B5:6 -:6', arp: 0, ost: 1, bass: 2, drum: 'c', calm: true },
      },
    },
    // 수정 성좌: 나단조에서 라장조로 밝아지는 빠른 곡. 유리 분산화음이 쉬지 않고 돈다
    crystal: {
      key: 'B', bpm: 114, steps: 16, beat: 4, scale: 'B C# D E F# G A', form: 'I A B C A B', pad: [52, 71],
      who: { pad: 'air', arp: 'glass', lead: 'flute', soft: 'flute', harm: 'strings', ost: 'stac', bass: 'pulse' },
      arp: ['0.2.4.3.2.4.3.1.', '0213243524352413'], ost: ['0.0.2.0.0.2.0.2.', '00200200'.repeat(2)], bass: ['r..r..r...r..rn.', 'r...r.r.5...r.n.', 'r...............'],
      drum: { a: { k: 'X.....x...x.....', p: '....x.......x...', h: 'x.o.x.o.x.o.x.o.' }, b: { k: 'X..x..x...x.....', p: '....X.......X..o', h: 'xoxoxoxoxoxoxoxo' }, c: { k: 'x...............', h: '....o.......o.o.' }, fill: { k: 'X.....x...x.x...', p: '....x.......x.xx', h: 'x.o.x.o.xoxoxoxo' } },
      hard: { a: { k: 'X...x...X...x...', p: '....X.......X..o', h: 'xoxoxoxoxoxoxoxo', d: 'X.....x...x.....' }, b: { k: 'X...x...X...x.x.', p: '....X.......X..x', h: 'xoxxxoxxxoxxxoxx', d: 'X..x..x...x...x.' }, c: { k: 'X.......x.......', h: 'x.o.x.o.x.o.x.o.', d: 'x.....x...x.....' }, fill: { k: 'X...x...X.x.x.x.', p: '....X.......XxxX', h: 'xoxoxoxoxxxxxxxx', t: '........x.x.x.xX' } },
      parts: {
        I: { c: 'Bm | Bm | G | A', v: '-:16 | -:16 | -:16 | -:16', arp: 0, ost: 0, bass: 2, drum: 'c', still: true },
        A: { c: 'G | A | Bm | F#m | G | A | D | D', v: 'D5:4 G5:4 A5:2 B5:6 | A5:4 E5:4 C#5:8 | D5:4 F#5:4 B5:6 A5:2 | A5:4 F#5:4 C#5:8 | D5:4 G5:4 A5:2 B5:6 | C#6:6 B5:2 A5:8 | F#5:4 A5:4 D6:8 | C#6:2 B5:2 A5:12', arp: 0, ost: 0, bass: 0, drum: 'a', calm: true },
        B: { c: 'Em | G | D | A | Em | G | A | Bm', v: 'B4:4 E5:4 G5:6 F#5:2 | D5:4 G5:4 B5:8 | A5:6 F#5:2 D5:8 | E5:4 A5:4 C#6:8 | B5:6 G5:2 E5:8 | D5:4 G5:4 B5:4 D6:4 | C#6:6 B5:2 A5:4 E5:4 | F#5:12 -:4', arp: 1, ost: 1, bass: 1, drum: 'b' },
        C: { c: 'G | G | Bm | Bm | Em | Em | A | A', v: '-:8 B5:2 A5:2 G5:4 | D5:16 | -:8 D6:2 C#6:2 B5:4 | F#5:16 | -:8 G5:2 F#5:2 E5:4 | B5:16 | -:8 C#6:2 B5:2 A5:4 | E5:16', arp: 0, ost: 0, bass: 2, drum: 'c', calm: true },
      },
    },
    // 결전: 다단조, 각성한 적 지휘관. 낮은 현이 쉬지 않고 긁고 합창과 쇠나팔이 부름을 외친다
    showdown: {
      key: 'C', bpm: 138, steps: 16, beat: 4, scale: 'C D Eb F G Ab Bb B', form: 'I A B A C B', pad: [48, 67],
      who: { pad: 'choir', arp: 'toll', lead: 'brass', soft: 'horn', harm: 'horn', ost: 'stac', bass: 'drive' },
      arp: ['0.......2.......', '0...............'], ost: ['0.00020002000200', '0020020002002002'], bass: ['r.r.r.r.r.r.r.n.', 'r.rr8.r.r.rr5.n.', 'r.......r...r...'],
      drum: { a: { d: 'X..x..x.X..x..x.', k: 'X.......X.......', s: '....x.......x...' }, b: { d: 'X..x..x.X..x..xx', k: 'X...x...X...x...', s: '....x.......x..o' }, c: { d: 'X.......x.....x.', k: 'X...............' }, fill: { d: 'X..x..x.X.xxX.xx', s: '....x...x.x.xxxx' } },
      hard: { a: { d: 'X..x..x.X..x..x.', k: 'X..xx..xX..xx..x', s: '....X.......X..o', h: 'x.o.x.o.x.o.x.o.' }, b: { d: 'X..x..xxX..x..xx', k: 'X.xxX.xxX.xxX.xx', s: '....X.......X.ox', h: 'xoxoxoxoxoxoxoxo' }, c: { d: 'X..x..x.X..x..x.', k: 'X.......X.......', h: '....x.......x...' }, fill: { d: 'X.xxX.xxX.xxXXXX', k: 'X...X...X...X...', s: 'x.x.x.x.xxxxXXXX', t: '........XxXxXxXx' } },
      parts: {
        I: { c: 'Cm | Cm | Ab | G', v: '-:16 | -:16 | -:16 | -:16', arp: 0, ost: 0, bass: 0, drum: 'c' },
        A: { c: 'Cm | Cm | Ab | Bb | Cm | Fm | G | G', v: 'G4:2 C5:2 D5:4 Eb5:8 | Eb5:2 D5:2 C5:4 G4:8 | C5:2 Eb5:2 F5:4 Ab5:8 | Bb5:4 F5:4 D5:8 | G4:2 C5:2 D5:4 Eb5:8 | F5:2 G5:2 Ab5:4 C6:8 | B5:6 G5:2 D5:8 | F5:4 D5:4 B4:8', arp: 0, ost: 0, bass: 0, drum: 'a', calm: true },
        B: { c: 'Ab | Eb | Bb | Cm | Ab | Fm | G | G', v: 'Eb5:4 Ab5:4 C6:8 | Bb5:6 G5:2 Eb5:8 | D5:4 F5:4 Bb5:8 | G5:6 Eb5:2 C5:8 | Eb5:4 Ab5:4 C6:4 Eb6:4 | C6:6 Ab5:2 F5:8 | G5:4 B5:4 D6:8 | B5:16', arp: 0, ost: 1, bass: 1, drum: 'b', calm: true },
        C: { c: 'Cm | Fm/C | Cm | G/B | Ab | Fm | Gsus4 | G', v: '-:16 | C5:8 F5:8 | Eb5:16 | D5:8 G5:8 | -:16 | Ab5:8 C6:8 | C6:16 | B5:16', arp: 1, ost: 0, bass: 2, drum: 'c', calm: true },
      },
    },
  };
  for (const id in SONGS) { const s = SONGS[id]; s.id = id; s.scale = s.scale.split(' ').map(pc); s.form = s.form.split(' '); for (const k in s.parts) { const p = s.parts[k]; p.chords = list(p.c).map(chord); p.lines = list(p.v).map((q) => { let at = 0; return q.split(/\s+/).map((w) => { const [n, d] = w.split(':'), o = { s: at, n: n === '-' ? 0 : midi(n), d: Number(d) }; at += o.d; return o; }); }); if (p.lines.length !== p.chords.length) throw new Error('마디 수가 다름 ' + id + k); } s.map = s.form.flatMap((k) => s.parts[k].chords.map((c, i) => ({ part: k, i, last: i === s.parts[k].chords.length - 1 }))); }

  /* ---------------- 편곡 ---------------- */
  // 자리마다의 세기 [잔잔함, 전투, 격전]. 0 이면 쉰다
  const LEVEL = { pad: [0.8, 0.85, 0.8], arp: [0.75, 0.7, 0.62], lead: [0.5, 0.95, 1], harm: [0, 0, 0.7], ost: [0, 0, 0.8], bass: [0.5, 0.9, 1], drum: [0, 0.8, 1] }, HIT = { X: 1, x: 0.7, o: 0.36 };
  const ladder = (c, low, n) => { const out = []; for (let k = low; out.length < n; k++) if (c.core.includes(mod(k))) out.push(k); return out; };
  // 깔개의 자리바꿈: 앞 화음에서 가장 적게 움직이고 반음으로 붙지 않는 자리
  function voicing(c, prev, low, high, sung) {
    let best = null, score = 1e9;
    const go = (i, set) => {
      if (i < c.pcs.length) { for (let k = low; k <= high; k++) if (mod(k) === c.pcs[i]) go(i + 1, set.concat(k)); return; }
      const v = set.slice().sort((a, b) => a - b); let q = Math.abs(v.reduce((a, b) => a + b, 0) / v.length - (low + high) / 2) * 0.6;
      for (let a = 0; a < v.length; a++) { for (let b = a + 1; b < v.length; b++) { const d = v[b] - v[a]; if (d === 1 || d === 13) q += 90; else if (d === 2) q += 4; } if (a && v[a] - v[a - 1] > 9) q += 6; if (sung.some((n) => [1, 13].includes(Math.abs(n - v[a])))) q += 60; if (prev) q += Math.min(...prev.map((p) => Math.abs(p - v[a]))); }
      if (q < score) { score = q; best = v; }
    };
    go(0, []); return best;
  }
  const length = (id) => SONGS[id].map.length, melody = (id, b) => { const s = SONGS[id], m = s.map[b]; return s.parts[m.part].lines[m.i]; };
  const pads = {}; // 자리바꿈은 앞 마디에 기대므로 곡마다 한 번만 센다
  function padOf(id, b) { if (!pads[id]) { let prev = null; const s = SONGS[id]; pads[id] = s.map.map((m, i) => (prev = voicing(s.parts[m.part].chords[m.i], prev, s.pad[0], s.pad[1], melody(id, i).filter((n) => n.n && n.d >= s.beat).map((n) => n.n)))); } return pads[id][b]; }
  // b 번째 마디를 level(0~2)로 편곡한다. { chord, sec, notes: [{ role, i 악기나 북, n 음, s 칸, d 칸 수, v 세기 }] }
  function bar(id, b, level) {
    const s = SONGS[id], m = s.map[b], p = s.parts[m.part], c = p.chords[m.i], next = SONGS[id].map[(b + 1) % s.map.length], to = s.parts[next.part].chords[next.i], notes = [], vol = (r) => LEVEL[r][level], who = s.who;
    const put = (role, i, n, at, d, v) => { const q = v * vol(role); if (q > 0) notes.push({ role, i, n, s: at, d, v: q }); };
    for (const n of padOf(id, b)) put('pad', who.pad, n, 0, s.steps, 1);
    const pat = (list, k) => (list ? list[k || 0] || list[0] : ''), run = (str, f) => { for (let i = 0; i < str.length; i++) if (str[i] !== '.') { let d = 1; while (i + d < str.length && str[i + d] === '.') d++; f(str[i], i, d); } };
    const high = ladder(c, id === 'iron' || id === 'showdown' ? 62 : 60, 7); run(pat(s.arp, p.arp), (ch, i, d) => put('arp', who.arp, high[Number(ch)], i, d, i % s.beat ? 0.75 : 1));
    if (vol('ost') && !p.still) { const l = ladder(c, 50, 5); run(pat(s.ost, p.ost), (ch, i) => put('ost', who.ost, l[Number(ch)], i, 1, i % s.beat ? 0.7 : 1)); }
    const low = c.bass + 36 > 43 ? c.bass + 24 : c.bass + 36, want = to.bass + 36 > 43 ? to.bass + 24 : to.bass + 36; // 솔(43)보다 높은 밑음은 한 옥타브 내린다
    run(level ? pat(s.bass, p.bass) : 'r' + '.'.repeat(s.steps - 1), (ch, i, d) => { const fifth = low + 7, step = want === low ? fifth : want + (want > low ? -2 : 2), n = ch === 'r' ? low : ch === '8' ? (low + 12 > 52 ? low : low + 12) : ch === '5' ? fifth : s.scale.includes(mod(step)) ? step : fifth; put('bass', who.bass, Math.max(28, n), i, Math.min(d, s.steps), ch === 'r' && i === 0 ? 1 : 0.82); });
    if (level || p.calm) for (const q of p.lines[m.i]) if (q.n) {
      put('lead', level ? who.lead : who.soft, q.n, q.s, q.d, q.s % s.beat ? 0.85 : 1);
      if (vol('harm') && q.d >= 2) { let h = 0; for (let k = q.n - 3; k >= q.n - 9 && !h; k--) if (c.core.includes(mod(k)) && !padOf(id, b).some((z) => [1, 13].includes(Math.abs(z - k)))) h = k; if (h) put('harm', who.harm, h, q.s, q.d, 0.8); }
    }
    const kit = (level === 2 && s.hard) || s.drum, d = level ? (m.last && kit.fill) || kit[p.drum || 'a'] : null; if (d && !(p.still && level < 1)) for (const k in d) [...d[k]].forEach((ch, i) => { if (HIT[ch]) put('drum', k, 0, i, 1, HIT[ch]); });
    if (level && m.i === 0 && b) put('drum', 'c', 0, 0, 1, level === 2 ? 1 : 0.55); // 대목이 바뀌는 첫 박의 심벌
    return { chord: c, sec: 60 / s.bpm * s.steps / s.beat, notes };
  }

  /* ---------------- 지휘 ----------------
     무엇을 어떤 세기로. list 의 첫 곡부터, 한 바퀴가 끝나면 다음 곡으로. o: { g, heat 0~1, was 지금 단계, halted 시간이 멈춤, after 끝난 뒤 지난 초 } */
  function direct(o) {
    const g = o.g; if (!g) return { list: ['home'], level: 0, hush: false }; if (g.over) return { list: o.after > 4 ? ['home'] : [], level: 0, hush: false };
    const foe = g.sides[1].hero, hush = !!o.halted; if (foe.wake && !foe.dead) return { list: ['showdown'], level: 2, now: true, hush };
    const [a, b] = g.sides.map((s) => s.key), was = o.was || 0, up = [0.3, 0.72], down = [0.2, 0.55]; let level = 0; if (o.heat >= (was >= 1 ? down[0] : up[0])) level = 1; if (o.heat >= (was >= 2 ? down[1] : up[1])) level = 2;
    return { list: [a, a === b ? { iron: 'crystal', spore: 'iron', crystal: 'spore' }[a] : b], level, hush, soon: g.rules.awaken && !g.awoke ? ['showdown'] : [] };
  }
  const api = { SONGS, LEVEL, chord, length, melody, bar, direct }; if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NF_LANE_MUSIC = api;
})(typeof window !== 'undefined' ? window : globalThis);
