/* 성운 전선: 최전선 — 사진 찍기: 멈춘 순간을 눈에서 나와 마음대로 둘러보고 찍는다. 규칙의 시간은 흐르지 않는다
   눈의 자리를 정하는 셈은 화면 없이도 확인한다(시험은 test/fps-photo.test.js) */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, { ko } = node ? require('./fps-lang.js') : root.NF_FPS_LANG;
  const EYE = 1.7, FAR = 24, LOW = 0.35, HIGH = 15, SPEED = 7, TALL = 5, clamp = (v, a, b) => Math.max(a, Math.min(b, v)); // FAR: 내 자리에서 떠날 수 있는 거리, TALL: 이보다 높으면 바위와 구조물 위를 지난다

  const eye = (p) => ({ x: p.x, y: p.y + EYE, z: p.z, yaw: p.yaw, pitch: p.pitch, home: [p.x, p.z] });
  function turn(s, yaw, pitch) { s.yaw += yaw; s.pitch = clamp(s.pitch + pitch, -1.45, 1.45); }
  // 보는 쪽으로 fwd, 오른쪽으로 side, 위로 up 만큼. 길 밖과 바위 속으로는 가지 않는다
  function move(s, fwd, side, up, half, solids) {
    const c = Math.cos(s.pitch), sy = Math.sin(s.yaw), cy = Math.cos(s.yaw); s.x += -sy * c * fwd + cy * side; s.z += -cy * c * fwd - sy * side; s.y = clamp(s.y + Math.sin(s.pitch) * fwd + up, LOW, HIGH);
    for (const q of s.y < TALL ? solids || [] : []) { const dx = s.x - q.x, dz = s.z - q.z, d = Math.hypot(dx, dz), r = q.r + 0.5; if (d < r) { s.x = q.x + (d ? dx / d : 1) * r; s.z = q.z + (d ? dz / d : 0) * r; } }
    const dx = s.x - s.home[0], dz = s.z - s.home[1], d = Math.hypot(dx, dz); if (d > FAR) { s.x = s.home[0] + dx / d * FAR; s.z = s.home[1] + dz / d * FAR; } s.x = clamp(s.x, -half, half);
  }
  // 사진 아래에 게임 이름을 작게 적는다
  function sign(x, w, h) {
    const u = Math.min(w, h) / 720, low = x.createLinearGradient(0, h - 90 * u, 0, h); low.addColorStop(0, 'rgba(6,6,20,0)'); low.addColorStop(1, 'rgba(6,6,20,.6)'); x.fillStyle = low; x.fillRect(0, h - 90 * u, w, 90 * u);
    x.textAlign = 'right'; x.textBaseline = 'alphabetic'; x.font = `800 ${Math.round(24 * u)}px system-ui,'Apple SD Gothic Neo','Malgun Gothic',sans-serif`; x.fillStyle = '#ffffff'; x.fillText(ko('성운 전선: 최전선'), w - 28 * u, h - 26 * u);
  }

  /* ctx: { $, K, touch } */
  function create(ctx) {
    const { $, K, touch } = ctx, el = $('photo'), at = new Map(), keys = new Set(); let s = null, game = null, half = 10, push = 0;
    const span = () => { const [a, b] = [...at.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }, drop = (e) => at.delete(e.pointerId);
    el.addEventListener('pointerdown', (e) => { if (e.target !== el || !s) return; at.set(e.pointerId, [e.clientX, e.clientY]); try { el.setPointerCapture(e.pointerId); } catch (x) { /* 이미 뗀 손가락 */ } });
    el.addEventListener('pointermove', (e) => {
      const was = at.get(e.pointerId); if (!was || !s) return; const wide = at.size === 2 ? span() : 0, k = 1.9 / root.innerHeight; if (at.size === 1) turn(s, (e.clientX - was[0]) * k, (e.clientY - was[1]) * k);
      at.set(e.pointerId, [e.clientX, e.clientY]); if (wide) push += (span() - wide) * 9 / root.innerHeight;
    });
    for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, drop);
    el.addEventListener('wheel', (e) => { e.preventDefault(); push -= Math.sign(e.deltaY) * 0.8; }, { passive: false });
    root.addEventListener('keydown', (e) => { if (s && !el.hidden) keys.add(e.code); }); root.addEventListener('keyup', (e) => keys.delete(e.code)); root.addEventListener('blur', () => { keys.clear(); at.clear(); });
    const held = (a, b) => (keys.has(a) ? 1 : 0) - (keys.has(b) ? 1 : 0);

    // 장면마다 한 번. open 은 지금 열린 화면, pad 는 게임패드의 상태
    function tick(dt, open, g, pad, lane) {
      if (open !== 'photo' && open !== 'brag' || !g || (open === 'brag' && !s)) { if (s) { s = game = null; keys.clear(); at.clear(); } return; }
      if (!s || game !== g) { s = eye(g.p); game = g; half = lane; push = 0; }
      if (open !== 'photo') return; const how = pad ? 'pad' : touch ? 'touch' : 'pc'; if (el.dataset.how !== how) { el.dataset.how = how; $('photoHow').textContent = how === 'pad' ? ko('오른쪽 스틱으로 둘러보고 왼쪽 스틱으로 움직입니다') : how === 'touch' ? ko('끌어서 둘러보고, 두 손가락을 벌려 다가갑니다') : ko('끌어서 둘러보고 WASD로 움직입니다. Q와 E는 높이, 휠은 앞뒤'); }
      if (pad) turn(s, -pad.look.x * dt * 2, -pad.look.y * dt * 1.5); const v = SPEED * dt, go = push * Math.min(1, dt * 12); push -= go; // 휠과 손가락은 부드럽게 따라간다
      move(s, (held('KeyW', 'KeyS') - (pad ? pad.move.y : 0)) * v + go, (held('KeyD', 'KeyA') + (pad ? pad.move.x : 0)) * v, held('KeyE', 'KeyQ') * v, half, g.solids);
    }
    function pose(camera) { camera.position.set(s.x, s.y, s.z); camera.rotation.set(s.pitch, s.yaw, 0); }
    // 막 그린 화면을 한 장으로 옮긴다
    function take(src) { const k = Math.min(1, 2560 / Math.max(src.width, src.height)), c = root.document.createElement('canvas'); c.width = Math.round(src.width * k); c.height = Math.round(src.height * k); const x = c.getContext('2d'); x.drawImage(src, 0, 0, c.width, c.height); sign(x, c.width, c.height); return c; }
    return { tick, pose, take, get on() { return !!s; }, get at() { return s; } };
  }
  const api = { FAR, LOW, HIGH, eye, turn, move, sign, create }; if (node) module.exports = api; else root.NF_FPS_PHOTO = api;
})(typeof window !== 'undefined' ? window : globalThis);
