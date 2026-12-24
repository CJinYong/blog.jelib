/* 전투 중에 떠오르는 글: 피해 숫자, 「마지막 한 발」, 적 이름표.
   같은 적에게 잇달아 맞은 피해는 숫자 하나로 합치고, 글끼리 겹치지 않는 자리를 찾아 놓는다. 그리기는 fps.js 가 한다 (node --test) */
(function (root) {
  'use strict';
  const { ko } = typeof module !== 'undefined' && module.exports ? require('./fps-lang.js') : root.NF_FPS_LANG;
  const LIFE = 0.7, JOIN = 0.45, LONG = 1.6, MINE = 7, REST = 4; // 보이는 시간, 합치는 간격, 한 숫자로 합치는 가장 긴 시간, 한꺼번에 보일 내 숫자와 나머지 숫자
  const wide = (text, px) => { let w = 0; for (const c of String(text)) w += c > '\u2e7f' ? 1 : c === ' ' ? 0.3 : c > '\u24ff' ? 0.9 : 0.62; return w * px; }; // 글의 폭 어림: 한글은 네모, 숫자는 그보다 좁다

  function create() {
    let list = [], taken = [];
    const hits = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
    const box = (x, y, w, px) => [x - w / 2 - 2, y - px * 0.86, x + w / 2 + 2, y + px * 0.22], free = (r) => !taken.some((q) => hits(r, q));
    const api = {
      get list() { return list; },
      clear() { list = []; taken = []; },
      // e: sim 의 hit 사건. 총과 폭발은 내 공격, 불길·포탑·병사는 작은 글씨
      hit(e) {
        if (!e.dmg && !e.veiled) return null; // 반올림해 0이 된 피해는 적지 않는다
        const mine = !e.src || e.src === 'gun' || e.src === 'boom', key = (e.id == null ? 'tower' : e.id) + (mine ? 'm' : 'o'), old = list.find((t) => t.key === key && t.idle < JOIN && t.age < LONG);
        const t = old || { key, mine, sum: 0, age: 0, dx: null, dy: 0, off: Math.random() * 0.4 - 0.2 }; if (!old) list.push(t);
        t.sum += e.dmg; t.idle = 0; t.pop = 1; t.x = e.x + t.off; t.y = e.y + 0.5; t.z = e.z; t.text = !e.veiled ? String(t.sum) : t.sum ? ko`막힘 ${t.sum}` : ko('막힘');
        t.color = e.veiled ? '#b89aff' : e.head ? '#ffe45c' : e.src === 'burn' ? '#ffb27a' : mine ? '#fff' : '#b9c4f0'; t.size = e.veiled || !mine ? 12 : e.head ? 22 : t.size === 22 ? 19 : 16; return t;
      },
      // 한 번만 뜨는 글
      say(o) { if (list.some((t) => t.text === o.text)) return; list.push(Object.assign({ key: null, mine: true, age: 0, idle: LIFE - o.t, pop: 1, dx: null, dy: 0 }, o)); },
      tick(dt) { for (const t of list) { t.age += dt; t.idle += dt; t.pop = Math.max(0, t.pop - dt * 6); } list = list.filter((t) => t.idle < LIFE); taken = []; },
      // 이름표 자리. 다른 글과 겹치면 false 를 주고, 그때는 앞의 기호만 그린다
      tag(x, y, text, px) { const r = box(x, y, wide(text, px), px), ok = free(r); if (ok) taken.push(r); return ok; },
      // 화면의 자리: project(x, y, z) → {x, y} 나 null, k 는 글자 배율. 새 숫자부터, 내 것부터 자리를 준다
      place(project, k) {
        const out = [], left = { m: MINE, o: REST };
        for (const t of list.slice().sort((a, b) => b.mine - a.mine || a.idle - b.idle)) {
          const q = t.mine ? 'm' : 'o'; if (!left[q]) continue; const s = project(t.x, t.y + (1 - Math.exp(-t.age * 3)) * 0.9, t.z); if (!s) continue;
          const px = t.size * k, w = wide(t.text, px), line = px * 1.1; let at = t.dx == null ? null : [t.dx * k, t.dy * k];
          if (!at || !free(box(s.x + at[0], s.y + at[1], w, px))) { at = null; for (const [i, j] of SPOTS) { const p = [i * (w + 6), -j * line]; if (free(box(s.x + p[0], s.y + p[1], w, px))) { at = p; break; } } }
          if (!at) continue; t.dx = at[0] / k; t.dy = at[1] / k; left[q]--; taken.push(box(s.x + at[0], s.y + at[1], w, px));
          out.push({ text: t.text, color: t.color, x: s.x + at[0], y: s.y + at[1], px: t.size * (1 + t.pop * 0.22), alpha: Math.min(1, (LIFE - t.idle) * 3) });
        }
        return out;
      },
    };
    return api;
  }
  const SPOTS = [[0, 0], [0, 1], [0, 2], [0.6, 0.5], [-0.6, 0.5], [0, 3], [1, 0], [-1, 0], [0.7, 1.6], [-0.7, 1.6], [0, 4]]; // 제자리, 위로 한 줄씩, 옆으로
  const api = { create, wide, LIFE, JOIN, MINE, REST };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NF_WORDS = api;
})(typeof window !== 'undefined' ? window : globalThis);
