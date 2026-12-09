import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { classifyChanges, chooseLane } from '../tools/ci-scope.mjs';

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
