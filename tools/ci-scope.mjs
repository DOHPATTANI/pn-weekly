import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { checkRelease, releaseProductPaths, stripReleaseMetadata } from './release-version.mjs';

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

const sectionDistanceSpec = 'tests/visual/highway-control-section-table.spec.ts';
const sectionText = 'control-section-table-text';
const sectionLayout = 'control-section-table-layout';
const cellClasses = '(num tabular-nums(?: (?:text-left|text-right|text-center|whitespace-nowrap))*)';

export function sectionDistanceScope(before, after) {
  // Only recognized pure display expressions and allowlisted classes in these two cells.
  function strip(code) {
    const matchOne = (re, replacement, optional = false) => {
      const m = [...code.matchAll(re)];
      if (m.length > 1 || (!optional && m.length !== 1)) throw Error('Unexpected section display');
      code = code.replace(re, replacement);
      return m[0]?.[1];
    };
    matchOne(/^ const formatSectionDistanceKm=value=>value!==null&&value!==undefined&&value!==''&&Number\.isFinite\(Number\(value\)\)\?Number\(value\)\.toFixed\([0-6]\):'(?:ไม่ระบุ|–|—|-)';\n/gm, '', true);
    matchOne(/^  return '<div data-section-two-lane-distance><strong>'\+(?:formatSectionDistanceKm\(value\.km\)|\(value\.km===null\?'ไม่ระบุ':value\.km\.toFixed\(3\)\))\+'<\/strong>'$/gm, '  SECTION_TWO_LANE_TEXT');
    const left = matchOne(new RegExp('^        <td class="' + cellClasses +
      '">\\$\\{hwEsc\\((?:sec\\.lengthKm|formatSectionDistanceKm\\(sec\\.lengthKm\\))\\)\\}</td>$','gm'), '        SECTION_TOTAL_CELL');
    const right = matchOne(new RegExp('^        <td class="' + cellClasses +
      '">\\$\\{renderSectionTwoLane\\(sec\\)\\}</td>$','gm'), '        SECTION_TWO_LANE_CELL');
    return {code, classes: [left, right].join('|')};
  }
  try {
    const a = strip(before), b = strip(after);
    if (before === after || a.code !== b.code) return null;
    return a.classes === b.classes ? sectionText : sectionLayout;
  } catch { return null; }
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
    const read = (ref, path) => git(['show', `${ref}:${path}`], cwd);
    // Omit only a verified managed release marker/label delta, never a real shell/pin edit.
    // The separate release-intent workflow gate remains mandatory and read-only.
    if (files.has('index.html')) {
      if (files.get('index.html') !== 'M') return full;
      const baseHtml = read(base, 'index.html'), currentHtml = read(head, 'index.html');
      if (stripReleaseMetadata(baseHtml) !== stripReleaseMetadata(currentHtml)) return full;
      const product = releaseProductPaths({paths:[...files.keys()],readBase:p=>read(base,p),readCurrent:p=>read(head,p)}).length>0;
      if (checkRelease({baseHtml,currentHtml,product}).status !== 'release-verified') return full;
      files.delete('index.html');
      if (!files.size) return full;
    }
    // Only ordinary Markdown notes. Keep deletes, renames and unknown inputs conservative.
    for (const [path, status] of files) {
      if (['A', 'M'].includes(status) && /^docs\/([a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.md$/.test(path)) files.delete(path);
    }
    if (parts.length && !files.size) return { lane: 'page-only', pages: ['docs-only'] };
    const ciFiles = new Set(['.github/workflows/ci.yml', 'tools/ci-scope.mjs', 'tools/ci-pr-proof.mjs',
      'tests/ci-scope.test.mjs', 'tests/ci-pr-proof.test.mjs', 'tools/release-version.mjs', 'tests/release-version.test.mjs']);
    const shadowFiles = new Set(['.github/workflows/impact-shadow.yml', ...[
      'fixture.mjs','graph.mjs','graph.test.mjs','mutation.test.mjs','probe.config.mjs','probe.spec.mjs','reporter.mjs','shadow.mjs'
    ].map(name => 'tools/impact/' + name)]);
    if (files.size && [...files].every(([path, status]) =>
      (status === 'M' && ciFiles.has(path)) || (['A','M'].includes(status) && shadowFiles.has(path)))) {
      return { lane: 'ci-only', pages: [] };
    }
    if (files.size === 2 && [...files].every(([p, status]) => cssOnly.has(p) && status === 'M')) {
      return { lane: 'ui-css', pages: [] };
    }
    // Union of all page bundles and suites. Never infer ownership of a shared entry point.
    const affected = new Set();
    const sources = [];
    for (const [path, status] of files) {
      const spec = /^tests\/visual\/([a-zA-Z0-9-]+\.spec\.ts)$/.exec(path);
      if (spec && ['A','M'].includes(status)) {
        const owners = Object.keys(pages).filter(key => testOwned(key, spec[1]));
        if (!owners.length) return full;
        for (const key of owners) affected.add(key);
      } else if (status === 'M' && path.startsWith('src/') && path.endsWith('.js')) {
        sources.push(path);
      } else if (status !== 'M' || (path !== 'app.js' && !path.endsWith('-page.js'))) return full;
    }
    const bundles = new Set();
    if (sources.length) {
      const manifest = JSON.parse(read(base, 'src/manifest.json'));
      for (const path of sources) {
        const outputs = Object.keys(manifest).filter(k => manifest[k].includes(path));
        if (!outputs.length) return full;
        for (const output of outputs) {
          const key = Object.keys(pages).find(k => output === `${pages[k][0]}-page.js`);
          if (!key || files.get(output) !== 'M') return full;
          bundles.add(output);
          affected.add(key);
        }
      }
    }
    const selected = [...affected].sort();
    if (!selected.length) return full;
    const owned = new Set(['app.js', ...bundles, ...sources]);
    if ([...files.keys()].some(path => !owned.has(path) && !path.startsWith('tests/visual/'))) return full;
    if (!bundles.size) return files.has('app.js') ? full : { lane:'page-only', pages:selected };
    if (files.get('app.js') !== 'M') return full;
    if (!appPinsOnly(read(base, 'app.js'), read(head, 'app.js'), [...bundles], path => read(head, path))) return full;
    if (sources.length === 1 && sources[0] === 'src/pages/highways.js' && selected.length === 1 && selected[0] === 'highways' &&
        [...files.keys()].every(path => owned.has(path) || path === sectionDistanceSpec)) {
      const source = 'src/pages/highways.js';
      const part = sectionDistanceScope(read(base, source), read(head, source));
      if (part) return { lane: 'page-only', pages: [part] };
    }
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
    const keys = (process.env.PN_CI_PAGES || '').split(',').filter(Boolean);
    const execute = args => execFileSync('npx', ['--no-install', 'playwright', 'test', ...args], {
      stdio: 'inherit', env: { ...process.env, PN_FOCUS_ENGINE: 'chromium' },
    });
    if (keys.length === 1 && keys[0] === 'docs-only') {
      console.log('Markdown only: keeping source, build, popup and offline checks.');
    } else if (keys.length === 1 && (keys[0] === sectionText || keys[0] === sectionLayout)) {
      if (keys[0] === sectionText) {
        execute([sectionDistanceSpec, '--project=desktop-reference', '--grep', 'section distance cell values']);
      } else {
        execute([sectionDistanceSpec, '--project=desktop-reference', '--project=mobile-390', '--grep',
          'section distance table fits the current pane']);
      }
    } else {
      const specs = pageSpecFiles(keys);
      if (process.env.GITHUB_STEP_SUMMARY) {
        const lines = keys.map(key => {
          const owned = specs.filter(path => testOwned(key, path.split('/').pop()));
          return `- ${key} → ${owned.join(', ')}`;
        });
        appendFileSync(process.env.GITHUB_STEP_SUMMARY, ['### Selected page suites', ...lines, ''].join('\n'));
      }
      execute(specs);
    }
  } else {
    let scope = chooseScope({ event: process.env.GITHUB_EVENT_NAME, base: process.env.CI_DIFF_BASE, head: process.env.GITHUB_SHA });
    // A CI-only push may have superseded an unfinished application deployment.
    if (scope.lane === 'ci-only' && process.env.GITHUB_EVENT_NAME === 'push') {
      try {
        const repo = process.env.GITHUB_REPOSITORY;
        const runs = JSON.parse(execFileSync('gh', ['api',
          `repos/${repo}/actions/workflows/ci.yml/runs?event=push&branch=main&head_sha=${process.env.CI_DIFF_BASE}&status=success&per_page=1`],
          {encoding:'utf8', timeout:10000})).workflow_runs;
        const id = runs[0]?.id;
        if (!Number.isSafeInteger(id)) throw Error('Missing successful base');
        const {jobs} = JSON.parse(execFileSync('gh', ['api', `repos/${repo}/actions/runs/${id}/jobs`],
          {encoding:'utf8', timeout:10000}));
        if (!jobs.some(j => j.name === 'deploy' && j.conclusion === 'success')) throw Error('Base not deployed');
      } catch {
        console.log('Base deployment unconfirmed; keeping full release checks.');
        scope = {lane:'full', pages:[]};
      }
    }
    const output = `lane=${scope.lane}\npages=${scope.pages.join(',')}\n`;
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, output);
    process.stdout.write(output);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY,
      `CI scope: ${scope.lane} — ${scope.pages.join(', ') || (scope.lane === 'ci-only' ? 'workflow and scope checks only' : scope.lane === 'ui-css' ? 'paired stylesheets' : 'shared, mixed or unverified inputs')}\n`);
  }
}
