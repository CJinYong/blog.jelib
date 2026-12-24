/* 성운 전선 — 원정 이야기: 장을 처음 열 때와 처음 끝냈을 때 한 번씩 나온다. 언제 나올지는 화면과 무관해 Node에서 시험한다 */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, { STAGES } = node ? require('./data.js') : root.NF_DATA, { ko } = node ? require('./lane-lang.js') : root.NF_LANG;
  const STORY = [
    { tone: '#5b46b8', cast: ['sera', 'veska'], open: [ko('성운 가장자리의 작은 소행성에서 광맥이 드러났다.'), ko('세 종족이 같은 날 깃발을 꽂았고, 그날 밤 정찰 기지의 신호가 끊겼다.'), ko('남은 병력은 당신의 것이다. 첫 전선으로 가라.')],
      close: [ko('마지막 요새가 무너지고 소행성이 조용해졌다.'), ko('그런데 캐낸 광석이 모두 한쪽으로 떨린다. 용암이 흐르는 갈라진 행성 쪽이다.')] },
    { tone: '#b8431c', cast: ['rowan', 'neris'], open: [ko('광석이 가리킨 곳에는 용암 호수가 있었고, 길은 둘로 갈라져 있었다.'), ko('성좌는 이 균열을 오래 지켜 왔다고 한다. 무엇을 지키는지는 말하지 않는다.')],
      close: [ko('섭정이 물러서며 한마디를 남겼다. 아래에 잠든 것은 광맥이 아니라 성운의 심장이라고.'), ko('그때 심장이 한 번 뛰었고, 흩어져 있던 함대가 모두 이쪽으로 뱃머리를 돌렸다.')] },
    { tone: '#8a3fc4', cast: ['irion', 'sirak'], open: [ko('심장 위에 세워진 옛 전장에서 수호자들이 하나씩 눈을 뜬다.'), ko('먼저 심장을 쥐는 쪽이 성운의 길을 정한다. 다른 쪽에게 다음은 없다.')],
      close: [ko('심장이 당신의 깃발 아래에서 천천히 빛을 되찾았다.'), ko('빛이 닿지 않는 곳이 하나 있었다. 성운의 끝, 얼어붙은 변방이다.')] },
    { tone: '#2f78b8', cast: ['irion', 'rowan'], open: [ko('변방의 별이 하나씩 꺼지고 있다. 남은 온기는 화로 몇 개뿐이다.'), ko('빙벽 사이의 문은 좁고, 눈보라는 누구의 편도 들지 않는다.')],
      close: [ko('화로에 심장의 불씨를 옮기자 얼음이 큰 소리로 갈라졌다.'), ko('그 소리를 우리만 들은 것은 아니었다. 닫혀 있던 관문들이 한꺼번에 열렸다.')] },
    { tone: '#c08a2a', cast: ['neris', 'sera'], open: [ko('관문에서 적이 끝없이 쏟아진다. 부술 본진도, 물러설 자리도 없다.'), ko('등불이 켜져 있는 동안은 아무도 길을 잃지 않는다. 그러니 꺼뜨리지 마라.')],
      close: [ko('동이 텄다. 마지막 물결이 재가 되어 가라앉고 관문이 하나둘 닫혔다.'), ko('전선은 아직 이어져 있고, 그 한가운데에 당신의 깃발이 서 있다.'), ko('여기까지 온 지휘관은 많지 않다. 고맙다.')] },
    { tone: '#b83f92', cast: ['veska', 'irion'], open: [ko('마지막 관문이 닫히기 직전, 그 너머에서 불빛 하나가 깜박였다.'), ko('아무도 세운 적이 없다는 정거장이었다. 거기 달린 포는 지금도 스스로 겨눌 곳을 찾고 있었다.'), ko('발전기를 쥔 쪽이 하늘을 쥔다. 서둘러라.')],
      close: [ko('정거장이 천천히 돌아앉으며 포구를 빈 하늘로 돌렸다.'), ko('이제 그 불은 누구도 겨누지 않는다. 길을 잃은 배들을 위한 등대가 되었다.')] },
  ];
  const flag = (c, part) => `c${c + 1}${part === 'open' ? 'a' : 'b'}`, chapters = [...new Set(STAGES.map((s) => s.chapter))], FLAGS = chapters.flatMap((_, c) => [flag(c, 'open'), flag(c, 'close')]);
  const edge = (c, part) => { const l = STAGES.filter((s) => s.chapter === chapters[c]); return part === 'open' ? l[0] : l[l.length - 1]; };
  // 이 단계에서 보여 줄 이야기가 있으면 장의 번호, 없으면 -1. 예전에 이미 이긴 단계 앞에서는 다시 꺼내지 않는다
  function due(p, id, part) {
    const c = chapters.findIndex((_, i) => edge(i, part).id === id); if (c < 0 || p.flags[flag(c, part)]) return -1;
    return part === 'open' && ((p.stars[id] || 0) & 1) ? -1 : c;
  }
  const mark = (p, c, part) => { p.flags[flag(c, part)] = 1; };
  const seen = (p, c) => ['open', 'close'].filter((part) => p.flags[flag(c, part)] || (p.stars[edge(c, part).id] || 0) & 1);
  const api = { STORY, FLAGS, chapters, due, mark, seen }; if (node) module.exports = api; else root.NF_LANE_STORY = api;
})(typeof window !== 'undefined' ? window : globalThis);
