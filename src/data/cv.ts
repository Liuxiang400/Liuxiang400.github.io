// ============================================================================
//  Personal CV data — this is the only file you need to edit.
// ----------------------------------------------------------------------------
//  Both the homepage (/) and the about page (/about) read from here, so a
//  single edit keeps them in sync.
// ============================================================================

import type { ImageMetadata } from 'astro';
import avatarPlaceholder from '../assets/blog-placeholder-about.jpg';

export interface Link {
	label: string;
	href: string;
}

/** A research direction / area of interest */
export interface Interest {
	title: string;
	description: string;
}

/**
 * A timeline entry, shared by Education and Experience.
 * @param title    Bold primary line — the degree for education, the job title for experience
 * @param subtitle Secondary line — the school for education, the organisation for experience
 */
export interface TimelineEntry {
	title: string;
	subtitle: string;
	period: string;
	location?: string;
	details?: string[];
	tags?: string[];
}

export interface Publication {
	title: string;
	/** Author list. Append * to your own name for equal contribution; it is highlighted automatically. */
	authors: string[];
	venue: string;
	year: number;
	/** Extra note, e.g. "Spotlight (Top 5%)" or "Core contributor" */
	note?: string;
	links?: Link[];
	/** true puts this entry in the homepage highlights */
	selected?: boolean;
}

export interface Project {
	name: string;
	period?: string;
	description: string;
	tags?: string[];
	links?: Link[];
	/** true puts this entry in the homepage highlights */
	selected?: boolean;
}

// ---------------------------------------------------------------------------
//  Profile
// ---------------------------------------------------------------------------

export const profile = {
	/** Your name. Author lists are matched against this string for bolding. */
	name: 'Xiang Liu',
	/** Optional: your name in your native script. Leave empty to hide it. */
	nameZh: '',
	/** Your title */
	role: 'Undergraduate in Software Engineering',
	/** Your school or company */
	affiliation: 'Shanghai Jiao Tong University',
	/** One sentence about what you work on */
	tagline: 'Working on LLM agents for NPU kernel generation.',
	/** Your city */
	location: 'Shanghai, China',
	/** Shown as name[at]example[dot]com on the page, clickable to compose. */
	email: 'liuxiang417@sjtu.edu.cn',
	/** Drop a photo in src/assets/ and import it here. Set to null to hide the avatar. */
	avatar: null,
	/** Your links. The email is shown automatically, no need to repeat it here. */
	links: [
		{ label: 'GitHub', href: 'https://github.com/Liuxiang400' },
		// Uncomment once you have the real URLs — an href of '#' is a dead link.
		// { label: 'Google Scholar', href: 'https://scholar.google.com/citations?user=...' },
		// { label: 'LinkedIn', href: 'https://www.linkedin.com/in/...' },
	] as Link[],
};

/** Bio paragraphs for the about page, one string per paragraph */
export const bio: string[] = [
	'I am an undergraduate student in Software Engineering at Shanghai Jiao Tong University (SJTU). I am currently working on Agent4Kernel, and I am interested in large language models and agents.',
];

// ---------------------------------------------------------------------------
//  Research interests
// ---------------------------------------------------------------------------

/** Shown on both the homepage and the about page. */
export const interests: Interest[] = [
	{
		title: 'LLM & Agents',
		description: 'The capabilities and further applications of large language models and agents.',
	},
	// Add more areas here when you have them.
];

// ---------------------------------------------------------------------------
//  Education — newest first
// ---------------------------------------------------------------------------

export const education: TimelineEntry[] = [
	{
		title: 'B.Eng. in Software Engineering',
		subtitle: 'Shanghai Jiao Tong University',
		period: 'Sep 2024 – Jun 2028',
		location: 'Shanghai, China',
		details: ['GPA: 3.94/4.3', 'Academic Scholarship (Class C)'],
	},
];

// ---------------------------------------------------------------------------
//  Experience — internships, jobs, research — newest first
// ---------------------------------------------------------------------------

export const experience: TimelineEntry[] = [
	{
		title: 'Research Intern',
		subtitle: 'X-Lance Lab, Shanghai Jiao Tong University',
		period: 'Mar 2026 – Present',
		location: 'Shanghai, China',
		details: [
			'Hands-on work with the Ascend NPU platform',
			'Building a framework for NPU kernel generation',
		],
		tags: [],
	},
];

// ---------------------------------------------------------------------------
//  Publications — newest first
// ---------------------------------------------------------------------------

export const publications: Publication[] = [
	// {
	// 	title: 'Paper title',
	// 	authors: ['Liu Xiang*', 'Co-author'],
	// 	venue: 'Conference or journal name',
	// 	year: 2025,
	// 	note: 'Spotlight / equal contribution',
	// 	links: [
	// 		{ label: 'PDF', href: 'https://...' },
	// 		{ label: 'Code', href: 'https://...' },
	// 	],
	// 	selected: true,
	// },
];

// ---------------------------------------------------------------------------
//  Projects — newest first
// ---------------------------------------------------------------------------

export const projects: Project[] = [
	// {
	// 	name: 'Project name',
	// 	period: '2025',
	// 	description: 'What this project does, which problem it solves, and how it turned out.',
	// 	tags: ['Tech stack'],
	// 	links: [{ label: 'GitHub', href: 'https://...' }],
	// 	selected: true,
	// },
];

// ---------------------------------------------------------------------------
//  Derived data — you normally do not need to touch this
// ---------------------------------------------------------------------------

/** Homepage highlights: entries marked `selected`, falling back to the first 3. */
export const featuredPublications: Publication[] = (() => {
	const picked = publications.filter((p) => p.selected);
	return picked.length > 0 ? picked : publications.slice(0, 3);
})();

/** Homepage highlights: entries marked `selected`, falling back to the first 3. */
export const featuredProjects: Project[] = (() => {
	const picked = projects.filter((p) => p.selected);
	return picked.length > 0 ? picked : projects.slice(0, 3);
})();
