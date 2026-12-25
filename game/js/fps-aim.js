/* 성운 전선: 최전선 — 조준 보조: 휴대폰과 게임패드에서만 쓴다
   쏘는 동안 가까운 적으로 부드럽게 끌어당기고, 조준이 적 위를 지날 때 잠깐 느려지게 한다. 바위에 가린 적에게는 돕지 않는다(시험은 test/fps-aim.test.js) */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, POWER = { off: 0, low: 0.5, on: 1, high: 1.6 }, CONE = 0.13, FAR = 45, DRAG = 0.42; // DRAG: 보통 세기에서 적 한가운데를 지날 때 줄어드는 빠르기

  // 조준점에 가장 가까운 적: { dy, dp 거기까지의 각도, off 벗어난 정도, size 보이는 크기 }. 몸통과 머리 가운데 가까운 쪽을 고른다. 머리를 노리면 머리에 붙는다
  function near(F, g, cone) {
    const p = g.p, eye = { x: p.x, y: p.y + 1.7, z: p.z }; let best = null, off = cone;
    for (const e of g.enemies) {
      const dx = e.x - p.x, dz = e.z - p.z, flat = Math.hypot(dx, dz); if (flat > FAR || flat < 0.5 || e.under || e.hp <= 0) continue;
      let dy = Math.atan2(-dx, -dz) - p.yaw; dy = ((dy + Math.PI) % TAU + TAU) % TAU - Math.PI; if (Math.abs(dy) > off) continue;
      for (const y of [e.y + e.h * 0.55, F.weak(e).y]) {
        const pitch = Math.atan2(y - eye.y, flat), dp = pitch - p.pitch, a = Math.hypot(dy, dp); if (a >= off) continue;
        if (F.wallDist(g, eye, F.aimDir(p.yaw + dy, pitch)) < flat - e.r) continue;
        off = a; best = { dy, dp, off: a, size: Math.atan2(e.r * 1.2, flat) };
      }
    }
    return best;
  }
  // 쏘는 동안: 이번에 돌릴 각도
  function pull(F, g, dt, power) { const q = power > 0 ? near(F, g, CONE) : null; if (!q) return null; const k = Math.min(1, dt * 4 * power); return { yaw: q.dy * k, pitch: q.dp * k }; }
  // 둘러보는 빠르기에 곱할 값. 적의 보이는 크기 안에서 가장 느리고, 두 배 벗어나면 1 이다
  function drag(F, g, power) { const q = power > 0 ? near(F, g, 0.3) : null; if (!q) return 1; const wide = Math.max(0.03, q.size), k = Math.max(0, Math.min(1, 2 - q.off / wide)); return 1 - Math.min(0.6, DRAG * power) * k * k * (3 - 2 * k); }

  const api = { POWER, near, pull, drag }; if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NF_FPS_AIM = api;
})(typeof window !== 'undefined' ? window : globalThis);
