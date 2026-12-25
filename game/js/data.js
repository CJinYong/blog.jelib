/* 성운 전선 — 종족·유닛·타워·지휘관 데이터 */
(function (root) {
  'use strict';
  const FACTIONS = {
    iron: {
      name: '철갑 연합', color: '#4ea1ff', tagline: '단단한 방어선과 긴 사거리의 화력',
      passive: '요새화: 건물 체력 +8%, 타워가 서서히 자가 수리',
      units: [
        { id: 'rifle', name: '소총병', cost: 75, cd: 3, hp: 250, dmg: 23, range: 150, atk: 0.9, spd: 62, armor: 'light', r: 10, desc: '기본 원거리', rank: [6, 15], ace: { range: 45, text: '사거리 +45' } },
        { id: 'bulwark', name: '방패병', cost: 130, cd: 6, hp: 880, dmg: 24, range: 30, atk: 1.1, spd: 52, armor: 'heavy', r: 14, desc: '앞에서 맞아주는 탱커', rank: [4, 12], ace: { ward: 0.12, wardR: 130, text: '곁의 병사가 받는 피해 −12%' } },
        { id: 'cannon', name: '공성포', cost: 240, cd: 12, hp: 320, dmg: 58, range: 300, atk: 2.4, spd: 36, armor: 'heavy', r: 15, cap: 4, vsBuilding: 2.2, splash: 45, desc: '타워보다 긴 사거리', rank: [4, 10], ace: { splash: 30, text: '포탄이 더 넓게 터짐' } },
      ],
      finisher: { id: 'juggernaut', name: '초중전차', from: 300, cost: 520, cd: 50, hp: 2300, dmg: 92, range: 210, atk: 1.7, spd: 40, armor: 'heavy', r: 24, splash: 60, vsBuilding: 1.5, ward: 0.15, wardR: 190, desc: '결전 병기. 곁의 병사가 받는 피해 −15%' },
      towers: [
        { id: 'gun', name: '기관포탑', cost: 160, hp: 700, dmg: 22, range: 210, atk: 0.45, desc: '빠른 단일 사격' },
        { id: 'mortar', name: '박격포탑', cost: 230, hp: 650, dmg: 55, range: 250, atk: 1.9, splash: 75, desc: '범위 포격' },
        { id: 'emp', name: '전자기탑', cost: 190, hp: 650, dmg: 18, range: 200, atk: 0.9, slow: 0.45, desc: '적 감속' },
      ],
      hero: {
        name: '세라 대령', hp: 815, dmg: 48, range: 170, atk: 0.85, spd: 112, hpUp: 105, dmgUp: 7,
        skills: [
          { key: 'Q', name: '관통탄', type: 'line', cd: 7, dmg: 122, up: 21, range: 420, width: 32 },
          { key: 'W', name: '전투 각성', type: 'haste', cd: 14, dur: 5 },
          { key: 'E', name: '전술 구르기', type: 'dash', cd: 9, range: 160, dmg: 0, up: 0 },
          { key: 'R', name: '궤도 폭격', type: 'area', cd: 55, dmg: 320, up: 45, range: 460, radius: 140, delay: 0.9, minLv: 4 },
        ],
      },
    },
    spore: {
      name: '포자 군락', color: '#8be04e', tagline: '값싼 물량과 끈질긴 재생으로 밀어붙이기',
      passive: '번식: 유닛 체력이 서서히 재생, 저렴한 생산',
      units: [
        { id: 'fang', name: '송곳니 무리', cost: 65, cd: 3, count: 2, hp: 228, dmg: 23, range: 24, atk: 0.75, spd: 92, armor: 'light', r: 9, desc: '2마리, 빠른 돌격', rank: [8, 20], ace: { count: 1, text: '한 번에 한 마리 더 나옴' } },
        { id: 'spitter', name: '산성벌레', cost: 100, cd: 5, hp: 320, dmg: 38, range: 180, atk: 1.1, spd: 58, armor: 'light', r: 11, vsHeavy: 1.8, desc: '중장갑 상대에 강함', rank: [8, 20], ace: { splash: 32, text: '산이 튀어 둘레까지 다침' } },
        { id: 'ram', name: '파성갑충', cost: 210, cd: 11, hp: 1380, dmg: 56, range: 30, atk: 1.4, spd: 46, armor: 'heavy', r: 18, vsBuilding: 2.6, desc: '건물 파괴 전문', rank: [5, 12], ace: { back: 0.15, text: '받은 피해의 15%를 되돌려 줌' } },
      ],
      finisher: { id: 'broodmother', name: '둥지 어미', from: 300, cost: 460, cd: 50, hp: 2620, dmg: 63, range: 150, atk: 1.3, spd: 44, armor: 'heavy', r: 24, vsBuilding: 1.5, brood: 8, desc: '결전 병기. 8초마다 송곳니 둘을 낳음' },
      towers: [
        { id: 'thorn', name: '가시 촉수', cost: 140, hp: 750, dmg: 34, range: 180, atk: 0.8, desc: '값싼 근거리 방어' },
        { id: 'pod', name: '포자 분출구', cost: 210, hp: 600, dmg: 34, range: 230, atk: 1.3, splash: 70, desc: '범위 공격' },
        { id: 'web', name: '점액 둥지', cost: 160, hp: 800, dmg: 12, range: 195, atk: 0.8, slow: 0.55, desc: '강한 감속' },
      ],
      hero: {
        name: '군락모 베스카', hp: 1065, dmg: 65, range: 70, atk: 0.9, spd: 116, hpUp: 130, dmgUp: 7,
        skills: [
          { key: 'Q', name: '산성 폭발', type: 'area', cd: 7, dmg: 120, up: 20, range: 300, radius: 90, delay: 0.35 },
          { key: 'W', name: '탈피', type: 'heal', cd: 15, frac: 0.28 },
          { key: 'E', name: '포식 도약', type: 'dash', cd: 10, range: 230, dmg: 90, up: 14, radius: 80 },
          { key: 'R', name: '군체 폭주', type: 'summon', cd: 65, count: 8, minLv: 4 },
        ],
      },
    },
    crystal: {
      name: '수정 성좌', color: '#c58bff', tagline: '비싸지만 강력한 정예와 재생 보호막',
      passive: '공명 보호막: 전투에서 벗어나면 보호막 재충전',
      units: [
        { id: 'lancer', name: '파편창병', cost: 100, cd: 4, hp: 335, sh: 140, dmg: 36, range: 34, atk: 1.0, spd: 68, armor: 'heavy', r: 12, desc: '강한 근접 전사', rank: [4, 11], ace: { drain: 0.3, text: '준 피해의 30%만큼 회복' } },
        { id: 'orb', name: '광선구', cost: 160, cd: 7, hp: 220, sh: 120, dmg: 30, range: 180, atk: 1.2, spd: 56, armor: 'light', r: 12, splash: 68, desc: '물량 상대에 강함', rank: [4, 9], ace: { slow: 0.3, text: '맞은 적이 30% 느려짐' } },
        { id: 'resonator', name: '공명 거상', cost: 280, cd: 13, hp: 380, sh: 260, dmg: 85, range: 270, atk: 2.5, spd: 38, armor: 'heavy', r: 17, cap: 3, vsBuilding: 2.1, desc: '장거리 공성', rank: [3, 7], ace: { chain: 2, text: '광선이 곁의 적에게 두 번 더 튐' } },
      ],
      finisher: { id: 'avatar', name: '성광 화신', from: 300, cost: 560, cd: 50, hp: 1250, sh: 1110, dmg: 80, range: 190, atk: 1.5, spd: 42, armor: 'heavy', r: 22, vsBuilding: 1.5, chain: 3, desc: '결전 병기. 광선이 곁의 셋에게 더 튐' },
      towers: [
        { id: 'prism', name: '분광탑', cost: 180, hp: 500, sh: 300, dmg: 40, range: 220, atk: 0.85, desc: '강한 단일 광선' },
        { id: 'nova', name: '파동탑', cost: 250, hp: 450, sh: 300, dmg: 40, range: 200, atk: 1.4, splash: 90, desc: '넓은 범위' },
        { id: 'stasis', name: '정지장탑', cost: 200, hp: 500, sh: 300, dmg: 15, range: 210, atk: 1.0, slow: 0.5, desc: '적 감속' },
      ],
      hero: {
        name: '섭정 네리스', hp: 700, sh: 180, dmg: 55, range: 150, atk: 0.95, spd: 112, hpUp: 100, dmgUp: 8,
        skills: [
          { key: 'Q', name: '수정 창', type: 'line', cd: 6, dmg: 115, up: 22, range: 380, width: 30 },
          { key: 'W', name: '수호 파동', type: 'shield', cd: 14, amount: 180, radius: 170 },
          { key: 'E', name: '위상 점멸', type: 'dash', cd: 11, range: 220, dmg: 0, up: 0, blink: true },
          { key: 'R', name: '시간 감옥', type: 'area', cd: 60, dmg: 180, up: 25, range: 400, radius: 150, delay: 0.5, stun: 2.2, minLv: 4 },
        ],
      },
    },
  };
  /* 지휘관: 종족마다 셋. 첫 번째는 위의 hero, 나머지는 그 종족으로 need 번 이기면 합류한다 */
  const HEROES = {
    sera: Object.assign(FACTIONS.iron.hero, { id: 'sera', faction: 'iron', short: '세라', trait: '저격: 가장 먼 거리에서 공격합니다', role: '원거리 화력', tip: '긴 사거리로 줄을 꿰뚫고 궤도 폭격으로 전선을 엽니다' }),
    rowan: {
      id: 'rowan', faction: 'iron', name: '공병장 로언', short: '로언', role: '전선 장악', tip: '적을 끌어와 묶고, 이동 포탑과 변신으로 자리를 지킵니다', hp: 1400, dmg: 76, range: 55, atk: 1.0, spd: 112, hpUp: 130, dmgUp: 7, splash: 48, tough: 0.4, vsBuilding: 1.9, trait: '중장갑: 받는 피해 −40%, 건물에 1.9배 피해, 넓게 휘두르기',
      skills: [
        { key: 'Q', name: '견인 사슬', type: 'hook', cd: 10, dmg: 90, up: 17, range: 330, width: 24, stun: 0.7 },
        { key: 'W', name: '이동 포탑', type: 'sentry', cd: 16, range: 220, radius: 40, life: 14 },
        { key: 'E', name: '방벽 전개', type: 'shield', cd: 15, amount: 130, radius: 160 },
        { key: 'R', name: '거인 장갑', type: 'mode', cd: 60, dur: 11, hp: 0.4, power: 0.5, splash: 70, minLv: 4 },
      ],
    },
    veska: Object.assign(FACTIONS.spore.hero, { id: 'veska', faction: 'spore', short: '베스카', trait: '모체의 피: 스스로 상처를 낫게 합니다', role: '돌진과 무리', tip: '적진에 뛰어들어 싸우고 무리를 불러냅니다' }),
    sirak: {
      id: 'sirak', faction: 'spore', name: '독술사 시라크', short: '시라크', role: '독과 은신', tip: '독으로 서서히 무너뜨리고, 흐려져 달아나거나 뒤를 칩니다', hp: 830, dmg: 49, range: 170, atk: 0.9, spd: 114, hpUp: 94, dmgUp: 6, trait: '맹독: 독으로 쓰러뜨려도 막타로 칩니다',
      skills: [
        { key: 'Q', name: '독침', type: 'line', cd: 6, dmg: 50, up: 9, range: 400, width: 26, dot: 9, dotUp: 2, dotT: 4 },
        { key: 'W', name: '흐려지기', type: 'stealth', cd: 16, dur: 4, ambush: 0.8 },
        { key: 'E', name: '점액 늪', type: 'zone', cd: 15, dmg: 12, up: 2.4, range: 290, radius: 80, dur: 5, slow: 0.4 },
        { key: 'R', name: '역병 구름', type: 'zone', cd: 60, dmg: 30, up: 4, range: 370, radius: 135, dur: 6, slow: 0.25, minLv: 4 },
      ],
    },
    neris: Object.assign(FACTIONS.crystal.hero, { id: 'neris', faction: 'crystal', short: '네리스', trait: '공명: 보호막이 다시 차오릅니다', role: '보호와 제압', tip: '병사에게 보호막을 씌우고 시간 감옥으로 적을 묶습니다' }),
    irion: {
      id: 'irion', faction: 'crystal', name: '검무관 이리온', short: '이리온', role: '근접 암살', tip: '베고 지나가며 처치할 때마다 다시 뛰어듭니다', hp: 1210, sh: 175, dmg: 80, range: 50, atk: 0.8, spd: 122, hpUp: 108, dmgUp: 8, splash: 38, drain: 0.3, trait: '흡혈: 입힌 피해의 30%만큼 체력을 되찾습니다',
      skills: [
        { key: 'Q', name: '섬광 베기', type: 'dash', cd: 8, range: 210, dmg: 94, up: 16, radius: 70, reset: true },
        { key: 'W', name: '거울 자세', type: 'guard', cd: 14, dur: 2.6, cut: 0.5, back: 0.5 },
        { key: 'E', name: '쐐기 파편', type: 'line', cd: 9, dmg: 70, up: 14, range: 270, width: 34, slow: 0.45, slowT: 2 },
        { key: 'R', name: '천 개의 파편', type: 'storm', cd: 55, dmg: 85, up: 13, radius: 130, dur: 4.5, minLv: 4 },
      ],
    },
    harin: {
      id: 'harin', faction: 'iron', name: '군기관 하린', short: '하린', role: '병사 지휘', tip: '조명탄으로 표적을 비추고 나팔로 병사를 몰아, 부대의 힘으로 이깁니다', hp: 960, dmg: 49, range: 150, atk: 0.9, spd: 110, hpUp: 108, dmgUp: 7, splash: 36, lead: 0.25, trait: '사기: 곁의 아군 병사가 25% 빨리 공격합니다',
      skills: [
        { key: 'Q', name: '조명탄', type: 'mark', cd: 7, dmg: 112, up: 20, range: 340, radius: 68, dur: 4.5 },
        { key: 'W', name: '진군 나팔', type: 'rally', cd: 16, dur: 5, radius: 220 },
        { key: 'E', name: '연막탄', type: 'smoke', cd: 18, range: 260, radius: 100, dur: 4.5, slow: 0.3 },
        { key: 'R', name: '증원 강하', type: 'drop', cd: 60, dmg: 215, up: 33, range: 380, radius: 110, delay: 0.95, stun: 0.7, count: 5, minLv: 4 },
      ],
    },
    morna: {
      id: 'morna', faction: 'spore', name: '숲지기 모르나', short: '모르나', role: '치유와 방벽', tip: '뿌리로 묶고 벽으로 막으며, 다친 무리를 다시 일으킵니다', hp: 1090, dmg: 52, range: 62, atk: 1.0, spd: 110, hpUp: 130, dmgUp: 6, splash: 36, tough: 0.12, sap: 0.016, trait: '수액: 곁의 아군 병사가 초마다 체력의 1.6%만큼 낫습니다',
      skills: [
        { key: 'Q', name: '뿌리 채찍', type: 'line', cd: 8, dmg: 80, up: 13, range: 250, width: 34, stun: 0.6 },
        { key: 'W', name: '치유의 꽃', type: 'bloom', cd: 16, range: 240, radius: 115, dur: 5, heal: 0.055 },
        { key: 'E', name: '가시벽', type: 'wall', cd: 17, range: 230, radius: 70, count: 3, life: 8, back: 0.3 },
        { key: 'R', name: '뿌리 감옥', type: 'grove', cd: 60, dmg: 170, up: 26, range: 340, radius: 140, delay: 0.7, stun: 1.5, dur: 5, heal: 0.05, slow: 0.35, minLv: 4 },
      ],
    },
    orbel: {
      id: 'orbel', faction: 'crystal', name: '천문관 오르벨', short: '오르벨', role: '원거리 포격', tip: '적을 한데 모아 별을 떨어뜨리고, 허상을 남기며 물러섭니다', hp: 640, sh: 150, dmg: 47, range: 180, atk: 1.1, spd: 109, hpUp: 90, dmgUp: 7, tune: 0.6, trait: '별의 인도: 포격으로 적을 맞힐 때마다 모든 스킬이 0.6초 빨리 돌아옵니다',
      skills: [
        { key: 'Q', name: '별 포탄', type: 'area', cd: 6, dmg: 108, up: 19, range: 430, radius: 64, delay: 0.5 },
        { key: 'W', name: '중력 붕괴', type: 'pull', cd: 15, dmg: 26, up: 4, range: 360, radius: 125, dur: 2, pull: 85 },
        { key: 'E', name: '허상', type: 'decoy', cd: 17, range: 150, dmg: 80, up: 14, radius: 90, life: 5 },
        { key: 'R', name: '유성우', type: 'rain', cd: 58, dmg: 115, up: 17, range: 480, radius: 76, n: 6, step: 0.16, delay: 0.55, minLv: 4 },
      ],
    },
  };
  for (const k in FACTIONS) { FACTIONS[k].heroes = Object.values(HEROES).filter((h) => h.faction === k); FACTIONS[k].heroes.forEach((h, i) => { h.need = [0, 1, 5][i]; }); }

  /* 무한 방어: 네 가지 물결이 돌아가며 오고, 다섯 번째마다 결전 병기가 이끈다. mix: 병력 셋의 비중, grades: 몇 번째 물결까지 버텼나 */
  const HORDE = {
    every: 25, first: 14, cards: 3, boss: 5, power: { easy: 0.72, normal: 1, hard: 1.3, nightmare: 1.65 },
    kinds: [{ name: '선봉대', mix: [1, 0, 0] }, { name: '화력 부대', mix: [0.35, 0.65, 0] }, { name: '공성 부대', mix: [0.45, 0.1, 0.45] }, { name: '혼성 부대', mix: [0.45, 0.35, 0.2] }],
    grades: [['SSS', 30], ['SS', 25], ['S', 20], ['A', 16], ['B', 12], ['C', 8], ['D', 4], ['F', 0]],
  };
  /* 병과 승급: 같은 병과를 rank 에 적힌 수만큼 사면 그 병과 모두가 한 단계 오른다. 몫은 단계마다 곱해지고, 에이스는 병과마다 다른 특기(ace)를 얻는다 */
  // 상대 병과에 가장 잘 맞서는 내 병과. 같은 광석어치를 붙여 잰 값이고(tools/duel.js match) test/cap.test.js 가 지금 수치와 맞는지 확인한다
  // 혼성 편제: 세 병과가 모두 전선에 서 있는 동안 병사의 공격이 이만큼 는다
  const MIX = { dmg: 0.12 };
  const MATCH = {
    rifle: { iron: 'rifle', spore: 'fang', crystal: 'orb' }, bulwark: { iron: 'rifle', spore: 'ram', crystal: 'lancer' }, cannon: { iron: 'bulwark', spore: 'ram', crystal: 'resonator' },
    fang: { iron: 'cannon', spore: 'fang', crystal: 'orb' }, spitter: { iron: 'rifle', spore: 'fang', crystal: 'orb' }, ram: { iron: 'rifle', spore: 'fang', crystal: 'lancer' },
    lancer: { iron: 'rifle', spore: 'fang', crystal: 'orb' }, orb: { iron: 'cannon', spore: 'ram', crystal: 'orb' }, resonator: { iron: 'bulwark', spore: 'ram', crystal: 'lancer' },
  };
  const RANKS = [{ name: '고참', hp: 0.15, dmg: 0.12 }, { name: '에이스', hp: 0.15, dmg: 0.13 }];
  const DIFFICULTY = {
    // hit: 적이 우리에게 주는 피해, rest: 적이 병력을 사지 않고 기다리는 처음 몇 초, most: 적이 한꺼번에 거느리는 산 병력의 수, lift: 몰렸을 때 늘어나는 수입
    easy: { name: '신병', desc: '처음이라면 여기서. 적이 덜 아프게 때리고, 적은 병력으로 천천히 옵니다', income: 0.5, think: 1.8, skill: 0.3, score: 0.6, hit: 0.6, rest: 60, most: 6, lift: 0.9 },
    normal: { name: '정예', desc: '나와 비슷하게 싸우는 상대입니다', income: 0.95, think: 0.9, skill: 0.65, score: 1.0 },
    hard: { name: '영웅', desc: '적의 수입이 20% 많고, 빈틈을 잘 노립니다', income: 1.2, think: 0.5, skill: 0.9, score: 1.4 },
    nightmare: { name: 'SSS 악몽', desc: '적의 수입이 45% 많고, 거의 망설이지 않습니다. 점수는 1.9배입니다', income: 1.45, think: 0.3, skill: 1.0, score: 1.9 },
  };
  /* 전술 카드: 전투 중 정해진 때에 세 장 중 하나를 고른다. icon 은 24×24 선 그림 */
  const TIERS = { 1: { name: '기본', color: '#8fb8d8' }, 2: { name: '정예', color: '#ffd24a' }, 3: { name: '전설', color: '#ff8af0' } };
  /* 계열: 같은 계열을 두 장, 세 장 모으면 효과가 더 붙는다. mods 는 그 차례에 더해지는 몫, desc 는 그때까지의 합 */
  const KINDS = {
    fire: { name: '화력', color: '#ff8a5c', icon: 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-5 1-9z', steps: [{ n: 2, desc: '병사 공격력 +6%', mods: { unitDmg: 0.06 } }, { n: 3, desc: '병사 공격력 +14%', mods: { unitDmg: 0.075 } }] },
    wall: { name: '방벽', color: '#6fc3ff', icon: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z', steps: [{ n: 2, desc: '병사와 지휘관이 받는 피해 −5%', mods: { guard: 0.05 } }, { n: 3, desc: '병사와 지휘관이 받는 피해 −11%', mods: { guard: 0.06 } }] },
    host: { name: '군세', color: '#8fe06a', icon: 'M5 21V9l3-3 3 3v12M13 21V9l3-3 3 3v12M3 21h18', steps: [{ n: 2, desc: '병력 비용 −8%', mods: { cheap: 0.08 } }, { n: 3, desc: '병력 비용 −16%', mods: { cheap: 0.08 } }] },
    lead: { name: '지휘', color: '#c79bff', icon: 'M4 18h16M5 15l-1-8 5 4 3-6 3 6 5-4-1 8z', steps: [{ n: 2, desc: '지휘관 체력과 공격력 +7%', mods: { heroHp: 0.07, heroDmg: 0.07 } }, { n: 3, desc: '지휘관 체력과 공격력 +15%', mods: { heroHp: 0.0748, heroDmg: 0.0748 } }] },
    gold: { name: '재정', color: '#ffd24a', icon: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 7l4 5-4 5-4-5z', steps: [{ n: 2, desc: '수입 +3/초', mods: { income: 3 } }, { n: 3, desc: '수입 +7/초', mods: { income: 4 } }] },
  };
  const CARDS = [
    { id: 'drill', kind: 'host', tier: 1, name: '선봉 훈련', desc: '병력 물결마다 근접 병사가 1명 더 나온다', icon: 'M5 20V9l4-4 4 4v11M9 5V2M16 20v-8l3-3 3 3v8', mods: { wave: 1 } },
    { id: 'plating', kind: 'wall', tier: 1, name: '강화 장갑', desc: '병사 체력 +11%', icon: 'M12 2l8 3v7c0 5-4 8-8 10-4-2-8-5-8-10V5zM12 7v9M8 11h8', mods: { hp: 0.11 } },
    { id: 'scope', kind: 'fire', tier: 1, name: '조준 교범', desc: '원거리 병사 사거리 +10%, 피해 +4%', icon: 'M12 5a7 7 0 100 14 7 7 0 000-14M12 1v7M12 16v7M1 12h7M16 12h7', mods: { range: 0.1, shot: 0.04 } },
    { id: 'vein', kind: 'gold', tier: 1, name: '새 광맥', desc: '즉시 광석 +500, 수입 +4.5/초', icon: 'M12 2l7 7-7 13L5 9zM5 9h14M12 2v20', mods: { gold: 500, income: 4.5 } },
    { id: 'hunter', kind: 'gold', tier: 1, name: '현상금', desc: '지휘관 막타 광석 두 배, 즉시 광석 +230', icon: 'M12 7l4 5-4 5-4-5zM3 8V3h5M21 8V3h-5M3 16v5h5M21 16v5h-5', mods: { lastHit: 1, gold: 230 } },
    { id: 'march', kind: 'host', tier: 1, name: '강행군', desc: '아군 이동 속도 +12%, 병력 생산 대기 −30%', icon: 'M3 6l6 6-6 6M10 6l6 6-6 6M17 6l5 6-5 6', mods: { spd: 0.12, prod: 0.3 } },
    { id: 'kit', kind: 'wall', tier: 1, name: '야전 축성', desc: '방어탑 비용 −30%, 체력 +30%, 즉시 광석 +150', icon: 'M4 21h16M6 21V10h12v11M4 10V5h3v2h3V5h4v2h3V5h3v5zM10 21v-5h4v5', mods: { towerCost: 0.3, towerHp: 0.3, gold: 150 } },
    { id: 'focus', kind: 'lead', tier: 1, name: '전투 집중', desc: '지휘관 스킬 대기 시간 −12%', icon: 'M12 3a9 9 0 109 9M12 7v5l3 3M17 2l4 4-4 4M21 6h-6', mods: { cdr: 0.12 } },
    { id: 'leech', kind: 'lead', tier: 1, name: '흡수 무기', desc: '지휘관이 준 피해의 8%만큼 체력 회복', icon: 'M12 2c4 6 7 9 7 13a7 7 0 01-14 0c0-4 3-7 7-13M9 15h6M12 12v6', mods: { leech: 0.08 } },
    { id: 'interest', kind: 'gold', tier: 2, name: '비축 이자', desc: '수입 +6/초, 가진 광석 100마다 +1/초 더 (최대 +6)', icon: 'M4 20h16M6 20v-6h3v6M11 20V9h3v11M16 20V4h3v16', mods: { income: 6, interest: 6 } },
    { id: 'siege', kind: 'fire', tier: 2, name: '공성 교리', desc: '병사와 지휘관이 건물에 주는 피해 +40%', icon: 'M3 21L14 10M12 4l8 8-3 3-8-8zM17 3l4 4', mods: { siege: 0.4 } },
    { id: 'martyr', kind: 'fire', tier: 2, name: '최후의 폭발', desc: '병사가 쓰러지면 터져 주변 적에게 피해 41', icon: 'M12 2l2 6 6-3-3 6 6 2-6 2 3 6-6-3-2 5-2-5-6 3 3-6-6-2 6-2-3-6 6 3z', mods: { burst: 41 } },
    { id: 'crit', kind: 'lead', tier: 2, name: '급소 공격', desc: '지휘관의 다섯 번째 공격마다 피해 2배', icon: 'M4 20L18 6M18 6V2M18 6h4M4 20l1-5M4 20l5-1M7 4l2 2M4 9h3M15 17l2 2', mods: { crit: 1 } },
    { id: 'comeback', kind: 'fire', tier: 2, name: '배수진', desc: '탑을 적보다 많이 잃은 동안 모든 피해 +20%', icon: 'M4 14a8 8 0 1016-2M20 12l3 3M20 12l-3 3M12 8v5l-3 2', mods: { comeback: 0.2 } },
    { id: 'warden', kind: 'lead', tier: 2, name: '수호자 사냥꾼', desc: '고대 수호자에게 주는 피해 +50%, 수호자의 힘 1.3배 오래', icon: 'M5 3v6l3 3v5l4 4 4-4v-5l3-3V3l-4 3H9zM9 11h1M14 11h1', mods: { boss: 0.5, bossBuff: 0.3 } },
    { id: 'phoenix', kind: 'lead', tier: 2, name: '불굴의 지휘관', desc: '부활 시간 −45%, 부활하면 보호막 300', icon: 'M12 22V9M12 9C12 5 8 3 3 3c0 7 4 10 9 10M12 9c0-4 4-6 9-6 0 7-4 10-9 10M8 22h8', mods: { revive: 0.45, reviveSh: 300 } },
    { id: 'longgun', kind: 'wall', tier: 2, name: '장거리 포좌', desc: '지은 방어탑 사거리 +16%, 피해 +17%', icon: 'M3 20h10M5 20l2-7h4l2 7M9 13V9M6 9h15M21 7v4M6 7v4', mods: { towerRange: 0.16, towerDmg: 0.17 } },
    { id: 'school', kind: 'host', tier: 2, name: '정예 교육', desc: '승급에 필요한 수 −40%(이미 산 병사도 센다), 병사 체력 +8%', icon: 'M4 11l8-6 8 6M4 17l8-6 8 6M4 22l8-5 8 5', mods: { school: 0.4, hp: 0.08 } },
    { id: 'conscript', kind: 'host', tier: 2, faction: 'iron', name: '동원령', desc: '소총병을 뽑으면 한 명이 더 오고, 병사 체력 +5%', icon: 'M8 4a3 3 0 100 6 3 3 0 000-6M2 21v-4a5 5 0 0112 0v4M18 8v8M14 12h8', mods: { extra: 'rifle', hp: 0.05 } },
    { id: 'twin', kind: 'fire', tier: 2, faction: 'iron', name: '이중 장약', desc: '공성포 피해 +18%, 폭발 범위 +25%', icon: 'M3 9h12v2H3zM3 14h12v2H3zM17 6l5 6-5 6', mods: { type: 'cannon', typeDmg: 0.18, typeSplash: 0.25 } },
    { id: 'brood', kind: 'host', tier: 2, faction: 'spore', name: '과잉 번식', desc: '송곳니 무리가 세 마리씩 나오고, 병사 체력 +6%', icon: 'M7 6a3 4 0 100 8 3 4 0 000-8M17 6a3 4 0 100 8 3 4 0 000-8M12 13a3 4 0 100 8 3 4 0 000-8', mods: { extra: 'fang', hp: 0.06 } },
    { id: 'acid', kind: 'fire', tier: 2, faction: 'spore', name: '산성 피', desc: '쓰러진 병사가 터져 피해 38을 주고 느리게 만든다', icon: 'M9 3c3 4 5 7 5 10a5 5 0 01-10 0c0-3 2-6 5-10M17 11c2 3 3 4 3 6a3 3 0 01-6 0c0-2 1-3 3-6', mods: { burst: 38, burstSlow: 0.4 } },
    { id: 'overcharge', kind: 'fire', tier: 2, faction: 'crystal', name: '과충전', desc: '보호막이 남아 있는 아군의 피해 +12%', icon: 'M13 2L5 13h6l-1 9 9-12h-6z', mods: { overcharge: 0.12 } },
    { id: 'echo', kind: 'fire', tier: 2, faction: 'crystal', name: '공명 파열', desc: '병사와 지휘관의 보호막이 깨지면 주변 적에게 피해 49', icon: 'M12 9l3 3-3 5-3-5zM5 5a10 10 0 000 14M19 5a10 10 0 010 14M8 8a6 6 0 000 8M16 8a6 6 0 010 8', mods: { echo: 49 } },
    { id: 'titan', kind: 'host', tier: 3, name: '거상 소환', desc: '고대의 거상 2기가 바로 본진에서 출격한다. 즉시 광석 +500', icon: 'M8 2h8v5H8zM4 8h16v7h-4v7h-3v-5h-2v5H8v-7H4z', mods: { titan: 2, gold: 500 } },
    { id: 'legion', kind: 'host', tier: 3, name: '총동원', desc: '병력 물결마다 근접 1명·원거리 1명이 더 나온다', icon: 'M4 21V11M4 11l7-3-7-4zM13 21v-8M13 13l7-3-7-4z', mods: { wave: 1, waveR: 1 } },
    { id: 'golden', kind: 'gold', tier: 3, name: '황금 시대', desc: '수입 +10/초, 즉시 광석 +750', icon: 'M3 9l4 4 5-9 5 9 4-4-2 11H5zM5 22h14', mods: { income: 10, gold: 750 } },
    { id: 'master', kind: 'lead', tier: 3, name: '전술의 대가', desc: '스킬 대기 시간 −17%, 스킬 피해 +10%', icon: 'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z', mods: { cdr: 0.17, skill: 0.1 } },
    { id: 'fortress', kind: 'wall', tier: 3, name: '철옹성', desc: '방어탑이 2단계로 지어지고, 이미 지은 탑은 한 단계 오른다. 방어탑 체력 +50%, 피해 +15%', icon: 'M3 21h18M5 21V8l3-3 3 3v13M13 21V8l3-3 3 3v13M8 12v2M16 12v2', mods: { towerLv: 1, towerHp: 0.5, towerDmg: 0.15 } },
    { id: 'drone', kind: 'wall', tier: 3, faction: 'iron', name: '수리 편대', desc: '모든 건물이 전투 중에도 초당 1.6%씩 수리된다', icon: 'M14 7a4 4 0 015-4l-3 3 2 2 3-3a4 4 0 01-5 5L7 19l-3-3zM4 5l4 4', mods: { repair: 0.016 } },
    { id: 'swarm', kind: 'host', tier: 3, faction: 'spore', name: '끝없는 군체', desc: '병사 재생 2배, 병사 체력 +2%', icon: 'M12 12m-3 0a3 3 0 106 0 3 3 0 10-6 0M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3', mods: { regen: 1, hp: 0.02 } },
    { id: 'mirror', kind: 'wall', tier: 3, faction: 'crystal', name: '무한 반사', desc: '병사와 지휘관 보호막 +42%, 충전이 2초 빨리 시작된다', icon: 'M12 2l9 5v10l-9 5-9-5V7zM12 7l5 3v5l-5 3-5-3v-5z', mods: { shield: 0.42, shDelay: 2 } },
  ];
  /* 전장마다 다른 수호자. every: 기술 간격, hit: 기술에 맞았을 때, power: 쓰러뜨린 쪽이 60초 동안 얻는 힘 (거상 하나와 광석은 공통) */
  const GUARDIANS = {
    golem: { name: '고대 수호자', wake: '고대 수호자가', color: '#ffb347', hp: 2600, dmg: 54, range: 70, atk: 1.4, spd: 70, every: 7, radius: 80, warn: 1.1, blow: 2.2, hit: { stun: 0.7 }, power: '바위의 힘', gift: '공격력 +20%, 이동 속도 +12%', tip: '발밑이 붉어지면 비키세요. 지진에 맞으면 기절합니다' },
    magma: { name: '용암 거수', wake: '용암 거수가', color: '#ff7a2a', hp: 2500, dmg: 44, range: 175, atk: 1.5, spd: 62, every: 8, radius: 62, warn: 1.2, blow: 1.9, volley: 3, hit: { burn: 14 }, power: '용암의 힘', gift: '때린 적이 불타고, 건물에 주는 피해 +25%', tip: '불덩이 셋을 잇달아 던집니다. 한 방향으로 계속 움직이세요' },
    warden: { name: '서리 파수꾼', wake: '서리 파수꾼이', color: '#7fd8ff', hp: 2700, dmg: 48, range: 80, atk: 1.3, spd: 66, every: 9, radius: 165, warn: 1.4, blow: 1.7, around: true, hit: { slow: 0.5 }, power: '서리의 힘', gift: '받는 피해 −20%, 때린 적이 느려지고 눈보라를 타지 않음', tip: '제 둘레를 얼립니다. 고리가 차오르면 멀리 물러나세요' },
    keeper: { name: '관문지기', wake: '관문지기가', color: '#ff6ad5', hp: 2650, dmg: 50, range: 90, atk: 1.3, spd: 64, every: 8, radius: 66, warn: 1.2, blow: 2, row: 5, gap: 84, push: 105, hit: {}, power: '전류의 힘', gift: '공격 속도 +18%, 지휘관 스킬이 1.4배 빨리 돌아옴', tip: '한 줄로 번개를 뻗습니다. 바닥에 줄이 그어지면 옆으로 비키세요' },
  };
  /* 전장. 좌표는 규칙 좌표(가로 3200, 세로 640, 전선 가운데 y=380) */
  for (const k in GUARDIANS) GUARDIANS[k].id = k;
  const MAPS = {
    plain: {
      id: 'plain', guardian: 'golem', name: '소행성 평원', theme: 'plain', desc: '한 줄로 곧게 뻗은 전선. 정면 힘겨루기와 수풀 매복',
      half: 120, towers: [500, 1060], slotX: [380, 500, 790, 930, 1230], slotY: 162, pit: { x: 1600, y: 110 },
      bushes: [{ x: 1340, y: 235, r: 62 }, { x: 1860, y: 235, r: 62 }, { x: 1600, y: 535, r: 68 }], wells: [],
    },
    rift: {
      id: 'rift', guardian: 'magma', name: '용암 균열', theme: 'rift', desc: '용암 호수가 길을 둘로 가른다. 광맥 거점을 차지해 수입을 늘리고, 솟구치는 용암을 피하라',
      half: 170, towers: [500, 985], slotX: [380, 500, 790, 930, 1190], slotY: 212, pit: { x: 1600, y: 105 },
      bushes: [{ x: 1395, y: 236, r: 40 }, { x: 1805, y: 236, r: 40 }, { x: 1395, y: 524, r: 40 }, { x: 1805, y: 524, r: 40 }],
      lake: { x: 1600, y: 380, rx: 300, ry: 76 }, pathY: 126, wells: [{ x: 1600, y: 254 }, { x: 1600, y: 506 }],
    },
    // rocks: 지나갈 수 없는 빙벽, fire: 거점이 광맥 대신 화로, storm: 눈보라 때(초)
    frost: {
      id: 'frost', guardian: 'warden', name: '서리 협곡', theme: 'frost', desc: '빙벽 사이 좁은 길목을 두고 다툰다. 눈보라가 치면 탑의 사거리가 줄어드니, 화로를 쥐고 그때를 노려라',
      half: 150, towers: [500, 1030], slotX: [380, 500, 790, 930, 1210], slotY: 192, pit: { x: 1600, y: 100 },
      bushes: [{ x: 1392, y: 296, r: 42 }, { x: 1808, y: 296, r: 42 }, { x: 1600, y: 592, r: 40 }],
      rocks: [{ x: 1600, y: 268, rx: 170, ry: 58 }, { x: 1600, y: 492, rx: 170, ry: 58 }],
      wells: [{ x: 1400, y: 440 }, { x: 1800, y: 440 }], fire: true, storm: { first: 70, every: 80, dur: 16, warn: 6 },
    },
    // cannon: 궤도포. first 첫 발, every 간격, warn 미리 알림, aim 겨누는 시간(초), r 맞는 반지름, fort·core 탑과 본진이 잃는 몫, hit 병력이 받는 피해
    orbit: {
      id: 'orbit', guardian: 'keeper', name: '궤도 정거장', theme: 'orbit', desc: '주인 잃은 정거장에 궤도포가 남아 있다. 때가 되면 발전기 셋 가운데 더 많이 쥔 쪽을 위해 불을 뿜는다',
      half: 150, towers: [500, 1040], slotX: [380, 500, 790, 930, 1205], slotY: 192, pit: { x: 1600, y: 100 },
      bushes: [{ x: 1268, y: 262, r: 42 }, { x: 1932, y: 262, r: 42 }, { x: 1600, y: 566, r: 48 }],
      rocks: [{ x: 1452, y: 268, rx: 64, ry: 28 }, { x: 1748, y: 268, rx: 64, ry: 28 }, { x: 1452, y: 492, rx: 64, ry: 28 }, { x: 1748, y: 492, rx: 64, ry: 28 }],
      wells: [{ x: 1290, y: 452 }, { x: 1600, y: 380 }, { x: 1910, y: 452 }], cannon: { first: 95, every: 70, warn: 12, aim: 2.2, r: 125, fort: 0.16, core: 0.05, hit: 150 },
    },
  };
  /* 적 지휘관의 성향. towers: 처음 몇 개 + 몇 초마다 하나, eco: 채굴 목표와 간격(초), arms: 무기 강화 간격(초),
     units: 병력 셋의 비중, save: 모았다가 한꺼번에 내보낼 광석, brave: 물러나는 체력, boss: 수호자를 노리는 레벨, sync: 병력 물결에 맞춰 함께 내보낸다 */
  const STYLES = {
    balanced: { name: '균형형', tip: '고르게 막고 밀어붙입니다. 빈틈을 먼저 만드는 쪽이 이깁니다.', towers: [1, 100], eco: [3, 70], arms: 185, units: [3.7, 3.4, 2.9], save: 90, brave: 0.31, boss: 5 },
    rush: { name: '돌격형', tip: '물결에 맞춰 병력을 한꺼번에 몰고 옵니다. 방어탑과 범위 공격으로 첫 충돌을 받아 내세요.', towers: [1, 115], eco: [3, 92], arms: 175, units: [3.6, 3.7, 3.2], save: 0, sync: true, brave: 0.28, boss: 7 },
    fort: { name: '요새형', tip: '탑을 겹겹이 세웁니다. 사거리가 긴 공성 병력과 거점으로 앞서 가세요.', towers: [2, 64], eco: [2, 82], arms: 260, units: [2.5, 4, 3.5], save: 330, brave: 0.38, boss: 6 },
    eco: { name: '성장형', tip: '채굴부터 올립니다. 시간을 주면 커지니 초반에 몰아치세요.', towers: [1, 190], eco: [4, 64], arms: 360, units: [3.8, 3.4, 2.6], save: 260, brave: 0.34, boss: 6 },
    hunter: { name: '사냥꾼형', tip: '지휘관이 직접 싸움을 걸고 수호자를 노립니다. 혼자 다니지 말고 수호자를 먼저 챙기세요.', towers: [1, 110], eco: [3, 62], arms: 175, units: [3.4, 3.6, 3], save: 120, brave: 0.36, boss: 5 },
  };

  /* 지휘관 장비: 본진에 있거나 쓰러져 있을 때 산다. 서로 다른 세 가지까지, 같은 것을 한 번 더 사면 2단계. mods 는 단계마다 더해지는 몫, desc 는 그때까지의 합 */
  const GEAR_KINDS = { atk: { name: '공격', color: '#ff8a5c' }, def: { name: '방어', color: '#6fc3ff' }, sup: { name: '보조', color: '#8fe06a' } };
  const GEAR = [
    { id: 'core', kind: 'atk', name: '증폭 코어', cost: [300, 420], desc: ['지휘관 공격력 +14%', '지휘관 공격력 +30%'], icon: 'M12 3l3 6 6 3-6 3-3 6-3-6-6-3 6-3zM12 10a2 2 0 100 4 2 2 0 000-4', mods: { heroDmg: 0.14 } },
    { id: 'rapid', kind: 'atk', name: '연사 장치', cost: [300, 420], desc: ['지휘관 공격 속도 +15%', '지휘관 공격 속도 +32%'], icon: 'M3 7h9M3 12h13M3 17h9M16 7l5 5-5 5', mods: { heroAtk: 0.15 } },
    { id: 'warhead', kind: 'atk', name: '공성 탄두', cost: [240, 340], desc: ['지휘관이 건물에 주는 피해 +30%', '지휘관이 건물에 주는 피해 +60%'], icon: 'M12 2c3 3 4 6 4 10H8c0-4 1-7 4-10M8 12v6h8v-6M8 18l-3 3M16 18l3 3M12 18v3', mods: { heroSiege: 0.3 } },
    { id: 'plate', kind: 'def', name: '중장갑판', cost: [280, 400], desc: ['지휘관 체력 +14%', '지휘관 체력 +30%'], icon: 'M12 2l8 3v7c0 5-4 8-8 10-4-2-8-5-8-10V5zM4.5 9h15M12 2v20', mods: { heroHp: 0.14 } },
    { id: 'shield', kind: 'def', name: '보호막 발생기', cost: [260, 380], desc: ['지휘관 보호막 +150', '지휘관 보호막 +300'], icon: 'M12 7a5 5 0 100 10 5 5 0 000-10M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2', mods: { heroSh: 150 } },
    { id: 'blood', kind: 'def', name: '생명 촉매', cost: [300, 420], desc: ['지휘관이 준 피해의 7%만큼 회복', '지휘관이 준 피해의 14%만큼 회복'], icon: 'M12 3c4 5 6 8 6 11a6 6 0 01-12 0c0-3 2-6 6-11M12 11v6M9 14h6', mods: { leech: 0.07 } },
    { id: 'cool', kind: 'sup', name: '냉각 회로', cost: [240, 350], desc: ['스킬 대기 시간 −10%', '스킬 대기 시간 −20%'], icon: 'M12 2v20M3 7l18 10M21 7L3 17M9 4l3 3 3-3M9 20l3-3 3 3', mods: { cdr: 0.1 } },
    { id: 'boots', kind: 'sup', name: '추진 장화', cost: [200, 300], desc: ['지휘관 이동 속도 +10%, 귀환 1초 빠름', '지휘관 이동 속도 +21%, 귀환 2초 빠름'], icon: 'M7 3h6v9l7 3v4H5v-7zM5 22h4M12 22h5', mods: { heroSpd: 0.1, recall: 1 } },
    { id: 'drone', kind: 'sup', name: '회수 드론', cost: [220, 320], desc: ['지휘관 막타 광석 +30%', '지휘관 막타 광석 +60%'], icon: 'M12 8l4 4-4 4-4-4zM4 6h4M16 6h4M6 6v4l3 2M18 6v4l-3 2M12 16v5', mods: { lastHit: 0.3 } },
  ];
  Object.entries({ sera: 'core rapid boots', rowan: 'plate core warhead', veska: 'blood plate core', sirak: 'cool core boots', neris: 'cool shield core', irion: 'core blood plate', harin: 'boots shield cool', morna: 'plate blood shield', orbel: 'cool core rapid' }).forEach(([k, v]) => { HEROES[k].gear = v.split(' '); }); // 지휘관마다 어울리는 장비(상점의 추천 표시)
  Object.entries({ balanced: 'core', rush: 'rapid', fort: 'shield', eco: 'drone', hunter: 'boots' }).forEach(([k, v]) => { STYLES[k].gear = v; }); // 성향마다 맨 먼저 맞추는 장비. 그다음은 지휘관에게 어울리는 차례로

  /* 특수 규칙: 원정과 오늘의 작전에서 양쪽 모두에게 적용된다 */
  const MUTATORS = [
    { id: 'rich', name: '풍부한 광맥', desc: '양쪽 수입이 1.5배', rules: { income: 1.5 } },
    { id: 'swarm', name: '물량전', desc: '병력 물결마다 근접 병사가 양쪽에 2명씩 더 나온다', rules: { wave: 2 } },
    { id: 'gale', name: '질풍', desc: '모든 병력과 지휘관이 25% 빨리 움직인다', rules: { speed: 1.25 } },
    { id: 'glass', name: '유리 전장', desc: '병력과 지휘관이 피해를 40% 더 받는다', rules: { frail: 1.4 } },
    { id: 'crumble', name: '허술한 요새', desc: '본진과 방어탑 체력이 30% 낮다', rules: { fort: 0.7 } },
    { id: 'rage', name: '성난 수호자', desc: '고대 수호자가 1분에 깨어나고 쓰러져도 금방 돌아온다', rules: { bossT: 60, bossEvery: 65 } },
    { id: 'cards', name: '전술 폭풍', desc: '전술 카드를 더 이르게, 두 번 더 고른다', rules: { cardT: [20, 75, 130, 190, 260, 340] } },
    { id: 'meteor', name: '불의 비', desc: '22초마다 전선에 불덩이가 떨어진다', rules: { ventEvery: 22 } },
    { id: 'hero', name: '영웅의 시간', desc: '지휘관의 체력과 공격력이 1.4배', rules: { hero: 1.4 } },
  ];

  /* 원정: 별은 승리와 두 가지 목표로 하나씩. foe 는 적에게만 주는 강화 */
  const STAGE_LIST = [
    ['1장 소행성 전선', [
      ['첫 번째 신호', 'plain', 'spore', 'easy', [], '정찰 기지가 포자 무리에게 끊겼다. 전선을 되찾아라', [['lost', 1], ['lastHits', 10]]],
      ['막타의 값', 'plain', 'iron', 'easy', ['rich'], '광맥이 터졌다. 마지막 일격으로 광석을 쓸어 담아라', [['lastHits', 30], ['time', 600]]],
      ['잠에서 깬 것', 'plain', 'crystal', 'easy', ['rage'], '전장 위쪽의 고대 수호자가 눈을 떴다', [['bosses', 1], ['deaths', 2]]],
      ['벌레 파도', 'plain', 'spore', 'normal', ['swarm'], '끝이 보이지 않는 무리가 밀려온다', [['kills', 90], ['lost', 1]]],
      ['정예 수비대', 'plain', 'iron', 'normal', [], '소행성의 마지막 요새. 정예 부대가 지킨다', [['slain', 1], ['grade', 'A']], { towerHp: 0.05 }],
    ]],
    ['2장 불타는 균열', [
      ['갈라진 길', 'rift', 'spore', 'easy', [], '용암 호수가 길을 둘로 갈랐다. 광맥 거점을 차지하라', [['wells', 2], ['deaths', 2]]],
      ['수정 행렬', 'rift', 'crystal', 'normal', [], '성좌의 정예가 균열을 건너온다', [['lost', 1], ['lastHits', 35]]],
      ['불의 비', 'rift', 'iron', 'normal', ['meteor'], '하늘에서도 불이 쏟아진다. 표시된 곳을 피하라', [['deaths', 4], ['time', 780]]],
      ['유리 다리', 'rift', 'spore', 'normal', ['glass', 'gale'], '빠르고 부서지기 쉬운 전투. 한 번의 실수가 승부를 가른다', [['kills', 90], ['grade', 'S']]],
      ['균열의 주인', 'rift', 'crystal', 'hard', [], '균열을 다스리는 섭정이 직접 나섰다', [['bosses', 1], ['time', 840]]],
    ]],
    ['3장 성운의 심장', [
      ['전술의 밤', 'plain', 'crystal', 'normal', ['cards'], '쉴 새 없이 바뀌는 전술. 카드를 잘 엮어라', [['time', 720], ['lost', 1]]],
      ['영웅의 시간', 'plain', 'iron', 'normal', ['hero'], '지휘관끼리의 결투가 전선을 정한다', [['deaths', 4], ['lastHits', 45]]],
      ['무너지는 성벽', 'rift', 'spore', 'hard', ['crumble', 'swarm'], '요새는 약하고 적은 많다. 먼저 치는 쪽이 이긴다', [['time', 720], ['wells', 2]]],
      ['심장을 지키는 자', 'plain', 'crystal', 'hard', ['rage'], '수호자를 빼앗기면 거상이 우리를 향한다', [['bosses', 2], ['grade', 'S']], { hp: 0.05, towerHp: 0.05 }],
      ['성운 전선', 'rift', 'spore', 'nightmare', [], '마지막 전투. 성운의 주인이 정해진다', [['deaths', 5], ['grade', 'SS']]],
    ]],
    ['4장 얼어붙은 변방', [
      ['좁은 문', 'frost', 'iron', 'normal', [], '성운 끝의 얼음 행성. 빙벽 사이의 문을 두드려라', [['lost', 1], ['time', 900]]],
      ['눈 속의 그림자', 'frost', 'spore', 'normal', ['gale'], '눈보라 너머에서 독을 품은 그림자가 다가온다', [['deaths', 3], ['lastHits', 35]]],
      ['화로 쟁탈전', 'frost', 'crystal', 'hard', [], '불씨를 쥔 쪽이 겨울을 난다', [['wells', 2], ['bosses', 1]]],
      ['얼음 위의 칼날', 'frost', 'crystal', 'hard', ['glass'], '얇은 얼음 위에서 검무관이 춤춘다', [['kills', 90], ['grade', 'S']]],
      ['겨울의 끝', 'frost', 'iron', 'nightmare', ['cards'], '변방의 공병장이 마지막 문을 지킨다. 겨울을 끝내라', [['slain', 1], ['grade', 'SS']]],
    ]],
    ['5장 꺼지지 않는 방벽', [
      ['벽 앞의 파도', 'plain', 'iron', 'normal', [], '적의 관문이 열렸다. 부술 수 없다면, 쏟아지는 물결을 모두 막아라', [['core', 70], ['lastHits', 12]], null, 10],
      ['다급한 새벽', 'rift', 'spore', 'normal', ['gale'], '빠른 적이 용암을 돌아온다. 숨 돌릴 틈이 나면 먼저 불러들여라', [['calls', 3], ['deaths', 3]], null, 10],
      ['유리 방패', 'plain', 'crystal', 'hard', ['glass'], '서로 스치기만 해도 부서진다. 방어탑 뒤에서 침착하게 버텨라', [['lost', 1], ['lastHits', 16]], null, 11],
      ['밀물', 'frost', 'spore', 'normal', ['swarm'], '좁은 빙벽 사이로 무리가 끝없이 밀려든다', [['core', 60], ['bosses', 1]], null, 12],
      ['꺼지지 않는 등불', 'rift', 'crystal', 'nightmare', ['meteor'], '성운에 남은 마지막 등불. 동이 틀 때까지 지켜라', [['deaths', 5], ['grade', 'S']], null, 12],
    ]],
    ['6장 궤도의 문', [
      ['다시 켜진 불', 'orbit', 'iron', 'normal', [], '관문 너머에 주인 잃은 정거장이 떠 있다. 발전기를 되살려 궤도포를 우리 것으로 만들어라', [['shots', 3], ['lost', 1]]],
      ['뿌리내린 선체', 'orbit', 'spore', 'normal', ['swarm'], '선체 틈마다 무리가 둥지를 틀었다. 포구가 그들을 향하게 하라', [['shots', 5], ['deaths', 3]]],
      ['얇은 장갑판', 'orbit', 'crystal', 'hard', ['crumble'], '낡은 요새는 몇 발을 버티지 못한다. 먼저 겨누는 쪽이 이긴다', [['shots', 3], ['time', 840]]],
      ['문을 지키는 밤', 'orbit', 'crystal', 'hard', [], '문이 열리고 물결이 쏟아진다. 궤도포를 놓치면 그 불이 우리에게 떨어진다', [['shots', 2], ['core', 60]], null, 13],
      ['궤도의 주인', 'orbit', 'spore', 'nightmare', [], '정거장 깊은 곳에서 어미 개체가 깨어났다. 궤도의 주인을 정할 때다', [['slain', 1], ['grade', 'SS']]],
    ]],
  ];
  /* 결전: 장의 마지막 단계에서 적 방어탑이 모두 무너지면(방어전은 마지막 물결에) 적 지휘관이 각성해 큰 기술을 쓴다.
     shape: self 제 둘레 · row 나에게로 뻗는 줄 · ring 나와 그 둘레 · rain 내 둘레 여기저기, n 몇 개, gap 사이, step 잇달아 터지는 간격, warn 예고 시간, blow 공격력의 몇 배 */
  const AWAKEN = {
    sera: { name: '궤도 포화', shape: 'row', n: 6, gap: 105, step: 0.16, radius: 74, warn: 1.2, blow: 2.2, hit: {} },
    rowan: { name: '대지 붕괴', shape: 'self', n: 1, gap: 0, step: 0, radius: 215, warn: 1.6, blow: 2.6, hit: { stun: 0.9 } },
    veska: { name: '산란 폭발', shape: 'ring', n: 5, gap: 125, step: 0.12, radius: 72, warn: 1.2, blow: 2.1, hit: { burn: 14 } },
    sirak: { name: '포자 폭우', shape: 'rain', n: 8, gap: 190, step: 0.14, radius: 68, warn: 1.1, blow: 2, hit: { slow: 0.45 } },
    neris: { name: '시간 붕괴', shape: 'row', n: 4, gap: 150, step: 0.3, radius: 105, warn: 1.3, blow: 2, hit: { slow: 0.6 } },
    irion: { name: '거울 세례', shape: 'ring', n: 7, gap: 105, step: 0.1, radius: 60, warn: 1, blow: 2, hit: {} },
    harin: { name: '총공격 명령', shape: 'rain', n: 7, gap: 180, step: 0.18, radius: 74, warn: 1.2, blow: 2, hit: { stun: 0.4 } },
    morna: { name: '숲의 분노', shape: 'row', n: 5, gap: 120, step: 0.22, radius: 84, warn: 1.3, blow: 2.1, hit: { slow: 0.5 } },
    orbel: { name: '별의 무덤', shape: 'ring', n: 6, gap: 130, step: 0.16, radius: 78, warn: 1.2, blow: 2.1, hit: {} },
  };
  const STAGES = STAGE_LIST.flatMap(([chapter, list], c) => list.map(([name, map, enemy, difficulty, rules, story, goals, foe, hold], i) => ({ id: 's' + (c * 5 + i + 1), chapter, no: `${c + 1}-${i + 1}`, name, map, enemy, difficulty, rules, story, goals, foe: foe || null, hold: hold || 0 })));
  'balanced eco hunter rush fort rush hunter fort rush hunter eco hunter rush hunter balanced fort hunter balanced rush eco balanced rush hunter hunter balanced balanced rush eco hunter fort'.split(' ').forEach((style, i) => { STAGES[i].style = style; });
  for (const [no, hero] of Object.entries({ '2-2': 'irion', '2-3': 'rowan', '2-4': 'sirak', '3-1': 'irion', '3-2': 'rowan', '3-5': 'sirak', '4-1': 'harin', '4-2': 'sirak', '4-3': 'orbel', '4-4': 'irion', '4-5': 'rowan', '5-1': 'harin', '5-2': 'morna', '5-3': 'irion', '5-4': 'sirak', '6-1': 'rowan', '6-2': 'sirak', '6-3': 'irion', '6-4': 'orbel' })) STAGES.find((s) => s.no === no).hero = hero;

  Object.entries({ '1-5': [1.25, 1, 11], '2-5': [1.3, 1, 10], '3-5': [1.35, 1, 10], '4-5': [1.4, 1, 9], '5-5': [1, 0.75, 14], '6-5': [1.4, 1, 9] }).forEach(([no, [hp, dmg, every]]) => { STAGES.find((s) => s.no === no).awaken = { hp, dmg, every }; });

  STAGES[0].lesson = { hit: 0.28, rest: 75, most: 4, soft: 110 }; // 첫 전투: 배우는 동안 무너지지 않게
  // 정예를 처음 만나는 1-4 부터 3-4 까지는 한 단계씩 매워진다
  STAGES.slice(3, 14).forEach((s, i) => { if (s.difficulty !== 'easy') s.lesson = { hit: Math.round((0.55 + 0.037 * i) * 100) / 100, rest: Math.max(0, 50 - i * 5), most: 6 + Math.round(i * 1.3) }; });

  // 재 보고 맞춘 단계. 새 장의 첫 단계는 앞 장의 마지막보다 숨통이 트이고, 장의 마지막 결전까지 다시 오른다
  Object.entries({ '1-4': [0.5, 55, 6], '3-1': [0.78, 20, 14], '3-2': [0.79, 20, 14], '3-3': [0.86, 12, 17], '3-4': [0.89, 8, 18], '4-1': [0.85, 12, 17], '4-2': [0.88, 10, 18], '4-3': [0.88, 10, 18], '4-4': [0.91, 6, 20], '5-2': [0.7, 0, 99], '5-4': [0.88, 0, 99], '6-3': [0.94, 6, 23], '6-5': [0.95, 4, 26] }).forEach(([no, [hit, rest, most]]) => { STAGES.find((s) => s.no === no).lesson = { hit, rest, most }; });

  const api = { FACTIONS, RANKS, MIX, MATCH, DIFFICULTY, KINDS, GEAR_KINDS, GEAR, CARDS, TIERS, MAPS, MUTATORS, STAGES, STYLES, HEROES, GUARDIANS, HORDE, AWAKEN };
  if (typeof module !== 'undefined') module.exports = api; else root.NF_DATA = api;
})(typeof window !== 'undefined' ? window : globalThis);
