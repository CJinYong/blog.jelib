/* 최전선 — 곡 여섯과 승패의 마무리 (전부 새로 지은 우리 곡). 악보와 편곡 규칙만 있고 소리는 내지 않는다: 소리는 fps-sound.js 가 낸다.
   모든 곡은 같은 여섯 음의 주제(1 5 7 6 4 5도)를 저마다의 음계로 부른다 */
(function (root, make) { const api = make(); if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NF_FPS_MUSIC = api; })(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  /* ---------------- 음 이름과 화음 ---------------- */
  const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, mod = (n, m) => ((n % m) + m) % m;
  const pc = (s) => mod(PC[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0), 12);
  const midi = (s) => { const m = /^([A-G][#b]?)(\d)$/.exec(s); if (!m) throw new Error('note? ' + s); return 12 * (Number(m[2]) + 1) + PC[m[1][0]] + (m[1][1] === '#' ? 1 : m[1][1] === 'b' ? -1 : 0); };
  const KIND = { '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], m9: [0, 3, 7, 10, 14], add9: [0, 4, 7, 14], sus4: [0, 5, 7], sus2: [0, 2, 7] };
  function chord(s) {
    const m = /^([A-G][#b]?)([a-z0-9]*)(?:\/([A-G][#b]?))?$/.exec(s); if (!m || !KIND[m[2]]) throw new Error('chord? ' + s);
    const r = pc(m[1]), pcs = KIND[m[2]].map((n) => mod(r + n, 12)); return { name: s, root: r, pcs, core: pcs.slice(0, 3), bass: m[3] ? pc(m[3]) : r };
  }
  // low 부터 위로 쌓은 화음의 음들
  function ladder(ch, low, n) { const out = []; for (let k = low; out.length < n; k++) if (ch.core.includes(mod(k, 12))) out.push(k); return out; }
  // 깔개의 자리바꿈: 앞 화음에서 가장 적게 움직이고, 반음으로 붙거나 부딪히는 자리는 피한다
  function voicing(ch, prev, low, high) {
    let best = null, score = 1e9; const pcs = ch.pcs.length > 4 ? ch.pcs.slice(1) : ch.pcs;
    const go = (i, set) => {
      if (i < pcs.length) { for (let k = low; k <= high; k++) if (mod(k, 12) === pcs[i]) go(i + 1, set.concat(k)); return; }
      const v = set.slice().sort((a, b) => a - b); let c = 0;
      for (let a = 0; a < v.length; a++) for (let b = a + 1; b < v.length; b++) { const d = v[b] - v[a]; if (d === 1) c += 90; else if (d === 13) c += 50; else if (d === 2) c += 3; }
      for (let a = 1; a < v.length; a++) if (v[a] - v[a - 1] > 9) c += 6;
      const mid = v.reduce((a, b) => a + b, 0) / v.length; c += Math.abs(mid - (low + high) / 2) * 0.5; if (prev) for (const n of v) c += Math.min(...prev.map((q) => Math.abs(q - n)));
      if (c < score) { score = c; best = v; }
    };
    go(0, []); return best;
  }

  /* ---------------- 악보 ----------------
     steps: 한 마디의 칸 수, beat: 한 박의 칸 수. c: 마디마다의 화음, v: 가락(음:칸 수, - 는 쉼), arp·ost·bass·drum: 아래 무늬의 번호나 이름
     form 의 이름 뒤에 붙은 ' 는 같은 대목을 다른 반주로 한 번 더 */
  const SONGS = {
    // 첫 화면: 라장조의 느린 세 박자. 등대처럼 멀리서 반짝이는 하프와 종
    title: {
      name: 'far beacon', key: 'D', bpm: 72, steps: 12, beat: 4, scale: 'D E F# G A B C#', form: "I A B C A' O", low: 53, high: 71,
      who: { pad: 'strings', arp: 'harp', lead: 'bell', soft: 'bell', harm: 'cello', ost: 'bow', bass: 'round' },
      arps: [[[0, 0], [2, 1], [4, 2], [6, 3], [8, 4], [10, 3]], [[0, 0], [2, 2], [4, 1], [6, 3], [8, 2], [10, 4]], [[0, 4], [2, 3], [4, 2], [6, 1], [8, 2], [10, 3]], [[0, 0], [4, 2], [6, 4], [8, 3], [10, 5]]],
      osts: [[[0, 0], [4, 1], [8, 2]], [[0, 0], [2, 0], [4, 1], [8, 2], [10, 1]]], basses: { long: null, a: [[0, 6, 'r'], [8, 4, '5']], b: [[0, 4, 'r'], [4, 4, '5'], [8, 4, 'r']] },
      drums: [null, { a: { d: 'x...........', q: '....o.o.....' }, b: { d: 'x.......o...', q: '....o.o.o.o.' } }, { a: { d: 'X.......x.x.', q: 'o.o.x.o.o.x.' }, b: { d: 'X...x...x.xx', q: 'o.o.x.o.o.x.' } }],
      parts: {
        I: { c: 'D | Gadd9 | D | A', v: '-:12 | -:12 | -:12 | -:8 A4:4', arp: 0, bass: 'a', drum: 'a', ost: 0 },
        A: { c: 'D | A/C# | G | D | Bm | F#m | G | A', v: 'D5:8 A5:4 | C#6:8 B5:4 | B5:4 G5:8 | A5:12 | D5:4 F#5:4 B5:4 | A5:8 F#5:4 | G5:4 B5:4 D6:4 | C#6:6 B5:2 A5:4', arp: 0, bass: 'a', drum: 'a', ost: 0 },
        B: { c: 'Em7 | A | D/F# | G | Em7 | A | Bm | Gm', v: 'E5:4 G5:4 B5:4 | C#6:8 A5:4 | F#5:4 A5:4 D6:4 | B5:12 | G5:6 F#5:2 E5:4 | E5:4 A5:8 | F#5:6 E5:2 D5:4 | Bb4:4 D5:4 G5:4', arp: 1, bass: 'b', drum: 'b', ost: 1 },
        C: { c: 'Bm | G | D | A | Bm | G | Em7 | Asus4 A', v: 'B3:12 | D4:8 B3:4 | A3:12 | C#4:8 E4:4 | D4:8 F#4:4 | G4:12 | E4:6 G4:6 | D4:6 C#4:6', arp: 2, bass: 'a', drum: 'a', ost: 0, low: true, rest: true },
        O: { c: 'D | Gadd9 | Bm | A', v: 'A4:12 | -:4 B4:4 D5:4 | F#5:8 D5:4 | C#5:12', arp: 3, bass: 'a', drum: 'a', ost: 0 },
      },
    },
    // 평원: 라 도리아의 행진. 넓게 열린 뿔나팔 가락과 점점 촘촘해지는 북
    field: {
      name: 'open field', key: 'D', bpm: 104, steps: 16, beat: 4, scale: 'D E F G A B C', form: "I A A' B C D B' A E", low: 53, high: 70,
      who: { pad: 'strings', arp: 'pluck', lead: 'horn', soft: 'flute', harm: 'horn', ost: 'bow', bass: 'round' },
      arps: [[[0, 0], [2, 2], [4, 1], [6, 3], [8, 2], [10, 4], [12, 1], [14, 3]], [[0, 0], [3, 2], [6, 3], [8, 1], [11, 2], [14, 4]], [[0, 3], [2, 2], [3, 1], [6, 2], [8, 4], [10, 3], [11, 2], [14, 1]], [[0, 0], [4, 2], [6, 3], [10, 4], [12, 3], [14, 2]]],
      osts: [[[0, 0], [2, 0], [3, 0], [4, 2], [6, 0], [8, 0], [10, 0], [11, 0], [12, 3], [14, 2]], [[0, 0], [1, 0], [2, 2], [4, 0], [5, 0], [6, 3], [8, 0], [9, 0], [10, 2], [12, 0], [13, 0], [14, 1]]],
      basses: { a: [[0, 5, 'r'], [6, 2, 'r'], [8, 4, '5'], [14, 2, 'n']], b: [[0, 3, 'r'], [3, 3, 'r'], [6, 2, '5'], [8, 3, 'r'], [11, 3, 'r'], [14, 2, 'n']], c: [[0, 2, 'r'], [2, 2, 'r'], [4, 2, '8'], [6, 2, 'r'], [8, 2, 'r'], [10, 2, '5'], [12, 2, '8'], [14, 2, 'n']], q: [[0, 12, 'r']] },
      drums: [null, { a: { k: 'X.....x.X.....x.', s: '....X..o....X.oo', h: 'x.o.x.o.x.o.x.o.' }, b: { k: 'X..x..x.X..x..x.', s: '....X.......X.o.', h: 'x.xox.xox.xox.xo' }, q: { d: 'x.......o.......', h: '....o.......o...' }, e: { k: 'X.......X.......', d: 'x..x..x.o.x..xox', s: '............o.oo' } },
        { a: { k: 'X..x..x.X.x...x.', s: '....X..o.o..X.oo', h: 'xoxoxoxoxoxoxoxo', d: 'x.....o...x.....' }, b: { k: 'X..x..x.X..x..xx', s: '....X.o.....X.oo', h: 'xoxoxoxoxoxoxoxo', d: '......x.......x.' }, q: { k: 'x.......x.......', d: 'X..o..o.x..o..o.', h: 'x.o.x.o.x.o.x.o.' }, e: { k: 'X..x..x.X..x..x.', d: 'X.xx.xx.X.xx.xxx', s: '....x..o....X.oo' } }],
      parts: {
        I: { c: 'Dsus2 | Dm | F | C', v: '-:16 | -:8 A4:8 | -:16 | -:8 G4:8', arp: 3, bass: 'a', drum: 'e', ost: 0, still: true },
        A: { c: 'Dm7 | G Am | F | C | Dm7 | G Am | Bb | C', v: 'D4:6 A4:6 C5:4 | B4:6 G4:2 A4:8 | A4:6 F4:2 G4:4 A4:4 | G4:6 E4:2 C4:4 E4:4 | D4:6 A4:6 D5:4 | B4:6 D5:2 C5:8 | D5:6 C5:2 Bb4:4 F4:4 | G4:6 E4:2 G4:4 -:4', arp: 0, bass: 'a', drum: 'a', ost: 0 },
        B: { c: 'F | C/E | Dm7 | G | F | Em | Dm | Asus4 A', v: 'C5:4 A4:4 C5:4 F5:4 | E5:6 D5:2 C5:4 G4:4 | A4:4 D5:4 F5:4 E5:2 D5:2 | D5:8 B4:8 | C5:4 F5:4 G5:4 A5:4 | G5:6 E5:2 B4:8 | F5:6 E5:2 D5:4 A4:4 | D5:8 C#5:8', arp: 1, bass: 'b', drum: 'b', ost: 1 },
        C: { c: 'Bbmaj7 | F/A | Gm7 | F | Bbmaj7 | F/A | Gm7 | A', v: '-:4 D5:4 F5:4 A5:4 | G5:8 F5:4 C5:4 | -:4 Bb4:4 D5:4 F5:4 | F5:4 C5:12 | -:4 D5:4 F5:4 C6:4 | A5:8 G5:4 F5:4 | G5:4 F5:4 D5:4 Bb4:4 | C#5:4 E5:4 A5:8', arp: 2, bass: 'q', drum: 'q', ost: 0, rest: true, scale: 'D E F G A Bb C' },
        D: { c: 'Dm | Am | C | G | Dm | F | Em7 | Am', v: 'A5:3 G5:1 F5:4 D5:8 | E5:3 D5:1 C5:4 A4:8 | G4:4 C5:4 E5:4 G5:4 | D5:8 B4:4 D5:4 | A5:3 G5:1 F5:4 D5:4 F5:4 | A5:3 G5:1 F5:4 C5:8 | B4:4 E5:4 G5:4 D5:4 | C5:4 B4:4 A4:8', arp: 2, bass: 'c', drum: 'b', ost: 1, still: true },
        E: { c: 'Dm | Dm | C | Am', v: '-:16 | -:16 | -:16 | -:8 A4:4 C5:4', arp: 1, bass: 'c', drum: 'e', ost: 0 },
      },
    },
    // 협곡: 미 프리지아, 셋잇단으로 구르는 손북과 갈대 피리. 땅이 달아오르는 낮은 지속음
    canyon: {
      name: 'burning gorge', key: 'E', bpm: 100, steps: 12, beat: 3, scale: 'E F G A B C D', form: "I A B D C A' B' E", low: 52, high: 69,
      who: { pad: 'dark', arp: 'oud', lead: 'reed', soft: 'flute', harm: 'reed', ost: 'oudlow', bass: 'round' },
      arps: [[[0, 0], [2, 1], [3, 2], [5, 1], [6, 3], [8, 2], [9, 1], [11, 2]], [[0, 0], [3, 2], [4, 3], [6, 1], [9, 4], [10, 3], [11, 2]], [[0, 3], [1, 2], [3, 1], [6, 4], [7, 3], [9, 2]], [[0, 0], [2, 0], [3, 2], [6, 1], [8, 1], [9, 3]]],
      osts: [[[0, 0], [2, 0], [3, 1], [5, 0], [6, 0], [8, 0], [9, 2], [11, 1]], [[0, 0], [1, 0], [2, 0], [3, 2], [6, 0], [7, 0], [8, 0], [9, 3], [11, 2]]],
      basses: { a: [[0, 5, 'r'], [6, 3, 'r'], [9, 2, '5'], [11, 1, 'n']], b: [[0, 2, 'r'], [2, 1, 'r'], [3, 3, 'r'], [6, 2, '5'], [8, 1, 'r'], [9, 2, 'r'], [11, 1, 'n']], c: [[0, 2, 'r'], [2, 1, '5'], [3, 3, '8'], [6, 2, 'r'], [8, 1, '5'], [9, 3, 'r']], q: [[0, 9, 'r']] },
      drums: [null, { a: { d: 'X.....X..x..', r: '..x..x..x.xx', q: 'x.ox.ox.ox.o', k: 'X.....x.....' }, b: { d: 'X..x..X.x..x', r: '..x..x..x..x', q: 'x.ox.ox.ox.o', k: 'X.....X.....', p: '...x.....x..' }, q: { d: 'x.....o.....', q: '...o.....o..' }, e: { d: 'X.xx..X.xx.x', r: '..x.xx..x.xx', k: 'X.....X.....' } },
        { a: { d: 'X..x.xX.xx.x', r: '..xo.x..xoxx', q: 'xoxxoxxoxxox', k: 'X..X..X..X..', p: '...X.....X..' }, b: { d: 'X.xx..X.xx.x', r: 'o.xo.xo.xoxx', q: 'xoxxoxxoxxox', k: 'X..X..X..X..', p: '...X.....X.x' }, q: { d: 'X..o..x..o.o', q: 'x.ox.ox.ox.o', k: 'x.....x.....' }, e: { d: 'X.xxxxX.xxxx', r: '..x.xx..x.xx', k: 'X..X..X..X..', p: '.........X.X' } }],
      parts: {
        I: { c: 'E5 | E5 | F | E', v: '-:12 | -:6 B4:6 | -:12 | -:6 G#4:6', arp: 3, bass: 'a', drum: 'e', ost: 0, still: true },
        A: { c: 'E | F | Dm | E | Am | F | Dm | E', v: 'E4:3 B4:6 D5:3 | C5:5 B4:1 A4:6 | A4:3 D5:3 F5:3 E5:3 | E5:3 D5:1 C5:1 B4:1 G#4:6 | A4:3 C5:3 E5:6 | F5:3 E5:1 D5:1 C5:1 A4:6 | F4:3 A4:3 D5:3 C5:1 B4:1 A4:1 | G#4:3 B4:3 E4:6', arp: 0, bass: 'a', drum: 'a', ost: 0 },
        B: { c: 'Am | G | F | E | Am | G | F | E', v: 'E5:5 F5:1 E5:3 C5:3 | D5:2 E5:1 D5:6 B4:3 | A4:3 C5:5 D5:1 C5:3 | B4:9 G#4:3 | C5:3 E5:3 A5:6 | G5:3 F5:1 E5:1 D5:1 B4:6 | A4:3 C5:3 F5:3 E5:1 D5:1 C5:1 | B4:3 C5:1 B4:1 A4:1 G#4:6', arp: 1, bass: 'b', drum: 'b', ost: 1 },
        C: { c: 'E5 | Am/E | C/E | E5 | Am/E | Dm7 | F | E', v: '-:6 B4:6 | C5:9 A4:3 | -:3 E5:3 G5:6 | E5:12 | -:6 A4:3 C5:3 | D5:6 F5:3 A5:3 | A5:6 F5:3 C5:3 | B4:3 G#4:9', arp: 2, bass: 'q', drum: 'q', ost: 0, rest: true },
        D: { c: 'E | E | F | F | E | E | G | F', v: 'E4:2 G#4:1 B4:3 -:3 D5:1 C5:1 B4:1 | G#4:3 E4:3 -:6 | F4:2 A4:1 C5:3 -:3 D5:1 C5:1 A4:1 | C5:3 F4:3 -:6 | E4:2 G#4:1 B4:3 D5:3 B4:3 | E5:6 B4:6 | D5:2 B4:1 G4:3 B4:3 D5:3 | C5:6 A4:3 F4:3', arp: 1, bass: 'c', drum: 'e', ost: 1, still: true },
        E: { c: 'E | E | F | E', v: '-:12 | -:12 | -:12 | -:6 B4:3 D5:3', arp: 3, bass: 'c', drum: 'e', ost: 1 },
      },
    },
    // 도시: 나단조, 비 내리는 밤길. 유리 같은 분산화음, 느긋한 박자가 격전에서는 두 배로 잘게 쪼개진다
    city: {
      name: 'wet lights', key: 'B', bpm: 92, steps: 16, beat: 4, scale: 'B C# D E F# G A', form: "I A B D C A' B' E", low: 54, high: 73, swing: 0.1,
      who: { pad: 'air', arp: 'glass', lead: 'neon', soft: 'glasslead', harm: 'neon', ost: 'pulse', bass: 'deep' },
      arps: [[[0, 0], [3, 2], [6, 3], [9, 1], [12, 4], [14, 2]], [[0, 3], [2, 2], [5, 1], [8, 4], [10, 3], [13, 2]], [[0, 0], [3, 1], [6, 2], [8, 3], [11, 4], [14, 5]], [[0, 4], [4, 2], [7, 3], [10, 1], [12, 2], [15, 3]]],
      osts: [[[0, 0], [1, 0], [2, 2], [3, 0], [4, 1], [6, 0], [7, 2], [8, 0], [9, 0], [10, 3], [11, 0], [12, 1], [14, 2], [15, 0]], [[0, 0], [2, 3], [3, 0], [4, 2], [5, 0], [6, 1], [8, 0], [10, 3], [11, 0], [12, 2], [13, 0], [14, 1]]],
      basses: { a: [[0, 6, 'r'], [6, 3, 'r'], [9, 5, '5'], [14, 2, 'n']], b: [[0, 3, 'r'], [3, 3, 'r'], [6, 4, '8'], [10, 4, 'r'], [14, 2, 'n']], c: [[0, 2, 'r'], [3, 2, 'r'], [6, 2, '5'], [8, 1, 'r'], [10, 2, 'r'], [13, 3, 'n']], q: [[0, 14, 'r']] },
      drums: [null, { a: { k: 'X.....x..x......', p: '........X.......', h: 'x.oxx.o.x.oxx.xo', r: '......o...o...o.' }, b: { k: 'X..x......x.....', p: '........X......o', h: 'x.xox.xox.xox.xo', r: '...o..o....o..o.' }, q: { k: 'x...............', r: '......o.......o.' }, e: { k: 'X.....x...x.....', p: '........X.......', r: '...x..x...x..x.x' } },
        { a: { k: 'X....x..X.x..x..', s: '..X...X...X...X.', h: 'xoxoxoxoxoxoxoxo', p: '..o.......o.....' }, b: { k: 'X....x..X....xx.', s: '..X...X...X...Xo', h: 'xoxxxoxxxoxxxoxx', p: '......o.......o.' }, q: { k: 'X.......x.......', h: 'x.o.x.o.x.o.x.o.', r: '...o..o....o..o.' }, e: { k: 'X....x..X.x..x..', s: '..X...X...X..oXo', r: '...x..x...x..x.x', h: 'x.x.x.x.x.x.x.x.' } }],
      parts: {
        I: { c: 'Bm | Bm | Gadd9 | A', v: '-:16 | -:8 F#5:8 | -:16 | -:8 E5:8', arp: 2, bass: 'a', drum: 'e', ost: 0, still: true },
        A: { c: 'Bm9 | Gadd9 | D | A | Bm9 | Gadd9 | Em7 | F#m7', v: 'B4:6 F#5:6 A5:4 | G5:6 E5:2 F#5:8 | F#5:3 E5:3 D5:2 A4:8 | E5:3 C#5:3 E5:2 A5:8 | B4:6 F#5:6 C#6:4 | B5:6 A5:2 F#5:8 | G5:3 F#5:3 E5:2 B4:8 | C#5:4 E5:4 A5:8', arp: 0, bass: 'a', drum: 'a', ost: 0 },
        B: { c: 'G | A | Bm | F#m | G | A | D | F#', v: 'D5:4 B4:4 D5:4 G5:4 | E5:6 C#5:2 E5:8 | F#5:4 D5:4 F#5:4 B5:4 | A5:6 F#5:2 C#5:8 | B5:6 A5:2 G5:4 D5:4 | A5:6 G5:2 E5:4 C#5:4 | D5:4 F#5:4 A5:4 F#5:4 | A#4:4 C#5:4 F#5:8', arp: 1, bass: 'b', drum: 'b', ost: 1 },
        C: { c: 'Em7 | Bm/D | Gmaj7 | D/F# | Em7 | Bm/D | A/C# | F#sus4 F#', v: '-:8 B4:4 E5:4 | D5:6 C#5:2 B4:8 | -:8 D5:4 F#5:4 | A5:12 F#5:4 | -:4 G5:4 E5:4 B4:4 | F#5:8 D5:8 | E5:6 C#5:2 A4:8 | B4:8 A#4:8', arp: 3, bass: 'q', drum: 'q', ost: 0, rest: true },
        D: { c: 'Bm | Bm | G | A | Bm | Bm | Em | F#', v: 'B4:3 D5:3 F#5:2 -:2 E5:2 D5:2 B4:2 | -:4 A4:2 B4:6 -:4 | B4:3 D5:3 G5:2 -:2 F#5:2 D5:2 B4:2 | -:4 C#5:2 E5:6 -:4 | F#5:3 E5:3 D5:2 -:2 B4:2 D5:2 E5:2 | F#5:6 B5:6 -:4 | G5:3 F#5:3 E5:2 B4:8 | A#4:3 C#5:3 F#5:2 E5:8', arp: 2, bass: 'c', drum: 'b', ost: 1, still: true },
        E: { c: 'Bm | G | Em | F#', v: '-:16 | -:16 | -:16 | -:8 A#4:4 C#5:4', arp: 1, bass: 'c', drum: 'e', ost: 0 },
      },
    },
    // 항구: 다단조, 얼음 위에서 삐걱이며 흔들리는 세 박자 뱃노래. 손풍금 가락에 서리 같은 종. 격전에서는 세 박을 둘로 쪼개 달린다
    harbor: {
      name: 'frozen harbor', key: 'C', bpm: 120, steps: 12, beat: 4, scale: 'C D Eb F G Ab Bb', form: "I A B C D A' B' D' E", low: 52, high: 71,
      who: { pad: 'frost', arp: 'icebell', lead: 'squeeze', soft: 'flute', harm: 'cello', ost: 'bow', bass: 'round' },
      arps: [[[0, 0], [2, 2], [4, 3], [6, 2], [8, 4], [10, 3]], [[0, 3], [4, 2], [6, 4], [8, 3], [10, 1]], [[0, 0], [3, 2], [6, 4], [9, 3]], [[2, 1], [4, 3], [8, 4], [10, 2]]],
      osts: [[[0, 0], [2, 0], [3, 0], [4, 2], [6, 0], [7, 0], [8, 1], [10, 2]], [[0, 0], [1, 0], [3, 2], [4, 0], [6, 0], [7, 0], [9, 3], [10, 0]]],
      basses: { a: [[0, 5, 'r'], [8, 3, '5']], b: [[0, 3, 'r'], [4, 3, '5'], [8, 2, 'r'], [10, 2, 'n']], c: [[0, 2, 'r'], [3, 2, 'r'], [6, 2, '8'], [9, 3, 'n']], q: [[0, 11, 'r']] },
      drums: [null, { a: { d: 'X.......x...', s: '....x.......', q: '....x.o.x.o.', k: 'X...........' }, b: { d: 'X.....x.x...', s: '....X.....o.', q: 'o.o.x.o.x.o.', k: 'X.......x...' }, q: { d: 'x...........', q: '....o...o...' }, e: { d: 'X..x..X..x..', q: 'x.ox.ox.ox.o', k: 'X.....X.....' } },
        { a: { k: 'X..x..X..x..', d: 'X.......x...', s: '....X...o.o.', h: 'xoxoxoxoxoxo' }, b: { k: 'X..x..X..x..', d: 'X.....x.x.x.', s: '....X...X.oo', h: 'xoxxoxxoxxox' }, q: { k: 'x.....x.....', d: 'X...o...o...', h: 'x.o.x.o.x.o.' }, e: { k: 'X..X..X..X..', d: 'X.xx.xX.xx.x', s: '......X..o.o', h: 'x..x..x..x..' } }],
      parts: {
        I: { c: 'Csus2 | Cm | Abmaj7 | Bb', v: '-:12 | -:4 G4:8 | -:12 | -:4 F4:8', arp: 2, bass: 'a', drum: 'e', ost: 0, still: true },
        A: { c: 'Cm | Eb Ab | Fm Cm | Gm | Ab | Bb | Cm7 | Gsus4 G', v: 'C4:8 G4:4 | Bb4:6 Ab4:6 | F4:6 G4:6 | D4:8 G4:4 | C5:4 Eb5:4 C5:4 | D5:8 Bb4:4 | G4:4 Bb4:4 Eb5:4 | C5:6 B4:6', arp: 0, bass: 'a', drum: 'a', ost: 0 },
        B: { c: 'Eb | Bb/D | Cm | Gm | Ab | Eb/G | Fm7 | G', v: 'G5:6 F5:2 Eb5:4 | D5:4 F5:4 Bb5:4 | G5:8 Eb5:4 | D5:4 Bb4:8 | C5:4 Eb5:4 Ab5:4 | G5:8 Bb4:4 | Ab4:4 C5:4 F5:4 | D5:4 B4:8', arp: 1, bass: 'b', drum: 'b', ost: 1 },
        C: { c: 'Csus2 | Abmaj7 | Eb/G | Bb | Cm7 | Fm7 | Ab | Gsus4 G', v: '-:4 G4:4 D5:4 | Eb5:8 C5:4 | -:4 Bb4:4 G4:4 | F4:12 | -:4 G4:4 Eb5:4 | C5:8 Ab4:4 | Ab4:4 C5:4 Eb5:4 | C5:6 B4:6', arp: 3, bass: 'q', drum: 'q', ost: 0, rest: true },
        D: { c: 'Cm | Cm | Ab | Bb | Cm | Eb | Fm | G', v: 'C5:2 D5:2 Eb5:4 G5:4 | F5:2 Eb5:2 C5:8 | C5:2 Eb5:2 Ab5:4 Eb5:4 | D5:2 F5:2 Bb5:4 F5:4 | Eb5:2 F5:2 G5:4 C6:4 | Bb5:6 G5:2 Eb5:4 | Ab5:4 F5:4 C5:4 | D5:4 B4:4 G4:4', arp: 2, bass: 'c', drum: 'b', ost: 1, still: true },
        E: { c: 'Cm | Ab | Fm | G', v: '-:12 | -:12 | -:12 | -:4 B4:4 D5:4', arp: 1, bass: 'c', drum: 'e', ost: 0 },
      },
    },
    // 거대 개체: 라 프리지아로 내리누르는 낮은 현과 쇠나팔, 합창. 전장의 조에 맞춰 옮겨 부르고, 분노하면 반음 올라간다
    boss: {
      name: 'skyfall', key: 'D', bpm: 138, steps: 16, beat: 4, scale: 'D Eb F G A Bb C', form: "I A D B C A' D' B' E", low: 50, high: 67,
      who: { pad: 'choir', arp: 'toll', lead: 'brass', soft: 'choirlead', harm: 'brass', ost: 'bow', bass: 'growl' },
      arps: [[[0, 0]], [[0, 0], [8, 2]], [[0, 2], [12, 1]], [[4, 1], [12, 3]]],
      osts: [[[0, 0], [2, 0], [3, 0], [4, 'u'], [6, 0], [8, 0], [10, 0], [11, 0], [12, 2], [14, 'u']], [[0, 0], [1, 0], [2, 0], [4, 2], [5, 0], [6, 0], [8, 'u'], [9, 0], [10, 0], [12, 1], [13, 0], [14, 0]], [[0, 0], [3, 0], [6, 2], [8, 0], [11, 0], [14, 'u']]],
      basses: { a: [[0, 2, 'r'], [3, 2, 'r'], [6, 2, 'r'], [8, 2, 'r'], [11, 2, 'r'], [14, 2, 'n']], b: [[0, 2, 'r'], [2, 2, 'r'], [4, 2, '8'], [6, 2, 'r'], [8, 2, 'r'], [10, 2, 'r'], [12, 2, '5'], [14, 2, 'n']], c: [[0, 3, 'r'], [3, 3, 'r'], [6, 2, 'r'], [8, 6, '8'], [14, 2, 'n']], q: [[0, 14, 'r']] },
      drums: [null, { a: { d: 'X..x..x.X..x..x.', k: 'X.......X.......', s: '....x.......x...' }, b: { d: 'X..x..x.X..x.xx.', k: 'X...X...X...X...', s: '....X.......X...', h: '..x...x...x...x.' }, q: { d: 'X.......x.....o.' }, e: { d: 'X.xx.xx.X.xx.xxx', k: 'X.......X.......' } },
        { a: { d: 'X..x..x.X..x..x.', k: 'X.xxX.xxX.xxX.xx', s: '....X.......X..x', h: 'x.x.x.x.x.x.x.x.' }, b: { d: 'X..x..X.X..x.xX.', k: 'XxXxXxXxXxXxXxXx', s: '....X.......X.xx', h: 'x.x.x.x.x.x.x.x.' }, q: { d: 'X..x..x.X..x..x.', k: 'X.......X.......', h: '....x.......x...' }, e: { d: 'X.xx.xx.X.xx.xxx', k: 'X.X.X.X.X.X.X.X.', s: '....x...x...x.xx' } }],
      parts: {
        I: { c: 'D5 | Dm | Eb | Eb', v: '-:16 | -:8 A4:8 | -:16 | -:8 Bb4:8', arp: 0, bass: 'a', drum: 'e', ost: 2 },
        A: { c: 'Dm | Dm | Eb | Eb | Dm | Bb | Gm | A', v: 'D4:12 A4:4 | C5:6 A4:2 F4:8 | Bb4:12 G4:4 | Bb4:4 Eb5:12 | D5:6 A4:2 F4:8 | D5:6 C5:2 Bb4:4 F4:4 | G4:4 Bb4:4 D5:4 G5:4 | E5:8 C#5:8', arp: 1, bass: 'a', drum: 'a', ost: 0 },
        B: { c: 'Gm | Dm | Bb | F | Gm | Dm | Eb | A', v: 'D5:6 Bb4:2 G4:4 D5:4 | F5:8 D5:4 A4:4 | D5:6 F5:2 Bb5:8 | A5:6 G5:2 F5:4 C5:4 | Bb5:6 A5:2 G5:4 D5:4 | A5:6 G5:2 F5:8 | G5:4 Eb5:4 Bb4:4 Eb5:4 | C#5:4 E5:4 A5:8', arp: 2, bass: 'b', drum: 'b', ost: 1 },
        C: { c: 'D5 | D5 | Eb | D5 | D5 | D5 | F | Eb', v: '-:16 | -:8 A4:8 | Bb4:16 | A4:16 | -:16 | -:8 D5:8 | C5:16 | Bb4:8 G4:8', arp: 3, bass: 'q', drum: 'q', ost: 2, rest: true },
        D: { c: 'Dm | Eb | Dm | C | Dm | Eb | Gm | A', v: 'D5:3 A4:3 D5:2 F5:3 D5:3 A4:2 | Eb5:3 Bb4:3 Eb5:2 G5:8 | F5:3 D5:3 F5:2 A5:3 F5:3 D5:2 | G5:3 E5:3 C5:2 G4:8 | D5:3 F5:3 A5:2 D5:3 F5:3 A5:2 | Bb5:3 G5:3 Eb5:2 Bb4:8 | D5:3 G5:3 Bb5:2 A5:3 G5:3 D5:2 | C#5:3 E5:3 A5:2 G5:4 E5:4', arp: 1, bass: 'c', drum: 'b', ost: 2 },
        E: { c: 'Dm | Dm | Eb | A', v: '-:16 | -:16 | -:8 Bb4:8 | -:8 C#5:4 E5:4', arp: 0, bass: 'b', drum: 'e', ost: 1 },
      },
    },
  };
  // 전장마다 거대 개체의 곡을 그 전장의 조로 옮긴다
  const BOSS_KEY = { field: 0, canyon: 2, city: -3, harbor: -2 }, RAGE = 1, KEYS = { field: 2, canyon: 4, city: 11, harbor: 0, title: 2, boss: 2 };
  // 마디 끝의 북 채움. 뒤에서부터 센 칸에 맞춘다: 숫자는 북의 높이(1 높음 ~ 3 낮음)
  const FILLS = { 16: ['............1122', '..........1.2233', '........1.12.23.', '..........112.33', '........11.22.33'], 12: ['......1.12.3', '.........123', '......112233', '...1..2..3.3'] };

  /* ---------------- 풀어 쓰기: 악보를 마디마다의 음으로 ---------------- */
  const plans = {};
  function plan(id) {
    if (plans[id]) return plans[id];
    const S = SONGS[id], bars = []; let prev = null;
    S.form.split(' ').forEach((mark, no) => {
      const name = mark[0], again = mark.length > 1, P = S.parts[name], c = P.c.split('|').map((t) => t.trim().split(/\s+/)), v = P.v.split('|').map((t) => t.trim().split(/\s+/)), scale = (P.scale || S.scale).split(' ').map(pc);
      if (c.length !== v.length) throw new Error(`${id} ${name}: ${c.length} chords, ${v.length} melody bars`);
      c.forEach((list, i) => {
        const d = S.steps / list.length, chords = list.map((s, k) => { const ch = chord(s); prev = voicing(ch, prev, S.low, S.high); return Object.assign(ch, { s: k * d, d, pad: prev }); });
        let at = 0; const lead = []; for (const q of v[i]) { const [n, len] = q.split(':'), k = Number(len); if (n !== '-') lead.push({ s: at, d: k, n: midi(n) }); at += k; }
        if (at !== S.steps) throw new Error(`${id} ${name} bar ${i + 1}: ${at} steps`);
        bars.push({ name, again, no, i, len: c.length, part: P, chords, lead, scale });
      });
    });
    for (let i = 0; i < bars.length; i++) bars[i].next = bars[(i + 1) % bars.length].chords[0];
    return (plans[id] = bars);
  }
  const at = (list, s) => list.reduce((a, c) => (c.s <= s ? c : a), list[0]); // 그 칸에서 울리는 화음
  const near = (p, low) => low + mod(p - low, 12); // low 이상에서 가장 낮은 그 음
  const harsh = (d) => Math.abs(d) === 1 || (Math.abs(d) > 11 && mod(Math.abs(d), 12) === 1); // 반음이나 단9도
  // 음계에서 n 바로 위(+1)나 아래(-1)의 음
  const step = (n, dir, scale) => { let k = n + dir; while (!scale.includes(mod(k, 12))) k += dir; return k; };

  /* n 번째 마디에서 울릴 음들. stage: 0 잔잔함, 1 전투, 2 격전. 음은 { s 칸, d 길이, p 악기 자리, w 음색, n 음높이, v 세기 }, 북은 { s, p: 'drum', k 종류, v }
     처음부터 끝까지 한 바퀴 돌면 반주 무늬를 바꾸므로 두 바퀴째도 앞과 똑같지 않다 */
  function bar(id, n, stage) {
    const S = SONGS[id], bars = plan(id), pass = Math.floor(n / bars.length), B = bars[n % bars.length], P = B.part, L = S.steps, ev = [], half = Math.floor(B.i / 4), turn = pass + half + (B.again ? 2 : 0), W = S.who;
    const put = (p, w, s, d, k, v) => ev.push({ p, w, s, d, n: k, v }), beatV = (s) => (s === 0 ? 1 : s % S.beat === 0 ? 0.9 : 0.78);
    for (const c of B.chords) for (const k of c.pad) put('pad', W.pad, c.s, c.d, k, 1);
    // 분산화음: 쉬는 대목과 잔잔할 때 가장 또렷하다
    for (const [s, i] of S.arps[(P.arp + turn) % S.arps.length]) { const c = at(B.chords, s), up = ladder(c, id === 'boss' ? 62 : 62, 7); put('arp', W.arp, s, 2, up[i], beatV(s)); }
    // 가락: 잔잔할 때는 부드러운 악기로, 비워 둔 대목(still)에서는 쉰다
    const sing = stage > 0 || !P.still; if (sing) for (const q of B.lead) put('lead', P.low ? W.harm : stage ? W.lead : W.soft, q.s, q.d, q.n, beatV(q.s));
    // 받쳐 주는 가락: 격전에서 화음 안의 음으로 아래를 따라간다
    if (stage > 1 && !P.low) for (const q of B.lead) if (q.d >= 3) { const c = at(B.chords, q.s); for (let k = q.n - 3; k >= q.n - 9; k--) if (c.core.includes(mod(k, 12)) && !c.pad.some((n2) => harsh(n2 - k))) { put('harm', W.harm, q.s, q.d, k, 0.8); break; } }
    // 베이스. 잔잔할 때는 길게 한 음
    const low = (c) => near(c.bass, 33), rows = stage ? S.basses[P.rest && stage < 2 ? 'q' : P.bass] : null, wide = B.chords.length > 1;
    if (!rows) for (const c of B.chords) put('bass', W.bass, c.s, c.d, low(c), 0.8);
    else for (const [s, d, kind] of rows) {
      const c = at(B.chords, s), r = low(c), end = Math.min(d, c.s + c.d - s); let k = r;
      if (wide && s === c.s) k = r; else if (kind === '8') k = r + 12; else if (kind === '5') k = [7, 8, 9, 5].map((q) => r + q).find((q) => c.core.includes(mod(q, 12))) || r;
      else if (kind === 'n') { const to = near(B.next.bass, 33); k = to === r ? step(r, 1, B.scale.concat(c.pcs)) : step(to, to > r ? -1 : 1, B.scale); if (k > 50) k -= 12; if (wide && s < c.s + 2) k = r; }
      put('bass', W.bass, s, end, k, s === 0 ? 1 : kind === 'n' ? 0.75 : 0.88);
      if (wide && s < c.s && s + d > c.s) put('bass', W.bass, c.s, 2, low(c), 0.88);
    }
    if (rows && wide) for (const c of B.chords) if (!ev.some((e) => e.p === 'bass' && e.s === c.s)) put('bass', W.bass, c.s, 2, low(c), 0.88);
    // 몰아치는 낮은 현
    if (stage > 1 || (id === 'boss' && stage > 0)) for (const [s, i] of S.osts[(P.ost + (stage > 1 ? turn : 0)) % S.osts.length]) { const c = at(B.chords, s), up = ladder(c, 50, 5); put('ost', W.ost, s, 1, i === 'u' ? step(up[0], 1, B.scale) : up[i], s % S.beat === 0 ? 1 : 0.7); }
    // 북
    const set = S.drums[stage]; if (set) {
      const quiet = P.rest, kind = quiet && (stage < 2 || half === 0) ? 'q' : P.drum, rows2 = set[kind] || set.a, last = B.i === B.len - 1, fill = last || (B.i === 3 && stage > 1 && !quiet) ? FILLS[L][(B.no * 2 + turn + (last ? 0 : 1)) % FILLS[L].length] : '', from = fill ? fill.search(/\d/) : L;
      for (const k in rows2) for (let s = 0; s < L; s++) { const x = rows2[k][s]; if (x === '.' || (s >= from && k !== 'k' && k !== 'h' && k !== 'q')) continue; ev.push({ p: 'drum', k, s, v: x === 'X' ? 1 : x === 'x' ? 0.68 : 0.36 }); }
      for (let s = from; s < L; s++) if (fill[s] > '0') ev.push({ p: 'drum', k: 't' + fill[s], s, v: (stage > 1 ? 0.8 : 0.55) + 0.2 * (s - from) / (L - from) });
      if (B.i === 0 && (pass || B.no)) ev.push({ p: 'drum', k: 'c', s: 0, v: quiet ? 0.45 : stage > 1 ? 1 : 0.7 });
    }
    ev.sort((a, b) => a.s - b.s); return { ev, chords: B.chords, scale: B.scale, part: B.name, quiet: !!P.rest, index: n % bars.length, first: B.i === 0 };
  }

  /* ---------------- 짧은 반응 ----------------
     지금 울리는 화음 c 와 다음 마디의 화음 to 안의 음만 써서 어느 대목에 끼어들어도 부딪히지 않는다. at: 끼어드는 자리(last 마디의 마지막 박, half 앞 절반의 박, bar 마디 첫 박) */
  const CUES = {
    // 웨이브 시작: 두 번 짧게 부르고 마디 첫 박에서 길게
    wave: (S, c, to) => { const u = ladder(c, 55, 6), z = ladder(to, 55, 6), q = S.beat; return [[0, 1, u[1]], [q === 3 ? 1 : 2, 1, u[1]], [q, q * 2, z[2]]].flatMap(([s, d, n]) => [{ p: 'cue', w: 'call', s, d, n, v: 1 }, { p: 'cue', w: 'call', s, d, n: n - 12, v: 0.7 }]).concat([{ p: 'drum', k: 'boom', s: q, v: 0.7 }]); },
    // 웨이브 끝: 화음을 타고 올라가는 종소리
    clear: (S, c) => ladder(c, 67, 5).map((n, i) => ({ p: 'cue', w: 'chime', s: i * (S.beat === 3 ? 1 : 2), d: 4, n, v: 0.75 + i * 0.06 })).concat([{ p: 'drum', k: 'c', s: 0, v: 0.35 }]),
    // 분노·등장: 쇠나팔이 낮게 짓누른다
    rage: (S, c) => { const u = ladder(c, 38, 6); return [u[0], u[1], u[2], u[3]].map((n) => ({ p: 'cue', w: 'brass', s: 0, d: S.beat * 3, n, v: 1 })).concat([{ p: 'drum', k: 'boom', s: 0, v: 1 }, { p: 'drum', k: 'c', s: 0, v: 1 }]); },
    // 방어탑을 무너뜨렸을 때: 넓게 펼친 화음
    push: (S, c) => { const u = ladder(c, 55, 7); return [0, 1, 2, 4].map((i, k) => ({ p: 'cue', w: 'call', s: k * (S.beat === 3 ? 1 : 2), d: S.beat * 3, n: u[i], v: 0.9 })).concat([{ p: 'drum', k: 'boom', s: 0, v: 0.9 }, { p: 'drum', k: 'c', s: 0, v: 0.8 }]); },
  };
  const CUE_AT = { wave: 'last', clear: 'half', rage: 'bar', push: 'bar' }, cue = (name, id, ch, to) => CUES[name](SONGS[id], ch, to || ch);

  /* 승패의 마무리: 주제를 이기면 장조로 끝까지 올려 부르고, 지면 아래로 접어 빈 5도에 내려앉는다. 라를 으뜸음으로 적고 그때의 조로 옮긴다 */
  const ENDS = {
    win: { bpm: 104, steps: 16, beat: 4, scale: 'D E F# G A B C#', w: ['call', 'strings', 'harp', 'round'], c: 'D G | A | D', v: 'D5:3 A5:3 C#6:2 B5:3 G5:3 B5:2 | C#6:4 E6:4 A5:4 C#6:4 | D6:16', drums: ['X.....x.X..x..x.', 'X...x...xxxxxxxx', 'X...............'] },
    lose: { bpm: 80, steps: 16, beat: 4, scale: 'D E F G A Bb C', w: ['cello', 'strings', 'harp', 'round'], c: 'Dm Bb | Gm A | D5', v: 'D5:6 A4:2 Bb4:6 A4:2 | G4:6 D4:2 E4:4 C#4:4 | D4:16', drums: ['X...............', 'x.......x.......', 'X...............'] },
  };
  function ending(kind) {
    const E = ENDS[kind], out = []; let prev = null; const v = E.v.split('|').map((t) => t.trim().split(/\s+/)), win = kind === 'win';
    E.c.split('|').forEach((t, i) => {
      const list = t.trim().split(/\s+/), d = E.steps / list.length, o = i * E.steps, chords = list.map((s, k) => { const c = chord(s); prev = voicing(c, prev, 53, 71); return Object.assign(c, { s: k * d, d, pad: prev }); });
      for (const c of chords) { for (const n of c.pad) out.push({ p: 'pad', w: E.w[1], s: o + c.s, d: i === 2 ? 14 : c.d, n, v: 1.1, r: i === 2 ? 3.2 : 0 }); out.push({ p: 'bass', w: E.w[3], s: o + c.s, d: i === 2 ? 12 : c.d, n: near(c.bass, 33), v: 1, r: i === 2 ? 2.4 : 0 }); }
      let s = 0; for (const q of v[i]) { const [n, k] = q.split(':'); const e = { p: 'lead', w: E.w[0], s: o + s, d: Number(k), n: midi(n), v: 1, r: i === 2 ? 1.6 : 0 }; out.push(e); if (win) out.push(Object.assign({}, e, { p: 'harm', n: ladder(at(chords, s), e.n - 9, 3).filter((q2) => q2 < e.n - 2).pop() || e.n - 12, v: 0.7 })); s += Number(k); }
      if (win || i === 2) ladder(chords[chords.length - 1], win ? 62 : 50, 7).forEach((n, k) => { if (win ? i === 2 : k < 4) out.push({ p: 'arp', w: E.w[2], s: o + (win ? k * 1 : k * 3), d: 3, n, v: 0.8 }); });
      [...E.drums[i]].forEach((x, k) => { if (x !== '.') out.push({ p: 'drum', k: win && i === 1 && k > 7 ? 't2' : 'd', s: o + k, v: x === 'X' ? 1 : win && i === 1 && k > 7 ? 0.35 + (k - 8) * 0.06 : 0.6 }); }); if (i === 2) out.push({ p: 'drum', k: 'boom', s: o, v: win ? 0.9 : 0.8 }, { p: 'drum', k: 'c', s: o, v: win ? 1 : 0.3 });
    });
    return { ev: out.sort((a, b) => a.s - b.s), bpm: E.bpm, beat: E.beat, steps: E.steps, bars: 3, scale: E.scale.split(' ').map(pc), sec: (3 * E.steps + 8) * 60 / E.bpm / E.beat, chords: E.c.split('|').map((t) => t.trim().split(/\s+/).map(chord)) };
  }

  for (const id in SONGS) plan(id); // 악보는 여는 동안 다 풀어 두어 싸우는 중에 멈칫하지 않는다
  const stepSec = (id) => 60 / SONGS[id].bpm / SONGS[id].beat, barSec = (id) => stepSec(id) * SONGS[id].steps, length = (id) => plan(id).length * barSec(id);
  return { SONGS, BOSS_KEY, RAGE, KEYS, plan, bar, cue, CUES, CUE_AT, ending, chord, ladder, midi, pc, mod, stepSec, barSec, length };
});
