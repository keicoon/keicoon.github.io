---
title: "선택형 모듈(engine_modules), 글자 감사(text_audit), 결정론적 성능 예산(budget)"
summary: "엔진 코어를 무겁게 만들지 않고 여러 장르를 지원하기 위해 도입한 opt-in 모듈 구조와, 브라우저 없이 UI·성능 회귀를 잡는 결정론적 검증 장치를 정리한다."
date: 2026-12-24
category: headless-engine
type: article
tags: ["headless-engine", "modular-architecture", "text-audit", "performance-budget", "rust"]
---

게임이 하나에서 둘, 넷으로 늘어나면 엔진은 필연적으로 두 갈래 유혹에 빠진다. 모든 기능을 코어에 때려 넣어 무거워지거나, 반대로 게임마다 코드를 복붙해 파편화되거나. 이 균형을 잡기 위해 도입한 세 가지 장치를 정리한다.

---

## 1. 기본값은 0 — `engine_modules` 선택형(Opt-in) 구조

`engine_modules` 크레이트는 **기본으로 켜지는 기능이 하나도 없다.** 게임이 `Cargo.toml`에서 필요한 feature만 골라 켠다.

```text
engine_core (최소 코어: 타입 ECS · 고정 틱 · 즉시모드 DrawList)
     ▲
     │ 필요한 feature만 선택 포함
     ├── 입력/이동: touch_router · stick · follow_cam · steer · kinematic
     ├── 월드/전투: tilemap · collide2d · tether · combat_box · rooms · nav
     ├── AI/멀티:  brain · pattern · lockstep · replay · rng
     └── 서사/언어: script · reader · stage · reading_ui · tongue
```

- **승격 기준:** 특정 장르 용어 없이 설명할 수 있고, 전혀 다른 장르의 작은 샘플에서도 그대로 쓸 수 있을 때만 모듈로 올린다.
- **번들 다이어트:** 즉시모드 그리기만 쓰는 가벼운 게임은 코어의 씬/패드 커서 기능까지 꺼서 WASM 크기를 약 40KB(gzip) 수준까지 줄일 수 있다.

---

## 2. 브라우저 없이 화면 글자 깨짐을 잡는 `text_audit`

다국어(한국어·영어·일본어)와 다양한 모바일 화면 비율을 지원할 때 가장 지치게 만드는 작업이 "어느 화면에서 글자가 겹치거나 잘렸는지" 눈으로 찾는 것이다.

`engine_core::text_audit`은 헤드리스 테스트에서 각 화면의 드로우 리스트를 직접 검사해 아래 문제를 자동으로 찾아낸다.

- 텍스트끼리 겹치는 영역
- 다른 불투명 요소에 가려진 글자
- 지정된 박스나 화면 경계를 넘친 문장
- 모바일에서 읽기 어려운 최소 크기 미만 글자 / 터치하기 너무 작은 버튼

실제 게임의 **1,968개 화면 상태 스윕 테스트**에서 기존 게임별 수동 검사와 동일한 검출 결과를 얻은 뒤 엔진 공용 API로 통합했다.

---

## 3. 시간(ms) 대신 결정론적 수치로 잡는 성능 예산(`budget`)

CI나 로컬 머신마다 CPU·GPU 성능이 다르고, 헤드리스 Chrome은 소프트웨어 렌더러를 쓰기 때문에 **실행 시간(fps/ms)으로 성능 회귀 테스트를 걸면 매번 흔들린다.**

그래서 성능 검사를 두 단계로 분리했다.

1. **자동 회귀 게이트 (`project.json` `budget`):** 화면 비교 테스트가 끝날 때마다 어느 기계에서나 똑같이 나오는 **4가지 결정론적 지표**의 최댓값을 집계한다.
   ```text
   [visual] highest: quads 1284 (field), draws 20 (field), layers 11.9 (blow), picture_mb 60 (camp)
   ```
   예산을 넘기면 즉시 실패(`OVER BUDGET`)로 끊어, 의도치 않은 오버드로우나 텍스처 메모리 급증을 커밋 전에 잡는다.
2. **실제 GPU 비용 측정 (`gpu_cost.mjs` & `?perf`):** 병목 의심 화면만 같은 기계에서 전후 GPU 시간을 비교하고, 실기기에서 끊길 때는 배포판 주소에 `?perf`를 붙여 프레임 로그를 복사해 진단한다.

---

## 인사이트

- 성능과 UI 품질을 AI 에이전트에게 맡기려면 "느려진 것 같다", "글자가 좀 답답하다" 같은 주관적 피드백 대신 **숫자와 경계 조건(`OVER BUDGET`, `text_audit`)으로 실패하는 테스트**로 바꿔 주어야 한다.
