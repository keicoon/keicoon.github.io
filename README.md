# keicoon.github.io (`keicoon.log`)

미니멀 SNS 피드형 개발 로그 & 트러블슈팅 아카이브입니다.  
Astro 정적 빌드(Zero-JS) 기반으로 동작하며, 사람과 AI 에이전트 모두가 쉽게 읽고 참고할 수 있도록 설계했습니다.

## 에이전트 / 머신 리더블 엔드포인트

빌드 시 아래 경로가 자동 생성됩니다.

- `/llms.txt` — 사이트 개요 및 주제별 포스트 인덱스 (원문 `.md` 링크 포함)
- `/llms-full.txt` — 전체 포스트 통합 마크다운 아카이브
- `/posts/<slug>.md` — 각 포스트의 원본 마크다운
- `/feed.json` — JSON Feed 1.1
- `/rss.xml` — RSS 2.0
- `/sitemap-index.xml` — Sitemap

## 새 포스트 작성하기

`src/content/posts/` 아래에 `.md` 파일을 추가하면 됩니다.

```markdown
---
title: "포스트 제목"
summary: "피드에 표시될 한 줄 요약 (article일 때 권장)"
date: 2026-12-31
category: troubleshooting # headless-engine | games | troubleshooting | devlog
type: article             # note(피드에 전문 노출) | article(요약 + 상세 페이지)
tags: ["tag1", "tag2"]
image: "/images/example.png" # 선택: public/images/ 에 넣은 공개 이미지
---

본문 내용을 마크다운으로 작성합니다.
```

> 공개해도 되는 이미지만 `public/images/`에 넣고 `/images/파일명.png`로 참조하세요.  
> 원본 에셋이나 비공개 자료는 별도의 Private 저장소에 백업합니다.

## 로컬 실행

```bash
npm run dev      # 로컬 개발 서버 (http://localhost:4321)
npm run build    # 정적 빌드 (dist/ 생성)
npm run preview  # 빌드 결과 미리보기
```

## GitHub Pages 배포

1. GitHub(`keicoon`)에 **`keicoon.github.io`** 이름의 **Public** 저장소를 생성합니다.
2. 이 디렉토리를 `main` 브랜치로 푸시합니다.
3. 저장소 **Settings → Pages → Build and deployment → Source**를 **GitHub Actions**로 설정합니다.
4. 이후 `main` 브랜치에 푸시할 때마다 `.github/workflows/deploy.yml`이 자동으로 빌드·배포합니다.
