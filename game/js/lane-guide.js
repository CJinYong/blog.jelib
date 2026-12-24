/* 성운 전선 — 첫 전투 길잡이: 한 가지씩 직접 해 보면 다음으로 넘어간다 (화면과 분리되어 Node 에서도 시험할 수 있다) */
(function (root, make) { const api = make(); if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NF_LANE_GUIDE = api; })(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const { ko } = typeof module !== 'undefined' ? require('./lane-lang.js') : window.NF_LANG;
  const slotOf = (g) => g.slots.filter((q) => q.team === 0 && !q.ent).sort((a, b) => (b.y > 380) - (a.y > 380) || b.x - a.x)[0], // 위쪽 자리는 안내 글에 가릴 수 있어 아래쪽부터
    foeTower = (g) => g.ents.filter((e) => e.team === 1 && e.kind === 'tower' && e.hp > 0).sort((a, b) => a.x - b.x)[0];
  // 가장 가까운 적 병사. 없거나 멀면 병사들과 함께 나아갈 앞쪽을 가리킨다
  const foeNear = (g) => { const h = g.sides[0].hero, far = (e) => Math.hypot(e.x - h.x, e.y - h.y); return g.ents.filter((e) => e.team === 1 && e.kind === 'unit' && e.hp > 0 && far(e) < 300).sort((a, b) => far(a) - far(b))[0]; };
  const chase = (g) => foeNear(g) || { x: Math.min(1560, g.sides[0].hero.x + 260), y: 380 };
  /* id, did(g): 했는가, spot(g): 전장에 표시할 곳, button: 반짝일 버튼 */
  const STEPS = [
    { id: 'move', did: (g, m) => m.walked > 150, fixed: true, spot: (g) => ({ x: Math.min(1250, g.sides[0].hero.x + 240), y: 380 }) },
    { id: 'army', did: (g) => g.sides[0].stats.units > 0, button: 'u1', cost: (g) => g.sides[0].f.units[0].cost },
    { id: 'skill', did: (g, m) => m.cast, button: 'q', spot: chase, foe: true },
    { id: 'lasthit', did: (g) => g.sides[0].stats.lastHits > 0, spot: chase, foe: true },
    { id: 'build', did: (g) => g.slots.some((q) => q.team === 0 && q.ent), spot: slotOf, cost: (g) => g.sides[0].f.towers[0].cost },
    { id: 'siege', did: (g) => { const t = foeTower(g); return g.sides[0].stats.towers > 0 || !t || t.hp < t.maxHp; }, spot: foeTower },
  ];
  const TEXT = {
    far: { mouse: () => ko('병사들과 함께 앞으로 나아가세요. 곧 적 병사와 마주칩니다'), touch: () => ko('병사들과 함께 앞으로 나아가세요. 곧 적 병사와 마주칩니다'), pad: () => ko('병사들과 함께 앞으로 나아가세요. 곧 적 병사와 마주칩니다') },
    move: { mouse: () => ko('땅을 클릭해 지휘관을 빛나는 곳으로 보내세요'), touch: () => ko('땅을 눌러 지휘관을 빛나는 곳으로 보내세요'), pad: () => ko('왼쪽 스틱으로 지휘관을 빛나는 곳까지 움직이세요') },
    army: { mouse: (k) => ko`반짝이는 버튼이나 ${k('u1')} 키로 병사를 뽑으세요. 병사는 스스로 전진합니다`, touch: () => ko('반짝이는 버튼을 눌러 병사를 뽑으세요. 병사는 스스로 전진합니다'), pad: (k) => ko`${k('u1')} 로 병사를 뽑으세요. 병사는 스스로 전진합니다` },
    skill: { mouse: (k) => ko`적 병사를 마우스로 겨누고 ${k('q')} 키로 스킬을 쓰세요`, touch: () => ko('적 병사 가까이에서 반짝이는 스킬을 누르세요. 누른 채 끌면 직접 겨눕니다'), pad: (k) => ko`적 병사 쪽으로 오른쪽 스틱을 밀고 ${k('q')} 로 스킬을 쓰세요` },
    lasthit: { mouse: () => ko('체력이 적은 적 병사를 클릭해 마지막 일격을 넣으세요. 광석을 네 배로 받습니다'), touch: () => ko('체력이 적은 적 병사를 눌러 마지막 일격을 넣으세요. 광석을 네 배로 받습니다'), pad: () => ko('체력이 적은 적 병사를 A 로 쓰러뜨리세요. 광석을 네 배로 받습니다') },
    build: { mouse: () => ko('전장의 + 자리를 클릭해 방어탑을 지으세요'), touch: () => ko('전장의 + 자리를 눌러 방어탑을 지으세요'), pad: () => ko('+ 자리 가까이에서 A 를 눌러 방어탑을 지으세요') },
    siege: { mouse: () => ko('병사들 뒤에서 적 방어탑을 공격하세요. 혼자 가면 탑이 나를 노립니다'), touch: () => ko('병사들 뒤에서 적 방어탑을 공격하세요. 혼자 가면 탑이 나를 노립니다'), pad: () => ko('병사들 뒤에서 적 방어탑을 공격하세요. 혼자 가면 탑이 나를 노립니다') },
  };
  const text = (id, mode, key) => TEXT[id][mode](key);

  function create(g) {
    let at = 0, hold = 0; const m = { cast: false, walked: 0, spot: STEPS[0].spot(g) }; let was = { x: g.sides[0].hero.x, y: g.sides[0].hero.y };
    const view = () => { const s = STEPS[at]; if (!s) return null; const lack = s.cost ? Math.max(0, Math.ceil(s.cost(g) - g.sides[0].gold)) : 0, p = s.fixed ? m.spot : s.spot && s.spot(g), far = !!s.foe && !foeNear(g); return { id: s.id, far, button: lack || far ? null : s.button || null, spot: p ? { x: p.x, y: p.y } : null, need: lack }; };
    const o = {
      step: view(), get at() { return at; }, get done() { return at >= STEPS.length; },
      // 막 끝낸 단계의 id 를 돌려준다. 한 단계는 적어도 0.6초 보여 준다
      update(dt) {
        const h = g.sides[0].hero; if (h.skillCd.some((c) => c > 0)) m.cast = true;
        if (h.order && h.order.type === 'move') m.walked += Math.hypot(h.x - was.x, h.y - was.y); else m.spot = STEPS[0].spot(g); was = { x: h.x, y: h.y }; // 직접 명령해서 걸은 만큼만 센다
        let past = null; hold += dt; if (at < STEPS.length && hold > 0.6 && STEPS[at].did(g, m)) { past = STEPS[at].id; at++; hold = 0; while (at < STEPS.length && STEPS[at].did(g, m)) at++; }
        o.step = view(); return past;
      },
      skipTo(id) { at = id ? STEPS.findIndex((s) => s.id === id) : STEPS.length; hold = 0; o.step = view(); },
    };
    return o;
  }
  return { STEPS, create, text };
});
