import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const cssOnly = new Set(['src/reference-shell.css', 'styles.css']);
const sha = /^[0-9a-f]{40}$/;
const missing = /^0+$/;
const git = (args, cwd) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });

export function classifyChanges(diff) {
  const parts = diff.split('\0');
  if (parts.pop() !== '' || parts.length !== 4) return 'full';
  const [firstStatus, firstPath, secondStatus, secondPath] = parts;
  if (firstStatus !== 'M' || secondStatus !== 'M' || firstPath === secondPath) return 'full';
  return cssOnly.has(firstPath) && cssOnly.has(secondPath) ? 'ui-css' : 'full';
}

// Only independently bundled page sources (not entry points, shared logic, or data).
const pages = {
  highways: ['highway', 'highway|pavement|roadnet|row'],
  dashboard: ['dashboard', 'dashboard'],
  weekly: ['weekly', 'weekly|route-owned-read-loader|sticky-identity-surface'],
  projects: ['projects', 'projects|contract|registry|province-g3|system-registry|payment-month|route-owned-read-loader|sticky-identity-surface'],
  'asset-history': ['asset-history', 'asset-history|asset-pavement|p301'],
  p301: ['p301', 'p301|asset-pavement'],
  reports: ['reports', 'reports|archive|edit-archive'],
  catalog: ['catalog', 'catalog'],
  audit: ['audit', 'audit'],
  quality: ['quality', 'quality'],
};
const pageSource = path => /^src\/pages\/([a-z0-9-]+)\.js$/.exec(path)?.[1];
const testOwned = (page, basename) => new RegExp(`^(?:${pages[page][1]})(?:-.*)?\\.spec\\.ts$`).test(basename);
const pinSize = /^[0-9a-f]{64}$/;

function appPinsOnly(baseApp, nextApp, bundles, read) {
  const split = source => {
    const pin = /^const PN_OFFLINE_ID="[0-9a-f]{16}";\nconst PN_OFFLINE_DIGESTS=(\{[^\n]+\});$/gm;
    const matches = [...source.matchAll(pin)];
    if (matches.length !== 1) return null;
    return { code: source.replace(pin, ''), pins: JSON.parse(matches[0][1]) };
  };
  const before = split(baseApp), after = split(nextApp);
  if (!before || !after || before.code !== after.code) return false;
  const keys = Object.keys(before.pins);
  if (keys.length !== Object.keys(after.pins).length || bundles.some(b => !keys.includes(b))) return false;
  return keys.every(k => pinSize.test(before.pins[k]) && (
    bundles.includes(k)
      ? before.pins[k] !== after.pins[k] && after.pins[k] === createHash('sha256').update(read(k)).digest('hex')
      : before.pins[k] === after.pins[k]
  ));
}

export function chooseScope({ event, base, head, cwd = process.cwd() }) {
  const full = { lane: 'full', pages: [] };
  if (!['pull_request', 'push'].includes(event) ||
      !sha.test(base || '') || !sha.test(head || '') || missing.test(base) || missing.test(head)) return full;
  try {
    if (git(['rev-parse', 'HEAD'], cwd).trim() !== head) return full;
    git(['merge-base', '--is-ancestor', base, head], cwd);
    const diff = git(['diff', '--name-status', '--no-renames', '-z', base, head, '--'], cwd);
    const oldLane = classifyChanges(diff);
    if (oldLane !== 'full') return { lane: oldLane, pages: [] };
    const parts = diff.split('\0');
    if (parts.pop() !== '' || parts.length % 2 !== 0) return full;
    const files = new Map();
    for (let i = 0; i < parts.length; i += 2) {
      if (files.has(parts[i + 1])) return full;
      files.set(parts[i + 1], parts[i]);
    }
    const selected = [...files].filter(([path, status]) => status === 'M' && Object.hasOwn(pages, pageSource(path)))
      .map(([path]) => pageSource(path)).sort();
    if (!selected.length) return full;
    const bundles = selected.map(page => `${pages[page][0]}-page.js`);
    const owned = new Set(['app.js', ...bundles, ...selected.map(page => `src/pages/${page}.js`)]);
    if ([...owned].some(path => files.get(path) !== 'M')) return full;
    for (const [path, status] of files) {
      if (owned.has(path)) continue;
      const p = /^tests\/visual\/([^/]+)$/.exec(path);
      if (!p || !['A', 'M'].includes(status) || !selected.some(page => testOwned(page, p[1]))) return full;
    }
    const read = (ref, path) => git(['show', `${ref}:${path}`], cwd);
    if (!appPinsOnly(read(base, 'app.js'), read(head, 'app.js'), bundles, path => read(head, path))) return full;
    return { lane: 'page-only', pages: selected };
  } catch {
    return full;
  }
}

export function chooseLane(args) { return chooseScope(args).lane; }

export function pageSpecFiles(keys, directory = 'tests/visual') {
  if (!keys.length || keys.some(k => !Object.hasOwn(pages, k))) throw Error('Unknown page scope');
  const files = readdirSync(directory).sort();
  if (keys.some(k => !files.some(f => testOwned(k, f)))) throw Error('Missing page regression files');
  return files.filter(f => keys.some(k => testOwned(k, f))).map(f => `${directory}/${f}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv[2] === '--page-tests') {
    const specs = pageSpecFiles((process.env.PN_CI_PAGES || '').split(',').filter(Boolean));
    execFileSync('npx', ['--no-install', 'playwright', 'test', ...specs], {
      stdio: 'inherit', env: { ...process.env, PN_FOCUS_ENGINE: 'chromium' },
    });
  } else {
    const scope = chooseScope({ event: process.env.GITHUB_EVENT_NAME, base: process.env.CI_DIFF_BASE, head: process.env.GITHUB_SHA });
    const output = `lane=${scope.lane}\npages=${scope.pages.join(',')}\n`;
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, output);
    process.stdout.write(output);
  }
}
