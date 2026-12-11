import test from 'node:test';
import assert from 'node:assert/strict';
import {renderTableSelectionControls as render} from '../src/master-data.js';

const all='<label class="select-all-label"><input type="checkbox" data-select-all aria-label="เลือกทั้งหมดทุกหน้าตามตัวกรอง"> เลือกทั้งหมด</label>';
const base='<span role="status"></span>';
const manage='<button type="button" class="btn" data-selection-mode>จัดการ</button>';
const send='<button type="button" class="btn" data-selection-export>ส่งออกที่เลือก</button>';
const review='<button type="button" class="btn" data-selection-review>ยืนยันตรวจแล้ว</button>';
const edit='<button type="button" class="btn" data-selection-edit>แก้ไขรายการที่เลือก</button>';
const confirm='<button type="button" class="btn" data-selection-confirm>ยืนยันที่เลือก</button>';
const remove='<button type="button" class="btn danger" data-selection-delete>ลบที่เลือก</button>';
const normal=[base,manage,all,send].join('');
const weekly=[base,all,send,edit].join('');

test('shared controls preserve exact prior HTML, access labels, classes and DOM order',()=>{
 assert.equal(render('weekly:1'),weekly+confirm+manage);
 assert.equal(render('weekly:1',{reportLocked:true}),weekly+manage);
 for(const key of ['registry:DOH:2569','catalog:contractors'])assert.equal(render(key),normal+review+remove);
 for(const key of ['catalog:roadSections','reports:1','expired:DOH:2569'])assert.equal(render(key),normal+remove);
 assert.equal(render('quality'),normal+review);
 for(const key of ['p301:test','import-registry','import-master','import-personnel'])assert.equal(render(key),normal);
});

test('shared table attributes preserve ordered IDs and escape the scope and payload',async()=>{
 const {tableSelectionAttrs}=await import('../app.js');
 const key='weekly:scope"&';
 const ids=['b"','a&',2,'a&'];
 assert.equal(tableSelectionAttrs(key,ids),'data-selection-key="weekly:scope&quot;&amp;" data-selection-ids="[&quot;b\\&quot;&quot;,&quot;a&amp;&quot;,2,&quot;a&amp;&quot;]"');
});
