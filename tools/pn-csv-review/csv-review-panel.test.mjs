import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderCsvReviewPanel as render} from './csv-review-panel.mjs';
const cases=[
 {status:'new',label:'ทล.42 ตอน 0202',summary:'กม.90+000–100+000'},
 {status:'changed',label:'ทล.42 ตอน 0201',changes:[{field:'width',label:'ความกว้าง (ม.)',before:7,after:8}]},
 {status:'unchanged',label:'ไม่เขียนรายการนี้'},
];
test('counts and exact before/after with actual button opt in',()=>{
 const t=render({rows:cases,allowConfirm:true});
 assert.match(t,/เพิ่มใหม่ 1 · เปลี่ยน 1 · เหมือนเดิม \(ข้าม\) 1 · ขัดกัน 0/);
 assert.match(t,/<td>ความกว้าง \(ม\.\)<\/td><td>7<\/td><td>8<\/td>/);
 assert.doesNotMatch(t,/ไม่เขียนรายการนี้|confirm-csv-review" disabled/);
});
test('conflict, stale, no writer and only same rows all prevent save',()=>{
 for (const args of [
  {rows:[...cases,{status:'conflict',label:'0201',reason:'ช่วงทับกัน'}],allowConfirm:true},
  {rows:cases,allowConfirm:true,stale:true},
  {rows:cases},
  {rows:[cases[2]],allowConfirm:true},
 ]) assert.match(render(args),/confirm-csv-review" disabled/);
});
test('escapes every uploaded/record value and preserves 0',()=>{
 const t=render({rows:[{status:'changed',label:'<img>',changes:[{label:'<script>',before:0,after:'<img src=x onerror=x>'}]},{status:'conflict',label:'"<',reason:'<iframe>'}]});
 assert.match(t,/<td>0<\/td>/);assert.match(t,/&lt;script&gt;/);assert.doesNotMatch(t,/<img|<script|<iframe/);
});
test('refreshed popup keeps confirmation available with latest old and new values',()=>{
 const t=render({rows:cases,allowConfirm:true,showUpdatedPopup:true});
 assert.match(t,/ล่าสุดเทียบกับ CSV/);
 assert.match(t,/<td>7<\/td><td>8<\/td>/);
 assert.doesNotMatch(t,/confirm-csv-review" disabled/);
});
