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
  /* 싸우는 동안 상대 지휘관이 하는 말. open 시작, fell 우리 지휘관을 쓰러뜨림, down 자기가 쓰러짐, tower 우리 탑을 부숨, lost 자기 탑을 잃음, ace 병과를 에이스로 키움, low 본진이 위태로움 */
  const SAY = {
    sera: { open: [ko('정면으로 오는군. 마음에 든다.')], fell: [ko('조준선에 오래 서 있었다.'), ko('귀환할 틈은 주었을 텐데.')], down: [ko('계산이 틀렸나. 다시 잰다.'), ko('좋은 한 발이었다. 다음은 내 차례다.')], tower: [ko('방벽 하나가 걷혔다. 전진.')], lost: [ko('탑 하나로 전선이 끝나진 않는다.')], ace: [ko('이 병사들은 내가 가장 믿는 부대다.')], low: [ko('본진까지 왔나. 모두 제자리를 지켜라!')] },
    rowan: { open: [ko('자, 땅부터 고르게 다져 볼까?')], fell: [ko('거긴 내가 말뚝을 박아 둔 자리야.'), ko('조심하라고 표지판이라도 세울걸.')], down: [ko('아이고, 공구부터 챙겨 줘!'), ko('부서지면 고치면 되지. 나도 그래.')], tower: [ko('허무는 건 짓는 것보다 빠르지.')], lost: [ko('그거 세우는 데 얼마나 걸렸는지 알아?')], ace: [ko('손발이 이만큼 맞으면 뭐든 짓지.')], low: [ko('본진 기둥이 흔들린다! 받침목 가져와!')] },
    harin: { open: [ko('전원 정렬. 한 사람도 잃지 않겠습니다.')], fell: [ko('지휘관이 비면 대열도 무너집니다.'), ko('대열을 벗어난 대가입니다.')], down: [ko('대열을 유지하십시오. 곧 돌아옵니다.'), ko('제 실책입니다. 병사들 탓이 아닙니다.')], tower: [ko('문이 열렸습니다. 발맞추어 앞으로.')], lost: [ko('탑은 잃어도 병사는 남았습니다.')], ace: [ko('훈련은 거짓말을 하지 않습니다.')], low: [ko('여기가 마지막 줄입니다. 물러서지 마십시오!')] },
    veska: { open: [ko('냄새가 난다. 잘 익은 전쟁이구나.')], fell: [ko('아이들이 배불리 먹겠어.'), ko('달아나지 그랬니. 더 재미있었을 텐데.')], down: [ko('하나가 쓰러지면 열이 깨어난다.'), ko('이 몸은 껍질일 뿐이야.')], tower: [ko('껍데기를 벗겼다. 이제 속살이다.')], lost: [ko('둥지 하나쯤은 내주마.')], ace: [ko('보렴, 내 아이들이 다 자랐단다.')], low: [ko('둥지에 손대지 마라!')] },
    sirak: { open: [ko('들이마셔. 이미 시작됐으니까.')], fell: [ko('언제 물렸는지도 몰랐지?'), ko('천천히 퍼지는 게 제일 확실해.')], down: [ko('쿨럭… 해독제는 없는데.'), ko('그림자가 잠깐 옅어졌을 뿐.')], tower: [ko('쇠도 결국은 녹슬어.')], lost: [ko('하나 가져가. 손에 독이 묻을 거야.')], ace: [ko('이 녀석들 독은 나도 못 풀어.')], low: [ko('너무 깊이 들어왔어. 나갈 길은 없어.')] },
    morna: { open: [ko('서두르지 마라. 숲은 기다릴 줄 안다.')], fell: [ko('흙으로 돌아가 쉬어라.'), ko('뿌리를 밟으면 뿌리도 너를 잡는다.')], down: [ko('겨울이 왔을 뿐이다. 봄도 온다.'), ko('씨앗은 이미 뿌려 두었다.')], tower: [ko('돌담 사이로 싹이 텄구나.')], lost: [ko('가지 하나가 꺾였다. 나무는 서 있다.')], ace: [ko('이만큼 자라는 데 오래 걸렸단다.')], low: [ko('숲의 심장이다. 더는 못 들어온다.')] },
    neris: { open: [ko('그대에게 물러설 기회를 주겠다.')], fell: [ko('빛 앞에서는 모두 드러난다.'), ko('그대의 깃발은 내가 맡아 두지.')], down: [ko('성좌는 한 번 진다고 사라지지 않는다.'), ko('무례하구나. 기억해 두겠다.')], tower: [ko('길이 열렸다. 성좌의 뜻이다.')], lost: [ko('그 탑은 그대에게 내리는 것으로 하지.')], ace: [ko('나의 근위대다. 고개를 들 자격이 있지.')], low: [ko('옥좌까지 발을 들이다니!')] },
    irion: { open: [ko('칼을 뽑아라. 말은 끝났다.')], fell: [ko('한 걸음 늦었다.'), ko('세 번째 박자가 비어 있었다.')], down: [ko('…좋은 칼이다.'), ko('춤은 아직 끝나지 않았다.')], tower: [ko('벽은 베는 맛이 없군.')], lost: [ko('벽에 기댄 적은 한 번도 없다.')], ace: [ko('이제야 나와 걸음이 맞는군.')], low: [ko('여기서부터는 내가 직접 벤다.')] },
    orbel: { open: [ko('이 전투의 끝은 어젯밤 별에서 보았네.')], fell: [ko('궤도를 벗어난 별은 떨어지는 법이지.'), ko('자네가 설 자리까지 계산해 두었네.')], down: [ko('흠, 오차가 있었군.'), ko('일식은 잠깐이라네.')], tower: [ko('예측한 시각에서 조금도 틀리지 않았군.')], lost: [ko('작은 별 하나가 꺼졌을 뿐이네.')], ace: [ko('제자리를 찾은 별은 밝기부터 다르지.')], low: [ko('이런 별자리는 본 적이 없는데!')] },
  };
  const QUIET = 14; // 한마디 하고 나서 다음 말까지 쉬는 시간(초)
  const talker = (hero) => ({ hero, at: -99, n: {} });
  // 방금 일어난 일(f)이나 지금 판세를 보고 할 말이 있으면 돌려준다. 같은 말은 한 판에 한 번만 한다
  function remark(w, g, f) {
    const own = (kind) => g.forts.some((o) => o.id === f.id && o.kind === kind), core = g.forts.find((o) => o.team === 1 && o.kind === 'core');
    const why = f ? (f.type === 'rank' && f.team === 1 && f.lv > 1 ? 'ace' : f.type !== 'die' ? '' : f.kind === 'hero' ? (f.team ? 'down' : 'fell') : f.kind === 'tower' && own('tower') ? (f.team ? 'lost' : 'tower') : '') : core && core.hp > 0 && core.hp < core.maxHp * 0.35 ? 'low' : g.t > 5 && g.t < 20 ? 'open' : '';
    const line = why && SAY[w.hero] && SAY[w.hero][why][w.n[why] || 0]; if (!line || g.t - w.at < QUIET) return '';
    w.n[why] = (w.n[why] || 0) + 1; w.at = g.t; return line;
  }
  const api = { SAY, QUIET, talker, remark, STORY, FLAGS, chapters, due, mark, seen }; if (node) module.exports = api; else root.NF_LANE_STORY = api;
})(typeof window !== 'undefined' ? window : globalThis);
