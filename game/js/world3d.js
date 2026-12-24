/* 성운 전선 — 전장 지형과 배경. 질감은 모두 코드로 만든다 */
(function (root) {
  'use strict';
  const T = root.THREE, S = root.NF_SIM;
  const TAU = Math.PI * 2;
  const C = (hex) => new T.Color(hex).convertSRGBToLinear(); // 화면용 색 → 조명 계산용 색
  const X = (x) => x - S.W / 2, Z = (y) => y - S.LANE_Y;
  const smooth = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
  const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  /* 전장 분위기: 하늘·조명·지면 색 */
  const THEMES = {
    plain: {
      altar: ['#3f3b50', '#ffb84a'], fog: '#0b0d1e', sky: '#1a2450', horizon: '#7a5fc0', under: '#1a1626', key: '#ffe9c8', rim: '#5fd8ff',
      sun: '#ffdcb0', sunPower: 2.5, hemiTop: '#8fb0ff', hemiLow: '#2c2140', hemiPower: 0.4, exposure: 1.08,
      rock: ['#17172a', '#2c2c46', '#47446a'], lane: '#525c78', laneDark: '#2c344c', prop: '#3a3954', dust: '#3d3554',
      crystal: '#3f5cf0', crystalGlow: '#2a48ff', grass: ['#06302c', '#2fc9a0'], nebula: ['#0a0c20', '#3a2470', '#0f4a6a'], planet: ['#2b1c52', '#8a63b8', '#e0a878'],
      grade: { contrast: 0.2, sat: 1.1, shade: '#dfe4ff', light: '#fff8ee' },
    },
    rift: {
      altar: ['#473a3e', '#ff6a1a'], fog: '#170a0e', sky: '#33202c', horizon: '#c4602e', under: '#200d0a', key: '#ffd9b0', rim: '#ff8a4a',
      sun: '#ffe0c0', sunPower: 2.2, hemiTop: '#c9a6b4', hemiLow: '#481a10', hemiPower: 0.42, exposure: 1.06,
      rock: ['#0f0a0e', '#241a20', '#443437'], lane: '#5b5a6a', laneDark: '#2e2a36', prop: '#2a2026', dust: '#1d1517', veins: '#ff5a1a',
      crystal: '#4a2a9a', crystalGlow: '#6a34ff', grass: ['#1d0c2e', '#b45af0'], nebula: ['#14060c', '#5c1c1c', '#5a2c10'], planet: ['#3a1410', '#a8481e', '#ffb468'],
      grade: { contrast: 0.22, sat: 1.08, shade: '#ffe2d8', light: '#fff2e0' }, weather: { n: 240, color: '#ff9a5a', size: 5, fall: 0.05, wind: 34, alpha: 0.55, add: true },
    },
    frost: {
      altar: ['#2f4364', '#8fe4ff'], fog: '#1c2a42', sky: '#2c4a78', horizon: '#9fc4ea', under: '#2a3854', key: '#fff1de', rim: '#a8c8ff',
      sun: '#ffe6c8', sunPower: 2.3, hemiTop: '#8fb4f0', hemiLow: '#2c3a60', hemiPower: 0.34, exposure: 1.0,
      rock: ['#1c2740', '#4a5d80', '#8d9fbd'], lane: '#53617c', laneDark: '#28334a', prop: '#4a5a78', snow: '#94a4bf', ice: '#246a8c',
      crystal: '#8f9ff0', crystalGlow: '#3a4ad0', grass: ['#16384a', '#c9f0ff'], nebula: ['#0c1424', '#1f4a78', '#2f6a72'], planet: ['#24405e', '#7fa8c8', '#eef6ff'],
      grade: { contrast: 0.2, sat: 1.04, shade: '#d8e4ff', light: '#fdfcff' }, weather: { n: 1500, color: '#f2f7ff', size: 6, fall: 0.11, wind: 46, alpha: 0.75 },
    },
    // deck: 땅 대신 정거장 갑판
    orbit: {
      altar: ['#3b445e', '#ff6ad5'], fog: '#070b18', sky: '#101d3a', horizon: '#4f86d0', under: '#0d1730', key: '#fff4e0', rim: '#6fb4ff', deck: true,
      sun: '#fff0dc', sunPower: 2.5, hemiTop: '#a4c2ff', hemiLow: '#1b2a4a', hemiPower: 0.4, exposure: 1.0,
      rock: ['#1a2236', '#2f3a55', '#4c5a7a'], lane: '#6f7a92', laneDark: '#2f384e', prop: '#7f8aa4', dust: '#39435a', hull: '#46526e', plate: '#aeb8cc',
      crystal: '#c9d4ea', crystalGlow: '#ff4fc4', grass: ['#0c3a26', '#8af0a0'], nebula: ['#050814', '#142c5c', '#3a1c56'], planet: ['#0c3570', '#3b8ad4', '#eaf5ff'],
      grade: { contrast: 0.2, sat: 1.08, shade: '#dce6ff', light: '#fffaf2' }, weather: { n: 130, color: '#bcd4ff', size: 3.4, fall: 0.004, wind: 9, alpha: 0.4, add: true },
    },
  };

  /* ---- 질감 만들기 ---- */
  // 가장자리가 이어지는 잡음 (0~1)
  function tileNoise(w, h, cx, cy, octaves, seed) {
    const out = new Float32Array(w * h), r = rng(seed);
    let amp = 1, total = 0;
    for (let o = 0; o < octaves; o++) {
      const gx = cx << o, gy = cy << o, grid = new Float32Array(gx * gy).map(() => r());
      for (let y = 0; y < h; y++) {
        const fy = y / h * gy, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty), a = (y0 % gy) * gx, b = ((y0 + 1) % gy) * gx;
        for (let x = 0; x < w; x++) {
          const fx = x / w * gx, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % gx;
          const top = grid[a + x0] + (grid[a + x1] - grid[a + x0]) * sx, low = grid[b + x0] + (grid[b + x1] - grid[b + x0]) * sx;
          out[y * w + x] += (top + (low - top) * sy) * amp;
        }
      }
      total += amp; amp *= 0.5;
    }
    for (let i = 0; i < out.length; i++) out[i] /= total;
    return out;
  }
  function dataTexture(bytes, w, h, srgb, rx, ry) {
    const t = new T.DataTexture(bytes, w, h, T.RGBAFormat);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8;
    if (srgb) t.encoding = T.sRGBEncoding;
    t.repeat.set(rx, ry); t.needsUpdate = true;
    return t;
  }
  function normalBytes(hgt, w, h, power) {
    const out = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const l = hgt[y * w + (x + w - 1) % w], r = hgt[y * w + (x + 1) % w], u = hgt[((y + h - 1) % h) * w + x], d = hgt[((y + 1) % h) * w + x];
      const nx = (l - r) * power, ny = (u - d) * power, k = 1 / Math.hypot(nx, ny, 1), i = (y * w + x) * 4;
      out[i] = (nx * k * 0.5 + 0.5) * 255; out[i + 1] = (ny * k * 0.5 + 0.5) * 255; out[i + 2] = (k * 0.5 + 0.5) * 255; out[i + 3] = 255;
    }
    return out;
  }
  const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };

  function rockTextures(theme, rx, ry) {
    const N = 512, a = tileNoise(N, N, 6, 6, 6, 91), b = tileNoise(N, N, 9, 9, 4, 17), fine = tileNoise(N, N, 64, 64, 2, 5);
    const hgt = new Float32Array(N * N), col = new Uint8Array(N * N * 4), pal = theme.rock.map(rgb), hot = theme.veins && new Uint8Array(N * N * 4);
    for (let i = 0; i < hgt.length; i++) {
      const crack = Math.min(1, Math.abs(b[i] - 0.5) * 16); // 갈라진 틈
      hgt[i] = a[i] * 1.5 + fine[i] * 0.22 + crack * 0.12;
      const k = Math.max(0, Math.min(0.999, (a[i] - 0.28) * 2.1)) * 2, p = pal[Math.floor(k)], q = pal[Math.floor(k) + 1], f = k % 1;
      const shade = (0.62 + crack * 0.38) * (0.78 + fine[i] * 0.44);
      for (let c = 0; c < 3; c++) col[i * 4 + c] = Math.min(255, (p[c] + (q[c] - p[c]) * f) * shade);
      col[i * 4 + 3] = 255;
    }
    const out = { map: dataTexture(col, N, N, true, rx, ry), normalMap: dataTexture(normalBytes(hgt, N, N, 9), N, N, false, rx, ry) };
    if (hot) {
      const c = rgb(theme.veins);
      for (let i = 0; i < hgt.length; i++) { const k = Math.max(0, 1 - Math.abs(b[i] - 0.5) * 34) * smooth(0.44, 0.62, a[i]); for (let n = 0; n < 3; n++) hot[i * 4 + n] = c[n] * k; hot[i * 4 + 3] = 255; }
      Object.assign(out, { emissiveMap: dataTexture(hot, N, N, true, rx, ry), emissive: new T.Color(1, 1, 1), emissiveIntensity: 2.2 });
    }
    return out;
  }

  // 금속 바닥판: 480×240 크기 한 장이 반복된다
  function laneTextures(theme, rx, ry) {
    const W = 1024, H = 512, k = W / 480, r = rng(23);
    const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.scale(k, k); return x; };
    const hc = mk(), cc = mk(), rc = mk(); // 높이, 색, 거칠기
    const base = rgb(theme.lane), dark = rgb(theme.laneDark);
    const tone = (p, m) => `rgb(${p.map((v) => Math.min(255, v * m) | 0).join(',')})`;
    const gray = (v) => `rgb(${v | 0},${v | 0},${v | 0})`;
    hc.fillStyle = gray(60); hc.fillRect(0, 0, 480, 240); cc.fillStyle = tone(dark, 0.45); cc.fillRect(0, 0, 480, 240); rc.fillStyle = gray(225); rc.fillRect(0, 0, 480, 240);
    const all = (fn) => [hc, cc, rc].forEach(fn);
    const rows = [[120, 80, 160, 120], [80, 160, 80, 160], [160, 120, 80, 120], [120, 160, 120, 80]];
    rows.forEach((row, j) => {
      let px = j % 2 ? 40 : 0;
      for (const w of row) {
        const y = j * 60, m = 0.8 + r() * 0.36, kind = r(), rough = 95 + r() * 75;
        for (const ox of [0, -480]) { // 오른쪽 끝을 넘는 판은 왼쪽에도 그려 이어지게
          const x = px + ox;
          hc.fillStyle = gray(190); hc.fillRect(x + 2.4, y + 2.4, w - 4.8, 55.2); hc.fillStyle = gray(205 + m * 12); hc.fillRect(x + 4, y + 4, w - 8, 52);
          cc.fillStyle = tone(base, m * 1.22); cc.fillRect(x + 2, y + 2, w - 4, 56); cc.fillStyle = tone(base, m); cc.fillRect(x + 4, y + 4, w - 8, 52);
          rc.fillStyle = gray(rough); rc.fillRect(x + 2, y + 2, w - 4, 56);
          if (kind < 0.3) { // 안쪽으로 파인 판
            hc.fillStyle = gray(168); hc.fillRect(x + 14, y + 13, w - 28, 34); hc.fillStyle = gray(182); hc.fillRect(x + 17, y + 16, w - 34, 28);
            cc.fillStyle = tone(dark, 1.15); cc.fillRect(x + 14, y + 13, w - 28, 34); cc.fillStyle = tone(base, m * 0.8); cc.fillRect(x + 17, y + 16, w - 34, 28);
          } else if (kind < 0.48) { // 환기 틈
            for (let n = 0; n < 6; n++) all((q, i) => { q.fillStyle = i === 0 ? gray(80) : i === 1 ? tone(dark, 0.4) : gray(230); q.fillRect(x + w / 2 - 24 + n * 9, y + 14, 4, 32); });
          } else if (kind < 0.62) { // 마름모 미끄럼 방지 무늬
            for (let a = x + 12; a < x + w - 12; a += 8) for (let b = y + 11; b < y + 50; b += 8) { hc.fillStyle = gray(238); hc.save(); hc.translate(a + ((b - y - 11) / 8 % 2) * 4, b); hc.rotate(0.785); hc.fillRect(-1.6, -1.6, 3.2, 3.2); hc.restore(); }
          }
          for (const [bx, by] of [[9, 9], [w - 9, 9], [9, 51], [w - 9, 51]]) all((q, i) => { q.fillStyle = i === 0 ? gray(248) : i === 1 ? tone(base, m * 1.35) : gray(80); q.beginPath(); q.arc(x + bx, y + by, 1.7, 0, TAU); q.fill(); });
        }
        px += w;
      }
    });
    // 가운데를 지나는 에너지 홈
    all((q, i) => { q.fillStyle = i === 0 ? gray(90) : i === 1 ? tone(dark, 0.5) : gray(210); q.fillRect(0, 117, 480, 6); });
    const hd = hc.getImageData(0, 0, W, H).data, cd = cc.getImageData(0, 0, W, H).data, rd = rc.getImageData(0, 0, W, H).data;
    const wear = tileNoise(W, H, 12, 6, 5, 71), fine = tileNoise(W, H, 128, 64, 2, 33), stain = tileNoise(W, H, 5, 3, 3, 8);
    const hgt = new Float32Array(W * H), col = new Uint8Array(W * H * 4), orm = new Uint8Array(W * H * 4);
    for (let i = 0; i < hgt.length; i++) {
      hgt[i] = hd[i * 4] / 255 + fine[i] * 0.05 + wear[i] * 0.12;
      const worn = smooth(0.55, 0.72, wear[i]), dirt = smooth(0.42, 0.7, stain[i]), m = (0.82 + fine[i] * 0.3) * (1 - dirt * 0.38) * (1 + worn * 0.22);
      for (let c = 0; c < 3; c++) col[i * 4 + c] = Math.min(255, cd[i * 4 + c] * m);
      orm[i * 4 + 1] = Math.min(255, rd[i * 4] * (1 - worn * 0.35) + dirt * 80 + fine[i] * 30); orm[i * 4 + 2] = 255 * (1 - dirt * 0.65);
      col[i * 4 + 3] = orm[i * 4 + 3] = 255;
    }
    const ormTex = dataTexture(orm, W, H, false, rx, ry), map = dataTexture(col, W, H, true, rx, ry), normalMap = dataTexture(normalBytes(hgt, W, H, 3.2), W, H, false, rx, ry);
    for (const t of [ormTex, map, normalMap]) t.offset.y = (1 - ry) / 2; // 가운데 홈이 전선 한가운데에 오게
    return { map, normalMap, roughnessMap: ormTex, metalnessMap: ormTex };
  }

  function softDot() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.45)'); g.addColorStop(0.7, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(c);
  }

  /* ---- 바닥의 표정: 쌓인 눈, 달아오른 이음새, 앉은 먼지, 경계등이 바닥에 번지는 빛 ----
     무늬는 전장 좌표로 정해서 반복되는 철판 무늬를 가린다. kind: lane 전선 바닥, land 바깥 땅 */
  function skin(mat, kind, theme, u, half) {
    const dusty = theme.snow || theme.dust, lane = kind === 'lane';
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u, { dustCol: { value: C(dusty || '#000000') }, hotCol: { value: C(theme.veins || '#000000') } });
      sh.vertexShader = 'varying vec3 wp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      const put = (at, code) => { sh.fragmentShader = sh.fragmentShader.replace(`#include <${at}>`, `#include <${at}>\n${code}`); };
      sh.fragmentShader = `varying vec3 wp; uniform float time, border; uniform vec3 dustCol, hotCol, allyCol, foeCol; uniform sampler2D nz; uniform vec4 lakeAt;\nfloat cover = 0.0, seam = 0.0;\n` + sh.fragmentShader;
      put('map_fragment', `float nBig = texture2D(nz, wp.xz * 0.00105).r, nMid = texture2D(nz, wp.zx * 0.0043 + 0.37).g, nFin = texture2D(nz, wp.xz * 0.019).r, edgeD = ${half.toFixed(1)} - abs(wp.z);
        seam = 1.0 - smoothstep(0.010, 0.040, dot(diffuseColor.rgb, vec3(0.333)));
        ${lane ? `cover = nBig * 0.5 + nMid * 0.36 + nFin * 0.14 + smoothstep(64.0, 4.0, edgeD) * 0.2 + seam * 0.07;
        cover = smoothstep(${theme.snow ? '0.585, 0.70' : '0.60, 0.80'}, cover) * ${theme.snow ? '0.88' : '0.62'};` : `cover = ${theme.snow ? 'smoothstep(0.43, 0.55, nBig * 0.42 + nMid * 0.34 + nFin * 0.24) * smoothstep(0.62, 0.86, normalize(cross(dFdx(wp), dFdy(wp))).y * sign(normalize(cross(dFdx(wp), dFdy(wp))).y))' : '0.0'};`}
        ${lane ? `vec2 pq = vec2(mod(abs(wp.x) + 60.0, 390.0) - 60.0, wp.z); float aa = fwidth(wp.z) * 1.2 + 0.4, cd = pq.x + (52.0 - abs(pq.y)) * 0.62 - 32.0, bars = 0.0; // 바닥에 칠한 화살 무늬: 양쪽 다 가운데를 향한다
        for (int i = 0; i < 3; i++) bars = max(bars, smoothstep(7.5 + aa, 7.5, abs(cd - 34.0 * float(i))) * (0.95 - 0.27 * float(i)));
        bars *= smoothstep(52.0, 50.0, abs(pq.y)) * step(170.0, abs(wp.x)); float worn = smoothstep(0.62, 0.44, nMid * 0.5 + nFin * 0.5) * (1.0 - seam);
        vec3 inkCol = mix(vec3(0.42, 0.46, 0.56), wp.x < border ? allyCol : foeCol, 0.45);
        float mid = smoothstep(17.0 + aa, 17.0, abs(wp.x)), warn = smoothstep(0.0, 0.08, abs(fract((wp.x + wp.z) / 34.0) - 0.5) - 0.22);
        diffuseColor.rgb = mix(diffuseColor.rgb, inkCol, bars * worn * 0.62); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.03), vec3(0.72, 0.42, 0.05), warn), mid * worn * 0.78);` : ''}
        diffuseColor.rgb = mix(diffuseColor.rgb, dustCol * (${theme.snow && lane ? '0.40 + 0.40 * nFin' : '0.72 + 0.5 * nFin'}), cover);`);
      put('roughnessmap_fragment', 'roughnessFactor = mix(roughnessFactor, 0.93, cover);');
      put('metalnessmap_fragment', 'metalnessFactor *= 1.0 - cover;');
      put('normal_fragment_maps', 'normal = normalize(mix(normal, normalize(vNormal), cover * 0.85));');
      if (lane) put('emissivemap_fragment', `vec3 side = wp.x < border ? allyCol : foeCol;
        totalEmissiveRadiance += side * (exp(-max(0.0, edgeD) / 17.0) * 0.5 + exp(-max(0.0, edgeD) / 60.0) * 0.1) * (0.12 + min(diffuseColor.rgb, vec3(0.16)) * 3.0);
        ${theme.veins ? 'float hot = smoothstep(0.44, 0.60, nBig * 0.45 + nMid * 0.55) * smoothstep(3.1, 1.0, length((wp.xz - lakeAt.xy) / lakeAt.zw)); totalEmissiveRadiance += hotCol * seam * hot * (1.5 + 0.5 * sin(time * 1.6 + wp.x * 0.013));' : ''}`);
    };
    mat.extensions = { derivatives: true }; return mat;
  }

  // 얼음 기둥: 밑은 깊고 위는 맑으며, 옆에서 볼수록 하얗게 빛나고 속에 금과 기포가 비친다
  function frozen(mat, u) {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.nz = u.nz; sh.vertexShader = 'varying vec3 wp; varying float up;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nwp = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz; up = position.y;');
      sh.fragmentShader = 'varying vec3 wp; varying float up; uniform sampler2D nz;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float vein = texture2D(nz, vec2(wp.x + wp.z * 0.7, wp.y * 0.55) * 0.011).r, fizz = texture2D(nz, vec2(wp.x - wp.z, wp.y) * 0.031).g, split = smoothstep(0.035, 0.0, abs(vein - 0.5));
        diffuseColor.rgb = mix(diffuseColor.rgb * vec3(0.30, 0.42, 0.58), diffuseColor.rgb * vec3(0.95, 1.05, 1.1) + vec3(0.01, 0.03, 0.04), smoothstep(0.0, 0.95, up + (fizz - 0.5) * 0.5)) + vec3(0.22, 0.30, 0.34) * split * 0.55;`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 flatN = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); float rimI = pow(1.0 - abs(dot(flatN, normalize(vViewPosition))), 2.2);
        totalEmissiveRadiance = totalEmissiveRadiance * (0.4 + fizz) + vec3(0.26, 0.48, 0.66) * rimI * 0.34;`);
    };
    mat.extensions = { derivatives: true }; return mat;
  }

  /* ---- 전장 조립 ---- */
  function build(scene, renderer, mapInfo) {
    const theme = THEMES[mapInfo.theme] || THEMES.plain, group = new T.Group(), r = rng(11);
    const uniforms = { time: { value: 0 } }, teams = mapInfo.teams || ['#39d6ff', '#ff4a56'];
    const nzA = tileNoise(256, 256, 7, 7, 5, 63), nzB = tileNoise(256, 256, 9, 9, 5, 29), nzT = new Uint8Array(256 * 256 * 4); for (let i = 0; i < nzA.length; i++) nzT.set([nzA[i] * 255, nzB[i] * 255, 0, 255], i * 4);
    const skinU = { time: uniforms.time, border: { value: 0 }, allyCol: { value: C(teams[0]) }, foeCol: { value: C(teams[1]) }, nz: { value: dataTexture(nzT, 256, 256, false, 1, 1) }, lakeAt: { value: mapInfo.lake ? new T.Vector4(X(mapInfo.lake.x), Z(mapInfo.lake.y), mapInfo.lake.rx, mapInfo.lake.ry) : new T.Vector4(0, 0, 1, 1) } };
    scene.add(group);
    const std = (o) => new T.MeshStandardMaterial(o);
    const add = (geo, mat, cast, receive) => { const m = new T.Mesh(geo, mat); m.castShadow = !!cast; m.receiveShadow = receive !== false; group.add(m); return m; };
    const glow = (color, opacity) => new T.MeshBasicMaterial({ color: C(color), transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
    const instanced = (geo, mat, n, place, o) => {
      const m = new T.InstancedMesh(geo, mat, n), d = new T.Object3D(), c = new T.Color();
      for (let i = 0; i < n; i++) { d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); c.setRGB(1, 1, 1); place(d, i, c); d.updateMatrix(); m.setMatrixAt(i, d.matrix); if (o && o.tint) m.setColorAt(i, c); }
      m.castShadow = !(o && o.cast === false); m.receiveShadow = true; m.frustumCulled = false; group.add(m); return m;
    };
    const HALF = mapInfo.half, lake = mapInfo.lake, pit = { x: X(mapInfo.pit.x), z: Z(mapInfo.pit.y) };

    const tmp = new T.Color();
    /* 지형: 전투 구역은 평평하고, 뒤는 절벽, 앞과 옆은 우주로 떨어진다 */
    const NN = 256, noise = tileNoise(NN, NN, 8, 8, 5, 41);
    const N = (x, z, s) => { const u = ((x * s) % NN + NN) % NN, w = ((z * s) % NN + NN) % NN, a = Math.floor(u), b = Math.floor(w), p = u - a, q = w - b, at = (i, j) => noise[(j % NN) * NN + i % NN]; return (at(a, b) * (1 - p) + at(a + 1, b) * p) * (1 - q) + (at(a, b + 1) * (1 - p) + at(a + 1, b + 1) * p) * q; };
    const height = theme.deck ? () => -1.2 : (x, z) => {
      const alcove = 95 * (1 - smooth(170, 330, Math.abs(x - pit.x))); // 수호자 자리는 절벽이 물러난다
      const back = smooth(-345 - alcove * 0.75, -440 - alcove, z), side = smooth(1575, 1680, Math.abs(x)), n = N(x, z, 0.16), big = N(x + 900, z, 0.05);
      const cliff = Math.max(back, side) * (46 + big * 150) * (0.55 + n * 0.9);
      const drop = Math.max(smooth(262, 330, z) * (30 + n * 90), smooth(330, 430, z) * 330, smooth(-600, -720, z) * 500, smooth(1760, 1880, Math.abs(x)) * 500);
      return -1.2 - n * 3.5 + cliff - drop;
    };
    if (!theme.deck) { const tg = new T.PlaneGeometry(3900, 1180, 325, 98); tg.rotateX(-Math.PI / 2); tg.translate(0, 0, -150);
    const tp = tg.attributes.position, tc = new Float32Array(tp.count * 3), one = new T.Color(1, 1, 1);
    for (let i = 0; i < tp.count; i++) {
      const x = tp.getX(i), z = tp.getZ(i), y = height(x, z); tp.setY(i, y);
      const shade = 0.55 + N(x, z, 0.03) * 0.85, near = 1 - 0.35 * (1 - smooth(HALF, HALF + 45, Math.abs(z)));
      tmp.copy(one).multiplyScalar(shade * near * (y > 12 ? 1 + Math.min(0.5, y / 260) : 1) * (y < -30 ? 0.6 : 1));
      tc[i * 3] = tmp.r; tc[i * 3 + 1] = tmp.g; tc[i * 3 + 2] = tmp.b;
    }
    tg.setAttribute('color', new T.BufferAttribute(tc, 3)); tg.computeVertexNormals();
    const land = std(Object.assign(rockTextures(theme, 13, 4), { vertexColors: true, roughness: 0.94, metalness: 0.02, normalScale: new T.Vector2(1.1, 1.1), envMapIntensity: 0.5 })); add(tg, theme.snow ? skin(land, 'land', theme, skinU, HALF) : land, true); }

    /* 전선 바닥 */
    const lg = new T.PlaneGeometry(3180, HALF * 2, 159, 12); lg.rotateX(-Math.PI / 2);
    const lp = lg.attributes.position, lc = new Float32Array(lp.count * 3);
    for (let i = 0; i < lp.count; i++) { const x = lp.getX(i), z = lp.getZ(i), m = (0.66 + N(x, z, 0.09) * 0.7) * (1 - smooth(HALF - 34, HALF, Math.abs(z)) * 0.35); lc[i * 3] = lc[i * 3 + 1] = lc[i * 3 + 2] = m; }
    lg.setAttribute('color', new T.BufferAttribute(lc, 3));
    const plates = laneTextures(theme, 3180 / 480, HALF * 2 / 240), lane = add(lg, skin(std(Object.assign({}, plates, { vertexColors: true, roughness: 1, metalness: 0.62, normalScale: new T.Vector2(0.9, 0.9), envMapIntensity: 0.85 })), 'lane', theme, skinU, HALF)); lane.position.y = 0.5;

    // 건설 자리와 길, 수호자 자리, 수풀을 비켜난 빈 곳
    const clear = (x, z, pad) => Math.abs(z) > HALF + 26 + pad && Math.hypot((x - pit.x) / 1.25, z - pit.z) > 118 + pad && !mapInfo.slots.some((q) => Math.hypot(X(q.x) - x, Z(q.y) - z) < 46 + pad) && !mapInfo.bushes.some((b) => Math.hypot(X(b.x) - x, Z(b.y) - z) < b.r + pad);
    const freeSpot = (pad, zMin, zMax) => { for (let n = 0; n < 40; n++) { const x = -1560 + r() * 3120, z = zMin + r() * (zMax - zMin); if (clear(x, z, pad)) return [x, z]; } return [-1560 + r() * 3120, -470]; };

    /* 정거장 갑판: 가장자리가 우주로 끊긴 두꺼운 판, 뒤쪽의 선체 구획과 창, 탱크와 안테나, 밖으로 뻗은 태양판 */
    const box = new T.BoxGeometry(1, 1, 1);
    if (theme.deck) {
      const back = (x) => -352 - 95 * (1 - smooth(170, 330, Math.abs(x - pit.x))), FRONT = 262, hull = std({ color: C(theme.hull), roughness: 0.55, metalness: 0.55, envMapIntensity: 0.8 }), pale = std({ color: C(theme.plate), roughness: 0.5, metalness: 0.35, envMapIntensity: 0.7 }), lit = new T.MeshBasicMaterial({ toneMapped: false });
      const floor = new T.PlaneGeometry(3400, FRONT + 480, 170, 37), fp = floor.attributes.position, fu = floor.attributes.uv, fc = new Float32Array(fp.count * 3); floor.rotateX(-Math.PI / 2); floor.translate(0, -1.2, (FRONT - 480) / 2);
      for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), z = fp.getZ(i), m = (0.5 + N(x, z, 0.05) * 0.55) * (1 - 0.4 * (1 - smooth(HALF, HALF + 40, Math.abs(z)))) * (1 - 0.35 * smooth(-300, -400, z)); fu.setXY(i, x / 3180 + 0.5, 0.5 - z / (HALF * 2)); fc[i * 3] = m * 0.92; fc[i * 3 + 1] = m * 0.97; fc[i * 3 + 2] = m * 1.06; }
      floor.setAttribute('color', new T.BufferAttribute(fc, 3)); add(floor, std(Object.assign({}, plates, { vertexColors: true, roughness: 1, metalness: 0.45, normalScale: new T.Vector2(0.8, 0.8), envMapIntensity: 0.6 })));
      // 갑판 앞 끝의 난간, 아래로 드러난 선체, 경고 불빛
      const rail = Math.floor(3400 / 85); instanced(box, hull, rail * 2, (d, i, c) => { const x = -1700 + 42 + (i % rail) * 85; if (i < rail) { d.position.set(x, 3, FRONT - 3); d.scale.set(80, 11, 12); } else { d.position.set(x, -46 - (i % 3) * 7, FRONT - 14 - (i % 2) * 7); d.scale.set(82, 84, 22); } c.setScalar(0.6 + r() * 0.5); }, { tint: true });
      const items = [], glass = [], panel = (list, x, y, z, w, h, dep, col) => list.push([x, y, z, w, h, dep, col]);
      for (let i = 0; i < rail; i += 2) panel(glass, -1700 + 42 + i * 85, 9.6, FRONT - 3, 14, 2.4, 3, '#ff9a3c');
      // 선체 구획: 폭과 높이가 다른 상자를 잇고, 앞면과 윗면에 작은 설비와 창을 붙인다
      const mods = []; for (const row of [0, 1]) for (let x = -1690; x < 1690;) { const w = 70 + r() * 130, cx = x + w / 2, z = back(cx) - 34 - row * 96, h = row ? 95 + r() * 130 : 34 + r() * 62; mods.push([cx, z, w - 5, h, 84]); x += w; }
      for (const [x, z, w, h, dep] of mods) {
        const tone = 0.7 + r() * 0.5; panel(items, x, h / 2 - 3, z, w, h, dep, tone); panel(items, x, h - 1, z, w * 0.86, 7, dep * 0.8, tone * 1.25);
        const face = z + dep / 2, cols = Math.floor(w / 22), rows = Math.floor(h / 22), hue = r() < 0.72 ? '#ffd9a0' : '#8fd4ff'; for (let a = 0; a < cols; a++) for (let b = 0; b < rows; b++) { const px = x - w / 2 + (a + 0.5) * w / cols, py = 9 + b * 21, k = r(); if (k < 0.42) panel(glass, px, py + 4, face + 0.8, 9, 3.6, 1.6, r() < 0.2 ? '#1c2740' : hue); else if (k < 0.7) panel(items, px, py + 3, face + 1.5, 7 + r() * 9, 5 + r() * 9, 4 + r() * 4, tone * (0.6 + r())); }
        for (let a = 0; a < 3; a++) panel(items, x + (r() - 0.5) * w * 0.7, h + 6, z + (r() - 0.5) * dep * 0.6, 8 + r() * 22, 8 + r() * 14, 8 + r() * 22, tone * (0.7 + r() * 0.6));
        if (r() < 0.5) panel(glass, x + (r() - 0.5) * w * 0.6, h + 9, z + dep * 0.34, 3, 3, 3, '#ff4fc4');
      }
      instanced(box, hull, items.length, (d, i, c) => { const q = items[i]; d.position.set(q[0], q[1], q[2]); d.scale.set(q[3], q[4], q[5]); c.setScalar(q[6]); }, { tint: true });
      instanced(box, lit, glass.length, (d, i, c) => { const q = glass[i]; d.position.set(q[0], q[1], q[2]); d.scale.set(q[3], q[4], q[5]); c.copy(C(q[6])); }, { tint: true, cast: false });
      // 저장 탱크, 접시 안테나
      const tanks = Array.from({ length: 15 }, (_, i) => { const x = -1560 + i * 222 + (r() - 0.5) * 60; return [x, back(x) + 20, 20 + r() * 12]; }).filter(([x]) => Math.abs(x - pit.x) > 240);
      instanced(new T.CylinderGeometry(1, 1, 1, 20), pale, tanks.length * 3, (d, i, c) => { const [x, z, s] = tanks[Math.floor(i / 3)], n = i % 3; d.position.set(x, n ? (n === 1 ? s * 0.5 : s * 2.1) : s * 1.3, z); d.scale.set(n ? s * 1.06 : s, n ? 5 : s * 2.5, n ? s * 1.06 : s); c.setScalar(n ? 0.45 : 0.85 + r() * 0.25); }, { tint: true });
      instanced(new T.SphereGeometry(1, 20, 8, 0, TAU, 0, Math.PI / 2), pale, tanks.length, (d, i, c) => { const [x, z, s] = tanks[i]; d.position.set(x, s * 2.5, z); d.scale.set(s, s * 0.45, s); c.setScalar(0.95); }, { tint: true });
      const dish = [-1240, -610, 560, 1130].map((x) => [x, back(x) - 70]); instanced(new T.CylinderGeometry(3, 6, 190, 8), hull, dish.length, (d, i) => { d.position.set(dish[i][0], 95, dish[i][1]); }, { tint: true }); // 같은 재질을 쓰는 묶음은 모두 색을 지녀야 한다
      const bowl = instanced(new T.SphereGeometry(1, 26, 8, 0, TAU, 0, 1.1), std({ color: C(theme.plate), roughness: 0.4, metalness: 0.4, side: T.DoubleSide }), dish.length, (d, i) => { d.position.set(dish[i][0], 196, dish[i][1]); d.scale.set(56, 44, 56); d.rotation.set(2.1, (i % 2 ? 1 : -1) * 0.5, 0); }); bowl.castShadow = false;
      // 태양판: 갑판 앞쪽 아래와 양 끝 밖으로
      const cell = document.createElement('canvas'); cell.width = 128; cell.height = 64; const cx = cell.getContext('2d'); cx.fillStyle = '#9fb0cc'; cx.fillRect(0, 0, 128, 64); for (let a = 0; a < 8; a++) for (let b = 0; b < 4; b++) { cx.fillStyle = (a + b) % 3 ? '#16357e' : '#1d449a'; cx.fillRect(a * 16 + 1.5, b * 16 + 1.5, 13, 13); }
      const ct = new T.CanvasTexture(cell); ct.encoding = T.sRGBEncoding; ct.wrapS = ct.wrapT = T.RepeatWrapping; ct.repeat.set(3, 2); instanced(box, std({ map: ct, roughness: 0.25, metalness: 0.5, envMapIntensity: 1.3 }), 14, (d, i) => { d.position.set(-1500 + i * 232, -150, FRONT + 150 + (i % 2) * 26); d.scale.set(200, 5, 210); d.rotation.x = 0.34; }, { cast: false });
      instanced(new T.CylinderGeometry(5, 5, 230, 8), hull, 14, (d, i) => { d.position.set(-1500 + i * 232, -118, FRONT + 60); d.rotation.x = Math.PI / 2 + 0.34; }, { tint: true });
      // 화물 상자, 배관, 바닥 환기구
      const crates = [], paint = ['#c8702a', '#8a94a8', '#2f7f86', '#a8adb8', '#5b6684']; for (let i = 0; i < 46; i++) { const [x, z] = freeSpot(30, i % 3 ? -345 : HALF + 60, i % 3 ? -HALF - 50 : 236), n = 1 + Math.floor(r() * 3), a = (r() - 0.5) * 0.7; for (let k = 0; k < n; k++) crates.push([x + (k === 1 ? 24 : 0), k === 2 ? 27 : 8.5, z + (k === 1 ? 6 : 0), 18 + r() * 8, a + k * 0.2, paint[Math.floor(r() * 5)]]); }
      instanced(box, std({ roughness: 0.6, metalness: 0.3 }), crates.length, (d, i, c) => { const q = crates[i]; d.position.set(q[0], q[1], q[2]); d.scale.set(q[3], 18, q[3] * 0.8); d.rotation.y = q[4]; c.copy(C(q[5])).multiplyScalar(0.55 + r() * 0.4); }, { tint: true });
      instanced(box, hull, crates.length * 2, (d, i, c) => { const q = crates[i >> 1]; d.position.set(q[0], q[1] + (i & 1 ? 6 : -6), q[2]); d.scale.set(q[3] + 1.6, 2, q[3] * 0.8 + 1.6); d.rotation.y = q[4]; c.setScalar(0.6); }, { tint: true });
    }

    /* 용암 호수: 굳은 껍질 사이로 흐르는 용암과 검은 바위 테두리 */
    if (lake) {
      const lx = X(lake.x), lz = Z(lake.y), geo = new T.CircleGeometry(1, 96), lava = add(geo, new T.ShaderMaterial({
        uniforms: { time: uniforms.time, size: { value: new T.Vector2(lake.rx, lake.ry) } },
        vertexShader: 'uniform vec2 size; varying vec2 p; varying vec2 q; void main(){ q = position.xy; p = position.xy * size; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform float time; varying vec2 p; varying vec2 q;
          float h(vec2 a){ return fract(sin(dot(a, vec2(127.1, 311.7))) * 43758.5453); }
          float n(vec2 a){ vec2 i = floor(a), f = fract(a); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + vec2(1,1)), f.x), f.y); }
          float fbm(vec2 a){ return n(a) * 0.55 + n(a * 2.2 + 5.0) * 0.28 + n(a * 4.7) * 0.17; }
          void main(){
            vec2 f = p * 0.022 + vec2(time * 0.05, 0.0), w = vec2(fbm(f + time * 0.03), fbm(f.yx + 7.0 - time * 0.02));
            float k = fbm(f * 1.5 + w * 2.6), crust = smoothstep(0.37, 0.5, k), vein = 1.0 - smoothstep(0.0, 0.055, abs(k - 0.4)), edge = smoothstep(0.80, 1.0, length(q));
            vec3 hot = mix(vec3(0.62, 0.05, 0.003), vec3(1.0, 0.30, 0.03), smoothstep(0.42, 0.2, k)), c = mix(hot * 0.9, vec3(0.034, 0.012, 0.012), crust * 0.94) + vec3(0.9, 0.2, 0.02) * vein * 0.4;
            c += vec3(0.9, 0.2, 0.02) * edge * 0.35; c *= 0.9 + 0.12 * sin(time * 1.3 + p.x * 0.02);
            gl_FragColor = vec4(c, 1.0);
          #include <encodings_fragment>
          }`,
      }), false, false);
      lava.rotation.x = -Math.PI / 2; lava.position.set(lx, 1.4, lz); lava.scale.set(lake.rx, lake.ry, 1);
      // 바위 테두리
      const rim = 150, rockMat2 = std({ color: C(theme.prop), roughness: 0.92, metalness: 0.05, flatShading: true, envMapIntensity: 0.5 }), chunk = new T.IcosahedronGeometry(1, 1), cp = chunk.attributes.position;
      for (let i = 0; i < cp.count; i++) { const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i), k = 0.8 + 0.35 * Math.abs(Math.sin(x * 4.1 + z * 2.7) * Math.cos(y * 3.3)); cp.setXYZ(i, x * k, y * k, z * k); } chunk.computeVertexNormals();
      instanced(chunk, rockMat2, rim, (d, i, c) => { const a = (i + r() * 0.6) / rim * TAU, k = 1 + (r() - 0.35) * 0.035, s = 6 + r() * r() * 9; d.position.set(lx + Math.cos(a) * lake.rx * k, 1 + r() * 2, lz + Math.sin(a) * lake.ry * (k + 0.01)); d.scale.set(s * 1.3, s * (0.5 + r() * 0.5), s); d.rotation.set(r() * 6, r() * 6, r()); c.setScalar(0.6 + r() * 0.7); }, { tint: true });
      // 떠 있는 검은 판과 호수 가운데의 불기둥 바위
      instanced(new T.CylinderGeometry(1, 0.8, 0.35, 7), rockMat2, 16, (d, i, c) => { const a = r() * TAU, k = Math.sqrt(r()) * 0.8, s = 7 + r() * 13; d.position.set(lx + Math.cos(a) * lake.rx * k, 2.4, lz + Math.sin(a) * lake.ry * k); d.scale.set(s, 7, s * 0.7); d.rotation.set(r() * 0.14, r() * 6, r() * 0.14); c.setScalar(0.5 + r() * 0.5); }, { tint: true });
      const halo = glow(theme.veins, 0.3); halo.map = softDot(); const hg = new T.PlaneGeometry(1, 1); hg.rotateX(-Math.PI / 2);
      const hm = add(hg, halo, false, false); hm.position.set(lx, 2.2, lz); hm.scale.set(lake.rx * 3.1, 1, lake.ry * 5.2); hm.renderOrder = 1;
      for (const dx of [-170, 170]) { const l = new T.PointLight(C(theme.veins), 1.5, 330, 1.5); l.position.set(lx + dx, 46, lz); group.add(l); }
      // 솟아오르는 불티
      const EN = 150, ember = new Float32Array(EN * 4); for (let i = 0; i < EN; i++) { const a = r() * TAU, k = Math.sqrt(r()); ember.set([lx + Math.cos(a) * lake.rx * k, r(), lz + Math.sin(a) * lake.ry * k, 0.5 + r()], i * 4); }
      const eg = new T.BufferGeometry(); eg.setAttribute('position', new T.BufferAttribute(new Float32Array(EN * 3), 3)); eg.setAttribute('seed', new T.BufferAttribute(ember, 4));
      const em = new T.Points(eg, new T.ShaderMaterial({ uniforms: { time: uniforms.time, map: { value: halo.map } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
        vertexShader: 'attribute vec4 seed; uniform float time; varying float k; void main(){ k = fract(seed.y + time * 0.16 * seed.w); vec3 p = vec3(seed.x + sin(time * seed.w + seed.y * 40.0) * 9.0 * k, 2.0 + k * 105.0, seed.z + cos(time * 0.8 + seed.x) * 6.0 * k); vec4 v = modelViewMatrix * vec4(p, 1.0); gl_PointSize = (7.0 * seed.w) * 900.0 / -v.z; gl_Position = projectionMatrix * v; }',
        fragmentShader: 'uniform sampler2D map; varying float k; void main(){ gl_FragColor = vec4(vec3(1.0, 0.38, 0.07) * 1.3, texture2D(map, gl_PointCoord).a * (1.0 - k) * min(1.0, k * 8.0)); }' }));
      em.frustumCulled = false; group.add(em);
    }

    // 길목의 화물 컨테이너: 앞쪽은 병사를 가리지 않게 한 층만 쌓는다
    if (theme.deck && mapInfo.rocks) {
      const list = []; for (const q of mapInfo.rocks) { const x = X(q.x), z = Z(q.y), far = z < 0, s = x < 0 ? 1 : -1; list.push([x - 21 * s, 13, z, 78, 26, q.ry * 1.65, '#b4602a'], [x + 41 * s, 11, z + 2, 40, 22, q.ry * 1.5, '#5d6a86']); if (far) list.push([x - 10 * s, 37, z - 3, 62, 21, q.ry * 1.45, '#2f7a80']); }
      instanced(box, std({ roughness: 0.62, metalness: 0.35 }), list.length, (d, i, c) => { const q = list[i]; d.position.set(q[0], q[1], q[2]); d.scale.set(q[3], q[4], q[5]); c.copy(C(q[6])).multiplyScalar(0.85); }, { tint: true });
      const ribs = list.flatMap((q) => { const n = Math.floor(q[3] / 8); return Array.from({ length: n }, (_, i) => [q[0] - q[3] / 2 + (i + 0.5) * q[3] / n, q[1], q[2], 2.6, q[4] - 5, q[5] + 2.4, q[6], 0.62]).concat([[q[0], q[1] + q[4] / 2 - 1.4, q[2], q[3] + 2.4, 3, q[5] + 3, q[6], 0.4], [q[0], q[1] - q[4] / 2 + 1.4, q[2], q[3] + 2.4, 3, q[5] + 3, q[6], 0.4]]); });
      instanced(box, std({ roughness: 0.62, metalness: 0.35 }), ribs.length, (d, i, c) => { const q = ribs[i]; d.position.set(q[0], q[1], q[2]); d.scale.set(q[3], q[4], q[5]); c.copy(C(q[6])).multiplyScalar(q[7]); }, { tint: true });
    }

    /* 빙벽: 눈 덮인 얼음 기둥 무더기. 앞쪽 벽은 길목을 가리지 않게 안쪽이 낮다 */
    const rocks = !theme.deck && mapInfo.rocks || [];
    if (rocks.length) {
      const PN = 74, iceMat = frozen(std({ color: C(theme.ice), emissive: C('#083a70'), emissiveIntensity: 0.4, roughness: 0.12, metalness: 0.1, flatShading: true, envMapIntensity: 1.25 }), skinU), snowMat = std({ color: C(theme.snow), roughness: 0.95, metalness: 0, flatShading: true, envMapIntensity: 0.55 });
      const prism = new T.CylinderGeometry(0.72, 1, 1, 6), capGeo = new T.CylinderGeometry(0.55, 0.78, 1, 6), at = []; prism.translate(0, 0.5, 0); capGeo.translate(0, 0.5, 0);
      for (const L of rocks) {
        const lx = X(L.x), lz = Z(L.y), front = lz > 0;
        for (let i = 0; i < PN; i++) {
          const a = i * 2.39996, k = Math.sqrt((i + 0.5) / PN), x = Math.cos(a) * k, z = Math.sin(a) * k, inner = (front ? z + 1 : 1 - z) * L.ry, w = 9 + r() * r() * 25;
          at.push({ x: lx + x * (L.rx - 9), z: lz + z * (L.ry - 9), w, h: Math.min((front ? 9 : 22) + inner * (front ? 0.62 : 0.75), (16 + r() * r() * 105) * (1.15 - k * 0.6)), ry: r() * 6, rx: x * -0.12 + (r() - 0.5) * 0.16, rz: (r() - 0.5) * 0.16 });
        }
        const base = add(new T.SphereGeometry(1, 40, 10, 0, TAU, 0, Math.PI / 2), snowMat); base.position.set(lx, -1, lz); base.scale.set(L.rx + 5, 17, L.ry + 5);
      }
      const place = (d, q) => { d.position.set(q.x, -2, q.z); d.rotation.set(q.rx, q.ry, q.rz); };
      instanced(prism, iceMat, at.length, (d, i, c) => { const q = at[i]; place(d, q); d.scale.set(q.w, q.h, q.w); const m = 0.55 + r() * r() * 1.1; c.setRGB(m * (0.85 + r() * 0.3), m, m); }, { tint: true });
      const topped = at.filter((q, i) => i % 5 < 2 && q.h < 60); // 눈을 이지 않은 기둥은 푸른 얼음이 드러난다
      instanced(capGeo, snowMat, topped.length, (d, i, c) => { const q = topped[i]; place(d, q); d.translateY(q.h - 1); d.scale.set(q.w * 1.02, 2.5 + q.w * 0.14, q.w * 1.02); c.setScalar(0.85 + r() * 0.25); }, { tint: true });
    }

    /* 전선 가장자리: 턱과 영토 색 불빛 (탑이 무너지면 경계가 밀린다) */
    const SEG = 60, segs = Math.floor(3180 / SEG), curb = std({ color: C(theme.laneDark), roughness: 0.5, metalness: 0.7 });
    const curbGeo = new T.BoxGeometry(SEG - 3, 8, 11);
    instanced(curbGeo, curb, segs * 2, (d, i) => { d.position.set(-1590 + SEG / 2 + (i % segs) * SEG, 2.5, (i < segs ? -1 : 1) * (HALF + 6)); });
    const strips = instanced(new T.BoxGeometry(SEG - 16, 1.6, 2.4), new T.MeshBasicMaterial({ toneMapped: false }), segs * 2, (d, i) => { d.position.set(-1590 + SEG / 2 + (i % segs) * SEG, 7, (i < segs ? -1 : 1) * (HALF + 5)); }, { tint: true, cast: false });
    const allyCol = C(teams[0]), foeCol = C(teams[1]); let border = null;
    function setBorder(x) { // x: 전장 좌표
      if (x === border) return; border = x; skinU.border.value = x;
      for (let i = 0; i < segs * 2; i++) strips.setColorAt(i, -1590 + SEG / 2 + (i % segs) * SEG < x ? allyCol : foeCol);
      strips.instanceColor.needsUpdate = true;
    }
    setBorder(0);

    /* 가로등과 바닥에 번지는 빛 */
    const dot = softDot(), lamps = [];
    for (let x = -1410; x <= 1410; x += 235) for (const s of [-1, 1]) if (!mapInfo.slots.some((q) => Math.hypot(X(q.x) - x, Z(q.y) - s * (HALF + 20)) < 46)) lamps.push([x, s * (HALF + 20), x < 0]);
    const postGeo = new T.CylinderGeometry(1.8, 4, 34, 6), lampMat = std({ color: C('#3b4260'), roughness: 0.4, metalness: 0.8 });
    instanced(postGeo, lampMat, lamps.length, (d, i) => { d.position.set(lamps[i][0], 16, lamps[i][1]); });
    instanced(new T.OctahedronGeometry(4.2), new T.MeshBasicMaterial({ toneMapped: false }), lamps.length, (d, i, c) => { d.position.set(lamps[i][0], 37, lamps[i][1]); d.scale.y = 1.5; c.copy(lamps[i][2] ? C('#a8f0ff') : C('#ffb0a8')); }, { tint: true, cast: false });
    const pool = glow('#ffffff', 0.16); pool.map = dot;
    const poolGeo = new T.PlaneGeometry(1, 1); poolGeo.rotateX(-Math.PI / 2);
    const pools = lamps.map((l) => [l[0], l[1], 130, l[2] ? '#5fe0ff' : '#ff6a5f']);
    pools.push([-1430, 0, 620, '#2fb8ff'], [1430, 0, 620, '#ff4350'], [pit.x, pit.z, 420, '#ffb347']);

    /* 바위, 수정, 잔해: 건설 자리와 길은 비워 둔다 */
    const rockGeo = new T.IcosahedronGeometry(1, 2), pebble = new T.IcosahedronGeometry(1, 1); // 잔돌은 면을 적게
    for (const q of [rockGeo, pebble]) { const rp = q.attributes.position; for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i), k = 0.72 + 0.4 * Math.abs(Math.sin(x * 3.1 + y * 1.7) * Math.cos(z * 2.9 - y * 2.3)) + 0.12 * Math.sin(x * 9 + z * 7); rp.setXYZ(i, x * k, y * k, z * k); } q.computeVertexNormals(); }
    const rockMat = std({ color: C(theme.prop), roughness: 0.9, metalness: 0.05, flatShading: true, envMapIntensity: 0.5 });
    const rock = (n, lo, hi, zMin, zMax) => instanced(hi > 12 ? rockGeo : pebble, rockMat, n, (d, i, c) => { const s = lo + r() * r() * (hi - lo), [x, z] = freeSpot(s, zMin, zMax); d.position.set(x, height(x, z) + s * 0.25, z); d.scale.set(s * (0.8 + r() * 0.6), s * (0.6 + r() * 0.7), s * (0.8 + r() * 0.6)); d.rotation.set(r() * 6, r() * 6, r() * 6); c.setScalar(0.65 + r() * 0.6); }, { tint: true });
    if (!theme.deck) { rock(70, 12, 46, -350, -175); rock(150, 3, 10, -340, 250); rock(40, 10, 34, 195, 290); rock(50, 30, 90, -470, -375); }
    if (theme.snow) { // 길가와 절벽 아래에 쌓인 눈
      const drift = new T.SphereGeometry(1, 14, 6, 0, TAU, 0, Math.PI / 2);
      instanced(drift, std({ color: C(theme.snow), roughness: 0.96, metalness: 0, envMapIntensity: 0.55 }), 190, (d, i, c) => { const s = 14 + r() * r() * 58, [x, z] = i % 3 ? freeSpot(s * 0.5, -350, 255) : [-1560 + r() * 3120, (r() < 0.5 ? -1 : 1) * (HALF + 14 + r() * 14)], k = i % 3 ? s : 10 + r() * 14; d.position.set(x, height(x, z) - 1.5, z); d.scale.set(k * (1.2 + r()), 3 + k * 0.2, k * 0.8); d.rotation.y = (r() - 0.5) * 0.8; c.setScalar(0.8 + r() * 0.25); }, { tint: true, cast: false });
    }
    const cg = new T.CylinderGeometry(0.55, 1, 2.4, 6); cg.translate(0, 1.2, 0);
    const tipGeo = new T.ConeGeometry(0.55, 0.9, 6); tipGeo.translate(0, 2.85, 0);
    const crystalGeo = (() => { const g = new T.BufferGeometry(), a = cg.toNonIndexed(), b = tipGeo.toNonIndexed(); for (const k of ['position', 'normal']) { const u = a.attributes[k].array, w = b.attributes[k].array, o = new Float32Array(u.length + w.length); o.set(u); o.set(w, u.length); g.setAttribute(k, new T.BufferAttribute(o, 3)); } return g; })();
    const crystalMat = std({ color: C(theme.crystal), emissive: C(theme.crystalGlow), emissiveIntensity: theme.deck ? 0 : 0.5, roughness: 0.18, metalness: 0.15, flatShading: true, envMapIntensity: 0.9 });
    const clusters = Array.from({ length: theme.deck ? 13 : 26 }, () => freeSpot(26, -345, 262));
    for (const [x, z] of clusters) pools.push([x, z, 150, theme.crystalGlow]);
    if (theme.deck) { // 축전기: 흰 기둥과 빛나는 고리
      const spots = clusters.flatMap(([x, z]) => [[x, z, 1], [x + 24, z + 9, 0.7], [x - 20, z + 13, 0.55]]);
      instanced(new T.CylinderGeometry(7, 8.5, 1, 12), crystalMat, spots.length * 2, (d, i, c) => { const q = spots[i >> 1], top = i & 1; d.position.set(q[0], top ? 40 * q[2] : 15 * q[2], q[1]); d.scale.set(q[2] * (top ? 0.8 : 1.25), (top ? 14 : 30) * q[2], q[2] * (top ? 0.8 : 1.25)); c.setScalar(top ? 0.35 : 0.8); }, { tint: true });
      instanced(new T.CylinderGeometry(7.4, 7.4, 4, 16), new T.MeshBasicMaterial({ color: C(theme.crystalGlow), toneMapped: false }), spots.length, (d, i) => { const q = spots[i]; d.position.set(q[0], 31.5 * q[2], q[1]); d.scale.set(q[2], q[2], q[2]); }, { cast: false });
    } else instanced(crystalGeo, crystalMat, clusters.length * 6, (d, i) => {
      const [x, z] = clusters[Math.floor(i / 6)], n = i % 6, a = n * 1.25 + r(), k = n === 0 ? 0 : 7 + r() * 9, s = n === 0 ? 6 + r() * 5 : 2.5 + r() * 3.5;
      d.position.set(x + Math.cos(a) * k, height(x, z) - 2, z + Math.sin(a) * k); d.scale.set(s, s * (1.5 + r()), s); d.rotation.set(Math.sin(a) * 0.5 * (n ? 1 : 0.15), r() * 6, -Math.cos(a) * 0.5 * (n ? 1 : 0.15));
    });

    const poolMesh = instanced(poolGeo, pool, pools.length, (d, i, c) => { const p = pools[i]; d.position.set(p[0], 1.6 + i * 0.004, p[1]); d.scale.set(p[2], 1, p[2]); c.copy(C(p[3])); }, { tint: true, cast: false });
    poolMesh.receiveShadow = false; poolMesh.renderOrder = 1;

    /* 수풀: 바람에 흔들리는 외계 풀 */
    const blade = new T.PlaneGeometry(1, 1, 1, 5); blade.translate(0, 0.5, 0);
    const bp = blade.attributes.position, bc = new Float32Array(bp.count * 3), g0 = C(theme.grass[0]), g1 = C(theme.grass[1]);
    for (let i = 0; i < bp.count; i++) { const y = bp.getY(i); bp.setX(i, bp.getX(i) * (1 - y * y * 0.94)); bp.setZ(i, y * y * 0.42); tmp.copy(g0).lerp(g1, Math.pow(y, 1.4)); bc.set([tmp.r, tmp.g, tmp.b], i * 3); }
    blade.setAttribute('color', new T.BufferAttribute(bc, 3)); blade.computeVertexNormals();
    const grassMat = std({ vertexColors: true, roughness: 0.55, metalness: 0, side: T.DoubleSide, envMapIntensity: 0.7 });
    grassMat.onBeforeCompile = (sh) => {
      sh.uniforms.time = uniforms.time;
      sh.vertexShader = 'uniform float time;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 root0 = instanceMatrix[3].xyz; transformed.z += position.y * position.y * 0.28 * sin(time * 1.7 + root0.x * 0.045 + root0.z * 0.06);');
    };
    const PER = 230, bushes = mapInfo.bushes;
    if (theme.deck) for (const b of bushes) { // 수경 정원: 화분 테두리와 흙
      const tub = add(new T.TorusGeometry(b.r + 5, 5, 5, 8), std({ color: C(theme.plate), roughness: 0.5, metalness: 0.4, flatShading: true }), true); tub.rotation.set(-Math.PI / 2, 0, Math.PI / 8); tub.position.set(X(b.x), 1.5, Z(b.y));
      const soil = add(new T.CircleGeometry(b.r + 4, 8), std({ color: C('#1c2a22'), roughness: 1 })); soil.rotation.set(-Math.PI / 2, 0, Math.PI / 8); soil.position.set(X(b.x), 1.2, Z(b.y));
    }
    instanced(blade, grassMat, PER * bushes.length, (d, i, c) => {
      const b = bushes[Math.floor(i / PER)], n = i % PER, a = n * 2.39996, k = b.r * Math.sqrt((n + 0.5) / PER), h = (24 + r() * 26) * (1 - 0.35 * k / b.r);
      d.position.set(X(b.x) + Math.cos(a) * k, -1, Z(b.y) + Math.sin(a) * k); d.scale.set(5 + r() * 4, h, h); d.rotation.set(0, r() * TAU, 0); c.setScalar(0.7 + r() * 0.6);
    }, { tint: true });
    const pod = new T.MeshBasicMaterial({ color: C(theme.grass[1]).multiplyScalar(1.5), toneMapped: false });
    instanced(new T.IcosahedronGeometry(1.7, 0), pod, 14 * bushes.length, (d, i) => { const b = bushes[Math.floor(i / 14)], a = r() * TAU, k = b.r * Math.sqrt(r()) * 0.9; d.position.set(X(b.x) + Math.cos(a) * k, 22 + r() * 16, Z(b.y) + Math.sin(a) * k); }, { cast: false });

    /* 수호자의 제단: 조각난 돌판 세 단, 빛나는 홈, 둘러선 기둥 */
    const [slabCol, runeCol] = theme.altar, slab = std({ color: C(slabCol), roughness: 0.8, metalness: 0.12, flatShading: true }), rune = new T.MeshBasicMaterial({ color: C(runeCol), toneMapped: false }), altar = new T.Group(); altar.position.set(pit.x, 0, pit.z); altar.scale.z = 0.62; group.add(altar);
    const wedge = (r0, r1, n, h) => { const q = new T.Shape(), a = Math.PI / n - 0.012, m = 5; for (let k = 0; k <= m; k++) q.lineTo(Math.cos(-a + 2 * a * k / m) * r1, Math.sin(-a + 2 * a * k / m) * r1); for (let k = m; k >= 0; k--) q.lineTo(Math.cos(-a + 2 * a * k / m) * r0, Math.sin(-a + 2 * a * k / m) * r0); const g = new T.ExtrudeGeometry(q, { depth: h, bevelEnabled: false }); g.rotateX(-Math.PI / 2); return g; };
    for (const [r0, r1, n, y] of [[97, 128, 20, 0], [63, 95, 14, 2], [30, 61, 9, 3.6], [2, 28, 5, 4.6]]) altar.add(instanced(wedge(r0, r1, n, 3), slab, n, (d, i, c) => { d.position.set(0, y - 1.4 - r() * 1.3, 0); d.rotation.set(0, i / n * TAU, 0); d.scale.set(1, 1, 1); c.setScalar(0.72 + r() * 0.55); }, { tint: true }));
    for (const [rad, y, w] of [[96, 2.2, 1.5], [62, 4.2, 1.5], [29, 5.8, 1.2]]) { const m = new T.Mesh(new T.RingGeometry(rad - w, rad + w, 64), rune); m.rotation.x = -Math.PI / 2; m.position.y = y; altar.add(m); }
    const nick = new T.PlaneGeometry(1, 1); nick.rotateX(-Math.PI / 2);
    altar.add(instanced(nick, rune, 24, (d, i) => { const out = i % 2, a = (i + 0.5) / 24 * TAU, k = out ? 112 : 78; d.position.set(Math.cos(a) * k, out ? 1.9 : 3.8, Math.sin(a) * k); d.rotation.set(0, -a, 0); d.scale.set(out ? 15 : 11, 1, out ? 1.7 : 1.3); }, { cast: false }));
    const pillar = new T.CylinderGeometry(5.5, 9, 1, 5), post = (i) => { const a = Math.PI + (i + 0.5) / 9 * Math.PI; return [Math.cos(a) * 146, Math.sin(a) * 148, i % 3 === 1 ? 24 : 58 + (i % 2) * 16]; }; pillar.translate(0, 0.5, 0);
    altar.add(instanced(pillar, slab, 9, (d, i, c) => { const [x, z, h] = post(i); d.position.set(x, 0, z); d.scale.set(1, h, 1); d.rotation.set(0, i * 1.3, 0); c.setScalar(0.8 + r() * 0.4); }, { tint: true }));
    altar.add(instanced(new T.CylinderGeometry(9.5, 7.5, 7, 5), slab, 6, (d, i, c) => { const [x, z, h] = post([0, 2, 3, 5, 6, 8][i]); d.position.set(x, h + 2, z); d.rotation.set(0, i, 0); d.scale.set(1, 1, 1); c.setScalar(1.1); }, { tint: true }));
    altar.add(instanced(new T.OctahedronGeometry(4.5, 0), rune, 6, (d, i) => { const [x, z, h] = post([0, 2, 3, 5, 6, 8][i]); d.position.set(x, h + 14, z); d.rotation.set(0, i, 0); d.scale.set(1, 1.9, 1.6); }, { cast: false }));

    /* 본진 바닥 문양 */
    for (const [x, col] of [[X(S.BASE_X[0]), teams[0]], [X(S.BASE_X[1]), teams[1]]]) {
      const plate = add(new T.CylinderGeometry(128, 134, 3, 8), curb); plate.position.set(x, 0, 0); plate.rotation.y = Math.PI / 8;
      for (const [rad, w, op] of [[118, 2.2, 0.9], [84, 1.2, 0.6]]) { const m = new T.Mesh(new T.RingGeometry(rad - w, rad, 8), glow(col, op)); m.rotation.set(-Math.PI / 2, 0, Math.PI / 8); m.position.set(x, 2.2, 0); group.add(m); }
      const rays = new T.InstancedMesh(poolGeo, glow(col, 0.5), 8), d = new T.Object3D();
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; d.position.set(x + Math.cos(a) * 101, 2.3, Math.sin(a) * 101); d.rotation.y = -a; d.scale.set(24, 1, 3); d.updateMatrix(); rays.setMatrixAt(i, d.matrix); }
      rays.frustumCulled = false; group.add(rays);
    }

    /* 하늘: 성운, 별, 행성 */
    const sky = new T.Mesh(new T.SphereGeometry(4800, 24, 16), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: C(theme.nebula[0]) }, b: { value: C(theme.nebula[1]) }, c: { value: C(theme.nebula[2]) } },
      vertexShader: 'varying vec3 d; void main(){ d = position / 4800.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 a; uniform vec3 b; uniform vec3 c; varying vec3 d;
        float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
        float fbm(vec3 p){ return n(p) * 0.5 + n(p * 2.1) * 0.27 + n(p * 4.3) * 0.15 + n(p * 8.9) * 0.08; }
        void main(){ vec3 p = normalize(d); float q = fbm(p * 5.0), w = fbm(p * 7.0 + q * 2.0); vec3 k = a + b * smoothstep(0.45, 0.8, w) * 1.4 + c * smoothstep(0.5, 0.85, q) * 1.2; gl_FragColor = vec4(k, 1.0);
        #include <encodings_fragment>
        }`,
    }));
    group.add(sky);
    const star = new Float32Array(2600 * 3), starCol = new Float32Array(2600 * 3);
    for (let i = 0; i < 2600; i++) { star[i * 3] = -3800 + r() * 7600; star[i * 3 + 1] = -600 - r() * 1100; star[i * 3 + 2] = -3000 + r() * 4600; const k = 0.35 + r() * 0.65; tmp.set(r() < 0.25 ? '#ffd9b0' : '#c4d2ff').convertSRGBToLinear().multiplyScalar(k); starCol.set([tmp.r, tmp.g, tmp.b], i * 3); }
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(star, 3)); sg.setAttribute('color', new T.BufferAttribute(starCol, 3));
    group.add(new T.Points(sg, new T.PointsMaterial({ size: 5, vertexColors: true, fog: false, toneMapped: false })));
    const bands = tileNoise(256, 128, 3, 10, 5, 77), pb = new Uint8Array(256 * 128 * 4), pc = theme.planet.map(rgb);
    for (let i = 0; i < bands.length; i++) { const k = Math.max(0, Math.min(0.999, (bands[i] - 0.25) * 2)) * 2, p = pc[Math.floor(k)], q = pc[Math.floor(k) + 1]; for (let c = 0; c < 3; c++) pb[i * 4 + c] = p[c] + (q[c] - p[c]) * (k % 1); pb[i * 4 + 3] = 255; }
    const planet = new T.Mesh(new T.SphereGeometry(460, 48, 32), std({ map: dataTexture(pb, 256, 128, true, 1, 1), roughness: 1, fog: false, envMapIntensity: 0.2 }));
    planet.position.set(700, -1150, -1200); planet.rotation.z = 0.35; group.add(planet);
    const belt = new T.Mesh(new T.RingGeometry(560, 760, 80), new T.MeshBasicMaterial({ color: C(theme.planet[1]), transparent: true, opacity: 0.3, side: T.DoubleSide, depthWrite: false, fog: false }));
    belt.position.copy(planet.position); belt.rotation.set(-1.15, 0.3, 0); group.add(belt);

    /* 공중에 떠다니는 먼지 */
    const DN = 420, dust = new Float32Array(DN * 3);
    for (let i = 0; i < DN; i++) { dust[i * 3] = -1650 + r() * 3300; dust[i * 3 + 1] = 12 + r() * 190; dust[i * 3 + 2] = -360 + r() * 640; }
    const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.BufferAttribute(dust, 3));
    const dm = new T.PointsMaterial({ size: 5, map: dot, color: C(theme.key), transparent: true, opacity: 0.4, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
    const motes = new T.Points(dg, dm); motes.frustumCulled = false; group.add(motes);

    /* 날씨: 화면을 따라다니는 눈송이나 재. 눈보라 때는 옆으로 빠르게 흩날린다 */
    const wx = theme.weather, lite = { flakes: null, n: 0 }, air = { drift: { value: 0 }, sink: { value: 0 }, cx: { value: 0 }, storm: { value: 0 }, scale: { value: 700 } }; let sheet = null;
    if (wx) {
      const n = wx.n * (mapInfo.storm ? 2 : 1), seed = new Float32Array(n * 4), wg = new T.BufferGeometry(); for (let i = 0; i < seed.length; i++) seed[i] = r();
      wg.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); wg.setAttribute('seed', new T.BufferAttribute(seed, 4));
      const flakes = new T.Points(wg, new T.ShaderMaterial({ uniforms: Object.assign({ time: uniforms.time, map: { value: dot }, color: { value: C(wx.color) }, size: { value: wx.size }, alpha: { value: wx.alpha }, base: { value: mapInfo.storm ? 0.5 : 1 } }, air), transparent: true, depthWrite: false, blending: wx.add ? T.AdditiveBlending : T.NormalBlending,
        vertexShader: 'attribute vec4 seed; uniform float time, drift, sink, cx, storm, size, scale, base; varying float k; void main(){ float W = 1900.0, y = fract(seed.y - sink * (0.6 + seed.w * 0.8)); vec3 p = vec3(mod(seed.x * W + drift * (0.7 + seed.w * 0.6) - cx, W) - W * 0.5 + cx, 4.0 + y * 420.0, -430.0 + seed.z * 760.0); p.x += sin(time * (0.6 + seed.w) + seed.z * 60.0) * 14.0; p.z += cos(time * (0.5 + seed.w) + seed.x * 60.0) * 10.0; k = (seed.w * 0.999 < base + storm * (1.0 - base) ? 1.0 : 0.0) * min(1.0, y * 14.0) * (0.55 + 0.45 * seed.x); vec4 v = modelViewMatrix * vec4(p, 1.0); gl_PointSize = size * (0.6 + seed.x * 0.9) * (1.0 + storm * 2.4) * scale / -v.z; gl_Position = projectionMatrix * v; }',
        fragmentShader: 'uniform sampler2D map; uniform vec3 color; uniform float alpha, storm; varying float k; void main(){ if (k < 0.01) discard; vec2 c = gl_PointCoord - 0.5; c.y = (c.y + c.x * 0.16 * storm) * (1.0 + storm * 3.4); gl_FragColor = vec4(color, max(c.y * c.y, c.x * c.x) > 0.25 ? 0.0 : texture2D(map, c + 0.5).a * alpha * k);\n#include <encodings_fragment>\n}' }));
      flakes.frustumCulled = false; flakes.renderOrder = 6; group.add(flakes); lite.flakes = wg; lite.n = n;
    }
    if (mapInfo.storm) { // 바닥을 훑고 가는 눈안개
      sheet = add(new T.PlaneGeometry(3300, 900), new T.ShaderMaterial({ uniforms: Object.assign({ time: uniforms.time, color: { value: C('#dce8f6') } }, air), transparent: true, depthWrite: false,
        vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform float drift, storm, time; uniform vec3 color; varying vec2 p;
          float h(vec2 a){ return fract(sin(dot(a, vec2(127.1, 311.7))) * 43758.5453); }
          float n(vec2 a){ vec2 i = floor(a), f = fract(a); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + vec2(1,1)), f.x), f.y); }
          void main(){ vec2 q = vec2((p.x - drift * 0.8) * 0.0035, p.y * 0.011 + sin(p.x * 0.004 + time * 0.4) * 0.25); float k = n(q) * 0.6 + n(q * 2.3 + 4.0) * 0.28 + n(q * 5.1) * 0.12; gl_FragColor = vec4(color, smoothstep(0.36, 0.8, k) * storm * 0.62);
          #include <encodings_fragment>
          }` }), false, false);
      sheet.rotation.x = -Math.PI / 2; sheet.position.set(0, 58, -40); sheet.renderOrder = 5;
    }
    let storm = 0, last = 0; const fogCalm = C(theme.fog), fogStorm = C('#8fa9c6');

    /* 조명과 반사 */
    scene.fog = new T.Fog(C(theme.fog), 1300, 3400); scene.background = C(theme.fog);
    const hemi = new T.HemisphereLight(C(theme.hemiTop), C(theme.hemiLow), theme.hemiPower); group.add(hemi);
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = theme.exposure;
    const env = root.NF_LOOK.environment(renderer, { sky: theme.sky, horizon: theme.horizon, ground: theme.under, key: theme.key, rim: theme.rim });
    scene.environment = env.texture;

    return {
      theme, height, setBorder,
      setQuality(high) { if (lite.flakes) lite.flakes.setDrawRange(0, high ? lite.n : lite.n * 0.45 | 0); }, // 낮은 화질에서는 눈송이를 줄인다
      // o: { cx 화면 가운데(세계 좌표), storm 0|1, scale 점 크기 기준(세로 픽셀) }
      update(time, o) {
        const dt = Math.max(0, Math.min(0.1, time - last)); last = time; uniforms.time.value = time;
        if (o && wx) {
          storm += Math.max(-dt * 0.7, Math.min(dt * 0.7, o.storm - storm)); air.storm.value = storm; air.cx.value = o.cx; air.scale.value = o.scale; air.drift.value += dt * wx.wind * (1 + storm * 17); air.sink.value += dt * wx.fall * (1 + storm * 1.6);
          if (sheet) { sheet.visible = storm > 0.01; scene.fog.color.copy(fogCalm).lerp(fogStorm, storm * 0.7); scene.fog.near = 1300 - storm * 700; scene.fog.far = 3400 - storm * 1300; }
        } motes.position.y = Math.sin(time * 0.35) * 9; motes.position.x = Math.sin(time * 0.11) * 40; planet.rotation.y = time * 0.01;
      },
      dispose() {
        scene.remove(group); env.dispose(); scene.environment = null;
        const seen = new Set();
        group.traverse((o) => {
          if (o.geometry) seen.add(o.geometry);
          if (o.material) { seen.add(o.material); for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap']) if (o.material[k]) seen.add(o.material[k]); }
          if (o.isInstancedMesh) o.dispose();
        });
        seen.forEach((t) => t.dispose());
      },
    };
  }

  root.NF_WORLD = { build, THEMES, C, softDot };
})(window);
