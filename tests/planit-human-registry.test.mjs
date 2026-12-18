import assert from 'node:assert/strict';
import test from 'node:test';
import * as A from '../app.js';

const record={id:'REG-private',projectId:'PROJ-private',sourceId:'000021',contract:'001/2569',title:'Synthetic contract',year:2569,funding:'DOH',start:'2026-10-01',end:'2026-10-12',originalEnd:'2026-10-09',duration:9,contractorId:'CTR-private',contractorRaw:'หจก. ทดสอบ',extensions:[{id:'EXT-private',days:3,approved:true}],segments:[{highwaySectionId:'SECTION-private',routeNumber:'0042',controlSection:'0201'}]};
const state=()=>A.normalizeState({version:1,years:[2569],projects:[],reports:[],settings:{},contractRegistry:[record],contractors:[{id:'CTR-private',name:'ห้างหุ้นส่วนทดสอบ',aliases:['หจก. ทดสอบ']}]});
const preview=(s,rows)=>A.previewRegistryImport(s,rows,2569,'DOH',true);
const apply=(s,rows,decision={},actions={0:'overwrite'})=>A.applyRegistryImport(s,preview(s,rows),actions,decision);
const row=(name,contract='010/2569')=>({...record,id:'',projectId:'',sourceId:'',contract,contractorRaw:name,contractorId:'',extensions:undefined,segments:undefined});

