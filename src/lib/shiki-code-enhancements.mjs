/**
 * Zero-dependency Shiki transformer adding:
 * - Filename: `title="..."` or `file="..."`
 * - Source version/commit: `version="..."` or `ref="..."`
 * - Optional source permalink: `url="..."`
 * - Key line highlights: `{1,3-5}`, `hl="1,3-5"`, or trailing `[!code highlight]` / `[!code hl]`
 * - Diff markers: `add="2"`, `del="3"`, trailing `[!code ++]` / `[!code --]`, or `diff` language
 * - Default wrap flag: `wrap`
 */

/** @param {string | undefined} spec */
function parseRanges(spec) {
	const set = new Set();
	if (!spec) return set;
	for (const part of spec.split(',')) {
		const trimmed = part.trim();
		if (!trimmed) continue;
		const range = trimmed.match(/^(\d+)\s*-\s*(\d+)$/);
		if (range) {
			const start = Number(range[1]);
			const end = Number(range[2]);
			for (let n = Math.min(start, end); n <= Math.max(start, end); n++) set.add(n);
		} else if (/^\d+$/.test(trimmed)) {
			set.add(Number(trimmed));
		}
	}
	return set;
}

/** @param {string} raw @param {string[]} keys */
function readAttr(raw, keys) {
	for (const key of keys) {
		const match = raw.match(new RegExp(`(?:^|\\s)${key}=(?:(["'])(.*?)\\1|([^\\s]+))`));
		if (match) return match[2] ?? match[3];
	}
	return undefined;
}

const NOTATION_RE = /\s*(?:\/\/|#|--|\/\*)\s*\[!code\s+(highlight|hl|\+\+|--)\]\s*(?:\*\/)?$/;

/** @returns {import('shiki').ShikiTransformer} */
export default function shikiCodeEnhancements() {
	return {
		name: 'xiang-code-enhancements',
		preprocess(code, options) {
			const raw = options.meta?.__raw ?? '';
			const file = readAttr(raw, ['file', 'title']);
			const version = readAttr(raw, ['version', 'ref']);
			const url = readAttr(raw, ['url']);
			const braceMatch = raw.match(/\{([0-9,\s-]+)\}/);
			const hl = parseRanges(braceMatch?.[1] ?? readAttr(raw, ['hl', 'highlight']));
			const add = parseRanges(readAttr(raw, ['add']));
			const del = parseRanges(readAttr(raw, ['del']));
			const wrap = /(?:^|\s)wrap(?:\s|$)/.test(raw);
			const isDiffLang = options.lang === 'diff';

			const lines = code.split('\n');
			const cleaned = lines.map((line, idx) => {
				const num = idx + 1;
				if (isDiffLang) {
					if (line.startsWith('+') && !line.startsWith('+++')) add.add(num);
					else if (line.startsWith('-') && !line.startsWith('---')) del.add(num);
					return line;
				}
				const match = line.match(NOTATION_RE);
				if (!match) return line;
				const kind = match[1];
				if (kind === 'highlight' || kind === 'hl') hl.add(num);
				else if (kind === '++') add.add(num);
				else if (kind === '--') del.add(num);
				return line.slice(0, match.index);
			});

			options.meta = {
				...options.meta,
				__enhanced: { file, version, url, hl, add, del, wrap, isDiffLang },
			};
			return cleaned.join('\n');
		},
		pre(node) {
			const info = this.options.meta?.__enhanced;
			if (!info) return;
			if (info.file) node.properties['data-file'] = info.file;
			if (info.version) node.properties['data-version'] = info.version;
			if (info.url) node.properties['data-url'] = info.url;
			if (info.wrap) this.addClassToHast(node, 'is-wrapped');
			if (info.add.size > 0 || info.del.size > 0) {
				node.properties['data-has-diff'] = info.isDiffLang ? 'patch' : 'inline';
			}
		},
		line(node, line) {
			const info = this.options.meta?.__enhanced;
			if (!info) return;
			if (info.hl.has(line)) this.addClassToHast(node, 'line-hl');
			if (info.add.has(line)) this.addClassToHast(node, 'line-add');
			if (info.del.has(line)) this.addClassToHast(node, 'line-del');
		},
	};
}
