// Replaced deterministically by sourceBundles. No data, route, or registration changes.
const PN_OFFLINE_ID="__PN_OFFLINE_ID__";
const PN_OFFLINE_DIGESTS=/*PN_OFFLINE_DIGESTS*/null;
const pnOfflineHash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
export function offlineAppURL(html,scope){
 const scripts=[...String(html).matchAll(/<script\b[^>]*\bsrc="(app\.js\?v=(?:[a-f0-9]{16}|27\.3\.5))"/g)];
 if(scripts.length!==1)throw Error('Offline index must identify one app build');
 return new URL(scripts[0][1],scope);
}
async function startOfflineAppPrecache(worker,storage,request){
 const scope=new URL('./',worker.location.href),indexUrl=new URL('index.html',scope);
 const cacheName='pn-weekly-shell-build-'+PN_OFFLINE_ID;
 const marker=new URL('__pn_weekly_shell_complete__',scope);
 const fetchChecked=async(url,expected)=>{
  const read=async cache=>{const r=await request(url,{cache});if(!r.ok)throw Error('Missing offline asset');return r;};
  const check=async r=>await pnOfflineHash(await r.clone().arrayBuffer())===expected;
  const first=await read('default');
  if(await check(first))return first;
  const next=await read('reload');
  if(!await check(next))throw Error('Mixed offline dependency');
  return next;
 };
 async function install(){
  const cache=await storage.open(cacheName);
  try{
   const index=await request(indexUrl,{cache:'reload'});
   if(!index.ok)throw Error('Missing offline index');
   const appURL=offlineAppURL(await index.clone().text(),scope);
   const releaseHash=appURL.searchParams.get('v');
   let app=await request(appURL);
   const checkApp=async r=>{
    if(!r.ok)return false;
    const bytes=await r.clone().arrayBuffer();
    const markerPresent=new TextDecoder().decode(bytes).includes('const PN_OFFLINE_ID="'+PN_OFFLINE_ID+'";');
    return markerPresent&&(releaseHash==='27.3.5'||(await pnOfflineHash(bytes)).startsWith(releaseHash));
   };
   if(!await checkApp(app)){app=await request(appURL,{cache:'reload'});if(!await checkApp(app))throw Error('Mixed offline app and index');}
   await Promise.all(Object.entries(PN_OFFLINE_DIGESTS).map(async([name,hash])=>{
    const url=new URL(name,scope);
    await cache.put(url,await fetchChecked(url,hash));
   }));
   await cache.addAll(['THSarabun.ttf','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png'].map(f=>new URL(f,scope)));
   await cache.put(appURL,app);
   await cache.put(scope,index.clone());await cache.put(indexUrl,index);
   await cache.put(marker,new Response(appURL.href));
  }catch(e){await storage.delete(cacheName);throw e;}
 }
 async function activate(){
  const cache=await storage.open(cacheName);
  if(!await cache.match(marker))throw Error('Offline shell not complete');
  await Promise.all((await storage.keys()).filter(name=>name.startsWith('pn-weekly-shell-')&&name!==cacheName).map(name=>storage.delete(name)));
  await worker.clients.claim();
 }
 async function fetchScoped(event,url){
  const cache=await storage.open(cacheName);
  const isApp=url.pathname===new URL('app.js',scope).pathname;
  const exact=await cache.match(event.request);
  if(isApp){
   if(exact)return exact;
   // No cross-version ignoreSearch fallback for the application bundle.
   return request(event.request);
  }
  const relative=url.pathname.slice(scope.pathname.length);
  if(Object.hasOwn(PN_OFFLINE_DIGESTS,relative)){
   return exact||await cache.match(new URL(relative,scope))||request(event.request);
  }
  const fallback=()=>cache.match(indexUrl);
  try{
   const response=await request(event.request);
   if(event.request.mode==='navigate'&&response.ok){
    const active=await cache.match(marker);
    let next;try{next=offlineAppURL(await response.clone().text(),scope).href;}catch{return response;}
    if(active&&next!==await active.text())return (await fallback())||response;
   }
   if(response.ok&&['document','script','style','font','image','manifest'].includes(event.request.destination)){
    event.waitUntil(cache.put(event.request,response.clone()).catch(()=>{}));
   }
   return response;
  }catch(e){
   if(event.request.mode==='navigate')return (await fallback())||(await cache.match(scope))||Promise.reject(e);
   return exact||await cache.match(event.request,{ignoreSearch:true})||Promise.reject(e);
  }
 }
 worker.addEventListener('install',event=>event.waitUntil(install())); // Native waiting keeps active older tabs intact.
 worker.addEventListener('activate',event=>event.waitUntil(activate()));
 worker.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method==='GET'&&url.origin===scope.origin&&url.pathname.startsWith(scope.pathname))
   event.respondWith(fetchScoped(event,url));
 });
}
