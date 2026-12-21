import assert from 'node:assert/strict';
import test from 'node:test';
import {findPageProof, proofName} from '../tools/ci-pr-proof.mjs';

const config = {repo:'Owner/repo', commit:'1'.repeat(40), base:'2'.repeat(40), tree:'3'.repeat(40), pages:'highways'};
const tag = proofName(config);
const branch = { full_name: config.repo };
const head = '4'.repeat(40);
const fixture = () => ({
  pr: {number:17, merged_at:'2026-12-21T12:00:00Z', merge_commit_sha:config.commit,
    base:{ref:'main',repo:branch},head:{sha:head,repo:branch}},
  run: {id:23,event:'pull_request',conclusion:'success',status:'completed',head_sha:head,
    head_repository:branch,pull_requests:[{number:17}]},
  jobs: [tag,'checks','Shared popup browser checks'].map(name => ({name,conclusion:'success',status:'completed'})),
});
const use = (f, override = {}) => findPageProof({...config,...override,api:path => {
  if (path.includes('/commits/')) return [f.pr];
  if (path.includes('/workflows/ci.yml/runs?')) return {workflow_runs:[f.run]};
  if (path.endsWith('/jobs?filter=latest&per_page=100')) return {jobs:f.jobs};
  assert.fail('Unexpected GitHub endpoint');
}});

test('reuse requires a successful exact commit-tree, base and page receipt', () => {
  assert.equal(use(fixture()),23);
  assert.equal(use(fixture(),{tree:'a'.repeat(40)}),null);
  assert.equal(use(fixture(),{base:'a'.repeat(40)}),null);
  assert.equal(use(fixture(),{pages:'weekly'}),null);
  assert.equal(use(fixture(),{commit:'a'.repeat(40)}),null);
});

test('missing, failed, wrong-PR or cross-repo jobs cannot be reused', () => {
  for (const alter of [
    f => {f.pr.head.repo={full_name:'Fork/repo'};},
    f => {f.pr.merged_at=null;},
    f => {f.run.pull_requests=[{number:18}];},
    f => {f.run.status='in_progress';},
    f => {f.run.conclusion='failure';},
    f => {f.run.event='push';},
    f => {f.run.head_sha='a'.repeat(40);},
    f => {f.jobs.pop();},
    f => {f.jobs[0].conclusion='skipped';},
    f => {f.jobs[1].conclusion='failure';},
    f => {f.jobs.push({...f.jobs[0]});},
  ]) {
    const f=fixture(); alter(f); assert.equal(use(f),null);
  }
});

test('weekly reuse requires the same lane, tree, base and successful job', () => {
  const f = fixture();
  const options = {lane:'full', pages:''};
  assert.equal(use(f, options), null);
  f.jobs[0].name = `Weekly verification ${config.tree} ${config.base} full`;
  assert.equal(use(f, options), 23);
  for (const change of [{lane:'ui-css'}, {lane:'unknown'}, {tree:head}, {base:head}, {pages:'weekly'}]) {
    assert.equal(use(f, {...options,...change}), null);
  }
  f.jobs[0].conclusion = 'skipped';
  assert.equal(use(f, options), null);
});
