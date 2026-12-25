/* 성운 전선 — 메뉴, HUD, 입력, 게임 루프 */
(function () {
  'use strict';
  const LANG = window.NF_LANG, { ko } = LANG;
  const { FACTIONS, RANKS, MIX, MATCH, DIFFICULTY, KINDS, GEAR, GEAR_KINDS, CARDS, TIERS, MAPS, MUTATORS, STAGES, STYLES, HEROES, GUARDIANS, HORDE, AWAKEN } = window.NF_DATA, S = window.NF_SIM, R = window.NF_RENDER, NOISE = window.NF_LANE_SOUND, MUSIC = window.NF_LANE_MUSIC, BAND = window.NF_LANE_BAND, A = window.NF_AUDIO, META = window.NF_LANE_META, SAVE = window.NF_LANE_SAVE, TAPE = window.NF_LANE_REPLAY, SET = window.NF_SETTINGS, UI = window.NF_LANE_MENU, GUIDE = window.NF_LANE_GUIDE, TOUR = window.NF_LANE_TOUR;
  const $ = (id) => document.getElementById(id);
  const cv = $('game'), mm = $('minimap'), mctx = mm.getContext('2d');
  let g = null, paused = false, speed = 1, last = 0, acc = 0, hudT = 0;
  let pick = { faction: 'iron', enemy: 'random', difficulty: 'normal', map: 'plain' };
  const view = { cam: 500, zoom: 1, top: 40, bottom: 130, cw: 0, ch: 0, dpr: 1, fx: [], selected: null, follow: true };
  const mouse = { x: 0, y: 0, has: false };
  let ok3d = true, high = true, slow = 0;
  NOISE.attach(A); BAND.attach(A);
  for (const t of ['pointerdown', 'keydown']) window.addEventListener(t, () => A.init(), { once: true, capture: true }); // 브라우저는 첫 조작 뒤에만 소리를 허락한다
  try { R.init(cv, $('overlay')); } catch (e) { ok3d = false; console.warn(e); }

  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 저장 불가 환경 */ } } };

  /* ---- 진행 기록과 메뉴 ---- */
  // 다른 창에서 바뀐 기록을 덮지 않게 늘 새로 읽는다. 저장소가 답하지 않거나 값이 깨졌으면 예비본이나 마지막으로 읽은 기록을 쓴다
  const sound = (raw) => { try { return !!raw && typeof JSON.parse(raw) === 'object'; } catch (e) { return false; } };
  let known = null;
  function prof() { const raw = [store.get('nf_lane_meta'), known, store.get('nf_lane_meta_bak')].find(sound) || null; known = raw; return META.load(raw); }
  function edit(fn) { const p = prof(), r = fn(p); known = JSON.stringify(p); store.set('nf_lane_meta', known); store.set('nf_lane_meta_bak', known); return r; }
  (() => { let p = null; try { p = JSON.parse(store.get('nf_lane_pick')); } catch (e) { /* 기본값 */ } p = p || {}; if (FACTIONS[p.faction]) pick.faction = p.faction; if (FACTIONS[p.enemy]) pick.enemy = p.enemy; if (DIFFICULTY[p.difficulty]) pick.difficulty = p.difficulty; else if (!prof().stats.wins) pick.difficulty = 'easy'; if (MAPS[p.map]) pick.map = p.map; pick.heroes = {}; for (const k in FACTIONS) { const h = HEROES[p.heroes && p.heroes[k]]; pick.heroes[k] = h && h.faction === k ? h.id : FACTIONS[k].heroes[0].id; } })();

  /* 키: 설정 창에서 바꿀 수 있다 */
  const ACTIONS = [['q', ko('스킬 1'), 'KeyQ'], ['w', ko('스킬 2'), 'KeyW'], ['e', ko('스킬 3'), 'KeyE'], ['r', ko('궁극기'), 'KeyR'], ['recall', ko('귀환'), 'KeyB'], ['stop', ko('멈추기'), 'KeyS'], ['u1', ko('병력 1'), 'Digit1'], ['u2', ko('병력 2'), 'Digit2'], ['u3', ko('병력 3'), 'Digit3'], ['u4', ko('결전 병기'), 'Digit4'], ['eco', ko('채굴 강화'), 'Digit5'], ['weapon', ko('무기 강화'), 'Digit6'], ['path', ko('진군로 바꾸기'), 'KeyT'], ['gear', ko('장비 상점'), 'KeyG'], ['call', ko('다음 물결 부르기'), 'KeyN'], ['reroll', ko('카드 다시 뽑기'), 'KeyF'], ['follow', ko('지휘관 보기'), 'Space'], ['pause', ko('일시정지'), 'KeyP']];
  SET.actions(ACTIONS.map(([id, name, code]) => ({ id: 'lane_' + id, name, code })));
  const keyOf = (id) => LANG.word(SET.keyName(SET.key('lane_' + id)));
  // 언어를 바꾸면 자료부터 새로 읽어야 하므로 다시 연다. 싸우던 판은 이어하기로 돌아온다
  SET.extend({ lang: { tab: '화면', name: ko('언어 (Language)'), def: LANG.lang, options: { ko: '한국어', en: 'English' } }, nums: { tab: '화면', name: ko('피해 숫자 표시'), def: true } });
  LANG.dom(document.body); if (LANG.lang === 'en') document.title = 'Nebula Front';
  const touchUi = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  const settingsPanel = SET.panel({ hide: ['fov', 'sens', 'invertY', 'autoFire'], touch: touchUi }); LANG.follow(document.querySelector('.nf-set'));
  const keysHelp = () => (pad.on ? ko('왼쪽 스틱: 이동 · A: 가까운 적 공격, 가까운 자리에 방어탑 · X Y B: 스킬, RT: 궁극기 (오른쪽 스틱으로 조준, 가만두면 자동) · 방향 ↑ ← →: 병력, ↓: 귀환, 오른쪽 스틱 누르기: 결전 병기 · LB: 채굴 강화, RB: 무기 강화, LT: 진군로 · START: 일시정지, BACK: 배속')
    : touchUi ? ko('땅을 누르면 지휘관이 움직이고, 적을 누르면 공격합니다. 화면을 끌거나 작은 지도를 눌러 둘러봅니다. 스킬 버튼은 누르면 자동으로 겨냥하고, 누른 채 끌면 그쪽으로 나갑니다.')
    : ko`땅 클릭: 이동 · 적 클릭: 공격 · 끌기: 둘러보기 · 휠: 확대 · ${['q', 'w', 'e', 'r'].map(keyOf).join(' ')}: 스킬(마우스 방향) · ${keyOf('recall')}: 귀환 · ${keyOf('u1')}~${keyOf('u3')}: 병력, ${keyOf('u4')}: 결전 병기 · ${keyOf('pause')}: 일시정지. 키는 설정에서 바꿀 수 있습니다.`);
  const menu = UI.create({ pick, prof, edit, face: (key, hero, o) => (ok3d ? R.portrait(key, 'hero', Object.assign({ hero }, o)) : ''), wear: (id, i) => { edit((p) => META.wear(p, id, i)); dress(); }, skill: (sk, f) => `${icon(sk.type)}<div>${skillText(sk, { hero: { level: 1 }, mods: {}, f: FACTIONS[f] })}</div>`, keysHelp, start, tell: (...a) => tell(...a), older: () => { const raw = store.get('nf_lane_meta_old'); return raw && sound(raw) ? META.load(raw) : null; }, swap: (q) => { store.set('nf_lane_meta_old', JSON.stringify(prof())); edit((p) => { for (const k in p) delete p[k]; Object.assign(p, q); }); dress(); }, saved: () => (ok3d ? savedRun() : null), resume: () => resumeRun(), savePick: () => store.set('nf_lane_pick', JSON.stringify(pick)), settings: () => settingsPanel.open(() => { if (menu.page === 'help') menu.draw(); }), sound: (n) => { A.init(); A.play(n); }, best: bestText, titleOf: (r) => titleOf(r), records: () => TAPE.list(store.get(LOG)), canWatch: TAPE.ready, watch: (e) => watch(e) });

  function dress() { const p = prof(); if (ok3d) R.dress(Object.fromEntries(Object.keys(HEROES).map((id) => [id, META.SKINS[id][META.skinOf(p, id)]]).filter(([, s]) => s.id))); } // 내 지휘관의 겉모습
  dress();

  function bestText() { // 예전에는 글로 적어 두었다
    const raw = store.get('nf_best'); if (!raw) return ''; let b = null; try { b = JSON.parse(raw); } catch (e) { /* 예전 글 */ }
    return ko('최고 기록 ') + (Array.isArray(b) && DIFFICULTY[b[2]] ? ko`${b[0]} (${b[1]}점, ${DIFFICULTY[b[2]].name})` : raw);
  }

  /* 타이틀 뒤에서 벌어지는 시범 전투 */
  let demo = null, demoT = 0; const demoView = { cam: 1600, zoom: 1, top: 0, bottom: 0, cw: 0, ch: 0, dpr: 1, fx: [], selected: null, cine: true };
  function runDemo(dt) {
    if (!ok3d || (window.NF_TEST && !window.NF_DEMO)) return;
    const of = (o) => { const k = Object.keys(o); return k[Math.floor(Math.random() * k.length)]; };
    if (!demo || demo.over || demo.t > 420) { const a = of(FACTIONS); let b = of(FACTIONS); if (a === b) b = Object.keys(FACTIONS).find((k) => k !== a); demo = S.createGame({ faction: a, enemy: b, map: demo ? { rift: 'orbit', orbit: 'plain' }[demo.map.id] || 'rift' : 'rift', autoplay: true, seed: Math.floor(Math.random() * 1e6) }); demoT = 0; cv.style.opacity = 0; }
    if (demo.t < 100) { for (let i = 0; i < 120; i++) S.step(demo, 1 / 20); demo.fx.length = 0; if (demo.t >= 100) { resize(); demoView.cam = 1600; } return; } // 싸움이 무르익은 때부터 보여 준다
    demoT += dt; while (demoT >= 1 / 30) { demoT -= 1 / 30; R.before(demo); S.step(demo, 1 / 30); for (const f of demo.fx) { f.max = f.t; demoView.fx.push(f); } demo.fx.length = 0; }
    for (const f of demoView.fx) f.t -= dt; demoView.fx = demoView.fx.filter((f) => f.t > 0);
    let x = 0, n = 0; for (const e of demo.ents) if (e.hp > 0 && e.armor !== 'building' && Math.abs(e.x - 1600) < 900) { x += e.x; n++; }
    if (n) demoView.cam += (x / n - demoView.cam) * Math.min(1, dt * 0.25);
    demoView.alpha = demoT * 30; R.draw(demo, demoView, dt); cv.style.opacity = 1;
  }

  /* ---- 전투 시작 ---- */
  let run = { mode: 'free' };
  const RUN = 'nf_lane_run', LOG = 'nf_lane_log';
  const titleOf = (r) => { if (r.dared) return ko('도전장'); if (r.mode === 'stage') { const st = META.stage(r.stage); return `${st.no} ${st.name}`; } return r.mode === 'daily' ? ko('오늘의 작전') : r.mode === 'horde' ? ko('무한 방어') : r.mode === 'league' ? (r.pts >= 0 ? LEAGUE.at(r.pts).name : ko('성운 리그')) : ''; };
  /* 원정 이야기: 한 번 누르면 글이 다 나오고, 한 번 더 누르면 다음으로 간다 */
  const LEAGUE = window.NF_LANE_LEAGUE;
  const STORY = window.NF_LANE_STORY; let tale = null;
  function tell(c, parts, then) { tale = { c, parts: parts.slice(), then, at: 0 }; A.play('banner'); page(); }
  function page() {
    const e = $('story'), s = STORY.STORY[tale.c], part = tale.parts.shift(), [, no, name] = /^(\S+장|[^:]+):? (.+)$/.exec(STORY.chapters[tale.c]), img = e.querySelectorAll('img'); e.style.setProperty('--c', s.tone); s.cast.forEach((id, i) => { img[i].src = ok3d ? R.portrait(HEROES[id].faction, 'hero', { hero: id, size: SHOT }) : ''; });
    e.querySelector('small').textContent = no; e.querySelector('h2').textContent = part === 'open' ? name : ko`${name}, 그 뒤`; e.querySelector('.txt').lastChild.innerHTML = s[part].map((l, i) => `<p style="--i:${i}">${l}</p>`).join('');
    e.hidden = false; e.classList.remove('all'); void e.offsetWidth; tale.at = performance.now() + 700 + (s[part].length - 1) * 1500; $('storyGo').focus({ preventScroll: true });
  }
  function turn() { const e = $('story'); if (!tale) return; A.play('click'); if (performance.now() < tale.at && !e.classList.contains('all')) { e.classList.add('all'); return; } if (tale.parts.length) { page(); return; } const { then } = tale; tale = null; e.hidden = true; if (then) then(); }
  $('story').onclick = turn;
  function tellOnce(id, part, then) { const c = STORY.due(prof(), id, part); if (c < 0) return false; edit((p) => STORY.mark(p, c, part)); tell(c, [part], then); return true; }
  /* 대진 화면: 두 지휘관을 보여 주는 동안 뒤에서 전장을 준비한다. 누르면 바로 시작한다 */
  const SHOW = 4, SHOT = 640; let vsT = 0, opening = false;
  function versus(n) {
    const v = $('versus'), [a, b] = n.sides, horde = n.rules.horde, st = STYLES[b.style], q = v.querySelectorAll('section'), mid = v.querySelector('.mid'), fill = (e, src, small, name, tip) => { e.querySelector('img').src = src; e.querySelector('small').textContent = small; e.querySelector('b').textContent = name; e.querySelector('p').textContent = tip; };
    fill(q[0], R.portrait(a.key, 'hero', { hero: a.f.hero.id, size: SHOT }), a.f.name, a.f.hero.name, a.f.hero.tip);
    if (horde) fill(q[1], R.portrait(b.key, b.f.finisher.id, { team: 1, size: SHOT }), b.f.name, ko('끝없는 물결'), ko`${HORDE.every}초마다 새 물결이 오고, 다섯 번째마다 결전 병기가 이끕니다`);
    else fill(q[1], R.portrait(b.key, 'hero', { team: 1, hero: b.f.hero.id, size: SHOT }), `${b.f.name} · ${DIFFICULTY[n.difficulty].name}`, b.f.hero.name, `${st.name}: ${st.tip}`);
    mid.querySelector('small').textContent = run.title || ko('빠른 전투'); mid.querySelector('h2').textContent = MAPS[n.map.id].name; mid.querySelector('p').textContent = MAPS[n.map.id].desc;
    mid.querySelector('ul').innerHTML = (run.rules || []).map((id) => { const m = MUTATORS.find((q) => q.id === id); return `<li><b>${m.name}</b> ${m.desc}</li>`; }).join('');
    v.hidden = false; v.classList.add('on'); $('vsGo').lastChild.style.transform = ''; $('vsGo').focus({ preventScroll: true });
  }
  function endVersus() { vsT = 0; $('versus').hidden = true; last = performance.now(); if (g && g.t < 0.1 && !SET.get('flash') && !matchMedia('(prefers-reduced-motion: reduce)').matches && TOUR.due(prof(), Object.assign({ guide: !!guide }, run), g.map.id)) startTour(); }
  /* ---- 여는 장면: 처음 가는 전장에서 적 본진부터 내 본진까지 ---- */
  let tour = null;
  function startTour() { const f = g.sides[1].f; tour = { t: 0, said: '', path: TOUR.create({ from: S.BASE_X[1] - (view.cw < view.ch ? 40 : 160), to: Math.max(330, g.sides[0].hero.x), guide: !!guide, horde: !!g.rules.horde, foe: `${f.name} · ${f.hero.name}` }) }; $('tour').hidden = false; document.body.classList.add('tour'); $('tourGo').focus({ preventScroll: true }); runTour(0); }
  function runTour(dt) { if (tour.wake) { if (tour.t + dt >= tour.path.cue) burstWake(); for (const f of view.fx) f.t -= dt; view.fx = view.fx.filter((f) => f.t > 0); } const q = tour.path.at(tour.t += dt), say = q.say ? q.say.join('|') : ''; view.cam = q.x; view.tilt = q.tilt; view.zoom = q.zoom; if (say !== tour.said) { tour.said = say; const e = $('tour'); e.classList.toggle('on', !!say); if (say) { e.querySelector('b').textContent = q.say[0]; e.querySelector('p').textContent = q.say[1]; } } if (q.end) endTour(); }
  const heroName = (id) => HEROES[id].short;
  // 적 지휘관이 각성하는 순간: 싸움을 멈추고 화면이 잠깐 다녀온다. 누르면 건너뛴다
  function startWake(f) { const h = heroName(f.hero), path = TOUR.wake({ from: view.cam, x: Math.min(f.x, S.BASE_X[1] - 60), name: h, blow: AWAKEN[f.hero].name, hold: !!g.rules.horde }); acc = 0; view.aim = null; closeBuild(); tour = { t: 0, said: '', path, wake: f, follow: view.follow, cam: view.cam }; $('tour').hidden = false; document.body.classList.add('tour'); A.play('warn'); runTour(0); }
  function burstWake() { const f = tour.wake; if (!f || tour.shown) return; tour.shown = true; f.max = f.t; view.fx.push(f); NOISE.play('giant'); }
  function endWake() { burstWake(); const q = tour; tour = null; view.tilt = 0; view.zoom = 1; view.cam = q.cam; view.follow = q.follow; $('tour').hidden = true; document.body.classList.remove('tour'); banner(ko`${heroName(q.wake.hero)}의 '${AWAKEN[q.wake.hero].name}'을(를) 조심하세요!`, 3.5); }
  function endTour() { if (!tour) return; if (tour.wake) return endWake(); tour = null; view.tilt = 0; view.zoom = 1; view.follow = true; $('tour').hidden = true; document.body.classList.remove('tour'); if (g) { view.cam = Math.max(330, g.sides[0].hero.x); banner(startText(), 4.5); } }
  const skipTour = (e) => { if (!tour || (e.type === 'keydown' && ['Tab', 'ShiftLeft', 'ShiftRight'].includes(e.code))) return; e.preventDefault(); e.stopPropagation(); endTour(); };
  $('tourGo').onclick = endTour; window.addEventListener('pointerdown', skipTour, true); window.addEventListener('keydown', skipTour, true);
  $('versus').onclick = () => { if (!opening && vsT) { A.play('click'); endVersus(); } };
  function start(ctx, quick) {
    if (!ok3d || opening) return; if (!quick && ctx && ctx.mode === 'stage' && tellOnce(ctx.stage, 'open', () => start(ctx))) return;
    const keys = Object.keys(FACTIONS), seed = Date.now() % 100000; if (ctx && ctx.mode) run = ctx;
    const o = { faction: pick.faction, enemy: pick.enemy === 'random' ? keys[Math.floor(Math.random() * keys.length)] : pick.enemy, difficulty: pick.difficulty, map: pick.map, seed };
    if (run.mode === 'league' && !run.dare) { edit((p) => LEAGUE.begin(p)); const l = prof().league; Object.assign(run, { pts: l.pts, n: l.n }); }
    run.title = titleOf(run);
    if (run.dare) { for (const k in o) delete o[k]; Object.assign(o, JSON.parse(JSON.stringify(run.dare.o))); run.goals = null; run.rules = run.dare.rules; } else if (run.mode === 'stage') { const st = META.stage(run.stage); Object.assign(o, META.stageGame(st, run.aid)); run.goals = st.goals; run.rules = st.rules; } else if (run.mode === 'daily') { const d = META.daily(run.day); Object.assign(o, { enemy: d.enemy, difficulty: d.difficulty, map: d.map, styles: [null, d.style], heroes: [null, d.hero] }, META.ruleGame(d.rules)); run.rules = d.rules; run.goals = null; } else if (run.mode === 'league') { Object.assign(o, META.leagueGame(prof())); run.rules = META.leagueRules(run.pts, run.n); run.goals = null; } else run.goals = run.rules = null;
    if (run.mode === 'horde') o.rules = { horde: true };
    const mine = pick.heroes[o.faction]; if (!run.dare) o.heroes = [META.heroOpen(prof(), mine) ? mine : null, o.heroes ? o.heroes[1] : FACTIONS[o.enemy].heroes[Math.floor(Math.random() * FACTIONS[o.enemy].heroes.length)].id];
    if (!run.dare) o.boost = [run.mode === 'league' ? null : META.boost(prof()), o.boost ? o.boost[1] : null]; run.made = o; endFilm(); const next = S.createGame(o); run.tape = TAPE.begin(o); forgetRun();
    const open = () => { opening = false; g = next; enter(); banner(startText(), 4.5); if (!g.rules.horde && (run.guide || (!prof().stats.games && !store.get('nf_lane_guide')))) guide = GUIDE.create(g); };
    if (quick) return open();
    opening = true; A.init(); versus(next); setTimeout(() => { open(); vsT = SHOW; }, 60); // 대진 화면이 먼저 보인 다음에 무거운 준비를 한다
  }
  // 상대 지휘관이 한마디 한다. 길잡이를 따라 하는 중이거나 다시 보기, 무한 방어에서는 조용하다
  let speaker = null, sayT = 0, mixT = 0; // mixT: 이번 판에 혼성 편제를 갖춘 횟수. 처음 한 번만 크게 알린다
  function speak(f) {
    if (!speaker || guide || film || tour || g.over) return; const line = STORY.remark(speaker, g, f), e = $('say'); if (!line) return; const h = g.sides[1].f.hero;
    if (ok3d) e.querySelector('img').src = R.portrait(g.sides[1].key, 'hero', { team: 1, hero: h.id }); e.querySelector('b').textContent = h.name; e.querySelector('span').textContent = line; e.hidden = true; void e.offsetWidth; e.hidden = false; sayT = 4.5;
  }
  function enter() { // 새 전투와 이어하는 전투가 함께 쓰는 화면 준비
    demo = null; endOutro(); endTour(); paused = false; view.fx = []; view.selected = null; view.follow = true; view.cam = 500; view.zoom = 1; acc = 0; cv.style.opacity = 1;
    $('menu').hidden = true; $('result').hidden = true; $('pause').hidden = true; $('hud').hidden = false;
    $('enemyName').textContent = `${g.sides[1].f.name} · ${DIFFICULTY[g.difficulty].name}`;
    A.init(); buildButtons(); resize(); R.reset(g); drawGoals();
    endGuide(); speaker = g.rules.horde ? null : STORY.talker(g.sides[1].f.hero.id); sayT = mixT = 0; $('say').hidden = true; scouted = !!g.rules.horde; view.aim = null; $('btip').hidden = true;
    hintT = 0; $('hint').hidden = true; drawn = null; decks = gearKey = ''; foeKey = null; $('shop').hidden = true; rookie = !prof().stats.games; $('notice').hidden = false; $('draft').hidden = $('peek').hidden = $('tip').hidden = true; $('myCards').innerHTML = $('foeCards').innerHTML = '';
    $('hud').classList.toggle('horde', !!g.rules.horde); $('foeBase').style.background = g.rules.horde ? '#ffb84a' : '#ff5d6c'; $('call').hidden = true; $('low').classList.remove('on'); chain = chainT = 0; $('combo').hidden = true;
  }
  function startText() {
    if (g.rules.hold) return ko`${run.title} — 물결 ${g.rules.hold}개를 모두 막으면 이깁니다. 적 본진은 부술 수 없습니다`;
    if (g.rules.horde) return ko('본진을 지키세요! 적 본진은 부술 수 없고, 물결은 끝없이 이어집니다');
    return run.title ? `${run.title}${run.aid ? ' · ' + ko('지원 받음') : ''}${run.rules && run.rules.length ? ' — ' + run.rules.map((id) => MUTATORS.find((m) => m.id === id).name).join(', ') : ''}` : ko('적 방어탑 2개를 부수고 본진을 파괴하세요!');
  }

  /* 싸우던 판 이어하기: 5초마다, 그리고 화면을 떠날 때 전투를 적어 둔다 */
  let keptAt = 0;
  function keepRun(now) { if (!g || film || g.over || (g.t < 5 && now !== true)) return; keptAt = performance.now(); store.set(RUN, SAVE.pack(g, { run: Object.assign({}, run, { guide: false }), speed, lang: LANG.lang })); }
  function forgetRun() { keptAt = performance.now(); store.set(RUN, ''); }
  function savedRun() { const raw = store.get(RUN); if (!raw) return null; const r = SAVE.unpack(raw); if (!r || !r.extra.run) { forgetRun(); return null; } r.extra.run.title = titleOf(r.extra.run); if ((r.extra.lang || 'ko') !== LANG.lang) LANG.data(r.g); return r; }
  function resumeRun() {
    const r = ok3d && savedRun(); if (!r) { menu.draw(); return; }
    endFilm(); g = r.g; run = r.extra.run; enter(); speed = r.extra.speed || 1; $('speedBtn').textContent = speed + ko('배속'); view.cam = g.sides[0].hero.x;
    acc = -1.5; banner(ko('곧 이어집니다. 준비하세요!'), 2.5); // 화면을 살펴볼 짧은 틈을 준다
  }
  let scouted = false;
  function scout() { // 30초가 지나면 적의 성향을 알려 준다
    if (scouted || guide || g.t < 30 || hintT > 0 || !$('banner').hidden) return; scouted = true; const st = STYLES[g.sides[1].style];
    $('enemyName').textContent += ' · ' + st.name; $('hint').innerHTML = ko`<b>적 지휘관 ${g.sides[1].f.hero.name}, ${st.name}</b> ${st.tip}`; $('hint').hidden = false; hintT = 9;
  }
  function toMenu(page) {
    keepRun(); endGuide(); endFilm(); g = null; view.fx = []; $('menu').hidden = false; for (const id of ['hud', 'result', 'pause']) $(id).hidden = true; closeBuild(); heat = 0; if (menu.page || page) menu.show(page || menu.page, page === 'stages'); else menu.draw();
  }
  // 결과 화면의 리그 줄: 문양과 점수 막대가 옛 자리에서 새 자리로 움직인다
  function drawLeague(l) {
    const e = $('rleague'); e.hidden = !l; if (!l) return; const { from, to } = l, fill = (q) => (q.top ? 100 : q.into / q.need * 100), moved = to.tier !== from.tier || to.step !== from.step;
    e.style.setProperty('--c', to.color); e.className = l.up ? 'up' : ''; e.innerHTML = `${UI.crest(to)}<div><b>${l.up ? ko`${to.id} 리그로 승격!` : to.name}</b><span class="bar"><i style="width:${moved ? 0 : fill(from)}%"></i></span><small>${l.gain > 0 ? '+' : ''}${ko`${l.gain}점`}${l.streak >= 3 ? ` · ${ko`${l.streak}연승`}` : ''}${!l.gain ? ` · ${ko('오른 리그에서는 내려가지 않습니다')}` : ''}${to.top ? '' : ` · ${to.into}/${to.need}`}</small></div>`;
    requestAnimationFrame(() => requestAnimationFrame(() => { const i = e.querySelector('i'); if (i) i.style.width = fill(to) + '%'; }));
  }
  let goalsSeen = '';
  function drawGoals() { // 원정 목표가 지금 어떤지
    const box = $('goals'); box.hidden = !run.goals; $('hud').classList.toggle('goaled', !!run.goals); if (box.hidden) return; const now = META.summary(g, {});
    const html = run.goals.map((q) => { const v = META.goalState(now, q); return `<li class="${v.state}">${v.state === 'done' ? '★' : '☆'} ${v.text}</li>`; }).join(''); if (html !== goalsSeen) box.innerHTML = goalsSeen = html;
  }

  /* ---- 다시 보기 ---- */
  let film = null;
  const reel = window.NF_LANE_FILM.create($('film'), { sound: (n) => A.play(n), colors: () => SET.colors(), eye: () => { view.follow = true; }, exit: () => toMenu('log'), jumped: () => { endOutro(); view.fx = []; stopT = 0; $('banner').hidden = true; } });
  function endFilm() { film = null; view.all = false; reel.close(); document.body.classList.remove('film'); }
  function watch(e) {
    if (!ok3d || !TAPE.ready(e)) return; endFilm(); const p = TAPE.player(e.tape); g = p.g; run = { mode: 'film', title: titleOf(e) || ko('빠른 전투') };
    film = reel.open(p, e, g.sides.map((s) => s.f.hero.short)); view.all = true; document.body.classList.add('film'); enter(); banner(ko`다시 보기: ${run.title}`, 3); $('film').querySelector('button').focus({ preventScroll: true });
  }
  // 옮기는 중이면 조금씩 나눠 계산한다. 다 되면 그때의 전투로 화면을 새로 꾸민다
  function seekFilm() { if (!film || !film.p.seeking) return false; if (film.p.work(24)) { g = film.p.g; view.fx = []; acc = 0; drawn = null; decks = gearKey = ''; foeKey = null; R.reset(g); drawDecks(); drawGear(); drawFoe(); film.x = front(); lookAt(1); updateHud(); } reel.draw(); return true; }
  const front = () => { let a = S.BASE_X[0], b = S.BASE_X[1]; for (const e of g.ents) if (e.hp > 0 && !e.dead && e.armor !== 'building') { if (e.team === 0) a = Math.max(a, e.x); else if (e.team === 1) b = Math.min(b, e.x); } return (a + b) / 2; }; // 두 편의 맨 앞이 만나는 곳
  // 시점: 우리 지휘관, 적 지휘관, 싸움이 벌어지는 곳
  function lookAt(k) {
    const hits = view.fx.filter((f) => f.type === 'shot' || f.type === 'slash' || f.type === 'die'), to = hits.length ? (hits.reduce((a, f) => a + f.x, 0) / hits.length + front()) / 2 : front(); film.x += (to - film.x) * Math.min(1, k * 0.2 * film.speed);
    if (view.follow) view.cam += ((film.eye === 2 ? film.x : R.at(g.sides[film.eye].hero, view).x) - view.cam) * Math.min(1, k);
  }
  const sideText = (s) => ko`${s.f.hero.short} Lv.${s.hero.level} · 광석 ${Math.floor(s.gold)} · 채굴 ${s.eco} · 무기 ${s.atkUp} · 병력 ${g.ents.filter((e) => e.team === g.sides.indexOf(s) && e.kind === 'unit' && e.hp > 0).length}`;

  /* ---- HUD 버튼 ---- */
  let buttons = [];
  // 스킬과 강화의 선 그림 (24×24)
  const ICONS = {
    hook: 'M3 6h5M8 6c5 0 5 5 5 5v4a4 4 0 0 0 8 0v-2M18 15l3-3 3 3', sentry: 'M12 13v3M12 16l-6 5M12 16l6 5M7 7h8v6H7zM15 9h6M15 11h6', mode: 'M12 3l4 4-4 4-4-4zM5 13l7 5 7-5M5 17l7 5 7-5', stealth: 'M2 12c3-5 7-7 10-7s7 2 10 7c-3 5-7 7-10 7s-7-2-10-7zM4 20L20 4', zone: 'M3 17c3-3 6 2 9 0s6-3 9 0M8 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM15 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', guard: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM8 12h8M13 9l3 3-3 3', storm: 'M12 3l2 5-2 3-2-3zM20 9l-4 4-3-1 2-3zM17 20l-5-2v-3l4 1zM7 20l1-5 3 0-1 4zM4 9l5 0 1 3-3 1z',
    line: 'M3 12h13M12 7l6 5-6 5M4 7h4M4 17h4', area: 'M12 3v5M12 16v5M3 12h5M16 12h5M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', haste: 'M4 6l6 6-6 6M12 6l6 6-6 6', dash: 'M5 19L18 6M10 5h9v9M4 11l3-3M12 19l3-3',
    heal: 'M12 20C4 14 3 10 5 7s6-2 7 1c1-3 5-4 7-1s1 7-7 13zM12 10v5M9.5 12.5h5', shield: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z', summon: 'M12 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM5 13a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM19 13a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM12 13v6',
    mark: 'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM12 2v6M12 16v6M2 12h6M16 12h6', rally: 'M4 10v4l3 1 9 5V4L7 9zM7 15l1 5h3l-1-4M19 9c1 2 1 4 0 6', smoke: 'M7 18a4 4 0 0 1-1-8 5 5 0 0 1 9-3 4 4 0 0 1 4 6 3 3 0 0 1-2 5zM4 21h12', drop: 'M12 3l4 4v7H8V7zM8 14l-3 4M16 14l3 4M12 17v4M9 21h6',
    bloom: 'M12 10a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM12 10c-3-3-2-7 0-7s3 4 0 7M14.4 12c3-3 7-1 6 1s-4 2-6 0M9.6 12c-3-3-7-1-6 1s4 2 6 0M12 15v7', wall: 'M4 21c0-7 1-11 2-15 2 4 3 8 3 15M10 21c0-9 1-14 2-18 2 4 3 9 3 18M16 21c0-7 1-10 2-13 2 3 2 7 2 13M2 21h20', grove: 'M12 21V9M12 13l-5-4M12 11l5-4M5 9a3 3 0 1 1 4-4 4 4 0 0 1 7 0 3 3 0 1 1 3 5M4 21c2-3 4-3 8-3s6 0 8 3',
    pull: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM3 8c4-6 13-6 17-1M21 16c-4 6-13 6-17 1M20 3v4h-4M4 21v-4h4', decoy: 'M9 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM4 20c0-5 2-8 5-8s5 3 5 8zM15 5a3 3 0 0 1 1 5M17 12c2 1 3 4 3 8', rain: 'M8 4l1 3 3 1-3 1-1 3-1-3-3-1 3-1zM17 12l1 3 3 1-3 1-1 3-1-3-3-1 3-1zM20 3l-5 5M12 13l-6 6',
    recall: 'M4 11l8-7 8 7M7 10v9h10v-9M12 13v6', eco: 'M12 3l6 6-6 12L6 9zM6 9h12M12 3v18', weapon: 'M5 19l9-9M14 4l6 6-3 1-4-4zM4 16l4 4', path: 'M4 12h4c3 0 3-6 7-6h4M8 12c3 0 3 6 7 6h4M17 4l3 2-3 2M17 16l3 2-3 2',
  };
  const icon = (k) => `<svg class="art" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[k]}"/></svg>`;
  const face = (type, o) => { const src = R.portrait(o && o.team ? g.sides[1].key : g.sides[0].key, type, o); return src ? `<img class="art" src="${src}" alt="">` : ''; };
  function mkBtn(box, key, name, tip, act, state, art, sk) {
    const b = document.createElement('button');
    b.className = 'act';
    b.innerHTML = `${art}<i>${key}</i><b>${name}</b><span></span><em></em>`;
    b.onpointerdown = (ev) => { ev.preventDefault(); if (sk && ev.pointerType !== 'mouse') { startAim(ev, b, sk, tip, act); return; } act(); };
    b.onclick = (ev) => { if (ev.detail === 0) act(); }; // 키보드·보조 기기
    b.onpointerenter = (ev) => { if (ev.pointerType === 'mouse') { showBtip(b, tip); if (sk) view.aim = aimOf(sk); } };
    b.onpointerleave = (ev) => { if (ev.pointerType === 'mouse') { $('btip').hidden = true; view.aim = null; } };
    box.appendChild(b);
    buttons.push({ b, span: b.querySelector('span'), cover: b.querySelector('em'), hp: b.querySelector('.hp'), bar: b.querySelector('.rb'), key: b.querySelector('i'), state });
  }
  function showBtip(b, tip) {
    const t = $('btip'), text = tip && tip(); if (!text) return; t.innerHTML = text; t.hidden = false;
    const r = b.getBoundingClientRect(), w = t.offsetWidth; t.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'; t.style.bottom = window.innerHeight - r.top + 10 + 'px';
  }
  const aimOf = (sk, x, y) => ({ type: sk.type, range: sk.range || 0, width: sk.width, radius: sk.radius, x, y });
  // 손가락: 누르고 떼면 자동 조준, 끌면 그 방향으로 조준, 제자리로 돌아와 떼면 취소
  function startAim(ev, b, sk, tip, act) {
    const id = ev.pointerId, x0 = ev.clientX, y0 = ev.clientY, h = g.sides[0].hero; let far = false; try { b.setPointerCapture(id); } catch (e) { /* 지원하지 않는 기기 */ }
    const end = () => { b.onpointermove = b.onpointerup = b.onpointercancel = null; view.aim = null; $('btip').hidden = true; };
    view.aim = aimOf(sk); const held = setTimeout(() => { if (view.aim) showBtip(b, tip); }, 260);
    const at = (e) => { const dx = e.clientX - x0, dy = e.clientY - y0, d = Math.hypot(dx, dy), k = Math.min(1, d / 90) * (sk.range || 0) / Math.max(1, d); return { d, x: h.x + dx * k, y: h.y + dy * k }; };
    b.onpointermove = (e) => { if (e.pointerId !== id) return; const p = at(e); if (p.d > 16) far = true; view.aim = p.d > 16 ? aimOf(sk, p.x, p.y) : aimOf(sk); };
    b.onpointerup = (e) => { if (e.pointerId !== id) return; clearTimeout(held); const p = at(e); end(); if (!far || !sk.range) act(); else if (p.d > 16) order({ type: 'skill', i: g.sides[0].f.hero.skills.indexOf(sk), x: p.x, y: p.y }, 'beam'); };
    b.onpointercancel = () => { clearTimeout(held); end(); };
  }
  function skillText(sk, side) { // side 가 없으면 지금 전투의 내 지휘관 기준
    const s = side || g.sides[0], h = s.hero, power = Math.round(((sk.dmg || 0) + (sk.up || 0) * (h.level - 1)) * (1 + (s.mods.skill || 0)));
    const lv = h.level - 1, slow = sk.slow ? ko`, ${Math.round(sk.slow * 100)}% 느려짐` : '';
    const what = { line: ko`일직선 위의 적 모두에게 피해 ${power}${slow}${sk.stun ? ko`, ${sk.stun}초 기절` : ''}${sk.dot ? ko`, ${sk.dotT}초 동안 독 ${Math.round((sk.dot + sk.dotUp * lv) * sk.dotT)}` : ''}`,
      hook: ko`처음 맞은 적을 끌어오고 피해 ${power}, ${sk.stun}초 기절`, sentry: ko`${sk.life}초 동안 싸우는 포탑 설치 (체력 ${240 + h.level * 45})`, mode: ko`${sk.dur}초 동안 체력 +${Math.round((sk.hp || 0) * 100)}%, 공격력 +${Math.round((sk.power || 0) * 100)}%, 더 넓게 휘두름`,
      stealth: ko`${sk.dur}초 동안 보이지 않고 빨라짐. 첫 공격 피해 +${Math.round((sk.ambush || 0) * 100)}%`, zone: ko`${sk.dur}초 동안 남는 구역. 초당 피해 ${power}${slow}`, guard: ko`${sk.dur}초 동안 받는 피해 −${Math.round((sk.cut || 0) * 100)}%, 때린 적에게 ${Math.round((sk.back || 0) * 100)}% 되돌림`, storm: ko`${sk.dur}초 동안 따라다니며 주변에 초당 피해 ${power}`, area: ko`잠시 뒤 원 안의 적에게 피해 ${power}${sk.stun ? ko`, ${sk.stun}초 기절` : ''}`, haste: ko`${sk.dur}초 동안 공격 속도와 이동 속도가 크게 오름`, heal: ko`체력 ${Math.round((sk.frac || 0) * 100)}% 회복`, dash: power ? ko`뛰어들어 주변 적에게 피해 ${power}${sk.reset ? ko('. 처치하면 바로 다시 사용') : ''}` : ko('가리킨 쪽으로 재빨리 이동'), shield: ko`주변 아군에게 보호막 ${Math.round((sk.amount || 0) + h.level * 12)}`, summon: ko`${s.f.units[0].name} ${sk.count}마리를 불러냄`,
      mark: ko`겨눈 적과 그 둘레에 피해 ${power}. 비춰진 적은 ${sk.dur}초 동안 25% 더 아프게 맞고, 아군이 먼저 노림`, rally: ko`${sk.dur}초 동안 자신과 주변 병사가 빨리 움직이고 빨리 공격함`, smoke: ko`${sk.dur}초 동안 연막을 피움. 안에 든 아군은 가까이 오기 전에는 보이지 않고, 적은 ${Math.round((sk.slow || 0) * 100)}% 느려짐`, drop: ko`잠시 뒤 캡슐이 떨어져 원 안의 적에게 피해 ${power}, ${sk.stun}초 기절. ${s.f.units[0].name} ${sk.count}명이 내림`,
      bloom: ko`${sk.dur}초 동안 원 안의 아군이 초마다 체력의 ${((sk.heal || 0) * 100).toFixed(1)}%만큼 나음`, wall: ko`겨눈 쪽을 ${sk.life}초 동안 가로막는 벽 셋 (체력 ${230 + h.level * 48}). 때린 적은 ${Math.round((sk.back || 0) * 100)}% 되돌려 받음`, grove: ko`잠시 뒤 원 안의 적에게 피해 ${power}, ${sk.stun}초 기절. 그 자리에 ${sk.dur}초 동안 아군을 낫게 하는 숲이 남음`,
      pull: ko`${sk.dur}초 동안 원 안의 적을 가운데로 끌어당기고 초당 피해 ${power}`, decoy: ko`허상을 남기고 뒤로 물러남. 허상(체력 ${210 + h.level * 42})은 ${sk.life}초 뒤나 부서질 때 터져 주변 적에게 피해 ${power}`, rain: ko`겨눈 쪽으로 별 ${sk.n}개를 잇달아 떨어뜨림. 하나에 피해 ${power}` }[sk.type];
    return ko`<b>${sk.name}</b>${what}<small>대기 ${S.skillCd(s, sk).toFixed(0)}초${sk.minLv ? ko` · 레벨 ${sk.minLv}부터` : ''}</small>`;
  }
  const mixText = () => ko`혼성 편제: 세 병과가 모두 전선에 있으면 병사 공격 +${Math.round(MIX.dmg * 100)}%`;
  const deedText = (s, id) => { const d = META.deed(s, id); return d.dmg ? ko`이번 전투: 준 피해 ${ko.big(Math.round(d.dmg))} · 처치 ${d.kills}` : ''; };
  const unitText = (u) => ko`<b>${u.name}</b>${u.desc}<small>체력 ${u.hp}${u.sh ? ko` + 보호막 ${u.sh}` : ''} · 공격력 ${u.dmg} · ${u.range > 60 ? ko('사거리 ') + u.range : ko('근접')}${u.vsBuilding ? ko` · 건물에 ${u.vsBuilding}배` : ''}${u.vsHeavy ? ko` · 중장갑에 ${u.vsHeavy}배` : ''}${u.splash ? ko(' · 범위 공격') : ''}</small>` + (u.cap ? ko`<small>전선에 ${u.cap}기까지 세울 수 있습니다</small>` : '') + (u.rank ? rankText(u) + `<small>${mixText()}</small>` : '') + (deedText(g.sides[0], u.id) ? `<small>${deedText(g.sides[0], u.id)}</small>` : '');
  const gainText = (q) => ko`체력 +${Math.round(q.hp * 100)}%, 공격력 +${Math.round(q.dmg * 100)}%`;
  function rankText(u) { // 이 병과의 단계와 다음 단계까지 남은 수
    const s = g.sides[0], lv = S.rankOf(s, u.id), n = lv > 1 ? 0 : S.needOf(s, u, lv + 1) - (s.buys[u.id] || 0);
    return `<small class="rank">${lv > 1 ? ko`에이스: ${u.ace.text}` : lv ? ko`고참. ${n}번 더 사면 에이스: ${u.ace.text}` : ko`${n}번 더 사면 고참: ${gainText(RANKS[0])}`}</small>`;
  }
  function buildButtons() {
    buttons = [];
    const s = g.sides[0];
    ['skills', 'army'].forEach((id) => { $(id).innerHTML = ''; });
    mkBtn($('skills'), '', s.f.hero.short, () => ko`<b>${s.f.hero.name}</b>${s.f.hero.trait}<small>누르면 화면이 지휘관에게 돌아갑니다. 공격력 ${Math.round(s.hero.dmg)} · ${s.hero.range > 100 ? ko('사거리 ') + s.hero.range : ko('근접')}</small>`, () => { view.follow = true; }, () => {
      const h = s.hero, k = h.hp / h.maxHp; return { key: 'Lv.' + h.level, text: h.dead ? ko`부활 ${Math.ceil(h.dead)}초` : Math.ceil(h.hp) + '', cd: h.dead ? 1 : 0, hp: h.dead ? 0 : k };
    }, face('hero', { hero: s.f.hero.id }) + '<u class="hp"></u>');
    buttons[0].b.classList.add('me');
    s.f.hero.skills.forEach((sk, i) => mkBtn($('skills'), tag('qwer'[i]), sk.name, () => skillText(sk), () => skill(i, false), () => {
      const h = s.hero, locked = h.level < (sk.minLv || 1);
      return { text: locked ? ko`Lv.${sk.minLv} 해금` : h.skillCd[i] > 0 ? Math.ceil(h.skillCd[i]) + ko('초') : ko('준비'), off: locked || h.skillCd[i] > 0 || !!h.dead, cd: h.skillCd[i] / S.skillCd(s, sk) };
    }, icon(sk.type), sk));
    mkBtn($('skills'), tag('recall'), ko('귀환'), () => ko`<b>귀환</b>${4 - (s.mods.recall || 0)}초 동안 가만히 있으면 본진으로 돌아가 빠르게 회복합니다. 맞으면 끊깁니다.`, () => order({ type: 'recall' }), () => ({ text: s.hero.recallT > 0 ? s.hero.recallT.toFixed(1) : ko`${4 - (s.mods.recall || 0)}초`, off: !!s.hero.dead }), icon('recall'));
    s.f.units.forEach((u, i) => mkBtn($('army'), tag('u' + (i + 1)), u.name, () => unitText(u), () => order({ type: 'unit', i }, 'build'), () => {
      const cd = s.unitCd[u.id] || 0, lv = S.rankOf(s, u.id), n = s.buys[u.id] || 0, from = lv ? S.needOf(s, u, lv) : 0;
      const full = S.room(g, s, u) <= 0; // 공성 병과는 전선에 몇 기까지만
      return { on: s.mix ? 2 : g.ents.some((e) => e.type === u.id && !e.team && e.hp > 0) ? 1 : 0, rank: lv, step: lv > 1 ? 1 : (n - from) / (S.needOf(s, u, lv + 1) - from), text: full ? ko`최대 ${u.cap}기` : ko`${S.unitCost(s, u)} 광석`, off: full || s.gold < S.unitCost(s, u) || cd > 0, cd: cd / S.unitCd(s, u) };
    }, face(u.id) + '<u class="rb"></u><u class="mx"></u><svg class="rk" viewBox="0 0 16 18" aria-hidden="true"><path d="M2 9l6-5 6 5"/><path d="M2 15l6-5 6 5"/></svg>'));
    const fin = s.f.finisher, finOut = () => g.ents.find((e) => e.team === 0 && e.type === fin.id && e.hp > 0); // 결전 병기: 5분이 되기 전에는 남은 시간이 차오른다
    mkBtn($('army'), tag('u4'), fin.name, () => ko`${unitText(fin)}<small>5분부터, 한 번에 하나만. 나가 있을 때 누르면 그쪽을 봅니다</small>`, () => { const e = finOut(); if (e) { view.follow = false; view.cam = e.x; } else order({ type: 'unit', i: 3 }, 'build'); }, () => {
      const cd = s.unitCd[fin.id] || 0, wait = fin.from - g.t; if (wait > 0) return { text: ko('5분부터'), off: true, cd: wait / fin.from, hp: 0 };
      const e = finOut(); return e ? { text: ko('전투 중'), hp: (e.hp + e.sh) / (e.maxHp + e.maxSh) } : { text: cd > 0 ? Math.ceil(cd) + ko('초') : ko`${S.unitCost(s, fin)} 광석`, off: s.gold < S.unitCost(s, fin) || cd > 0, cd: cd / S.unitCd(s, fin), hp: 0 };
    }, face(fin.id) + '<u class="hp"></u>'); $('army').lastChild.classList.add('fin'); $('army').classList.toggle('seven', !!g.map.lake);
    mkBtn($('army'), tag('eco'), ko('채굴 강화'), () => ko('<b>채굴 강화</b>수입이 영구히 초당 3씩 늘어납니다 (4번까지)'), () => order({ type: 'eco' }, 'build'), () => ({ text: s.eco >= 4 ? ko('최대') : `${S.ecoCost(s)} · ${s.eco}/4`, off: s.eco >= 4 || s.gold < S.ecoCost(s) }), icon('eco'));
    mkBtn($('army'), tag('weapon'), ko('무기 강화'), () => ko('<b>무기 강화</b>모든 병사의 공격력이 12% 오릅니다 (3번까지)'), () => order({ type: 'weapon' }, 'build'), () => ({ text: s.atkUp >= 3 ? ko('최대') : `${S.weaponCost(s)} · ${s.atkUp}/3`, off: s.atkUp >= 3 || s.gold < S.weaponCost(s) }), icon('weapon'));
    s.f.hero.skills.forEach((sk, i) => { $('skills').children[i + 1].dataset.id = 'qwer'[i]; }); for (let i = 0; i < 4; i++) $('army').children[i].dataset.id = 'u' + (i + 1);
    if (g.map.lake) mkBtn($('army'), tag('path'), ko('진군로'), () => ko('<b>진군로</b>병사들이 갈 길을 정합니다. 누를 때마다 북쪽, 나눠서, 남쪽으로 바뀝니다.'), march, () => ({ text: [ko('북쪽 길'), ko('나눠서'), ko('남쪽 길')][s.path + 1] }), icon('path'));
  }

  function give(c) { if (film) return false; c = TAPE.tidy(c); const ok = S.command(g, 0, c); if (ok && run.tape) TAPE.note(run.tape, c); return ok; } // 내린 명령은 다시 보기에 적는다
  function order(c, sound) {
    if (!g || paused || g.over || g.sides[0].offer) return false;
    const ok = give(c);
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

  function skill(i, useMouse, dir) {
    if (!g) return;
    const s = g.sides[0], h = s.hero, sk = s.f.hero.skills[i];
    let x, y;
    if (dir) { x = h.x + dir.x * (sk.range || 0); y = h.y + dir.y * (sk.range || 0); }
    else if (useMouse && mouse.has) ({ x, y } = R.toWorld(view, mouse.x, mouse.y));
    else {
      const t = autoAim(sk);
      if (sk.type === 'dash') { const away = h.hp < h.maxHp * 0.35 || !t; x = away ? h.x - 300 : t.x; y = away ? h.y : t.y; }
      else if (t) { x = t.x; y = t.y; }
    }
    if (order({ type: 'skill', i, x, y }, 'beam')) pad.rumble(i === 3 ? 0.9 : 0.4, i === 3 ? 260 : 90);
  }

  /* ---- 게임패드 ---- */
  const screens = () => [settingsPanel.isOpen() && settingsPanel.box, tale && $('story'), !$('shot').hidden && $('shot'), vsT > 0 && $('versus'), tour && $('tour'), film && $('film'), !g && $('menu'), !$('result').hidden && $('result'), paused && $('pause'), g && g.sides[0].offer && !$('draft').hidden && $('draft'), g && g.sides[0].offer && $('peek').parentNode, g && shopOpen() && $('shop'), !$('build').hidden && $('build')].find(Boolean) || null;
  // 창이 열려 있으면 Tab 이 그 창 안에서만 돈다
  const MODAL = ['story', 'shot', 'versus', 'tour', 'result', 'pause', 'draft', 'shop'];
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Tab') return; const box = screens(); if (!box || !MODAL.includes(box.id)) return; // 설정 창은 스스로 한다
    const l = [...box.querySelectorAll('button,a[href],input,select,summary,[tabindex]')].filter((q) => !q.disabled && q.tabIndex >= 0 && q.getClientRects().length); if (!l.length) return;
    const i = l.indexOf(document.activeElement), n = i + (e.shiftKey ? -1 : 1); if (i < 0 || n < 0 || n >= l.length) { e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0].focus(); }
  }, true);
  const pad = window.NF_LANE_PAD.create(window.NF_PAD.open(window.NF_LANE_PAD.MAP), {
    hero: () => g && g.sides[0].hero, box: screens, order: (c) => order(c, c.type === 'attack' ? 'click' : ''), skill: (i, dir) => skill(i, false, dir),
    extra: (box) => { if (box === $('draft') && !$('rerollBtn').disabled) reroll(); },
    onBack: (box) => () => { if (box === settingsPanel.box) settingsPanel.close(); else if (box === $('story')) turn(); else if (box === $('shot')) closeShot(); else if (box === $('versus')) endVersus(); else if (box === $('tour')) endTour(); else if (box === $('film')) reel.run('exit'); else if (box === $('menu')) menu.back(); else if (box === $('pause')) togglePause(); else if (box === $('build')) closeBuild(); else if (box === $('draft')) peek(true); else if (box === $('shop')) closeShop(); else if (box === $('result')) toMenu(); else peek(false); },
    near: () => { if (!$('gearBtn').hidden && canBuy()) return { act: 'gear' }; const h = g.sides[0].hero, sl = g.slots.filter((q) => q.team === 0).map((q) => ({ q, d: Math.hypot(q.x - h.x, q.y - h.y) })).sort((a, b) => a.d - b.d)[0], t = autoAim({ range: Math.max(h.range + 120, 260) }); return t ? { id: t.id } : sl && sl.d < 240 ? { slot: sl.q.id } : null; },
    act: (id, v) => { if (id === 'build') { openBuild(g.slots[v].id === v ? g.slots[v] : g.slots.find((q) => q.id === v)); const b = $('build').querySelector('button'); if (b) b.focus(); } else if (id === 'speed') $('speedBtn').click(); else act(id); },
    focus: (on) => { document.body.classList.toggle('pad', on); if (g) { buildButtons(); fit(); } if (on && !g) menu.draw(true); },
  });
  // 쪽의 뒤로 단추에서 내려가면 왼쪽 차림표가 아니라 그 쪽의 고른 칸이나 첫 단추로 간다
  pad.menu = (box, st, was, back) => { const into = (st.nav === 'down' || st.nav === 'right') && document.activeElement === $('pback') && ($('pbody').querySelector('.node.on') || $('pbody').querySelector('button:not(:disabled)')); if (into) { into.focus(); into.scrollIntoView({ block: 'nearest' }); } else window.NF_PAD.menu(box, st, was, back); };
  const tag = (id) => (pad.on && pad.label(id)) || (touchUi ? '' : keyOf(id)); // 손으로 누르는 화면에는 키 이름이 필요 없다

  /* ---- 전술 카드 ---- */
  const cardOf = (id) => CARDS.find((c) => c.id === id), art = (c) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${c.icon}"/></svg>`;
  let drawn = null, decks = '', tipT = 0;
  function draft() { // 고를 카드가 생기면 게임을 멈추고 보여 준다
    const o = g.sides[0].offer, key = o && o.cards.join();
    if (key === drawn) return; drawn = key;
    $('draft').hidden = !o; $('peek').hidden = true; $('notice').hidden = !!o; if (!o) return;
    closeBuild(); const box = $('draft'), t = TIERS[o.tier]; box.classList.toggle('first', !prof().stats.games); const hand = box.querySelector('.hand'), n = g.sides[0].rerolls, kin = S.kinOf(g.sides[0]);
    box.style.setProperty('--c', t.color); box.querySelector('h3').innerHTML = ko`<span>${t.name}</span> 전술 카드를 고르세요${guide ? ko('<small>고른 효과는 이 전투가 끝날 때까지 이어집니다. 고르는 동안 시간은 멈춥니다</small>') : ''}`; hand.innerHTML = '';
    o.cards.forEach((id, i) => {
      const c = cardOf(id), b = document.createElement('button'); b.className = 'card';
      b.innerHTML = `${pad.on ? '' : `<kbd>${i + 1}</kbd>`}<div class="face">${art(c)}</div><b>${c.name}</b><p>${c.desc}${c.mods.school ? soon(c.mods.school) : ''}</p>${kinRow(c, kin[c.kind] || 0)}`;
      b.onclick = () => choose(i); hand.appendChild(b);
    });
    $('rerollBtn').textContent = !pad.on && touchUi ? ko`다시 뽑기 (${n}번 남음)` : ko`다시 뽑기 (${pad.on ? pad.label('q') : keyOf('reroll')} · ${n}번 남음)`; $('rerollBtn').disabled = n <= 0;
    const have = Object.keys(kin); box.querySelector('.kins').innerHTML = have.length ? ko('<b>모은 계열</b>') + have.sort((a, b) => kin[b] - kin[a]).map((k) => { const q = stepAt(k, kin[k]); return `<span class="kin${q ? ' on' : ''}" style="--k:${KINDS[k].color}">${art(KINDS[k])}${KINDS[k].name} ${kin[k]}${q ? `<em>${q.desc}</em>` : ''}</span>`; }).join('') : ko('같은 계열을 두 장, 세 장 모으면 효과가 더 붙습니다');
    A.play('unlock');
  }
  // 정예 교육: 지금 고르면 바로 승급하는 병과
  function soon(cut) {
    const s = g.sides[0], now = s.f.units.filter((u) => { const lv = S.rankOf(s, u.id); return lv < 2 && (s.buys[u.id] || 0) >= Math.round(u.rank[lv] * (1 - cut)); }); return now.length ? `<em class="now">${ko`지금 고르면 승급: ${now.map((u) => u.name).join(', ')}`}</em>` : '';
  }
  // 카드 아래의 계열 줄: 이 카드를 고르면 몇 장째이고 무엇이 붙는지
  const stepAt = (k, n) => KINDS[k].steps.filter((q) => n >= q.n).pop();
  function kinRow(c, have) {
    const k = KINDS[c.kind], n = have + 1, now = k.steps.find((q) => q.n === n), next = k.steps.find((q) => q.n > n);
    return `<div class="kin${now ? ' on' : ''}" style="--k:${k.color}"><span>${art(k)}${k.name}<i>${[1, 2, 3].map((i) => `<u class="${i < n ? 'had' : i === n ? 'new' : ''}"></u>`).join('')}</i>${c.faction ? `<small>${FACTIONS[c.faction].name}</small>` : ''}</span><em>${now ? ko`${n}장 완성: ${now.desc}` : next ? ko`${next.n}장이면 ${next.desc}` : ko('계열을 다 모았습니다')}</em></div>`;
  }
  function choose(i) { if (!paused && give({ type: 'card', i })) { A.play('level'); draft(); } }
  function reroll() { if (!paused && give({ type: 'reroll' })) { A.play('click'); draft(); } }
  function peek(on) { if (!g || !g.sides[0].offer) return; $('draft').hidden = on; $('peek').hidden = !on; if (on) $('peek').focus(); }
  $('rerollBtn').onclick = reroll; $('peekBtn').onclick = () => peek(true); $('peek').onclick = () => peek(false);
  function showTip(c, right, low) { const t = $('tip'); t.classList.toggle('low', !!low); t.style.setProperty('--c', c.color || TIERS[c.tier].color); t.style.left = right ? 'auto' : '8px'; t.style.right = right ? '8px' : 'auto'; t.innerHTML = `<b>${c.name}</b>${c.desc}`; t.hidden = false; tipT = 5; }
  function drawDecks() {
    const now = g.sides.map((s) => s.cards.join()).join('|'); if (now === decks) return; decks = now;
    ['myCards', 'foeCards'].forEach((id, k) => {
      $(id).innerHTML = '';
      const kin = S.kinOf(g.sides[k]); for (const q of Object.keys(kin)) { const at = stepAt(q, kin[q]); if (!at) continue; const d = KINDS[q], next = d.steps.find((x) => x.n > kin[q]), b = document.createElement('button'), info = { name: ko`${d.name} ${kin[q]}장`, desc: at.desc + (next ? `<br>${ko`${next.n}장이면 ${next.desc}`}` : ''), color: d.color }; b.className = 'chip kins'; b.style.setProperty('--c', d.color); b.innerHTML = `${art(d)}<i>${kin[q]}</i>`; b.setAttribute('aria-label', (k ? ko('적 계열 ') : ko('내 계열 ')) + `${info.name}: ${at.desc}`); b.onclick = b.onmouseenter = () => showTip(info, k === 1); b.onmouseleave = () => { $('tip').hidden = true; }; $(id).appendChild(b); }
      g.sides[k].cards.forEach((cid) => { const c = cardOf(cid), b = document.createElement('button'); b.className = 'chip'; b.style.setProperty('--c', TIERS[c.tier].color); b.innerHTML = art(c); b.setAttribute('aria-label', (k ? ko('적 카드 ') : ko('내 카드 ')) + c.name); b.onclick = b.onmouseenter = () => showTip(c, k === 1); b.onmouseleave = () => { $('tip').hidden = true; }; $(id).appendChild(b); });
    });
  }

  /* ---- 지휘관 장비 ---- */
  let gearKey = '', rookie = false; // rookie: 첫 전투에서는 장비를 꺼내지 않는다
  const pips = (lv) => `<span class="pips">${[1, 2].map((n) => `<u class="${n <= lv ? 'on' : ''}"></u>`).join('')}</span>`, gearOf = (id) => GEAR.find((q) => q.id === id), kindCol = (q) => GEAR_KINDS[q.kind].color;
  const shopOpen = () => !$('shop').hidden, halted = () => !!g.sides[0].offer || shopOpen(); // 카드나 장비를 고르는 동안 시간은 멈춘다
  const canBuy = () => { const s = g.sides[0]; return S.canShop(s) && GEAR.some((q, i) => { const c = S.gearCost(s, i); return c && s.gold >= c; }); };
  function drawGear() {
    $('gearBtn').hidden = !!guide || rookie && !film; const s = g.sides[0], can = !film && canBuy(), key = g.sides.map((q) => q.gear.map((o) => o.id + o.lv).join()).join('|') + can + pad.on; if (key === gearKey) return; gearKey = key;
    const b = $('gearBtn'); b.classList.toggle('can', can); b.innerHTML = [0, 1, 2].map((i) => { const o = s.gear[i], q = o && gearOf(o.id); return q ? `<span class="slot on" style="--c:${kindCol(q)}">${art(q)}${pips(o.lv)}</span>` : '<span class="slot"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg></span>'; }).join('') + `<span>${can ? ko('장비 사기') : ko('장비')}</span>${tag('gear') && !pad.on ? `<kbd>${tag('gear')}</kbd>` : ''}`;
    $('foeGear').innerHTML = ''; g.sides[1].gear.forEach((o) => { const q = gearOf(o.id), c = document.createElement('button'); c.className = 'chip'; c.style.setProperty('--c', kindCol(q)); c.innerHTML = art(q) + pips(o.lv); c.setAttribute('aria-label', ko`적 장비 ${q.name} ${o.lv}단계`); c.onclick = c.onmouseenter = () => showTip({ name: ko`적 장비 ${q.name} ${o.lv}단계`, desc: q.desc[o.lv - 1], color: kindCol(q) }, true, true); c.onmouseleave = () => { $('tip').hidden = true; }; $('foeGear').appendChild(c); });
  }
  // 적이 키우는 병과: 한 번이라도 산 병과의 얼굴, 계급, 다음 승급까지의 줄. 누르면 무엇이 잘 맞서는지 알려 준다
  let foeKey = null, foeOn = '';
  // 적 병과가 전선에 남아 있는지, 셋이 모여 혼성 편제인지
  function markFoe() {
    const s = g.sides[1], l = $('foeTroops').children; if (!l.length) return; const on = s.f.units.filter((u) => s.buys[u.id]).map((u) => +g.ents.some((e) => e.type === u.id && e.team === 1 && e.hp > 0)), now = on.join('') + s.mix; if (now === foeOn) return; foeOn = now;
    $('foeTroops').classList.toggle('mix', !!s.mix); on.forEach((v, i) => l[i] && l[i].classList.toggle('none', !v));
  }
  const CHEVRON = (n) => `<svg class="rk" viewBox="0 0 16 18" aria-hidden="true">${n > 1 ? '<path d="M2 9l6-5 6 5"/>' : ''}<path d="M2 15l6-5 6 5"/></svg>`;
  function drawFoe() {
    const s = g.sides[1], key = g.rules.horde || guide ? '' : s.f.units.map((u) => [s.buys[u.id] || 0, S.rankOf(s, u.id)]).join(); if (key === foeKey) return markFoe(); foeKey = key; foeOn = ''; const box = $('foeTroops'); box.innerHTML = ''; box.classList.remove('mix'); if (!key) return;
    s.f.units.forEach((u) => {
      const n = s.buys[u.id] || 0, lv = S.rankOf(s, u.id); if (!n) return; const from = lv ? S.needOf(s, u, lv) : 0, c = document.createElement('button'); c.className = 'chip' + (lv ? ' vet' : ''); c.innerHTML = face(u.id, { team: 1 }) + (lv ? CHEVRON(lv) : '') + `<u class="rb" style="transform:scaleX(${lv > 1 ? 1 : (n - from) / (S.needOf(s, u, lv + 1) - from)})"></u>`;
      const name = ko`적 ${u.name}` + (lv ? ' · ' + RANKS[lv - 1].name : ''), mine = g.sides[0].f.units.find((q) => q.id === MATCH[u.id][g.sides[0].key]); c.setAttribute('aria-label', name);
      c.onclick = c.onmouseenter = () => showTip({ name, desc: `${u.desc}${lv > 1 ? '<br>' + ko`에이스: ${u.ace.text}` : ''}<br>${ko`맞상대: ${mine.name}`}${s.mix ? '<br>' + ko('적이 혼성 편제입니다. 한 병과를 먼저 없애면 풀립니다') : ''}${deedText(s, u.id) ? '<br>' + deedText(s, u.id) : ''}`, color: '#ff8a96' }, true, true); c.onmouseleave = () => { $('tip').hidden = true; }; box.appendChild(c);
    });
    markFoe();
  }
  function drawShop() {
    const s = g.sides[0], home = S.canShop(s), liked = s.f.hero.gear || [], box = $('shop').querySelector('.racks'), at = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.gear : null; box.innerHTML = '';
    $('shop').querySelector('.purse').textContent = ko`${Math.floor(s.gold)} 광석`; const say = $('shop').querySelector('.say'); say.classList.toggle('away', !home);
    say.textContent = !home ? ko('장비는 본진에 있거나 쓰러져 있을 때 살 수 있습니다. 미리 골라 두었다가 귀환해서 사세요.') : s.gear.length >= 3 ? ko('세 칸이 다 찼습니다. 같은 장비를 한 번 더 사면 2단계가 됩니다.') : ko('서로 다른 장비를 세 개까지 맞춥니다. 같은 것을 한 번 더 사면 2단계가 됩니다. 고르는 동안 시간은 멈춥니다.');
    for (const k of Object.keys(GEAR_KINDS)) {
      const rack = document.createElement('div'); rack.className = 'rack'; rack.style.setProperty('--c', GEAR_KINDS[k].color); rack.innerHTML = `<h4>${GEAR_KINDS[k].name}</h4>`;
      GEAR.forEach((q, i) => {
        if (q.kind !== k) return; const own = s.gear.find((o) => o.id === q.id), lv = own ? own.lv : 0, cost = S.gearCost(s, i), b = document.createElement('button'), poor = cost > s.gold; b.type = 'button'; b.className = 'gear' + (own ? ' own' : '') + (!cost && !own ? ' no' : ''); b.dataset.gear = q.id; b.disabled = !home || !cost || poor;
        b.innerHTML = `<span class="face">${art(q)}</span><b>${q.name}${pips(lv)}${!lv && liked.includes(q.id) && s.gear.length < 3 ? `<i>${ko('추천')}</i>` : ''}</b><small>${q.desc[Math.min(1, lv)]}</small><em>${lv >= 2 ? ko('완성') : !cost ? ko('빈 칸 없음') : lv ? ko`2단계 ${cost} 광석` : ko`${cost} 광석`}</em>${touchUi || pad.on ? '' : `<kbd>${i + 1}</kbd>`}`;
        b.onclick = () => buyGear(i); rack.appendChild(b);
      }); box.appendChild(rack);
    }
    $('shopHome').hidden = home || s.hero.recallT > 0; const next = (at && box.querySelector(`[data-gear="${at}"]:not(:disabled)`)) || box.querySelector('.gear:not(:disabled) i') || box.querySelector('.gear:not(:disabled)'); (next ? next.closest('button') : $('shopHome').hidden ? $('shopClose') : $('shopHome')).focus({ preventScroll: true });
  }
  function buyGear(i) { if (give({ type: 'gear', i })) { A.play('level'); drawGear(); drawShop(); if (!canBuy()) closeShop(); } else A.play('deny'); }
  function openShop() { if (!g || film || paused || g.over || tour || g.sides[0].offer || $('gearBtn').hidden) return; closeBuild(); $('btip').hidden = true; $('shop').hidden = false; $('notice').hidden = true; A.play('click'); drawShop(); }
  function closeShop() { if (!shopOpen()) return; $('shop').hidden = true; $('notice').hidden = false; if (document.activeElement) document.activeElement.blur(); }
  $('gearBtn').onclick = openShop; $('shopClose').onclick = () => { A.play('click'); closeShop(); }; $('shopHome').onclick = () => { closeShop(); order({ type: 'recall' }); };

  /* ---- 건설 창 ---- */
  function openBuild(slot) {
    view.selected = slot;
    const box = $('build'), s = g.sides[0];
    box.innerHTML = ''; box.hidden = false;
    const add = (label, cost, fn) => {
      const b = document.createElement('button');
      b.innerHTML = label + (cost ? ko` <em>${cost} 광석</em>` : '');
      b.disabled = cost > s.gold;
      b.dataset.cost = cost;
      b.onclick = () => { fn(); closeBuild(); };
      box.appendChild(b);
    };
    if (!slot.ent) s.f.towers.forEach((t, i) => add(`${face(t.id, { tower: true })}<span><b>${t.name}</b><small>${t.desc}</small></span>`, S.towerCost(s, t), () => order({ type: 'build', slot: slot.id, i }, 'build')));
    else if (slot.ent.lv < 3) add(ko`${face(slot.ent.type, { tower: true })}<span><b>강화 Lv.${slot.ent.lv + 1}</b><small>공격력·체력 증가, 완전 수리</small></span>`, S.upgradeCost(slot.ent), () => order({ type: 'upgradeTower', slot: slot.id }, 'build'));
    else box.innerHTML = ko('<p>최대 강화 상태입니다</p>');
    add(ko('닫기'), 0, () => {});
  }
  function closeBuild() { $('build').hidden = true; view.selected = null; }

  /* ---- 화면 ---- */
  function resize() {
    if (!ok3d) return;
    view.dpr = high ? Math.min(2, window.devicePixelRatio || 1) : 1;
    if (!g) { demoView.cw = window.innerWidth; demoView.ch = window.innerHeight; demoView.dpr = high && !touchUi ? view.dpr : 1; R.resize(demoView); return; }
    view.cw = window.innerWidth; view.ch = window.innerHeight;
    view.top = $('top').offsetHeight || 40; view.bottom = $('bottom').offsetHeight || 130;
    document.documentElement.style.setProperty('--top', view.top + 'px'); document.documentElement.style.setProperty('--bottom', view.bottom + 'px');
    const w = mm.clientWidth, k = Math.max(0.7, Math.min(1.2, w / 200)); if (w) { mm.width = Math.round(w * 2 / k); mm.height = Math.round(mm.clientHeight * 2 / k); } // 작은 지도의 점은 어느 화면에서나 비슷한 크기로
    fit(); R.resize(view);
  }
  function fit() { // 버튼보다 긴 이름은 글자를 줄여 맞춘다
    for (const { b } of buttons) { const t = b.querySelector('b'); t.style.fontSize = ''; const room = b.clientWidth - 5, w = t.offsetWidth; if (room > 0 && w > room) t.style.fontSize = Math.max(8, parseFloat(getComputedStyle(t).fontSize) * room / w).toFixed(1) + 'px'; }
  }
  const clampCam = () => { view.cam = Math.max(330, Math.min(S.W - 330, view.cam)); };

  // 화면 좌표에서 가장 가까운 대상을 고른다 (3D 모델은 지면보다 위에 보이므로)
  function tap(px, py) {
    if (!g || paused || g.over || film) return;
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
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (tale) { if (e.code === 'Escape') turn(); return; }
    if (!$('shot').hidden) { if (e.code === 'Escape') closeShot(); return; }
    if (!g) { if (e.code === 'Escape') menu.back(); return; }
    if (opening) return; if (vsT > 0) { if (/^(Space|Enter|Escape)$/.test(e.code)) { e.preventDefault(); endVersus(); } return; }
    if (film) { reel.key(e); return; }
    if (!$('result').hidden) return;
    const c = e.code, id = (SET.action(c) || '').replace('lane_', '');
    if (g.sides[0].offer && !paused) {
      if (/^(Digit|Numpad)[123]$/.test(c)) return choose(Number(c.slice(-1)) - 1);
      if (id === 'reroll') return reroll();
    }
    if (paused) { if (c === 'Escape' || id === 'pause') togglePause(); return; }
    if (shopOpen()) { if (/^(Digit|Numpad)[1-9]$/.test(c)) buyGear(Number(c.slice(-1)) - 1); else if (c === 'Escape' || id === 'gear') closeShop(); return; }
    const q = id.length === 1 ? 'qwer'.indexOf(id) : -1;
    if (id === 'follow') e.preventDefault();
    if (q >= 0) skill(q, true); else act(c === 'Escape' ? 'pause' : id);
  });
  function act(id) { // 키보드와 게임패드가 함께 쓰는 동작
    if (id === 'recall') order({ type: 'recall' }); else if (id === 'gear') openShop();
    else if (id === 'path' && pad.on && S.callable(g)) act('call'); // 게임패드는 남는 단추가 없어 LT 를 함께 쓴다
    else if (id === 'path' && g.map.lake) march();
    else if (id === 'stop') { const h = g.sides[0].hero; order({ type: 'move', x: h.x, y: h.y }); }
    else if (/^u[1234]$/.test(id)) order({ type: 'unit', i: Number(id[1]) - 1 }, 'build');
    else if (id === 'eco' || id === 'weapon') order({ type: id }, 'build');
    else if (id === 'follow') view.follow = true;
    else if (id === 'call') order({ type: 'call' }, 'banner');
    else if (id === 'pause') togglePause();
  }

  function togglePause() {
    if (film) { film.hold = true; reel.draw(); return; }
    if (!g || g.over) return;
    paused = !paused; $('pause').hidden = !paused; $('btip').hidden = true; closeBuild(); if (!paused) return;
    keepRun();
    $('cash').hidden = !(run.mode === 'horde' && g.waveN); $('retry').hidden = run.mode === 'league' && !run.dare;
    $('pauseGoals').innerHTML = `<span>${ko`상대 ${$('enemyName').textContent}`}</span>` + (run.title ? '<br>' : '') + (run.title ? `<b>${run.title}</b>` + (g.rules.hold ? ko`<br>물결 ${g.rules.hold}개 막기` : '') + (run.goals ? run.goals.map((q) => `<br>☆ ${META.goalText(q)}`).join('') : '') : '') + (run.mode === 'league' && !run.dare ? `<br><small>${ko('메뉴로 나가도 나중에 이어서 할 수 있습니다. 이 판을 두고 다른 전투를 시작하면 진 것으로 칩니다.')}</small>` : ''); $('resume').focus();
  }
  function banner(text, t) { const b = $('banner'); b.textContent = text; b.hidden = false; b.dataset.t = t; }

  /* 첫 판 안내: 상황이 되면 하나씩, 한 번만 보여 준다 */
  const HINTS = [
    ['move', () => g.t > 1, () => (pad.on ? ko('왼쪽 스틱으로 지휘관을 움직이고, A 로 가까운 적을 공격하세요') : touchUi ? ko('땅을 눌러 지휘관을 움직이고, 적을 눌러 공격하세요') : ko('땅을 클릭해 지휘관을 움직이고, 적을 클릭해 공격하세요'))],
    ['army', (s) => g.t > 8 && s.gold >= s.f.units[0].cost, () => ko('아래 병력 버튼으로 병사를 뽑아 전선을 밀어 올리세요')],
    ['build', (s) => g.t > 16 && s.gold >= s.f.towers[0].cost, () => (pad.on ? ko('전장의 + 자리 가까이에서 A 를 누르면 방어탑을 지을 수 있습니다') : ko('전장의 + 자리를 눌러 방어탑을 지을 수 있습니다'))],
    ['lasthit', () => g.t > 28, () => ko('지휘관이 마지막 일격을 넣으면 광석을 4배로 받습니다')],
    ['skill', () => g.t > 45, () => (pad.on ? ko('오른쪽 스틱으로 겨누고 X Y B 로 스킬을 씁니다. 스틱을 가만두면 자동으로 겨냥합니다') : touchUi ? ko('스킬 버튼을 누르면 자동으로 겨냥합니다. 누른 채 끌면 원하는 쪽으로 쏩니다') : ko`${['q', 'w', 'e', 'r'].map(keyOf).join(' ')} 스킬은 마우스가 가리키는 곳으로 나갑니다`)],
    ['rank', (s) => s.f.units.some((u) => (s.buys[u.id] || 0) >= 2), () => ko('같은 병사를 거듭 사면 그 병과 모두가 승급합니다. 단추 위의 금빛 줄이 다 차면 고참, 한 번 더 차면 에이스입니다')],
    ['foe', () => g.t > 60 && !guide && !g.rules.horde && g.sides[1].f.units.some((u) => S.rankOf(g.sides[1], u.id)), () => ko('오른쪽 아래 얼굴은 적이 키우는 병과입니다. 누르면 가장 잘 맞서는 내 병과를 알려 줍니다')],
    ['mix', (s) => g.t > 90 && !guide && !mixT && s.f.units.some((u) => !g.ents.some((e) => e.type === u.id && !e.team && e.hp > 0)), () => ko`세 병과를 모두 전선에 세워 보세요. 함께 있는 동안 병사 공격이 ${Math.round(MIX.dmg * 100)}% 오릅니다`],
    ['siege', () => g.t > 70 && !g.rules.horde, () => ko('적 방어탑은 병사를 앞세워 공격하세요. 혼자 때리면 탑이 나를 노립니다')],
    ['cannon', () => g.map.cannon && g.t > 14, () => ko('발전기 곁에 병력을 두면 차지합니다. 위의 시계가 다 되면 더 많이 쥔 쪽을 위해 궤도포가 적의 맨 앞 탑을 칩니다')],
    ['wells', () => g.wells.length && !g.map.cannon && g.t > 20, () => g.map.fire ? ko('화로 곁에 병력을 두면 불을 차지합니다. 차지한 화로 곁의 아군은 회복하고 눈보라를 타지 않습니다') : ko('노란 광맥 거점 곁에 병력을 두면 차지할 수 있고, 수입이 늘어납니다')],
    ['path', () => g.map.lake && g.t > 60, () => (touchUi ? ko('진군로 버튼으로 병사를 북쪽이나 남쪽 길로 몰아 보낼 수 있습니다') : ko`${keyOf('path')} 키(진군로)로 병사를 북쪽이나 남쪽 길로 몰아 보낼 수 있습니다`)],
    ['finisher', (s) => S.finisherReady(g, s), () => { const f = g.sides[0].f.finisher; return ko`결전 병기 ${f.name}: 이제 광석 ${f.cost}(으)로 부를 수 있습니다. 한 번에 하나만 거느립니다`; }],
    ['gear', () => g.t > 30 && !$('gearBtn').hidden && canBuy(), () => (pad.on ? ko('본진입니다. A 를 눌러 지휘관 장비를 살 수 있습니다') : touchUi ? ko('본진입니다. 왼쪽 아래의 장비 버튼을 눌러 지휘관을 강하게 만드세요') : ko`본진입니다. ${keyOf('gear')} 키나 왼쪽 아래의 장비 버튼으로 지휘관을 강하게 만드세요`)],
    ['home', (s) => !$('gearBtn').hidden && s.gold >= 300 && !s.gear.length && s.hero.hp < s.hero.maxHp * 0.5 && !s.hero.dead, () => ko('지휘관이 지쳤습니다. 귀환하면 빠르게 회복하고 장비도 살 수 있습니다')],
    ['boss', () => g.t > 150, () => { const q = GUARDIANS[g.map.guardian]; return ko`전선 위쪽의 ${q.name}: ${q.tip}. 잡으면 거상과 ${q.power}을(를) 얻습니다`; }],
  ];
  /* 첫 전투 길잡이: 할 일을 하나씩 보여 주고, 눌러야 할 버튼과 가야 할 곳을 빛나게 한다 */
  let guide = null, guideKey = '';
  const guideMode = () => (pad.on ? 'pad' : touchUi ? 'touch' : 'mouse');
  function endGuide(how) { // 'done' 다 해 봄, 'skip' 그만 보기나 전투 종료. 없으면 치우기만 하고 다음 전투에서 다시 보여 준다
    if (guide && how) { run.guide = false; store.set('nf_lane_guide', '1'); for (const id of ['move', 'army', 'build', 'lasthit', 'skill', 'siege']) hinted.add(id); store.set('nf_lane_hints', [...hinted].join(',')); }
    guide = null; guideKey = ''; view.mark = null; $('guide').hidden = true; for (const b of document.querySelectorAll('.act.lit')) b.classList.remove('lit');
    if (how === 'done') { const n = edit((p) => META.guided(p)); banner(ko`길잡이를 마쳤습니다${n ? ko` (성운석 +${n})` : ''}. 이제 적 본진을 부수세요!`, 4); A.play('unlock'); }
  }
  function drawGuide(dt) {
    if (!guide) return;
    if (guide.update(dt)) A.play('click'); if (guide.done) return endGuide('done');
    const q = guide.step, key = [q.id, q.far, q.need, guideMode()].join(), box = $('guide'); view.mark = q.spot;
    for (const b of buttons) b.b.classList.toggle('lit', b.b.dataset.id === q.button);
    if (key === guideKey) return; guideKey = key; box.hidden = false;
    box.querySelector('p').textContent = q.need ? ko`광석이 ${q.need} 더 모이면 ${q.id === 'build' ? ko('방어탑을 지을') : ko('병사를 뽑을')} 수 있습니다. 적 병사를 쓰러뜨려 모으세요` : GUIDE.text(q.far ? 'far' : q.id, guideMode(), tag);
    box.querySelector('ol').innerHTML = GUIDE.STEPS.map((s, i) => `<li class="${i < guide.at ? 'did' : i === guide.at ? 'now' : ''}"></li>`).join(''); box.querySelector('b').textContent = `${guide.at + 1} / ${GUIDE.STEPS.length}`;
  }
  $('guideOff').onclick = () => { endGuide('skip'); A.play('click'); };
  let hintT = 0, hinted = new Set((store.get('nf_lane_hints') || '').split(',').filter(Boolean));
  function hints(dt) {
    const box = $('hint'), busy = !$('banner').hidden; if (guide) return; // 알림이 떠 있는 동안은 비켜 있다가, 남은 시간만큼 다시 보인다
    if (hintT > 0) { if (!busy) hintT -= dt; box.hidden = busy || hintT <= 0; return; }
    if (busy) return;
    const next = HINTS.find((h) => !hinted.has(h[0]) && h[1](g.sides[0]));
    if (!next) return;
    hinted.add(next[0]); store.set('nf_lane_hints', [...hinted].join(','));
    box.textContent = next[2](); box.hidden = false; hintT = 6;
  }

  let heat = 0;
  function mood() { // 화면 근처의 싸움, 수호자, 붕괴에 따라 음악의 세기를 정한다
    const boss = g.sides[1].hero, near = (t) => g.ents.filter((e) => e.team === t && e.hp > 0 && !e.dead && e.armor !== 'building' && Math.abs(e.x - view.cam) < 620).length, a = near(0), b = near(1), want = g.t > S.COLLAPSE_T || (boss.wake && !boss.dead) || g.ents.some((e) => e.kind === 'core' && e.hp < e.maxHp * 0.4) ? 1 : a && b ? Math.min(0.9, 0.3 + (a + b) * 0.035) : 0.12;
    heat += (want - heat) * 0.08;
  }
  let wakeFace = '';
  // 각성한 적 지휘관의 체력
  function drawWake() {
    const h = g.sides[1].hero, e = $('wake'), on = !!h.wake && !h.dead; if (e.hidden === on) e.hidden = !on; if (!on) return;
    if (wakeFace !== h.hid) { wakeFace = h.hid; e.querySelector('img').src = R.portrait(g.sides[1].key, 'hero', { team: 1, hero: h.hid }); e.querySelector('b').textContent = ko`각성한 ${heroName(h.hid)}`; }
    e.querySelector('i').style.transform = `scaleX(${Math.max(0, h.hp / h.maxHp)})`;
  }
  function updateHud() {
    drawGoals(); drawWake(); mood(); reel.draw();
    const s = g.sides[0], e = g.sides[1], h = s.hero;
    $('gold').textContent = Math.floor(s.gold);
    if ($('top').offsetHeight !== view.top || $('bottom').offsetHeight !== view.bottom) resize(); // 글자가 늘어 줄이 바뀌면 자리도 다시 잡는다
    // 건설 창을 열어 둔 동안 광석이 모이면 바로 누를 수 있게
    if (!$('build').hidden) for (const b of $('build').querySelectorAll('button')) b.disabled = Number(b.dataset.cost) > s.gold;
    $('income').textContent = '+' + S.incomeRate(g, s).toFixed(0) + ko('/초');
    const t = Math.floor(g.t);
    $('clock').textContent = String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0') + (g.t > S.COLLAPSE_T ? ko(' 붕괴') : g.t > 480 ? ko(' 총력전') : '');
    if (g.rules.horde) $('clock').textContent = g.waveN ? ko`물결 ${g.waveN}${g.rules.hold ? '/' + g.rules.hold : ''}` : ko('준비');
    for (const [id, team] of [['myBase', 0], ['foeBase', 1]]) {
      if (team && g.rules.horde) { $(id).style.width = (S.lastWave(g) ? 1 : Math.max(0, Math.min(1, 1 - g.waveT / HORDE.every))) * 100 + '%'; continue; } // 무한 방어: 다음 물결까지 차오른다
      const core = g.ents.find((x) => x.kind === 'core' && x.team === team);
      $(id).style.width = (core ? Math.max(0, core.hp / core.maxHp * 100) : 0) + '%';
    }
    { const c = g.map.cannon, e = $('gun'); if (e.hidden === !!c) e.hidden = !c; if (c) { // 궤도포: 발전기 셋의 주인과 남은 시간. 테두리는 지금 쏘면 누구 차례인지
      const shot = g.pending.find((q) => q.cannon), lead = shot ? shot.team : S.powered(g); e.className = 'to' + lead + (shot || g.cannonT <= c.warn ? ' soon' : ''); g.wells.forEach((w, i) => { e.children[i].className = w.owner < 0 ? '' : w.owner ? 'e' : 'a'; }); const s = shot ? ko('궤도포 조준 중') : g.cannonT > 0 ? ko`궤도포 ${Math.ceil(g.cannonT)}초` : ko('궤도포 장전됨'); if (e.lastChild.textContent !== s) e.lastChild.textContent = s; } }
    const can = S.callable(g), call = $('call'); if (call.hidden === can) call.hidden = !can; if (can) call.innerHTML = ko`${pad.on ? `<i>${pad.label('path')}</i>` : touchUi ? '' : `<i>${keyOf('call')}</i>`}다음 물결 부르기 ◆+${S.callGold(g.waveT)}`;
    $('score').textContent = (g.rules.horde ? ko`${S.lastWave(g) ? ko('마지막 물결: 남은 적을 모두 쓰러뜨리세요') : ko`다음: ${S.hordePlan(g, g.waveN + 1).name} ${Math.ceil(g.waveT)}초`} · 처치 ${s.stats.kills} · 막타 ${s.stats.lastHits}` : ko`처치 ${s.stats.kills} · 막타 ${s.stats.lastHits} · 탑 ${s.stats.towers}:${e.stats.towers}`) + (g.wells.length && !g.map.cannon ? ko` · 거점 ${g.wells.filter((w) => w.owner === 0).length}:${g.wells.filter((w) => w.owner === 1).length}` : '') + (!g.map.storm ? '' : g.stormT > 0 ? ko` · 눈보라 ${Math.ceil(g.stormT)}초` : g.stormWait < 20 ? ko` · 눈보라까지 ${Math.ceil(g.stormWait)}초` : '');
    if (film) { $('heroInfo').textContent = sideText(s); $('score').textContent = sideText(e); return; }
    $('heroInfo').textContent = s.buffT > 0 ? ko`${GUARDIANS[s.buff].power} ${Math.ceil(s.buffT)}초` : '';
    for (const btn of buttons) {
      const st = btn.state();
      btn.span.textContent = st.text;
      btn.b.classList.toggle('off', !!st.off);
      if (st.key) btn.key.textContent = st.key;
      if (btn.hp) { btn.hp.style.transform = `scaleX(${st.hp})`; btn.hp.style.background = st.hp < 0.3 ? '#ff5d6c' : st.hp < 0.6 ? '#ffd24a' : '#3ddc84'; }
      if (btn.bar) { btn.bar.style.transform = `scaleX(${st.step})`; if (btn.on !== st.on) { btn.on = st.on; btn.b.classList.toggle('out', st.on > 0); btn.b.classList.toggle('mix', st.on > 1); } if (btn.rank !== st.rank) { btn.rank = st.rank; btn.b.classList.toggle('vet', st.rank > 0); btn.b.classList.toggle('ace', st.rank > 1); } }
      btn.cover.style.height = Math.max(0, Math.min(1, st.cd || 0)) * 100 + '%';
    }
  }

  /* 본진이 무너지는 마지막 장면: 화면이 그리로 가고, 터진 뒤에 결과를 보여 준다. 누르면 건너뛴다 */
  let outro = null;
  function runOutro(dt) {
    if (!outro) { const loser = 1 - g.over.winner; outro = { t: 0, n: 1, loser, x: S.BASE_X[loser], boom: false, from: performance.now() }; closeBuild(); view.aim = null; view.outro = true; document.body.classList.add('outro'); $('draft').hidden = $('peek').hidden = $('shop').hidden = true; R.finale(g, loser); for (const f of g.fx) if (f.type === 'die') { f.max = f.t; view.fx.push(f); } g.fx.length = 0; }
    const o = outro; o.t += dt; view.cam += (o.x - view.cam) * Math.min(1, dt * 3.2); view.zoom += (0.8 - view.zoom) * Math.min(1, dt * 1.6);
    if (o.n < 9 && o.t > o.n * 0.24) { o.n++; A.play('blast'); }
    if (!o.boom && o.t > R.FINALE) { // 진 쪽의 남은 병력도 함께 무너진다
      o.boom = true; A.play('blast'); A.play('banner'); const lost = g.ents.filter((e) => e.team === o.loser && e.armor !== 'building' && e.hp > 0 && !e.dead);
      lost.slice(0, 16).forEach((e) => view.fx.push({ type: 'die', x: e.x, y: e.y, t: 0.5, max: 0.5, team: e.team, r: e.r, id: e.id, kind: e.kind })); g.ents = g.ents.filter((e) => !lost.includes(e));
    }
    view.fx = view.fx.filter((f) => (f.t -= dt) > 0 || !f.seen);
    return o.t > R.FINALE + 1.7 || performance.now() - o.from > 6000; // 아주 느린 기기에서도 결과를 오래 기다리지 않게
  }
  const skipOutro = (e) => { if (outro && outro.t > 0.9 && $('result').hidden) { outro.t = 99; if (e.type === 'keydown') e.preventDefault(); } };
  window.addEventListener('pointerdown', skipOutro); window.addEventListener('keydown', skipOutro);
  function endOutro() { outro = null; view.outro = false; document.body.classList.remove('outro'); }
  function mastered(m, p) { // 이 판을 이끈 지휘관의 숙련도
    if (!m) return ''; const q = META.mastery(p, m.id); return ko`<div><span>${HEROES[m.id].short} 숙련 ${q.level}${m.to > m.from ? ko(' · 올랐습니다!') : ''}</span><span>+${m.gain}</span></div>` + `<span class="bar"><i style="width:${q.next ? q.now / q.next * 100 : 100}%"></i></span>` + (m.skin ? ko`<div class="gold"><span>새 겉모습 「${m.skin}」</span><span>지휘관실에서 입기</span></div>` : '');
  }
  /* 결과 그림: 만들어서 먼저 보여 주고, 저장하거나 보낼 곳은 누른 사람이 고른다 */
  let shot = null, shotFrom = null;
  const DARE = window.NF_LANE_DARE; let dareCode = '';
  async function openShot(f, r, code) {
    dareCode = code || ''; $('dareCopy').hidden = !dareCode; $('dareText').hidden = true; $('dareText').value = dareCode;
    shotFrom = document.activeElement; const cv = document.createElement('canvas'), face = new Image(); face.src = R.portrait(r.faction, 'hero', { hero: r.hero, skin: META.skinOf(prof(), r.hero), size: 640 }); try { await face.decode(); } catch (e) { /* 초상화가 없어도 나머지는 그린다 */ }
    window.NF_LANE_CARD.paint(cv, f, face.naturalWidth ? face : null, getComputedStyle(document.body).fontFamily); const blob = await new Promise((ok) => cv.toBlob(ok, 'image/png')); if (!blob || $('result').hidden) return;
    if (shot) URL.revokeObjectURL(shot.url); shot = { url: URL.createObjectURL(blob), name: f.file, file: typeof File === 'function' ? new File([blob], f.file, { type: 'image/png' }) : null };
    $('shotImg').src = shot.url; $('shotImg').alt = `${f.where}, ${f.verdict}, ${f.grade}, ${f.score}`; $('shotSave').href = shot.url; $('shotSave').download = shot.name; let can = false; try { can = !!(shot.file && navigator.canShare && navigator.canShare({ files: [shot.file] })); } catch (e) { /* 보내기를 막아 둔 곳 */ }
    $('shotSend').hidden = !can; $('shotNote').textContent = (touchUi ? ko('저장이 되지 않으면 그림을 길게 눌러 저장하세요') : ko('저장이 되지 않으면 그림을 오른쪽 클릭해 저장하세요')) + '. ' + ko('도전장을 받은 친구는 같은 조건으로 싸워 내 점수에 도전합니다.'); $('shot').hidden = false; $(can ? 'shotSend' : 'shotSave').focus({ preventScroll: true });
  }
  function closeShot() { $('shot').hidden = true; if (shotFrom && shotFrom.isConnected) shotFrom.focus({ preventScroll: true }); }
  $('dareCopy').onclick = async () => {
    const t = $('dareText'), msg = `${ko('성운 전선 도전장! 빠른 전투의 도전장 받기에 붙여 넣으세요')}\n${dareCode}`; let ok = false; A.play('click');
    try { await navigator.clipboard.writeText(msg); ok = true; } catch (e) { t.hidden = false; t.focus(); t.select(); try { ok = document.execCommand('copy'); } catch (e2) { /* 막아 둔 곳 */ } }
    if (ok) t.hidden = true; $('shotNote').textContent = ok ? ko('도전장을 복사했습니다. 친구에게 붙여 넣어 보내세요') : ko('복사하지 못했습니다. 위의 글을 직접 골라 복사하세요');
  };
  $('shotClose').onclick = closeShot; $('shotSend').onclick = () => { navigator.share({ files: [shot.file], title: shot.name.replace(/\.png$/, '') }).catch(() => {}); };
  function finish() {
    endOutro(); endGuide('skip'); forgetRun();
    const r = Object.assign(META.summary(g, run), { today: UI.today(), shop: !$('gearBtn').hidden }), pay = edit((p) => META.settle(p, r)), p = prof(), st = run.mode === 'stage' ? META.stage(run.stage) : null, rank = META.rank(p.xp), time = ko`${Math.floor(r.time / 60)}분 ${r.time % 60}초`;
    $('result').hidden = false; $('banner').hidden = $('hint').hidden = $('tip').hidden = $('btip').hidden = $('say').hidden = true; closeBuild(); $('draft').hidden = $('peek').hidden = $('shop').hidden = true;
    $('grade').textContent = r.grade; $('grade').style.color = r.win ? '' : '#9aa3cf';
    if (r.mode === 'horde') { $('grade').style.color = ''; $('verdict').textContent = ko`${r.wave}번째 물결까지 버텼습니다${pay.record ? (pay.old ? ko` · 새 기록! (이전 ${pay.old})` : ko(' · 첫 기록!')) : ko` · 최고 ${p.horde[r.map]}번째`}`; }
    else if (r.hold) $('verdict').textContent = r.win ? ko`방어 성공! 물결 ${r.hold}개를 모두 막았습니다` : ko`패배… ${r.wave}번째 물결에서 본진이 무너졌습니다`;
    else $('verdict').textContent = g.over.judged ? (r.win ? ko('판정승! 더 많이 부쉈습니다') : ko('판정패… 적이 더 많이 부쉈습니다')) : r.win ? ko('승리! 적 본진 파괴') : ko('패배… 본진이 무너졌습니다');
    $('rstars').innerHTML = st ? [st.hold ? ko('방어 성공') : ko('승리'), ...st.goals.map(META.goalText)].map((t, i) => `<span>${UI.star(pay.bits & (1 << i))} ${t}</span>`).join('') : '';
    $('detail').innerHTML = ko`점수 <b>${r.score.toLocaleString()}</b> · ${time}<br>막타 ${r.lastHits} · 처치 ${r.kills} · 수호자 ${r.bosses} · 지휘관 사망 ${r.deaths}` + (r.win ? '' : `<p class="advice">${META.advice(r)}</p>`);
    const more = st && !r.win && !run.dare ? META.aidLevel(p, run.stage) : 0, aid = more > (+run.aid || 0) ? more : 0; $('aid').hidden = !aid; $('aid').textContent = run.aid ? ko('더 지원받아 다시 하기') : ko('지원받아 다시 하기'); if (aid) $('detail').innerHTML += `<p class="advice aid">${META.aidText(aid)}</p>`;
    const join = pay.joined && HEROES[pay.joined];
    $('reward').innerHTML = (join ? ko`<div class="join"><img src="${R.portrait(join.faction, 'hero', { hero: join.id })}" alt=""><span><b>새 지휘관 합류: ${join.name}</b><small>${join.role} — ${join.tip}</small></span></div>` : '') + pay.lines.map(([k, v]) => `<div${k.startsWith(ko('도전')) || k.startsWith(ko('임무')) || k === ko('오늘의 임무를 모두 마침') ? ' class="gold"' : ''}><span>${k}</span><span>+${v}</span></div>`).join('') + pay.quests.filter((q) => !q.done).map((q) => `<div class="q"><span>${ko('임무')} · ${q.text}</span><span>${q.now}/${q.need}</span></div>`).join('') + ko`<div class="sum"><span>성운석</span><span class="gems">${UI.svg(UI.GEM)} +${pay.shards}</span></div><div><span>${rank.name} (${rank.level}단계)${pay.rankUp ? ko(' · 승급!') : ''}</span><span>경험치 +${pay.xp}</span></div><span class="bar"><i style="width:${rank.now / rank.need * 100}%"></i></span>` + mastered(pay.mastery, p);
    const n = st && r.win ? STAGES[STAGES.indexOf(st) + 1] : null; $('next').hidden = !n; if (n) { $('next').textContent = ko`다음: ${n.no} ${n.name}`; $('next').onclick = () => { menu.select(n.id); toMenu('stages'); }; } $('again').className = n || aid ? '' : 'big'; $('again').textContent = pay.league ? ko('다음 상대') : ko('다시 하기'); drawLeague(pay.league);
    window.NF_LANE_REPORT.draw($('report'), r, SET.colors());
    const rec = TAPE.entry(run.tape, Object.assign({}, r, { heroes: g.sides.map((s) => s.f.hero.id) }, run.dare ? { dared: 1 } : null)); store.set(LOG, TAPE.add(store.get(LOG), rec)); $('filmBtn').hidden = !TAPE.ready(rec); $('filmBtn').onclick = () => watch(rec); { const f = window.NF_LANE_CARD.facts(r, $('verdict').textContent, pay); const code = run.made && !run.aid ? DARE.write(run, run.made, r) : ''; $('shotBtn').onclick = () => openShot(f, r, code); }
    { const d = run.dare, e = $('rdare'); e.hidden = !d; if (d) { const v = DARE.judge(d, r), horde = d.mode === 'horde', his = horde ? ko`물결 ${d.wave}` : ko`${d.score.toLocaleString()}점`, mine = horde ? ko`물결 ${r.wave}` : ko`${r.score.toLocaleString()}점`; e.classList.toggle('won', v > 0); e.textContent = (v > 0 ? ko('도전 성공') : v ? ko('도전 실패') : ko('무승부')) + ' · ' + ko`상대 ${his}, 나 ${mine}`; } } $('result').classList.toggle('slim', !$('report').firstChild);
    if (!run.dare && r.mode !== 'horde' && r.score > Number(store.get('nf_score') || 0)) { store.set('nf_score', r.score); store.set('nf_best', JSON.stringify([r.grade, r.score, g.difficulty])); }
    A.play(r.win || pay.record ? 'win' : 'lose'); if (pay.fresh.length || pay.rankUp || join || (pay.league && pay.league.up)) setTimeout(() => A.play('unlock'), 900); $('result').scrollTop = 0; $(n ? 'next' : aid ? 'aid' : 'again').focus({ preventScroll: true }); if (st && r.win) tellOnce(st.id, 'close', () => $(n ? 'next' : aid ? 'aid' : 'again').focus({ preventScroll: true }));
  }

  // 무엇을 얼마나 거세게 연주할지. 소리가 켜지기 전에도 악기를 조금씩 구워 둔다
  let bandT = 0, endAt = 0;
  function conduct(dt) {
    if ((bandT -= dt) > 0) return; bandT = 0.15; const t = performance.now() / 1000; if (!g || !g.over || $('result').hidden) endAt = 0; else endAt = endAt || t;
    BAND.set(MUSIC.direct({ g, heat, was: BAND.level(), halted: !!g && (paused || (!film && halted())), after: endAt ? t - endAt : 0 })); BAND.cook(g ? 2 : 6);
  }
  let padAim = false;
  // 지휘관이 위태로우면 심장 소리와 붉은 가장자리로, 눈보라가 치면 바람 소리로 알린다
  let beatT = 0, windT = 0;
  function peril(dt) {
    const h = g.sides[0].hero, low = !h.dead && h.hp < h.maxHp * 0.25 && !g.sides[0].offer; $('low').classList.toggle('on', low);
    beatT -= dt; if (low && beatT <= 0) { beatT = 1.1; A.play('lowhp', { gain: 0.8 }); }
    windT -= dt; if (g.stormT > 1 && windT <= 0) { windT = 3.8; NOISE.play('wind', { gain: 0.8 }); }
  }
  // 막타를 잇달아 넣으면 센다. 2.2초 안에 다음 막타를 넣어야 이어진다
  let chain = 0, chainT = 0;
  function combo() { chain = chainT > 0 ? chain + 1 : 1; chainT = 2.2; if (chain < 3) return; const c = $('combo'); c.firstChild.textContent = '×' + chain; c.classList.toggle('hot', chain >= 8); c.hidden = false; c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); NOISE.play('combo', { gain: 0.7 }, Math.min(12, chain - 3)); }
  function coolCombo(dt) { if (chainT > 0 && (chainT -= dt) <= 0) { chain = 0; $('combo').hidden = true; } }
  let stopT = 0, crawl = 1; const STOP = { hero: 0.12, boss: 0.14, tower: 0.12, core: 0 };
  function frame(now) {
    requestAnimationFrame(frame); if (opening) { last = now; return; }
    const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now; if (SET.get('showFps')) countFps(now);
    pad.tick(now); if (pad.aim && g) { const i = 0, sk = g.sides[0].f.hero.skills[i], h = g.sides[0].hero; view.aim = aimOf(sk, h.x + pad.aim.x * (sk.range || 0), h.y + pad.aim.y * (sk.range || 0)); padAim = true; } else if (padAim) { padAim = false; view.aim = null; }
    conduct(dt); if (!g) { runDemo(dt); return; }
    if (seekFilm()) return;
    if (vsT > 0) { if ((vsT -= dt) <= 0) endVersus(); else $('vsGo').lastChild.style.transform = `scaleX(${1 - vsT / SHOW})`; }
    if (tour) runTour(dt);
    if (!paused && !g.over && !(film && film.hold) && !(vsT > 0) && !tour) {
      const rate = film ? film.speed : speed; if (performance.now() - keptAt > 5000) keepRun();
      crawl = stopT > 0 ? 0.08 : 1; stopT -= dt; acc += dt * rate * crawl;
      const ear = { cam: view.cam, half: view.cw * R.unitsPerPixel(view) / 2 };
      while (acc >= 1 / 30 && (film ? !film.p.done : !halted())) {
        acc -= 1 / 30; R.before(g); if (film) film.p.step(); else { S.step(g, 1 / 30); if (run.tape) run.tape.n++; }
        for (const f of g.fx) {
          if (f.type === 'die' || f.type === 'rank') speak(f);
          if (f.type === 'banner') { banner(f.text, f.t); A.play('banner'); continue; }
          if (f.type === 'num') { if (f.team === 0 && SET.get('nums')) R.number(f); continue; }
          if (f.type === 'gold' && f.team === 0) { R.bounty(f); combo(); }
          if (f.type === 'die' && f.team !== 0 && STOP[f.kind] && Math.abs(f.x - view.cam) < 700 && SET.get('shake') > 0) stopT = STOP[f.kind]; // 큰 적이 쓰러지는 순간 잠깐 멈칫
          if (f.type === 'card' && f.kin && !f.team) { const n = S.kinOf(g.sides[0])[f.kin], k = KINDS[f.kin]; banner(ko`${k.name} 계열 ${n}장! ${stepAt(f.kin, n).desc}`, 3.5); } else if (f.type === 'card' && f.team === 1) banner(ko`적이 '${cardOf(f.id).name}' 카드를 골랐습니다`, 3); else if (f.type === 'card' && film) banner(ko`'${cardOf(f.id).name}' 카드를 골랐습니다`, 3);
          if (f.type === 'gear' && f.team === 1 && g.sides[1].gear.some((o) => o.id === f.id && o.lv === 1)) banner(ko`적 지휘관이 '${gearOf(f.id).name}' 장비를 갖췄습니다`, 2.5); else if (f.type === 'gear' && film) banner(ko`'${gearOf(f.id).name}' 장비를 샀습니다`, 2.5);
          if (f.type === 'rank') { const u = g.sides[f.team].f.units.find((q) => q.id === f.id), ace = f.lv > 1; R.promoted(f); if (!f.team) { banner(ace ? ko`에이스 ${u.name}! ${u.ace.text}` : ko`${u.name} 승급! 고참: ${gainText(RANKS[0])}`, 3); NOISE.play(ace ? 'ace' : 'promote'); } else if (ace) banner(ko`적의 ${u.name}, 에이스로 승급: ${u.ace.text}`, 3); continue; }
          if (f.type === 'mix') { if (!f.team && !mixT) { banner(mixText(), 3.5); A.play('unlock'); } if (!f.team) mixT++; continue; }
          if (f.type === 'horde') { const end = f.n === g.rules.hold; banner(f.boss ? ko`${end ? ko('마지막') : ko`${f.n}번째`} 물결: 결전 병기 ${f.name}이(가) 이끕니다!` : ko`${end ? ko('마지막') : ko`${f.n}번째`} 물결: ${f.name}`, f.boss || end ? 3.5 : 2); A.play(f.boss || end ? 'warn' : 'banner'); continue; }
          if (f.type === 'finisher' && !f.quiet) { banner(f.team === 0 ? ko`${f.name} 출격!` : ko`적의 결전 병기 ${f.name}: 거리를 두고 병력을 모아 함께 치세요`, 3.5); A.play(f.team === 0 ? 'unlock' : 'warn'); }
          if (f.type === 'awaken') { if (!film) { startWake(f); continue; } banner(ko`${heroName(f.hero)} 각성!`, 3.5); }
          if (f.type === 'slain') { banner(g.rules.horde ? ko`각성한 ${heroName(f.hero)} 격파! 남은 적만 쓰러뜨리면 끝입니다 (광석 +500)` : ko`각성한 ${heroName(f.hero)} 격파! 이제 적 본진을 무너뜨리세요 (광석 +500)`, 4); A.play('unlock'); stopT = 0.3; }
          if (f.type === 'vent') { if (f.first) banner(ko('용암이 솟구칩니다. 표시된 곳에서 벗어나세요!'), 3.5); if (Math.abs(f.x - view.cam) < 700) A.play('warn', { gain: 0.6 }); continue; }
          if (f.type === 'storm') { // 눈보라 예고·시작·끝
            if (f.phase === 'warn') { banner(f.first ? ko('곧 눈보라가 몰아칩니다. 탑의 사거리가 짧아지니 밀어붙일 기회입니다') : ko('곧 눈보라가 몰아칩니다'), 3.5); A.play('warn', { gain: 0.6 }); }
            else banner(f.phase === 'start' ? ko('눈보라! 탑과 원거리 사거리 −25%, 이동 −20%') : ko('눈보라가 그쳤습니다'), 2.5);
            continue;
          }
          if (f.type === 'cannon') { // 궤도포 예고·조준·침묵
            const lead = S.powered(g); if (f.phase === 'warn') { banner(lead === 0 ? ko('곧 궤도포가 쏩니다. 지금은 우리가 앞섭니다. 발전기를 지키세요') : lead === 1 ? ko('곧 궤도포가 쏩니다. 지금은 적이 앞섭니다. 발전기를 빼앗으세요!') : ko('곧 궤도포가 쏩니다. 발전기를 하나만 더 차지하면 우리 차례입니다'), 3.5); A.play('warn', { gain: 0.6 }); continue; }
            if (f.phase === 'idle') { banner(ko('양쪽의 발전기가 같아 궤도포가 침묵했습니다'), 2.5); continue; }
            banner(f.team ? ko('적이 궤도포를 쏩니다! 원 밖으로 피하세요') : g.rules.horde ? ko('궤도포가 몰려 있는 적을 겨눕니다!') : ko('궤도포가 적의 맨 앞 건물을 겨눕니다!'), 3);
          }
          if (f.type === 'well' && g.map.cannon) { const n = [0, 1].map((t) => g.wells.filter((w) => w.owner === t).length); banner(f.team === 0 ? ko`발전기를 차지했습니다 (${n[0]} 대 ${n[1]})` : ko`적이 발전기를 차지했습니다 (${n[0]} 대 ${n[1]})`, 2.5); A.play(f.team === 0 ? 'unlock' : 'warn'); }
          else if (f.type === 'well' && g.map.fire) { banner(f.team === 0 ? ko('화로를 차지했습니다. 곁의 아군은 회복하고 추위를 타지 않습니다') : ko('적이 화로를 차지했습니다'), 2.5); A.play(f.team === 0 ? 'unlock' : 'warn'); }
          else if (f.type === 'well') { banner(f.team === 0 ? ko`광맥 거점을 차지했습니다 (수입 +${S.WELL_INCOME}/초)` : ko('적이 광맥 거점을 차지했습니다'), 2.5); A.play(f.team === 0 ? 'unlock' : 'warn'); }
          f.max = f.t; view.fx.push(f);
          NOISE.hear(g, f, ear);
        }
        g.fx.length = 0;
        if (g.over) break;
      }
      if (!film && halted()) acc = Math.min(acc, 1 / 30);
      if (!film) draft(); drawDecks(); drawGear(); drawFoe(); if (!g.over) speak(); if (sayT > 0 && (sayT -= dt) <= 0) $('say').hidden = true; if (tipT > 0 && (tipT -= dt) <= 0) $('tip').hidden = true;
      if (film || !halted()) for (const f of view.fx) f.t -= dt * rate;
      view.fx = view.fx.filter((f) => f.t > 0);
      const b = $('banner');
      if (!b.hidden && (b.dataset.t -= dt) <= 0) b.hidden = true;
      coolCombo(dt * rate);
      if (!film) { drawGuide(dt * speed); hints(dt); scout(); peril(dt); }
    }
    if (film && !film.ended && film.p.done && (!g.over || g.over.judged || runOutro(dt))) { film.ended = film.hold = true; endOutro(); banner(ko('다시 보기가 끝났습니다'), 3); reel.draw(); }
    if (g.over && !film && $('result').hidden && (g.over.judged || runOutro(dt))) finish(); // 스킬 입력으로 끝난 경우도 포함
    const h = g.sides[0].hero;
    view.alpha = Math.max(0, Math.min(1, acc * 30)); const hp = R.at(h, view);
    if (film && !drag && !outro) lookAt(dt * 6); else if (view.follow && !drag && !outro && !tour) view.cam += (hp.x - view.cam) * Math.min(1, dt * 6);
    { const eye = !film || film.eye === 0 ? hp : film.eye === 1 ? R.at(g.sides[1].hero, view) : { y: S.LANE_Y }, off = view.follow && !outro ? eye.y - S.LANE_Y : 0, want = Math.sign(off) * Math.max(0, Math.min(200, (Math.abs(off) - 55) * 1.05)); view.lift = (view.lift || 0) + (want - (view.lift || 0)) * Math.min(1, dt * 3); }
    if (!tour) clampCam();
    R.draw(g, view, outro ? dt * 0.85 : tour ? dt * 0.6 : film ? (film.hold ? 0 : dt * film.speed * crawl) : paused || halted() ? 0 : dt * speed * crawl);
    // 느린 기기는 자동으로 화질을 낮춘다
    if (!window.NF_TEST && high && SET.get('quality') === 'auto' && !paused && !document.hidden) { slow = dt > 1 / 32 ? slow + dt : Math.max(0, slow - dt * 2); if (slow > 4) setHigh(false); }
    R.minimap(mctx, g, view, mm.width, mm.height);
    if ((hudT -= dt) <= 0) { hudT = 0.1; updateHud(); }
  }

  function setHigh(v) { if (high === v) return; high = v; slow = 0; if (ok3d) { R.setQuality(high); resize(); } }
  let fpsN = 0, fpsAt = 0;
  function countFps(now) { fpsN++; if (now - fpsAt > 500) { $('fps').textContent = Math.round(fpsN * 1000 / (now - fpsAt)) + ' fps'; fpsN = 0; fpsAt = now; } }
  let palette = 'normal';
  SET.on((k, v) => {
    if (k === 'master') A.setVolume(v.master); else if (k === 'music') A.setMusicVolume(v.music); else if (k === 'sfx') A.setSfxVolume(v.sfx);
    else if (k === 'quality') setHigh(v.quality !== 'low'); else if (k === 'showFps') $('fps').hidden = !v.showFps;
    else if (k === 'shake' && ok3d) R.options({ shake: v.shake }); else if (k === 'flash') { document.body.classList.toggle('calm', v.flash); if (ok3d) R.options({ calm: v.flash }); }
    else if (k === 'uiScale') { document.documentElement.style.fontSize = 16 * v.uiScale + 'px'; resize(); }
    else if (k === 'palette') { const c = SET.colors(), root = document.documentElement.style; root.setProperty('--ally', c.ally); root.setProperty('--enemy', c.enemy); $('myBase').style.background = c.ally; $('foeBase').style.background = c.enemy; if (ok3d && palette !== v.palette) { palette = v.palette; R.setTeams(c.ally, c.enemy); } }
    else if (k === 'keys' && g) { buildButtons(); fit(); }
    else if (k === 'lang' && v.lang !== LANG.lang) { keepRun(true); location.reload(); }
  });
  $('call').onclick = () => act('call');
  $('cash').onclick = () => { $('pause').hidden = true; paused = false; g.over = { winner: 1, time: g.t, quit: true }; finish(); }; // 무한 방어는 언제든 멈추고 여기까지의 보상을 받는다
  window.addEventListener('pagehide', keepRun);
  // 그래픽 연결이 끊기면(메모리 부족, 절전) 멈추고 저장한다. 되살아나면 그래픽 메모리에만 있던 무늬와 반사를 다시 만든다
  let lostT = 0;
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); clearTimeout(lostT); if (g && !g.over && !paused) togglePause(); keepRun(); lostT = setTimeout(() => { $('dead').hidden = false; $('reload').focus(); }, 6000); });
  cv.addEventListener('webglcontextrestored', () => setTimeout(() => { clearTimeout(lostT); $('dead').hidden = true; R.restore(); resize(); if (g || demo) R.reset(g || demo); }));
  $('reload').onclick = () => location.reload();
  $('retry').onclick = () => start(); $('again').onclick = () => (run.mode === 'league' && !run.dare ? toMenu('league') : start()); $('aid').onclick = () => { run.aid = META.aidLevel(prof(), run.stage); start(); };
  $('toMenu').onclick = $('quit').onclick = () => toMenu();
  $('toLab').onclick = () => toMenu('lab');
  $('resume').onclick = togglePause;
  $('pauseBtn').onclick = togglePause;
  $('setBtn').onclick = () => settingsPanel.open();
  $('speedBtn').onclick = () => { speed = speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1; $('speedBtn').textContent = speed + ko('배속'); };
  document.addEventListener('visibilitychange', () => { if (document.hidden && g && !paused && (film || !g.over)) togglePause(); });
  window.addEventListener('resize', resize);
  window.addEventListener('storage', (e) => { if (!g && (e.key === 'nf_lane_meta' || e.key === RUN)) menu.draw(true); });
  menu.draw(); if (ok3d) window.NF_LOAD.done(); else window.NF_LOAD.fail('gl');
  resize(); requestAnimationFrame(frame);
  window.NF_DEBUG = { openBuild, get game() { return g; }, view, demoView, get demo() { return demo; }, menu, start(ctx, choice) { Object.assign(pick, choice); start(ctx || { mode: 'free' }, !(choice && choice.versus)); } };
})();
