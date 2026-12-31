---
title: "에디터 없는 Headless 게임 엔진으로 게임 4개를 만들기까지"
date: 2026-12-31
category: devlog
type: note
image: "/images/battlekeel-battle.png"
imageAlt: "headless-webgpu-engine 위에서 구동되는 실시간 함대전 게임 Battlekeel 화면"
tags: ["headless-engine", "indie-game", "ai-agent", "devlog"]
---

뷰포트도, 에디터 UI도 없는 **Rust + WebGPU 기반 Headless 2D 게임 엔진**을 직접 만들고, 그 위에서 실제 게임들을 하나씩 완성하며 부딪힌 설계 결정과 트러블슈팅을 기록하는 공간이다.

지금까지 이 엔진 위에서 서로 다른 장르의 프로젝트들을 통과시키며 엔진을 `v0.30`까지 끌어올렸다.

- **다이쿄 (Daikyo):** 운에 거는 덱 빌딩 — 상점·조합·봇 밸런스 테스트·3개 언어·itch.io 출시
- **거라사 (Gerasa):** 성장형 돌격(증분) — 성장 곡선·군단 연출·첫 화면 로딩 최적화
- **Battlekeel:** 실시간 함대전 — 2D 쿼드 사이 3D 모델 혼합·AI 패턴·WebRTC 1:1 락스텝
- **사인 불명 (Postmortem):** 비주얼 노벨 — 대본 파서·이야기 무결성 검사·번역 파이프라인

이 피드에서는 개별 게임의 핵심 구현 코드 대신, **AI 에이전트와 함께 게임을 만들고 검증하는 워크플로우, 엔진 아키텍처의 선택 이유, 그리고 웹/모바일/헤드리스 환경에서 만난 실전 트러블슈팅** 위주로 정리한다. 모든 글은 상단의 `.md` 링크나 `/llms.txt`로 에이전트도 바로 참고할 수 있다.
