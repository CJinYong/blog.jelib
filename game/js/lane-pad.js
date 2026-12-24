/* 전략 게임의 게임패드 조작: 왼쪽 스틱 이동, 오른쪽 스틱 조준, 방향 단추 병력. 창이 열리면 메뉴 이동으로 바뀐다 */
(function (root) {
  'use strict';
  // 단추 → 동작 (동작 이름은 키 설정의 이름과 같다)
  const MAP = { a: 'hit', x: 'q', y: 'w', b: 'e', rt: 'r', up: 'u1', left: 'u2', right: 'u3', rs: 'u4', down: 'recall', lb: 'eco', rb: 'weapon', lt: 'path', ls: 'follow', start: 'pause', back: 'speed' };
  const EVERY = 90, LEAD = 130; // 이동 명령 간격(ms)과 앞서 찍는 거리
  // api: hero, box(열린 창 또는 null), onBack(창에서 B), extra(창에서 X), order, skill(번호, 방향), near(가까운 자리나 적), act(이름, 값), focus(패드를 쓰기 시작·그만둠)
  function create(pad, api) {
    let moving = false, movedAt = -1e9, last = null;
    const self = {
      on: false, aim: null, label: (id) => (typeof window !== 'undefined' && window.NF_LANG ? window.NF_LANG.word : String)(pad.label(id)), rumble: (p, ms) => self.on && pad.rumble(p, ms), menu() {},
      tick(now) {
        const s = pad.poll(now), prev = last; last = s;
        if (s.connected !== self.on) { self.on = s.connected; api.focus(self.on); }
        if (!s.connected) { self.aim = null; moving = false; return; }
        const box = api.box();
        if (box) { moving = false; self.aim = null; self.menu(box, s, prev, api.onBack(box)); if (api.extra && s.pressed.includes('q')) api.extra(box); return; }
        const h = api.hero(); if (!h) return;
        self.aim = s.look.x || s.look.y ? s.look : null;
        if ((s.move.x || s.move.y) && !h.dead) { if (now - movedAt >= EVERY) { movedAt = now; moving = true; api.order({ type: 'move', x: h.x + s.move.x * LEAD, y: h.y + s.move.y * LEAD }); } }
        else if (moving) { moving = false; api.order({ type: 'move', x: h.x, y: h.y }); }
        for (const id of s.pressed) {
          const q = id.length === 1 ? 'qwer'.indexOf(id) : -1;
          if (q >= 0) api.skill(q, self.aim ? { x: self.aim.x, y: self.aim.y } : null);
          else if (id === 'hit') { const n = api.near(); if (n) { if (n.act) api.act(n.act); else if (n.slot != null) api.act('build', n.slot); else api.order({ type: 'attack', id: n.id }); } }
          else api.act(id);
        }
      },
    };
    return self;
  }
  const api = { create, MAP };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NF_LANE_PAD = api;
})(typeof window !== 'undefined' ? window : globalThis);
