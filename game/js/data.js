/* 성운 전선 — 종족·유닛·타워·지휘관 데이터 */
(function (root) {
  'use strict';
  const FACTIONS = {
    iron: {
      name: '철갑 연합', color: '#4ea1ff', tagline: '단단한 방어선과 긴 사거리의 화력',
      passive: '요새화: 건물 체력 +8%, 타워가 서서히 자가 수리',
      units: [
        { id: 'rifle', name: '소총병', cost: 75, cd: 3, hp: 235, dmg: 22, range: 150, atk: 0.9, spd: 62, armor: 'light', r: 10, desc: '기본 원거리' },
        { id: 'bulwark', name: '방패병', cost: 130, cd: 6, hp: 800, dmg: 24, range: 30, atk: 1.1, spd: 52, armor: 'heavy', r: 14, desc: '앞에서 맞아주는 탱커' },
        { id: 'cannon', name: '공성포', cost: 240, cd: 12, hp: 320, dmg: 62, range: 300, atk: 2.4, spd: 36, armor: 'heavy', r: 15, vsBuilding: 2.2, splash: 45, desc: '타워보다 긴 사거리' },
      ],
      towers: [
        { id: 'gun', name: '기관포탑', cost: 160, hp: 700, dmg: 22, range: 210, atk: 0.45, desc: '빠른 단일 사격' },
        { id: 'mortar', name: '박격포탑', cost: 230, hp: 650, dmg: 55, range: 250, atk: 1.9, splash: 75, desc: '범위 포격' },
        { id: 'emp', name: '전자기탑', cost: 190, hp: 650, dmg: 18, range: 200, atk: 0.9, slow: 0.45, desc: '적 감속' },
      ],
      hero: {
        name: '세라 대령', hp: 900, dmg: 56, range: 175, atk: 0.85, spd: 112, hpUp: 105, dmgUp: 7,
        skills: [
          { key: 'Q', name: '관통탄', type: 'line', cd: 7, dmg: 130, up: 22, range: 420, width: 32 },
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
        { id: 'fang', name: '송곳니 무리', cost: 65, cd: 3, count: 2, hp: 215, dmg: 23, range: 24, atk: 0.75, spd: 92, armor: 'light', r: 9, desc: '2마리, 빠른 돌격' },
        { id: 'spitter', name: '산성벌레', cost: 100, cd: 5, hp: 300, dmg: 38, range: 180, atk: 1.1, spd: 58, armor: 'light', r: 11, vsHeavy: 1.8, desc: '중장갑 상대에 강함' },
        { id: 'ram', name: '파성갑충', cost: 210, cd: 11, hp: 1300, dmg: 56, range: 30, atk: 1.4, spd: 46, armor: 'heavy', r: 18, vsBuilding: 2.6, desc: '건물 파괴 전문' },
      ],
      towers: [
        { id: 'thorn', name: '가시 촉수', cost: 140, hp: 750, dmg: 34, range: 180, atk: 0.8, desc: '값싼 근거리 방어' },
        { id: 'pod', name: '포자 분출구', cost: 210, hp: 600, dmg: 34, range: 230, atk: 1.3, splash: 70, desc: '범위 공격' },
        { id: 'web', name: '점액 둥지', cost: 160, hp: 800, dmg: 12, range: 195, atk: 0.8, slow: 0.55, desc: '강한 감속' },
      ],
      hero: {
        name: '군락모 베스카', hp: 1100, dmg: 62, range: 70, atk: 0.9, spd: 116, hpUp: 130, dmgUp: 7,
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
        { id: 'lancer', name: '파편창병', cost: 100, cd: 4, hp: 260, sh: 160, dmg: 34, range: 34, atk: 1.0, spd: 68, armor: 'heavy', r: 12, desc: '강한 근접 전사' },
        { id: 'orb', name: '광선구', cost: 160, cd: 7, hp: 200, sh: 140, dmg: 30, range: 180, atk: 1.2, spd: 56, armor: 'light', r: 12, splash: 55, desc: '물량 상대에 강함' },
        { id: 'resonator', name: '공명 거상', cost: 280, cd: 13, hp: 380, sh: 260, dmg: 85, range: 295, atk: 2.5, spd: 38, armor: 'heavy', r: 17, vsBuilding: 2.1, desc: '장거리 공성' },
      ],
      towers: [
        { id: 'prism', name: '분광탑', cost: 180, hp: 500, sh: 300, dmg: 40, range: 220, atk: 0.85, desc: '강한 단일 광선' },
        { id: 'nova', name: '파동탑', cost: 250, hp: 450, sh: 300, dmg: 40, range: 200, atk: 1.4, splash: 90, desc: '넓은 범위' },
        { id: 'stasis', name: '정지장탑', cost: 200, hp: 500, sh: 300, dmg: 15, range: 210, atk: 1.0, slow: 0.5, desc: '적 감속' },
      ],
      hero: {
        name: '집정관 네리스', hp: 800, sh: 250, dmg: 60, range: 150, atk: 0.95, spd: 112, hpUp: 100, dmgUp: 8,
        skills: [
          { key: 'Q', name: '수정 창', type: 'line', cd: 6, dmg: 115, up: 22, range: 380, width: 30 },
          { key: 'W', name: '수호 파동', type: 'shield', cd: 14, amount: 180, radius: 170 },
          { key: 'E', name: '위상 점멸', type: 'dash', cd: 11, range: 220, dmg: 0, up: 0, blink: true },
          { key: 'R', name: '시간 감옥', type: 'area', cd: 60, dmg: 180, up: 25, range: 400, radius: 150, delay: 0.5, stun: 2.2, minLv: 4 },
        ],
      },
    },
  };
  const DIFFICULTY = {
    easy: { name: '신병', income: 0.7, think: 1.6, skill: 0.3, score: 0.6 },
    normal: { name: '정예', income: 0.95, think: 0.9, skill: 0.65, score: 1.0 },
    hard: { name: '영웅', income: 1.2, think: 0.5, skill: 0.9, score: 1.4 },
    nightmare: { name: 'SSS 악몽', income: 1.45, think: 0.3, skill: 1.0, score: 1.9 },
  };
  const api = { FACTIONS, DIFFICULTY };
  if (typeof module !== 'undefined') module.exports = api; else root.NF_DATA = api;
})(typeof window !== 'undefined' ? window : globalThis);
