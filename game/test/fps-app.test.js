const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const G = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(G, f), 'utf8'), html = read('fps.html');

test('앱 설치 정보: 아이콘이 적힌 크기 그대로 있고, 첫 주소가 이 게임이다', () => {
  const m = JSON.parse(read('fps.webmanifest')); assert.equal(m.start_url, 'fps.html'); assert.ok(m.name && m.short_name.length <= 12 && m.description);
  for (const i of m.icons) { const b = fs.readFileSync(path.join(G, i.src)); if (i.type !== 'image/png') continue; const [w, h] = [b.readUInt32BE(16), b.readUInt32BE(20)]; assert.equal(`${w}x${h}`, i.sizes, i.src); }
  assert.ok(m.icons.some((i) => i.purpose === 'maskable') && m.icons.some((i) => i.sizes === '192x192'));
  for (const [, f] of html.matchAll(/(?:src|href)="((?:js|icons)\/[^"?#]+|fps\.webmanifest)"/g)) assert.ok(fs.existsSync(path.join(G, f)), f);
});

// 간직하는 일꾼을 화면 없이 돌린다. net: 주소 → 응답, 없으면 닿지 않는 것
function worker(net) {
  const on = {}, box = new Map(), key = (q) => new URL(q.url || q, 'https://a.b/game/fps-sw.js').pathname, reply = (body, status = 200) => ({ ok: status < 400, status, body, text: async () => body });
  class Request { constructor(u, o) { Object.assign(this, { url: new URL(u, 'https://a.b/game/fps-sw.js').href, method: 'GET' }, o); } }
  const fetch = async (q) => { const k = key(q); if (net.down || !(k in net.files)) { if (net.down) throw new Error('offline'); return reply('', 404); } return reply(net.files[k]); };
  const caches = { open: async () => ({ match: async (q) => box.get(key(q)), keys: async () => [...box.keys()].map((k) => ({ url: 'https://a.b' + k })), delete: async (q) => box.delete(key(q)), addAll: async (qs) => { const got = []; for (const q of qs) { const r = await fetch(q); if (!r.ok) throw new Error(q.url); got.push([key(q), r]); } for (const [k, r] of got) box.set(k, r); } }) };
  vm.runInNewContext(read('fps-sw.js'), { self: { location: { href: 'https://a.b/game/fps-sw.js', origin: 'https://a.b', toString: () => 'https://a.b/game/fps-sw.js' }, addEventListener: (n, f) => { on[n] = f; }, skipWaiting() {}, clients: { claim() {} } }, caches, fetch, URL, Request, AbortController, setTimeout, clearTimeout });
  const ask = async (url, o) => { let got = null; on.fetch(Object.assign({ request: new Request(url, { mode: o && o.mode }), respondWith: (p) => { got = p; } }, o)); const r = await got; return r && r.body; };
  return { box, ask, keep: () => new Promise((ok) => on.message({ data: 'keep', waitUntil: (p) => p.then(ok) })) };
}

test('간직하기: 새 파일에 닿으면 모두 새것, 닿지 않으면 모두 간직한 것으로 열고 섞지 않는다', async () => {
  const page = (v) => `<script src="js/a.js"></script><script src="js/vendor/b.js"></script><!--${v}-->`, net = { files: { '/game/fps.html': page(1), '/game/js/a.js': 'a1', '/game/js/vendor/b.js': 'b1', '/game/index.html': 'x' } }, w = worker(net);
  await w.keep(); assert.deepEqual([...w.box.keys()].sort(), ['/game/fps.html', '/game/js/a.js', '/game/js/vendor/b.js']);
  net.files['/game/js/a.js'] = 'a2'; assert.equal(await w.ask('js/a.js', { clientId: 'one' }), 'a2'); // 닿으면 새것
  net.down = true; assert.equal(await w.ask('fps.html', { mode: 'navigate', resultingClientId: 'two' }), page(1)); net.down = false; assert.equal(await w.ask('js/a.js', { clientId: 'two' }), 'a1'); // 옛것으로 연 화면은 끝까지 옛것
  assert.equal(await w.ask('index.html', {}), null); // 다른 화면은 맡지 않는다
  net.files['/game/fps.html'] = page(2).replace('js/a.js', 'js/c.js'); await w.keep(); assert.equal(w.box.get('/game/fps.html').body, page(1)); // 하나라도 받지 못하면 그대로
  net.files['/game/js/c.js'] = 'c'; await w.keep(); assert.deepEqual([...w.box.keys()].sort(), ['/game/fps.html', '/game/js/c.js', '/game/js/vendor/b.js']);
});

test('게임이 부르는 스크립트는 모두 간직하는 일꾼이 맡는 이름이다', () => {
  const re = new RegExp(read('fps-sw.js').match(/return \/(\^\(fps.*?\$)\/\.test/)[1]); const files = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]); assert.ok(files.length > 30); for (const f of files) assert.match(f, re);
});

test('올릴 묶음: 부르는 파일이 모두 들어 있고, 첫 화면의 이름이 index.html 로 맞춰지며, 다시 풀면 그대로다', () => {
  const { files, zip } = require('../tools/fps-pack.js'), zlib = require('zlib'), list = files(), has = (f) => assert.ok(list.has(f), f), text = (f) => list.get(f).toString();
  for (const [, f] of text('index.html').matchAll(/(?:src|href)="((?:js|icons)\/[^"?#]+|fps\.webmanifest)"/g)) has(f); assert.ok(![...list.keys()].some((f) => /lane-(?!lang)|^js\/(sim|ui|data)\.js/.test(f)), '다른 게임의 파일');
  assert.equal(JSON.parse(text('fps.webmanifest')).start_url, 'index.html'); for (const f of ['fps-sw.js', 'js/fps.js', 'fps.webmanifest']) assert.ok(!/fps\\?\.html/.test(text(f)), f); assert.match(text('js/fps.js'), /scope: '\.\/'/); assert.match(text('fps-sw.js'), /\^\(index\\\.html\|/);
  const z = zip(list); let at = 0, n = 0; while (z.readUInt32LE(at) === 0x04034b50) { const size = z.readUInt32LE(at + 18), len = z.readUInt16LE(at + 26), name = z.slice(at + 30, at + 30 + len).toString(); assert.ok(zlib.inflateRawSync(z.slice(at + 30 + len, at + 30 + len + size)).equals(list.get(name)), name); at += 30 + len + size; n++; } assert.equal(n, list.size);
});
