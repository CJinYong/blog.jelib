/* 네온 도심 풍경: 서울의 분위기에서 착안한 오리지널 배경 (한옥 지붕선, 네온 간판, 산 위의 탑). 실제 건물·상표는 쓰지 않는다 */
(function (root) {
  'use strict';
  const T = root.THREE, M = root.NF_MODELS, G = M.G;
  const NEON = ['#ff4fa8', '#4ee1ff', '#ffd24a', '#7dff8a', '#b88aff'];
  const WORDS = ['분식', '서점', '노래방', '찻집', '국밥', '만화방', '꽃집', '빵집', '사진관', '오락실', '떡볶이', '세탁소'];

  function sign(text, color) {
    const c = document.createElement('canvas'); c.width = 96; c.height = 96 * text.length + 32;
    const x = c.getContext('2d');
    x.fillStyle = '#12091f'; x.fillRect(0, 0, c.width, c.height);
    x.strokeStyle = color; x.lineWidth = 7; x.strokeRect(5, 5, c.width - 10, c.height - 10);
    x.fillStyle = color; x.font = '900 68px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    [...text].forEach((ch, i) => x.fillText(ch, 48, 66 + i * 96));
    const tex = new T.CanvasTexture(c); tex.encoding = T.sRGBEncoding;
    const m = new T.Mesh(new T.PlaneGeometry(1.5, 1.5 * c.height / c.width), new T.MeshBasicMaterial({ map: tex, toneMapped: false }));
    return m;
  }

  function create() {
    const group = new T.Group(), parts = [];
    let seed = 41; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const s of [-1, 1]) {
      // 앞줄: 기와지붕 가게
      for (let z = 14, i = 0; z > -148; z -= 9.5, i++) {
        const x = s * 20, h = 3.2 + r() * 1.2, col = NEON[(i + (s > 0 ? 2 : 0)) % NEON.length];
        parts.push([G.box(4.6, h, 7), i % 2 ? '#4a3a52' : '#3a3450', [x, h / 2, z]]);
        // 처마가 들린 지붕
        for (const k of [-1, 1]) parts.push([G.box(3.4, 0.22, 8.4), '#26304a', [x + k * 1.55, h + 0.65, z], [0, 0, -k * 0.34]], [G.box(0.7, 0.2, 8.4), '#31405e', [x + k * 3.35, h + 0.18, z], [0, 0, k * 0.28]]);
        parts.push([G.box(0.45, 0.35, 8.8), '#151a2c', [x, h + 1.25, z]]);
        for (const e of [-4.3, 4.3]) parts.push([G.cone(0.24, 0.7, 5), '#151a2c', [x, h + 1.6, z + e]]);
        parts.push([G.box(0.1, 1.3, 2.2), '#ffcf87', [x - s * 2.33, 1.4, z - 1.6], null, null, true], [G.box(0.1, 1.3, 2.2), '#ffcf87', [x - s * 2.33, 1.4, z + 1.6], null, null, true], [G.box(0.12, 0.12, 6.6), col, [x - s * 2.36, h - 0.35, z], null, null, true]);
        // 청사초롱 느낌의 등불 줄
        for (let k = -3; k <= 3; k += 1.5) parts.push([G.ball(0.2, 0), k % 3 ? '#ff5d6c' : '#4ea0ff', [x - s * 3.4, h - 0.1 - Math.abs(Math.sin(k)) * 0.15, z + k], null, [1, 1.35, 1], true]);
        const word = WORDS[(i * 5 + (s > 0 ? 3 : 0)) % WORDS.length];
        const sg = sign(word, col); sg.position.set(x - s * 3.9, h + 0.9 + word.length * 0.35, z + 3.9); sg.rotation.y = -s * 0.55; group.add(sg);
      }
      // 뒷줄: 불 켜진 고층 건물
      for (let z = 16; z > -156; z -= 8) {
        const h = 9 + r() * 20, x = s * (27 + r() * 5);
        parts.push([G.box(5, h, 6), '#1b1d38', [x, h / 2, z]]);
        for (let y = 5; y < h - 1; y += 1.7) for (let k = -2; k <= 2; k++) if (r() < 0.34) parts.push([G.box(0.06, 0.8, 0.7), r() < 0.7 ? '#ffd98a' : '#8fd8ff', [x - s * 2.53, y, z + k * 1.1], null, null, true]);
        if (r() < 0.4) parts.push([G.oct(0.35), NEON[Math.floor(r() * 5)], [x, h + 0.8, z], null, [1, 2, 1], true]);
      }
    }
    const town = M.merge(parts);
    group.add(new T.Mesh(town.solid, M.solidMat), new T.Mesh(town.glow, M.glowMat));
    // 먼 산과 그 위의 전파탑 (안개에 묻히지 않는 실루엣)
    const flat = (color) => new T.MeshBasicMaterial({ color: new T.Color(color).convertSRGBToLinear(), toneMapped: false, fog: false });
    const hill = (x, z, rad, h, color) => { const m = new T.Mesh(new T.ConeGeometry(rad, h, 9), flat(color)); m.position.set(x, h / 2 - 3, z); group.add(m); };
    hill(-20, -235, 75, 40, '#171634'); hill(70, -250, 110, 34, '#121230'); hill(12, -270, 120, 24, '#0f0f28');
    const bar = (w, h, y, color) => { const m = new T.Mesh(new T.BoxGeometry(w, h, w), flat(color)); m.position.set(-20, y, -233); group.add(m); };
    bar(2.2, 26, 54, '#8d90c8'); bar(6.4, 2.2, 60, '#ff7ad0'); bar(4.6, 1.6, 63.5, '#4ee1ff'); bar(0.7, 14, 74, '#8d90c8'); bar(1.6, 1.6, 82, '#ff5d6c');
    return group;
  }

  root.NF_CITY = { create };
})(window);
