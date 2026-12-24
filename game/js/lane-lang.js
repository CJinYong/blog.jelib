// 화면 글의 언어. 코드에는 한국어를 그대로 적고 ko('…') 나 ko`…` 로 감싼다. 영어일 때는 그 글을 열쇠로 lane-en.js 에서 찾는다
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined', HAN = /[가-힣]/, EN = node ? require('./lane-en.js') : root.NF_EN || {};
  // 설정에서 고른 언어(두 게임이 함께 쓰는 nf_settings) → 브라우저 언어 목록에 한국어가 있으면 한국어 → 영어
  function choose() { if (node) return 'ko'; let v = null; try { v = JSON.parse(localStorage.getItem('nf_settings')).lang; } catch (e) { /* 저장이 없거나 막힌 환경 */ } if (v === 'ko' || v === 'en') return v; const list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'ko']; return list.some((l) => /^ko/i.test(l)) ? 'ko' : 'en'; }
  let lang = choose(); const seen = new WeakMap(), missing = new Set();
  const find = (key) => { const v = EN[key]; if (v === undefined) missing.add(key); return v === undefined ? key : v; };
  const fill = (s, v) => s.replace(/\{(\d+)\}/g, (m, i) => v[i]);
  // 끼워 넣은 말의 받침에 맞춰 조사를 고른다: 이(가) 을(를) 은(는) 과(와) (으)로
  const PAIR = { '이(가)': ['이', '가'], '을(를)': ['을', '를'], '은(는)': ['은', '는'], '과(와)': ['과', '와'], '(으)로': ['으로', '로'] }, DIGIT = [1, 8, 0, 1, 0, 0, 1, 8, 8, 0]; // 숫자의 소리: 0 영·십(받침), 1·7·8 은 ㄹ
  const josa = (s) => s.replace(/([가-힣\d])((?:<\/\w+>|['’」])*)(이\(가\)|을\(를\)|은\(는\)|과\(와\)|\(으\)로)/g, (m, c, tag, j) => { const t = c >= '가' ? (c.charCodeAt(0) - 44032) % 28 : DIGIT[c]; return c + tag + PAIR[j][t && !(j === '(으)로' && t === 8) ? 0 : 1]; });
  function ko(s, ...v) {
    if (typeof s === 'string') return lang === 'ko' ? s : find(s);
    if (lang === 'ko') { let r = s[0]; for (let i = 0; i < v.length; i++) r += v[i] + s[i + 1]; return r.includes('(') ? josa(r) : r; }
    let e = seen.get(s); if (e === undefined) seen.set(s, e = find(s.reduce((a, x, i) => a + (i ? `{${i - 1}}` : '') + x, ''))); return fill(e, v);
  }
  ko.big = (n) => (n < 10000 ? Math.round(n).toLocaleString() : lang === 'ko' ? (n / 10000).toFixed(1).replace('.0', '') + '만' : (n / 1000).toFixed(1).replace('.0', '') + 'k');
  // 실행 중에 정해지는 낱말(키 이름 따위)
  const word = (s) => (lang === 'ko' || !HAN.test(s) ? s : EN[s] !== undefined ? EN[s] : s.replace(/^숫자패드 /, 'Num '));
  // 종족·카드·전장 자료의 글을 한꺼번에 바꾼다. 다른 언어로 저장한 판을 이어할 때는 한국어로도 되돌린다
  let back = null; const old = (s) => { if (!back) { back = new Map(); for (const k in EN) if (/^[A-Z+].{3}/.test(EN[k]) && !back.has(EN[k])) back.set(EN[k], k); } return back.get(s) || s; };
  function data(o, done = new Set()) { if (!o || typeof o !== 'object' || done.has(o)) return o; done.add(o); for (const k in o) if (typeof o[k] === 'string') { if (lang === 'ko') o[k] = old(o[k]); else if (HAN.test(o[k])) o[k] = find(o[k]); } else data(o[k], done); return o; }
  // 함께 쓰는 설정 창처럼 스스로 다시 그리는 화면은 바뀔 때마다 옮긴다
  function follow(el) { if (lang === 'ko' || !el) return; dom(el); new MutationObserver(() => dom(el)).observe(el, { childList: true, characterData: true, subtree: true }); }
  // 이미 그려진 화면(문서의 고정 글, 함께 쓰는 설정 창)의 글을 바꾼다
  function dom(el) {
    if (lang === 'ko' || !el) return; const w = document.createTreeWalker(el, 4), list = []; while (w.nextNode()) if (HAN.test(w.currentNode.data) && !/^(SCRIPT|STYLE)$/.test(w.currentNode.parentNode.tagName)) list.push(w.currentNode);
    for (const t of list) { const k = t.data.trim(); if (EN[k] !== undefined) t.data = t.data.replace(k, EN[k]); else missing.add(k); }
    for (const e of [el, ...el.querySelectorAll('[aria-label],[title]')]) for (const a of ['aria-label', 'title']) { const v = e.getAttribute && e.getAttribute(a); if (v && HAN.test(v)) { if (EN[v] !== undefined) e.setAttribute(a, EN[v]); else missing.add(v); } }
  }
  const api = { ko, josa, data, dom, follow, word, missing, get lang() { return lang; }, set lang(v) { lang = v; } };
  if (node) module.exports = api; else { root.NF_LANG = api; document.documentElement.lang = lang; if (lang !== 'ko') data(root.NF_DATA); }
})(typeof window !== 'undefined' ? window : globalThis);
