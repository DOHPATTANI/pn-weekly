import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

if (!existsSync('package.json')) {
  console.error('Error: Please run this script inside your pn-weekly folder.');
  process.exit(1);
}

console.log('=== 1. Removing legacy auth/read-only files ===');
const legacyTargets = [
  'src/owner-device.js',
  'src/owner-device-client.js',
  'tools/pn-single-owner',
  'tools/pn-csv-review',
  'tools/verify-roadnet-readonly.mjs',
  'tools/verify-roadnet-release.mjs',
  'tests/verify-roadnet-readonly.mjs',
  'tests/verify-roadnet-release.mjs',
  'tests/roadnet-read-only.test.mjs',
  'tests/visual/pn-owner-device.spec.ts',
  'tests/visual/pn-owner-csv-visual.spec.ts',
  'tests/visual/pn-pavement-roadnet-form.spec.ts',
  '.github/workflows/pn-owner-auth-staging.yml',
  '.github/workflows/pn-owner-csv-visual.yml',
];

for (const item of legacyTargets) {
  if (existsSync(item)) {
    rmSync(item, { recursive: true, force: true });
    console.log('DELETED:', item);
  }
}

console.log('=== 2. Patching source, tests, and CI ===');
function patch(file, fn) {
  if (!existsSync(file)) return;
  const before = readFileSync(file, 'utf8');
  const after = fn(before);
  if (after !== before) {
    writeFileSync(file, after, 'utf8');
    console.log('UPDATED:', file);
  }
}

if (existsSync('src/manifest.json')) {
  const m = JSON.parse(readFileSync('src/manifest.json', 'utf8'));
  const target = m.bundles && typeof m.bundles === 'object' ? m.bundles : m;
  let changed = false;
  for (const [k, list] of Object.entries(target)) {
    if (!Array.isArray(list)) continue;
    const filtered = list.filter(x => x !== 'src/owner-device.js' && x !== 'src/owner-device-client.js');
    if (filtered.length !== list.length) {
      target[k] = filtered;
      changed = true;
    }
  }
  if (changed) {
    writeFileSync('src/manifest.json', JSON.stringify(m, null, 2) + '\n', 'utf8');
    console.log('UPDATED: src/manifest.json');
  }
}

