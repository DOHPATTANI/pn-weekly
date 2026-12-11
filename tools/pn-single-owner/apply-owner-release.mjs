import {createHash} from 'node:crypto';
import {cp,mkdir,readFile,realpath,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {sdkSha256} from './prepare-preview.mjs';

const files=['session-client.mjs','owner-panel.mjs','owner-transport.mjs','owner-runtime.mjs','self-profile.mjs','self-profile.css','owner-brand-google.png','owner-brand-facebook.png','owner-brand-line.png'];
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

export function wireOwnerRelease(app,profile,{verifiedLineProvider=null,allowIdentityLinking=false,directSocialSignIn=false}={}){
 if(verifiedLineProvider!==null&&verifiedLineProvider!=='custom:line')throw Error('Unverified PN LINE provider');
 if(!['panel','core','bridge'].includes(profile))throw Error('Unknown PN owner release profile');
 const filterDeclaration=/^const mountPNCompactFilters\s*=/m;
 const hadCompactFilters=filterDeclaration.test(app);
 const prefix=`import {startPnOwnerRuntime} from './_site-owner/owner-runtime.mjs';
import {isPnCanonicalOwnerWrite} from './_site-owner/owner-transport.mjs';
const PN_SITE_OWNER_RELEASE_PROFILE = "${profile}";
const PN_SITE_OWNER_VERIFIED_LINE_PROVIDER = ${JSON.stringify(verifiedLineProvider)};
const PN_SITE_OWNER_DIRECT_SOCIAL_SIGN_IN = ${JSON.stringify(directSocialSignIn===true)};
const PN_SITE_OWNER_ALLOW_IDENTITY_LINKING = ${JSON.stringify(allowIdentityLinking===true)};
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
    if(themeTrigger.parentElement!==footer)footer.querySelector('#pn-self-region')?.after(themeTrigger);
   }else if(themeHome.nextSibling!==themeTrigger)themeHome.after(themeTrigger);
  };
  compactDrawer.addEventListener('change',placeDrawerTheme);
  new MutationObserver(placeDrawerTheme).observe(drawer,{attributes:true,attributeFilter:['class']});
  placeDrawerTheme();
 }

 if(ownerLogin&&ownerTrigger){
  ownerTrigger.addEventListener('click',()=>{if(!ownerLogin.open)ownerLogin.showModal();});
  ownerLogin.querySelector('[data-pn-owner-close]').addEventListener('click',()=>ownerLogin.close());
  ownerLogin.addEventListener('close',()=>{const restore=ownerTrigger.getClientRects().length?ownerTrigger:footer?.querySelector('[data-pn-self-open]');restore?.focus({preventScroll:true});});
 }
 if(ownerHost){
  try{
   const current=cloud.siteOwnerProjectConfig();
   if(!current)throw Error('Unexpected PN project');
   pnSiteOwnerReleaseRuntime=startPnOwnerRuntime({
    enabled:true,projectUrl:current.url,projectKey:current.key,root:ownerHost,storage:sessionStorage,
    profileHost:document.getElementById('pn-self-region'),profileLoginTrigger:ownerTrigger,profileAuthDialog:ownerLogin,
    verifiedLineProvider:PN_SITE_OWNER_VERIFIED_LINE_PROVIDER,
    directSocialSignIn:PN_SITE_OWNER_DIRECT_SOCIAL_SIGN_IN,
    allowIdentityLinking:PN_SITE_OWNER_ALLOW_IDENTITY_LINKING,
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
 if(hadCompactFilters&&!filterDeclaration.test(app))throw Error('Owner release removed shared compact filters');
 return prefix+app;
}

export async function applyOwnerRelease({buildPath,profile,sdkPath,verifiedLineProvider=null,allowIdentityLinking=false,directSocialSignIn=false}){
 if(!profile||profile==='off')return false;
 if(!['panel','core','bridge'].includes(profile)||!sdkPath)throw Error('Invalid PN owner release selection or missing pinned SDK');
 const target=await realpath(buildPath);
 const sdk=await readFile(sdkPath);
 if(createHash('sha256').update(sdk).digest('hex')!==sdkSha256)throw Error('Unreviewed PN owner SDK');
 const appPath=join(target,'app.js'),index=join(target,'index.html');
 const original=await readFile(index,'utf8');
 if(original.includes(component))throw Error('PN owner profile already applied');
 const app=wireOwnerRelease(await readFile(appPath,'utf8'),profile,{verifiedLineProvider,allowIdentityLinking,directSocialSignIn});
 const hash=createHash('sha256').update(app).digest('hex').slice(0,16);
 let html=once(original,marker,component+'<dialog id="pn-site-owner-box" aria-labelledby="pn-site-owner-heading"><button type="button" data-pn-owner-close aria-label="ปิดหน้าลงชื่อเข้าใช้">×</button><h2 id="pn-site-owner-heading">ลงชื่อเข้าใช้</h2><div id="pn-site-owner-release"></div></dialog>'+marker);
 // The shared mobile layout hides generic selection/management cells. Keep
 // the existing authorized registry actions visible without changing other tables.
 html=once(html,'<div class="profile-footer">','<div class="profile-footer"><button type="button" class="btn pn-site-owner-login" id="pn-site-owner-login" aria-haspopup="dialog">ลงชื่อเข้าใช้</button>');
 const svgLogout='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 17l5-5-5-5m5 5H3m9-9h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/></svg>';
 const avatar='<span data-pn-avatar aria-hidden="true"><img referrerpolicy="no-referrer" alt="" hidden><span>•</span></span>';
 const guest='<button type="button" class="btn pn-site-owner-login" id="pn-site-owner-login" aria-haspopup="dialog">ลงชื่อเข้าใช้</button>';
 html=once(html,guest,'<div id="pn-self-region">'+guest+'<div data-pn-self-account hidden><button class="btn" data-pn-self-open type="button" aria-haspopup="dialog">'+avatar+'<span><strong></strong><small hidden></small></span></button><button class="btn" data-pn-self-logout type="button" aria-label="ออกจากระบบ" title="ออกจากระบบ">'+svgLogout+'</button></div><span class="sr-only" data-pn-self-status role="status"></span></div>');
 const selfDialog='<dialog id="pn-self-profile" aria-labelledby="pn-self-heading"><h2 id="pn-self-heading">โปรไฟล์ของฉัน</h2><form>'+avatar+'<p data-pn-self-email hidden></p><label>ชื่อที่แสดง<input type="text" name="displayName" maxlength="80" autocomplete="name" required></label><label>รูปโปรไฟล์<input type="file" name="photo" accept="image/png,image/jpeg,image/webp"></label><p role="status"></p><div class="pn-self-actions"><button class="btn" type="button" data-pn-self-link hidden>เชื่อมบัญชี</button><button class="btn" type="button" data-pn-self-reset>ใช้รูปเดิมจากบัญชี</button><button class="btn" type="button" data-pn-self-close>ปิด</button><button class="btn primary" type="submit">บันทึก</button></div></form></dialog>';
 html=once(html,marker,selfDialog+marker);
 const mobileOwnerStyle=profile!=='panel'?'<style>@media screen and (max-width:640px){html[data-pn-site-owner-active] #app.highways-ui table:is([data-table-owner="highways-routes"],[data-table-owner="highways-sections"]).mobile-records>tbody>tr>td.management-column:has(.row-actions){display:flex!important;justify-content:flex-end;grid-column:1/-1}html[data-pn-site-owner-active] #app.highways-ui table:is([data-table-owner="highways-routes"],[data-table-owner="highways-sections"]).mobile-records .row-actions>.btn{min-height:44px}}</style>':'';
 const providerStyle='<style>#pn-site-owner-box .pn-owner-provider-choices:not([hidden]){display:grid;max-width:340px;gap:8px;margin:12px auto 0}#pn-site-owner-box .pn-owner-provider-choice{position:relative}#pn-site-owner-box .pn-owner-provider-choice .btn{min-height:44px;width:100%;padding-inline-start:40px}#pn-site-owner-box .pn-owner-provider-mark{position:absolute;inset-inline-start:10px;inset-block-start:10px;pointer-events:none}#pn-site-owner-box .pn-owner-provider-mark img{display:block;width:22px;height:22px;object-fit:contain}</style>';
 html=once(html,'</head>',mobileOwnerStyle+providerStyle+'<link rel="stylesheet" href="./_site-owner/self-profile.css"><script src="./_site-owner/supabase-pinned.js"></script></head>');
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
 if(await applyOwnerRelease({buildPath,profile,sdkPath,verifiedLineProvider:process.env.PN_OWNER_VERIFIED_LINE_PROVIDER||null,directSocialSignIn:process.env.PN_SITE_OWNER_DIRECT_SOCIAL_SIGN_IN==='true',allowIdentityLinking:process.env.PN_OWNER_VERIFIED_IDENTITY_LINKING==='true'}))console.log('PN owner release profile built: '+profile);
}
