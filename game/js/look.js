/* 화면 질감 공용 모듈: 코드로 만든 주변 환경을 금속·유리에 비춘다 */
(function (root) {
  'use strict';
  const T = root.THREE;
  // palette: { sky, horizon, ground, key, rim } — 전장 분위기에 맞춘 색
  function environment(renderer, palette, before) {
    const p = Object.assign({ sky: '#141a44', horizon: '#6a4fb0', ground: '#15131f', key: '#fff0d8', rim: '#5fd8ff' }, palette);
    const scene = new T.Scene();
    const dome = new T.Mesh(new T.SphereGeometry(50, 24, 16), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false,
      uniforms: { a: { value: new T.Color(p.sky) }, b: { value: new T.Color(p.horizon) }, c: { value: new T.Color(p.ground) } },
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 a; uniform vec3 b; uniform vec3 c; varying vec3 d; void main(){ float y = normalize(d).y; vec3 k = y > 0.0 ? mix(b, a, pow(y, 0.45)) : mix(b * 0.6, c, pow(-y, 0.35)); gl_FragColor = vec4(k, 1.0);\n#include <encodings_fragment>\n}',
    }));
    scene.add(dome);
    const made = [dome];
    // 스튜디오 조명판처럼 또렷한 하이라이트를 만드는 밝은 면
    const panel = (color, power, w, h, x, y, z) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); scene.add(m); made.push(m);
    };
    panel(p.key, 7, 16, 9, -18, 22, 12);
    panel(p.rim, 5, 5, 26, 26, 6, -14);
    panel(p.rim, 2.5, 4, 20, -28, 4, -12);
    panel(p.horizon, 3, 34, 3, 0, 4, 32);
    const gen = new T.PMREMGenerator(renderer), target = gen.fromScene(scene, 0.03);
    if (before) before(); // 만드는 데 쓴 셰이더를 버리기 전에 부른다(남겨 두면 다음 전장에서 다시 준비하지 않는다)
    gen.dispose();
    for (const m of made) { m.geometry.dispose(); m.material.dispose(); }
    return { texture: target.texture, dispose: () => target.dispose() };
  }
  root.NF_LOOK = { environment };
})(window);
