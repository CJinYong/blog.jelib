/* 최전선 — 작전 지도: 작전 열여섯의 자료와 규칙, 별, 진행. 화면과 무관하며 Node에서도 실행된다. 쓰는 규칙 함수(R)는 fps-sim.js 가 넘겨준다.
   작전은 단계(phases)를 차례로 푼다. 서리 항구의 작전 넷과 그 단계는 fps-harbor-ops.js 에 있다. 여기 단계의 종류는 셋뿐이고, 나머지는 있는 적과 장치의 조합이다
     hold  정해진 웨이브를 버틴다 / tower 방어탑을 부순다(limit 이 있으면 시간 안에, call 은 체력이 줄 때마다 부르는 무리) / cart 수레 곁을 지키며 나아간다
   여기에 작전 전체에 걸리는 조건: wards 지킬 것 둘, dark 어둠, only 무기 하나 */
(function (root) {
  'use strict';
  const { ko } = typeof module !== 'undefined' && module.exports ? require('./fps-lang.js') : root.NF_FPS_LANG;
  const ICE = typeof module !== 'undefined' && module.exports ? require('./fps-harbor-ops.js') : root.NF_FPS_HARBOR_OPS;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const XP = 1.6, REST = 6, STOP = 12, NEAR = 11, FOE = 8.5, FAR = 62, SIGHT = 21, GLOW = 15, LIT = 9, MEND = 0.03; // 경험치 배율(한 판이 짧은 만큼 빨리 자란다), 웨이브 사이, 수레가 쉬는 시간, 수레가 따라오는 거리, 수레를 멈추는 적의 거리, 적이 나타나는 거리, 어둠 속에서 보이는 거리, 등탑이 밝히는 거리, 변압기가 밝히는 시간, 초당 고치는 비율

  /* ---------------- 별 조건 ----------------
     have 는 지금 값. up 은 n 이상이면 달성, max 는 n 을 넘으면 놓친다, floor 는 끝날 때 n(비율이나 초) 이상 남아 있으면 달성 */
  const pct = (n) => Math.floor(n * 100 + 1e-6), hit = (g, ...ids) => ids.reduce((s, id) => s + (g.op.hits[id] || 0), 0), least = (g) => g.op.wards.reduce((m, w) => Math.min(m, Math.max(0, w.hp) / w.max), 1);
  const STARS = {
    built: { type: 'up', text: (n) => ko`포탑을 ${n}곳에 세우기`, have: (g) => g.pads.filter((p) => p.own).length }, // 연구로 미리 놓인 포탑은 세지 않는다
    fixed: { type: 'up', text: (n) => ko`포대를 ${n}번 고치기`, have: (g) => g.stats.fixed },
    battery: { type: 'up', text: (n) => ko`고친 포대로 적 ${n}마리 처치`, have: (g) => g.stats.gear },
    vent: { type: 'up', text: (n) => ko`솟는 용암으로 적 ${n}마리 처치`, have: (g) => g.stats.gear },
    coil: { type: 'up', text: (n) => ko`변압기로 적 ${n}마리 처치`, have: (g) => g.stats.gear },
    combo: { type: 'up', text: (n) => ko`${n}연속 처치`, have: (g) => g.bestCombo },
    flank: { type: 'up', text: (n) => ko`철문게 ${n}마리를 옆이나 뒤에서 처치`, have: (g) => g.stats.flanks },
    slam: { type: 'max', text: (n) => ko`지면 강타에 ${n}번 넘게 맞지 않기`, have: (g) => hit(g, 'slam') },
    burn: { type: 'max', text: (n) => ko`용암에 ${n}번 넘게 데지 않기`, have: (g) => hit(g, 'pool', 'vent') },
    dark: { type: 'max', text: () => ko('나방의 정전에 한 번도 맞지 않기'), have: (g) => g.stats.darkHits },
    deaths: { type: 'max', text: (n) => (n ? ko`${n}번 넘게 쓰러지지 않기` : ko('한 번도 쓰러지지 않기')), have: (g) => g.stats.deaths },
    time: { type: 'max', clock: true, text: (n) => ko`${n / 60}분 안에 끝내기`, have: (g) => Math.floor(g.t) },
    left: { type: 'floor', clock: true, text: (n) => ko`남은 시간 ${n}초 이상으로 끝내기`, have: (g) => Math.ceil(Math.max(0, g.op.clock || 0)) } /* 화면의 시계와 같은 수로 잰다 */,
    core: { type: 'floor', text: (n) => ko`코어 체력 ${pct(n)}% 이상 남기기`, have: (g) => g.core.hp / g.core.max },
    cart: { type: 'floor', text: (n) => ko`수레 체력 ${pct(n)}% 이상 남기기`, have: least },
    pumps: { type: 'both', text: () => ko('냉각 펌프 두 대를 모두 지키기'), have: (g) => g.op.wards.filter((w) => w.hp > 0).length },
    lamps: { type: 'both', text: () => ko('등탑 두 곳을 모두 지키기'), have: (g) => g.op.wards.filter((w) => w.hp > 0).length },
  };

  Object.assign(STARS, ICE.STARS);
  /* ---------------- 작전 ----------------
     power [적 체력, 적 공격], night 깊은 밤에 [체력 배율, 공격 배율, 더 센 웨이브 수](없으면 NIGHT), deep 적이 몇 웨이브만큼 더 센가, stage 어디까지 나아간 전선인가, z 시작하는 자리
     kit { level 시작 레벨, picks 고르고 시작하는 카드 수, credits 광석 }. 웨이브의 적은 「종류 수」로 적고, L: R: 은 왼쪽·오른쪽 */
  const PUMP = { key: 'pump', r: 1.7, name: [ko('왼쪽 펌프'), ko('오른쪽 펌프')], lost: [ko('왼쪽 펌프가 멈췄습니다. 오른쪽을 지키세요'), ko('오른쪽 펌프가 멈췄습니다. 왼쪽을 지키세요')], come: [ko('왼쪽 펌프로 몰려옵니다'), ko('오른쪽 펌프로 몰려옵니다'), ko('두 펌프로 나뉘어 몰려옵니다')] };
  const LAMP = { key: 'lamp', r: 1.5, name: [ko('왼쪽 등탑'), ko('오른쪽 등탑')], lost: [ko('왼쪽 등탑이 꺼졌습니다. 오른쪽을 지키세요'), ko('오른쪽 등탑이 꺼졌습니다. 왼쪽을 지키세요')], come: [ko('왼쪽 등탑으로 몰려옵니다'), ko('오른쪽 등탑으로 몰려옵니다'), ko('두 등탑으로 나뉘어 몰려옵니다')] };
  const OPS = [
    { id: 'f1', map: 'field', name: ko('첫 불빛'), guide: true, stage: 0, z: 4, power: [0.9, 0.55], night: [3.8, 3.4], kit: { credits: 150 },
      goal: ko('여섯 웨이브를 막고 방어탑을 부수세요'), teach: ko('가운데 뒤의 코어가 등대의 불입니다. 꺼지지 않게 지키세요'),
      intro: ko('성운 항로를 비추던 등대들이 하나씩 꺼졌습니다. 빛을 먹는 벌레 떼가 몰려든 탓입니다. 당신은 불을 다시 켜러 가는 첫불대의 새 대원입니다.'), outro: ko('평원 끝에 불 하나가 돌아왔어요. 멀리서 기다리던 배들이 이 빛을 봤대요.'),
      phases: [{ hold: ['crawler 9', 'crawler 11, spitter 2', 'crawler 13, spitter 4', 'crawler 14, spitter 4, bomber 3', 'crawler 16, spitter 5, bomber 4', 'crawler 18, spitter 6, bomber 5'] }, { tower: 1, say: ko('방어탑 보호막 해제. 나아가 부수세요') }],
      stars: [['built', 2], ['core', 0.8]] },
    { id: 'f2', map: 'field', name: ko('녹슨 포대'), stage: 1, z: -42, ammo: 15, power: [1.1, 0.75], night: [2.4, 2.2], kit: { level: 3, picks: 2, credits: 200 },
      goal: ko('포대를 고쳐 쓰며 열 웨이브를 버티세요'), teach: ko('녹슨 포대 곁에 잠시 서 있으면 다시 움직여 적을 쏩니다'),
      intro: ko('먼저 떠난 대원들이 남긴 포대가 아직 서 있습니다. 녹이 슬었지만 곁에서 손을 보면 다시 움직입니다.'), outro: ko('포대 밑에서 낡은 일지를 찾았어요. 마지막 줄에 「벌레들은 어떤 소리를 따라온다」고 적혀 있어요.'),
      phases: [{ hold: ['crawler 12, spitter 2', 'crawler 13, bomber 4', 'crawler 14, spitter 5', 'crawler 14, charger 2, bomber 4', 'crawler 15, spitter 6, charger 2', 'crawler 17, bomber 7', 'crawler 16, spitter 6, ram 1', 'crawler 18, bomber 6, charger 3', 'crawler 17, spitter 7, ram 1', 'crawler 20, spitter 6, charger 4, ram 2'] }],
      stars: [['fixed', 4], ['deaths', 0]] },
    { id: 'f3', map: 'field', name: ko('불씨 수레'), stage: 1, z: 6, power: [1.2, 0.85], night: [2.6, 2.4], kit: { level: 4, picks: 2, credits: 350 }, cart: { hp: 900, z: 1 },
      goal: ko('수레 곁을 지키며 방어탑까지 데려가세요'), teach: ko('수레가 쉬는 동안 정비소가 열립니다. 모은 광석으로 무기와 병사를 강화하세요'),
      intro: ko('앞쪽 초소에 불씨가 떨어졌습니다. 불씨를 실은 수레를 지키며 방어탑 앞까지 가세요. 수레는 곁에 있어야 움직입니다.'), outro: ko('초소에 불이 켜졌어요. 여기서 보니 용암 협곡까지 길이 훤히 보여요.'),
      phases: [{ cart: [{ to: -15, waves: ['crawler 10, spitter 2', 'crawler 8, spitter 3', 'crawler 11, bomber 2'] }, { to: -32, waves: ['crawler 10, spitter 3', 'charger 2, crawler 8', 'crawler 10, bomber 4', 'crawler 9, spitter 4, charger 1'] }, { to: -50, waves: ['crawler 11, bomber 4', 'ram 1, crawler 9, spitter 4', 'crawler 12, charger 2', 'crawler 10, wisp 3, charger 2'] }, { to: -68, waves: ['crawler 12, charger 3, wisp 2', 'ram 2, crawler 10, spitter 4', 'crawler 12, wisp 3, bomber 4', 'crawler 14, bomber 6, charger 2'] }] }],
      stars: [['battery', 6], ['cart', 0.7]] },
    { id: 'f4', map: 'field', name: ko('모체 사냥'), stage: 2, z: -58, power: [1.15, 0.9], night: [2.2, 2.1], deep: 1, giant: 1.05, kit: { level: 6, picks: 3, credits: 450 },
      goal: ko('공허의 모체 둘을 쓰러뜨리고 방어탑을 부수세요'), teach: ko('모체가 땅을 치기 전에 붉은 원이 뜹니다. 벗어나거나 점프하세요'),
      intro: ko('평원의 등대 자리에 거대한 모체가 앉았습니다. 저것이 있는 한 벌레는 끝없이 태어납니다.'), outro: ko('평원의 등대가 켜졌어요. 그런데 모체는 싸우는 내내 협곡 쪽을 돌아봤어요. 누가 부르기라도 하는 것처럼요.'),
      phases: [{ hold: ['crawler 15, spitter 5, charger 2', 'crawler 16, bomber 6, ram 1', 'boss 1, crawler 12, spitter 5', 'crawler 18, bomber 5, spitter 4', 'crawler 16, wisp 5, charger 3', 'crawler 16, spitter 6, ram 3', 'boss 1, crawler 16, bomber 6, charger 3'] }, { tower: 1, say: ko('방어탑 보호막 해제. 나아가 부수세요') }],
      stars: [['slam', 3], ['time', 420]] },

    { id: 'c1', map: 'canyon', name: ko('산탄총 하나'), stage: 0, z: 0, power: [1.7, 1.3], night: [1.62, 1.5], deep: 1, only: 1, offer: ['burn', 'mag'], kit: { level: 5, picks: 2, credits: 350 },
      goal: ko('산탄총 하나로 여덟 웨이브를 버티세요'), teach: ko('카드의 재료를 모으면 무기가 진화합니다. 「소이 탄두」나 「확장 탄창」을 골라 보세요'),
      intro: ko('협곡의 열기에 다른 무기가 모두 멈췄습니다. 믿을 것은 산탄총 하나입니다. 가까이 끌어들여 한 번에 쓰러뜨리세요.'), outro: ko('열기가 조금 가라앉았어요. 다른 무기도 이제 움직여요.'),
      phases: [{ hold: ['crawler 15, spitter 3', 'crawler 17, bomber 4', 'crawler 17, spitter 5, charger 2', 'crawler 18, ram 2, spitter 4', 'crawler 19, bomber 7, charger 3', 'crawler 20, ram 2, spitter 5, charger 3', 'crawler 21, wisp 5, bomber 5, charger 3', 'crawler 24, ram 4, spitter 6, charger 4'] }],
      stars: [['vent', 6], ['combo', 20]] },
    { id: 'c2', map: 'canyon', name: ko('끓는 땅'), stage: 0, z: -16, power: [1, 0.95], night: [1.1, 1.2], deep: 4, tower: 1.1, kit: { level: 8, picks: 3, credits: 600 },
      goal: ko('시간 안에 방어탑 세 개를 부수세요'), teach: ko('방어탑이 처음부터 열려 있습니다. 방어탑을 부수면 시간이 늘어납니다'),
      intro: ko('용암이 차올라 곧 길을 덮습니다. 막아서는 방어탑 세 개를 부수고, 땅이 끓기 전에 빠져나가야 합니다.'), outro: ko('방금 지나온 길이 용암에 잠겼어요. 조금만 늦었어도 큰일 날 뻔했어요.'),
      phases: [
        { tower: 1, limit: 130, every: 9, stream: ['crawler 7, spitter 2', 'crawler 6, bomber 3', 'crawler 6, charger 2', 'crawler 7, ram 1'], call: ['crawler 12, spitter 4', 'crawler 12, charger 3, bomber 3'] },
        { tower: 1, limit: 95, every: 9, deep: 5, say: ko('방어탑 파괴. 시간을 더 벌었습니다'), stream: ['crawler 7, spitter 3', 'crawler 6, charger 2, wisp 2', 'crawler 8, bomber 3', 'crawler 6, ram 1, spitter 2'], call: ['crawler 12, ram 2, spitter 4', 'crawler 14, bomber 6, wisp 3'] },
        { tower: 1, limit: 95, every: 9, deep: 7, say: ko('방어탑 파괴. 시간을 더 벌었습니다'), stream: ['crawler 7, spitter 3', 'gate 1, crawler 6', 'crawler 7, charger 3', 'crawler 7, wisp 3, bomber 3'], call: ['gate 3, crawler 10, spitter 3', 'crawler 14, ram 2, charger 4'] }],
      stars: [['burn', 2], ['left', 30]] },
    { id: 'c3', map: 'canyon', name: ko('쌍둥이 펌프'), stage: 1, z: -34, power: [1.9, 1.6], deep: 2, wards: { kind: PUMP, hp: 800, at: [[-9.5, -45], [9.5, -45]] }, kit: { level: 7, picks: 3, credits: 600 },
      goal: ko('열 웨이브 동안 냉각 펌프를 지키세요'), teach: ko('펌프 곁에 서 있으면 조금씩 고쳐집니다. 한 대만 남아도 싸움은 이어집니다'),
      intro: ko('협곡의 등대는 열기 때문에 꺼졌습니다. 냉각 펌프 두 대가 땅을 식힐 때까지 벌레를 막아야 합니다.'), outro: ko('땅이 식었어요. 등대 심지가 다시 불을 받을 수 있을 것 같아요.'),
      phases: [{ hold: ['L:crawler 14, spitter 4', 'R:crawler 14, bomber 5', 'X:crawler 18, spitter 5', 'L:crawler 14, ram 2, charger 3', 'R:crawler 15, spitter 5, bomber 4', 'X:crawler 18, charger 4, wisp 3', 'R:crawler 14, ram 2, wisp 5', 'X:crawler 20, bomber 8, charger 2', 'L:crawler 14, gate 2, spitter 6', 'X:crawler 22, spitter 6, ram 4, charger 3'] }],
      stars: [['pumps', 2], ['deaths', 0]] },
    { id: 'c4', map: 'canyon', name: ko('빗장 풀기'), stage: 2, z: -76, power: [1.7, 1.35], deep: 4, giant: 0.8, kit: { level: 9, picks: 3, credits: 800 },
      goal: ko('철문게 떼와 수정 거상을 넘어 방어탑을 부수세요'), teach: ko('철문게의 앞은 단단합니다. 옆이나 뒤로 돌아 등불을 쏘세요'),
      intro: ko('철문게 떼가 협곡의 출구를 빗장처럼 막았습니다. 문이 열리기를 기다리지 말고, 옆으로 돌아 여세요.'), outro: ko('협곡의 등대도 켜졌어요. 이제 들려요. 부르는 소리는 도심에서 와요. 맨 처음 꺼진 등대가 있던 곳이에요.'),
      phases: [{ hold: ['gate 3, crawler 12, spitter 4', 'digger 4, crawler 12, bomber 5', 'gate 4, crawler 12, ram 2, wisp 4', 'gate 3, digger 4, crawler 12, spitter 6', 'crawler 16, ram 3, bomber 6', 'gate 5, crawler 12, charger 4, bomber 5', 'boss:colossus 1, gate 3, digger 3, crawler 14'] }, { tower: 1, say: ko('방어탑 보호막 해제. 나아가 부수세요') }],
      stars: [['flank', 10], ['time', 480]] },

    { id: 'n1', map: 'city', name: ko('불 꺼진 거리'), stage: 1, z: -34, dark: true, power: [2.4, 1.8], deep: 3, kit: { level: 9, picks: 3, credits: 700 },
      goal: ko('어둠 속에서 여덟 웨이브를 버티세요'), teach: ko('변압기를 쏘면 한동안 거리가 밝아집니다. 어둠 속의 붉은 눈은 다가오는 적입니다'),
      intro: ko('도심은 불이 모두 나갔습니다. 어둠 속에서 붉은 눈만 다가옵니다. 변압기를 쏘면 잠깐이나마 거리가 밝아집니다.'), outro: ko('가로등 몇 개가 다시 깜박여요. 도심도 아직 살아 있어요.'),
      phases: [{ hold: ['crawler 15, spitter 4', 'crawler 15, bomber 6, digger 2', 'crawler 16, charger 4, wisp 3', 'crawler 15, ram 3, spitter 6', 'crawler 17, digger 4, bomber 6', 'crawler 17, gate 3, charger 4', 'crawler 18, spitter 7, wisp 5, digger 3', 'crawler 20, gate 3, ram 3, charger 4, bomber 6'] }],
      stars: [['coil', 8], ['deaths', 0]] },
    { id: 'n2', map: 'city', name: ko('마지막 불씨'), stage: 2, z: -26, power: [2.05, 1.6], night: [1.1, 1.12], deep: 4, giant: 0.72, cart: { hp: 1000, z: -31, path: [[-52, 0], [-57, 3.4], [-60, 3.4], [-66, 0]] }, kit: { level: 10, picks: 3, credits: 900 },
      goal: ko('등불 나방을 물리치며 수레를 등대까지 데려가세요'), teach: ko('나방이 정전을 일으키면 켜진 등불 곁으로 피하세요. 수레는 정전에 다치지 않습니다'),
      intro: ko('맨 처음 꺼진 등대에 다시 불을 켤 마지막 불씨입니다. 빛을 마시는 등불 나방이 냄새를 맡고 따라붙었습니다.'), outro: ko('불씨가 등대 앞에 닿았어요. 이제 길을 비출 등탑 두 곳만 지키면 돼요.'),
      phases: [{ cart: [{ to: -47, waves: ['crawler 13, spitter 5, charger 2', 'crawler 13, digger 3', 'veil 1, crawler 12, bomber 4'] }, { to: -64, waves: ['crawler 13, digger 3, wisp 4', 'gate 2, crawler 11, spitter 4', 'crawler 14, charger 4, bomber 5'] }, { to: -80, waves: ['boss:moth 1, crawler 12, spitter 4', 'crawler 14, charger 4', 'crawler 12, ram 2, wisp 3'] }, { to: -98, waves: ['veil 1, crawler 14, ram 3', 'gate 3, crawler 12, digger 3', 'crawler 18, bomber 7, charger 4, spitter 5'] }] }],
      stars: [['dark', 0], ['cart', 0.6]] },
    { id: 'n3', map: 'city', name: ko('두 등탑'), stage: 1, z: -36, dark: true, power: [2.5, 2], night: [1.08, 1.08], deep: 5, wards: { kind: LAMP, hp: 1050, at: [[-9.5, -47], [9.5, -47]] }, kit: { level: 11, picks: 3, credits: 1000 },
      goal: ko('어둠 속에서 아홉 웨이브 동안 등탑을 지키세요'), teach: ko('등탑이 켜져 있는 동안 그 둘레의 적이 보입니다. 꺼지면 그쪽은 어둠에 잠깁니다'),
      intro: ko('둥지로 가는 길은 등탑 두 곳만이 비춥니다. 하나라도 꺼지면 그쪽은 아무것도 보이지 않습니다.'), outro: ko('등탑이 밤을 버텼어요. 둥지가 보여요. 소리는 저 안에서 나요.'),
      phases: [{ hold: ['L:crawler 16, spitter 5', 'R:crawler 15, charger 4, bomber 5', 'X:crawler 18, wisp 6, spitter 4', 'R:crawler 14, gate 3, spitter 6', 'L:crawler 14, digger 5, ram 3', 'X:crawler 20, bomber 8, ram 2', 'L:veil 1, crawler 16, ram 2, charger 4', 'R:veil 1, crawler 16, gate 3, wisp 5', 'X:crawler 24, gate 3, charger 5, spitter 7, ram 3'] }],
      stars: [['lamps', 2], ['coil', 10]] },
    { id: 'n4', map: 'city', name: ko('첫 등대'), last: true, stage: 2, z: -76, power: [2.05, 2], night: [1.04, 1.15], deep: 5, tower: 1, giant: 0.8, kit: { level: 12, picks: 3, credits: 1200 },
      goal: ko('방어탑과 수정 거상을 넘어, 시간 안에 둥지를 부수세요'), teach: ko('마지막 작전입니다. 지금까지 배운 것을 모두 쓰세요'),
      intro: ko('소리는 둥지 안에서 납니다. 맨 처음 꺼진 등대의 불씨가 그 속에서 아직 깜박이고 있습니다. 되찾아 오세요.'),
      outro: ko('둥지 속에서 손톱만 한 불씨를 찾았습니다. 벌레들은 빛을 끄러 온 것이 아니었습니다. 꺼져 가는 이 불씨가 부르는 소리를 듣고, 춥고 어두운 곳에서 모여든 것이었습니다.'),
      ending: [ko('불씨를 등대에 되돌리자 소리가 멎었습니다. 벌레들은 하나둘 하늘로 흩어졌습니다.'), ko('그날 밤, 약과 곡식을 실은 배들이 다시 성운 항로를 지났습니다.'), ko('나래: 첫불대, 들려요? 배들이 등대마다 불빛으로 인사하고 있어요. 이제 모두 집에 가요.')],
      phases: [{ hold: ['crawler 18, gate 3, spitter 6', 'crawler 17, digger 5, bomber 7, ram 2'] },
        { tower: 1, limit: 100, every: 9, say: ko('방어탑이 열렸습니다. 시간 안에 부수세요'), stream: ['crawler 8, spitter 3', 'crawler 7, charger 3', 'gate 1, crawler 7, wisp 3'], call: ['crawler 14, ram 3, spitter 5', 'gate 3, crawler 12, bomber 6'] },
        { hold: ['crawler 18, digger 4, charger 4', 'boss:colossus 1, crawler 16, wisp 5'], dark: true, say: ko('거리의 불이 꺼졌습니다. 변압기를 쏘아 앞을 밝히세요') },
        { tower: 1, limit: 130, every: 10, dark: false, say: ko('적 둥지가 드러났습니다. 시간 안에 부수세요'), stream: ['crawler 8, spitter 4', 'crawler 7, digger 2, charger 2', 'gate 2, crawler 6', 'crawler 9, bomber 5'], call: ['crawler 15, spitter 6, charger 3', 'gate 4, crawler 12, wisp 4', 'crawler 18, ram 3, bomber 6, charger 3'] }],
      stars: [['left', 25], ['deaths', 2]] },
  ].concat(ICE.OPS);
  OPS.forEach((o, i) => { o.no = i; o.part = i % 4 + 1; o.stars = [{ clear: true, text: o.goal }].concat(o.stars.map(([kind, n]) => ({ kind, n, text: STARS[kind].text(n) }))); });
  const byId = (id) => OPS.find((o) => o.id === id) || null;

  /* 왜 졌는가: 결과 화면의 한 문장과 다음에 해 볼 것 */
  const LOST = {
    core: ko('코어가 파괴되었습니다'), clock: ko('시간이 다 됐습니다'), cart: ko('수레가 부서졌습니다'), pump: ko('냉각 펌프가 모두 멈췄습니다'), lamp: ko('등탑이 모두 꺼졌습니다'),
  };
  const HELP = {
    core: ko('뒤로 빠져나간 적이 코어를 때립니다. 코어 가까이에 포탑을 세우고 보급에서 코어를 고치세요.'), clock: ko('벌레를 모두 잡을 필요는 없습니다. 길이 열리면 방어탑부터 쏘세요.'), cart: ko('적이 가까이 오면 수레가 멈춥니다. 수레보다 조금 앞에 서서 먼저 막아 주세요.'),
    pump: ko('몰려오는 쪽을 먼저 알려 줍니다. 웨이브 사이에는 약해진 펌프 곁에 서서 고치세요.'), lamp: ko('몰려오는 쪽을 먼저 알려 줍니다. 웨이브 사이에는 약해진 등탑 곁에 서서 고치세요.'),
  };

  Object.assign(LOST, ICE.LOST); Object.assign(HELP, ICE.HELP);

  /* ---------------- 판의 상태 ---------------- */
  // 'L:crawler 9, boss:moth 1' → 한 마리씩의 목록
  function parse(text) {
    const m = /^([LRX]):(.*)$/.exec(text), side = m ? { L: -1, R: 1, X: 0 }[m[1]] : null, list = [];
    for (const part of (m ? m[2] : text).split(',')) { const [what, n] = part.trim().split(' '), [type, variant] = what.split(':'); for (let i = 0; i < Number(n); i++) list.push({ type, variant: variant || null, side: side || (m ? (list.length % 2 ? 1 : -1) : 0) }); }
    return { list, side };
  }
  const waves = (def) => def.phases.reduce((n, p) => n + (p.hold ? p.hold.length : p.cart ? p.cart.length : ICE.waves(p)), 0);
  // 깊은 밤: 이미 깬 작전을 더 세게 다시 한다. 적의 체력과 공격, 몇 웨이브 더 센가, 정예가 섞이는 비율. 작전에 night 가 있으면 그 배율을 쓴다
  const NIGHT = { power: [1.3, 1.25], deep: 2, elite: 0.1, top: 0.3, from: 1 };
  // 이 판의 [적 체력, 적 공격]
  const power = (def, night) => (night ? def.power.map((v, i) => v * (def.night || NIGHT.power)[i]) : def.power);
  const later = (def, night) => (!night ? 0 : def.night && def.night[2] != null ? def.night[2] : NIGHT.deep);
  function state(def, night) {
    const o = { id: def.id, def, night: !!night, n: 0, k: 0, leg: 0, t: 0, rest: 0, calls: 0, calling: false, clock: null, warned: 0, deep: (def.deep || 0) + later(def, night), dark: !!def.dark, giant: null, hits: {}, hitAt: {}, wards: [], cart: null, total: waves(def), side: null }; Object.assign(o, ICE.state());
    if (def.wards) o.wards = def.wards.at.map(([x, z], i) => ({ kind: def.wards.kind.key, id: i, side: i ? 1 : -1, x, z, r: def.wards.kind.r, hp: def.wards.hp, max: def.wards.hp, name: def.wards.kind.name[i], hitT: 9, mend: false }));
    if (def.cart) { o.cart = { kind: 'cart', id: 0, side: 0, x: bend(def.cart.path, def.cart.z), z: def.cart.z, dir: 0, r: 1.5, hp: def.cart.hp, max: def.cart.hp, name: ko('불씨 수레'), state: 'rest', hitT: 9, mend: false }; o.wards = [o.cart]; }
    return o;
  }
  // 수레가 다니는 길의 가로 자리: [앞뒤, 가로] 점을 부드럽게 잇는다
  function bend(path, z) {
    if (!path) return 0; if (z >= path[0][0]) return path[0][1];
    for (let i = 1; i < path.length; i++) if (z >= path[i][0]) { const [a, x] = path[i - 1], [b, y] = path[i], k = (a - z) / (a - b); return x + (y - x) * k * k * (3 - 2 * k); }
    return path[path.length - 1][1];
  }
  const alive = (g) => g.enemies.some((e) => e.hp > 0 && !e.gone && !e.still);
  // 어둠: 변압기가 방전한 뒤 한동안 밝다. 켜진 등탑 둘레는 언제나 보인다
  const lit = (g) => g.sites.some((s) => s.kind === 'coil' && s.state === 'rest' && s.max - s.t < LIT);
  const sight = (g) => (g.op && g.op.dark && !lit(g) ? SIGHT : 60);
  const seen = (g, e) => !g.op || !g.op.dark || e.type === 'boss' || Math.hypot(e.x - g.p.x, e.z - g.p.z) < sight(g) || g.op.wards.some((w) => w.kind === 'lamp' && w.hp > 0 && Math.hypot(e.x - w.x, e.z - w.z) < GLOW);

  function make(R) {
    const { ev, rand } = R, say = (g, text, kind) => ev(g, 'banner', { kind: kind || 'news', text });
    const phase = (g) => g.op.def.phases[g.op.n];
    function end(g, win, why) { g.over = { win, time: g.t, why: why || null }; g.queue = []; }

    // 판을 시작할 때 한 번: 전선과 레벨을 맞춘다
    function begin(g) {
      const o = g.op, d = o.def, p = g.p, k = d.kit || {};
      g.solids = g.solids.concat(o.wards); g.waveT = 6; if (d.bare) g.tower.hp = 0; // bare: 방어탑이 이미 없는 길
      p.z = d.z; p.credits = k.credits || 150; p.level = k.level || 1; if (d.only != null) p.weapon = d.only;
      enter(g, true); if (k.picks) { g.pendingLevels = k.picks; R.offer(g); }
    }
    function enter(g, first) {
      const o = g.op, ph = phase(g); o.k = 0; if (ph.deep != null) o.deep = ph.deep + later(o.def, o.night); if (ph.dark != null) o.dark = ph.dark;
      if (ph.tower) { g.tower.open = true; g.wave = Math.max(1, g.wave); o.t = 2; o.squads = o.calls = 0; o.calling = false; if (first) R.enlist(g, 150); }
      o.clock = ph.limit ? (o.clock || 0) + ph.limit : null; o.warned = 0;
      if (ph.cart) { o.rest = first ? 6 : STOP; o.leg = 0; } else g.waveT = first ? 6 : 8; const kind = ICE.kindOf(ph); if (kind) NORTH.ENTER[kind](g, ph);
      if (ph.say && !first) say(g, ph.say, 'wave');
    }
    function next(g) { const o = g.op; o.n++; if (o.n >= o.def.phases.length) { o.n--; end(g, true); } else enter(g, false); }

    // 적 무리를 줄 세운다. big: 웨이브 하나로 친다
    function muster(g, text, big) {
      const o = g.op, w = parse(text), q = w.list; if (big) { g.wave++; g.lot = { seed: g.seedOf(g.wave) }; }
      const front = q.filter((x) => x.type === 'veil'), giant = q.filter((x) => x.type === 'boss'), rest = q.filter((x) => x.type !== 'veil' && x.type !== 'boss');
      for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rand(g.lot) * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
      rest.splice(2, 0, ...front); rest.splice(Math.floor(rest.length / 3), 0, ...giant); g.queue = g.queue.concat(rest); g.spawnT = Math.max(0, g.spawnT);
      o.side = w.side; if (!big) return; R.enlist(g, 120 + (g.wave + o.deep) * 8);
      const come = o.def.wards && w.side != null ? o.def.wards.kind.come[w.side < 0 ? 0 : w.side > 0 ? 1 : 2] : '';
      say(g, giant.length ? ko`웨이브 ${g.wave} · 거대 개체가 옵니다` : ko`웨이브 ${g.wave}`, 'wave'); if (come) say(g, come, 'boss');
    }
    function pour(g, dt) {
      g.spawnT -= dt; if (g.spawnT > 0 || !g.queue.length) return;
      const o = g.op, q = g.queue.shift(), lot = g.lot, far = R.spawnZ(g), z = (o.cart ? Math.max(far, o.cart.z - FAR) : o.focus != null ? Math.max(far, o.focus - 48) : far) - rand(lot) * 4;
      o.giant = q.variant; const x = q.type === 'boss' ? 0 : q.side ? q.side * (5 + rand(lot) * 6) : (rand(lot) - 0.5) * R.LANE * 1.8, e = R.spawnEnemy(g, q.type, x, z, lot);
      e.side = q.side; if (q.side) e.lane = q.side * Math.abs(e.lane); g.spawnT = Math.max(0.22, 0.85 - (g.wave + o.deep) * 0.045);
    }

    const FLOW = {
      hold(g, ph, dt) {
        const o = g.op; if (g.queue.length) return;
        if (o.k >= ph.hold.length) { if (!alive(g)) next(g); return; }
        if (g.enemies.length > 2) return; if (!g.hold) g.waveT -= dt; if (g.waveT <= 0) { muster(g, ph.hold[o.k++], true); g.waveT = REST; }
      },
      tower(g, ph, dt) {
        const o = g.op; if (o.calling) { if (g.queue.length || alive(g)) return; o.calling = false; o.t = 4; g.tower.open = true; say(g, g.tower.hive ? ko('둥지 보호막이 걷혔습니다. 지금 쏘세요') : ko('방어탑 보호막이 걷혔습니다. 지금 쏘세요'), 'wave'); }
        if (!ph.stream) return; o.t -= dt; if (o.t > 0 || g.queue.length) return; o.t = ph.every; if (g.enemies.length > 9) return;
        g.lot = { seed: g.seedOf(50 + o.n * 20 + o.squads) }; muster(g, ph.stream[o.squads++ % ph.stream.length], false); if (o.squads % 4 === 0) R.enlist(g, 160 + o.deep * 8);
      },
      // 수레: 곁에 내가 있고 둘레에 적이 없을 때만 나아간다. 구간의 끝에서 적을 모두 막으면 잠시 쉰다
      cart(g, ph, dt) {
        const o = g.op, c = o.cart, leg = ph.cart[o.k], p = g.p, from = o.k ? ph.cart[o.k - 1].to : o.def.cart.z;
        if (o.rest > 0) { c.state = 'rest'; if (!g.hold) o.rest -= dt; if (o.rest <= 0) { o.leg = 0; muster(g, leg.waves[o.leg++], true); } return; }
        const done = c.z <= leg.to, foe = g.enemies.some((e) => e.hp > 0 && !e.under && !e.air && Math.hypot(e.x - c.x, e.z - c.z) < FOE), near = !p.dead && Math.hypot(p.x - c.x, p.z - c.z) < NEAR;
        c.state = done ? 'wait' : foe ? 'foe' : near ? 'go' : 'far';
        if (c.state === 'go') { const z = c.z; c.z = Math.max(leg.to, c.z - 1.6 * dt); const x = bend(o.def.cart.path, c.z); c.dir = Math.atan2(x - c.x, Math.max(1e-6, z - c.z)); c.x = x; }
        if (o.leg < leg.waves.length) { if ((from - c.z) / (from - leg.to) >= o.leg / leg.waves.length) muster(g, leg.waves[o.leg++], false); return; }
        if (!done || g.queue.length || alive(g)) return;
        if (++o.k < ph.cart.length) { o.rest = STOP; say(g, ko('수레가 쉬어 갑니다. 정비소가 열렸습니다'), 'wave'); } else { arrive(g); next(g); }
      },
    };
    // 불씨가 방어탑을 무너뜨린다
    function arrive(g) { const w = g.tower; if (w.hp > 0) { ev(g, 'boom', { x: w.x, y: 4, z: w.z, r: 11, big: true }); w.hp = 0; g.stats.towers++; } }
    // 체력이 줄 때마다 방어탑이 보호막을 치고 큰 무리를 부른다. 그 무리를 모두 잡아야 다시 열린다. 불렀으면 true (fps-sim.js 의 hitTower 가 부른다)
    function called(g) {
      const o = g.op, ph = phase(g), w = g.tower, n = ph.call ? ph.call.length : 0; if (o.calls >= n) return false; const at = w.max * (1 - (o.calls + 1) / (n + 1)); if (w.hp > at) return false;
      w.hp = at; w.open = false; o.calling = true; g.lot = { seed: g.seedOf(500 + o.n * 20 + o.calls) }; muster(g, ph.call[o.calls++], false); R.enlist(g, 150 + o.deep * 8); say(g, w.hive ? ko('둥지가 벌레를 불렀습니다. 모두 잡아야 보호막이 걷힙니다') : ko('방어탑이 벌레를 불렀습니다. 모두 잡아야 보호막이 걷힙니다'), 'boss'); return true;
    }
    // 방어탑이 무너졌다 (fps-sim.js 의 hitTower 가 부른다)
    function felled(g) {
      const o = g.op; if (o.n >= o.def.phases.length - 1) { end(g, true); return; }
      g.stage++; g.tower = R.makeTower(g); g.core.hp = Math.min(g.core.max, g.core.hp + 400); next(g);
    }

    function flow(g, dt) {
      const o = g.op, ph = phase(g);
      if (o.clock != null) { o.clock -= dt; if (o.clock <= 0) { o.clock = 0; end(g, false, 'clock'); return; } for (const [i, s] of [[1, 30], [2, 10]]) if (o.warned < i && o.clock <= s) { o.warned = i; say(g, o.calling ? ko`${s}초 남았습니다. 부른 무리부터 잡으세요` : g.tower.hive ? ko`${s}초 남았습니다. 둥지를 쏘세요` : ko`${s}초 남았습니다. 방어탑을 쏘세요`, 'boss'); } }
      for (const w of o.wards) {
        w.hitT += dt; w.mend = false; if (w.hp <= 0 || w.hp >= w.max || g.p.dead || (w.kind === 'cart' && w.state !== 'rest')) continue;
        if (Math.hypot(g.p.x - w.x, g.p.z - w.z) < 5 && !g.enemies.some((e) => e.hp > 0 && !e.under && Math.hypot(e.x - w.x, e.z - w.z) < 10)) { w.mend = true; w.hp = Math.min(w.max, w.hp + w.max * MEND * dt); }
      }
      pour(g, dt); const kind = ICE.kindOf(ph); (kind ? NORTH.FLOW[kind] : ph.hold ? FLOW.hold : ph.cart ? FLOW.cart : FLOW.tower)(g, ph, dt);
    }

    /* ---- 지킬 것 ---- */
    // 적이 노릴 것. 무너졌거나 없으면 null 이고, 그러면 코어로 간다
    function target(g, e) { let best = null, bd = Infinity; for (const w of g.op.wards) { if (w.hp <= 0) continue; const d = Math.hypot(w.x - e.x, w.z - e.z) - (e.side && w.side === e.side ? 1000 : 0); if (d < bd) { bd = d; best = w; } } return best; }
    function hurt(g, w, dmg) {
      if (g.over || w.hp <= 0) return; const o = g.op; w.hp -= dmg * g.diff.dmg * (1 + (g.wave + o.deep) * 0.04); if (w.hitT > 0.4) { w.hitT = 0; ev(g, 'wardHit', { id: w.id, kind: w.kind, x: w.x, y: 1.4, z: w.z }); } if (w.hp > 0) return;
      w.hp = 0; ev(g, 'boom', { x: w.x, y: 1, z: w.z, r: 6, big: true }); ev(g, 'wardDown', { id: w.id, kind: w.kind, x: w.x, z: w.z }); if (!o.wards.some((q) => q.hp > 0)) { end(g, false, w.kind); return; }
      say(g, o.def.wards.kind.lost[w.id], 'boss');
    }
    // 적의 탄이 지킬 것에 맞았는가
    function struck(g, s) { const w = g.op.wards.find((q) => q.hp > 0 && s.y < 3.2 && Math.hypot(s.x - q.x, s.z - q.z) < q.r + 0.3); if (!w) return false; hurt(g, w, s.dmg); return true; }
    // 별이 세는 맞은 횟수. 용암은 밟고 있는 동안 0.5초마다 데므로 잇달아 맞은 것은 한 번으로 친다
    const taken = (g, why) => { NORTH.taken(g); if (!why) return; const { hits, hitAt } = g.op, again = g.t - hitAt[why] < 0.8; hitAt[why] = g.t; if (!again) hits[why] = (hits[why] || 0) + 1; };
    const home = (g) => (g.op.cart ? g.op.cart.z + 5 : g.op.base != null ? g.op.base : g.op.def.z);
    // 병사가 나아가 설 자리의 끝
    const front = (g) => (g.op.cart ? g.op.cart.z - 5 : g.op.base != null ? g.op.base - 8 : g.op.wards.length ? g.op.wards[0].z - 2 : g.op.def.z - 12);

    /* 자동 조종이 서 있을 자리. null 이면 하던 대로 */
    function spot(g) {
      const o = g.op; if (ICE.kindOf(phase(g))) { const at = NORTH.spot(g); if (at || !o.wards.length) return at; } if (o.cart) return { x: o.cart.x + 2.6, z: o.cart.z - (o.cart.state === 'rest' ? 1 : 3) }; if (!o.wards.length) return null;
      const up = o.wards.filter((w) => w.hp > 0), heat = (w) => g.enemies.reduce((s, e) => s + (e.hp > 0 && target(g, e) === w ? 1 / Math.max(6, Math.hypot(e.x - w.x, e.z - w.z)) : 0), 0), calm = !alive(g) && !g.queue.length, best = up.reduce((a, w) => { const v = calm ? 1 - w.hp / w.max : heat(w); return !a || v > a.v ? { w, v } : a; }, null);
      return best && { x: best.w.x * 0.72, z: best.w.z + (calm ? 2.4 : 1) };
    }
    const NORTH = ICE.make(R, { say, muster, alive, end, next, hurt });
    return { begin, flow, felled, called, target, hurt, struck, taken, home, front, spot, gaze: NORTH.gaze };
  }

  /* ---------------- 별 ---------------- */
  // 별 하나의 지금: ok 이대로 끝나면 받는가, lost 이미 놓쳤는가, have/goal 보여 줄 값
  function star(g, i) {
    const s = g.op.def.stars[i]; if (s.clear) return { text: s.text, ok: !!(g.over && g.over.win), lost: false, have: null, goal: null };
    const k = STARS[s.kind], v = k.have(g), up = k.type === 'up' || k.type === 'both', ok = k.type === 'max' ? v <= s.n : v >= s.n, lost = (k.type === 'max' || k.type === 'both') && !ok; // 체력은 고칠 수 있으므로 끝까지 모른다
    return { text: s.text, ok, lost, type: k.type, clock: !!k.clock, have: k.type === 'floor' && !k.clock ? pct(v) : Math.floor(v), goal: k.type === 'floor' && !k.clock ? pct(s.n) : s.n, up };
  }
  // 이번 판에서 받은 별을 비트로 (1 깨기, 2, 4, 깊은 밤에 깨면 달 8). 깨지 못하면 0
  const earned = (g) => (g.op && g.over && g.over.win ? [0, 1, 2].reduce((m, i) => m | (star(g, i).ok ? 1 << i : 0), g.op.night ? MOON : 0) : 0);
  const MOON = 8, count = (bits) => (bits & 1) + (bits >> 1 & 1) + (bits >> 2 & 1);

  /* ---------------- 진행: 어디까지 열렸는가 ----------------
     stars { 작전 id: 비트 }, got 이미 달성한 업적(자유 출격에서 이긴 전장을 알 수 있다) */
  const BEAT = { field: 'plain', canyon: 'canyon', city: 'city', harbor: 'harbor' }, MAPS = ['field', 'canyon', 'city', 'harbor'], EACH = OPS.length / MAPS.length;
  function progress(stars, got) {
    const won = MAPS.reduce((m, id, i) => ((got || []).includes(BEAT[id]) ? i + 1 : m), 0), free = Math.min(OPS.length, won * EACH + (won ? 1 : 0)); // 전장에서 이긴 적이 있으면 그 전장의 작전은 모두 열려 있다
    const has = (o) => stars[o.id] || 0, open = (o) => o.no === 0 || o.no < free || !!(has(OPS[o.no - 1]) & 1), skip = Math.min(OPS.length - EACH, won * EACH);
    const todo = OPS.find((o) => o.no >= skip && open(o) && !(has(o) & 1)) || OPS.find((o) => open(o) && !(has(o) & 1)) || OPS.find((o) => (has(o) & 7) !== 7) || null, moons = OPS.filter((o) => has(o) & MOON).length;
    return { open, has, next: todo, all: OPS.reduce((n, o) => n + count(has(o)), 0), cleared: OPS.filter((o) => has(o) & 1).length, moons, dusk: OPS.find((o) => has(o) & 1 && !(has(o) & MOON)) || null /* 다음에 할 깊은 밤 */, lock: (o) => (open(o) ? '' : ko`「${OPS[o.no - 1].name}」 작전을 깨면 열립니다`) };
  }

  /* ---------------- 겉모습 ----------------
     별(need)이나 달(moon)을 모으거나, 모은 파편(cost)으로 연다. 능력에는 영향이 없다 */
  const LOOKS = {
    paint: [
      { id: 'plain', name: ko('기본 도장'), need: 0 }, { id: 'ember', name: ko('노을 주황'), need: 3, color: '#b8501e', plate: '#e08a4a' }, { id: 'moss', name: ko('이끼 초록'), need: 8, color: '#3c6b46', plate: '#7fa878' },
      { id: 'ice', name: ko('서리 하늘'), need: 14, color: '#4f86a8', plate: '#b4dcec' }, { id: 'rose', name: ko('새벽 분홍'), need: 21, color: '#a0476a', plate: '#e59ab4' }, { id: 'dawn', name: ko('등대 황금'), need: 30, color: '#b78a22', plate: '#f4dc92' },
      { id: 'aurora', name: ko('오로라 청록'), need: 39, color: '#17635f', plate: '#8fe6cc' }, { id: 'snow', name: ko('첫눈 하양'), need: 45, color: '#a9bcc6', plate: '#2f6f80' },
      { id: 'night', name: ko('별밤 남색'), moon: 3, color: '#27306e', plate: '#9aa4f0' }, { id: 'moon', name: ko('달빛 은색'), moon: 10, color: '#c9cfdf', plate: '#5a5f8c' },
      { id: 'lacquer', name: ko('옻칠 빨강'), cost: 200, color: '#7d1a20', plate: '#d9a548' }, { id: 'celadon', name: ko('청자 비취'), cost: 300, color: '#7ba596', plate: '#dcecdd' }, { id: 'ink', name: ko('먹빛 검정'), cost: 400, color: '#17191f', plate: '#c9ced9' },
      { id: 'roof', name: ko('단청 초록'), cost: 500, color: '#1b6a55', plate: '#d6562e' }, { id: 'pearl', name: ko('자개 보라'), cost: 800, color: '#2b2046', plate: '#cbb6f2' },
    ],
    sight: [{ id: 'plain', name: ko('기본 조준점'), need: 0 }, { id: 'dot', name: ko('작은 점'), need: 2 }, { id: 'ring', name: ko('둥근 고리'), need: 6 }, { id: 'chevron', name: ko('꺾쇠'), need: 11 }, { id: 'diamond', name: ko('마름모'), need: 18 }, { id: 'lamp', name: ko('등불'), need: 26 }, { id: 'north', name: ko('북쪽 별'), need: 33 }, { id: 'crescent', name: ko('초승달'), moon: 6 }, { id: 'petal', name: ko('꽃잎'), cost: 300 }, { id: 'lattice', name: ko('문살'), cost: 500 }],
    title: [{ id: 'plain', name: ko('새 대원'), need: 0 }, { id: 'scout', name: ko('길잡이'), need: 4 }, { id: 'keeper', name: ko('불지기'), need: 10 }, { id: 'hunter', name: ko('어둠 사냥꾼'), need: 16 }, { id: 'warden', name: ko('등대지기'), need: 24 }, { id: 'first', name: ko('첫불을 되찾은 이'), need: 36 }, { id: 'north', name: ko('북쪽 길을 연 이'), need: 42 }, { id: 'namer', name: ko('등대에 이름을 지은 이'), need: 48 }, { id: 'night', name: ko('긴 밤을 건넌 이'), moon: 16 }, { id: 'keepsake', name: ko('파편을 모으는 이'), cost: 600 }],
  };
  // 저장한 겉모습. 별이 모자라거나 모르는 값이면 기본
  const free = (k, all, moons, own) => (k.cost ? !!own && own.includes(k.id) : k.moon ? k.moon <= (moons || 0) : k.need <= all), look = (kind, id, all, moons, own) => { const k = LOOKS[kind].find((x) => x.id === id); return k && free(k, all, moons, own) ? k : kind === 'title' && !k ? LOOKS.title.filter((x) => free(x, all, moons)).pop() : LOOKS[kind][0]; }; // 칭호는 고르지 않아도 별과 함께 오른다
  // 별과 달이 늘어 새로 고를 수 있게 된 것. a, b 는 앞과 뒤의 progress()
  const opened = (a, b) => Object.keys(LOOKS).flatMap((kind) => LOOKS[kind].filter((k) => !free(k, a.all, a.moons) && free(k, b.all, b.moons)).map((k) => ({ kind, id: k.id, name: k.name })));
  const REWARD = { win: 10, star: 12, per: 8, night: 20, moon: 40 }; // 작전 성공, 새 별 하나, 처치 몇 마리마다 파편 하나, 깊은 밤의 성공, 새 달 하나

  const api = { NIGHT, MOON, power, free, OPS, STARS, LOST, HELP, LOOKS, REWARD, XP, SIGHT, GLOW, EACH, MAPS, DAWN: ICE.LAMPUP.end, byId, state, make, parse, star, earned, count, progress, look, opened, sight, seen, lit, bend, waves };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NF_FPS_OPS = api;
})(typeof window !== 'undefined' ? window : globalThis);
