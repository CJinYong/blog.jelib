/* 가벼운 블룸(빛 번짐): 장면 → 밝은 부분 추출 → 흐림 → 합성 */
(function (root) {
  'use strict';
  const T = root.THREE;
  const vert = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const pass = (frag, uniforms) => new T.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
  function create(renderer, opt) {
    const cut = (opt && opt.threshold) || 0.68, amount = (opt && opt.strength) || 0.75;
    const gl2 = renderer.capabilities.isWebGL2;
    const Main = gl2 && T.WebGLMultisampleRenderTarget ? T.WebGLMultisampleRenderTarget : T.WebGLRenderTarget;
    const main = new Main(4, 4), a = new T.WebGLRenderTarget(4, 4, { depthBuffer: false }), b = a.clone();
    main.texture.encoding = T.sRGBEncoding; // 화면에 직접 그릴 때와 같은 색을 유지
    const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new T.Scene();
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad);
    const bright = pass('uniform sampler2D t; uniform float cut; varying vec2 v; void main(){ vec3 c = texture2D(t, v).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(cut, 1.0, l), 1.0); }', { t: { value: null }, cut: { value: cut } });
    const blur = pass('uniform sampler2D t; uniform vec2 d; varying vec2 v; void main(){ vec3 c = texture2D(t, v).rgb * 0.227; c += (texture2D(t, v + d * 1.385).rgb + texture2D(t, v - d * 1.385).rgb) * 0.316; c += (texture2D(t, v + d * 3.231).rgb + texture2D(t, v - d * 3.231).rgb) * 0.070; gl_FragColor = vec4(c, 1.0); }', { t: { value: null }, d: { value: new T.Vector2() } });
    const mix = pass('uniform sampler2D s; uniform sampler2D g; uniform float amount; varying vec2 v; void main(){ vec3 c = texture2D(s, v).rgb + texture2D(g, v).rgb * amount; float q = distance(v, vec2(0.5)); c *= 1.0 - smoothstep(0.45, 0.85, q) * 0.35; gl_FragColor = vec4(c, 1.0); }', { s: { value: null }, g: { value: null }, amount: { value: amount } });
    const run = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(scene, cam); };
    let w = 1, h = 1;
    return {
      resize(width, height) { main.setSize(width, height); w = Math.max(1, width >> 2); h = Math.max(1, height >> 2); a.setSize(w, h); b.setSize(w, h); },
      render(world, camera) {
        renderer.setRenderTarget(main); renderer.clear(); renderer.render(world, camera);
        bright.uniforms.t.value = main.texture; run(bright, a);
        for (const spread of [1, 2.2]) {
          blur.uniforms.t.value = a.texture; blur.uniforms.d.value.set(spread / w, 0); run(blur, b);
          blur.uniforms.t.value = b.texture; blur.uniforms.d.value.set(0, spread / h); run(blur, a);
        }
        mix.uniforms.s.value = main.texture; mix.uniforms.g.value = a.texture; run(mix, null);
      },
    };
  }
  root.NF_BLOOM = { create };
})(window);
