import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import {wireOwnerRelease} from './apply-owner-release.mjs';
import {canManageHighwayRoadManager} from '../../src/highway-rules.js';

test('restricted road manager click guard matches the owner registry controls in the generated core build', async () => {
 const baseline=await readFile(new URL('../../app.js',import.meta.url),'utf8');
 const input=baseline.replace('const PN_ROADNET_READ_ONLY = false;', 'const PN_ROADNET_READ_ONLY = true;');
 assert.notEqual(input,baseline);
 const core=wireOwnerRelease(input,'core');
 const panel=wireOwnerRelease(input,'panel');
 const guardText=/canManageHighwayRoadManager\(\{readOnly:PN_ROADNET_READ_ONLY,ownerAuthorized:([^,]+),synthetic:highwayState\.isSyntheticFallback\}\)/;
 assert.match(core,/canOwnerManageRegistry:pnSiteOwnerReleaseActive\(\)/);
 assert.match(core,/return pnSiteOwnerReleaseRuntime\.registryRequest\(kind,value\)/);
 const coreSource=core.match(guardText)?.[1];
 const panelSource=panel.match(guardText)?.[1];
 assert.equal(coreSource,'pnSiteOwnerReleaseActive()');
 assert.equal(panelSource,'pnSiteOwnerReleaseActive()');
 const coreAuthorized=new Function('pnSiteOwnerReleaseActive','return '+coreSource);
 for (const [siteActive, pairedToken, synthetic, expected] of [
  [true,'',false,true], [false,'existing-device-token',false,false],
  [false,'',false,false], [true,'',true,false], [false,'existing-device-token',true,false],
 ]) {
  const ownerAuthorized=coreAuthorized(()=>siteActive);
  assert.equal(canManageHighwayRoadManager({readOnly:true,ownerAuthorized,synthetic}),expected);
 }
});

test('all owner profiles remove browser enrollment and old invite access from the served app', async () => {
 const app=await readFile(new URL('../../app.js',import.meta.url),'utf8');
 for(const profile of ['panel','core','bridge']){
  const live=wireOwnerRelease(app,profile);
  assert.doesNotMatch(live,/data-pn-pair-device|ผูกเบราว์เซอร์เครื่องนี้|pn-weekly-owner-device-v1|\bpnDeviceToken\b|pn-owner-device\/roadnet|#pn-import=/);
  assert.match(live,/if\(!pnSiteOwnerReleaseActive\(\)\)throw Error\('กรุณาลงชื่อเข้าใช้บัญชีเจ้าของ'\)/);
  assert.match(live,/return pnSiteOwnerReleaseRuntime\.ledgerRequest\(action,payload\)/);
  assert.match(live,profile==='bridge'?/function pnCurrentOwnerToken\(\)\{return pnSiteOwnerReleaseActive\(\);\}/:/function pnCurrentOwnerToken\(\)\{return false;\}/);
 }
});

test('owner release preserves the shared compact-filter module while stripping legacy device code', async () => {
 const app=await readFile(new URL('../../app.js',import.meta.url),'utf8');
 for(const profile of ['panel','core','bridge']){
  const live=wireOwnerRelease(app,profile);
  assert.match(live,/^const mountPNCompactFilters\s*=\(\(\)=>\{/m,`${profile} keeps the initialized filter module`);
  assert.match(live,/mountPNCompactFilters\(app,view\);/,`${profile} keeps the render integration`);
 }
});
