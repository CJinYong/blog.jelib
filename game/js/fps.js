/* 최전선(1인칭) — 3D 화면, 조작, HUD */
(function () {
  'use strict';
  const T = window.THREE, F = window.NF_FPS, S = window.NF_SETTINGS, U = window.NF_FPS_UI, OPS = window.NF_FPS_OPS, AIM = window.NF_FPS_AIM, VIEW = window.NF_FPS_OPS_VIEW, SIGHT = window.NF_FPS_MAP.sight, META = window.NF_META, SND = window.NF_FPS_SOUND, SHOTS = window.NF_FPS_SHOTS, FEEL = window.NF_FPS_FEEL, SCENES = window.NF_FPS_SCENES, LANG = window.NF_FPS_LANG, { ko } = LANG;
  // 첫 화면의 배경 전투는 소리를 내지 않는다. 전투음은 일어난 곳(src)의 방향과 거리에 맞춰 들려준다
  let src = null; const FAR = Object.assign({ strike: 0.6, mark: 0.8 }, U.FAR);
  const A = Object.assign({}, window.NF_AUDIO, { play(name, opt) { if (!demo || name === 'click' || name === 'unlock') window.NF_AUDIO.play(name, src && FAR[name] ? U.hear(g.p, src.x, src.z, FAR[name]) : opt); } });
  const $ = (id) => document.getElementById(id);
  const TAU = Math.PI * 2;
  // 손가락이 주된 조작인 기기. 마우스가 주인 터치스크린 노트북은 PC 로 본다
  const media = (q) => window.matchMedia(q).matches, touch = media('(pointer: coarse)') || ('ontouchstart' in window && !media('(any-pointer: fine)'));
  // 저장이 막힌 브라우저(개인 정보 보호 창 등)에서는 창을 닫을 때까지만 기억한다
  const memo = new Map(), store = {
    get(k) { if (memo.has(k)) return memo.get(k); try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); memo.delete(k); return true; } catch (e) { memo.set(k, String(v)); return false; } },
  };
  let g = null, paused = false, demo = false, lastStart = {}, high = true;
  let renderer, scene, camera, vScene, vCamera, octx, sun, ok3d = true, shake = 0, time = 0, last = 0, acc = 0, hurtA = 0, walk = 0;
  const feel = FEEL.create(); SND.setLight(touch); // 화면 반동·조준점·명중 표시. 휴대폰에서는 음악을 가볍게 연주한다
  // 첫 판 안내는 처음 하는 사람에게만 켜 두고, 다 해 보면 저절로 꺼진다
  S.extend({ guide: { tab: '조작', name: ko('첫 판 안내'), def: !store.get('nf_total') && !store.get('nf_hints'), help: ko('켜면 이동부터 전진까지 하나씩 다시 알려 줍니다') } });
  // 언어는 전략 게임과 함께 쓰는 값(nf_settings.lang)이다. 자동이면 브라우저를 따른다
  S.extend({ assist: { tab: '조작', name: ko('조준 보조'), def: 'on', options: { off: ko('끔'), low: ko('약하게'), on: ko('보통'), high: ko('강하게') }, help: ko('휴대폰과 게임패드에서 조준이 적 위에 머물게 돕습니다') } });
  S.extend({ lang: { tab: '화면', name: ko('언어 (Language)'), def: 'auto', options: { auto: ko('자동'), ko: '한국어', en: 'English', ja: '日本語' } } });
  // 주소창을 치우고 화면을 다 쓴다. 되는 브라우저에서만 항목이 보인다 (아이폰은 홈 화면에 설치하면 전체 화면으로 열린다)
  const canFill = !!document.fullscreenEnabled && !!document.documentElement.requestFullscreen;
  if (canFill) S.extend({ full: { tab: '화면', name: ko('전체 화면으로 출격'), def: touch } });
  function fill() {
    if (!canFill || !S.get('full') || document.fullscreenElement) return; // 누른 바로 그때 불러야 브라우저가 받아 준다
    Promise.resolve(document.documentElement.requestFullscreen({ navigationUI: 'hide' })).then(() => touch && window.screen.orientation && window.screen.orientation.lock('landscape')).catch(() => {});
  }
  S.defaults({ autoFire: touch }); // 휴대폰은 조준하면 자동 사격이 기본
  const pad = window.NF_PAD.open(U.PADS), K = U.controls(S, F, { touch, pad }), input = { mx: 0, mz: 0, fire: false, sprint: false, jump: false, dash: false };
  const HUD = window.NF_FPS_HUD.create({ F, K, S, store });
  const words = window.NF_WORDS.create(), hurtDirs = [];
  // 접근성 설정 (설정 모듈이 없으면 기본값): 흔들림 0~1, 번쩍임 줄이기
  const setting = (k, def) => { const v = S && S.get ? S.get(k) : undefined; return v === undefined ? def : v; };
  let shock = 0; // 피격·큰 폭발 때 화면 가장자리 색이 잠깐 갈라지는 세기
  let pulseA = 0, pulseC = '#ffffff'; // 보스 등장·분노 때 화면 가장자리에 번지는 색
  let world = null;
  // 화면에 보이는 색(sRGB)을 셰이더가 쓰는 선형 색으로 바꾼다
  const lin = (hex) => new T.Color(hex).convertSRGBToLinear(), tint = (color, hex) => color.set(hex).convertSRGBToLinear();
  // 전장(바닥·하늘·장식·조명)은 fps-world.js 가 만들고, 같은 전장이면 그대로 다시 쓴다
  const applyMap = () => world.setMap(g);
  let bloom = null, muzzleLight, boomLight, coreLight, guns = null, muzzle, flashLight;
  let fx = null, battle = null; // 불꽃·연기(fps-fx.js)와 전투 장면(fps-battle.js)

  /* ---------------- 장면 ---------------- */
  function init() {
    $('game').addEventListener('webglcontextlost', onLost); $('game').addEventListener('webglcontextrestored', () => setTimeout(onRestored)); // three.js 가 먼저 되살린 뒤에
    renderer = new T.WebGLRenderer({ canvas: $('game'), antialias: true, powerPreference: 'high-performance' });
    renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.autoClear = false; renderer.info.autoReset = false;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    scene = new T.Scene(); scene.fog = new T.Fog('#1d1234', 34, 170);
    camera = new T.PerspectiveCamera(75, 1, 0.25, 900); camera.rotation.order = 'YXZ';
    const hemi = new T.HemisphereLight('#ffffff', '#ffffff', 0.5); scene.add(hemi);
    sun = new T.DirectionalLight('#ffffff', 2.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35, near: 1, far: 120 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.bias = -0.001;
    scene.add(sun, sun.target);
    coreLight = new T.PointLight(lin('#ffb468'), 1.9, 26, 2); coreLight.position.set(0, 4.2, F.CORE_Z - 3.4); scene.add(coreLight);
    // 조명 개수를 고정해 두면 셰이더를 다시 만들지 않는다
    muzzleLight = new T.PointLight('#ffc070', 0, 14, 2); boomLight = new T.PointLight('#ff9a4a', 0, 22, 2); scene.add(muzzleLight, boomLight);
    try { bloom = window.NF_BLOOM.create(renderer); } catch (e) { bloom = null; console.warn(e); }
    vScene = new T.Scene(); vCamera = new T.PerspectiveCamera(55, 1, 0.01, 10);
    const gunHemi = new T.HemisphereLight('#ffffff', '#ffffff', 0.4), gunSun = new T.DirectionalLight('#ffffff', 2); gunSun.position.set(-1, 2, 1); vScene.add(gunHemi, gunSun);
    world = window.NF_WORLD.create({ renderer, scene, gunScene: vScene, camera, target: () => (high && bloom ? bloom.warm.main : null), hemi, sun, gunHemi, gunSun, bloom });
    guns = window.NF_GUNS.create(vScene); scene.add(guns.hole);
    // 총구 불꽃과, 그 빛이 총 몸체에 비치는 조명
    muzzle = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(FEEL.atlas(document.createElement('canvas'))), color: lin('#ffd27a'), toneMapped: false, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); muzzle.material.map.repeat.set(1 / 3, 1 / 2); muzzle.userData = { t: 0, life: 1, size: 0, wide: 1, fade: 70 }; muzzle.visible = false; vScene.add(muzzle);
    flashLight = new T.PointLight('#ffc070', 0, 2.2, 2); vScene.add(flashLight);
    fx = window.NF_FX.create(scene);
    window.NF_KIT.herd(renderer, scene); // 같은 종류의 적·아군은 모아서 한 번에 그린다
    battle = window.NF_BATTLE.create({
      hearth(k) { coreLight.intensity = 1.9 * k; }, // 등대의 불이 사그라지면 둘레도 어두워진다
      scene, world, fx, calm: () => setting('flash', false),
      shake(n, split) { shake = Math.max(shake, n); shock = Math.max(shock, split || 0); if (!demo && split >= 0.12) SND.duck(Math.min(0.65, n * 0.55), 0.12, 0.9); }, // 가까운 폭발 뒤에는 음악이 잠깐 물러난다
      flashAt(x, y, z, color, power) { boomLight.position.set(x, y, z); tint(boomLight.color, color); boomLight.intensity = power; },
      blow: () => blow,
      pulse(color, power) { pulseC = color; pulseA = power; },
      sound(name, at) { const old = src; src = at; A.play(name); src = old; },
      onBoss(e) { src = e; A.play('blast'); A.play('roar'); src = null; SND.duck(0.6, 0.6, 1.2); HUD.notice.push('boss', ko`거대 개체 「${HUD.bossName(e)}」`); },
    });
    lodShadow();
    octx = $('overlay').getContext('2d');
    resize();
  }
  // 그림자를 그릴 때만 단순한 모형을 쓴다
  function lodShadow() { const sm = renderer.shadowMap, cast = sm.render; sm.render = (...a) => { if (!sm.enabled || (!sm.autoUpdate && !sm.needsUpdate)) return; battle.shadow(true); world.shadow(true); cast.apply(sm, a); battle.shadow(false); world.shadow(false); }; }

  /* 그래픽 연결이 끊기면(메모리 부족, 절전, 드라이버 재시작) 전투를 멈추고 저장한다. 돌아오면 그려 둔 무늬를 다시 만들고, 끝내 안 돌아오면 다시 열게 한다 */
  let lost = false, lostT = 0, booted = false;
  function onLost(e) {
    e.preventDefault(); lost = true;
    if (live()) { settle(); if (fighting()) togglePause(); }
    if (!booted) return;
    ui.toast(ko('그래픽 연결이 끊겨 멈췄습니다. 화면을 되살리는 중입니다'));
    clearTimeout(lostT); lostT = setTimeout(() => window.NF_LOAD.dead(ko('화면을 되살리지 못했습니다'), ko('그래픽 장치가 응답하지 않습니다. 지금까지 모은 파편은 저장했습니다. 다시 열어 주세요.')), 6000);
  }
  function onRestored() {
    clearTimeout(lostT); lost = false; lodShadow(); resize();
    // 전장 무늬와 반사는 그래픽 메모리에만 있으므로 다른 전장을 거쳐 새로 만든다
    if (booted) setTimeout(() => {
      if (lost) return;
      const other = Object.keys(F.MAPS).find((k) => k !== g.mapKey);
      world.setMap({ mapKey: other, map: F.MAPS[other] });
      renderer.info.reset(); // 한 화면으로 치면 방금 버린 모형을 다시 올리지 않아 반사가 검게 나온다
      applyMap(); world.snap(); ui.toast(ko('화면을 되살렸습니다'));
    }, 60);
  }

  // 세로 화면은 좌우가 좁으므로 더 넓게 본다
  // 점 배율은 자동일 때 fps-grade.js 가 고른다
  const grade = window.NF_GRADE.create({ touch, dpr: window.devicePixelRatio || 1, at: parseInt(store.get('nf_grade'), 10) }), auto = () => S.get('quality') === 'auto';
  let ownSight = null; // 고른 조준점 모양. 없으면 무기마다 다른 본래 모양
  let lens = 75; // 반동을 뺀 시야각
  const viewAngle = () => S.get('fov') + (window.innerWidth < window.innerHeight ? 17 : 0);
  function resize() {
    if (!renderer) return;
    const w = window.innerWidth, h = window.innerHeight, dpr = auto() ? grade.step.dpr : high ? Math.min(2, window.devicePixelRatio || 1) : 0.85, od = high ? Math.min(touch ? 1.5 : 2, window.devicePixelRatio || 1) : 1; // 글자는 장면의 점 배율과 따로 또렷하게 그린다
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    const o = $('overlay'), ow = Math.round(w * od), oh = Math.round(h * od); if (o.width !== ow || o.height !== oh) { o.width = ow; o.height = oh; octx.setTransform(od, 0, 0, od, 0, 0); }
    camera.aspect = vCamera.aspect = w / h;
    camera.fov = lens = viewAngle();
    camera.updateProjectionMatrix(); vCamera.updateProjectionMatrix();
    if (bloom) { if (high) bloom.resize(Math.round(w * dpr), Math.round(h * dpr)); else bloom.resize(4, 4); } // 쓰지 않을 때는 그림판을 작게 줄여 그래픽 메모리를 돌려준다
    window.NF_KIT.px = Math.min(0.0135, Math.max(high ? 0.0017 : 0.0095, (high ? 2.1 : 4.6) / (h * dpr))); // 1m 앞에서 화면 한 점의 크기. 먼 모형을 얼마나 간단하게 그릴지 정한다
  }

  /* ---------------- 효과 ---------------- */
  const muzzleWorld = () => guns.tipWorld(camera, vCamera, 0.9);

  // 조금 뒤에 할 일(펌프에서 튀는 탄피, 뒤따르는 진동). 새 판에는 넘기지 않는다
  let soon = []; const later = (t, fn) => { soon.push({ t, fn }); };
  function tickSoon(dt) { if (!soon.length) return; const now = soon; soon = []; for (const q of now) if ((q.t -= dt) <= 0) q.fn(); else soon.push(q); }
  // 진동: [큰 모터, 작은 모터, ms, 늦춤]. 게임패드를 쓸 때만, 화면 흔들림 설정만큼
  const buzz = (list) => { const k = K.usePad ? S.get('shake') : 0; if (k > 0) for (const [s, w, ms, at] of list) { if (at) later(at, () => pad.rumble(s * k, ms, w * k)); else pad.rumble(s * k, ms, w * k); } };
  let blow = 1, lastT = 0, tag = null; // 쓰러지는 적이 밀리는 정도, 탄창의 마지막 한 발이 날아가는 동안, 방금 내가 맞힌 것
  // 탄피가 튀는 자리와 방향(세계 좌표)
  function eject(color, speed, size, side) { const c = new T.Vector3(0.3, -0.16, -0.55).applyQuaternion(camera.quaternion).add(camera.position), d = new T.Vector3(1, 0.4, side || 0.2).applyQuaternion(camera.quaternion); fx.shards(c.x, c.y, c.z, color, 1, speed, size, [d.x, d.y, d.z]); }
  // 한 발: 소리, 화면 반동, 총의 움직임, 총구 불꽃과 빛, 탄피와 연기, 진동이 무기마다 다르다
  function shoot(e) {
    const id = e.weapon, q = FEEL.FEEL[id], tone = window.NF_EVOS.glow(e.evo) || q.tone, calm = setting('flash', false), from = muzzleWorld(), left = g.p.ammo[g.p.weapon] / F.magSize(g, g.p.weapon);
    SHOTS.state.left = left; const name = feel.fire(id, zoom ? 1 : 0); A.play(name, { gain: feel.accent() * (id === 'rifle' || id === 'arc' ? 1 : 1.03) }); if (e.evo) A.play(e.evo, { gain: feel.accent() }); guns.fire(id); buzz(q.rumble); if (id === 'rail') SND.duck(0.25, 0.1, 0.8);
    const m = muzzle.userData, [cx, cy] = FEEL.cell(q.flash[0]); muzzle.visible = true; m.t = m.life = q.flash[2]; m.wide = q.flash[3]; m.size = q.flash[1] * (0.85 + Math.random() * 0.35) * (calm ? 0.45 : 1); m.pull = id === 'anchor'; m.fade = q.light[1];
    muzzle.material.map.offset.set(cx, cy); muzzle.material.rotation = id === 'rail' ? (Math.random() - 0.5) * 0.2 : Math.random() * TAU; tint(muzzle.material.color, tone); tint(flashLight.color, tone); flashLight.intensity = q.light[0] * (calm ? 0.35 : 1);
    muzzleLight.position.copy(from); tint(muzzleLight.color, tone); muzzleLight.intensity = q.light[0] * (calm ? 0.4 : 1); battle.shot(e, from);
    const puff = (color, n, size, life, up) => { const p = muzzleWorld(); fx.spray('smoke', p.x, p.y, p.z, color, n, { speed: 0.5, life, size, drag: 2, up }); };
    if (id === 'rifle') { eject('#d8a03a', 2.2 + Math.random(), 0.05); if (Math.random() < 0.34) later(0.42 + Math.random() * 0.15, () => A.play('casing')); }
    else if (id === 'shotgun') { puff('#8a8078', 3, 0.16, 0.6, 0.5); later(0.2, () => { eject('#c8402a', 2, 0.095, 0.5); later(0.42, () => A.play('hull')); }); }
    else if (id === 'rail') for (const t of [0.12, 0.26, 0.42]) later(t, () => puff('#7ab8d0', 1, 0.12, 0.7, 0.9));
    else if (id === 'rocket') { puff('#9a8a80', 5, 0.24, 0.8, 0.4); const b = V3(0.32, 0.02, 0.5).applyQuaternion(camera.quaternion).add(camera.position); fx.spray('smoke', b.x, b.y, b.z, '#8a7a70', 4, { speed: 1.4, life: 0.8, size: 0.4, drag: 2, up: 0.5 }); }
    else if (id === 'arc') fx.spray('spark', from.x, from.y, from.z, e.evo ? tone : '#aee8ff', 3, { speed: 3, life: 0.22, size: 0.01, grav: 4, drag: 2 });
    else if (id === 'anchor') for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, u = V3(Math.cos(a), Math.sin(a), 0).applyQuaternion(camera.quaternion); fx.one('glow', from.x + u.x * 0.16, from.y + u.y * 0.16, from.z + u.z * 0.16, e.evo ? tone : '#b88aff', { v: [-u.x * 0.9, -u.y * 0.9, -u.z * 0.9], life: 0.2, size: 0.03 }); }
    if (e.evo === 'shotgun_flame') { const d = V3(0, 0, -1).applyQuaternion(camera.quaternion); fx.spray('fire', from.x, from.y, from.z, '#ff7a2a', 16, { speed: 30, life: 0.32, size: 0.42, drag: 2.5, up: 0.5, dir: [d.x, d.y, d.z], cone: 0.22 }); }
    if (e.evo === 'shotgun_slug') for (const b of e.ends) battle.beam(from, V3(b.x, b.y, b.z), 0.07, tone, 0.22);
  }
  const V3 = (x, y, z) => new T.Vector3(x, y, z);
  // 내가 쓰러뜨린 적: 머리, 탄창의 마지막 한 발, 웨이브의 마지막 적은 소리와 표시가 다르다
  function slain(e, h, end) {
    const kind = FEEL.verdict({ end, last: lastT > 0, head: h.head }), k = FEEL.KILL[kind]; feel.kill(kind); A.play(k.snd); if (!kind) return;
    buzz(kind === 'head' ? FEEL.RUMBLE.head : FEEL.RUMBLE.last); fx.one('flash', h.x, h.y, h.z, k.color, { size: setting('flash', false) ? 0.7 : 1.5, life: 0.14 }); fx.spray('spark', h.x, h.y, h.z, k.color, kind === 'head' ? 16 : 28, { speed: 9, life: 0.6, size: 0.018, grav: 9, drag: 1.6, up: 2 }); if (kind !== 'head') fx.wave(e.x, 0.12, e.z, 3.4, k.color, 0.5);
    if (kind === 'last') words.say({ x: h.x, y: h.y + 1.1, z: h.z, text: ko('마지막 한 발'), color: k.color, t: 1, size: 17 }); // 한 발에 여럿을 잡아도 글은 하나
  }

  function events() {
    const V = V3, big = g.ev.some((e) => e.type === 'strike'), end = !g.queue.length && !g.enemies.some((q) => q.hp > 0) ? g.ev.filter((e) => e.type === 'kill').pop() : null, wid = F.WEAPONS[g.p.weapon].id;
    if (!demo && g.p.ammo[g.p.weapon] <= 0 && g.ev.some((e) => e.type === 'fire')) lastT = wid === 'rocket' || wid === 'anchor' ? 2.5 : 0.05;
    for (const e of g.ev) {
      src = e.x != null ? e : g.enemies.find((b) => b.type === 'boss') || null; // 자리가 없는 경고는 거대 개체가 낸다
      if (e.type === 'fire') { if (!demo) shoot(e); // 총을 든 사람이 없는 첫 화면에는 총성도 없다
      } else if (e.type === 'evolve') { HUD.notice.push('news', ko`무기 진화: ${e.name}`); A.play('unlock'); fx.wave(g.p.x, 0.12, g.p.z, 5, '#ffb82a', 0.9); fx.burst(g.p.x, 1, g.p.z - 1.5, '#ffb82a', 80, 5, 1, -2);
      } else if (e.type === 'chill') { fx.one('flash', e.x, e.y, e.z, '#5ac8ff', { size: 0.9, life: 0.18 }); fx.burst(e.x, e.y, e.z, '#8fe0ff', 12, 2.5, 0.6, 2);
      } else if (e.type === 'shatter') { fx.wave(e.x, 0.12, e.z, e.r, '#5ac8ff', 0.5); fx.one('flash', e.x, e.y, e.z, '#8fe0ff', { size: 2.6, life: 0.16 }); fx.burst(e.x, e.y, e.z, '#8fe0ff', 40, 8, 0.6, 6); fx.shards(e.x, e.y, e.z, '#9adcff', 8, 7, 0.4); fx.spray('fire', e.x, e.y, e.z, '#ff8a2a', 10, { speed: 6, life: 0.5, size: 0.9, drag: 4 }); A.play('blast');
      } else if (e.type === 'nova') { fx.wave(e.x, 0.12, e.z, e.r, '#9a5aff', 0.6); fx.wave(e.x, 1.1, e.z, e.r * 0.8, '#9a5aff', 0.45); fx.burst(e.x, 1, e.z, '#b88aff', 70, 11, 0.5, 2); A.play('blast');
      } else if (e.type === 'chain') {
        for (let i = 1; i < e.points.length; i++) { const a = e.points[i - 1], b = e.points[i]; battle.zap(V(a.x, a.y, a.z), V(b.x, b.y, b.z), wid === 'arc' ? window.NF_EVOS.glow(g.p.evo.arc) : null); }
      } else if (e.type === 'well') {
        battle.well(e); A.play('well');
      } else if (e.type === 'laser') {
        battle.laser(e); A.play('blast');
      } else if (e.type === 'hit') {
        // 조준점 표시와 타격음은 내 공격에만. 포탑·병사의 사격과 불길은 작은 숫자만 띄운다
        const other = e.src && e.src !== 'gun' && e.src !== 'boom', fire = e.src === 'burn';
        if (fire) fx.spray('fire', e.x, e.y, e.z, '#ff7a2a', 4, { speed: 1, life: 0.5, size: 0.5, drag: 2, up: 1.8, jitter: 0.4 }); else battle.hit(e, other ? null : FEEL.FEEL[wid].spark);
        tag = other ? null : e; blow = other ? 1 : e.src === 'boom' ? 1.7 : FEEL.FEEL[wid].blow; if (!other) { feel.hit(e.head); A.play(e.veiled ? 'deflect' : e.head ? 'head' : FEEL.FEEL[wid].hit); }
        words.hit(e);
      } else if (e.type === 'kill') { if (tag && !demo) slain(e, tag, e === end); else A.play('kill'); tag = null; } // 쓰러지는 장면은 종류마다 다르게 fps-battle.js 가 맡는다
      else if (e.type === 'boom') { if (e.big && e.r > 8) { battle.towerFell(e); SND.cue('push'); } else battle.boom(e.x, e.y, e.z, e.r, '#ff9a3a'); if (!big) A.play('blast'); }
      else if (e.type === 'bolt') { battle.bolt(e); if (e.turret) A.play('shot'); }
      else if (e.type === 'enemyShot') { fx.one('flash', e.x, e.y, e.z, '#ff4ab0', { size: 0.8, life: 0.14 }); fx.burst(e.x, e.y, e.z, '#ff4ab0', 8, 3, 0.3, 4); }
      else if (e.type === 'mark') { fx.wave(e.x, 0.15, e.z, e.r, '#ffb02a', 1.1); fx.wave(e.x, 0.2, e.z, e.r * 0.6, '#ffffff', 1.1); A.play('mark'); }
      else if (e.type === 'strike') { battle.strike(e); A.play('strike'); buzz(FEEL.RUMBLE.strike); SND.duck(0.8, 0.35, 1.6); }
      else if (e.type === 'hurt') { hurtA = 1; shock = Math.max(shock, 0.6); shake = Math.max(shake, 0.25); A.play('hurt'); hurtDirs.push({ x: e.x, z: e.z, t: 1 }); }
      else if (e.type === 'warn') { A.play('warn'); SND.duck(0.35, 0.3, 0.7); }
      else if (e.type === 'pickup') { A.play('pickup'); fx.burst(g.p.x, 1, g.p.z - 1.5, e.kind === 'heal' ? '#2adc7a' : '#ffb82a', 25, 3, 0.6, -3); }
      else if (e.type === 'overdrive') { HUD.notice.push('news', ko`${e.combo}연속 처치. 과부하로 발사 속도가 오릅니다`); A.play('over'); pulseC = '#ffb020'; pulseA = 0.6; buzz(FEEL.RUMBLE.over); }
      else if (e.type === 'enrage') { A.play('roar'); battle.enrage(e); SND.duck(0.5, 0.5, 1); }
      else if (e.type === 'wind') { battle.beam(V(e.x, 0.3, e.z), V(e.tx, 0.3, e.tz), 0.32, '#ffb020', 0.8); A.play('warn'); }
      else if (e.type === 'coreHit') { if (Math.random() < 0.4) battle.coreHit(); }
      else if (e.type === 'banner') { HUD.notice.push(e.kind || 'wave', e.text, { ok: e.hazard && (() => g.hazards.some((h) => h.kind === e.hazard)) }); A.play(e.arm ? 'unlock' : 'banner'); }
      else if (e.type === 'task') { HUD.notice.push('news', ko`임무 완료: ${e.name}. 광석 +${e.pay}`); A.play('unlock'); }
      else if (e.type === 'level') { A.play('level'); pulseC = '#ffd24a'; pulseA = Math.max(pulseA, 0.35); buzz(FEEL.RUMBLE.level); fx.burst(g.p.x, 0.5, g.p.z - 2, '#ffb82a', 60, 5, 1, -3); }
      else if (e.type === 'build') { A.play('build'); fx.wave(e.x, 0.12, e.z, 4, '#2ab8ff', 0.7); fx.burst(e.x, 0.6, e.z, '#6ad0ff', 24, 5, 0.6, 6); }
      else if (e.type === 'reload') A.play('reload');
      else if (e.type === 'dash') A.play('dash');
      else battle.event(e); // 새 적과 전장 장치
    }
    src = null; g.ev.length = 0;
  }
  /* 내 상태가 바뀌는 순간의 소리: 보호막, 위험한 체력, 무기 교체, 빈 탄창, 중력장이 터질 때 */
  const was = { game: null, sh: 0, drained: false, weapon: 0, beat: 0, trigger: false, wells: [], reload: 0, total: 1, r: 0, cool: 0, over: 0 };
  function cues(dt, trigger) {
    const p = g.p, alive = !p.dead;
    if (was.game !== g) Object.assign(was, { game: g, sh: p.sh, drained: false, weapon: p.weapon, beat: 0, wells: [], reload: 0, r: 0, cool: 0, over: 0 });
    if (alive && was.sh > 0 && p.sh <= 0) A.play('shieldbreak');
    if (p.sh < p.maxSh * 0.7) was.drained = true; // 살짝 긁힌 정도로는 알리지 않는다
    else if (was.drained && p.sh >= p.maxSh) { was.drained = false; if (alive) A.play('shieldup'); }
    was.sh = p.sh;
    was.beat -= dt;
    if (alive && p.hp <= p.max * 0.25 && was.beat <= 0) { was.beat = 1.2; A.play('lowhp'); SND.duck(0.2, 0.35, 0.5); }
    const id = F.WEAPONS[p.weapon].id, q = FEEL.FEEL[id];
    if (was.weapon !== p.weapon) { was.weapon = p.weapon; was.reload = was.r = was.cool = 0; A.play(q.swap); }
    // 장전: 탄창을 빼고, 끼우고, 마지막에 철컥. 손동작이 그 자리에 올 때 소리가 난다
    if (p.reloadT > was.reload + 1e-4) { was.total = p.reloadT; was.r = 0; }
    if (was.reload > 0 || p.reloadT > 0) { const r = p.reloadT > 0 ? 1 - p.reloadT / was.total : 1; if (alive) for (const s of FEEL.passed(id, was.r, r)) { A.play(s.name); if (s.last) { feel.snap(); buzz(FEEL.RUMBLE.rack); } } was.r = p.reloadT > 0 ? r : 0; }
    was.reload = p.reloadT;
    // 큰 무기는 다시 쏠 수 있게 된 순간을 알린다
    if (q.ready && was.cool > 0 && p.cool <= 0 && p.reloadT <= 0 && p.ammo[p.weapon] > 0 && alive) A.play('ready'); was.cool = p.cool;
    if (was.over > 0 && !(g.over_ > 0)) A.play('overend'); was.over = g.over_ || 0;
    if (trigger && !was.trigger && alive && p.ammo[p.weapon] <= 0) { A.play('empty'); feel.dry(); guns.dry(); buzz(FEEL.RUMBLE.dry); }
    was.trigger = trigger;
    for (const w of was.wells) if (w.t <= 0) { battle.implode(w); src = w; A.play('implode'); src = null; }
    was.wells = g.wells.slice();
  }

  /* 음악에 지금 상황을 알린다. 곡과 세기는 fps-sound.js 가 고르고, 웨이브의 시작과 끝에는 짧은 가락을 얹는다 */
  const heard = { game: null, wave: 0, fight: false };
  function score() {
    SND.follow(SND.direct(g, { demo, open: ui.open, paused })); if (demo || g.over) return;
    if (heard.game !== g) { SND.silence(); Object.assign(heard, { game: g, wave: g.wave, fight: false }); }
    if (g.wave > heard.wave) SND.cue('wave'); heard.wave = g.wave;
    const fight = g.queue.length + g.enemies.length > 0; if (heard.fight && !fight) SND.cue('clear'); heard.fight = fight;
  }

  /* ---------------- 동기화 & 렌더 ---------------- */
  function sync(dt) {
    cine.see(dt, (v) => battle.sync(v)); feel.update(dt); tickSoon(dt); lastT = Math.max(0, lastT - dt);
    // 발소리와 착지음
    const gp = g.p, walked = Math.hypot(gp.x - stepX, gp.z - stepZ);
    stepX = gp.x; stepZ = gp.z;
    if (!gp.dead && gp.y <= 0.01) {
      if (inAir) A.play('land');
      stride += walked < 2 ? walked : 0;
      if (stride > 2.1) { stride = 0; A.play('step'); }
    }
    inAir = gp.y > 0.3 || (inAir && gp.y > 0.01);
  }

  const from = { x: 0, y: 0, z: 0 }; // 한 걸음 전의 내 자리
  function draw(dt, moving) {
    const p = g.p;
    shake = Math.max(0, shake - dt * 2.2);
    const sh = shake * 0.12 * setting('shake', 1), calm = setting('flash', false);
    shock = Math.max(0, shock - dt * 3.5);
    pulseA = Math.max(0, pulseA - dt * 0.9);
    if (bloom) if (photo.on) bloom.effect(0, null, 0); else bloom.effect(calm ? 0 : shock * 0.07, hurtA > 0 ? S.colors().warn : pulseA > 0 ? pulseC : null, (hurtA > 0 ? hurtA : pulseA) * (calm ? 0.35 : 0.8));
    // 규칙은 1초에 60번 나아간다. 더 자주 그리는 화면에서도 걸음이 끊겨 보이지 않게 앞 걸음과 이번 걸음 사이를 잇는다
    const mid = !demo && Math.hypot(p.x - from.x, p.z - from.z) < 1 ? Math.max(0, 1 - acc * 60) : 0, back = (k) => p[k] + (from[k] - p[k]) * mid;
    camera.position.set(back('x') + (Math.random() - 0.5) * sh, (p.dead ? 0.5 : back('y') + 1.7) + (Math.random() - 0.5) * sh, back('z'));
    // 화면 반동은 보는 방향 그대로 앞뒤로 밀리고 기울 뿐이라, 조준선이 가리키는 곳은 변하지 않는다
    const jolt = p.dead ? 0 : setting('shake', 1); camera.rotation.set(p.pitch + (p.dead ? 0.3 : 0), p.yaw, p.dead ? 0.35 : -input.mx * 0.012 + feel.cam.roll * jolt); camera.translateZ(feel.cam.push * jolt);
    if (demo) titleCam(); else if (fell()) { const t = 2.3 - Math.max(0, ending.t); camera.position.set(4.6 - t * 0.3, 2.1 + t * 0.15, F.CORE_Z - 10.5 + t * 0.35); camera.rotation.set(0.12, Math.PI - 0.42 + t * 0.02, 0); } else if (rise()) dawnCam(); cine.pose(camera); if (photo.on) photo.pose(camera); const gs = cine.game || g; // 연출 장면이 도는 동안에는 그쪽 카메라와 그쪽 판
    camera.updateMatrixWorld(); VIEW.lift(scene); world.update(dt, gs.stage, camera.position.z); VIEW.fall(scene, gs, dt, calm); // 작전의 어둠은 전장의 빛을 갱신한 뒤에 덮는다
    // 그림자가 걸을 때마다 떨리지 않도록 2m 단위로 옮긴다
    const sa = world.sunAt(), sx = Math.round((cine.view ? cine.cam.x : photo.on ? photo.at.x : p.x) / 2) * 2, sz = Math.round((cine.view ? cine.focus() : photo.on ? photo.at.z : p.z) / 2) * 2; sun.position.set(sx + sa[0], sa[1], sz - 14 + sa[2]); sun.target.position.set(sx, 0, sz - 14);

    const w = F.WEAPONS[p.weapon], tier = p.evo && p.evo[w.id] || F.weaponTier(g); // 진화한 무기는 모양이 달라진다
    if (!guns.has(w.id, tier)) guns.set(w.id, tier);
    guns.update({ dt, time, moving, sprint: input.sprint, firing: input.fire, aim: zoom, reloadT: p.reloadT, ammo: p.ammo[p.weapon] / F.magSize(g, p.weapon), side: input.mx, yaw: p.yaw, pitch: p.pitch, y: p.y, narrow: vCamera.aspect < 1, dead: p.dead > 0 || demo || fell() || rise() || cine.view || photo.on });
    if (muzzle.visible) {
      const m = muzzle.userData, k = m.t / m.life, size = m.size * (m.pull ? 0.35 + k * 0.9 : 1.25 - k * 0.35); guns.root.updateMatrixWorld(); muzzle.position.set(...guns.pose.tip).applyMatrix4(guns.root.matrixWorld);
      muzzle.scale.set(size * m.wide, size, 1); muzzle.material.opacity = Math.min(1, k * 1.6); flashLight.position.copy(muzzle.position); flashLight.position.y += 0.06; flashLight.position.z += 0.1;
      muzzle.userData.t -= dt; if (muzzle.userData.t <= 0 || p.dead) muzzle.visible = false;
    }
    flashLight.intensity = Math.max(0, flashLight.intensity - dt * muzzle.userData.fade);

    battle.update(dt);
    muzzleLight.intensity = Math.max(0, muzzleLight.intensity - dt * muzzle.userData.fade); boomLight.intensity = Math.max(0, boomLight.intensity - dt * 24);
    guns.cover(vCamera); renderer.setClearColor(scene.fog.color, 1);
    // 그림자는 두 장면에 한 번만 다시 그린다(PC 의 가장 높은 단계는 매번). 움직임은 눈에 띄지 않고 부담이 절반이 된다
    { const sm = renderer.shadowMap; odd = !odd; if (!touch && (!auto() || grade.at === grade.top)) sm.autoUpdate = true; else { sm.autoUpdate = false; if (odd || !sun.shadow.map) sm.needsUpdate = true; } }
    renderer.info.reset();
    if (high && bloom) bloom.render(scene, camera, vScene, vCamera);
    else { renderer.setRenderTarget(null); renderer.clear(); renderer.render(scene, camera); renderer.clearDepth(); renderer.render(vScene, vCamera); }
    overlay(dt);
  }

  let odd = false; const v3 = new T.Vector3();
  function project(x, y, z) {
    v3.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
    if (v3.z > -0.3) return null;
    v3.applyMatrix4(camera.projectionMatrix);
    return { x: (v3.x + 1) / 2 * window.innerWidth, y: (1 - v3.y) / 2 * window.innerHeight };
  }
  const SIGNS = [['burnT', '#ff8a2a', '▲'], ['chillT', '#7fd8ff', '◆'], ['mark', '#ffd24a', '●']], fonts = new Map(), fontOf = (px, weight, ui) => { const k = px * 1e4 + weight + ui; let f = fonts.get(k); if (!f) { if (fonts.size > 99) fonts.clear(); fonts.set(k, f = `${weight} ${Math.round(px * ui)}px ${LANG.font}`); } return f; };
  function overlay(dt) {
    const x = octx, W = window.innerWidth, H = window.innerHeight, p = g.p, cx = W / 2, cy = H / 2;
    x.clearRect(0, 0, W, H); x.textAlign = 'center'; const quiet = fading() || rise() || cine.hide || photo.on; $('hud').style.visibility = quiet ? 'hidden' : ''; if (quiet) return;
    if (demo) return;
    const col = S.colors(), ui = S.get('uiScale'), font = (px, weight) => fontOf(px, weight || 900, ui);
    const ink = (t, px, py, tone) => { x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,.8)'; x.strokeText(t, px, py); x.fillStyle = tone; x.fillText(t, px, py); }; // 밝은 불꽃 위에서도 읽히게 테두리를 두른다
    words.tick(dt); const label = (px, py, sign, name, tone) => { const t = sign + ' ' + name; x.font = font(12); ink(words.tag(px, py, t, 12 * ui) ? t : sign, px, py, tone); }; // 이름표가 겹치면 기호만 남긴다
    for (const e of g.enemies) {
      if (e.under) continue; // 땅속에 있는 적
      // 장막충은 먼저 노려야 하므로 늘 이름표를 띄운다
      if (F.ENEMIES[e.type].veil) { const n = project(e.x, e.y + e.h * 1.55, e.z); if (n) label(n.x, n.y, '◈', F.nameOf(e), '#c8b0ff'); }
      if (e.type === 'boss' || (e.hp >= e.max && !e.elite)) continue; // 거대 개체의 체력은 위쪽 막대에 있다
      const s = project(e.x, e.y + e.h * 1.25, e.z); if (!s) continue;
      const d = Math.hypot(e.x - p.x, e.z - p.z), bw = Math.max(22, Math.min(70, 500 / d));
      x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(s.x - bw / 2 - 1, s.y - 1, bw + 2, 6); x.fillStyle = col.enemy; x.fillRect(s.x - bw / 2, s.y, bw * e.hp / e.max, 4);
      // 불, 냉기, 표식. 색을 가리지 못해도 알 수 있게 모양을 달리한다
      if (d < 45 && (e.burnT > 0 || e.chillT > 0 || e.mark > 0)) { let i = 0; x.font = font(9); for (const [k, tone, sign] of SIGNS) if (e[k] > 0) { x.fillStyle = tone; x.fillText(sign, s.x - bw / 2 + 4 * ui + i++ * 10 * ui, s.y + 5 + 9 * ui); } }
      if (e.elite && d < 45) label(s.x, s.y - 4, '★', e.scout ? ko('정찰체') : F.ELITES[e.elite].name, F.ELITES[e.elite].color);
    }
    for (const a of g.allies) { const s = project(a.x, 2.3, a.z); if (s && a.hp < a.max) { x.fillStyle = col.ally; x.fillRect(s.x - 14, s.y, 28 * a.hp / a.max, 3); } }
    for (const t of words.place(project, ui)) { x.globalAlpha = t.alpha; x.font = font(t.px); ink(t.text, t.x, t.y, t.color); } x.globalAlpha = 1;
    VIEW.tags(x, g, project, font, col, ui);
    // 적 탑/둥지 방향 표시
    goalMark(x, W, cy, font, ui);
    // 조준점
    if (!p.dead) {
      const arm = F.arm(g, p.weapon); feel.draw(x, cx, cy, { id: F.WEAPONS[p.weapon].id, gap: 6 + arm.spread * 260, flare: arm.flat ? 1 : arm.flare, cool: p.cool / F.WEAPONS[p.weapon].rate, reload: p.reloadT > 0 ? was.r : 0, over: g.over_ > 0, accent: col.ally, own: ownSight, still: still || !(setting('shake', 1) > 0) });
      if (p.reloadT > 0) { x.font = font(14, 700); ink(ko('재장전 중'), cx, cy + 36 + 14 * ui, '#ffd24a'); }
    }
    // 피격 방향 & 비네트
    for (let i = hurtDirs.length - 1; i >= 0; i--) {
      const h = hurtDirs[i]; h.t -= dt; if (h.t <= 0) { hurtDirs.splice(i, 1); continue; }
      const dx = h.x - p.x, dz = h.z - p.z, rx = dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw), fz = -dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw), a = Math.atan2(rx, fz) - Math.PI / 2;
      x.globalAlpha = h.t; x.strokeStyle = col.warn; x.lineWidth = 7; x.beginPath(); x.arc(cx, cy, 70, a - 0.35, a + 0.35); x.stroke(); x.globalAlpha = 1;
    }
    hurtA = Math.max(0, hurtA - dt * 2);
    // 번쩍임 줄이기: 점멸 대신 옅은 테두리를 그대로 둔다
    const calm = S.get('flash'), low = p.hp < p.max * 0.3 && !p.dead ? (calm ? 0.25 : 0.35 + Math.sin(time * 6) * 0.15) : 0, a = Math.max(hurtA * (calm ? 0.2 : 0.55), low);
    if (a > 0) { const r = x.createRadialGradient(cx, cy, Math.min(W, H) * 0.3, cx, cy, Math.max(W, H) * 0.65); r.addColorStop(0, col.warn + '00'); r.addColorStop(1, col.warn); x.globalAlpha = a; x.fillStyle = r; x.fillRect(0, 0, W, H); x.globalAlpha = 1; }
  }

  /* ---------------- HUD ---------------- */
  // 가야 할 곳: 화면 밖이면 조준점에서 조금 떨어진 그쪽에 화살표로 알린다
  function goalMark(x, W, cy, font, ui) {
    const p = g.p, goal = HUD.goal(g);
    if (!goal || p.dead) return;
    const s = project(goal.x, goal.y, goal.z), dx = goal.x - p.x, dz = goal.z - p.z, right = dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw) > 0, text = `${goal.name} ${Math.round(Math.hypot(dx, dz))}m`;
    const off = Math.min(240, W * 0.2), put = (t, px, py) => { x.strokeText(t, px, py); x.fillText(t, px, py); };
    x.font = font(15); x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,.7)'; x.fillStyle = '#ffd24a';
    if (s && s.x > 60 * ui && s.x < W - 60 * ui) { if (!goal.away) put('▼ ' + text, s.x, Math.max(HUD.bottom + 24, Math.min(cy + 40, s.y))); return; }
    x.textAlign = right ? 'right' : 'left'; put(right ? text + ' ▶' : '◀ ' + text, W / 2 + (right ? off : -off), cy - 18); x.textAlign = 'center';
  }
  let stepX = 0, stepZ = 0, stride = 0, inAir = false;
  let choiceShown = null;
  function showChoice() {
    const want = g.over ? null : g.choice;
    if (choiceShown === want) return;
    choiceShown = want;
    if (!want) { if (ui.open === 'choice') { ui.show(null); lock(); } return; }
    unlock(); hadLock = false; release(); ui.choice(g); // 느린 기기에서 잠금이 늦게 풀려도 카드를 고른 뒤 멈춤 화면이 뜨지 않게
  }
  function pickCard(i) {
    const b = $('cards').children[i];
    if (!g || !g.choice || !b || b.disabled) return;
    F.choose(g, i); A.play('build'); showChoice();
  }
  function reroll() {
    if (!g || $('reroll').disabled || !META.reroll(F, g)) return;
    g.rerolled = true; A.play('swap'); showChoice();
  }

  /* ---------------- 입력 ---------------- */
  let locked = false, dragLook = null, mouseHeld = false;
  const canvas = $('game'), fighting = () => live() && !paused && !g.choice && !g.over && !cine.hold;
  // Esc 로 푼 직후에는 브라우저가 1초 남짓 다시 잠그지 못하게 하므로 한 번 더 시도한다
  function lock(again) {
    if (touch || K.usePad || !live() || g.over) return;
    const retry = () => { if (!again) setTimeout(() => { if ((fighting() || cine.hold) && !locked) lock(true); }, 1400); };
    try { const r = canvas.requestPointerLock && canvas.requestPointerLock(); if (r && r.catch) r.catch(retry); } catch (e) { /* 잠금 불가: 끌어서 조준 */ }
  }
  function unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  function release() { mouseHeld = false; input.fire = false; input.jump = false; stick.x = stick.y = 0; fireId = null; jumpQ = dashQ = fireQ = false; }
  function look(dx, dy, k, help) { // help: 조준 보조를 받는 장치
    if (!live() || paused || g.choice || g.over || cine.hold) return;
    const s = k * S.get('sens') * (help ? AIM.drag(F, g, aid()) : 1);
    g.p.yaw -= dx * s; g.p.pitch = Math.max(-1.25, Math.min(1.25, g.p.pitch - dy * s * (S.get('invertY') ? -1 : 1)));
  }
  let hadLock = false;
  document.addEventListener('pointerlockchange', () => {
    locked = document.pointerLockElement === canvas;
    if (locked && !fighting() && !cine.hold) { unlock(); return; } // 카드나 결과가 뜬 뒤에 늦게 걸린 잠금은 푼다 (커서가 사라진다)
    if (locked) hadLock = true;
    else if (hadLock && live() && !g.over && !g.choice && !paused) togglePause(); // Esc
  });
  // 일부 브라우저는 잠금 직후 큰 값을 한 번 보내 시점이 튀므로 버린다
  document.addEventListener('mousemove', (e) => { if (locked && Math.abs(e.movementX) < 300 && Math.abs(e.movementY) < 300) look(e.movementX, e.movementY, 0.0022); });
  // pointerdown 은 두 번째 단추를 알려 주지 않으므로(정조준한 채 사격) 단추마다 오는 mousedown 을 쓴다
  canvas.addEventListener('mousedown', (e) => {
    if (!live()) return;
    if (e.button === 2) { zoom = true; return; }
    if (e.button !== 0) return;
    if (!locked) { lock(); dragLook = { x: e.clientX, y: e.clientY }; }
    mouseHeld = fireQ = true;
  });
  window.addEventListener('mouseup', (e) => { if (e.button === 2) zoom = false; else if (e.button === 0) { mouseHeld = false; dragLook = null; } });
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !locked && dragLook) { look(e.clientX - dragLook.x, e.clientY - dragLook.y, 0.005); dragLook = { x: e.clientX, y: e.clientY }; } });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  let zoom = false;
  function cycle(dir) { const L = F.SLOTS, at = L.indexOf(g.p.weapon); for (let n = 1; n < L.length; n++) if (F.switchWeapon(g, L[(at + dir * n + L.length * 4) % L.length])) break; }
  // 트랙패드와 고해상도 휠은 한 번 굴려도 여러 번 알리므로 한 칸씩만 넘긴다
  let wheelAt = 0;
  window.addEventListener('wheel', (e) => { if (!fighting() || Math.abs(e.deltaY) < 1 || e.timeStamp - wheelAt < 110) return; wheelAt = e.timeStamp; cycle(e.deltaY > 0 ? 1 : -1); }, { passive: true });
  // 누르고 있는 키는 늘 기억한다: 카드를 고른 뒤에도 누르던 방향으로 계속 달린다
  // 맥은 Command 를 누른 동안 다른 키를 뗀 것을 알려 주지 않으므로 함께 지운다
  window.addEventListener('keyup', (e) => { if (/^(Meta|OS)/.test(e.code)) K.down.clear(); K.down.delete(e.code); });
  window.addEventListener('keydown', (e) => {
    if (!live() || e.ctrlKey || e.metaKey) return;
    const c = e.code, id = K.idOf(c);
    if (!paused && !g.choice && !g.over && (id || c === 'Space' || c === 'Tab')) e.preventDefault();
    K.down.add(c);
    if (e.repeat) return;
    if (g.choice) { const n = ['Digit1', 'Digit2', 'Digit3'].indexOf(c); if (n >= 0) pickCard(n); else if (c === 'Digit4') reroll(); return; }
    if (ui.open && ui.open !== 'pause') return; // 일시정지에서 연 다른 창
    if (id === 'pause') { if (!g.over) { e.preventDefault(); togglePause(); } return; }
    if (!paused && !g.over) act(id);
  });
  function act(id) {
    if (!id) return;
    if (id === 'weaponNext' || id === 'weaponPrev') { cycle(id === 'weaponNext' ? 1 : -1); return; }
    if (id === 'last') { if (!F.switchWeapon(g, g.p.last)) cycle(1); return; }
    if (id === 'dash') { dashQ = true; return; }
    if (id === 'jump') { jumpQ = true; return; } // 화면이 느릴 때 짧게 누른 점프도 놓치지 않는다
    if (id === 'skip') { skip(); return; }
    if (id === 'depot') { if (F.shopOpen(g)) openDepot(); else if (K.usePad && HUD.guide.view(g)) skip(); else A.play('deny'); return; } // 패드는 남는 단추가 없어 상점이 닫혔을 때 BACK 으로 안내를 건너뛴다
    if (id === 'reload') F.reload(g);
    else if (id === 'nade') F.grenade(g);
    else if (id === 'ult') { if (!F.ultimate(g)) A.play('deny'); }
    else if (id === 'build') { if (!F.build(g)) A.play('deny'); }
    else if (id.startsWith('shop')) { if (!F.buy(g, Number(id[4]) - 1)) A.play('deny'); }
    else if (/^w[1-6]$/.test(id)) F.switchWeapon(g, F.SLOTS[Number(id[1]) - 1]);
  }
  // 정비소: 일시정지처럼 전투를 멈추고 연다
  function openDepot() { if (!fighting() || !F.shopOpen(g)) return; paused = true; release(); unlock(); hadLock = false; ui.depot(g); }
  function skip() { if (live() && HUD.guide.view(g)) { HUD.guide.skip(g); A.play('swap'); guideDone(); } }
  // 기본 조작을 다 해 봤으면 다음 판부터는 안내하지 않는다
  function guideDone() { if (S.get('guide') && !HUD.guide.early) S.set('guide', false); }
  function guideOff() { HUD.guide.end(g); S.set('guide', false); togglePause(); }
  // 다른 창이나 전화로 넘어가면 손을 뗀 신호가 오지 않으므로 모두 놓은 것으로 치고 멈춘다
  window.addEventListener('blur', () => { K.down.clear(); release(); letGo(); zoom = padAim = false; dragLook = null; if (cine.hold) cine.clear(); if (fighting()) togglePause(); });

  /* 게임패드: 마지막으로 만진 장치에 맞춰 안내를 바꾼다 */
  const stale = new Set(); // 메뉴에서 누른 단추는 뗄 때까지 전투 동작으로 치지 않는다
  let ps = null, padRun = false, padAim = false, jolt = 0;
  const padHeld = (id) => K.usePad && !!ps && ps.held.has(id) && !stale.has(id);
  function usePad(on) {
    if (K.usePad === on) return;
    K.usePad = on; document.body.classList.toggle('pad', on); padRun = false;
    if (!on && padAim) { padAim = false; zoom = false; }
    if (on) A.init();
    keyLabels();
  }
  window.addEventListener('keydown', () => usePad(false), true);
  window.addEventListener('pointerdown', () => usePad(false), true);
  window.addEventListener('mousemove', (e) => { if (Math.hypot(e.movementX, e.movementY) > 4) usePad(false); });
  function readPad(dt, running) {
    const prev = ps; ps = pad.poll();
    if (prev && prev.connected && !ps.connected) {
      if (!K.usePad) return;
      usePad(false); ui.toast(ko('게임패드 연결이 끊겼습니다'));
      if (running) togglePause();
      return;
    }
    if (Object.keys(ps.raw).length || Math.max(Math.hypot(ps.move.x, ps.move.y), Math.hypot(ps.look.x, ps.look.y)) > 0.4) usePad(true);
    if (!K.usePad || !ps.connected) return;
    if (cine.pad(ps.raw, prev && prev.raw) || ui.padMenu(ps, prev)) { for (const id of ps.held) stale.add(id); return; }
    for (const id of stale) if (!ps.held.has(id)) stale.delete(id);
    if (!running) return;
    look(ps.look.x, ps.look.y * 0.75, 2.8 * dt * (zoom ? 0.5 : 1), true);
    if (padAim !== padHeld('aim')) zoom = padAim = !padAim;
    if (Math.hypot(ps.move.x, ps.move.y) < 0.5) padRun = false; // 달리기는 한 번 누르면 멈출 때까지
    for (const id of ps.pressed) { if (id === 'sprint') padRun = true; else if (id === 'pause') { togglePause(); return; } else act(id); }
  }
  // 화면이 크게 흔들릴 때 손에도 전한다. 흔들림 설정이 0이면 울리지 않는다
  function rumble() {
    if (shake > jolt + 0.1 && K.usePad && S.get('shake') > 0) pad.rumble(Math.min(1, 0.25 + shake * 0.6) * S.get('shake'), 90 + 150 * Math.min(1, shake));
    jolt = shake;
  }

  // 터치
  const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
  let lookId = null, lx = 0, ly = 0, fireId = null; // 손가락마다 하는 일: 이동(stick.id), 조준(lookId), 사격(fireId)
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    e.preventDefault();
    if (e.clientX < window.innerWidth * 0.42 && stick.id === null) { stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; const s = $('stick'); s.hidden = false; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; }
    else if (lookId === null) { lookId = e.pointerId; lx = e.clientX; ly = e.clientY; }
  });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerId === stick.id) {
      const dx = (e.clientX - stick.ox) / 50, dy = (e.clientY - stick.oy) / 50, m = Math.max(1, Math.hypot(dx, dy));
      stick.x = dx / m; stick.y = dy / m;
      $('stick').firstElementChild.style.transform = `translate(${stick.x * 36}px,${stick.y * 36}px)`;
    } else if (e.pointerId === lookId) { look(e.clientX - lx, e.clientY - ly, 0.0058, true); lx = e.clientX; ly = e.clientY; }
  });
  function letGo() { stick.id = lookId = fireId = null; stick.x = stick.y = 0; $('stick').hidden = true; $('stick').firstElementChild.style.transform = ''; }
  const endTouch = (e) => {
    if (e.pointerId === stick.id) { const look = lookId, fire = fireId; letGo(); lookId = look; fireId = fire; }
    if (e.pointerId === lookId) lookId = null;
    if (e.pointerId === fireId) fireId = null;
  };
  window.addEventListener('pointerup', endTouch); window.addEventListener('pointercancel', endTouch);
  const hold = (id, down, up) => {
    const b = $(id);
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (live() && !paused) down(e); });
    if (up) for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, up);
  };
  // 사격 버튼은 누른 채 끌면 조준도 된다
  hold('fireBtn', (e) => { fireId = e.pointerId; fireQ = true; if (lookId === null) { lookId = e.pointerId; lx = e.clientX; ly = e.clientY; } try { $('fireBtn').releasePointerCapture(e.pointerId); } catch (x) { /* 무시 */ } });
  let jumpQ = false, dashQ = false, fireQ = false; // 다음 계산 때 한 번 쓰는 입력
  hold('jumpBtn', () => { jumpQ = true; }); hold('dashBtn', () => { dashQ = true; });
  for (const [id, does] of [['reloadBtn', 'reload'], ['nade', 'nade'], ['ult', 'ult'], ['buildBtn', 'build'], ['skip', 'skip']]) hold(id, () => act(does));
  document.querySelectorAll('.wp').forEach((b, i) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (live()) F.switchWeapon(g, F.SLOTS[i]); }));

  F.SHOP.forEach((it, i) => {
    const b = document.createElement('button');
    b.innerHTML = `<i></i>${it.name}<em>${it.cost}◆</em>`;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (live() && !paused && !F.buy(g, i)) A.play('deny'); });
    $('shop').appendChild(b);
  });
  { const b = document.createElement('button'); b.className = 'open'; b.innerHTML = `<i></i>${ko('정비소')}<em>${ko('강화')}</em>`; b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (live()) act('depot'); }); $('shop').appendChild(b); }

  // 조준이 적에게 닿으면 자동 사격 (터치 기본)
  function onTarget() {
    const p = g.p, d = F.aimDir(p.yaw, p.pitch), ox = p.x, oy = p.y + 1.7, oz = p.z;
    const near = (x, y, z, r, max) => { const t = (x - ox) * d.x + (y - oy) * d.y + (z - oz) * d.z; return t > 0 && t < max && Math.hypot(x - ox - d.x * t, y - oy - d.y * t, z - oz - d.z * t) < r; };
    const max = Math.min(F.arm(g, p.weapon).range || 60, F.wallDist(g, { x: ox, y: oy, z: oz }, d)); // 바위에 가린 적에게는 쏘지 않는다
    return g.enemies.some((e) => !e.under && near(e.x, e.y + e.h * 0.55, e.z, e.r * 1.1, max)) || (g.tower.open && [2, 5, 8].some((y) => near(0, y, g.tower.z, 2.6, max)));
  }

  // 휴대폰과 게임패드: 쏘는 동안 조준점 근처의 적에게 부드럽게 끌어당긴다
  const aid = () => AIM.POWER[S.get('assist')];
  function aimAssist(dt) { const q = AIM.pull(F, g, dt, aid()); if (q) { g.p.yaw += q.yaw; g.p.pitch += q.pitch; } }

  let trigger = false; // 직접 당긴 방아쇠 (자동 사격 제외)
  function readInput() {
    input.mx = K.held('right') - K.held('left') + stick.x + (K.usePad && ps ? ps.move.x : 0);
    input.mz = K.held('forward') - K.held('back') - stick.y - (K.usePad && ps ? ps.move.y : 0);
    input.sprint = K.held('sprint') || stick.y < -0.95 || padRun;
    input.jump = K.held('jump') || jumpQ || padHeld('jump');
    input.dash = K.held('dash') || dashQ;
    const tap = fireQ; jumpQ = dashQ = fireQ = false;
    // 중력닻은 장이 살아 있는 동안 자동 사격으로 낭비하지 않는다
    const spent = F.WEAPONS[g.p.weapon].anchor && (g.wells.length || g.shots.some((s) => s.kind === 'anchor'));
    trigger = mouseHeld || tap || fireId !== null || K.held('fire') || padHeld('fire');
    input.fire = trigger || (S.get('autoFire') && !spent && onTarget());
  }

  /* ---------------- 흐름 ---------------- */
  const live = () => !!g && !demo; // 첫 화면의 배경 전투는 조작·기록 대상이 아니다
  let gameNo = 0;
  // 앞 판의 물체를 치우고 새 판의 장면을 준비한다
  function enter(next) {
    cine.clear(); g = next; g.seed0 = ++gameNo; applyMap();
    paused = false; choiceShown = null; acc = 0; shake = 0; shock = 0; pulseA = 0; feel.reset(); soon = []; lastT = 0; tag = null; words.clear(); hurtDirs.length = 0;
    battle.reset(g);
    HUD.reset();
    release();
  }
  // opt: {} 또는 { daily: '2026-12-25' }
  function start(opt) {
    if (!ok3d) return;
    settle(); fill(); lastStart = opt || {}; A.init(); // 소리는 누른 바로 그때 켜야 한다
    const next = ui.start(lastStart.daily ? lastStart : lastStart.op ? { op: lastStart.op, night: lastStart.night, seed: (Date.now() % 100000) + 1 } : { difficulty: ui.picked.difficulty, map: ui.picked.map, seed: (Date.now() % 100000) + 1 });
    ui.show(null); ready(next, () => begin(next));
  }
  const guided = () => !g.daily && (!g.op || !!g.op.def.guide); // 안내는 첫 작전과 자유 출격에서만 한다. 오늘의 작전은 모두 같은 조건이어야 한다
  function begin(next) {
    demo = false; view = next.mapKey; enter(next); $('hud').hidden = false;
    if (S.get('guide') && guided()) HUD.guide.begin(g); else HUD.guide.end(g);
    lock(); resize(); world.snap(); cine.curtain(320);
    const how = cine.begin(g, card(g), g.op ? ui.MAP.had(g.op.id) : 0), said = g.op && (how === 'full' || how === 'calm'); // 어디에 와서 무엇을 하는지 먼저 보여 준다. 이 동안 규칙의 시간은 흐르지 않는다
    if (!HUD.guide.on && !said) HUD.notice.push('wave', g.daily ? ko`오늘의 작전: ${g.daily.mutators.map((m) => m.name).join(' · ')}` : g.op ? g.op.def.goal : ko('적이 정면에서 옵니다. 코어를 지키세요'));
  }
  // 연출 장면에 크게 적는 글
  const card = (g) => ({ where: g.op ? ui.MAP.place(g.op.def) + (g.op.night ? ' · ' + ko('깊은 밤') : '') : g.daily ? ko('오늘의 작전') : ko('자유 출격'), name: g.op ? g.op.def.name : F.MAPS[g.mapKey].name, goal: g.op ? g.op.def.goal : ko('적의 방어탑을 부수며 둥지까지 나아가세요') });
  /* 전장은 옆에서 조금씩 짓는다(fps-world.js 의 load). 첫 화면에서는 지금 전장을 그리면서 짓고, 다 짓기 전에 출격하면 막대를 보여 주며 마저 짓는다 */
  let load = null; // { key, it: 짓는 일, then: 다 지으면 할 일(없으면 첫 화면을 새 전장으로 바꾼다) }
  function ready(next, then) {
    if (world.key === next.mapKey) { load = null; then(); return; }
    if (!load || load.key !== next.mapKey) load = { key: next.mapKey, it: world.load(next) };
    load.then = then; window.NF_LOAD.step(0, ko('전장을 준비하는 중')); $('load').style.zIndex = 80; $('load').hidden = false;
  }
  // 한 번에 ms 밀리초까지만 짓는다
  function pump(ms) {
    const end = performance.now() + ms, { it, then } = load; let q; do q = it.next(!!then); while (!q.done && q.value >= 0 && performance.now() < end);
    if (!q.done) { if (then) window.NF_LOAD.step(Math.abs(q.value)); return; }
    load = null; if (then) { $('load').hidden = true; then(); } else title();
  }
  /* 첫 화면: 병사와 포탑이 싸우는 전장을 카메라가 천천히 훑는다. 고른 전장이 아직 없으면 지금 전장을 보여 주며 짓는다 */
  let view = null; // 첫 화면에 보일 전장: 마지막으로 싸운 곳이나 지금 고르는 곳. 돌아올 때마다 다시 짓지 않게 한다
  function title() {
    g = null; demo = true; const want = view; load = world.key && world.key !== want ? { key: want, it: world.load({ mapKey: want, map: F.MAPS[want] }) } : null;
    const d = F.createGame({ map: load ? world.key : want, seed: 11 });
    d.p.dead = 1e9; d.p.z = -14; d.wave = 1; d.waveT = 0; for (const [i, lv] of [[0, 2], [1, 3], [3, 1]]) d.pads[i].lv = lv;
    guard.length = 0; for (const [i, at] of [[0.5, -4.4], [3.5, -8.2], [6.8, -11]].entries()) guard.push({ id: 90001 + i * 7, post: i, at, x: at[0], z: at[1], hp: 100, max: 100, cool: 0.3 * i, dir: Math.PI / 2, show: 5 + i * 2 });
    enter(d); $('hud').hidden = true;
    for (let i = 0; i < 60 * 14; i++) demoStep(1 / 60); // 이미 싸우고 있는 장면에서 시작한다
    g.ev.length = 0;
    world.snap();
  }
  const guard = []; // 첫 화면 앞에서 자리를 지키는 병사 셋. show 는 카메라까지의 거리로, 얼마나 곱게 그릴지 정한다
  function demoStep(dt) {
    g.choice = null; g.pendingLevels = 0; g.core.hp = g.core.max; g.p.dead = 1e9;
    if (g.wave >= 3 && !g.queue.length && g.enemies.length < 3) g.wave = 1;
    F.step(g, dt, {}); g.ev.length = Math.min(g.ev.length, 60);
    for (const a of guard) { if (!g.allies.includes(a)) g.allies.push(a); a.hp = a.max; a.x = a.at[0]; a.z = a.at[1]; }
  }
  /* 도감: 첫 화면의 전장에 고른 적이나 무기 하나만 세워 둔다. 도감을 닫으면 싸우던 첫 화면으로 돌아간다 */
  const stage = window.NF_CODEX.stage(F); let showing = null, rack = null;
  const codex = window.NF_CODEX.create({ $, F, A, num: (n) => Math.round(n).toLocaleString('en-US'), totals: () => F.totals(loadTotal()), scene: (q, mask) => { showing = [q, mask]; if (stage.g) stage.put(q, mask); } });
  const HALLS = ['codex', 'looks'], RIFLE = { ...window.NF_CODEX.arms(F)[0], sway: 0.44 }; // 겉모습 창에는 소총을 더 가까이 세운다
  function exhibit(dt) {
    if (!HALLS.includes(ui.open)) { if (stage.g) { stage.close(camera); if (rack) rack.hide(); showing = null; dressUp(); title(); } return demoStep(dt * 0.7); }
    if (!stage.g || stage.g !== g) { enter(stage.open(g.mapKey)); $('hud').hidden = true; stage.put(...showing); }
    if (K.usePad && ps) stage.drag += ps.look.x * dt * 0.4;
    stage.step(dt); const q = stage.q; if (q.gun) { rack = rack || window.NF_GUNS.display(scene); rack.show(q.gun, q.evo ? q.id : q.lv < 5 ? 1 : q.lv < 10 ? 2 : 3, q.size, showing[1]); rack.place(...stage.gun()); } else if (rack) rack.hide(); // 처음 손에 들어올 때의 단계로 보여 준다
  }
  for (const el of HALLS.map($)) { let x = 0; // 목록 밖을 끌면 세워 둔 것이 돈다
    el.addEventListener('pointerdown', (e) => { if (e.target === el) { stage.hold = true; x = e.clientX; el.setPointerCapture(e.pointerId); } });
    el.addEventListener('pointermove', (e) => { if (stage.hold) { stage.drag += (e.clientX - x) * 0.012; x = e.clientX; } });
    for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, () => { stage.hold = false; }); }
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function titleCam() {
    if (stage.g) { const w = window.innerWidth, h = window.innerHeight, r = $(HALLS.includes(ui.open) ? ui.open : HALLS[0]).firstElementChild.getBoundingClientRect(), tall = h > w; stage.cam(camera, w, h, { left: tall ? 0 : r.right / w, bottom: tall ? 1 - r.top / h : 0 }); return; }
    const t = still ? 0 : time * 0.06, tall = camera.aspect < 1;
    camera.position.set(-1 + Math.sin(t) * 4, 2.7 + Math.sin(t * 1.7) * 0.6, -1 + Math.cos(t * 0.8) * 4);
    camera.rotation.set(tall ? -0.3 : -0.02, (tall ? 0 : 0.3) - Math.sin(t) * 0.14, 0);
  }
  function togglePause() {
    if (cine.hold) cine.clear(); if (!live() || g.over || g.choice || (paused && lost)) return;
    paused = !paused; release();
    if (paused) { unlock(); hadLock = false; ui.pause(g); } else { ui.show(null); fill(); lock(); }
  }
  // 지금까지의 성과를 파편으로 정산한다. 여러 번 불러도 늘어난 만큼만 더한다
  const settle = () => (live() ? ui.edit((prof) => META.reward(F, prof, g)) : { shards: 0, lines: [] });
  // 누적 기록과 업적을 남기고, 새 업적의 보상을 준다: { fresh, bonus }
  function record() {
    const rec = F.record(loadTotal(), g); store.set('nf_total', JSON.stringify(rec.total)); told.total = rec.total;
    return { fresh: rec.fresh, met: rec.met, armed: rec.armed, bonus: ui.edit((prof) => META.claim(F, prof, rec.total.got)) };
  }
  // 작전의 별 조건을 채우거나 놓친 순간을 알린다. 이미 받은 별은 다시 말하지 않는다
  function starNews() {
    if (told.op !== g) Object.assign(told, { op: g, stars: [], had: ui.MAP.had(g.op.id) });
    for (const i of [1, 2]) { const q = OPS.star(g, i), now = q.lost ? 'lost' : q.type === 'up' && q.ok ? 'ok' : ''; if (!now || told.stars[i] || told.had >> i & 1) continue; told.stars[i] = now; if (now === 'ok') { HUD.notice.push('news', ko`별 조건 달성: ${q.text}`); A.play('star'); } else HUD.notice.push('tip', ko`별 하나를 놓쳤습니다: ${q.text}`); }
  }
  // 전투 중에 달성한 업적은 그 자리에서 알린다. 저장과 보상은 판이 끝날 때 한다
  const told = { game: null, total: null, ids: new Set(), t: 0 };
  function announce(dt) {
    if (told.game !== g) Object.assign(told, { game: g, total: loadTotal(), ids: new Set(), t: 1 });
    if ((told.t -= dt) > 0) return;
    told.t = 1;
    if (g.op) starNews(); for (const a of F.record(told.total, Object.assign({}, g)).fresh) if (!told.ids.has(a.id)) { told.ids.add(a.id); HUD.notice.push('news', ko`업적 달성: ${a.name}`); A.play('unlock'); }
  }
  // 도중에 그만둔 판도 누적 처치와 업적, 파편에 남긴다
  function drop() { if (!live() || g.over) return 0; settle(); return (g.paid || 0) + (g.t > 30 ? record().bonus.shards : 0); }
  function leave() {
    const n = drop(); if (n) ui.toast(ko`작전을 중단하고 파편 ${n}개를 받았습니다`);
    if (LANG.differs(S.get('lang'))) { window.location.reload(); return; }
    paused = false; unlock(); hadLock = false; title(); ui.show('menu'); cine.curtain();
  }
  function finish() {
    shown = g; unlock(); hadLock = false; release(); HUD.notice.clear(); // 끝난 판에 「왼쪽을 지키세요」 같은 안내가 남지 않게
    if (g.op && g.op.def.guide && g.over.win) S.set('guide', false); // 첫 작전을 깼으면 조작은 익힌 것이다
    const r = F.rating(g), pay = settle(), { fresh, met, armed, bonus } = record();
    if (bonus.count) { pay.shards += bonus.shards; pay.lines.push([ko`업적 보상 ${bonus.count}개`, bonus.shards]); }
    // 오늘의 작전은 조건이 달라 따로 기록한다
    const newBest = !g.daily && !g.op && r.score > (Number(store.get('nf_fps_score')) || 0);
    if (newBest) { store.set('nf_fps_score', r.score); store.set('nf_fps_best', `${r.grade} (${r.score}, ${g.diffKey})`); }
    ending = { g, t: g.core.hp <= 0 && !r.endless ? 2.3 : 0, show: () => ui.result({ g, rating: r, pay, fresh, met, armed, newBest }) }; ending.lost = ending.t > 0; // 코어를 잃었으면 등대의 불이 꺼지는 모습을, 이겼으면 내 등대의 불이 커지는 모습을 보여 준 뒤에 결과를 띄운다. 둘 다 아무 단추로 넘길 수 있다
    if (ending.lost) { const e = ending; cine.watch(() => { e.t = 0; e.show(); }); } else if (g.over.win && !(g.op && g.op.def.last)) cine.win(g, { where: g.op ? g.op.def.name : F.MAPS[g.mapKey].name, name: g.op ? ko('작전 성공') : ko('적 둥지를 파괴했습니다') }, ending.show); else ending.show();
    if (S.get('music') > 0.03) SND.end(r.win || r.endless ? 'win' : 'lose'); else A.play(r.win || r.endless ? 'win' : 'lose'); // 음악을 꺼 두었으면 짧은 효과음으로 알린다
    if (fresh.length) { const done = g; setTimeout(() => { if (g === done) A.play('unlock'); }, 2000); } // 결과 음악이 지나간 뒤 새 업적을 알린다
  }
  // 싸우다 다른 앱으로 넘어가면 그 판을 끝낸 셈 친 누적 기록을 맡겨 둔다. 돌아오면 버리고, 돌아오지 못한 채 닫혔으면 다음에 켤 때 찾아온다
  function bank(leaving) {
    if (leaving && !g.over && g.t > 30) { const was = loadTotal(), kept = g.recorded, { total } = F.record(was, g); g.recorded = kept; store.set('nf_left', JSON.stringify({ was, total })); } // 아직 끝난 판이 아니므로 적었다는 표시는 되돌린다
    else if (store.get('nf_left')) store.set('nf_left', '');
  }
  function unbank() { try { const q = JSON.parse(store.get('nf_left') || 'null'); if (q && q.total && JSON.stringify(q.was) === JSON.stringify(loadTotal())) store.set('nf_total', JSON.stringify(q.total)); } catch (e) { /* 깨진 것은 버린다 */ } if (store.get('nf_left')) store.set('nf_left', ''); }
  let shown = null; // 결과를 이미 보여 준 판
  // 마지막 작전에서 큰 등대가 켜지는 동안: 눈높이에서 떠올라 등대를 올려다본다
  const rise = () => !!(g.op && g.op.ember && (g.op.done > 0 || g.over && g.over.win)); // 이야기를 읽는 동안에도 켜진 등대가 뒤에 남는다
  function dawnCam() {
    const t = OPS.DAWN - Math.max(0, g.op.done), q = Math.min(1, t / (setting('flash', false) ? 0.01 : 2)), k = q * q * (3 - 2 * q), mix = (a, b) => a + (b - a) * k, c = camera.position, to = [-4 + t * 0.5, 8 + t * 1.1, -132 - t * 2.4];
    camera.position.set(mix(c.x, to[0]), mix(c.y, to[1]), mix(c.z, to[2])); const x = -20 - camera.position.x, y = 40 - camera.position.y, z = -232 - camera.position.z; camera.rotation.set(mix(g.p.pitch, Math.atan2(y, Math.hypot(x, z)) * 0.9), mix(g.p.yaw, Math.atan2(-x, -z)), 0);
  }
  let ending = { t: 0 }; const fell = () => ending.lost && ending.g === g && !!g.over, fading = () => fell() && ending.t > 0; // 마지막 장면이 도는 동안
  function goEndless() {
    if (!live() || !F.goEndless(g)) return;
    cine.clear(); shown = null; HUD.notice.clear(); ui.show(null); release(); lock();
  }

  function loadTotal() { try { return JSON.parse(store.get('nf_total') || 'null'); } catch (e) { return null; } }
  let due = 0; // 다음 장면을 그릴 때
  function frame(now) {
    requestAnimationFrame(frame);
    if (load && load.then) { last = now; pump(30); return; } // 막대가 화면을 가리는 동안에는 전장만 짓는다
    if (!g || (ui.open && now - last < 30 && !cine.telling && ui.open !== 'photo')) return; // 메뉴에서는 초당 30번이면 충분하다
    // 초당 60장이면 충분하다. 더 자주 그리는 화면에서는 건너뛰어 배터리와 발열을 아낀다. PC 에서 화질을 높음으로 고르면 화면이 낼 수 있는 만큼 그린다
    if (touch || S.get('quality') !== 'high') { if (now < due - 3) return; due = Math.max(due + 1000 / 60, now - 6); }
    const raw = Math.max(0, (now - last) / 1000 || 0), dt = Math.min(0.1, raw), t0 = performance.now(); last = now; // 전장을 다 지은 직후의 첫 장면은 시각이 앞설 수 있다. 시간이 거꾸로 흐르지 않게 한다
    countFps(raw);
    readPad(dt, !demo && !paused && !g.over && !g.choice && !cine.hold); photo.tick(dt, ui.open, live() && paused ? g : null, K.usePad ? ps : null, F.HALF + 3); cine.tick(Math.min(0.25, raw)); // 장면은 느린 기기에서도 제 길이대로 끝난다
    const running = !demo && !paused && !g.over && !g.choice && !cine.hold;
    time += dt;
    if (demo && !cine.on) exhibit(dt);
    if (running) {
      acc += U.pace(dt);
      while (acc >= 1 / 60 && !g.over && !g.choice) { acc -= 1 / 60; from.x = g.p.x; from.y = g.p.y; from.z = g.p.z; readInput(); if ((touch || K.usePad) && input.fire) aimAssist(1 / 60); F.step(g, 1 / 60, input); }
    } else acc = Math.min(acc, 1 / 60);
    if (running) { announce(dt); cues(dt, trigger); if (HUD.guide.step(g, dt)) { A.play('unlock'); guideDone(); } }
    events();
    lens += ((viewAngle() - (zoom ? 30 : 0) + (input.sprint && running ? 6 : 0)) - lens) * Math.min(1, dt * 12); camera.fov = cine.view ? cine.lens(viewAngle()) : lens + (demo ? 0 : feel.cam.fov * setting('shake', 1) * (zoom ? 0.5 : 1));
    camera.updateProjectionMatrix();
    if (fading() && (ending.t -= dt) <= 0) { cine.clear(); ending.show(); }
    sync(running || demo || fading() || cine.hide ? dt : 0); paint();
    draw(running || demo || g.choice || fading() || cine.hide ? dt : 0, running && g.p.y <= 0 && Math.hypot(input.mx, input.mz) > 0.1 ? 1 : 0);
    measure(t0); tune(raw, running); rumble(); prepare(running);
    score(); if (demo) return; if (cine.hold) return; // 카드와 안내는 장면이 끝난 뒤에
    showChoice();
    HUD.update(g, running ? dt : 0);
    if (g.over && shown !== g) finish();
  }

  // 틈틈이 다음에 쓸 모양을 만들어 둔다. 전투 중에는 당장 필요한 것만 드문드문 만들고, 총의 다음 단계와 가까운 적의 모양은 메뉴·카드·멈춤 화면에서 만든다
  let restT = 0;
  function prepare(fighting) {
    if (load) return pump(6);
    if (change && !change.ready && (!fighting || (!change.v && --restT < 0))) { restT = 5; const q = change.it.next(); if (q.done) change.ready = true; if (fighting) return; }
    if (fighting) { if (--restT < 0) { const end = performance.now() + 1.5; let more; do more = guns.refit() || world.prepare(true); while (more && performance.now() < end); if (!more) restT = 15; } return; }
    const end = performance.now() + 5, t = F.weaponTier(g), kit = window.NF_KIT, evos = (g.choice || []).filter((k) => k.weapon); // 카드에 나온 진화는 고르기 전에 만들어 둔다. 고르는 순간 멈칫하지 않게
    while (performance.now() < end && (guns.refit() || evos.some((k) => guns.prepare(k.id, k.weapon)) || kit.shapeNext(true) || world.prepare() || guns.prepare(t) || (t < 3 && guns.prepare(t + 1))));
  }

  // 색 구분 설정: 위험 표시와 적 탄환을 고른 색으로 칠한다
  const paint = () => { const c = S.colors(); battle.palette(S.get('palette') === 'normal' ? null : c); };
  let fpsN = 0, fpsT = 0;
  function countFps(raw) { fpsN++; fpsT += raw; if (fpsT >= 0.5) { $('fps').textContent = Math.round(fpsN / fpsT) + ' FPS'; fpsN = fpsT = 0; } }

  /* ---------------- 화질 ----------------
     자동은 실제 장면 시간에 맞춰 여러 단계를 오르내린다(fps-grade.js). 점 배율은 바로 바꾸고, 그림자·반사·빛 번짐을 켜고 끄는 일은 그 화질의 셰이더를 뒤에서 다 준비한 다음에 한다. 켜는 쪽은 눈에 띄므로 카드·멈춤·메뉴에서만 */
  const flags = (v) => { window.NF_KIT.high = v; renderer.shadowMap.enabled = v; sun.castShadow = v; coreLight.visible = boomLight.visible = v; };
  let change = null; // { v 바꿀 화질, it 준비하는 일, then 바꾼 뒤 할 일 }
  // 화질 v 의 셰이더를 준비한다. 지금 화면은 그대로 둔다
  function* variant(v) {
    const KIT = window.NF_KIT, env = v ? world.reflect() : null, swap = (on) => flags(on ? v : high), n = high; yield 0;
    for (const w of [KIT.compile(renderer, scene, camera, [scene, ...battle.samples(), ...KIT.samples()], env, swap), KIT.compile(renderer, vScene, vCamera, [vScene, guns.sample()], env, swap)]) for (let q = w.next(); !q.done; q = w.next()) { if (n !== high) return; yield q.value === 'wait' ? -0.5 : 0.5; }
  }
  function setTier(v) {
    change = null; if (high === v) return; high = v; if (v) world.reflect(); flags(v); world.setQuality(v); if (!v && sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    for (const s of [scene, vScene]) s.traverse((o) => { const m = o.material; if (m && (m.isMeshStandardMaterial || m.isMeshPhongMaterial)) m.needsUpdate = true; });
  }
  // 고른 화질에 맞춘다. 설정에서 바꾼 것은 기다리지 않고 바로 바꾼다
  function applyQuality() { if (!renderer || !ok3d) return; change = null; setTier(auto() ? grade.step.high : S.get('quality') !== 'low'); resize(); }
  // 자동 화질: 옮기고 싶은 단계가 있으면 옮긴다
  function tune(dt, fight) {
    if (!auto() || document.hidden || load) return; const i = grade.tick(dt, fight, busy); if (i === grade.at) return;
    const v = grade.steps[i].high; if (v === high) { change = null; busy.gpu = 0; grade.set(i); store.set('nf_grade', String(i)); resize(); return; }
    if (!change || change.v !== v) change = { v, it: variant(v), ready: false }; if (change.ready && (!v || !fight)) { busy.gpu = 0; grade.set(i); store.set('nf_grade', String(i)); setTier(v); resize(); }
  }
  // 기기가 받는 부담: 자바스크립트 시간과, 그리기를 맡긴 뒤 다 끝날 때까지의 시간(ms). 가끔씩만 잰다
  const busy = { cpu: 0, gpu: 0 }; let busyT = 0;
  function measure(t0) {
    busy.cpu += (performance.now() - t0 - busy.cpu) * 0.1; if (--busyT > 0 || !auto() || !booted || !renderer.getContext().fenceSync) return; busyT = 20;
    const done = window.NF_KIT.fence(renderer), at = grade.at, poll = () => { const t = performance.now() - t0; if (!done() && t < 90) { setTimeout(poll, 1); return; } if (at === grade.at) busy.gpu = busy.gpu ? busy.gpu + (t - busy.gpu) * 0.4 : t; }; setTimeout(poll, 1);
  }

  /* ---------------- 메뉴 연결 ---------------- */
  // 고른 겉모습: 총 외장 색과 조준점. 능력에는 영향이 없다
  function dressUp(k) { if (k) { if (guns) guns.dress(k); return; } const id = ui.MAP.wear('sight').id; ownSight = id === 'plain' ? null : (x, ...at) => SIGHT(x, id, ...at); if (guns) guns.dress(ui.MAP.wear('paint')); }
  let mapT = 0;
  const ui = U.create({
    F, META, S, A, K, PAD: window.NF_PAD, touch, store, totals: loadTotal,
    on: {
      codex, start, fit(kind, i) { const ok = kind === 'd' ? F.refit(g, i) : F.buy(g, i); A.play(ok ? 'build' : 'deny'); }, again: () => start(lastStart), dress: dressUp, model(ask) { if (ask) return demo; showing = [RIFLE, false]; if (stage.g) stage.put(...showing); return demo; }, resume: togglePause, quit: leave, redo: () => { drop(); start(lastStart); }, endless: goEndless, reload: () => location.reload(), shoot: () => { draw(0, 0); return renderer.domElement; }, snap: () => { draw(0, 0); return photo.take(renderer.domElement); }, where: () => ({ title: g.op ? g.op.def.name : F.MAPS[g.mapKey].name, place: g.op ? ui.MAP.place(g.op.def) : '' }), menu: leave, pick: pickCard, reroll, scene: (name, i) => cine.tell(name, i, g), opening: (told) => { if (store.get('nf_opening') || (g && g.mapKey !== 'field')) return null; if (told) store.set('nf_opening', '1'); return SCENES.OPENING; }, guiding: () => HUD.guide.on, guideOff,
      // 고른 전장을 뒤에서 짓기 시작한다. 잇달아 바꾸면 마지막에 고른 것만 짓는다. 이미 보이는 전장을 다시 고르면 짓던 것을 그만둔다
      map(want, quiet) { clearTimeout(mapT); if (!demo) return; view = want; if (world.key === want) { load = null; return; } if (load && load.key === want) return; if (!quiet) ui.toast(ko('전장을 준비하는 중입니다')); mapT = setTimeout(() => { if (demo && !(load && load.then) && world.key !== want) load = { key: want, it: world.load({ mapKey: want, map: F.MAPS[want] }) }; }, 120); },
      payNow: () => (g.paid || 0) + META.reward(F, META.load(store.get('nf_meta')), Object.assign({}, g)).shards,
    },
  });
  const cine = SCENES.create({ F, K, S, touch, still, store, lock, get battle() { return battle; }, get world() { return world; }, get fx() { return fx; }, dusk: (v) => (v == null ? VIEW.dusk : (VIEW.dusk = v)), light: (k) => { coreLight.intensity *= k; }, glow: (x, y, z, color, power) => { boomLight.position.set(x, y, z); tint(boomLight.color, color); boomLight.intensity = power; }, get scene() { return scene; }, sound: (name, at) => { src = at; A.play(name); src = null; }, shake: (n) => { shake = Math.max(shake, n); } });
  const photo = window.NF_FPS_PHOTO.create({ $, K, touch });
  $('pauseBtn').onclick = togglePause;
  /* ---------------- 설정 ---------------- */
  // 바뀐 키를 화면의 모든 안내에 다시 적는다
  function keyLabels() {
    const put = (el, id) => { el.firstElementChild.textContent = K.name(id).replace(ko('오른쪽 스틱'), 'RS'); };
    // 패드에는 무기별 단추가 없으므로 줄의 양 끝에 앞뒤로 넘기는 단추를 적는다
    document.querySelectorAll('.wp').forEach((b, i, all) => put(b, K.usePad ? (i === 0 ? 'weaponPrev' : i === all.length - 1 ? 'weaponNext' : '') : 'w' + (i + 1)));
    [...$('shop').children].forEach((b, i) => put(b, F.SHOP[i] ? 'shop' + (i + 1) : 'depot'));
    put($('nade'), 'nade'); put($('ult'), 'ult');
    $('pauseBtn').title = K.tag('pause') + ko('일시정지');
    ui.labels();
  }
  // 언어를 바꾸면 새 언어로 다시 연다. 싸우는 중이면 그 판을 잃지 않게 첫 화면으로 돌아갈 때까지 미룬다
  function retell() {
    if (!LANG.differs(S.get('lang'))) return;
    if (live()) ui.toast(LANG.turn(S.get('lang'))); else window.location.reload();
  }
  S.on((k, v) => {
    if (k === 'master') A.setVolume(v.master);
    else if (k === 'music') A.setMusicVolume(v.music);
    else if (k === 'sfx') A.setSfxVolume(v.sfx);
    else if (k === 'quality') applyQuality();
    else if (k === 'showFps') $('fps').hidden = !v.showFps;
    else if (k === 'uiScale') document.documentElement.style.setProperty('--ui', v.uiScale);
    else if (k === 'palette') for (const [name, c] of Object.entries(S.colors())) document.documentElement.style.setProperty('--' + name, c);
    else if (k === 'keys') keyLabels();
    else if (k === 'full') { if (v.full) { if (navigator.userActivation && navigator.userActivation.isActive) fill(); } else if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
    else if (k === 'lang') retell();
    else if (k === 'guide' && live()) { if (v.guide && !HUD.guide.on && guided()) HUD.guide.begin(g); else if (!v.guide && HUD.guide.early) HUD.guide.end(g); }
  });
  keyLabels();
  document.addEventListener('visibilitychange', () => {
    A.setVolume(document.hidden ? 0 : S.get('master')); if (!document.hidden) bank(false);
    if (!document.hidden || !live()) return;
    if (!paused && !g.over && !g.choice) togglePause();
    settle(); bank(true); // 휴대폰은 이대로 닫힐 수 있으므로 미리 정산하고, 누적 기록도 맡겨 둔다
  });
  // 뒤로 가기나 Esc 로 전체 화면이 풀리면 멈춘다. 계속하기를 누르면 다시 화면을 다 쓴다
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && (fighting() || (live() && cine.hold))) togglePause(); });
  window.addEventListener('pagehide', (e) => { if (!live()) return; settle(); if (!e.persisted && !g.over && g.t > 30) record(); });
  window.addEventListener('resize', resize);
  document.body.classList.toggle('touch', touch);
  // 브라우저는 첫 조작이 있어야 소리를 허락한다
  for (const t of ['pointerup', 'keydown']) window.addEventListener(t, () => A.init(), { once: true });

  /* ---------------- 시작 ---------------- */
  // 첫 장면의 자리를 모두 정한다. 그리지는 않는다
  function prime() { sync(0); titleCam(); camera.updateMatrixWorld(); world.update(0, g.stage, camera.position.z); battle.update(0); scene.updateMatrixWorld(); vScene.updateMatrixWorld(); if (scene.onBeforeRender) scene.onBeforeRender(renderer, scene, camera); }
  // 적·아군·구조물의 먼 모양과 첫 총을 만들고, 전투 중에 처음 나타나는 것까지 셰이더를 미리 준비한다
  function* armory() {
    const KIT = window.NF_KIT; VIEW.warm(); guns.dress(ui.MAP.wear('paint')); yield 0.02;
    const jobs = [KIT.compile(renderer, scene, camera, [scene, ...battle.samples(), ...KIT.samples()]), KIT.compile(renderer, vScene, vCamera, [vScene, guns.sample()])]; if (bloom) { const w = bloom.warm; jobs.push(KIT.compile(renderer, w.scene, w.cam, w.mats.map((m, i) => { const o = new T.Mesh(muzzle.geometry, m); o.userData.flat = i < 2; return o; }))); } for (const w of jobs) for (let q = w.next(); !q.done && q.value !== 'wait'; q = w.next()) yield 0.05;
    const all = KIT.todo[2].length + KIT.todo[3].length; while (KIT.shapeNext(false)) yield 0.6 - 0.5 * (KIT.todo[2].length + KIT.todo[3].length) / Math.max(1, all);
    guns.set('rifle', 1); yield 0.7;
    for (const w of jobs) while (!w.next().done) yield -0.75;
    title(); prime(); guns.cover(vCamera); const to = high && bloom ? bloom.warm.main : null, find = (s) => { const a = []; s.traverse((o) => { if (o.isMesh || o.isSprite || o.isPoints || o.isLine) a.push(o); }); return a; };
    for (const k of KIT.touch(renderer, scene, camera, to, find(scene), true)) yield Math.sign(k) * (0.8 + 0.18 * Math.abs(k));
    for (const k of KIT.touch(renderer, vScene, vCamera, to, find(vScene))) yield Math.sign(k) * (0.98 + 0.01 * Math.abs(k));
    if (to) yield* KIT.heavy(renderer, {}, 1, () => bloom.render(new T.Scene(), camera));
    yield* KIT.heavy(renderer, {}, 1, () => {}); // 맡긴 일이 다 끝난 뒤에 첫 장면을 그린다
  }
  const gpuName = () => { try { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch (e) { return ''; } };
  async function boot() {
    const L = window.NF_LOAD, KIT = window.NF_KIT, rest = (ms) => new Promise((r) => setTimeout(r, ms || 0)); // 화면을 그릴 틈
    // 일감을 조금씩 하면서 막대를 a 에서 b 까지 움직인다. 기기가 끝내기를 기다리는 동안(음수)에는 놀지 않고 적의 모양을 만든다
    const run = async (it, a, b, text) => { L.step(a, text); await rest(); for (let k = 0; ;) { const end = performance.now() + 20; let q; do q = it.next(); while (!q.done && q.value >= 0 && performance.now() < end); if (q.done) return; k = Math.max(k, Math.abs(q.value)); L.step(a + (b - a) * k); let busy = false; if (q.value < 0) for (const t = performance.now() + 12; performance.now() < t && (busy = KIT.shapeNext(false));); await rest(q.value < 0 && !busy ? 12 : 0); } };
    L.step(0.7, ko('무늬를 만드는 중')); await rest(30);
    if (!L.ok()) return; // 빠진 파일이 있으면 이유를 알리고 멈춘다
    await run(KIT.steps(), 0.7, 0.74);
    try { init(); } catch (e) {
      ok3d = false; console.warn(e);
      L.fail(renderer ? '' : ko('이 브라우저에서 3D 화면(WebGL)을 켤 수 없습니다. 브라우저 설정에서 하드웨어 가속을 켜거나 다른 브라우저로 열어 주세요.')); return;
    }
    if (window.NF_GRADE.weak(gpuName())) grade.humble();
    if (S.get('quality') === 'low' || (auto() && !grade.step.high)) { setTier(false); resize(); }
    const next = ui.MAP.progress().next, map = view = next ? next.map : ui.picked.map, ice = window.NF_FPS_HARBOR_VIEW; window.NF_FPS_MODELS.warm(map); window.NF_PROPS.warm(); if (map === 'harbor') ice.warm(); await run(world.load({ mapKey: map, map: F.MAPS[map] }, true), 0.75, 0.9, ko('전장을 만드는 중'));
    await run(armory(), 0.9, 0.99, ko('병력을 배치하는 중'));
    // 자동 화질의 첫 단계: 한 장면을 그려 다 끝날 때까지 걸린 시간을 재어 고른다
    if (auto()) {
      let cost = 1e9; for (let i = 0; i < 3 && (i < 1 || cost < 60); i++) { const t = performance.now(); draw(0, 0); const done = KIT.fence(renderer); while (!done()) await rest(1); cost = Math.min(cost, performance.now() - t); }
      if (high !== grade.steps[grade.start(cost)].high) { await run(variant(!high), 0.99, 1); setTier(!high); } store.set('nf_grade', String(grade.at)); resize();
    }
    frame(performance.now()); await rest();
    L.step(1, ko('준비 끝')); L.done(); booted = true;
    if (map !== 'harbor') setTimeout(() => { window.NF_FPS_MODELS.warm(); ice.warm(); }, 1500); // 항구에서만 나오는 것은 첫 화면이 뜬 뒤 틈틈이 만든다
    unbank(); dressUp(); const old = ui.edit((prof) => META.claim(F, prof, F.totals(loadTotal()).got)); // 보상이 생기기 전에 달성한 업적
    ui.show('menu');
    if (old.shards) ui.toast(ko`이미 달성한 업적 ${old.count}개의 보상으로 파편 ${old.shards}개를 받았습니다`);
    else if (!store.set('nf_check', '1')) ui.toast(ko('이 브라우저는 저장을 막고 있습니다. 창을 닫으면 기록이 사라집니다'));
  }
  // 브라우저가 앱으로 설치할 수 있다고 알려 줄 때만 단추를 보인다
  let install = null; window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); install = e; $('install').hidden = false; }); window.addEventListener('appinstalled', () => { install = null; $('install').hidden = true; });
  $('install').onclick = () => { if (!install) return; install.prompt(); install = null; $('install').hidden = true; };
  // 제 주소에서 열렸을 때만: 다음에는 인터넷 없이도 켜지게 파일을 간직한다. 다른 화면 안에 끼워진 때에는 하지 않는다
  async function keepFiles() { if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol) || window.top !== window) return; await navigator.serviceWorker.register('fps-sw.js', { scope: 'fps.html' }); (await navigator.serviceWorker.ready).active.postMessage('keep'); }
  boot().then(() => keepFiles().catch(() => {})).catch((e) => { console.warn(e); window.NF_LOAD.fail(ko`게임을 준비하는 중 문제가 생겼습니다. 다시 시도해도 같으면 다른 브라우저로 열어 주세요. (${e.message})`); });
  window.NF_DEBUG = { get game() { return live() ? g : null; }, pick: pickCard, get info() { return renderer.info.render; }, get memory() { return renderer.info.memory; }, get programs() { return renderer.info.programs.length; }, get world() { return world; }, draw: () => draw(0, 0), get quality() { return { high, step: grade.at, dpr: renderer.getPixelRatio(), cpu: busy.cpu, gpu: busy.gpu, ready: change ? change.ready : null }; }, get ui() { return ui; }, get hud() { return HUD; }, get cine() { return cine; }, start: (o) => (ui.show(null), begin(META.start(F, META.load(store.get('nf_meta')), Object.assign({ seed: 5 }, o)))) };
})();
