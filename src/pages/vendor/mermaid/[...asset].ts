import { readdir, readFile } from 'node:fs/promises';
import type { APIRoute } from 'astro';
import { render } from 'astro:content';
import { getPublishedPosts } from '../../../lib/posts';

// Preserve Mermaid's own on-demand ESM chunks. Do not ship the library on
// sites without diagrams, or expose any package files outside this list.
export async function getStaticPaths() {
	const posts = await getPublishedPosts();
	const pages = await Promise.all(posts.map((post) => render(post)));
	if (!pages.some((page) => page.remarkPluginFrontmatter.hasMermaid)) return [];

	const dist = new URL('./', import.meta.resolve('mermaid'));
	const chunks = 'chunks/mermaid.esm.min/';
	const files = await readdir(new URL(chunks, dist));
	const modules = files.filter((file) => file.endsWith('.mjs')).map((file) => chunks + file);
	return ['mermaid.esm.min.mjs', ...modules].map((asset) => ({
		params: { asset },
		props: { file: new URL(asset, dist).href },
	}));
}

export const GET: APIRoute = async ({ props }) =>
	new Response(await readFile(new URL(props.file), 'utf8'), {
		headers: { 'Content-Type': 'text/javascript; charset=utf-8' },
	});
