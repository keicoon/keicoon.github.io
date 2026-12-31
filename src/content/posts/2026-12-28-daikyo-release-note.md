---
title: "다이쿄 (Daikyo) — Headless 엔진 첫 공개작, 운에 거는 덱 빌딩"
date: 2026-12-28
category: games
type: note
image: "/images/daikyo-cover.png"
imageAlt: "세로형 덱 빌딩 게임 다이쿄(Daikyo) 스토어 커버"
tags: ["games", "daikyo", "deckbuilder", "itch-io"]
---

`headless-webgpu-engine` 위에서 완성해 [itch.io](https://pamin.itch.io/daikyo)에 공개한 첫 번째 세로형 푸시 유어 럭(Push-Your-Luck) 덱 빌딩 게임이다.

- **핵심 흐름:** 추첨 드럼을 돌려 구슬을 뽑고, 폭탄이 나오기 전에 멈춰 골드를 확보한 뒤 상점에서 유물·구슬 팩·콤보 두루마리를 조합해 9라운드를 돌파한다.
- **엔진에 남긴 유산:** 이 게임을 만들며 정립한 봇 밸런스 시뮬레이션, 3개 언어(EN/KO/JA) 폰트 폴백·줄바꿈 규칙, 화면 글자 겹침 자동 감사(`text_audit`), iOS Safari `iframe` 시작 게이트가 이후 엔진 공용 기능으로 그대로 올라갔다.
