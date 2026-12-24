/* 성운 전선 — 여는 장면: 처음 가는 전장에서 적 본진부터 내 본진까지 한 번 훑는다. 화면과 무관해 Node에서 시험한다 */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, { ko } = node ? require('./lane-lang.js') : root.NF_LANG;
  const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2), clamp = (v) => Math.max(0, Math.min(1, v));
  // 처음 싸우는 원정 단계와 무한 방어 전장, 길잡이가 있는 첫 전투에서만 보인다. 이미 해 본 곳에서는 기다리게 하지 않는다
  const due = (p, run, map) => !!run && !run.dare && (!!run.guide || (run.mode === 'stage' && !p.stars[run.stage]) || (run.mode === 'horde' && !p.horde[map]));
  function create(o) { // from: 적 본진 x, to: 내 지휘관 x, guide: 첫 전투, horde: 적 본진을 부술 수 없는 방식, foe: 적 이름
    const hold = o.guide ? 2 : 1.1, go = o.guide ? 2.2 : 1.6, last = o.guide ? 1.5 : 0.2, dur = hold + go + last;
    const foe = o.horde ? [ko('적 본진'), ko('이곳에서 물결이 몰려옵니다. 부술 수는 없습니다')] : [ko('적 본진'), o.guide ? ko('방어탑을 차례로 부수고 이곳을 무너뜨리면 이깁니다') : o.foe || ''], mine = o.guide ? [ko('내 본진'), ko('이곳이 무너지면 집니다')] : null;
    return { dur, at(t) { const k = ease(clamp((t - hold) / go)); return { x: o.from + (o.to - o.from) * k, tilt: 1 - k, zoom: 0.78 + 0.22 * k + 0.05 * Math.min(1, t / hold) * (1 - k), say: t < hold + go * 0.18 ? foe : mine && t > hold + go * 0.82 ? mine : null, end: t >= dur }; } };
  }
  // 적 지휘관의 각성: 내 화면에서 그리로 날아가 보여 주고 돌아온다. cue 에 각성이 터진다
  function wake(o) { // from: 지금 화면 x, x: 적 지휘관 x, hold: 방어전
    const go = 0.55, stay = 1.75, back = 0.6, dur = go + stay + back, say = [ko`${o.name} 각성`, o.hold ? ko`바닥의 예고를 피하세요. 쓰러뜨려야 방어전이 끝납니다` : ko`바닥의 예고를 피하세요. 쓰러뜨리기 전에는 적 본진이 절반만 다칩니다`];
    return { dur, cue: go, at(t) { const k = ease(clamp(t / go)) * (1 - ease(clamp((t - go - stay) / back))); return { x: o.from + (o.x - o.from) * k, tilt: 0.55 * k, zoom: 1 - 0.3 * k, say: t > go * 0.8 && t < go + stay ? say : null, end: t >= dur }; } };
  }
  const api = { due, create, wake }; if (node) module.exports = api; else root.NF_LANE_TOUR = api;
})(typeof window !== 'undefined' ? window : globalThis);
