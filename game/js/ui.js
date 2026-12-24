/* 성운 전선 — 메뉴, HUD, 입력, 게임 루프 */
(function () {
  'use strict';
  const { FACTIONS, DIFFICULTY } = window.NF_DATA, S = window.NF_SIM, R = window.NF_RENDER, A = window.NF_AUDIO;
  const $ = (id) => document.getElementById(id);
  const cv = $('game'), ctx = cv.getContext('2d'), mm = $('minimap'), mctx = mm.getContext('2d');
  let g = null, paused = false, speed = 1, last = 0, acc = 0, hudT = 0;
  let pick = { faction: 'iron', enemy: 'random', difficulty: 'normal' };
  const view = { cam: 0, scale: 1, cw: 0, ch: 0, offY: 0, dpr: 1, fx: [], selected: null, follow: true };
  const mouse = { x: 0, y: 0, has: false };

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
  function buildMenu() {
    options($('factions'), Object.entries(FACTIONS).map(([k, f]) => [k,
      `<b style="color:${f.color}">${f.name}</b><span>${f.tagline}</span><small>${f.passive}</small><small>지휘관: ${f.hero.name}<br>궁극기: ${f.hero.skills[3].name}</small>`]), 'faction');
    options($('enemies'), [['random', '무작위'], ...Object.entries(FACTIONS).map(([k, f]) => [k, f.name])], 'enemy');
    options($('diffs'), Object.entries(DIFFICULTY).map(([k, d]) => [k, d.name]), 'difficulty');
    $('best').textContent = store.get('nf_best') ? '최고 기록: ' + store.get('nf_best') : '';
  }

  function start() {
    const keys = Object.keys(FACTIONS);
    const enemy = pick.enemy === 'random' ? keys[Math.floor(Math.random() * keys.length)] : pick.enemy;
    g = S.createGame({ faction: pick.faction, enemy, difficulty: pick.difficulty, seed: Date.now() % 100000 });
    paused = false; view.fx = []; view.selected = null; view.follow = true; view.cam = 0; acc = 0;
    $('menu').hidden = true; $('result').hidden = true; $('pause').hidden = true; $('hud').hidden = false;
    $('enemyName').textContent = FACTIONS[enemy].name + ' · ' + DIFFICULTY[pick.difficulty].name;
    A.init(); buildButtons(); resize();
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
      return { text: locked ? `Lv.${sk.minLv} 해금` : h.skillCd[i] > 0 ? Math.ceil(h.skillCd[i]) + '초' : '준비', off: locked || h.skillCd[i] > 0 || !!h.dead, cd: h.skillCd[i] / sk.cd };
    }));
    mkBtn($('skills'), 'B', '귀환', '', () => order({ type: 'recall' }), () => ({ text: s.hero.recallT > 0 ? s.hero.recallT.toFixed(1) : '4초', off: !!s.hero.dead }));
    s.f.units.forEach((u, i) => mkBtn($('army'), i + 1, u.name, u.desc, () => order({ type: 'unit', i }, 'build'), () => {
      const cd = s.unitCd[u.id] || 0;
      return { text: `${u.cost} 광석`, off: s.gold < u.cost || cd > 0, cd: cd / u.cd };
    }));
    mkBtn($('army'), '4', '채굴 강화', '', () => order({ type: 'eco' }, 'build'), () => ({ text: s.eco >= 4 ? '최대' : `${S.ecoCost(s)} · ${s.eco}/4`, off: s.eco >= 4 || s.gold < S.ecoCost(s) }));
    mkBtn($('army'), '5', '무기 강화', '', () => order({ type: 'weapon' }, 'build'), () => ({ text: s.atkUp >= 3 ? '최대' : `${S.weaponCost(s)} · ${s.atkUp}/3`, off: s.atkUp >= 3 || s.gold < S.weaponCost(s) }));
    s.f.units.forEach((u, i) => { $('army').children[i].title = u.desc; });
  }

  function order(c, sound) {
    if (!g || paused || g.over) return false;
    const ok = S.command(g, 0, c);
    if (ok && sound) A.play(sound);
    if (!ok && sound) A.play('deny');
    return ok;
  }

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
    if (useMouse && mouse.has) ({ x, y } = toWorld(mouse.x, mouse.y));
    else {
      const t = autoAim(sk);
      if (sk.type === 'dash') { const away = h.hp < h.maxHp * 0.35 || !t; x = away ? h.x - 300 : t.x; y = away ? h.y : t.y; }
      else if (t) { x = t.x; y = t.y; }
    }
    order({ type: 'skill', i, x, y }, 'beam');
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
      b.onclick = () => { fn(); closeBuild(); };
      box.appendChild(b);
    };
    if (!slot.ent) s.f.towers.forEach((t, i) => add(`<b>${t.name}</b> <small>${t.desc}</small>`, t.cost, () => order({ type: 'build', slot: slot.id, i }, 'build')));
    else if (slot.ent.lv < 3) add(`<b>강화 Lv.${slot.ent.lv + 1}</b> <small>공격력·체력 증가, 완전 수리</small>`, S.upgradeCost(slot.ent), () => order({ type: 'upgradeTower', slot: slot.id }, 'build'));
    else box.innerHTML = '<p>최대 강화 상태입니다</p>';
    add('닫기', 0, () => {});
  }
  function closeBuild() { $('build').hidden = true; view.selected = null; }

  /* ---- 화면 ---- */
  function resize() {
    view.dpr = Math.min(2, window.devicePixelRatio || 1);
    view.cw = window.innerWidth; view.ch = window.innerHeight;
    cv.width = view.cw * view.dpr; cv.height = view.ch * view.dpr;
    const top = $('top').offsetHeight || 40, bottom = $('bottom').offsetHeight || 130;
    const room = view.ch - top - bottom;
    // 전장의 핵심 구간(세로 505)을 꽉 채우되, 가로는 최소 650이 보이게
    view.scale = Math.min(room / 505, view.cw / 650, 1.6);
    view.scale = Math.max(view.scale, view.cw / S.W);
    view.offY = top + room / 2 - 322 * view.scale;
    document.documentElement.style.setProperty('--top', top + 'px');
  }
  const toWorld = (px, py) => ({ x: px / view.scale + view.cam, y: (py - view.offY) / view.scale });
  const clampCam = () => { view.cam = Math.max(0, Math.min(S.W - view.cw / view.scale, view.cam)); };

  function tap(px, py) {
    if (!g || paused || g.over) return;
    const p = toWorld(px, py);
    const slot = g.slots.find((s) => s.team === 0 && Math.hypot(s.x - p.x, s.y - p.y) < 32);
    if (slot) { openBuild(slot); return; }
    closeBuild();
    let target = null, bd = 18 / view.scale + 10;
    for (const e of g.ents) {
      if (e.team === 0 || e.hp <= 0 || e.dead || !S.visibleTo(g, 0, e)) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y) - e.r;
      if (d < bd) { bd = d; target = e; }
    }
    view.follow = true;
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
    if (drag && drag.moved) { view.cam = drag.cam - (e.clientX - drag.x) / view.scale; clampCam(); }
  });
  cv.addEventListener('pointerup', (e) => { if (drag && !drag.moved) tap(e.clientX, e.clientY); drag = null; });
  cv.addEventListener('pointercancel', () => { drag = null; });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());

  function miniLook(e) {
    const r = mm.getBoundingClientRect();
    view.follow = false; view.cam = ((e.clientX - r.left) / r.width) * S.W - view.cw / view.scale / 2; clampCam();
  }
  mm.addEventListener('pointerdown', (e) => { mm.setPointerCapture(e.pointerId); miniLook(e); });
  mm.addEventListener('pointermove', (e) => { if (e.buttons) miniLook(e); });

  window.addEventListener('keydown', (e) => {
    if (!g || e.repeat || !$('menu').hidden) return;
    const c = e.code;
    const q = ['KeyQ', 'KeyW', 'KeyE', 'KeyR'].indexOf(c);
    if (q >= 0) skill(q, true);
    else if (c === 'KeyB') order({ type: 'recall' });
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

  function updateHud() {
    const s = g.sides[0], e = g.sides[1], h = s.hero;
    $('gold').textContent = Math.floor(s.gold);
    $('income').textContent = '+' + S.incomeRate(g, s).toFixed(0) + '/초';
    const t = Math.floor(g.t);
    $('clock').textContent = String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0') + (g.t > 480 ? ' 총력전' : '');
    for (const [id, team] of [['myBase', 0], ['foeBase', 1]]) {
      const core = g.ents.find((x) => x.kind === 'core' && x.team === team);
      $(id).style.width = (core ? Math.max(0, core.hp / core.maxHp * 100) : 0) + '%';
    }
    $('score').textContent = `처치 ${s.stats.kills} · 막타 ${s.stats.lastHits} · 탑 ${s.stats.towers}:${e.stats.towers}`;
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
    $('verdict').textContent = r.win ? '승리! 적 본진 파괴' : '패배… 본진이 무너졌습니다';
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
      while (acc >= 1 / 30) {
        acc -= 1 / 30; S.step(g, 1 / 30);
        for (const f of g.fx) {
          if (f.type === 'banner') { banner(f.text, f.t); A.play('banner'); continue; }
          f.max = f.t; view.fx.push(f);
          const onScreen = f.x > view.cam - 100 && f.x < view.cam + view.cw / view.scale + 100;
          if (onScreen && (f.type === 'shot' || f.type === 'blast' || ((f.type === 'gold' || f.type === 'level') && f.team === 0))) A.play(f.type);
        }
        g.fx.length = 0;
        if (g.over) break;
      }
      for (const f of view.fx) f.t -= dt * speed;
      view.fx = view.fx.filter((f) => f.t > 0);
      const b = $('banner');
      if (!b.hidden && (b.dataset.t -= dt) <= 0) b.hidden = true;
    }
    if (g.over && $('result').hidden) finish(); // 스킬 입력으로 끝난 경우도 포함
    const h = g.sides[0].hero;
    if (view.follow && !drag) view.cam += ((h.x - view.cw / view.scale / 2) - view.cam) * Math.min(1, dt * 6);
    clampCam();
    R.draw(ctx, g, view);
    R.minimap(mctx, g, view, mm.width, mm.height);
    if ((hudT -= dt) <= 0) { hudT = 0.1; updateHud(); }
  }

  $('start').onclick = start;
  $('again').onclick = start;
  $('toMenu').onclick = $('quit').onclick = () => { g = null; $('menu').hidden = false; $('hud').hidden = true; $('result').hidden = true; $('pause').hidden = true; closeBuild(); buildMenu(); };
  $('resume').onclick = togglePause;
  $('pauseBtn').onclick = togglePause;
  $('muteBtn').onclick = () => { $('muteBtn').textContent = A.toggle() ? '소리 끔' : '소리 켬'; };
  $('speedBtn').onclick = () => { speed = speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1; $('speedBtn').textContent = speed + '배속'; };
  document.addEventListener('visibilitychange', () => { if (document.hidden && g && !paused && !g.over) togglePause(); });
  window.addEventListener('resize', resize);
  buildMenu(); resize(); requestAnimationFrame(frame);
  window.NF_DEBUG = { get game() { return g; } };
})();
