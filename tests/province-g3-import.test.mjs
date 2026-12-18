import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../app.js';

import {fixture} from './province-g3-fixture.mjs';
test('Province grouped source maps only trusted business fields and keeps zero distinct from blank',()=>{
 const [r]=A.provinceG3Rows(fixture(),2569);
 assert.equal(r.sourceId,'000012');assert.equal(r.contract,'0099/2569');assert.equal(r.routeNumber,'0098');assert.equal(r.controlSection,'0012');
 assert.equal(r.title,'');assert.equal(r.sectionName,'QA section only');assert.equal(r.routeNote,'QA route note');assert.equal(r.note,'QA contract note');
 assert.equal(r.signedAt,'2025-10-15');assert.match(r.start,/^2025-/);assert.equal(r.end,'2025-11-15');
 assert.equal(r.contractValue,8000);assert.equal(r.paidFiscal,0);assert.equal(r.actualCost,0);assert.equal(r.paidCarry,undefined);
 assert.equal(r.paymentMonth,'2025-11');assert.equal(r.finalPaymentDate,undefined);assert.equal(r.payment,undefined);
});
test('Province refuses wrong fiscal year, shifted group heading, ambiguous group and coerced leading-zero IDs',()=>{
 assert.throws(()=>A.provinceG3Rows(fixture(),2570),/ไม่ตรงกับปี/);
 const shifted=fixture();[shifted[5][44],shifted[5][45]]=[shifted[5][45],shifted[5][44]];assert.throws(()=>A.provinceG3Rows(shifted,2569),/หัวตาราง/);
 const duplicate=fixture();duplicate[3][0]='ID Code';assert.throws(()=>A.provinceG3Rows(duplicate,2569),/หัวตาราง/);
 const malformed=fixture();malformed[7][3]='';malformed[7][32]='';assert.throws(()=>A.provinceG3Rows(malformed,2569),/มีข้อมูลสัญญาแต่ไม่มี/);
 const ambiguous=fixture();ambiguous[0][0]+=' ปีงบประมาณ 2570';assert.throws(()=>A.provinceG3Rows(ambiguous,2569),/ไม่ตรงกับปี/);
 const numeric=fixture();numeric[7][3]=12;assert.throws(()=>A.provinceG3Rows(numeric,2569),/เป็นข้อความ/);
});
test('Province apply requires title and rejects renumber under same ID, uses source month without payment day',()=>{
 const [r]=A.provinceG3Rows(fixture(),2569),s=A.normalizeState({version:1,years:[2569],projects:[],reports:[],settings:{},contractRegistry:[],contractors:[]});
 const preview=(state,record)=>A.previewRegistryImport(state,[record],2569,'PROVINCE',true);
 const p=preview(s,r);assert.deepEqual(p[0].errors,[]);
 assert.throws(()=>A.applyRegistryImport(s,p,{},{}),/กรอกชื่องาน/);
 const row={...r,title:'ชื่อสมมุติจากผู้ใช้'},old=A.applyRegistryImport(s,preview(s,row),{},{}).state;
 assert.equal(old.contractRegistry[0].paymentMonth,'2025-11');assert.ok(!old.contractRegistry[0].finalPaymentDate);
 assert.match(preview(old,{...row,contract:'0998/2569'})[0].errors.join(' '),/ไม่ตรงกับทะเบียน/);
});

test('province preserves incumbent Weekly links but neither reads nor writes Weekly report fields',()=>{
 const [r]=A.provinceG3Rows(fixture(),2569);
 const base={...r,title:'Synthetic prior',id:'REG-QA',projectId:'P-QA',contractorRaw:'',note:'registry prior'};
 const s=A.normalizeState({version:1,years:[2569],projects:[{...base,id:'P-QA'}],reports:[{id:'R-QA',end:'2025-11-18',entries:{'P-QA':{note:'weekly prior',paymentDate:'2025-11-16'}}}],settings:{},contractRegistry:[base],contractors:[]});
 const newData={...r,title:'Synthetic prior',start:'',end:'',duration:''};
 const p=A.previewRegistryImport(s,[newData],2569,'PROVINCE',true);
 assert.deepEqual(p[0].errors,[]);
 const result=A.applyRegistryImport(s,p,{0:'overwrite'},{}).state;
 assert.deepEqual(result.reports,s.reports);assert.deepEqual(result.projects,s.projects);
 assert.equal(result.contractRegistry[0].projectId,'P-QA');
 assert.equal(result.contractRegistry[0].note,'QA contract note');
 assert.equal(result.contractRegistry[0].finalPaymentDate,undefined);
});
