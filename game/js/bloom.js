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
    // stencil 을 함께 켜야 24비트 깊이를 쓴다 (r128 은 depth 만 있으면 16비트라 먼 바닥의 겹친 면이 깜빡인다)
    const main = new Main(4, 4, { stencilBuffer: true }), a = new T.WebGLRenderTarget(4, 4, { depthBuffer: false }), b = a.clone();
    main.texture.encoding = T.sRGBEncoding; // 화면에 직접 그릴 때와 같은 색을 유지
    const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new T.Scene();
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad);
    const bright = pass('uniform sampler2D t; uniform float cut; varying vec2 v; void main(){ vec3 c = texture2D(t, v).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(cut, 1.0, l), 1.0); }', { t: { value: null }, cut: { value: cut } });
    const blur = pass('uniform sampler2D t; uniform vec2 d; varying vec2 v; void main(){ vec3 c = texture2D(t, v).rgb * 0.227; c += (texture2D(t, v + d * 1.385).rgb + texture2D(t, v - d * 1.385).rgb) * 0.316; c += (texture2D(t, v + d * 3.231).rgb + texture2D(t, v - d * 3.231).rgb) * 0.070; gl_FragColor = vec4(c, 1.0); }', { t: { value: null }, d: { value: new T.Vector2() } });
    const mix = pass('uniform sampler2D s; uniform sampler2D g; uniform float amount; uniform float contrast; uniform float sat; uniform vec3 shade; uniform vec3 light; uniform float split; uniform vec3 pulse; uniform float power; varying vec2 v;'
      + 'void main(){ vec2 o = v - 0.5; float q = length(o); vec2 k = o * q * split;'
      // 화면 가장자리에서만 색이 살짝 갈라진다 (강한 충격 때 split 을 키운다)
      + 'vec3 c = split > 0.0 ? vec3(texture2D(s, v + k).r, texture2D(s, v).g, texture2D(s, v - k).b) : texture2D(s, v).rgb;'
      + 'c += texture2D(g, v).rgb * amount;'
      // 어두운 곳과 밝은 곳에 서로 다른 색을 섞는 색 보정
      + 'float l = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(l), c, sat); c *= mix(shade, light, smoothstep(0.0, 0.8, l)); c = mix(c, c * c * (3.0 - 2.0 * min(c, 1.0)), contrast);'
      + 'float e = smoothstep(0.42, 0.85, q); c *= 1.0 - e * 0.35; c = mix(c, pulse, e * step(0.001, pulse.r + pulse.g + pulse.b) * 0.55 * power);'
      // 아주 약한 흩뿌림으로 어두운 하늘의 띠 무늬를 없앤다
      + 'c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; gl_FragColor = vec4(c, 1.0); }', { s: { value: null }, g: { value: null }, amount: { value: amount }, contrast: { value: 0 }, sat: { value: 1 }, shade: { value: new T.Vector3(1, 1, 1) }, light: { value: new T.Vector3(1, 1, 1) }, split: { value: 0 }, pulse: { value: new T.Vector3() }, power: { value: 1 } });
    const run = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(scene, cam); };
    let w = 1, h = 1;
    const col = new T.Color(), vec = (u, hex) => { col.set(hex); u.value.set(col.r, col.g, col.b); };
    return {
      // 전장별 색 보정: { contrast 0~1, sat 1=그대로, shade/light 어두운/밝은 곳에 곱할 색 }
      grade(o) {
        const u = mix.uniforms;
        if (o.contrast != null) u.contrast.value = o.contrast;
        if (o.sat != null) u.sat.value = o.sat;
        if (o.shade) vec(u.shade, o.shade);
        if (o.light) vec(u.light, o.light);
      },
      // 매 프레임 바뀌는 효과: split 색 갈라짐, pulse 가장자리 색(피격 등, 없으면 null), power 그 색의 세기 0~1
      effect(split, pulse, power) { mix.uniforms.split.value = split || 0; mix.uniforms.power.value = power == null ? 1 : power; if (pulse) vec(mix.uniforms.pulse, pulse); else mix.uniforms.pulse.value.set(0, 0, 0); },
      // 셰이더를 미리 준비할 때 쓰는 것: 장면을 받는 그림판, 합치는 장면과 재질 셋(앞의 둘은 그림판에, 마지막은 화면에 그린다)
      warm: { scene, cam, main, mats: [bright, blur, mix] },
      resize(width, height) { main.setSize(width, height); w = Math.max(1, width >> 2); h = Math.max(1, height >> 2); a.setSize(w, h); b.setSize(w, h); },
      // over: 장면 위에 겹쳐 그릴 두 번째 장면(손에 든 무기 등). 빛 번짐과 색 보정을 함께 받는다
      render(world, camera, over, overCamera) {
        renderer.setRenderTarget(main); renderer.clear(); renderer.render(world, camera);
        if (over) { renderer.clearDepth(); renderer.render(over, overCamera); }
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
