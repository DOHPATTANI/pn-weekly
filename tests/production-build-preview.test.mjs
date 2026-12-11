import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { access, mkdir, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const root = new URL('../', import.meta.url);

test('production rebuild excludes both current and stale design fixtures', async () => {
  const preview = new URL('dist/design-preview/', root);
  await mkdir(preview, { recursive: true });
  await writeFile(new URL('previous-build-preview.txt', preview), 'stale preview fixture');
  await run(process.execPath, ['tools.mjs', 'build'], { cwd: fileURLToPath(root) });

  const assets = await readdir(new URL('dist/', root));
  assert(!assets.includes('design-preview'), 'design prototype must not be in the deployment artifact');
  for (const file of ['index.html', '404.html', 'manifest.webmanifest', 'app.js', 'styles.css', 'THSarabun.ttf', 'icons/icon-192.png']) {
    await access(new URL('dist/' + file, root));
  }
  await access(new URL('design-preview/style-explorer.html', root));
});
