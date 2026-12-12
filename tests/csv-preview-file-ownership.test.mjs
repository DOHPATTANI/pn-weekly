import test from 'node:test';
import assert from 'node:assert/strict';
import {csvPreviewSession} from '../app.js';
function fixture(){const dialog=Object.assign(new EventTarget(),{open:true}),form={isConnected:true,closest:()=>dialog},a={name:'same.csv'},b={name:'same.csv'},input={files:[a]};return {dialog,form,a,b,input,session:csvPreviewSession(form,input)};}
test('preview follows file object and read ownership rather than filename',()=>{
 const {a,b,input,session}=fixture();const first=session.begin();
 assert.equal(first.file,a);assert(session.show(first));assert.doesNotThrow(()=>session.require(first));
 input.files=[b];assert.equal(session.current(first),false);assert.throws(()=>session.require(first));session.invalidate();
 const second=session.begin();assert(session.show(second));assert.equal(session.show(first),false);assert.doesNotThrow(()=>session.require(second));
 session.clear();assert.throws(()=>session.require(second));
});
test('dialog closure or replacement cannot commit old preview',()=>{
 const {dialog,form,session}=fixture();const first=session.begin();assert(session.show(first));dialog.open=false;
 assert(!session.current(first));assert.throws(()=>session.require(first));dialog.dispatchEvent(new Event('close'));dialog.open=true;assert(!session.current(first));form.isConnected=false;
 assert(!session.show(first));assert.throws(()=>session.require(first));
});