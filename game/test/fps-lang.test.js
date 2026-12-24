// 1인칭의 영어: 한국어 글이 열쇠다. 빠진 영어, 어긋난 자리표시, ko 로 감싸지 않은 한글을 여기서 잡는다
const test = require('node:test'), assert = require('node:assert'), LANE = { ...require('../js/lane-en.js') } /* fps-lang.js 가 1인칭의 말을 얹기 전의 것 */, EN = require('../js/fps-en.js'), LANG = require('../js/fps-lang.js'), { all, scan, page, HAN } = require('../tools/fps-lang.js');
const found = all(), english = (fn) => { LANG.lang = 'en'; try { return fn(); } finally { LANG.lang = 'ko'; } }, none = (list, how) => assert.ok(!list.length, `${how}\n  ${list.join('\n  ')}\n`);

test('모든 글에 영어가 있고, 쓰지 않는 영어는 없다', () => {
  assert.ok(found.where.size > 500, `${found.where.size}개`);
  none([...found.where].filter(([k]) => EN[k] === undefined).map(([k, at]) => `'${k}': '…',   (${at})`), '영어가 없는 글이 있습니다. js/fps-en.js 의 EN 에 아래 줄을 영어를 채워 더하세요:');
  none(Object.keys(EN).filter((k) => !found.where.has(k)).map((k) => `'${k}'`), '이제 쓰지 않는 영어가 있습니다. js/fps-en.js 에서 아래 줄을 지우거나, 한국어를 고쳤다면 열쇠를 새 글로 바꾸세요:');
});
test('화면에 나오는 한글은 모두 ko 로 감싸거나 문서에 있다', () => {
  none(found.naked, "감싸지 않은 한글이 있습니다. 코드에서 ko('…') 나 ko`…` 로 감싸고 js/fps-en.js 에 영어를 더하세요 (개발자만 보는 오류와 거리의 간판은 tools/fps-lang.js 의 kept 가 거른다):");
  none(found.page.css, 'fps.html 의 스타일에 한글이 있습니다. 글은 문서나 코드로 옮기세요:');
});
test('불러오기 화면은 다른 파일 없이도 영어를 가졌고, 그 말은 fps-en.js 와 같다', () => {
  const { own, said, fixed } = found.page, load = page(/<section class="screen" id="load"[\s\S]*?<\/section>/.exec(require('fs').readFileSync(require('path').join(__dirname, '../fps.html'), 'utf8'))[0].replace(/^/, '<body>')).fixed;
  assert.ok(load.length >= 5 && fixed.length > 60); none(load.concat(said).filter((k) => own[k] === undefined), 'fps.html 의 불러오기 화면 스크립트 안 EN 에 영어를 더하세요:');
  for (const [k, v] of Object.entries(own)) { assert.ok(!HAN.test(v)); assert.equal(v, EN[k] === undefined ? v : EN[k], k); }
});
test('영어에 한글이 남지 않고, 끼워 넣는 값과 태그와 빈칸이 그대로다', () => {
  const holes = (s) => (s.match(/\{\d+\}/g) || []).sort().join(), tags = (s) => (s.match(/<[^>]+>/g) || []).sort().join();
  for (const [k, v] of Object.entries(EN)) {
    assert.ok(v && !HAN.test(v), `한글이 남았다: ${k}`); assert.equal(holes(v), holes(k), `{0} 같은 자리의 수가 다르다: ${k}`); assert.equal(tags(v), tags(k), k);
    assert.equal(/^\s/.test(v), /^\s/.test(k), `앞 빈칸: ${k}`); assert.equal(/\s$/.test(v), /\s$/.test(k), `뒤 빈칸: ${k}`); assert.doesNotMatch(v, / -\d/, `빼기 부호는 − 로: ${v}`);
    // 수를 보고 고르는 말은 앞에 수가 들어올 자리가 있어야 한다
    for (const m of v.matchAll(/\{[^{}|]*\|[^{}|]*\}/g)) assert.match(v.slice(0, m.index), /\{\d\}|\d/, v);
  }
});
test('전략 게임과 겹치는 말은 같은 영어를 쓴다', () => {
  const apart = ['재생']; // 뜻이 다른 말: 1인칭은 되살아나는 정예 적, 전략 게임은 다시 보기의 재생
  none(Object.keys(EN).filter((k) => LANE[k] !== undefined && LANE[k] !== EN[k] && !apart.includes(k)).map((k) => `'${k}': 1인칭 "${EN[k]}", 전략 "${LANE[k]}"`), '두 게임의 영어가 다릅니다. js/fps-en.js 를 js/lane-en.js 에 맞추세요:');
});
test('용어표의 말이 늘 같은 영어로 나온다', () => {
  const words = [['코어', /\bcore\b/i], ['방어탑', /\btowers?\b/i], ['포탑(?! 짓기)', /\bturrets?\b/i], ['둥지', /\bnest\b/i], ['웨이브', /\bwaves?\b/i], ['거대 개체', /\bgiants?\b/i], ['광석', /\bore\b/i], ['파편', /\bshards?\b/i], ['정비소', /\bworkshop\b/i], ['연구소', /\blab\b/i], ['임무', /\bmissions?\b/i], ['업적', /\bachievements?\b/i], ['오늘의 작전', /\bdaily (operation|win)\b/i], ['무한 모드', /\bendless\b/i],
    ['정예 적', /\belites?\b/i], ['포대', /\bfield guns?\b/i], ['변압기', /\btransformers?\b/i], ['용암', /\bmagma\b/i], ['과부하', /\boverdrive\b/i], ['궤도 폭격', /\borbital strike\b/i], ['연속 처치', /streak|overdrive/i], ['등불(?! ?나방)', /\blanterns?\b/i], ['장막(?!충)', /\bveils?\b/i],
    ['톱니벌레', /\bSawbug\b/], ['산성벌레', /\bAcid Crawler\b/], ['폭탄벌레', /\bBlastbug\b/], ['빛해파리', /\bGlowjelly\b/], ['돌격충', /\bRush Beetle\b/], ['철갑충', /\bIronshell\b/], ['장막충', /\bVeilbug\b/], ['철문게', /\bGate Crabs?\b/], ['땅거미', /\b(Burrow Spider|spider)\b/], ['공허의 모체', /\bHollow Mother\b/], ['거상', /\bgolem\b/i], ['등불 나방', /\bLantern Moth\b/]];
  const short = new Set(['기록 · 업적']); // 좁은 단추라 줄여 부른다
  none(words.flatMap(([w, re]) => Object.keys(EN).filter((k) => new RegExp(w).test(k) && !re.test(EN[k]) && !short.has(k)).map((k) => `${w}: '${k}' → "${EN[k]}"`)), 'js/fps-en.js 맨 위 용어표와 다른 말이 있습니다. 용어표에 맞추세요:');
});
test('수에 따라 하나와 여럿을 가려 쓰고, 날짜는 달을 글자로 쓴다', () => {
  const { ko } = LANG, shards = (n) => ko`파편 ${n}`;
  assert.equal(shards(3), '파편 3'); assert.equal(LANG.date(2026, 12, 25), '2026년 12월 25일');
  english(() => {
    assert.equal(shards(1), '1 shard'); assert.equal(shards(0), '0 shards'); assert.equal(shards('1,000'), '1,000 shards'); assert.equal(shards(21), '21 shards'); assert.equal(ko`남은 적 ${1}`, '1 enemy left'); assert.equal(ko`남은 적 ${12}`, '12 enemies left');
    assert.equal(ko`이미 달성한 업적 ${1}개의 보상으로 파편 ${40}개를 받았습니다`, 'You received 40 shards for 1 achievement you had already earned'); assert.equal(LANG.date(2026, 12, 25), 'Dec 25, 2026'); assert.equal(LANG.word('숫자패드 4'), 'Num 4'); assert.equal(LANG.other(() => ko('출격')), '출격'); assert.equal(LANG.lang, 'en');
  });
});
test('도구가 주석과 정규식의 한글은 빼고, 겹친 글까지 찾는다', () => {
  const src = "/* 주석 '가' */ const a = ko('나'), b = x.replace(/'/g, '') + ko`다 ${n ? ko('라') : `마${1}`} 바`; // 끝 '사'\nconsole.warn('아')";
  assert.deepEqual(scan(src).filter((t) => HAN.test(t.key)).map((t) => [t.key, t.said]), [['나', true], ['라', true], ['마{0}', false], ['다 {0} 바', true], ['아', false]]);
});

