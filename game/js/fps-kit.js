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
    const g = blank(), H = [w / 2, h / 2, d / 2], b = Math.min(bevel == null ? Math.min(w, h, d) * 0.16 : bevel, Math.min(w, h, d) * 0.49);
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
    const g = blank(), b = bevel == null ? 0.004 : bevel, V = outline.map((q) => new T.Vector2(q[0], q[1]));
    if (T.ShapeUtils.area(V) < 0) V.reverse();
    const n = V.length, en = V.map((q, k) => { const r = V[(k + 1) % n], dx = r.x - q.x, dy = r.y - q.y, l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; });
    const inner = V.map((q, k) => { const a = en[(k + n - 1) % n], c = en[k], m = Math.max(0.35, 1 + a[0] * c[0] + a[1] * c[1]); return new T.Vector2(q.x - (a[0] + c[0]) / m * b, q.y - (a[1] + c[1]) / m * b); });
    const tris = T.ShapeUtils.triangulateShape(inner, []);
    // 이웃한 변의 각이 완만하면 법선을 섞어 곡면처럼 보이게 한다
    const vn = (k, edge) => { const o = edge === k ? en[(k + n - 1) % n] : en[k], m = en[edge]; if (!smooth || o[0] * m[0] + o[1] * m[1] < smooth) return m; const l = Math.hypot(o[0] + m[0], o[1] + m[1]); return [(o[0] + m[0]) / l, (o[1] + m[1]) / l]; };
    const X = (x, q) => [x, q.y, q.x], h = w / 2;
    for (const s of [-1, 1]) {
      for (const t of tris) face(g, t.map((k) => X(s * h, inner[k])), [s, 0, 0]);
      for (let k = 0; k < n; k++) { const j = (k + 1) % n, a = vn(k, k), c = vn(j, k); face(g, [X(s * h, inner[k]), X(s * h, inner[j]), X(s * (h - b), V[j]), X(s * (h - b), V[k])], [[s, 0, 0], [s, 0, 0], [0, c[1], c[0]], [0, a[1], a[0]]], 1); }
    }
    for (let k = 0; k < n; k++) { const j = (k + 1) % n, a = vn(k, k), c = vn(j, k); face(g, [X(-(h - b), V[k]), X(h - b, V[k]), X(h - b, V[j]), X(-(h - b), V[j])], [[0, a[1], a[0]], [0, a[1], a[0]], [0, c[1], c[0]], [0, c[1], c[0]]]); }
    return g;
  }

  // z 축 둘레로 돌린 통. 단면 [[반지름, z, 모서리?], …] 은 뒤(+z)에서 앞(-z)으로 적고, 안쪽 구멍은 되돌아오게 적는다
  function turn(profile, seg, phase) {
    const g = blank(), n = profile.length, sg = [];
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
  }, nu || 14, nv || 10);
  // 타원체 일부를 덮는 갑각판: 가장자리가 살짝 말려 들어간다. a: 앞뒤 각 범위, w: 좌우로 감싸는 각
  const plate = (rx, ry, rz, a0, a1, w, thick, nu, nv) => surface((u, v) => {
    const edge = Math.min(1, Math.min(u, 1 - u, v, 1 - v) * 7), lift = 1 + thick * Math.sqrt(Math.max(0, edge)) - thick * 0.5;
    const b = a0 + (a1 - a0) * v, a = Math.PI / 2 + (u - 0.5) * 2 * w * (0.75 + 0.25 * Math.sin(v * Math.PI)), s = Math.sin(b);
    return [Math.cos(b) * rx * lift, s * Math.sin(a) * ry * lift, s * Math.cos(a) * rz * lift];
  }, nu || 10, nv || 6);
  // 점을 부드럽게 잇는 관(다리, 뿔, 촉수, 손가락). radii 는 점마다의 반지름
  function tube(points, radii, seg, rows) {
    const g = blank(), n = points.length, R = rows || (n - 1) * 3, C = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    const at = (s) => { const x = Math.min(n - 1.0001, Math.max(0, s * (n - 1))), k = Math.floor(x), t = x - k, P = (j) => points[Math.max(0, Math.min(n - 1, j))]; return { p: [0, 1, 2].map((q) => C(P(k - 1)[q], P(k)[q], P(k + 1)[q], P(k + 2)[q], t)), r: radii[k] + (radii[k + 1] - radii[k]) * t }; };
    let up = null;
    for (let j = 0; j <= R; j++) {
      const s = j / R, o = at(s), a = at(Math.max(0, s - 0.01)), b = at(Math.min(1, s + 0.01)), d = unit(sub(b.p, a.p)), L = Math.hypot(...sub(b.p, a.p)) || 1, slope = (b.r - a.r) / L;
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
  const ring = (r, t, seg, n) => surface((u, v) => { const a = v * TAU, b = u * TAU, k = r + Math.cos(b) * t; return [Math.cos(a) * k, Math.sin(a) * k, Math.sin(b) * t]; }, n || 5, seg || 20);
  // 각진 보석. sides 각기둥의 위아래가 뾰족하다 (y 축)
  function gem(r, top, bottom, sides, waist) {
    const g = blank(), n = sides || 6, P = (k, y, q) => [Math.cos(k / n * TAU) * r * q, y, Math.sin(k / n * TAU) * r * q], w = waist || 0;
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
  function build(parts, radius) {
    let nv = 0, ni = 0;
    for (const [g] of parts) { nv += g.p.length / 3; ni += g.i.length; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), sf = new Uint8Array(nv * 4), bone = new Uint8Array(nv * 4), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    const m = new T.Matrix4(), q = new T.Quaternion(), eu = new T.Euler(), v = new T.Vector3(), s3 = new T.Vector3();
    let o = 0, io = 0;
    for (const [g, s, at, rot, scl, b] of parts) {
      s3.set(...(scl ? (Array.isArray(scl) ? scl : [scl, scl, scl]) : [1, 1, 1])); q.setFromEuler(eu.set(...(rot || [0, 0, 0])));
      m.compose(v.set(...(at || [0, 0, 0])), q, s3);
      const a = lin(s.c), z = s.c2 ? lin(s.c2) : a, count = g.p.length / 3, turned = s3.x * s3.y * s3.z < 0;
      for (let k = 0; k < count; k++) {
        v.set(g.p[k * 3], g.p[k * 3 + 1], g.p[k * 3 + 2]).applyMatrix4(m); pos.set([v.x, v.y, v.z], (o + k) * 3);
        v.set(g.n[k * 3] / s3.x, g.n[k * 3 + 1] / s3.y, g.n[k * 3 + 2] / s3.z).applyQuaternion(q).normalize(); nor.set([v.x, v.y, v.z], (o + k) * 3);
        const t = s.k ? Math.pow(g.t[k], s.k) : g.t[k], w = s.shade ? 1 - s.shade * (0.5 - v.y * 0.5) : 1;
        col.set([(a.r + (z.r - a.r) * t) * w, (a.g + (z.g - a.g) * t) * w, (a.b + (z.b - a.b) * t) * w], (o + k) * 3);
        sf.set([(s.m || 0) * 255, (s.r == null ? 0.6 : s.r) * 255, Math.min(1, (s.g || 0) / 4) * 255, (g.e[k] * (s.w == null ? 0.6 : s.w)) * 255], (o + k) * 4);
        bone[(o + k) * 4] = b || 0;
      }
      for (let k = 0; k < g.i.length; k += 3) { idx[io] = o + g.i[k]; idx[io + 1] = o + g.i[k + (turned ? 2 : 1)]; idx[io + 2] = o + g.i[k + (turned ? 1 : 2)]; io += 3; }
      o += count;
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(pos, 3)); out.setAttribute('normal', new T.BufferAttribute(nor, 3)); out.setAttribute('color', new T.BufferAttribute(col, 3));
    out.setAttribute('surf', new T.BufferAttribute(sf, 4, true)); out.setAttribute('skinIndex', new T.BufferAttribute(bone, 4)); out.setIndex(new T.BufferAttribute(idx, 1));
    if (radius) out.boundingSphere = new T.Sphere(new T.Vector3(), radius);
    return out;
  }

  /* ---------------- 재질 ---------------- */
  // 이어 붙는 잡음 그림: r 얼룩, g 세포 무늬, b 긁힘, a 잔알갱이
  function makeNoise() {
    const N = 128, d = new Uint8Array(N * N * 4);
    let seed = 77; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const L = Array.from({ length: 5 }, (_, k) => { const n = 4 << k; return { n, v: Float32Array.from({ length: n * n }, r) }; });
    const cells = Array.from({ length: 64 }, (_, k) => [((k % 8) + r()) * 16, (Math.floor(k / 8) + r()) * 16]);
    const cut = Array.from({ length: 34 }, () => { const a = (r() - 0.5) * 0.9 + (r() < 0.25 ? 1.3 : 0); return [r() * N, r() * N, Math.cos(a), Math.sin(a), 8 + r() * 34, r()]; });
    const wrap = (v) => v - Math.round(v / N) * N, s = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let f = 0, w = 0.5;
      for (const { n, v } of L) { const u = x / N * n, q = y / N * n, i = Math.floor(u), j = Math.floor(q), a = s(u - i), b = s(q - j), V = (p, o) => v[(o % n) * n + (p % n)]; f += w * ((V(i, j) * (1 - a) + V(i + 1, j) * a) * (1 - b) + (V(i, j + 1) * (1 - a) + V(i + 1, j + 1) * a) * b); w *= 0.55; }
      let d1 = 1e9, d2 = 1e9;
      for (const c of cells) { const e = Math.hypot(wrap(x - c[0]), wrap(y - c[1])); if (e < d1) { d2 = d1; d1 = e; } else if (e < d2) d2 = e; }
      let k = 0;
      for (const [cx, cy, ca, sa, len, pw] of cut) { const dx = wrap(x - cx), dy = wrap(y - cy), al = dx * ca + dy * sa, ac = Math.abs(-dx * sa + dy * ca); if (Math.abs(al) < len && ac < 1.1) k = Math.max(k, (1 - ac / 1.1) * (1 - Math.abs(al) / len) * (0.4 + pw * 0.6)); }
      d.set([Math.min(255, Math.max(0, ((f - 0.55) * 1.7 + 0.5) * 255)), Math.min(255, (d2 - d1) * 26), k * 255, 90 + r() * 165], (y * N + x) * 4);
    }
    // 높이의 기울기를 따로 담아 두면 화면 칸 단위로 깨지지 않는 요철을 만들 수 있다
    const e = new Uint8Array(N * N * 4), hh = (x, y) => { const k = (((y + N) % N) * N + (x + N) % N) * 4; return (d[k] * 0.55 + d[k + 1] * 0.45 - d[k + 2] * 0.35) / 255; }, by = (v) => Math.max(0, Math.min(255, 127.5 + v * 510));
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) e.set([by(hh(x + 1, y) - hh(x - 1, y)), by(hh(x, y + 1) - hh(x, y - 1)), 0, 255], (y * N + x) * 4);
    return [d, e].map((q) => { const t = new T.DataTexture(q, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; });
  }

  // 정점마다 뼈가 하나라서 행렬도 하나만 읽는다
  const SKIN = [['#include <skinbase_vertex>', '#ifdef USE_SKINNING\n mat4 boneMatX = getBoneMatrix(skinIndex.x);\n#endif'],
    ['#include <skinnormal_vertex>', '#ifdef USE_SKINNING\n objectNormal = (bindMatrixInverse * (boneMatX * vec4(objectNormal, 0.0))).xyz;\n#endif'],
    ['#include <skinning_vertex>', '#ifdef USE_SKINNING\n transformed = (bindMatrixInverse * (boneMatX * vec4(transformed, 1.0))).xyz;\n#endif']];
  const swap = (src, list) => { for (const [a, b] of list) { if (!src.includes(a)) console.warn('셰이더 조각 없음', a); src = src.replace(a, b); } return src; };

  // 셰이더 안에는 한글 주석을 넣지 않는다(일부 기기에서 거부). worn: 깎인 모서리의 칠이 벗겨져 금속이 드러나는 정도, hgt: 무늬 높이로 겉면을 울퉁불퉁하게
  const kit = { high: true, noise: null, slope: null };
  // 저화질에서 반사 그림 대신 쓰는 하늘색 세 가지(위, 지평선, 땅)
  const air = { uSkyUp: { value: new T.Color() }, uSkyMid: { value: new T.Color() }, uSkyLow: { value: new T.Color() } };
  kit.sky = (up, mid, low) => { air.uSkyUp.value.copy(lin(up)); air.uSkyMid.value.copy(lin(mid)); air.uSkyLow.value.copy(lin(low)); };
  // 비스듬한 면의 무늬를 몇 번 겹쳐 읽을지 바꾼다(많을수록 또렷하고 느리다). 이미 올린 그림도 다시 보내지 않고 바꾼다
  kit.filter = (renderer, t, n) => {
    const ext = renderer.extensions.get('EXT_texture_filter_anisotropic'), gl = renderer.getContext(), id = renderer.properties.get(t).__webglTexture; t.anisotropy = n; if (!ext || !id) return;
    renderer.state.activeTexture(gl.TEXTURE0); renderer.state.bindTexture(gl.TEXTURE_2D, id); gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, Math.max(1, Math.min(n, renderer.capabilities.getMaxAnisotropy())));
  };
  const prepare = () => { if (!kit.noise) [kit.noise, kit.slope] = makeNoise(); };
  // 세 방향에서 읽은 기울기로 법선을 기울인다. pos: 무늬 좌표(varying), w: 방향별 비중, k: 무늬 크기와 깊이
  const BUMP = (pos, w, k) => `{
      vec3 bq = ${pos} * ${k}.x; vec2 sa = texture2D(uSlope, bq.zy).rg - 0.5, sb = texture2D(uSlope, bq.xz).rg - 0.5, sc = texture2D(uSlope, bq.xy).rg - 0.5;
      vec3 gr = (${w}.x * vec3(0.0, sa.y, sa.x) + ${w}.y * vec3(sb.x, 0.0, sb.y) + ${w}.z * vec3(sc.x, sc.y, 0.0)) * 32.0 * ${k}.x * ${k}.y; vec2 dH = vec2(dot(gr, dFdx(${pos})), dot(gr, dFdy(${pos})));
      vec3 sp = -vViewPosition, sx = dFdx(sp), sy = dFdy(sp), ga = cross(sy, normal), gb = cross(normal, sx); float dt = dot(sx, ga) * faceDirection;
      normal = normalize(abs(dt) * normal - sign(dt) * (dH.x * ga + dH.y * gb));
    }`;
  // opt: { skin, rim 테두리 빛, scale 무늬 크기, bump 무늬 깊이(m), dissolve }
  function material(opt) {
    prepare();
    const o = Object.assign({ scale: 2, bump: 0.01 }, opt);
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, skinning: !!o.skin, envMapIntensity: o.env == null ? 1 : o.env });
    const u = m.userData.u = { uNoise: { value: kit.noise }, uSlope: { value: kit.slope }, uRim: { value: lin(o.rim || '#000000') }, uFlash: { value: new T.Vector4(1, 1, 1, 0) }, uGone: { value: 0 }, uEdge: { value: lin(o.edge || '#ff8a3a') }, uPower: { value: 1 }, uDetail: { value: new T.Vector2(o.scale, o.bump) } };
    const key = `kit:${o.dissolve ? 1 : 0}:${o.rim ? 1 : 0}`;
    m.customProgramCacheKey = () => key + (kit.high ? 'h' : 'l');
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u, air);
      const head = (kit.high ? '#define HQ\n' : '') + (o.rim ? '#define RIM\n' : '') + (o.dissolve ? '#define GONE\n' : '');
      sh.vertexShader = 'attribute vec4 surf;\nvarying vec4 vSurf;\nvarying vec3 vOP;\nvarying vec3 vON;\n' + swap(sh.vertexShader, [...SKIN, ['#include <begin_vertex>', '#include <begin_vertex>\n vSurf = surf; vOP = position; vON = normal;']]);
      sh.fragmentShader = head + 'varying vec4 vSurf;\nvarying vec3 vOP;\nvarying vec3 vON;\nuniform sampler2D uNoise;\nuniform sampler2D uSlope;\nuniform vec3 uRim;\nuniform vec4 uFlash;\nuniform float uGone;\nuniform vec3 uEdge;\nuniform float uPower;\nuniform vec2 uDetail;\nuniform vec3 uSkyUp;\nuniform vec3 uSkyMid;\nuniform vec3 uSkyLow;\n' + swap(sh.fragmentShader, [
        ['#include <color_fragment>', `#include <color_fragment>
  float glowK = vSurf.z * 4.0, worn = 0.0, edgeK = 0.0;
  vec4 nz = vec4(0.5);
  #if defined(HQ) || defined(GONE)
    vec3 kw = pow(abs(vON), vec3(4.0)); kw /= kw.x + kw.y + kw.z + 1e-5;
    vec3 op = vOP * uDetail.x;
    nz = texture2D(uNoise, op.zy) * kw.x + texture2D(uNoise, op.xz) * kw.y + texture2D(uNoise, op.xy) * kw.z;
  #endif
  #ifdef GONE
    float gone = nz.r * 0.8 + nz.g * 0.2;
    if (uGone > 0.0) { if (gone < uGone * 1.1 - 0.05) discard; edgeK = smoothstep(0.12, 0.0, gone - uGone * 1.1 + 0.05); }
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
  totalEmissiveRadiance += uFlash.rgb * uFlash.a + uEdge * edgeK * 5.0;`],
      ]);
    };
    return m;
  }
  let depthMat = null;
  function depth() {
    if (!depthMat) { depthMat = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, skinning: true }); depthMat.onBeforeCompile = (sh) => { sh.vertexShader = swap(sh.vertexShader, [SKIN[0], SKIN[2]]); }; }
    return depthMat;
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

  Object.assign(kit, { lin, box, slab, turn, surface, blob, plate, tube, ring, gem, build, material, rig, blank, face, prepare, BUMP });
  root.NF_KIT = kit;
})(window);
