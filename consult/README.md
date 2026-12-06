# 보담 상담 신청 페이지 (`/consult/`)

보상전문가 윤혜원 실장의 보험 상담 신청 웹페이지. 단일 HTML + 사진 한 장으로 이루어져 있어 빌드 과정이 없다.

- 라이브: https://hyewonyoonn1996-cmd.github.io/chamkkae-office/consult/
- 파일: `index.html`, `profile.jpg`

## 구성

1. 히어로 — `보험보다 먼저, 당신의 이야기를 듣겠습니다.` / CTA `내 보험 상담하기`
2. 우리의 약속 3가지
3. 보험점검 체크리스트 5가지
4. 설계사 소개 — 보상전문가 윤혜원 · 한국보험금융(주) 실장
5. 외부 링크 카드 — 보험금융신문 인터뷰(insfinance.co.kr/994), 당근 비즈프로필
6. 5단계 상담 신청 폼 (`#consult`)
7. 푸터 — 이용 안내 / 개인정보 수집·이용 안내 모달

## 상담 폼

- 1단계 만 나이 → 2단계 현재 가입 보험(다중) → 3단계 관심 보험(다중) → 4단계 월 보험료 구간 → 5단계 성함(호칭)·휴대폰번호·상담 방식·희망 일자·시간대·동의 2종
- `상담 요청하기`를 누르면 완료 화면에 요약 카드와 `내용 복사하기` 버튼이 나온다.

## 자동 접수 연결하기 (아직 미연결)

지금은 입력 내용을 **서버로 보내지 않는다.** 고객이 복사해 문자·당근 채팅으로 보내는 방식이다.
자동 수신을 붙이려면 `index.html`의 `complete()` 함수 안에서 요약을 전송하면 된다.

```js
// 예: Formspree
await fetch("https://formspree.io/f/XXXXXXX", {
  method: "POST",
  headers: { "Content-Type": "application/json", "Accept": "application/json" },
  body: JSON.stringify(Object.fromEntries(rows()))
});
```

연결한 뒤에는 완료 화면의 `.note-box` 안내 문구도 "접수되었습니다"로 바꿔야 한다.
그리고 이 저장소는 public이므로 이메일·전화번호 원문은 코드에 넣지 않는다(엔드포인트 ID만 사용).

## 수정할 때

- 색: `:root`의 `--navy #15253D`, `--beige #F7F3EC`, `--beige-2 #EDE6DA`
- 사진 교체: 같은 이름(`profile.jpg`, 세로 2:3)으로 바꾸면 된다. 현재 600×900.
- 기사·당근 링크는 `.trust-card`의 `href`.
