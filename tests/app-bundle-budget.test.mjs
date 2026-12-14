import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = name => readFileSync(new URL('../'+name, import.meta.url));

test('app entry stays under 5,000 physical lines and packages its controller modules', () => {
 const app = read('app.js');
 const lines = (buffer => buffer.toString('utf8').split(/\r?\n/).length - Number(buffer.at(-1) === 10))(app);
 assert.ok(lines < 5000, 'app.js has '+lines+' physical lines; move route-specific code into its own module');
 const manifest = JSON.parse(read('src/manifest.json'));
 for(const module of ['highway-controller.js','pavement-ledger.js']){
  assert.ok(manifest[module]?.length, module+' must be a deployable bundle');
  assert.ok(read(module).length>0);
  assert.ok(app.toString('utf8').includes("'./"+module+"'"), module+' must be wired to the app');
 }
});
