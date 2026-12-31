import rss from '@astrojs/rss';
import type { APIRoute } from 'astro';
import { getPostUrl, getPublishedPosts } from '../lib/posts';
import { SITE } from '../site.config';

export const GET: APIRoute = async (context) => {
  const posts = await getPublishedPosts();

  return rss({
    title: SITE.title,
    description: SITE.bio,
    site: context.site ?? SITE.siteUrl,
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.summary ?? post.data.title,
      pubDate: post.data.date,
      link: getPostUrl(post),
      categories: [post.data.category, ...post.data.tags],
    })),
  });
};
