// Runtime upgrade caches are independent of native install/activate caches.
const MAX_BUILDS=3, MAX_MEMBERS=48, MAX_BYTES=8_000_000, MAX_RELEASE_BYTES=20_000_000, MAX_PINS=256, RETAIN_MS=15*60*1000;
const hash16=/^[a-f0-9]{16}$/, hash64=/^[a-f0-9]{64}$/, memberName=/^(?:[a-z0-9-]+\.js|styles\.css|row-leaflet\.css)$/;
const extras=['THSarabun.ttf','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png'];

let releaseProbe=0;
export function freshReleaseIndex(indexUrl){
 const url=new URL(indexUrl);
 // A fresh CDN cache key for the manifest only; app assets still use their verified release pins.
 url.searchParams.set('__pn_release_probe',Date.now()+'-'+(++releaseProbe));
 return url;
}

export function matchesReleaseStylesheet(html,digest){
 const stylesheet=[...html.matchAll(/<link\b[^>]*\bhref="styles\.css\?v=([a-f0-9]{16})"/g)];
 return stylesheet.length===1&&hash64.test(digest)&&digest.startsWith(stylesheet[0][1]);
}


export function createReleaseRouter(worker,storage,request,scope,{cacheName,marker,indexUrl,hash,appURL,buildId,styleDigest,nativeMembers=[]}){
 const stagePrefix='pn-weekly-refresh-build-'+scope.pathname+':', metaName='pn-weekly-refresh-state-'+scope.pathname;
 const url=p=>new URL(p,scope), pinKey=id=>url('__pn_refresh__/client/'+encodeURIComponent(id));
 const latestKey=url('__pn_refresh__/latest'), completeKey=url('__pn_refresh__/complete');
 const staying=new Set();
 let queue=Promise.resolve(),lastSweep=0;
 const serial=task=>{const next=queue.then(task);queue=next.catch(()=>{});return next;};
 const json=async(cache,key)=>(await cache.match(key))?.json();
 const store=(cache,key,value)=>cache.put(key,new Response(JSON.stringify(value)));
 const local=id=>typeof id==='string'&&id.length>0&&id.length<=128;
 const browserFailure=()=>new Response('ไฟล์ของรุ่นนี้ไม่พร้อม กรุณารีเฟรชเมื่อออนไลน์',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
 const getCache=async(name,whole=false)=>{
  if(typeof name!=='string'||(name!==cacheName&&(!name.startsWith(stagePrefix)||!/^[a-f0-9]{16}-[a-f0-9]{16}(?:-r[1-3])?$/.test(name.slice(stagePrefix.length)))))return null;
  if(!(await storage.keys()).includes(name))return null;
  const cache=await storage.open(name);
  const complete=await cache.match(name===cacheName?marker:completeKey);
  if(!complete)return null;
  if(whole){
   const ready=name===cacheName?{entry:await complete.text(),members:nativeMembers}:await complete.json();
   if(!ready?.entry||!Array.isArray(ready.members))return null;
   const entries=new Set((await cache.keys()).map(key=>key.url));
   if(![ready.entry,indexUrl.href,...ready.members.map(key=>url(key).href)].every(href=>entries.has(href)))return null;
  }
  return cache;
 };
 const fallback=async(meta,reason)=>{
  const latest=await json(meta,latestKey);
  if(latest?.name&&await getCache(latest.name,true))return {...latest,reason};
  if(await getCache(cacheName,true))return {name:cacheName,reason};
  // A different complete staged release can still be usable if the newest and native caches were damaged.
  for(const name of (await storage.keys()).reverse().filter(name=>name.startsWith(stagePrefix)))
   if(await getCache(name,true))return {name,reason};
  return null;
 };
 const gc=async(meta)=>{
  const keys=await meta.keys(), now=Date.now();
  const live=new Set((await worker.clients.matchAll({type:'all',includeUncontrolled:true})).map(client=>client.id));
  const keep=new Set(staying);let pins=0;
  const last=await json(meta,latestKey);if(last?.name)keep.add(last.name);
  for(const key of keys){
   const path=new URL(key.url).pathname,start=url('__pn_refresh__/client/').pathname;
   if(!path.startsWith(start))continue;
   const id=decodeURIComponent(path.slice(start.length)),pin=await json(meta,key);
   if(pin&&(live.has(id)||pin.until>now)){keep.add(pin.name);pins++;continue;}
   if(!live.has(id))await meta.delete(key);
  }
  const names=(await storage.keys()).filter(name=>name.startsWith(stagePrefix));
  await Promise.all(names.filter(name=>!keep.has(name)).map(name=>storage.delete(name)));
  lastSweep=now;
  return {builds:names.filter(name=>keep.has(name)).length,pins};
 };
 const fetchBytes=async(path,signal,cache='reload')=>{
  if(path.origin!==scope.origin||!path.pathname.startsWith(scope.pathname))throw Error('Invalid release scope');
  const response=await request(path,{cache,redirect:'error',signal});
  if(!response.ok||Number(response.headers.get('content-length'))>MAX_BYTES)throw Error('Missing release file');
  const bytes=await response.clone().arrayBuffer();
  if(bytes.byteLength>MAX_BYTES)throw Error('Release file is too large');
  return {response,bytes};
 };
 const stage=async(meta,doc,entry,token,signal)=>{
  const baseName=stagePrefix+token+'-'+(await hash(doc.bytes)).slice(0,16), choices=[baseName, ...[1,2,3].map(i=>baseName+'-r'+i)];
  for(const name of choices)if(await getCache(name,true))return {name};
  if((await gc(meta)).builds>=MAX_BUILDS)throw Error('All release slots are in use');
  const names=await storage.keys(),name=choices.find(key=>!names.includes(key));
  if(!name)throw Error('All repair slots are in use');
  staying.add(name);
  let cache;
  try{
   const app=await fetchBytes(entry,signal);let total=doc.bytes.byteLength+app.bytes.byteLength;const count=bytes=>{total+=bytes.byteLength;if(total>MAX_RELEASE_BYTES)throw Error('Release total is too large');};
   if(!(await hash(app.bytes)).startsWith(token))throw Error('Mixed release entry');
   const text=new TextDecoder().decode(app.bytes);
   const digests=JSON.parse(text.match(/const PN_OFFLINE_DIGESTS=(\{[^\r\n]*\});/)?.[1]||'null');
   const members=Object.entries(digests||{});
   if(!members.length||members.length>MAX_MEMBERS||!digests?.['styles.css']||extras.some(file=>!digests[file])||members.some(([key,value])=>(!memberName.test(key)&&!extras.includes(key))||key==='app.js'||!hash64.test(value)))throw Error('Invalid release manifest');
   if(!matchesReleaseStylesheet(doc.text,digests['styles.css']))throw Error('Mixed stylesheet release');
   cache=await storage.open(name);
   await cache.put(entry,app.response);
   // Batches limit memory even if all deferred members are large.
   for(let i=0;i<members.length;i+=4)await Promise.all(members.slice(i,i+4).map(async([file,digest])=>{
    const path=url(file), asset=await fetchBytes(path,signal);
    count(asset.bytes);
    if(await hash(asset.bytes)!==digest)throw Error('Mixed release dependency');
    await cache.put(path,asset.response);
   }));
   await cache.put(indexUrl,doc.response);
   await store(cache,completeKey,{entry:entry.href,members:members.map(([key])=>key),style:digests['styles.css'].slice(0,16)});
   return {name};
  }catch(error){if(cache)await storage.delete(name);throw error;}
  finally{staying.delete(name);}
 };
 async function navigate(event){
  if(!local(event.resultingClientId))return null;
  return serial(async()=>{
   const meta=await storage.open(metaName);
   if(Date.now()-lastSweep>60000)await gc(meta);
   let chosen;
   const control=new AbortController(), timer=setTimeout(()=>control.abort(),11000);
   try{
    if(worker.navigator?.onLine===false)throw Error('Offline');
    // Fetch the canonical index for deep links as well; the document keeps the requested browser path.
    const doc=await fetchBytes(freshReleaseIndex(indexUrl),control.signal,'no-store');
    doc.text=new TextDecoder().decode(doc.bytes);
    const entry=appURL(doc.text,scope),token=entry.searchParams.get('v');
    const active=await getCache(cacheName,true);
    const activeURL=await (await active?.match(marker))?.text();
    const activeIndex=await active?.match(indexUrl);
    if(entry.href===activeURL&&activeIndex&&await hash(await activeIndex.arrayBuffer())===await hash(doc.bytes))chosen={name:cacheName};
    else if(hash16.test(token))chosen=await stage(meta,doc,entry,token,control.signal);
    else throw Error('Release fingerprint missing');
    await store(meta,latestKey,chosen);
   }catch{control.abort();chosen=await fallback(meta,'previous');}
   finally{clearTimeout(timer);}
   if(!chosen)return browserFailure();
   let cache=await getCache(chosen.name);
   let index=await cache?.match(indexUrl);
   if(!index)return browserFailure();
   try{if((await meta.keys()).length>=MAX_PINS+1&&(await gc(meta)).pins>=MAX_PINS)throw Error('Too many open release clients');await store(meta,pinKey(event.resultingClientId),{...chosen,until:Date.now()+RETAIN_MS});}
   catch{
    // Never return a new HTML when its client association was not committed.
    cache=await getCache(cacheName,true);index=await cache?.match(indexUrl);if(!index)return browserFailure();
   }
   return index;
  });
 }
 async function bindVerifiedRoot(event,requested,relative,meta,pin){
  // Blob module workers and srcdoc print frames have distinct browser client IDs.
  const print=relative==='styles.css'&&requested.searchParams.has('pn_release');
  if(relative!=='app.js'&&!print)return browserFailure();
  const token=requested.searchParams.get(print?'pn_release':'v');
  if(!hash16.test(token)&&(print||token!=='27.3.5'))return browserFailure();
  const entry=print?url('app.js?v='+token):requested;
  return serial(async()=>{
   const active=await getCache(cacheName,!pin),activeURL=await (await active?.match(marker))?.text();
   let name=activeURL===entry.href&&(!pin||pin.name===cacheName)?cacheName:null,cache=name?active:null,style=name?styleDigest?.slice(0,16):null;
   if(!name&&hash16.test(token))for(const candidate of (await storage.keys()).reverse().filter(key=>key.startsWith(stagePrefix+token+'-')&&(!pin||pin.name===key))){
    const verify=await getCache(candidate,!pin),ready=verify&&await json(verify,completeKey);
    if(ready?.entry===entry.href){name=candidate;cache=verify;style=ready.style;break;}
   }
   if(!name||!cache||print&&requested.searchParams.get('v')!==style)return browserFailure();
   const response=await cache.match(print?url('styles.css'):requested);if(!response)return browserFailure();
   if(!pin)try{
    if((await meta.keys()).length>=MAX_PINS+1&&(await gc(meta)).pins>=MAX_PINS)return browserFailure();
    await store(meta,pinKey(event.clientId),{name,until:Date.now()+RETAIN_MS});
   }catch{return browserFailure();}
   return response;
  });
 }
 async function pinnedAsset(event,requested,relative){
  if(!local(event.clientId))return event.request?.destination==='worker'||relative==='styles.css'&&requested.searchParams.has('pn_release')?browserFailure():null;
  const isMember=memberName.test(relative)||extras.includes(relative);
  if(!isMember)return null;
  let meta,pin;try{meta=await storage.open(metaName);pin=await json(meta,pinKey(event.clientId));}catch{return browserFailure();}
  if(relative==='styles.css'&&requested.searchParams.has('pn_release'))return bindVerifiedRoot(event,requested,relative,meta,pin);
  if(!pin&&event.request?.destination==='worker')return bindVerifiedRoot(event,requested,relative,meta,pin);
  if(!pin)return null;
  if(pin.name===cacheName)return relative==='app.js'&&event.request?.destination==='worker'?bindVerifiedRoot(event,requested,relative,meta,pin):null;
  const cache=await getCache(pin.name);
  if(!cache)return browserFailure();
  const ready=await json(cache,completeKey);
  if(relative==='app.js')return (requested.href===ready?.entry&&await cache.match(requested))||browserFailure();
  if(!ready?.members.includes(relative))return browserFailure();
  return (await cache.match(url(relative)))||browserFailure();
 }
 worker.addEventListener('message',event=>{
  const source=event.source;
  if(event.data!=='pn-refresh-v1'||!source||!local(source.id)||!event.ports[0])return;
  let origin;try{origin=new URL(source.url);}catch{return;}
  if(origin.origin!==scope.origin||!origin.pathname.startsWith(scope.pathname))return;
  event.waitUntil((async()=>{
   const meta=await storage.open(metaName);
   const pin=await json(meta,pinKey(source.id));
   event.ports[0].postMessage({ready:true,buildId,previous:pin?.reason==='previous'});
  })().catch(()=>{}));
 });
 return {navigate,pinnedAsset,browserFailure};
}


export function releasePrintStylesheet(base,entryURL,digest){
 const style=new URL("styles.css?v=27.3.5",base),token=new URL(entryURL).searchParams.get("v");
 if(hash16.test(token)&&hash64.test(digest)){style.searchParams.set("v",digest.slice(0,16));style.searchParams.set("pn_release",token);}
 return style.href;
}

export function bindCoherentRefreshNotice(reg,worker,element,pageBuild){
 let sequence=0, capable=false, previous=false, waitingBuild='';
 const ask=target=>new Promise(resolve=>{
  if(!target||typeof MessageChannel==='undefined'){resolve(null);return;}
  const channel=new MessageChannel(),finish=value=>{clearTimeout(timer);channel.port1.close();resolve(value);};
  const timer=setTimeout(()=>finish(null),500);
  channel.port1.onmessage=e=>finish(e.data?.ready===true?e.data:null);
  try{target.postMessage('pn-refresh-v1',[channel.port2]);}catch{finish(null);}
 });
 async function show(){
  const run=++sequence;
  const control=worker.controller,waiting=reg.waiting;
  const [active,next]=await Promise.all([ask(control),ask(waiting)]);
  if(run!==sequence)return;
  capable=!!active;previous=!!active?.previous;waitingBuild=next?.buildId||'';
  const text=previous?'ยังโหลดรุ่นล่าสุดไม่ครบ กำลังใช้รุ่นที่ตรวจสอบแล้ว ลองรีเฟรชเมื่อออนไลน์'
   :waiting&&control&&capable&&waitingBuild!==pageBuild?'เว็บรุ่นใหม่พร้อมแล้ว รีเฟรชแท็บนี้เพื่อเปิดรุ่นล่าสุด':'';
  if(element){element.hidden=!text;element.textContent=text;}
 }
 worker.addEventListener('controllerchange',show);
 return show;
}
