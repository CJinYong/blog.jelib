/* 최전선 — 화면 글의 언어. 낱말을 찾는 방식은 lane-lang.js 를 그대로 쓰고, 1인칭에 필요한 단수·복수와 날짜, 언어 바꾸기, 일본어만 더한다.
   코드에는 한국어를 적고 ko('…') 나 ko`…` 로 감싼다. 영어와 일본어는 그 글을 열쇠로 fps-en.js, fps-ja.js 에서 찾는다 (빠진 글: node tools/fps-lang.js).
   화면에는 고른 언어의 글만 실리고(fps.html), 둘 다 같은 이름(NF_EN)으로 lane-lang.js 에 건넨다. 전략 게임의 파일인 lane-lang.js 는 일본어를 모르므로 언어의 이름은 여기서 다시 정한다 */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const book = (v) => Object.assign(require('./lane-en.js'), require(v === 'ja' ? './fps-ja.js' : './fps-en.js')); // Node(시험·도구)의 lane-lang.js 는 lane-en.js 만 읽으므로 1인칭의 글을 얹는다. 한 번 찾은 글은 기억하므로, 영어와 일본어를 함께 시험할 때는 프로세스를 나눈다
  if (node) book('en');
  const L = node ? require('./lane-lang.js') : root.NF_LANG, set = (v) => { if (node) book(v); L.lang = v; };
  if (!node && root.NF_TONGUE && root.NF_TONGUE.now === 'ja') { set('ja'); root.document.documentElement.lang = 'ja'; }
  // 영어 글의 {하나|여럿} 은 바로 앞에 나온 수에 맞춰 고른다: '{0} {kill|kills}'
  const many = (s) => s.replace(/\{([^{}|]*)\|([^{}|]*)\}/g, (m, one, more, at, all) => { const n = all.slice(0, at).match(/\d[\d.,]*(?=\D*$)/); return n && Number(n[0].replace(/,/g, '')) === 1 ? one : more; });
  function ko(s, ...v) { const r = L.ko(s, ...v); return L.lang === 'en' ? many(r) : r; }
  const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  // 싸우는 중에 언어를 바꾼 사람에게는 새로 고른 언어로 알린다. 다른 언어의 글은 실려 있지 않으므로 여기에 적는다
  const TURN = { ko: '첫 화면으로 돌아가면 이 언어로 바뀝니다', en: 'The game will switch to English when you return to the main menu', ja: 'タイトルに戻ると、日本語に切り替わります' };
  const api = {
    ko, word: L.word, follow: L.follow, get lang() { return L.lang; }, set lang(v) { set(v); },
    // 나라마다 12/25 와 25/12 로 다르게 읽으므로 영어에서는 달을 글자로 쓴다
    date: (y, m, d) => ko`${y}년 ${L.lang === 'en' ? MONTH[m - 1] : m}월 ${d}일`,
    get locale() { return { ko: 'ko-KR', en: 'en-US', ja: 'ja-JP' }[L.lang]; },
    get comma() { return L.lang === 'ja' ? '、' : ', '; }, // 이름을 늘어놓을 때
    // 캔버스에 그리는 글의 글꼴. 일본어에서는 한자가 한국어 글꼴로 나오지 않게 일본어 글꼴을 부른다 (화면 글은 fps.html 의 스타일)
    get font() { return L.lang === 'ja' ? "system-ui,'Hiragino Sans','Noto Sans JP','Yu Gothic',Meiryo,sans-serif" : "system-ui,'Apple SD Gothic Neo','Malgun Gothic',sans-serif"; },
    // 좁은 칸에 적을 무기 이름의 뒷말: 돌격 소총 → 소총. 일본어는 붙여 쓰므로 앞말을 적어 두고 뗀다: 突撃ライフル → ライフル
    tail: (name) => (L.lang === 'ja' ? name.replace(/^(突撃|粉砕|貫通|流星|連鎖|特異点)/, '') : name.split(' ').pop()),
    // 설정에서 고른 값이 지금 화면의 언어와 다른가. auto 는 브라우저를 따른다
    differs: (v) => root.NF_TONGUE(v) !== L.lang,
    turn: (v) => TURN[root.NF_TONGUE(v)],
  };
  if (node) module.exports = api; else { root.NF_FPS_LANG = api; L.dom(root.document.body); }
})(typeof window !== 'undefined' ? window : globalThis);
