/* 최전선 — 전투 화면의 막대·글자·알림. 규칙(g)을 읽어 보여 주기만 한다 */
(function (root) {
  'use strict';
  const LANG = root.NF_FPS_LANG, { ko } = LANG, { icon } = root.NF_FPS_ICONS;
  const bossName = (e) => root.NF_FPS.nameOf(e);
  // 등불 나방은 때를 노려야 하므로 지금 무엇을 할지를 체력 자리에 적는다
  const MOTH = { drink: ko('심장이 드러났습니다 · 지금 쏘세요'), down: ko('떨어졌습니다 · 지금 몰아치세요') };
  // 빙하 가오리는 어디에 있는지에 따라 할 일이 다르다
  const RAY = { swim: ko('얼음 밑 · 그림자를 살피세요'), aim: ko('솟구칩니다 · 금이 간 자리를 피하세요'), run: ko('지느러미가 얼음을 가릅니다 · 옆으로'), air: ko('뛰어올랐습니다 · 그림자를 피하세요'), strand: ko('얼음 위에 얹힘 · 빛나는 아가미를 쏘세요'), flip: ko('뒤집혔습니다 · 지금 몰아치세요'), sink: ko('얼음 밑으로 숨는 중') };
  const bossState = (e) => e.variant === 'ray' && RAY[e.mode] ? `${RAY[e.mode]} · ${Math.ceil(e.hp / e.max * 100)}%` : (e.shield > 0 ? ko('보호막 · 머리를 노리세요') : (e.variant === 'moth' && MOTH[e.mode]) || [e.enraged && ko('광폭화'), e.variant === 'moth' && (e.mode === 'sit' || e.mode === 'cast') && ko('날개로 막는 중'), Math.ceil(e.hp / e.max * 100) + '%'].filter(Boolean).join(' · '));

  // ctx: { F, K, S, store } — K 는 지금 쓰는 장치의 단추 이름을 알려 준다
  function create(ctx) {
    const { F, K, S, store } = ctx, $ = (id) => root.document.getElementById(id);
    const ICE = root.NF_FPS_HARBOR_OPS.hud(F), G = root.NF_FPS_GUIDE, notice = G.notices(), guide = G.guide(F);
    let mine = null; const born = [], left = []; // mine: 칸을 그려 준 판. 새 판의 첫 그림에서는 새 무기로 치지 않는다. born: 칸이 열린 때(25초 동안 빛난다)
    const slots = [...root.document.querySelectorAll('.wp')], tips = new Set((store.get('nf_hints') || '').split(','));
    slots.forEach((b, k) => { b.lastElementChild.insertAdjacentHTML('beforebegin', icon(F.WEAPONS[F.SLOTS[k]].id) + '<em><u></u></em>'); }); const bars = slots.map((b) => b.querySelector('em u')); for (const [id, name] of [['nade', 'nade'], ['ult', 'ult'], ['fireBtn', 'fire'], ['jumpBtn', 'jump'], ['dashBtn', 'dash'], ['reloadBtn', 'reload']]) $(id).lastElementChild.insertAdjacentHTML('beforebegin', icon(name));
    const fill = (id, k) => { const v = Math.round(Math.max(0, Math.min(1, k)) * 50) * 2 + '%', s = $(id).style; if (s.getPropertyValue('--full') !== v) s.setProperty('--full', v); }; let wait = 9; // 칸이 아래에서부터 차오른다. wait: 이번 수류탄을 기다리는 시간
    let shown = null, lesson = '', tiles = '', bottom = 0, measured = 0;
    const text = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
    const width = (id, k) => { $(id).style.width = Math.max(0, Math.min(1, k)) * 100 + '%'; };

    /* 상황에 맞는 도움말: 끝까지 보여 준 것은 다시 나오지 않는다 */
    const byGear = (g, kind, ok) => g.sites.some((s) => s.kind === kind && ok(s, Math.hypot(s.x - g.p.x, s.z - g.p.z)));
    const TIPS = [
      ['nade', (g) => g.wave >= 2, () => ko`${K.tag('nade')}적이 뭉치면 수류탄을 던지세요`],
      ['ult', (g) => g.p.ult >= 100, () => K.hands() ? ko('궤도 폭격 준비. 폭격 버튼을 누르세요') : ko`${K.tag('ult')}궤도 폭격 준비. 바닥을 겨누고 누르세요`, (g) => g.p.ult >= 100],
      ['boss', (g) => g.hazards.some((h) => !h.line && !h.kind), () => ko('붉은 원에서 벗어나거나 점프하세요')],
      ['moth', (g) => g.enemies.some((e) => e.variant === 'moth' && (e.mode === 'sit' || e.mode === 'cast')), () => ko('나방이 날개를 펴고 등불을 마실 때 가슴의 심장을 쏘세요'), (g) => g.enemies.some((e) => e.variant === 'moth')],
      ['net', (g) => g.hazards.some((h) => h.kind === 'net'), () => ko('지그재그 빛줄은 줄 사이로 피하거나 점프로 넘으세요')],
      ['swoop', (g) => g.hazards.some((h) => h.kind === 'swoop'), () => ko('화살표 길은 나방이 덮칠 자리입니다. 옆으로 피하세요')],
      ['dark', (g) => g.hazards.some((h) => h.kind === 'dark'), () => ko('등불이 꺼지기 전에 켜진 등불 곁으로 가세요'), (g) => g.hazards.some((h) => h.kind === 'dark')],
      ['battery', (g) => g.wave && byGear(g, 'battery', (s, d) => d < 16 && s.own < 1 && s.rest <= 0), () => ko('고장 난 포대 곁에 잠시 서 있으면 고쳐져 적을 쏩니다')],
      ['shell', (g) => g.hazards.some((h) => h.kind === 'shell'), () => ko('십자 원은 적이 차지한 포대의 포격입니다. 벗어나세요')],
      ['light', (g) => g.wave && byGear(g, 'light', (s, d) => d < 14 && s.state === 'off'), () => ko('탐조등 곁에 서면 보는 쪽을 비춥니다. 빛 속의 적은 느려지고 더 크게 다칩니다')],
      ['lightkeep', (g) => byGear(g, 'light', (s) => s.held && s.heat > s.max * 0.9), () => ko('탐조등은 떠난 뒤에도 데운 만큼 그쪽을 비춥니다. 길을 비추어 두고 싸우세요')],
      ['whelk', (g) => g.enemies.some((e) => e.type === 'whelk' && Math.hypot(e.x - g.p.x, e.z - g.p.z) < 24), () => ko('얼음고둥은 껍데기 속에서 거의 다치지 않습니다. 몸을 내밀 때 쏘거나 빛과 폭발로 껍데기를 깨세요')],
      ['ray', (g) => g.hazards.some((h) => h.kind === 'breach'), () => ko('금이 도는 원에서 곧 솟습니다. 벗어난 뒤 얹힌 가오리의 아가미를 쏘세요')],
      ['fin', (g) => g.hazards.some((h) => h.kind === 'fin'), () => ko('붉은 길은 지느러미가 가를 자리입니다. 옆으로 피하거나 점프로 넘으세요')],
      ['vent', (g) => byGear(g, 'vent', (s, d) => d < 26 && s.state === 'warn'), () => ko('물결치는 땅에서 곧 용암이 솟습니다. 적은 그 위로 끌어들이세요')],
      ['coil', (g) => g.wave && byGear(g, 'coil', (s, d) => d < 24 && s.state === 'ready'), () => ko('빛나는 변압기를 쏘면 방전해 둘레의 적이 마비됩니다')],
      ['gate', (g) => g.enemies.some((e) => e.type === 'gate' && Math.hypot(e.x - g.p.x, e.z - g.p.z) < 28), () => ko('철문게는 정면을 막습니다. 옆이나 뒤로 돌아 등불을 쏘세요')],
      ['burrow', (g) => g.enemies.some((e) => e.under), () => ko('땅 위로 솟은 등가시는 땅거미입니다. 바닥이 들썩이는 원에서 솟습니다')],
      ['depot', (g) => F.shopOpen(g) && g.p.credits >= 600, () => ko`${K.tag('depot')}정비소에서 광석으로 무기와 병사를 강화하세요`, (g) => F.shopOpen(g)],
      ['laser', (g) => g.hazards.some((h) => h.line), () => ko('붉은 띠는 광선이 지나갈 자리입니다')],
      ['veil', (g) => g.enemies.some((e) => e.type === 'veil'), () => ko('보랏빛 장막 안으로 들어가서 쏘세요')],
      ['anchor', (g) => F.unlocked(g, 5), () => ko`${K.tag('w' + (F.SLOTS.indexOf(5) + 1))}중력닻은 적을 모으고 장막을 끕니다`],
      ['rail', (g) => F.unlocked(g, 2) && F.unlocked(g, 0) && g.p.weapon !== 2 && g.enemies.some((e) => e.type === 'boss' && !e.variant), () => ko`${K.tag('w' + (F.SLOTS.indexOf(2) + 1))}거대 개체에는 레일건이 잘 듣습니다. 머리를 노리세요`, (g) => g.enemies.some((e) => e.type === 'boss')],
      ['rest', (g) => g.p.level >= 4 && g.p.reloadT > 0, () => ko`${K.tag('last')}넣어 둔 무기는 저절로 장전됩니다. 장전 대신 무기를 바꿔 보세요`],
      ['charge', (g) => g.enemies.some((e) => e.wind > 0), () => ko('노란 선은 돌진할 길입니다. 옆으로 피하세요')],
    ];
    function tip(g) {
      if (g.p.dead) return;
      for (const [id, when, say, ok] of TIPS) if (!tips.has(id) && when(g)) notice.push('tip', say(), { ok: ok && (() => ok(g)), done: () => { tips.add(id); store.set('nf_hints', [...tips].join(',')); } });
    }

    /* 작전: 웨이브 수와 지금 할 일을 한 줄로, 지킬 것의 체력은 위쪽 두 막대로 */
    const CART = { go: ko('수레 전진 중'), foe: ko('적이 수레를 막고 있습니다'), far: ko('수레 곁으로 가세요') };
    // 남은 시간. 가로 휴대폰에서는 줄을 따로 차지하지 않고 첫 줄에 함께 적는다
    const mmss = (v) => { const t = Math.max(0, Math.ceil(v)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; }, slimClock = (g) => g.op.clock != null && K.hands() && root.innerHeight < root.innerWidth;
    function opLine(g) {
      const o = g.op, ice = ICE.line(g); if (ice) return ice; const slim = slimClock(g), left = g.enemies.length + g.queue.length, foes = ko`남은 적 ${left}`, ph = o.def.phases[o.n], first = !g.wave && !g.tower.open, count = o.total ? ko`웨이브 ${Math.max(1, g.wave)}/${o.total}` : ko`방어탑 ${o.n + 1}/${o.def.phases.length}`;
      if (o.cart) return `${count} · ${o.cart.state === 'rest' ? ko`${Math.max(0, Math.ceil(o.rest))}초 뒤 출발` : CART[o.cart.state] || foes}`;
      if (ph.tower && o.calling && !slim) return ko`부른 무리를 모두 잡으세요 · ${foes}`; // 세로 휴대폰에서 앞에 웨이브까지 적으면 남은 수가 일시정지 단추 뒤로 숨는다
      if (ph.tower) return `${slim ? ko`남은 시간 ${mmss(o.clock)}` : count} · ${o.calling ? ko`부른 무리를 모두 잡으세요 · ${foes}` : g.tower.hive ? ko('적 둥지를 부수세요') : ko('방어탑을 부수세요')}`;
      if (first) return g.hold ? ko('첫 웨이브 대기 중') : ko`첫 웨이브까지 ${Math.max(0, Math.ceil(g.waveT))}초`;
      return `${count} · ${o.k < ph.hold.length && !g.queue.length && g.enemies.length <= 2 ? (g.hold ? ko('보급 시간') : ko`다음까지 ${Math.max(0, Math.ceil(g.waveT))}초`) : foes}`;
    }
    // 위쪽 두 막대에 무엇을 보일지: [이름, 남은 비율, 우리 것인가, 닫혔는가]
    function gauges(g) {
      const o = g.op, tw = g.tower, core = [ko('내 코어'), g.core.hp / g.core.max, true];
      const ice = o && ICE.gauges(g); if (ice) return ice; if (o && o.wards.length) return o.wards.map((w) => [w.name, w.hp / w.max, true, w.hp <= 0]);
      if (o && !o.def.phases.some((p) => p.tower)) return [core];
      if (g.endless) return [core]; const n = o ? o.def.phases.filter((p) => p.tower).length : 0;
      return [core, [tw.hive ? ko('적 둥지') : o ? (n > 1 && !o.def.last ? ko`적 방어탑 ${o.n + 1}/${n}` : ko('적 방어탑')) : ko`적 방어탑 ${g.stage + 1}/3`, tw.hp / tw.max, false, !tw.open]];
    }
    // 지금 가야 할 지킬 것: 맞고 있는 것, 몰려오는 쪽, 쉬는 동안에는 고칠 것. 화면 안에 있을 때는 이름과 체력이 이미 보이므로(fps-ops-view.js 의 tags) 화면 밖일 때만 가리킨다
    function ward(g) {
      const o = g.op, up = o.wards.filter((w) => w.hp > 0), at = (w, fix) => ({ x: w.x, y: 1.2, z: w.z, name: fix || w.name, away: !fix }), dist = (w) => Math.hypot(w.x - g.p.x, w.z - g.p.z);
      if (o.cart) return o.cart.state === 'far' || dist(o.cart) > 14 ? at(o.cart) : null; const hit = up.filter((w) => w.hitT < 3).sort((a, b) => a.hp - b.hp)[0]; if (hit) return dist(hit) > 9 ? at(hit) : null;
      if (g.enemies.length) { const w = o.side && up.find((q) => q.side === o.side); return w && dist(w) > 12 ? at(w) : null; } const sick = up.filter((w) => w.hp < w.max * 0.95).sort((a, b) => a.hp - b.hp)[0]; return sick && dist(sick) > 5 ? at(sick, ko`${sick.name} 고치기`) : null;
    }

    function waveLine(g) {
      if (g.op) return opLine(g);
      if (!g.wave && g.hold) return ko('첫 웨이브 대기 중');
      if (!g.wave) return ko`첫 웨이브까지 ${Math.max(0, Math.ceil(g.waveT))}초`;
      const head = g.endless ? ko`무한 웨이브 ${g.wave}` : ko`웨이브 ${g.wave}/${F.STAGES.length * F.WAVES_PER_STAGE}`, left = g.enemies.length + g.queue.length;
      if (g.tower.open) return `${head} · ${g.tower.hive ? ko('적 둥지를 부수세요') : ko('방어탑을 부수세요')}`;
      const last = !g.endless && g.wave >= (g.stage + 1) * F.WAVES_PER_STAGE;
      if (g.hold) return `${head} · ${ko('보급 시간')}`;
      return !last && !g.queue.length && g.enemies.length <= 2 ? `${head} · ${ko`다음까지 ${Math.max(0, Math.ceil(g.waveT))}초`}` : `${head} · ${ko`남은 적 ${left}`}`;
    }

    function drawBoss(g) {
      const list = g.enemies.filter((e) => e.type === 'boss' && e.hp > 0), e = list[0];
      $('boss').hidden = !e;
      if (!e) return;
      text('bossName', list.length > 1 ? ko`${bossName(e)} 외 ${list.length - 1}` : bossName(e));
      text('bossState', bossState(e));
      width('bossBar', e.hp / e.max); $('boss').classList.toggle('shield', e.shield > 0 || e.mode === 'sit' || e.mode === 'cast'); $('boss').classList.toggle('open', ['drink', 'down', 'strand', 'flip'].includes(e.mode));
    }

    // 웨이브 사이의 임무: 무엇을, 얼마나, 무엇을 받는지 한 줄로
    function drawTask(g) {
      const o = g.op; if (o) { // 시간이 정해진 단계의 남은 시간
        const t = Math.ceil(o.clock || 0), hurry = o.clock != null && t <= 30, slim = slimClock(g); $('wave').classList.toggle('hurry', slim && hurry); $('task').hidden = o.clock == null || slim; if ($('task').hidden) return;
        text('taskTag', ko('남은 시간')); text('taskText', ''); text('taskTime', mmss(o.clock)); text('taskPay', ''); width('taskBar', o.clock / o.def.phases[o.n].limit); $('task').classList.toggle('hurry', hurry); return;
      }
      $('task').classList.remove('hurry'); $('wave').classList.remove('hurry'); text('taskTag', ko('임무')); const v = F.taskView(g), packed = K.hands() && root.innerHeight < root.innerWidth && !$('shop').hidden && !$('notice').hidden; // 가로 휴대폰에서 상점과 알림이 함께 뜨면 자리를 비켜 준다
      $('task').hidden = !v || g.p.dead > 0 || packed; if (!v) return;
      text('taskText', v.goal && !v.wait ? `${v.name} ${v.have}/${v.goal}` : v.name); text('taskTime', v.wait ? ko('다음 웨이브부터') : ko`${Math.ceil(v.left)}초`); text('taskPay', `◆ ${v.pay}`); width('taskBar', v.left / v.max);
    }

    // 배운 강화: 결합을 앞에(진화한 무기는 아래 무기 칸이 금색으로 보여 준다), 나머지는 많이 올린 것부터 카드와 같은 그림과 단계로
    function drawPerks(g) {
      const key = JSON.stringify(g.p.perks);
      if (key === tiles) return;
      tiles = key;
      const rank = { combo: 50 }, list = Object.entries(g.p.perks).filter(([, n]) => n).map(([id, n]) => [F.card(id), n]);
      list.sort((a, b) => (rank[b[0].tier] || 0) + b[1] - (rank[a[0].tier] || 0) - a[1]);
      $('perks').innerHTML = list.map(([k, n]) => `<span class="${k.tier}" title="${k.name}">${icon(k.id)}<i class="sr">${k.name}</i>${n > 1 ? `<b>${n}</b>` : ''}</span>`).join('');
    }

    function drawNotice(g, dt) {
      const now = dt ? notice.tick(dt) : notice.now, v = now || g.over ? null : guide.view(g);
      if (v) { // 알림이 없을 때 첫 판 안내가 그 자리에 머문다
        const say = G.say(v.id, K, S.get('autoFire')), by = K.hands() ? '' : !K.usePad ? K.name('skip') : v.id === 'supply' ? '' : K.name('depot'), key = v.id + say + by;
        if (key !== lesson) { lesson = key; $('notice').className = 'guide'; text('noticeTag', ko`안내 ${v.no}/${v.total}`); text('noticeText', say); $('skip').innerHTML = ko('건너뛰기') + (by && ` <i>${by}</i>`); }
        text('noticeCount', v.goal > 1 && v.id !== 'move' ? `${v.have}/${v.goal}` : ''); width('noticeBar', v.have / v.goal); $('notice').hidden = false; shown = v; return;
      }
      if (now === shown) return;
      shown = now; lesson = ''; const box = $('notice'); box.hidden = !now;
      if (!now) return;
      box.className = now.kind; text('noticeTag', now.kind === 'boss' ? ko('경고') : ''); text('noticeText', now.text); text('noticeCount', '');
    }

    return {
      notice, guide, bossName,
      // 위쪽 묶음이 끝나는 높이: 목표 표시가 알림과 겹치지 않게 한다
      get bottom() { return bottom; },
      // 가야 할 곳: 방어탑, 안내 중이면 포탑 자리. 정찰체는 화면 밖에 있을 때만 화살표로 알린다
      goal(g) {
        const pad = guide.view(g) && guide.target(g), scout = g.enemies.find((e) => e.scout && !e.leave), lamp = g.hazards.find((h) => h.kind === 'dark');
        const ice = g.op && ICE.goal(g); if (ice) return ice; const keep = g.op && g.op.wards.length && !lamp ? ward(g) : null; if (keep) return keep;
        return lamp ? { x: lamp.x, y: 4.6, z: lamp.z, name: ko('켜진 등불') } : pad ? { x: pad.x, y: 3.2, z: pad.z, name: ko('포탑 자리') } : g.tower.open ? { x: 0, y: 11, z: g.tower.z, name: ko('목표') } : scout ? { x: scout.x, y: scout.y, z: scout.z, name: ko('정찰체'), away: true } : null;
      },
      reset() { mine = null; for (const b of slots) b.classList.remove('fresh'); notice.clear(); shown = null; lesson = ''; $('notice').hidden = true; tiles = ''; $('dead').hidden = true; },
      // dt 가 0이면 멈춘 화면이다 (일시정지, 카드 고르기)
      update(g, dt) {
        const p = g.p, w = F.arm(g, p.weapon);
        width('hpBar', p.hp / p.max); width('shBar', p.maxSh ? p.sh / p.maxSh : 0); text('hpText', `${Math.ceil(p.hp)} + ${Math.ceil(p.sh)}`);
        text('ammo', String(p.ammo[p.weapon])); text('mag', '/ ' + F.magSize(g, p.weapon)); $('ammo').classList.toggle('hot', p.ventT > 0); text('wname', `${w.name} · Mk.${F.weaponTier(g)}`);
        text('level', 'Lv.' + p.level); width('xpBar', p.xp / F.xpNeed(p.level)); text('credits', p.credits > 99999 ? Math.floor(p.credits / 1000) + 'k' : String(p.credits)); // 좁은 화면에서 탄약 숫자와 겹치지 않게
        const [a, b] = gauges(g); text('wave', waveLine(g)); text('coreName', a[0]); width('coreBar', a[1]);
        $('towerBox').hidden = !b; if (b) { text('towerName', b[0]); width('towerBar', b[1]); $('towerBox').classList.toggle('shut', !!b[3]); $('towerBox').classList.toggle('ours', b[2]); }
        // fresh: 새로 얻고 아직 들어 보지 않은 무기
        slots.forEach((b, k) => { const i = F.SLOTS[k], ok = F.unlocked(g, i); b.classList.toggle('on', i === p.weapon); if (ok && b.classList.contains('locked') && g.p === mine) { b.classList.add('fresh'); born[k] = g.t; } if (i === p.weapon || !ok || g.t - born[k] > 25) b.classList.remove('fresh'); b.classList.toggle('locked', !ok); const s = b.lastElementChild, a = F.arm(g, i), t = !ok ? (g.op && g.op.def.only != null ? ko('멈춤') : 'Lv.' + a.lv) : LANG.tail(a.tag || a.name); b.classList.toggle('evo', !!a.tag); if (s.textContent !== t) s.textContent = t; const r = Math.round(p.ammo[i] / F.magSize(g, i) * 20) / 20; if (left[k] !== r) { left[k] = r; bars[k].style.transform = `scaleX(${r})`; } /* 칸 밑의 줄: 남은 탄 */ }); mine = g.p;
        if (p.nadeCd <= 0 || p.nadeCd > wait) wait = p.nadeCd; fill('nade', wait ? 1 - p.nadeCd / wait : 1); fill('ult', p.ult / 100); $('nade').classList.toggle('wait', p.nadeCd > 0); text('nadeText', p.nadeCd > 0 ? ko`${Math.ceil(p.nadeCd)}초` : ko('수류탄'));
        text('ultText', p.ult >= 100 ? ko('폭격') : Math.floor(p.ult) + '%'); $('ult').classList.toggle('ready', p.ult >= 100);
        const site = F.nearPad(g), bb = $('buildBtn');
        bb.hidden = !site || site.lv >= 3 || p.dead > 0;
        if (!bb.hidden) { text('buildBtn', `${K.tag('build')}${site.lv ? ko`포탑 강화 Mk.${site.lv + 1}` : ko('포탑 건설')} · ${F.turretCost(site)}◆`); bb.classList.toggle('poor', p.credits < F.turretCost(site)); }
        const shop = $('shop'); shop.hidden = !F.shopOpen(g);
        if (!shop.hidden) { F.SHOP.forEach((it, i) => { const b = shop.children[i], c = F.price(g, i), ok = it.ok(g), t = ok || p.dead ? c + '◆' : it.id === 'ult' && p.ult < 100 ? ko('다음에') : ko('가득'); b.classList.toggle('poor', p.credits < c || !ok); b.classList.toggle('buy', ok && p.credits >= c); if (b.lastElementChild.textContent !== t) b.lastElementChild.textContent = t; }); const n = F.depotReady(g), b = shop.lastElementChild, t = n ? ko`${n}가지 가능` : ko('강화'); b.classList.toggle('poor', !n); b.classList.toggle('can', n > 0); if (b.lastElementChild.textContent !== t) b.lastElementChild.textContent = t; }
        const cb = $('combo'); cb.hidden = g.combo < 3 && !(g.over_ > 0);
        if (!cb.hidden) { text('comboText', g.combo >= 3 ? ko`${g.combo} 연속 처치` : ''); width('comboBar', g.comboT / 3); text('comboOver', g.over_ > 0 ? ko`과부하 ${Math.ceil(g.over_)}초` : ''); }
        $('dead').hidden = !p.dead; if (p.dead) { text('deadT', ko`재투입까지 ${Math.ceil(p.dead)}초`); text('deadWhy', F.WHY[p.why] || ''); }
        drawBoss(g); drawPerks(g); drawTask(g);
        if (dt && !guide.view(g)) tip(g);
        drawNotice(g, dt);
        if ((measured -= dt) <= 0) { measured = 0.2; bottom = $('stack').getBoundingClientRect().bottom; }
      },
    };
  }
  root.NF_FPS_HUD = { create, bossName };
})(typeof window !== 'undefined' ? window : globalThis);
