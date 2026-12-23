import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
const root = new URL('../', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const source = (folder = 'src/') => readdirSync(new URL(folder, root), { withFileTypes: true })
  .flatMap(entry => entry.isDirectory() ? source(folder + entry.name + '/') : [folder + entry.name]);
const tokensFile = 'src/theme-tokens.css';
const chromeFile = 'src/shared-table-chrome.css';
const rendererFile = 'src/master-data.js';

test('operational table chrome loads once, after the shared theme and surface rules', () => {
  const manifest = JSON.parse(read('src/manifest.json'));
  const owners = Object.entries(manifest).flatMap(([bundle, inputs]) =>
    Array.isArray(inputs) ? inputs.filter(file => file === chromeFile).map(() => bundle) : []);
  assert.deepEqual(owners, ['styles.css']);
  const styles = manifest['styles.css'], chrome = styles.indexOf(chromeFile);
  for (const dependency of [tokensFile, 'src/reference-shell.css', 'src/dashboard-polish.css']) {
    const index = styles.indexOf(dependency);
    assert.ok(index >= 0 && index < chrome, dependency + ' must precede the central chrome');
  }
});
test('semantic gradients and row fills come from the central theme tokens', () => {
  const tokens = read(tokensFile), chrome = read(chromeFile), shell = read('src/reference-shell.css');
  for (const [role, tile] of Object.entries({ detail: 'blue', edit: 'teal', delete: 'rose' })) {
    const name = '--pn-icon-' + role + '-gradient';
    assert.match(tokens, new RegExp(name + ':\\s*linear-gradient\\([^;]*--pn-tile-' + tile + '-a[^;]*--pn-tile-' + tile + '-b'));
    assert.ok(shell.includes('var(' + name + ')'), role + ' must consume the shared gradient');
  }
  for (const role of ['success', 'warning', 'danger', 'info', 'neutral', 'delivery', 'expense']) for (const endpoint of ['a', 'b']) {
    const token = '--pn-badge-' + role + '-' + endpoint;
    assert.match(tokens, new RegExp(token + ':\\s*var\\(--pn-tile-'));
    assert.ok(chrome.includes('var(' + token + ')'), token + ' must feed the central badge');
  }
  for (const role of ['contract', 'work']) for (const endpoint of ['a', 'b']) {
    const name = '--pn-id-' + role + '-' + endpoint;
    assert.match(tokens, new RegExp(name + ':\\s*var\\(--pn-tile-neutral-' + endpoint + '\\)'));
    assert.ok(chrome.includes('var(' + name + ')'), name + ' must feed the central identity badge');
  }
  assert.match(tokens, /--pn-table-row-surface:\s*var\(--bg-surface\)/);
  assert.match(tokens, /--pn-table-row-stripe:\s*color-mix\([^;]*var\(--primary\)[^;]*var\(--bg-surface\)/);
  assert.match(chrome, /tr:nth-child\(odd\)[^{]*\{[^}]*var\(--pn-table-row-stripe\)/);
  assert.match(chrome, /\btd:is\(\.management-column,\.identity-column\)[^{]*\{[^}]*var\(--pn-pin-row-fill/);
});
test('migrated operational sources call shared renderers and do not mint raw status/action markup', () => {
  const renderers = read(rendererFile);
  for (const fn of ['renderIconAction', 'renderPnStatusBadge']) assert.match(renderers, new RegExp('export function ' + fn + '\\('));
  const expected = {
    'operations.js': ['renderIconAction', 'renderPnStatusBadge'],
    'pages/weekly-table.js': ['renderIconAction', 'renderPnStatusBadge'],
    'pages/p301.js': ['renderIconAction', 'renderPnStatusBadge'],
    'pages/highways.js': ['renderIconAction', 'renderPnStatusBadge'],
    'pages/asset-history.js': ['renderIconAction'],
    'pages/projects-table.js': ['renderPnStatusBadge'],
    'pages/quality.js': ['renderIconAction'],
    'pages/reports.js': ['renderIconAction'],
    'local-storage.js': ['renderPnStatusBadge'],
    'registry-import.js': ['renderPnStatusBadge'],
  };
  for (const [file, names] of Object.entries(expected)) for (const name of names)
    assert.ok(new RegExp('\\b' + name + '\\s*\\(').test(read('src/' + file)), file + ' must call ' + name);
  const exceptions = {
    'src/operations.js': ['<span class="pill warn">${rows.length}</span></h2>'],
    'src/pages/highways.js': ['<span class="pill danger">${hwEsc(hwIssueLabel(e))}</span>', '<span class="pill warn">${hwEsc(hwIssueLabel(w))}</span>', '<button type="button" class="btn pn-icon-action" data-hw-close-import-dialog'],
    'src/table-management.js': ['<summary class="btn pn-icon-action" aria-label="ปรับคอลัมน์"'],
    'src/registry-dialogs.js': ["renderModalAction(action,{hook:'data-contract-child-'+action,value:index,iconOnly:true,className:'pn-icon-action'}).replace('<button ','<button data-pn-icon-action="],
  };
  const violations = [];
  for (const file of source().filter(file => file.endsWith('.js') && file !== rendererFile)) {
    read(file).split(/\r?\n/).forEach((line, index) => {
      let markup = line;
      for (const fragment of exceptions[file] ?? []) markup = markup.replace(fragment, '');
      const rawSharedMarkup = /\bdata-pn-icon-action\s*=|\bclass\s*=\s*["'][^"']*\b(?:pn-status-badge|pn-icon-action)\b/i;
      const rawStatusTone = /\bclass\s*=\s*["']pill\s+(?:success|warning|danger|good|warn|bad|ok)\b/i;
      if (rawSharedMarkup.test(markup) || rawStatusTone.test(markup)) violations.push(file + ':' + (index + 1));
    });
  }
  assert.deepEqual(violations, [], 'Use the shared action or semantic status renderer; ordinary info/count pills are not status badges');
});
test('other stylesheets cannot repaint shared action, badge or identity selectors', () => {
  const knownSharedOwners = new Set([chromeFile, 'src/reference-shell.css']);
  const violations = [];
  for (const file of source().filter(file => file.endsWith('.css') && !knownSharedOwners.has(file))) {
    const css = read(file).replace(/\/\*[\s\S]*?\*\//g, '');
    for (const [, selectors, declarations] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const effective = selectors.replace(/:not\(\s*\.pn-(?:(?:status|identity)-badge|icon-action)\s*\)/g, '');
      if (/(?:\.pn-(?:status-badge|identity-badge|icon-action)\b|\[data-pn-icon-action\b)/.test(effective)
        && /(?:^|;)\s*(?:background(?:-image|-color)?|color|border-color|--pn-(?:badge|identity|icon)-[\w-]+)\s*:/.test(declarations)) violations.push(file + ': ' + selectors.trim());
    }
  }
  assert.deepEqual(violations, [], 'Paint shared table controls centrally; page CSS can still own layout and explicit legacy fallbacks');
});
