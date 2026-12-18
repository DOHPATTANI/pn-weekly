import assert from 'node:assert/strict';
import test from 'node:test';
import * as A from '../app.js';

const start='2026-01-01',end='2026-04-01',sourceId='000012',year=2569,funding='DOH';
const first={routeNumber:'0042',controlSection:'0201',sectionName:'QA first',kmStart:'000+100',kmEnd:'000+200',direction:'LT',routeNote:'QA left note',workExtent:'coverage',highwaySectionId:'SECTION-private',highwayRouteId:'ROUTE-private',highwaySectionLabel:'Private label',highwayLinkedAt:'2026-09-03T00:00:00Z'};
const second={...Object.fromEntries(Object.keys(first).slice(0,7).map(k=>[k,first[k]])),controlSection:'0202',sectionName:'QA second',kmStart:'000+200',kmEnd:'000+300',direction:'RT',routeNote:'QA right note'};
const base={contract:'099/2569',title:'Synthetic registry roundtrip',sourceId,year,funding,start,end,duration:90,workCode:'00123',contractorRaw:'บจก. ทดสอบ',contractorId:'CTR-private',actualCost:17,paymentMonth:'2026-03',deliveryDate:'2026-02-01',acceptanceDate:'2026-02-04',note:'QA keep note'};
const prior={...base,...Object.fromEntries(Object.keys(first).slice(0,5).map(k=>[k,first[k]])),id:'REG-private',projectId:'P-RIGHT',segments:[first,second],committeeIds:['PERSON-private'],supervisorIds:[]};
const state=(rows=[prior],projects=[{...base,id:'P-WRONG'},{...base,id:'P-RIGHT',registryId:prior.id}])=>A.normalizeState({version:1,years:[year],projects,settings:{},reports:[],contractRegistry:rows,contractors:[{id:'CTR-private',name:'บริษัท ทดสอบ จำกัด',aliases:['บจก. ทดสอบ']}],supervisors:[{id:'PERSON-private',name:'Synthetic person'}]});
const text=(s,records=s.contractRegistry)=>A.registryCSV(A.registrySystemRows(s,records),A.registrySystemColumns);
const preview=(s,files)=>A.previewRegistryImport(s,files,year,funding,true);
const apply=(s,files,choices={0:'overwrite'})=>A.applyRegistryImport(s,preview(s,files),choices,{});
const parse=file=>A.parseRegistryCSV(file,true);

test('System CSV emits 32 business headings and preserves a multi-span, exact/month-only and existing links',()=>{
 const s=state(),csv=text(s),header=csv.split('\r\n')[0];
 assert.equal(A.registrySystemColumns.length,32);
 for(const title of ['"ชื่อตอน"','"รหัสตอนควบคุม"','"ช่วงทาง JSON"','"เดือน/ปีเบิกจ่ายจากต้นฉบับ"','"วันที่เบิกเงินงวดสุดท้าย"'])assert.ok(header.includes(title));
 assert.doesNotMatch(csv,/SECTION-private|ROUTE-private|REG-private|CTR-private|PERSON-private|workspace_id|highwayLinkedAt|workExtent/);
 const [row]=parse(csv);
 assert.equal(row.sourceId,sourceId);assert.equal(row.workCode,'00123');assert.equal(row.contractorRaw,'บริษัท ทดสอบ จำกัด');
 assert.equal(row.paymentMonth,'2026-03');assert.equal(row.finalPaymentDate,'');assert.equal(row.routeNumber,'');
 assert.deepEqual(row.segments.map(x=>[x.routeNumber,x.controlSection,x.direction,x.routeNote]),[['0042','0201','LT','QA left note'],['0042','0202','RT','QA right note']]);
 const baseline=structuredClone(s),p=preview(s,[row]);
 assert.equal(p[0].duplicateId,'REG-private');assert.deepEqual(p[0].errors,[]);assert.equal(p[0].importRoadSegments,undefined);
 const result=apply(s,[row]);assert.equal(result.unchanged,1);assert.deepEqual(result.state.contractRegistry[0],s.contractRegistry[0]);assert.deepEqual(s,baseline);
 const fresh=apply({...state([]),contractRegistry:[]},[row]).state.contractRegistry[0];
 assert.equal(fresh.projectId,'');assert.equal(fresh.contractorId,'CTR-private');assert.equal(fresh.paymentMonth,'2026-03');assert.ok(!fresh.finalPaymentDate);
 assert.equal(fresh.segments.length,2);assert.ok(fresh.segments.every(x=>!x.highwaySectionId));assert.equal(fresh.committeeIds,undefined);
 const exact=state([{...prior,finalPaymentDate:'2026-03-01',segments:[first]}]);
 const [one]=parse(text(exact));assert.equal(one.finalPaymentDate,'2026-03-01');assert.equal(one.routeNumber,'0042');assert.equal(one.controlSection,'0201');assert.equal(one.direction,'LT');assert.equal(one.routeNote,'QA left note');assert.equal(one.segments,'');
 assert.equal(apply(exact,[one]).unchanged,1);
});

