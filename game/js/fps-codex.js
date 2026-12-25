/* 최전선 — 도감: 만난 적과 써 본 무기를 전장에 세워 놓고 돌려 보며 약점, 쓰임새, 처치 수를 읽는다. 처치 수는 누적 기록(fps-goals.js 의 foes 와 arms)에서 온다.
   글과 목록은 화면 없이도 쓸 수 있다(시험은 test/fps-codex.test.js) */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, { ko } = node ? require('./fps-lang.js') : root.NF_FPS_LANG;

  /* id: 누적 기록의 이름. size: 화면에 담을 크기(m). bars: 체력·속도·공격(1~5). mode: 세워 둘 때의 동작 */
  const LIST = [
    { id: 'crawler', size: 2.3, bars: [1, 4, 1], text: ko('가장 먼저 기어 나오고 가장 많이 옵니다. 하나는 약하지만 둘러싸이면 위험합니다.'), weak: ko('달라붙기 전에 쏘세요. 뭉쳐 있으면 산탄총과 수류탄이 좋습니다.') },
    { id: 'spitter', size: 2.3, bars: [2, 2, 2], text: ko('긴 목을 세워 멀리서 산성 덩어리를 뱉습니다.'), weak: ko('탄이 느립니다. 멈추지 말고 옆으로 움직이며 쏘세요.') },
    { id: 'bomber', size: 2.0, bars: [1, 5, 4], text: ko('배에 불씨를 가득 품고 달려와 스스로 터집니다. 가까울수록 빠르게 깜빡입니다.'), weak: ko('멀리 있을 때 가장 먼저 쏘세요.') },
    { id: 'wisp', size: 2.1, up: 1.2, bars: [1, 3, 2], text: ko('땅에서 떠올라 다니며 빛 방울을 쏩니다. 앞만 보고 있으면 놓치기 쉽습니다.'), weak: ko('위를 살피세요. 체력이 낮아 소총으로 충분합니다.') },
    { id: 'charger', size: 2.9, bars: [2, 3, 4], text: ko('노란 선으로 길을 겨눈 뒤 한 번에 들이받습니다.'), weak: ko('노란 선 밖으로 비켜서고, 지나간 뒤에 뒤를 쏘세요.') },
    { id: 'ram', size: 4.0, bars: [4, 1, 5], text: ko('두꺼운 껍데기를 두르고 느리게 밀고 옵니다. 코어에 닿으면 크게 부숩니다.'), weak: ko('등 위의 수정을 쏘세요. 거리를 두고 레일건이나 유성 발사기를 쓰면 빠릅니다.') },
    { id: 'gate', size: 3.2, bars: [3, 2, 4], text: ko('정면을 철문으로 막고 천천히 돕니다. 문은 탄을 거의 다 튕겨 냅니다.'), weak: ko('옆이나 뒤로 돌아 등불을 쏘세요. 문을 휘두른 직후에는 앞에서도 통합니다.') },
    { id: 'digger', size: 2.5, bars: [2, 4, 2], text: ko('땅속으로 다니다 뒤에서 솟습니다. 바닥이 들썩이는 원이 솟을 자리입니다.'), weak: ko('솟은 직후 비틀거릴 때 쏘세요. 땅속에 있을 때는 수류탄으로 끌어냅니다.') },
    { id: 'veil', size: 3.6, bars: [2, 2, 2], text: ko('등불로 보랏빛 장막을 쳐 둘레의 적을 지킵니다. 장막 밖에서 쏜 공격은 거의 막힙니다.'), weak: ko('장막 안으로 들어가 쏘세요. 중력닻으로 붙잡으면 장막이 꺼집니다.') },
    { id: 'whelk', size: 2.8, bars: [2, 2, 2], ice: true, text: ko('얼음 껍데기에 숨어 미끄러지다 머리를 내밀고 고드름을 던집니다.'), weak: ko('폭발과 불, 탐조등의 빛이 껍데기를 깹니다. 머리를 내밀었을 때 쏘세요.') },
    { id: 'swift', elite: 'swift', type: 'spitter', size: 2.6, bars: [2, 5, 2], text: ko('하늘빛 고리를 두른 적입니다. 보통보다 절반 넘게 빠릅니다.'), weak: ko('다른 적보다 먼저 쏘세요. 정예를 처치하면 광석을 세 배로 받고 치료제가 나옵니다.') },
    { id: 'armored', elite: 'armored', type: 'charger', size: 3.1, bars: [5, 2, 4], text: ko('금빛 고리를 두른 적입니다. 조금 느리지만 체력이 세 배 가깝습니다.'), weak: ko('머리를 노리고, 한 발이 강한 무기를 쓰세요.') },
    { id: 'regen', elite: 'regen', type: 'crawler', size: 2.1, bars: [3, 4, 1], text: ko('초록빛 고리를 두른 적입니다. 다치면 스스로 아뭅니다.'), weak: ko('나누어 쏘지 말고 쓰러질 때까지 하나만 쏘세요.') },
    { id: 'boss', type: 'boss', big: true, size: 7.0, bars: [5, 1, 5], text: ko('적의 둥지를 지키는 어미입니다. 떼를 부르고, 땅을 내리치고, 탄막을 펼칩니다.'), weak: ko('붉은 원이 차오르면 벗어나고, 탄 사이의 틈으로 움직이며 머리를 쏘세요.') },
    { id: 'colossus', type: 'boss', big: true, size: 8.2, bars: [5, 1, 5], text: ko('떠다니는 수정 조각이 핵을 둘러싼 거상입니다. 광선을 쏘고 때마다 보호막을 두릅니다.'), weak: ko('붉은 띠에서 옆으로 벗어나세요. 보호막을 둘렀을 때는 머리만 통합니다.') },
    { id: 'moth', type: 'boss', big: true, size: 7.6, up: 2.2, mode: 'drink', bars: [5, 4, 4], text: ko('도심의 등불에서 등불로 옮겨 앉아 빛을 마십니다. 날개를 접고 있으면 탄이 거의 튕깁니다.'), weak: ko('등불을 마시느라 날개를 펼 때 가슴의 심장을 쏘세요.') },
    { id: 'ray', type: 'boss', big: true, size: 7.8, up: 0, mode: 'strand', bars: [5, 4, 5], text: ko('항구의 얼음 밑을 헤엄치다 부두로 솟구칩니다. 물속에 있을 때는 쏠 수 없습니다.'), weak: ko('부두에 얹혔을 때 아가미를 쏘면 뒤집힙니다. 드러난 배는 더 크게 다칩니다.') },
  ];
  const known = (t, id) => ((t && t.foes) || {})[id] || 0;
  const found = (t) => LIST.filter((q) => known(t, q.id)).length;

  /* 무기 여섯과 그 진화. 이름과 수치, 진화의 설명과 재료는 규칙(fps-sim.js, fps-cards.js)에서 읽는다. size: 화면에 보일 길이(m) */
  const ARMS = [
    { id: 'rifle', size: 2.5, text: ko('처음부터 드는 무기입니다. 누르고 있으면 쉬지 않고 나갑니다.'), tip: ko('하늘의 적에게도, 멀리서 오는 적에게도 무난합니다. 머리를 맞히면 피해가 2배입니다.') },
    { id: 'shotgun', size: 2.4, text: ko('한 번에 아홉 발이 퍼져 나가 가까운 적을 뒤로 밀어냅니다. 멀어질수록 약해지고 26m 너머에는 닿지 않습니다.'), tip: ko('달라붙은 떼와 솟아오른 땅거미에게 좋습니다.') },
    { id: 'rail', size: 2.6, text: ko('광선 한 줄기가 줄지어 선 적을 꿰뚫습니다.'), tip: ko('두꺼운 껍데기와 거대 개체에 좋습니다. 머리를 노리세요.') },
    { id: 'anchor', size: 2.4, text: ko('닿은 자리에 중력장을 열어 적을 한곳에 모으고, 끝에 터집니다.'), tip: ko('장막충을 붙잡으면 장막이 꺼집니다. 거대 개체는 끌려오지 않습니다.') },
    { id: 'rocket', size: 2.4, text: ko('날아가 닿은 자리에서 크게 터집니다.'), tip: ko('뭉친 떼와 얼음고둥의 껍데기에 좋습니다. 빗나가도 발밑을 쏘면 다칩니다.') },
    { id: 'arc', size: 2.5, text: ko('전류가 맞은 적에게서 곁의 적으로 옮겨 붙습니다.'), tip: ko('빠르고 약한 떼를 쓸어 냅니다. 45m 안에서 쏘세요.') },
  ];
  const wielded = (t, id) => ((t && t.arms) || {})[id] || 0;
  // 무기마다 [본래, 진화, 진화] 순서로 늘어놓는다. F 는 규칙
  const arms = (F) => ARMS.flatMap((a) => { const w = F.WEAPONS.find((x) => x.id === a.id); return [{ ...a, gun: a.id, name: w.name, lv: w.lv, spec: w }, ...F.EVOS.filter((e) => e.weapon === a.id).map((e) => ({ id: e.id, gun: a.id, size: a.size, evo: true, name: e.name, text: e.desc, spec: { ...w, ...e.set }, need: e.need.map(([k, n]) => (n > 1 ? ko`${F.card(k).name} ${n}장` : F.card(k).name)).join(' · ') }))]; });
  const owned = (t, q) => q.lv === 1 || wielded(t, q.id) > 0; // 소총은 처음부터 적혀 있다

  /* ---------------- 화면 ---------------- */
  /* ctx: { $, F, A, num, totals() 누적 기록, scene(q, 가림) 고른 적이나 무기를 전장에 세운다 } */
  function create(ctx) {
    const { $, F, A, num } = ctx, guns = arms(F); let book = 'foe';
    const pips = (label, n) => `<div><dt>${label}</dt><dd><span class="pips" role="img" aria-label="${n}/5">${[1, 2, 3, 4, 5].map((i) => `<i${i <= n ? ' class="on"' : ''}></i>`).join('')}</span></dd></div>`;
    const fact = (label, v) => `<div class="fact"><dt>${label}</dt><dd>${v}</dd></div>`;
    /* 두 권: list 칸의 순서, at 고른 칸, seen 적혀 있는지, count 처치 수, name 이름, none 모르는 것의 이름과 글과 도움말, tip 도움말의 [제목, 글], facts 수치 */
    const BOOKS = {
      foe: { list: LIST, at: 'crawler', seen: (t, q) => known(t, q.id) > 0, count: (t, q) => known(t, q.id), name: (q) => (q.elite ? ko`정예 · ${F.ELITES[q.elite].name}` : F.nameOf({ variant: q.id })), look: (q) => (q.big ? 'big' : ''),
        none: () => [ko('아직 만나지 못한 적'), ko('처치하면 모습과 약점이 여기에 적힙니다.'), null], tip: (q) => [ko('잡는 법'), q.weak], facts: (q) => pips(ko('체력'), q.bars[0]) + pips(ko('속도'), q.bars[1]) + pips(ko('공격'), q.bars[2]) },
      gun: { list: guns, at: 'rifle', seen: owned, count: (t, q) => wielded(t, q.id), name: (q) => q.name, look: (q) => (q.evo ? 'evo' : ''),
        none: (q) => (q.evo ? [ko('아직 만들지 못한 무기'), ko('재료 카드를 모으면 이 무기로 진화하는 카드가 나옵니다.'), [ko('재료'), q.need]] : [ko('아직 쓰지 못한 무기'), ko`한 판에서 레벨 ${q.lv}에 열립니다. 이 무기로 적을 쓰러뜨리면 여기에 적힙니다.`, null]),
        tip: (q) => (q.evo ? [ko('재료'), q.need] : [ko('쓰는 법'), q.tip]),
        facts: ({ spec: w }) => fact(ko('한 발 피해'), w.pellets > 1 ? `${w.dmg} × ${w.pellets}` : w.dmg) + fact(ko('발사 속도'), ko`초당 ${(1 / w.rate).toFixed(1)}발`) + fact(ko('탄창'), w.mag) + (w.range ? fact(ko('사거리'), `${w.range} m`) : '') },
    };
    const tally = (k, t) => `${BOOKS[k].list.filter((q) => BOOKS[k].seen(t, q)).length}/${BOOKS[k].list.length}`;
    function pick(id, quiet) {
      const B = BOOKS[book], t = ctx.totals(), q = B.list.find((x) => x.id === id) || B.list[0], on = B.seen(t, q), n = B.count(t, q), none = on ? null : B.none(q), tip = on ? B.tip(q) : none[2]; B.at = q.id;
      for (const b of $('foes').children) { const me = b.dataset.id === q.id; b.setAttribute('aria-pressed', String(me)); if (me) { const s = $('foes'), l = b.offsetLeft - s.offsetLeft; if (s.scrollWidth > s.clientWidth) s.scrollTo({ left: l - (s.clientWidth - b.offsetWidth) / 2, behavior: quiet ? 'auto' : 'smooth' }); } }
      $('foeName').textContent = on ? B.name(q) : none[0]; $('foeKills').textContent = on && n ? ko`처치 ${num(n)}` : ''; $('foeText').textContent = on ? q.text : none[1];
      $('foeWeakBox').hidden = !tip; $('foeWeakT').textContent = tip ? tip[0] : ''; $('foeWeak').textContent = tip ? tip[1] : ''; $('foeBars').innerHTML = on ? B.facts(q) : '';
      ctx.scene(q, !on); if (!quiet && on && q.big) A.play('roar'); // 누르는 소리는 모든 단추에 공통으로 난다
    }
    function draw() {
      const t = ctx.totals(), B = BOOKS[book]; for (const [k, id] of [['foe', 'bookFoe'], ['gun', 'bookGun']]) { const b = $(id); b.setAttribute('aria-pressed', String(k === book)); b.lastElementChild.textContent = tally(k, t); b.onclick = () => { if (book !== k) { book = k; draw(); } }; }
      if (!B.seen(t, B.list.find((q) => q.id === B.at))) B.at = (B.list.find((q) => B.seen(t, q)) || B.list[0]).id;
      $('foes').innerHTML = B.list.map((q) => { const on = B.seen(t, q); return `<button data-id="${q.id}" class="${on ? '' : 'dark '}${B.look(q)}" aria-pressed="false"${q.id === B.at ? ' data-focus' : ''}>${q.gun ? root.NF_FPS_ICONS.icon(q.gun) : ''}<span>${on ? B.name(q) : '???'}</span></button>`; }).join(''); $('foes').scrollTop = 0;
      for (const b of $('foes').children) b.onfocus = b.onclick = () => { if (b.dataset.id !== BOOKS[book].at) pick(b.dataset.id); }; // 방향 키와 게임패드로 옮겨 가면 바로 보여 준다
      pick(B.at, true);
    }
    return { draw, pick, note() { const t = ctx.totals(); const n = (k) => tally(k, t).split('/').map(Number), a = n('foe'), b = n('gun'); return `${a[0] + b[0]}/${a[1] + b[1]}`; }, get at() { return BOOKS[book].at; } };
  }

  /* ---------------- 전장에 세우기 ----------------
     첫 화면의 전장을 그대로 쓰되 싸움을 멈추고 고른 적 하나만 세운다. 무기는 빈 자리에 띄워 천천히 돌린다(그리는 것은 fps-guns.js 의 display). 적은 잠깐 걷다가 멈춰 덤비는 시늉을 하고, 끌어서 돌릴 수 있다 */
  function stage(F) {
    const s = { g: null, e: null, turn: 0, drag: 0, t: 0, q: null, spot: null, near: 0, side: 0 };
    // 바위와 터에서 가장 먼 빈 자리
    function clear(g) {
      const all = [...g.map.rocks, ...g.map.pools, ...g.pads.map((p) => ({ x: p.x, z: p.z, r: 1.6 })), ...g.sites.map((p) => ({ x: p.x, z: p.z, r: 2.2 }))]; let best = null, top = -1;
      for (let z = -14; z >= -40; z -= 1) for (let x = -5; x <= 5; x += 1) { let d = 9; for (const o of all) d = Math.min(d, Math.hypot(o.x - x, o.z - z) - (o.r || 1)); d -= Math.abs(z + 20) * 0.03 + Math.abs(x) * 0.05; if (d > top) { top = d; best = { x, z }; } }
      return best;
    }
    s.open = (map) => {
      const g = s.g = F.createGame({ map, seed: 5 }); g.exhibit = true; g.waveT = 1e9; g.queue.length = g.allies.length = g.enemies.length = 0; for (const p of g.pads) p.lv = 0; g.tower.open = false; g.tower.z -= 900; // 둥지가 앞을 가리지 않게 치운다
      s.spot = clear(g); Object.assign(g.p, { dead: 1e9, x: s.spot.x, z: s.spot.z - 5 }); s.e = null; return g;
    };
    s.put = (q, mask) => {
      const g = s.g; if (!g) return; s.q = q; g.enemies.length = 0; s.t = 0; s.turn = Math.PI / 2 - 0.9; s.drag = 0; s.off = 0; s.e = null; if (q.gun) { s.turn = -Math.PI / 2 - (q.sway ? 0.1 : 0.35); return; }
      const e = s.e = F.spawnEnemy(g, q.type || q.id, s.spot.x, s.spot.z); g.ev.length = 0; e.elite = q.elite || null; e.mask = !!mask; e.cool = 1e3; e.stomp = 1e3; e.shield = 0;
      if (q.big) { e.variant = q.id === 'boss' ? null : q.id; } if (q.mode) Object.assign(e, { mode: q.mode, modeT: 1e6, modeD: 1e6, slap: 9 }); e.under = false; e.y = q.up || 0; if (q.ice) Object.assign(e, { mode: 'peek', ice: 1, modeT: 1e6, modeD: 1e6 });
    };
    s.step = (dt) => {
      const g = s.g, e = s.e; if (!g || !s.q) return; g.t += dt; s.t += dt; if (!e) { if (!s.hold) s.turn += (s.q.sway ? Math.cos(s.t * 0.55) * 0.36 : 0.3) * dt; /* sway: 한 바퀴 돌지 않고 옆모습에서 좌우로만 */ s.turn += s.drag; s.drag *= s.hold ? 0 : Math.exp(-dt * 5); return; } e.burnT = e.chillT = 0;
      // 6초 걷고 3초 멈춘다. 걷는 동안에도 제자리 둘레를 벗어나지 않는다
      const walk = !s.q.big && !s.q.mode && s.t % 9 < 6 && F.ENEMIES[e.type].spd > 0, speed = walk ? Math.min(1.1, F.ENEMIES[e.type].spd * 0.4) : 0, r = s.q.size * 0.5;
      if (!s.hold) s.turn += speed ? speed / r * dt : 0.16 * dt; s.turn += s.drag; s.drag *= s.hold ? 0 : Math.exp(-dt * 5);
      const a = s.turn; if (speed || s.off) { s.off = speed ? Math.min(1, (s.off || 0) + dt) : Math.max(0, s.off - dt); } const k = s.off || 0; e.x = s.spot.x + Math.sin(a) * r * k; e.z = s.spot.z + Math.cos(a) * r * k; e.dir = a;
      if (!walk && !s.q.mode) { const beat = s.t % 3; if (beat < dt) e.cool = 1.2; e.cool = Math.max(0, e.cool - dt); if (e.cool <= 0) e.cool = 1e3; } else if (e.cool < 100) e.cool = 1e3;
    };
    // 카메라: 적이 목록에 가리지 않는 쪽의 가운데에 오게 한다. pad 는 가려진 폭과 높이의 비율 { left, bottom }
    s.cam = (camera, w, h, pad) => {
      const q = s.q; if (!q) return; const lift = q.gun ? 1.35 : q.up || 0, free = Math.max(0.3, Math.min((1 - pad.left) * w / h, 1 - pad.bottom)), dist = q.size * (q.gun ? q.sway || 0.62 : 0.78) / Math.tan(camera.fov * Math.PI / 360) / free + q.size * 0.3, y = lift + (q.gun ? 0.1 : q.size * 0.36);
      s.side += ((s.e ? s.e.x : s.spot.x) - s.side) * (s.near ? 0.2 : 1); s.near += (dist - s.near) * (s.near ? 0.12 : 1); // 걷는 적을 옆으로 따라간다. 좁은 화면에서 밖으로 나가지 않게
      camera.position.set(s.side, y + s.near * 0.1 + 0.1, s.spot.z - s.near); camera.rotation.set(-0.08, Math.PI, 0); Object.assign(s.g.p, { z: s.spot.z - s.near, yaw: Math.PI }); // 우리 등대 쪽을 등지게 세운다. 붉은 둥지 앞에서는 붉은 적이 묻힌다
      camera.setViewOffset(w, h, -pad.left * w / 2, pad.bottom * h / 2, w, h);
    };
    // 띄운 무기의 자리: [x, y, z, 돌아간 각, 앞뒤로 기운 각, 흐른 시간]
    s.gun = () => [s.spot.x, 1.35 + Math.sin(s.t * 1.3) * 0.05, s.spot.z, s.turn, 0.08, s.t];
    s.close = (camera) => { camera.clearViewOffset(); s.g = s.e = s.q = null; s.near = 0; };
    return s;
  }

  const api = { LIST, ARMS, arms, known, wielded, found, owned, create, stage };
  if (node) module.exports = api; else root.NF_CODEX = api;
})(typeof window !== 'undefined' ? window : globalThis);
