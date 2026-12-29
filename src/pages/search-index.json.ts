import type { APIRoute } from 'astro';
import { render } from 'astro:content';
import { getPublishedPosts, type SearchEntry } from '../lib/posts';

export const GET: APIRoute = async () => {
	const posts = await getPublishedPosts();
	const index = await Promise.all(
		posts.map(async (post): Promise<SearchEntry> => {
			const { title, description, tags } = post.data;
			const { remarkPluginFrontmatter } = await render(post);
			return { id: post.id, title, description, tags, content: remarkPluginFrontmatter.plainText };
		}),
	);
	return Response.json(index);
};
