import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {importResultCard} from '../app.js';
const src=await readFile(new URL('../src/operations.js',import.meta.url),'utf8');
test('deleted contracts disappear from recent-import review but active unreviewed records stay',()=>{
 const dropped={id:'x',contract:'TEST-REMOVED',deletedAt:'2026-12-13T13:30:00Z'},active={id:'y',contract:'ACTIVE-1'};
 const state={contractRegistry:[dropped,active],settings:{lastImportResult:{key:'contractRegistry',fileName:'test.csv',ids:['x'],added:1,updated:0}}};
 assert.equal(importResultCard(state,'contractRegistry'),'');
 state.settings.lastImportResult.ids.push('y');
 assert.match(importResultCard(state,'contractRegistry'),/รอตรวจ 1 รายการ/);
 assert.equal(importResultCard(state,'contractors'),'');
});
test('registry save status hides only completed timestamps',()=>{
 const segment=src.slice(src.indexOf('function updateSaveStatus()'),src.indexOf('function restoreEdits()'));
 const run=new Function('g',`const {view,$,lastSavedAt,syncError,syncing,outbox,navigator,editDrafts,pendingWrites,scopeLoading,cloudMode,cloud,selected,weeklyOfflineInstallError,weeklyDraftRisk,updateWeeklyDraftNotice}=g; ${segment}\nupdateSaveStatus();`);
 function status(view,changes={}){
  const el={closest(){return {toggleAttribute(){}};}};
  run({view,$:x=>x==='#save-status'?el:null,lastSavedAt:new Date('2026-12-13T13:37:31Z'),syncError:'',syncing:false,outbox:[],navigator:{onLine:true},editDrafts:new Map(),pendingWrites:0,scopeLoading:false,cloudMode:true,cloud:{config:()=>({})},selected:'fixture',weeklyOfflineInstallError:'',weeklyDraftRisk:()=>false,updateWeeklyDraftNotice:(weekly,risk)=>assert.deepEqual([weekly,risk],[view==='weekly',false]),...changes});
  return el.textContent;
 }
 assert.equal(status('projects'),'');
 assert.match(status('weekly'),/บันทึกแล้ว/);
 assert.match(status('projects',{pendingWrites:1}),/กำลังบันทึก/);
 assert.match(status('projects',{editDrafts:new Map([['a',{error:true}]])}),/บันทึกไม่สำเร็จ/);
});
