import fs from 'fs';
import path from 'path';

/**
 * Single source of truth for which page URLs exist. Anything else is a 404.
 * Used by server.ts (Node hosting) and scripts/generate-agent-files.ts
 * (the .htaccess used on static LiteSpeed hosting).
 */

/** Top-level SPA pages (without leading slash). '' is the homepage. */
export const PAGE_ROUTES = [
  '',
  'destinations',
  'trips',
  'itineraries',
  'services',
  'venues',
  'about',
  'blog',
  'partner',
  'contact',
  'terms',
  'privacy',
];

/** Trip detail slugs, read from the published sitemap (/trip/<slug>). */
export function loadTripSlugs(rootDir: string = process.cwd()): string[] {
  const sitemapPath = path.join(rootDir, 'public', 'sitemap.xml');
  if (!fs.existsSync(sitemapPath)) return [];
  const xml = fs.readFileSync(sitemapPath, 'utf-8');
  const slugs = new Set<string>();
  for (const match of xml.matchAll(/<loc>https?:\/\/[^/<]+\/trip\/([a-z0-9-]+)\/?<\/loc>/gi)) {
    slugs.add(match[1].toLowerCase());
  }
  return [...slugs].sort();
}

/** Returns true if the request path is a real page that the SPA renders. */
export function createRouteMatcher(tripSlugs: string[]): (pathname: string) => boolean {
  const pages = new Set(PAGE_ROUTES);
  const trips = new Set(tripSlugs);
  return (pathname: string) => {
    const clean = pathname.toLowerCase().replace(/^\/+/, '').replace(/\/+$/, '');
    if (clean === 'index.html') return true;
    if (pages.has(clean)) return true;
    const trip = clean.match(/^trip\/([a-z0-9-]+)$/);
    return Boolean(trip && trips.has(trip[1]));
  };
}
