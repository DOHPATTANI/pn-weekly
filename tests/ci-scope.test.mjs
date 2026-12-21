import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { classifyChanges, chooseLane, chooseScope, pageSpecFiles, sectionDistanceScope } from '../tools/ci-scope.mjs';

const css = 'M\0src/reference-shell.css\0M\0styles.css\0';
test('requires both the approved presentation source and generated stylesheet', () => {
  assert.equal(classifyChanges(css), 'ui-css');
  assert.equal(classifyChanges('M\0styles.css\0M\0src/reference-shell.css\0'), 'ui-css');
  for (const diff of ['', css.slice(0,-1), 'M\0styles.css\0', 'M\0styles.css\0M\0styles.css\0',
    css.replace(/^M/, 'D'), css.replace('M\0styles.css', 'A\0styles.css'), css.replace('styles.css', 'Styles.css'),
    ...['app.js','src/pages/weekly.js','src/operations.js','supabase/migrations/010.sql','.github/workflows/ci.yml',
      'package-lock.json','tools/ci-scope.mjs','docs/DESIGN.md','file\nM\tstyles.css'].map(p => css+`M\0${p}\0`)]) {
    assert.equal(classifyChanges(diff), 'full', JSON.stringify(diff));
  }
});

test('checks the actual checkout and ancestor for both events; unknown and mixed changes go full', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'pn-ci-scope-'));
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore','pipe','pipe'] }).trim();
  const write = (p, v) => writeFileSync(join(cwd, p), v);
  try {
    git('init','-q'); git('config','user.email','ci@example.invalid'); git('config','user.name','Fixture');
    mkdirSync(join(cwd,'src'));
    write('src/reference-shell.css','body{}'); write('styles.css','body{}'); write('app.js','void 0');
    git('add','.'); git('commit','-qm','base'); const base=git('rev-parse','HEAD');
    write('src/reference-shell.css','body{color:black}'); write('styles.css','body{color:black}');
    git('commit','-qam','style'); const ui=git('rev-parse','HEAD');
    for (const event of ['push','pull_request']) assert.equal(chooseLane({event,base,head:ui,cwd}),'ui-css');
    for (const params of [{event:'workflow_dispatch',base,head:ui},{event:'push',head:ui,base:'0'.repeat(40)},
      {event:'push',base:'a'.repeat(40),head:ui},{event:'push',base:ui,head:ui},{event:'push',base,head:base},
      {event:'pull_request',base:'--output=x',head:ui}]) assert.equal(chooseLane({...params,cwd}),'full');
    git('switch','-qc','unrelated',base);
    write('app.js','void 1'); git('commit','-qam','unrelated'); const other=git('rev-parse','HEAD');
    git('switch','-q','--detach',ui);
    assert.equal(chooseLane({event:'push',base:other,head:ui,cwd}),'full');
    write('app.js','void 2'); git('commit','-qam','runtime'); const mixed=git('rev-parse','HEAD');
    assert.equal(chooseLane({event:'push',base,head:mixed,cwd}),'full');
  } finally { rmSync(cwd,{recursive:true,force:true}); }
});

