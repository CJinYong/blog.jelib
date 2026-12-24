/* 1인칭 게임만 골라 올릴 수 있는 묶음(zip)을 만든다: node tools/fps-pack.js [만들 자리] (기본: game/dist)
   itch.io 같은 곳은 첫 화면이 index.html 이어야 하므로 fps.html 을 그 이름으로 넣고, 간직하는 일꾼과 설치 정보도 그 이름에 맞춘다.
   게임이 실제로 부르는 파일만 담는다. 설치할 도구는 없다 */
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), G = path.join(__dirname, '..');

function files() {
  const read = (f) => fs.readFileSync(path.join(G, f)), html = read('fps.html').toString(), out = new Map(), swap = (t) => t.replace(/fps\.html/g, 'index.html').replace(/fps\\\.html/g, 'index\\.html');
  out.set('index.html', Buffer.from(html));
  for (const [, f] of html.matchAll(/(?:src|href|content)="((?:js|icons)\/[^"?#]+)"/g)) out.set(f, read(f));
  const app = JSON.parse(read('fps.webmanifest')); for (const i of app.icons) out.set(i.src, read(i.src)); out.set('fps.webmanifest', Buffer.from(swap(read('fps.webmanifest').toString())));
  out.set('fps-sw.js', Buffer.from(swap(read('fps-sw.js').toString()))); out.set('js/fps.js', Buffer.from(swap(out.get('js/fps.js').toString()).replace("scope: 'index.html'", "scope: './'")));
  return out;
}

/* zip 형식: 파일마다 머리와 눌러 담은 내용, 끝에 목록 */
const TABLE = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const v of b) c = TABLE[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function zip(list) {
  const parts = [], index = []; let at = 0;
  for (const [name, data] of list) {
    const n = Buffer.from(name), body = zlib.deflateRawSync(data, { level: 9 }), h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x800, 6); h.writeUInt16LE(8, 8); h.writeUInt16LE(0, 10); h.writeUInt16LE(0x21, 12); h.writeUInt32LE(crc(data), 14); h.writeUInt32LE(body.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); h.copy(c, 6, 4, 30); c.writeUInt32LE(at, 42); index.push(c, n); parts.push(h, n, body); at += 30 + n.length + body.length;
  }
  const size = index.reduce((a, b) => a + b.length, 0), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(list.size, 8); end.writeUInt16LE(list.size, 10); end.writeUInt32LE(size, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, ...index, end]);
}
module.exports = { files, zip };
if (require.main === module) { const to = path.resolve(process.argv[2] || path.join(G, 'dist', 'nebula-front-first-line.zip')), list = files(), z = zip(list); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, z); console.log(`${to}\n파일 ${list.size}개, ${(z.length / 1048576).toFixed(2)} MB`); }
