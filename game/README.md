# 성운 전선 (Nebula Front)

세 종족 중 하나를 골라 한 줄 전선에서 막고, 밀고, 적 본진을 부수는 오리지널 SF 라인 공성 디펜스.

## 실행
`index.html`을 브라우저로 열면 됩니다. 설치와 빌드가 필요 없습니다. (PC·휴대폰)
3D 라이브러리(Three.js r128)를 cdnjs에서 받으므로 인터넷 연결이 필요합니다.

## 구성
| 파일 | 내용 |
|---|---|
| `js/data.js` | 종족·유닛·타워·지휘관·난이도 수치 |
| `js/sim.js` | 게임 규칙과 적 AI (화면과 분리) |
| `js/models.js`, `js/render3d.js` | 코드로 조립한 3D 모델, 지형·조명·효과 |
| `js/audio.js` | 합성 효과음·배경음 |
| `js/ui.js` | 메뉴, HUD, 조작 |

## 검증
```
node --test               # 규칙 테스트
node tools/balance.js 3   # AI 대전 종족 승률
node tools/difficulty.js  # 난이도별 승률
```
