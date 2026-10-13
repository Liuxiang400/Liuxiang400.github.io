// Global site info.
// Derived from `profile` in src/data/cv.ts, so the header brand, <title> and RSS
// title all follow a single source of truth.
// Want the site to be called something else (e.g. "Xiang's Blog")? Replace the
// two lines below with plain strings.
import { profile } from './data/cv';

export const SITE_TITLE = profile.name;
export const SITE_DESCRIPTION = profile.tagline;
