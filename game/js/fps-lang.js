/* 최전선 — 화면 글의 언어. 낱말을 찾는 방식은 lane-lang.js 를 그대로 쓰고, 1인칭에 필요한 단수·복수와 날짜, 언어 바꾸기만 더한다.
   코드에는 한국어를 적고 ko('…') 나 ko`…` 로 감싼다. 영어는 그 글을 열쇠로 fps-en.js 에서 찾는다 (빠진 글: node tools/fps-lang.js) */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  if (node) Object.assign(require('./lane-en.js'), require('./fps-en.js')); // Node(시험·도구)의 lane-lang.js 는 lane-en.js 만 읽으므로 1인칭의 영어를 얹는다
  const L = node ? require('./lane-lang.js') : root.NF_LANG;
  // 영어 글의 {하나|여럿} 은 바로 앞에 나온 수에 맞춰 고른다: '{0} {kill|kills}'
  const many = (s) => s.replace(/\{([^{}|]*)\|([^{}|]*)\}/g, (m, one, more, at, all) => { const n = all.slice(0, at).match(/\d[\d.,]*(?=\D*$)/); return n && Number(n[0].replace(/,/g, '')) === 1 ? one : more; });
  function ko(s, ...v) { const r = L.ko(s, ...v); return L.lang === 'ko' ? r : many(r); }
  const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const api = {
    ko, word: L.word, follow: L.follow, get lang() { return L.lang; }, set lang(v) { L.lang = v; },
    // 나라마다 12/25 와 25/12 로 다르게 읽으므로 영어에서는 달을 글자로 쓴다
    date: (y, m, d) => ko`${y}년 ${L.lang === 'ko' ? m : MONTH[m - 1]}월 ${d}일`,
    // 설정에서 고른 값이 지금 화면의 언어와 다른가. auto 는 브라우저를 따른다
    differs: (v) => root.NF_TONGUE(v) !== L.lang,
    // 다른 쪽 언어로 말한다: 언어를 막 바꾼 사람에게는 새로 고른 언어로 알린다
    other(say) { const was = L.lang; L.lang = was === 'ko' ? 'en' : 'ko'; try { return say(); } finally { L.lang = was; } },
  };
  if (node) module.exports = api; else { root.NF_FPS_LANG = api; L.dom(root.document.body); }
})(typeof window !== 'undefined' ? window : globalThis);
