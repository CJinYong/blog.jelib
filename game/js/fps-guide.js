/* 최전선 — 전투 중 알림 순서표. 화면과 무관하며 Node에서도 실행된다 */
(function (root) {
  'use strict';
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
        const item = Object.assign({ kind, text, late: 0, shown: 0 }, KINDS[kind], opt);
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

  const api = { KINDS, notices };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NF_FPS_GUIDE = api;
})(typeof window !== 'undefined' ? window : globalThis);
