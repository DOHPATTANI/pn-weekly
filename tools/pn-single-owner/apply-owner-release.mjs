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
    createClient:globalThis.supabase?.createClient,
    legacyRequest(){throw Error('ไม่รองรับคำสั่งนี้ในโหมดเจ้าของ');},
    onRegistryCsvState(){if(['catalog','highways'].includes(view))render();},
    onOwnerState(active){
     if(PN_SITE_OWNER_RELEASE_PROFILE==='panel')return;
     if(active)pnSiteOwnerReleaseSelected=true;
     document.documentElement.toggleAttribute('data-pn-site-owner-active',active);
     render();
    },
   });
  }catch{
   ownerHost.textContent='ยังเปิดการยืนยันบัญชีใหม่ไม่ได้ ใช้ช่องทางเดิมได้ตามปกติ';
  }
 }
 render();if(navigator.onLine&&outbox.length)`);
 const exports='return {loadP301ExportCloud,loadAssetHistoryCloud,';
 app=once(app,exports,'return {siteOwnerProjectConfig:()=>config()===DEFAULT_CONFIG?DEFAULT_CONFIG:null,loadP301ExportCloud,loadAssetHistoryCloud,');
 if(profile!=='panel'){
  const seams=[
   ['function pnOwnerRegistryCsvReady(){return false;}','function pnOwnerRegistryCsvReady(){return pnSiteOwnerReleaseActive()&&pnSiteOwnerReleaseRuntime?.registryCsvReady===true;}'],
   ['function pnOwnerRegistryCsvScoped(){return false;}','function pnOwnerRegistryCsvScoped(){return true;}'],
   ['function pnOwnerRegistryCsvRefresh(){}','function pnOwnerRegistryCsvRefresh(){if(pnSiteOwnerReleaseActive()&&!pnSiteOwnerReleaseRuntime.registryCsvReady)void pnSiteOwnerReleaseRuntime.refreshRegistryCsv();}'],
   ['function request(name,body){','function request(name,body){\n if(pnSiteOwnerReleaseSelected&&isPnCanonicalOwnerWrite(name))return pnSiteOwnerReleaseRuntime.request(name,body);'],
   ['async function pnDeviceSaveRegistry(kind,value){','async function pnDeviceSaveRegistry(kind,value){\n if(pnSiteOwnerReleaseSelected){\n  if(!navigator.onLine)throw Error(\'ยังไม่ได้บันทึกลงฐานข้อมูล กรุณาเชื่อมต่ออินเทอร์เน็ต\');\n  return pnSiteOwnerReleaseRuntime.registryRequest(kind,value);\n }'],
   ['canOwnerEditHighwaySegments:Boolean(pnCurrentOwnerToken()),canOwnerManageRegistry:Boolean(pnDeviceToken())',`canOwnerEditHighwaySegments:${profile==='bridge'?'pnSiteOwnerReleaseActive()||':''}Boolean(pnCurrentOwnerToken()),canOwnerManageRegistry:pnSiteOwnerReleaseActive()||Boolean(pnDeviceToken())`],
  ];
  // Match the new restricted road-manager click guard to the registry render context.
  const managerOwnerGuard='ownerAuthorized:Boolean(pnDeviceToken()),synthetic:highwayState.isSyntheticFallback';
  app=once(app,managerOwnerGuard,
   'ownerAuthorized:pnSiteOwnerReleaseActive()||Boolean(pnDeviceToken()),synthetic:highwayState.isSyntheticFallback');
  if(profile==='bridge')seams.push(
   ['async function pnOwnerCsvRequest(action,payload){','async function pnOwnerCsvRequest(action,payload){\n if(pnSiteOwnerReleaseSelected)return pnSiteOwnerReleaseRuntime.ledgerRequest(action,payload);'],
   ['return pnCurrentOwnerToken()?`<span data-hw-owner-csv-slot','return (pnSiteOwnerReleaseActive()||pnCurrentOwnerToken())?`<span data-hw-owner-csv-slot'],
   ['pnOwnerCsvSecret:pnCurrentOwnerToken(),getView:', 'pnOwnerCsvSecret:pnSiteOwnerReleaseActive()||pnCurrentOwnerToken(),getView:'],
   ['const device=PN_OWNER_DEVICE_ENABLED&&!pnDeviceToken()?', 'const device=PN_OWNER_DEVICE_ENABLED&&!pnSiteOwnerReleaseActive()&&!pnDeviceToken()?'],
   ['if(!PN_OWNER_DEVICE_ENABLED||!pnDeviceToken()||highwayState.isSyntheticFallback','if((!pnSiteOwnerReleaseActive()&&(!PN_OWNER_DEVICE_ENABLED||!pnDeviceToken()))||highwayState.isSyntheticFallback']
  );
  for(const [before,after] of seams)app=once(app,before,after);
  const registrySave=/if\(PN_ROADNET_READ_ONLY\)\{(\s*if\(highwayState\.isSyntheticFallback\)throw Error\('ยังไม่เชื่อมต่อทะเบียนจริง'\);\s*await pnDeviceSaveRegistry\()/g;
  if([...app.matchAll(registrySave)].length!==3)throw Error('Unexpected PN registry cloud save seams');
  app=app.replace(registrySave,(_,tail)=>'if(PN_ROADNET_READ_ONLY||pnSiteOwnerReleaseSelected){'+tail);
  if(profile==='bridge')app=app.replaceAll('!pnCurrentOwnerToken()', '(!pnSiteOwnerReleaseActive()&&!pnCurrentOwnerToken())')
    .replaceAll('pnCurrentOwnerToken()&&!highwayState.isSyntheticFallback','(pnSiteOwnerReleaseActive()||pnCurrentOwnerToken())&&!highwayState.isSyntheticFallback');
  app=app.replaceAll('!PN_ROADNET_READ_ONLY||pnDeviceToken()', '!PN_ROADNET_READ_ONLY||pnSiteOwnerReleaseActive()||pnDeviceToken()')
    .replaceAll('PN_ROADNET_READ_ONLY&&!pnDeviceToken()', 'PN_ROADNET_READ_ONLY&&!pnSiteOwnerReleaseActive()&&!pnDeviceToken()');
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
 let html=once(original,marker,component+'<details class="card" id="pn-site-owner-box" open><summary>ยืนยันบัญชีเจ้าของ</summary><div id="pn-site-owner-release"></div></details>'+marker);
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
