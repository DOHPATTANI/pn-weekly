import assert from 'node:assert/strict';
import test from 'node:test';
import * as A from '../app.js';
import {contractImportSplitProposal as propose,contractImportSplitMarkup as markup,contractImportConfirmSplits as confirm,resolveImportedContractSection as resolve} from '../contract-import-review.js';
const north={id:'s-first',route_id:'r',section_code:'0001',section_name:'North - Center',km_start_m:0,km_end_m:2000,is_active:true};
const south={...north,id:'s-second',section_code:'0002',section_name:'Center - South',km_start_m:2000,km_end_m:5000};
const registry={routes:[{id:'r',route_code:'0042',is_active:true}],sections:[north,south]};
const road={routeNumber:'42',controlSection:'1',sectionName:'North – Center ตอน 1',kmStart:'1+940',kmEnd:'2+123',direction:'RT',routeNote:'Synthetic note'};
const contract={contract:'TEST-A',title:'Synthetic work',start:'2026-10-02',end:'2026-10-12',duration:10,year:2569,funding:'DOH'};
const state=records=>A.normalizeState({version:1,years:[2569],projects:[],reports:[],settings:{},contractRegistry:records});
const preview=(s,rows)=>A.previewRegistryImport(s,rows,2569,'DOH',true);
const apply=(s,approved)=>A.applyRegistryImport(s,approved,{0:'overwrite'},{}).state.contractRegistry[0];
test('CSV, system Excel rows and PlanNet rows share the import guard; uploaded IDs never become explicit authority',()=>{
 const s=state([]),forged={...road,highwayRouteId:'chosen',highwaySectionId:'chosen',highwaySectionLabel:'lying text',highwayLinkedAt:'2026-10-02'};
 const csv=A.parseRegistryCSV(A.registryCSV([{...contract,segments:[forged]}]));
 const plain=[{...contract,...road,highwaySectionId:'ignored'}];
 const plannet=[{...contract,sourceProfile:'pn-export',segments:[forged]}];
 for(const rows of [csv,plain,plannet]){
  const result=apply(s,preview(s,rows));
  assert.deepEqual(result.segments,[road]);
 }
});
test('reimport preserves verified incumbent; ambiguous change blocks, unless fields are identical',()=>{
 const original={...road,highwayRouteId:'persisted-r',highwaySectionId:'persisted-s',highwaySectionLabel:'Trusted label',highwayLinkedAt:'2026-10-01'};
 const s=state([{...contract,id:'REG-1',segments:[original]}]);
 const rows=[{...contract,segments:[{...road,highwaySectionId:'forged',highwaySectionLabel:'Forged label',highwayLinkedAt:'9999-01-01'}]}];
 assert.deepEqual(apply(s,preview(s,rows)).segments,[original]);
 assert.deepEqual(apply(s,preview(s,[{...contract,segments:[]}])).segments,[original]);
 const changed=preview(s,[{...contract,segments:[{...road,kmEnd:'2+130'}]}]);
 assert.ok(changed[0].errors.length);assert.throws(()=>apply(s,changed),/จับคู่กับไฟล์ไม่ได้แน่นอน/);
 const note={...road,routeNote:'different'};
 assert.deepEqual(apply(s,preview(s,[{...contract,segments:[note]}])).segments,[{...original,routeNote:'different'}]);
});
test('contiguous coverage generates exact fragments, preserving direction, note and distances',()=>{
 const p=propose(road,registry);assert.ok(p);assert.deepEqual(p.segments.map(s=>[s.controlSection,s.kmStart,s.kmEnd,s.direction,s.routeNote]),[['0001','1+940','2+000','RT','Synthetic note'],['0002','2+000','2+123','RT','Synthetic note']]);
 assert.ok(p.segments.every(s=>!s.highwaySectionId&&!s.highwayRouteId));
 for(const x of [{...road,kmEnd:''},{...road,kmEnd:'2,123'},{...road,kmEnd:'2+000'},{...road,sectionName:'Wrong'},{...road,highwaySectionId:'existing'}])assert.equal(propose(x,registry),null);
 for(const sections of [[north,{...south,km_start_m:2001}],[north,{...south,km_start_m:1999}],[north,south,{...south,id:'duplicate'}],[north,{...south,is_active:false}],[north,south,{...south,id:'unknown',km_start_m:null}]])assert.equal(propose(road,{...registry,sections}),null);
});
test('default split is visible but no changes are staged until file confirm; stale evidence is rejected and keep/skip do not split',()=>{
 const s=state([]),items=preview(s,[{...contract,segments:[road]}]),p=propose(road,registry);items[0].proposals=[p];
 assert.match(markup([p],0,A.esc??String),/<option value="split">ใช้ช่วงที่แยก/);
 assert.match(markup([p],0,A.esc??String),/2\+000/);assert.match(markup([p],0,A.esc??String),/<summary>[^<]*ค่าเริ่มต้น: แยกและผูกตอนเมื่อยืนยันนำเข้า<\/summary>/);
 assert.equal(s.contractRegistry.length,0);assert.deepEqual(items[0].record.segments,[road]);
 const on=new Set(['0']),values=new Map([['0:0','split']]);
 assert.deepEqual(apply(s,confirm(items,on,values,registry,A.canonicalData)).segments,p.segments);
 assert.throws(()=>confirm(items,on,values,{...registry,sections:[north,{...south,km_end_m:5500}]},A.canonicalData),/ทะเบียนทางหลวงเปลี่ยน/);
 assert.deepEqual(confirm(items,new Set(),values,registry,A.canonicalData),items);
 assert.deepEqual(confirm(items,on,new Map([['0:0','keep']]),registry,A.canonicalData),items);
});

