import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

test('Shared Open Access policy: zero auth, zero permission checks, full edit/delete enabled', () => {
  const cloud = readFileSync('src/cloud-client.js', 'utf8');
  const rules = readFileSync('src/highway-rules.js', 'utf8');
  const ops = readFileSync('src/operations.js', 'utf8');
  const controller = readFileSync('src/highway-controller.js', 'utf8');
  const hw = readFileSync('src/pages/highways.js', 'utf8');
  const pav = readFileSync('src/pavement-roadnet-dialog.js', 'utf8');
  const css = readFileSync('src/reference-shell.css', 'utf8');
  const toolsSrc = readFileSync('tools.mjs', 'utf8');
  const ci = readFileSync('.github/workflows/ci.yml', 'utf8');
  const schema = readFileSync('supabase/schema.sql', 'utf8');

  // 1. No owner-device / edge-auth files or workflows
  assert.equal(existsSync('src/owner-device.js'), false);
  assert.equal(existsSync('src/owner-device-client.js'), false);
  assert.equal(existsSync('supabase/functions/pn-owner-site-ledger'), false);
  assert.equal(existsSync('.github/workflows/pn-owner-auth-staging.yml'), false);

  // 2. Block any login, auth session, owner-gating, or read-only checks in frontend
  const forbiddenAuthRe = /supabase\.auth|auth\.(signIn|signOut|getSession|getUser|onAuthStateChange)|pnDeviceToken|pnDeviceRefreshToken|pnDeviceSaveRegistry|openPnOwnerDevice|PN_OWNER_DEVICE_ENABLED|PN_ROADNET_READ_ONLY|pnOwnerCsv|pn-owner-csv-intake|pn-owner-|data-owner-|data-hw-pending-control|requireOwner|canOwner|ownerAuthorized|ownerRefreshed|ownerButton|ownerManual|เฉพาะเจ้าของ|สำหรับเจ้าของ|ยังไม่รองรับการลบช่วงทางในโหมดเปิด|ลิงก์นี้ใช้ไม่ได้แล้ว/;
  for (const [name, content] of [
    ['src/cloud-client.js', cloud],
    ['src/highway-rules.js', rules],
    ['src/operations.js', ops],
    ['src/highway-controller.js', controller],
    ['src/pages/highways.js', hw],
    ['src/pavement-roadnet-dialog.js', pav],
  ]) {
    assert.doesNotMatch(content, forbiddenAuthRe, name + ' must not contain auth or permission checks');
  }
  assert.doesNotMatch(rules, /\breadOnly\b/);
  assert.doesNotMatch(css, /#pn-site-owner-box|#pn-site-owner-login/);
  assert.doesNotMatch(toolsSrc, /PN_ROADNET_READ_ONLY|read-only UI profile/);
  assert.doesNotMatch(ci, /apply-owner-release\.mjs|PN_SITE_OWNER_WEB_ROLLOUT/);

  // 3. Ensure open-access write & delete functions are wired in frontend
  for (const fn of [
    'upsertHighwayRouteCloud',
    'upsertHighwaySectionCloud',
    'upsertHighwayPavementCloud',
    'upsertHighwayRowCloud',
    'toggleHighwayActiveCloud',
  ]) {
    assert.ok(cloud.includes(fn), 'src/cloud-client.js must export ' + fn);
  }
  assert.ok(controller.includes('cloud.toggleHighwayActiveCloud'), 'src/highway-controller.js must wire segment delete to Supabase');
  assert.ok(controller.includes('cloud.upsertHighwayPavementCloud'), 'src/highway-controller.js must wire pavement upsert to Supabase');
  assert.ok(controller.includes('cloud.upsertHighwayRowCloud'), 'src/highway-controller.js must wire row upsert to Supabase');

  // 4. Ensure Supabase highway RPCs grant anon access and do not check auth.uid()/auth.role()/auth.jwt()
  assert.doesNotMatch(schema, /auth\.(uid|role|jwt)\s*\(/i, 'supabase/schema.sql must not gate RPCs on Supabase Auth');
  for (const rpc of [
    'pn2_highway_upsert_route(jsonb)',
    'pn2_highway_upsert_control_section(jsonb)',
    'pn2_highway_upsert_pavement_segment(jsonb)',
    'pn2_highway_upsert_row_segment(jsonb)',
    'pn2_highway_toggle_active(text, text, boolean)',
  ]) {
    assert.ok(
      schema.includes('grant execute on function public.' + rpc + ' to anon, authenticated;'),
      'supabase/schema.sql must grant anon execute on ' + rpc
    );
  }
});
