# 성운 전선 (Nebula Front)

## 최전선 — 1인칭 성장 디펜스 (`fps.html`)
정면에서 밀려오는 웨이브를 쏘아 막고, 강화 카드와 진화하는 무기로 성장해 적 방어탑 3개와 둥지를 부숩니다.

- 무기 6종(소총·산탄총·레일건·발사기·연쇄 전격포·특이점 중력닻), 주변 적을 감싸는 장막충, 정예 적(신속·중갑·재생), 정면을 막는 철문게, 땅속으로 다니는 땅거미, 얼음 껍데기에 숨는 얼음고둥, 거대 개체 4종(공허의 모체·수정 거상·등불 나방·빙하 가오리)
- 전장 4곳과 저마다 다른 장치(소행성 평원의 자동 포대, 용암 협곡의 분출구, 네온 도심의 변압기, 서리 항구의 탐조등), 난이도 4단계, 업적 35개와 파편 보상, 웨이브 사이 임무 3종, 무한 모드
- 목표가 저마다 다른 작전 16개(별 48개)와, 깬 작전을 더 세게 다시 하는 「깊은 밤」(달 16개), 모은 별과 달로 고르는 겉모습
- 멈춘 순간을 원하는 각도에서 찍는 「사진 찍기」
- 웨이브 사이에 광석으로 무기·포탑·장치·병사·코어를 강화하는 전선 정비소 (영웅·악몽은 정비소를 쓰는 것을 기준으로 맞춤)
- 강화 카드 4등급(일반·희귀·결합·진화), 무기 진화 12종, 첫 판 안내, 한국어·영어·일본어

`js/fps-sim.js`(규칙), `js/fps.js`(3D·조작·HUD), `js/fps-models.js`(적 모델), `js/bloom.js`(빛 번짐), `js/fps-world.js`·`js/fps-scenery.js`(전장), `js/fps-icons.js`(그림 기호), `js/fps-guns.js`(무기와 손), `js/fps-evos.js`(진화한 무기의 모습), `js/fps-codex.js`(적과 무기의 도감), `js/fps-scenes.js`(연출 장면), `js/fps-move.js`(기록 옮기기), `js/fps-share.js`(결과 그림), `js/fps-meta.js`(판 사이 성장·오늘의 작전), `js/fps-ui.js`(메뉴), `js/fps-hud.js`(전투 화면), `js/fps-scenes.js`(작전의 시작·승리·이야기 장면과 화면 전환), `js/fps-guide.js`(첫 판 안내), `js/fps-foes.js`(새 적과 등불 나방의 규칙), `js/fps-gear.js`(전장 장치), `js/fps-depot.js`(정비소), `js/fps-boss.js`·`js/fps-sites.js`(그 모형), `js/fps-grade.js`(자동 화질), `js/fps-cards.js`(강화 카드), `js/fps-goals.js`(업적·임무), `js/fps-battle.js`·`js/fps-fx.js`·`js/fps-props.js`(전투 연출), `js/fps-allies.js`(첫불대 병사·포탑·코어의 모형과 동작), `js/fps-ops.js`(작전 16개의 규칙과 별)·`js/fps-ops-view.js`(그 모형)·`js/fps-map.js`(작전 지도 화면), `js/fps-harbor.js`(서리 항구의 장치·적·보스)·`js/fps-harbor-ops.js`(그 작전)·`js/fps-harbor-scenery.js`(그 전장)·`js/fps-harbor-view.js`(그 모형과 연출), `js/fps-music.js`(악보)·`js/fps-sound.js`(연주)·`js/fps-shots.js`(무기 소리)·`js/fps-feel.js`(반동·조준점·진동).

난이도 확인: `node tools/fps-balance.js 60` (자동 조종 승률 목표: 영웅 75~90%, 악몽 25~45%), 무기 화력 비교: `node tools/fps-weapons.js`, 오늘의 작전 조건 확인: `node tools/daily-balance.js 2027-01-01 14`, 그리기 비용 확인: `node tools/fps-perf.js`, 작전별 승률과 별: `node tools/fps-ops.js`

## 라인 공성 전략 (`index.html`)

세 종족 중 하나를 골라 한 줄 전선에서 막고, 밀고, 적 본진을 부수는 오리지널 SF 라인 공성 디펜스.

## 실행
두 게임을 소개하고 고르는 첫 화면은 `home.html`, 1인칭은 `fps.html`, 전략은 `index.html`입니다. 브라우저로 열면 됩니다. 설치와 빌드가 필요 없습니다. (PC·휴대폰)
1인칭 게임은 웹 주소(https)에 올리면 휴대폰 홈 화면이나 PC에 앱으로 설치할 수 있고, 한 번 연 뒤에는 인터넷 없이도 켜집니다 (`fps.webmanifest`, `fps-sw.js`, `icons`).
itch.io 같은 곳에 올릴 묶음은 `node tools/fps-pack.js` 로 만듭니다 (`dist/nebula-front-first-line.zip`, 약 0.8MB). 스토어에 붙여 넣을 소개 글(한국어·영어·일본어)과 그림, 영상은 `store`에 있습니다.
3D 라이브러리(Three.js r128, MIT)는 `js/vendor`에 들어 있습니다. 1인칭 게임은 인터넷 없이도 실행됩니다.

## 구성
| 파일 | 내용 |
|---|---|
| `js/data.js` | 종족·유닛·타워·지휘관·난이도 수치 |
| `js/sim.js` | 게임 규칙과 적 AI (화면과 분리) |
| `js/models.js`, `js/render3d.js` | 코드로 조립한 3D 모델, 지형·조명·효과 |
| `js/bloom.js` | 빛 번짐 (두 게임 공용) |
| `js/audio.js` | 합성 효과음·배경음 |
| `js/ui.js` | 메뉴, HUD, 조작 |

## 검증
```
node --test               # 규칙 테스트
node tools/balance.js 3   # AI 대전 종족 승률
node tools/difficulty.js  # 난이도별 승률
```
