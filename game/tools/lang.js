// 번역할 글을 모아, 영어가 없는 것과 이제 쓰지 않는 것을 알려 준다: node tools/lang.js [--list]
const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '../js/'), HAN = /[가-힣]/;
const FILES = fs.readdirSync(dir).filter((f) => /^(lane-(?!en|lang)|sim|ui|render3d|fx3d|world3d).*\.js$/.test(f)).map((f) => f.slice(0, -3)) /* 새 파일이 빠지지 않게 폴더에서 읽는다 */;
// 코드에서 ko('…') 와 ko`…` 의 글을 찾는다. 끼워 넣는 값은 {0}, {1}…
function inCode(src) {
  const out = [], cook = (s) => s.replace(/\\(.)/gs, (m, c) => (c === 'n' ? '\n' : c === '\n' ? '' : c));
  const skipText = (i, q) => { while (src[i] !== q) i += src[i] === '\\' ? 2 : 1; return i + 1; };
  const skipCode = (i) => { for (let d = 1; ;) { const c = src[i]; if (c === "'" || c === '"') i = skipText(i + 1, c); else if (c === '`') i = tpl(i + 1).end; else { i++; if (c === '{') d++; else if (c === '}' && !--d) return i; } } };
  const tpl = (i) => { let s = '', n = 0; for (;;) { if (src[i] === '`') return { key: s, end: i + 1 }; if (src[i] === '\\') { s += cook(src.slice(i, i + 2)); i += 2; } else if (src[i] === '$' && src[i + 1] === '{') { s += `{${n++}}`; i = skipCode(i + 2); } else s += src[i++]; } };
  for (const m of src.matchAll(/\bko(\(['"]|`)/g)) { const i = m.index + m[0].length; out.push(m[1] === '`' ? tpl(i).key : cook(src.slice(i, skipText(i, m[1][1]) - 1))); }
  return out;
}
function inData(o, out = [], done = new Set()) { if (typeof o === 'string') { if (HAN.test(o)) out.push(o); } else if (o && typeof o === 'object' && !done.has(o)) { done.add(o); for (const k in o) inData(o[k], out, done); } return out; }
function inPage(html) { const body = html.slice(html.indexOf('<body')).replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, ''); return [...body.matchAll(/>([^<]*[가-힣][^<]*)</g), ...body.matchAll(/(?:aria-label|title)="([^"]*[가-힣][^"]*)"/g)].map((m) => m[1].trim()); }
// 함께 쓰는 설정 창과 게임패드의 글: 따옴표 안의 한글만
const inShared = (src) => [...src.replace(/^\s*\/\/.*$/gm, '').matchAll(/'([^'\n]*[가-힣][^'\n]*)'/g)].map((m) => m[1]);
const read = (f) => fs.readFileSync(f, 'utf8');
function all() { return [...new Set([...inData(require('../js/data.js')), ...FILES.flatMap((f) => inCode(read(dir + f + '.js'))), ...inPage(read(path.join(__dirname, '../index.html'))), ...['settings', 'gamepad'].flatMap((f) => inShared(read(dir + f + '.js')))])]; }
module.exports = { all, inCode, FILES, HAN };
if (require.main === module) { const EN = require('../js/lane-en.js'), keys = all(), no = keys.filter((k) => EN[k] === undefined), old = Object.keys(EN).filter((k) => !keys.includes(k)); if (process.argv[2] === '--list') console.log(JSON.stringify(no)); else console.log(`글 ${keys.length}개 · 영어 없음 ${no.length}개 · 쓰지 않는 영어 ${old.length}개`, no.slice(0, 20), old.slice(0, 20)); }