test('Province accepted split replaces its flat coordinates and preserves exact fragment ranges, direction and note',()=>{
 const s=state([]),row={...contract,...road,funding:'PROVINCE',sourceId:'QA-KEY',sourceProfile:'pn-province-g3'};
 const p=A.previewRegistryImport(s,[row],2569,'PROVINCE',true);p[0].proposals=p[0].importRoadSegments.map(seg=>propose(seg,registry));
 const confirmed=confirm(p,new Set(['0']),new Map([['0:0','split']]),registry,A.canonicalData);
 assert.equal(confirmed[0].record.kmEnd,undefined);
 const res=A.applyRegistryImport(s,confirmed,{},{}).state.contractRegistry[0];
 assert.deepEqual(res.segments.map(seg=>[seg.controlSection,seg.kmStart,seg.kmEnd,seg.direction,seg.routeNote]),[['0001','1+940','2+000','RT','Synthetic note'],['0002','2+000','2+123','RT','Synthetic note']]);
 assert.ok(res.segments.every(seg=>!seg.highwaySectionId)); // Trusted server resolves stable FK, never upload one.
});

test('strict single-section suggestion matches inclusive end, never writes an ID or guesses',()=>{
 const item={routeNumber:'42',controlSection:'1',sectionName:'North – Center ตอน 1',kmStart:'0+000',kmEnd:'2+000'};
 assert.equal(resolve(item,registry)?.id,north.id);
 assert.equal(resolve({...item,kmStart:10,kmEnd:2000},registry)?.id,north.id);
 assert.equal(resolve({...item,kmStart:'2+000'},registry),null);
 assert.equal(resolve({...item,kmEnd:'2+001'},registry),null);
 for(const segment of [{...item,kmStart:'1,000+000'},{...item,routeNumber:''},{...item,sectionName:'Likely North – Center'},{...item,highwaySectionId:'stale'},{...item,highwayRouteId:'other'}])assert.equal(resolve(segment,registry),null);
 assert.equal(resolve(item,{...registry,sections:[{...north,is_active:false}]}),null);
 assert.equal(resolve(item,{...registry,sections:[...registry.sections,{...north,id:'second-candidate'}]}),null);
 assert.equal(Object.hasOwn(item,'highwaySectionId'),false);
});
