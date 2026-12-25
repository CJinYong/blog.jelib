/* 성운 전선: 최전선 — 기록 옮기기: 이 기기의 기록을 글 한 줄로 만들고, 다른 기기에서 되살린다.
   서버가 없으므로 사람이 복사해 옮긴다. 글이 잘리거나 바뀌면 받지 않는다 */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, { ko } = node ? require('./fps-lang.js') : root.NF_FPS_LANG, META = node ? require('./fps-meta.js') : root.NF_META;
  // 옮기는 것: 성장과 별, 통산 기록, 최고 기록, 이미 본 장면과 귀띔. 설정은 기기마다 달라 옮기지 않는다
  const KEYS = { m: 'nf_meta', t: 'nf_total', b: 'nf_fps_best', s: 'nf_fps_score', c: 'nf_scenes', h: 'nf_hints', o: 'nf_opening' }, HEAD = 'NF1', MAX = 60000;
  const enc = (t) => { const u = new TextEncoder().encode(t); let s = ''; for (let i = 0; i < u.length; i += 4096) s += String.fromCharCode.apply(null, u.subarray(i, i + 4096)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const dec = (t) => { const s = atob(t.replace(/-/g, '+').replace(/_/g, '/')), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new TextDecoder('utf-8', { fatal: true }).decode(u); };
  const sum = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };

  function pack(store) { const o = {}; for (const k in KEYS) { const v = store.get(KEYS[k]); if (typeof v === 'string' && v) o[k] = v; } const body = enc(JSON.stringify(o)); return `${HEAD}.${body}.${sum(body)}`; }
  // 붙여 넣으며 끼어든 빈칸과 줄바꿈은 버린다. { data } 또는 { why }
  function unpack(text) {
    const t = String(text || '').replace(/[\s\u200b-\u200d\ufeff]/g, ''); if (!t) return { why: 'empty' }; if (t.length > MAX) return { why: 'broken' };
    const m = /^NF(\d+)\.([\w-]+)\.([0-9a-z]+)$/.exec(t); if (!m) return { why: 'broken' }; if (m[1] !== '1') return { why: 'newer' }; if (sum(m[2]) !== m[3]) return { why: 'broken' };
    try { const o = JSON.parse(dec(m[2])), data = {}; for (const k in KEYS) if (Object.prototype.hasOwnProperty.call(o, k) && typeof o[k] === 'string') data[KEYS[k]] = o[k]; for (const k of ['nf_meta', 'nf_total']) if (data[k]) JSON.parse(data[k]); return Object.keys(data).length ? { data } : { why: 'none' }; } catch (e) { return { why: 'broken' }; }
  }
  // 되살린다. 옮겨 온 쪽에 없는 것은 이쪽에서도 비운다: 두 기록이 섞이지 않게
  function restore(store, data) { let ok = true; for (const k of Object.values(KEYS)) ok = store.set(k, data[k] || '') && ok; return ok; }

  function create(ctx) {
    const { $, store, F, num, line } = ctx; let got = null;
    const parse = (v) => { try { return JSON.parse(v || 'null'); } catch (e) { return null; } };
    const tell = (meta, total) => { const p = META.load(meta), t = F.totals(parse(total)); let stars = 0; for (const b of Object.values(p.ops)) for (const bit of [1, 2, 4]) if (b & bit) stars++; const moons = Object.values(p.ops).filter((b) => b & 8).length; return line(ko`별 ${stars}개`, moons && ko`달 ${moons}개`, ko`파편 ${num(p.shards)}`, ko`출격 ${num(t.games)}번`, ko`업적 ${t.got.length}개`); };
    const say = (text, bad) => { $('moveSay').textContent = text; $('moveSay').classList.toggle('bad', !!bad); };
    function look() {
      const r = unpack($('moveIn').value); got = r.data || null; $('moveGo').disabled = !got; $('moveGo').textContent = ko('이 기록으로 바꾸기');
      if (got) say(ko`옮겨 올 기록: ${tell(got.nf_meta, got.nf_total)}. 이 기기의 기록은 사라집니다.`); else say(r.why === 'empty' ? '' : r.why === 'newer' ? ko('더 새로운 판에서 만든 글입니다. 이 게임을 새로 고친 뒤 다시 해 보세요') : r.why === 'none' ? ko('이 글에는 기록이 들어 있지 않습니다') : ko('글이 잘렸거나 바뀌었습니다. 처음부터 끝까지 다시 복사해 주세요'), r.why !== 'empty');
    }
    $('moveIn').addEventListener('input', look);
    $('moveCopy').onclick = async () => { const box = $('moveOut'); let ok = false; try { await navigator.clipboard.writeText(box.value); ok = true; } catch (e) { box.focus(); box.select(); try { ok = document.execCommand('copy'); } catch (_) { /* 아래에서 알린다 */ } } ctx.toast(ok ? ko('복사했습니다. 옮길 기기에서 이 화면을 열어 붙여 넣으세요') : ko('복사하지 못했습니다. 글을 길게 눌러 직접 복사해 주세요')); };
    $('moveGo').onclick = () => { if (!got) return; if (!restore(store, got)) { say(ko('이 브라우저가 저장을 막고 있어 기록을 옮기지 못했습니다'), true); return; } ctx.done(); };
    return { draw: { move() { $('moveIn').placeholder = ko('복사한 글을 여기에 붙여 넣으세요'); $('moveNow').textContent = tell(store.get('nf_meta'), store.get('nf_total')); $('moveOut').value = pack(store); $('moveIn').value = ''; look(); } } };
  }
  const api = { KEYS, pack, unpack, restore, create }; if (node) module.exports = api; else root.NF_FPS_MOVE = api;
})(typeof window !== 'undefined' ? window : globalThis);
