/* 설정 공용 모듈: 값 저장, 키 변경, 설정 창. 게임은 NF_SETTINGS.on(fn) 으로 바뀐 값을 받는다 */
(function (root) {
  'use strict';
  const PCT = (v) => Math.round(v * 100) + '%';
  const COMMON = {
    master: { tab: '소리', name: '전체 음량', def: 1, min: 0, max: 1.5, step: 0.05, show: PCT },
    music: { tab: '소리', name: '음악', def: 0.8, min: 0, max: 1.5, step: 0.05, show: PCT },
    sfx: { tab: '소리', name: '효과음', def: 1, min: 0, max: 1.5, step: 0.05, show: PCT },
    quality: { tab: '화면', name: '화질', def: 'auto', options: { auto: '자동', high: '높음', low: '낮음' } },
    fov: { tab: '화면', name: '시야각', def: 75, min: 60, max: 100, step: 1, show: (v) => v + '°' },
    shake: { tab: '화면', name: '화면 흔들림', def: 1, min: 0, max: 1, step: 0.1, show: PCT },
    showFps: { tab: '화면', name: '초당 화면 수 표시', def: false },
    sens: { tab: '조작', name: '조준 감도', def: 1, min: 0.2, max: 3, step: 0.05, show: (v) => v.toFixed(2) },
    invertY: { tab: '조작', name: '위아래 반전', def: false },
    autoFire: { tab: '조작', name: '조준하면 자동 사격', def: false },
    flash: { tab: '접근성', name: '번쩍임 줄이기', def: false, help: '섬광, 화면 가장자리 점멸, 색 갈라짐을 줄입니다' },
    palette: { tab: '접근성', name: '색 구분', def: 'normal', options: { normal: '기본', redgreen: '적록 보정', blueyellow: '청황 보정' }, help: '적과 아군, 위험 표시의 색을 바꿉니다' },
    uiScale: { tab: '접근성', name: '글자·버튼 크기', def: 1, min: 0.85, max: 1.4, step: 0.05, show: PCT },
  };
  // 아군 / 적 / 경고 색
  const PALETTES = {
    normal: { ally: '#4ee1ff', enemy: '#ff5d6c', warn: '#ff3a5a' },
    redgreen: { ally: '#4aa8ff', enemy: '#ff9a1f', warn: '#ffb000' },
    blueyellow: { ally: '#2fe0b0', enemy: '#ff4a7a', warn: '#ff2a55' },
  };
  const NAMES = { Space: '스페이스', ShiftLeft: '왼쪽 Shift', ShiftRight: '오른쪽 Shift', Tab: 'Tab', Enter: 'Enter', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backquote: '`' };
  // 브라우저가 먼저 쓰는 키는 받지 않는다 (앞으로 + Ctrl 은 창 닫기가 된다)
  const usable = (code) => !!code && !/^(Escape|ContextMenu|F\d+|(Control|Meta|OS|Alt)(Left|Right)?)$/.test(code);
  const keyName = (code) => NAMES[code] || String(code).replace(/^(Key|Digit)/, '').replace('Numpad', '숫자패드 ');

  function create(storage) {
    const DEFS = Object.assign({}, COMMON); // 게임마다 항목을 더할 수 있다 (extend)
    const read = (k) => { try { return JSON.parse(storage.getItem(k)); } catch (e) { return null; } };
    const saved = Object(read('nf_settings')), values = {}, keys = {}, listeners = [], base = {};
    // 사용자가 직접 고른 값만 저장한다: 기본값이 기기마다 달라도 서로 덮어쓰지 않는다
    const chosen = new Set();
    let actions = [];
    const valid = (k, v) => { const d = DEFS[k]; if (!d) return false; if (d.options) return Object.keys(d.options).includes(v); if (typeof d.def === 'boolean') return typeof v === 'boolean'; return Number.isFinite(v) && v >= d.min && v <= d.max; };
    for (const k of Object.keys(DEFS)) { base[k] = DEFS[k].def; if (valid(k, saved[k])) { values[k] = saved[k]; chosen.add(k); } else values[k] = base[k]; }
    // 예전 저장값 이어받기 (지금 범위를 넘으면 끝값으로)
    if (!read('nf_settings')) for (const [old, k] of [['nf_sens', 'sens'], ['nf_vol', 'master']]) { const v = read(old); if (Number.isFinite(v)) { values[k] = Math.max(DEFS[k].min, Math.min(DEFS[k].max, v)); chosen.add(k); } }
    // 바꾼 것(k)만 지금 저장된 값에 얹는다: 다른 게임의 항목과, 다른 창에서 그사이 바꾼 값을 지우지 않는다. k 가 없으면 이 게임의 항목을 모두 비운다
    const save = (k) => {
      const now = read('nf_settings'), o = now && typeof now === 'object' && !Array.isArray(now) ? now : {};
      for (const n of Object.keys(DEFS)) if (!k) delete o[n]; else if (chosen.has(n) && (n === k || !(n in o))) o[n] = values[n];
      o.keys = Object.assign({}, typeof o.keys === 'object' ? o.keys : null, k && k !== 'keys' ? null : keys);
      try { storage.setItem('nf_settings', JSON.stringify(o)); } catch (e) { /* 저장 불가 환경 */ }
    };
    const emit = (k) => { for (const f of listeners) f(k, values); };
    const api = {
      DEFS, PALETTES, keyName, usable, values,
      get: (k) => values[k],
      set(k, v) { if (!valid(k, v)) return false; values[k] = v; chosen.add(k); save(k); emit(k); return true; },
      // 기기에 맞춘 기본값. 사용자가 고른 값은 건드리지 않는다
      defaults(o) { for (const k in o) if (valid(k, o[k])) { base[k] = o[k]; if (!chosen.has(k)) values[k] = o[k]; } },
      // 이 게임에만 있는 항목을 설정 창에 더한다
      extend(defs) { for (const k in defs) { DEFS[k] = defs[k]; base[k] = defs[k].def; if (valid(k, saved[k])) { values[k] = saved[k]; chosen.add(k); } else values[k] = base[k]; } },
      on(f) { listeners.push(f); for (const k of Object.keys(values)) f(k, values); },
      colors: () => PALETTES[values.palette],
      // list: [{ id, name, code }] — 게임이 쓰는 동작과 기본 키
      actions(list) { actions = list; for (const a of list) keys[a.id] = (saved.keys && typeof saved.keys[a.id] === 'string') ? saved.keys[a.id] : a.code; },
      actionList: () => actions,
      key: (id) => keys[id],
      action(code) { for (const id in keys) if (keys[id] === code) return id; return null; },
      // 이미 쓰는 키를 고르면 두 동작의 키를 맞바꾼다
      bind(id, code) {
        if (!(id in keys) || !usable(code)) return false;
        const other = api.action(code);
        if (other && other !== id) keys[other] = keys[id];
        keys[id] = code; save('keys'); emit('keys'); return true;
      },
      reset() { chosen.clear(); Object.assign(values, base); for (const a of actions) keys[a.id] = a.code; save(); for (const k of Object.keys(DEFS)) emit(k); emit('keys'); },
    };
    return api;
  }

  /* ---- 설정 창 ---- */
  // 글자는 rem: 게임이 html 글자 크기를 바꾸면 이 창도 같이 커진다
  const CSS = `
.nf-set{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;background:#05060fd9;padding:12px;color:#e8ecff;font-family:inherit;word-break:keep-all}
.nf-set[hidden]{display:none}
.nf-set .box{width:min(640px,100%);max-height:100%;display:flex;flex-direction:column;background:#0f1330;border:1px solid #3d4687;border-radius:14px;overflow:hidden}
.nf-set header{padding:14px 18px 0}
.nf-set h2{margin:0;font-size:1.25rem;letter-spacing:.02em}
.nf-set .tabs{display:flex;gap:4px;padding:6px 14px 0;border-bottom:1px solid #2a3164}
.nf-set .tabs button{flex:1;background:none;border:0;border-bottom:3px solid transparent;color:#a9b2de;padding:10px 4px;font-size:min(.94rem,4vw);font-weight:700;cursor:pointer;border-radius:0;white-space:nowrap}
.nf-set .tabs button[aria-selected=true]{color:#fff;border-color:#4ee1ff}
.nf-set .list{overflow-y:auto;padding:6px 18px 12px;min-height:min(300px,40vh)}
.nf-set .item{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);gap:4px 16px;align-items:center;padding:8px 0;border-bottom:1px solid #1f2550;font-size:.94rem}
.nf-set .item:has(.seg){grid-template-columns:minmax(6em,1fr) auto}
.nf-set .item small{grid-column:1/-1;color:#a9b2de;font-size:.8rem}
.nf-set h3{margin:18px 0 2px;font-size:.94rem;color:#fff}.nf-set .note{margin:0 0 6px;color:#a9b2de;font-size:.8rem;line-height:1.5}
.nf-set .ctl{display:flex;align-items:center;gap:10px;justify-content:flex-end;min-width:0}
.nf-set input[type=range]{flex:1;min-width:0;height:44px;accent-color:#4ee1ff;touch-action:pan-y}
.nf-set output{min-width:48px;text-align:right;font-variant-numeric:tabular-nums;color:#cfd6ff}
.nf-set .seg{display:flex;flex-wrap:wrap;gap:4px;justify-content:flex-end}
.nf-set .seg button,.nf-set .key,.nf-set footer button{background:#1a2050;color:#dfe5ff;border:1px solid #3d4687;border-radius:8px;padding:6px 12px;min-height:40px;min-width:44px;font-size:.88rem;font-weight:700;cursor:pointer}
.nf-set .seg button[aria-pressed=true]{background:#2f6fd6;border-color:#7db4ff;color:#fff}
.nf-set .key{min-width:104px}.nf-set .key.wait{background:#ffd24a;color:#1b1500;border-color:#fff}
.nf-set footer{display:flex;gap:8px;justify-content:space-between;padding:10px 18px;border-top:1px solid #2a3164}
.nf-set footer .ok{background:#2f6fd6;border-color:#7db4ff;color:#fff;padding:6px 28px}
.nf-set button:focus-visible,.nf-set input:focus-visible{outline:3px solid #ffd24a;outline-offset:2px}
.nf-set .tabs button:focus-visible{outline-offset:-3px}
@media (pointer:coarse){.nf-set button{min-height:44px!important}}
@media (max-height:500px){.nf-set{padding:6px}.nf-set header{display:none}.nf-set .tabs{padding-top:2px}.nf-set footer{padding:6px 14px}.nf-set .list{min-height:0;padding-top:0}.nf-set .item{padding:5px 0}}`;

  function panel(api, opt) {
    const d = root.document, hide = new Set((opt && opt.hide) || []), L = root.NF_LANG || { ko: (s) => s, word: (s) => s }; // 창의 글은 게임이 옮기고(NF_LANG.follow), 다른 글과 이어 붙는 것만 여기서 옮긴다
    const el = (tag, cls, text) => { const e = d.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    if (!d.getElementById('nf-set-css')) { const s = el('style'); s.id = 'nf-set-css'; s.textContent = CSS; d.head.appendChild(s); }
    const wrap = el('div', 'nf-set'), box = el('div', 'box'), tabs = el('div', 'tabs'), list = el('div', 'list'), foot = el('footer'), head = el('header');
    wrap.hidden = true; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-label', '설정'); tabs.setAttribute('role', 'tablist');
    head.appendChild(el('h2', '', '설정')); box.append(head, tabs, list, foot); wrap.appendChild(box); d.body.appendChild(wrap);
    // 조작 항목을 모두 숨긴 게임도 키를 등록했으면 '조작' 탭으로 갈 수 있어야 한다
    const tabNames = () => { const keysHere = api.actionList().length > 0 && !(opt && opt.touch); return [...new Set(Object.entries(api.DEFS).filter(([k, v]) => !hide.has(k) || (keysHere && v.tab === '조작')).map(([, v]) => v.tab))]; };
    let names = tabNames(), tab = names[0], waiting = null, back = null, refused = false;
    function draw() {
      names = tabNames(); tabs.textContent = ''; list.textContent = '';
      for (const n of names) { const b = el('button', '', n); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(n === tab)); b.onclick = () => { tab = n; waiting = null; draw(); list.scrollTop = 0; tabs.querySelector('[aria-selected=true]').focus(); }; tabs.appendChild(b); }
      for (const [k, def] of Object.entries(api.DEFS)) {
        if (def.tab !== tab || hide.has(k)) continue;
        const row = el('div', 'item'), ctl = el('div', 'ctl'), label = el('span', '', def.name); label.id = 'nf-set-' + k; row.append(label, ctl);
        const options = def.options || (typeof def.def === 'boolean' ? { false: '끔', true: '켬' } : null);
        if (options) {
          const seg = el('div', 'seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-labelledby', label.id);
          for (const [v, text] of Object.entries(options)) {
            const val = def.options ? v : v === 'true', b = el('button', '', text); b.type = 'button'; b.setAttribute('aria-pressed', String(api.get(k) === val));
            b.onclick = () => { api.set(k, val); [...seg.children].forEach((c) => c.setAttribute('aria-pressed', String(c === b))); }; seg.appendChild(b);
          }
          ctl.appendChild(seg);
        } else {
          const r = el('input'), out = el('output', '', def.show(api.get(k))); Object.assign(r, { type: 'range', min: def.min, max: def.max, step: def.step }); r.value = api.get(k); r.setAttribute('aria-labelledby', label.id);
          r.oninput = () => { api.set(k, Number(r.value)); out.textContent = def.show(Number(r.value)); }; ctl.append(r, out);
        }
        if (def.help) row.appendChild(el('small', '', def.help));
        list.appendChild(row);
      }
      if (tab !== '조작' || (opt && opt.touch) || !api.actionList().length) return;
      list.append(el('h3', '', '키 바꾸기'), el('p', 'note', '버튼을 누른 뒤 새 키를 누르세요. 이미 쓰는 키를 고르면 서로 바뀝니다.'));
      for (const a of api.actionList()) {
        const row = el('div', 'item'), ctl = el('div', 'ctl'), b = el('button', 'key' + (waiting === a.id ? ' wait' : ''), waiting === a.id ? (refused ? '쓸 수 없는 키' : '키를 누르세요') : L.word(api.keyName(api.key(a.id))));
        b.type = 'button'; b.setAttribute('aria-label', a.name + L.ko(' 키 바꾸기')); b.onclick = () => { waiting = a.id; refused = false; draw(); focusKey(a.id); };
        ctl.appendChild(b); row.append(el('span', '', a.name), ctl); list.appendChild(row);
      }
    }
    function focusKey(id) { const b = list.querySelectorAll('.key')[api.actionList().findIndex((a) => a.id === id)]; if (b) { b.focus(); b.scrollIntoView({ block: 'center' }); } }
    const reset = el('button', '', '처음 값으로'), ok = el('button', 'ok', '닫기'); reset.type = ok.type = 'button';
    reset.onclick = () => { api.reset(); draw(); }; ok.onclick = close; foot.append(reset, ok);
    // 창이 열려 있는 동안 게임으로 키가 새지 않게 먼저 받는다
    root.addEventListener('keydown', (e) => {
      if (wrap.hidden) return;
      e.stopImmediatePropagation();
      if (waiting) {
        e.preventDefault();
        const id = waiting; refused = e.code !== 'Escape' && !api.bind(id, e.code);
        if (!refused) waiting = null; // 못 쓰는 키면 계속 기다린다
        draw(); focusKey(id); return;
      }
      if (e.code === 'Escape') { e.preventDefault(); close(); }
      const dir = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.code];
      if (dir && root.NF_PAD && !(e.target.type === 'range' && (dir === 'left' || dir === 'right'))) { e.preventDefault(); root.NF_PAD.step(wrap, dir); }
      if (e.code === 'Tab') { const f = [...box.querySelectorAll('button,input')], i = f.indexOf(d.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } }
    }, true);
    function open(onClose) { back = { focus: d.activeElement, onClose }; waiting = null; draw(); wrap.hidden = false; ok.focus(); }
    function close() { if (wrap.hidden) return; wrap.hidden = true; const b = back; back = null; if (b && b.focus && b.focus.focus) b.focus.focus(); if (b && b.onClose) b.onClose(); }
    return { open, close, isOpen: () => !wrap.hidden, box: wrap };
  }

  const out = { create, panel };
  if (typeof module !== 'undefined' && module.exports) module.exports = out;
  else {
    let store; try { store = root.localStorage; store.getItem('nf'); } catch (e) { store = { getItem: () => null, setItem() {} }; }
    root.NF_SETTINGS = Object.assign(create(store), { panel(opt) { return panel(root.NF_SETTINGS, opt); } });
  }
})(typeof window !== 'undefined' ? window : globalThis);
