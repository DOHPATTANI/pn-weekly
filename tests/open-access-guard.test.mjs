import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

test('Shared Open Access policy is enforced with zero auth or read-only residue', () => {
  const cloud = readFileSync('src/cloud-client.js', 'utf8');
  const rules = readFileSync('src/highway-rules.js', 'utf8');
  const ops = readFileSync('src/operations.js', 'utf8');
  const hw = readFileSync('src/pages/highways.js', 'utf8');
  const pav = readFileSync('src/pavement-roadnet-dialog.js', 'utf8');
  const css = readFileSync('src/reference-shell.css', 'utf8');
  const ci = readFileSync('.github/workflows/ci.yml', 'utf8');

  assert.equal(existsSync('src/owner-device.js'), false);
  assert.equal(existsSync('src/owner-device-client.js'), false);
  assert.doesNotMatch(cloud, /PN_ROADNET_READ_ONLY/);
  assert.doesNotMatch(rules, /readOnly|ownerAuthorized/);
  assert.doesNotMatch(ops, /pnDeviceToken|pnDeviceRefreshToken|pnDeviceSaveRegistry|openPnOwnerDevice|PN_OWNER_DEVICE_ENABLED|PN_ROADNET_READ_ONLY|pnOwnerCsv|pn-owner-csv-intake|pn-owner-|data-owner-|data-hw-pending-control|ลิงก์นี้ใช้ไม่ได้แล้ว/);
  assert.doesNotMatch(hw, /PN_ROADNET_READ_ONLY|hwPendingControl|canOwner|PN_OWNER_DEVICE_ENABLED|hw-pending-controls/);
  assert.doesNotMatch(pav, /requireOwner|สำหรับเจ้าของ/);
  assert.doesNotMatch(css, /#pn-site-owner-box|#pn-site-owner-login/);
  const toolsSrc = readFileSync('tools.mjs', 'utf8');
  assert.doesNotMatch(ci, /apply-owner-release\.mjs|PN_SITE_OWNER_WEB_ROLLOUT/);
  assert.doesNotMatch(toolsSrc, /PN_ROADNET_READ_ONLY|read-only UI profile/);
  assert.doesNotMatch(ops, /ownerRefreshed|ownerButton|ownerManual/);
});
