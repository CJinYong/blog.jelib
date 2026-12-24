/* 게임패드 공용 모듈: 스틱·단추를 읽어 게임 동작으로 바꾸고, 메뉴는 방향 단추로 고르게 한다 */
(function (root) {
  'use strict';
  const BUTTONS = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'back', 'start', 'ls', 'rs', 'up', 'down', 'left', 'right'];
  const LABELS = { a: 'A', b: 'B', x: 'X', y: 'Y', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', back: 'BACK', start: 'START', ls: '왼쪽 스틱', rs: '오른쪽 스틱', up: '↑', down: '↓', left: '←', right: '→' };
  const DEAD = 0.18, FIRST = 380, NEXT = 130;
  // 가운데의 떨림을 버리고 나머지를 0~1로 편다. power 가 크면 살짝 밀 때 더 세밀하다
  function stick(x, y, power) {
    const len = Math.hypot(x, y); if (!(len > DEAD)) return { x: 0, y: 0 };
    const k = Math.pow(Math.min(1, (len - DEAD) / (1 - DEAD)), power) / len; return { x: x * k, y: y * k };
  }
  // map: { 단추이름: 동작 }
  function create(getPads, map) {
    let held = new Set(), dir = null, dirAt = 0;
    const find = () => { try { return [...(getPads() || [])].find((p) => p && p.connected && p.axes.length >= 2) || null; } catch (e) { return null; } };
    return {
      map, label: (action) => { const b = Object.keys(map).find((k) => map[k] === action); return b ? LABELS[b] : ''; },
      poll(now) {
        const t = now == null ? Date.now() : now, p = find(), on = new Set(), raw = {};
        if (p) BUTTONS.forEach((name, i) => { const b = p.buttons[i]; if (b && (b.pressed || b.value > 0.4)) { raw[name] = true; if (map[name]) on.add(map[name]); } });
        const pressed = [...on].filter((a) => !held.has(a)), released = [...held].filter((a) => !on.has(a));
        held = on;
        const ax = p ? p.axes : [0, 0, 0, 0], move = stick(ax[0], ax[1], 1), look = stick(ax[2] || 0, ax[3] || 0, 2);
        const d = raw.up || move.y < -0.6 ? 'up' : raw.down || move.y > 0.6 ? 'down' : raw.left || move.x < -0.6 ? 'left' : raw.right || move.x > 0.6 ? 'right' : null;
        let nav = null;
        if (d !== dir) { dir = d; dirAt = t + FIRST; nav = d; } else if (d && t >= dirAt) { dirAt = t + NEXT; nav = d; }
        return { connected: !!p, move, look, held, pressed, released, nav, raw };
      },
      // 진동을 지원하는 패드에서만 짧게 울린다. weak: 잘게 떠는 작은 모터의 세기(없으면 power 를 따른다)
      rumble(power, ms, weak) { const p = find(), v = p && p.vibrationActuator; if (v && v.playEffect) { try { const r = v.playEffect('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, power), weakMagnitude: Math.min(1, weak == null ? power * 0.7 : weak) }); if (r && r.catch) r.catch(() => {}); } catch (e) { /* 지원하지 않음 */ } } },
    };
  }

  /* 메뉴 이동: 지금 초점에서 그 방향으로 가장 가까운 단추를 고른다 */
  function step(box, direction) {
    const d = root.document, list = [...box.querySelectorAll('button,input,select,a[href]')].filter((e) => !e.disabled && e.offsetParent !== null);
    if (!list.length) return null;
    const cur = d.activeElement;
    if (!list.includes(cur)) { list[0].focus(); return list[0]; }
    // 음량 같은 막대는 좌우로 값을 바꾼다
    if (cur.type === 'range' && (direction === 'left' || direction === 'right')) { const v = cur.value; if (direction === 'left') cur.stepDown(); else cur.stepUp(); if (cur.value !== v) cur.dispatchEvent(new root.Event('input', { bubbles: true })); return cur; }
    const c = cur.getBoundingClientRect(), cx = c.left + c.width / 2, cy = c.top + c.height / 2, vert = direction === 'up' || direction === 'down', sign = direction === 'down' || direction === 'right' ? 1 : -1;
    let best = null, score = Infinity;
    for (const e of list) {
      if (e === cur) continue;
      const r = e.getBoundingClientRect(), dx = r.left + r.width / 2 - cx, dy = r.top + r.height / 2 - cy, along = (vert ? dy : dx) * sign;
      // 가로세로로 겹치면 같은 줄로 보고, 겹치지 않으면 벌어진 만큼 불리하다
      const gap = vert ? Math.max(0, r.left - c.right, c.left - r.right) : Math.max(0, r.top - c.bottom, c.top - r.bottom), across = (gap ? 200 + gap * 3 : 0) + Math.abs(vert ? dx : dy) * 0.2;
      if (gap && !vert) continue; // 좌우는 같은 줄 안에서만
      if (along < 4) continue;
      const s = along + across; if (s < score) { score = s; best = e; }
    }
    if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); }
    return best || cur;
  }
  // 메뉴가 열려 있을 때 매 프레임 부른다. 확인은 A, 뒤로는 onBack(B)
  function menu(box, state, prev, onBack) {
    if (state.nav) step(box, state.nav);
    const hit = (b) => state.raw[b] && !(prev && prev.raw[b]);
    if (hit('a')) { const e = root.document.activeElement; if (e && box.contains(e)) e.click(); else step(box, 'down'); }
    if (hit('b') && onBack) onBack();
  }
  const api = { create, step, menu, LABELS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NF_PAD = Object.assign(api, { open: (map) => create(() => (root.navigator.getGamepads ? root.navigator.getGamepads() : []), map) });
})(typeof window !== 'undefined' ? window : globalThis);
