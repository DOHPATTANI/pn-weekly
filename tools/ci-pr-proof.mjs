import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const isSha = s => /^[0-9a-f]{40}$/.test(s || '');
const stamp = s => typeof s === 'string' ? Date.parse(s) : NaN;
const proofInputs = ['.github/workflows', '.github/actions', 'tools/ci-scope.mjs', 'tools/ci-pr-proof.mjs', 'tools/release-version.mjs'];
export const proofName = ({tree, base, pages, lane = 'page-only', prNumber}) =>
  (lane === 'page-only' ? `Page verification ${tree} ${base} ${pages}` : `Weekly verification ${tree} ${base} ${lane}`) + ` · PR ${prNumber}`;

export function proofInputsUnchanged({base, commit, cwd}) {
  if (![base,commit].every(isSha)) return false;
  try {
    if(execFileSync('git', ['rev-parse','HEAD'], {cwd, encoding:'utf8', stdio:['ignore','pipe','ignore']}).trim()!==commit)return false;
    execFileSync('git', ['merge-base', '--is-ancestor', base, commit], {cwd, stdio:'ignore'});
    execFileSync('git', ['diff', '--quiet', base, commit, '--', ...proofInputs], {cwd, stdio:'ignore'});
    return true;
  } catch { return false; }
}

export function findPageProof({repo, commit, base, tree, pages, lane = 'page-only', inputsUnchanged, api, onReject = () => {}}) {
  const reject = reason => { onReject(reason); return null; };
  const weekly = lane === 'full' || lane === 'ui-css';
  if (!weekly && lane !== 'page-only') return reject('unsupported verification lane');
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo || '') || ![commit, base, tree].every(isSha) ||
      (weekly ? pages !== '' : !/^[a-z0-9-]+(?:,[a-z0-9-]+)*$/.test(pages || ''))) return reject('invalid repository or scope receipt');
  if (inputsUnchanged !== true) return reject('workflow, action or verification rules changed or could not be verified');

  const root = `repos/${repo}`, prs = api(`${root}/commits/${commit}/pulls?per_page=10`);
  let reason = 'no matching merged same-repository PR';
  for (const pr of prs) {
    const merged = stamp(pr.merged_at);
    if (!Number.isSafeInteger(pr.number) || pr.number < 1 || !Number.isFinite(merged) || pr.merge_commit_sha !== commit ||
        pr.base?.ref !== 'main' || pr.base.repo?.full_name !== repo ||
        pr.head?.repo?.full_name !== repo || !isSha(pr.head.sha)) continue;
    reason = 'no completed same-repository PR run with eligible timestamp and head';
    const name = proofName({tree, base, pages, lane, prNumber:pr.number});
    const {workflow_runs} = api(`${root}/actions/workflows/ci.yml/runs?event=pull_request&head_sha=${pr.head.sha}&status=success&per_page=10`);
    for (const run of workflow_runs) {
      if (!Number.isSafeInteger(run.id) || run.event !== 'pull_request' || run.conclusion !== 'success' ||
          run.status !== 'completed' || run.head_sha !== pr.head.sha || run.head_repository?.full_name !== repo ||
          !(stamp(run.created_at) <= stamp(run.updated_at) && stamp(run.updated_at) <= merged)) continue;
      // GitHub sometimes returns an empty PR relation after merge. The durable
      // job name below independently binds PR number, exact tree, base and scope.
      if (run.pull_requests != null && (!Array.isArray(run.pull_requests) ||
           (run.pull_requests.length > 0 && !run.pull_requests.some(p => p.number === pr.number)))) {
        reason = 'workflow run linked to a different PR'; continue;
      }
      reason = 'missing, mismatched, duplicate, late or unsuccessful exact PR-number proof';
      const {jobs} = api(`${root}/actions/runs/${run.id}/jobs?filter=latest&per_page=100`);
      if ([name, 'checks', 'Shared popup browser checks'].every(expected => {
        const matches = jobs.filter(j => j.name === expected);
        return matches.length === 1 && matches[0].status === 'completed' && matches[0].conclusion === 'success' &&
          stamp(run.created_at) <= stamp(matches[0].completed_at) && stamp(matches[0].completed_at) <= stamp(run.updated_at);
      })) return run.id;
    }
  }
  return reject(reason);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let receipt = null;
  if (process.env.GITHUB_EVENT_NAME === 'push' && process.env.GITHUB_REF === 'refs/heads/main' &&
      ['page-only', 'full', 'ui-css'].includes(process.env.PN_LANE)) {
    try {
      const commit = process.env.GITHUB_SHA, base = process.env.CI_DIFF_BASE;
      receipt = findPageProof({
        repo: process.env.GITHUB_REPOSITORY, commit, base,
        lane: process.env.PN_LANE, tree: process.env.PN_CI_TREE, pages: process.env.PN_CI_PAGES,
        inputsUnchanged: proofInputsUnchanged({base,commit}),
        onReject: reason => console.log('Exact-tree reuse declined: ' + reason),
        api: path => JSON.parse(execFileSync('gh', ['api', path], {
          encoding: 'utf8', timeout: 10_000, maxBuffer: 4 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'],
        })),
      });
    } catch { console.log('Prior verification unavailable; run the normal checks.'); }
  }
  appendFileSync(process.env.GITHUB_OUTPUT, `reuse=${receipt || ''}\n`);
  console.log(receipt ? `Using successful exact-tree PR workflow ${receipt}` : 'No exact-tree reuse');
}
