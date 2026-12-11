import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verifyRoadnetReadonly } from '../tools/verify-roadnet-readonly.mjs';
const config = {url:'https://iiuearxdsbilcpsfzhyp.supabase.co',key:'local-test-public-key'};
const ready = { contract_version:1, registry_writes_blocked:true,
  phase2_writes_blocked:true, shared_read_summaries_safe:true, read_only_ready:true };
const response = value => async () => Response.json(value);

test('uses only the exact PN status contract, refuses redirects and passes no record selectors', async () => {
  await verifyRoadnetReadonly(config, async (url, init) => {
    assert.equal(url, config.url + '/rest/v1/rpc/pn2_roadnet_readonly_release_compatibility');
    assert.equal(init.redirect, 'error');
    assert.equal(init.method, 'POST');
    assert.deepEqual(JSON.parse(init.body), {});
    return Response.json(ready);
  });
});
test('wrong project and missing public key never generate requests', async () => {
  for (const bad of [{...config,url:'https://not-pn.invalid'}, {...config,key:''}]) {
    await assert.rejects(verifyRoadnetReadonly(bad, async () => assert.fail('network requested')), /expected project/);
  }
});
test('denies an uninstalled status RPC without copying a response body', async () => {
  await assert.rejects(verifyRoadnetReadonly(config, async () => new Response('do not echo', { status: 404 })), error => error.message.includes('404') && !error.message.includes('do not echo'));
});
test('any read or write safety flag that is not true fails closed', async () => {
  for (const key of Object.keys(ready).filter(k => k !== 'contract_version')) {
    for (const value of [false,'true',null]) {
      await assert.rejects(verifyRoadnetReadonly(config, response({...ready,[key]:value})), new RegExp(key));
    }
  }
});
test('rejects unknown versions, extra private fields and absent results', async () => {
  for (const unexpected of [{...ready,contract_version:2},{...ready,rows:[]},null,{}]) {
    await assert.rejects(verifyRoadnetReadonly(config, response(unexpected)), /Unrecognized/);
  }
});
