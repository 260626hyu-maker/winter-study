# 겨울공부 — 아이패드 학습 앱

12/12~2/15 겨울방학 계획을 날마다 자동으로 짜 주는 웹앱이야. 2/16~3/1은 여유 기간으로 비워 뒀어.
홈 화면에 설치하면 앱처럼 열리고, 위젯과 알림은 Scriptable이 맡아.

## 구성
| 파일 | 역할 |
|---|---|
| `index.html`, `css/`, `js/` | 메인 앱 (오늘·캘린더·진도·통계·설정) |
| `js/data.js` | 교재·단원·예상 시간. 순서나 시간을 바꿀 땐 여기만 고치면 돼 |
| `js/scheduler.js` | 날짜별 시간 틀(3h/6h/10h/5h/4h)과 자동 배정 |
| `apps-script/Code.gs` | 위젯용 동기화 서버 (개인 구글 계정) |
| `scriptable/겨울공부.js` | 홈·잠금화면 위젯 + 아침/리마인드/밤/휴식 알림 |

## 아이패드에 설치하는 순서
1. **메인 앱**: Safari로 https://260626hyu-maker.github.io/winter-study/ 열기 → 공유 → **홈 화면에 추가**
2. **동기화 서버**: script.google.com에서 `Code.gs` 붙여 넣기 → `setup()`의 비밀키를 앱 설정의 비밀키와 같게 → 실행 → 배포(웹 앱 / 실행: 나 / 액세스: 모든 사용자) → 나온 URL을 앱 **설정 → 위젯 동기화 주소**에 붙여 넣기
3. **위젯·알림**: App Store에서 Scriptable 설치 → 새 스크립트에 `scriptable/겨울공부.js` 붙여 넣기 → 맨 위 세 줄(SYNC_URL, TOKEN, APP_URL) 채우기 → 한 번 실행해서 알림 허용
4. 홈 화면/잠금화면 편집 → Scriptable 위젯 추가 → 위젯 길게 눌러 편집 → Script: 겨울공부

## 미리보기 (PC)
```
node tools/serve.mjs
```
http://localhost:5178/?date=2026-12-12 처럼 `date`를 붙이면 그날로 보이게 할 수 있어.
