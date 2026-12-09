import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { verifyRoadnetRelease } from '../tools/verify-roadnet-release.mjs';

const url = 'https://iiuearxdsbilcpsfzhyp.supabase.co';
const config = { url, key: 'synthetic-publishable-key' };
const ready = {
  version: 1, registryReadReady: true, pavementReadReady: true, rightOfWayReadReady: true,
  rawStagingPrivate: true, auditSnapshotsPrivate: true, approvedReadProjections: true,
  anonymousMutationsBlocked: true, jurisdictionCodesPreserved: true,
};

test('requests only the status-only RPC and rejects cross-project configuration', async () => {
  const paths = [];
  const request = async (path, options) => {
    paths.push(path);
    assert.equal(options.body, '{}');
    assert.equal(options.method, 'POST');
    assert.equal(options.redirect, 'error');
    return Response.json(ready);
  };
  await assert.rejects(verifyRoadnetRelease({ ...config, url: 'https://example.invalid' }, request), /expected project/);
  await verifyRoadnetRelease(config, request);
  assert.deepEqual(paths, [url + '/rest/v1/rpc/pn2_roadnet_release_compatibility']);
});

test('rejects uninstalled contracts, insecure grants or projections, and wrong codes', async () => {
  await assert.rejects(verifyRoadnetRelease(config, async () => new Response(null, { status: 404 })), /unavailable/);
  for (const field of Object.keys(ready).filter(key => key !== 'version')) {
    await assert.rejects(verifyRoadnetRelease(config, async () => Response.json({ ...ready, [field]: false })), new RegExp(field));
  }
});

test('rejects version drift, omitted fields, extra fields, non-boolean values and malformed replies', async () => {
  const { rawStagingPrivate, ...incomplete } = ready;
  for (const data of [null, incomplete, { ...ready, version: 2 }, { ...ready, unexpected: {} }]) {
    await assert.rejects(verifyRoadnetRelease(config, async () => Response.json(data)), /Unrecognized/);
  }
  await assert.rejects(verifyRoadnetRelease(config, async () => Response.json({ ...ready, rawStagingPrivate: 'true' })), /rawStagingPrivate/);
  await assert.rejects(verifyRoadnetRelease(config, async () => new Response('not JSON')), SyntaxError);
});

test('pushes and default dispatches verify the installed schema without running migrations', () => {
  const yaml = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
  const supabaseJob = yaml.split('  supabase:\n')[1].split('  verify-release:\n')[0];
  const [verifyJob, deployJob] = yaml.split('  verify-release:\n')[1].split('  deploy:\n');
  const migratorCondition = supabaseJob.split('    needs:')[0];
  const verifyCondition = verifyJob.split('    needs:')[0];

  assert.match(yaml, /verify_only:\n[\s\S]*?type: boolean\n\s+default: true/);
  assert.match(migratorCondition, /vars\.PN_WEB_ONLY_MAINTENANCE != '1'/);
  assert.match(migratorCondition, /github\.ref == 'refs\/heads\/main'/);
  assert.match(migratorCondition, /github\.event_name == 'workflow_dispatch' && !inputs\.verify_only/);
  assert.doesNotMatch(migratorCondition, /'push'|'pull_request'/);
  assert.match(supabaseJob, /supabase db push --remote/);
  assert.match(verifyCondition, /needs\.checks\.result == 'success'/);
  assert.match(verifyCondition, /\(\(github\.event_name == 'push' \|\|\s*\(github\.event_name == 'workflow_dispatch' && inputs\.verify_only\)\) &&\s*needs\.supabase\.result == 'skipped'\)/);
  assert.match(verifyCondition, /github\.event_name == 'workflow_dispatch' && !inputs\.verify_only &&\s*needs\.supabase\.result == 'success'/);
  assert.match(verifyJob, /test "\$latest" = "\$GITHUB_SHA"/);
  assert.match(verifyJob, /if: needs\.supabase\.result == 'skipped'\n\s+run: node tools\.mjs verify-db/);
  assert.match(verifyJob, /node tools\/verify-roadnet-readonly\.mjs/);
  assert.doesNotMatch(verifyJob, /SUPABASE_(DB_PASSWORD|ACCESS_TOKEN)|supabase\/setup-cli|supabase (link|db push)/);
  assert.match(deployJob, /needs\.verify-release\.result == 'success'/);
  assert.match(deployJob, /needs: verify-release/);
  assert.match(deployJob, /name: Reject outdated release/);
});
