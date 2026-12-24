/* 최전선 — 전투 중 알림 순서표와 첫 판 안내. 화면과 무관하며 Node에서도 실행된다 */
(function (root) {
  'use strict';
  const { ko } = typeof module !== 'undefined' && module.exports ? require('./fps-lang.js') : root.NF_FPS_LANG;
  /* rank 가 높을수록 먼저, hold 초 동안 보이고, keep 초 안에 차례가 오지 않으면 건너뛴다 */
  const KINDS = {
    boss: { rank: 4, hold: 2.8, keep: 5 },
    wave: { rank: 3, hold: 2.4, keep: 4 },
    news: { rank: 2, hold: 2.4, keep: 12 },
    tip: { rank: 1, hold: 4.5, keep: 20 },
  };
  const SHORT = 1.4, QUIET = 0.7; // 뒤에 기다리는 알림이 있을 때 보일 시간, 도움말 앞에 두는 쉼
  function notices() {
    let now = null, wait = [], quiet = QUIET;
    const n = {
      get now() { return now; },
      // opt.ok(): 아직 맞는 안내인가, opt.done(): 끝까지 보여 줬을 때 한 번
      push(kind, text, opt) {
        if ((now && now.text === text) || wait.some((x) => x.text === text)) return;
        const item = Object.assign({ kind, text, late: 0, shown: 0 }, KINDS[kind], opt); item.hold = Math.max(item.hold, 0.3 + String(text).length / (/[가-힣]/.test(text) ? 14 : 22)); // 긴 글은 읽을 만큼 더 둔다
        if (now && item.rank > now.rank) { // 끼어들기: 덜 읽힌 알림은 다시 줄을 선다
          if (now.shown < now.hold * 0.6) { now.shown = 0; wait.unshift(now); } else if (now.done) now.done();
          now = null; quiet = 0;
        }
        wait.push(item);
      },
      tick(dt) {
        for (const x of wait) x.late += dt;
        wait = wait.filter((x) => x.late <= x.keep && (!x.ok || x.ok()));
        if (now) {
          now.shown += dt;
          if (now.shown < (wait.some((x) => x.rank >= now.rank) ? Math.min(SHORT, now.hold) : now.hold)) return now;
          if (now.done) now.done();
          now = null; quiet = 0;
        }
        quiet += dt;
        const next = wait.reduce((a, x) => (!a || x.rank > a.rank ? x : a), null);
        if (next && (next.rank > KINDS.tip.rank || quiet >= QUIET)) { wait.splice(wait.indexOf(next), 1); now = next; }
        return now;
      },
      clear() { now = null; wait = []; quiet = QUIET; },
    };
    return n;
  }

  /* ---- 첫 판 안내: 직접 해 보면 넘어간다 ---- */
  const STEPS = ['move', 'shoot', 'head', 'build', 'supply', 'push'];
  const GOAL = { move: 8, shoot: 2, head: 2 }; // 걸은 거리(m), 처치 수, 머리 명중 수
  const PATIENCE = 30; // 보급을 고르지 않아도 이만큼 지나면 다음 웨이브로 간다

  // K: 지금 쓰는 장치의 단추 이름, auto: 조준하면 자동 사격
  function say(id, K, auto) {
    const hands = K.hands(), pad = K.usePad;
    switch (id) {
      case 'move': return hands ? ko('화면 왼쪽을 끌어 움직이세요') : pad ? ko('왼쪽 스틱으로 움직이세요') : ko`${['forward', 'left', 'back', 'right'].map(K.name).join(' ')} 키로 움직이세요`;
      case 'shoot': return hands ? (auto ? ko('오른쪽을 끌어 적을 겨누면 저절로 쏩니다') : ko('오른쪽을 끌어 겨누고 사격을 누르세요')) : pad ? ko('오른쪽 스틱으로 겨누고 RT로 쏘세요') : ko('마우스로 적을 겨누고 왼쪽 버튼으로 쏘세요');
      case 'head': return ko('이번에는 머리를 맞히세요. 피해가 2배입니다');
      case 'build': return hands ? ko('빛나는 표식으로 가서 포탑을 지으세요') : ko`빛나는 표식으로 가서 ${K.tag('build')}포탑을 지으세요`;
      case 'supply': return hands ? ko('위쪽 버튼으로 보급을 하나 받으세요') : ko`${['shop1', 'shop2', 'shop3', 'shop4'].map(K.name).filter(Boolean).join(' ')} 가운데 하나로 보급을 받으세요`;
      default: return ko('방어탑이 열렸습니다. 나아가 부수세요');
    }
  }

  function guide(F) {
    let at = -1, base = null, walked = 0, x = 0, z = 0, rest = 0, held = 0;
    const has = {
      move: () => walked,
      shoot: (g) => g.stats.kills - base.kills,
      head: (g) => g.stats.headHits - base.headHits,
      build: (g) => g.stats.built - base.built,
      supply: (g) => g.stats.bought - base.bought,
      push: (g) => g.stage - base.stage + (g.endless ? 1 : 0),
    };
    // 지금 할 수 있는 일인가. 아니면 때가 올 때까지 말을 아낀다
    const ready = { build: (g) => g.pads.some((p) => p.lv < 3 && F.padOpen(g, p)), supply: (g) => F.shopOpen(g), push: (g) => g.tower.open };
    const goal = (id) => GOAL[id] || 1, id = () => STEPS[at];
    // 첫 웨이브는 포탑을 지을 때까지, 다음 웨이브는 보급을 고를 때까지 기다린다
    const hold = (g) => { g.hold = at >= 0 && ((g.wave === 0 && at < 4) || (id() === 'supply' && F.shopOpen(g) && held < PATIENCE)); };
    const t = {
      get on() { return at >= 0; },
      get early() { return at >= 0 && at < STEPS.length - 1; }, // 기본 조작을 아직 다 해 보지 않았다
      begin(g) { at = 0; walked = 0; rest = 0; held = 0; x = g.p.x; z = g.p.z; base = Object.assign({ stage: g.stage }, g.stats); g.lesson = true; hold(g); },
      end(g) { at = -1; g.hold = g.lesson = false; },
      skip(g) { if (at < 0) return; at++; if (at >= STEPS.length) t.end(g); else hold(g); },
      // 한 단계를 해냈으면 true
      step(g, dt) {
        if (at < 0) return false;
        const from = at, p = g.p, d = Math.hypot(p.x - x, p.z - z); x = p.x; z = p.z;
        if (d < 2) walked += d; // 재투입으로 옮겨진 거리는 빼고 센다
        while (at >= 0 && has[id()](g) >= goal(id())) t.skip(g);
        if (at < 0) return true;
        if (id() === 'supply' && F.shopOpen(g)) { if (!held) p.credits = Math.max(p.credits, 200); held += dt; }
        if (id() === 'build') p.credits = Math.max(p.credits, 120);
        // 첫 웨이브 전에는 연습할 적을 하나씩 천천히 보낸다
        if (g.wave === 0 && (at === 1 || at === 2) && !g.enemies.some((e) => e.hp > 0) && (rest -= dt) <= 0) {
          rest = 1;
          const e = F.spawnEnemy(g, at === 1 ? 'crawler' : 'ram', 0, Math.max(F.STAGES[g.stage].towerZ + 4, p.z - 17)); e.lane = 0; e.spd = 0.35;
        }
        hold(g);
        return at !== from;
      },
      // 보여 줄 것: { id, no, total, have, goal }. 아직 때가 아니면 null
      view(g) {
        if (at < 0 || g.p.dead || (ready[id()] && !ready[id()](g))) return null;
        return { id: id(), no: at + 1, total: STEPS.length, have: Math.min(goal(id()), has[id()](g)), goal: goal(id()) };
      },
      // 가야 할 곳 (포탑 자리)
      target(g) {
        if (id() !== 'build') return null;
        return g.pads.filter((p) => p.lv < 3 && F.padOpen(g, p)).sort((a, b) => Math.hypot(a.x - g.p.x, a.z - g.p.z) - Math.hypot(b.x - g.p.x, b.z - g.p.z))[0] || null;
      },
    };
    return t;
  }

  const api = { KINDS, STEPS, notices, guide, say };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NF_FPS_GUIDE = api;
})(typeof window !== 'undefined' ? window : globalThis);
