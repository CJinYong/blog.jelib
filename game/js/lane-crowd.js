/* 성운 전선 — 같은 모양을 한 번에 그리기. 병사들은 부품의 모양을 함께 쓰므로, 모양과 재질이 같은 것끼리 자리만 모아 한 번에 넘긴다 */
(function (root) {
  'use strict';
  const T = root.THREE, REACH = 150; // 화면 끝에 걸친 몸과 그림자까지 남길 둘레
  function create(scene, mats) {
    const home = new T.Group(), sets = new Map(), frustum = new T.Frustum(), pv = new T.Matrix4(), ball = new T.Sphere(new T.Vector3(), REACH);
    // 한 재질을 낱개와 묶음에 번갈아 쓰면 그때마다 셰이더를 다시 고르므로 묶음용을 따로 둔다
    const twin = new Map(mats.map((m, i) => { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; return [m, { mat: c, i }]; }));
    function setOf(o) {
      const t = twin.get(o.material), key = o.geometry.id * 8 + t.i; let s = sets.get(key);
      if (!s) sets.set(key, s = { geometry: o.geometry, mat: t.mat, cast: o.castShadow, take: o.receiveShadow, n: 0, max: 0, mesh: null }); return s;
    }
    function grow(s) {
      const old = s.mesh, m = new T.InstancedMesh(s.geometry, s.mat, s.max = s.max * 2 || 8); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.castShadow = s.cast; m.receiveShadow = s.take; m.frustumCulled = false;
      if (old) { m.instanceMatrix.array.set(old.instanceMatrix.array); scene.remove(old); old.dispose(); } scene.add(m); s.mesh = m;
    }
    return {
      add(group) { // 묶을 수 없는 부품이 섞여 있으면 원래대로 장면에 둔다
        const parts = []; let all = true; group.traverse((o) => { if (o.isMesh) { if (twin.has(o.material)) parts.push({ o, mat: null, set: null }); else all = false; } else if (o.isPoints || o.isLine || o.isSprite) all = false; });
        if (!all) { scene.add(group); return false; } group.userData.parts = parts; home.add(group); return true;
      },
      remove(group) { if (group.parent) group.parent.remove(group); },
      flush(camera) {
        camera.updateMatrixWorld(); frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
        for (const s of sets.values()) s.n = 0;
        for (const g of home.children) {
          if (!g.visible) continue; ball.center.copy(g.position); if (!frustum.intersectsSphere(ball)) continue; g.updateMatrixWorld();
          for (const p of g.userData.parts) { const o = p.o; if (p.mat !== o.material) { p.mat = o.material; p.set = setOf(o); } const s = p.set; if (s.n >= s.max) grow(s); o.matrixWorld.toArray(s.mesh.instanceMatrix.array, s.n++ * 16); }
        }
        for (const s of sets.values()) { const m = s.mesh; m.visible = s.n > 0; m.count = s.n; if (s.n) { m.instanceMatrix.updateRange.count = s.n * 16; m.instanceMatrix.needsUpdate = true; } }
      },
    };
  }
  const api = { create }; if (typeof module !== 'undefined' && module.exports) module.exports = api; root.NF_CROWD = api;
})(typeof window !== 'undefined' ? window : globalThis);
