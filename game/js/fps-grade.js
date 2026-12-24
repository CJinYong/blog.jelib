/* 최전선 — 자동 화질의 단계 고르기. 화면과 무관하며 Node에서도 실행된다.
   점 배율부터 조금씩 바꾸고, 그걸로 모자랄 때만 그림자·반사·빛 번짐을 끄거나 켠다. 올렸다가 다시 내린 단계는 한참 동안 다시 시도하지 않아 오르내림이 되풀이되지 않는다 */
(function (root) {
  'use strict';
  const FRAME = 1000 / 60;
  // o: { touch 휴대폰인지, dpr 기기의 점 배율, at 지난번에 쓰던 단계 }. steps 는 낮은 것부터. high 는 그림자·반사·빛 번짐이 있는 단계
  function create(o) {
    const base = Math.min(o.touch ? 1.5 : 2, Math.max(0.5, o.dpr || 1)), low = Math.min(base, Math.max(0.75, base * 0.6)), n = base > 1.2 ? 4 : 3, round = (v) => Math.round(v * 100) / 100;
    const steps = [0.7, 0.85, 1].map((k) => ({ high: false, dpr: round(Math.min(base, k)) })).concat(Array.from({ length: n }, (_, i) => ({ high: true, dpr: round(low * Math.pow(base / low, i / (n - 1))) })));
    const top = steps.length - 1, edge = steps.findIndex((s) => s.high), fails = steps.map(() => 0), until = steps.map(() => 0);
    // 휴대폰은 그림자·반사·빛 번짐이 없는 단계에서 시작한다. 여유가 있으면 첫 장면을 재어 보고(start), 또는 첫 화면이나 카드를 고르는 동안 올라간다. 위에서 시작하면 느린 휴대폰은 두 갈래의 셰이더를 모두 기다려야 한다
    let at = Number.isInteger(o.at) && o.at >= 0 && o.at <= top ? o.at : o.touch ? edge - 1 : top, t = 0, hold = 2, sum = 0, count = 0, good = 0;
    // 다른 단계로 가면 부담이 몇 배가 될지. 점 수에 비례하지 않는 몫(모양, 그림자)이 있고, 위 갈래는 점마다 더 무겁다
    const weigh = (s) => (s.high ? 0.35 + 1 * s.dpr * s.dpr : 0.15 + 0.55 * s.dpr * s.dpr), ratio = (i) => weigh(steps[i]) / weigh(steps[at]);
    const api = {
      steps, edge, top,
      get at() { return at; }, get step() { return steps[at]; },
      // 약한 기기: 아직 아무것도 재지 않았을 때 가벼운 갈래에서 시작한다. 지난번에 쓰던 단계가 있으면 그것을 믿는다
      humble() { if (!(Number.isInteger(o.at) && o.at >= 0 && o.at <= top)) at = Math.min(at, edge - 1); return at; },
      // 단계를 정한다. 바꾼 직후 잠깐은 재지 않는다
      set(i) { i = Math.max(0, Math.min(top, i)); if (i < at) { fails[at]++; until[at] = t + 30 * Math.pow(2, Math.min(4, fails[at])); } at = i; hold = t + 1.5; sum = count = good = 0; },
      // 처음 한 장면을 그리는 데 걸린 시간(ms)으로 시작할 단계를 고른다. 자바스크립트와 그래픽이 겹치지 않고 잰 값이라 실제보다 넉넉하다
      // 갈래를 올리는 것은 여유가 뚜렷할 때 바로 위 첫 단계까지만 한다. 그 위는 놀면서 재어 본 뒤에 올린다
      start(cost) { const room = o.touch ? 11 : 14; let i = at; if (i === edge - 1 && cost * ratio(edge) <= room) i = edge; while (i > 0 && cost * ratio(i) > room) i--; at = i; hold = t + 2; return at; },
      /* 매 장면 부른다. dt: 지난 장면부터의 시간(초), fight: 전투 중인지(첫 화면은 일부러 느리게 그리므로 부담만 본다), load: { cpu, gpu } 최근에 잰 시간(ms). 모르면 0
         옮기고 싶은 단계를 돌려준다. 옮길지는 부른 쪽이 정하고 set 으로 알린다 */
      tick(dt, fight, load) {
        if (dt > 0.25) { sum = count = 0; return at; } // 멈췄다 돌아온 순간은 재지 않는다
        t += dt; if (t < hold) return at; sum += dt; count++; if (sum < 1.2) return at;
        const avg = sum / count * 1000, cpu = load.cpu || 0, gpu = load.gpu || 0, busy = gpu ? Math.max(cpu, gpu) : 0; sum = count = 0;
        // 화면이 스스로 느리게 도는 것(절전 모드)과 힘이 부치는 것을 가른다
        if (fight ? avg > 19.5 && !(busy && busy < 12) : busy > 26) { good = 0; if (steps[at].high && busy && cpu > 13 && gpu < 9) return edge - 1; return Math.max(0, at - (avg > 32 && fight || busy > 40 ? 2 : 1)); }
        const ok = busy ? busy * (at < top ? ratio(at + 1) : 1) < 12.5 : fight && avg < FRAME + 1.3;
        good = ok ? good + 1 : 0; if (at < top && good >= (busy ? (fight ? 5 : 3) : 12) && t > until[at + 1]) return at + 1;
        return at;
      },
    };
    return api;
  }
  /* 그래픽 장치의 이름만 보고도 고화질이 무리인 기기인가: 그래픽 칩 없이 도는 것(가상 컴퓨터, 하드웨어 가속을 끈 브라우저)과 오래된 내장 그래픽.
     모르는 이름은 약하다고 보지 않는다. 틀려도 첫 장면을 재어 본 뒤 올라가므로 화질이 묶이지는 않는다 */
  const weak = (name) => /swiftshader|llvmpipe|softpipe|basic render|software/i.test(name || '') || /intel.{0,12}\b(gma|hd graphics)\b/i.test(name || '');
  const api = { create, weak };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NF_GRADE = api;
})(typeof window !== 'undefined' ? window : globalThis);
