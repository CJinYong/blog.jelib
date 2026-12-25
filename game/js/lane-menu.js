/* 성운 전선 — 타이틀, 원정, 오늘의 작전, 연구소, 도전 과제 화면 */
(function (root) {
  'use strict';
  const ko = root.NF_LANG.ko;
  const D = root.NF_DATA, S = root.NF_SIM, M = root.NF_LANE_META, L = root.NF_LANE_LEAGUE, { FACTIONS, DIFFICULTY, MAPS, MUTATORS, STAGES, STYLES, HEROES, GUARDIANS, HORDE } = D;
  const $ = (id) => document.getElementById(id);
  const svg = (d, cls) => `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const EMBLEM = { iron: 'M12 2l9 5v10l-9 5-9-5V7zM12 7l4.5 2.5v5L12 17l-4.5-2.5v-5z', spore: 'M12 21c-5 0-8-3.500-8-8 0-5 4-6 4-11 3 2 4 4 4 6 0-2 1-4 4-6 0 5 4 6 4 11 0 4.500-3 8-8 8zM12 11v6M9 14h6', crystal: 'M12 2l6 8-6 12-6-12zM6 10h12M12 2v20' };
  const NAV = [
    ['stages', ko('원정'), 'M4 21V4l8 3 8-3v13l-8 3zM12 7v13'], ['daily', ko('오늘의 작전'), 'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5M9 15l2 2 4-4'], ['free', ko('빠른 전투'), 'M5 4l14 15M19 4L5 19M4 15l5 5M15 20l5-5'],
    ['league', ko('성운 리그'), 'M12 2l8 4.500v9L12 22l-8-6.500v-9zM8 12l4-5 4 5M8 16l4-5 4 5'],
    ['horde', ko('무한 방어'), 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM8 13c0-2.300 1.800-3 2.700-3 2 0 2.600 4.500 4.600 4.500a1.700 1.700 0 0 0 0-3.400c-2 0-2.600 4.500-4.600 4.500C9.800 15.600 8 15 8 13z'],
    ['heroes', ko('지휘관실'), 'M12 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 21c0-5 3-7 8-7s8 2 8 7M9 17l3 2 3-2'], ['lab', ko('연구소'), 'M9 3h6M10 3v6l-6 11h16l-6-11V3M7 15h10'], ['log', ko('전투 기록'), 'M4 5h16v14H4zM10 9l5 3-5 3z'], ['feats', ko('도전 과제'), 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H3c0 4 2 5 4 5M17 6h4c0 4-2 5-4 5M12 14v4M8 21h8'], ['help', ko('도움말'), 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.300-1 .8-1 1.700M12 17v.1'],
  ];
  const TITLE = Object.assign({ about: ko('만든 사람과 라이선스'), move: ko('기록 옮기기'), dare: ko('도전장 받기') }, Object.fromEntries(NAV.map((n) => [n[0], n[1]])));
  const star = (on) => `<svg class="star${on ? ' on' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.500l2.900 6.200 6.800.8-5 4.700 1.300 6.700L12 17.600l-6 3.300 1.300-6.700-5-4.700 6.800-.8z"/></svg>`;
  const stars = (bits) => [1, 2, 4].map((b) => star(bits & b)).join('');

  /* 리그 문양: 여섯모 방패에 리그 글자, 아래에는 단계만큼 마름모가 켜진다. S 부터 날개, SSS 는 왕관까지 */
  let crests = 0;
  function crest(q) {
    const id = 'crest' + ++crests, n = q.id.length, i = L.TIERS.findIndex((t) => t.id === q.id), lit = q.top ? 3 : 4 - (q.step || 3), wing = 'M24 40L4 28l3 14-5 2 7 9-3 5 16 10z';
    return `<svg class="crest" viewBox="0 0 120 124" role="img" aria-label="${ko`${q.id} 리그 문양`}" style="--c:${q.color}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${q.color}" stop-opacity=".95"/><stop offset="1" stop-color="${q.color}" stop-opacity=".25"/></linearGradient></defs>${i >= 4 ? `<path class="w" d="${wing}"/><path class="w" d="${wing}" transform="matrix(-1 0 0 1 120 0)"/>` : ''}${q.id === 'SSS' ? '<path class="k" d="M42 16l-3-15 11 7 10-8 10 8 11-7-3 15z"/>' : ''}<path class="o" d="M60 14l38 20v42L60 104 22 76V34z"/><path d="M60 23l30 16v33L60 94 30 72V39z" fill="url(#${id})"/><text x="60" y="${n === 1 ? 72 : n === 2 ? 69 : 66}" font-size="${n === 1 ? 46 : n === 2 ? 34 : 25}">${q.id}</text>${[0, 1, 2].map((k) => `<path class="d${k < lit ? ' on' : ''}" d="M${42 + k * 18} 107l6 6-6 6-6-6z"/>`).join('')}</svg>`;
  }

  // 전장 약도: 규칙에 쓰는 좌표를 그대로 그린다
  function mapArt(m) {
    const d = (k, x, y, a) => `<${k} ${k === 'rect' ? `x="${x}" y="${y}"` : `cx="${x}" cy="${y}"`} ${a}/>`, side = (x) => (x < 1600 ? '#39d6ff' : '#ff5a66'), lane = S.LANE_Y;
    const forts = [170, 170 + m.towers[0], 170 + m.towers[1]].flatMap((x, i) => [x, 3200 - x].map((q) => d('rect', q - (i ? 34 : 60), lane - (i ? 34 : 60), `width="${i ? 68 : 120}" height="${i ? 68 : 120}" rx="14" fill="${side(q)}"`)));
    return `<svg class="mapart" viewBox="0 0 3200 640" aria-hidden="true">${d('rect', 0, lane - m.half, `width="3200" height="${m.half * 2}" fill="#39405f"`)}${m.lake ? d('ellipse', m.lake.x, m.lake.y, `rx="${m.lake.rx}" ry="${m.lake.ry}" fill="#ff5a1a"`) : ''}${(m.rocks || []).map((q) => d('ellipse', q.x, q.y, `rx="${q.rx}" ry="${q.ry}" fill="${m.cannon ? '#b4602a' : '#b9d8f0'}"`)).join('')}`
      + m.bushes.map((b) => d('circle', b.x, b.y, `r="${b.r}" fill="${m.lake ? '#a860e0' : m.cannon ? '#6fd08a' : m.rocks ? '#5fa8c0' : '#2fc9a0'}"`)).join('') + m.wells.map((w) => `<path d="M${w.x} ${w.y - 48}l40 48-40 48-40-48z" fill="${m.fire ? '#ff8a2c' : '#ffd24a'}"/>`).join('') + d('ellipse', m.pit.x, m.pit.y, 'rx="110" ry="58" fill="none" stroke="#ffb84a" stroke-width="16"') + forts.join('') + '</svg>';
  }
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const rulesHtml = (ids) => (ids.length ? `<ul class="rules">${ids.map((id) => { const m = MUTATORS.find((x) => x.id === id); return `<li><b>${m.name}</b> ${m.desc}</li>`; }).join('')}</ul>` : '');
  const holdHtml = (s) => ko`<ul class="rules"><li><b>방어전</b> 물결 ${s.hold}개를 모두 막으면 이깁니다. 적 본진은 부술 수 없고, 다섯 번째마다 결전 병기가 옵니다</li></ul>`;
  const wakeHtml = (s) => (s.awaken ? `<ul class="rules"><li>${s.hold ? ko('<b>결전</b> 마지막 물결에 적 지휘관이 각성해 함께 옵니다') : ko('<b>결전</b> 적 방어탑이 모두 무너지면 적 지휘관이 각성해 본진을 지킵니다')}</li></ul>` : '');
  const styleHtml = (k, enemy, hid) => { const h = HEROES[hid] || FACTIONS[enemy].heroes[0]; return ko`<p class="note"><b>적 지휘관 ${h.name}, ${STYLES[k].name}</b> ${STYLES[k].tip}</p>`; };
  const guardHtml = (m, brief) => { const q = GUARDIANS[MAPS[m].guardian]; return `<p class="note"><b>${q.name}</b> ${brief ? q.gift : ko`${q.tip}. 쓰러뜨리면 ${q.power}: ${q.gift}`}</p>`; };
  const nextStage = (p) => STAGES.find((s) => M.unlocked(p, s.id) && !((p.stars[s.id] || 0) & 1)) || null;

  const LICENSE = `The MIT License

Copyright © 2010-2021 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.`;

  /* opt: { pick, savePick, prof(), edit(fn), start(ctx), settings(), sound(name), best(), keysHelp() } */
  const GEM = 'M7 4h10l4 6-9 11L3 10zM3 10h18M12 21L8 10l4-6 4 6z';
  function create(opt) {
    const { pick } = opt; let page = null, sel = null, dared = '';
    const el = (html) => { const t = document.createElement('div'); t.innerHTML = html.trim(); return t.firstChild; };
    const btn = (html, fn, cls) => { const b = document.createElement('button'); b.type = 'button'; if (cls) b.className = cls; b.innerHTML = html; b.onclick = fn; return b; };
    function options(entries, key, cls, after) {
      const box = el(`<div class="row ${cls || ''}" role="group"></div>`);
      for (const [value, html] of entries) {
        const b = btn(html, () => { pick[key] = value; opt.savePick(); opt.sound('click'); for (const c of box.children) { const on = c === b; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); } if (after) after(value); }, 'opt' + (pick[key] === value ? ' on' : ''));
        b.setAttribute('aria-pressed', String(pick[key] === value)); box.appendChild(b);
      }
      return box;
    }
    // 고른 종족의 지휘관 셋. 잠긴 쪽은 여는 방법을 알려 준다
    const joinText = (p, h) => { const name = FACTIONS[h.faction].name; return h.need > 1 ? ko`${name}(으)로 ${h.need}번 이기면 합류 (${Math.min(h.need, p.factionWins[h.faction] || 0)}/${h.need})` : ko`${name}(으)로 한 번 이기면 합류`; };
    function heroRow(p, full) {
      const box = el(`<div class="row heroes${full ? ' full' : ''}" role="group" aria-label="${ko('지휘관')}"></div>`);
      const fill = () => {
        box.textContent = ''; const f = FACTIONS[pick.faction], cur = M.heroOpen(p, pick.heroes[f.heroes[0].faction]) ? pick.heroes[pick.faction] : f.heroes[0].id;
        for (const h of f.heroes) {
          const open = M.heroOpen(p, h.id), src = opt.face(pick.faction, h.id), b = btn(`${src ? `<img src="${src}" alt="">` : ''}<span><b>${h.name}</b><em>${open ? h.role : full ? joinText(p, h) : ko`${h.need}승에 합류 ${Math.min(h.need, p.factionWins[h.faction] || 0)}/${h.need}`}</em>${full && open ? `<small>${h.tip}</small><small>${h.trait}</small><small>${h.skills.map((k) => k.name).join(' · ')}</small>` : ''}</span>`, () => { pick.heroes[pick.faction] = h.id; opt.savePick(); opt.sound('click'); fill(); }, 'opt' + (h.id === cur ? ' on' : ''));
          b.disabled = !open; b.title = open ? h.tip : joinText(p, h); b.setAttribute('aria-pressed', String(h.id === cur)); box.appendChild(b);
        }
      };
      fill(); box.fill = fill; return box;
    }
    const factionRow = (heroes) => options(Object.entries(FACTIONS).map(([k, f]) => [k, `<span style="color:${f.color}">${svg(EMBLEM[k])}</span><b>${f.name}</b>`]), 'faction', 'mini', () => heroes.fill());
    const team = (p) => { const h = heroRow(p); return [label(ko('내 종족')), factionRow(h), h]; };
    const go = (text, ctx) => btn(text, () => opt.start(ctx), 'big go');
    const label = (t) => el(`<h3>${t}</h3>`);

    // 지휘관: 아홉 명의 능력, 숙련도, 겉모습. 열리지 않은 겉모습도 미리 입혀 본다
    let who = null, look = null;
    const PAGES = {
      heroes(body, p) {
        const now = pick.heroes[pick.faction], id = HEROES[who] ? who : M.heroOpen(p, now) ? now : FACTIONS[pick.faction].heroes[0].id, h = HEROES[id], f = FACTIONS[h.faction], open = M.heroOpen(p, id), ms = M.mastery(p, id), worn = M.skinOf(p, id), cur = look == null ? worn : look, skin = M.SKINS[id][cur];
        body.classList.add('two', 'roster'); const list = el('<div class="chapters"></div>'), info = el('<div class="brief"></div>'), see = (next, coat) => { who = next; look = coat; draw(true); }; body.append(list, info);
        for (const [k, q] of Object.entries(FACTIONS)) {
          const sec = el(`<section><h3 style="color:${q.color}!important">${q.name}</h3><div class="nodes"></div></section>`); list.append(sec);
          for (const x of q.heroes) { const ok = M.heroOpen(p, x.id), src = opt.face(k, x.id, { skin: M.SKINS[x.id][M.skinOf(p, x.id)] }), b = btn(`${src ? `<img src="${src}" alt="">` : ''}<b>${x.name}</b><small>${ok ? ko`숙련 ${M.mastery(p, x.id).level}` : ko('아직 합류 전')}</small>`, () => { opt.sound('click'); see(x.id, null); const t = $('pbody').querySelector('.brief'); if (t.getBoundingClientRect().top > innerHeight * 0.6) t.scrollIntoView({ block: 'start' }); }, 'node' + (x.id === id ? ' on' : '') + (ok ? '' : ' locked')); b.setAttribute('aria-current', String(x.id === id)); sec.lastChild.append(b); }
        }
        const big = opt.face(h.faction, id, { skin, size: 480 }), wear = el(`<div class="coats" role="group" aria-label="${ko('겉모습')}"></div>`);
        for (const s of M.SKINS[id]) {
          const ok = open && M.skinOpen(p, id, s.id), b = btn(`<img src="${opt.face(h.faction, id, { skin: s })}" alt=""><span>${s.name}</span><small>${s.id === worn && open ? ko('입는 중') : ok ? ko('열림') : ko`숙련 ${s.at}`}</small>`, () => { if (ok) { opt.wear(id, s.id); see(id, null); } else see(id, s.id); opt.sound('click'); const b = $('pbody').querySelectorAll('.coats button')[s.id]; if (b) b.focus({ preventScroll: true }); }, (s.id === cur ? 'on' : '') + (ok ? '' : ' locked'));
          b.setAttribute('aria-pressed', String(s.id === cur)); wear.append(b);
        }
        info.append(el(`<div class="dossier">${big ? `<img src="${big}" alt="">` : ''}<div><h3 class="t">${h.name}</h3><p class="facts"><span style="color:${f.color}">${f.name}</span><span>${h.role}</span></p><p class="story">${h.tip}</p><p class="note"><b>${ko('특성')}</b> ${h.trait}</p>
          <p class="master"><b>${ko`숙련 ${ms.level}`}</b><span class="bar"><i style="width:${ms.next ? ms.now / ms.next * 100 : 100}%"></i></span><small>${ms.next ? `${ms.now}/${ms.next}` : ko('최고')}</small></p></div></div>`), wear,
          el(`<p class="note">${cur !== worn ? ko`미리 보는 중입니다. 「${skin.name}」 겉모습은 숙련 ${skin.at}단계에 열립니다.` : ko('이 지휘관으로 싸울수록 숙련이 오릅니다. 겉모습은 색만 바뀌고 능력은 같습니다.')}</p>`),
          el(`<ul class="arts">${h.skills.map((k) => `<li>${opt.skill(k, h.faction)}</li>`).join('')}</ul>`));
        const b = btn(open ? ko`${h.short} 출격` : joinText(p, h), () => { pick.faction = h.faction; pick.heroes[h.faction] = id; opt.savePick(); look = null; show('free'); }, 'big go'); b.disabled = !open; info.append(b);
      },
      about(body) {
        body.classList.add('one'); const box = el('<div class="about"></div>'), pre = document.createElement('pre'); pre.lang = 'en'; pre.textContent = LICENSE;
        box.append(label(ko('성운 전선')), el(`<p>${ko('종족, 지휘관, 전장, 모델, 효과, 소리는 모두 이 게임을 위해 새로 만들었습니다.')}</p>`), label(ko('기록이 남는 곳')), el(`<p>${ko('원정 별, 연구, 설정, 전투 기록은 이 기기의 브라우저에만 저장하고 밖으로 보내지 않습니다. 브라우저의 사이트 자료를 지우면 함께 사라집니다.')}</p>`), label(ko('사용한 공개 소프트웨어')), el(`<p>${ko('Three.js r128: 3D 그리기')}</p>`), pre); body.append(box);
      },
      /* 기록 옮기기: 이 기기의 기록을 코드로 꺼내고, 다른 기기의 코드를 넣는다 */
      move(body, p) {
        body.classList.add('one'); const box = el('<div class="move"></div>'), brief = (q) => { const r = M.rank(q.xp); return ko`${r.name} ${r.level}단계 · 별 ${M.starCount(q)}개 · 성운석 ${q.shards.toLocaleString()} · ${q.stats.games}판`; };
        const area = (name, val) => { const t = document.createElement('textarea'); t.setAttribute('aria-label', name); t.spellcheck = false; t.autocomplete = 'off'; t.value = val; return t; }, say = (e, text, good) => { e.textContent = text; e.className = good ? 'good' : 'bad'; }, line = () => { const e = document.createElement('p'); e.setAttribute('role', 'status'); return e; };
        const out = area(ko('이 기기의 기록 코드'), M.pack(p)), did = line(); out.readOnly = true; out.onfocus = () => out.select();
        const copy = btn(ko('코드 복사'), async () => { opt.sound('click'); let ok = false; try { await navigator.clipboard.writeText(out.value); ok = true; } catch (e) { out.focus(); out.select(); try { ok = document.execCommand('copy'); } catch (e2) { /* 막아 둔 곳 */ } } say(did, ok ? ko('복사했습니다. 다른 기기의 이 화면에 붙여 넣으세요') : ko('복사하지 못했습니다. 위의 글을 직접 골라 복사하세요'), ok); }, 'big');
        const inp = area(ko('다른 기기의 기록 코드'), ''), told = line(), swap = btn('', () => {}, 'big'); swap.hidden = true; let got = null;
        inp.placeholder = 'NF1.'; inp.oninput = () => { got = inp.value.trim() ? M.unpack(inp.value) : null; swap.hidden = !got; told.className = ''; told.textContent = ''; if (got) { say(told, ko`가져올 기록: ${brief(got)}`, true); swap.textContent = ko('이 기록으로 바꾸기'); } else if (inp.value.trim()) say(told, ko('코드가 맞지 않습니다. 처음부터 끝까지 빠짐없이 붙여 넣었는지 보세요')); };
        swap.onclick = () => { if (!got) return; opt.swap(got); opt.sound('unlock'); draw(); const e = $('pbody').querySelector('.good'); if (e) e.textContent = ko('기록을 바꿨습니다'); };
        box.append(label(ko('이 기기의 기록')), el(`<p class="now">${brief(p)}</p>`), out, copy, did, label(ko('다른 기기에서 가져오기')), el(`<p>${ko('다른 기기에서 복사한 코드를 붙여 넣으세요. 이 기기의 기록은 가져온 기록으로 바뀝니다. 설정과 전투 기록은 옮기지 않습니다.')}</p>`), inp, told, swap);
        const old = opt.older(); if (old) box.append(label(ko('바꾸기 전 기록')), el(`<p>${brief(old)}</p>`), btn(ko('바꾸기 전으로 되돌리기'), () => { opt.swap(old); opt.sound('unlock'); draw(); })); body.append(box);
      },
      /* 도전장: 친구가 보낸 코드를 넣으면 같은 판이 열린다 */
      dare(body) {
        body.classList.add('one'); const box = el('<div class="move"></div>'), inp = document.createElement('textarea'), told = document.createElement('p'), card = document.createElement('div'); told.setAttribute('role', 'status'); inp.setAttribute('aria-label', ko('도전장 코드')); inp.placeholder = 'NFD1.'; inp.spellcheck = false; inp.autocomplete = 'off'; inp.value = dared;
        const read = () => {
          dared = inp.value; const d = dared.trim() ? root.NF_LANE_DARE.read(dared) : null; card.textContent = ''; card.className = ''; told.className = dared.trim() && !d ? 'bad' : ''; told.textContent = !dared.trim() || d ? '' : ko('도전장이 맞지 않습니다. 처음부터 끝까지 빠짐없이 붙여 넣었는지 보세요'); if (!d) return;
          const { o } = d, h = HEROES[o.heroes[0]], horde = d.mode === 'horde', time = ko`${Math.floor(d.time / 60)}분 ${d.time % 60}초`; card.className = 'brief';
          card.append(el(`<h3 class="t">${opt.titleOf({ mode: d.mode, stage: d.ref, day: d.ref }) || ko('빠른 전투')}</h3>`), el(mapArt(MAPS[o.map])), el(`<p class="facts"><span style="color:${FACTIONS[o.faction].color}">${ko`내 지휘관 ${h.name}`}</span><span style="color:${FACTIONS[o.enemy].color}">${ko`상대 ${FACTIONS[o.enemy].name}`}</span><span>${MAPS[o.map].name}</span><span>${DIFFICULTY[o.difficulty].name}</span></p>`),
            el(`<p class="goal"><b>${horde ? ko`물결 ${d.wave}` : d.score.toLocaleString()}</b><span>${horde ? ko('이만큼 버티면 비깁니다. 더 버티세요') : ko`${d.grade}등급 · ${d.win ? ko('승리') : ko('패배')} · ${time}. 이 점수를 넘으세요`}</span></p>`), el(`<div>${rulesHtml(d.rules)}</div>`), el(`<p class="note">${ko('보낸 사람과 같은 지휘관, 같은 연구, 같은 적으로 싸웁니다. 원정 별과 무한 방어 최고 기록에는 들어가지 않습니다.')}</p>`));
          if (!d.same) card.append(el(`<p class="note bad">${ko('보낸 사람의 게임 버전이 달라 전투가 조금 다르게 흐를 수 있습니다.')}</p>`)); card.append(go(ko('도전하기'), { mode: horde ? 'horde' : 'free', dared: 1, dare: d }));
        };
        inp.oninput = read; box.append(el(`<p>${ko('전투가 끝난 뒤 결과 공유에서 도전장을 복사해 친구에게 보낼 수 있습니다. 받은 도전장은 여기에 붙여 넣으세요.')}</p>`), inp, told, card); body.append(box); read();
      },
      stages(body, p) {
        if (!sel || !M.unlocked(p, sel)) sel = (nextStage(p) || STAGES[STAGES.length - 1]).id;
        const list = el('<div class="chapters"></div>'), info = el('<div class="brief"></div>'); body.append(list, info); body.classList.add('two');
        const cur = M.stage(sel), chapters = [...new Set(STAGES.map((s) => s.chapter))];
        for (const c of chapters) {
          const all = STAGES.filter((s) => s.chapter === c), got = all.reduce((a, s) => a + M.bitCount(p.stars[s.id] || 0), 0);
          const sec = el(`<section><h3>${c} <small>${star(1)} ${got}/${all.length * 3}</small></h3><div class="nodes"></div></section>`);
          const tale = root.NF_LANE_STORY.seen(p, chapters.indexOf(c)); if (tale.length) { const b = btn(ko('이야기'), () => { opt.sound('click'); opt.tell(chapters.indexOf(c), tale, () => b.focus({ preventScroll: true })); }); sec.firstChild.lastChild.before(b); }
          for (const s of all) {
            const open = M.unlocked(p, s.id), b = btn(`<i>${s.no}${s.awaken ? ` <em>${ko('결전')}</em>` : ''}</i><b>${open ? s.name : ko('잠김')}</b><span class="stars">${stars(p.stars[s.id] || 0)}</span>`, () => { sel = s.id; opt.sound('click'); draw(true); const b = $('pbody').querySelector('.brief'); if (b.getBoundingClientRect().top > innerHeight * 0.6) b.scrollIntoView({ block: 'start', behavior: 'smooth' }); else $('pbody').querySelector('.node.on').focus({ preventScroll: true }); }, 'node' + (s.id === sel ? ' on' : '') + ({ rift: ' hot', frost: ' ice', orbit: ' dock6' }[s.map] || ''));
            b.disabled = !open; b.dataset.id = s.id; if (s.id === sel) b.setAttribute('aria-current', 'true'); sec.lastChild.appendChild(b);
          }
          list.appendChild(sec);
        }
        const bits = p.stars[cur.id] || 0;
        info.append(el(`<div><h3 class="t">${cur.no} ${cur.name}</h3>${mapArt(MAPS[cur.map])}<p class="story">${cur.story}</p>
          <p class="facts"><span>${MAPS[cur.map].name}</span><span style="color:${FACTIONS[cur.enemy].color}">${ko`상대 ${FACTIONS[cur.enemy].name}`}</span><span>${DIFFICULTY[cur.difficulty].name}</span></p>${cur.hold ? holdHtml(cur) : styleHtml(cur.style, cur.enemy, cur.hero)}${wakeHtml(cur)}${guardHtml(cur.map, true)}${rulesHtml(cur.rules)}
          <ul class="goals"><li>${star(bits & 1)} ${cur.hold ? ko('방어 성공') : ko('승리')}</li><li>${star(bits & 2)} ${M.goalText(cur.goals[0])}</li><li>${star(bits & 4)} ${M.goalText(cur.goals[1])}</li></ul></div>`), ...team(p), go(ko('출격'), { mode: 'stage', stage: cur.id }));
        const aid = M.aidLevel(p, cur.id); if (aid) info.append(btn(ko('지원받아 출격'), () => opt.start({ mode: 'stage', stage: cur.id, aid }), 'aided'), el(`<p class="note">${M.aidText(aid)}</p>`)); // 연달아 진 단계에서만
      },
      league(body, p) {
        const l = p.league, q = L.at(l.pts), m = L.match(l.pts, l.n), h = HEROES[m.hero], f = FACTIONS[m.enemy], old = opt.saved(), wait = l.open && old && old.extra.run.mode === 'league' && !old.extra.run.dare; body.classList.add('two', 'league');
        const mine = el(`<div class="standing" style="--c:${q.color}">${crest(q)}<h3 class="t">${q.name}</h3><span class="bar"><i style="width:${q.top ? 100 : q.into / q.need * 100}%"></i></span><p class="note">${q.top ? ko('정상입니다. 점수가 오를수록 상대도 끝없이 세집니다.') : ko`다음 단계까지 ${q.need - q.into}점`}${l.streak >= 2 ? ` · ${ko`${l.streak}연승 중, 이기면 10점 더`}` : ''}</p>
          <ol class="ladder">${L.TIERS.map((t, i) => `<li class="${i < q.tier ? 'did' : i === q.tier ? 'now' : ''}" style="--c:${t.color}"><b>${t.id}</b><small>${i <= L.at(l.best).tier ? `<span role="img" aria-label="${i ? ko('받음') : ko('시작')}">${svg('M5 12l5 5 9-11')}</span>` : `${svg(GEM)}${t.pay}`}</small></li>`).join('')}</ol>${l.log ? `<p class="form" role="img" aria-label="${ko`지난 ${l.log.length}판 가운데 ${l.log.split('W').length - 1}승`}">${[...l.log].map((c) => `<i class="${c}">${c === 'W' ? ko('승') : ko('패')}</i>`).join('')}</p>` : ''}
          <p class="note">${ko('연구의 힘 없이 실력으로 겨룹니다. 이기면 25점에 등급과 연승만큼 더, 지면 20점(S 리그부터 25점)을 잃습니다. 한 번 오른 리그에서는 내려가지 않습니다.')}</p></div>`);
        const src = opt.face(m.enemy, m.hero, { team: 1, size: 480 }), info = el(`<div class="brief"><h3 class="t">${ko('다음 상대')}</h3><div class="rival">${src ? `<img src="${src}" alt="">` : ''}<div><b>${h.name}</b><p class="facts"><span style="color:${f.color}">${f.name}</span><span>${MAPS[m.map].name}</span><span>${DIFFICULTY[m.difficulty].name}</span></p><p class="note">${h.tip}</p></div></div>${styleHtml(m.style, m.enemy, m.hero)}${guardHtml(m.map, true)}${rulesHtml(m.rules)}</div>`);
        if (wait) info.append(el(`<p class="note warn">${ko('끝내지 않은 리그 전투가 있습니다. 새로 출격하면 그 판은 진 것으로 칩니다.')}</p>`), btn(ko('싸우던 판 이어하기'), opt.resume, 'big go')); else if (l.open) info.append(el(`<p class="note warn">${ko('끝내지 않고 떠난 리그 전투가 있어, 출격하면 그 판을 진 것으로 치고 다음 상대를 만납니다.')}</p>`));
        info.append(...team(p)); const b = go(wait ? ko('새 상대와 싸우기') : ko('출격'), { mode: 'league' }); if (wait) b.className = 'aided'; info.append(b); body.append(mine, info);
      },
      daily(body, p) {
        const r = M.daily(today()), won = p.day === r.day, [, m, d] = r.day.split('-').map(Number); body.classList.add('one');
        body.append(el(`<div class="brief"><h3 class="t">${ko`${m}월 ${d}일 작전`}</h3>${mapArt(MAPS[r.map])}<p class="facts"><span>${MAPS[r.map].name}</span><span style="color:${FACTIONS[r.enemy].color}">${ko`상대 ${FACTIONS[r.enemy].name}`}</span><span>${DIFFICULTY[r.difficulty].name}</span></p>${styleHtml(r.style, r.enemy, r.hero)}${guardHtml(r.map, true)}${rulesHtml(r.rules)}
          <p class="note">${won ? ko('오늘의 상을 받았습니다. 다시 싸울 수 있고, 내일 새 작전이 열립니다.') : ko('오늘 처음 이기면 성운석 120개를 더 받습니다.')}</p></div>`));
        body.lastChild.append(...team(p), go(ko('출격'), { mode: 'daily', day: r.day }));
        const Q = root.NF_LANE_QUEST, list = Q.state(p, today()), n = list.filter((q) => q.done).length;
        body.prepend(el(`<section class="quests"><h3>${ko('오늘의 임무')} <small>${n}/${list.length}</small></h3>${list.map((q) => `<div class="${q.done ? 'done' : ''}"><i>${svg(q.done ? 'M5 12l5 5 9-11' : 'M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16z')}</i><span>${q.text}</span><b>${q.done ? ko('마침') : `${q.now}/${q.need}`}</b><u><s style="width:${q.now / q.need * 100}%"></s></u></div>`).join('')}<p class="note">${n === list.length ? ko('오늘의 임무를 모두 마쳤습니다. 내일 새 임무가 나옵니다.') : ko`어떤 방식으로 싸워도 쌓입니다. 하나에 성운석 ${Q.PAY}개, 모두 마치면 ${Q.ALL}개를 더 받습니다.`}</p></section>`));
      },
      free(body, p) {
        const heroes = heroRow(p, true), dare = btn(ko('도전장 받기'), () => { opt.sound('click'); show('dare'); }, 'toDare'); body.append(dare, label(ko('내 종족')), options(Object.entries(FACTIONS).map(([k, f]) => [k, `<b style="color:${f.color}">${svg(EMBLEM[k])} ${f.name}</b><span>${f.tagline}</span><small>${f.passive}</small>`]), 'faction', 'wide', () => heroes.fill()),
          label(ko('지휘관')), heroes,
          label(ko('전장')), options(Object.values(MAPS).map((m) => [m.id, `${mapArt(m)}<b>${m.name}</b><span>${m.desc}</span>`]), 'map', 'maps'),
          label(ko('상대 종족')), options([['random', ko('무작위')], ...Object.entries(FACTIONS).map(([k, f]) => [k, f.name])], 'enemy'),
          label(ko('난이도')), options(Object.entries(DIFFICULTY).map(([k, d]) => [k, d.name]), 'difficulty'), el(`<p class="note">${DIFFICULTY[opt.pick.difficulty].desc}</p>`), go(ko('출격'), { mode: 'free' }), el(`<p class="note">${opt.best()}</p>`));
      },
      horde(body, p) {
        const box = el('<div class="brief"></div>'), info = el('<div></div>'), fill = () => {
          const m = MAPS[pick.map], best = p.horde[m.id] || 0, next = [...HORDE.grades].reverse().find((q) => q[1] > best);
          info.innerHTML = ko`<p class="story">적이 끝없이 몰려옵니다. 적 본진은 부술 수 없으니, 본진이 무너질 때까지 몇 번째 물결을 막는지 겨룹니다.</p>
            <p class="facts"><span>${m.name}</span><span class="rec">${best ? ko`최고 ${best}번째 물결` : ko('아직 기록 없음')}</span><span>${next ? ko`${next[1]}번째까지 버티면 ${next[0]}` : ko('모든 등급 달성')}</span></p>
            <ul class="rules"><li><b>물결</b> ${HORDE.every}초마다 오고, 다섯 번째마다 결전 병기가 이끕니다</li><li><b>건설</b> 전선 너머의 자리에도 방어탑을 지을 수 있습니다</li><li><b>서두르기</b> 적을 거의 다 쓰러뜨리면 다음 물결을 일찍 불러 광석을 더 받습니다</li></ul>`;
        };
        fill(); body.classList.add('two', 'hordes');
        const maps = el('<div class="chapters"></div>'); maps.append(label(ko('전장')), options(Object.values(MAPS).map((m) => [m.id, `${mapArt(m)}<b>${m.name}</b><span>${p.horde[m.id] ? ko`최고 ${p.horde[m.id]}번째 물결` : ko('기록 없음')}</span>`]), 'map', 'maps', fill),
          label(ko('상대 종족')), options([['random', ko('무작위')], ...Object.entries(FACTIONS).map(([k, f]) => [k, f.name])], 'enemy'), label(ko('난이도')), options(Object.entries(DIFFICULTY).map(([k, d]) => [k, d.name]), 'difficulty'), el(`<p class="note">${DIFFICULTY[opt.pick.difficulty].desc}</p>`));
        box.append(info, ...team(p), go(ko('방어 시작'), { mode: 'horde' })); body.append(maps, box);
      },
      lab(body, p) {
        body.append(el(ko('<p class="note">전투에서 모은 성운석으로 연구합니다. 효과는 모든 전투에 이어집니다.</p>'))); const grid = el('<div class="grid"></div>'); body.append(grid);
        for (const r of M.RESEARCH) {
          const lv = M.level(p, r.id), full = lv >= r.max, c = full ? 0 : M.cost(r.id, lv);
          const card = el(`<div class="lab${full ? ' full' : ''}"><span class="face">${svg(r.icon)}</span><div><b>${r.name}</b><span class="pips">${Array.from({ length: r.max }, (_, i) => `<i${i < lv ? ' class="on"' : ''}></i>`).join('')}</span><p>${lv ? r.text(r.per * lv) : ko('아직 연구하지 않음')}</p>${full ? '' : ko`<small>다음: ${r.text(r.per * (lv + 1))}</small>`}</div></div>`);
          const b = btn(full ? ko('완료') : `${svg(GEM)} ${c}`, () => { if (opt.edit((q) => M.buy(q, r.id))) { opt.sound('unlock'); draw(true); const same = [...$('pbody').querySelectorAll('.lab button')][M.RESEARCH.indexOf(r)]; if (same && !same.disabled) same.focus(); } else opt.sound('deny'); }, 'buy');
          b.disabled = full || p.shards < c; b.setAttribute('aria-label', full ? ko`${r.name} 연구 완료` : ko`${r.name} 연구, 성운석 ${c}개`); card.appendChild(b); grid.appendChild(card);
        }
      },
      feats(body, p) {
        const done = M.ACHIEVEMENTS.filter((a) => p.done[a.id]).length; body.append(el(ko`<p class="note">${M.ACHIEVEMENTS.length}개 중 ${done}개 달성 · 전투 ${p.stats.games}번, 승리 ${p.stats.wins}번, 막타 ${p.stats.lastHits}번</p>`));
        const grid = el('<div class="grid"></div>'); body.append(grid);
        for (const a of [...M.ACHIEVEMENTS].sort((x, y) => (p.done[x.id] || 0) - (p.done[y.id] || 0))) {
          const [n, max] = a.at(p), ok = p.done[a.id], k = Math.min(1, n / max);
          grid.append(el(`<div class="feat${ok ? ' full' : ''}"><span class="face">${svg(ok ? 'M5 13l5 5L20 6' : NAV.find((q) => q[0] === 'feats')[2])}</span><div><b>${a.name}</b><p>${a.desc}</p><span class="bar"><i style="width:${(ok ? 1 : k) * 100}%"></i></span></div><em>${ok ? ko('달성') : `${svg(GEM)} ${a.pay}`}</em></div>`));
        }
      },
      log(body) {
        const all = opt.records(); body.append(el(`<p class="note">${all.length ? ko('최근 전투입니다. 게임이 새로 바뀌면 그 전의 전투는 다시 볼 수 없습니다.') : ko('아직 기록이 없습니다. 전투를 마치면 여기에서 다시 볼 수 있습니다.')}</p>`)); const box = el('<div class="logs"></div>'); body.append(box);
        for (const e of all) {
          const d = new Date(e.at), two = (n) => String(n).padStart(2, '0'), can = opt.canWatch(e), ids = e.heroes || [], who = (k, i) => { const h = HEROES[ids[i]] || FACTIONS[k].heroes[0], src = opt.face(k, h.id); return `<span class="who">${src ? `<img src="${src}" alt="">` : ''}<em style="color:${FACTIONS[k].color}">${h.name}</em></span>`; };
          const res = e.mode === 'horde' ? ko`물결 ${e.wave}` : e.win ? ko('승리') : ko('패배'), row = el(`<div class="lrow${e.win || e.mode === 'horde' ? ' win' : ''}"><div class="lres"><b>${e.grade}</b><span>${res}</span></div>${who(e.faction, 0)}<i>VS</i>${who(e.enemy, 1)}
            <div class="lsum"><b>${opt.titleOf(e) || ko('빠른 전투')}</b><span>${[MAPS[e.map].name, (DIFFICULTY[e.difficulty] || {}).name, ko`${Math.floor(e.time / 60)}분 ${e.time % 60}초`].filter(Boolean).join(' · ')}</span><span>${ko`처치 ${e.kills || 0} · 막타 ${e.lastHits || 0} · 사망 ${e.deaths || 0}`} · ${ko`${d.getMonth() + 1}월 ${d.getDate()}일 ${two(d.getHours())}:${two(d.getMinutes())}`}</span></div></div>`);
          const b = btn(can ? svg('M7 4l13 8-13 8z') + `<span>${ko('다시 보기')}</span>` : ko('볼 수 없음'), () => opt.watch(e)); b.disabled = !can; row.append(b); box.append(row);
        }
      },
      help(body) {
        body.append(el(ko`<div class="help"><p><b>이기는 법</b> 적 방어탑 두 개를 차례로 부수고 본진을 파괴하세요. 앞 탑이 서 있으면 뒤 건물은 다치지 않습니다.</p>
          <p><b>광석</b> 지휘관이 마지막 일격(막타)을 넣으면 네 배로 받습니다. 채굴 강화와 광맥 거점이 수입을 늘립니다. 서리 협곡의 거점은 화로, 궤도 정거장의 거점은 궤도포를 움직이는 발전기입니다.</p>
          <p><b>탑 공략</b> 병사를 앞세우세요. 탑 앞에서 적 지휘관을 때리면 탑이 나를 노립니다. 5분까지는 탑이 피해를 덜 받습니다.</p>
          <p><b>수풀과 수호자</b> 수풀에 숨으면 적에게 보이지 않습니다. 위쪽 수호자를 잡으면 거상 하나와 60초 동안 이어지는 힘을 얻습니다.</p>${Object.keys(MAPS).map((m) => guardHtml(m)).join('')}
          <p><b>전술 카드</b> 45초, 2분 45초, 5분, 7분 30초에 세 장 중 한 장을 고릅니다. 같은 계열을 두 장, 세 장 모으면 효과가 더 붙습니다.</p>
          <p><b>병과 승급</b> 같은 병사를 거듭 사면 그 병과 모두가 고참, 에이스로 오릅니다. 오를 때마다 체력과 공격력이 오르고, 에이스는 병과마다 다른 특기를 얻습니다.</p>
          <p><b>혼성 편제</b> 세 병과가 모두 전선에 서 있으면 병력 단추 아래가 금빛으로 이어지고, 그동안 병사가 모두 더 세게 때립니다. 적 병과 얼굴 아래에 금빛 줄이 있으면 적도 편제를 갖춘 것이니, 한 병과를 먼저 없애 깨뜨리세요.</p>
          <p><b>상대 살피기</b> 오른쪽 아래의 얼굴은 적이 사 모으는 병과입니다. 누르면 계급과 특기, 가장 잘 맞서는 내 병과가 나옵니다. 탑보다 멀리 쏘는 공성 병과는 전선에 몇 기까지만 세울 수 있습니다.</p>
          <p><b>지휘관 장비</b> 본진에 있거나 쓰러져 있을 때 광석으로 삽니다. 서로 다른 세 개까지, 같은 것을 한 번 더 사면 2단계가 됩니다. 귀환할 때와 앞에서 버틸 때를 고르는 것이 라인전의 핵심입니다.</p>
          <p><b>결전 병기</b> 5분부터 종족마다 하나씩 부를 수 있는 거대한 병력입니다. 한 번에 하나만 거느리고, 쓰러지면 다시 부릅니다.</p>
          <p><b>성운 리그</b> 연구의 힘 없이 겨루는 등급전입니다. D에서 시작해 이길수록 C, B, A, S, SS, SSS로 오르고 상대도 강해집니다. 다음 상대를 보고 지휘관을 고르세요.</p>
          <p><b>무한 방어</b> 끝없이 몰려오는 적을 막는 방식입니다. 물결을 많이 막을수록 등급과 성운석이 올라갑니다.</p>
          <p><b>시간</b> 8분부터 총력전, 12분부터 건물이 저절로 무너지고, 18분에 판정합니다.</p><p><b>조작</b> ${opt.keysHelp()}</p></div>`), btn(ko('길잡이와 함께 첫 전투 해 보기'), () => opt.start({ mode: 'stage', stage: STAGES[0].id, guide: true }), 'big go'));
      },
    };
    function profile(p) {
      const r = M.rank(p.xp);
      $('profile').innerHTML = `<span class="lv">${r.level}</span><div><b>${r.name}</b><span class="bar"><i style="width:${r.now / r.need * 100}%"></i></span></div><span class="gems" title="${ko('성운석')}">${svg(GEM)} ${p.shards.toLocaleString()}</span><span class="gems" title="${ko('원정 별')}">${star(1)} ${M.starCount(p)}</span>${p.league.n ? `<span class="gems lg" title="${ko('성운 리그')}">${crest(L.at(p.league.pts))}</span>` : ''}`;
    }
    function draw(keep) {
      const p = opt.prof(), menu = $('menu'), body = $('pbody'), top = body.scrollTop; profile(p);
      menu.classList.toggle('open', !!page); $('mpage').hidden = !page;
      for (const b of $('nav').children) { const on = b.dataset.page === page; b.classList.toggle('on', on); if (b.dataset.page) b.setAttribute('aria-current', String(on)); }
      const n = nextStage(p), c = $('cta'); c.innerHTML = n ? `<small>${p.stats.games ? ko('원정 이어서') : ko('첫 전투 시작 · 길잡이와 함께')}</small><b>${n.no} ${n.name}</b>` : `<small>${ko('원정 완료 · 다음 목표')}</small><b>${L.at(p.league.pts).name}</b>`;
      c.onclick = () => { if (!n) return show('league'); if (p.stats.games) { sel = n.id; show('stages', true); } else opt.start({ mode: 'stage', stage: n.id }); };
      const old = opt.saved(), k = $('back'); k.hidden = !old; if (old) { const t = Math.floor(old.g.t); k.innerHTML = ko`<small>싸우던 판 이어하기</small><b>${old.extra.run.title || ko('빠른 전투')} · ${old.g.rules.horde ? ko`물결 ${old.g.waveN}` : `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`}</b>`; k.onclick = opt.resume; }
      for (const b of $('nav').children) b.hidden = !!b.dataset.page && !M.navOpen(p, b.dataset.page); $('allBtn').hidden = M.navAll(p);
      $('nav').querySelector('[data-page=daily]').classList.toggle('dot', p.stats.games > 0 && p.day !== today());
      $('nav').querySelector('[data-page=lab]').classList.toggle('dot', M.RESEARCH.some((r) => M.level(p, r.id) < r.max && p.shards >= M.cost(r.id, M.level(p, r.id))));
      if (!page) return;
      $('ptitle').textContent = TITLE[page]; body.className = ''; body.textContent = ''; PAGES[page](body, p); body.scrollTop = keep ? top : 0;
      const on = !keep && body.querySelector('.node.on'); if (on) on.scrollIntoView({ block: 'nearest' });
    }
    function show(to, brief) { page = to; if (to !== 'heroes') look = null; opt.sound('click'); draw(); const b = brief && $('pbody').querySelector('.brief'); if (b && b.getBoundingClientRect().top > innerHeight * 0.6) b.scrollIntoView({ block: 'start' }); if (to) $('pback').focus({ preventScroll: true }); }
    for (const [id, name, icon] of NAV) { const b = btn(svg(icon) + `<span>${name}</span>`, () => show(id)); b.dataset.page = id; $('nav').appendChild(b); }
    $('nav').appendChild(btn(svg('M12 8.500a3.500 3.500 0 1 1 0 7 3.500 3.500 0 0 1 0-7zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2') + ko('<span>설정</span>'), () => { opt.sound('click'); opt.settings(); }));
    $('allBtn').onclick = () => { opt.edit((q) => { q.flags.menu = 1; }); opt.sound('unlock'); draw(true); const b = $('nav').querySelector('[data-page=stages]'); if (b) b.focus({ preventScroll: true }); };
    $('aboutBtn').onclick = () => show('about'); $('moveBtn').onclick = () => show('move'); $('dareBtn').onclick = () => show('dare');
    $('pback').onclick = () => { const from = page; show(null); const b = from === 'about' ? $('aboutBtn') : from === 'move' ? $('moveBtn') : from === 'dare' ? $('dareBtn') : from && $('nav').querySelector(`[data-page=${from}]`); if (b) b.focus({ preventScroll: true }); };
    return { draw, show, back() { if (page) $('pback').onclick(); }, select(id) { sel = id; }, get page() { return page; } };
  }
  root.NF_LANE_MENU = { create, crest, star, stars, svg, today, nextStage, GEM };
})(window);
