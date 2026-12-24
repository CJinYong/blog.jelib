// 접근성: 모든 창에 이름이 있고, 창 안에서 Tab 이 돈다. 글자가 너무 작아지지 않는다
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), dir = path.join(__dirname, '..');
const page = fs.readFileSync(path.join(dir, 'index.html'), 'utf8'), ui = fs.readFileSync(path.join(dir, 'js/ui.js'), 'utf8');
test('창에는 읽어 줄 이름과 aria-modal 이 있고, 모두 Tab 가두기 목록에 들어 있다', () => {
  const list = JSON.parse(ui.match(/const MODAL = (\[[^\]]+\])/)[1].replace(/'/g, '"')), tags = page.match(/<div[^>]*role="dialog"[^>]*>/g); assert.ok(tags.length >= 4);
  for (const t of tags) { assert.match(t, /aria-label(ledby)?="[^"]+"/, t); assert.match(t, /aria-modal="true"/, t); const id = t.match(/id="([^"]+)"/)[1]; assert.ok(list.includes(id), id); }
});
test('화면 CSS 에 10.4px 보다 작은 글자가 없다', () => {
  const css = page.slice(page.indexOf('<style'), page.indexOf('</style>')), small = [...css.matchAll(/font-size:(\d*\.?\d+)(rem|px)/g)].map((m) => [m[0], m[2] === 'rem' ? m[1] * 16 : +m[1]]).filter(([, v]) => v < 10.4); assert.deepEqual(small, []);
});
