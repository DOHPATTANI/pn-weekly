import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {findPageProof, proofName, proofInputsUnchanged} from '../tools/ci-pr-proof.mjs';

const config = {repo:'Owner/repo', commit:'1'.repeat(40), base:'2'.repeat(40), tree:'3'.repeat(40), pages:'highways', inputsUnchanged:true};
const tag = proofName({...config,prNumber:17});
const branch = { full_name: config.repo };
const head = '4'.repeat(40);
const fixture = () => ({
  pr: {number:17, merged_at:'2026-12-21T12:00:00Z', merge_commit_sha:config.commit,
    base:{ref:'main',repo:branch},head:{sha:head,repo:branch}},
  run: {id:23,event:'pull_request',conclusion:'success',status:'completed',head_sha:head,
    head_repository:branch,created_at:'2026-12-21T11:40:00Z',updated_at:'2026-12-21T11:59:00Z',pull_requests:[{number:17}]},
  jobs: [tag,'checks','Shared popup browser checks'].map(name => ({name,conclusion:'success',status:'completed',completed_at:'2026-12-21T11:58:00Z'})),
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
  f.jobs[0].name = proofName({...config,...options,prNumber:17});
  assert.equal(use(f, options), 23);
  for (const change of [{lane:'ui-css'}, {lane:'unknown'}, {tree:head}, {base:head}, {pages:'weekly'}]) {
    assert.equal(use(f, {...options,...change}), null);
  }
  f.jobs[0].conclusion = 'skipped';
  assert.equal(use(f, options), null);
});

test('empty API PR association still requires an exact durable PR receipt', () => {
  for (const absent of [[],undefined]) {
    const f=fixture(); f.run.pull_requests=absent;
    assert.equal(use(f),23);
    f.jobs[0].name=proofName({...config,prNumber:18});
    assert.equal(use(f),null);
    f.jobs[0].name=tag.split(' · PR ')[0]; // legacy name is not a durable PR receipt
    assert.equal(use(f),null);
  }
  const f=fixture();f.run.pull_requests=[];
  const reasons=[];
  f.jobs[0].name=proofName({...config,prNumber:19});
  assert.equal(use(f,{onReject:reason=>reasons.push(reason)}),null);
  assert.match(reasons[0],/PR-number proof/);
});

test('linked PR with valid name still rejects forged or late data and proof file changes', () => {
  for(const change of [
    f=>{f.run.head_repository={full_name:'Fork/repo'};},
    f=>{f.pr.merge_commit_sha=head;},
    f=>{f.run.created_at='2026-12-21T12:01:00Z';},
    f=>{f.run.updated_at='2026-12-21T12:01:00Z';},
    f=>{f.jobs[0].completed_at='2026-12-21T12:01:00Z';},
    f=>{f.jobs[0].completed_at=null;},
    f=>{f.jobs[0].completed_at='2026-12-21T11:59:30Z';},
    f=>{f.jobs.push({...f.jobs[0],conclusion:'failure'});},
    f=>{f.run.pull_requests={number:17};},
  ]) {
    const f=fixture();change(f);assert.equal(use(f),null);
  }
  for(const inputsUnchanged of [false,undefined])assert.equal(use(fixture(),{inputsUnchanged}),null);
});

test('proof policy compares real workflow/action/helper files, not ordinary application paths', () => {
  const cwd=mkdtempSync(join(tmpdir(),'pn-pr-proof-'));
  const git=(...args)=>execFileSync('git',args,{cwd,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
  const commit=(path,data)=>{
    const file=join(cwd,path);
    mkdirSync(join(file,'..'),{recursive:true});writeFileSync(file,data);
    git('add','--',path);git('commit','-m',path);return git('rev-parse','HEAD');
  };
  try {
    git('init','-b','main');git('config','user.name','Fixture');git('config','user.email','fixture@example.invalid');
    const base=commit('.github/workflows/ci.yml','baseline'), app=commit('app.js','ui change');
    assert.equal(proofInputsUnchanged({base,commit:app,cwd}),true);
    for(const path of ['.github/workflows/other.yml','.github/actions/example/action.yml','tools/ci-scope.mjs','tools/ci-pr-proof.mjs','tools/release-version.mjs']) {
      git('checkout','--detach',app);
      const changed=commit(path,'changed');
      assert.equal(proofInputsUnchanged({base,commit:changed,cwd}),false,path);
      assert.equal(proofInputsUnchanged({base,commit:app,cwd}),false,'different checkout');
    }
    assert.equal(proofInputsUnchanged({base:app,commit:base,cwd}),false);
    assert.equal(proofInputsUnchanged({base:'f'.repeat(40),commit:app,cwd}),false);
  } finally {rmSync(cwd,{recursive:true,force:true});}
});
