const test = require('node:test'), assert = require('node:assert'), P = require('../js/fps-photo.js');
const p = { x: 2, y: 0, z: -30, yaw: 0.4, pitch: -0.1 };

test('사진 찍기: 내 눈에서 시작해 보는 쪽으로 움직이고, 고개는 뒤집히지 않는다', () => {
  const s = P.eye(p); assert.deepEqual([s.x, s.y, s.z, s.yaw, s.pitch], [2, 1.7, -30, 0.4, -0.1]);
  P.turn(s, -0.4, 0.1); P.move(s, 3, 0, 0, 18, []); assert.ok(Math.abs(s.z + 33) < 1e-9 && Math.abs(s.x - 2) < 1e-9, '앞으로'); P.move(s, 0, 2, 0, 18, []); assert.ok(Math.abs(s.x - 4) < 1e-9, '오른쪽으로');
  P.turn(s, 0, 9); assert.ok(s.pitch < Math.PI / 2); P.turn(s, 0, -20); assert.ok(s.pitch > -Math.PI / 2);
});

test('사진 찍기: 땅속, 길 밖, 바위 속, 너무 먼 곳으로는 가지 않는다', () => {
  const s = P.eye(p); P.move(s, 0, 0, -9, 18, []); assert.equal(s.y, P.LOW); P.move(s, 0, 0, 99, 18, []); assert.equal(s.y, P.HIGH);
  for (let i = 0; i < 400; i++) { P.turn(s, 0.13, i % 2 ? 0.02 : -0.02); P.move(s, 0.7, 0.2, 0, 18, []); assert.ok(Math.abs(s.x) <= 18 && Math.hypot(s.x - 2, s.z + 30) <= P.FAR + 1e-6 && s.y >= P.LOW && s.y <= P.HIGH); }
  const rock = [{ x: 2, z: -34, r: 2 }], q = P.eye(Object.assign({}, p, { yaw: 0, pitch: 0 })); for (let i = 0; i < 40; i++) { P.move(q, 0.1, 0, 0, 18, rock); assert.ok(Math.hypot(q.x - 2, q.z + 34) >= 2.5 - 1e-9); }
  const high = P.eye(Object.assign({}, p, { yaw: 0, pitch: 0 })); high.y = 8; P.move(high, 4, 0, 0, 18, rock); assert.ok(Math.abs(high.z + 34) < 1e-9, '높이 뜨면 바위 위를 지난다');
});
