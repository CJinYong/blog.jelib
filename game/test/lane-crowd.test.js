// 같은 모양을 한 번에 그리기: 낱개로 그릴 때와 같은 자리에, 같은 수만큼
const test = require('node:test'), assert = require('node:assert'), T = require('../js/vendor/three.min.js');
globalThis.THREE = T; const { create } = require('../js/lane-crowd.js');
const geo = [new T.BoxGeometry(), new T.BoxGeometry(2, 1, 1)], skin = new T.MeshBasicMaterial(), flash = new T.MeshBasicMaterial();
const camera = new T.PerspectiveCamera(40, 2, 1, 5000); camera.position.set(0, 400, 600); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
function unit(x) { const g = new T.Group(), leg = new T.Group(), a = new T.Mesh(geo[0], skin), b = new T.Mesh(geo[1], skin); a.castShadow = true; leg.position.set(1, 2, 3); leg.rotation.z = 0.4; leg.add(b); g.add(a, leg); g.position.set(x, 0, 0); g.scale.setScalar(1.5); return { g, a, b }; }
const shown = (scene) => scene.children.filter((m) => m.isInstancedMesh && m.visible), total = (scene) => shown(scene).reduce((n, m) => n + m.count, 0);

test('스무 개를 넣어도 모양 수만큼만 그리고, 자리는 낱개와 같다', () => {
  const scene = new T.Scene(), c = create(scene, [skin, flash]), us = Array.from({ length: 20 }, (_, i) => unit(i * 10 - 100)); for (const u of us) assert.ok(c.add(u.g)); c.flush(camera);
  assert.equal(shown(scene).length, 2); assert.equal(total(scene), 40); const m = new T.Matrix4(), set = shown(scene).find((q) => q.geometry === geo[1]); assert.equal(shown(scene).find((q) => q.geometry === geo[0]).castShadow, true);
  us.forEach((u, i) => { u.g.updateMatrixWorld(true); set.getMatrixAt(i, m); m.elements.forEach((v, k) => assert.ok(Math.abs(v - u.b.matrixWorld.elements[k]) < 1e-4)); });
});
test('숨은 것과 화면 밖의 것은 빼고, 재질이 바뀌면 다른 묶음으로 옮긴다', () => {
  const scene = new T.Scene(), c = create(scene, [skin, flash]), a = unit(0), b = unit(50), far = unit(9000); [a, b, far].forEach((u) => c.add(u.g)); c.flush(camera); assert.equal(total(scene), 4);
  b.g.visible = false; c.flush(camera); assert.equal(total(scene), 2); b.g.visible = true; b.a.material = b.b.material = flash; c.flush(camera); assert.equal(shown(scene).length, 4); assert.equal(total(scene), 4);
  c.remove(a.g); c.flush(camera); assert.equal(total(scene), 2); assert.ok(shown(scene).every((m) => m.material !== skin && m.material !== flash), '낱개용 재질을 함께 쓰지 않는다');
});
test('묶을 수 없는 부품이 있으면 원래대로 장면에 둔다', () => { const scene = new T.Scene(), c = create(scene, [skin]), u = unit(0); u.g.add(new T.Mesh(geo[0], new T.MeshBasicMaterial())); assert.equal(c.add(u.g), false); assert.equal(u.g.parent, scene); c.remove(u.g); assert.equal(u.g.parent, null); });
