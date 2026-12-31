import type { APIRoute } from 'astro';
import { getPostRawMdUrl, getPostUrl, getPublishedPosts } from '../lib/posts';
import { getCategoryMeta, SITE } from '../site.config';

export const GET: APIRoute = async () => {
  const posts = await getPublishedPosts();

  const feed = {
    version: 'https://jsonfeed.org/version/1.1',
    title: SITE.title,
    home_page_url: SITE.siteUrl,
    feed_url: `${SITE.siteUrl}/feed.json`,
    description: SITE.bio,
    language: SITE.lang,
    authors: [
      {
        name: SITE.author,
        url: SITE.githubUrl,
      },
    ],
    items: posts.map((post) => ({
      id: `${SITE.siteUrl}${getPostUrl(post)}`,
      url: `${SITE.siteUrl}${getPostUrl(post)}`,
      title: post.data.title,
      summary: post.data.summary ?? undefined,
      content_text: (post.body ?? '').trim(),
      date_published: post.data.date.toISOString(),
      date_modified: (post.data.updated ?? post.data.date).toISOString(),
      tags: [post.data.category, ...post.data.tags],
      _meta: {
        category: post.data.category,
        category_label: getCategoryMeta(post.data.category)?.label ?? post.data.category,
        type: post.data.type,
        markdown_url: `${SITE.siteUrl}${getPostRawMdUrl(post)}`,
      },
    })),
  };

  return new Response(JSON.stringify(feed, null, 2), {
    headers: {
      'Content-Type': 'application/feed+json; charset=utf-8',
    },
  });
};
