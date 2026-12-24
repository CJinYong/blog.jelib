/* 성운 전선 — 캔버스 렌더링 (모든 그림은 코드로 그린 오리지널) */
(function (root) {
  'use strict';
  const S = root.NF_SIM, TEAM = ['#4ee1ff', '#ff5d6c', '#e8c66a'];
  const TAU = Math.PI * 2;
  let ground = null;

  function makeGround() {
    const c = document.createElement('canvas'); c.width = S.W; c.height = S.H;
    const x = c.getContext('2d');
    let seed = 7; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const bg = x.createLinearGradient(0, 0, 0, S.H);
    bg.addColorStop(0, '#0b1020'); bg.addColorStop(1, '#17132a');
    x.fillStyle = bg; x.fillRect(0, 0, S.W, S.H);
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(160,180,255,${0.03 + r() * 0.08})`; x.beginPath(); x.arc(r() * S.W, r() * S.H, 1 + r() * 2.5, 0, TAU); x.fill(); }
    for (let i = 0; i < 90; i++) { // 바위
      const px = r() * S.W, py = r() < 0.5 ? r() * 190 : 580 + r() * 60, s = 10 + r() * 30;
      x.fillStyle = `rgba(70,72,110,${0.25 + r() * 0.3})`; x.beginPath();
      for (let k = 0; k < 6; k++) x.lineTo(px + Math.cos(k / 6 * TAU) * s * (0.6 + r() * 0.6), py + Math.sin(k / 6 * TAU) * s * (0.4 + r() * 0.5));
      x.fill();
    }
    const y0 = S.LANE_Y - S.LANE_HALF, h = S.LANE_HALF * 2;
    const lane = x.createLinearGradient(0, y0, 0, y0 + h);
    lane.addColorStop(0, '#272a45'); lane.addColorStop(0.5, '#34365a'); lane.addColorStop(1, '#272a45');
    x.fillStyle = lane; x.fillRect(60, y0, S.W - 120, h);
    for (let i = 0; i < 1400; i++) { x.fillStyle = `rgba(0,0,0,${r() * 0.18})`; x.fillRect(60 + r() * (S.W - 130), y0 + r() * h, 4 + r() * 22, 2); }
    x.strokeStyle = '#5a5f94'; x.lineWidth = 3;
    for (const y of [y0, y0 + h]) { x.beginPath(); x.moveTo(60, y); x.lineTo(S.W - 60, y); x.stroke(); }
    x.setLineDash([18, 26]); x.strokeStyle = 'rgba(160,170,255,.18)';
    x.beginPath(); x.moveTo(60, S.LANE_Y); x.lineTo(S.W - 60, S.LANE_Y); x.stroke(); x.setLineDash([]);
    // 수호자 둥지
    x.fillStyle = '#1d1a30'; x.beginPath(); x.ellipse(S.PIT.x, S.PIT.y, 150, 80, 0, 0, TAU); x.fill();
    x.strokeStyle = '#8a733c'; x.lineWidth = 4; x.stroke();
    return c;
  }

  function poly(x, pts) { x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); x.fill(); x.stroke(); }
  function ngon(x, n, rad, rot) { x.beginPath(); for (let i = 0; i < n; i++) x.lineTo(Math.cos(rot + i / n * TAU) * rad, Math.sin(rot + i / n * TAU) * rad); x.closePath(); x.fill(); x.stroke(); }
  function dot(x, px, py, rad, color) { x.fillStyle = color; x.beginPath(); x.arc(px, py, rad, 0, TAU); x.fill(); }

  function drawMobile(x, e, key, color, t) {
    const r = e.r, hero = e.kind === 'hero';
    const bob = Math.sin(t * 8 + e.id) * 1.5;
    x.translate(0, bob); x.scale(e.face, 1);
    x.lineWidth = 2; x.strokeStyle = '#05070f'; x.fillStyle = color;
    if (key === 'iron') {
      x.fillStyle = '#3a4764'; x.fillRect(-r * 0.7, r * 0.3, r * 0.45, r * 0.75); x.fillRect(r * 0.2, r * 0.3, r * 0.45, r * 0.75);
      x.fillStyle = color; poly(x, [[-r * 0.9, -r * 0.4], [r * 0.6, -r * 0.6], [r * 0.85, r * 0.45], [-r * 0.7, r * 0.55]]);
      x.fillStyle = '#c9d6ee'; poly(x, [[-r * 0.3, -r * 1.15], [r * 0.45, -r * 1.05], [r * 0.45, -r * 0.55], [-r * 0.35, -r * 0.55]]);
      dot(x, r * 0.25, -r * 0.85, r * 0.16, '#ffb03a');
      x.fillStyle = '#222b40';
      if (e.type === 'cannon') x.fillRect(-r * 0.1, -r * 0.55, r * 2, r * 0.45);
      else if (e.type === 'bulwark') { x.fillStyle = '#8fa4c8'; x.fillRect(r * 0.7, -r * 0.8, r * 0.4, r * 1.6); }
      else x.fillRect(r * 0.2, -r * 0.15, r * 1.25, r * 0.26);
    } else if (key === 'spore') {
      x.strokeStyle = '#1d3a14'; x.lineWidth = 3;
      for (let i = -1; i <= 1; i++) { const sw = Math.sin(t * 14 + i * 2 + e.id) * 3; x.beginPath(); x.moveTo(i * r * 0.5, 0); x.lineTo(i * r * 0.8 + sw, r * 1.05); x.stroke(); }
      x.lineWidth = 2; x.beginPath(); x.ellipse(0, 0, r * 1.05, r * 0.75, 0, 0, TAU); x.fill(); x.stroke();
      x.fillStyle = '#3f6b2a'; x.beginPath(); x.ellipse(-r * 0.3, -r * 0.35, r * 0.55, r * 0.4, -0.4, 0, TAU); x.fill();
      dot(x, r * 0.65, -r * 0.25, r * 0.18, '#ffe45c');
      x.strokeStyle = '#e8ffd0'; x.beginPath(); x.moveTo(r * 0.8, r * 0.15); x.quadraticCurveTo(r * 1.5, r * 0.2, r * 1.35, r * 0.7); x.stroke();
      if (e.type === 'spitter') dot(x, -r * 0.55, -r * 0.7, r * 0.35, '#d6ff3f');
      if (e.type === 'ram') { x.fillStyle = '#e8ffd0'; poly(x, [[r * 0.7, -r * 0.6], [r * 1.7, -r * 0.1], [r * 0.8, r * 0.1]]); }
    } else {
      const glow = 0.6 + Math.sin(t * 4 + e.id) * 0.25;
      x.globalAlpha *= 0.95;
      if (e.type === 'orb') { dot(x, 0, -2, r, color); x.stroke(); x.save(); x.rotate(t * 3); x.strokeStyle = '#fff'; x.beginPath(); x.ellipse(0, 0, r * 1.4, r * 0.45, 0, 0, TAU); x.stroke(); x.restore(); }
      else {
        poly(x, [[0, -r * 1.3], [r * 0.75, -r * 0.1], [0, r * 1.1], [-r * 0.75, -r * 0.1]]);
        x.fillStyle = '#e9d4ff'; poly(x, [[0, -r * 0.85], [r * 0.3, -r * 0.15], [0, r * 0.35], [-r * 0.3, -r * 0.15]]);
        x.fillStyle = color;
        if (e.type === 'lancer') poly(x, [[r * 0.6, -r * 0.1], [r * 1.9, -r * 0.35], [r * 0.9, r * 0.25]]);
        if (e.type === 'resonator') for (const s of [-1, 1]) poly(x, [[s * r * 0.9, -r * 0.9], [s * r * 1.35, 0], [s * r * 0.9, r * 0.5]]);
      }
      x.globalAlpha *= glow; dot(x, 0, -r * 0.2, r * 0.2, '#fff');
    }
    if (hero) {
      x.globalAlpha = 1; x.fillStyle = '#ffd24a'; x.strokeStyle = '#5a3b00';
      poly(x, [[-r * 0.55, -r * 1.45], [-r * 0.6, -r * 2], [-r * 0.2, -r * 1.7], [0, -r * 2.15], [r * 0.2, -r * 1.7], [r * 0.6, -r * 2], [r * 0.55, -r * 1.45]]);
    }
  }

  function drawBuilding(x, e, key, color, t, open) {
    const r = e.r;
    x.lineWidth = 3; x.strokeStyle = '#05070f';
    dot(x, 0, r * 0.55, r * 1.1, 'rgba(0,0,0,.35)');
    x.fillStyle = '#2b3150';
    ngon(x, key === 'crystal' ? 4 : key === 'spore' ? 9 : 6, r, t * (key === 'crystal' ? 0.15 : 0));
    x.fillStyle = color;
    if (key === 'iron') {
      ngon(x, 8, r * 0.62, 0);
      x.fillStyle = '#c9d6ee';
      if (e.type === 'mortar') ngon(x, 12, r * 0.38, 0);
      else { x.save(); x.rotate(e.aim || (e.team ? Math.PI : 0)); x.fillRect(0, -r * 0.16, r * 1.05, r * 0.32); x.restore(); ngon(x, 6, r * 0.28, 0); }
      if (e.type === 'emp') { x.strokeStyle = '#8ff'; x.beginPath(); x.arc(0, 0, r * (0.5 + (t % 1) * 0.6), 0, TAU); x.stroke(); }
    } else if (key === 'spore') {
      const n = e.type === 'pod' ? 6 : e.type === 'web' ? 8 : 4;
      x.strokeStyle = color; x.lineWidth = Math.max(3, r * 0.16); x.lineCap = 'round';
      for (let i = 0; i < n; i++) { const a = i / n * TAU + Math.sin(t * 2 + i) * 0.15; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(Math.cos(a + 0.5) * r, Math.sin(a + 0.5) * r, Math.cos(a) * r * 1.15, Math.sin(a) * r * 1.15); x.stroke(); }
      x.lineCap = 'butt'; dot(x, 0, 0, r * (0.45 + Math.sin(t * 3) * 0.04), color); dot(x, 0, 0, r * 0.2, '#e6ff7a');
    } else {
      x.lineWidth = 2;
      const h = Math.sin(t * 2 + e.id) * 3;
      poly(x, [[0, -r * 1.35 + h], [r * 0.5, -r * 0.2 + h], [0, r * 0.45 + h], [-r * 0.5, -r * 0.2 + h]]);
      for (const s of [-1, 1]) poly(x, [[s * r * 0.7, -r * 0.5], [s * r * 0.95, r * 0.15], [s * r * 0.7, r * 0.45], [s * r * 0.45, r * 0.15]]);
      dot(x, 0, -r * 0.4 + h, r * 0.16, e.type === 'stasis' ? '#8ff' : '#fff');
    }
    if (e.kind === 'core') { x.strokeStyle = TEAM[e.team]; x.lineWidth = 5; x.beginPath(); x.arc(0, 0, r * 1.25, t, t + 4.6); x.stroke(); }
    if (e.lv > 1) for (let i = 0; i < e.lv; i++) dot(x, -8 + i * 8, r + 10, 3, '#ffd24a');
    if (!open) { x.strokeStyle = 'rgba(200,220,255,.55)'; x.lineWidth = 3; x.setLineDash([6, 6]); x.beginPath(); x.arc(0, 0, r * 1.45, 0, TAU); x.stroke(); x.setLineDash([]); }
  }

  function bar(x, e, team) {
    const w = e.kind === 'unit' ? 28 : e.kind === 'hero' ? 56 : e.kind === 'core' ? 130 : 70;
    const y = e.y - e.r * (e.kind === 'hero' ? 2.3 : 1.6) - 10, x0 = e.x - w / 2;
    const h = e.kind === 'unit' ? 4 : 7, total = e.maxHp + e.maxSh;
    x.fillStyle = '#000a'; x.fillRect(x0 - 1, y - 1, w + 2, h + 2);
    x.fillStyle = team === 0 ? '#3ddc84' : team === 1 ? '#ff5d6c' : '#e8c66a';
    const hw = w * Math.max(0, e.hp) / total; x.fillRect(x0, y, hw, h);
    if (e.sh > 0) { x.fillStyle = '#d9b8ff'; x.fillRect(x0 + hw, y, w * e.sh / total, h); }
    if (e.kind === 'hero') { x.fillStyle = '#ffd24a'; x.font = 'bold 13px sans-serif'; x.textAlign = 'right'; x.fillText(e.level, x0 - 5, y + 8); }
  }

  function draw(ctx, g, view) {
    if (!ground) ground = makeGround();
    const t = g.t, { cam, scale, cw, ch, offY } = view;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.fillStyle = '#05070f'; ctx.fillRect(0, 0, cw, ch);
    ctx.translate(-cam * scale, offY); ctx.scale(scale, scale);
    ctx.drawImage(ground, 0, 0);

    for (const sl of g.slots) if (!sl.ent) {
      const mine = sl.team === 0;
      ctx.strokeStyle = mine ? 'rgba(78,225,255,.75)' : 'rgba(255,93,108,.25)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.arc(sl.x, sl.y, 24, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      if (mine) { ctx.fillStyle = 'rgba(78,225,255,.85)'; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('+', sl.x, sl.y + 9); }
    }
    if (view.selected) {
      const e = view.selected.ent || view.selected;
      ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x, e.y, 34, 0, TAU); ctx.stroke();
      if (e.range) { ctx.fillStyle = 'rgba(255,210,74,.07)'; ctx.beginPath(); ctx.arc(e.x, e.y, e.range, 0, TAU); ctx.fill(); ctx.stroke(); }
    }
    for (const p of g.pending) {
      ctx.fillStyle = p.team ? 'rgba(255,93,108,.18)' : 'rgba(78,225,255,.18)'; ctx.strokeStyle = TEAM[p.team];
      ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, TAU); ctx.fill(); ctx.stroke();
    }
    const hero = g.sides[0].hero;
    if (hero.order && hero.order.type === 'move') { ctx.strokeStyle = '#4ee1ffaa'; ctx.beginPath(); ctx.arc(hero.order.x, hero.order.y, 8 + (t * 20) % 6, 0, TAU); ctx.stroke(); }

    const list = g.ents.filter((e) => e.hp > 0 && !e.dead).sort((a, b) => a.y - b.y);
    for (const e of list) {
      if (!S.visibleTo(g, 0, e)) continue;
      if (e.x < cam - 100 || e.x > cam + cw / scale + 100) continue;
      const side = g.sides[e.team];
      ctx.save(); ctx.translate(e.x, e.y);
      if (e.kind === 'boss') {
        dot(ctx, 0, 26, 42, 'rgba(0,0,0,.4)');
        ctx.fillStyle = '#8a733c'; ctx.strokeStyle = '#ffe29a'; ctx.lineWidth = 3; ngon(ctx, 7, 38, t * 0.4);
        ctx.fillStyle = '#3a2f18'; ngon(ctx, 7, 24, -t * 0.6); dot(ctx, 0, 0, 10 + Math.sin(t * 4) * 2, '#ff9b3a');
      } else {
        if (!e.armor || e.armor !== 'building') {
          dot(ctx, 0, e.r * 0.9, e.r * 0.9, 'rgba(0,0,0,.35)');
          ctx.strokeStyle = TEAM[e.team]; ctx.lineWidth = e.kind === 'hero' ? 3 : 1.5;
          ctx.beginPath(); ctx.ellipse(0, e.r * 0.85, e.r * 1.1, e.r * 0.5, 0, 0, TAU); ctx.stroke();
        }
        if (S.BUSHES.some((b) => Math.hypot(e.x - b.x, e.y - b.y) < b.r)) ctx.globalAlpha = 0.55;
        const color = e.team === 0 ? side.f.color : mix(side.f.color);
        if (e.armor === 'building') drawBuilding(ctx, e, side.key, color, t, S.vulnerable(g, e));
        else drawMobile(ctx, e, side.key, color, t);
        if (e.stunT > 0) { ctx.globalAlpha = 1; ctx.strokeStyle = '#fff'; ctx.strokeRect(-e.r, -e.r * 1.5, e.r * 2, e.r * 2.5); }
      }
      ctx.restore();
      if (e.kind !== 'unit' || e.hp < e.maxHp) bar(ctx, e, e.team);
      if (e.kind === 'hero' && e.recallT > 0) { ctx.strokeStyle = '#8ff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(e.x, e.y, 34, -1.57, -1.57 + TAU * (1 - e.recallT / 4)); ctx.stroke(); }
    }

    for (const b of S.BUSHES) {
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4, rr = b.r * Math.sqrt((i + 0.5) / 26);
        dot(ctx, b.x + Math.cos(a) * rr + Math.sin(t * 1.5 + i) * 1.5, b.y + Math.sin(a) * rr * 0.8, 15, 'rgba(52,140,120,.22)');
      }
    }

    for (const f of view.fx) {
      const col = TEAM[f.team] || '#fff';
      ctx.globalAlpha = Math.min(1, f.t * 4);
      if (f.type === 'shot') {
        const p = 1 - f.t / f.max;
        ctx.strokeStyle = col; ctx.lineWidth = f.big ? 6 : 2.5; ctx.beginPath();
        ctx.moveTo(f.x + (f.tx - f.x) * Math.max(0, p - 0.35), f.y + (f.ty - f.y) * Math.max(0, p - 0.35) - 6);
        ctx.lineTo(f.x + (f.tx - f.x) * p, f.y + (f.ty - f.y) * p - 6); ctx.stroke();
      } else if (f.type === 'slash') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(f.tx, f.ty, 11, f.t * 30, f.t * 30 + 2.4); ctx.stroke(); }
      else if (f.type === 'beam') { ctx.strokeStyle = col; ctx.lineWidth = f.w * 2 * (f.t / f.max); ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.tx, f.ty); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke(); }
      else if (f.type === 'blast') { const p = 1 - f.t / f.max; ctx.strokeStyle = col; ctx.lineWidth = 8 * (1 - p) + 1; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.35 + p * 0.65), 0, TAU); ctx.stroke(); }
      else if (f.type === 'die') { for (let i = 0; i < 7; i++) { const a = i * 0.9 + f.x, d = (0.5 - f.t) * 90; dot(ctx, f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, f.r * 0.25 * f.t * 2, col); } }
      else if (f.type === 'gold') { ctx.fillStyle = '#ffd24a'; ctx.font = 'bold 17px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('+' + f.v, f.x, f.y - 20 - (0.9 - f.t) * 30); }
      else if (f.type === 'level') { ctx.fillStyle = '#ffd24a'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('LEVEL UP', f.x, f.y - 50 - (1 - f.t) * 30); }
      ctx.globalAlpha = 1;
    }
  }

  // 적군은 종족색에 붉은 기를 섞어 구분
  function mix(hex) {
    const n = parseInt(hex.slice(1), 16);
    const m = (v, w) => Math.round(v * 0.45 + w * 0.55);
    return `rgb(${m(n >> 16, 255)},${m((n >> 8) & 255, 80)},${m(n & 255, 95)})`;
  }

  function minimap(ctx, g, view, w, h) {
    ctx.clearRect(0, 0, w, h);
    const sx = w / S.W, sy = h / S.H;
    ctx.fillStyle = '#2a2d4a'; ctx.fillRect(0, (S.LANE_Y - S.LANE_HALF) * sy, w, S.LANE_HALF * 2 * sy);
    for (const e of g.ents) {
      if (e.hp <= 0 || e.dead || !S.visibleTo(g, 0, e)) continue;
      const s = e.kind === 'unit' ? 2 : e.kind === 'hero' ? 6 : e.kind === 'core' ? 10 : 5;
      ctx.fillStyle = e.kind === 'hero' && e.team === 0 ? '#fff' : TEAM[e.team];
      ctx.fillRect(e.x * sx - s / 2, e.y * sy - s / 2, s, s);
    }
    ctx.strokeStyle = '#ffffffaa'; ctx.strokeRect(view.cam * sx, 0.5, (view.cw / view.scale) * sx, h - 1);
  }

  root.NF_RENDER = { draw, minimap, TEAM };
})(window);
