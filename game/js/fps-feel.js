/* 최전선 — 쏘는 맛의 표: 무기마다 화면이 밀리고 돌아오는 모양, 조준점, 총구 불꽃, 진동, 명중 표시, 장전의 소리 자리.
   규칙(피해·빠르기·퍼짐)은 건드리지 않는다. 화면 반동은 시야각·기울기·앞뒤로만 주어 가운데 조준선은 한 치도 움직이지 않는다 */
(function (root, make) { const api = make(); if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NF_FPS_FEEL = api; })(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (t) => t * t * (3 - 2 * t);
  /* cam: fov 시야각이 벌어지는 힘(도), roll 기울기(라디안), push 뒤로 밀림(m), k·c 되돌리는 힘과 멈추는 힘, alt 좌우를 번갈아
     cross: 조준점의 모양, bloom: [한 발에 벌어지는 정도, 한도, 모이는 빠르기]. 실제 퍼짐은 규칙의 값이고 이것은 그 위에 얹는 표시다
     flash: 총구 불꽃 [그림 번호, 크기, 길이(초), 가로로 늘림], light: 총구 빛 [세기, 사라지는 빠르기], rumble: [큰 모터, 작은 모터, ms, 늦춤(초)]
     tone: 불꽃 색, spark: 맞은 자리 [색, 알갱이 배수, 번쩍임 크기], blow: 쓰러지는 적이 밀리는 정도, stages: 장전 진행 0~1 마다의 소리 */
  const FEEL = {
    rifle: { cam: { fov: 0.55, roll: 0.0032, push: 0.007, k: 620, c: 38, alt: true }, cross: 'cross', bloom: [2.6, 10, 13], flash: [0, 0.22, 0.036, 1], light: [4.2, 110], tone: '#ffc070', rumble: [[0.1, 0.38, 38, 0]], shots: ['rifle', 'rifleb'], hit: 'hit', swap: 'swap0', spark: ['#ffc868', 1, 1], blow: 0.8, mark: [12, 2.5], stages: [[0.13, 'magout'], [0.6, 'magin'], [0.79, 'rackback'], [0.875, 'rack']] },
    shotgun: { cam: { fov: 3.4, roll: 0.016, push: 0.055, k: 170, c: 17 }, cross: 'ring', bloom: [17, 20, 5], flash: [1, 0.52, 0.075, 1.25], light: [9, 90], tone: '#ffb050', rumble: [[0.85, 0.5, 110, 0], [0.15, 0.4, 35, 0.19], [0.25, 0.5, 40, 0.38]], shots: ['shotgun'], hit: 'hitshot', swap: 'swap1', spark: ['#ffa050', 1.1, 1.25], blow: 1.9, mark: [15, 4], stages: [[0.125, 'shell'], [0.375, 'shell'], [0.625, 'shell'], [0.84, 'rackback'], [0.925, 'rack']] },
    rail: { cam: { fov: 5.2, roll: 0.007, push: 0.085, k: 64, c: 14 }, cross: 'gate', bloom: [24, 24, 3.2], flash: [2, 0.4, 0.11, 1.9], light: [11, 48], tone: '#8fe8ff', rumble: [[1, 0.9, 150, 0], [0.3, 0.1, 220, 0.15]], shots: ['rail'], hit: 'hitrail', swap: 'swap2', spark: ['#bff4ff', 1.8, 2.1], blow: 1.5, mark: [20, 3], ready: true, stages: [[0.13, 'magout'], [0.6, 'magin'], [0.7, 'charge0'], [0.875, 'rackheavy']] },
    rocket: { cam: { fov: 3.6, roll: 0.024, push: 0.095, k: 70, c: 8.5 }, cross: 'corner', bloom: [15, 18, 3.6], flash: [3, 0.52, 0.1, 1], light: [8, 50], tone: '#ff9a4a', rumble: [[0.95, 0.2, 170, 0]], shots: ['rocket'], hit: 'hitshot', swap: 'swap3', spark: ['#ffa050', 1.2, 1.4], blow: 1.7, mark: [17, 4], ready: true, stages: [[0.2, 'magout'], [0.42, 'slide'], [0.67, 'rackheavy'], [0.85, 'rackback'], [0.925, 'rackheavy']] },
    arc: { cam: { fov: 0.7, roll: 0.0075, push: 0, k: 1100, c: 22, alt: true }, cross: 'claw', bloom: [6, 11, 8], flash: [4, 0.3, 0.055, 1], light: [5.5, 100], tone: '#8fe8ff', rumble: [[0, 0.75, 55, 0], [0, 0.35, 40, 0.09]], shots: ['arc', 'arcb'], hit: 'hitarc', swap: 'swap4', spark: ['#9ae8ff', 1.2, 1], blow: 0.7, mark: [13, 2], stages: [[0.13, 'magout'], [0.6, 'cellin'], [0.72, 'charge0'], [0.875, 'rack']] },
    anchor: { cam: { fov: -3.4, roll: 0.012, push: -0.05, k: 88, c: 7.5 }, cross: 'star', bloom: [-8, 14, 4], flash: [5, 0.36, 0.14, 1], light: [7, 44], tone: '#b070ff', rumble: [[0.1, 0.6, 90, 0], [0.9, 0.2, 200, 0.09]], shots: ['anchor'], hit: 'hit', swap: 'swap5', spark: ['#c8a0ff', 1, 1.2], blow: 0.5, mark: [14, 3], ready: true, stages: [[0.13, 'magout'], [0.6, 'magin'], [0.72, 'slide'], [0.875, 'rackheavy']] },
  };
  // 손에 전하는 그 밖의 순간
  const RUMBLE = { rack: [[0.45, 0.6, 45, 0]], dry: [[0, 0.35, 25, 0]], head: [[0.2, 0.7, 60, 0]], last: [[0.7, 0.7, 120, 0], [0.2, 0.5, 90, 0.16]], hurt: [[0.7, 0.4, 130, 0]], over: [[0.3, 0.6, 120, 0], [0.8, 0.8, 160, 0.34]], strike: [[1, 1, 260, 0], [0.5, 0.2, 380, 0.26]], level: [[0.15, 0.5, 80, 0], [0.15, 0.6, 80, 0.14]] };

  // 장전 진행이 a 에서 b 로 갈 때 지나친 소리들. 마지막 것은 '철컥'
  const passed = (id, a, b) => FEEL[id].stages.filter(([at]) => a < at && b >= at).map(([, name], i, list) => ({ name, last: FEEL[id].stages[FEEL[id].stages.length - 1][1] === name && b >= FEEL[id].stages[FEEL[id].stages.length - 1][0] && i === list.length - 1 }));

  /* 처치의 종류: end 웨이브의 마지막 적, last 탄창의 마지막 한 발, head 머리, '' 보통 */
  const verdict = (o) => (o.end ? 'end' : o.last ? 'last' : o.head ? 'head' : '');
  const KILL = { '': { snd: 'down', color: '#ff7a5a', life: 0.3, len: 1.25 }, head: { snd: 'downhead', color: '#ffd84a', life: 0.42, len: 1.6, gem: true }, last: { snd: 'downlast', color: '#ffb84a', life: 0.7, len: 1.7, ring: true }, end: { snd: 'downend', color: '#8affc0', life: 0.95, len: 1.8, ring: true, gem: true } };

  function create() {
    const cam = { fov: 0, roll: 0, push: 0, vf: 0, vr: 0, vp: 0 }; let id = 'rifle', side = 1, n = 0, bloom = 0, vb = 0, hitA = 0, hitHead = false, killA = 0, kill = null, snap = 0, dry = 0, since = 9;
    const api = {
      cam, FEEL,
      get state() { return { id, bloom, hitA, killA, kill, snap, dry }; },
      // 한 발. calm: 조준경을 보는 정도 0~1, 화면 반동이 줄어든다
      fire(w, aim) {
        const q = FEEL[w], C = q.cam, a = 1 - 0.45 * (aim || 0); if (id !== w || since > 0.6) { n = 0; bloom = id === w ? bloom : 0; } id = w; side = C.alt ? -side : Math.random() < 0.5 ? -1 : 1; since = 0;
        // 밀리는 힘은 '되돌리는 힘의 뿌리'에 비례해야 어느 무기든 적어 둔 크기까지 간다
        const s = Math.sqrt(C.k) * 2.05 * a; cam.vf += C.fov * s; cam.vr += C.roll * s * side * (C.alt ? 0.7 + Math.random() * 0.6 : 1); cam.vp += C.push * s;
        bloom = clamp(bloom + q.bloom[0], -q.bloom[1], q.bloom[1]); return q.shots[n++ % q.shots.length];
      },
      accent: () => (n % 4 === 1 ? 1.12 : 0.94), // 연사의 네 발마다 한 발을 조금 세게
      hit(head) { hitA = 1; hitHead = head; }, kill(kind) { if (killA > 0.25 && kill && KILL[kind].life < kill.life) return; kill = KILL[kind]; killA = kill.life; },
      snap() { snap = 1; cam.vp += 0.1; cam.vr += 0.02; }, dry() { dry = 1; }, reset() { Object.assign(cam, { fov: 0, roll: 0, push: 0, vf: 0, vr: 0, vp: 0 }); bloom = hitA = killA = snap = dry = 0; kill = null; },
      update(dt) {
        const C = FEEL[id].cam, m = Math.max(1, Math.min(12, Math.ceil(dt / 0.008))), h = Math.min(dt, 0.1) / m; since += dt;
        for (let i = 0; i < m; i++) for (const [x, v] of [['fov', 'vf'], ['roll', 'vr'], ['push', 'vp']]) { cam[v] += (-C.k * cam[x] - C.c * cam[v]) * h; cam[x] += cam[v] * h; }
        bloom += (0 - bloom) * Math.min(1, dt * FEEL[id].bloom[2]); hitA = Math.max(0, hitA - dt * (hitHead ? 4 : 6)); killA = Math.max(0, killA - dt); snap = Math.max(0, snap - dt * 5); dry = Math.max(0, dry - dt * 5);
      },
      /* 조준점을 그린다. o: { id, gap 실제 퍼짐(px), cool 다음 발까지 남은 비율 1→0, reload 장전 진행(0 이면 아님), t 시각, over 과부하, accent 가운데 점의 색, still 움직임 줄이기 } */
      draw(x, cx, cy, o) {
        const w = FEEL[o.id], b = o.id === id ? bloom : 0, r = Math.max(5, o.gap + b), wob = dry > 0 && !o.still ? Math.sin(dry * 26) * 5 * dry : 0, main = dry > 0 ? '#ff8a8a' : o.over ? '#ffd27a' : '#ffffff'; cx += wob;
        const stroke = (width, path) => { x.lineCap = 'butt'; for (const [c, l, a] of [['#000', width + 2.5, 0.5], [main, width, 1]]) { x.strokeStyle = c; x.lineWidth = l; x.globalAlpha = a; x.beginPath(); path(); x.stroke(); } x.globalAlpha = 1; };
        const line = (a, b2, c, d) => { x.moveTo(cx + a, cy + b2); x.lineTo(cx + c, cy + d); };
        if (o.own) o.own(x, cx, cy, r + (w.cross === 'gate' ? 13 * ease(clamp(o.cool, 0, 1)) : 0), o.accent, main); // 겉모습으로 고른 모양
        else if (w.cross === 'cross') stroke(2, () => { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) line(dx * r, dy * r, dx * (r + 7), dy * (r + 7)); });
        else if (w.cross === 'ring') stroke(2.5, () => { for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.32; const q = r * (o.flare || 1); x.moveTo(cx + Math.cos(a) * q, cy + Math.sin(a) * r); x.ellipse(cx, cy, q, r, 0, a, a + TAU / 4 - 0.64); } }); // 산탄이 퍼지는 모양 그대로 옆으로 길다
        else if (w.cross === 'gate') { const q = r + 5 + 13 * ease(clamp(o.cool, 0, 1)); stroke(2, () => { for (const s of [-1, 1]) { line(s * (q - 5), -9, s * q, -9); x.lineTo(cx + s * q, cy + 9); x.lineTo(cx + s * (q - 5), cy + 9); } }); stroke(1, () => { line(0, r + 2, 0, r + 9); line(0, -r - 2, 0, -r - 9); }); }
        else if (w.cross === 'corner') { const q = r + 3; stroke(2.5, () => { for (const [a, c] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { line(a * q, c * (q - 7), a * q, c * q); x.lineTo(cx + a * (q - 7), cy + c * q); } }); stroke(1.5, () => { for (const [d, l] of [[q + 7, 6], [q + 13, 4], [q + 19, 2]]) line(-l, d, l, d); }); }
        else if (w.cross === 'claw') stroke(2, () => { const turn = o.still ? 0 : bloom * 0.05; for (let i = 0; i < 3; i++) { const a = -TAU / 4 + i * TAU / 3 + turn, c = Math.cos(a), s = Math.sin(a), j = o.still ? 0 : (Math.random() - 0.5) * Math.min(5, Math.abs(b)); line(c * r, s * r, c * (r + 5) - s * (4 + j), s * (r + 5) + c * (4 + j)); x.lineTo(cx + c * (r + 12) + s * 3, cy + s * (r + 12) - c * 3); } });
        else stroke(2, () => { const q = r + 6; for (let i = 0; i < 3; i++) { const a = TAU / 4 + i * TAU / 3; for (const s of [-0.3, 0.3]) { x.moveTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); x.lineTo(cx + Math.cos(a + s) * (q + 8), cy + Math.sin(a + s) * (q + 8)); } } x.moveTo(cx + q + 3, cy); x.arc(cx, cy, q + 3, 0, TAU); });
        if (!o.own) { x.fillStyle = '#000'; x.globalAlpha = 0.4; x.fillRect(cx - 2.5, cy - 2.5, 5, 5); x.globalAlpha = 1; x.fillStyle = o.accent; x.fillRect(cx - 1.5, cy - 1.5, 3, 3); }
        // 장전: 조준점을 도는 고리가 차오르고, 마지막 '철컥'에서 한 번 튄다
        if (o.reload > 0) { const R = 27; x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,.45)'; x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.stroke(); x.strokeStyle = '#ffd24a'; x.beginPath(); x.arc(cx, cy, R, -TAU / 4, -TAU / 4 + TAU * o.reload); x.stroke(); }
        if (snap > 0) { x.globalAlpha = snap; x.lineWidth = 3; x.strokeStyle = '#ffe9a8'; x.beginPath(); x.arc(cx, cy, 27 + (o.still ? 0 : (1 - snap) * 9), 0, TAU); x.stroke(); x.globalAlpha = 1; }
        // 명중 표시: 무기마다 길이와 굵기가 다르고, 머리는 더 길다
        const cross4 = (a, z) => { for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) line(dx * a, dy * a, dx * z, dy * z); };
        if (hitA > 0 && killA <= 0) { const [len, wide] = w.mark; x.strokeStyle = hitHead ? '#ffe45c' : '#ff6a7a'; x.globalAlpha = hitA; x.lineWidth = wide + (hitHead ? 0.5 : 0); x.beginPath(); cross4(7, hitHead ? len + 8 : len); x.stroke(); x.globalAlpha = 1; }
        if (killA > 0 && kill) {
          const k = 1 - killA / kill.life, out = o.still ? 0.4 : 1 - Math.pow(1 - k, 3), len = w.mark[0] * kill.len, at = 7 + out * 9; x.strokeStyle = kill.color; x.fillStyle = kill.color; x.globalAlpha = Math.min(1, (1 - k) * 2.2); x.lineWidth = w.mark[1] + 1.5; x.beginPath(); cross4(at, at + len * (1 - out * 0.45)); x.stroke();
          if (kill.gem) { const q = 5 + out * 3, y = cy - 24 - out * 10; x.beginPath(); x.moveTo(cx, y - q); x.lineTo(cx + q, y); x.lineTo(cx, y + q); x.lineTo(cx - q, y); x.closePath(); x.fill(); }
          if (kill.ring) { x.lineWidth = 3 * (1 - k) + 0.5; x.beginPath(); x.arc(cx, cy, 18 + out * 34, 0, TAU); x.stroke(); } x.globalAlpha = 1;
        }
      },
    };
    return api;
  }

  /* 총구 불꽃 그림 여섯 장을 한 장에: 별, 넓은 부채, 가로 섬광, 불덩이, 번개, 빨려 드는 고리 */
  function atlas(canvas) {
    const S = 128, W = canvas.width = S * 3, H = canvas.height = S * 2, x = canvas.getContext('2d'); void W; void H; let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const glow = (r, a, s) => { const q = x.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(s || 0.35, `rgba(255,255,255,${a * 0.35})`); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill(); };
    const spike = (a, len, wide, al) => { x.save(); x.rotate(a); const q = x.createLinearGradient(0, 0, len, 0); q.addColorStop(0, `rgba(255,255,255,${al})`); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.beginPath(); x.moveTo(0, -wide); x.quadraticCurveTo(len * 0.4, -wide * 0.5, len, 0); x.quadraticCurveTo(len * 0.4, wide * 0.5, 0, wide); x.fill(); x.restore(); };
    const cells = [
      () => { glow(26, 1); for (let i = 0; i < 5; i++) spike(i * TAU / 5 + rnd() * 0.3, 44 + rnd() * 16, 5, 0.95); },
      () => { glow(44, 1, 0.45); for (let i = 0; i < 13; i++) spike(i * TAU / 13 + rnd() * 0.3, 40 + rnd() * 24, 6 + rnd() * 5, 0.8); for (let i = 0; i < 6; i++) { x.save(); x.translate((rnd() - 0.5) * 52, (rnd() - 0.5) * 52); glow(14 + rnd() * 8, 0.5); x.restore(); } },
      () => { glow(30, 1); spike(0, 63, 7, 1); spike(TAU / 2, 63, 7, 1); spike(TAU / 4, 26, 4, 0.7); spike(-TAU / 4, 26, 4, 0.7); x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 2.5; x.beginPath(); x.ellipse(0, 0, 20, 46, 0, 0, TAU); x.stroke(); },
      () => { for (let i = 0; i < 12; i++) { x.save(); const a = i * TAU / 12 + rnd(), r = 14 + rnd() * 16; x.translate(Math.cos(a) * r, Math.sin(a) * r); glow(20 + rnd() * 12, 0.5, 0.5); x.restore(); } glow(34, 1, 0.55); },
      () => { glow(20, 1); x.lineJoin = 'round'; for (let i = 0; i < 6; i++) { let a = i * TAU / 6 + rnd() * 0.6, px = 0, py = 0; x.beginPath(); x.moveTo(0, 0); for (let k = 0; k < 5; k++) { a += (rnd() - 0.5) * 1.5; px += Math.cos(a) * 11; py += Math.sin(a) * 11; x.lineTo(px, py); } x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 6; x.stroke(); x.strokeStyle = 'rgba(255,255,255,1)'; x.lineWidth = 2; x.stroke(); } },
      () => { glow(18, 0.9); x.strokeStyle = 'rgba(255,255,255,.3)'; x.lineWidth = 9; x.beginPath(); x.arc(0, 0, 38, 0, TAU); x.stroke(); x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 2.5; x.beginPath(); x.arc(0, 0, 38, 0, TAU); x.stroke(); for (let i = 0; i < 9; i++) { const a = i * TAU / 9; x.save(); x.rotate(a); x.translate(58, 0); x.rotate(Math.PI); spike(0, 34, 3, 0.8); x.restore(); } },
    ];
    cells.forEach((fn, i) => { x.save(); x.beginPath(); x.rect((i % 3) * S, Math.floor(i / 3) * S, S, S); x.clip(); x.translate((i % 3 + 0.5) * S, (Math.floor(i / 3) + 0.5) * S); fn(); x.restore(); });
    return canvas;
  }
  // 그림 번호 → 그림 안의 자리(아래에서 위로 재는 좌표)
  const cell = (i) => [(i % 3) / 3, 1 - (Math.floor(i / 3) + 1) / 2];
  return { FEEL, KILL, RUMBLE, create, passed, verdict, atlas, cell };
});
