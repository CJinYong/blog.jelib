# 성운 전선 (Nebula Front)

## 최전선 — 1인칭 성장 디펜스 (`fps.html`)
정면에서 밀려오는 웨이브를 쏘아 막고, 강화 카드와 진화하는 무기로 성장해 적 방어탑 3개와 둥지를 부숩니다.

- 무기 6종(소총·산탄총·레일건·발사기·연쇄 전격포·특이점 중력닻), 주변 적을 감싸는 장막충, 정예 적(신속·중갑·재생), 거대 개체 2종(공허의 모체·수정 거상)
- 전장 3곳(소행성 평원, 용암 협곡, 네온 도심), 난이도 4단계, 업적 27개와 파편 보상, 웨이브 사이 임무 3종, 무한 모드
- 강화 카드 4등급(일반·희귀·결합·진화), 무기 진화 12종, 첫 판 안내

`js/fps-sim.js`(규칙), `js/fps.js`(3D·조작·HUD), `js/fps-models.js`(적 모델), `js/bloom.js`(빛 번짐), `js/fps-world.js`·`js/fps-scenery.js`(전장), `js/fps-guns.js`(무기와 손), `js/fps-meta.js`(판 사이 성장·오늘의 작전), `js/fps-ui.js`(메뉴), `js/fps-hud.js`(전투 화면), `js/fps-guide.js`(첫 판 안내), `js/fps-cards.js`(강화 카드), `js/fps-goals.js`(업적·임무), `js/fps-battle.js`·`js/fps-fx.js`·`js/fps-props.js`(전투 연출).

난이도 확인: `node tools/fps-balance.js 60` (자동 조종 승률 목표: 영웅 75~90%, 악몽 25~45%), 무기 화력 비교: `node tools/fps-weapons.js`, 오늘의 작전 조건 확인: `node tools/daily-balance.js 2027-01-01 14`

## 라인 공성 전략 (`index.html`)

세 종족 중 하나를 골라 한 줄 전선에서 막고, 밀고, 적 본진을 부수는 오리지널 SF 라인 공성 디펜스.

## 실행
1인칭은 `fps.html`, 전략은 `index.html`을 브라우저로 열면 됩니다. 설치와 빌드가 필요 없습니다. (PC·휴대폰)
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
