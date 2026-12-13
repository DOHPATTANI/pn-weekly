export const WEEKLY_REVALIDATION='weekly-revalidate-v1';
const WEEKLY_REVALIDATE_MARKER='pn-weekly/'+WEEKLY_REVALIDATION;
const WEEKLY_TAG=/^[a-f0-9]{64}$/;
const weeklyConfigIdentity=c=>JSON.stringify([c?.url,c?.key]);
const weeklyScopeIdentity=d=>JSON.stringify([d?.loadedScope?.funding,d?.loadedScope?.year,d?.loadedScope?.reportId]);
const weeklyValidRevision=v=>Number.isSafeInteger(v)&&v>=0;
const weeklyValidScreen=d=>weeklyValidRevision(d?.revision)&&Array.isArray(d.contractors)&&Array.isArray(d.projects)&&Array.isArray(d.reports)&&d.settings&&
 typeof d.loadedScope?.funding==='string'&&Number.isInteger(d.loadedScope?.year)&&typeof d.loadedScope?.reportId==='string'&&
 d.reports.some(r=>r.id===d.loadedScope.reportId&&r.locked===false);
const weeklyValidRecord=(record,funding)=>WEEKLY_TAG.test(record?.tag||'')&&weeklyValidScreen(record.data)&&(!funding||funding===record.data.loadedScope.funding);
/**
 * Read the current weekly screen, reusing a snapshot only when the server confirms its scope, revision, and tag.
 * @param {object} options
 * @param {{year?: number|null, reportId?: string|null, funding?: string|null}} options.scope Requested scope; explicit year/report uses the ordinary loader.
 * @param {() => ({url: string, key: string}|null|undefined)} options.config Current connection, checked again before using an asynchronous result.
 * @param {() => Promise<unknown>} options.ordinary Normal loader for unsupported scopes or invalid receipts.
 * @param {(scope: object, marker: string) => Promise<unknown>} options.request Version-aware screen request, with a conditional marker if a usable snapshot exists.
 * @param {{read: (key: string) => Promise<unknown>, write: (key: string, record: {tag: string, data: unknown}) => Promise<unknown>}} options.cache Verified snapshot store, keyed by connection and funding.
 * @param {() => Promise<boolean>} options.clean Whether no pending workspace changes can invalidate the snapshot.
 * @returns {Promise<unknown>} A normal screen response or a full verified snapshot; full receipts refresh the cache when writable.
 * @throws {Error} If pending changes or a changed connection invalidate revalidation.
 */
export async function readWeeklyRevalidated({scope,config,ordinary,request,cache,clean}){
 const initial=weeklyConfigIdentity(config());
 if(scope.year!=null||scope.reportId!=null||!config()||!globalThis.crypto?.subtle)return ordinary();
 if(!await clean())throw Error('Weekly revalidation requires no pending changes');
 const guard=async()=>{if(weeklyConfigIdentity(config())!==initial||!await clean())throw Error('Weekly revalidation context changed');};
 let key,stored;
 try{
  const keyBytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([initial,scope.funding??null])));
  key=Array.from(new Uint8Array(keyBytes),b=>b.toString(16).padStart(2,'0')).join('');
  stored=await cache.read(key);
 }catch{return ordinary();}
 await guard();
 const cached=weeklyValidRecord(stored,scope.funding)?stored:null;
 const marker=cached?WEEKLY_REVALIDATE_MARKER+';'+cached.data.revision+';'+cached.tag:WEEKLY_REVALIDATE_MARKER;
 let response;
 try{response=await request(scope,marker);}catch{await guard();return ordinary();}
 await guard();
 if(response?.version!==WEEKLY_REVALIDATION)return response;
 if(response.status==='notModified'&&cached&&response.revision===cached.data.revision&&response.tag===cached.tag&&
  Array.isArray(response.scope)&&JSON.stringify(response.scope)===weeklyScopeIdentity(cached.data))return structuredClone(cached.data);
 if(response.status==='full'&&weeklyValidRecord(response,scope.funding)){
  try{await cache.write(key,{tag:response.tag,data:structuredClone(response.data)});}catch{}
  await guard();return response.data;
 }
 return ordinary();
}

/**
 * Open the revalidation snapshot store lazily; writes replace only the given key.
 * @returns {{read: (key: string) => Promise<unknown>, write: (key: string, record: {tag: string, data: unknown}) => Promise<unknown>}} Read and write after the IndexedDB transaction completes; unavailable storage rejects.
 */
export function weeklyRawScreenCache(){
 let db;
 const open=()=>db??=new Promise((resolve,reject)=>{
  try{
   const req=indexedDB.open('pn-weekly-raw-screen-v1',1);
   req.onupgradeneeded=()=>req.result.createObjectStore('verified');
   req.onsuccess=()=>resolve(req.result);
   req.onerror=()=>reject(req.error);
   req.onblocked=()=>reject(Error('Cache blocked'));
  }catch(error){reject(error);}
 });
 async function run(write,k,value){
  const store=await open();
  return new Promise((resolve,reject)=>{
   const tx=store.transaction('verified',write?'readwrite':'readonly'), object=tx.objectStore('verified');
   const req=write?object.put(value,k):object.get(k);
   tx.oncomplete=()=>resolve(req.result);
   tx.onabort=()=>reject(tx.error);
   tx.onerror=()=>reject(tx.error);
  });
 }
 return {read:k=>run(false,k),write:(k,v)=>run(true,k,v)};
}
