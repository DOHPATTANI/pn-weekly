import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import { applyOpenWeeklyEntryPatch } from '../app.js';
import { isValidISODate, needsArchivePaymentDateRepair, openWeeklyLifecycle } from '../src/data-rules.js';
const source=await fs.readFile(new URL('../src/operations.js',import.meta.url),'utf8');
const body=source.slice(source.indexOf('function persistOpenWeeklyEntry('),source.indexOf('async function submitWeeklyEdit('));
const inlineGuard=source.slice(source.indexOf('function weeklyInlinePaidLocked('),source.indexOf('function bindPaidEditButtons('));
function make(mode){
 const r={id:'R',locked:false,end:'2026-12-11',entries:mode==='missing'?{}:{P:{note:'เดิม',actual:0,weekly:0,plan:0,payment:'รอส่งมอบงาน'}}};
 const state={reports:[r]},editDrafts=new Map([['R|P|note',{id:'P',k:'note',value:'ค่าทดสอบ'}]]);
 const messages=[];let queued=0;
 const ctx=vm.createContext({selected:'R',view:'weekly',state,editDrafts,previousEntry:()=>null,applyOpenWeeklyEntryPatch,isValidISODate,needsArchivePaymentDateRepair,openWeeklyLifecycle,applyWeeklyAutoRules(){},validateDates(){},validateEntry(){},syncContractDates(){},persistEdits(){},render(){},restoreEdits(){},updateSaveStatus(){},toast:t=>messages.push(t),mutate:async(_,fn)=>{if(mode==='denied')throw Error('permission denied');const next=structuredClone(state);if(mode==='became-paid'){next.reports[0].entries.P.payment='เบิกจ่ายแล้ว';next.reports[0].entries.P.paymentDate='';}fn(next);state.reports=next.reports;if(mode==='offline'){queued++;messages.push('รอส่งฐานข้อมูล');}else messages.push('บันทึกเรียบร้อย');}});
 vm.runInContext(inlineGuard+body,ctx);
 return {run:()=>ctx.saveAllWeeklyDrafts('R'),state,editDrafts,messages,queue:()=>queued};
}
test('missing report row retains draft without a success receipt',async()=>{
 const x=make('missing');await assert.rejects(x.run(),/ค่าที่กรอกยังอยู่/);assert.equal(x.editDrafts.size,1);assert.deepEqual(x.messages,[]);
});
test('offline batch acknowledges durable queue without claiming remote success',async()=>{
 const x=make('offline');await x.run();assert.equal(x.queue(),1);assert.equal(x.editDrafts.size,0);assert.deepEqual(x.messages,['รอส่งฐานข้อมูล']);assert.equal(x.state.reports[0].entries.P.note,'ค่าทดสอบ');
});
test('permission rejection keeps draft; successful save consumes only that draft',async()=>{
 const denied=make('denied');await assert.rejects(denied.run(),/permission denied/);assert.equal(denied.editDrafts.size,1);assert.equal(denied.state.reports[0].entries.P.note,'เดิม');
 const ok=make('saved');await ok.run();assert.equal(ok.editDrafts.size,0);assert.deepEqual(ok.messages,['บันทึกเรียบร้อย']);
});

test('paid state that changes after review is rechecked before a queued inline draft can write',async()=>{
 const x=make('became-paid');
 await assert.rejects(x.run(),/รายการเบิกจ่ายแล้ว/);
 assert.equal(x.editDrafts.size,1);
 assert.equal(x.state.reports[0].entries.P.note,'เดิม');
 assert.equal(x.queue(),0);
 assert.deepEqual(x.messages,[]);
});
