export const SITE = {
  title: 'keicoon.log',
  author: 'keicoon',
  handle: '@keicoon',
  bio: 'Headless 엔진부터 개별 게임 프로젝트까지 — 개발 이력과 트러블슈팅을 기록합니다.',
  siteUrl: 'https://keicoon.github.io',
  githubUrl: 'https://github.com/keicoon',
  lang: 'ko',
} as const;

export const CATEGORIES = [
  {
    slug: 'headless-engine',
    label: 'Headless 엔진',
    description: 'Headless 게임 엔진 설계, 시뮬레이션, 아키텍처 기록',
  },
  {
    slug: 'games',
    label: '게임',
    description: '개별 게임 프로젝트 제작 과정 및 프로토타입 기록',
  },
  {
    slug: 'troubleshooting',
    label: '트러블슈팅',
    description: '개발 중 마주친 문제의 원인 분석과 해결 과정',
  },
  {
    slug: 'devlog',
    label: '개발로그',
    description: '짧은 작업 스냅샷, 실험, 회고 메모',
  },
] as const;

export type CategorySlug = (typeof CATEGORIES)[number]['slug'];

export function getCategoryMeta(slug: string) {
  return CATEGORIES.find((c) => c.slug === slug);
}
