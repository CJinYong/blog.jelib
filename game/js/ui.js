/* 성운 전선 — 메뉴, HUD, 입력, 게임 루프 */
(function () {
  'use strict';
  const { FACTIONS, DIFFICULTY, CARDS, TIERS, MAPS } = window.NF_DATA, S = window.NF_SIM, R = window.NF_RENDER, A = window.NF_AUDIO;
  const $ = (id) => document.getElementById(id);
  const cv = $('game'), mm = $('minimap'), mctx = mm.getContext('2d');
  let g = null, paused = false, speed = 1, last = 0, acc = 0, hudT = 0;
  let pick = { faction: 'iron', enemy: 'random', difficulty: 'normal', map: 'plain' };
  const view = { cam: 500, zoom: 1, top: 40, bottom: 130, cw: 0, ch: 0, dpr: 1, fx: [], selected: null, follow: true };
  const mouse = { x: 0, y: 0, has: false };
  let ok3d = true, high = true, slow = 0;
  try { R.init(cv, $('overlay')); } catch (e) { ok3d = false; console.warn(e); }

  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 저장 불가 환경 */ } } };

  /* ---- 메뉴 ---- */
  function options(box, entries, key) {
    box.innerHTML = '';
    for (const [value, html] of entries) {
      const b = document.createElement('button');
      b.className = 'opt' + (pick[key] === value ? ' on' : '');
      b.innerHTML = html;
      b.onclick = () => { pick[key] = value; buildMenu(); };
      box.appendChild(b);
    }
  }
  // 전장 약도: 규칙에 쓰는 좌표를 그대로 그린다
  function mapArt(m) {
    const d = (k, x, y, a) => `<${k} ${k === 'rect' ? `x="${x}" y="${y}"` : `cx="${x}" cy="${y}"`} ${a}/>`, side = (x) => (x < 1600 ? '#39d6ff' : '#ff5a66'), lane = S.LANE_Y;
    const forts = [170, 170 + m.towers[0], 170 + m.towers[1]].flatMap((x, i) => [x, 3200 - x].map((q) => d('rect', q - (i ? 34 : 60), lane - (i ? 34 : 60), `width="${i ? 68 : 120}" height="${i ? 68 : 120}" rx="14" fill="${side(q)}"`)));
    return `<svg viewBox="0 0 3200 640" aria-hidden="true">${d('rect', 0, lane - m.half, `width="3200" height="${m.half * 2}" fill="#39405f"`)}${m.lake ? d('ellipse', m.lake.x, m.lake.y, `rx="${m.lake.rx}" ry="${m.lake.ry}" fill="#ff5a1a"`) : ''}`
      + m.bushes.map((b) => d('circle', b.x, b.y, `r="${b.r}" fill="${m.lake ? '#a860e0' : '#2fc9a0'}"`)).join('') + m.wells.map((w) => `<path d="M${w.x} ${w.y - 48}l40 48-40 48-40-48z" fill="#ffd24a"/>`).join('') + d('ellipse', m.pit.x, m.pit.y, 'rx="110" ry="58" fill="none" stroke="#ffb84a" stroke-width="16"') + forts.join('') + '</svg>';
  }
  function buildMenu() {
    options($('maps'), Object.values(MAPS).map((m) => [m.id, `${mapArt(m)}<b>${m.name}</b><span>${m.desc}</span>`]), 'map');
    options($('factions'), Object.entries(FACTIONS).map(([k, f]) => [k,
      `<b style="color:${f.color}">${f.name}</b><span>${f.tagline}</span><small>${f.passive}</small><small>지휘관: ${f.hero.name}<br>궁극기: ${f.hero.skills[3].name}</small>`]), 'faction');
    options($('enemies'), [['random', '무작위'], ...Object.entries(FACTIONS).map(([k, f]) => [k, f.name])], 'enemy');
    options($('diffs'), Object.entries(DIFFICULTY).map(([k, d]) => [k, d.name]), 'difficulty');
    $('best').textContent = store.get('nf_best') ? '최고 기록: ' + store.get('nf_best') : '';
  }

  function start() {
    const keys = Object.keys(FACTIONS);
    const enemy = pick.enemy === 'random' ? keys[Math.floor(Math.random() * keys.length)] : pick.enemy;
    g = S.createGame({ faction: pick.faction, enemy, difficulty: pick.difficulty, map: pick.map, seed: Date.now() % 100000 });
    paused = false; view.fx = []; view.selected = null; view.follow = true; view.cam = 500; acc = 0;
    $('menu').hidden = true; $('result').hidden = true; $('pause').hidden = true; $('hud').hidden = false;
    $('enemyName').textContent = FACTIONS[enemy].name + ' · ' + DIFFICULTY[pick.difficulty].name;
    A.init(); buildButtons(); resize(); R.reset(g);
    hintT = 0; $('hint').hidden = true; drawn = null; decks = ''; $('notice').hidden = false; $('draft').hidden = $('peek').hidden = $('tip').hidden = true; $('myCards').innerHTML = $('foeCards').innerHTML = '';
    banner('적 방어탑 2개를 부수고 본진을 파괴하세요!', 4);
  }

  /* ---- HUD 버튼 ---- */
  let buttons = [];
  function mkBtn(box, key, name, sub, act, state) {
    const b = document.createElement('button');
    b.className = 'act';
    b.innerHTML = `<i>${key}</i><b>${name}</b><span></span><em></em>`;
    b.onpointerdown = (ev) => { ev.preventDefault(); act(); };
    box.appendChild(b);
    buttons.push({ b, span: b.querySelector('span'), cover: b.querySelector('em'), state, sub });
  }
  function buildButtons() {
    buttons = [];
    const s = g.sides[0];
    ['skills', 'army'].forEach((id) => { $(id).innerHTML = ''; });
    s.f.hero.skills.forEach((sk, i) => mkBtn($('skills'), sk.key, sk.name, '', () => skill(i, false), () => {
      const h = s.hero, locked = h.level < (sk.minLv || 1);
      return { text: locked ? `Lv.${sk.minLv} 해금` : h.skillCd[i] > 0 ? Math.ceil(h.skillCd[i]) + '초' : '준비', off: locked || h.skillCd[i] > 0 || !!h.dead, cd: h.skillCd[i] / S.skillCd(s, sk) };
    }));
    mkBtn($('skills'), 'B', '귀환', '', () => order({ type: 'recall' }), () => ({ text: s.hero.recallT > 0 ? s.hero.recallT.toFixed(1) : '4초', off: !!s.hero.dead }));
    s.f.units.forEach((u, i) => mkBtn($('army'), i + 1, u.name, u.desc, () => order({ type: 'unit', i }, 'build'), () => {
      const cd = s.unitCd[u.id] || 0;
      return { text: `${u.cost} 광석`, off: s.gold < u.cost || cd > 0, cd: cd / S.unitCd(s, u) };
    }));
    mkBtn($('army'), '4', '채굴 강화', '', () => order({ type: 'eco' }, 'build'), () => ({ text: s.eco >= 4 ? '최대' : `${S.ecoCost(s)} · ${s.eco}/4`, off: s.eco >= 4 || s.gold < S.ecoCost(s) }));
    mkBtn($('army'), '5', '무기 강화', '', () => order({ type: 'weapon' }, 'build'), () => ({ text: s.atkUp >= 3 ? '최대' : `${S.weaponCost(s)} · ${s.atkUp}/3`, off: s.atkUp >= 3 || s.gold < S.weaponCost(s) }));
    if (g.map.lake) mkBtn($('army'), 'T', '진군로', '', march, () => ({ text: ['북쪽 길', '나눠서', '남쪽 길'][s.path + 1] }));
    s.f.units.forEach((u, i) => { $('army').children[i].title = u.desc; });
  }

  function order(c, sound) {
    if (!g || paused || g.over || g.sides[0].offer) return false;
    const ok = S.command(g, 0, c);
    if (ok && sound) A.play(sound);
    if (!ok && sound) A.play('deny');
    return ok;
  }

  const march = () => order({ type: 'path', v: [0, 1, -1][g.sides[0].path + 1] }, 'click'); // 북쪽 → 나눠서 → 남쪽 → 북쪽
  function autoAim(sk) {
    const h = g.sides[0].hero, range = (sk.range || 200) + 40;
    let best = null, score = -1;
    for (const e of g.ents) {
      if (e.team === 0 || e.hp <= 0 || e.dead || !S.visibleTo(g, 0, e) || !S.vulnerable(g, e)) continue;
      const d = Math.hypot(e.x - h.x, e.y - h.y);
      if (d > range) continue;
      const v = (e.kind === 'hero' ? 10000 : e.kind === 'boss' ? 5000 : e.armor === 'building' ? 10 : 100) + range - d;
      if (v > score) { score = v; best = e; }
    }
    return best;
  }

  function skill(i, useMouse) {
    if (!g) return;
    const s = g.sides[0], h = s.hero, sk = s.f.hero.skills[i];
    let x, y;
    if (useMouse && mouse.has) ({ x, y } = R.toWorld(view, mouse.x, mouse.y));
    else {
      const t = autoAim(sk);
      if (sk.type === 'dash') { const away = h.hp < h.maxHp * 0.35 || !t; x = away ? h.x - 300 : t.x; y = away ? h.y : t.y; }
      else if (t) { x = t.x; y = t.y; }
    }
    order({ type: 'skill', i, x, y }, 'beam');
  }

  /* ---- 전술 카드 ---- */
  const cardOf = (id) => CARDS.find((c) => c.id === id), art = (c) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${c.icon}"/></svg>`;
  let drawn = null, decks = '', tipT = 0;
  function draft() { // 고를 카드가 생기면 게임을 멈추고 보여 준다
    const o = g.sides[0].offer, key = o && o.cards.join();
    if (key === drawn) return; drawn = key;
    $('draft').hidden = !o; $('peek').hidden = true; $('notice').hidden = !!o; if (!o) return;
    closeBuild(); const box = $('draft'), t = TIERS[o.tier], hand = box.querySelector('.hand'), n = g.sides[0].rerolls;
    box.style.setProperty('--c', t.color); box.querySelector('h3').innerHTML = `<span>${t.name}</span> 전술 카드를 고르세요`; hand.innerHTML = '';
    o.cards.forEach((id, i) => {
      const c = cardOf(id), b = document.createElement('button'); b.className = 'card';
      b.innerHTML = `<kbd>${i + 1}</kbd><div class="face">${art(c)}</div><b>${c.name}</b><p>${c.desc}</p><small>${c.faction ? FACTIONS[c.faction].name + ' 전용' : t.name + ' 전술'}</small>`;
      b.onclick = () => choose(i); hand.appendChild(b);
    });
    $('rerollBtn').textContent = touchUi ? `다시 뽑기 (${n}번 남음)` : `다시 뽑기 (F · ${n}번 남음)`; $('rerollBtn').disabled = n <= 0;
    A.play('unlock');
  }
  function choose(i) { if (!paused && S.command(g, 0, { type: 'card', i })) { A.play('level'); draft(); } }
  function reroll() { if (!paused && S.command(g, 0, { type: 'reroll' })) { A.play('click'); draft(); } }
  function peek(on) { if (!g || !g.sides[0].offer) return; $('draft').hidden = on; $('peek').hidden = !on; }
  $('rerollBtn').onclick = reroll; $('peekBtn').onclick = () => peek(true); $('peek').onclick = () => peek(false);
  function showTip(c, right) { const t = $('tip'); t.style.setProperty('--c', TIERS[c.tier].color); t.style.left = right ? 'auto' : '8px'; t.style.right = right ? '8px' : 'auto'; t.innerHTML = `<b>${c.name}</b>${c.desc}`; t.hidden = false; tipT = 5; }
  function drawDecks() {
    const now = g.sides.map((s) => s.cards.join()).join('|'); if (now === decks) return; decks = now;
    ['myCards', 'foeCards'].forEach((id, k) => {
      $(id).innerHTML = '';
      g.sides[k].cards.forEach((cid) => { const c = cardOf(cid), b = document.createElement('button'); b.className = 'chip'; b.style.setProperty('--c', TIERS[c.tier].color); b.innerHTML = art(c); b.setAttribute('aria-label', (k ? '적 카드 ' : '내 카드 ') + c.name); b.onclick = b.onmouseenter = () => showTip(c, k === 1); b.onmouseleave = () => { $('tip').hidden = true; }; $(id).appendChild(b); });
    });
  }

  /* ---- 건설 창 ---- */
  function openBuild(slot) {
    view.selected = slot;
    const box = $('build'), s = g.sides[0];
    box.innerHTML = ''; box.hidden = false;
    const add = (label, cost, fn) => {
      const b = document.createElement('button');
      b.innerHTML = label + (cost ? ` <em>${cost} 광석</em>` : '');
      b.disabled = cost > s.gold;
      b.dataset.cost = cost;
      b.onclick = () => { fn(); closeBuild(); };
      box.appendChild(b);
    };
    if (!slot.ent) s.f.towers.forEach((t, i) => add(`<b>${t.name}</b> <small>${t.desc}</small>`, S.towerCost(s, t), () => order({ type: 'build', slot: slot.id, i }, 'build')));
    else if (slot.ent.lv < 3) add(`<b>강화 Lv.${slot.ent.lv + 1}</b> <small>공격력·체력 증가, 완전 수리</small>`, S.upgradeCost(slot.ent), () => order({ type: 'upgradeTower', slot: slot.id }, 'build'));
    else box.innerHTML = '<p>최대 강화 상태입니다</p>';
    add('닫기', 0, () => {});
  }
  function closeBuild() { $('build').hidden = true; view.selected = null; }

  /* ---- 화면 ---- */
  function resize() {
    if (!ok3d) return;
    view.dpr = high ? Math.min(2, window.devicePixelRatio || 1) : 1;
    view.cw = window.innerWidth; view.ch = window.innerHeight;
    view.top = $('top').offsetHeight || 40; view.bottom = $('bottom').offsetHeight || 130;
    document.documentElement.style.setProperty('--top', view.top + 'px');
    R.resize(view);
  }
  const clampCam = () => { view.cam = Math.max(330, Math.min(S.W - 330, view.cam)); };

  // 화면 좌표에서 가장 가까운 대상을 고른다 (3D 모델은 지면보다 위에 보이므로)
  function tap(px, py) {
    if (!g || paused || g.over) return;
    const near = (o, h) => { const p = R.project(view, o.x, o.y, h); return Math.hypot(p.x - px, p.y - py); };
    const reach = Math.max(22, 26 / R.unitsPerPixel(view));
    const slot = g.slots.find((s) => s.team === 0 && Math.min(near(s, 2), s.ent ? near(s, 35) : 1e9) < reach);
    if (slot) { openBuild(slot); return; }
    closeBuild();
    let target = null, bd = reach;
    for (const e of g.ents) {
      if (e.team === 0 || e.hp <= 0 || e.dead || !S.visibleTo(g, 0, e)) continue;
      const big = e.kind === 'tower' || e.kind === 'core';
      const d = Math.min(near(e, big ? 45 : 18), near(e, 0)) - (big ? reach * 0.6 : 0);
      if (d < bd) { bd = d; target = e; }
    }
    view.follow = true;
    const p = R.toWorld(view, px, py);
    order(target ? { type: 'attack', id: target.id } : { type: 'move', x: p.x, y: p.y });
  }

  let drag = null;
  cv.addEventListener('pointerdown', (e) => {
    cv.setPointerCapture(e.pointerId);
    if (e.button === 2) { tap(e.clientX, e.clientY); return; }
    drag = { x: e.clientX, y: e.clientY, cam: view.cam, moved: false };
  });
  cv.addEventListener('pointermove', (e) => {
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.has = e.pointerType === 'mouse';
    if (drag && Math.abs(e.clientX - drag.x) > 12) { drag.moved = true; view.follow = false; }
    if (drag && drag.moved) { view.cam = drag.cam - (e.clientX - drag.x) * R.unitsPerPixel(view); clampCam(); }
  });
  cv.addEventListener('pointerup', (e) => { if (drag && !drag.moved) tap(e.clientX, e.clientY); drag = null; });
  cv.addEventListener('pointercancel', () => { drag = null; });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('wheel', (e) => { view.zoom = Math.max(0.65, Math.min(1.45, view.zoom * (e.deltaY > 0 ? 1.08 : 0.92))); }, { passive: true });

  function miniLook(e) {
    const r = mm.getBoundingClientRect();
    view.follow = false; view.cam = ((e.clientX - r.left) / r.width) * S.W; clampCam();
  }
  mm.addEventListener('pointerdown', (e) => { mm.setPointerCapture(e.pointerId); miniLook(e); });
  mm.addEventListener('pointermove', (e) => { if (e.buttons) miniLook(e); });

  window.addEventListener('keydown', (e) => {
    if (!g || e.repeat || !$('menu').hidden) return;
    const c = e.code;
    if (g.sides[0].offer && !paused) {
      if (/^(Digit|Numpad)[123]$/.test(c)) return choose(Number(c.slice(-1)) - 1);
      if (c === 'KeyF') return reroll();
    }
    const q = ['KeyQ', 'KeyW', 'KeyE', 'KeyR'].indexOf(c);
    if (q >= 0) skill(q, true);
    else if (c === 'KeyB') order({ type: 'recall' });
    else if (c === 'KeyT' && g.map.lake) march();
    else if (c === 'KeyS') { const h = g.sides[0].hero; order({ type: 'move', x: h.x, y: h.y }); }
    else if (/^Digit[123]$/.test(c)) order({ type: 'unit', i: Number(c[5]) - 1 }, 'build');
    else if (c === 'Digit4') order({ type: 'eco' }, 'build');
    else if (c === 'Digit5') order({ type: 'weapon' }, 'build');
    else if (c === 'Space') { e.preventDefault(); view.follow = true; }
    else if (c === 'Escape' || c === 'KeyP') togglePause();
  });

  function togglePause() {
    if (!g || g.over) return;
    paused = !paused; $('pause').hidden = !paused; closeBuild();
  }
  function banner(text, t) { const b = $('banner'); b.textContent = text; b.hidden = false; b.dataset.t = t; }

  /* 첫 판 안내: 상황이 되면 하나씩, 한 번만 보여 준다 */
  const touchUi = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const HINTS = [
    ['move', () => g.t > 1, () => (touchUi ? '땅을 눌러 지휘관을 움직이고, 적을 눌러 공격하세요' : '땅을 클릭해 지휘관을 움직이고, 적을 클릭해 공격하세요')],
    ['army', (s) => g.t > 8 && s.gold >= s.f.units[0].cost, () => '아래 병력 버튼으로 병사를 뽑아 전선을 밀어 올리세요'],
    ['build', (s) => g.t > 16 && s.gold >= s.f.towers[0].cost, () => '전장의 + 자리를 눌러 방어탑을 지을 수 있습니다'],
    ['lasthit', () => g.t > 28, () => '지휘관이 마지막 일격을 넣으면 광석을 4배로 받습니다'],
    ['skill', () => g.t > 45, () => (touchUi ? '스킬 버튼은 가까운 적을 자동으로 겨냥합니다' : 'Q W E R 스킬은 마우스가 가리키는 곳으로 나갑니다')],
    ['siege', () => g.t > 70, () => '적 방어탑은 병사를 앞세워 공격하세요. 혼자 때리면 탑이 나를 노립니다'],
    ['wells', () => g.map.lake && g.t > 20, () => '노란 광맥 거점 곁에 병력을 두면 차지할 수 있고, 수입이 늘어납니다'],
    ['path', () => g.map.lake && g.t > 60, () => (touchUi ? '진군로 버튼으로 병사를 북쪽이나 남쪽 길로 몰아 보낼 수 있습니다' : 'T 키(진군로)로 병사를 북쪽이나 남쪽 길로 몰아 보낼 수 있습니다')],
    ['boss', () => g.t > 150, () => '전선 위쪽의 고대 수호자를 잡으면 거상과 강화를 얻습니다'],
  ];
  let hintT = 0, hinted = new Set((store.get('nf_lane_hints') || '').split(',').filter(Boolean));
  function hints(dt) {
    const box = $('hint');
    if (hintT > 0) { hintT -= dt; if (hintT <= 0) box.hidden = true; return; }
    const next = HINTS.find((h) => !hinted.has(h[0]) && h[1](g.sides[0]));
    if (!next) return;
    hinted.add(next[0]); store.set('nf_lane_hints', [...hinted].join(','));
    box.textContent = next[2](); box.hidden = false; hintT = 6;
  }

  function updateHud() {
    const s = g.sides[0], e = g.sides[1], h = s.hero;
    $('gold').textContent = Math.floor(s.gold);
    if ($('top').offsetHeight !== view.top) resize(); // 글자가 늘어 줄이 바뀌면 자리도 다시 잡는다
    // 건설 창을 열어 둔 동안 광석이 모이면 바로 누를 수 있게
    if (!$('build').hidden) for (const b of $('build').querySelectorAll('button')) b.disabled = Number(b.dataset.cost) > s.gold;
    $('income').textContent = '+' + S.incomeRate(g, s).toFixed(0) + '/초';
    const t = Math.floor(g.t);
    $('clock').textContent = String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0') + (g.t > S.COLLAPSE_T ? ' 붕괴' : g.t > 480 ? ' 총력전' : '');
    for (const [id, team] of [['myBase', 0], ['foeBase', 1]]) {
      const core = g.ents.find((x) => x.kind === 'core' && x.team === team);
      $(id).style.width = (core ? Math.max(0, core.hp / core.maxHp * 100) : 0) + '%';
    }
    $('score').textContent = `처치 ${s.stats.kills} · 막타 ${s.stats.lastHits} · 탑 ${s.stats.towers}:${e.stats.towers}` + (g.wells.length ? ` · 거점 ${g.wells.filter((w) => w.owner === 0).length}:${g.wells.filter((w) => w.owner === 1).length}` : '');
    $('heroInfo').textContent = `${s.f.hero.name} Lv.${h.level} ` + (h.dead ? `부활 ${Math.ceil(h.dead)}초` : `HP ${Math.ceil(h.hp)}/${Math.round(h.maxHp)}`) + (s.buffT > 0 ? ` · 수호자의 힘 ${Math.ceil(s.buffT)}초` : '');
    for (const btn of buttons) {
      const st = btn.state();
      btn.span.textContent = st.text;
      btn.b.classList.toggle('off', !!st.off);
      btn.cover.style.height = Math.max(0, Math.min(1, st.cd || 0)) * 100 + '%';
    }
  }

  function finish() {
    const r = S.rating(g);
    $('result').hidden = false; closeBuild();
    $('grade').textContent = r.grade;
    $('verdict').textContent = g.over.judged ? (r.win ? '판정승! 더 많이 부쉈습니다' : '판정패… 적이 더 많이 부쉈습니다') : r.win ? '승리! 적 본진 파괴' : '패배… 본진이 무너졌습니다';
    const s = g.sides[0].stats;
    $('detail').innerHTML = `점수 <b>${r.score}</b><br>시간 ${Math.floor(g.over.time / 60)}분 ${Math.floor(g.over.time % 60)}초 · 막타 ${s.lastHits} · 파괴한 탑 ${s.towers} · 수호자 ${s.bosses} · 사망 ${s.deaths}`;
    const prev = Number(store.get('nf_score') || 0);
    if (r.score > prev) { store.set('nf_score', r.score); store.set('nf_best', `${r.grade} (${r.score}점, ${DIFFICULTY[g.difficulty].name})`); }
    A.play(r.win ? 'level' : 'deny');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
    if (!g) return;
    if (!paused && !g.over) {
      acc += dt * speed;
      while (acc >= 1 / 30 && !g.sides[0].offer) {
        acc -= 1 / 30; S.step(g, 1 / 30);
        for (const f of g.fx) {
          if (f.type === 'banner') { banner(f.text, f.t); A.play('banner'); continue; }
          if (f.type === 'card' && f.team === 1) banner(`적이 '${cardOf(f.id).name}' 카드를 골랐습니다`, 3);
          if (f.type === 'vent') { if (f.first) banner('용암이 솟구칩니다. 표시된 곳에서 벗어나세요!', 3.5); if (Math.abs(f.x - view.cam) < 700) A.play('warn', { gain: 0.6 }); continue; }
          if (f.type === 'well') { banner(f.team === 0 ? '광맥 거점을 차지했습니다 (수입 +2/초)' : '적이 광맥 거점을 차지했습니다', 2.5); A.play(f.team === 0 ? 'unlock' : 'warn'); }
          f.max = f.t; view.fx.push(f);
          const onScreen = Math.abs(f.x - view.cam) < view.cw * R.unitsPerPixel(view) / 2 + 100;
          if (onScreen && (f.type === 'shot' || f.type === 'blast' || ((f.type === 'gold' || f.type === 'level') && f.team === 0))) A.play(f.type);
        }
        g.fx.length = 0;
        if (g.over) break;
      }
      if (g.sides[0].offer) acc = 0;
      draft(); drawDecks(); if (tipT > 0 && (tipT -= dt) <= 0) $('tip').hidden = true;
      if (!g.sides[0].offer) for (const f of view.fx) f.t -= dt * speed;
      view.fx = view.fx.filter((f) => f.t > 0);
      const b = $('banner');
      if (!b.hidden && (b.dataset.t -= dt) <= 0) b.hidden = true;
      hints(dt);
    }
    if (g.over && $('result').hidden) finish(); // 스킬 입력으로 끝난 경우도 포함
    const h = g.sides[0].hero;
    if (view.follow && !drag) view.cam += (h.x - view.cam) * Math.min(1, dt * 6);
    clampCam();
    R.draw(g, view, paused || g.sides[0].offer ? 0 : dt * speed);
    // 느린 기기는 자동으로 화질을 낮춘다
    if (!window.NF_TEST && high && !paused && !document.hidden) { slow = dt > 1 / 32 ? slow + dt : Math.max(0, slow - dt * 2); if (slow > 4) toggleQuality(); }
    R.minimap(mctx, g, view, mm.width, mm.height);
    if ((hudT -= dt) <= 0) { hudT = 0.1; updateHud(); }
  }

  function toggleQuality() { high = !high; slow = 0; R.setQuality(high); $('qualityBtn').textContent = high ? '고화질' : '저화질'; resize(); }
  $('qualityBtn').onclick = toggleQuality;
  $('start').disabled = !ok3d;
  $('start').onclick = start;
  $('again').onclick = start;
  $('toMenu').onclick = $('quit').onclick = () => { g = null; $('menu').hidden = false; $('hud').hidden = true; $('result').hidden = true; $('pause').hidden = true; closeBuild(); buildMenu(); };
  $('resume').onclick = togglePause;
  $('pauseBtn').onclick = togglePause;
  $('muteBtn').onclick = () => { $('muteBtn').textContent = A.toggle() ? '소리 끔' : '소리 켬'; };
  $('speedBtn').onclick = () => { speed = speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1; $('speedBtn').textContent = speed + '배속'; };
  document.addEventListener('visibilitychange', () => { if (document.hidden && g && !paused && !g.over) togglePause(); });
  window.addEventListener('resize', resize);
  buildMenu();
  if (!ok3d) $('best').textContent = '3D를 불러오지 못했습니다. 인터넷 연결과 WebGL 지원을 확인해 주세요';
  resize(); requestAnimationFrame(frame);
  window.NF_DEBUG = { get game() { return g; }, view };
})();
