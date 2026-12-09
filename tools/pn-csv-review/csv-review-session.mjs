// Browser-side review state only. The writer still has to recheck authorization
// and apply the exact reviewed changes transactionally in the database.
export function mapCsvDiffForReview(target, result) {
 const phase1=target==='registry';
 const stateMap={added:'new',new:'new',changed:'changed',unchanged:'unchanged',protected:'conflict',conflict:'conflict'};
 const rows=Array.isArray(result?.rows) ? result.rows.map(record=>{
  const id=record.identity??{};
  const label=record.label??(phase1
   ? ['ทล.',id.routeCode??id.route_code??id.route,'ตอน',id.sectionCode??id.section_code??id.section].filter(x=>x!=null).join(' ')
   : `แถว ${record.row_no??'–'}`);
  const status=stateMap[record.status];
  if(!status)throw Error('สถานะผลตรวจไม่ถูกต้อง');
  return {status,label,reason:record.reason??record.error,summary:record.summary,changes:(record.changes??[]).map(d=>({
   field:d.field,label:d.label,before:Object.hasOwn(d,'oldValue')?d.oldValue:d.old,after:Object.hasOwn(d,'newValue')?d.newValue:d.new,
  }))};
 }) : [];
 const seen=new Set(rows.filter(r=>r.status==='conflict').map(r=>String(r.reason)));
 for(const error of result?.errors??[]) {
  const reason=typeof error==='string'?error:error.message??error.reason??String(error.code??'ข้อมูลขัดกัน');
  if(!seen.has(reason)){rows.push({status:'conflict',label:'ไฟล์ CSV',reason});seen.add(reason);}
 }
 return rows;
}
export function makeCsvReviewSession({ getReview, commitReview }) {
 let current=null,seq=0;
 return {
  clear(){seq++;current=null;},
  async preview(request){
   current=null;
   const ticket=++seq;
   const next=await getReview(request);
   if(ticket!==seq)return null;
   if(!next||!Array.isArray(next.rows))throw Error('ไม่พบผลตรวจไฟล์');
   const locked=structuredClone(next);
   current={id:ticket,data:locked,submitting:false};
   return { id:ticket, review:structuredClone(locked), canConfirm:typeof commitReview==='function'&&
    typeof locked.reviewToken==='string'&&locked.reviewToken.length>0&&!locked.rows.some(r=>r.status==='conflict')&&
    locked.rows.some(r=>r.status==='new'||r.status==='changed') };
  },
  async confirm(id){
   const x=current;
   if(!x||x.id!==id||x.submitting||typeof commitReview!=='function'||!x.data.reviewToken||
    x.data.rows.some(r=>r.status==='conflict')||!x.data.rows.some(r=>r.status==='new'||r.status==='changed'))
    throw Error('กรุณาตรวจไฟล์ล่าสุดก่อนยืนยัน');
   x.submitting=true;
   try{
    // Never send mutated client row data. A future authorized writer must honor
    // the server-issued token, resolve exact staged plan and reject stale data.
    return await commitReview({reviewToken:x.data.reviewToken});
   }finally{
    if(current===x){current=null;seq++;}
   }
  }
 };
}
