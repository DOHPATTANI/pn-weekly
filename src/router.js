// Shared Path URL Router & Page Registry (Single Source of Truth for all 10 routes).
const PN_PAGES = Object.create(null);

export const ROUTE_SLUGS = Object.freeze({
 dashboard: 'dashboard',
 weekly: 'weekly',
 projects: 'projects',
 p301: 'p301',
 assetHistory: 'asset-history',
 highways: 'highways',
 reports: 'reports',
 catalog: 'catalog',
 audit: 'audit',
 settings: 'settings',
 quality: 'quality'
});

const SLUG_TO_VIEW = Object.freeze(
 Object.fromEntries(Object.entries(ROUTE_SLUGS).map(([k, v]) => [v.toLowerCase(), k]))
);

/** Detect deployment base path ('/pn-weekly' on GitHub Pages or subpath, '' at root). */
export function detectBasePath(pathname = (typeof location !== 'undefined' ? location.pathname : '/')) {
 const clean = String(pathname || '/');
 if (clean === '/pn-weekly' || clean.startsWith('/pn-weekly/')) return '/pn-weekly';
 return '';
}

/** Resolve canonical app directory URL (with trailing slash) safe for relative assets. */
export function appBaseHref() {
 try {
  if (typeof import.meta !== 'undefined' && import.meta.url && /^https?:/.test(import.meta.url)) {
   return new URL('./', import.meta.url).href;
  }
 } catch {}
 if (typeof location !== 'undefined') {
  const base = detectBasePath(location.pathname);
  return location.origin + (base || '') + '/';
 }
 return '/';
}

/** Map canonical view key to clean path URL (e.g. '/pn-weekly/dashboard' or '/dashboard'). */
export function viewToPath(view, basePath = detectBasePath()) {
 const slug = ROUTE_SLUGS[view] || ROUTE_SLUGS.dashboard;
 const prefix = basePath && basePath !== '/' ? basePath.replace(/\/+$/, '') : '';
 return `${prefix}/${slug}`;
}

/** Map incoming URL pathname to a canonical view key, defaulting cleanly to 'dashboard'. */
export function pathToView(pathname = (typeof location !== 'undefined' ? location.pathname : '/'), basePath = detectBasePath(pathname)) {
 let rel = String(pathname || '/');
 if (basePath && rel.startsWith(basePath)) rel = rel.slice(basePath.length);
 rel = rel.replace(/^\/+|\/+$/g, '');
 if (!rel || rel === 'index.html' || rel === '404.html') return 'dashboard';
 const firstSegment = rel.split('/')[0].replace(/\.html$/i, '').toLowerCase();
 return SLUG_TO_VIEW[firstSegment] || 'dashboard';
}

/** Synchronize browser address bar with active view without reloading. */
export function syncBrowserRoute(view, { replace = false } = {}) {
 if (typeof history === 'undefined' || typeof location === 'undefined') return;
 if (!/^https?:/.test(location.protocol)) return;
 const targetPath = viewToPath(view, detectBasePath(location.pathname));
 if (location.pathname !== targetPath) {
  const method = replace ? 'replaceState' : 'pushState';
  try {
   history[method]({ view }, '', targetPath + (location.search || '') + (location.hash || ''));
  } catch {}
 }
}