patch('src/cloud-client.js', s => s
  .replace(/const PN_ROADNET_READ_ONLY = false;\r?\nconst PN_ROADNET_READ_ONLY_NOTICE = '[^']*';\r?\nfunction pnRoadnetWrite\(request, name, body\)\{\r?\n return PN_ROADNET_READ_ONLY \? Promise\.reject\(new Error\(PN_ROADNET_READ_ONLY_NOTICE\)\) : request\(name,body\);\r?\n\}\r?\n/, '')
  .replace(/pnRoadnetWrite\(request,/g, 'request(')
);

patch('src/highway-rules.js', s => s
  .replace(/export function canManageHighwayRoadManager\(\{readOnly,ownerAuthorized,synthetic\}\)\s*\{\s*return \(!readOnly \|\| Boolean\(ownerAuthorized\)\) && !synthetic;\s*\}/,
           'export function canManageHighwayRoadManager({synthetic} = {}) {\n return !synthetic;\n}')
);

patch('src/ledger-review.js', s => s
  .replace(/makeOwnerLedgerSaveSession/g, 'makeLedgerSaveSession')
);

patch('src/pavement-roadnet-dialog.js', s => s
  .replace(/pnOwnerCsvSecret,/g, '')
  .replace(/!pnOwnerCsvSecret\|\|/g, '')
  .replace(/&&pnOwnerCsvSecret/g, '')
  .replace(/pnOwnerCsvSecret\?'<div data-pav-private-detail><\/div>':''/g, "'<div data-pav-private-detail></div>'")
  .replace(/if\(pnOwnerCsvSecret\)return true;\r?\n/g, 'return true;\n')
  .replace(/if\(pnOwnerCsvSecret\)\{/g, '{')
  .replace(/pnOwnerCsvRequest/g, 'pnPublicCsvRequest')
  .replace(/makeOwnerLedgerSaveSession/g, 'makeLedgerSaveSession')
);

patch('src/pages/highways-entry.js', s => s
  .replace(/\s*PN_OWNER_DEVICE_ENABLED,/g, '')
  .replace(/\s*PN_ROADNET_READ_ONLY,\s*PN_ROADNET_READ_ONLY_NOTICE,/g, '')
);

patch('src/pages/highways.js', s => s
  .replace(/function hwPendingControl\(label, className = ''\) \{[\s\S]*?\r?\n\}\r?\n/, '')
  .replace(/\s*PN_OWNER_DEVICE_ENABLED,/g, '')
  .replace(/\s*PN_ROADNET_READ_ONLY,\s*PN_ROADNET_READ_ONLY_NOTICE,/g, '')
  .replace(/\$\{PN_ROADNET_READ_ONLY \? `<span class="hw-accessibility-status" data-hw-readonly-notice>\$\{PN_ROADNET_READ_ONLY_NOTICE\}<\/span>` : ''\}/g, '')
  .replace(/!PN_ROADNET_READ_ONLY && /g, '')
  .replace(/\$\{PN_ROADNET_READ_ONLY \? '' : `(<button[^>]*data-hw-tab="import">[\s\S]*?<\/button>)`\}/, '$1')
  .replace(/\$\{PN_ROADNET_READ_ONLY \? '' : (`[^`]*`|'[^']*')\}/g, '${$1}')
  .replace(/PN_ROADNET_READ_ONLY \? '' : ('[^']*')/g, '$1')
  .replace(/\$\{PN_ROADNET_READ_ONLY \? hwPendingControl\([^)]*\) : ''\}/g, '')
  .replace(/\$\{PN_ROADNET_READ_ONLY&&!ctx\.canOwnerEditHighwaySegments \? [^:]* : ''\}/g, '')
  .replace(/&& !\(PN_ROADNET_READ_ONLY && hs\.tab === 'import'\)/g, '')
  .replace(/canManageHighwayRoadManager\(\{readOnly:PN_ROADNET_READ_ONLY,ownerAuthorized:ctx\.canOwnerManageRegistry,synthetic:isSynthetic\}\)/g, 'canManageHighwayRoadManager({synthetic:isSynthetic})')
  .replace(/\$\{\(PN_ROADNET_READ_ONLY&&!ctx\.canOwnerManageRegistry\) \? hwPendingControl\([^)]*\) : (`[^`]*`)\}/g, '${$1}')
  .replace(/const canEditRow=ctx\.canOwnerEditHighwaySegments && !isSynthetic && !seg\.isReadOnlySample;/g, 'const canEditRow=!isSynthetic && !seg.isReadOnlySample;')
  .replace(/ : hwPendingControl\('แก้ไข','hw-btn-sm'\)\+hwPendingControl\('ลบ','hw-btn-sm danger'\)/g, " : ''")
  .replace(/:hwPendingControl\('เพิ่มรายการ','primary'\)/g, ":''")
  .replace(/data-pn-owner-edit-pavement/g, 'data-hw-edit-pavement')
  .replace(/data-pn-owner-remove-pavement/g, 'data-hw-remove-pavement')
  .replace(/data-pn-owner-edit-row/g, 'data-hw-edit-row')
  .replace(/data-pn-owner-remove-row/g, 'data-hw-remove-row')
);

patch('src/operations.js', s => s
  .replace(/const pnOwnerCsvSecret=\(\(\)=>\{[\s\S]*?\}\)\(\);\r?\n/, '')
  .replace(/function pnCurrentOwnerToken\(\)\{[\s\S]*?\}\r?\n/, '')
  .replace(/function pnOwnerCsvPanel\(\)\{[\s\S]*?\}\r?\n/,
           'function pnPublicCsvPanel(){\n return `<span data-hw-csv-slot><button type="button" class="btn primary" data-hw-import-csv>${highwayState.tab===\'pavement\'?\'นำเข้าบัญชีผิวทาง\':\'นำเข้า CSV\'}</button> <button type="button" class="btn" data-hw-manual-entry>${PN_PAVEMENT_FORM_ENABLED&&highwayState.tab===\'pavement\'?\'เพิ่มช่วงผิวทาง\':\'กรอกข้อมูลช่วงทาง\'}</button></span>`;\n}\n')
  .replace(/async function pnOwnerCsvRequest\(action,payload\)\{\r?\n return pnPublicCsvRequest\(action,payload\);\r?\n\}\r?\n/, '')
  .replace(/function openPnOwnerDevice\([\s\S]*?\r?\n\}\r?\n/, '')
  .replace(/async function pnDeviceResumeOnce\([\s\S]*?\r?\n\}\r?\n/, '')
  .replace(/async function pnDeviceSaveRegistry\([\s\S]*?\r?\n\}\r?\n/, '')
  .replace(/pnOwnerCsvSecret:pnCurrentOwnerToken\(\),/g, '')
  .replace(/!pnCurrentOwnerToken\(\)\|\|/g, '')
  .replace(/if\(!pnCurrentOwnerToken\(\)\)return;\r?\n/g, '')
  .replace(/pnCurrentOwnerToken\(\)&&!highwayState\.isSyntheticFallback/g, '!highwayState.isSyntheticFallback')
  .replace(/pnOwnerCsvPanel\(\)/g, 'pnPublicCsvPanel()')
  .replace(/pnOwnerCsvRequest/g, 'pnPublicCsvRequest')
  .replace(/makeOwnerLedgerSaveSession/g, 'makeLedgerSaveSession')
  .replace(/openPnOwnerCsvDialog/g, 'openPnPublicCsvDialog')
  .replace(/openPnOwnerManualDialog/g, 'openPnPublicManualDialog')
  .replace(/,\s*canOwnerEditHighwaySegments:\s*[^,}]+,\s*canOwnerManageRegistry:\s*[^}]+/g, '')
  .replace(/if\(PN_ROADNET_READ_ONLY\)return toast\(PN_ROADNET_READ_ONLY_NOTICE,true\);/g, '')
  .replace(/if\(PN_ROADNET_READ_ONLY\)return;\r?\n/g, '')
  .replace(/if\(PN_ROADNET_READ_ONLY\)\{[\s\S]*?\r?\n \}\r?\n/g, '')
  .replace(/&&\(!PN_ROADNET_READ_ONLY\)/g, '')
  .replace(/!PN_ROADNET_READ_ONLY&&/g, '')
  .replace(/if\(PN_ROADNET_READ_ONLY&&!visibleLedgerCsv\)return toast\(PN_ROADNET_READ_ONLY_NOTICE,true\);\r?\n/g, '')
  .replace(/if\(PN_ROADNET_READ_ONLY\)rows=rows\.filter\(row=>!row\.isReadOnlySample\);\r?\n/g, '')
  .replace(/baseName=PN_ROADNET_READ_ONLY&&visibleLedgerCsv\r?\n\s*\? \([^)]*\)\r?\n\s*: datasetExportStem\(baseName,rows\);/, 'baseName=datasetExportStem(baseName,rows);')
  .replace(/const csv=PN_ROADNET_READ_ONLY\?buildVisibleHighwaySegmentsCsv\(rows,target==='pavement-csv'\?'pavement':'row'\):buildSegmentsCsv\(rows\);/, 'const csv=buildSegmentsCsv(rows);')
  .replace(/\(PN_ROADNET_READ_ONLY&&btn\.dataset\.hwTab==='import'\)/g, 'false')
  .replace(/if\(!canManageHighwayRoadManager\(\{readOnly:PN_ROADNET_READ_ONLY,ownerAuthorized:true,synthetic:highwayState\.isSyntheticFallback\}\)\)\{\r?\n\s*toast\(highwayState\.isSyntheticFallback\?'[^']*':PN_ROADNET_READ_ONLY_NOTICE,true\);/, "if(!canManageHighwayRoadManager({synthetic:highwayState.isSyntheticFallback})){\n   toast('ยังไม่สามารถโหลดตอนควบคุมจากทะเบียนจริงได้',true);")
  .replace(/data-hw-owner-csv-slot/g, 'data-hw-csv-slot')
  .replace(/data-pn-owner-csv/g, 'data-hw-import-csv')
  .replace(/data-pn-owner-manual/g, 'data-hw-manual-entry')
  .replace(/data-pn-owner-edit-pavement/g, 'data-hw-edit-pavement')
  .replace(/data-pn-owner-remove-pavement/g, 'data-hw-remove-pavement')
  .replace(/data-pn-owner-edit-row/g, 'data-hw-edit-row')
  .replace(/data-pn-owner-remove-row/g, 'data-hw-remove-row')
  .replace(/pnOwnerEditPavement/g, 'hwEditPavement')
  .replace(/pnOwnerRemovePavement/g, 'hwRemovePavement')
  .replace(/pnOwnerEditRow/g, 'hwEditRow')
  .replace(/pnOwnerRemoveRow/g, 'hwRemoveRow')
  .replace(/\s*const notice=app\.querySelector\('\[data-hw-readonly-notice\]'\);if\(notice\)notice\.textContent='[^']*';/g, '')
);

patch('src/reference-shell.css', s => s
  .replace(/html body\.highways-shell #pn-site-owner-box \[data-pn-owner-close\]\{[\s\S]*?\}\r?\n/, '')
);

patch('tests/ledger-existing-save.test.mjs', s => s
  .replace(/makeOwnerLedgerSaveSession/g, 'makeLedgerSaveSession')
);

patch('tests/registry-import-separation.test.mjs', s => s
  .replace(/,pnReadOnly=false/g, '')
  .replace(/PN_ROADNET_READ_ONLY:pnReadOnly,PN_ROADNET_READ_ONLY_NOTICE:'read-only',/g, '')
  .replace(/const publicPage=setup\(\{useCloud:true,pnReadOnly:true\}\);await publicPage\.run\(\);assert\.equal\(publicPage\.writes\.length,0\);\r?\n/, '')
);

patch('.github/workflows/ci.yml', s => s
  .replace(/grep -Fq 'const PN_ROADNET_READ_ONLY = false;' dist\/app\.js\r?\n\s*! grep -Fq 'const PN_ROADNET_READ_ONLY = true;' dist\/app\.js/,
           "! grep -Fq 'PN_ROADNET_READ_ONLY' dist/app.js")
);

writeFileSync('tests/open-access-guard.test.mjs', `import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

test('Shared Open Access policy is enforced with zero auth or read-only residue', () => {
  const cloud = readFileSync('src/cloud-client.js', 'utf8');
  const ops = readFileSync('src/operations.js', 'utf8');
  const hw = readFileSync('src/pages/highways.js', 'utf8');
  const ci = readFileSync('.github/workflows/ci.yml', 'utf8');

  assert.equal(existsSync('src/owner-device.js'), false);
  assert.equal(existsSync('src/owner-device-client.js'), false);
  assert.doesNotMatch(cloud, /PN_ROADNET_READ_ONLY/);
  assert.doesNotMatch(ops, /pnDeviceToken|pnDeviceSaveRegistry|openPnOwnerDevice|PN_OWNER_DEVICE_ENABLED|PN_ROADNET_READ_ONLY|pnOwnerCsv/);
  assert.doesNotMatch(hw, /PN_ROADNET_READ_ONLY|hwPendingControl|canOwner/);
  assert.doesNotMatch(ci, /apply-owner-release\\.mjs|PN_SITE_OWNER_WEB_ROLLOUT/);
});
`, 'utf8');
console.log('UPDATED: tests/open-access-guard.test.mjs');

console.log('=== 3. Rebuilding bundles (Windows-safe) ===');
if (!existsSync('node_modules')) {
  execSync('npm ci', { stdio: 'inherit' });
}
if (existsSync('src/tailwind.css')) {
  try {
    execSync('npx tailwindcss -i src/tailwind.css -o src/tailwind.generated.css --minify', { stdio: 'inherit' });
  } catch {
    console.log('Skipping tailwind rebuild; using existing src/tailwind.generated.css');
  }
}

const manifest = JSON.parse(readFileSync('src/manifest.json', 'utf8'));
const roadnetUiBindings = [
  'highwayStylePreviewForRegistry', 'visibleHighwayLineStyles', 'highwayRouteDisplayStyles',
  'highwaySectionDisplayColors', 'highwayPavementAdmin', 'highwayPavementDisplayColors', 'parseHighwayLineStyle'
];
const bundleSymbolList = names => names.map((name, i) => (i % 5 === 0 ? '\n  ' : ' ') + name).join(',') + '\n';
const parts = Object.fromEntries(Object.entries(manifest).map(([target, files]) => [
  target,
  files.map(file => readFileSync(file, 'utf8')).join('')
]));
const symbols = Array.from(parts['roadnet.js'].matchAll(/^export\s+(?:async\s+)?(?:function|class|const|let|var)\s+(\w+)/gm), m => m[1]);
parts['roadnet.js'] += 'export {' + bundleSymbolList(roadnetUiBindings) + '};\n';
const reportSymbols = Array.from(parts['report-output.js'].matchAll(/^export\s+(?:async\s+)?(?:function|class|const|let|var)\s+(\w+)/gm), m => m[1]);
const reportInternal = ['colName', 'zip', 'configureReportOutput'];
const reportDependencies = ['complete', 'effectiveDays', 'elapsed', 'fileDate', 'reportTitle', 'rowsFor'];
const bindReportOutput = reportDependencies.map(name => `function ${name}(...args){return reportInputs().${name}(...args);}`);
parts['report-output.js'] = "let reportInputs;\nfunction configureReportOutput(read){reportInputs=read;}\n"
  + bindReportOutput.join('\n') + '\n' + parts['report-output.js'] + 'export { ' + reportInternal.join(', ') + ' };\n';
const reportHeader = 'import {' + bundleSymbolList([...reportSymbols, ...reportInternal]) + "} from './report-output.js';\n"
  + 'export {' + bundleSymbolList(reportSymbols) + '};\n'
  + 'configureReportOutput(() => ({ ' + reportDependencies.join(', ') + ' }));\n';
parts['app.js'] = reportHeader + "import { createHighwayPage } from './highway-page.js';\nimport {" + bundleSymbolList([...symbols, ...roadnetUiBindings]) + "} from './roadnet.js';\n"
  + 'export {' + bundleSymbolList(symbols) + '};\n' + parts['app.js'];

for (const [target, content] of Object.entries(parts)) {
  writeFileSync(target, content, 'utf8');
  console.log('REBUILT:', target);
}

console.log('=== 4. Running schema, verify-source, tests, and build ===');
const cmds = [
  'node tools.mjs schema',
  'node --check app.js',
  'node --check highway-page.js',
  'node tools.mjs verify-source',
  'npm test',
  'node --test tests/open-access-guard.test.mjs',
  'npm run build',
];
for (const cmd of cmds) {
  console.log('> ' + cmd);
  execSync(cmd, { stdio: 'inherit' });
}
console.log('=== ALL DONE! Ready to Commit & Push ===');