// 문서: 인터넷 없이 열리고, 못 열릴 때 이유를 알려 준다
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..'), html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8'), HAN = /[가-힣]/;

test('바깥 주소에서 받아 오는 것이 없다', () => {
  const urls = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]).concat([...html.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1]));
  assert.ok(urls.length > 20); assert.deepEqual(urls.filter((u) => /^(https?:)?\/\//.test(u)), []);
  for (const u of urls.filter((u) => /\.js$/.test(u))) assert.ok(fs.existsSync(path.join(dir, u)), u);
});

// 여는 화면의 코드를 떼어 가짜 문서에서 돌린다
function boot(lang) {
  const src = html.match(/<script>\s*(\/\* 여는 화면[\s\S]*?)<\/script>/)[1], els = {}, on = {}, after = [];
  const el = (id) => els[id] || (els[id] = { id, style: {}, hidden: false, textContent: '', focus() { els.focused = id; } });
  const doc = { getElementById: el, documentElement: {}, addEventListener: (k, f) => { on['doc-' + k] = f; } }, win = { addEventListener: (k, f) => { on[k] = f; } };
  vm.runInNewContext(src, { window: win, document: doc, navigator: { language: lang, languages: [lang] }, localStorage: { getItem: () => null }, setTimeout: (f) => after.push(f), location: { reload() { els.again = true; } }, JSON, Math });
  return { L: win.NF_LOAD, els, el, on, run: () => { while (after.length) after.shift()(); } };
}
test('파일을 하나라도 못 받으면 무엇인지 알려 주고 다시 시도하게 한다', () => {
  for (const [lang, word] of [['ko-KR', '받지 못한 파일'], ['en-US', 'Could not load']]) {
    const b = boot(lang); b.on['doc-load']({ target: { tagName: 'SCRIPT' } }); assert.match(b.el('loadBar').style.width, /%$/);
    b.on.error({ target: { tagName: 'SCRIPT', getAttribute: () => 'js/sim.js' } }); b.on.load(); b.run();
    assert.equal(b.el('loadFail').hidden, false); assert.ok(b.el('loadWhy').textContent.includes(word)); assert.ok(b.el('loadWhy').textContent.includes('js/sim.js')); assert.equal(b.els.focused, 'loadRetry');
    b.el('loadRetry').onclick(); assert.ok(b.els.again);
  }
});
test('3D 를 쓸 수 없으면 까닭을 알려 주고, 준비가 끝나면 걷힌다', () => {
  const b = boot('en-US'); b.L.fail('gl'); assert.match(b.el('loadWhy').textContent, /WebGL/); assert.ok(!HAN.test(b.el('loadWhy').textContent + b.el('loadRetry').textContent + b.el('loadT').textContent)); b.L.done(); assert.equal(b.el('load').hidden, false, '실패한 뒤에는 걷히지 않는다');
  const c = boot('ko-KR'); c.L.done(); assert.equal(c.el('load').hidden, true); c.on.load(); c.run(); c.L.fail('gl'); assert.equal(c.el('load').hidden, true, '다 열린 뒤의 오류로 가리지 않는다');
});
test('파일이 빠졌으면 다른 까닭보다 먼저 알리고, 그대로 시작하지 않는다', () => {
  for (const call of ['fail', 'done']) { const b = boot('ko-KR'); b.on.error({ target: { tagName: 'SCRIPT', getAttribute: () => 'js/sim.js' } }); b.L[call]('gl'); assert.equal(b.el('loadFail').hidden, false); assert.ok(b.el('loadWhy').textContent.includes('js/sim.js')); }
});
test('준비가 끝났다는 말이 끝내 없으면 실패로 본다', () => { const b = boot('ko-KR'); b.on.load(); b.run(); assert.equal(b.el('loadFail').hidden, false); assert.ok(b.el('loadWhy').textContent.length > 10); });
test('쓴 공개 소프트웨어의 허가 글을 게임 안에서 볼 수 있다', () => {
  const t = fs.readFileSync(path.join(dir, 'js/lane-menu.js'), 'utf8'), lic = fs.readFileSync(path.join(dir, 'js/vendor/three.LICENSE.txt'), 'utf8');
  for (const line of lic.split('\n').map((s) => s.trim()).filter((s) => s.length > 20)) assert.ok(t.replace(/\\'/g, "'").includes(line), line);
});
