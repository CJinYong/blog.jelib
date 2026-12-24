const test = require('node:test'), assert = require('node:assert'), M = require('../js/fps-move.js'), META = require('../js/fps-meta.js');
const box = (o) => { const m = new Map(Object.entries(o || {})); return { m, get: (k) => (m.has(k) ? m.get(k) : null), set: (k, v) => { m.set(k, v); return true; } }; };
const FULL = { nf_meta: JSON.stringify({ v: 1, shards: 340, ops: { f1: 7, f2: 3 }, up: {}, ach: ['첫승'] }), nf_total: JSON.stringify({ games: 12, kills: 900 }), nf_fps_best: 'SS (24500, hard)', nf_fps_score: '24500', nf_hints: 'a,b', nf_settings: '{"quality":"low"}', other: '딴것' };

test('기록 옮기기: 만든 글로 다른 기기에 그대로 되살린다. 설정과 남의 것은 담지 않는다', () => {
  const code = M.pack(box(FULL)); assert.match(code, /^NF1\.[\w-]+\.[0-9a-z]+$/); const r = M.unpack(code); assert.ok(r.data); assert.ok(!('nf_settings' in r.data) && !('other' in r.data));
  const to = box({ nf_meta: '{"shards":1}', nf_scenes: '["옛것"]', nf_settings: '{"quality":"high"}' }); assert.equal(M.restore(to, r.data), true);
  assert.equal(to.get('nf_meta'), FULL.nf_meta); assert.equal(to.get('nf_total'), FULL.nf_total); assert.equal(to.get('nf_scenes'), ''); assert.equal(to.get('nf_settings'), '{"quality":"high"}'); // 섞이지 않는다
  assert.equal(META.load(to.get('nf_meta')).shards, 340);
});

test('기록 옮기기: 끼어든 빈칸은 봐주고, 잘리거나 바뀐 글은 받지 않는다', () => {
  const code = M.pack(box(FULL)), n = code.length; assert.ok(M.unpack('  ' + code.replace(/(.{40})/g, '$1\n') + ' ').data);
  assert.equal(M.unpack('').why, 'empty'); assert.equal(M.unpack(' \n').why, 'empty'); assert.equal(M.unpack('안녕하세요').why, 'broken'); assert.equal(M.unpack(code.slice(0, n - 9)).why, 'broken'); assert.equal(M.unpack(code.slice(5)).why, 'broken');
  let bad = 0; for (let i = 4; i < n; i += 7) { const c = code[i] === 'A' ? 'B' : 'A', t = code.slice(0, i) + c + code.slice(i + 1); if (code[i] !== '.' && !M.unpack(t).data) bad++; else if (code[i] !== '.') assert.fail('바뀐 글을 받았다 ' + i); } assert.ok(bad > 20);
  assert.equal(M.unpack(code.replace('NF1', 'NF2')).why, 'newer'); assert.equal(M.unpack(M.pack(box({}))).why, 'none'); assert.equal(M.unpack('A'.repeat(70000)).why, 'broken');
});
