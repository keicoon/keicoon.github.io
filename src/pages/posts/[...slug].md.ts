import type { APIRoute } from 'astro';
import { buildRawMarkdown, getPublishedPosts } from '../../lib/posts';

export async function getStaticPaths() {
  const posts = await getPublishedPosts();
  return posts.map((post) => ({
    params: { slug: post.id },
    props: { post },
  }));
}

export const GET: APIRoute = ({ props }) => {
  const { post } = props as { post: Awaited<ReturnType<typeof getPublishedPosts>>[number] };
  return new Response(buildRawMarkdown(post), {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
    },
  });
};
