// 전투 중 알림 순서표와 첫 판 안내
const test = require('node:test');
const assert = require('node:assert');
const G = require('../js/fps-guide.js');
const tick = (n, sec) => { for (let i = 0; i < Math.round(sec * 20); i++) n.tick(0.05); };

test('알림은 한 번에 하나만 보이고, 보스 > 웨이브 > 도움말 순서로 나온다', () => {
  const n = G.notices();
  n.push('tip', '도움말'); n.push('wave', '웨이브 4'); n.push('boss', '거대 개체');
  tick(n, 0.05); assert.equal(n.now.text, '거대 개체');
  tick(n, 1.6); assert.notEqual(n.now && n.now.text, '도움말');
  const seen = []; for (let i = 0; i < 300; i++) { n.tick(0.05); const t = n.now && n.now.text; if (t && seen[seen.length - 1] !== t) seen.push(t); }
  assert.deepEqual(seen.filter((t) => t !== '거대 개체'), ['웨이브 4', '도움말']);
  assert.equal(n.now, null);
});

test('중요한 알림이 끼어들면 도움말은 미뤘다가 처음부터 다시 보여 준다', () => {
  const n = G.notices(); let read = 0;
  n.push('tip', '도움말', { done: () => read++ });
  tick(n, 1); assert.equal(n.now.text, '도움말');
  n.push('wave', '웨이브 2'); tick(n, 0.1); assert.equal(n.now.text, '웨이브 2'); assert.equal(read, 0);
  tick(n, 4); assert.equal(n.now.text, '도움말');
  tick(n, 5); assert.equal(read, 1); assert.equal(n.now, null);
});

test('늦어진 알림과 이미 맞지 않는 도움말은 건너뛴다', () => {
  const n = G.notices(); let need = true, read = 0;
  for (let i = 0; i < 6; i++) n.push('boss', '경고 ' + i);
  n.push('wave', '웨이브 3'); n.push('tip', '포탑을 지으세요', { ok: () => need, done: () => read++ });
  need = false; const seen = new Set(); for (let i = 0; i < 600; i++) { n.tick(0.05); if (n.now) seen.add(n.now.text); }
  assert.ok(seen.has('경고 0')); assert.ok(!seen.has('웨이브 3')); assert.ok(!seen.has('포탑을 지으세요')); assert.equal(read, 0);
});

test('같은 알림이 겹쳐 들어와도 한 번만 보여 준다', () => {
  const n = G.notices(); n.push('wave', '웨이브 1'); n.push('wave', '웨이브 1'); tick(n, 0.5); n.push('wave', '웨이브 1');
  tick(n, 2.6); assert.equal(n.now, null);
});

test('같은 중요도의 새 알림이 기다리면 앞의 알림을 짧게 줄인다', () => {
  const n = G.notices(); n.push('wave', '가'); tick(n, 0.2); n.push('wave', '나');
  tick(n, 0.6); assert.equal(n.now.text, '가'); tick(n, 0.9); assert.equal(n.now.text, '나');
  n.clear(); assert.equal(n.now, null); tick(n, 1); assert.equal(n.now, null);
});
