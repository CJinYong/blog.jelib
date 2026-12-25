/* 최전선 조립 도구: 모서리를 깎은 도형, 금속·고무·발광을 한 번에 그리는 재질, 뼈대 하나로 묶은 모델 */
(function (root) {
  'use strict';
  const T = root.THREE;
  const lin = (hex) => new T.Color(hex).convertSRGBToLinear();
  const TAU = Math.PI * 2;

  /* ---------------- 도형: p 위치, n 법선, e 모서리(닳음), t 길이 방향 0~1, i 삼각형 ---------------- */
  const blank = () => ({ p: [], n: [], e: [], t: [], i: [] });
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  /* 세밀함: 도형은 적어 두기만 하고 합칠 때(build) 만든다. 그때의 허용 오차 E(m)에 맞춰 칸 수, 깎은 모서리, 자잘한 부품이 줄어든다. 0 이면 적힌 그대로다.
     E 를 화면 한 점의 크기에 맞추면 가까운 모양과 먼 모양이 바뀌어도 윤곽이 한 점 넘게 움직이지 않는다 */
  let E = 0;
  const lazy = (f) => (...a) => ({ f, a, e: -1, g: null });
  const now = () => performance.now();
  const made = (q) => { if (!q.f) return q; if (q.e !== E) { q.e = E; q.g = q.f(...q.a); } return q.g; };
  // 반지름 r, 각 a 인 호에 필요한 칸 수: 둥근 선과 꺾은 선이 E 넘게 벌어지지 않는다
  const arc = (r, a, n, min) => (E > 0 ? Math.min(n, Math.max(min, r > E ? Math.ceil(a / 2 / Math.acos(1 - E / r)) : min)) : n);
  // 꺾은 선에서 빼도 tol 넘게 벌어지지 않는 점을 솎아 낸다. 남는 점의 번호를 돌려준다
  function thin(P, tol) {
    const out = [0], go = (a, b) => {
      let far = 0, at = -1; const n = P[a].length, d = P[b].map((v, k) => v - P[a][k]), L = d.reduce((s, v) => s + v * v, 0) || 1e-12;
      for (let k = a + 1; k < b; k++) { let t = 0; for (let i = 0; i < n; i++) t += (P[k][i] - P[a][i]) * d[i]; t = Math.max(0, Math.min(1, t / L)); let e = 0; for (let i = 0; i < n; i++) { const q = P[k][i] - P[a][i] - d[i] * t; e += q * q; } if (e > far) { far = e; at = k; } }
      if (at > 0 && far > tol * tol) { go(a, at); go(at, b); } else out.push(b);
    }; go(0, P.length - 1); return out;
  }

  // 볼록한 면 하나. 법선 쪽이 앞이 되도록 도는 방향을 스스로 고른다
  function face(g, pts, nrm, e, ts) {
    const b = g.p.length / 3, many = Array.isArray(nrm[0]);
    let sum = [0, 0, 0];
    pts.forEach((q, k) => { const n = many ? nrm[k] : nrm; g.p.push(...q); g.n.push(...n); g.e.push(e || 0); g.t.push(ts ? ts[k] : 0.5); sum = [sum[0] + n[0], sum[1] + n[1], sum[2] + n[2]]; });
    for (let k = 1; k + 1 < pts.length; k++) {
      const c = cross(sub(pts[k], pts[0]), sub(pts[k + 1], pts[0]));
      if (Math.abs(c[0]) + Math.abs(c[1]) + Math.abs(c[2]) < 1e-12) continue;
      if (dot(c, sum) >= 0) g.i.push(b, b + k, b + k + 1); else g.i.push(b, b + k + 1, b + k);
    }
  }

  // 모서리를 깎은 상자. 면의 법선을 모서리까지 이어 둥글게 빛난다
  function box(w, h, d, bevel) {
    const g = blank(), H = [w / 2, h / 2, d / 2], c0 = Math.min(bevel == null ? Math.min(w, h, d) * 0.16 : bevel, Math.min(w, h, d) * 0.49), b = c0 < E ? 0 : c0;
    const P = (s, a) => s.map((v, k) => v * (H[k] - (k === a ? 0 : b))), N = (s, a) => [0, 1, 2].map((k) => (k === a ? s[k] : 0));
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
      const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => { const q = [0, 0, 0]; q[a] = s; q[(a + 1) % 3] = u; q[(a + 2) % 3] = v; return q; });
      face(g, c.map((q) => P(q, a)), N(c[0], a));
    }
    if (b > 0) {
      for (let c = 0; c < 3; c++) for (const u of [-1, 1]) for (const v of [-1, 1]) {
        const x = (c + 1) % 3, y = (c + 2) % 3, q = (m) => { const o = [0, 0, 0]; o[c] = m; o[x] = u; o[y] = v; return o; }, A = q(-1), B = q(1);
        face(g, [P(A, x), P(B, x), P(B, y), P(A, y)], [N(A, x), N(B, x), N(B, y), N(A, y)], 1);
      }
      for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const s = [x, y, z]; face(g, [0, 1, 2].map((a) => P(s, a)), [0, 1, 2].map((a) => N(s, a)), 1); }
    }
    return g;
  }

  // 옆모습 [[z, y], …] 을 좌우로 두께 w 만큼 밀어낸 판. 테두리는 bevel 만큼 깎는다
  function slab(outline, w, bevel, smooth) {
    const g = blank(), b0 = bevel == null ? 0.004 : bevel, b = b0 < E ? 0 : b0, V = (E > 0 ? thin([...outline, outline[0]], E / 2).slice(0, -1).map((k) => outline[k]) : outline).map((q) => new T.Vector2(q[0], q[1]));
    if (V.length < 3) return g;
    if (T.ShapeUtils.area(V) < 0) V.reverse();
    const n = V.length, en = V.map((q, k) => { const r = V[(k + 1) % n], dx = r.x - q.x, dy = r.y - q.y, l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; });
    const inner = V.map((q, k) => { const a = en[(k + n - 1) % n], c = en[k], m = Math.max(0.35, 1 + a[0] * c[0] + a[1] * c[1]); return new T.Vector2(q.x - (a[0] + c[0]) / m * b, q.y - (a[1] + c[1]) / m * b); });
    const tris = T.ShapeUtils.triangulateShape(inner, []);
    // 이웃한 변의 각이 완만하면 법선을 섞어 곡면처럼 보이게 한다
    const vn = (k, edge) => { const o = edge === k ? en[(k + n - 1) % n] : en[k], m = en[edge]; if (!smooth || o[0] * m[0] + o[1] * m[1] < smooth) return m; const l = Math.hypot(o[0] + m[0], o[1] + m[1]); return [(o[0] + m[0]) / l, (o[1] + m[1]) / l]; };
    const X = (x, q) => [x, q.y, q.x], h = w / 2;
    for (const s of [-1, 1]) {
      for (const t of tris) face(g, t.map((k) => X(s * h, inner[k])), [s, 0, 0]);
      if (b > 0) for (let k = 0; k < n; k++) { const j = (k + 1) % n, a = vn(k, k), c = vn(j, k); face(g, [X(s * h, inner[k]), X(s * h, inner[j]), X(s * (h - b), V[j]), X(s * (h - b), V[k])], [[s, 0, 0], [s, 0, 0], [0, c[1], c[0]], [0, a[1], a[0]]], 1); }
    }
    for (let k = 0; k < n; k++) { const j = (k + 1) % n, a = vn(k, k), c = vn(j, k); face(g, [X(-(h - b), V[k]), X(h - b, V[k]), X(h - b, V[j]), X(-(h - b), V[j])], [[0, a[1], a[0]], [0, a[1], a[0]], [0, c[1], c[0]], [0, c[1], c[0]]]); }
    return g;
  }

  // z 축 둘레로 돌린 통. 단면 [[반지름, z, 모서리?], …] 은 뒤(+z)에서 앞(-z)으로 적고, 안쪽 구멍은 되돌아오게 적는다
  function turn(lines, count, phase) {
    const profile = E > 0 && lines.length > 2 ? thin(lines.map((q) => [q[0], q[1]]), E / 2).map((k) => lines[k]) : lines, seg = arc(Math.max(...profile.map((q) => q[0])), TAU, count, Math.min(count, 4)), g = blank(), n = profile.length, sg = [];
    for (let k = 0; k + 1 < n; k++) { const dr = profile[k + 1][0] - profile[k][0], dz = profile[k + 1][1] - profile[k][1], l = Math.hypot(dr, dz) || 1; sg.push([-dz / l, dr / l]); }
    const nv = (k, s) => { const o = sg[s === k ? k - 1 : k], m = sg[s]; if (!o || o[0] * m[0] + o[1] * m[1] < 0.8) return m; const l = Math.hypot(o[0] + m[0], o[1] + m[1]); return [(o[0] + m[0]) / l, (o[1] + m[1]) / l]; };
    for (let s = 0; s + 1 < n; s++) {
      const A = profile[s], B = profile[s + 1], a = nv(s, s), b = nv(s + 1, s);
      for (let k = 0; k < seg; k++) {
        const u = (k / seg) * TAU + (phase || 0), v = ((k + 1) / seg) * TAU + (phase || 0), cu = Math.cos(u), su = Math.sin(u), cv = Math.cos(v), sv = Math.sin(v);
        face(g, [[A[0] * cu, A[0] * su, A[1]], [A[0] * cv, A[0] * sv, A[1]], [B[0] * cv, B[0] * sv, B[1]], [B[0] * cu, B[0] * su, B[1]]],
          [[a[0] * cu, a[0] * su, a[1]], [a[0] * cv, a[0] * sv, a[1]], [b[0] * cv, b[0] * sv, b[1]], [b[0] * cu, b[0] * su, b[1]]], B[2] || 0, [s / (n - 1), s / (n - 1), (s + 1) / (n - 1), (s + 1) / (n - 1)]);
      }
    }
    return g;
  }

  // 매개변수 곡면 f(u, v) → [x, y, z]. from 은 안쪽 점(법선이 그 반대쪽을 향한다)
  function surface(f, nu, nv, from) {
    const g = blank(), E = 1e-3;
    let flip = 0;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = f(u, v), vv = Math.min(1 - E, Math.max(E, v));
      const c = unit(cross(sub(f(u + E, vv), f(u - E, vv)), sub(f(u, Math.min(1, vv + E)), f(u, Math.max(0, vv - E)))));
      g.p.push(...p); g.n.push(...c); g.e.push(0); g.t.push(v);
      flip += dot(c, sub(p, from || [0, 0, 0]));
    }
    if (flip < 0) for (let k = 0; k < g.n.length; k++) g.n[k] *= -1;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
      if (flip < 0) g.i.push(a, c, b, b, c, d); else g.i.push(a, b, c, b, d, c);
    }
    return g;
  }
  // 극이 앞뒤(±X)에 있는 타원체. bump(방향, u, v) 로 반지름을 곱해 몸통 모양을 빚는다
  const blob = (rx, ry, rz, nu, nv, bump) => surface((u, v) => {
    const a = u * TAU, b = v * Math.PI, s = Math.sin(b), d = [Math.cos(b), s * Math.sin(a), s * Math.cos(a)], k = bump ? bump(d, u, v) : 1;
    return [d[0] * rx * k, d[1] * ry * k, d[2] * rz * k];
  }, arc(Math.max(ry, rz), TAU, nu || 14, bump ? 6 : 4), arc(Math.max(rx, ry, rz), Math.PI, nv || 10, bump ? 4 : 3));
  // 타원체 일부를 덮는 갑각판: 가장자리가 살짝 말려 들어간다. a: 앞뒤 각 범위, w: 좌우로 감싸는 각
  const plate = (rx, ry, rz, a0, a1, w, thick, nu, nv) => surface((u, v) => {
    const edge = Math.min(1, Math.min(u, 1 - u, v, 1 - v) * 7), lift = 1 + thick * Math.sqrt(Math.max(0, edge)) - thick * 0.5;
    const b = a0 + (a1 - a0) * v, a = Math.PI / 2 + (u - 0.5) * 2 * w * (0.75 + 0.25 * Math.sin(v * Math.PI)), s = Math.sin(b);
    return [Math.cos(b) * rx * lift, s * Math.sin(a) * ry * lift, s * Math.cos(a) * rz * lift];
  }, arc(Math.max(ry, rz), 2 * w, nu || 10, Math.min(nu || 10, 3)), arc(Math.max(rx, ry), a1 - a0, nv || 6, Math.min(nv || 6, 3)));
  // 점을 부드럽게 잇는 관(다리, 뿔, 촉수, 손가락). radii 는 점마다의 반지름
  function tube(points, radii, count, rows) {
    const g = blank(), n = points.length, R0 = rows || (n - 1) * 3, seg = arc(Math.max(...radii), TAU, count, 3), C = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    const at = (s) => { const x = Math.min(n - 1.0001, Math.max(0, s * (n - 1))), k = Math.floor(x), t = x - k, P = (j) => points[Math.max(0, Math.min(n - 1, j))]; return { p: [0, 1, 2].map((q) => C(P(k - 1)[q], P(k)[q], P(k + 1)[q], P(k + 2)[q], t)), r: radii[k] + (radii[k + 1] - radii[k]) * t }; };
    let S = Array.from({ length: R0 + 1 }, (_, j) => j / R0); if (E > 0 && R0 > 1) S = thin(S.map((s) => { const o = at(s); return [...o.p, o.r]; }), E * 0.7).map((k) => S[k]);
    const R = S.length - 1; let up = null;
    for (let j = 0; j <= R; j++) {
      const s = S[j], o = at(s), a = at(Math.max(0, s - 0.01)), b = at(Math.min(1, s + 0.01)), d = unit(sub(b.p, a.p)), L = Math.hypot(...sub(b.p, a.p)) || 1, slope = (b.r - a.r) / L;
      if (!up) up = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      const x = unit(cross(up, d)); up = unit(cross(d, x));
      for (let i = 0; i <= seg; i++) {
        const q = (i / seg) * TAU, c = Math.cos(q), e = Math.sin(q), m = [x[0] * c + up[0] * e, x[1] * c + up[1] * e, x[2] * c + up[2] * e];
        g.p.push(o.p[0] + m[0] * o.r, o.p[1] + m[1] * o.r, o.p[2] + m[2] * o.r); g.n.push(...unit([m[0] - d[0] * slope, m[1] - d[1] * slope, m[2] - d[2] * slope])); g.e.push(0); g.t.push(s);
      }
    }
    for (let j = 0; j < R; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1; g.i.push(a, b, c, b, d, c); }
    // 뭉툭한 양 끝을 막는다
    for (const [j, r] of [[0, radii[0]], [R, radii[n - 1]]]) if (r > 0.0005) {
      const o = at(j / R), a = at(j ? 0.97 : 0), b = at(j ? 1 : 0.03), d = unit(j ? sub(b.p, a.p) : sub(a.p, b.p)), base = g.p.length / 3, first = j * (seg + 1);
      g.p.push(...o.p.map((v, k) => v + d[k] * r * 0.45)); g.n.push(...d); g.e.push(0); g.t.push(j / R);
      for (let i = 0; i < seg; i++) if (j) g.i.push(first + i, first + i + 1, base); else g.i.push(first + i + 1, first + i, base);
    }
    return g;
  }
  // 면에 붙어 있는 세모꼴 골(기와). 면에 닿은 밑면은 없다. points 는 밑변 가운데를 지나는 점, w 는 밑변의 반, h 는 높이
  function rib(points, w, h) {
    const g = blank(), P = E > 0 && points.length > 2 ? thin(points, E * 0.7).map((k) => points[k]) : points, D = P.map((q, k) => unit(sub(P[Math.min(P.length - 1, k + 1)], P[Math.max(0, k - 1)]))), up = D.map((d) => unit([-d[0] * d[1], 1 - d[1] * d[1], -d[2] * d[1]])), X = D.map((d, k) => cross(d, up[k])), at = (k, x, y) => P[k].map((v, i) => v + X[k][i] * x * w + up[k][i] * y * h), nr = (k, s) => unit(X[k].map((v, i) => v * s * h + up[k][i] * w));
    for (const s of [-1, 1]) for (let k = 0; k + 1 < P.length; k++) face(g, [at(k, s, 0), at(k + 1, s, 0), at(k + 1, 0, 1), at(k, 0, 1)], [nr(k, s), nr(k + 1, s), up[k + 1], up[k]]);
    face(g, [at(0, -1, 0), at(0, 1, 0), at(0, 0, 1)], D[0].map((v) => -v)); return g;
  }
  const ring = (r, t, seg, n) => surface((u, v) => { const a = v * TAU, b = u * TAU, k = r + Math.cos(b) * t; return [Math.cos(a) * k, Math.sin(a) * k, Math.sin(b) * t]; }, arc(t, TAU, n || 5, 3), arc(r, TAU, seg || 20, 6));
  // 각진 보석. sides 각기둥의 위아래가 뾰족하다 (y 축)
  function gem(r, top, bottom, sides, waist) {
    const g = blank(), n = sides || 6, P = (k, y, q) => [Math.cos(k / n * TAU) * r * q, y, Math.sin(k / n * TAU) * r * q], w = waist > E ? waist : 0;
    for (let k = 0; k < n; k++) {
      for (const f of [[[0, top, 0], P(k, w, 1), P(k + 1, w, 1)], [P(k, w, 1), P(k + 1, w, 1), P(k + 1, -w, 0.92), P(k, -w, 0.92)], [[0, -bottom, 0], P(k, -w, 0.92), P(k + 1, -w, 0.92)]]) {
        const c = unit(cross(sub(f[1], f[0]), sub(f[2], f[0]))); if (!Number.isFinite(c[0])) continue;
        const mid = f.reduce((s, q) => [s[0] + q[0], s[1] + q[1], s[2] + q[2]], [0, 0, 0]);
        face(g, f, dot(c, [mid[0], mid[1] * 0.3, mid[2]]) < 0 ? c.map((v) => -v) : c, 0, f.map((q) => (q[1] + bottom) / (top + bottom)));
      }
    }
    return g;
  }

  /* ---------------- 합치기 ---------------- */
  // part: [도형, 표면, 위치, 회전, 크기, 뼈 번호]
  // 표면: { c 색, c2 끝 색(t 방향), k 두 색이 섞이는 치우침(1 넘으면 c 가 길게), m 금속, r 거칠기, g 발광 0~4, w 모서리 닳음, shade 아래쪽 그늘 }
  // e: 허용 오차(m). 이보다 작은 부품은 빼고 둥근 것은 칸을 줄인다
  // building 은 조금씩(yield 마다 쉬어도 된다), build 는 한 번에 만든다
  const whole = (it) => { let q; do q = it.next(); while (!q.done); return q.value; }; let ask = null;
  function build(parts, radius, e) { if (!ask) return whole(building(parts, radius, e)); const g = ask.g; if (g) { ask.g = null; return g; } ask.a = [parts, radius, e]; throw ask; }
  // 모형을 만드는 함수 f 를 조금씩 실행한다. f 안의 build 를 가로채 재료만 받아 두고, 나누어 만든 다음 f 를 다시 불러 건네준다
  function* slowly(f) { const q = { a: null, g: null }; ask = q; try { f(); return; } catch (e) { if (e !== q) throw e; } finally { ask = null; } q.g = yield* building(...q.a); ask = q; try { f(); } finally { ask = null; } }
  function* building(parts, radius, e) {
    // 부품마다 무게가 크게 다르므로(몸통 하나가 작은 부품 백 개만큼 든다) 개수가 아니라 걸린 시간을 보고 쉰다
    let back = E, t0 = now(); E = e || 0; let nv = 0, ni = 0; const list = [];
    for (const q of parts) {
      if (now() - t0 > 0.8) { E = back; yield; back = E; E = e || 0; t0 = now(); }
      const g = made(q[0]), scl = q[4], k3 = scl ? (Array.isArray(scl) ? scl : [scl, scl, scl]) : [1, 1, 1];
      if (E > 0) { // 화면에서 점보다 작을 부품. 빛나는 것은 더 오래 남긴다
        if (!g.size) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let k = 0; k < g.p.length; k++) { const v = g.p[k], i = k % 3; if (v < lo[i]) lo[i] = v; if (v > hi[i]) hi[i] = v; } g.size = [0, 1, 2].map((i) => Math.max(0, hi[i] - lo[i])); }
        const d = g.size.map((v, i) => v * Math.abs(k3[i])).sort((x, y) => y - x), lit = q[1].g > 0; if (d[0] < E * (lit ? 1.1 : 2) || d[1] < E * (lit ? 0.25 : 0.6)) continue;
      }
      list.push([g, q, k3]); nv += g.p.length / 3; ni += g.i.length;
    }
    E = back;
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), sf = new Uint8Array(nv * 4), bone = new Uint8Array(nv * 4), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    const m = new T.Matrix4(), eu = new T.Euler(); let o = 0, io = 0;
    for (const [g, [, s, at, rot, , b], [sx, sy, sz]] of list) {
      if (now() - t0 > 0.8) { yield; t0 = now(); }
      const R = m.makeRotationFromEuler(eu.set(...(rot || [0, 0, 0]))).elements, tx = at ? at[0] : 0, ty = at ? at[1] : 0, tz = at ? at[2] : 0, a = lin(s.c), z = s.c2 ? lin(s.c2) : a, count = g.p.length / 3, turned = sx * sy * sz < 0;
      const metal = (s.m || 0) * 255, rough = (s.r == null ? 0.6 : s.r) * 255, lit = Math.min(1, (s.g || 0) / 4) * 255, worn = (s.w == null ? 0.6 : s.w) * 255;
      for (let k = 0, i = 0, j = o * 3, q = o * 4; k < count; k++, i += 3, j += 3, q += 4) {
        let x = g.p[i] * sx, y = g.p[i + 1] * sy, w = g.p[i + 2] * sz;
        pos[j] = R[0] * x + R[4] * y + R[8] * w + tx; pos[j + 1] = R[1] * x + R[5] * y + R[9] * w + ty; pos[j + 2] = R[2] * x + R[6] * y + R[10] * w + tz;
        x = g.n[i] / sx; y = g.n[i + 1] / sy; w = g.n[i + 2] / sz; const l = Math.sqrt(x * x + y * y + w * w) || 1, ny = (R[1] * x + R[5] * y + R[9] * w) / l;
        nor[j] = (R[0] * x + R[4] * y + R[8] * w) / l; nor[j + 1] = ny; nor[j + 2] = (R[2] * x + R[6] * y + R[10] * w) / l;
        const t = s.k ? Math.pow(g.t[k], s.k) : g.t[k], c = s.shade ? 1 - s.shade * (0.5 - ny * 0.5) : 1;
        col[j] = (a.r + (z.r - a.r) * t) * c; col[j + 1] = (a.g + (z.g - a.g) * t) * c; col[j + 2] = (a.b + (z.b - a.b) * t) * c;
        sf[q] = metal; sf[q + 1] = rough; sf[q + 2] = lit; sf[q + 3] = g.e[k] * worn; bone[q] = b || 0;
      }
      for (let k = 0; k < g.i.length; k += 3) {
        const a = g.i[k], b = g.i[k + (turned ? 2 : 1)], c = g.i[k + (turned ? 1 : 2)], A = a * 3, B = b * 3, C = c * 3, p = g.p;
        // 한 점으로 모이는 곳(공의 양 끝)의 넓이 없는 삼각형은 뺀다
        const ux = p[B] - p[A], uy = p[B + 1] - p[A + 1], uz = p[B + 2] - p[A + 2], vx = p[C] - p[A], vy = p[C + 1] - p[A + 1], vz = p[C + 2] - p[A + 2], n1 = uy * vz - uz * vy, n2 = uz * vx - ux * vz, n3 = ux * vy - uy * vx;
        if (n1 * n1 + n2 * n2 + n3 * n3 < 1e-18) continue; idx[io++] = o + a; idx[io++] = o + b; idx[io++] = o + c;
      }
      o += count;
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(pos, 3)); out.setAttribute('normal', new T.BufferAttribute(nor, 3)); out.setAttribute('color', new T.BufferAttribute(col, 3));
    out.setAttribute('surf', new T.BufferAttribute(sf, 4, true)); out.setAttribute('skinIndex', new T.BufferAttribute(bone, 4)); out.setIndex(new T.BufferAttribute(idx.slice(0, io), 1));
    if (radius) out.boundingSphere = new T.Sphere(new T.Vector3(), radius);
    return out;
  }
  // 어떤 자리에서도 보이지 않는 삼각형을 뺀다. seen(ax, ay, az, bx, … cz, 첫 꼭짓점 번호) 이 거짓이면 뺀다
  const trim = (g, seen) => whole(trimming(g, seen));
  function* trimming(g, seen) {
    const P = g.attributes.position.array, I = g.index.array, keep = []; for (let k = 0; k < I.length; k += 3) { if (k % 1200 === 1197) yield; const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3; if (seen(P[a], P[a + 1], P[a + 2], P[b], P[b + 1], P[b + 2], P[c], P[c + 1], P[c + 2], I[k])) keep.push(I[k], I[k + 1], I[k + 2]); }
    // 옮겨 담는 일도 나누어 한다. 다 담은 뒤에 한꺼번에 갈아 끼우므로 쉬는 동안 그려도 모양이 깨지지 않는다
    yield; const map = new Int32Array(P.length / 3).fill(-1), from = [], to = []; for (const i of keep) if (map[i] < 0) { map[i] = from.length; from.push(i); } const n = from.length;
    for (const [name, { itemSize: s, array: src, normalized }] of Object.entries(g.attributes)) { yield; const a = new src.constructor(n * s); for (let i = 0, j = 0; i < n; i++) for (let k = 0, f = from[i] * s; k < s; k++) a[j++] = src[f + k]; to.push([name, a, s, normalized]); }
    yield; const idx = new (n > 65535 ? Uint32Array : Uint16Array)(keep.length); for (let k = 0; k < idx.length; k++) idx[k] = map[keep[k]];
    for (const [name, a, s, normalized] of to) g.setAttribute(name, new T.BufferAttribute(a, s, normalized)); g.setIndex(new T.BufferAttribute(idx, 1)); return g;
  }
  // 상자 [x0, y0, z0, x1, y1, z1] 안을 돌아다니는 눈에 한 번이라도 앞면이 보이는지
  const facing = ([x0, y0, z0, x1, y1, z1]) => (ax, ay, az, bx, by, bz, cx, cy, cz) => {
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    return Math.max(nx * x0, nx * x1) + Math.max(ny * y0, ny * y1) + Math.max(nz * z0, nz * z1) > nx * ax + ny * ay + nz * az;
  };
  const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;

  /* ---------------- 재질 ---------------- */
  // 이어 붙는 잡음 그림: r 얼룩, g 세포 무늬, b 긁힘, a 잔알갱이
  function* makeNoise() {
    const N = 128, d = new Uint8Array(N * N * 4);
    let seed = 77; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const L = Array.from({ length: 5 }, (_, k) => { const n = 4 << k; return { n, v: Float32Array.from({ length: n * n }, r) }; });
    const cells = Array.from({ length: 64 }, (_, k) => [((k % 8) + r()) * 16, (Math.floor(k / 8) + r()) * 16]);
    const cut = Array.from({ length: 34 }, () => { const a = (r() - 0.5) * 0.9 + (r() < 0.25 ? 1.3 : 0); return [r() * N, r() * N, Math.cos(a), Math.sin(a), 8 + r() * 34, r()]; });
    const wrap = (v) => v - Math.round(v / N) * N, s = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < N; y++) { if (y % 4 === 0) yield y / N; for (let x = 0; x < N; x++) {
      let f = 0, w = 0.5;
      for (const { n, v } of L) { const u = x / N * n, q = y / N * n, i = Math.floor(u), j = Math.floor(q), a = s(u - i), b = s(q - j), V = (p, o) => v[(o % n) * n + (p % n)]; f += w * ((V(i, j) * (1 - a) + V(i + 1, j) * a) * (1 - b) + (V(i, j + 1) * (1 - a) + V(i + 1, j + 1) * a) * b); w *= 0.55; }
      let d1 = 1e9, d2 = 1e9;
      for (const c of cells) { const e = Math.hypot(wrap(x - c[0]), wrap(y - c[1])); if (e < d1) { d2 = d1; d1 = e; } else if (e < d2) d2 = e; }
      let k = 0;
      for (const [cx, cy, ca, sa, len, pw] of cut) { const dx = wrap(x - cx), dy = wrap(y - cy), al = dx * ca + dy * sa, ac = Math.abs(-dx * sa + dy * ca); if (Math.abs(al) < len && ac < 1.1) k = Math.max(k, (1 - ac / 1.1) * (1 - Math.abs(al) / len) * (0.4 + pw * 0.6)); }
      d.set([Math.min(255, Math.max(0, ((f - 0.55) * 1.7 + 0.5) * 255)), Math.min(255, (d2 - d1) * 26), k * 255, 90 + r() * 165], (y * N + x) * 4);
    } }
    // 높이의 기울기를 따로 담아 두면 화면 칸 단위로 깨지지 않는 요철을 만들 수 있다
    const e = new Uint8Array(N * N * 4), hh = (x, y) => { const k = (((y + N) % N) * N + (x + N) % N) * 4; return (d[k] * 0.55 + d[k + 1] * 0.45 - d[k + 2] * 0.35) / 255; }, by = (v) => Math.max(0, Math.min(255, 127.5 + v * 510));
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) e.set([by(hh(x + 1, y) - hh(x - 1, y)), by(hh(x, y + 1) - hh(x, y - 1)), 0, 255], (y * N + x) * 4);
    [kit.noise, kit.slope] = [d, e].map((q) => { const t = new T.DataTexture(q, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; });
  }

  // 정점마다 뼈가 하나라서 행렬도 하나만 읽는다
  const SKIN = [['#include <skinbase_vertex>', '#ifdef USE_SKINNING\n mat4 boneMatX = getBoneMatrix(skinIndex.x);\n#endif'],
    ['#include <skinnormal_vertex>', '#ifdef USE_SKINNING\n objectNormal = (bindMatrixInverse * (boneMatX * vec4(objectNormal, 0.0))).xyz;\n#endif'],
    ['#include <skinning_vertex>', '#ifdef USE_SKINNING\n transformed = (bindMatrixInverse * (boneMatX * vec4(transformed, 1.0))).xyz;\n#endif']];
  const swap = (src, list) => { for (const [a, b] of list) { if (!src.includes(a)) console.warn('셰이더 조각 없음', a); src = src.replace(a, b); } return src; };

  // 셰이더 안에는 한글 주석을 넣지 않는다(일부 기기에서 거부). worn: 깎인 모서리의 칠이 벗겨져 금속이 드러나는 정도, hgt: 무늬 높이로 겉면을 울퉁불퉁하게
  const kit = { high: true, noise: null, slope: null, px: 0.0021, soft: false };
  /* 그림자 가장자리를 부드럽게 하려고 점마다 16번 읽지만, 대부분은 빛이나 그늘 한가운데다. 가로·세로 줄마다 하나씩 네 곳을 먼저 읽어 모두 같으면 거기서 끝낸다. 가장자리의 결과는 원래와 똑같다 */
  { const C = T.ShaderChunk, s = C.shadowmap_pars_fragment, at = s.indexOf('shadow = (', s.indexOf('SHADOWMAP_TYPE_PCF_SOFT')), end = s.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', at);
    const list = [[0, -1, 'g.y'], [2, 0, 'f.x'], [-1, 1, 'g.x'], [1, 2, 'f.y']], rest = [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 0, 'g.x'], [2, 1, 'f.x'], [1, -1, 'g.y'], [0, 2, 'f.y'], [-1, -1, 'g.x * g.y'], [2, -1, 'f.x * g.y'], [-1, 2, 'g.x * f.y'], [2, 2, 'f.x * f.y']], tap = ([x, y]) => `texture2DCompare( shadowMap, uv + vec2( ${x}.0, ${y}.0 ) * texelSize, shadowCoord.z )`;
    if (at > 0 && end > at) C.shadowmap_pars_fragment = s.slice(0, at) + `vec4 q4 = vec4( ${list.map(tap).join(', ')} ); shadow = dot( q4, vec4( 0.25 ) );
			if ( shadow > 0.1 && shadow < 0.9 ) { vec2 g = 1.0 - f; shadow = ( dot( q4, vec4( ${list.map((q) => q[2]).join(', ')} ) ) + ${rest.map((q) => tap(q) + (q[2] ? ' * ' + q[2] : '')).join(' + ')} ) * ( 1.0 / 9.0 ); }
		` + s.slice(end); }
  /* 주변 반사 그림은 기기가 이웃 점을 섞어 줄 수 없는 형식(RGBE)이라 한 번 비출 때 네 번씩 읽는다. 섞을 수 있는 형식으로 옮겨 두면(NF_WORLD) 한 번만 읽는다 */
  const ENV = T.ShaderChunk.cube_uv_reflection_fragment, softEnv = () => { const a = ENV.indexOf('vec3 tl ='), b = ENV.indexOf('return mix( tm, bm, f.y );'); return a > 0 && b > a ? ENV.slice(0, a) + 'return texture2D( envMap, uv + f * texelSize ).rgb;' + ENV.slice(b + 26) : ENV; };
  // 모양의 단계마다 허용 오차(m). px 는 1 m 앞에서 화면 한 점의 크기(화질이 낮으면 크게 잡는다). 경계에서 왔다 갔다 하지 않게 조금 버틴다
  const STEPS = [0, 0.016, 0.034, 0.075, 0.16, 0.34, 0.7];
  kit.level = (dist, now, max) => { let n = 0; for (let k = 1; k <= (max || 3); k++) if (dist * kit.px > STEPS[k] * (now >= k ? 0.9 : 1.04)) n = k; return n; };
  // 저화질에서 반사 그림 대신 쓰는 하늘색 세 가지(위, 지평선, 땅)
  const air = { uSkyUp: { value: new T.Color() }, uSkyMid: { value: new T.Color() }, uSkyLow: { value: new T.Color() } };
  kit.sky = (up, mid, low) => { air.uSkyUp.value.copy(lin(up)); air.uSkyMid.value.copy(lin(mid)); air.uSkyLow.value.copy(lin(low)); };
  /* 셰이더 미리 준비하기. roots 아래의 재질을 모두 기기에 맡겨 두기만 하고(yield 0), 끝날 때까지 물어보며 기다린다(yield 'wait'). 기기가 여러 개를 함께 준비하고, 그동안 화면이 멈추지 않는다.
     three.js 는 맡기자마자 결과를 물어 그 자리에서 멈추므로, 그 물음(ACTIVE_UNIFORMS)만 막아 첫 단계에서 빠져나온다. 준비 상태를 알려 주지 않는 기기에서는 맡긴 일을 다 받아 갔는지로 대신한다.
     userData.flat 이 켜진 물체는 화면이 아니라 그림판(무늬, 그림자)에 그리는 것이다. env 는 장면의 주변 반사.
     swap(켤지) 을 넘기면 지금과 다른 화질의 셰이더를 준비한다. 재질 하나를 맡기는 동안에만 그 화질로 바꾸고, 그리고 있는 장면의 조명 상태는 건드리지 않는다 */
  const WAIT = {}, DONE = 0x91B1; let flat = null;
  kit.compile = function* (renderer, stage, camera, roots, env, swap) {
    const scene = swap ? Object.create(stage) : stage;
    const gl = renderer.getContext(), ask = gl.getProgramParameter, many = gl.getExtension('KHR_parallel_shader_compile'), jobs = new Map(), check = renderer.debug.checkShaderErrors, before = new Set(renderer.info.programs), known = new Set(renderer.info.programs.map((p) => p.program)), own = Object.prototype.hasOwnProperty.call(gl, 'getProgramParameter');
    for (const r of roots) r.traverse((o) => { const m = o.material, k = m && m.uuid + (o.isInstancedMesh ? (o.instanceColor ? 'c' : 'i') : ''); if (m && !jobs.has(k) && (!swap || m.isMeshStandardMaterial || m.isMeshPhongMaterial || o.userData.sample)) jobs.set(k, o); });
    flat = flat || new T.WebGLRenderTarget(1, 1);
    for (const o of jobs.values()) {
      // 잠깐 이 장면에 이 물체만 있는 것처럼 꾸민다. 장면 자체를 써야 조명 수가 첫 그림자까지 똑같이 맞는다
      const on = !!o.userData.flat, { fog, environment } = scene, at = renderer.getRenderTarget(); scene.traverse = (f) => f(o); if (on) scene.fog = scene.environment = null; else if (env !== undefined) scene.environment = env;
      renderer.setRenderTarget(on ? flat : null); renderer.debug.checkShaderErrors = false; gl.getProgramParameter = (p, q) => { if (q === gl.ACTIVE_UNIFORMS && !known.has(p)) throw WAIT; return ask.call(gl, p, q); };
      if (swap) swap(true);
      try { renderer.compile(scene, camera); } catch (e) { if (e !== WAIT) throw e; } finally { if (own) gl.getProgramParameter = ask; else delete gl.getProgramParameter; renderer.debug.checkShaderErrors = check; renderer.setRenderTarget(at); delete scene.traverse; scene.fog = fog; scene.environment = environment; if (swap) { swap(false); o.material.needsUpdate = true; } }
      yield 0;
    }
    const list = renderer.info.programs.filter((p) => !before.has(p)), taken = list.length ? fence(renderer) : null; kit.keep(renderer);
    if (many) while (!gl.isContextLost() && list.some((p) => p.program && !gl.getProgramParameter(p.program, DONE))) yield 'wait'; else while (taken && !taken()) yield 'wait';
    if (check && !gl.isContextLost()) for (const p of list) if (p.program && !gl.getProgramParameter(p.program, gl.LINK_STATUS)) console.error('셰이더 오류', p.name, gl.getProgramInfoLog(p.program));
  };
  /* 기기에 오래 걸리는 그리기 fn 을 맡긴다. 밀린 채로 계속 맡기면 화면이 통째로 멈추므로 앞에 맡긴 것이 끝날 때까지 기다렸다가(yield -k) 맡긴다. run.hurry 이면 기다리지 않는다 */
  kit.fence = fence; let doing = () => true; function fence(renderer) { const gl = renderer.getContext(); if (!gl.fenceSync || gl.isContextLost()) return () => true; const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); let done = false; return () => { if (!done && (gl.isContextLost() || gl.getSyncParameter(f, gl.SYNC_STATUS) === gl.SIGNALED)) { done = true; gl.deleteSync(f); } return done; }; }
  kit.idle = () => doing(); kit.heavy = function* (renderer, run, k, fn) { while (!run.hurry && !doing()) yield -k; const r = fn(); if (!run.hurry) { doing = fence(renderer); yield k; } return r; };
  /* 처음 그려 보기. 셰이더는 준비가 끝난 뒤에도 처음 쓰는 순간 기기 안에서 마무리하고 모양과 무늬를 올리느라 길게 멈춘다. 같은 재질끼리 한 번씩, 화면 구석 몇 점에만 그려 두어 그 시간을 나눈다.
     target: 그릴 그림판(없으면 화면). shade 가 켜져 있으면 먼저 그림자만 한 번 그린다 */
  const touched = new WeakSet();
  kit.touch = function* (renderer, scene, camera, target, objects, shade, run) {
    const groups = new Map(), sm = renderer.shadowMap, away = new T.PerspectiveCamera(1, 1, 0.1, 0.2); away.position.y = -1e4; away.updateMatrixWorld(); let n = 0, tiny = null; if (target) { tiny = target.clone(); tiny.setSize(8, 8); } // 같은 형식의 작은 그림판
    for (const o of objects) { const at = o.geometry && o.geometry.attributes.position; if (touched.has(o) || !at || !at.count || o.userData.shade) continue; touched.add(o); const m = o.material, k = m && (m.type === 'ShaderMaterial' ? m.fragmentShader : m.type + (m.customProgramCacheKey ? m.customProgramCacheKey() : '')) + (o.isInstancedMesh ? 'i' : '') + (m && m.map ? 'm' : ''); if (m) groups.has(k) ? groups.get(k).push(o) : groups.set(k, [o]); }
    const draw = (list, cam, shade) => {
      const all = scene.children, hook = scene.onBeforeRender, at = renderer.getRenderTarget(), was = list.map((o) => [o.visible, o.frustumCulled, o.children]), swap = [];
      const none = list.map((o) => (o.isInstancedMesh ? [o, 'count'] : [o.geometry, 'instanceCount'])).filter(([o, k]) => o && o[k] === 0); for (const [o, k] of none) o[k] = 1; // 아직 하나도 놓이지 않은 무리는 three.js 가 그리지 않아 준비가 안 된다. 잠깐 하나 있는 것으로 친다
      scene.children = [...all.filter((q) => q.isLight), ...list]; if (!shade) for (const o of list) { o.visible = true; o.frustumCulled = false; o.children = swap; } scene.autoUpdate = false; scene.onBeforeRender = () => {}; sm.autoUpdate = !!shade;
      if (!tiny) { renderer.setScissor(0, 0, 8, 8); renderer.setScissorTest(true); }
      try { renderer.setRenderTarget(tiny); renderer.render(scene, cam); } finally {
        if (!tiny) renderer.setScissorTest(false);
        renderer.setRenderTarget(at); scene.children = all; scene.autoUpdate = true; scene.onBeforeRender = hook; sm.autoUpdate = true; list.forEach((o, i) => { [o.visible, o.frustumCulled, o.children] = was[i]; }); for (const [o, k] of none) o[k] = 0;
      }
    };
    try {
      if (shade) yield* kit.heavy(renderer, run || {}, 0.01, () => draw(objects.filter((o) => o.frustumCulled || !o.visible), away, true));
      for (const list of groups.values()) yield* kit.heavy(renderer, run || {}, ++n / groups.size, () => draw(list, camera));
    } finally { if (tiny) tiny.dispose(); }
  };
  // 한 번 준비한 셰이더는 쓰는 물체가 없어져도 남겨 둔다. 전장을 다시 고르거나 화질을 되돌릴 때 끊기지 않는다
  kit.keep = (renderer) => { for (const p of renderer.info.programs) if (!p.kept) { p.kept = true; p.usedTimes++; } };
  // 비스듬한 면의 무늬를 몇 번 겹쳐 읽을지 바꾼다(많을수록 또렷하고 느리다). 이미 올린 그림도 다시 보내지 않고 바꾼다
  kit.filter = (renderer, t, n) => {
    const ext = renderer.extensions.get('EXT_texture_filter_anisotropic'), gl = renderer.getContext(), id = renderer.properties.get(t).__webglTexture; t.anisotropy = n; if (!ext || !id) return;
    renderer.state.activeTexture(gl.TEXTURE0); renderer.state.bindTexture(gl.TEXTURE_2D, id); gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, Math.max(1, Math.min(n, renderer.capabilities.getMaxAnisotropy())));
  };
  // 공용 잡음 그림을 만든다. steps 는 조금씩, prepare 는 한 번에
  let noisy = null; kit.steps = () => (noisy = noisy || makeNoise()); const prepare = () => { if (!kit.noise) for (const _ of kit.steps()); };
  // 세 방향에서 읽은 기울기로 법선을 기울인다. pos: 무늬 좌표(varying), w: 방향별 비중, k: 무늬 크기와 깊이
  const BUMP = (pos, w, k) => `{
      vec3 bq = ${pos} * ${k}.x; vec2 sa = texture2D(uSlope, bq.zy).rg - 0.5, sb = texture2D(uSlope, bq.xz).rg - 0.5, sc = texture2D(uSlope, bq.xy).rg - 0.5;
      vec3 gr = (${w}.x * vec3(0.0, sa.y, sa.x) + ${w}.y * vec3(sb.x, 0.0, sb.y) + ${w}.z * vec3(sc.x, sc.y, 0.0)) * 32.0 * ${k}.x * ${k}.y; vec2 dH = vec2(dot(gr, dFdx(${pos})), dot(gr, dFdy(${pos})));
      vec3 sp = -vViewPosition, sx = dFdx(sp), sy = dFdy(sp), ga = cross(sy, normal), gb = cross(normal, sx); float dt = dot(sx, ga) * faceDirection;
      normal = normalize(abs(dt) * normal - sign(dt) * (dH.x * ga + dH.y * gb));
    }`;
  // 무리로 그릴 때의 정점 계산: 뼈 행렬 세 줄을 그림 한 장에서 읽는다. 자리·기울기는 행렬에 다 들어 있고, 하나마다 다른 빛은 정점 값으로 받는다
  const MANY = `uniform highp sampler2D uBones; attribute vec4 skinIndex; attribute vec4 iA; attribute vec4 iB; attribute vec4 iC;
vec4 bx, by, bz; void readBone(){ int k = int(iA.x + skinIndex.x + 0.5); ivec2 q = ivec2((k % 128) * 3, k / 128); bx = texelFetch(uBones, q, 0); by = texelFetch(uBones, q + ivec2(1, 0), 0); bz = texelFetch(uBones, q + ivec2(2, 0), 0); }\n`,
    PLACE = 'transformed = vec3(dot(bx, vec4(transformed, 1.0)), dot(by, vec4(transformed, 1.0)), dot(bz, vec4(transformed, 1.0)));', bonesTex = { value: null };
  // opt: { skin, many 무리로 그림, rim 테두리 빛, scale 무늬 크기, bump 무늬 깊이(m), dissolve }
  function material(opt) {
    prepare();
    const o = Object.assign({ scale: 2, bump: 0.01 }, opt);
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, skinning: !!o.skin, envMapIntensity: o.env == null ? 1 : o.env });
    const u = m.userData.u = { uNoise: { value: kit.noise }, uSlope: { value: kit.slope }, uRim: { value: lin(o.rim || '#000000') }, uFlash: { value: new T.Vector4(1, 1, 1, 0) }, uGone: { value: 0 }, uEdge: { value: lin(o.edge || '#ff8a3a') }, uPower: { value: 1 }, uThin: { value: 0 }, uDetail: { value: new T.Vector2(o.scale, o.bump) } };
    if (o.many) { o.dissolve = o.rim = true; u.uBones = bonesTex; } const key = `kit:${o.dissolve ? 1 : 0}:${o.rim ? 1 : 0}:${o.many ? 1 : 0}`;
    m.customProgramCacheKey = () => key + (kit.high ? 'h' : 'l');
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u, air);
      const head = (kit.high ? '#define HQ\n' : '') + (o.rim ? '#define RIM\n' : '') + (o.dissolve ? '#define GONE\n' : '');
      const own = o.many ? 'varying vec4 vFx;\nvarying vec4 vFlash;\nvarying vec2 vFx2;\n' : '';
      sh.vertexShader = 'attribute vec4 surf;\nvarying vec4 vSurf;\nvarying vec3 vOP;\nvarying vec3 vON;\n' + own + (o.many ? MANY : '') + swap(sh.vertexShader, o.many ? [['#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n readBone(); objectNormal = vec3(dot(bx.xyz, objectNormal), dot(by.xyz, objectNormal), dot(bz.xyz, objectNormal));'],
        ['#include <begin_vertex>', '#include <begin_vertex>\n vSurf = surf; vOP = position; vON = normal; vFx = vec4(iB.rgb, iA.y); vFlash = iC; vFx2 = iA.zw; ' + PLACE]] : [...SKIN, ['#include <begin_vertex>', '#include <begin_vertex>\n vSurf = surf; vOP = position; vON = normal;']]);
      sh.fragmentShader = head + 'varying vec4 vSurf;\nvarying vec3 vOP;\nvarying vec3 vON;\nuniform sampler2D uNoise;\nuniform sampler2D uSlope;\n' + own + (o.many ? '#define uRim vFx.rgb\n#define uGone vFx.a\n#define uFlash vFlash\n#define uPower vFx2.x\n#define uThin vFx2.y\n' : 'uniform vec3 uRim;\nuniform vec4 uFlash;\nuniform float uGone;\nuniform float uPower;\nuniform float uThin;\n') + 'uniform vec3 uEdge;\nuniform vec2 uDetail;\nuniform vec3 uSkyUp;\nuniform vec3 uSkyMid;\nuniform vec3 uSkyLow;\n' + swap(sh.fragmentShader, [
        ...(kit.soft ? [['#include <cube_uv_reflection_fragment>', softEnv()]] : []),
        ['#include <color_fragment>', `#include <color_fragment>
  float glowK = vSurf.z * 4.0, worn = 0.0, edgeK = 0.0;
  vec4 nz = vec4(0.5);
  if (uThin > 0.0) { float seeK = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 1.6); if (fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) < uThin * (1.0 - seeK)) discard; }
  #if defined(HQ) || defined(GONE)
  #ifndef HQ
    if (uGone > 0.0) {
  #else
    {
  #endif
      vec3 op = vOP * uDetail.x, kq = pow(abs(vON), vec3(4.0)); kq /= kq.x + kq.y + kq.z + 1e-5;
      nz = texture2D(uNoise, op.zy) * kq.x + texture2D(uNoise, op.xz) * kq.y + texture2D(uNoise, op.xy) * kq.z;
      #ifdef GONE
        float gone = nz.r * 0.8 + nz.g * 0.2;
        if (uGone > 0.0) { if (gone < uGone * 1.1 - 0.05) discard; edgeK = smoothstep(0.12, 0.0, gone - uGone * 1.1 + 0.05); }
      #endif
    }
  #endif
  #ifdef HQ
    worn = vSurf.w * (0.30 + 0.70 * smoothstep(0.62, 0.30, nz.r));
    worn = max(worn, nz.b * 0.22 * vSurf.x);
    diffuseColor.rgb *= 0.80 + 0.40 * nz.r;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.46, 0.47, 0.50), worn * 0.7);
  #else
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.40), vSurf.w * 0.35);
  #endif`],
        ['#include <roughnessmap_fragment>', `float roughnessFactor = vSurf.y;
  #ifdef HQ
    roughnessFactor = clamp(roughnessFactor + (nz.r - 0.5) * 0.28 + (nz.a - 0.67) * 0.12 - worn * 0.18, 0.07, 1.0);
  #endif`],
        ['#include <metalnessmap_fragment>', 'float metalnessFactor = max(vSurf.x, worn * 0.8);'],
        ['#include <emissivemap_fragment>', `#ifdef HQ
    vec3 kw = pow(abs(vON), vec3(4.0)); kw /= kw.x + kw.y + kw.z + 1e-5;
    ${BUMP('vOP', 'kw', 'uDetail')}
  #else
    vec3 eye = normalize(vViewPosition), upV = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz; float ry = dot(reflect(-eye, normal), upV), fz = pow(1.0 - saturate(dot(eye, normal)), 4.0);
    vec3 airC = mix(uSkyLow, mix(uSkyMid, uSkyUp, smoothstep(0.05, 0.8, ry)), smoothstep(-0.35, 0.05, ry)) + uSkyMid * 2.2 * smoothstep(0.62, 0.85, ry) * (1.0 - roughnessFactor);
    totalEmissiveRadiance += airC * (mix(vec3(0.04), diffuseColor.rgb, metalnessFactor) + fz * 0.25 * (1.0 - roughnessFactor)) * (1.25 - roughnessFactor * 0.45);
  #endif
  totalEmissiveRadiance += diffuseColor.rgb * glowK * uPower; diffuseColor.rgb *= 1.0 - min(1.0, glowK);
  #ifdef RIM
    totalEmissiveRadiance += uRim * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.6);
  #endif
  totalEmissiveRadiance += uFlash.rgb * uFlash.a + uEdge * edgeK * 5.0;
  if (uFlash.a > 1.5) { totalEmissiveRadiance = uFlash.rgb * (0.12 + pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0)); diffuseColor.rgb = vec3(0.0); metalnessFactor = 0.0; roughnessFactor = 1.0; }`],
      ]);
    };
    return m;
  }
  let depthMat = null;
  function depth() {
    if (!depthMat) { depthMat = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, skinning: true }); depthMat.onBeforeCompile = (sh) => { sh.vertexShader = swap(sh.vertexShader, [SKIN[0], SKIN[2]]); }; }
    return depthMat;
  }

  let depthHerd = null;
  function depthMany() {
    if (!depthHerd) { depthHerd = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); depthHerd.side = T.BackSide; depthHerd.onBeforeCompile = (sh) => { sh.uniforms.uBones = bonesTex; sh.vertexShader = MANY + swap(sh.vertexShader, [['#include <begin_vertex>', '#include <begin_vertex>\n readBone(); ' + PLACE]]); }; }
    return depthHerd;
  }

  // 뼈대로 묶은 모델: 움직이는 부품이 많아도 한 번에 그린다. bones: [[이름, 부모 이름|null, 위치, 회전?], …]
  function rig(geometry, bones, mat, shadow) {
    const list = [], by = {};
    for (const [name, parent, at, rot] of bones) { const b = new T.Bone(); b.position.set(...(at || [0, 0, 0])); if (rot) b.rotation.set(...rot); b.userData.home = b.position.clone(); by[name] = b; list.push(b); if (parent) by[parent].add(b); }
    const mesh = new T.SkinnedMesh(geometry, mat);
    for (const [name, parent] of bones) if (!parent) mesh.add(by[name]);
    mesh.bind(new T.Skeleton(list, list.map(() => new T.Matrix4())), new T.Matrix4());
    if (shadow) { mesh.castShadow = true; mesh.customDepthMaterial = depth(); }
    return { mesh, bones: by, material: mat };
  }

  /* ---------------- 무리: 같은 종류·같은 단계의 모델을 한 번에 그린다 ----------------
     모델은 뼈와 값(u)만 갖고, 장면에 붙어 있는 동안 매 화면 여기서 모아 그린다. 뼈 행렬은 그림 한 장에 이어 적고, 하나마다 다른 테두리 빛·번쩍임·녹아내림과 비쳐 보임(uThin 0~1, 윤곽만 남는다)은 정점 값으로 보낸다.
     화면 밖에 있는 것은 빼고, 그림자는 그림자용 단계로 따로 모은다 */
  const MAX = 96, herd = { scene: null, kinds: new Map(), all: [], data: null, on: true };
  function herdMesh(kind, n, shade) {
    const base = kind.shape(n), g = new T.InstancedBufferGeometry(), buf = new T.InstancedInterleavedBuffer(new Float32Array(MAX * 12), 12, 1); buf.setUsage(T.DynamicDrawUsage); g.setIndex(base.index);
    for (const k of shade ? ['position', 'skinIndex'] : ['position', 'normal', 'color', 'surf', 'skinIndex']) g.setAttribute(k, base.attributes[k]); ['iA', 'iB', 'iC'].forEach((k, i) => g.setAttribute(k, new T.InterleavedBufferAttribute(buf, 4, i * 4))); g.instanceCount = 0;
    const m = new T.Mesh(g, kind.mat); m.name = kind.key + n; m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; if (shade) { m.castShadow = m.userData.shade = true; m.customDepthMaterial = depthMany(); } herd.scene.add(m); return { m, buf, n: 0 };
  }
  const put = (slot, v) => { if (slot.n >= MAX) return; const a = slot.buf.array, o = slot.n++ * 12, u = v.u, r = u.uRim.value, f = u.uFlash.value; a[o] = v.herd.first; a[o + 1] = u.uGone.value; a[o + 2] = u.uPower.value; a[o + 3] = u.uThin.value; a[o + 4] = r.r; a[o + 5] = r.g; a[o + 6] = r.b; a[o + 8] = f.x; a[o + 9] = f.y; a[o + 10] = f.z; a[o + 11] = f.w; };
  /* 화면에 걸치는지: look(카메라) 으로 눈을 맞추고 light(해의 자리) 로 빛을 정한 뒤, 상자 [x0, y0, z0, x1, y1, z1] 을 sees 에 묻는다. shade 이면 그림자가 땅까지 뻗는 자리를 함께 본다(그림자는 두 장면에 한 번 그리기도 하므로 넉넉히 잡는다).
     코앞의 큰 물체도 그림자가 등 뒤에만 지면 그릴 까닭이 없다. 보이는 것은 하나도 달라지지 않는다 */
  const frus = new T.Frustum(), pv = new T.Matrix4(), ball = new T.Sphere(), ray = new T.Vector3(0, -1, 0), MARGIN = 2, DEEP = 6;
  kit.look = (camera) => { frus.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); };
  kit.light = ([x, y, z]) => { ray.set(-x, -y, -z).normalize(); };
  const sees = kit.sees = (b, shade) => {
    const t = shade ? (b[4] + DEEP) / Math.max(0.1, -ray.y) : 0, m = shade ? MARGIN : 0;
    for (let i = 0; i < 6; i++) { const p = frus.planes[i], n = p.normal; if (p.constant + (n.x > 0 ? b[3] : b[0]) * n.x + (n.y > 0 ? b[4] : b[1]) * n.y + (n.z > 0 ? b[5] : b[2]) * n.z + (shade ? Math.max(0, t * (n.x * ray.x + n.y * ray.y + n.z * ray.z)) : 0) < -m) return false; }
    return true;
  }, room = [0, 0, 0, 0, 0, 0], around = ({ x, y, z }, r) => { room[0] = x - r; room[1] = y - r; room[2] = z - r; room[3] = x + r; room[4] = y + r; room[5] = z + r; return room; };
  function gather(shadows, camera) {
    if (!herd.data) { herd.data = new T.DataTexture(new Float32Array(384 * 4 * 6), 384, 6, T.RGBAFormat, T.FloatType); bonesTex.value = herd.data; }
    for (const k of herd.kinds.values()) for (const s of k.slots) if (s) s.n = 0;
    kit.look(camera); let n = 0, d = herd.data.image.data;
    for (const v of herd.all) {
      if (!v.root.parent || !v.root.visible) continue; const h = v.herd, k = h.kind, e = v.root.matrixWorld.elements, s = Math.sqrt(e[4] * e[4] + e[5] * e[5] + e[6] * e[6]); ball.center.set(e[4] * k.mid + e[12], e[5] * k.mid + e[13], e[6] * k.mid + e[14]); ball.radius = k.radius * s;
      const seen = frus.intersectsSphere(ball), cast = shadows && v.mesh.castShadow && sees(around(ball.center, ball.radius), true); v.seen = seen; if (!seen && !cast) continue;
      if ((n + h.list.length) * 12 > d.length) { const q = new Float32Array(d.length * 2); q.set(d); herd.data.image = { data: q, width: 384, height: q.length / 1536 }; d = q; }
      h.first = n; for (const b of h.list) { const m = b.matrixWorld.elements, o = n++ * 12; d[o] = m[0]; d[o + 1] = m[4]; d[o + 2] = m[8]; d[o + 3] = m[12]; d[o + 4] = m[1]; d[o + 5] = m[5]; d[o + 6] = m[9]; d[o + 7] = m[13]; d[o + 8] = m[2]; d[o + 9] = m[6]; d[o + 10] = m[10]; d[o + 11] = m[14]; }
      if (seen) put(k.slots[v.level] || (k.slots[v.level] = herdMesh(k, v.level)), v);
      if (cast) { const q = Math.max(v.level, Math.min(k.max, v.near < 7 ? 2 : v.near < 13 ? 3 : 4)), at = 10 + q; put(k.slots[at] || (k.slots[at] = herdMesh(k, q, true)), v); }
    }
    herd.data.needsUpdate = true;
    for (const k of herd.kinds.values()) k.slots.forEach((s, i) => { s.m.geometry.instanceCount = s.n; s.m.visible = s.n > 0 && i < 10; if (s.n) { s.buf.updateRange.count = s.n * 12; s.buf.needsUpdate = true; } });
  }
  // 그림자를 그리는 동안에만 그림자용 모양을 켠다
  kit.herdShadow = (on) => { for (const k of herd.kinds.values()) k.slots.forEach((s, i) => { if (i >= 10) s.m.visible = on && s.n > 0; }); };
  /* 틈틈이 만들어 둘 모양들. 적은 멀리서 나타나므로 먼 모양부터 만든다. all 이 거짓이면 처음 보일 때 쓰는 두 단계만. 부를 때마다 짧게 일한다. 남은 것이 없으면 false */
  kit.todo = [[], [], [], [], []]; let growing = null; kit.shapeNext = (all) => { if (growing) { if (growing.next().done) growing = null; return true; } for (const n of all ? [2, 3, 1, 4, 0] : [2, 3]) if (kit.todo[n].length) { growing = slowly(kit.todo[n].shift()); return true; } return false; };
  // 자리만 지키는 빈 모양. 정점 색이 있는 척해야 진짜 모양과 같은 셰이더가 된다
  kit.stub = () => { const g = new T.BufferGeometry(); g.setAttribute('color', new T.BufferAttribute(new Float32Array(0), 3)); return g; };
  // 셰이더를 미리 준비할 때 쓰는 본보기: 무리, 무리의 그림자, 보통 그림자
  kit.samples = () => { const g = kit.stub(), d = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); d.side = T.BackSide; return [material({ many: true, rim: '#000000' }), depthMany(), d].map((m, i) => { const q = new T.Mesh(g, m); q.userData.flat = i > 0; return q; }); };
  // 종류를 등록만 하고 싶을 때 만든 모델을 무리에서 뺀다
  kit.forget = (v) => { const i = herd.all.indexOf(v); if (i >= 0) herd.all.splice(i, 1); };
  // 무리로 그릴 장면을 정한다. 할 수 없는 기기(WebGL 1)에서는 하나씩 그린다
  kit.herd = (renderer, scene) => { herd.scene = scene; herd.on = renderer.capabilities.isWebGL2 && renderer.capabilities.floatVertexTextures; if (herd.on) scene.onBeforeRender = (r, s, camera) => gather(r.shadowMap.enabled && (r.shadowMap.autoUpdate || r.shadowMap.needsUpdate), camera); };
  /* 모델 하나. key 가 같으면 함께 그린다.
     o: { bones: [[이름, 부모, 위치, 회전?], …], shape(단계) → build 결과, look: material 의 opt, max: 가장 간단한 단계(기본 3), radius·mid: 감싸는 공의 반지름과 높이, shadow } */
  function model(key, o) {
    const max = o.max || 3, last = () => (kit.high ? max : max + 1), group = new T.Group(); let v; // 저화질은 한 단계 더 간단해진다
    if (herd.on && herd.scene) {
      let k = herd.kinds.get(key); if (!k) for (let n = 0; n <= 4; n++) kit.todo[n].push(() => n <= last() && o.shape(n)); if (!k) herd.kinds.set(key, k = { key, max, shape: o.shape, mat: material(Object.assign({}, o.look, { many: true })), slots: [], radius: o.radius || 4, mid: o.mid == null ? 1.5 : o.mid });
      const list = [], by = {}; for (const [name, parent, at, rot] of o.bones) { const b = new T.Object3D(); b.position.set(...(at || [0, 0, 0])); if (rot) b.rotation.set(...rot); b.userData.home = b.position.clone(); by[name] = b; list.push(b); (parent ? by[parent] : group).add(b); }
      v = { root: group, mesh: { castShadow: o.shadow !== false }, bones: by, herd: { list, kind: k, first: 0 }, seen: true, u: { uRim: { value: lin((o.look && o.look.rim) || '#000000') }, uFlash: { value: new T.Vector4(1, 1, 1, 0) }, uGone: { value: 0 }, uPower: { value: 1 }, uThin: { value: 0 } } }; herd.all.push(v);
    } else {
      const mat = material(Object.assign({ skin: true }, o.look)), r = rig(o.shape(2), o.bones, mat, o.shadow !== false); group.add(r.mesh); v = { root: group, mesh: r.mesh, bones: r.bones, seen: true, u: mat.userData.u };
    }
    // 거리에 맞는 모양을 고른다. ready 는 모든 단계를 미리 만든다
    return Object.assign(v, { level: 2, near: 99, detail(dist) { v.near = dist; const n = kit.level(dist, v.level, last()); if (n !== v.level) { v.level = n; if (!v.herd) v.mesh.geometry = o.shape(n); } }, ready() { for (let n = 0; n <= max; n++) o.shape(n); } });
  }

  // uFlash.w 가 1.5 를 넘으면 번쩍임이 아니라 윤곽만 희미한 그림자로 그린다 (적 도감의 만나지 못한 적)
  /* 조준점을 가린 아군 물체를 윤곽만 남기고 비쳐 보이게 한다. 조준선이 물체(반지름 r, 높이 top)를 지나고 겉이 3m 안쪽일 때만이고, 옆이나 뒤에 있으면 그대로다.
     점을 솎아 그리는 것이라 순서도 그리기 호출도 그대로이고, 부딪힘과 탄이 막히는지는 규칙이 따로 정한다. 지금 얼마나 비치는지(0~1)를 돌려준다 */
  const part = (v) => Math.max(0, Math.min(1, v));
  kit.veil = (v, dt, g, x, z, r, top, on) => {
    const p = g.p, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), dx = x - p.x, dz = z - p.z, ahead = dx * fx + dz * fz; let want = 0;
    if (on !== false && !p.dead && !g.over && ahead > 0 && ahead < r + 3) {
      const off = Math.abs(dx * fz - dz * fx), eye = p.y + 1.7, up = Math.tan(p.pitch), a = eye + up * Math.max(0, ahead - r), b = eye + up * (ahead + r); // 조준선이 물체의 앞뒤를 지날 때의 높이
      want = part((r + 3 - Math.hypot(dx, dz)) / 0.6) * part((r + 0.5 - off) / 0.5) * part((top + 0.5 - Math.min(a, b)) / 0.4) * part((Math.max(a, b) + 0.6) / 0.4);
    }
    v.veil = (v.veil || 0) + (want - (v.veil || 0)) * Math.min(1, dt * 8); if (v.veil < 0.02) v.veil = 0; v.u.uThin.value = v.veil * 0.88; return v.veil;
  };

  // 길 위를 돌아다니는 눈이 있을 수 있는 자리
  kit.EYE = facing([-16, 0.3, -142, 16, 3.9, 10.5]);
  /* 움직이지 않는 부품들을 길 방향으로 토막 내어, 거리에 맞는 모양으로 그린다. set(부품들) 으로 갈아 끼우고 매 장면 look(눈의 z) 을 부른다 */
  kit.strips = (mat, size) => {
    const root = new T.Group(); let list = [], job = null; const grow = function* (o, n) { o.g[n] = yield* trimming(yield* building(o.q, 0, STEPS[n]), kit.EYE); };
    return { root,
      set(parts) {
        job = null; for (const o of list) { root.remove(o.mesh); for (const g of o.g) if (g) g.dispose(); } const by = new Map(); for (const q of parts) { const k = Math.floor((q[2] ? q[2][2] : 0) / size); by.set(k, [...(by.get(k) || []), q]); }
        list = [...by].map(([k, q]) => { const mesh = new T.Mesh(kit.stub(), mat); mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; root.add(mesh); return { q, mesh, g: [], level: 0, z0: k * size, z1: (k + 1) * size }; });
      },
      // 걷다가 단계가 바뀌면 앞의 모양을 그대로 두고 한 장면에 한 조각씩 만들어, 다 되면 바꾼다. 싸우는 중에 멈칫하지 않게
      look(z) {
        let want = null;
        for (const o of list) { const n = Math.max(kit.high ? 1 : 2, kit.level(Math.max(0, o.z0 - z, z - o.z1), o.level, 6)); if (n === o.level) continue; if (!o.g[n]) { if (o.level) { want = want || [o, n]; continue; } whole(grow(o, n)); } o.level = n; o.mesh.geometry = o.g[n]; o.mesh.visible = o.mesh.geometry.index.count > 0; }
        if (!job && want) job = grow(...want); if (job && job.next().done) job = null;
      } };
  };
  for (const [k, f] of Object.entries({ box, rib, slab, turn, blob, plate, tube, ring, gem })) kit[k] = lazy(f);
  Object.assign(kit, { lin, build, building, trim, trimming, whole, facing, tris, material, rig, model, prepare, BUMP, STEPS });
  root.NF_KIT = kit;
})(window);
