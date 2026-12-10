import {createHash} from 'node:crypto';
import {cp,mkdir,readFile,realpath,writeFile} from 'node:fs/promises';
import {dirname,join,resolve,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

// Pin the exact self-hosted browser asset from the repository's reviewed npm
// package. Do not accept anything fetched by the browser at preview runtime.
export const sdkVersion='2.119.2';
export const sdkSha256='8816af04d9915dbba1882d6f84f0b402dc40268063a63d9c66d24f52f371c263';
const here=dirname(fileURLToPath(import.meta.url));
const files=['session-client.mjs','owner-panel.mjs','owner-transport.mjs','owner-runtime.mjs','owner-staging.html','owner-staging.mjs','owner-preview-bridge.mjs','owner-pkce-preview-bridge.mjs','owner-brand-google.png','owner-brand-facebook.png','owner-brand-line.png','owner-profile-client.mjs','owner-profile-pane.mjs'];
const button='<section id="pn-owner-preview-link" aria-label="ทดสอบบัญชีเจ้าของ"><p>ข้อมูลสมมุติ • ใช้ owner@example.invalid • ไม่ส่งอีเมลจริง</p></section>';
const marker='<main>';
const sdkTag='<script src="./_owner-preview/supabase-pinned.js"></script>';
const deny='<meta http-equiv="Content-Security-Policy" content="connect-src \'none\'; form-action \'none\'">';

export function injectPreviewMarkup(html){
 if(html.split(marker).length!==2||html.includes('pn-owner-preview-link'))throw Error('Unexpected PN page template');
 return html.replace('</head>',deny+sdkTag+'</head>').replace(marker,marker+button);
}


// Bind only existing render/action seams in the loopback copy, never a token
// value. A layout or signature change must stop this rehearsal build.
export function injectPreviewOwnerControls(app){
 const edits=[
  ['return pnCurrentOwnerToken()?`<span data-hw-owner-csv-slot','return previewOwner.canManage()?`<span data-hw-owner-csv-slot'],
  ['pnOwnerCsvSecret:pnCurrentOwnerToken(),getView:', 'pnOwnerCsvSecret:previewOwner.canManage(),getView:'],
  ['const device=PN_OWNER_DEVICE_ENABLED&&!pnDeviceToken()?','const device=false?'],
  ['canOwnerEditHighwaySegments:Boolean(pnCurrentOwnerToken()),canOwnerManageRegistry:Boolean(pnDeviceToken())','canOwnerEditHighwaySegments:previewOwner.canManage(),canOwnerManageRegistry:previewOwner.canManage()'],
  ['if(!PN_OWNER_DEVICE_ENABLED||!pnDeviceToken()||highwayState.isSyntheticFallback', 'if(!previewOwner.canManage()||highwayState.isSyntheticFallback'],
 ];
 for(const [before,after] of edits){
  if(app.split(before).length!==2)throw Error('Unexpected PN owner controls');
  app=app.replace(before,after);
 }
 return app.replaceAll('!pnCurrentOwnerToken()', '!previewOwner.canManage()')
  .replaceAll('pnCurrentOwnerToken()&&!highwayState.isSyntheticFallback','previewOwner.canManage()&&!highwayState.isSyntheticFallback')
  .replaceAll('!PN_ROADNET_READ_ONLY||pnDeviceToken()', '!PN_ROADNET_READ_ONLY||previewOwner.canManage()')
  .replaceAll('PN_ROADNET_READ_ONLY&&!pnDeviceToken()', 'PN_ROADNET_READ_ONLY&&!previewOwner.canManage()');
}

export function injectPreviewApplication(app){
 const cloud='function request(name,body){';
 const ledger='async function pnOwnerCsvRequest(action,payload){';
 const registry='async function pnDeviceSaveRegistry(kind,value){';
 if(app.split(cloud).length!==2||app.split(ledger).length!==2||app.split(registry).length!==2)throw Error('Unexpected PN app transport');
 const ready='await synchronizeReport();render();if(navigator.onLine&&outbox.length)';
 if(app.split(ready).length!==2)throw Error('Unexpected PN UI initialization');
 const prefix=`import {createOwnerPreviewBridge} from "./_owner-preview/owner-pkce-preview-bridge.mjs";
let rerenderPreviewOwner=()=>{};
const previewOwner=createOwnerPreviewBridge({hostname:location.hostname,root:document.getElementById("pn-owner-preview-link"),storage:sessionStorage,onOwnerState:()=>rerenderPreviewOwner()});
`;
 const bindPreview=`
rerenderPreviewOwner=render;
previewOwner.setSampleActions([
 ["ทดสอบบันทึกรายสัปดาห์",()=>cloud.saveEntryCloud("preview-report","preview-contract",{},[],1,"preview")],
 ["ทดสอบบันทึกทะเบียนสายทาง",()=>pnDeviceSaveRegistry("route",{routeCode:"0042",officialName:"ข้อมูลสมมุติ"})],
 ["ทดสอบบันทึกตอนควบคุม",()=>pnDeviceSaveRegistry("section",{sectionCode:"0201",sectionName:"ข้อมูลสมมุติ"})],
 ["ทดสอบปิดใช้งานสายทาง",()=>pnDeviceSaveRegistry("active",{entity_kind:"route",target_id:"preview-route",next_active:false})],
 ["ทดสอบตรวจบัญชีผิวทาง",()=>pnOwnerCsvRequest("review",{id:"preview-pavement"})],
]);
`;
 return prefix+app.replace(cloud,cloud+"\n const rehearsal=previewOwner.route(name,body);if(rehearsal)return rehearsal;")
  .replace(ledger,ledger+"\n return previewOwner.ledger(action,payload);")
  .replace(registry,registry+"\n return previewOwner.registry(kind,value);")
  .replace(ready,'await synchronizeReport();'+bindPreview+'render();if(navigator.onLine&&outbox.length)');
}

export async function preparePreview({buildPath,outputPath,sdkPath}){
 const base=await realpath(buildPath);
 if(!outputPath||!sdkPath)throw Error('Expected separate output directory and installed pinned SDK path');
 const target=join(await realpath(dirname(resolve(outputPath))),resolve(outputPath).split(sep).at(-1));
 if(target===base||target.startsWith(base+sep)||base.startsWith(target+sep))throw Error('Output must be outside the input build');
 const sdk=await readFile(sdkPath);
 if(createHash('sha256').update(sdk).digest('hex')!==sdkSha256)throw Error('Unreviewed Supabase SDK browser asset');
 const patchedHtml=injectPreviewMarkup(await readFile(join(base,'index.html'),'utf8'));
 const patchedApp=injectPreviewApplication(injectPreviewOwnerControls(await readFile(join(base,'app.js'),'utf8')));
 await mkdir(target);
 await cp(base,target,{recursive:true,verbatimSymlinks:true});
 const privatePreview=join(target,'_owner-preview');
 await mkdir(privatePreview);
 await Promise.all(files.map(name=>cp(join(here,name),join(privatePreview,name))));
 await Promise.all([
  writeFile(join(target,'index.html'),patchedHtml),
  writeFile(join(target,'app.js'),patchedApp),
  writeFile(join(privatePreview,'supabase-pinned.js'),sdk),
 ]);
 return target;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [buildPath,outputPath,sdkPath]=process.argv.slice(2);
 if(!buildPath||!outputPath||!sdkPath)throw Error('Usage: node prepare-preview.mjs <built site> <new folder> <pinned SDK file>');
 await preparePreview({buildPath,outputPath,sdkPath});
}
