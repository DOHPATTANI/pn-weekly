import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeCsvReviewSession,mapCsvDiffForReview} from './csv-review-session.mjs';
test('preview cannot write; confirm passes immutable token only and cannot replay',async()=>{
 const calls=[];
 const s=makeCsvReviewSession({getReview:async()=>({reviewToken:'mock',rows:[{status:'changed',value:2}]}),commitReview:async x=>{calls.push(x);return true}});
 const r=await s.preview({file:'A'});assert.equal(r.canConfirm,true);assert.equal(calls.length,0);
 r.review.reviewToken='modified';r.review.rows[0].value=3;
 await s.confirm(r.id);assert.deepEqual(calls,[{reviewToken:'mock'}]);
 await assert.rejects(()=>s.confirm(r.id),/ตรวจไฟล์ล่าสุด/);
});
test('old preview, clear, conflicts and a preview without writer block',async()=>{
 let res;const call=[];
 const s=makeCsvReviewSession({getReview:x=>x===1?new Promise(r=>res=r):Promise.resolve(x),commitReview:async x=>call.push(x)});
 const pending=s.preview(1);
 const newer=await s.preview({reviewToken:'new',rows:[{status:'conflict'}]});
 res({reviewToken:'old',rows:[{status:'new'}]});assert.equal(await pending,null);
 assert.equal(newer.canConfirm,false);await assert.rejects(()=>s.confirm(newer.id));
 const valid=await s.preview({reviewToken:'valid',rows:[{status:'new'}]});s.clear();await assert.rejects(()=>s.confirm(valid.id));
 assert.equal(call.length,0);
 const notWired=makeCsvReviewSession({getReview:async()=>({rows:[{status:'new'}]})});
 assert.equal((await notWired.preview()).canConfirm,false);
});
test('both diff formats retain explicit null, zero, and blockers',()=>{
 const rows=mapCsvDiffForReview('registry',{rows:[{status:'changed',changes:[{field:'x',oldValue:null,newValue:0}]},{status:'protected',reason:'ช่วงปิด'}],errors:['ช่วงปิด','ขัดกัน']});
 assert.deepEqual(rows.map(r=>r.status),['changed','conflict','conflict']);
 assert.deepEqual(rows[0].changes[0],{field:'x',label:undefined,before:null,after:0});
 const p=mapCsvDiffForReview('row',{rows:[{status:'new',changes:[{field:'x',old:null,new:7}]}]});
 assert.equal(p[0].changes[0].after,7);
});