test('human CSV is a canonical-name flat roundtrip; official codes and omitted data survive',()=>{
 const s=state();const out=A.registryCSV(A.registryHumanRows(s,[s.contractRegistry[0]]),A.registryHumanColumns);
 assert.match(out,/"ID Code"/);assert.match(out,/"000021"/);assert.match(out,/"ห้างหุ้นส่วนทดสอบ"/);
 assert.doesNotMatch(out,/REG-private|PROJ-private|CTR-private|EXT-private|SECTION-private|workspace_id|ชื่อเรียกอื่น JSON/);
 const rows=A.parseRegistryCSV(out);assert.equal(rows[0].sourceProfile,'pn-human');
 const r=apply(s,rows).state.contractRegistry[0];
 assert.equal(r.id,record.id);assert.equal(r.contractorRaw,record.contractorRaw);assert.equal(r.end,record.end);
 assert.deepEqual(r.extensions,s.contractRegistry[0].extensions);assert.deepEqual(r.segments,s.contractRegistry[0].segments);
 assert.equal(apply(s,rows).state.contractRegistry.length,1);
 // Existing institutional archive/interchange writer stays unchanged.
 assert.match(A.registryCSV(A.registryExportRows(s,[s.contractRegistry[0]])),/REG-private|PROJ-private/);
});
test('contradictory and non-unique business keys never update another contract',()=>{
 const s=state();const a={...record,id:'REG-another',sourceId:'000022',contract:'002/2569'};
 s.contractRegistry.push(a);
 const conflict=preview(s,[{...row('หจก.ทดสอบ',a.contract),sourceId:record.sourceId}])[0];
 assert.match(conflict.errors.join(' '),/คนละรายการ/);
 const duplicate=preview({...s,contractRegistry:[...s.contractRegistry,{...a,id:'REG-also'}]},[{...row('หจก.ทดสอบ',a.contract),sourceId:a.sourceId}])[0];
 assert.match(duplicate.errors.join(' '),/หลายสัญญา/);
 const wrong=preview(s,[{...row('หจก.ทดสอบ'),workspaceId:'foreign'}])[0];
 assert.ok(wrong.errors.length);
});
test('verified names and aliases link without auto-creating or rewriting the master',()=>{
 const s=state(),alias=apply(s,[row('หจก.ทดสอบ')]).state;
 assert.equal(alias.contractRegistry.at(-1).contractorId,'CTR-private');
 const unknown={...row('ห้างหุ้นส่วนทดศอบ'),contractorCanonicalName:'Poison',contractorAliases:'["BAD"]',contractorId:'CTR-private'};
 const prior=structuredClone(s);
 assert.throws(()=>apply(s,[unknown]),/เลือกผู้รับจ้างในทะเบียนหรือข้าม/);
 assert.equal(apply(s,[unknown],{}, {0:'skip'}).skipped,1);
 assert.deepEqual(s,prior);
 const chosen=apply(s,[unknown],{0:{id:'CTR-private'}}).state;
 assert.deepEqual(chosen.contractors,s.contractors);
 assert.equal(chosen.contractRegistry.at(-1).contractorId,'CTR-private');
 assert.equal(chosen.contractRegistry.at(-1).contractorRaw,unknown.contractorRaw);
 assert.equal(chosen.contractRegistry.at(-1).contractorCanonicalName,undefined);
});
test('legal abbreviations compare only the same entity type; an incumbent cannot be replaced automatically',()=>{
 const s=state();
 s.contractors.push({id:'CTR-company',name:'บริษัท ทดสอบ จำกัด'},{id:'CTR-partner',name:'ห้างหุ้นส่วนจำกัด ตัวอย่าง'},{id:'CTR-listed',name:'บริษัท ทดสอบ จำกัด (มหาชน)'});
 for(const [raw,id] of [['บจก. ทดสอบ','CTR-company'],['หจก. ตัวอย่าง','CTR-partner'],['บมจ. ทดสอบ','CTR-listed']]){
  assert.equal(A.registryImportContractorMatch(s,raw).automatic?.id,id);
 }
 assert.equal(A.registryImportContractorMatch(s,'ทดสอบ').automatic,null);
 const update={...s.contractRegistry[0],contractorRaw:'บจก. ทดสอบ'};
 assert.throws(()=>apply(s,[update]),/เลือกผู้รับจ้างในทะเบียนหรือข้าม/);
 assert.equal(apply(s,[update],{0:{id:'CTR-company'}}).state.contractRegistry[0].contractorId,'CTR-company');
 assert.equal(apply(s,[{...update,contractorRaw:''}]).state.contractRegistry[0].contractorId,'CTR-private');
 assert.equal(apply(s,[{...update,contractorRaw:''}]).state.contractRegistry[0].contractorRaw,s.contractRegistry[0].contractorRaw);
});
test('ambiguity requires explicit choice or skip; learning needs opt-in and rejects collisions',()=>{
 const s=state();s.contractors.push({id:'CTR-second',name:'รายอื่น',aliases:['หจก.ทดสอบ'],needsNameReview:true});
 const incoming=[row('หจก.ทดสอบ')];
 assert.throws(()=>apply(s,incoming),/หลายราย/);
 assert.equal(apply(s,incoming,{}, {0:'skip'}).skipped,1);
 assert.throws(()=>apply(s,incoming,{0:{id:'CTR-private',remember:true}}),/บันทึกชื่อเรียกนี้/);
 assert.equal(apply(s,incoming,{0:{id:'CTR-private'}}).state.contractRegistry.at(-1).contractorId,'CTR-private');
 const novel=[row('นามสะกดใหม่')];
 const no=apply(s,novel,{0:{id:'CTR-private'}}).state;
 assert.equal(A.registryImportContractorMatch(no,'นามสะกดใหม่').exact.length,0);
 const yes=apply(s,novel,{0:{id:'CTR-private',remember:true}}).state;
 assert.equal(A.registryImportContractorMatch(yes,'นามสะกดใหม่').exact[0].id,'CTR-private');
});

test('stale selections and newly ambiguous auto-matches fail without changing contracts or masters',()=>{
 const s=state(),rows=[row('หจก.ทดสอบ')],p=preview(s,rows),stale=structuredClone(s);
 stale.contractors[0].archived=true;
 const copy=structuredClone(stale);
 assert.throws(()=>A.applyRegistryImport(stale,p,{0:'overwrite'},{0:{id:'CTR-private'}}),/รายชื่อผู้รับจ้างเปลี่ยนแล้ว/);
 assert.deepEqual(stale,copy);
 stale.contractors[0].archived=false;
 stale.contractors.push({id:'CTR-duplicate',name:'หจก.ทดสอบ'});
 assert.throws(()=>A.applyRegistryImport(stale,p,{0:'overwrite'},{}),/หลายราย/);
});
