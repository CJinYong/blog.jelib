const test = require('node:test'), assert = require('node:assert'), S = require('../js/fps-share.js');
// 글자 폭을 넉넉히 잡은 가짜 붓. 적은 글의 자리를 모은다
function brush() { const out = [], x = { font: '', textAlign: 'left', measureText: (t) => { const s = Number(/(\d+)px/.exec(x.font)[1]); return { width: [...t].reduce((a, c) => a + s * (c.charCodeAt(0) > 0x2e80 ? 1 : 0.62), 0) }; }, fillText: (t, l, y) => { const w = x.measureText(t).width, s = Number(/(\d+)px/.exec(x.font)[1]); out.push({ t, l: x.textAlign === 'right' ? l - w : l, r: x.textAlign === 'right' ? l : l + w, y, s }); }, createLinearGradient: () => ({ addColorStop() {} }) }; for (const k of ['fillRect', 'drawImage', 'beginPath', 'moveTo', 'lineTo', 'arcTo', 'closePath', 'fill', 'stroke']) x[k] = () => {}; return { x, out }; }
const facts = [['점수', '1,028,554'], ['시간', '124분 52초'], ['처치', '12,612'], ['Headshot kills in total', '1,148'], ['최대 연속 처치', 377]], evos = ['쌍열 소총', '화염 산탄총', '삼지창 레일건', '분열 발사기', '폭풍 전격포', '지평선 중력닻'];

test('결과 그림: 긴 이름과 큰 수에서도 글이 그림 밖으로 나가거나 서로 겹치지 않는다', () => {
  for (const o of [{ grade: 'SSS', stars: null }, { grade: 'D', stars: null }, { grade: '', stars: 0 }, { grade: '', stars: 3 }]) for (const title of ['적 둥지를 파괴했습니다', 'Your infinite run ended at wave 128 after a very long fight indeed']) {
    const { x, out } = brush(); S.paint(x, { ...o, title, place: 'Neon Downtown · Nightmare · New high score · Daily Operation · 2026', facts, evos, day: '2026년 12월 24일' }, null);
    for (const a of out) assert.ok(a.l >= 0 && a.r <= S.W - 20 && a.y - a.s >= 0 && a.y <= S.H - 20, JSON.stringify(a));
    for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) { const a = out[i], b = out[j]; assert.ok(a.r <= b.l || b.r <= a.l || a.y - a.s * 0.75 >= b.y || b.y - b.s * 0.75 >= a.y, `${JSON.stringify(a)} ${JSON.stringify(b)}`); }
    for (const [k] of facts.slice(0, 3)) assert.ok(out.some((a) => a.t === k), k);
  }
});

test('결과 그림: 폭을 넘는 글은 줄이고, 그래도 넘으면 끝을 자른다', () => {
  const { x } = brush(); assert.equal(S.fit(x, '짧은 글', 40, 700, 400, 20), '짧은 글'); const t = S.fit(x, '아주 긴 글'.repeat(20), 40, 700, 300, 20); assert.ok(t.endsWith('…') && x.measureText(t).width <= 300);
});