/* ---- 영어로 연 규칙과 자료: 새 프로세스에서 언어를 먼저 정하고 읽는다 ---- */
const run = (lang, code) => JSON.parse(require('child_process').execFileSync(process.execPath, ['-e', `const LANG = require('./js/fps-lang.js'); LANG.lang = '${lang}'; const F = require('./js/fps-sim.js'), M = require('./js/fps-meta.js'), U = require('./js/fps-ui.js'), out = (v) => process.stdout.write(JSON.stringify(v)); ${code}`], { cwd: require('path').join(__dirname, '..'), encoding: 'utf8' }));
test('영어로 열면 자료와 전투 알림에 한글이 하나도 없다', () => {
  const left = run('en', `const bad = [], look = (o, at, done) => { if (typeof o === 'string') { if (/[가-힣]/.test(o)) bad.push(at + ' ' + o); } else if (o && typeof o === 'object' && !done.has(o)) { done.add(o); for (const k in o) look(o[k], at + '.' + k, done); } }, done = new Set(); look(F, 'F', done); look(M, 'M', done);
    look(U.actions(F), 'actions', done); for (const u of M.UPGRADES) for (let n = 1; n <= u.max; n++) look(u.at(n), u.id, done); for (const d of F.DEPOT) look(d.say(2), d.id, done);
    for (const map of Object.keys(F.MAPS)) { const g = F.createGame({ map, seed: 7, difficulty: 'easy' }); for (let i = 0; i < 60 * 60 * 6 && !g.over; i++) { F.step(g, 1 / 60, F.bot(g, 0.7)); for (const e of g.ev) { look(e.text, 'ev', done); look(e.name, 'ev', done); } g.ev.length = 0; } look(M.reward(F, M.load(null), g).lines, 'reward', done); } out(bad);`);
  assert.deepEqual(left, []);
});
test('저장하는 값은 언어와 상관없는 id 뿐이라, 한쪽 언어로 남긴 기록을 다른 쪽에서 그대로 읽는다', () => {
  const save = `const g = F.createGame({ map: 'city', seed: 3, difficulty: 'hard' }); for (let i = 0; i < 60 * 200; i++) { F.step(g, 1 / 60, F.bot(g, 0.7)); g.ev.length = 0; } g.over = { win: true, time: g.t }; const s = M.load(null); s.shards = 900; M.buy(s, 'vital'); M.buy(s, 'pad'); M.reward(F, s, g); const rec = F.record(null, g); M.claim(F, s, rec.total.got); `;
  const kept = ['ko', 'en'].map((lang) => run(lang, save + 'out({ meta: s, total: rec.total });')); assert.deepEqual(kept[0], kept[1]); assert.ok(!HAN.test(JSON.stringify(kept[0]))); assert.ok(kept[0].total.got.includes('hero'));
  for (const [from, to] of [[0, 'en'], [1, 'ko']]) { const r = run(to, `const s = M.load(${JSON.stringify(JSON.stringify(kept[from].meta))}), t = F.totals(${JSON.stringify(kept[from].total)}), g = M.start(F, s, { seed: 1 }); out({ s, got: t.got, hp: g.p.max, name: F.ACHIEVEMENTS.find((a) => a.id === t.got[0]).name });`); assert.deepEqual(r.s, kept[from].meta); assert.deepEqual(r.got, kept[from].total.got); assert.equal(r.hp, 108); assert.equal(HAN.test(r.name), to === 'ko'); }
});
