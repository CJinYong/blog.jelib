// 싸우던 판 이어하기: 전투 상태(서로 가리키는 객체들)를 글로 바꾸고 되살린다. 화면과 무관해 Node에서 시험한다
(function (root) {
  const node = typeof module !== 'undefined', D = node ? require('./data.js') : root.NF_DATA, S = node ? require('./sim.js') : root.NF_SIM;
  const KEEP = 7 * 864e5, plain = (o) => Array.isArray(o) || Object.getPrototypeOf(o) === Object.prototype;
  // 종족·전장 같은 고정 자료는 내용 대신 이름(경로)만 적는다
  const names = new Map(), statics = new Map();
  (function walk(o, path) { if (!o || typeof o !== 'object' || names.has(o)) return; names.set(o, path); statics.set(path, o); for (const k in o) walk(o[k], path ? path + '.' + k : k); })(D, '');
  // 규칙이 바뀌어 상태의 생김새가 달라졌으면 예전 저장을 쓰지 않는다
  const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
  let mark = ''; const sig = () => mark || (() => { const g = S.createGame({ faction: 'iron', enemy: 'spore', seed: 1 }); return (mark = hash([g, g.sides[0], g.sides[0].hero, g.forts[0]].map((o) => Object.keys(o).join()).join(';'))); })();

  /* 값 하나는 그대로 적거나 한 칸짜리 묶음으로 적는다: [번호] 다른 객체, ["경로"] 고정 자료, [true, "이름"] 숫자로 적을 수 없는 값 */
  const ODD = { u: undefined, i: Infinity, m: -Infinity, n: NaN };
  function pack(g, extra, now) {
    const ids = new Map(), out = [], queue = [], add = (o) => { if (!ids.has(o)) { ids.set(o, ids.size); queue.push(o); } return ids.get(o); };
    const val = (v) => {
      if (v === undefined) return [true, 'u']; if (typeof v === 'number') return Number.isFinite(v) ? v : [true, v !== v ? 'n' : v > 0 ? 'i' : 'm'];
      if (v === null || typeof v !== 'object') return typeof v === 'function' ? null : v;
      return names.has(v) ? [names.get(v)] : plain(v) ? [add(v)] : null;
    };
    add({ g: Object.assign({}, g, { fx: [] }), extra: extra || {} });
    for (let i = 0; i < queue.length; i++) { const o = queue[i]; if (Array.isArray(o)) out.push([1, o.map(val)]); else { const r = {}; for (const k in o) r[k] = val(o[k]); out.push([0, r]); } }
    return JSON.stringify({ v: 1, sig: sig(), at: now || Date.now(), o: out });
  }
  function unpack(raw, now) {
    try {
      const d = JSON.parse(raw); if (!d || d.v !== 1 || d.sig !== sig() || !((now || Date.now()) - d.at < KEEP)) return null;
      const all = d.o.map(([list]) => (list ? [] : {}));
      const val = (v) => {
        if (!Array.isArray(v)) return v; if (v[0] === true) return ODD[v[1]];
        const o = typeof v[0] === 'number' ? all[v[0]] : statics.get(v[0]); if (!o) throw new Error('없는 객체'); return o;
      };
      d.o.forEach(([, body], i) => { for (const k in body) all[i][k] = val(body[k]); });
      const { g, extra } = all[0]; return g.sides.length === 2 && g.sides[0].hero && Number.isFinite(g.t) && !g.over ? { g, extra, at: d.at } : null;
    } catch (e) { return null; }
  }
  const api = { pack, unpack };
  if (node) module.exports = api; else root.NF_LANE_SAVE = api;
})(typeof window !== 'undefined' ? window : globalThis);
