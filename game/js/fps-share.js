/* 성운 전선: 최전선 — 결과 그림: 끝난 판의 장면 위에 등급과 기록을 적어 한 장으로 만든다. 저장하거나 바로 나눌 수 있다
   글의 자리는 화면 없이도 확인한다(시험은 test/fps-share.test.js) */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, { ko } = node ? require('./fps-lang.js') : root.NF_FPS_LANG;
  const W = 1200, H = 630, M = 64, FONT = "system-ui,'Apple SD Gothic Neo','Malgun Gothic',sans-serif";
  const INK = '#ffffff', MUTE = '#c3cbf0', GOLD = '#ffd24a', ALLY = '#4ee1ff', TIER = { SS: '#ffd24a', S: '#ffd24a', A: '#7dffb0', B: '#4ee1ff', C: '#c3cbf0', D: '#c3cbf0' };

  // 글이 폭을 넘으면 글자를 줄인다. 그래도 넘으면 끝을 자른다
  function fit(x, text, size, weight, max, min) {
    for (let s = size; s >= (min || size * 0.6); s -= 1) { x.font = `${weight} ${s}px ${FONT}`; if (x.measureText(text).width <= max) return text; }
    let t = text; while (t.length > 1 && x.measureText(t + '…').width > max) t = t.slice(0, -1); return t + '…';
  }
  function round(x, l, t, w, h, r) { x.beginPath(); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r); x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath(); }
  function star(x, cx, cy, r) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.44 : r; x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.closePath(); }

  /* o: { grade, stars(0~3 | null), title, place, facts: [[이름, 값] …], evos: [이름 …], day }. photo: 배경으로 쓸 그림(없어도 된다) */
  function paint(x, o, photo) {
    x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.fillStyle = '#140d33'; x.fillRect(0, 0, W, H);
    if (photo && photo.width && photo.height) { const k = Math.max(W / photo.width, H / photo.height), w = photo.width * k, h = photo.height * k; x.drawImage(photo, (W - w) / 2, (H - h) / 2, w, h); }
    const side = x.createLinearGradient(0, 0, W * 0.86, 0); side.addColorStop(0, 'rgba(7,8,26,.9)'); side.addColorStop(0.55, 'rgba(7,8,26,.6)'); side.addColorStop(1, 'rgba(7,8,26,0)'); x.fillStyle = side; x.fillRect(0, 0, W, H);
    const low = x.createLinearGradient(0, H - 190, 0, H); low.addColorStop(0, 'rgba(7,8,26,0)'); low.addColorStop(1, 'rgba(7,8,26,.9)'); x.fillStyle = low; x.fillRect(0, H - 190, W, 190);
    // 게임 이름
    x.fillStyle = ALLY; x.font = `800 22px ${FONT}`; x.fillText(ko('성운 전선'), M, 74); x.fillStyle = INK; x.font = `900 44px ${FONT}`; x.fillText(ko('최전선'), M, 122);
    if (o.day) { x.textAlign = 'right'; x.fillStyle = INK; x.font = `600 22px ${FONT}`; x.fillText(o.day, W - M, H - 46); x.textAlign = 'left'; }
    // 등급이나 별
    let left = M; const mid = 272;
    if (o.stars != null) { for (let i = 0; i < 3; i++) { star(x, M + 40 + i * 92, mid - 36, 42); x.fillStyle = i < o.stars ? GOLD : 'rgba(255,255,255,.12)'; x.fill(); x.lineWidth = 4; x.strokeStyle = GOLD; x.stroke(); } left = M + 296; }
    else if (o.grade) { x.fillStyle = TIER[o.grade] || GOLD; x.font = `900 150px ${FONT}`; x.fillText(o.grade, M - 6, mid + 16); left = M + x.measureText(o.grade).width + 26; }
    x.fillStyle = INK; const max = W - M - left - 60; x.fillText(fit(x, o.title, 42, 800, max, 24), left, mid - 34); x.fillStyle = MUTE; x.fillText(fit(x, o.place, 26, 600, max, 18), left, mid + 8);
    // 기록
    const n = Math.min(5, o.facts.length), gap = Math.min(190, (W - M * 2) / n); o.facts.slice(0, n).forEach(([k, v], i) => { const l = M + i * gap; x.fillStyle = MUTE; x.fillText(fit(x, k, 20, 600, gap - 18, 13), l, 366); x.fillStyle = INK; x.fillText(fit(x, String(v), 38, 800, gap - 18, 20), l, 411); });
    // 진화한 무기
    let l = M, t = 482; for (const name of o.evos.slice(0, 6)) { x.font = `700 21px ${FONT}`; const w = x.measureText(name).width + 34; if (l + w > W * 0.8) { l = M; t += 54; if (t > 550) break; } round(x, l, t - 28, w, 42, 10); x.fillStyle = 'rgba(28,34,90,.85)'; x.fill(); x.lineWidth = 2; x.strokeStyle = GOLD; x.stroke(); x.fillStyle = GOLD; x.fillText(name, l + 17, t); l += w + 12; }
  }

  function create(ctx) {
    const { $, toast, shoot } = ctx, nav = root.navigator; let blob = null, url = '', name = '', last = null;
    const file = () => { try { return new root.File([blob], name, { type: 'image/png' }); } catch (e) { return null; } };
    async function draw() {
      let c = last.pic, photo = null; $('bragT').textContent = c ? ko('사진') : ko('결과 그림'); // pic: 사진 찍기에서 온 그림은 그대로 쓴다
      if (!c) { c = root.document.createElement('canvas'); c.width = W; c.height = H; try { photo = shoot(); } catch (e) { /* 배경 없이 만든다 */ } paint(c.getContext('2d'), last, photo); }
      name = `nebula-front-${last.file}.png`; $('bragShare').hidden = $('bragSave').disabled = true; $('bragShare').disabled = true;
      $('bragPic').alt = [last.title, last.place, last.grade, ...last.facts.map((f) => f.join(' '))].filter(Boolean).join(', ');
      blob = await new Promise((ok) => c.toBlob(ok, 'image/png')); if (!blob) return; if (url) root.URL.revokeObjectURL(url); url = root.URL.createObjectURL(blob); $('bragPic').style.aspectRatio = `${c.width}/${c.height}`; $('bragPic').src = url; $('bragSave').disabled = false;
      const f = file(); let can = false; try { can = !!(f && nav.canShare && nav.canShare({ files: [f] })); } catch (e) { /* 나누기를 쓸 수 없다 */ } $('bragShare').hidden = !can; $('bragShare').disabled = !can;
    }
    $('bragShare').onclick = () => { if (!blob) return; nav.share({ files: [file()], title: ko('성운 전선: 최전선'), text: [last.title, last.place].filter(Boolean).join(' · ') }).catch((e) => { if (e && e.name !== 'AbortError') toast(ko('나누지 못했습니다. 그림을 저장해 주세요')); }); };
    $('bragSave').onclick = () => { if (!url) return; const a = root.document.createElement('a'); a.href = url; a.download = name; root.document.body.appendChild(a); a.click(); a.remove(); toast(ko('저장이 시작되지 않으면 그림을 길게 누르거나 오른쪽 단추로 저장하세요')); };
    return { set: (o) => { last = o; }, draw: { brag() { if (last) draw(); } } };
  }
  const api = { W, H, fit, paint, create }; if (node) module.exports = api; else root.NF_FPS_SHARE = api;
})(typeof window !== 'undefined' ? window : globalThis);
