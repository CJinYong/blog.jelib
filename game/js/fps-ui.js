/* 최전선 — 화면과 조작의 공용 부분: 동작 목록과 키, 소리의 방향 */
(function (root) {
  'use strict';
  /* ---- 동작과 키 ---- */
  // 다른 게임의 키 설정과 섞이지 않게 저장 이름 앞에 fps. 를 붙인다
  function actions(F) {
    const list = [['forward', '앞으로', 'KeyW'], ['back', '뒤로', 'KeyS'], ['left', '왼쪽으로', 'KeyA'], ['right', '오른쪽으로', 'KeyD'], ['jump', '점프', 'Space'], ['dash', '대시', 'KeyF'], ['sprint', '달리기', 'ShiftLeft'],
      ['reload', '장전', 'KeyR'], ['nade', '수류탄', 'KeyG'], ['ult', '궤도 폭격', 'KeyQ'], ['build', '포탑 짓기·강화', 'KeyE']];
    F.WEAPONS.forEach((w, i) => list.push(['w' + (i + 1), w.name, 'Digit' + (i + 1)]));
    F.SHOP.forEach((it, i) => list.push(['shop' + (i + 1), '보급: ' + it.name, 'Key' + 'ZXCV'[i]]));
    list.push(['pause', '일시정지', 'KeyP']);
    return list.map(([id, name, code]) => ({ id: 'fps.' + id, name, code }));
  }
  // 바꿀 수 없는 보조 키. 같은 키를 다른 동작에 주면 그쪽이 우선이다
  const ALT = { ArrowUp: 'forward', ArrowDown: 'back', ArrowLeft: 'left', ArrowRight: 'right', KeyJ: 'fire', Escape: 'pause' };
  function controls(S, F) {
    S.actions(actions(F));
    const down = new Set(), idOf = (code) => { const a = S.action(code); return a ? a.slice(4) : ALT[code] || null; };
    return {
      down, idOf,
      held(id) { for (const c of down) if (idOf(c) === id) return true; return false; },
      name: (id) => S.keyName(S.key('fps.' + id)),
    };
  }

  const api = { actions, controls };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NF_FPS_UI = api;
})(typeof window !== 'undefined' ? window : globalThis);
