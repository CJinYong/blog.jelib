/* 최전선 화면 속도 재기. 시계와 난수를 묶어 늘 같은 장면을 그리므로 고치기 전후를 그대로 견줄 수 있다.
     node tools/fps-perf.js [게임 폴더] [항목…]
       --map=field,canyon,city,harbor   --quality=high,low   --scene=battle,crowd,allies,boss,colossus   --screen=pc|phone|small(시간과 점 읽기의 기본)
       --count    그리기 호출·삼각형·텍스처와 버퍼 메모리·자바스크립트 시간 (기본)
       --pixel    셰이더마다 칠한 화면 점과 텍스처 읽기 횟수 (흔들리지 않는 값)
       --time     한 장면의 CPU 시간. 소프트웨어 렌더러의 모든 스레드를 더해 다른 작업의 영향을 덜 받는다 (리눅스)
       --shader   셰이더를 하나씩 빼 보며 CPU 시간에서 차지하는 몫
       --boot     첫 실행: 단계마다 걸린 시간, 가장 길게 멈춘 시간, 무늬·모델·셰이더 내역
       --hitch    처음 나타나는 적·무기·효과, 화질과 전장 바꾸기에서 가장 길게 멈춘 시간. --hitch=map 은 전장 바꾸기만 잰다(--map=harbor,city 처럼 차례를 고른다. h1 처럼 적으면 그 작전으로 출격한다)
       --rounds=9 되풀이 수(가운데 값을 쓴다)   --throttle=4 기기를 몇 배 느리게   --json=파일
   소프트웨어 렌더러의 시간은 실제 휴대폰의 시간이 아니다. 앞뒤를 견주는 데만 쓴다 */
const fs = require('fs'), path = require('path');
const ARGS = ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'];
const SCREEN = { pc: { width: 1280, height: 720 }, phone: { width: 844, height: 390 }, small: { width: 640, height: 360 } };
const mid = (a, k) => a.slice().sort((x, y) => x - y)[Math.floor(a.length * (k == null ? 0.5 : k))];

