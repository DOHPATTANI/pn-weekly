import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const cssOnly = new Set(['src/reference-shell.css', 'styles.css']);
const sha = /^[0-9a-f]{40}$/;
const missing = /^0+$/;
const git = (args, cwd) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });

export function classifyChanges(diff) {
  const parts = diff.split('\0');
  if (parts.pop() !== '' || parts.length !== 4) return 'full';
  const [firstStatus, firstPath, secondStatus, secondPath] = parts;
  if (firstStatus !== 'M' || secondStatus !== 'M' || firstPath === secondPath) return 'full';
  return cssOnly.has(firstPath) && cssOnly.has(secondPath) ? 'ui-css' : 'full';
}

export function chooseLane({ event, base, head, cwd = process.cwd() }) {
  if (!['pull_request', 'push'].includes(event) ||
      !sha.test(base || '') || !sha.test(head || '') || missing.test(base) || missing.test(head)) return 'full';
  try {
    if (git(['rev-parse', 'HEAD'], cwd).trim() !== head) return 'full';
    git(['merge-base', '--is-ancestor', base, head], cwd);
    return classifyChanges(git(['diff', '--name-status', '--no-renames', '-z', base, head, '--'], cwd));
  } catch {
    return 'full';
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const lane = chooseLane({ event: process.env.GITHUB_EVENT_NAME, base: process.env.CI_DIFF_BASE, head: process.env.GITHUB_SHA });
  const output = `lane=${lane}\n`;
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, output);
  process.stdout.write(output);
}
