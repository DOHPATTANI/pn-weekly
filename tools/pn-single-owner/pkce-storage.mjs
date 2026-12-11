const SESSION_KEY='pn-weekly-site-owner';
const VERIFIER_KEY=SESSION_KEY+'-code-verifier';
const MAX_AGE=15*60*1000;

/** Only the pinned SDK’s short-lived callback verifier cross tabs. All sessions/tokens and other keys stay in the original tab store. */
export function createPnPkceStorage(tab,shared,{now=Date.now}={}){
 if(!shared)return tab;
 const cross=key=>shared&&key===VERIFIER_KEY;
 return {
  getItem(key){
   if(!cross(key))return tab.getItem(key);
   try{
    const encoded=shared.getItem(key);
    if(encoded===null)return tab.getItem(key); // Pending links from the prior same-tab implementation.
    let record;try{record=JSON.parse(encoded);}catch{}
    const at=now();
    if(typeof record?.value==='string'&&record.value.length<=1024&&
       Number.isSafeInteger(record.expires)&&record.expires>at&&record.expires<=at+MAX_AGE)return record.value;
    shared.removeItem(key);
    return null;
   }catch{return tab.getItem(key);}
  },
  setItem(key,value){
   if(!cross(key)||typeof value!=='string'||value.length>1024)return tab.setItem(key,value);
   try{shared.setItem(key,JSON.stringify({value,expires:now()+MAX_AGE}));}
   catch{return tab.setItem(key,value);} // Storage blocked? Existing same-tab flow still works.
   tab.removeItem(key);
  },
  removeItem(key){
   if(cross(key))try{shared.removeItem(key);}catch{}
   tab.removeItem(key);
  },
 };
}
