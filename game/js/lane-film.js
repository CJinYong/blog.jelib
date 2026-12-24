/* 성운 전선 — 다시 보기 조작 막대: 재생, 옮기기, 배속, 시점 */
(function (root) {
  'use strict';
  const ko = root.NF_LANG.ko, SPEEDS = [1, 2, 4, 8], JUMP = 10, clock = (n) => { const t = Math.max(0, Math.floor(n / 30)); return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
  const svg = (d) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`, PLAY = svg('M7 4l13 8-13 8z'), HOLD = svg('M8 5v14M16 5v14'), AGAIN = svg('M5 12a7 7 0 1 0 3-5.700M5 4v5h5');
  /* opt: { exit(), jumped(), sound(name), colors() } */
  function create(box, opt) {
    box.innerHTML = `<div class="fr"><button type="button" data-id="play"></button><button type="button" data-id="back" aria-label="${ko`${JUMP}초 뒤로`}">−${JUMP}</button><div class="ft" role="slider" tabindex="0" aria-label="${ko('재생 위치')}" aria-valuemin="0"><div class="fg"></div><i></i><b></b></div><button type="button" data-id="fwd" aria-label="${ko`${JUMP}초 앞으로`}">+${JUMP}</button><output></output></div>
      <div class="fr"><button type="button" data-id="speed" aria-label="${ko('재생 속도')}"></button><div class="fe" role="group" aria-label="${ko('시점')}"><button type="button" data-id="e0"></button><button type="button" data-id="e1"></button><button type="button" data-id="e2">${ko('싸움터')}</button></div><button type="button" data-id="exit">${ko('나가기')}</button></div>`;
    const q = (s) => box.querySelector(s), at = (id) => q(`[data-id=${id}]`), bar = q('.ft'); let f = null, drag = -1;
    const act = {
      play() { if (f.p.done) { jump(0); f.hold = false; } else f.hold = !f.hold; }, back() { jump(f.p.n - JUMP * 30); }, fwd() { jump(f.p.n + JUMP * 30); },
      speed() { f.speed = SPEEDS[(SPEEDS.indexOf(f.speed) + 1) % SPEEDS.length]; }, e0() { f.eye = 0; opt.eye(); }, e1() { f.eye = 1; opt.eye(); }, e2() { f.eye = 2; opt.eye(); }, exit() { opt.exit(); },
    };
    const run = (id) => { if (!f) return; opt.sound('click'); act[id](); draw(); };
    for (const b of box.querySelectorAll('button')) b.onclick = () => run(b.dataset.id);
    function jump(n) { if (f.p.seeking && f.p.goal === n) return; f.p.seek(n); f.ended = false; opt.jumped(); }
    const spot = (e) => { const r = bar.getBoundingClientRect(); return Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * f.p.end); };
    bar.addEventListener('pointerdown', (e) => { if (!f) return; bar.setPointerCapture(e.pointerId); drag = spot(e); draw(); });
    bar.addEventListener('pointermove', (e) => { if (drag >= 0) { drag = spot(e); draw(); } });
    bar.addEventListener('pointerup', () => { if (drag >= 0) { const n = drag; drag = -1; jump(n); draw(); } }); bar.addEventListener('pointercancel', () => { drag = -1; });
    function draw() {
      if (!f) return; const n = drag >= 0 ? drag : f.p.seeking ? f.p.goal : f.p.n, part = f.p.end ? n / f.p.end * 100 : 0, over = f.p.done && !f.p.seeking;
      q('.ft>i').style.width = q('.ft>b').style.left = part + '%'; q('output').textContent = f.p.seeking ? ko('옮기는 중…') : `${clock(n)} / ${clock(f.p.end)}`; bar.setAttribute('aria-valuemax', Math.round(f.p.end / 30)); bar.setAttribute('aria-valuenow', Math.round(n / 30)); bar.setAttribute('aria-valuetext', clock(n));
      const now = over ? 'again' : f.hold ? 'play' : 'hold', b = at('play'); if (b.dataset.now !== now) { b.dataset.now = now; b.innerHTML = over ? AGAIN : f.hold ? PLAY : HOLD; b.setAttribute('aria-label', over ? ko('처음부터 보기') : f.hold ? ko('재생') : ko('일시정지')); }
      at('speed').textContent = f.speed + ko('배속'); for (let i = 0; i < 3; i++) { const on = f.eye === i, e = at('e' + i); e.classList.toggle('on', on); e.setAttribute('aria-pressed', String(on)); }
    }
    return {
      get now() { return f; }, draw, run,
      open(p, rec, names) {
        f = { p, rec, hold: false, speed: 1, eye: 0, ended: false, x: 1600 }; drag = -1; at('e0').textContent = names[0]; at('e1').textContent = names[1]; const c = opt.colors();
        q('.fg').innerHTML = rec.log.filter((e) => e.type !== 'core').map((e) => `<svg class="${e.by === 0 ? 'up' : 'dn'}" style="left:${Math.min(100, e.t * 30 / p.end * 100).toFixed(2)}%" viewBox="0 0 16 16" aria-hidden="true">${root.NF_LANE_REPORT.shape(e.type, 8, 8, e.by === 0 ? c.ally : c.enemy)}</svg>`).join('');
        box.hidden = false; draw(); return f;
      },
      close() { f = null; box.hidden = true; },
      key(e) { // 눌린 키를 썼으면 참
        const c = e.code, on = e.target.closest && e.target.closest('#film button'), id = c === 'Space' ? (on && on.dataset.id !== 'play' ? '' : 'play') : { ArrowLeft: 'back', ArrowRight: 'fwd', ArrowUp: 'speed', Escape: 'exit', Digit1: 'e0', Digit2: 'e1', Digit3: 'e2', Numpad1: 'e0', Numpad2: 'e1', Numpad3: 'e2' }[c];
        if (!id) return false; e.preventDefault(); run(id); return true;
      },
    };
  }
  root.NF_LANE_FILM = { create, clock };
})(window);