test('a page-only diff permits only owned bundles, trusted pins, and the affected suites', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'pn-ci-owned-'));
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const write = (path, contents) => writeFileSync(join(cwd, path), contents);
  const hash = s => createHash('sha256').update(s).digest('hex');
  const app = (hwy, dash, source = 'const shared = true;') =>
    `const PN_OFFLINE_ID="${hash(hwy + dash).slice(0, 16)}";\nconst PN_OFFLINE_DIGESTS=${JSON.stringify({
      'highway-page.js': hash(hwy), 'dashboard-page.js': hash(dash), 'roadnet.js': hash('shared'),
    })};\n${source}\n`;
  const commit = name => { git('add', '.'); git('commit', '-qm', name); return git('rev-parse', 'HEAD'); };
  try {
    git('init', '-q'); git('config', 'user.email', 'ci@example.invalid'); git('config', 'user.name', 'Fixture');
    mkdirSync(join(cwd, 'src/pages'), { recursive: true });
    mkdirSync(join(cwd, 'tests/visual'), { recursive: true });
    for (const p of ['src/pages/highways.js', 'highway-page.js', 'src/pages/dashboard.js', 'dashboard-page.js']) write(p, 'old');
    write('src/manifest.json', JSON.stringify({'highway-page.js':['src/pages/highways.js'],
      'dashboard-page.js':['src/pages/dashboard.js','src/pages/dashboard-widget.js']}));
    write('src/pages/dashboard-widget.js','initial');
    write('app.js', app('old', 'old')); const base = commit('base');
    mkdirSync(join(cwd, 'docs'));
    write('docs/change.md', 'note');
    const notes = commit('docs');
    assert.deepEqual(chooseScope({event:'push',base,head:notes,cwd}), {lane:'page-only',pages:['docs-only']});
    write('docs/config.js', 'shared');
    assert.equal(chooseLane({event:'push',base,head:commit('mixed'),cwd}), 'full');
    git('reset','--hard',notes);
    write('src/pages/highways.js', 'new'); write('highway-page.js', 'new'); write('app.js', app('new', 'old'));
    write('tests/visual/highway-test.spec.ts', 'test');
    const owned = commit('highways only');
    const scope = head => chooseScope({ event: 'pull_request', base, head, cwd });
    assert.deepEqual(scope(owned), { lane: 'page-only', pages: ['highways'] });
    write('tests/visual/dashboard-test.spec.ts', 'test');
    assert.deepEqual(pageSpecFiles(['highways'], join(cwd, 'tests/visual')).map(p => p.split('/').pop()), ['highway-test.spec.ts']);
    assert.throws(() => pageSpecFiles(['weekly'], join(cwd, 'tests/visual')), /Missing/);
    assert.deepEqual(scope(commit('another owned test')), {lane:'page-only', pages:['dashboard','highways']});
    git('reset', '--hard', owned);
    write('tests/visual/unknown.spec.ts','test');
    assert.equal(scope(commit('unknown test')).lane,'full');
    git('reset', '--hard', owned);
    write('src/pages/dashboard-widget.js','changed'); write('dashboard-page.js','widget');
    write('app.js',app('new','widget'));
    assert.deepEqual(scope(commit('component in second bundle')), {lane:'page-only',pages:['dashboard','highways']});
    git('reset', '--hard', owned);
    write('src/pages/dashboard.js', 'dash'); write('dashboard-page.js', 'dash'); write('app.js', app('new', 'dash'));
    const two = commit('two affected pages');
    assert.deepEqual(scope(two), { lane: 'page-only', pages: ['dashboard', 'highways'] });
    for (const [name, path, value] of [
      ['shared app change', 'app.js', app('new', 'dash', 'const shared = false;')],
      ['fake pin', 'app.js', app('new', 'not the deployed bundle')],
      ['changed other pin', 'app.js', app('new', 'dash').replace(hash('shared'), hash('changed'))],
      ['entry point', 'src/pages/highways-entry.js', 'shared startup'],
      ['shared code', 'src/cloud-client.js', 'changed'],
    ]) {
      write(path, value);
      assert.equal(scope(commit(name)).lane, 'full', name);
      git('reset', '--hard', two);
    }
    git('rm', 'highway-page.js');
    assert.equal(scope(commit('deleted bundle')).lane, 'full');
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test('format-only section cells need only value tests; alignment additionally needs narrow layout', () => {
  const src = [
    "  return '<div data-section-two-lane-distance><strong>'+(value.km===null?'ไม่ระบุ':value.km.toFixed(3))+'</strong>'",
    '        <td class="num tabular-nums">${hwEsc(sec.lengthKm)}</td>',
    '        <td class="num tabular-nums">${renderSectionTwoLane(sec)}</td>',
    "  const total=calculateSectionDistance(sections);",
  ].join('\n');
  const formatted =
    " const formatSectionDistanceKm=value=>value!==null&&value!==undefined&&value!==''&&Number.isFinite(Number(value))?Number(value).toFixed(3):'ไม่ระบุ';\n"+
    src.replace("(value.km===null?'ไม่ระบุ':value.km.toFixed(3))","formatSectionDistanceKm(value.km)")
      .replace("hwEsc(sec.lengthKm)","hwEsc(formatSectionDistanceKm(sec.lengthKm))");
  assert.equal(sectionDistanceScope(src,formatted),'control-section-table-text');
  assert.equal(sectionDistanceScope(formatted,formatted.replace('num tabular-nums','num tabular-nums text-right')),'control-section-table-layout');
  for(const altered of [
    formatted,
    formatted.replace('calculateSectionDistance(sections)','calculateSectionDistance([])'),
    formatted.replace('formatSectionDistanceKm(value.km)','saveDistance(value.km)'),
    formatted.replace('num tabular-nums','num tabular-nums hidden'),
    formatted.replace('Number(value).toFixed(3)','Number(999).toFixed(3)'),
    formatted+'\n  const otherTab=renderPavement();',
  ]) assert.equal(sectionDistanceScope(formatted,altered),null);
});

test('CI-only changes, visual test ownership and unknown mixed inputs', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'pn-routing-'));
  const git = (...args) => execFileSync('git', args, {cwd,encoding:'utf8'}).trim();
  const commit = () => { git('add','.'); git('commit','-qm','fixture'); return git('rev-parse','HEAD'); };
  try {
    git('init','-q'); git('config','user.email','test@example.invalid'); git('config','user.name','Test');
    mkdirSync(join(cwd,'tools')); mkdirSync(join(cwd,'tests/visual'),{recursive:true});
    const write = path => writeFileSync(join(cwd,path),'changed');
    writeFileSync(join(cwd,'tools/ci-scope.mjs'),'base');
    const base = commit();
    const scope = () => chooseScope({event:'pull_request',base,head:commit(),cwd});
    write('tools/ci-scope.mjs');
    assert.equal(scope().lane,'ci-only');
    write('src.js');
    assert.equal(scope().lane,'full');
    git('reset','--hard',base);
    write('tests/visual/sticky-identity-surface.spec.ts');
    assert.deepEqual(scope(),{lane:'page-only',pages:['projects','weekly']});
    write('app.js');
    assert.equal(scope().lane,'full');
  } finally { rmSync(cwd,{recursive:true,force:true}); }
});


