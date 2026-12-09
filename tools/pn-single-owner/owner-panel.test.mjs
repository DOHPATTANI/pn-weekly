import test from 'node:test';
import assert from 'node:assert/strict';
import {mountPnOwnerPanel} from './owner-panel.mjs';

function elements(){
 const doc={createElement(tag){return {tag,ownerDocument:doc,children:[],attrs:{},handlers:{},textContent:'',hidden:false,disabled:false,
  setAttribute(k,v){this.attrs[k]=v;},append(...nodes){this.children.push(...nodes);},addEventListener(name,fn){this.handlers[name]=fn;},remove(){this.removed=true;}
 };}};
 return doc.createElement('main');
}
test('owner panel requests mailbox verification and keeps one signed-in state',async ()=>{
 const root=elements(), states=[],requests=[];
 let owner=false, subscription,unsubscribed=false;
 const session={async status(){return owner;},async requestSignIn(email){requests.push(email);},async signOut(){owner=false;}};
 const m=mountPnOwnerPanel({root,session,watchAuth(fn){subscription=fn;return()=>{unsubscribed=true;};},onOwnerState:s=>states.push(s)});
 await m.refresh();
 const [panel]=root.children,[form,signOut,status]=panel.children;
 assert.equal(form.hidden,false);assert.equal(signOut.hidden,true);
 const [label]=form.children,[input]=label.children;
 input.value='owner@example.test';
 await form.handlers.submit({preventDefault(){}});
 assert.deepEqual(requests,['owner@example.test']);
 assert.match(status.textContent,/เปิดลิงก์ยืนยัน/);
 owner=true;subscription();await new Promise(r=>setTimeout(r,5));
 assert.equal(form.hidden,true);assert.equal(signOut.hidden,false);assert.equal(states.at(-1),true);
 await signOut.handlers.click();
 assert.equal(form.hidden,false);assert.equal(states.at(-1),false);
 m.dispose();assert.equal(panel.removed,true);assert.equal(unsubscribed,true);
});
