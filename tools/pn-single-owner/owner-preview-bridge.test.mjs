import assert from 'node:assert/strict';
import test from 'node:test';
import {setTimeout as pause} from 'node:timers/promises';
import {createOwnerPreviewBridge} from './owner-preview-bridge.mjs';

test('mounted rehearsal runs the app write boundary only for a confirmed synthetic owner',async()=>{
 const doc={createElement(tag){
  const actions={};
  return {tag,ownerDocument:doc,children:[],append(...nodes){this.children.push(...nodes);},setAttribute(){},
   addEventListener(type,fn){actions[type]=fn;},go(type){return actions[type]?.({preventDefault(){}});}};
 }};
 const root=doc.createElement('section');
 assert.throws(()=>createOwnerPreviewBridge({hostname:'dohpattani.github.io',root}),/loopback/);
 const stateChanges=[];
 const bridge=createOwnerPreviewBridge({hostname:'localhost',root,storage:{},onOwnerState:ok=>stateChanges.push(ok)});
 assert.equal(bridge.canManage(),false);
 assert.equal(bridge.route('pn2_load_entry',{}),undefined);
 await assert.rejects(bridge.route('pn2_save_entry',{}),/ยืนยันสิทธิ์/);
 await assert.rejects(bridge.ledger('review',{}),/ยืนยันสิทธิ์/);
 await assert.rejects(bridge.registry('route',{routeCode:'0042'}),/ยืนยันสิทธิ์/);
 assert.throws(()=>bridge.registry('not-supported',{}),/Unexpected registry action/);
 bridge.setSampleActions([
  ['รายสัปดาห์',()=>bridge.route('pn2_save_entry',{})],
  ['ทะเบียน',()=>bridge.registry('route',{routeCode:'0042'})],
  ['ตอน',()=>bridge.registry('section',{sectionCode:'0201'})],
  ['ปิดใช้งาน',()=>bridge.registry('active',{entity_kind:'route',target_id:'preview-route',next_active:false})],
  ['ผิวทาง',()=>bridge.ledger('review',{})],
 ]);
 const [confirm,actions,output,auth]=root.children;
 const [form,signOut]=auth.children;
 assert.ok(actions.children.every(x=>x.disabled));
 form.children[0].children[0].value='owner@example.invalid';
 await form.go('submit');
 await confirm.go('click');
 await pause(10);
 assert.ok(actions.children.every(x=>!x.disabled));
 assert.equal(bridge.canManage(),true);
 assert.deepEqual(stateChanges,[true]);
 for(const [idx,expected] of ['pn2_save_entry','pn2_highway_upsert_route','pn2_highway_upsert_control_section','pn2_highway_toggle_active','บัญชีผิวทาง: ตรวจตัวอย่างแล้ว'].entries()){
  await actions.children[idx].go('click');
  assert.equal(output.textContent,expected);
 }
 await signOut.go('click');
 assert.equal(bridge.canManage(),false);
 assert.deepEqual(stateChanges,[true,false]);
 assert.ok(actions.children.every(x=>x.disabled));
 await assert.rejects(bridge.route('pn2_save_entry',{}),/ยืนยันสิทธิ์/);
});