/* ---------------- 페이지에 심는 것 ---------------- */
// opt: { fixed 시계를 묶는다, probe 화면 점을 세도록 셰이더를 고친다 }
function inject(opt) {
  const now = performance.now.bind(performance), W = window.__perf = { now, calls: 0, tris: 0, by: new Map(), names: new Map(), skip: null, mark: null, spent: {}, bytes: { tex: 0, buf: 0, target: 0 } };
  if (opt.fixed) {
    let t = 1000, q = [], seed = 1; W.auto = true; performance.now = () => t; Date.now = () => 1.7e12 + t;
    W.seed = (n) => { seed = n; }; Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    window.requestAnimationFrame = (f) => { q.push(f); return q.length; };
    W.tick = () => { t += 1000 / 60 + 0.01; const c = q; q = []; for (const f of c) f(t); };
    const pump = () => { if (!W.auto) return; W.tick(); setTimeout(pump, 0); }; setTimeout(pump, 0);
  }
  /* 셰이더 이름표: 원본에 들어 있는 특징으로 알아본다 */
  const NAME = [[/main\(\)\{ gl_FragColor = vec4\(0\.0\); \}/, '총 자리'], [/uniform float uGone|#define uGone/, 'kit 재질'], [/uniform sampler2D tN;/, '바닥'], [/uniform float uStrata/, '바위'], [/uniform sampler2D mask/, '하늘'], [/uniform float bands/, '행성'], [/float puff\(/, '효과 조각'], [/float hex\(/, '장막'], [/uniform float fill/, '위험 표시'], [/float tick = floor/, '웅덩이'], [/float crust/, '용암'], [/floorLit/, '고층 건물'], [/uniform float k; varying float h/, '산등성이'], [/plume|0\.92 \)/, '연기'], [/uniform vec2 d; varying vec2 v/, '번짐 흐림'], [/uniform float cut/, '번짐 추출'], [/uniform float contrast/, '합성'], [/float vn\(vec2/, '무늬 굽기'], [/packDepthToRGBA\( gl_FragCoord|RGBADepthPacking|DEPTH_PACKING/, '그림자'], [/gl_PointCoord/, '별·먼지']];
  const name = (src) => { for (const [re, n] of NAME) if (re.test(src)) return n; const m = /SHADER_NAME (\w+)/.exec(src); return m ? m[1] : '기타'; };
  const G = window.WebGL2RenderingContext && WebGL2RenderingContext.prototype; if (!G) return;
  const O = {}; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'useProgram', 'shaderSource', 'attachShader', 'linkProgram', 'compileShader', 'getProgramParameter', 'getProgramInfoLog', 'getShaderInfoLog', 'getShaderParameter', 'getActiveUniform', 'texImage2D', 'generateMipmap', 'deleteTexture', 'bindTexture', 'activeTexture', 'renderbufferStorage', 'renderbufferStorageMultisample', 'deleteRenderbuffer', 'bindRenderbuffer', 'bufferData', 'bindBuffer', 'deleteBuffer', 'blitFramebuffer', 'bindFramebuffer', 'copyTexImage2D']) O[k] = G[k];
  W.O = O;
  let prog = null, fb = null; const src = new WeakMap(), frag = new WeakMap();
  const TAPS = 'texture2D|textureCube|texture2DLodEXT|textureCubeLodEXT|textureLod|texture';
  G.shaderSource = function (s, text) {
    let t = text; const isFrag = /gl_FragColor|pc_fragColor|out highp vec4/.test(text) && !/gl_Position/.test(text); if (isFrag) src.set(s, name(text));
    // 켜면 마지막에 색 대신 표시값을 적는다: perfOn 1 은 화면 점, 2 는 그 점에서 읽은 텍스처 수
    if (opt.probe && isFrag && /precision highp float;/.test(text)) {
      t = t.replace(/void\s+main\s*\(\s*(void)?\s*\)/, 'void perfMain()'); const at = t.lastIndexOf('precision highp int;'), cut = at >= 0 && at < 4000 ? at + 20 : t.indexOf('precision highp float;') + 22, head = t.slice(0, cut), body = t.slice(cut).replace(new RegExp(`\\b(${TAPS})\\s*\\(`, 'g'), 'perf_$1(');
      const es3 = /#version 300/.test(t), D = `\nfloat perfN = 0.0; uniform float perfOn; uniform float perfMark;
        ${[['texture2D', 'sampler2D', 'vec2'], ['textureCube', 'samplerCube', 'vec3']].map(([f, s, v]) => `vec4 perf_${f}(${s} s, ${v} u){ perfN += 1.0; return ${es3 ? 'texture' : f}(s, u); } vec4 perf_${f}(${s} s, ${v} u, float b){ perfN += 1.0; return ${es3 ? 'texture' : f}(s, u, b); }`).join('\n')}
        ${es3 ? 'vec4 perf_texture(sampler2D s, vec2 u){ perfN += 1.0; return texture(s, u); } vec4 perf_texture(samplerCube s, vec3 u){ perfN += 1.0; return texture(s, u); } ' + ['textureCubeLodEXT', 'textureLod'].map((f) => `vec4 perf_${f}(samplerCube s, vec3 u, float l){ perfN += 1.0; return textureLod(s, u, l); }`).join(' ') + ['texture2DLodEXT', 'textureLod'].map((f) => `vec4 perf_${f}(sampler2D s, vec2 u, float l){ perfN += 1.0; return textureLod(s, u, l); }`).join(' ') : ''}\n`;
      t = head + D + body + '\nvoid main(){ perfMain(); if (perfOn > 1.5) gl_FragColor = vec4(perfMark * perfN); else if (perfOn > 0.5) gl_FragColor = vec4(perfMark); }';
    }
    return O.shaderSource.call(this, s, t);
  };
  G.attachShader = function (p, s) { if (src.has(s)) frag.set(p, src.get(s)); return O.attachShader.call(this, p, s); };
  G.linkProgram = function (p) { W.linked = (W.linked || 0) + 1; return O.linkProgram.call(this, p); };
  // 준비하느라 기다린 시간
  for (const k of ['compileShader', 'linkProgram', 'getProgramParameter', 'getProgramInfoLog', 'getShaderInfoLog', 'getShaderParameter', 'getActiveUniform']) { const f = G[k]; G[k] = function (...a) { const t = now(), r = f.apply(this, a); W.spent.셰이더 = (W.spent.셰이더 || 0) + now() - t; return r; }; }
  G.useProgram = function (p) { prog = p; return O.useProgram.call(this, p); };
  G.bindFramebuffer = function (t, f) { if (t !== this.READ_FRAMEBUFFER) fb = f; return O.bindFramebuffer.call(this, t, f); };
  const draw = (k, count) => { G[k] = function (...a) {
    const n = frag.get(prog) || '기타', c = count(a) / 3 * (a[0] === this.TRIANGLES ? 1 : 0); W.calls++; W.tris += c; const e = W.by.get(n) || [0, 0]; e[0]++; e[1] += c; W.by.set(n, e);
    if (W.skip && (W.skip === n || W.skip === '*')) return undefined;
    if (!W.mark || /번짐|합성|그림자/.test(n)) return O[k].apply(this, a);
    // 세는 중: 더하기로 겹쳐 그려 같은 점을 여러 번 칠한 것도 모두 센다
    const u = W.uni.get(prog) || [this.getUniformLocation(prog, 'perfOn'), this.getUniformLocation(prog, 'perfMark')]; W.uni.set(prog, u); const on = this.isEnabled(this.BLEND), f = [this.BLEND_SRC_RGB, this.BLEND_DST_RGB, this.BLEND_SRC_ALPHA, this.BLEND_DST_ALPHA].map((x) => this.getParameter(x)), q = [this.BLEND_EQUATION_RGB, this.BLEND_EQUATION_ALPHA].map((x) => this.getParameter(x));
    this.uniform1f(u[0], W.mark.taps ? 2 : 1); this.uniform1f(u[1], W.mark.name === n ? W.mark.unit : 0); this.enable(this.BLEND); this.blendFunc(this.ONE, this.ONE); this.blendEquation(this.FUNC_ADD); O[k].apply(this, a);
    this.uniform1f(u[0], 0); if (!on) this.disable(this.BLEND); this.blendFuncSeparate(...f); this.blendEquationSeparate(...q);
  }; };
  W.uni = new Map(); draw('drawElements', (a) => a[1]); draw('drawArrays', (a) => a[2]); draw('drawElementsInstanced', (a) => a[1] * a[4]); draw('drawArraysInstanced', (a) => a[2] * a[3]);
  const read = (gl, w, h) => { const px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); let s = 0; for (let i = 0; i < px.length; i += 4) s += px[i]; return s; };
  G.blitFramebuffer = function (...a) { O.blitFramebuffer.apply(this, a); if (!W.mark) return; const d = this.getParameter(this.DRAW_FRAMEBUFFER_BINDING), r = this.getParameter(this.READ_FRAMEBUFFER_BINDING); O.bindFramebuffer.call(this, this.READ_FRAMEBUFFER, d); W.sum = read(this, a[2], a[3]); O.bindFramebuffer.call(this, this.READ_FRAMEBUFFER, r); };
  W.canvasSum = () => { const gl = document.getElementById('game').getContext('webgl2'); return read(gl, gl.drawingBufferWidth, gl.drawingBufferHeight); };
  /* 그래픽 메모리 장부 */
  const BPP = (gl, f) => ({ [gl.RGBA]: 4, [gl.RGB]: 3, [gl.RGBA8]: 4, [gl.SRGB8_ALPHA8]: 4, [gl.RGBA16F]: 8, [gl.RGBA32F]: 16, [gl.R8]: 1, [gl.RG8]: 2, [gl.LUMINANCE]: 1, [gl.DEPTH_COMPONENT16]: 2, [gl.DEPTH_COMPONENT24]: 4, [gl.DEPTH_COMPONENT32F]: 4, [gl.DEPTH24_STENCIL8]: 4, [gl.DEPTH_STENCIL]: 4, [gl.DEPTH32F_STENCIL8]: 8 }[f] || 4);
  let unit = 0; const bound = {}, size = new WeakMap(), put = (o, kind, k, n) => { if (!o) return; let m = size.get(o); if (!m) size.set(o, m = { kind, l: new Map() }); W.bytes[m.kind] += n - (m.l.get(k) || 0); m.l.set(k, n); }, free = (o) => { const m = o && size.get(o); if (m) { for (const n of m.l.values()) W.bytes[m.kind] -= n; size.delete(o); } };
  G.activeTexture = function (u) { unit = u; return O.activeTexture.call(this, u); }; G.bindTexture = function (t, o) { bound[unit + ':' + t] = o; return O.bindTexture.call(this, t, o); };
  const cur = (gl, t) => bound[unit + ':' + (t >= gl.TEXTURE_CUBE_MAP_POSITIVE_X && t <= gl.TEXTURE_CUBE_MAP_NEGATIVE_Z ? gl.TEXTURE_CUBE_MAP : t)];
  G.texImage2D = function (...a) { const r = O.texImage2D.apply(this, a), w = a.length > 7 ? a[3] : a[5] && (a[5].width || a[5].videoWidth), h = a.length > 7 ? a[4] : a[5] && (a[5].height || a[5].videoHeight), o = cur(this, a[0]); put(o, 'tex', a[0] + ':' + a[1], (w || 0) * (h || 0) * BPP(this, a[2])); return r; };
  G.generateMipmap = function (t) { const o = cur(this, t), m = o && size.get(o); if (m) { let s = 0; for (const [k, n] of m.l) if (/:0$/.test(k)) s += n; put(o, 'tex', 'mips', s / 3); } return O.generateMipmap.call(this, t); };
  G.deleteTexture = function (o) { free(o); return O.deleteTexture.call(this, o); };
  let rb = null; G.bindRenderbuffer = function (t, o) { rb = o; return O.bindRenderbuffer.call(this, t, o); };
  G.renderbufferStorage = function (t, f, w, h) { put(rb, 'target', 0, w * h * BPP(this, f)); return O.renderbufferStorage.call(this, t, f, w, h); }; G.renderbufferStorageMultisample = function (t, s, f, w, h) { put(rb, 'target', 0, w * h * BPP(this, f) * s); return O.renderbufferStorageMultisample.call(this, t, s, f, w, h); };
  G.deleteRenderbuffer = function (o) { free(o); return O.deleteRenderbuffer.call(this, o); };
  const bb = {}; G.bindBuffer = function (t, o) { bb[t] = o; return O.bindBuffer.call(this, t, o); }; G.bufferData = function (...a) { put(bb[a[0]], 'buf', 0, typeof a[1] === 'number' ? a[1] : a[1] ? a[1].byteLength : 0); return O.bufferData.apply(this, a); }; G.deleteBuffer = function (o) { free(o); return O.deleteBuffer.call(this, o); };
  /* 첫 실행 내역: 모듈이 올라오는 순간 함수에 시계를 단다 */
  const timed = (o, k, label) => { const f = o && o[k]; if (typeof f !== 'function') return; let deep = 0; o[k] = function (...a) { const t = now(); deep++; try { return f.apply(this, a); } finally { if (!--deep) W.spent[label] = (W.spent[label] || 0) + now() - t; } }; };
  const trap = (key, fn) => { let v; Object.defineProperty(window, key, { configurable: true, get: () => v, set: (x) => { v = x; fn(x); } }); };
  W.steps = [];
  trap('NF_LOAD', (L) => { const s = L.step, d = L.done; L.step = function (k, text) { W.steps.push([Math.round(k * 100), text || '', Math.round(now())]); return s.call(this, k, text); }; L.done = function () { W.steps.push([100, '메뉴', Math.round(now())]); W.ready = now(); return d.call(this); }; });
  trap('NF_KIT', (K) => { timed(K, 'prepare', '잡음 그림'); timed(K, 'build', '모델 조립'); }); trap('NF_LOOK', (L) => timed(L, 'environment', '주변 반사'));
  trap('NF_SCENERY', (S) => { for (const k of Object.keys(S)) timed(S, k, '전장 장식'); }); trap('NF_FPS_MODELS', (M) => timed(M, 'warm', '적 미리 준비')); trap('NF_FPS', (F) => timed(F, 'step', '규칙 계산'));
  W.long = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) W.long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ entryTypes: ['longtask'] }); } catch (e) { /* 없으면 재지 않는다 */ }
}

/* ---------------- 장면 ---------------- */
// 적을 세워 두고 늘 같은 자리에서 본다
function setup([map, scene, quality]) {
  const D = window.NF_DEBUG, F = window.NF_FPS, W = window.__perf; if (W.seed) W.seed(4242); D.ui.picked.map = map; if (quality) window.NF_SETTINGS.set('quality', quality); window.NF_SETTINGS.set('guide', false); if (D.world && D.world.setMap) D.world.setMap({ mapKey: map, map: F.MAPS[map] }); document.getElementById('start').click(); if (D.cine) D.cine.clear(); // 전장을 먼저 바꿔 두면 바로 시작한다. 시작 장면은 건너뛴다
  const g = D.game; g.waveT = 1e9; g.core.cool = 1e9; g.p.z = 0; g.p.yaw = 0; g.p.pitch = -0.03; g.wave = 6; g.p.level = 8; g.p.credits = 400; g.p.max = g.p.hp = 1e6; g.allies.forEach((a) => { a.cool = 1e9; });
  const put = (t, x, z, o) => { const e = F.spawnEnemy(g, t, x, z); return Object.assign(e, { hp: 1e6, max: 1e6, spd: 0.001, cool: 99, stomp: 99, sum: 99, nova: 99, lane: x, elite: null, dir: -Math.PI / 2, shieldCd: 99 }, o); };
  if (scene === 'battle' || scene === 'crowd' || scene === 'allies') { [['crawler', -3, -9], ['crawler', 2.6, -12], ['spitter', -6, -15], ['ram', 5.5, -17], ['wisp', 0.5, -11], ['charger', -1, -19], ['bomber', 7.5, -11], ['veil', -9, -24], ['crawler', 3, -26], ['spitter', 0, -30]].forEach((a) => put(...a)); g.pads[0].lv = 2; g.pads[1].lv = 3; }
  // 우리 편이 가장 많을 때: 병사 여섯과 포탑 세 단계, 빈 터
  if (scene === 'allies') { g.pads[2].lv = 1; g.allies.length = 0; for (let i = 0; i < 6; i++) g.allies.push({ id: 9000 + i, post: i, x: i * 3.2 - 8, z: -4 - (i * 5 % 4), hp: 1e6, max: 1e6, cool: 1e9, dir: Math.PI / 2 }); }
  // 후반의 큰 무리
  if (scene === 'crowd') { const T = ['crawler', 'spitter', 'crawler', 'bomber', 'crawler', 'charger', 'wisp', 'crawler', 'ram']; for (let i = 0; i < 26; i++) put(T[i % 9], (i * 37 % 19) - 9, -13 - i * 1.3); while (g.allies.length < 10) { const a = Object.assign({}, g.allies[0], { id: 9000 + g.allies.length, x: (g.allies.length * 5 % 17) - 8, z: -5 - g.allies.length }); g.allies.push(a); } }
  if (scene === 'boss') { put('boss', 0, -14, { variant: null }); g.p.pitch = 0.05; } if (scene === 'colossus') { put('boss', 0, -14, { variant: 'colossus' }); g.p.pitch = 0.05; }
  if (D.world && D.world.prepare) while (D.world.prepare()); // 거리별 모양을 모두 만들어 둔 상태에서 잰다
}
async function open(o) {
  const { chromium } = require('playwright'), server = await chromium.launchServer({ args: ARGS }), pid = server.process().pid, browser = await chromium.connect(server.wsEndpoint()), phone = o.screen === 'phone';
  const page = await (await browser.newContext({ viewport: SCREEN[o.screen || 'pc'], hasTouch: phone, isMobile: phone, deviceScaleFactor: o.dpr || 1 })).newPage(), errors = [];
  page.on('pageerror', (e) => errors.push('오류 ' + e.message)); page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|software WebGL/i.test(m.text())) errors.push(m.text().slice(0, 900)); });
  if (o.store) await page.addInitScript((q) => { for (const k in q) if (!localStorage.getItem(k)) localStorage.setItem(k, q[k]); }, o.store);
  await page.addInitScript(inject, { fixed: o.fixed !== false, probe: !!o.probe });
  if (o.throttle) { const c = await page.context().newCDPSession(page); await c.send('Emulation.setCPUThrottlingRate', { rate: o.throttle }); }
  await page.goto('file://' + path.resolve(o.root, 'fps.html') + (o.query || '')); await page.waitForFunction(() => window.NF_DEBUG && NF_DEBUG.ui && NF_DEBUG.ui.open === 'menu', null, { timeout: 110000, polling: 100 });
  if (o.fixed !== false) await page.evaluate(() => { __perf.auto = false; });
  // quiet: 그리기 명령을 보내지 않고 규칙과 장면만 돌린다(자리 잡기, 자바스크립트 시간 재기)
  const step = (n, quiet) => page.evaluate(([n, quiet]) => { const W = __perf, gl = document.getElementById('game').getContext('webgl2'), px = new Uint8Array(4), js = []; if (quiet) W.skip = '*'; for (let i = 0; i < n; i++) { W.calls = W.tris = 0; W.by.clear(); const t = W.now(); W.tick(); js.push(W.now() - t); if (!quiet) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } if (quiet) W.skip = null; return js; }, [n, !!quiet]);
  return { page, errors, pid, step, scene: async (map, scene, quality) => { await page.evaluate(setup, [map, scene, quality]); await step(75, true); await step(2); }, close: async () => { await browser.close(); await server.close(); } };
}

/* ---------------- 재기 ---------------- */
// 브라우저와 그 자식들이 쓴 CPU 시간(ms)
function cpu(pid) {
  const kids = {}; for (const d of fs.readdirSync('/proc')) if (/^\d+$/.test(d)) try { const s = fs.readFileSync(`/proc/${d}/stat`, 'utf8'), f = s.slice(s.lastIndexOf(')') + 2).split(' '); (kids[f[1]] = kids[f[1]] || []).push([+d, +f[11] + +f[12]]); } catch (e) { /* 막 끝난 프로세스 */ }
  let sum = 0; const go = (p) => { for (const [k, t] of kids[p] || []) { sum += t; go(k); } }; go(pid); return sum * 10;
}
async function count(v) {
  const js = await v.step(80, true), read = () => v.page.evaluate(() => { const W = __perf, m = NF_DEBUG.memory; return { calls: W.calls, tris: Math.round(W.tris), by: [...W.by].sort((a, b) => b[1][1] - a[1][1]).map(([n, e]) => [n, e[0], Math.round(e[1])]), tex: W.bytes.tex, target: W.bytes.target, buf: W.bytes.buf, geometries: m.geometries, textures: m.textures, programs: NF_DEBUG.programs, canvas: [document.getElementById('game').width, document.getElementById('game').height] }; });
  // 휴대폰의 고화질은 그림자를 두 장면에 한 번만 다시 그린다. 이어지는 두 장면 가운데 무거운 쪽을 적고, 가벼운 쪽도 남긴다
  const first = await read(); await v.step(1, true); const next = await read(), r = next.tris > first.tris ? next : first; r.light = Math.min(first.tris, next.tris);
  // 버려지는 객체: 쓰레기 치우기가 끼지 않은 구간의 증가량
  const heap = await v.page.evaluate(() => { const a = []; __perf.skip = '*'; for (let k = 0; k < 6; k++) { const h = performance.memory.usedJSHeapSize; for (let i = 0; i < 20; i++) __perf.tick(); a.push((performance.memory.usedJSHeapSize - h) / 20); } __perf.skip = null; return a.filter((x) => x > 0).sort((x, y) => x - y); });
  return Object.assign(r, { js: mid(js), js95: mid(js, 0.95), garbage: heap.length ? mid(heap) : 0 });
}
async function pixels(v) {
  const names = await v.page.evaluate(() => [...__perf.by.keys()].filter((n) => !/번짐|합성|그림자|굽기|총 자리/.test(n))), out = {};
  await v.page.evaluate(() => { __perf.frozen = performance.now(); const p = WebGL2RenderingContext.prototype, f = p.clearColor; p.clearColor = function (r, g, b, a) { return r === 1 && g === 1 && b === 1 ? f.call(this, r, g, b, a) : f.call(this, 0, 0, 0, 0); }; f.call(document.getElementById('game').getContext('webgl2'), 0, 0, 0, 0); }); // 지우는 색이 세는 값에 섞이지 않게 한다
  for (const n of names) for (const taps of [false, true]) {
    const [s, w] = await v.page.evaluate(([n, taps]) => { const W = __perf, unit = taps ? 1 / 255 : 8 / 255; W.mark = { name: n, taps, unit }; W.sum = null; W.tick(); const s = W.sum == null ? W.canvasSum() : W.sum; W.mark = null; return [s / (taps ? 1 : 8), document.getElementById('game').width * document.getElementById('game').height]; }, [n, taps]); (out[n] = out[n] || {})[taps ? 'taps' : 'frag'] = Math.round(s); out.화면 = w;
  }
  return out;
}
async function time(v, rounds, n) { const r = [], w = []; await v.step(2); for (let i = 0; i < rounds; i++) { const a = cpu(v.pid), t = process.hrtime.bigint(); await v.step(n || 4); r.push((cpu(v.pid) - a) / (n || 4)); w.push(Number(process.hrtime.bigint() - t) / 1e6 / (n || 4)); } return { cpu: mid(r), wall: mid(w) }; }
async function shaders(v, rounds) {
  const names = await v.page.evaluate(() => [...__perf.by.keys()]), out = {}; for (const n of names) out[n] = [];
  for (let k = 0; k < rounds; k++) for (const n of names) { const a = (await time(v, 1, 3)).cpu; await v.page.evaluate((n) => { __perf.skip = n; }, n); const b = (await time(v, 1, 3)).cpu; await v.page.evaluate(() => { __perf.skip = null; }); out[n].push((a - b) / a); }
  return Object.entries(out).map(([n, a]) => [n, mid(a)]).sort((a, b) => b[1] - a[1]);
}
async function boot(o) {
  const runs = []; for (let i = 0; i < o.rounds; i++) { const v = await open(Object.assign({}, o, { fixed: false })); await v.page.waitForTimeout(300); runs.push(await v.page.evaluate(() => { const W = __perf; return { ready: W.ready, steps: W.steps, spent: W.spent, linked: W.linked, long: W.long.filter((x) => x[0] < W.ready + 50).map((x) => x[1]).sort((a, b) => b - a) }; })); if (i === o.rounds - 1) runs.errors = v.errors; await v.close(); }
  const first = runs[0], keys = Object.keys(first.spent); return { ready: Math.round(mid(runs.map((r) => r.ready))), longest: mid(runs.map((r) => r.long[0] || 0)), blocked: mid(runs.map((r) => r.long.reduce((a, b) => a + b, 0))), linked: first.linked, spent: keys.map((k) => [k, Math.round(mid(runs.map((r) => r.spent[k] || 0)))]), steps: first.steps, errors: runs.errors };
}
// 무엇을 처음 할 때 한 장면이 얼마나 길어지는지. 앞에서부터 차례로 처음 만난다
async function hitch(o, only) {
  if (only) return swaps(o, only, [], []);
  const v = await open(o); await v.step(260, true); // 메뉴에 잠시 머문 것처럼
  const out = [], act = async (label, fn, arg, n) => { await v.step(6, true); const l0 = await v.page.evaluate(() => __perf.linked || 0), t = await v.page.evaluate(([src, arg, n]) => { const W = __perf, gl = document.getElementById('game').getContext('webgl2'), px = new Uint8Array(4), t0 = W.now(); W.skip = '*'; (0, eval)('(' + src + ')')(arg); let worst = W.now() - t0; for (let i = 0; i < n; i++) { const t = W.now(); W.tick(); worst = Math.max(worst, W.now() - t); } W.skip = null; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return worst; }, [fn.toString(), arg, n || 14]); out.push([label, Math.round(t * 10) / 10, (await v.page.evaluate(() => __perf.linked || 0)) - l0]); };
  await v.scene('field', 'battle', 'high'); await act('평소', () => {});
  // 실제로는 단계가 하나씩 오르고 그때마다 카드 화면에서 다음 총을 만들어 둔다. 여기서는 멈춤 화면을 한 번 거친다
  await v.page.evaluate(() => { NF_DEBUG.game.p.level = 13; document.getElementById('pauseBtn').click(); }); await v.step(30, true); await v.page.evaluate(() => document.getElementById('resume').click());
  for (const w of [1, 2, 3, 4, 5]) await act('무기 ' + w, (w) => { NF_DEBUG.game.p.level = 13; NF_DEBUG.game.p.weapon = w; }, w); await act('사격', () => { const g = NF_DEBUG.game; g.p.weapon = 0; g.p.cool = 0; NF_FPS.fire(g); }); await act('번개', () => { const g = NF_DEBUG.game; g.p.weapon = 4; g.p.cool = 0; NF_FPS.fire(g); }); await act('중력장', () => { const g = NF_DEBUG.game; g.p.weapon = 5; g.p.cool = 0; NF_FPS.fire(g); }, null, 90);
  for (const t of ['crawler', 'ram', 'boss']) await act('적 ' + t, (t) => { NF_FPS.spawnEnemy(NF_DEBUG.game, t, 0, -12); }, t); await act('거상', () => { NF_FPS.spawnEnemy(NF_DEBUG.game, 'boss', 3, -14).variant = 'colossus'; }); await act('적 쓰러짐', () => { for (const e of NF_DEBUG.game.enemies) if (e.type !== 'boss') e.hp = 0; NF_DEBUG.game.enemies = NF_DEBUG.game.enemies.filter((e) => e.hp > 0); }, null, 60);
  await act('위험 표시', () => { const g = NF_DEBUG.game; g.hazards.push({ x: 0, z: -8, r: 3, t: 1, max: 1, dmg: 0 }); }); await act('드론', () => { NF_DEBUG.game.p.drone = 2; }); await act('포탑 1', () => { NF_DEBUG.game.pads[2].lv = 1; }); await act('보급품', () => { NF_DEBUG.game.pickups.push({ x: 1, z: -4, kind: 'heal', t: 20 }, { x: -1, z: -4, kind: 'gem', t: 20 }); }); await act('둥지', () => { const g = NF_DEBUG.game; g.stage = 3; g.tower.hive = true; });
  await act('화질 낮게', () => NF_SETTINGS.set('quality', 'low')); await act('화질 높게', () => NF_SETTINGS.set('quality', 'high'));
  await v.close(); return swaps(o, ['canyon', 'city', 'harbor', 'field', 'canyon'], out, v.errors);
}
/* 전장 바꾸기는 실제 시간으로 잰다. 화면이 가장 오래 멈춘 시간을 셋으로 나눈다: 출격을 누르고 새 전장이 나올 때까지(막대를 보는 동안), 카메라가 전장을 훑는 시작 장면의 첫 열두 장, 장면을 건너뛰고 1인칭으로 싸우는 열두 장.
   새 저장에서는 전장과 작전이 잠겨 있으므로 모두 열린 저장을 넣는다 */
const PROFILE = { nf_meta: JSON.stringify({ won: ['plain', 'canyon', 'city', 'harbor'], ops: Object.fromEntries(['f', 'c', 'n', 'h'].flatMap((k) => [1, 2, 3, 4].map((i) => [k + i, 7]))) }) };
async function swaps(o, maps, out, errors) {
  const w = await open(Object.assign({}, o, { fixed: false, store: PROFILE })); await w.page.waitForTimeout(3000);
  for (const m of maps) {
    const [load, film, play, all, linked] = await w.page.evaluate(async (m) => {
      const W = __perf, D = NF_DEBUG, l0 = W.linked || 0, next = () => new Promise((r) => requestAnimationFrame(r)), press = (id) => document.getElementById(id).click(), t0 = performance.now(), worst = [0, 0, 0], had = D.game; let last = t0, ready = 0;
      const step = async (k) => { await next(); const t = performance.now(); worst[k] = Math.max(worst[k], t - last); last = t; };
      window.NF_SETTINGS.set('guide', false); if (/\d/.test(m)) { D.ui.MAP.state.op = m; press('briefGo'); } else { D.ui.picked.map = m; press('start'); }
      while (!D.game || D.game === had) await step(0); ready = performance.now() - t0;
      if (D.cine && D.cine.hold) { for (let i = 0; i < 12 && D.cine.hold; i++) await step(1); D.cine.clear(); } for (let i = 0; i < 12; i++) await step(2);
      return [...worst, ready, (W.linked || 0) - l0];
    }, m);
    out.push([`${/\d/.test(m) ? '작전' : '전장'} ${m}`, +Math.max(load, film, play).toFixed(1), `${linked}  (막대를 보는 동안 ${load.toFixed(0)}ms, 시작 장면 ${film.toFixed(0)}ms, 싸움 ${play.toFixed(0)}ms, 짓기 모두 ${Math.round(all)}ms)`, [load, film, play, all]]); await w.page.waitForTimeout(400); await w.page.evaluate(() => { for (const id of ['pauseBtn', 'quit', 'quitYes']) document.getElementById(id).click(); }); await w.page.waitForTimeout(600);
  }
  errors.push(...w.errors); await w.close();
  return { out, errors };
}

module.exports = { open, setup, count, pixels, time, shaders, boot, hitch, mid, SCREEN };
if (require.main === module) (async () => {
  const opt = {}, rest = []; for (const a of process.argv.slice(2)) { const m = /^--(\w+)(?:=(.*))?$/.exec(a); if (m) opt[m[1]] = m[2] == null ? true : m[2]; else rest.push(a); }
  if (!['count', 'pixel', 'time', 'shader', 'boot', 'hitch'].some((k) => opt[k])) opt.count = true;
  const root = rest[0] || path.join(__dirname, '..'), list = (k, d) => String(opt[k] || d).split(','), rounds = +(opt.rounds || 9), base = { root, screen: opt.screen || (opt.count || opt.boot ? 'pc' : 'small'), throttle: +(opt.throttle || 0), dpr: +(opt.dpr || 1) }, MB = (n) => (n / 1048576).toFixed(1), all = [], say = (...a) => console.log(...a);
  
  if (opt.boot) { const r = await boot(Object.assign({ rounds: Math.min(rounds, 5) }, base)); all.push(['boot', r]); say(`첫 실행  메뉴까지 ${r.ready}ms  가장 길게 멈춤 ${r.longest}ms  멈춘 시간 합 ${r.blocked}ms  셰이더 ${r.linked}개`); say('  내역(겹칠 수 있음)', r.spent.map((x) => x.join(' ')).join('  ')); say('  단계', r.steps.map((x) => `${x[0]}% ${x[1]} ${x[2]}ms`).join(' → ')); if (r.errors.length) say('  콘솔', r.errors); }
  if (opt.hitch) { const r = await hitch(base, opt.hitch === 'map' && list('map', 'canyon,city,harbor,field,canyon')); all.push(['hitch', r]); say('가장 긴 장면(ms) / 새 셰이더 수'); for (const x of r.out) say('  ' + x[0].padEnd(12), String(x[1]).padStart(7), x[2]); if (r.errors.length) say('  콘솔', r.errors); }
  if (opt.count || opt.time || opt.shader || opt.pixel) for (const probe of [false, true]) {
    if (probe ? !opt.pixel : !(opt.count || opt.time || opt.shader)) continue; const v = await open(Object.assign({ probe }, base));
    for (const q of list('quality', 'high,low')) for (const m of list('map', 'field,canyon,city,harbor')) for (const s of list('scene', 'battle')) {
      await v.scene(m, s, q); const tag = `${m} ${s} ${q === 'high' ? '고' : q === 'low' ? '저' : q}`.padEnd(18);
      if (probe) { const r = await pixels(v), w = r.화면; delete r.화면; const L = Object.entries(r).sort((a, b) => b[1].taps - a[1].taps), sum = (k) => L.reduce((a, x) => a + x[1][k], 0); all.push([m, s, q, 'pixel', r]); say(tag, `칠한 점 ${(sum('frag') / w).toFixed(2)}배  텍스처 읽기 ${(sum('taps') / 1e6).toFixed(1)}M (점마다 ${(sum('taps') / w).toFixed(1)})`); for (const [n, x] of L) if (x.frag > w * 0.004) say('    ' + n.padEnd(8), `${(x.frag / w * 100).toFixed(0)}%`.padStart(5), `점마다 ${(x.taps / Math.max(1, x.frag)).toFixed(1)}회`); continue; }
      if (opt.count) { const r = await count(v); all.push([m, s, q, 'count', r]); say(tag, `호출 ${r.calls}  삼각형 ${r.tris}${r.light < r.tris * 0.97 ? `(그림자를 쉬는 장면 ${r.light})` : ''}  텍스처 ${MB(r.tex)}MB  그림판 ${MB(r.target)}MB  버퍼 ${MB(r.buf)}MB  JS ${r.js.toFixed(1)}/${r.js95.toFixed(1)}ms  버리는 객체 ${(r.garbage / 1024).toFixed(0)}KB  geo ${r.geometries} tex ${r.textures} 셰이더 ${r.programs}  화면 ${r.canvas.join('x')}`); if (opt.detail) say('    ' + r.by.map((x) => x.join(' ')).join(' | ')); }
      if (opt.time) { const r = await time(v, rounds); all.push([m, s, q, 'time', r]); say(tag, `CPU ${r.cpu.toFixed(0)}ms  실제 ${r.wall.toFixed(0)}ms`); }
      if (opt.shader) { const r = await shaders(v, Math.min(5, rounds)); all.push([m, s, q, 'shader', r]); say(tag, r.filter((x) => x[1] > 0.01).map((x) => `${x[0]} ${(x[1] * 100).toFixed(0)}%`).join('  ')); }
    }
    if (v.errors.length) say('콘솔', [...new Set(v.errors)]); await v.close();
  }
  if (opt.json) fs.writeFileSync(opt.json, JSON.stringify(all));
})().catch((e) => { console.error(e); process.exit(1); });
