import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const [, , view, query, ...extra] = process.argv;
function fail(message) {
  console.error(message);
  process.exit(2);
}
if (!/^[a-z][a-z0-9]*$/i.test(view ?? '') || !query?.trim() ||
    query.length > 120 || /[\x00-\x1f\x7f]/.test(query) || extra.length) {
  fail('Usage: locate.mjs <view-key> <literal, max 120 characters>');
}

const map = readFileSync(new URL('../../../../docs/AI-ENTRY-MAP.md', import.meta.url), 'utf8');
const row = map.split('\n').filter(line => line.startsWith('|'))
  .map(line => line.split('|').map(cell => cell.trim()))
  .find(cells => cells[2] === '\x60' + view + '\x60');
if (!row) fail('Unknown view key; see docs/AI-ENTRY-MAP.md.');

const paths = [...new Set((row[4] + ' ' + row[5]).match(/\bsrc\/(?:[\w-]+\/)*[\w-]+\.(?:js|css)\b/g) ?? [])]
  .filter(path => !path.endsWith('.generated.css') && existsSync(root + path));
const tests = [...new Set(row[6]?.match(/\btests\/(?:[\w-]+\/)*[\w.-]+\.(?:mjs|ts)\b/g) ?? [])]
  .filter(path => existsSync(root + path));
if (!paths.length) fail('No source paths found for this view; review the entry map.');

const found = [];
for (const path of paths) {
  const result = spawnSync('rg', ['--no-config', '--color', 'never', '-n', '-o', '-F', '-m', '3', '--', query, path], {
    cwd: root, encoding: 'utf8', maxBuffer: 256_000,
  });
  if (result.error?.code === 'ENOENT') fail('ripgrep is unavailable; use grep -n -F on the files in the entry map.');
  if (result.error || ![0, 1].includes(result.status)) fail('Search failed for ' + path);
  for (const line of new Set((result.stdout ?? '').trimEnd().split('\n').filter(Boolean))) {
    found.push(path + ':' + line);
    if (found.length === 6) break;
  }
  if (found.length === 6) break;
}

console.log(found.join('\n') || 'No exact match in mapped source files.');
console.log('Mapped test candidates: ' + (tests.join(', ') || 'none listed; consult the entry map'));
process.exitCode = found.length ? 0 : 1;
