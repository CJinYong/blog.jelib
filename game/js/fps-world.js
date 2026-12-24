/* 최전선 전장별 화면 분위기: 조명, 주변 반사, 색 보정 */
(function (root) {
  'use strict';
  const T = root.THREE;
  const lin = (hex) => new T.Color(hex).convertSRGBToLinear();
  const LOOKS = {
    field: {
      env: { sky: '#262c4c', horizon: '#74709c', ground: '#1c1a24', key: '#ffeedd', rim: '#7fd8f5' },
      hemi: ['#c2caee', '#3a3244', 0.45], sun: ['#ffe6cc', 2.3], exposure: 1.05,
      grade: { contrast: 0.25, sat: 1.04, shade: '#eceeff', light: '#fffaf2' },
    },
    canyon: {
      env: { sky: '#3a2220', horizon: '#a86848', ground: '#2c1610', key: '#ffe2bc', rim: '#ff9a5a' },
      hemi: ['#f0c0a4', '#4a2418', 0.45], sun: ['#ffd2a2', 2.4], exposure: 1.05,
      grade: { contrast: 0.25, sat: 1.04, shade: '#fbeef0', light: '#fff8ec' },
    },
    city: {
      env: { sky: '#1c2036', horizon: '#74507c', ground: '#16161e', key: '#ffe4f0', rim: '#62d0f5' },
      hemi: ['#a8b2e0', '#3c2a40', 0.45], sun: ['#d6dcf6', 1.7], exposure: 1.12,
      grade: { contrast: 0.28, sat: 1.06, shade: '#e9ecff', light: '#fff8fc' },
    },
  };

  // renderer, 장면과 총 장면, 조명을 받아 전장이 바뀔 때마다 분위기를 맞춘다
  function create({ renderer, scene, gunScene, hemi, sun, gunHemi, gunSun, bloom }) {
    let env = null, key = '', high = true;
    // 저화질에서는 넓은 장면의 반사를 끄고 하늘빛으로 대신한다 (총은 화면이 작아 그대로 둔다)
    function apply() {
      const L = LOOKS[key]; if (!L) return;
      scene.environment = high && env ? env.texture : null; gunScene.environment = env ? env.texture : null;
      hemi.color.copy(lin(L.hemi[0])); hemi.groundColor.copy(lin(L.hemi[1])); hemi.intensity = L.hemi[2] * (high ? 1 : 2.4);
      sun.color.copy(lin(L.sun[0])); sun.intensity = L.sun[1];
      gunHemi.color.copy(hemi.color); gunHemi.groundColor.copy(hemi.groundColor); gunHemi.intensity = L.hemi[2] * 0.7;
      gunSun.color.copy(sun.color); gunSun.intensity = L.sun[1] * 0.8;
      renderer.toneMappingExposure = L.exposure;
      if (bloom) bloom.grade(L.grade);
    }
    return {
      setMap(k) {
        if (k === key) return;
        key = k;
        if (env) env.dispose();
        env = root.NF_LOOK ? root.NF_LOOK.environment(renderer, LOOKS[k].env) : null;
        apply();
      },
      setQuality(v) { high = v; apply(); },
    };
  }
  root.NF_WORLD = { create, lin, LOOKS };
})(window);
