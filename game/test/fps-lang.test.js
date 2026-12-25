// 1인칭의 영어와 일본어: 한국어 글이 열쇠다. 빠진 글, 어긋난 자리표시, ko 로 감싸지 않은 한글을 여기서 잡는다
const test = require('node:test'), assert = require('node:assert'), LANE = { ...require('../js/lane-en.js') } /* fps-lang.js 가 1인칭의 말을 얹기 전의 것 */, EN = require('../js/fps-en.js'), JA = require('../js/fps-ja.js'), LANG = require('../js/fps-lang.js'), { all, scan, page, check, BOOKS, HAN } = require('../tools/fps-lang.js');
const found = all(), english = (fn) => { LANG.lang = 'en'; try { return fn(); } finally { LANG.lang = 'ko'; } }, none = (list, how) => assert.ok(!list.length, `${how}\n  ${list.join('\n  ')}\n`);

test('모든 글에 영어와 일본어가 있고, 쓰지 않는 글은 없다', () => {
  assert.ok(found.where.size > 500, `${found.where.size}개`);
  for (const [v, name] of Object.entries(BOOKS)) {
    const { no, old } = check(v, found.where); none(no.map((k) => `'${k}': '…',   (${found.where.get(k)})`), `${name}가 없는 글이 있습니다. js/fps-${v}.js 에 아래 줄을 ${name}를 채워 더하세요:`);
    none(old.map((k) => `'${k}'`), `이제 쓰지 않는 ${name}가 있습니다. js/fps-${v}.js 에서 아래 줄을 지우거나, 한국어를 고쳤다면 열쇠를 새 글로 바꾸세요:`);
  }
});
test('화면에 나오는 한글은 모두 ko 로 감싸거나 문서에 있다', () => {
  none(found.naked, "감싸지 않은 한글이 있습니다. 코드에서 ko('…') 나 ko`…` 로 감싸고 js/fps-en.js 와 js/fps-ja.js 에 글을 더하세요 (개발자만 보는 오류와 거리의 간판은 tools/fps-lang.js 의 kept 가 거른다):");
  none(found.page.css, 'fps.html 의 스타일에 한글이 있습니다. 글은 문서나 코드로 옮기세요:');
});
test('불러오기 화면은 다른 파일 없이도 영어와 일본어를 가졌고, 그 말은 fps-en.js, fps-ja.js 와 같다', () => {
  const { own, said, fixed } = found.page, load = page(/<section class="screen" id="load"[\s\S]*?<\/section>/.exec(require('fs').readFileSync(require('path').join(__dirname, '../fps.html'), 'utf8'))[0].replace(/^/, '<body>')).fixed;
  assert.ok(load.length >= 5 && fixed.length > 60);
  for (const [v, book] of [['en', EN], ['ja', JA]]) { none(load.concat(said).filter((k) => own[v][k] === undefined), `fps.html 의 불러오기 화면 스크립트 안 ${v.toUpperCase()} 에 글을 더하세요:`); for (const [k, t] of Object.entries(own[v])) { assert.ok(!HAN.test(t)); assert.equal(t, book[k] === undefined ? t : book[k], k); } }
});
test('영어와 일본어에 한글이 남지 않고, 끼워 넣는 값과 태그와 빈칸이 그대로다', () => {
  const holes = (s) => (s.match(/\{\d+\}/g) || []).sort().join(), tags = (s) => (s.match(/<[^>]+>/g) || []).sort().join();
  for (const [k, v] of [...Object.entries(EN), ...Object.entries(JA)]) {
    assert.ok(v && !HAN.test(v), `한글이 남았다: ${k}`); assert.equal(holes(v), holes(k), `{0} 같은 자리의 수가 다르다: ${k}`); assert.equal(tags(v), tags(k), k);
    assert.equal(/^\s/.test(v), /^\s/.test(k), `앞 빈칸: ${k}`); assert.equal(/\s$/.test(v), /\s$/.test(k), `뒤 빈칸: ${k}`); assert.doesNotMatch(v, / -\d/, `빼기 부호는 − 로: ${v}`);
    // 수를 보고 고르는 말은 앞에 수가 들어올 자리가 있어야 한다
    for (const m of v.matchAll(/\{[^{}|]*\|[^{}|]*\}/g)) assert.match(v.slice(0, m.index), /\{\d\}|\d/, v);
  }
});
test('일본어에 한국어의 조사와 영어의 {하나|여럿} 이 남지 않고, 문장 부호가 일본어의 것이다', () => {
  const bad = (re, how) => none(Object.entries(JA).filter(([, v]) => re.test(v)).map(([k, v]) => `'${k}' → "${v}"`), how);
  bad(/\{[^{}]*\|/, '{하나|여럿} 은 영어에만 씁니다:'); bad(/[ㄱ-ㅎㅏ-ㅣ]|\(가\)|\(으\)/, '한국어가 남았습니다:'); bad(/[ぁ-んァ-ヶ一-龠][,.:;?!(]|[,.;?!)][ぁ-んァ-ヶ一-龠]/, '쉼표, 마침표, 쌍점, 물음표, 괄호는 전각으로 적으세요:'); bad(/ (?=[、。])|(?<=[、。]) /, '구두점 앞뒤에 빈칸이 있습니다:');
  // 옮기지 않고 영어를 남긴 글: 키와 상표, 단위 말고는 일본어가 한 글자는 있어야 한다
  bad(/^(?!.*[ぁ-んァ-ヶ一-龠])(?!\{0\}[ （])(?!Lv\.)/, '일본어가 없는 글이 있습니다:');
});
test('일본어 용어표의 말이 늘 같은 일본어로 나온다', () => {
  const words = [['코어', 'コア'], ['방어탑', 'タワー'], ['포탑', 'タレット'], ['둥지', '巣'], ['웨이브', 'ウェーブ|エンドレス'], ['거대 개체', '巨大個体'], ['광석', '鉱石'], ['성운 파편|파편 \\{', 'かけら'], ['정비소', '整備所'], ['연구소', '研究所'], ['임무', '任務'], ['업적', '実績'], ['오늘의 작전', '今日の作戦'], ['자유 출격', '自由出撃'], ['무한 모드', 'エンドレス'], ['깊은 밤', '真夜中'], ['정예 적', '精鋭'],
    ['포대', '砲台'], ['변압기', '変圧器'], ['용암', '溶岩'], ['과부하', 'オーバードライブ'], ['궤도 폭격', '軌道爆撃'], ['연속 처치', '連続撃破|オーバードライブ'], ['등불', '灯火'], ['장막', 'ベール'], ['보호막', 'シールド'], ['역장', 'バリア'], ['등탑', '照明塔'], ['등대', '灯台'], ['탐조등', 'サーチライト'], ['부표', 'ブイ'], ['화톳불', 'かがり火'], ['불씨', '種火|火の粉'], ['중력닻', 'アンカー'], ['산탄총', '散弾銃'], ['소총', 'ライフル'], ['레일건', 'レールガン'], ['발사기', 'ランチャー'], ['전격포', '電撃砲'], ['수류탄', '手榴弾'],
    ['톱니벌레', 'ノコギリ虫'], ['산성벌레', '酸吐き虫'], ['폭탄벌레', '爆弾虫'], ['빛해파리', '光クラゲ'], ['돌격충', '突撃虫'], ['철갑충', '鉄甲虫'], ['장막충', 'ベール虫'], ['철문게', '鉄門ガニ'], ['땅거미', '穴グモ'], ['얼음고둥', '氷巻貝'], ['모체', '母体'], ['거상', '巨像'], ['등불 나방', '灯火の蛾'], ['나방', '蛾'], ['가오리', 'エイ'], ['첫불대', '初灯隊'], ['나래', 'ナラエ']];
  none(words.flatMap(([w, re]) => Object.keys(JA).filter((k) => new RegExp(w).test(k) && !new RegExp(re).test(JA[k])).map((k) => `${w}: '${k}' → "${JA[k]}"`)), 'js/fps-ja.js 맨 위 용어표와 다른 말이 있습니다. 용어표에 맞추세요:');
  const F = require('../js/fps-sim.js'), names = [...Object.values(F.MAPS).map((m) => m.name), ...F.WEAPONS.map((w) => w.name), ...F.EVOS.map((e) => e.name), ...F.ACHIEVEMENTS.map((a) => a.name)].map((k) => JA[k]); assert.equal(new Set(names).size, names.length, '서로 다른 것의 이름이 겹친다');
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
    assert.equal(ko`이미 달성한 업적 ${1}개의 보상으로 파편 ${40}개를 받았습니다`, 'Received 40 shards for 1 past achievement'); assert.equal(LANG.date(2026, 12, 25), 'Dec 25, 2026'); assert.equal(LANG.word('숫자패드 4'), 'Num 4'); assert.equal(LANG.lang, 'en');
  });
  assert.equal(LANG.tail('돌격 소총'), '소총');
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
test('일본어로 열면 날짜와 좁은 칸의 무기 이름이 일본어답고, 자료와 전투 알림에 한글이 없다', () => {
  const r = run('ja', `const bad = [], look = (o, at, done) => { if (typeof o === 'string') { if (/[가-힣]/.test(o) || /\\{\\d\\}/.test(o)) bad.push(at + ' ' + o); } else if (o && typeof o === 'object' && !done.has(o)) { done.add(o); for (const k in o) look(o[k], at + '.' + k, done); } }, done = new Set(); look(F, 'F', done); look(M, 'M', done); look(U.actions(F), 'actions', done); for (const u of M.UPGRADES) for (let n = 1; n <= u.max; n++) look(u.at(n), u.id, done); for (const d of F.DEPOT) look(d.say(2), d.id, done);
    const g = F.createGame({ map: 'harbor', seed: 7, difficulty: 'easy' }); for (let i = 0; i < 60 * 60 * 4 && !g.over; i++) { F.step(g, 1 / 60, F.bot(g, 0.7)); for (const e of g.ev) { look(e.text, 'ev', done); look(e.name, 'ev', done); } g.ev.length = 0; }
    out({ bad, day: LANG.date(2026, 12, 25), num: LANG.word('숫자패드 4'), arms: F.WEAPONS.map((w) => LANG.tail(w.name)), evos: F.EVOS.map((e) => e.tag), font: LANG.font, locale: LANG.locale });`);
  assert.deepEqual(r.bad, []); assert.equal(r.day, '2026年12月25日'); assert.equal(r.num, 'Num 4'); assert.deepEqual([...r.arms].sort(), ['ライフル', '散弾銃', 'レールガン', 'ランチャー', '電撃砲', 'アンカー'].sort()); for (const t of r.evos) assert.ok(t.length <= 4, t); assert.match(r.font, /Hiragino.*Noto Sans JP/); assert.equal(r.locale, 'ja-JP');
});
test('쓰는 언어를 고르는 규칙: 고른 값이 먼저고, 자동은 브라우저를 따른다. 일본어를 맨 앞에 둔 사람만 일본어로 열린다', () => {
  const html = require('fs').readFileSync(require('path').join(__dirname, '../fps.html'), 'utf8'), src = /window\.NF_TONGUE = function[\s\S]*?\n\};/.exec(html)[0], tongue = (v, ...languages) => { const window = {}; new Function('window', 'navigator', src)(window, { languages }); return window.NF_TONGUE(v); };
  for (const v of ['ko', 'en', 'ja']) assert.equal(tongue(v, 'fr'), v);
  for (const [want, ...list] of [['ko', 'ko-KR', 'en'], ['ko', 'en-US', 'ko'], ['en', 'en-US'], ['en', 'fr-FR'], ['en', 'en-US', 'ja'], ['ja', 'ja-JP', 'ja', 'en-US'], ['ja', 'ja'], ['ja', 'fr', 'ja', 'en'], ['ja', 'ja', 'ko'], ['ko', 'ko', 'ja']]) for (const v of [null, 'auto', undefined, 'fr']) assert.equal(tongue(v, ...list), want, `${v} ${list}`);
  // 글은 쓰는 언어의 것만 싣지만, 일꾼과 묶음은 둘 다 챙긴다
  for (const v of ['en', 'ja']) { assert.ok(html.includes(`if (v === '${v}') document.write('<script src="js/fps-${v}.js"><\\/script>')`)); assert.ok(require('../tools/fps-pack.js').files().has(`js/fps-${v}.js`)); } assert.ok([...html.matchAll(/(?:src|href)="((?:js|icons)\/[^"?#]+|fps\.webmanifest)"/g)].some((m) => m[1] === 'js/fps-ja.js'));
});
test('저장하는 값은 언어와 상관없는 id 뿐이라, 한 언어로 남긴 기록을 다른 언어에서 그대로 읽는다', () => {
  const save = `const g = F.createGame({ map: 'city', seed: 3, difficulty: 'hard' }); for (let i = 0; i < 60 * 200; i++) { F.step(g, 1 / 60, F.bot(g, 0.7)); g.ev.length = 0; } g.over = { win: true, time: g.t }; const s = M.load(null); s.shards = 900; M.buy(s, 'vital'); M.buy(s, 'pad'); M.reward(F, s, g); const rec = F.record(null, g); M.claim(F, s, rec.total.got); `;
  const kept = ['ko', 'en', 'ja'].map((lang) => run(lang, save + 'out({ meta: s, total: rec.total });')); assert.deepEqual(kept[0], kept[1]); assert.deepEqual(kept[0], kept[2]); assert.ok(!HAN.test(JSON.stringify(kept[0]))); assert.ok(kept[0].total.got.includes('hero'));
  for (const [from, to] of [[0, 'en'], [1, 'ko'], [0, 'ja'], [2, 'ko']]) { const r = run(to, `const s = M.load(${JSON.stringify(JSON.stringify(kept[from].meta))}), t = F.totals(${JSON.stringify(kept[from].total)}), g = M.start(F, s, { seed: 1 }); out({ s, got: t.got, hp: g.p.max, name: F.ACHIEVEMENTS.find((a) => a.id === t.got[0]).name });`); assert.deepEqual(r.s, kept[from].meta); assert.deepEqual(r.got, kept[from].total.got); assert.equal(r.hp, 108); assert.equal(HAN.test(r.name), to === 'ko'); }
});
