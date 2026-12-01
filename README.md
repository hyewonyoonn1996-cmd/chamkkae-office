# 참깨 비서실 (chamkkae-office)

참깨가 매일 아침 챙겨 주는 개인 일정·루틴 대시보드입니다. GitHub Pages로 열리는 설치형(PWA) 웹앱이에요.

- 주소: https://hyewonyoonn1996-cmd.github.io/chamkkae-office/
- 홈 화면에 추가하면 앱처럼 standalone으로 열립니다.

## 파일

| 파일 | 설명 |
| --- | --- |
| `index.html` | 화면(디자인·일러스트·할일/메모/타이머·하단 탭) + 동적 일정 렌더링 스크립트 |
| `schedule.json` | 오늘 기준 일정 데이터. 매일 아침 이 파일만 갱신해 푸시하면 화면이 자동으로 따라옵니다. |
| `manifest.json` | PWA 매니페스트(이름, 아이콘, 테마 색) |
| `sw.js` | 서비스 워커. 정적 파일은 캐시 우선, `index.html`·`schedule.json`은 네트워크 우선(오프라인일 때만 캐시) |
| `icon-192.png`, `icon-512.png` | 앱 아이콘 |

## schedule.json 고치기

```json
{
  "updatedAt": "2026-12-01 07:58",
  "planDate": "2026-12-01",
  "dateLabel": "12.01",
  "weekdayLabel": "화요일",
  "greeting": "참깨가 건네는 한마디",
  "todayCount": 0,
  "todaySummary": "여유로운 하루",
  "nextEventTitle": "김장의날",
  "nextEventDate": "2026-12-05",
  "nextEventRange": "12/5(토)~12/6(일)",
  "nextEventMeta": "종일 · 오전 9시 알림",
  "events": [ { "date": "2026-12-05", "endDate": "2026-12-06", "dateLabel": "12/5", "weekday": "토", "title": "김장의날", "meta": "종일", "accent": "mustard" } ],
  "routines": [ { "icon": "☀️", "title": "매일 아침 브리핑", "short": "아침", "meta": "매일 오전 7:58", "status": "가동 중", "state": "on" } ]
}
```

- `nextEventDate`와 `events[].date`는 `YYYY-MM-DD`로 적으면 D-day(D-4 → D-3 …)와 요일이 화면에서 자동 계산됩니다. 그래서 매일 `events`만 최신으로 바꿔도 D-day는 알아서 맞습니다.
- `accent`는 `pink`, `sage`, `mustard`, `lav` 중 하나입니다.
- 루틴 `state`가 `"wait"`이면 "대기 중" 배지에 표시됩니다.

## 갱신 후 반영

```bash
cd chamkkae-office-repo
git add schedule.json && git commit -m "chore: 오늘 일정 갱신" && git push
```

GitHub Pages가 1분 안팎으로 반영하고, 서비스 워커가 `schedule.json`을 네트워크 우선으로 읽어 다음 접속에 바로 최신 일정을 보여 줍니다.

## 주의

이 저장소는 public입니다. 전화번호, 생년월일, 이메일, 계정 핸들 같은 개인정보를 코드나 JSON에 넣지 마세요. 일정 이름·날짜처럼 화면에 보여 줄 내용만 담습니다.
