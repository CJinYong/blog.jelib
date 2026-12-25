/* 최전선 — 작전 지도의 화면: 지도, 작전 설명, 겉모습, 마지막 이야기, 별 줄. 작전의 자료와 규칙은 fps-ops.js 에 있다.
   여닫기와 초점은 fps-ui.js 가 맡고, 여기서는 내용만 그린다 */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, LANG = node ? require('./fps-lang.js') : root.NF_FPS_LANG, { ko } = LANG, OPS = node ? require('./fps-ops.js') : root.NF_FPS_OPS, META = node ? null : root.NF_META;

  /* ---------------- 그림 ----------------
     작전마다 무엇을 하는지 모양으로 알아보게 한다. 24칸 네모 안에 그린다 */
  const ICON = {
    f1: 'M12 3l2 3h-4zM9 7h6l1 9H8zM6 18h12v3H6zM12 9.2a2.4 2.4 0 010 4.8 2.4 2.4 0 010-4.8z', // 등대
    f2: 'M4 20h16v-2h-3l-2-5h2v-2h5V9h-5V7H9v4h1l-3 7H4zM2 9h5v2H2z', // 포대
    f3: 'M3 8h13l5 5v3h-2.2a3 3 0 00-5.6 0H9.8a3 3 0 00-5.6 0H3zM7 15a2 2 0 110 4 2 2 0 010-4zm9.500 0a2 2 0 110 4 2 2 0 010-4zM9 7c0-2 1.500-2.500 1.500-5 2 1.500 3 3 3 5z', // 수레
    f4: 'M12 2c1 3 4 4 7 4-1 3-1 5 1 7-3 0-4 2-4 5l-4-2-4 2c0-3-1-5-4-5 2-2 2-4 1-7 3 0 6-1 7-4zM9.200 9.500a1.300 1.300 0 100 2.600 1.300 1.300 0 000-2.600zm5.600 0a1.300 1.300 0 100 2.600 1.300 1.300 0 000-2.600z', // 모체
    c1: 'M2 9h17l3 1.500V12h-9l-1 2H9l-1.500 5H3l1.500-6H2z', // 산탄총
    c2: 'M7 2h10v3l-4 5v2l4 5v5H7v-5l4-5v-2L7 5zM9 19h6v-1.500l-3-3-3 3z', // 모래시계
    c3: 'M4 21v-9h6v9zM14 21v-9h6v9zM6 10V5H4V3h6v2H8v5zM16 10V5h-2V3h6v2h-2v5z', // 펌프 둘
    c4: 'M3 21V9a9 9 0 0118 0v12h-4v-4h-2v4h-2v-4h-2v4H9v-4H7v4zM7 9v5h2V8zm8-1v6h2V9zm-4-1v7h2V7z', // 빗장
    n1: 'M14.500 3a9 9 0 106 12.500A8 8 0 0114.500 3z', // 어둠
    n2: 'M12 7c2-4 6-5 9-4 0 5-2 8-6 8.500 2 1 3 4 2 7-3 0-4.500-2-5-5-.5 3-2 5-5 5-1-3 0-6 2-7-4-.5-6-3.500-6-8.500 3-1 7 0 9 4z', // 나방
    n3: 'M6.500 2l2.500 3H4zM5 6h3v5H5zM5.500 12h2l1 9h-4zM17.500 2L20 5h-5zM16 6h3v5h-3zM16.500 12h2l1 9h-4z', // 등탑 둘
    n4: 'M12 1.500l3.500 3.500h-7zM9 6h6v5H9zM8.500 12h7l1.500 6H7zM4 19.500h16V22H4zM2 7l4 1.200v1.600L2 11zM22 7l-4 1.200v1.600L22 11z', // 첫 등대
    h1: 'M12 1.500l1.200 3h-2.400zM9.500 5.500h5L16 12H8zM4 13h16l-2.500 5h-11zM1.500 20q2.600-1.800 5.200 0t5.300 0 5.300 0 5.200 0v2q-2.600 1.600-5.200 0t-5.300 0-5.300 0-5.200 0z', // 부표
    h2: 'M7 3h3v4H7zM11.500 5H15v3h-3.500zM5 9h12v3.500H5zM1.500 13.500h21L19 19H5zM1 23l2-3.500L5 23zM8 23l2-3 2 3zM14 23l2.500-3.500L19 23z', // 얼음에 갇힌 배
    h3: 'M12 3c1.800 0 2.800 1.300 3.400 3L23 10.500c-4 .6-6.300 2.200-8 4.500-1.300 1.700-1.900 3.500-2.300 7.500h-1.400c-.4-4-1-5.800-2.300-7.500-1.700-2.300-4-3.900-8-4.500L8.600 6C9.200 4.300 10.200 3 12 3zM10.300 6.500a1 1 0 100 2 1 1 0 000-2zm3.400 0a1 1 0 100 2 1 1 0 000-2z', // 가오리
    h4: 'M12 1l3 3H9zM9.500 5h5v4h-5zM9 10h6l1.200 7H7.800zM2 4.500L8 6v2H2zM22 4.500L16 6v2h6zM3 1l4.500 2.800-.8 1.200zM21 1l-4.500 2.800.8 1.200zM1 21l3-2.500 3 2 2.500-2h5l2.500 2 3-2 3 2.500v1.500H1z', // 얼음 위의 등대
    lock: 'M7 10V7a5 5 0 0110 0v3h2v11H5V10zm2.500 0h5V7a2.500 2.500 0 00-5 0z',
    star: 'M12 2l3 6.600 7 .9-5.200 4.900 1.400 7.100L12 18l-6.200 3.500 1.400-7.100L2 9.500l7-.9z',
    moon: 'M10 2.500a9.700 9.700 0 1011.500 11.500A8.300 8.300 0 0110 2.500z', // 깊은 밤
  };
  const icon = (id) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${ICON[id]}"/></svg>`;
  // 별 셋: 받은 것은 채우고, 못 받은 것은 테두리만. 달은 받았을 때만
  const stars = (bits) => `<span class="stars" aria-hidden="true">${[1, 2, 4].map((b) => `<i${bits & b ? ' class="on"' : ''}>${icon('star')}</i>`).join('')}${bits & OPS.MOON ? `<i class="moon">${icon('moon')}</i>` : ''}</span>`;
  // 전장의 풍경: 하늘빛, 먼 것, 가까운 것
  const LAND = {
    field: ['#3a2a6a', '#120d2e', '<circle cx="250" cy="44" r="34" fill="#c98a5a" opacity=".55"/><ellipse cx="250" cy="46" rx="60" ry="9" fill="none" stroke="#e8c79a" stroke-width="3" opacity=".5" transform="rotate(-18 250 46)"/>', '<path d="M0 128q40-30 90-14t92-10 138 6v90H0z" fill="#2a2250"/><path d="M0 158q60-24 130-8t190-16v66H0z" fill="#1c1738"/><path d="M36 168q26-9 52 0M196 176q34-10 68 0" stroke="#4a3f80" stroke-width="3" fill="none"/>'],
    canyon: ['#6a2a24', '#1d0a10', '<circle cx="70" cy="40" r="16" fill="#ffb070" opacity=".5"/>', '<path d="M0 90l22-34h44l10 40 26 12 14-52h40l12 58 40-14 12-44h52l20 40h28v104H0z" fill="#3a1618"/><path d="M0 146l60-16 40 20 60-14 60 18 100-22v68H0z" fill="#220c12"/><path d="M120 200q10-24 38-26t26-16 34-10" stroke="#ff7a2a" stroke-width="5" fill="none" opacity=".8"/>'],
    city: ['#1c2f66', '#080c24', '<circle cx="60" cy="40" r="18" fill="#dfe8ff" opacity=".55"/><circle cx="67" cy="36" r="16" fill="#1c2f66"/>', '<path d="M0 200V96h26V80l-10-2 24-18 24 18-10 2v26h26V70l-12-2 34-26 34 26-12 2v46h30V92l-10-2 28-20 28 20-10 2v24h28V84l-12-2 30-22 30 22v118z" fill="#131a42"/><g fill="#ffb450" opacity=".75"><rect x="34" y="92" width="5" height="7"/><rect x="92" y="84" width="5" height="8"/><rect x="108" y="104" width="5" height="8"/><rect x="180" y="104" width="5" height="8"/><rect x="262" y="96" width="5" height="8"/><rect x="284" y="112" width="5" height="8"/></g><path d="M0 172h320v28H0z" fill="#0a0f2c"/>'],
    harbor: ['#0d3b46', '#061620', '<path d="M0 62q50-34 96-8t92-14 132 2v26q-60-18-120 2T98 80 0 88z" fill="#46e0b0" opacity=".34"/><path d="M0 40q60-26 130-4t190-18v14q-90 34-180 18T0 58z" fill="#7ff0d0" opacity=".22"/>', '<path d="M0 122l40-30 36 22 46-40 44 36 40-24 50 32 64-28v110H0z" fill="#33606e" opacity=".6"/><path d="M150 60h12v-8l-6-7-6 7zM148 62h16l4 62h-24z" fill="#0b2028"/><path d="M18 60h110v9H18zM26 69h8l5 71h-9zM108 69h8l8 71h-9zM64 69h3v22h-3zM58 91h15v9H58z" fill="#7a2f28"/><path d="M176 116h16v-16h30v10h20v8h70l-12 34H186z" fill="#12303c"/><path d="M176 116h16v-3h30v-3h20v4h70l-2 5H177z" fill="#9fc3cc" opacity=".4"/><g fill="#ffcf7a"><rect x="198" y="104" width="5" height="5"/><rect x="210" y="104" width="5" height="5"/><circle cx="44" cy="74" r="3"/><circle cx="100" cy="74" r="3"/></g><path d="M0 146q80-12 160-2t160-4v60H0z" fill="#4d7f8e" opacity=".7"/><path d="M0 172q90-14 170-2t150-6v36H0z" fill="#1a404d"/>'],
  };
  const scene = (key, at = '') => { const [a, b, far, near] = LAND[key]; return `<svg class="view" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="sky-${key}${at}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="320" height="200" fill="url(#sky-${key}${at})"/>${far}${near}</svg>`; };

  /* 조준점. 벌어진 정도(gap)는 어느 모양이든 그대로 보이고, 고르는 화면의 본보기도 이것으로 그린다 */
  function sight(x, id, cx, cy, gap, ally, main) {
    const line = () => { for (const [c, l, a] of [['#000', 4.5, 0.5], [main || '#fff', 2, 1]]) { x.strokeStyle = c; x.lineWidth = l; x.globalAlpha = a; x.stroke(); } x.globalAlpha = 1; };
    x.lineCap = 'butt'; x.beginPath();
    if (id === 'dot') { for (const s of [-1, 1]) { x.moveTo(cx + s * gap, cy); x.lineTo(cx + s * (gap + 3), cy); } line(); x.fillStyle = '#000'; x.globalAlpha = 0.5; x.beginPath(); x.arc(cx, cy, 4.2, 0, 7); x.fill(); x.globalAlpha = 1; x.fillStyle = ally; x.beginPath(); x.arc(cx, cy, 3, 0, 7); x.fill(); return; }
    if (id === 'ring') x.arc(cx, cy, gap + 3, 0, 7);
    else if (id === 'chevron') { for (const s of [-1, 1]) { x.moveTo(cx + s * (gap + 6), cy + gap + 5); x.lineTo(cx + s * 3, cy + gap - 2); } x.moveTo(cx, cy - gap); x.lineTo(cx, cy - gap - 7); }
    else if (id === 'diamond') { const r = gap + 5; for (const [a, b] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { x.moveTo(cx + a * r + (b ? -4 : a * -4), cy + b * r + (a ? -4 : b * -4)); x.lineTo(cx + a * r, cy + b * r); x.lineTo(cx + a * r + (b ? 4 : a * -4), cy + b * r + (a ? 4 : b * -4)); } }
    else if (id === 'north') { const r = gap + 9, s = gap; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, u = Math.cos(a), v = Math.sin(a); x.moveTo(cx + u * r, cy + v * r); x.lineTo(cx + (u - v) * s * 0.42 + u * 2, cy + (v + u) * s * 0.42 + v * 2); x.moveTo(cx + u * r, cy + v * r); x.lineTo(cx + (u + v) * s * 0.42 + u * 2, cy + (v - u) * s * 0.42 + v * 2); } }
    else if (id === 'crescent') { const r = gap + 5, a = 1.05, u = Math.cos(a) * r, v = Math.sin(a) * r; for (const s of [-1, 1]) { x.moveTo(cx + s * u, cy - v); x.quadraticCurveTo(cx + s * (2 * r - u), cy, cx + s * u, cy + v); x.quadraticCurveTo(cx + s * r * 1.02, cy, cx + s * u, cy - v); } x.moveTo(cx, cy + r); x.lineTo(cx, cy + r + 5); }
    else if (id === 'petal') { for (const [u, v] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const a = gap, b = gap + 9, w = 4.5; x.moveTo(cx + u * a, cy + v * a); x.quadraticCurveTo(cx + u * (a + 4) - v * w, cy + v * (a + 4) + u * w, cx + u * b, cy + v * b); x.quadraticCurveTo(cx + u * (a + 4) + v * w, cy + v * (a + 4) - u * w, cx + u * a, cy + v * a); } }
    else if (id === 'lattice') { const r = gap + 3; for (const u of [-1, 1]) for (const v of [-1, 1]) { x.moveTo(cx + u * (r + 4), cy + v * r); x.lineTo(cx + u * r * 0.35, cy + v * r); x.moveTo(cx + u * r, cy + v * (r + 4)); x.lineTo(cx + u * r, cy + v * r * 0.35); } }
    else if (id === 'lamp') { const r = gap + 3; for (const s of [-1, 1]) { x.moveTo(cx + s * r * 0.45, cy - r); x.quadraticCurveTo(cx + s * r * 1.25, cy, cx + s * r * 0.45, cy + r); } x.moveTo(cx, cy - r - 2); x.lineTo(cx, cy - r - 7); }
    else for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { x.moveTo(cx + dx * gap, cy + dy * gap); x.lineTo(cx + dx * (gap + 7), cy + dy * (gap + 7)); }
    line(); x.fillStyle = '#000'; x.globalAlpha = 0.4; x.fillRect(cx - 2.5, cy - 2.5, 5, 5); x.globalAlpha = 1; x.fillStyle = ally; x.fillRect(cx - 1.5, cy - 1.5, 3, 3);
  }

  const glue = (text) => text.replace(/ /g, '\u00a0');
  /* ---------------- 별 줄 ----------------
     had 전에 받은 별(비트), g 싸우는 중이거나 끝난 판. 없으면 조건만 적는다 */
  const time = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  function rows(op, had, g) {
    const moon = had & OPS.MOON, full = g && g.over && g.over.win, night = g ? g.op.night : had & 1; // 깊은 밤의 줄은 깨 본 작전에만 있다
    return op.stars.map((s, i) => {
      const got = !!(had >> i & 1), q = g ? OPS.star(g, i) : null, done = !!(g && g.over), hit = done ? !!(OPS.earned(g) >> i & 1) : false;
      let state = got ? 'got' : '', say = got ? ko('받은 별') : '';
      if (done) { state = hit ? 'got' : 'miss'; say = hit ? (got ? ko('다시 달성') : ko('새 별')) : g.over.win || !i ? ko('놓침') : ''; }
      if (q && s.clear && !done) say = ko('진행 중');
      if (q && !s.clear) {
        const v = q.type === 'up' ? `${Math.min(q.have, q.goal)}/${q.goal}` : q.type === 'floor' ? (q.clock ? (g.op.clock == null ? '' : ko`지금 ${time(q.have)}`) : ko`지금 ${q.have}%`) : q.type === 'both' ? '' : q.clock ? `${time(q.have)}/${time(q.goal)}` : q.goal ? ko`${q.have}번` : '';
        if (!done) { state = q.lost ? 'miss' : q.type === 'up' && q.ok ? 'got' : 'now'; say = q.lost ? ko('놓침') : q.type === 'up' && q.ok ? ko('달성') : v || ko('지키는 중'); } else if (g.over.win && !hit && q.type !== 'floor' && q.type !== 'both') say += `<small>${v}</small>`;
      }
      return `<li class="${state}">${icon('star')}<span>${s.clear ? ko('작전 깨기') : s.text}</span><em>${say}</em></li>`;
    }).join('') + (night ? `<li class="moon${g && !g.over ? ' now' : g ? (full ? ' got' : ' miss') : moon ? ' got' : ''}">${icon('moon')}<span>${ko('깊은 밤에 작전 깨기')}</span><em>${g && !g.over ? ko('진행 중') : g ? (full ? (moon ? ko('다시 달성') : ko('새 달')) : ko('놓침')) : moon ? ko('받은 달') : ''}</em></li>` : '');
  }

  /* ctx: { $, F, A, prof() 저장, got() 달성한 업적, edit(fn), num, line, clock, go(화면), dress(k) 총의 색을 바꾼다(k: 입혀 볼 색), model() 총을 세운다 } */
  function create(ctx) {
    const { $, F, A, line } = ctx, d = root.document, state = { op: 'f1', seen: false, fold: false /* 첫 화면의 나머지를 접어 두었는가 */, tale: [], at: 0, then: null }, now = () => OPS.progress(ctx.prof().ops, ctx.got());
    const place = (o) => ko`${F.MAPS[o.map].name} · 작전 ${o.part}`.replace(' · ', '\u00a0· ') /* 가운뎃점이 줄 앞에 서지 않게 */, badge = () => wear('title');
    const count = (p) => line(ko`별 ${p.all}/${OPS.OPS.length * 3}`, p.moons && ko`달 ${p.moons}/${OPS.OPS.length}`);

    /* 첫 화면: 가장 큰 단추는 언제나 다음에 할 작전이다. 아직 아무것도 해 보지 않았으면 나머지는 접어 둔다 */
    function menu(newcomer) {
      const p = now(), o = p.next || p.dusk, name = o && (o.name.length < 10 ? glue(o.name) : o.name); $('lead').textContent = p.all ? line(badge().name, count(p)) : p.open(OPS.OPS[OPS.EACH]) ? ko('전에 이긴 전장까지 작전이 열려 있습니다. 별을 모아 보세요.') : ko('등대의 불을 되찾으러 가는 첫불대의 새 대원이 되어 보세요.');
      $('goText').textContent = !o ? ko('작전을 모두 마쳤습니다') : !p.next ? ko`깊은 밤에 도전: ${name}` : newcomer ? ko`첫 작전 시작: ${name}` : p.has(o) ? ko`남은 별 모으기: ${name}` : ko`이어서 하기: ${name}`;
      $('goNote').textContent = o ? p.next ? line(place(o), o.goal) : place(o) : ko('작전 지도에서 다시 해 볼 수 있습니다'); $('opsNote').textContent = p.next || !p.moons ? ko`별 ${p.all}/${OPS.OPS.length * 3}` : ko`달 ${p.moons}/${OPS.OPS.length}`;
      for (const b of d.querySelectorAll('#nav .later, #ops .later')) b.hidden = newcomer; state.fold = newcomer;
    }

    /* 지도 */
    const say = (o, p) => (p.open(o) ? `<b>${o.name}</b> ${o.goal}` : `<b>${o.name}</b> ${p.lock(o)}`);
    function map() {
      const p = now(), go = p.next || p.dusk, at = state.seen ? OPS.byId(state.op) : go; state.seen = false; $('opsAll').textContent = count(p); $('opsTitle').textContent = badge().name;
      $('lands').className = 'n' + OPS.MAPS.length; $('lands').innerHTML = OPS.MAPS.map((key) => {
        const list = OPS.OPS.filter((o) => o.map === key), sum = list.reduce((n, o) => n + OPS.count(p.has(o)), 0), shut = !p.open(list[0]);
        return `<section class="land ${key}${shut ? ' shut' : ''}">${scene(key)}<h3>${F.MAPS[key].name}<small>${ko`별 ${sum}/${list.length * 3}`}</small></h3><div class="path">${list.map((o) => {
          const open = p.open(o), bits = p.has(o), cur = go === o; return `<button class="node${open ? '' : ' lock'}${bits & 1 ? ' done' : ''}${cur ? ' next' : ''}" data-op="${o.id}"${at === o ? ' data-focus' : ''} aria-label="${open ? ko`${o.name}. ${o.goal}. 받은 별 ${OPS.count(bits)}개` : ko`${o.name}. 잠김. ${p.lock(o)}`}"><i class="spot">${icon(open ? o.id : 'lock')}</i><b>${o.name}</b>${stars(bits)}</button>`;
        }).join('')}</div>${shut ? `<p class="why">${icon('lock')}<span>${p.lock(list[0])}</span></p>` : ''}</section>`;
      }).join('');
      for (const b of $('lands').querySelectorAll('.node')) { const o = OPS.byId(b.dataset.op), tell = () => { $('opsSay').innerHTML = say(o, p); }; b.onclick = () => brief(o.id); b.onfocus = b.onpointerenter = tell; }
      $('opsSay').innerHTML = at ? say(at, p) : ko('작전을 모두 마쳤습니다'); $('mapGo').hidden = !go; if (go) $('mapGo').textContent = p.next ? ko('다음 작전') : ko('깊은 밤에 도전');
      root.requestAnimationFrame(road);
    }
    // 작전을 잇는 길. 자리를 재어 그리므로 화면 크기와 글자 크기가 달라도 이어진다
    function road() {
      const box = $('front'), svg = $('road'); if (!box || !box.offsetParent) return; const at = box.getBoundingClientRect(), p = now(), dots = [...box.querySelectorAll('.spot')].map((e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2 - at.left, r.top + r.height / 2 - at.top]; });
      svg.setAttribute('viewBox', `0 0 ${at.width} ${at.height}`); svg.setAttribute('width', at.width); svg.setAttribute('height', at.height);
      // 세로로 쌓인 전장 사이는 글자를 비켜 바깥으로 돌아간다
      svg.innerHTML = dots.slice(1).map((b, i) => { const a = dots[i], dx = (b[0] - a[0]) / 2, flat = i % OPS.EACH !== OPS.EACH - 1 || Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) * 0.6, out = (a[0] > at.width / 2 ? 1 : -1) * Math.min(52, (a[0] > at.width / 2 ? at.width - a[0] : a[0]) * 1.1), [c, e] = flat ? [[a[0] + dx, a[1]], [b[0] - dx, b[1]]] : [[a[0] + out, a[1] + 8], [b[0] + out, b[1] - 8]]; return `<path class="${p.open(OPS.OPS[i + 1]) ? 'open' : ''}" d="M${a} C${c} ${e} ${b}"/>`; }).join('');
    }

    /* 작전 설명 */
    function brief(id) { state.op = id; ctx.go('brief'); }
    function drawBrief() {
      const o = OPS.byId(state.op), p = now(), open = p.open(o), bits = p.has(o); state.seen = true; if (open) ctx.map(o.map); // 설명을 읽는 동안 그 전장을 뒤에서 짓는다
      $('briefT').textContent = o.name; $('briefWhere').textContent = place(o); $('briefIcon').innerHTML = icon(open ? o.id : 'lock'); $('briefStory').textContent = o.intro; $('briefStory').hidden = !open; $('briefGoal').textContent = o.goal; $('briefTeach').textContent = o.teach; $('briefTeachBox').hidden = !open;
      $('briefStars').innerHTML = rows(o, bits); $('briefPay').textContent = (bits & 7) === 7 ? ko('별을 모두 받은 작전입니다. 다시 깨면 작전 성공 보상만 받습니다.') : ko`새 별 하나에 파편 ${OPS.REWARD.star}개, 작전을 깰 때마다 ${OPS.REWARD.win}개를 받습니다. 별은 여러 판에 나누어 모아도 됩니다.`;
      const late = open && bits === 7, N = $('briefNight'), G = $('briefGo'); for (const [b, on] of [[N, late], [G, open && !late]]) { b.classList.toggle('go', on || (b === G && !late)); b.toggleAttribute('data-focus', on); } // 별을 다 모았으면 깊은 밤을 먼저 권한다
      $('briefTale').hidden = !(o.ending && bits & 1); $('briefDusk').hidden = $('briefNight').hidden = !(bits & 1); $('briefDuskPay').textContent = bits & OPS.MOON ? ko`깰 때마다 파편 ${OPS.REWARD.night}개를 받습니다.` : ko`처음 깨면 달과 파편 ${OPS.REWARD.moon + OPS.REWARD.night}개를 받습니다.`;
      $('briefLock').hidden = open; $('briefLock').textContent = p.lock(o); $('briefGo').disabled = !open; $('briefBack').toggleAttribute('data-focus', !open);
    }

    /* 겉모습: 고른 색을 입은 총을 곁에 세워 돌려 본다. 잠긴 것을 누르면 입혀 보기만 하고, 아래 단추에 여는 방법을 적는다 */
    function looks() {
      const ally = ctx.colors().ally; state.peek = null; ctx.model();
      for (const kind of Object.keys(OPS.LOOKS)) {
        const box = $('look-' + kind);
        box.innerHTML = OPS.LOOKS[kind].map((k) => `<button data-k="${k.id}">${kind === 'paint' ? `<i class="paint" style="background:linear-gradient(135deg,${k.color || '#3c4a63'} 55%,${k.plate || '#8090ac'} 55%)"></i>` : kind === 'sight' ? '<canvas width="80" height="80"></canvas>' : ''}<span>${k.name}<small></small></span></button>`).join('');
        for (const b of box.children) {
          const c = b.querySelector('canvas'); if (c) { const x = c.getContext('2d'); x.scale(2, 2); sight(x, b.dataset.k, 20, 20, 6, ally); }
          b.onclick = () => { const k = OPS.LOOKS[kind].find((q) => q.id === b.dataset.k), t = now(); if (OPS.free(k, t.all, t.moons, ctx.prof().own)) { ctx.edit((q) => { q.look[kind] = k.id; }); state.peek = null; A.play('build'); } else state.peek = { kind, k }; mark(); };
        }
      }
      mark(); const at = $('look-paint').querySelector('[aria-pressed=true]'); if (at) at.toggleAttribute('data-focus', true);
    }
    // 고른 것과 잠긴 것의 글, 아래 단추, 세워 둔 총의 색
    function mark() {
      const p = now(), s = ctx.prof(), peek = state.peek, price = peek && peek.k.cost; $('looksAll').textContent = [count(p), ko`파편 ${ctx.num(s.shards)}`].join(' · ');
      for (const kind of Object.keys(OPS.LOOKS)) {
        const cur = OPS.look(kind, s.look[kind], p.all, p.moons, s.own).id;
        for (const b of $('look-' + kind).children) { const k = OPS.LOOKS[kind].find((q) => q.id === b.dataset.k), open = OPS.free(k, p.all, p.moons, s.own); b.setAttribute('aria-pressed', String(k.id === cur)); b.classList.toggle('shut', !open); b.classList.toggle('peek', !!peek && peek.k === k); b.querySelector('small').textContent = open ? (k.id === cur ? ko('쓰는 중') : ko('고르기')) : how(k); }
      }
      const go = $('looksGo'); go.hidden = !peek; if (peek) { go.disabled = !price || s.shards < price; go.textContent = !price ? how(peek.k) : s.shards < price ? ko`파편 ${price - s.shards}개 부족` : ko`파편 ${price}개로 열기`; }
      ctx.dress(peek && peek.kind === 'paint' ? peek.k : null);
    }
    const how = (k) => (k.cost ? ko`파편 ${k.cost}` : k.moon ? ko`달 ${k.moon}개에 열림` : ko`별 ${k.need}개에 열림`);
    $('looksGo').onclick = () => { const { kind, k } = state.peek || {}; if (!k || !ctx.edit((s) => { const ok = META.unlock(s, k.id); if (ok) s.look[kind] = k.id; return ok; })) return; state.peek = null; A.play('unlock'); mark(); $('look-' + kind).querySelector(`[data-k="${k.id}"]`).focus({ preventScroll: true }); };
    // 지금 쓰는 겉모습
    const wear = (kind) => { const p = now(); return OPS.look(kind, ctx.prof().look[kind], p.all, p.moons, ctx.prof().own); };

    /* 마지막 이야기: 한 문장씩 넘기고, 언제든 건너뛸 수 있다 */
    // name 은 뒤에 보여 줄 장면(fps-scenes.js), last 는 마지막 단추의 글
    function tale(lines, then, name, last) { state.tale = lines; state.at = 0; state.then = then; state.name = name; state.last = last; ctx.show('tale'); }
    function drawTale() { if (ctx.scene) ctx.scene(state.name, state.at); const q = $('taleText'); q.textContent = state.tale[state.at]; q.classList.remove('in'); void q.offsetWidth; q.classList.add('in'); $('taleDots').innerHTML = state.tale.map((_, i) => `<i${i <= state.at ? ' class="on"' : ''}></i>`).join(''); $('taleNext').textContent = state.at < state.tale.length - 1 ? ko('다음') : state.last || ko('결과 보기'); $('taleSkip').hidden = state.at >= state.tale.length - 1; }
    function turnPage() { if (++state.at < state.tale.length) drawTale(); else endTale(); }
    function endTale() { const f = state.then; state.then = null; if (ctx.scene) ctx.scene(); if (f) f(); }

    /* 결과: 별과 이야기. 나머지 칸은 fps-ui.js 가 채운다 */
    function result(o) {
      state.seen = false; const g = o.g, op = g.op.def, win = !!g.over.win, late = g.op.night, haul = o.pay.haul || { had: 0, bits: 0, add: 0 }, p = now(), next = OPS.OPS[op.no + 1];
      $('verdict').textContent = win ? ko('작전 성공') : OPS.LOST[g.over.why] || OPS.LOST.core; $('resultSub').textContent = line(glue(op.name), late && glue(ko('깊은 밤')), place(op), glue(ctx.clock(g.t)));
      $('resultStars').innerHTML = [0, 1, 2].map((i) => `<i class="${haul.bits >> i & 1 ? 'on' : ''}${haul.add >> i & 1 ? ' new' : ''}" style="--n:${i}">${icon('star')}</i>`).join('') + (late ? `<i class="moon${haul.bits & OPS.MOON ? ' on' : ''}${haul.add & OPS.MOON ? ' new' : ''}" style="--n:3">${icon('moon')}</i>` : ''); $('resultRows').innerHTML = rows(op, haul.had, g);
      $('resultTalk').textContent = !win ? '' : late ? ko('긴 밤이 지나갔어요. 불은 한 번도 꺼지지 않았어요.') : op.ending ? '' : op.outro; $('resultTalkBox').hidden = !$('resultTalk').textContent;
      const open = (haul.open || []).map((k) => k.name), first = win && !(haul.had & 1);
      $('unlocked').innerHTML = [o.fresh.length && ko`새 업적: ${o.fresh.map((a) => a.name).join(LANG.comma)}`, open.length && ko`새 겉모습: ${open.join(LANG.comma)}`, state.fold && first && op.no === 0 && ko('자유 출격, 오늘의 작전, 연구소가 열렸습니다'), first && op.no === 3 && ko('깬 작전을 「깊은 밤」으로 다시 도전할 수 있습니다'), first && next && next.map !== op.map && ko`새 전장: ${F.MAPS[next.map].name}`, first && !next && ko`작전 ${OPS.OPS.length}개를 모두 마쳤습니다. 남은 별과 깊은 밤이 기다립니다`].filter(Boolean).map((t) => `<span>${t}</span>`).join('');
      $('advice').textContent = win ? '' : OPS.HELP[g.over.why] || OPS.HELP.core;
      const dusk = late || !p.next, go = win ? (dusk ? p.dusk : p.next) : null; $('nextOp').hidden = !go; if (go) { $('nextOp').textContent = dusk ? ko('다음 깊은 밤') : ko('다음 작전'); $('nextOp').onclick = () => brief(go.id); }
      return { stars: haul.add ? OPS.count(haul.add) : 0 };
    }
    function pause(g) { $('pauseOp').hidden = !g.op; if (!g.op) return; $('pauseGoal').textContent = g.op.def.goal; $('pauseStars').innerHTML = rows(g.op.def, ctx.prof().ops[g.op.id] || 0, g); }

    const start = (night) => { const o = OPS.byId(state.op), p = now(); if (p.open(o) && (!night || p.has(o) & 1)) ctx.start({ op: o.id, night }); };
    // 처음 하는 사람에게는 첫 작전 앞에 짧은 이야기를 한 번 들려준다
    $('goOn').onclick = () => { const p = now(), o = p.next || p.dusk; if (!o) ctx.go('ops'); else if (state.fold && ctx.opening && ctx.opening()) tale(ctx.opening(true), () => { ctx.show('menu'); brief(o.id); }, 'open', ko('첫 작전 보기')); else brief(o.id); };
    $('mapGo').onclick = () => { const p = now(), o = p.next || p.dusk; if (o) brief(o.id); }; $('briefGo').onclick = () => start(false); $('briefNight').onclick = () => start(true); $('briefTale').onclick = () => { const o = OPS.byId(state.op); tale([o.outro, ...o.ending], () => { ctx.show('brief'); $('briefTale').focus({ preventScroll: true }); }, o.id, ko('작전 설명으로')); }; $('taleNext').onclick = turnPage; $('taleSkip').onclick = endTale;
    root.addEventListener('resize', () => { if (ctx.open() === 'ops') road(); });
    return { had: (id) => ctx.prof().ops[id] || 0, draw: { ops: map, brief: drawBrief, looks, tale: drawTale }, menu, result, pause, tale, endTale, road, wear, place, progress: now, state };
  }

  const api = { create, sight, rows, icon, stars, scene, ICON, LAND };
  if (node) module.exports = api; else root.NF_FPS_MAP = api;
})(typeof window !== 'undefined' ? window : globalThis);
