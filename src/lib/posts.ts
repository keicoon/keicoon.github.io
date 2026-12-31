import { getCollection, type CollectionEntry } from 'astro:content';

export type PostEntry = CollectionEntry<'posts'>;

export async function getPublishedPosts(): Promise<PostEntry[]> {
  const posts = await getCollection('posts', ({ data }) => !data.draft);
  return posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}.${m}.${d}`;
}

export function formatIsoDate(date: Date): string {
  return date.toISOString();
}

export function getPostUrl(post: PostEntry): string {
  return `/posts/${post.id}/`;
}

export function getPostRawMdUrl(post: PostEntry): string {
  return `/posts/${post.id}.md`;
}

export function buildRawMarkdown(post: PostEntry): string {
  const lines = [
    '---',
    `title: ${JSON.stringify(post.data.title)}`,
    `date: ${post.data.date.toISOString().slice(0, 10)}`,
    `category: ${post.data.category}`,
    `type: ${post.data.type}`,
  ];
  if (post.data.summary) {
    lines.push(`summary: ${JSON.stringify(post.data.summary)}`);
  }
  if (post.data.tags.length > 0) {
    lines.push(`tags: [${post.data.tags.map((t) => JSON.stringify(t)).join(', ')}]`);
  }
  if (post.data.image) {
    lines.push(`image: ${JSON.stringify(post.data.image)}`);
  }
  lines.push('---', '', (post.body ?? '').trim(), '');
  return lines.join('\n');
}
