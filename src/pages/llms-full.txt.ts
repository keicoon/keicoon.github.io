import type { APIRoute } from 'astro';
import { buildRawMarkdown, getPostUrl, getPublishedPosts } from '../lib/posts';
import { SITE } from '../site.config';

export const GET: APIRoute = async () => {
  const posts = await getPublishedPosts();

  const sections: string[] = [
    `# ${SITE.title} — Full Archive`,
    '',
    `> ${SITE.bio}`,
    `> Source: ${SITE.siteUrl}`,
    `> Generated posts: ${posts.length}`,
    '',
  ];

  for (const post of posts) {
    sections.push(
      '================================================================================',
      `URL: ${SITE.siteUrl}${getPostUrl(post)}`,
      '================================================================================',
      '',
      buildRawMarkdown(post),
      ''
    );
  }

  return new Response(sections.join('\n'), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
