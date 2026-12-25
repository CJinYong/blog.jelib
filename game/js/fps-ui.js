/* 최전선 — 전투 밖의 화면(메뉴·연구소·오늘의 작전·결과…), 동작 목록과 키 */
(function (root) {
  'use strict';
  const PIC = root.NF_FPS_ICONS; // 그림 기호(fps-icons.js)
  const LANG = typeof module !== 'undefined' && module.exports ? require('./fps-lang.js') : root.NF_FPS_LANG, { ko } = LANG;
  /* ---- 동작과 키 ---- */
  // 다른 게임의 키 설정과 섞이지 않게 저장 이름 앞에 fps. 를 붙인다
  function actions(F) {
    const list = [['forward', ko('앞으로'), 'KeyW'], ['back', ko('뒤로 ') /* 단추의 「뒤로」와 말이 갈리는 언어가 있어 빈칸으로 열쇠를 나눈다 */, 'KeyS'], ['left', ko('왼쪽으로'), 'KeyA'], ['right', ko('오른쪽으로'), 'KeyD'], ['jump', ko('점프'), 'Space'], ['dash', ko('대시'), 'KeyF'], ['sprint', ko('달리기'), 'ShiftLeft'],
      ['reload', ko('장전'), 'KeyR'], ['nade', ko('수류탄'), 'KeyG'], ['ult', ko('궤도 폭격'), 'KeyQ'], ['build', ko('포탑 짓기·강화'), 'KeyE']];
    F.SLOTS.forEach((w, i) => list.push(['w' + (i + 1), F.WEAPONS[w].name, 'Digit' + (i + 1)]));
    list.push(['last', ko('직전 무기로'), 'KeyT']); F.SHOP.forEach((it, i) => list.push(['shop' + (i + 1), ko`보급: ${it.name}`, 'Key' + 'ZXCV'[i]]));
    list.push(['depot', ko('정비소 열기'), 'KeyB'], ['pause', ko('일시정지'), 'KeyP'], ['skip', ko('안내 건너뛰기'), 'KeyH']);
    return list.map(([id, name, code]) => ({ id: 'fps.' + id, name, code }));
  }
  // 바꿀 수 없는 보조 키. 같은 키를 다른 동작에 주면 그쪽이 우선이다
  const ALT = { ArrowUp: 'forward', ArrowDown: 'back', ArrowLeft: 'left', ArrowRight: 'right', KeyJ: 'fire', Escape: 'pause' };
  // 게임패드 단추 (Xbox 배치). 무기 바꾸기·정조준·사격은 여기서만 쓰는 동작이다
  const PADS = { a: 'jump', b: 'dash', x: 'reload', y: 'build', rb: 'weaponNext', lb: 'weaponPrev', lt: 'aim', rt: 'fire', rs: 'ult', ls: 'sprint', down: 'nade', start: 'pause', up: 'shop1', left: 'shop2', right: 'shop3', back: 'depot' }; // 병사 증원은 정비소 안에서도 살 수 있다
  // o: { touch, pad } — 지금 쓰는 장치에 맞는 단추 이름을 알려 준다
  function controls(S, F, o) {
    S.actions(actions(F));
    const down = new Set(), idOf = (code) => { const a = S.action(code); return a ? a.slice(4) : ALT[code] || null; };
    const k = {
      down, idOf, usePad: false,
      held(id) { for (const c of down) if (idOf(c) === id) return true; return false; },
      hands: () => o.touch && !k.usePad, // 화면을 손가락으로 만지는 중
      name: (id) => LANG.word(k.usePad ? o.pad.label(id) : o.touch ? '' : S.keyName(S.key('fps.' + id))),
      tag: (id) => { const n = k.name(id); return n ? `[${n}] ` : ''; }, // 안내 문구 앞에 붙이는 단추 이름
    };
    return k;
  }

  /* ---- 방향 소리 ---- */
  // 소리별로 아무리 멀어도 남는 크기. 여기 없는 소리(내 총성·안내음)는 방향 없이 그대로 난다
  const FAR = { kill: 0.3, blast: 0.25, shot: 0.2, roar: 0.6, warn: 0.85, well: 0.4, implode: 0.35, hurt: 1, mothcry: 0.6, mothwing: 0.45, mothopen: 0.6, mothfall: 0.6, ember: 0.7, netzap: 0.7, swoop: 0.7, lamp: 0.6, gearup: 0.7, gearlost: 0.7, geardown: 0.4, shell: 0.6, ventwarn: 0.5, erupt: 0.5, charge: 0.6, discharge: 0.5, gearready: 0.4, gateopen: 0.6, gateslam: 0.4, digwarn: 0.7, digburst: 0.5, digsink: 0.4,
    raycry: 0.6, raybreach: 0.6, raycut: 0.6, rayslap: 0.5, rayflip: 0.6, raysink: 0.4, icewarn: 0.8, icecut: 0.8, icegroan: 0.7, iceopen: 0.6, icebreak: 0.3, icegrow: 0.4, icemoan: 0.4, splash: 0.25, lighton: 0.5, lightoff: 0.5, lightbreak: 0.7, shiphorn: 0.8, buoybell: 0.8, firelight: 0.7, fireout: 0.8 };
  // p 가 바라보는 방향 기준으로 (x, z) 에서 나는 소리의 좌우(-1~1)와 크기(0~1)
  function hear(p, x, z, floor) {
    const dx = x - p.x, dz = z - p.z, dist = Math.hypot(dx, dz), side = dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw);
    // 바로 곁의 소리가 한쪽 귀로만 쏠리지 않게 가까울수록 가운데로 모은다
    return { pan: dist < 0.01 ? 0 : 0.85 * (side / dist) * Math.min(1, dist / 7), gain: Math.max(floor, 1 / (1 + Math.max(0, dist - 8) / 20)) };
  }

  /* ---- 화면 ---- */
  const MAP_NOTE = { field: ko('장애물 없는 넓은 평원, 고장 난 포대를 고쳐 쓸 수 있습니다'), canyon: ko('바위는 탄환을 막고, 때마다 솟는 용암은 나와 적을 태웁니다'), city: ko('석등이 탄환을 막고, 변압기를 쏘면 웅덩이까지 감전됩니다'), harbor: ko('탐조등으로 적을 비추어 늦추고, 솟는 자리를 읽어 피하는 얼음판입니다') };
  const num = (n) => Math.round(n).toLocaleString('en-US');
  const pct = (v) => Math.round(v * 100) + '%';
  const clock = (t) => ko`${Math.floor(t / 60)}분 ${Math.floor(t % 60)}초`;
  const DOT = '\u00a0· ', line = (...parts) => parts.filter(Boolean).join(DOT); // 줄이 바뀌어도 가운뎃점이 줄 앞에 서지 않는다
  const glue = (text) => text.replace(/ /g, '\u00a0'); // 이름 하나가 두 줄로 갈라지지 않게
  const facts = (list) => list.map(([k, v, wide]) => `<div${wide ? ' class="wide"' : ''}><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  const pips = (n, max) => `<span class="pips" aria-hidden="true">${Array.from({ length: max }, (_, i) => `<i${i < n ? ' class="on"' : ''}></i>`).join('')}</span>`;

  /* ctx: { F, META, S, A, K, PAD, touch, store, on: { start(opt), resume, quit, endless, menu, pick(i), reroll, map } } */
  function create(ctx) {
    const { F, META, S, A, K, PAD, touch, store, on } = ctx, d = root.document, $ = (id) => d.getElementById(id);
    const MAP = root.NF_FPS_MAP.create({ $, F, A, line, clock, num, prof: () => prof, got: () => F.totals(ctx.totals()).got, edit: (fn) => edit(fn), go: (id) => go(id), show: (id) => show(id), open: () => open, colors: () => S.colors(), dress: (k) => on.dress(k), model: () => on.model(), map: (k) => on.map(k, true), start: (opt) => on.start(opt), scene: (name, i) => on.scene && on.scene(name, i), opening: (told) => (on.opening ? on.opening(told) : null) });
    const MOVE = root.NF_FPS_MOVE.create({ $, store, F, num, line, toast: (t) => toast(t), done: () => on.reload() });
    const SHARE = root.NF_FPS_SHARE.create({ $, toast: (t) => toast(t), shoot: on.shoot });
    const settings = S.panel({ touch }), stack = []; LANG.follow(settings.box);
    let open = null, toastT = 0, opened = 0, posted = ''; // posted: 화면에 보여 준 오늘의 작전의 날짜

    /* 판 사이에 남는 것. 다른 탭에서 바뀌었을 수 있으니 쓰기 전에 다시 읽는다 */
    let prof = META.load(store.get('nf_meta'));
    function reread() { const raw = store.get('nf_meta'); if (raw) prof = META.load(raw); return prof; }
    function edit(fn) { const r = fn(reread()); store.set('nf_meta', JSON.stringify(prof)); return r; }
    const today = () => META.dayKey(new Date());
    const has = (o, k) => Object.keys(o).includes(k); // 깨진 저장의 toString 같은 이름은 거른다
    const picked = (() => { let p = null; try { p = JSON.parse(store.get('nf_fps_pick')); } catch (e) { /* 기본값 */ } p = p || {}; return { map: has(F.MAPS, p.map) ? p.map : 'field', difficulty: has(F.DIFF, p.difficulty) ? p.difficulty : 'normal' }; })();
    // 최고 기록 "SS (24500, hard)" 를 읽는다. 예전에는 "SS (24500점, 영웅)" 으로 적었다. 모르는 모양이면 없는 것으로 친다
    const bestRun = () => { const m = /^([A-Z]{1,3}) \((\d+)/.exec(store.get('nf_fps_best') || ''); return m && { grade: m[1], score: Number(m[2]) }; };
    const place = (map, diff) => `${F.MAPS[map].name} · ${F.DIFF[diff].name}`;

    // 싸우던 화면 위에 결과나 이야기가 뜨면 잠깐은 누름을 세지 않는다. 점프나 사격을 누르던 손이 결과를 넘기고 다음 판을 시작하지 않게
    // 그동안 또 누르면 멈출 때까지 조금씩 더 기다린다(길어도 3초)
    let calmAt = 0, calmMax = 0; const settling = (press) => { const n = root.performance.now(); if (n >= calmAt) return false; if (press) calmAt = Math.min(calmMax, Math.max(calmAt, n + 700)); return true; };
    function show(id) {
      if (!open && (id === 'result' || id === 'tale')) { calmAt = root.performance.now() + 800; calmMax = calmAt + 2200; }
      if (open) $(open).hidden = true;
      d.body.classList.toggle('opens', !open && !!id); open = id; d.body.classList.toggle('cover', !!id); d.body.classList.toggle('calm', !!S.get('flash'));
      if (!id) { stack.length = 0; if (d.activeElement) d.activeElement.blur(); return; }
      if (draw[id]) { reread(); draw[id](); }
      $(id).hidden = false;
      const body = $(id).querySelector('.body'); if (body) body.scrollTop = 0;
      const f = $(id).querySelector('[data-focus]') || $(id); if (f.focus) f.focus({ preventScroll: true });
      const land = body && f.closest && f.closest('.land'); if (land) { const r = land.getBoundingClientRect(), b = body.getBoundingClientRect(); if (r.bottom > b.bottom) body.scrollTop = Math.min(r.bottom - b.bottom + 8, r.top - b.top - 4); } // 다음 작전이 있는 전장이 바로 보이게
    }
    function go(id) { if (id === 'settings') { settings.open(); return; } stack.push([open, d.activeElement]); show(id); }
    function back() {
      if (!stack.length) return false;
      const [id, el] = stack.pop(); show(id); if (el && el.focus && el.offsetParent !== null) el.focus({ preventScroll: true });
      return true;
    }
    function toast(text) { $('toast').textContent = text; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { $('toast').hidden = true; }, Math.max(3500, text.length * 130)); }

    for (const [id, pic] of Object.entries(PIC.MENU)) $('nav').querySelector(`[data-open="${id}"]`).insertAdjacentHTML('beforeend', PIC.icon(pic));
    const draw = {
      menu() {
        const rule = META.daily(today(), F), best = bestRun(), won = prof.daily[rule.day], t = F.totals(ctx.totals());
        MAP.menu(!t.games && !prof.earned); // 아직 한 판도 해 보지 않은 사람
        $('pickText').textContent = place(picked.map, picked.difficulty);
        $('dailyNote').textContent = won && won.win ? ko('오늘 승리함') : rule.mutators.map((m) => glue(m.name)).join(DOT);
        $('labNote').textContent = ko`파편 ${num(prof.shards)}`;
        $('best').textContent = best ? ko`최고 ${best.grade}` : t.got.length ? `${t.got.length}/${F.ACHIEVEMENTS.length}` : ko('아직 없음'); $('codexNote').textContent = on.codex.note();
      },
      sortie() {
        on.map(picked.map, true);
        const fill = (box, entries, cur, pick) => {
          box.innerHTML = entries.map(([k, name, note, pic]) => `<button data-k="${k}" aria-pressed="${k === cur}">${pic}<b>${name}</b><small>${note}</small></button>`).join('');
          for (const b of box.children) b.onclick = () => { pick(b.dataset.k); for (const o of box.children) o.setAttribute('aria-pressed', String(o === b)); store.set('nf_fps_pick', JSON.stringify(picked)); };
        };
        fill($('maps'), Object.entries(F.MAPS).map(([k, m]) => [k, m.name, MAP_NOTE[k] || '', root.NF_FPS_MAP.scene(k, '-pick')]), picked.map, (k) => { picked.map = k; on.map(k); });
        fill($('diffs'), Object.entries(F.DIFF).map(([k, v], i) => [k, v.name, ko`적 체력 ${pct(v.hp)}<br>적 공격 ${pct(v.dmg)}<br>점수 ×${v.score}`, `<span class="skulls" aria-hidden="true">${PIC.icon('exec').repeat(i + 1)}</span>`]), picked.difficulty, (k) => { picked.difficulty = k; });
      },
      daily() {
        const rule = META.daily(posted = today(), F), mine = prof.daily[rule.day], [y, m, day] = rule.day.split('-').map(Number);
        $('dailyDay').textContent = LANG.date(y, m, day);
        const skulls = '<span class="skulls" aria-hidden="true">' + PIC.icon('exec').repeat(Object.keys(F.DIFF).indexOf(rule.difficulty) + 1) + '</span>', past = META.week(prof, rule.day), named = new Intl.DateTimeFormat(LANG.lang, { weekday: 'short' });
        $('dailyPic').innerHTML = `${root.NF_FPS_MAP.scene(rule.map, '-day')}<b>${F.MAPS[rule.map].name}</b><span>${F.DIFF[rule.difficulty].name}${skulls}</span>`;
        $('dailyFacts').innerHTML = facts([[ko('오늘 최고 점수'), mine ? num(mine.score) : ko('기록 없음')], [ko('첫 승리 보상'), mine && mine.win ? ko('받음') : ko`파편 ${40}`]]);
        $('dailyRules').innerHTML = rule.mutators.map((x) => `<div>${PIC.icon(PIC.DAY[x.id])}<b>${x.name}</b><span class="good"><i>${ko('이득')}</i>${x.good}</span><span class="bad"><i>${ko('대가')}</i>${x.bad}</span></div>`).join('');
        $('dailyRow').textContent = past.row > 1 ? ko`${past.row}일 연속` : '';
        $('dailyWeek').innerHTML = past.list.map(({ day: k, got }, i) => { const [a, b, c] = k.split('-').map(Number), name = named.format(new Date(a, b - 1, c)); return `<li class="${got ? (got.win ? 'win' : 'try') : ''}${i === 6 ? ' now' : ''}" title="${got ? num(got.score) : ko('기록 없음')}"><small>${name}</small><i>${got ? PIC.icon(got.win ? 'trophy' : 'fire') : ''}</i><span class="sr">${got ? num(got.score) : ko('기록 없음')}</span></li>`; }).join('');
      },
      lab() {
        $('labLooks').hidden = !on.model(true); // 싸움이 끝난 자리에서는 총을 세울 전장이 없다
        $('shards').textContent = num(prof.shards);
        $('labList').innerHTML = META.UPGRADES.map((u) => {
          const lv = META.level(prof, u.id), c = META.cost(prof, u.id), next = c == null ? '' : u.at(lv + 1);
          return `<div class="lab">${PIC.icon(PIC.LAB[u.id])}<div><b>${u.name}</b>${pips(lv, u.max)}<p>${(lv ? u.at(lv) + (next ? ' → ' + next.replace(/^\D*?(?=\+?\d)/, '') : '') : next).replace(/(\d) /g, '$1\u00a0')}</p></div><button data-id="${u.id}" ${c == null || c > prof.shards ? 'disabled' : ''} aria-label="${c == null ? ko`${u.name} ${lv}/${u.max}단계` : ko`${u.name} ${lv}/${u.max}단계, 파편 ${c}개로 올리기`}">${c == null ? ko('최고 단계') : ko`파편 ${c}`}<small>${c == null ? '' : c > prof.shards ? ko`${c - prof.shards} 부족` : ko('올리기')}</small></button></div>`;
        }).join('');
        for (const b of $('labList').querySelectorAll('button')) b.onclick = () => {
          const id = b.dataset.id; if (!edit((s) => META.buy(s, id))) { draw.lab(); return; }
          A.play('unlock'); draw.lab();
          const again = $('labList').querySelector(`[data-id="${id}"]`); (again.disabled ? $('lab').querySelector('[data-focus]') : again).focus({ preventScroll: true });
        };
        $('refund').disabled = !META.UPGRADES.some((u) => META.level(prof, u.id));
      },
      records() {
        const t = F.totals(ctx.totals()), best = bestRun();
        $('totals').innerHTML = facts([[ko('출격 횟수'), num(t.games)], [ko('승리 횟수'), num(t.wins)], [ko('깬 작전'), `${MAP.progress().cleared}/${root.NF_FPS_OPS.OPS.length}`], [ko('누적 처치'), num(t.kills)], [ko('머리 처치'), num(t.heads)], [ko('장치 처치'), num(t.gear)], [ko('완료한 임무'), num(t.tasks)], [ko('최고 웨이브'), num(t.bestWave)], [ko('최고 기록'), best ? ko`${best.grade} · ${num(best.score)}점` : ko('없음'), true], [ko('모은 파편'), num(prof.earned), true]]);
        const has = (a) => t.got.includes(a.id), list = F.ACHIEVEMENTS;
        $('achT').textContent = ko`업적 ${list.filter(has).length}/${list.length}`;
        $('achList').innerHTML = list.map((a) => {
          const got = has(a), [n, max] = !got && a.at ? a.at(t) : [0, 0];
          return `<div class="ach${got ? ' got' : ''}">${PIC.icon(PIC.AWARD[a.id])}<b>${a.name}</b>${a.desc}<em>${got ? ko('달성') : line(max && `${num(n)}/${num(max)}`, ko`파편 ${a.pay}`)}</em></div>`;
        }).join('');
      },
      codex() { on.codex.draw(); },
      help() { labels(); for (const li of $('help').querySelectorAll('li[data-pic]')) if (!li.firstElementChild) li.insertAdjacentHTML('afterbegin', PIC.icon(li.dataset.pic)); },
      ...MAP.draw,
      ...MOVE.draw,
      ...SHARE.draw,
      pause() { $('pauseMain').hidden = false; $('pauseAsk').hidden = true; },
    };

    const PAD_ONLY = { fire: ko('사격'), aim: ko('정조준'), weaponPrev: ko('이전 무기'), weaponNext: ko('다음 무기') }, padName = (id) => PAD_ONLY[id] || actions(F).find((a) => a.id === 'fps.' + id).name;
    /* 조작 안내: 지금 쓰는 장치(터치·키보드·게임패드)에 맞춰 적는다 */
    // 휴대폰의 조작 안내: 싸움 화면을 줄여 그린 그림과, 단추마다 한 줄 설명
    function touchMap() {
      const at = (x, y, size, pic, name) => `<i class="b" style="left:${x}%;top:${y}%;--s:${size}">${PIC.icon(pic)}<span>${name}</span></i>`, say = (pic, name, text) => `<li>${PIC.icon(pic)}<b>${name}</b><span>${text}</span></li>`;
      return `<div class="mini" aria-hidden="true">${root.NF_FPS_MAP.scene('field', '-help')}<div class="zone l"><u></u><b>${ko('끌면 이동')}</b></div><div class="zone r"><b>${ko('끌면 조준')}</b></div>${at(90.5, 62, 1.35, 'fire', ko('사격'))}${at(89, 23, 0.9, 'reload', ko('장전'))}${at(78, 48, 0.9, 'dash', ko('대시'))}${at(78, 78, 0.9, 'jump', ko('점프'))}<p>${['rifle', 'shotgun', 'rail', 'nade', 'ult'].map((k, i) => `<i class="${i > 2 ? 'sk' : ''}">${PIC.icon(k)}</i>`).join('')}</p></div>
        <ul class="hows">${say('fire', ko('사격'), ko('누른 채 끌어도 조준됩니다'))}${say('dash', ko('대시'), ko('움직이는 쪽으로 빠르게 피하고, 그동안은 다치지 않습니다'))}${say('shotgun', ko('무기'), ko('아래 칸을 눌러 바꿉니다'))}${say('nade', ko('수류탄'), ko('몰려오는 적 한가운데에 던지세요'))}${say('ult', ko('궤도 폭격'), ko('싸우면 차오르고, 다 차면 쓸 수 있습니다'))}${say('turret', ko('포탑'), ko('빛나는 표식 곁에 서면 짓는 단추가 나옵니다'))}</ul>`;
    }
    function labels() {
      const pad = K.usePad; $('foeHint').textContent = pad ? ko('오른쪽 스틱으로 돌려 보기') : ko('끌어서 돌려 보기');
      $('how').textContent = touch && !pad ? ko('가로 화면이 편합니다.') : pad ? ko('메뉴에서는 A 선택, B 뒤로입니다.') : ko('키는 설정에서 바꿀 수 있습니다.');
      $('touchMap').hidden = !(touch && !pad); if (touch && !pad) { $('touchMap').innerHTML = touchMap(); $('keys').innerHTML = ''; return; }
      // 쓰임새별로 묶은 키. 패드에 없는 동작은 뺀다
      const pads = Object.entries(PADS), keyed = (id) => { if (!pad) return id === 'fire' ? ko('왼쪽 클릭') : id === 'aim' ? ko('오른쪽 클릭') : id === 'wheel' ? ko('휠') : id.startsWith('weapon') ? '' : LANG.word(S.keyName(S.key('fps.' + id))); const b = pads.find((q) => q[1] === id); return !b ? '' : b[0] === 'ls' ? ko('왼쪽 스틱 누르기') : b[0] === 'rs' ? ko('오른쪽 스틱 누르기') : PAD.LABELS[b[0]]; };
      const named = (id) => (id === 'wheel' ? ko('무기 바꾸기') : id.startsWith('shop') ? F.SHOP[id[4] - 1].name : padName(id)), pic = (id) => (/^w\d$/.test(id) ? F.WEAPONS[F.SLOTS[id[1] - 1]].id : id.startsWith('shop') ? F.SHOP[id[4] - 1].id : { fire: 'fire', aim: 'exec', build: 'turret', sprint: 'speed', depot: 'depot', reload: 'reload', jump: 'jump', dash: 'dash', nade: 'nade', ult: 'ult', last: 'spare', wheel: 'spare', weaponPrev: 'spare', weaponNext: 'spare' }[id]);
      const row = (id) => (keyed(id) ? `<div><kbd>${keyed(id)}</kbd>${pic(id) ? PIC.icon(pic(id)) : '<i></i>'}<span>${named(id)}</span></div>` : ''), walk = pad ? `<div><kbd>${ko('왼쪽 스틱')}</kbd><i></i><span>${ko('이동')}</span></div>` : `<p class="wasd">${['forward', 'left', 'back', 'right'].map((id) => `<kbd title="${named(id)}">${keyed(id)}</kbd>`).join('')}</p>`;
      const look = `<div><kbd>${pad ? ko('오른쪽 스틱') : ko('마우스')}</kbd><i></i><span>${ko('조준')}</span></div>`;
      $('keys').innerHTML = [[ko('이동'), walk, ['jump', 'dash', 'sprint']], [ko('싸움'), look, ['fire', 'aim', 'reload', 'nade', 'ult', 'build']], [ko('무기'), '', ['w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'last', 'wheel', 'weaponPrev', 'weaponNext']], [ko('그 밖'), '', ['pause', 'skip']], [ko('보급'), '', ['shop1', 'shop2', 'shop3', 'shop4', 'depot']]].map(([title, first, ids]) => `<section><h4>${title}</h4>${first}${ids.map(row).join('')}</section>`).join('');
    }

    /* 레벨업 카드 */
    // 이 카드가 어떤 진화·결합의 재료인지. 곧 열리는 것부터 두 개까지
    function hintLine(h) {
      const what = h.tier === 'evo' ? ko`${h.name} 진화` : ko`${h.name} 결합`;
      return h.opens ? `<em class="open">${ko`고르면 ${what} 열림`}</em>` : `<em>${what}${LANG.lang === 'ja' ? DOT : ' · '}${h.locked ? ko`Lv.${h.locked}부터` : h.missing.length ? ko`${h.missing.join(LANG.comma)}도 필요` : `${h.have}/${h.want}`}</em>`;
    }
    function cardHtml(g, k, i) {
      const n = g.p.perks[k.id] || 0, evo = k.tier === 'evo', from = evo && F.WEAPONS.find((w) => w.id === k.weapon).name;
      const foot = evo ? `<em>${ko`${from} 진화는 한 번뿐입니다`}</em>` : F.hints(g, k.id).slice(0, 2).map(hintLine).join('');
      return `<button class="card ${k.tier}" disabled><small><kbd>${i + 1}</kbd>${F.TIERS[k.tier].name}</small>${PIC.icon(evo ? k.weapon : k.id)}<b>${k.name}</b><span>${k.desc}</span>${evo ? '' : pips(n, k.max)}<span class="mix">${foot}</span></button>`;
    }
    function choice(g) {
      $('choiceT').textContent = ko`레벨 ${g.p.level - g.pendingLevels + 1} 달성`;
      const list = $('cards');
      list.innerHTML = g.choice.map((k, i) => cardHtml(g, k, i)).join('');
      [...list.children].forEach((b, i) => { b.onclick = () => on.pick(i); });
      const re = $('reroll'); $('rerollRow').hidden = !(g.rerolls > 0 || g.rerolled);
      re.disabled = true; re.innerHTML = `${ko`다시 뽑기 · ${g.rerolls || 0}회 남음`}<kbd>4</kbd>`;
      show('choice');
      // 사격 중 실수로 고르지 않도록 잠깐 뒤에 활성화
      const mine = g.choice; setTimeout(() => { if (g.choice !== mine) return; for (const b of list.children) b.disabled = false; re.disabled = !(g.rerolls > 0); }, 450);
    }

    /* 정비소: 여는 동안 전투가 멈춘다. 마지막 줄은 상점과 같은 보급 */
    function depot(g, keep) {
      const card = (key, pic, name, say, lv, max, cost, ok) => `<button class="fit" data-k="${key}" ${cost == null || cost > g.p.credits || !ok ? 'disabled' : ''}>${PIC.icon(pic)}<b>${name}${max > 1 ? pips(lv, max) : ''}</b><span>${say}</span><em>${cost == null ? (max > 1 ? ko('최고 단계') : ko('준비됨')) : `${num(cost)}◆`}</em></button>`;
      $('depotOre').textContent = num(g.p.credits); $('depotGun').textContent = ko`지금 든 무기: ${F.arm(g, g.p.weapon).name}`;
      $('depotList').innerHTML = F.DEPOT.map((d, i) => { const lv = d.level(g), max = d.cost.length; return card('d' + i, { mod: F.WEAPONS[g.p.weapon].id, tower: 'turret', gear: 'depot' }[d.id] || d.id, d.name, d.say(Math.min(max, lv + 1)), lv, max, F.depotCost(g, i), true); }).join('');
      $('depotMore').innerHTML = [2, 3].map((i) => card('s' + i, F.SHOP[i].id, F.SHOP[i].name, i === 2 ? ko('코어의 체력을 350 고칩니다') : ko('병사 셋이 전선에 섭니다'), 0, 1, F.price(g, i), F.SHOP[i].ok(g))).join('');
      for (const b of $('depot').querySelectorAll('.fit')) b.onclick = () => { const k = b.dataset.k; on.fit(k[0], Number(k.slice(1))); depot(g, k); };
      if (!keep) { opened = root.performance.now(); show('depot'); return; }
      const again = $('depot').querySelector(`[data-k="${keep}"]`); (again.disabled ? $('depotClose') : again).focus({ preventScroll: true });
    }

    // 가장 여러 번 쓰러뜨린 공격. 같으면 먼저 당한 것
    const worst = (why) => { const l = Object.entries(why).sort((a, b) => b[1] - a[1])[0]; return l ? ko`${F.byName(l[0])} ${l[1]}번` : ''; };
    /* 결과: { g, rating, pay, fresh, newBest } */
    // 이번 판에 싸운 방식: 적을 쓰러뜨린 무기와 그 수, 고른 강화와 단계
    function build(g) {
      const chip = (cls, pic, name, n) => `<li class="${cls}" title="${name}">${PIC.icon(pic)}<span class="sr">${name}</span>${n}</li>`, arms = F.SLOTS.map((i) => [i, g.stats.arms[F.WEAPONS[i].id] || 0]).filter(([i, n]) => n || g.p.evo[F.WEAPONS[i].id]);
      return arms.map(([i, n]) => chip(g.p.evo[F.WEAPONS[i].id] ? 'evo' : 'arm', F.WEAPONS[i].id, F.arm(g, i).name, num(n))).join('') + Object.entries(g.p.perks).filter(([, n]) => n).sort((a, b) => b[1] - a[1]).map(([id, n]) => chip(F.card(id).tier, id, F.card(id).name, n > 1 ? n : '')).join('');
    }
    function result(o) {
      const g = o.g, r = o.rating, s = g.stats, op = !!g.op;
      for (const id of ['resultStars', 'resultRows', 'toMap']) $(id).hidden = !op; for (const id of ['grade', 'toMenu']) $(id).hidden = op; $('resultTalkBox').hidden = $('nextOp').hidden = true;
      $('grade').textContent = r.grade;
      $('verdict').textContent = r.endless ? ko`무한 모드 웨이브 ${g.wave}에서 종료` : r.win ? ko('적 둥지를 파괴했습니다') : ko('코어가 파괴되었습니다');
      $('resultSub').textContent = line(g.daily && ko('오늘의 작전'), place(g.mapKey, g.diffKey), o.newBest && ko('최고 점수 갱신'));
      $('detail').innerHTML = facts((op ? [] : [[ko('점수'), num(r.score)], [ko('시간'), clock(g.t)], [ko('웨이브'), g.wave]]).concat([[ko('레벨'), g.p.level], [ko('처치'), num(s.kills)], [ko('머리 처치'), num(s.heads)], [ko('최대 연속 처치'), g.bestCombo], [ko('장치 처치'), num(s.gear)]], op ? [] : [[ko('쓴 광석'), num(s.spent)]], [[ko('쓰러진 횟수'), s.deaths]], worst(s.why) ? [[ko('가장 많이 쓰러진 까닭'), worst(s.why), true]] : [], s.moths ? [[ko('나방을 떨어뜨린 횟수'), s.falls, true]] : []));
      const kit = build(g); $(op ? 'advice' : 'detail').after($('resultBuildT'), $('resultBuild')); $('resultBuild').innerHTML = kit; $('resultBuildT').hidden = $('resultBuild').hidden = !kit;
      $('paid').textContent = '+' + num(o.pay.shards);
      $('payLines').innerHTML = o.pay.lines.map(([k, v]) => `<li>${k}<b>${v > 0 ? '+' : ''}${num(v)}</b></li>`).join('');
      $('unlocked').textContent = line(o.fresh.length && ko`새 업적: ${o.fresh.map((a) => a.name).join(LANG.comma)}`, o.met.length && ko`도감에 새 적 ${o.met.length}종`, o.armed.length && ko`도감에 새 무기 ${o.armed.length}종`);
      $('advice').textContent = r.endless ? '' : F.depotAdvice(g, r.win);
      $('endless').hidden = !r.win || op; if (op) MAP.result(o);
      const bits = o.pay.haul ? o.pay.haul.bits : 0, date = new Date();
      SHARE.set({ grade: op ? '' : r.grade, stars: op ? [1, 2, 4].filter((b) => bits & b).length : null, title: $('verdict').textContent, place: $('resultSub').textContent, day: date.toLocaleDateString(LANG.locale, { year: 'numeric', month: 'long', day: 'numeric' }), file: `${META.dayKey(date)}-${op ? g.op.id : g.mapKey}`,
        facts: [op ? [ko('시간'), clock(g.t)] : [ko('점수'), num(r.score)], op ? [ko('레벨'), g.p.level] : [ko('시간'), clock(g.t)], [ko('처치'), num(s.kills)], [ko('머리 처치'), num(s.heads)], [ko('최대 연속 처치'), g.bestCombo]], evos: Object.values(g.p.evo).filter(Boolean).map((id) => F.card(id).name) });
      const next = op && !$('nextOp').hidden; $('again').textContent = op ? ko('다시 하기') : ko('재출격'); $('again').classList.toggle('go', !next); $('again').toggleAttribute('data-focus', !next); $('nextOp').toggleAttribute('data-focus', next);
      if (op && r.win && g.op.def.ending && !(o.pay.haul && o.pay.haul.had & 1)) MAP.tale([g.op.def.outro, ...g.op.def.ending], () => show('result'), g.op.id); else show('result'); // 마지막 작전을 처음 깼을 때만 이야기를 끝까지 들려준다
    }
    function pause(g) {
      const tag = (pic, text) => `<span class="perk">${PIC.icon(pic)}${text}</span>`, perks = Object.values(g.p.evo).map((id) => tag(F.card(id).weapon, F.card(id).name)).concat(Object.entries(g.p.perks).filter(([, n]) => n).map(([id, n]) => tag(id, F.card(id).name + (n > 1 ? ' ×' + n : ''))));
      MAP.pause(g); $('pauseInfo').textContent = line(g.daily && ko('오늘의 작전'), g.op ? glue(g.op.def.name) : place(g.mapKey, g.diffKey), g.op && g.op.night && glue(ko('깊은 밤')), g.op && MAP.place(g.op.def), g.endless ? ko`무한 웨이브 ${g.wave}` : (!g.op || g.op.total > 0) && ko`웨이브 ${g.wave}`, glue(clock(g.t)));
      $('pausePerks').innerHTML = (g.daily ? ko`조건: ${g.daily.mutators.map((m) => ko`${m.name}(${m.good}, ${m.bad})`).join(DOT)}.` + ' ' : '') + (perks.length ? perks.join(' ') : ko('아직 고른 강화가 없습니다.'));
      $('guideOff').hidden = !on.guiding();
      show('pause');
    }

    /* ---- 연결 ---- */
    d.addEventListener('click', (e) => { if (settling(true) && e.target.closest && e.target.closest('#result,#tale')) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
    d.addEventListener('click', (e) => {
      const b = e.target.closest && e.target.closest('button'); if (!b) return;
      if (b.closest('.screen,.nf-set')) A.play('click');
      if (b.dataset.open) go(b.dataset.open); else if ('back' in b.dataset) back();
      if (b.closest('#hud')) b.blur(); // 전투 화면의 단추에 초점이 남으면 점프 키가 단추를 누른다
    });
    const press = { start: () => on.start({}), toMap: () => { on.menu(); go('ops'); }, dailyGo: () => { if (posted === today()) on.start({ daily: posted }); else { draw.daily(); toast(ko('자정이 지나 새 작전으로 바뀌었습니다. 조건을 확인하고 시작하세요')); } },  again: () => on.again(), endless: () => on.endless(), toMenu: () => on.menu(), resume: () => on.resume(), depotClose: () => on.resume(), photoShot: () => { const now = new Date(), two = (n) => String(n).padStart(2, '0'); A.play('shutter'); SHARE.set(Object.assign({ pic: on.snap(), facts: [], file: `photo-${META.dayKey(now)}-${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}` }, on.where())); go('brag'); }, guideOff: () => on.guideOff(), reroll: () => on.reroll() };
    for (const id in press) $(id).onclick = press[id];
    // 그만두기와 처음부터 다시는 같은 물음을 쓴다. 지금까지의 파편은 둘 다 받는다
    const ask = (id, text, yes, then) => { $('askText').textContent = text; $('quitYes').textContent = yes; $('quitYes').onclick = then; $('quitNo').onclick = () => { draw.pause(); $(id).focus(); }; $('quitPay').textContent = ko`지금까지의 성과로 파편 ${num(on.payNow())}개를 받습니다.`; $('pauseMain').hidden = true; $('pauseAsk').hidden = false; $('quitNo').focus(); };
    $('quit').onclick = () => ask('quit', ko('작전을 중단하고 첫 화면으로 나갈까요?'), ko('중단하기'), () => on.quit());
    $('redo').onclick = () => ask('redo', ko('지금 판을 끝내고 처음부터 다시 할까요?'), ko('다시 시작'), () => on.redo());
    $('refund').onclick = () => { const n = edit((s) => META.refund(s)); draw.lab(); toast(ko`파편 ${num(n)}개를 돌려받았습니다`); $('lab').querySelector('[data-focus]').focus(); };

    /* 키보드와 게임패드로 화면 움직이기 */
    const DIR = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
    root.addEventListener('keydown', (e) => {
      if (e.code === 'Tab' || DIR[e.code] || e.code === 'Enter') d.body.classList.add('keys');
      if (!open || (e.target.tagName === 'TEXTAREA' && e.code !== 'Escape' && e.code !== 'Tab')) return;
      if ((e.repeat && (e.code === 'Space' || e.code === 'Enter')) || settling(!e.repeat)) { e.preventDefault(); return; } // 누르고 있던 키의 반복은 단추를 누르지 않는다
      // 카드가 뜰 때 이동하느라 누르고 있던 화살표는 무시한다
      if (DIR[e.code] && !(e.repeat && open === 'choice' && !$('cards').contains(d.activeElement))) { e.preventDefault(); PAD.step($(open), DIR[e.code]); }
      else if (open === 'depot' && (e.code === 'Escape' || (!e.repeat && K.idOf(e.code) === 'depot' && root.performance.now() - opened > 200))) { e.preventDefault(); e.stopImmediatePropagation(); on.resume(); }
      else if (open === 'depot' && /^Digit[1-8]$/.test(e.code)) { const b = $('depot').querySelectorAll('.fit')[Number(e.code[5]) - 1]; if (!b.disabled) b.click(); }
      else if (open === 'tale' && e.code === 'Escape') { e.preventDefault(); MAP.endTale(); }
      else if (e.code === 'Escape' && open !== 'pause') { if (back()) e.preventDefault(); }
      else if (e.code === 'Tab') { // 초점이 가려진 화면으로 빠져나가지 않게 한다
        const f = [...$(open).querySelectorAll('button,a[href],textarea')].filter((x) => !x.disabled && x.offsetParent !== null), i = f.indexOf(d.activeElement);
        if (f.length && (e.shiftKey ? i <= 0 : i === f.length - 1)) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
      }
    });
    root.addEventListener('pointerdown', () => { d.body.classList.remove('keys'); if (open) settling(true); }, true);
    function padMenu(state, prev) {
      const hit = (b) => state.raw[b] && !(prev && prev.raw[b]);
      if (state.nav || state.raw.a) d.body.classList.add('keys');
      if (settings.isOpen()) { PAD.menu(settings.box, state, prev, settings.close); return true; }
      if (!open) return false; if (settling(!!Object.keys(state.raw).some((b) => !(prev && prev.raw[b])))) return true;
      if ((open === 'pause' && hit('start')) || (open === 'depot' && hit('back'))) { on.resume(); return true; }
      PAD.menu($(open), state, prev, () => { if (open === 'tale') MAP.endTale(); else if (open === 'depot') on.resume(); else if (open === 'pause') { if ($('pauseAsk').hidden) on.resume(); else $('quitNo').click(); } else back(); });
      return true;
    }
    return { MAP, show, go, back, toast, choice, result, pause, depot, labels, picked, edit, padMenu, today, start: (opt) => META.start(F, reread(), opt), get open() { return open; }, get busy() { return !!open || settings.isOpen(); } };
  }

  /* 화면 갱신 간격(초)을 규칙의 걸음(1/60초)에 맞춘다. 시각이 반올림되어 오므로 그대로 더하면 60Hz 화면에서 0·1·2걸음이 섞여 움직임이 떨린다 */
  function pace(dt) { for (const n of [1, 2]) if (Math.abs(dt - n / 60) < 0.0007 * n) return n / 60; return dt; }

  const api = { actions, controls, create, hear, pace, FAR, PADS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NF_FPS_UI = api;
})(typeof window !== 'undefined' ? window : globalThis);
