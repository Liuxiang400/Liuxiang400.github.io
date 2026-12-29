// @ts-check

import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';
import rehypeKatex from 'rehype-katex';
import remarkMath from 'remark-math';
import remarkPostText from './src/lib/remark-post-text.mjs';
import shikiCodeEnhancements from './src/lib/shiki-code-enhancements.mjs';

// https://astro.build/config
export default defineConfig({
	site: 'https://liuxiang400.github.io',
	integrations: [mdx(), sitemap()],
	// Let browsers reuse the search script and card styles across pages.
	vite: { build: { assetsInlineLimit: 1024 } },
	markdown: {
		remarkPlugins: [remarkMath, remarkPostText],
		rehypePlugins: [rehypeKatex],
		syntaxHighlight: { type: 'shiki', excludeLangs: ['math', 'mermaid'] },
		shikiConfig: {
			themes: { light: 'vitesse-light', dark: 'vitesse-dark' },
			transformers: [shikiCodeEnhancements()],
		},
	},
});
