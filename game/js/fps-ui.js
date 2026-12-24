/* 최전선 — 전투 밖의 화면(메뉴·연구소·오늘의 작전·결과…), 동작 목록과 키 */
(function (root) {
  'use strict';
  /* ---- 동작과 키 ---- */
  // 다른 게임의 키 설정과 섞이지 않게 저장 이름 앞에 fps. 를 붙인다
  function actions(F) {
    const list = [['forward', '앞으로', 'KeyW'], ['back', '뒤로', 'KeyS'], ['left', '왼쪽으로', 'KeyA'], ['right', '오른쪽으로', 'KeyD'], ['jump', '점프', 'Space'], ['dash', '대시', 'KeyF'], ['sprint', '달리기', 'ShiftLeft'],
      ['reload', '장전', 'KeyR'], ['nade', '수류탄', 'KeyG'], ['ult', '궤도 폭격', 'KeyQ'], ['build', '포탑 짓기·강화', 'KeyE']];
    F.WEAPONS.forEach((w, i) => list.push(['w' + (i + 1), w.name, 'Digit' + (i + 1)]));
    F.SHOP.forEach((it, i) => list.push(['shop' + (i + 1), '보급: ' + it.name, 'Key' + 'ZXCV'[i]]));
    list.push(['depot', '정비소 열기', 'KeyB'], ['pause', '일시정지', 'KeyP'], ['skip', '안내 건너뛰기', 'KeyH']);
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
      name: (id) => k.usePad ? o.pad.label(id) : o.touch ? '' : S.keyName(S.key('fps.' + id)),
      tag: (id) => { const n = k.name(id); return n ? `[${n}] ` : ''; }, // 안내 문구 앞에 붙이는 단추 이름
    };
    return k;
  }

  /* ---- 방향 소리 ---- */
  // 소리별로 아무리 멀어도 남는 크기. 여기 없는 소리(내 총성·안내음)는 방향 없이 그대로 난다
  const FAR = { kill: 0.3, blast: 0.25, shot: 0.2, roar: 0.6, warn: 0.85, well: 0.4, implode: 0.35, hurt: 1, mothcry: 0.6, mothwing: 0.45, mothopen: 0.6, mothfall: 0.6, ember: 0.7, netzap: 0.7, swoop: 0.7, lamp: 0.6, gearup: 0.7, gearlost: 0.7, geardown: 0.4, shell: 0.6, ventwarn: 0.5, erupt: 0.5, charge: 0.6, discharge: 0.5, gearready: 0.4, gateopen: 0.6, gateslam: 0.4, digwarn: 0.7, digburst: 0.5, digsink: 0.4 };
  // p 가 바라보는 방향 기준으로 (x, z) 에서 나는 소리의 좌우(-1~1)와 크기(0~1)
  function hear(p, x, z, floor) {
    const dx = x - p.x, dz = z - p.z, dist = Math.hypot(dx, dz), side = dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw);
    // 바로 곁의 소리가 한쪽 귀로만 쏠리지 않게 가까울수록 가운데로 모은다
    return { pan: dist < 0.01 ? 0 : 0.85 * (side / dist) * Math.min(1, dist / 7), gain: Math.max(floor, 1 / (1 + Math.max(0, dist - 8) / 20)) };
  }

  /* ---- 화면 ---- */
  const MAP_NOTE = { field: '장애물 없는 넓은 평원, 고장 난 포대를 고쳐 쓸 수 있습니다', canyon: '바위는 탄환을 막고, 때마다 솟는 용암은 나와 적을 태웁니다', city: '석등이 탄환을 막고, 변압기를 쏘면 웅덩이까지 감전됩니다' };
  const num = (n) => Math.round(n).toLocaleString('ko-KR');
  const pct = (v) => Math.round(v * 100) + '%';
  const clock = (t) => `${Math.floor(t / 60)}분 ${Math.floor(t % 60)}초`;
  const facts = (list) => list.map(([k, v, wide]) => `<div${wide ? ' class="wide"' : ''}><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  const pips = (n, max) => `<span class="pips" aria-hidden="true">${Array.from({ length: max }, (_, i) => `<i${i < n ? ' class="on"' : ''}></i>`).join('')}</span>`;

  /* ctx: { F, META, S, A, K, PAD, touch, store, on: { start(opt), resume, quit, endless, menu, pick(i), reroll, map } } */
  function create(ctx) {
    const { F, META, S, A, K, PAD, touch, store, on } = ctx, d = root.document, $ = (id) => d.getElementById(id);
    const settings = S.panel({ touch }), stack = [];
    let open = null, toastT = 0, opened = 0, posted = ''; // posted: 화면에 보여 준 오늘의 작전의 날짜

    /* 판 사이에 남는 것. 다른 탭에서 바뀌었을 수 있으니 쓰기 전에 다시 읽는다 */
    let prof = META.load(store.get('nf_meta'));
    function reread() { const raw = store.get('nf_meta'); if (raw) prof = META.load(raw); return prof; }
    function edit(fn) { const r = fn(reread()); store.set('nf_meta', JSON.stringify(prof)); return r; }
    const today = () => META.dayKey(new Date());
    const has = (o, k) => Object.keys(o).includes(k); // 깨진 저장의 toString 같은 이름은 거른다
    const picked = (() => { let p = null; try { p = JSON.parse(store.get('nf_fps_pick')); } catch (e) { /* 기본값 */ } p = p || {}; return { map: has(F.MAPS, p.map) ? p.map : 'field', difficulty: has(F.DIFF, p.difficulty) ? p.difficulty : 'normal' }; })();
    // 최고 기록 "SS (24500점, 영웅)" 을 읽는다. 모르는 모양이면 없는 것으로 친다
    const bestRun = () => { const m = /^([A-Z]{1,3}) \((\d+)점/.exec(store.get('nf_fps_best') || ''); return m && { grade: m[1], score: Number(m[2]) }; };
    const place = (map, diff) => `${F.MAPS[map].name} · ${F.DIFF[diff].name}`;

    function show(id) {
      if (open) $(open).hidden = true;
      open = id; d.body.classList.toggle('cover', !!id);
      if (!id) { stack.length = 0; if (d.activeElement) d.activeElement.blur(); return; }
      if (draw[id]) { reread(); draw[id](); }
      $(id).hidden = false;
      const body = $(id).querySelector('.body'); if (body) body.scrollTop = 0;
      const f = $(id).querySelector('[data-focus]') || $(id); if (f.focus) f.focus({ preventScroll: true });
    }
    function go(id) { if (id === 'settings') { settings.open(); return; } stack.push([open, d.activeElement]); show(id); }
    function back() {
      if (!stack.length) return false;
      const [id, el] = stack.pop(); show(id); if (el && el.focus && el.offsetParent !== null) el.focus({ preventScroll: true });
      return true;
    }
    function toast(text) { $('toast').textContent = text; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { $('toast').hidden = true; }, Math.max(3500, text.length * 130)); }

    const draw = {
      menu() {
        const rule = META.daily(today(), F), best = bestRun(), won = prof.daily[rule.day];
        $('pickText').textContent = place(picked.map, picked.difficulty);
        $('dailyNote').textContent = won && won.win ? '오늘 승리함' : rule.mutators.map((m) => m.name).join(' · ');
        $('labNote').textContent = `파편 ${num(prof.shards)}`;
        $('best').textContent = best ? `최고 ${best.grade} · ${num(best.score)}점` : '아직 없음';
      },
      sortie() {
        const fill = (box, entries, cur, pick) => {
          box.innerHTML = entries.map(([k, name, note]) => `<button data-k="${k}" aria-pressed="${k === cur}">${name}<small>${note}</small></button>`).join('');
          for (const b of box.children) b.onclick = () => { pick(b.dataset.k); for (const o of box.children) o.setAttribute('aria-pressed', String(o === b)); store.set('nf_fps_pick', JSON.stringify(picked)); };
        };
        fill($('maps'), Object.entries(F.MAPS).map(([k, m]) => [k, m.name, MAP_NOTE[k] || '']), picked.map, (k) => { picked.map = k; on.map(k); });
        fill($('diffs'), Object.entries(F.DIFF).map(([k, v]) => [k, v.name, `적 체력 ${pct(v.hp)}<br>적 공격 ${pct(v.dmg)}<br>점수 ×${v.score}`]), picked.difficulty, (k) => { picked.difficulty = k; });
      },
      daily() {
        const rule = META.daily(posted = today(), F), mine = prof.daily[rule.day], [y, m, day] = rule.day.split('-').map(Number);
        $('dailyDay').textContent = `${y}년 ${m}월 ${day}일`;
        $('dailyFacts').innerHTML = facts([['전장', F.MAPS[rule.map].name], ['난이도', F.DIFF[rule.difficulty].name], ['오늘 최고 점수', mine ? num(mine.score) : '기록 없음'], ['첫 승리 보상', mine && mine.win ? '받음' : '파편 40']]);
        $('dailyRules').innerHTML = rule.mutators.map((x) => `<div><b>${x.name}</b><span class="good">${x.good}</span><span class="bad">${x.bad}</span></div>`).join('');
      },
      lab() {
        $('shards').textContent = num(prof.shards);
        $('labList').innerHTML = META.UPGRADES.map((u) => {
          const lv = META.level(prof, u.id), c = META.cost(prof, u.id), next = c == null ? '' : u.at(lv + 1);
          return `<div class="lab"><div><b>${u.name}</b>${pips(lv, u.max)}<p>${lv ? u.at(lv) + (next ? ' → ' + next.replace(/^\D*?(?=\+?\d)/, '') : '') : next}</p></div><button data-id="${u.id}" ${c == null || c > prof.shards ? 'disabled' : ''} aria-label="${u.name} ${lv}/${u.max}단계${c == null ? '' : `, 파편 ${c}로 올리기`}">${c == null ? '최고 단계' : `파편 ${c}`}<small>${c == null ? '' : c > prof.shards ? `${c - prof.shards} 부족` : '올리기'}</small></button></div>`;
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
        $('totals').innerHTML = facts([['출격', num(t.games)], ['승리', num(t.wins)], ['누적 처치', num(t.kills)], ['머리 처치', num(t.heads)], ['장치 처치', num(t.gear)], ['완료한 임무', num(t.tasks)], ['최고 웨이브', num(t.bestWave)], ['최고 기록', best ? `${best.grade} · ${num(best.score)}점` : '없음'], ['모은 파편', num(prof.earned)]]);
        const has = (a) => t.got.includes(a.id), list = F.ACHIEVEMENTS;
        $('achT').textContent = `업적 ${list.filter(has).length}/${list.length}`;
        $('achList').innerHTML = list.map((a) => {
          const got = has(a), [n, max] = !got && a.at ? a.at(t) : [0, 0];
          return `<div class="ach${got ? ' got' : ''}"><b>${a.name}</b>${a.desc}<em>${got ? '달성' : (max ? `${num(n)}/${num(max)} · ` : '') + `파편 ${a.pay}`}</em></div>`;
        }).join('');
      },
      help() { labels(); },
      pause() { $('pauseMain').hidden = false; $('pauseAsk').hidden = true; },
    };

    const PAD_ONLY = { fire: '사격', aim: '정조준', weaponPrev: '이전 무기', weaponNext: '다음 무기' }, padName = (id) => PAD_ONLY[id] || actions(F).find((a) => a.id === 'fps.' + id).name;
    /* 조작 안내: 지금 쓰는 장치(터치·키보드·게임패드)에 맞춰 적는다 */
    function labels() {
      const pad = K.usePad;
      $('how').textContent = touch && !pad ? '왼쪽을 끌면 이동, 오른쪽을 끌면 조준합니다. 사격 버튼은 누른 채 끌어도 조준됩니다. 가로 화면이 편합니다.'
        : pad ? '왼쪽 스틱으로 이동, 오른쪽 스틱으로 조준합니다. 메뉴에서는 A 선택, B 뒤로입니다.' : '마우스 조준 · 왼쪽 클릭 사격 · 오른쪽 클릭 정조준 · 휠 무기 바꾸기 · 키는 설정에서 바꿀 수 있습니다';
      const list = pad ? Object.entries(PADS).map(([b, id]) => [PAD.LABELS[b] + (b === 'ls' || b === 'rs' ? ' 누르기' : ''), padName(id)]) : touch ? [] : actions(F).map((a) => [S.keyName(S.key(a.id)), a.name]);
      $('keys').innerHTML = list.map(([k, name]) => `<div><kbd>${k}</kbd>${name}</div>`).join('');
    }

    /* 레벨업 카드 */
    // 이 카드가 어떤 진화·결합의 재료인지. 곧 열리는 것부터 두 개까지
    function hintLine(h) {
      const what = `${h.name} ${F.TIERS[h.tier].name}`;
      return h.opens ? `<em class="open">고르면 ${what} 열림</em>` : `<em>${what} · ${h.locked ? `Lv.${h.locked}부터` : h.missing.length ? h.missing.join(', ') + '도 필요' : `${h.have}/${h.want}`}</em>`;
    }
    function cardHtml(g, k, i) {
      const n = g.p.perks[k.id] || 0, evo = k.tier === 'evo', from = evo && F.WEAPONS.find((w) => w.id === k.weapon).name;
      const foot = evo ? `<em>${from}은 한 번만 진화합니다</em>` : F.hints(g, k.id).slice(0, 2).map(hintLine).join('');
      return `<button class="card ${k.tier}" disabled><small><kbd>${i + 1}</kbd>${F.TIERS[k.tier].name}</small><b>${k.name}</b><span>${k.desc}</span>${evo ? '' : pips(n, k.max)}<span class="mix">${foot}</span></button>`;
    }
    function choice(g) {
      $('choiceT').textContent = `레벨 ${g.p.level - g.pendingLevels + 1} 달성`;
      const list = $('cards');
      list.innerHTML = g.choice.map((k, i) => cardHtml(g, k, i)).join('');
      [...list.children].forEach((b, i) => { b.onclick = () => on.pick(i); });
      const re = $('reroll'); $('rerollRow').hidden = !(g.rerolls > 0 || g.rerolled);
      re.disabled = true; re.innerHTML = `다시 뽑기 · ${g.rerolls || 0}회 남음<kbd>4</kbd>`;
      show('choice');
      // 사격 중 실수로 고르지 않도록 잠깐 뒤에 활성화
      const mine = g.choice; setTimeout(() => { if (g.choice !== mine) return; for (const b of list.children) b.disabled = false; re.disabled = !(g.rerolls > 0); }, 450);
    }

    /* 정비소: 여는 동안 전투가 멈춘다. 마지막 줄은 상점과 같은 보급 */
    function depot(g, keep) {
      const card = (key, name, say, lv, max, cost, ok) => `<button class="fit" data-k="${key}" ${cost == null || cost > g.p.credits || !ok ? 'disabled' : ''}><b>${name}${max > 1 ? pips(lv, max) : ''}</b><span>${say}</span><em>${cost == null ? (max > 1 ? '최고 단계' : '준비됨') : `${num(cost)}◆`}</em></button>`;
      $('depotOre').textContent = num(g.p.credits); $('depotGun').textContent = `지금 든 무기: ${F.arm(g, g.p.weapon).name}`;
      $('depotList').innerHTML = F.DEPOT.map((d, i) => { const lv = d.level(g), max = d.cost.length; return card('d' + i, d.name, d.say(Math.min(max, lv + 1)), lv, max, F.depotCost(g, i), true); }).join('');
      $('depotMore').innerHTML = [2, 3].map((i) => card('s' + i, F.SHOP[i].name, i === 2 ? '코어의 체력을 350 고칩니다' : '병사 셋이 전선에 섭니다', 0, 1, F.price(g, i), F.SHOP[i].ok(g))).join('');
      for (const b of $('depot').querySelectorAll('.fit')) b.onclick = () => { const k = b.dataset.k; on.fit(k[0], Number(k.slice(1))); depot(g, k); };
      if (!keep) { opened = root.performance.now(); show('depot'); return; }
      const again = $('depot').querySelector(`[data-k="${keep}"]`); (again.disabled ? $('depotClose') : again).focus({ preventScroll: true });
    }

    // 가장 여러 번 쓰러뜨린 공격. 같으면 먼저 당한 것
    const worst = (why) => { const l = Object.entries(why).sort((a, b) => b[1] - a[1])[0]; return l ? `${F.byName(l[0])} ${l[1]}번` : ''; };
    /* 결과: { g, rating, pay, fresh, newBest } */
    function result(o) {
      const g = o.g, r = o.rating, s = g.stats;
      $('grade').textContent = r.grade;
      $('verdict').textContent = r.endless ? `무한 모드 웨이브 ${g.wave}에서 종료` : r.win ? '적 둥지를 파괴했습니다' : '코어가 파괴되었습니다';
      $('resultSub').textContent = (g.daily ? '오늘의 작전 · ' : '') + place(g.mapKey, g.diffKey) + (o.newBest ? ' · 최고 점수 갱신' : '');
      $('detail').innerHTML = facts([['점수', num(r.score)], ['시간', clock(g.t)], ['웨이브', g.wave], ['레벨', g.p.level], ['처치', num(s.kills)], ['머리 처치', num(s.heads)], ['최대 연속 처치', g.bestCombo], ['장치 처치', num(s.gear)], ['쓴 광석', num(s.spent)], ['쓰러진 횟수', s.deaths]].concat(worst(s.why) ? [['가장 많이 쓰러진 까닭', worst(s.why), true]] : [], s.moths ? [['나방을 떨어뜨린 횟수', s.falls, true]] : []));
      $('paid').textContent = '+' + num(o.pay.shards);
      $('payLines').innerHTML = o.pay.lines.map(([k, v]) => `<li>${k}<b>${v > 0 ? '+' : ''}${num(v)}</b></li>`).join('');
      $('unlocked').textContent = o.fresh.length ? '새 업적: ' + o.fresh.map((a) => a.name).join(', ') : '';
      $('advice').textContent = r.endless ? '' : F.depotAdvice(g, r.win);
      $('endless').hidden = !r.win;
      show('result');
    }
    function pause(g) {
      const perks = Object.values(g.p.evo).map((id) => F.card(id).name).concat(Object.entries(g.p.perks).filter(([, n]) => n).map(([id, n]) => F.card(id).name + (n > 1 ? ' ×' + n : '')));
      $('pauseInfo').textContent = `${g.daily ? '오늘의 작전 · ' : ''}${place(g.mapKey, g.diffKey)} · ${g.endless ? '무한 ' : ''}웨이브 ${g.wave} · ${clock(g.t)}`;
      $('pausePerks').textContent = (g.daily ? `조건: ${g.daily.mutators.map((m) => `${m.name}(${m.good}, ${m.bad})`).join(' · ')}. ` : '') + (perks.length ? '강화: ' + perks.join(' · ') : '아직 고른 강화가 없습니다.');
      $('guideOff').hidden = !on.guiding();
      show('pause');
    }

    /* ---- 연결 ---- */
    d.addEventListener('click', (e) => {
      const b = e.target.closest && e.target.closest('button'); if (!b) return;
      if (b.closest('.screen,.nf-set')) A.play('click');
      if (b.dataset.open) go(b.dataset.open); else if ('back' in b.dataset) back();
      if (b.closest('#hud')) b.blur(); // 전투 화면의 단추에 초점이 남으면 점프 키가 단추를 누른다
    });
    const press = { start: () => on.start({}), sortieGo: () => on.start({}), dailyGo: () => { if (posted === today()) on.start({ daily: posted }); else { draw.daily(); toast('자정이 지나 새 작전으로 바뀌었습니다. 조건을 확인하고 시작하세요'); } },  again: () => on.again(), endless: () => on.endless(), toMenu: () => on.menu(), resume: () => on.resume(), depotClose: () => on.resume(), guideOff: () => on.guideOff(), reroll: () => on.reroll(), quitYes: () => on.quit() };
    for (const id in press) $(id).onclick = press[id];
    $('quit').onclick = () => { $('quitPay').textContent = `지금까지의 성과로 파편 ${num(on.payNow())}개를 받습니다.`; $('pauseMain').hidden = true; $('pauseAsk').hidden = false; $('quitNo').focus(); };
    $('quitNo').onclick = () => { draw.pause(); $('quit').focus(); };
    $('refund').onclick = () => { const n = edit((s) => META.refund(s)); draw.lab(); toast(`파편 ${num(n)}개를 돌려받았습니다`); $('lab').querySelector('[data-focus]').focus(); };

    /* 키보드와 게임패드로 화면 움직이기 */
    const DIR = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
    root.addEventListener('keydown', (e) => {
      if (e.code === 'Tab' || DIR[e.code] || e.code === 'Enter') d.body.classList.add('keys');
      if (!open) return;
      // 카드가 뜰 때 이동하느라 누르고 있던 화살표는 무시한다
      if (DIR[e.code] && !(e.repeat && open === 'choice' && !$('cards').contains(d.activeElement))) { e.preventDefault(); PAD.step($(open), DIR[e.code]); }
      else if (open === 'depot' && (e.code === 'Escape' || (!e.repeat && K.idOf(e.code) === 'depot' && root.performance.now() - opened > 200))) { e.preventDefault(); e.stopImmediatePropagation(); on.resume(); }
      else if (open === 'depot' && /^Digit[1-8]$/.test(e.code)) { const b = $('depot').querySelectorAll('.fit')[Number(e.code[5]) - 1]; if (!b.disabled) b.click(); }
      else if (e.code === 'Escape' && open !== 'pause') { if (back()) e.preventDefault(); }
      else if (e.code === 'Tab') { // 초점이 가려진 화면으로 빠져나가지 않게 한다
        const f = [...$(open).querySelectorAll('button,a[href]')].filter((x) => !x.disabled && x.offsetParent !== null), i = f.indexOf(d.activeElement);
        if (f.length && (e.shiftKey ? i <= 0 : i === f.length - 1)) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
      }
    });
    root.addEventListener('pointerdown', () => d.body.classList.remove('keys'), true);
    function padMenu(state, prev) {
      const hit = (b) => state.raw[b] && !(prev && prev.raw[b]);
      if (state.nav || state.raw.a) d.body.classList.add('keys');
      if (settings.isOpen()) { PAD.menu(settings.box, state, prev, settings.close); return true; }
      if (!open) return false;
      if ((open === 'pause' && hit('start')) || (open === 'depot' && hit('back'))) { on.resume(); return true; }
      PAD.menu($(open), state, prev, () => { if (open === 'depot') on.resume(); else if (open === 'pause') { if ($('pauseAsk').hidden) on.resume(); else $('quitNo').click(); } else back(); });
      return true;
    }
    return { show, go, back, toast, choice, result, pause, depot, labels, picked, edit, padMenu, today, start: (opt) => META.start(F, reread(), opt), get open() { return open; }, get busy() { return !!open || settings.isOpen(); } };
  }

  /* 화면 갱신 간격(초)을 규칙의 걸음(1/60초)에 맞춘다. 시각이 반올림되어 오므로 그대로 더하면 60Hz 화면에서 0·1·2걸음이 섞여 움직임이 떨린다 */
  function pace(dt) { for (const n of [1, 2]) if (Math.abs(dt - n / 60) < 0.0007 * n) return n / 60; return dt; }

  const api = { actions, controls, create, hear, pace, FAR, PADS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NF_FPS_UI = api;
})(typeof window !== 'undefined' ? window : globalThis);
