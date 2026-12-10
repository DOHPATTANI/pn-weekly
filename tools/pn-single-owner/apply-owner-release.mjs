import {createHash} from 'node:crypto';
import {cp,mkdir,readFile,realpath,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {sdkSha256} from './prepare-preview.mjs';

const files=['session-client.mjs','owner-panel.mjs','owner-transport.mjs','owner-runtime.mjs'];
const component='<!-- PN site-owner release profile -->';
const marker='<div class="save-status-bar">';
function once(text,before,after){
 if(text.split(before).length!==2)throw Error('Unexpected PN release seam: '+before);
 return text.replace(before,()=>after);
}

function replaceRange(text,start,end,replacement){
 const from=text.indexOf(start);
 const to=text.indexOf(end,from+start.length);
 if(from<0||to<0||text.indexOf(start,from+start.length)!==-1)throw Error('Unexpected PN release range: '+start);
 return text.slice(0,from)+replacement+text.slice(to);
}

export function wireOwnerRelease(app,profile){
 if(!['panel','core','bridge'].includes(profile))throw Error('Unknown PN owner release profile');
 const prefix=`import {startPnOwnerRuntime} from './_site-owner/owner-runtime.mjs';
import {isPnCanonicalOwnerWrite} from './_site-owner/owner-transport.mjs';
const PN_SITE_OWNER_RELEASE_PROFILE = "${profile}";
let pnSiteOwnerReleaseRuntime, pnSiteOwnerReleaseSelected=false;
const pnSiteOwnerReleaseActive=()=>PN_SITE_OWNER_RELEASE_PROFILE!=='panel'&&pnSiteOwnerReleaseRuntime?.active===true;
`;
 const ready='await synchronizeReport();render();if(navigator.onLine&&outbox.length)';
 app=once(app,ready,`await synchronizeReport();
 const ownerHost=document.getElementById('pn-site-owner-release');
 if(ownerHost){
  try{
   const current=cloud.siteOwnerProjectConfig();
   if(!current)throw Error('Unexpected PN project');
   pnSiteOwnerReleaseRuntime=startPnOwnerRuntime({
    enabled:true,projectUrl:current.url,projectKey:current.key,root:ownerHost,storage:sessionStorage,
    loginTrigger:document.getElementById('pn-site-owner-trigger'),loginDialog:document.getElementById('pn-site-owner-box'),
    createClient:globalThis.supabase?.createClient,
    legacyRequest(){throw Error('ไม่รองรับคำสั่งนี้ในโหมดเจ้าของ');},
    onOwnerState(active){
     if(PN_SITE_OWNER_RELEASE_PROFILE==='panel')return;
     if(active)pnSiteOwnerReleaseSelected=true;
     document.documentElement.toggleAttribute('data-pn-site-owner-active',active);
     render();
    },
   });
  }catch{
   ownerHost.textContent='ยังเปิดการยืนยันบัญชีเจ้าของไม่ได้ กรุณาโหลดหน้าใหม่';
  }
 }
 render();if(navigator.onLine&&outbox.length)`);
 const exports='return {loadP301ExportCloud,loadAssetHistoryCloud,';
 app=once(app,exports,'return {siteOwnerProjectConfig:()=>config()===DEFAULT_CONFIG?DEFAULT_CONFIG:null,loadP301ExportCloud,loadAssetHistoryCloud,');

 // Retire device enrollment, IndexedDB keys, device refresh, and old bearer
 // links from every owner release bundle. The base/dev bundle remains a fixture
 // for legacy compatibility tests, not a credential source for this release.
 app=replaceRange(app,'// Shared representation for PN Weekly device proofs.', '// ==================== 10. MASTER CSV',`async function pnReleaseSaveRegistry(kind,value){
 if(!pnSiteOwnerReleaseActive())throw Error('กรุณาลงชื่อเข้าใช้บัญชีเจ้าของ');
 if(!navigator.onLine)throw Error('ยังไม่ได้บันทึกลงฐานข้อมูล กรุณาเชื่อมต่ออินเทอร์เน็ต');
 return pnSiteOwnerReleaseRuntime.registryRequest(kind,value);
}
`);
 app=replaceRange(app,'const pnOwnerCsvSecret=(()=>{','function pnOwnerCsvPanel(){',`function pnCurrentOwnerToken(){return ${profile==='bridge'?'pnSiteOwnerReleaseActive()':'false'};}
`);
 app=replaceRange(app,'async function pnOwnerCsvRequest(action,payload){','function pnPavementDialogs(){',`async function pnOwnerCsvRequest(action,payload){
 if(!pnCurrentOwnerToken())throw Error('ยังเปิดใช้การบันทึกบัญชีผิวทางและเขตทางไม่ได้');
 return pnSiteOwnerReleaseRuntime.ledgerRequest(action,payload);
}
`);
 app=replaceRange(app,' const device=PN_OWNER_DEVICE_ENABLED&&!pnDeviceToken()?',' return device+pnOwnerCsvPanel()', '');
 app=once(app,'return device+pnOwnerCsvPanel()', 'return pnOwnerCsvPanel()');
 app=replaceRange(app," const pair=$('[data-pn-pair-device]');"," const ownerButton=$('[data-pn-owner-csv]');",'');
 app=once(app,'!PN_OWNER_DEVICE_ENABLED||!pnDeviceToken()||highwayState.isSyntheticFallback','!pnCurrentOwnerToken()||highwayState.isSyntheticFallback');
 app=once(app,'PN_OWNER_DEVICE_ENABLED&&ctx.canOwnerManageRegistry','ctx.canOwnerEditHighwaySegments&&ctx.canOwnerManageRegistry');
 app=app.replaceAll('Boolean(pnDeviceToken())','pnSiteOwnerReleaseActive()')
    .replaceAll('!PN_ROADNET_READ_ONLY||pnDeviceToken()', 'pnSiteOwnerReleaseActive()')
    .replaceAll('PN_ROADNET_READ_ONLY&&!pnDeviceToken()', '!pnSiteOwnerReleaseActive()')
    .replaceAll('pnDeviceSaveRegistry(', 'pnReleaseSaveRegistry(');
 if(/\b(?:PN_OWNER_DEVICE_ENABLED|pnDevice[A-Z]\w*|openPnOwnerDevice)\b|data-pn-pair-device|#pn-import=/u.test(app))
  throw Error('Unexpected device credential remains in PN owner release');
 if(profile!=='panel'){
  app=once(app,'function request(name,body){','function request(name,body){\n if(pnSiteOwnerReleaseSelected&&isPnCanonicalOwnerWrite(name))return pnSiteOwnerReleaseRuntime.request(name,body);');
  const registrySave=/if\(PN_ROADNET_READ_ONLY\)\{(\s*if\(highwayState\.isSyntheticFallback\)throw Error\('ยังไม่เชื่อมต่อทะเบียนจริง'\);\s*await pnReleaseSaveRegistry\()/g;
  if([...app.matchAll(registrySave)].length!==3)throw Error('Unexpected PN registry cloud save seams');
  app=app.replace(registrySave,(_,tail)=>'if(PN_ROADNET_READ_ONLY||pnSiteOwnerReleaseSelected){'+tail);
 }
 return prefix+app;
}

export async function applyOwnerRelease({buildPath,profile,sdkPath}){
 if(!profile||profile==='off')return false;
 if(!['panel','core','bridge'].includes(profile)||!sdkPath)throw Error('Invalid PN owner release selection or missing pinned SDK');
 const target=await realpath(buildPath);
 const sdk=await readFile(sdkPath);
 if(createHash('sha256').update(sdk).digest('hex')!==sdkSha256)throw Error('Unreviewed PN owner SDK');
 const appPath=join(target,'app.js'),index=join(target,'index.html');
 const original=await readFile(index,'utf8');
 if(original.includes(component))throw Error('PN owner profile already applied');
 const app=wireOwnerRelease(await readFile(appPath,'utf8'),profile);
 const hash=createHash('sha256').update(app).digest('hex').slice(0,16);
 const profileButton='<button type="button" class="profile-button" id="sidebar-profile-btn"';
 const loginButton='<button type="button" class="profile-button" id="pn-site-owner-trigger" aria-label="เข้าสู่ระบบ" aria-haspopup="dialog" aria-controls="pn-site-owner-box" aria-expanded="false" disabled><span class="profile-avatar" aria-hidden="true"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></span><span class="sidebar-label profile-text" data-pn-owner-trigger-label>เข้าสู่ระบบ</span></button>';
 const loginDialog='<dialog id="pn-site-owner-box" aria-labelledby="pn-site-owner-title"><div class="dialog-head"><h2 id="pn-site-owner-title">เข้าสู่ระบบ</h2><button type="button" data-pn-owner-dialog-close aria-label="ปิด" autofocus>×</button></div><div class="dialog-body"><div id="pn-site-owner-release"></div></div></dialog>';
 let html=once(original,marker,component+loginDialog+marker);
 html=once(html,profileButton,loginButton+profileButton);
 // The shared mobile layout hides generic selection/management cells. Keep
 // the existing authorized registry actions visible without changing other tables.
 const mobileOwnerStyle=profile!=='panel'?'<style>@media screen and (max-width:640px){html[data-pn-site-owner-active] #app.highways-ui table:is([data-table-owner="highways-routes"],[data-table-owner="highways-sections"]).mobile-records>tbody>tr>td.management-column:has(.row-actions){display:flex!important;justify-content:flex-end;grid-column:1/-1}html[data-pn-site-owner-active] #app.highways-ui table:is([data-table-owner="highways-routes"],[data-table-owner="highways-sections"]).mobile-records .row-actions>.btn{min-height:44px}}</style>':'';
 html=once(html,'</head>',mobileOwnerStyle+'<script src="./_site-owner/supabase-pinned.js"></script></head>');
 if([...html.matchAll(/src="app\.js\?v=[^"]+"/g)].length!==1)throw Error('Unexpected PN app reference');
 html=html.replace(/src="app\.js\?v=[^"]+"/,()=>`src="app.js?v=${hash}"`);
 const assets=join(target,'_site-owner');
 await mkdir(assets);
 await Promise.all(files.map(name=>cp(fileURLToPath(new URL('./'+name,import.meta.url)),join(assets,name))));
 await Promise.all([writeFile(appPath,app),writeFile(index,html),writeFile(join(assets,'supabase-pinned.js'),sdk)]);
 return true;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [buildPath,profile,sdkPath]=process.argv.slice(2);
 if(await applyOwnerRelease({buildPath,profile,sdkPath}))console.log('PN owner release profile built: '+profile);
}
