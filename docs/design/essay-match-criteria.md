# Essay 디자인 맞추기: 반복 기준 (결과 보기 전에 고정, 2026-12-08)

기준 앱: `daily-english-diary` 프론트 (http://localhost:8020). 대상: Shadowing Player 프론트.

## 캡처 조건
- 1440×900, device scale 1, 라이트/다크 각각 (prefers-color-scheme 에뮬레이션)
- 기준 화면: 에세이 편집, 캘린더, 학습 분석
- 대상 화면: 기본(main), 라이브러리 열림(library), 자막 표시(subs), 추출 탭(extract)
- 스크린샷과 함께 주요 요소의 computed style(font, size, padding, border, radius, shadow, color)을 JSON으로 저장

## 비평 방식
- 라운드마다 구현 맥락이 없는 새 서브에이전트가 기준/대상 스크린샷, style JSON, 기준 앱 소스를 보고 차이를 낸다.
- 차이 등급
  - **P0**: 한눈에 "다른 앱"으로 보이게 하는 차이 (레이아웃 골격, 배경/면 색, 글꼴 계열, 헤더 구조)
  - **P1**: 나란히 놓으면 바로 보이는 차이 (간격·크기·굵기·테두리·모서리·그림자·컴포넌트 모양이 기준 패턴과 다름)
  - **P2**: 자세히 봐야 보이는 차이, 또는 취향 문제
- 기준 앱에 대응 화면이 없는 부분(영상 영역, 자막 리스트)은 "같은 디자인 언어인가"만 본다. 기능이나 정보 구조는 바꾸지 않는다.

## 종료 조건
- 비평가가 P0와 P1을 하나도 내지 않으면 종료, 또는 최대 5라운드
- 매 라운드: `npm test`(vitest), `npm run build`(tsc+vite) 통과 후 커밋

## 하지 않는 것
- 기능, 단축키, API 동작 변경
- 기준 앱(daily-english-diary) 수정
