// Production must bind an independently authorized PN-only owner transport and a
// transactional store. This module does not create grants or establish identity.
const tableKinds=new Set(['pavement','row']);
const deny=(status,code)=>new Response(JSON.stringify({code}),{
 status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}
});
function json(value){
 return new Response(JSON.stringify(value),{
  headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}
 });
}
async function readBody(request,maxBytes){
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))throw Error('bad_content_type');
 const hinted=request.headers.get('content-length');
 if(hinted!==null&&(!/^\d+$/.test(hinted)||Number(hinted)>maxBytes))throw Error('body_limit');
 const reader=request.body?.getReader();
 if(!reader)throw Error('empty_body');
 try{
  const decoder=new TextDecoder('utf-8',{fatal:true});let bytes=0,text='';
  while(true){const part=await reader.read();if(part.done)break;
   bytes+=part.value.byteLength;if(bytes>maxBytes){await reader.cancel();throw Error('body_limit');}
   text+=decoder.decode(part.value,{stream:true});
  }
  const value=JSON.parse(text+decoder.decode());
  if(!value||Array.isArray(value)||typeof value!=='object')throw Error('bad_payload');
  return value;
 }finally{reader.releaseLock();}
}
export function createOwnerCsvIntake({ origin, projectRef, authorizeOwner, buildReview, planStore, maxBytes=1024*1024 }){
 if(new URL(origin).origin!==origin||!projectRef||typeof authorizeOwner!=='function'||typeof buildReview!=='function'
   ||typeof planStore?.issue!=='function'||typeof planStore?.consumeAndApply!=='function')throw Error('missing_trusted_binding');
 return async request=>{
  const path=new URL(request.url).pathname;
  if(request.method!=='POST'||!['/roadnet/csv/review','/roadnet/csv/confirm'].includes(path))return deny(404,'not_found');
  if(request.headers.get('origin')!==origin)return deny(403,'not_authorized');
  let actor;
  try{actor=await authorizeOwner(request)}catch{return deny(403,'not_authorized');}
  if(actor?.projectRef!==projectRef||actor?.permission!=='roadnet:import'||typeof actor.id!=='string'||!actor.id)return deny(403,'not_authorized');
  let body;
  try{body=await readBody(request,path.endsWith('/confirm')?1024:maxBytes)}catch(e){return deny(e.message==='body_limit'?413:400,'invalid_request');}
  try{
   if(path.endsWith('/review')){
    if(body.kind==='manual'){
     const keys=['load','form-load'].includes(body.action)?['kind','action','dataset','sectionId','segmentId']:['kind','action','dataset','sectionId','segmentId','patch'];
     if(Object.keys(body).length!==keys.length||!keys.every(k=>Object.hasOwn(body,k))||
      !['load','review','form-load','form-review','form-remove'].includes(body.action)||!['pavement','row'].includes(body.dataset)||
      (body.action.startsWith('form-')&&body.dataset!=='pavement'))return deny(400,'invalid_request');
    }else if(!tableKinds.has(body.kind)||typeof body.csv!=='string'||!body.csv.trim())return deny(400,'invalid_request');
    // Computed on the trusted server from the uploaded bytes and canonical snapshot.
    const review=await buildReview(actor,body);
    if(!review||!Array.isArray(review.publicRows)||typeof review.actionable!=='boolean')throw Error('invalid_review_contract');
    if(review.actionable&&!tableKinds.has(review.confirmedPlan?.kind))return deny(409,'review_not_available');
    const token=review.actionable?await planStore.issue({actorId:actor.id,projectRef,confirmedPlan:review.confirmedPlan}):null;
    return json({rows:review.publicRows,reviewToken:token,...(review.omittedColumns?.length?{omittedColumns:review.omittedColumns}:{}),...(review.blankWidthCount?{blankWidthCount:review.blankWidthCount}:{}),...(review.manualRecord?{manualRecord:review.manualRecord}:{})});
   }
   if(Object.keys(body).length!==1||typeof body.reviewToken!=='string'||!/^[A-Za-z0-9_-]{43,128}$/.test(body.reviewToken))
    return deny(400,'invalid_request');
   // Store must atomically bind one-use token + actor/project to the saved plan
   // and its transactional compare-and-apply. Never accept replacement rows here.
   const result=await planStore.consumeAndApply({actorId:actor.id,projectRef,token:body.reviewToken});
   if(result?.status==='stale')return json({status:'stale'});
   if(result?.status!=='saved'||!Number.isSafeInteger(result.committed)||result.committed<0)return deny(409,'review_not_available');
   return json({status:'saved',committed:result.committed});
  }catch{return deny(503,'intake_unavailable');}
 };
}
