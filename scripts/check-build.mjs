import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { parseFrontmatter } from '@astrojs/markdown-remark';
import { parse } from 'parse5';

const read = (file) => readFileSync(join('dist', file), 'utf8');
// Match URL paths and route patterns on both Windows and POSIX.
const files = new Set(readdirSync('dist', { recursive: true }).map((file) => file.split(sep).join('/')));
const pages = new Map();
const posts = new Set();
const references = [];
let formulas = 0;
let anchors = 0;
let site;

function* elements(node) {
	if (node.tagName) {
		const attrs = Object.fromEntries(node.attrs.map(({ name, value }) => [name, value]));
		yield { tag: node.tagName, ...attrs };
	}
	for (const child of node.childNodes ?? []) yield* elements(child);
}

for (const file of files) {
	if (!file.endsWith('.html')) continue;
	const nodes = [...elements(parse(read(file)))];
	const ids = new Set();
	const article = /^blog\/.+\/index\.html$/.test(file);
	if (article) posts.add(file);
	if (file === 'index.html') site = nodes.find((n) => n.rel === 'canonical')?.href;
	assert.equal(nodes.find((n) => n.tag === 'html')?.lang, 'zh-CN', file);
	assert.equal(nodes.filter((n) => n.tag === 'h1').length, 1, file);
	assert.equal(nodes.find((n) => n.property === 'og:type')?.content, article ? 'article' : 'website', file);
	for (const node of nodes) {
		if (node.id) {
			assert(!ids.has(node.id), `Duplicate id "${node.id}" in ${file}`);
			ids.add(node.id);
		}
		const classes = (node.class || '').split(' ');
		if (classes.includes('katex')) formulas++;
		assert(!classes.includes('katex-error'), `KaTeX error in ${file}`);
		const urls = [node.href, node.src];
		if (node.srcset && !node.srcset.startsWith('data:')) {
			urls.push(...node.srcset.split(',').map((src) => src.trim().split(/\s/)[0]));
		}
		if (['og:url', 'og:image', 'twitter:image'].includes(node.property ?? node.name)) {
			urls.push(node.content);
		}
		for (const url of urls.filter(Boolean)) references.push([file, url]);
	}
	pages.set(file, ids);
}

assert(pages.has('404.html'), 'Missing the custom 404 page');
assert(site, 'Missing home page canonical URL');
const { origin } = new URL(site);
const sitemap = new Set();
for (const file of files) {
	if (!/^sitemap-\d+\.xml$/.test(file)) continue;
	for (const [, loc] of read(file).matchAll(/<loc>(.*?)<\/loc>/g)) {
		sitemap.add(decodeURIComponent(new URL(loc).pathname));
	}
}
assert.deepEqual(
	sitemap,
	new Set([...pages.keys()].filter((f) => f !== '404.html').map((f) => '/' + f.replace(/index\.html$/, ''))),
	'Sitemap must list the published pages only',
);
for (const [file, href] of references) {
	const url = new URL(href, new URL(file, site));
	if (url.origin !== origin) continue;
	const path = decodeURIComponent(url.pathname.slice(1));
	const target = path === '' || path.endsWith('/') ? path + 'index.html' : path;
	assert(files.has(target), `Missing target ${href} in ${file}`);
	if (url.hash && pages.has(target)) {
		const id = decodeURIComponent(url.hash.slice(1));
		assert(pages.get(target).has(id), `Missing anchor ${href} in ${file}`);
		anchors++;
	}
}

const index = JSON.parse(read('search-index.json'));
const contentDir = 'src/content/blog';
const published = readdirSync(contentDir, { recursive: true })
	.filter((file) => /\.mdx?$/.test(file))
	.map((file) => parseFrontmatter(readFileSync(join(contentDir, file), 'utf8')).frontmatter)
	.filter((post) => !post.draft);
assert.deepEqual(
	index.map((entry) => entry.title).sort(),
	published.map((post) => post.title).sort(),
	'Search must include all published posts and no drafts',
);
for (const entry of index) {
	assert.deepEqual(Object.keys(entry).sort(), ['content', 'description', 'id', 'tags', 'title']);
	assert(Array.isArray(entry.tags) && typeof entry.content === 'string', entry.id);
	assert(entry.id && entry.id !== 'undefined', 'Invalid post id');
}
assert.deepEqual(new Set(index.map(({ id }) => `blog/${id}/index.html`)), posts, 'Search routes');
const rss = read('rss.xml');
const dates = [...rss.matchAll(/<pubDate>(.*?)<\/pubDate>/g)].map((m) => Date.parse(m[1]));
assert.equal(dates.length, posts.size, 'RSS item count');
assert(dates.every((date, i) => Number.isFinite(date) && (!i || dates[i - 1] >= date)), 'RSS order');
assert.deepEqual(
	[...rss.matchAll(/<item>.*?<link>(.*?)<\/link>/gs)].map((m) => decodeURIComponent(new URL(m[1]).pathname)),
	index.map(({ id }) => `/blog/${id}/`),
	'RSS links and search index must agree',
);

console.info(`Verified ${pages.size} HTML pages, ${posts.size} posts, ${anchors} anchors and ${formulas} formulas.`);
