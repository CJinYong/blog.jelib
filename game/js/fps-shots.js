/* 최전선 — 총성과 손에 잡히는 소리. 무기마다 [때리는 소리 + 몸통 + 꼬리 + 쇳소리]를 다르게 쌓고, 장전은 손동작의 단계마다 소리를 낸다.
   음이 있는 소리(머리 명중, 레벨, 과부하…)는 지금 흐르는 곡의 으뜸음에 맞춘다. audio.js 의 add 로 1인칭에만 더하므로 전략 게임의 소리는 그대로다 */
(function (root, make) { const api = make(root); if (typeof module !== 'undefined' && module.exports) module.exports = api; else { root.NF_FPS_SHOTS = api; if (root.NF_AUDIO) api.attach(root.NF_AUDIO); } })(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';
  const state = { left: 1, key: () => (root.NF_FPS_SOUND ? root.NF_FPS_SOUND.key : 2) }; // left: 탄창에 남은 비율. 끝으로 갈수록 노리쇠 소리가 높아진다
  const f = (n) => 440 * Math.pow(2, (60 + state.key() + n - 69) / 12); // 곡의 으뜸음에서 n 반음 위
  const clank = (k, at, low, v) => { k.sweep(0.03, 0.12 * v, 4200, 2200, 'highpass', at); k.tone(low * 2.76, 0.05, 'square', 0.03 * v, 0.8, at); k.tone(low, 0.06, 'triangle', 0.1 * v, 0.6, at); k.tone(low * 5.4, 0.035, 'sine', 0.045 * v, 0.9, at + 0.004); };
  // [소리, 크기, 음을 흔들지 않음]
  const VOICES = {
    /* 소총: 가볍고 마른 소리. 두 갈래를 번갈아 내어 연사에 박자가 생긴다 */
    rifle: [(k) => { k.sweep(0.026, 0.32, 6000, 2600, 'highpass'); k.noise(0.055, 0.25, 4200); k.tone(196, 0.07, 'triangle', 0.26, 0.36); k.sweep(0.13, 0.06, 2000, 620); k.tone(1500 + 900 * (1 - state.left), 0.016, 'square', 0.022 + 0.03 * Math.max(0, 0.3 - state.left), 0.7, 0.048); }, 2.8],
    rifleb: [(k) => { k.sweep(0.024, 0.28, 5200, 2300, 'highpass'); k.noise(0.05, 0.22, 3700); k.tone(174, 0.065, 'triangle', 0.24, 0.38); k.sweep(0.11, 0.05, 1700, 560); k.tone(1300 + 900 * (1 - state.left), 0.016, 'square', 0.02 + 0.03 * Math.max(0, 0.3 - state.left), 0.7, 0.048); }, 3],
    /* 산탄총: 넓게 터지고, 당겼다 미는 펌프가 뒤따른다 */
    shotgun: [(k) => { k.sweep(0.05, 0.36, 5200, 1700, 'highpass'); k.noise(0.13, 0.5, 2600); k.noise(0.3, 0.3, 900); k.tone(132, 0.26, 'triangle', 0.5, 0.26); k.sweep(0.6, 0.11, 1300, 200); clank(k, 0.17, 190, 0.8); clank(k, 0.37, 250, 1); }, 1.15],
    /* 레일건: 찢는 소리와 깊은 울림, 식어 가는 긴 꼬리 */
    rail: [(k) => { k.sweep(0.03, 0.42, 9000, 4200, 'highpass'); k.tone(3100, 0.34, 'sawtooth', 0.11, 0.045); k.tone(1500, 0.2, 'square', 0.05, 0.05); k.tone(84, 0.6, 'triangle', 0.62, 0.34); k.tone(168, 0.3, 'sawtooth', 0.12, 0.3); k.sweep(1.1, 0.13, 5200, 260, 'bandpass', 0.02); k.sweep(0.5, 0.05, 2600, 6800, 'highpass', 0.36, 0.2); k.tone(1244, 0.8, 'sine', 0.03, 0.97, 0.06); k.tone(1866, 0.6, 'sine', 0.018, 0.96, 0.06); }, 1],
    /* 발사기: 통이 울리고 불꽃이 멀어진다 */
    rocket: [(k) => { k.noise(0.05, 0.34, 2400); k.tone(74, 0.34, 'triangle', 0.6, 0.42); k.tone(310, 0.07, 'square', 0.07, 0.5); k.sweep(0.7, 0.3, 360, 2600, 'bandpass', 0.02, 0.06); k.sweep(0.9, 0.08, 1800, 300, 'bandpass', 0.12); k.tone(140, 0.45, 'sawtooth', 0.06, 2.3, 0.02); }, 1.1],
    /* 전격총: 지직거리는 방전. 두 음을 오간다 */
    arc: [(k) => { k.sweep(0.03, 0.22, 7600, 3800, 'highpass'); k.tone(1480, 0.1, 'sawtooth', 0.085, 0.34); k.tone(2960, 0.05, 'square', 0.03, 0.5); k.tone(118, 0.11, 'sawtooth', 0.16, 0.7); k.sweep(0.05, 0.12, 5200, 2600, 'bandpass', 0.05); k.sweep(0.04, 0.08, 4200, 6200, 'bandpass', 0.11); }, 2.1],
    arcb: [(k) => { k.sweep(0.03, 0.2, 7000, 3400, 'highpass'); k.tone(1110, 0.11, 'sawtooth', 0.085, 0.4); k.tone(2220, 0.06, 'square', 0.03, 0.5); k.tone(98, 0.12, 'sawtooth', 0.16, 0.7); k.sweep(0.06, 0.12, 3800, 6000, 'bandpass', 0.06); }, 1.9],
    /* 중력닻: 빨아들였다가 밀어낸다 */
    anchor: [(k) => { k.sweep(0.11, 0.24, 500, 3400, 'bandpass', 0, 0.09); k.noise(0.05, 0.2, 1500, 0.09); k.tone(58, 0.55, 'triangle', 0.55, 0.7, 0.08); k.tone(330, 0.5, 'sine', 0.2, 0.16, 0.08); k.tone(660, 0.36, 'sine', 0.06, 0.25, 0.09); k.sweep(0.6, 0.14, 2200, 160, 'bandpass', 0.1); }, 0.75],

    /* 진화한 무기: 본래 총성 위에 얹는 한 겹. 이름은 진화의 이름과 같다 */
    rifle_twin: [(k) => { k.sweep(0.024, 0.2, 4600, 2200, 'highpass', 0.024); k.tone(150, 0.07, 'triangle', 0.2, 0.4, 0.024); }, 2.2],
    rifle_bounce: [(k) => { k.tone(f(24), 0.14, 'triangle', 0.05, 0, 0.012); k.tone(f(31), 0.12, 'sine', 0.035, 0, 0.05); k.tone(f(36), 0.1, 'sine', 0.02, 0, 0.09); }, 1.6, true],
    shotgun_flame: [(k) => { k.sweep(0.5, 0.24, 500, 2200, 'bandpass', 0.02, 0.05); k.noise(0.45, 0.18, 700, 0.03); }, 3.2],
    shotgun_slug: [(k) => { k.tone(62, 0.38, 'triangle', 0.42, 0.42); k.sweep(0.03, 0.16, 7000, 3600, 'highpass'); k.sweep(0.9, 0.08, 900, 140); }, 1.1],
    rail_fork: [(k) => { k.tone(2350, 0.26, 'sawtooth', 0.055, 0.05, 0.022); k.tone(3900, 0.22, 'sawtooth', 0.04, 0.045, 0.044); }, 2.6],
    rail_burst: [(k) => { k.noise(0.3, 0.24, 950, 0.07); k.tone(70, 0.4, 'triangle', 0.32, 0.4, 0.07); }, 1.1],
    rocket_split: [(k) => { for (const d of [0.02, 0.07, 0.12]) { k.noise(0.04, 0.2, 2600, d); k.tone(300 + d * 900, 0.06, 'square', 0.05, 0.5, d); } }, 2.6],
    rocket_pull: [(k) => { k.sweep(0.36, 0.22, 3000, 300, 'bandpass', 0, 0.24); k.tone(88, 0.5, 'sine', 0.24, 1.6); }, 1.2],
    arc_storm: [(k) => { k.noise(0.3, 0.16, 480, 0.02); k.tone(56, 0.28, 'triangle', 0.2, 0.7); }, 1.1],
    arc_lance: [(k) => { k.sweep(0.05, 0.18, 9000, 5000, 'highpass'); k.tone(f(19), 0.2, 'sawtooth', 0.045, 0.5); }, 2, true],
    anchor_horizon: [(k) => { k.tone(44, 1.1, 'sine', 0.36, 0.8, 0.05); k.tone(f(-5), 0.9, 'sine', 0.08, 0, 0.1); }, 1, true],
    anchor_twin: [(k) => { k.sweep(0.1, 0.16, 500, 3000, 'bandpass', 0.13, 0.08); k.tone(74, 0.45, 'triangle', 0.32, 0.7, 0.15); k.tone(415, 0.4, 'sine', 0.13, 0.16, 0.15); }, 1],

    /* 명중: 무기마다 다른 감촉 */
    hit: [(k) => { k.sweep(0.016, 0.13, 5200, 3200, 'highpass'); k.tone(1250, 0.03, 'triangle', 0.075, 0.6); }, 2.6],
    hitshot: [(k) => { k.noise(0.05, 0.22, 2300); k.tone(210, 0.08, 'triangle', 0.2, 0.45); k.tone(980, 0.03, 'square', 0.025, 0.6); }, 1.7],
    hitrail: [(k) => { k.sweep(0.04, 0.2, 6800, 2600, 'highpass', 0.03); k.tone(2350, 0.14, 'triangle', 0.06, 0.42, 0.03); k.tone(150, 0.16, 'triangle', 0.24, 0.5, 0.02); }, 0.85],
    hitarc: [(k) => { k.sweep(0.05, 0.12, 6200, 4000, 'bandpass'); k.tone(1900, 0.045, 'sawtooth', 0.035, 1.5); }, 3],
    head: [(k) => { k.sweep(0.014, 0.12, 7000, 5000, 'highpass'); k.tone(f(24), 0.13, 'triangle', 0.13); k.tone(f(31), 0.09, 'sine', 0.05, 0, 0.012); }, 1.4, true],
    /* 처치: 보통, 머리, 탄창의 마지막 한 발, 웨이브의 마지막 적 */
    down: [(k) => { k.tone(140, 0.12, 'triangle', 0.24, 0.4); k.noise(0.07, 0.14, 1700); k.tone(f(12), 0.09, 'triangle', 0.07, 0, 0.03); }, 1.35, true],
    downhead: [(k) => { k.tone(120, 0.16, 'triangle', 0.26, 0.4); k.sweep(0.05, 0.14, 7200, 3200, 'highpass', 0.02); k.tone(f(19), 0.12, 'triangle', 0.12, 0, 0.02); k.tone(f(24), 0.3, 'triangle', 0.14, 0, 0.085); k.tone(f(36), 0.26, 'sine', 0.05, 0, 0.09); }, 0.85, true],
    downlast: [(k) => { k.tone(78, 0.42, 'triangle', 0.42, 0.45); k.sweep(0.05, 0.2, 5200, 1800, 'highpass'); for (const [n, d, v] of [[0, 0.03, 0.09], [7, 0.03, 0.09], [12, 0.1, 0.12], [19, 0.17, 0.1]]) k.tone(f(n), 0.5, 'triangle', v, 0, d); k.sweep(0.5, 0.05, 3000, 7600, 'highpass', 0.08, 0.12); }, 0.85, true],
    downend: [(k) => { k.tone(66, 0.6, 'triangle', 0.45, 0.4); k.noise(0.2, 0.2, 1300); for (const [n, d, v] of [[7, 0.05, 0.09], [12, 0.13, 0.11], [19, 0.21, 0.11], [24, 0.33, 0.1]]) k.tone(f(n), 0.7, 'triangle', v, 0, d); }, 0.75, true],

    /* 장전: 손동작의 단계마다. 마지막 '철컥'이 가장 또렷하다 */
    reload: [(k) => { k.sweep(0.09, 0.07, 900, 1900, 'bandpass', 0, 0.03); }, 2],
    magout: [(k) => { k.sweep(0.03, 0.14, 3000, 1700, 'highpass'); k.tone(240, 0.04, 'square', 0.04, 0.6); k.sweep(0.12, 0.07, 1500, 700, 'bandpass', 0.03); }, 2],
    magin: [(k) => { k.sweep(0.06, 0.08, 900, 2200, 'bandpass'); clank(k, 0.055, 170, 0.8); }, 1.6],
    shell: [(k) => { k.sweep(0.05, 0.09, 1400, 2600, 'bandpass'); k.tone(520, 0.04, 'triangle', 0.1, 0.7, 0.045); k.sweep(0.02, 0.12, 3600, 2600, 'highpass', 0.05); }, 1.8],
    rackback: [(k) => { k.sweep(0.05, 0.13, 2000, 3600, 'bandpass'); k.tone(420, 0.04, 'square', 0.035, 1.3, 0.02); }, 3],
    rack: [(k) => { clank(k, 0, 230, 1.15); k.tone(92, 0.09, 'triangle', 0.22, 0.6); k.sweep(0.02, 0.13, 5600, 4200, 'highpass', 0.045); }, 2.4],
    rackheavy: [(k) => { clank(k, 0, 150, 1.35); k.tone(62, 0.16, 'triangle', 0.36, 0.6); k.sweep(0.03, 0.15, 4200, 3000, 'highpass', 0.06); k.sweep(0.25, 0.05, 1600, 500, 'bandpass', 0.05); }, 1.6],
    slide: [(k) => { k.sweep(0.2, 0.12, 500, 1300, 'bandpass', 0, 0.1); k.tone(130, 0.18, 'triangle', 0.08, 1.4); }, 1.7],
    charge0: [(k) => { k.tone(280, 0.26, 'sawtooth', 0.045, 3.4); k.tone(560, 0.26, 'sine', 0.05, 3.4); }, 1.7],
    cellin: [(k) => { clank(k, 0, 260, 0.7); k.sweep(0.12, 0.08, 3000, 6500, 'bandpass', 0.03); }, 2.2],
    // 큰 무기가 다시 쏠 준비가 됐을 때, 다 쓴 탄창으로 당겼을 때
    ready: [(k) => { k.tone(760, 0.03, 'square', 0.03, 1.2); k.sweep(0.025, 0.08, 4200, 3000, 'highpass'); }, 3.2],
    empty: [(k) => { k.sweep(0.022, 0.2, 3600, 2400, 'highpass'); k.tone(205, 0.035, 'square', 0.06, 0.7); k.tone(150, 0.04, 'triangle', 0.1, 0.7, 0.03); }, 2.2],
    casing: [(k) => { for (const [d, v] of [[0, 1], [0.07, 0.6], [0.115, 0.35]]) k.tone(4300, 0.03, 'sine', 0.028 * v, 0.96, d); }, 1.3],
    hull: [(k) => { for (const [d, v] of [[0, 1], [0.1, 0.6], [0.16, 0.4]]) { k.tone(720, 0.035, 'triangle', 0.045 * v, 0.8, d); k.sweep(0.015, 0.03 * v, 2600, 1800, 'bandpass', d); } }, 1.3],
    // 무기를 꺼낼 때: 가벼운 총은 짧고 높게, 큰 총은 무겁게
    swap0: [(k) => { k.sweep(0.07, 0.09, 1100, 2800, 'bandpass'); clank(k, 0.09, 260, 0.55); }, 1.5], swap1: [(k) => { k.sweep(0.09, 0.1, 700, 1900, 'bandpass'); clank(k, 0.11, 180, 0.8); }, 1.5], swap2: [(k) => { k.sweep(0.1, 0.1, 600, 1700, 'bandpass'); clank(k, 0.12, 150, 0.8); k.tone(420, 0.3, 'sine', 0.04, 2.6, 0.08); }, 1.4],
    swap3: [(k) => { k.sweep(0.12, 0.11, 400, 1200, 'bandpass'); clank(k, 0.14, 120, 1); k.tone(70, 0.14, 'triangle', 0.2, 0.7, 0.14); }, 1.4], swap4: [(k) => { k.sweep(0.07, 0.08, 1400, 3400, 'bandpass'); k.tone(620, 0.12, 'sawtooth', 0.035, 2.2, 0.06); k.sweep(0.05, 0.08, 4800, 6500, 'bandpass', 0.12); }, 2], swap5: [(k) => { k.sweep(0.16, 0.12, 2200, 500, 'bandpass'); k.tone(150, 0.28, 'sine', 0.14, 0.6, 0.06); clank(k, 0.13, 140, 0.6); }, 1.3],

    /* 폭격: 표시음과 떨어지는 휘파람, 그리고 땅을 뒤집는 한 방 */
    mark: [(k) => { for (const d of [0, 0.12]) k.tone(f(24), 0.07, 'square', 0.04, 0, d); k.tone(2300, 1, 'sine', 0.05, 0.26, 0.06); k.sweep(0.95, 0.12, 900, 3800, 'bandpass', 0.06, 0.8); }, 1, true],
    strike: [(k) => { k.sweep(0.07, 0.4, 6200, 1400, 'highpass'); k.noise(0.35, 0.5, 1700); k.tone(54, 1.2, 'triangle', 0.7, 0.5); k.tone(108, 0.5, 'triangle', 0.4, 0.3); k.sweep(1.7, 0.24, 900, 90, 'lowpass', 0.03); k.sweep(0.8, 0.09, 2600, 700, 'bandpass', 0.12); }, 0.9],
    blast: [(k) => { k.sweep(0.05, 0.24, 4600, 1500, 'highpass'); k.tone(92, 0.5, 'triangle', 0.44, 0.3); k.noise(0.34, 0.32, 1300); k.sweep(1, 0.13, 800, 110); k.sweep(0.5, 0.04, 2400, 900, 'bandpass', 0.09); }, 1.05],
    /* 과부하가 걸리고 풀릴 때, 레벨이 오를 때 */
    over: [(k) => { k.sweep(0.42, 0.15, 500, 5200, 'bandpass', 0, 0.3); for (const [n, d] of [[0, 0], [7, 0.09], [12, 0.18], [19, 0.27], [24, 0.36]]) k.tone(f(n), 0.24, 'sawtooth', 0.05, 0, d); k.tone(70, 0.5, 'triangle', 0.4, 0.6, 0.36); k.sweep(0.05, 0.18, 6000, 3000, 'highpass', 0.36); }, 0.6, true],
    overend: [(k) => { k.tone(f(12), 0.4, 'sawtooth', 0.045, 0.5); k.tone(f(7), 0.4, 'triangle', 0.06, 0.5); k.sweep(0.45, 0.08, 3600, 500, 'bandpass'); }, 1, true],
    level: [(k) => { [0, 7, 12, 19, 24].forEach((n, i) => { k.tone(f(n + 12), 0.26, 'triangle', 0.1, 0, i * 0.07); k.tone(f(n + 24), 0.2, 'sine', 0.03, 0, i * 0.07); }); k.sweep(0.7, 0.045, 4200, 8000, 'highpass', 0.1, 0.3); k.tone(98, 0.3, 'triangle', 0.18, 0.7); }, 0.8, true],
    banner: [(k) => { k.tone(f(0), 0.2, 'triangle', 0.09); k.tone(f(7), 0.3, 'triangle', 0.09, 0, 0.13); k.sweep(0.2, 0.05, 1400, 3200, 'bandpass'); }, 1, true],
    /* 다쳤을 때와 위험한 체력: 휴대폰 스피커에서도 들리게 가운데 음을 섞는다 */
    hurt: [(k) => { k.tone(96, 0.2, 'sawtooth', 0.18, 0.55); k.noise(0.07, 0.2, 1500); k.tone(430, 0.09, 'triangle', 0.1, 0.5); }, 1.6],
    lowhp: [(k) => { for (const [d, v] of [[0, 1], [0.2, 0.75]]) { k.tone(60, 0.15, 'sine', 0.3 * v, 0.7, d); k.tone(560, 0.11, 'triangle', 0.15 * v, 0.7, d); k.sweep(0.07, 0.16 * v, 900, 420, 'bandpass', d); /* 낮은 소리가 안 나는 휴대폰에서도 들리게 */ } }],
    // 사진 찍기: 셔터가 열리고 닫힌다
    shutter: [(k) => { k.sweep(0.02, 0.24, 5200, 2600, 'highpass'); clank(k, 0.004, 420, 0.5); k.sweep(0.03, 0.2, 3800, 1900, 'highpass', 0.085); clank(k, 0.09, 300, 0.5); }, 2, true],
    pickup: [(k) => { [12, 19, 24].forEach((n, i) => k.tone(f(n), 0.12, 'sine', 0.1, 0, i * 0.05)); }, 1, true],
  };
  // 한도를 넘어도 늘 나야 하는 소리
  const ALWAYS = ['rifle', 'rifleb', 'shotgun', 'rail', 'rocket', 'arc', 'arcb', 'anchor', 'downhead', 'downlast', 'downend', 'rack', 'rackheavy', 'empty', 'hurt', 'warn', 'lowhp', 'shieldbreak', 'roar', 'mark', 'strike', 'over', 'level', 'banner', 'digwarn', 'ventwarn', 'icewarn', 'icecut'];
  return { VOICES, ALWAYS, MAX: 46, state, attach(A) { for (const k in VOICES) A.add(k, VOICES[k][0], VOICES[k][1] || 1, !!VOICES[k][2]); if (A.setVoices) A.setVoices(this.MAX, ALWAYS); if (A.setCeiling) A.setCeiling(0.94); } };
});
