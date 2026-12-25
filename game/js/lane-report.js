/* 성운 전선 — 전투 분석: 전선의 흐름과 피해 비중을 결과 화면에 그린다 */
(function (root) {
  'use strict';
  const ko = root.NF_LANG.ko;
  const DATA = root.NF_DATA;
  const KINDS = [['hero', ko('지휘관'), '#c98500'], ['unit', ko('병력'), '#199e70'], ['fort', ko('방어탑'), '#9085e9']]; // 어두운 바탕에서 색각 이상에도 구분되는지 확인한 색
  const DEEDS = { tower: ko('방어탑 파괴'), boss: ko('수호자 처치'), hero: ko('지휘관 처치'), awaken: ko('지휘관 각성'), cannon: ko('궤도포 발사') };
  const clock = (t) => ko`${Math.floor(t / 60)}분 ${Math.min(59, Math.round(t % 60))}초`;
  const big = (n) => ko.big(n);
  const place = (v) => (Math.abs(v - 0.5) < 0.04 ? ko('전장 한가운데') : v > 0.5 ? ko`적 진영 쪽 ${Math.round((v - 0.5) * 200)}%` : ko`우리 진영 쪽 ${Math.round((0.5 - v) * 200)}%`);
  const shape = (type, x, y, c) => { const a = `fill="${c}" stroke="#0d1126" stroke-width="2"`; return type === 'tower' ? `<rect x="${x - 5}" y="${y - 5}" width="10" height="10" ${a}/>` : type === 'boss' ? `<path d="M${x} ${y - 7}l7 7-7 7-7-7z" ${a}/>` : type === 'awaken' ? `<path d="M${x} ${y - 8}l2.6 5.4 5.6-1-3.4 4.6 2.6 5.4-7.4-2.2-7.4 2.2 2.6-5.4-3.4-4.6 5.6 1z" ${a}/>` : type === 'cannon' ? `<path d="M${x} ${y + 7}l-5.5-9.5h11z" ${a}/>` : `<circle cx="${x}" cy="${y}" r="5" ${a}/>`; };
  const deed = (e) => `${e.by === 0 ? ko('우리') : ko('적')}: ${DEEDS[e.type]}`;

  // 5초마다 적은 전선 위치. 위쪽 절반은 우리가 민 때, 아래쪽 절반은 밀린 때
  function flow(r, col) {
    const W = 380, H = 156, L = root.NF_LANG.lang === 'en' ? 68 : 46, R = 8, T = 16, B = 22, end = Math.max(r.time, 30), x = (t) => L + Math.min(1, t / end) * (W - L - R), y = (v) => T + (1 - v) * (H - T - B), mid = y(0.5);
    const pts = [{ t: 0, v: 0.5 }, ...r.track, { t: end, v: r.log.some((e) => e.type === 'core') ? (r.win ? 1 : 0) : r.track.length ? r.track[r.track.length - 1].v : 0.5 }];
    const path = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`).join(''), area = `${path}L${x(end)} ${mid}L${x(0)} ${mid}Z`;
    const step = [1, 2, 3, 5, 10].find((m) => end / 60 / m <= 6) || 10, ticks = []; for (let m = step; m * 60 < end - step * 12; m += step) ticks.push(m);
    const half = (id, y0, h, c) => `<clipPath id="${id}"><rect x="0" y="${y0}" width="${W}" height="${h}"/></clipPath><g clip-path="url(#${id})"><path d="${area}" fill="${c}" opacity=".2"/><path d="${path}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></g>`;
    const marks = r.log.filter((e) => DEEDS[e.type]).map((e) => shape(e.type, x(e.t).toFixed(1) * 1, e.by === 0 ? T - 6 : H - B + 5, e.by === 0 ? col.ally : col.enemy)).join('');
    const svg = `<svg viewBox="0 0 ${W} ${H}" role="img" tabindex="0" aria-label="${ko('시간에 따른 전선 위치. 좌우 화살표로 살펴볼 수 있고, 아래 표에 같은 내용이 있습니다')}">
      <line x1="${L}" y1="${T}" x2="${W - R}" y2="${T}" class="gl"/><line x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}" class="gl"/><line x1="${L}" y1="${mid}" x2="${W - R}" y2="${mid}" class="ml"/>
      <text x="${L - 6}" y="${T + 4}" text-anchor="end">${ko('적 본진')}</text><text x="${L - 6}" y="${mid + 4}" text-anchor="end">${ko('가운데')}</text><text x="${L - 6}" y="${H - B + 4}" text-anchor="end">${ko('내 본진')}</text>
      ${ticks.map((m) => ko`<text x="${x(m * 60)}" y="${H - 3}" text-anchor="middle">${m}분</text>`).join('')}
      ${half('flUp', 0, mid, col.ally)}${half('flDn', mid, H, col.enemy)}${marks}
      <g class="cur" hidden><line y1="${T}" y2="${H - B}"/><circle r="4.5"/></g></svg>`;
    return { svg, pts, x, y, end, L, W, R };
  }
  function bars(r) {
    const row = (d, name) => { const sum = d.hero + d.unit + d.fort || 1; return `<div class="dr"><span>${name}</span><div class="db">${KINDS.map(([k, label, c]) => { const p = d[k] / sum * 100; return p < 0.5 ? '' : `<i style="flex:${p.toFixed(2)};background:${c}" title="${label} ${big(d[k])} (${Math.round(p)}%)">${p >= 13 ? Math.round(p) + '%' : ''}</i>`; }).join('')}</div><b>${big(d.hero + d.unit + d.fort)}</b></div>`; };
    return `<div class="rk">${KINDS.map(([, label, c]) => `<span><i style="background:${c}"></i>${label}</span>`).join('')}</div>${row(r.dmg[0], ko('우리'))}${row(r.dmg[1], ko('적'))}`;
  }
  // 두 지휘관이 맞춘 장비
  function gear(r) {
    if (!r.gear || !r.gear.some((l) => l.length)) return ''; const chip = (o) => { const q = DATA.GEAR.find((x) => x.id === o.id), t = ko`${q.name} ${o.lv}단계`; return `<span style="--c:${DATA.GEAR_KINDS[q.kind].color}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${q.icon}"/></svg>${t}</span>`; };
    return `<h3>${ko('지휘관 장비')}</h3>${r.gear.map((l, i) => `<div class="dg"><span>${i ? ko('적') : ko('우리')}</span><div>${l.map(chip).join('') || `<em>${ko('없음')}</em>`}</div></div>`).join('')}`;
  }
  // 두 진영이 키운 병과: 고참은 갈매기 하나, 에이스는 둘
  const UNITS = Object.assign({}, ...Object.values(DATA.FACTIONS).map((f) => Object.fromEntries(f.units.map((u) => [u.id, u.name]))));
  // 병과별 활약: 산 병과마다 준 피해(막대)와 처치. 두 진영의 막대는 같은 자로 잰다
  function ranks(r, col) {
    if (!r.ranks || !r.ranks.some((l) => l.some((q) => q.n))) return ''; const up = (q) => (q.lv ? `<svg viewBox="0 0 16 18" role="img" aria-label="${DATA.RANKS[q.lv - 1].name}">${q.lv > 1 ? '<path d="M2 9l6-5 6 5"/>' : ''}<path d="M2 15l6-5 6 5"/></svg>` : '');
    const most = Math.max(1, ...r.ranks.flat().map((q) => q.dmg || 0)), best = root.NF_LANE_META.star(r);
    const row = (q, i) => `<div class="pf"><span>${up(q)}${ko`${UNITS[q.id]} ${q.n}번`}</span><i><u style="width:${((q.dmg || 0) / most * 100).toFixed(1)}%;background:${i ? col.enemy : col.ally}"></u></i><b>${big(q.dmg || 0)}</b><em>${q.kills || 0}</em></div>`;
    return `<h3>${ko('병과별 활약')}${best ? `<output>${ko`가장 큰 활약: ${UNITS[best.id]}`}</output>` : ''}</h3>${r.ranks.map((l, i) => { const on = l.filter((q) => q.n).sort((a, b) => (b.dmg || 0) - (a.dmg || 0)); return `<div class="pg"><div class="pf hd"><span>${i ? ko('적') : ko('우리')}</span><i></i><b>${ko('피해')}</b><em>${ko('처치')}</em></div>${on.map((q) => row(q, i)).join('') || `<em>${ko('없음')}</em>`}</div>`; }).join('')}`;
  }
  function table(r) {
    const rows = []; for (let t = 60; t < r.time; t += 60) { const p = r.track.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a), r.track[0] || { t: 0, v: 0.5 }); rows.push([t, place(p.v)]); }
    for (const e of r.log) if (DEEDS[e.type]) rows.push([e.t, deed(e)]); rows.sort((a, b) => a[0] - b[0]);
    return ko`<details><summary>표로 보기</summary><table><tr><th>때</th><th>전선 위치와 일어난 일</th></tr>${rows.map(([t, s]) => `<tr><td>${clock(t)}</td><td>${s}</td></tr>`).join('')}</table>
      <table><tr><th>준 피해</th><th>우리</th><th>적</th></tr>${KINDS.map(([k, label]) => `<tr><td>${label}</td><td>${big(r.dmg[0][k])}</td><td>${big(r.dmg[1][k])}</td></tr>`).join('')}</table></details>`;
  }

  // box 안에 그린다. col: { ally, enemy }
  function draw(box, r, col) {
    if (!r.track || r.track.length < 3) { box.innerHTML = ''; return; }
    const c = flow(r, col), has = new Set(r.log.map((e) => e.type)), avg = r.track.reduce((a, p) => a + p.v, 0) / r.track.length, rest = ko`평균 ${place(avg)}`;
    box.innerHTML = ko`<h3>전선의 흐름 <output aria-live="off">${rest}</output></h3>${c.svg}<div class="rk">${Object.keys(DEEDS).filter((k) => has.has(k)).map((k) => `<span><svg viewBox="0 0 16 16">${shape(k, 8, 8, '#c4ccf4')}</svg>${DEEDS[k]}</span>`).join('')}${has.has('tower') || has.has('boss') || has.has('hero') || has.has('cannon') ? ko('<span>위는 우리, 아래는 적이 한 일</span>') : ''}</div><h3>준 피해</h3>${bars(r) + ranks(r, col) + gear(r)}${table(r)}`;
    const svg = box.querySelector('svg'), cur = svg.querySelector('.cur'), out = box.querySelector('output'); let at = -1;
    const show = (i) => {
      at = Math.max(0, Math.min(c.pts.length - 1, i)); const p = c.pts[at], x = c.x(p.t); cur.removeAttribute('hidden');
      const line = cur.querySelector('line'), dot = cur.querySelector('circle'); line.setAttribute('x1', x); line.setAttribute('x2', x); dot.setAttribute('cx', x); dot.setAttribute('cy', c.y(p.v));
      const near = r.log.find((e) => DEEDS[e.type] && Math.abs(e.t - p.t) <= c.end / 60 + 2.5); out.textContent = `${clock(p.t)} · ${near ? deed(near) : place(p.v)}`;
    };
    const hide = () => { cur.setAttribute('hidden', ''); out.textContent = rest; at = -1; };
    svg.addEventListener('pointermove', (e) => { const b = svg.getBoundingClientRect(), t = ((e.clientX - b.left) / b.width * c.W - c.L) / (c.W - c.L - c.R) * c.end; show(c.pts.reduce((a, p, i) => (Math.abs(p.t - t) < Math.abs(c.pts[a].t - t) ? i : a), 0)); });
    svg.addEventListener('pointerleave', hide); svg.addEventListener('blur', hide);
    svg.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); show(at < 0 ? (d > 0 ? 0 : c.pts.length - 1) : at + d); });
  }
  root.NF_LANE_REPORT = { draw, shape };
})(window);
