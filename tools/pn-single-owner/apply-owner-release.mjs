import {createHash} from 'node:crypto';
import {cp,mkdir,readFile,realpath,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {sdkSha256} from './prepare-preview.mjs';

const files=['session-client.mjs','owner-panel.mjs','owner-transport.mjs','owner-runtime.mjs','owner-brand-google.png','owner-brand-facebook.png','owner-brand-line.png','owner-profile-client.mjs','owner-profile-pane.mjs'];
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

export function wireOwnerRelease(app,profile,{verifiedLineProvider=null}={}){
 if(verifiedLineProvider!==null&&verifiedLineProvider!=='custom:line')throw Error('Unverified PN LINE provider');
 if(!['panel','core','bridge'].includes(profile))throw Error('Unknown PN owner release profile');
 const prefix=`import {startPnOwnerRuntime} from './_site-owner/owner-runtime.mjs';
import {isPnCanonicalOwnerWrite} from './_site-owner/owner-transport.mjs';
const PN_SITE_OWNER_RELEASE_PROFILE = "${profile}";
const PN_SITE_OWNER_VERIFIED_LINE_PROVIDER = ${JSON.stringify(verifiedLineProvider)};
let pnSiteOwnerReleaseRuntime, pnSiteOwnerReleaseSelected=false;
const pnSiteOwnerReleaseActive=()=>PN_SITE_OWNER_RELEASE_PROFILE!=='panel'&&pnSiteOwnerReleaseRuntime?.active===true;
`;
 const ready='await synchronizeReport();render();if(navigator.onLine&&outbox.length)';
 app=once(app,"$('#sidebar-profile-btn')?.addEventListener('click',outboxDialog);",`document.getElementById('pn-site-owner-system')?.addEventListener('click',()=>{
 const chooser=document.getElementById('pn-site-owner-box');
 if(chooser?.hasAttribute('data-pn-profile-saving'))return;
 if(chooser?.open){chooser.addEventListener('close',outboxDialog,{once:true});chooser.close();}else outboxDialog();
});`);
 app=once(app,ready,`await synchronizeReport();
 const ownerHost=document.getElementById('pn-site-owner-release');
 if(ownerHost){
  try{
   const current=cloud.siteOwnerProjectConfig();
   if(!current)throw Error('Unexpected PN project');
   pnSiteOwnerReleaseRuntime=startPnOwnerRuntime({
    enabled:true,projectUrl:current.url,projectKey:current.key,root:ownerHost,storage:sessionStorage,
    loginTrigger:document.getElementById('sidebar-profile-btn'),loginDialog:document.getElementById('pn-site-owner-box'),
    verifiedLineProvider:PN_SITE_OWNER_VERIFIED_LINE_PROVIDER,profileRoot:document.getElementById('pn-site-owner-profile'),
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

export async function applyOwnerRelease({buildPath,profile,sdkPath,verifiedLineProvider=null}){
 if(!profile||profile==='off')return false;
 if(!['panel','core','bridge'].includes(profile)||!sdkPath)throw Error('Invalid PN owner release selection or missing pinned SDK');
 const target=await realpath(buildPath);
 const sdk=await readFile(sdkPath);
 if(createHash('sha256').update(sdk).digest('hex')!==sdkSha256)throw Error('Unreviewed PN owner SDK');
 const appPath=join(target,'app.js'),index=join(target,'index.html');
 const original=await readFile(index,'utf8');
 if(original.includes(component))throw Error('PN owner profile already applied');
 const app=wireOwnerRelease(await readFile(appPath,'utf8'),profile,{verifiedLineProvider});
 const hash=createHash('sha256').update(app).digest('hex').slice(0,16);
 const profileButton='<button type="button" class="profile-button" id="sidebar-profile-btn" aria-label="ข้อมูลการเชื่อมต่อและระบบ">';
 const loginButton='<button type="button" class="profile-button" id="sidebar-profile-btn" aria-label="เข้าสู่ระบบ" aria-haspopup="dialog" aria-controls="pn-site-owner-box" aria-expanded="false" disabled>';
 const loginDialog='<dialog id="pn-site-owner-box" aria-labelledby="pn-site-owner-title"><div class="dialog-head"><h2 id="pn-site-owner-title"><img src="./icons/icon-192.png" width="28" height="28" alt=""><span data-pn-owner-dialog-title-label>เข้าสู่ระบบ</span></h2><button type="button" data-pn-owner-dialog-close aria-label="ปิด" autofocus>×</button></div><div class="dialog-body"><div id="pn-site-owner-release"></div><section id="pn-site-owner-profile" aria-label="โปรไฟล์เจ้าของ" hidden></section><div class="dialog-actions"><button type="button" class="btn" id="pn-site-owner-system">ข้อมูลการเชื่อมต่อและงานรอส่ง</button></div></div></dialog>';
 let html=once(original,marker,component+loginDialog+marker);
 html=once(html,profileButton,loginButton);
 html=once(html,'<span class="sidebar-label profile-text"><strong id="sidebar-connection-state"','<span class="sidebar-label profile-text"><strong data-pn-owner-trigger-label>เข้าสู่ระบบ</strong><strong id="sidebar-connection-state"');
 // The shared mobile layout hides generic selection/management cells. Keep
 // the existing authorized registry actions visible without changing other tables.
 const mobileOwnerStyle=profile!=='panel'?'<style>@media screen and (max-width:640px){html[data-pn-site-owner-active] #app.highways-ui table:is([data-table-owner="highways-routes"],[data-table-owner="highways-sections"]).mobile-records>tbody>tr>td.management-column:has(.row-actions){display:flex!important;justify-content:flex-end;grid-column:1/-1}html[data-pn-site-owner-active] #app.highways-ui table:is([data-table-owner="highways-routes"],[data-table-owner="highways-sections"]).mobile-records .row-actions>.btn{min-height:44px}}</style>':'';
 const chooserStyle='<style>#pn-site-owner-box{width:min(540px,calc(100vw - 24px));max-height:90dvh;background:var(--bg-elevated,#fff);color:var(--text-primary,#213b37);border-color:var(--border,#e6ece8)}#pn-site-owner-title{display:flex;align-items:center;gap:8px}#pn-site-owner-title img{border-radius:6px}#pn-site-owner-release form{display:flex;align-items:end;flex-wrap:wrap;gap:8px;margin-block:0 14px}#pn-site-owner-release form label{display:grid;gap:4px;flex:1 1 240px}#pn-site-owner-release input{width:100%;min-width:0;font-size:16px}#pn-site-owner-box button{min-height:44px}#pn-site-owner-box .btn,#pn-site-owner-box input,#pn-site-owner-box textarea{background:var(--bg-surface,#fff);color:var(--text-primary,#123a32);border:1px solid var(--border-control,#6b8279)}#pn-site-owner-box .btn:not(:disabled):hover{background:var(--bg-elevated,#e4eee9)}#pn-site-owner-box .btn:focus-visible,#pn-site-owner-box input:focus-visible{outline:2px solid var(--accent,#176554);outline-offset:2px}#pn-site-owner-box [data-pn-owner-dialog-close]{min-width:44px}#pn-site-owner-box .hint{color:var(--text-secondary,#4a635b)}#pn-site-owner-box .hint:empty{display:none}.pn-owner-provider-choices{display:grid;gap:8px}.pn-owner-provider-choice{display:grid;grid-template-columns:48px minmax(0,1fr);gap:4px 12px;align-items:center}.pn-owner-provider-choice>button{grid-column:2;grid-row:1;justify-content:start}.pn-owner-provider-choice>.hint{grid-column:2;grid-row:2;margin:0}.pn-owner-provider-mark{grid-column:1;grid-row:1;display:grid;place-items:center}.pn-owner-provider-mark img{display:block;height:auto;max-width:100%}.pn-owner-mark-google img{width:18px;background:#fff}.pn-owner-mark-facebook img{width:33px}.pn-owner-mark-line img{width:40px}#pn-site-owner-profile{margin-block:12px}#pn-site-owner-profile form:not([hidden]){display:grid;gap:8px}#pn-site-owner-profile input,#pn-site-owner-profile textarea{width:100%;min-width:0;font-size:16px}.pn-owner-summary{display:flex;align-items:center;gap:12px;margin-block:8px}.pn-owner-summary img,.pn-owner-avatar-fallback{width:48px;height:48px;border-radius:50%;object-fit:cover}.pn-owner-avatar-fallback:not([hidden]){display:grid;place-items:center;background:var(--bg-surface,#fff);color:var(--text-primary,#123a32)}.pn-owner-summary p{white-space:pre-wrap;overflow-wrap:anywhere;margin:0}#pn-site-owner-profile [data-pn-profile-identity]{overflow-wrap:anywhere}</style>';
 html=once(html,'</head>',mobileOwnerStyle+chooserStyle+'<script src="./_site-owner/supabase-pinned.js"></script></head>');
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
 if(await applyOwnerRelease({buildPath,profile,sdkPath,verifiedLineProvider:process.env.PN_OWNER_VERIFIED_LINE_PROVIDER||null}))console.log('PN owner release profile built: '+profile);
}