test('legacy system aliases accept blanks and keep multi-span arrays; ambiguous flat edits never shorten them',()=>{
 const s=state(),columns=[...A.registryHumanColumns.map(([k,label])=>[k,({actualCost:'ค่าก่อสร้างจริง(บาท)',contractorRaw:'ผู้ดำเนินการ (รอจับคู่)',sourceId:'รหัสโครงการต้นฉบับ'})[k]||label]),['paymentMonth','paymentMonth']];
 const [legacy]=parse(A.registryCSV([{...prior,note:'',contractorRaw:'',finalPaymentDate:''}],columns));
 assert.equal(legacy.actualCost,17);assert.equal(legacy.sourceId,sourceId);assert.equal(legacy.sectionName,'QA first');
 const result=apply(s,[legacy]);assert.equal(result.unchanged,1);assert.deepEqual(result.state.contractRegistry[0],s.contractRegistry[0]);
 const changed={...legacy,kmEnd:'000+500'};
 assert.match(preview(s,[changed])[0].errors.join(' '),/หลายช่วงทาง/);
 assert.throws(()=>apply(s,[changed]),/หลายช่วงทาง/);
 assert.equal(apply(s,[changed],{0:'skip'}).skipped,1);
 assert.throws(()=>parse(A.registryCSV([prior],[...columns,['controlSection','รหัสตอนควบคุม']])),/คอลัมน์ข้อมูลซ้ำ/);
});

test('foreign submitted IDs, payment claims and structured fields are not write authority',()=>{
 const s=state(),[row]=parse(text(s));
 row.id='REG-other';row.projectId='P-WRONG';row.committeeIds=['PERSON-other'];row.supervisorIds=['PERSON-other'];
 row.payment='เบิกจ่ายแล้ว';row.segments[0].highwaySectionId='SECTION-forged';row.segments[0].workExtent='forged';
 const r=apply(s,[row]).state.contractRegistry[0];
 assert.equal(r.projectId,'P-RIGHT');assert.equal(r.id,'REG-private');assert.deepEqual(r.committeeIds,['PERSON-private']);
 assert.equal(r.segments[0].highwaySectionId,'SECTION-private');assert.equal(r.segments[0].workExtent,'coverage');assert.notEqual(r.payment,'เบิกจ่ายแล้ว');
 for(const bad of [{...row,sourceId:'000013'},{...row,workspaceId:'wrong'},{...row,routeNumber:'0099'}])assert.ok(preview(s,[bad])[0].errors.length);
 assert.match(preview(s,[row,row])[1].errors.join(' '),/ซ้ำภายในไฟล์/);
 const existing=[{...prior,id:'REG-other',contract:'100/2569',sourceId:'000013'},prior];
 assert.match(preview(state(existing),[{...row,sourceId:'000013'}])[0].errors.join(' '),/คนละรายการ|ไม่ตรงกับสัญญาเดิม/);
 const safe=apply({...state([], [{...base,id:'ONLY'}]),contractRegistry:[]},[row]).state.contractRegistry[0];
 assert.equal(safe.projectId,'ONLY');assert.ok(safe.segments.every(x=>!x.highwaySectionId));
});

test('structured blanks preserve side and notes on unique spans; twins cannot borrow them',()=>{
 const s=state(),[row]=parse(text(s));
 row.segments=row.segments.map(({direction,routeNote,...span})=>span);
 const same=apply(s,[row]);
 assert.equal(same.unchanged,1);
 assert.deepEqual(same.state.contractRegistry[0].segments,s.contractRegistry[0].segments);
 row.segments[0].routeNote='Intentional replacement';
 const changed=apply(s,[row]);
 assert.deepEqual(changed.state.contractRegistry[0].segments.map(x=>[x.direction,x.routeNote]),[['LT','Intentional replacement'],['RT','QA right note']]);
 const twin={...second,direction:'LT',routeNote:'A different known side'};
 const twins=state([{...prior,segments:[second,twin]}]),[incoming]=parse(text(twins));
 incoming.segments=incoming.segments.map(({direction,routeNote,...span})=>span);
 assert.match(preview(twins,[incoming])[0].errors.join(' '),/รักษาฝั่งหรือหมายเหตุเดิมไม่ได้/);
 assert.throws(()=>apply(twins,[incoming]),/รักษาฝั่งหรือหมายเหตุเดิมไม่ได้/);
});

test('an unchanged ID Code cannot silently rename a contract at preview or apply',()=>{
 const s=state(),[row]=parse(text(s));
 const renumber={...row,contract:'103/2569'};
 assert.match(preview(s,[renumber])[0].errors.join(' '),/เลขสัญญาไม่ตรงกับทะเบียน/);
 assert.throws(()=>apply(s,[renumber]),/เลขสัญญาไม่ตรงกับทะเบียน/);
 const stale=preview(s,[row]);
 stale[0].record.contract=renumber.contract;
 assert.throws(()=>A.applyRegistryImport(s,stale,{0:'overwrite'},{}),/เลขสัญญาไม่ตรงกับสัญญาเดิม/);
 assert.equal(s.contractRegistry[0].projectId,'P-RIGHT');
});

test('a legacy no-op preserves missing versus empty Weekly links and existing audit shape',()=>{
 for(const value of [undefined,'']){
  const absent={...prior,updatedAt:'2026-12-15T00:00:00Z',dataChange:{kind:'new',source:'QA',at:'2026-12-15T00:00:00Z',changes:[]}};
  if(value===undefined)delete absent.projectId;else absent.projectId=value;
  const s=state([absent],[]);
  const [old]=parse(A.registryCSV(A.registryHumanRows(s,s.contractRegistry),A.registryHumanColumns));
  const result=apply(s,[old]);
  assert.equal(result.unchanged,1);
  assert.deepEqual(result.state.contractRegistry[0],s.contractRegistry[0]);
  const withWeekly={...s,projects:[{...base,id:'COMPETING-NATURAL'}]};
  const preserved=apply(withWeekly,[old]).state.contractRegistry[0];
  assert.equal(Object.hasOwn(preserved,'projectId'),value!==undefined);
  assert.deepEqual(preserved,withWeekly.contractRegistry[0]);
 }
});
