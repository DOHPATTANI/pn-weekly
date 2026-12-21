import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const isSha = s => /^[0-9a-f]{40}$/.test(s || '');
export const proofName = ({tree, base, pages}) => `Page verification ${tree} ${base} ${pages}`;

export function findPageProof({repo, commit, base, tree, pages, lane = 'page-only', api}) {
  const weekly = lane === 'full' || lane === 'ui-css';
  if (!weekly && lane !== 'page-only') return null;
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo || '') || ![commit, base, tree].every(isSha) ||
      (weekly ? pages !== '' : !/^[a-z0-9-]+(?:,[a-z0-9-]+)*$/.test(pages || ''))) return null;
  const root = `repos/${repo}`, name = weekly ? `Weekly verification ${tree} ${base} ${lane}` : proofName({tree, base, pages});
  const prs = api(`${root}/commits/${commit}/pulls?per_page=10`);
  for (const pr of prs) {
    if (!Number.isSafeInteger(pr.number) || !pr.merged_at || pr.merge_commit_sha !== commit ||
        pr.base?.ref !== 'main' || pr.base.repo?.full_name !== repo ||
        pr.head?.repo?.full_name !== repo || !isSha(pr.head.sha)) continue;
    const {workflow_runs} = api(`${root}/actions/workflows/ci.yml/runs?event=pull_request&head_sha=${pr.head.sha}&status=success&per_page=10`);
    for (const run of workflow_runs) {
      if (!Number.isSafeInteger(run.id) || run.event !== 'pull_request' || run.conclusion !== 'success' ||
          run.status !== 'completed' || run.head_sha !== pr.head.sha || run.head_repository?.full_name !== repo ||
          !run.pull_requests?.some(p => p.number === pr.number)) continue;
      const {jobs} = api(`${root}/actions/runs/${run.id}/jobs?filter=latest&per_page=100`);
      if ([name, 'checks', 'Shared popup browser checks'].every(expected =>
        jobs.filter(j => j.name === expected && j.status === 'completed' && j.conclusion === 'success').length === 1)) {
        return run.id;
      }
    }
  }
  return null;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let receipt = null;
  if (process.env.GITHUB_EVENT_NAME === 'push' && process.env.GITHUB_REF === 'refs/heads/main' &&
      ['page-only', 'full', 'ui-css'].includes(process.env.PN_LANE)) {
    try {
      receipt = findPageProof({
        repo: process.env.GITHUB_REPOSITORY, commit: process.env.GITHUB_SHA, base: process.env.CI_DIFF_BASE,
        lane: process.env.PN_LANE, tree: process.env.PN_CI_TREE, pages: process.env.PN_CI_PAGES,
        api: path => JSON.parse(execFileSync('gh', ['api', path], {
          encoding: 'utf8', timeout: 10_000, maxBuffer: 4 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'],
        })),
      });
    } catch { console.log('Prior verification unavailable; run the normal checks.'); }
  }
  appendFileSync(process.env.GITHUB_OUTPUT, `reuse=${receipt || ''}\n`);
  console.log(receipt ? `Using successful exact-tree PR workflow ${receipt}` : 'No exact-tree reuse');
}
