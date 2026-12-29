// Read Markdown before Shiki and KaTeX turn a single expression into many HTML nodes.
const inline = new Set(['paragraph', 'heading', 'link', 'linkReference', 'emphasis', 'strong', 'delete', 'tableCell']);

/**
 * @param {import('mdast').Nodes} node
 * @returns {string}
 */
function plainText(node) {
	if ('children' in node) {
		return node.children.map(plainText).join(inline.has(node.type) ? '' : ' ');
	}
	switch (node.type) {
		case 'text':
		case 'inlineCode':
		case 'code':
		case 'inlineMath':
		case 'math':
			return node.value;
		case 'image':
			return node.alt ?? '';
		case 'break':
			return ' ';
		default:
			// Skip raw HTML, MDX imports, expressions and link definitions.
			return '';
	}
}

/**
 * @param {import('mdast').Nodes} node
 * @returns {boolean}
 */
function hasMermaid(node) {
	if (node.type === 'code') return node.lang === 'mermaid';
	return 'children' in node && node.children.some(hasMermaid);
}

/** @type {import('unified').Plugin<[], import('mdast').Root>} */
export default function remarkPostText() {
	return (tree, file) => {
		const frontmatter = file.data.astro?.frontmatter;
		if (frontmatter && !frontmatter.draft) {
			frontmatter.plainText = plainText(tree).replace(/\s+/g, ' ').trim();
			frontmatter.hasMermaid = hasMermaid(tree);
		}
	};
}
