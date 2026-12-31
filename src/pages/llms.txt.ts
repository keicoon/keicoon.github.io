import type { APIRoute } from 'astro';
import { formatDate, getPostRawMdUrl, getPostUrl, getPublishedPosts } from '../lib/posts';
import { CATEGORIES, SITE } from '../site.config';

export const GET: APIRoute = async () => {
  const posts = await getPublishedPosts();

  const lines: string[] = [
    `# ${SITE.title}`,
    '',
    `> ${SITE.bio}`,
    '',
    `- Author: ${SITE.author} (${SITE.githubUrl})`,
    `- Site: ${SITE.siteUrl}`,
    `- Full text dump: ${SITE.siteUrl}/llms-full.txt`,
    `- JSON Feed: ${SITE.siteUrl}/feed.json`,
    `- RSS Feed: ${SITE.siteUrl}/rss.xml`,
    '',
    '## Categories',
    '',
    ...CATEGORIES.map(
      (cat) => `- [${cat.label}](${SITE.siteUrl}/category/${cat.slug}/): ${cat.description}`
    ),
    '',
  ];

  for (const cat of CATEGORIES) {
    const catPosts = posts.filter((p) => p.data.category === cat.slug);
    lines.push(`## ${cat.label} (${cat.slug})`, '');
    if (catPosts.length === 0) {
      lines.push('- (아직 포스트 없음)', '');
      continue;
    }
    for (const post of catPosts) {
      const mdUrl = `${SITE.siteUrl}${getPostRawMdUrl(post)}`;
      const htmlUrl = `${SITE.siteUrl}${getPostUrl(post)}`;
      const summary = post.data.summary ? ` — ${post.data.summary}` : '';
      const tags = post.data.tags.length > 0 ? ` [${post.data.tags.join(', ')}]` : '';
      lines.push(
        `- [${post.data.title}](${mdUrl}) (${formatDate(post.data.date)})${summary}${tags} | [HTML](${htmlUrl})`
      );
    }
    lines.push('');
  }

  return new Response(lines.join('\n'), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
