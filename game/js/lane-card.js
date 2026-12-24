/* 성운 전선 — 결과 그림: 이긴 판을 친구에게 보여 줄 한 장짜리 그림. 글을 고르는 facts 는 화면과 무관해 Node에서 시험한다 */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, D = node ? require('./data.js') : root.NF_DATA, { ko } = node ? require('./lane-lang.js') : root.NF_LANG;
  const { FACTIONS, HEROES, MAPS, DIFFICULTY, STAGES, CARDS, TIERS } = D, W = 1200, H = 630, SHOW = 4, TITLE = ko('성운 전선');
  const STAR = 'M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.1 1.1-6.5L2.6 9.5l6.5-.9z';

  function facts(r, verdict, pay) {
    const st = r.mode === 'stage' ? STAGES.find((s) => s.id === r.stage) : null, horde = r.mode === 'horde', h = HEROES[r.hero], l = pay && pay.league, pad = (n) => String(n).padStart(2, '0'); // 리그 판은 새 리그 이름을, 막 올랐으면 승격을 자랑한다
    const where = [st ? `${st.no} ${st.name}` : r.dared ? ko('도전장') : horde ? ko('무한 방어') : r.mode === 'daily' ? ko('오늘의 작전') : l ? l.to.name : r.mode === 'league' ? ko('성운 리그') : ko('빠른 전투'), MAPS[r.map].name, horde ? '' : DIFFICULTY[r.difficulty].name].filter(Boolean).join(' · ');
    const tiles = [[ko('시간'), `${Math.floor(r.time / 60)}:${pad(r.time % 60)}`], horde || r.hold ? [ko('물결'), String(r.wave)] : [ko('부순 방어탑'), String(r.towers)], [ko('막타'), String(r.lastHits)], [ko('처치'), String(r.kills)]];
    const picked = r.cards.map((id) => CARDS.find((c) => c.id === id)).filter(Boolean);
    const f = { title: TITLE, where, verdict: l && l.up ? ko`${l.to.id} 리그로 승격!` : verdict, grade: String(r.grade), win: !!(r.win || horde), hero: h.name, faction: FACTIONS[r.faction].name, foe: FACTIONS[r.enemy].name, color: FACTIONS[r.faction].color, score: r.score.toLocaleString(), tiles,
      cards: picked.slice(0, SHOW).map((c) => ({ name: c.name, icon: c.icon, color: TIERS[c.tier].color })), more: Math.max(0, picked.length - SHOW), file: `nebula-front-${r.grade}-${r.score}.png`.replace(/[^\w.-]/g, '') }; // 한글 이름을 못 쓰는 기기가 있어 영문으로
    if (st) f.stars = [0, 1, 2].map((i) => !!(((pay && pay.bits) || 0) & (1 << i)));
    return f;
  }

  // 넓이를 넘으면 글자를 줄여서 한 줄에 넣는다
  function line(x, text, px, py, size, max, style) {
    const [weight, color, align] = style; x.fillStyle = color; x.textAlign = align || 'left'; let s = size;
    do x.font = `${weight} ${s}px ${line.font}`; while (x.measureText(text).width > max && (s -= 2) > 12); x.fillText(text, px, py); return x.measureText(text).width;
  }
  function box(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
  function paint(canvas, f, face, font) {
    canvas.width = W; canvas.height = H; line.font = font || 'sans-serif'; const x = canvas.getContext('2d'); x.textBaseline = 'alphabetic'; x.lineJoin = x.lineCap = 'round';
    x.fillStyle = '#070a18'; x.fillRect(0, 0, W, H); let g = x.createRadialGradient(930, 300, 20, 930, 300, 560); g.addColorStop(0, f.color + '66'); g.addColorStop(1, f.color + '00'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.save(); x.beginPath(); x.moveTo(700, 0); x.lineTo(W, 0); x.lineTo(W, H); x.lineTo(560, H); x.closePath(); x.clip(); x.strokeStyle = f.color + '30'; x.lineWidth = 2; for (let i = -6; i < 16; i++) { x.beginPath(); x.moveTo(560 + i * 64, H); x.lineTo(700 + i * 64, 0); x.stroke(); } x.restore();
    for (let i = 0; i < 70; i++) { const a = (i * 7919) % W, b = (i * 6101) % H; x.fillStyle = `rgba(220,230,255,${0.12 + (i % 5) * 0.07})`; x.fillRect(a, b, 1 + (i % 3), 1 + (i % 3)); } // 별
    if (face) x.drawImage(face, 660, 20, 540, 540);
    g = x.createLinearGradient(0, 430, 0, H); g.addColorStop(0, '#070a1800'); g.addColorStop(1, '#070a18'); x.fillStyle = g; x.fillRect(560, 430, W - 560, H - 430);
    line(x, f.title, 56, 84, 40, 300, [800, '#ffffff']); line(x, f.where, 56, 124, 24, 640, [500, '#b9c2ec']);
    const gold = f.win ? '#ffd24a' : '#9aa3cf'; x.save(); x.shadowColor = gold; x.shadowBlur = 40; const gw = line(x, f.grade, 50, 312, 180, 330, [900, gold]); x.restore();
    const left = Math.max(210, 80 + gw); line(x, f.score, left, 262, 62, 690 - left, [800, '#ffffff']); line(x, ko('점수'), left, 300, 24, 200, [500, '#b9c2ec']);
    if (f.stars) f.stars.forEach((on, i) => { x.save(); x.translate(left + 90 + i * 42, 274); x.scale(1.45, 1.45); const p = new root.Path2D(STAR); x.fillStyle = on ? '#ffd24a' : '#333b6b'; x.fill(p); x.restore(); });
    line(x, f.verdict, 56, 372, 32, 640, [700, '#ffffff']);
    f.tiles.forEach(([k, v], i) => { const a = 56 + i * 156; box(x, a, 404, 144, 92, 14); x.fillStyle = '#121735'; x.fill(); x.strokeStyle = '#2f3770'; x.lineWidth = 2; x.stroke(); line(x, v, a + 72, 450, 34, 128, [800, '#ffffff', 'center']); line(x, k, a + 72, 480, 19, 128, [500, '#b9c2ec', 'center']); });
    let a = 56, more = f.more; f.cards.forEach((c) => { x.font = `600 21px ${line.font}`; if (a + 62 + Math.min(200, x.measureText(c.name).width) > 740) { more++; return; } x.save(); // 지휘관 이름 자리까지 넘어가면 수로만 적는다
      x.translate(a, 527); x.scale(1.25, 1.25); x.strokeStyle = c.color; x.lineWidth = 2; x.stroke(new root.Path2D(c.icon)); x.restore(); a += 40 + line(x, c.name, a + 38, 550, 21, 200, [600, '#e8ecff']) + 24; }); if (more) line(x, '+' + more, a, 550, 21, 60, [600, '#b9c2ec']);
    line(x, f.hero, W - 48, 560, 38, 480, [800, '#ffffff', 'right']); line(x, ko`${f.faction} 대 ${f.foe}`, W - 48, 594, 22, 480, [500, '#b9c2ec', 'right']);
    x.fillStyle = f.color; x.fillRect(0, H - 8, W, 8);
  }
  const api = { facts, paint, W, H };
  if (node) module.exports = api; else root.NF_LANE_CARD = api;
})(typeof window !== 'undefined' ? window : globalThis);
