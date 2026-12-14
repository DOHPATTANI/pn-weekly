/** Create a cache independent of canonical workspace state and outbox.
 * @param {object} options Cache inputs.
 * @param {IDBFactory} options.indexedDB Web storage implementation.
 * @param {string} options.namespace Exact workspace namespace.
 * @returns {object} Latest-projection get, put, and clear operations.
 */
export function createWeeklyScopedStore({indexedDB, namespace}){
 if(!namespace)throw Error('A workspace-scoped cache namespace is required');
 let promise;
 const db=()=>promise??=new Promise((resolve,reject)=>{
  const q=indexedDB.open('pn-weekly-view-'+namespace,1);
  q.onupgradeneeded=()=>q.result.createObjectStore('view');
  q.onsuccess=()=>{q.result.onversionchange=()=>{q.result.close();promise=undefined;};resolve(q.result);};
  q.onerror=()=>{promise=undefined;reject(q.error);};
  q.onblocked=()=>{promise=undefined;reject(Error('Scoped cache unavailable'));};
 });
 async function transact(mode,fn){
  const database=await db();
  return new Promise((resolve,reject)=>{
   const tx=database.transaction('view',mode),request=fn(tx.objectStore('view'));
   tx.oncomplete=()=>resolve(request?.result);
   tx.onabort=()=>reject(tx.error||Error('Scoped cache transaction aborted'));
   tx.onerror=()=>reject(tx.error||Error('Scoped cache transaction failed'));
  });
 }
 return {
  async get(key){const item=await transact('readonly',s=>s.get('current'));return item?.key===key?item.value:undefined;},
  put:(key,value)=>transact('readwrite',s=>s.put({key,value},'current')),
  clear:()=>transact('readwrite',s=>s.clear())
 };
}
