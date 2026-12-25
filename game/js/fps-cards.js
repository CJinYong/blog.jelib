/* 최전선 — 레벨업 카드: 강화, 결합, 무기 진화. 화면과 무관하며 Node에서도 실행된다 */
(function (root) {
  'use strict';
  const { ko } = typeof module !== 'undefined' && module.exports ? require('./fps-lang.js') : root.NF_FPS_LANG;
  // 등급: weight 가 클수록 자주 나온다. 진화는 조건을 채우면 늘 한 장이 끼어든다
  const TIERS = { common: { name: ko('일반'), weight: 10 }, rare: { name: ko('희귀'), weight: 7 }, combo: { name: ko('결합'), weight: 9 }, evo: { name: ko('진화'), weight: 0 } };
  // need: 먼저 배워야 하는 카드와 단계 (any 면 하나만 있어도 된다)
  const PERKS = [
    { id: 'dmg', tag: ko('화력'), tier: 'common', name: ko('고폭 탄약'), desc: ko('모든 무기 피해 +18%'), max: 8 },
    { id: 'rate', tag: ko('연사'), tier: 'common', name: ko('과열 총열'), desc: ko('발사 속도 +14%'), max: 5 },
    { id: 'mag', tag: ko('탄창'), tier: 'common', name: ko('확장 탄창'), desc: ko('탄창 +35%, 재장전 시간 -15%'), max: 4 },
    { id: 'hp', tag: ko('장갑'), tier: 'common', name: ko('강화 장갑'), desc: ko('최대 체력 +30, 완전 회복'), max: 6 },
    { id: 'shield', tag: ko('역장'), tier: 'common', name: ko('역장 발생기'), desc: ko('보호막 +30'), max: 5 },
    { id: 'leech', tag: ko('흡수'), tier: 'common', name: ko('흡수 탄두'), desc: ko('처치 시 체력 +4'), max: 4 },
    { id: 'turret', tag: ko('포탑'), tier: 'common', name: ko('포탑 공학'), desc: ko('포탑 피해 +35%, 코어 수리 250'), max: 4 },
    { id: 'speed', tag: ko('기동'), tier: 'common', name: ko('기동 부츠'), desc: ko('이동 속도 +10%, 대시 대기 시간 -20%'), max: 3 },
    { id: 'nade', tag: ko('유탄'), tier: 'common', name: ko('유탄 주머니'), desc: ko('수류탄 대기 시간 -25%, 피해 +30%'), max: 3 },
    { id: 'crit', tag: ko('치명'), tier: 'rare', name: ko('약점 분석'), desc: ko('치명타 확률 +12% (2배 피해)'), max: 5 },
    { id: 'drone', tag: ko('드론'), tier: 'rare', name: ko('호위 드론'), desc: ko('자동 사격 드론 1기 추가'), max: 4 },
    { id: 'blast', tag: ko('폭발'), tier: 'rare', name: ko('폭발 처치'), desc: ko('쓰러진 적이 주변에 폭발 피해'), max: 3 },
    { id: 'burn', tag: ko('소이'), tier: 'rare', name: ko('소이 탄두'), desc: ko('맞은 적이 3초 동안 불탑니다'), max: 3 },
    { id: 'frost', tag: ko('냉각'), tier: 'rare', name: ko('냉각 탄두'), desc: ko('맞은 적이 2초 동안 25% 느려집니다 (거대 개체 10%)'), max: 2 },
    { id: 'exec', tag: ko('처형'), tier: 'rare', name: ko('처형 회로'), desc: ko('체력이 30% 아래인 적에게 피해 +40%'), max: 3 },
    { id: 'vent', tag: ko('방열'), tier: 'rare', name: ko('방열 탄창'), desc: ko('재장전을 마치면 4초 동안 피해 +25%'), max: 2 },
    { id: 'shatter', tag: ko('열충격'), tier: 'combo', name: ko('열충격'), desc: ko('불타면서 언 적을 맞히면 주변까지 터집니다'), max: 2, need: [['burn', 1], ['frost', 1]] },
    { id: 'link', tag: ko('공유'), tier: 'combo', name: ko('표적 공유'), desc: ko('포탑·드론이 내가 맞힌 적을 먼저 노리고, 그 적에게 피해 +50%'), max: 2, need: [['turret', 1], ['drone', 1]], any: true },
    { id: 'mine', tag: ko('지뢰'), tier: 'combo', name: ko('잔상 지뢰'), desc: ko('대시한 자리에 폭탄을 남깁니다'), max: 2, need: [['speed', 1]] },
    { id: 'nova', tag: ko('방출'), tier: 'combo', name: ko('역장 폭발'), desc: ko('보호막이 깨지면 주변 적을 밀어내며 터집니다'), max: 2, need: [['shield', 2]] },
    { id: 'frenzy', tag: ko('순환'), tier: 'combo', name: ko('과부하 순환'), desc: ko('10연속 처치의 과부하 +4초, 그동안 수류탄·대시 충전 속도 +100%'), max: 2, need: [['leech', 1], ['rate', 1]] },
  ];
  /* 무기 진화: 무기마다 둘 가운데 하나. set 이 원래 무기 수치를 덮어쓴다
     fan 여러 발의 각도, bounce 튕기는 횟수, burst 꿰뚫은 자리의 폭발 비율, pull 끌어모은 뒤 폭발, stun 굳히는 시간 */
  const EVOS = [
    { id: 'rifle_twin', weapon: 'rifle', tag: ko('쌍열'), name: ko('쌍열 소총'), desc: ko('한 번에 두 발을 나란히 쏩니다'), need: [['rate', 2]], set: { pellets: 2, fan: 0.012, dmg: 11 } },
    { id: 'rifle_bounce', weapon: 'rifle', tag: ko('도탄'), name: ko('도탄 소총'), desc: ko('탄이 다른 적에게 두 번 튑니다'), need: [['crit', 2]], set: { bounce: 2 } },
    { id: 'shotgun_flame', weapon: 'shotgun', tag: ko('화염'), name: ko('화염 산탄총'), desc: ko('불길이 적을 뚫고 지나가며 크게 불태웁니다'), need: [['burn', 1]], set: { pierce: 2, burn: 24 } },
    { id: 'shotgun_slug', weapon: 'shotgun', tag: ko('철갑'), name: ko('철갑탄 산탄총'), desc: ko('탄을 하나로 모아 멀리 꿰뚫습니다'), need: [['mag', 2]], set: { pellets: 1, spread: 0, dmg: 150, range: 80, pierce: 3, flat: true } },
    { id: 'rail_fork', weapon: 'rail', tag: ko('삼지창'), name: ko('삼지창 레일건'), desc: ko('광선 세 줄기를 부채꼴로 쏩니다'), need: [['dmg', 3]], set: { pellets: 3, fan: 0.12, dmg: 175 } },
    { id: 'rail_burst', weapon: 'rail', tag: ko('폭열'), name: ko('폭열 레일건'), desc: ko('꿰뚫은 적마다 폭발을 일으킵니다'), need: [['blast', 1]], set: { burst: 0.4 } },
    { id: 'rocket_split', weapon: 'rocket', tag: ko('분열'), name: ko('분열 발사기'), desc: ko('작은 로켓 세 발을 부채꼴로 쏩니다'), need: [['nade', 1]], set: { pellets: 3, fan: 0.1, dmg: 88, radius: 4.5 } },
    { id: 'rocket_pull', weapon: 'rocket', tag: ko('흡착'), name: ko('흡착 발사기'), desc: ko('주변 적을 끌어모은 뒤 터집니다'), need: [['frost', 1]], set: { pull: 1, dmg: 205 } },
    { id: 'arc_storm', weapon: 'arc', tag: ko('폭풍'), name: ko('폭풍 전격포'), desc: ko('전류가 더 많이 옮겨 붙고 적을 잠깐 굳힙니다'), need: [['drone', 1]], set: { chain: 6, stun: 0.5 } },
    { id: 'arc_lance', weapon: 'arc', tag: ko('전격창'), name: ko('전격창'), desc: ko('한 줄기가 멀리 꿰뚫고, 꿰뚫린 적마다 전류가 튑니다'), need: [['rate', 1], ['crit', 1]], set: { chain: 1, pierce: 12, range: 80, dmg: 46, spread: 0 } },
    { id: 'anchor_horizon', weapon: 'anchor', tag: ko('지평선'), name: ko('지평선 중력닻'), desc: ko('더 넓게, 더 오래 붙잡으며 계속 깎습니다'), need: [['nade', 1], ['mag', 1]], set: { hold: 4.4, wide: 2, grind: 40 } },
    { id: 'anchor_twin', weapon: 'anchor', tag: ko('쌍둥이'), name: ko('쌍둥이 중력닻'), desc: ko('중력장 두 개를 양옆으로 던집니다'), need: [['speed', 1]], set: { pellets: 2, fan: 0.34 } },
  ].map((e) => Object.assign(e, { tier: 'evo', max: 1 }));

  const ALL = PERKS.concat(EVOS), card = (id) => ALL.find((k) => k.id === id);
  const lv = (p, id) => p.perks[id] || 0;
  const met = (p, k) => !k.need || k.need[k.any ? 'some' : 'every'](([id, n]) => lv(p, id) >= n);
  // open(weaponId): 그 무기를 쓸 수 있는가
  const evoReady = (p, k, open) => !p.evo[k.weapon] && open(k.weapon) && met(p, k);
  const perkReady = (p, k) => lv(p, k.id) < k.max && met(p, k);

  // 카드 세 장. skip 은 다시 뽑을 때 빼는 카드
  function deal(p, open, rnd, skip) {
    const out = [], ok = (k) => !(skip && skip.includes(k)), evos = EVOS.filter((k) => ok(k) && evoReady(p, k, open));
    if (evos.length) out.push(evos[Math.floor(rnd() * evos.length)]);
    const pool = PERKS.filter((k) => ok(k) && perkReady(p, k)), w = (k) => TIERS[k.tier].weight * (lv(p, k.id) ? 1.3 : 1); // 이미 고른 쪽으로 조금 더 자란다
    while (out.length < 3 && pool.length) {
      let r = rnd() * pool.reduce((a, k) => a + w(k), 0), i = 0;
      while (i < pool.length - 1 && (r -= w(pool[i])) > 0) i++;
      out.push(pool.splice(i, 1)[0]);
    }
    return out;
  }
  // 이 카드가 재료로 쓰이는 진화와 결합: { id, name, tier, have, want, opens(이번에 고르면 열린다), locked(아직 없는 무기의 레벨), missing(모자란 다른 재료) }
  // levelOf(weaponId): 그 무기가 열리는 레벨
  function hints(p, id, open, levelOf) {
    const out = [];
    for (const k of ALL) {
      const mine = (k.need || []).find((n) => n[0] === id);
      if (!mine || met(p, k) || lv(p, id) >= mine[1] || (k.tier === 'evo' && p.evo[k.weapon])) continue;
      const after = { perks: Object.assign({}, p.perks, { [id]: lv(p, id) + 1 }) }, ready = met(after, k);
      out.push({ id: k.id, name: k.name, tier: k.tier, have: lv(p, id), want: mine[1], opens: ready && (k.tier !== 'evo' || open(k.weapon)), locked: k.tier === 'evo' && !open(k.weapon) ? levelOf(k.weapon) : 0, missing: k.any ? [] : k.need.filter(([o, n]) => o !== id && lv(p, o) < n).map(([o]) => card(o).name) });
    }
    return out.sort((a, b) => b.opens - a.opens || a.locked - b.locked || a.missing.length - b.missing.length || (a.want - a.have) - (b.want - b.have));
  }

  const api = { TIERS, PERKS, EVOS, card, deal, hints, met };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NF_FPS_CARDS = api;
})(typeof window !== 'undefined' ? window : globalThis);
