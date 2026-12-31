import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    summary: z.string().optional(),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    category: z.enum(['headless-engine', 'games', 'troubleshooting', 'devlog']),
    tags: z.array(z.string()).default([]),
    /**
     * 'note': SNS 포스트처럼 피드에 본문 전체가 바로 표시되는 짧은 기록
     * 'article': 피드에는 요약이 표시되고 클릭 시 상세 페이지로 이동하는 긴 글
     */
    type: z.enum(['note', 'article']).default('article'),
    image: z.string().optional(),
    imageAlt: z.string().optional(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { posts };
