import type { Post } from './posts';

export function tagSlug(tag: string) {
	return tag.toLowerCase().replace(/#/g, '-sharp').replace(/[\s/]+/g, '-');
}

export function tagURL(tag: string) {
	return `/tags/${encodeURIComponent(tagSlug(tag))}/`;
}

export function groupByTag(posts: Post[]) {
	const groups = new Map<string, { name: string; posts: Post[] }>();
	for (const post of posts) {
		for (const name of post.data.tags) {
			const key = tagSlug(name);
			const group = groups.get(key) ?? { name, posts: [] };
			if (group.posts.at(-1) !== post) group.posts.push(post);
			groups.set(key, group);
		}
	}
	return [...groups.values()].sort((a, b) => b.posts.length - a.posts.length);
}
