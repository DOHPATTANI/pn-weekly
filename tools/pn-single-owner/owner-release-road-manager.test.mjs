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
 assert.match(core,/canOwnerManageRegistry:pnSiteOwnerReleaseActive\(\)\|\|Boolean\(pnDeviceToken\(\)\)/);
 assert.match(core,/return pnSiteOwnerReleaseRuntime\.registryRequest\(kind,value\)/);
 const coreSource=core.match(guardText)?.[1];
 const panelSource=panel.match(guardText)?.[1];
 assert.equal(coreSource,'pnSiteOwnerReleaseActive()||Boolean(pnDeviceToken())');
 assert.equal(panelSource,'Boolean(pnDeviceToken())');
 const coreAuthorized=new Function('pnSiteOwnerReleaseActive','pnDeviceToken','return '+coreSource);
 for (const [siteActive, pairedToken, synthetic, expected] of [
  [true,'',false,true], [false,'existing-device-token',false,true],
  [false,'',false,false], [true,'',true,false], [false,'existing-device-token',true,false],
 ]) {
  const ownerAuthorized=coreAuthorized(()=>siteActive,()=>pairedToken);
  assert.equal(canManageHighwayRoadManager({readOnly:true,ownerAuthorized,synthetic}),expected);
 }
});
