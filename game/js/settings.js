/* 설정 공용 모듈: 값 저장, 키 변경, 설정 창. 게임은 NF_SETTINGS.on(fn) 으로 바뀐 값을 받는다 */
(function (root) {
  'use strict';
  const PCT = (v) => Math.round(v * 100) + '%';
  const DEFS = {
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
  const NAMES = { Space: '스페이스', ShiftLeft: '왼쪽 Shift', ShiftRight: '오른쪽 Shift', ControlLeft: '왼쪽 Ctrl', AltLeft: '왼쪽 Alt', Tab: 'Tab', Enter: 'Enter', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backquote: '`' };
  const keyName = (code) => NAMES[code] || String(code).replace(/^(Key|Digit)/, '').replace('Numpad', '숫자패드 ');

  function create(storage) {
    const read = (k) => { try { return JSON.parse(storage.getItem(k)); } catch (e) { return null; } };
    const saved = read('nf_settings') || {}, values = {}, keys = {}, listeners = [];
    let actions = [];
    const valid = (k, v) => { const d = DEFS[k]; if (!d) return false; if (d.options) return v in d.options; if (typeof d.def === 'boolean') return typeof v === 'boolean'; return Number.isFinite(v) && v >= d.min && v <= d.max; };
    for (const k of Object.keys(DEFS)) values[k] = valid(k, saved[k]) ? saved[k] : DEFS[k].def;
    // 예전 저장값 이어받기
    if (!read('nf_settings')) for (const [old, k] of [['nf_sens', 'sens'], ['nf_vol', 'master']]) { const v = read(old); if (valid(k, v)) values[k] = v; }
    const save = () => { try { storage.setItem('nf_settings', JSON.stringify(Object.assign({}, values, { keys: Object.assign({}, saved.keys, keys) }))); } catch (e) { /* 저장 불가 환경 */ } };
    const emit = (k) => { for (const f of listeners) f(k, values); };
    const api = {
      DEFS, PALETTES, keyName, values,
      get: (k) => values[k],
      set(k, v) { if (!valid(k, v)) return false; values[k] = v; save(); emit(k); return true; },
      on(f) { listeners.push(f); for (const k of Object.keys(values)) f(k, values); },
      colors: () => PALETTES[values.palette],
      // list: [{ id, name, code }] — 게임이 쓰는 동작과 기본 키
      actions(list) { actions = list; for (const a of list) keys[a.id] = (saved.keys && typeof saved.keys[a.id] === 'string') ? saved.keys[a.id] : a.code; },
      actionList: () => actions,
      key: (id) => keys[id],
      action(code) { for (const id in keys) if (keys[id] === code) return id; return null; },
      // 이미 쓰는 키를 고르면 두 동작의 키를 맞바꾼다
      bind(id, code) {
        if (!(id in keys) || code === 'Escape') return false;
        const other = api.action(code);
        if (other && other !== id) keys[other] = keys[id];
        keys[id] = code; save(); emit('keys'); return true;
      },
      reset() { for (const k in DEFS) values[k] = DEFS[k].def; for (const a of actions) keys[a.id] = a.code; save(); for (const k of Object.keys(DEFS)) emit(k); emit('keys'); },
    };
    return api;
  }

  /* ---- 설정 창 ---- */
  const CSS = `
.nf-set{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;background:#05060fd9;padding:12px;color:#e8ecff;font-family:inherit}
.nf-set[hidden]{display:none}
.nf-set .box{width:min(640px,100%);max-height:100%;display:flex;flex-direction:column;background:#0f1330;border:1px solid #3d4687;border-radius:14px;overflow:hidden}
.nf-set header{display:flex;align-items:center;justify-content:space-between;padding:14px 18px 0}
.nf-set h2{margin:0;font-size:20px;letter-spacing:.02em}
.nf-set .tabs{display:flex;gap:4px;padding:10px 14px 0;border-bottom:1px solid #2a3164}
.nf-set .tabs button{flex:1;background:none;border:0;border-bottom:3px solid transparent;color:#9aa4dc;padding:10px 4px;font-size:15px;font-weight:700;cursor:pointer;border-radius:0}
.nf-set .tabs button[aria-selected=true]{color:#fff;border-color:#4ee1ff}
.nf-set .list{overflow-y:auto;padding:6px 18px 12px;min-height:min(300px,40vh)}
.nf-set .item{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);gap:4px 16px;align-items:center;padding:11px 0;border-bottom:1px solid #1f2550;font-size:15px}
.nf-set .item small{grid-column:1/-1;color:#96a0d6;font-size:12.5px}
.nf-set .ctl{display:flex;align-items:center;gap:10px;justify-content:flex-end;min-width:0}
.nf-set input[type=range]{flex:1;min-width:0;height:28px;accent-color:#4ee1ff}
.nf-set output{min-width:48px;text-align:right;font-variant-numeric:tabular-nums;color:#cfd6ff}
.nf-set .seg{display:flex;flex-wrap:wrap;gap:4px;justify-content:flex-end}
.nf-set .seg button,.nf-set .key,.nf-set footer button{background:#1a2050;color:#dfe5ff;border:1px solid #3d4687;border-radius:8px;padding:8px 12px;font-size:14px;font-weight:700;cursor:pointer}
.nf-set .seg button[aria-pressed=true]{background:#2f6fd6;border-color:#7db4ff;color:#fff}
.nf-set .key{min-width:104px}.nf-set .key.wait{background:#ffd24a;color:#1b1500;border-color:#fff}
.nf-set footer{display:flex;gap:8px;justify-content:space-between;padding:12px 18px;border-top:1px solid #2a3164}
.nf-set footer .ok{background:#2f6fd6;border-color:#7db4ff;color:#fff;padding:10px 28px}
.nf-set button:focus-visible,.nf-set input:focus-visible{outline:3px solid #ffd24a;outline-offset:2px}`;

  function panel(api, opt) {
    const d = root.document, hide = new Set((opt && opt.hide) || []);
    const el = (tag, cls, text) => { const e = d.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    if (!d.getElementById('nf-set-css')) { const s = el('style'); s.id = 'nf-set-css'; s.textContent = CSS; d.head.appendChild(s); }
    const wrap = el('div', 'nf-set'), box = el('div', 'box'), tabs = el('div', 'tabs'), list = el('div', 'list'), foot = el('footer'), head = el('header');
    wrap.hidden = true; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-label', '설정'); tabs.setAttribute('role', 'tablist');
    head.appendChild(el('h2', '', '설정')); box.append(head, tabs, list, foot); wrap.appendChild(box); d.body.appendChild(wrap);
    const names = [...new Set(Object.entries(api.DEFS).filter(([k]) => !hide.has(k)).map(([, v]) => v.tab))];
    let tab = names[0], waiting = null, back = null;
    function draw() {
      tabs.textContent = ''; list.textContent = '';
      for (const n of names) { const b = el('button', '', n); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(n === tab)); b.onclick = () => { tab = n; waiting = null; draw(); }; tabs.appendChild(b); }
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
      if (tab === '조작' && !(opt && opt.touch)) for (const a of api.actionList()) {
        const row = el('div', 'item'), ctl = el('div', 'ctl'), b = el('button', 'key' + (waiting === a.id ? ' wait' : ''), waiting === a.id ? '키를 누르세요' : api.keyName(api.key(a.id)));
        b.type = 'button'; b.setAttribute('aria-label', a.name + ' 키 바꾸기'); b.onclick = () => { waiting = a.id; draw(); const w = list.querySelector('.wait'); if (w) { w.focus(); w.scrollIntoView({ block: 'nearest' }); } };
        ctl.appendChild(b); row.append(el('span', '', a.name), ctl); list.appendChild(row);
      }
    }
    const reset = el('button', '', '처음 값으로'), ok = el('button', 'ok', '닫기'); reset.type = ok.type = 'button';
    reset.onclick = () => { api.reset(); draw(); }; ok.onclick = close; foot.append(reset, ok);
    // 창이 열려 있는 동안 게임으로 키가 새지 않게 먼저 받는다
    root.addEventListener('keydown', (e) => {
      if (wrap.hidden) return;
      e.stopImmediatePropagation();
      if (waiting) { e.preventDefault(); if (e.code !== 'Escape') api.bind(waiting, e.code); const id = waiting; waiting = null; const top = list.scrollTop; draw(); list.scrollTop = top; const i = api.actionList().findIndex((a) => a.id === id); const btn = list.querySelectorAll('.key')[i]; if (btn) btn.focus(); return; }
      if (e.code === 'Escape') { e.preventDefault(); close(); }
      if (e.code === 'Tab') { const f = [...box.querySelectorAll('button,input')], i = f.indexOf(d.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } }
    }, true);
    function open(onClose) { back = { focus: d.activeElement, onClose }; waiting = null; draw(); wrap.hidden = false; ok.focus(); }
    function close() { if (wrap.hidden) return; wrap.hidden = true; const b = back; back = null; if (b && b.focus && b.focus.focus) b.focus.focus(); if (b && b.onClose) b.onClose(); }
    return { open, close, isOpen: () => !wrap.hidden };
  }

  const out = { create, panel };
  if (typeof module !== 'undefined' && module.exports) module.exports = out;
  else {
    let store; try { store = root.localStorage; store.getItem('nf'); } catch (e) { store = { getItem: () => null, setItem() {} }; }
    root.NF_SETTINGS = Object.assign(create(store), { panel(opt) { return panel(root.NF_SETTINGS, opt); } });
  }
})(typeof window !== 'undefined' ? window : globalThis);
