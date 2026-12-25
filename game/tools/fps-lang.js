// 1인칭(fps.html)의 글을 모아, 언어마다 빠진 것과 이제 쓰지 않는 것, ko 로 감싸지 않은 한글을 알려 준다: node tools/fps-lang.js [--list [en|ja]]
const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '../js/'), HAN = /[가-힣]/;
const FILES = fs.readdirSync(dir).filter((f) => /^fps.*\.js$/.test(f) && !/^fps-(en|ja)\.js$/.test(f)).sort(), SHARED = ['settings.js', 'gamepad.js'];
const cook = (s) => s.replace(/\\(.)/gs, (m, c) => (c === 'n' ? '\n' : c === '\n' ? '' : c));

const BOOKS = { en: '영어', ja: '일본어' }; // js/fps-en.js, js/fps-ja.js

/* 코드에서 따옴표 글을 모두 찾는다: { key(끼워 넣는 값은 {0}, {1}…), at, said(ko 로 감쌌는가) }. 주석과 정규식은 건너뛴다 */
function scan(src) {
  const out = [], put = (key, at) => out.push({ key, at, said: /\bko\(?$/.test(src.slice(Math.max(0, at - 4), at)) });
  const quote = (i) => { const q = src[i]; let j = i + 1; while (src[j] !== q) j += src[j] === '\\' ? 2 : 1; put(cook(src.slice(i + 1, j)), i); return j + 1; };
  const tpl = (at) => { let s = '', n = 0, i = at + 1; for (;;) { if (src[i] === '`') { put(s, at); return i + 1; } if (src[i] === '\\') { s += cook(src.slice(i, i + 2)); i += 2; } else if (src[i] === '$' && src[i + 1] === '{') { s += `{${n++}}`; i = code(i + 2); } else s += src[i++]; } };
  // 정규식의 시작인가: 바로 앞이 값이면 나눗셈이다
  const regex = (i) => { const b = src.slice(Math.max(0, i - 12), i).trimEnd(); return !b || /[(,=:[!&|?{};+\-*%<>~^]$|\b(return|typeof|case)$/.test(b); };
  const code = (i) => {
    for (let deep = 0; i < src.length;) {
      const c = src[i], n = src[i + 1];
      if (c === '/' && n === '/') { i = src.indexOf('\n', i); if (i < 0) return src.length; } else if (c === '/' && n === '*') i = src.indexOf('*/', i + 2) + 2;
      else if (c === '/' && regex(i)) { let set = false; for (i++; set || src[i] !== '/'; i++) { if (src[i] === '\\') i++; else if (src[i] === '[') set = true; else if (src[i] === ']') set = false; } i++; } else if (c === "'" || c === '"') i = quote(i); else if (c === '`') i = tpl(i);
      else { i++; if (c === '{') deep++; else if (c === '}' && !deep--) return i; }
    }
    return i;
  };
  code(0); return out;
}
// 감싸지 않아도 되는 한글: 거리의 간판(분위기를 위해 한글로 둔다), 개발자만 보는 오류, 언어 이름, 언어마다 적어 둔 알림(TURN)
const kept = (src, t) => t.key === '한국어' || /(console\.\w+|new Error)\($/.test(src.slice(Math.max(0, t.at - 16), t.at)) || /^\s*const (WORDS|TURN) = /.test(src.slice(src.lastIndexOf('\n', t.at) + 1, t.at));
// 설정 창의 탭 이름은 열쇠로도 쓰여 그대로 두고, 창이 그려진 뒤에 옮긴다
const isTab = (src, t) => /\btab: $/.test(src.slice(Math.max(0, t.at - 6), t.at));

/* 문서의 고정 글과, 불러오기 화면이 제 안에 가진 영어(own.en)와 일본어(own.ja) */
function page(html) {
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]), pick = (name) => { const m = scripts.map((s) => new RegExp(`var ${name} = (\\{[\\s\\S]*?\\n  \\});`).exec(s)).find(Boolean); return m ? new Function('return ' + m[1])() : {}; }, own = { en: pick('EN'), ja: pick('JA') };
  const body = html.replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, ''), fixed = [...body.slice(body.indexOf('<body')).matchAll(/>([^<]*[가-힣][^<]*)</g), ...body.matchAll(/(?:aria-label|title|alt|placeholder)="([^"]*[가-힣][^"]*)"/g)].map((m) => m[1].trim());
  const style = (/<style>([\s\S]*?)<\/style>/.exec(html) || ['', ''])[1].replace(/\/\*[\s\S]*?\*\//g, '');
  return { fixed: [...new Set(fixed)], own, said: scripts.flatMap(scan).map((t) => t.key).filter((k) => HAN.test(k)), css: style.split('\n').filter((l) => HAN.test(l)) };
}
const read = (f) => fs.readFileSync(f, 'utf8');
/* 모든 글: where(글 → 적힌 곳), naked(ko 로 감싸지 않은 한글) */
function all() {
  const where = new Map(), naked = [], add = (key, at) => { if (!where.has(key)) where.set(key, at); };
  for (const f of FILES) { const src = read(dir + f); for (const t of scan(src)) { const at = `js/${f}:${src.slice(0, t.at).split('\n').length}`; if (t.said || (isTab(src, t) && HAN.test(t.key))) add(t.key, at); else if (HAN.test(t.key) && !kept(src, t)) naked.push(`${at} ${t.key}`); } }
  for (const f of SHARED) { const src = read(dir + f); for (const t of scan(src)) if (HAN.test(t.key)) add(t.key, `js/${f}`); }
  const p = page(read(path.join(__dirname, '../fps.html'))); for (const k of p.fixed) add(k, 'fps.html');
  return { where, naked, page: p };
}
/* 언어 하나의 책을 모든 글과 견준다: no(빠진 글), old(이제 쓰지 않는 글) */
function check(v, where) { const book = require(`../js/fps-${v}.js`); return { book, no: [...where.keys()].filter((k) => book[k] === undefined), old: Object.keys(book).filter((k) => !where.has(k)) }; }
module.exports = { all, scan, page, check, BOOKS, FILES, HAN };
if (require.main === module) {
  const { where, naked } = all(), only = process.argv[3], langs = Object.keys(BOOKS).filter((v) => !only || v === only);
  if (process.argv[2] === '--list') for (const v of langs) console.log(`// js/fps-${v}.js\n` + check(v, where).no.map((k) => `    ${JSON.stringify(k)}: '', // ${where.get(k)}`).join('\n'));
  else { console.log(`글 ${where.size}개 · 감싸지 않은 한글 ${naked.length}개`, naked); for (const v of langs) { const { no, old } = check(v, where); console.log(`${BOOKS[v]}: 빠진 글 ${no.length}개 · 쓰지 않는 글 ${old.length}개`, no.slice(0, 20), old.slice(0, 20)); } }
}
