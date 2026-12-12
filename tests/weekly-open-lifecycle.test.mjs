import test from 'node:test';
import assert from 'node:assert/strict';
import { applyOpenWeeklyEntryPatch as edit, openWeeklyLifecycle as lifecycle } from '../app.js';

test('one open weekly entry changes status, note and allowed action together',()=>{
 const previous={actual:90};
 const base={plan:100,actual:99,weekly:9,note:'หมายเหตุก่อนส่งมอบ',payment:'รอส่งมอบงาน'};
 assert.equal(lifecycle(base).action,'');
 const complete=edit(base,{actual:100},previous);
 assert.deepEqual([complete.weekly,complete.payment,complete.note,lifecycle(complete).action],
  [10,'รอส่งมอบงาน','งานแล้วเสร็จ รอส่งมอบงาน','บันทึกส่งมอบ–ตรวจรับ']);
 assert.throws(()=>edit(complete,{paymentDate:'2026-12-11'}),/ก่อนเบิกจ่าย/);
 assert.throws(()=>edit(complete,{deliveryDate:'2026-12-09'}),/ทั้งวัน/);
 const pay=edit(complete,{deliveryDate:'2026-12-09',acceptanceDate:'2026-12-10'});
 assert.deepEqual([pay.payment,pay.note,lifecycle(pay).action],['รอเบิกจ่าย','รอเบิกจ่าย','บันทึกวันเบิกจ่าย']);
 assert.equal(edit(pay,{plan:99}).payment,'รอเบิกจ่าย');
 assert.throws(()=>edit(pay,{paymentDate:'2026-12-09'}),/ไม่น้อยกว่าวันที่ตรวจรับ/);
 const paid=edit(pay,{paymentDate:'2026-12-11'});
 const reopened=JSON.parse(JSON.stringify(paid));
 assert.deepEqual([reopened.payment,reopened.note,lifecycle(reopened).action],
  ['เบิกจ่ายแล้ว','เบิกจ่ายแล้ว วันที่ 11 ธันวาคม 2569','']);
 assert.equal(base.note,'หมายเหตุก่อนส่งมอบ');
 assert.equal(edit({...paid,paymentDate:''},{plan:99}).payment,'เบิกจ่ายแล้ว');
});

test('archive-only repair accepts a single paid date and preserves legacy notes and lifecycle',()=>{
 const opts={archivePaymentRepair:true};
 const paid={plan:100,actual:100,weekly:10,payment:'เบิกจ่ายแล้ว',paymentDate:'',note:'หมายเหตุเดิม',confirmed:true};
 const prev={actual:90},date={paymentDate:'2026-12-11'};
 assert.equal(lifecycle(paid).action,'');
 assert.throws(()=>edit(paid,date,prev));
 assert.throws(()=>edit(paid,{...date,plan:99},prev,opts));
 assert.throws(()=>edit(paid,{paymentDate:'2026-02-30'},prev,opts));
 assert.throws(()=>edit(paid,date,{actual:80},opts));
 assert.throws(()=>edit({...paid,acceptanceDate:'2026-12-12'},date,prev,opts));
 for(const e of [paid,{...paid,paymentDate:'invalid'},{...paid,acceptanceDate:'2026-12-10',paymentDate:'2026-12-09'}]){
  const repaired=edit(e,date,prev,opts);
  assert.equal(repaired.paymentDate,date.paymentDate);
  assert.match(repaired.note,/หมายเหตุเดิม/);
  assert.deepEqual(repaired,{...e,paymentDate:date.paymentDate,note:repaired.note});
  assert.equal(lifecycle(repaired).action,'');
  assert.throws(()=>edit(repaired,date,prev,opts));
 }
});
