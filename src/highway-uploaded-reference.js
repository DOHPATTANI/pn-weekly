// A display-only snapshot, not the editable line or its registry baseline.
const roads=['0042/0201','0042/0202','0042/0203','0042/0204','0043/0301','0043/0302','0043/0303','0043/0304','0409/0100','0410/0100'];
export const uploadedReferencePaths=roads.map(key=>'highway-reference-v1/'+key.replace('/','-')+'-main.json');
const pathSet=new Set(uploadedReferencePaths);
const codes=(routeCode,sectionCode,kind)=>{
 if(kind!=='main'||!/^\d{4}$/.test(routeCode)||!/^\d{4}$/.test(sectionCode))return null;
 const path='highway-reference-v1/'+routeCode+'-'+sectionCode+'-main.json';
 return pathSet.has(path)?{routeCode,sectionCode,kind,path}:null;
};
const line=points=>Array.isArray(points)&&points.length>=2&&points.length<=10000&&points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=97&&p[0]<=106&&p[1]>=5&&p[1]<=21);
const pair=data=>line(data?.outbound)&&line(data?.inbound)?{outbound:data.outbound,inbound:data.inbound}:null;
export function parseUploadedReferenceAsset(text,path){
 if(typeof text!=='string'||text.length>131072||!pathSet.has(path))return null;
 try{
  const item=JSON.parse(text);
  if(!item||Object.keys(item).sort().join(',')!=='inbound,kind,outbound,routeCode,sectionCode,version'||item.version!==1
     ||codes(item.routeCode,item.sectionCode,item.kind)?.path!==path)return null;
  return pair(item);
 }catch{return null;}
}
export async function readUploadedReference(scope,{fetcher=fetch,base=import.meta.url}={}){
 const entry=codes(scope?.routeCode,scope?.sectionCode,scope?.kind);
 if(!entry)return null;
 const read=async file=>{
  const response=await fetcher(new URL('./'+file,base),{cache:'no-store',credentials:'same-origin',redirect:'error'});
  if(!response.ok||!/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type')||''))return '';
  return response.text();
 };
 try{const checked=parseUploadedReferenceAsset(await read(entry.path),entry.path);if(checked)return checked;}catch{}
 const host=new URL(base).hostname;
 if(!['localhost','127.0.0.1','[::1]'].includes(host))return null;
 try{
  const raw=await read('verified-upload-direction-reference.json');
  return raw.length<=196608?pair(JSON.parse(raw)?.sections?.[entry.routeCode+'/'+entry.sectionCode+'/main']):null;
 }catch{return null;}
}
