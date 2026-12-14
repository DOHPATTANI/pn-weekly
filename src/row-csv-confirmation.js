// Deferred ROW CSV geometry confirmation. No legacy RPC fallback.
/** @param {{capability?:object,stage?:Function,commit?:Function}} transport Positively negotiated backend adapter. */
export function createRowCsvConfirmation(transport={}){
 const protocol='pn-weekly/row-geometry-confirm-v1';
 const online=()=>globalThis.navigator?.onLine!==false;
 const enabled=()=>online()&&transport.capability?.protocol===protocol&&transport.capability?.enabled===true&&typeof transport.stage==='function'&&typeof transport.commit==='function';
 const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
 const id=x=>typeof x==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(x);
 const list=x=>Array.isArray(x)&&Array.from(x).every(n=>Number.isSafeInteger(n)&&n>0)&&new Set(x).size===x.length;
 const same=(a,b)=>list(a)&&list(b)&&a.length===b.length&&a.every(n=>b.includes(n));
 const binds=(a,b)=>a?.routeId===b.routeId&&a?.sectionId===b.sectionId;
 const unavailable=()=>Error('ฐานข้อมูลยังไม่รองรับการยืนยันแนวเขตทางรุ่นนี้');
 let active,sequence=0,committing=false;
 return {
  enabled,
  clear(){active=undefined;sequence++;},
  async preview(csv,scope){
   if(committing)throw Error('กำลังบันทึก กรุณารอผล');
   active=undefined;const ticket=++sequence;
   if(!enabled())throw unavailable();
   if(typeof csv!=='string'||!csv.trim()||!scope?.routeId||!scope?.sectionId)throw Error('กรุณาเลือกตอนควบคุมและไฟล์ที่ต้องการตรวจ');
   const bound={routeId:scope.routeId,sectionId:scope.sectionId};
   const staged=await transport.stage({csv,scope:bound});
   if(ticket!==sequence)throw Error('รายการตรวจนี้ถูกแทนที่แล้ว');
   if(!enabled())throw unavailable();
   if(staged?.protocol!==protocol||!id(staged.previewId)||!hash(staged.snapshotHash)||!binds(staged.scope,bound)||!Array.isArray(staged.rows)||!list(staged.rows.map(row=>row?.rowNumber)))
    throw Error('ตรวจสอบข้อมูลก่อนบันทึกไม่สำเร็จ');
   active=structuredClone(staged);
   return structuredClone(active);
  },
  async confirm(previewId,selectedRows,remapRows){
   if(!enabled())throw unavailable();
   const staged=active;
   if(committing||!staged||previewId!==staged.previewId||!list(selectedRows)||!list(remapRows)||!selectedRows.length||selectedRows.length>250)
    throw Error('รายการตรวจหมดอายุหรือเลือกไม่ถูกต้อง');
   const rows=selectedRows.map(n=>staged.rows.find(r=>r.rowNumber===n));
   if(rows.some(r=>!r||!['insert','replace','update-fields'].includes(r.status))||!same(remapRows,rows.filter(r=>r.previousRange).map(r=>r.rowNumber)))
    throw Error('กรุณาตรวจและยืนยันช่วงเดิมที่ต้องการแก้ไข');
   const command={previewId,snapshotHash:staged.snapshotHash,selectedRows:[...selectedRows],remapRows:[...remapRows]};
   active=undefined;committing=true;
   try{
    const receipt=await transport.commit(command);
    if(receipt?.status==='stale')return {status:'stale'};
    if(receipt?.status!=='committed'||receipt.protocol!==protocol||receipt.previewId!==previewId||receipt.snapshotHash!==staged.snapshotHash||!binds(receipt.scope,staged.scope)||!same(receipt.selectedRows,command.selectedRows)||!same(receipt.remapRows,command.remapRows))
     throw Error('ยังยืนยันผลการบันทึกไม่ได้ กรุณาตรวจรายการในตารางก่อนทำซ้ำ');
    return {status:'committed',receipt};
   }finally{committing=false;}
  }
 };
}
