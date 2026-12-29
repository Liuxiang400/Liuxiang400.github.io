import { getCollection, type CollectionEntry } from 'astro:content';

export type Post = CollectionEntry<'blog'>;
export type PostLink = { id: string; title: string };
export type SearchEntry = PostLink & {
	description: string;
	tags: string[];
	content: string;
};

export async function getPublishedPosts() {
	const posts = await getCollection('blog', ({ data }) => !data.draft);
	return posts.sort(
		(a, b) => b.data.pubDate.getTime() - a.data.pubDate.getTime() || a.id.localeCompare(b.id),
	);
}

export function readingStats(text: string) {
	const characters = text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu)?.length ?? 0;
	const words = text.match(/[\p{Script=Latin}\p{N}]+(?:['_-][\p{Script=Latin}\p{N}]+)*/gu)?.length ?? 0;
	return {
		count: characters + words,
		minutes: Math.max(1, Math.ceil(characters / 350 + words / 200)),
	};
}
