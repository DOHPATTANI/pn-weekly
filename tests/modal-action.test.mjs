import assert from 'node:assert/strict';
import test from 'node:test';
import {renderModalAction,setModalActionLabel} from '../app.js';

test('modal action label, glyph, explicit form submission and native state coexist',()=>{
 const markup=renderModalAction('save',{type:'submit',label:'บันทึก "<x>"',hook:'data-direct-save',value:'a"b',id:'save-id',form:'form-id',disabled:true,describedBy:'save-help'});
 for(const part of ['type="submit"','class="btn pn-modal-action primary"','data-direct-save="a&quot;b"','id="save-id"','form="form-id"',' disabled','aria-describedby="save-help"','aria-hidden="true"','data-action-label','บันทึก &quot;&lt;x&gt;&quot;'])assert.ok(markup.includes(part),part);
 assert.throws(()=>renderModalAction('save',{hook:'data-x onclick'}),/Invalid modal action/);
 assert.throws(()=>renderModalAction('constructor'),/Invalid modal action/);
 assert.throws(()=>renderModalAction('save',{type:'checkbox'}),/Invalid modal action/);
 assert.throws(()=>renderModalAction('save',{variant:'red'}),/Invalid modal action variant/);
});

test('only explicit icon-only modal controls omit the visible label',()=>{
 const close=renderModalAction('close',{iconOnly:true});
 assert.match(close,/aria-label="ปิด" title="ปิด"/);
 assert.match(close,/data-modal-icon-only/);
 assert.doesNotMatch(close,/data-action-label/);
 assert.match(renderModalAction('delete'),/pn-modal-action danger/);
 for(const kind of ['cancel','confirm','add','edit','detail','preview','open','import','export','print','calendar','date','previous','next','clear','tools','retry','archive','transfer','select','map']){
  const button=renderModalAction(kind);
  assert.match(button,/<svg.*aria-hidden="true"/);
  assert.match(button,/<span data-action-label>[^<]+<\/span>/);
 }
});

test('updating modal action label preserves the element, glyph and accessible name',()=>{
 const attrs=new Map([['aria-label','เก่า']]),span={textContent:'เก่า'},button={textContent:'ไม่แตะ',querySelector:()=>span,hasAttribute:key=>attrs.has(key),setAttribute:(key,value)=>attrs.set(key,value)};
 setModalActionLabel(button,'ยืนยันและบันทึกรายการนี้');
 assert.equal(span.textContent,'ยืนยันและบันทึกรายการนี้');
 assert.equal(attrs.get('aria-label'),span.textContent);
 assert.equal(button.textContent,'ไม่แตะ');
});
test('modal actions do not lose optional disclosure or native hidden state',()=>{
 const sort=renderModalAction('sort',{expanded:false,hidden:true,hook:'data-child-sort'});
 assert.match(sort,/data-modal-action="sort"/);
 assert.match(sort,/aria-expanded="false"/);
 assert.match(sort,/ hidden aria-label=/);
 assert.match(sort,/<svg.*aria-hidden="true"/);
 assert.doesNotMatch(renderModalAction('sort'),/aria-expanded=| hidden aria-label=/);
});