test('browser verification uses Chromium on desktop and mobile only', () => {
  const root = new URL('../', import.meta.url);
  const read = path => readFileSync(new URL(path, root),'utf8');
  const config = read('playwright.config.ts');
  assert.match(config, /browserName:\s*['"]chromium['"]/);
  assert.deepEqual([...config.matchAll(/\bname:\s*['"]([^'"]+)['"]/g)].map(match => match[1]), ['desktop-reference','mobile-390']);
  const dateConfig = read('playwright.thai-date.config.ts');
  assert.match(dateConfig, /\.\.\.base/);
  assert.doesNotMatch(dateConfig, /\bbrowserName\s*:|\bprojects\s*:/);
  for (const name of readdirSync(new URL('.github/workflows/', root)).filter(name => /\.ya?ml$/.test(name))) {
    assert.doesNotMatch(read('.github/workflows/'+name), /\b(?:webkit|safari|tablet-768|PN_FOCUS_ENGINE|PN_DATE_ENGINE)\b/i, name);
  }
  for (const name of readdirSync(new URL('tests/', root)).filter(name => /\.browser\.mjs$/.test(name)).concat('source-only-release-offline.mjs')) {
    assert.doesNotMatch(read('tests/'+name), /\bwebkit\b/i, name);
  }
});
