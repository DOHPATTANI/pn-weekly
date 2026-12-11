import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {setTimeout as tick} from 'node:timers/promises';

test('local page wiring enables each sample action only after simulated owner confirmation', async () => {
 const html = await readFile(new URL('./owner-staging.html',import.meta.url),'utf8');
 assert.match(html,/connect-src 'none'/);
 assert.match(html,/src="\.\/owner-staging\.mjs"/);
 const old = new Map();
 function addGlobal(key,value){
  old.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
  Object.defineProperty(globalThis,key,{configurable:true,value});
 }
 const map = new Map();
 const doc = {createElement(tag){
  const actions = new Map();
  return {tag,ownerDocument:doc,children:[],append(...nodes){this.children.push(...nodes);},setAttribute(){},
   addEventListener(type,fn){actions.set(type,fn);},trigger(type){return actions.get(type)?.({preventDefault(){}});},
   disabled:false,hidden:false};
 },getElementById(id){return map.get(id);}};
 for(const [,tag,id,disabled] of html.matchAll(/<(\w+) id="([^"]+)"([^>]*)>/g)){
  const element=doc.createElement(tag);element.disabled=/\bdisabled\b/.test(disabled);map.set(id,element);
 }
 const get=id=>doc.getElementById(id);
 addGlobal('document',doc);addGlobal('location',{hostname:'127.0.0.1'});addGlobal('sessionStorage',{});
 try {
  await import('./owner-staging.mjs');
  const [form,signout]=get('owner').children[0].children;
  const buttons = ['weekly','register','ledger'];
  assert.ok(buttons.every(id=>get(id).disabled));
  form.children[0].children[0].value='owner@example.invalid';
  await form.trigger('submit');
  assert.equal(get('verify').disabled,false);
  assert.ok(buttons.every(id=>get(id).disabled));
  get('verify').trigger('click');await tick(10);
  assert.ok(buttons.every(id=>!get(id).disabled));
  for (const [id,value] of Object.entries({weekly:'pn2_save_entry',register:'pn2_highway_upsert_route',ledger:'reviewed'})){
   await get(id).trigger('click');
   assert.equal(get('result').textContent,value);
  }
  await signout.trigger('click');await tick(10);
  assert.ok(buttons.every(id=>get(id).disabled));
 } finally {
  for(const [key,descriptor] of old) if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];
 }
});
