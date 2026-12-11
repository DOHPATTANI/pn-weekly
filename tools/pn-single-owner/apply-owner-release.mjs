import {createHash} from 'node:crypto';
import {cp,mkdir,readFile,realpath,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {sdkSha256} from './prepare-preview.mjs';

const files=['session-client.mjs','owner-panel.mjs','owner-transport.mjs','owner-runtime.mjs','owner-brand-google.png','owner-brand-facebook.png','owner-brand-line.png'];
const component='<!-- PN site-owner release profile -->';
// No production caller passes this gate until the Apps Script return and owner session are verified.
const providerChoices = [['google','Google'],['facebook','Facebook'],['line','LINE']];
const appsScriptSignIn = 'https://script.google.com/macros/s/AKfycbzopA6mS-fPhYlCVImUJ2ceD6ReHblaV5A2l2lqqCR4oy031OJN1qyUfnI4Zld_A6LI/exec';
export function renderOwnerProviderChoices(release){
 const enabled=release?.appsScriptContract==='pn-owner-login-v1' && release?.ownerSessionVerified===true
  && Array.isArray(release?.verifiedProviders) && release.verifiedProviders.length===3
  && providerChoices.every(([id])=>release.verifiedProviders.includes(id));
 const label=enabled?'ช่องทางลงชื่อเข้าใช้':'ช่องทางลงชื่อเข้าใช้ที่ยังไม่เปิดใช้งาน';
 return '<ul class="pn-owner-provider-availability" aria-label="'+label+'">'+providerChoices.map(([id,name])=>{
  const mark='<img src="./_site-owner/owner-brand-'+id+'.png" alt="" width="24" height="24"><span>'+name+'</span>';
  if(!enabled)return '<li data-pn-owner-provider-preview="'+id+'">'+mark+'<small>ยังไม่เปิดใช้งาน</small></li>';
  return '<li class="pn-owner-provider-active"><a data-pn-owner-provider="'+id+'" href="'+appsScriptSignIn+'?provider='+id+'">'+mark+'</a></li>';
 }).join('')+'</ul>';
}
const ownerVisualStyle = `<style>
html body.highways-shell #pn-site-owner-box #pn-site-owner-heading img{display:block;width:32px;height:32px;margin:0 auto 8px;border-radius:7px}
html body.highways-shell #pn-site-owner-box #pn-site-owner-heading{padding-inline:32px;margin-block:0 14px}
html body.highways-shell #pn-site-owner-box .pn-owner-provider-availability{display:none;list-style:none;padding:0;margin:12px auto 0;max-width:340px}
html body.highways-shell #pn-site-owner-box:has(#pn-site-owner-release form:not([hidden])) .pn-owner-provider-availability{display:grid;gap:8px}
html body.highways-shell #pn-site-owner-box .pn-owner-provider-availability li{display:grid;grid-template-columns:24px minmax(0,1fr) max-content;gap:8px;align-items:center;min-height:46px;box-sizing:border-box;padding:6px 10px;color:var(--text-primary);background:var(--bg-surface,var(--bg-elevated));border:1px solid var(--border-control,var(--border));border-radius:10px;text-align:left}
html body.highways-shell #pn-site-owner-box .pn-owner-provider-availability li.pn-owner-provider-active{display:block;padding:0}
html body.highways-shell #pn-site-owner-box .pn-owner-provider-active a{display:grid;grid-template-columns:24px 1fr;gap:8px;align-items:center;min-height:44px;padding:6px 10px;color:inherit;text-decoration:none}
html body.highways-shell #pn-site-owner-box .pn-owner-provider-active a:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
html body.highways-shell #pn-site-owner-box .pn-owner-provider-availability img{display:block;width:24px;height:24px;object-fit:contain}
html body.highways-shell #pn-site-owner-box [data-pn-owner-provider-preview="google"] img{background:#fff;border-radius:4px;padding:2px;box-sizing:border-box}
html body.highways-shell #pn-site-owner-box .pn-owner-provider-availability small{color:var(--text-secondary);font-size:.76rem}
@media (prefers-reduced-motion:no-preference){html body.highways-shell #pn-site-owner-box[open]{animation:pn-site-owner-visual-in 160ms ease-out both}@keyframes pn-site-owner-visual-in{from{opacity:0;transform:translateY(5px) scale(.985)}to{opacity:1;transform:none}}}
</style>`;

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
 const filterDeclaration=/^const mountPNCompactFilters\s*=/m;
 const hadCompactFilters=filterDeclaration.test(app);
 const prefix=`import {startPnOwnerRuntime} from './_site-owner/owner-runtime.mjs';
import {isPnCanonicalOwnerWrite} from './_site-owner/owner-transport.mjs';
const PN_SITE_OWNER_RELEASE_PROFILE = "${profile}";
let pnSiteOwnerReleaseRuntime, pnSiteOwnerReleaseSelected=false;
const pnSiteOwnerReleaseActive=()=>PN_SITE_OWNER_RELEASE_PROFILE!=='panel'&&pnSiteOwnerReleaseRuntime?.active===true;
`;
 const ready='await synchronizeReport();render();if(navigator.onLine&&outbox.length)';
 app=once(app,ready,`await synchronizeReport();
 const ownerHost=document.getElementById('pn-site-owner-release');
 const ownerLogin=document.getElementById('pn-site-owner-box');
 const ownerTrigger=document.getElementById('pn-site-owner-login');
 const drawer=document.getElementById('app-sidebar');
 const footer=drawer?.querySelector('.profile-footer');
 const themeTrigger=document.getElementById('executiveTheme');
 if(footer&&themeTrigger){
  const themeHome=document.createComment('PN theme control home');
  themeTrigger.before(themeHome);
  const compactDrawer=matchMedia('(max-width:700px)');
  const placeDrawerTheme=()=>{
   if(compactDrawer.matches&&drawer.classList.contains('open')){
    if(themeTrigger.parentElement!==footer)footer.querySelector('#pn-site-owner-login')?.after(themeTrigger);
   }else if(themeHome.nextSibling!==themeTrigger)themeHome.after(themeTrigger);
  };
  compactDrawer.addEventListener('change',placeDrawerTheme);
  new MutationObserver(placeDrawerTheme).observe(drawer,{attributes:true,attributeFilter:['class']});
  placeDrawerTheme();
 }

 if(ownerLogin&&ownerTrigger){
  ownerTrigger.addEventListener('click',()=>{if(!ownerLogin.open)ownerLogin.showModal();});
  ownerLogin.querySelector('[data-pn-owner-close]').addEventListener('click',()=>ownerLogin.close());
  ownerLogin.addEventListener('close',()=>{if(ownerTrigger.getClientRects().length)ownerTrigger.focus({preventScroll:true});});
 }
 if(ownerHost){
  try{
   const current=cloud.siteOwnerProjectConfig();
   if(!current)throw Error('Unexpected PN project');
   pnSiteOwnerReleaseRuntime=startPnOwnerRuntime({
    enabled:true,projectUrl:current.url,projectKey:current.key,root:ownerHost,storage:sessionStorage,
    createClient:globalThis.supabase?.createClient,
    legacyRequest(){throw Error('ไม่รองรับคำสั่งนี้ในโหมดเจ้าของ');},
    onOwnerState(active){
     if(ownerTrigger){ownerTrigger.textContent=active?'บัญชีเจ้าของ':'ลงชื่อเข้าใช้';}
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
 if(hadCompactFilters&&!filterDeclaration.test(app))throw Error('Owner release removed shared compact filters');
 return prefix+app;
}

export async function applyOwnerRelease({buildPath,profile,sdkPath,socialRelease}){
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
 let html=once(original,marker,component+'<dialog id="pn-site-owner-box" aria-labelledby="pn-site-owner-heading"><button type="button" data-pn-owner-close aria-label="ปิดหน้าลงชื่อเข้าใช้">×</button><h2 id="pn-site-owner-heading"><img src="./icons/icon-192.png" alt="" width="32" height="32">ลงชื่อเข้าใช้</h2><div id="pn-site-owner-release"></div>'+renderOwnerProviderChoices(socialRelease)+'</dialog>'+marker);
 // The shared mobile layout hides generic selection/management cells. Keep
 // the existing authorized registry actions visible without changing other tables.
 html=once(html,'<div class="profile-footer">','<div class="profile-footer"><button type="button" class="btn pn-site-owner-login" id="pn-site-owner-login" aria-haspopup="dialog">ลงชื่อเข้าใช้</button>');
 const mobileOwnerStyle=profile!=='panel'?'<style>@media screen and (max-width:640px){html[data-pn-site-owner-active] #app.highways-ui table:is([data-table-owner="highways-routes"],[data-table-owner="highways-sections"]).mobile-records>tbody>tr>td.management-column:has(.row-actions){display:flex!important;justify-content:flex-end;grid-column:1/-1}html[data-pn-site-owner-active] #app.highways-ui table:is([data-table-owner="highways-routes"],[data-table-owner="highways-sections"]).mobile-records .row-actions>.btn{min-height:44px}}</style>':'';
 html=once(html,'</head>',mobileOwnerStyle+ownerVisualStyle+'<script src="./_site-owner/supabase-pinned.js"></script></head>');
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
