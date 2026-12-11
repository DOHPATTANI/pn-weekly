import test from 'node:test';
import assert from 'node:assert/strict';
import {mountPnOwnerPanel} from './owner-panel.mjs';

function elements(){
 const doc={createElement(tag){return {tag,ownerDocument:doc,children:[],attrs:{},handlers:{},textContent:'',hidden:false,disabled:false,
  setAttribute(k,v){this.attrs[k]=v;},append(...nodes){this.children.push(...nodes);},prepend(...nodes){this.children.unshift(...nodes);},addEventListener(name,fn){this.handlers[name]=fn;},remove(){this.removed=true;}
 };}};
 return doc.createElement('main');
}
test('owner panel requests mailbox verification and keeps one signed-in state',async ()=>{
 const root=elements(), states=[],requests=[];
 let owner=false, subscription,unsubscribed=false;
 const session={async status(){return owner;},async requestSignIn(email){requests.push(email);},async signOut(){owner=false;}};
 const m=mountPnOwnerPanel({root,session,watchAuth(fn){subscription=fn;return()=>{unsubscribed=true;};},onOwnerState:s=>states.push(s)});
 await m.refresh();
 const [panel]=root.children,[form,signOut,status,group]=panel.children;
 assert.equal(group.children[0].children[0].disabled,true);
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

test('Google stays disabled until verified; pending avoids overwriting PKCE; failure permits OTP',async ()=>{
 const root=elements(),calls=[];
 let probeResult,startResult;
 const probe=new Promise(resolve=>{probeResult=resolve;});
 const start=new Promise((_resolve,reject)=>{startResult=reject;});
 const session={
  async status(){return false;},async availableProviders(){return probe;},
  async requestOAuthSignIn(id){calls.push(id);return start;},
  async requestSignIn(){calls.push('email');},
 };
 mountPnOwnerPanel({root,session,watchAuth(){},callback:true});
 const [panel]=root.children,[form,,status,group]=panel.children,[google,hint]=group.children[0].children,[facebook]=group.children[1].children,[line,lineHint]=group.children[2].children,[label,send]=form.children;
 assert.equal(line.disabled,true);await line.handlers.click();assert.deepEqual(calls,[]);assert.match(lineHint.textContent,/LINE ยังไม่พร้อม/);
 assert.equal(google.disabled,true);assert.equal(send.disabled,false);
 await google.handlers.click();assert.deepEqual(calls,[]);
 probeResult({google:true,facebook:false,line:false});await new Promise(resolve=>setTimeout(resolve,0));
 assert.equal(google.disabled,false);assert.equal(hint.hidden,true);
 assert.equal(facebook.disabled,true);assert.equal(line.disabled,true);
 assert.match(status.textContent,/ยังยืนยันบัญชีเจ้าของไม่ได้/);
 const navigating=google.handlers.click();
 assert.equal(google.disabled,true);assert.equal(send.disabled,true);
 assert.equal(google.attrs['aria-busy'],'true');assert.match(status.textContent,/กำลังเปิด Google/);
 await form.handlers.submit({preventDefault(){}});assert.deepEqual(calls,['google']);
 startResult(Error('provider detail must not be exposed'));await navigating;
 assert.equal(send.disabled,false);assert.match(status.textContent,/ใช้ลิงก์ยืนยันทางอีเมล/);
 assert.doesNotMatch(status.textContent,/provider detail/);
 label.children[0].value='fixture@example.invalid';await form.handlers.submit({preventDefault(){}});
 assert.deepEqual(calls,['google','email']);assert.match(status.textContent,/เปิดลิงก์ยืนยัน/);
});
