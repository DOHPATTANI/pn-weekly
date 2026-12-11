import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createEdgeCsvHandler} from './pn-owner-csv-edge.mjs';
import {buildVisibleHighwaySegmentsCsv} from '../../src/highway-import.js';
const {PGlite}=await import(process.env.PGLITE_ENTRY||'@electric-sql/pglite');
const sql=await Promise.all([
 '../../supabase/migrations/20261208112158_highway_registry.sql',
 '../../supabase/migrations/20261208130338_highway_phase2.sql',
 'phase2-confirm-draft.sql','registry-confirm-draft.sql','owner-csv-plan-store.sql','pn-owner-csv-service.sql','manual-phase2-draft.sql'
].map(f=>readFile(new URL(f,import.meta.url),'utf8')));
const db=new PGlite();
await db.exec('create role anon;create role authenticated;create role service_role;');
for(const s of sql)await db.exec(s);
const projectRef='iiuearxdsbilcpsfzhyp',origin='https://weekly.example',token='M'.repeat(43);
const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),v=>v.toString(16).padStart(2,'0')).join('');
await db.query("insert into pn_csv_review_draft.invite(digest,expires_at) values($1,clock_timestamp()+interval '5 minutes')",[digest]);
await db.exec("insert into doh_highway_routes(id,route_code,official_name) values('r','0042','Fixture'); insert into doh_highway_control_sections(id,route_id,section_code,section_name,km_start_m,km_end_m) values('s','r','0201','Fixture',69000,90000),('different','r','0202','Fixture 2',90000,100000); insert into doh_highway_pavement_segments(id,section_id,survey_year,surface_type,width_m,km_start_m,km_end_m) values('p','s',2569,'AC',13,70000,70100); insert into doh_highway_row_segments(id,section_id,km_start_m,km_end_m,row_width_left_m,row_width_right_m) values('w','s',70000,70100,8,12);");
const rpcKeys={pn2_owner_csv_authorize:['p_digest'],pn2_owner_csv_snapshot:['p_digest','p_part','p_section'],pn2_owner_csv_issue_review:['p_digest','p_review_digest','p_kind','p_section','p_file_name','p_file_hash','p_payload'],pn2_owner_csv_apply_review:['p_digest','p_review_digest']};
const handler=createEdgeCsvHandler({projectRef,origin,rpc:async(name,args)=>{
 const out=await db.query('select public.'+name+'('+rpcKeys[name].map((k,i)=>'$'+(i+1)).join(',')+') as x',rpcKeys[name].map(k=>k==='p_payload'?JSON.stringify(args[k]):args[k]));
 return out.rows[0].x;
}});
const isReady=async()=> (await db.query('select public.pn2_roadnet_readonly_release_compatibility() j')).rows[0].j.read_only_ready;
for(const f of ['pavement-roadnet-v2-baseline.fixture.sql','pavement-roadnet-v2.sql','pavement-roadnet-v2-bindings.sql','row-archive-v1.sql'])
 await db.exec(await readFile(new URL(f,import.meta.url),'utf8'));
assert.equal(await isReady(),true);
const call=async(endpoint,body,auth=token)=>{
 const r=await handler(new Request(origin+'/roadnet/csv/'+endpoint,{method:'POST',headers:{origin,authorization:'Bearer '+auth,'content-type':'application/json'},body:JSON.stringify(body)}));return {status:r.status,data:await r.json()};
};
await db.exec(`insert into public.doh_highway_import_batches(id,kind,file_name,file_sha256,status)
 values('fixture-import','pavement_xml','fixture.csv',repeat('a',64),'committed');
 update public.doh_highway_pavement_segments set source_batch_id='fixture-import' where id='p';`);
await db.query("insert into public.doh_highway_import_rows(batch_id,row_no,target_id,normalized) values('fixture-import',1,'p',$1::jsonb)",[JSON.stringify({
 section_id:'s',km_start_m:70000,km_end_m:70100,survey_year:2569,side:'both',lane:'all',lanes_left:1,lanes_right:1,
 province_name:'ปัตตานี',amphoe_name:'โคกโพธิ์',tambon_name:'โคกโพธิ์',median_width_m:1.2,note:'private'
})]);
const values={km_start_m:'89+919',km_end_m:'90+000',survey_year:2569,lanes_left:1,lanes_right:0,
 surface_type:'AC.',province_name:'ปัตตานี',amphoe_name:'หนองจิก',tambon_name:'บางเขา',eq:'ไม่มี',
 median_width_m:0, note:'private fixture only',lane_details:[{lane:'L1',surface_type:'AC.',shoulder_type:'ลาดยาง'}]};
const request=(segmentId,action,patch,sectionId='s',auth=token)=>call('review',{kind:'manual',dataset:'pavement',segmentId,sectionId,action,...(['form-review','form-remove'].includes(action)?{patch}:{})},auth);
const reviewed=(segment,values,expected,section)=>request(segment,'form-review',{values,expected},section);
const confirm=reviewToken=>call('confirm',{reviewToken});
const oldRecord=(await request('p','form-load')).data.manualRecord;
assert.equal(oldRecord.fields.tambon_name,'โคกโพธิ์');
assert.equal(oldRecord.fields.median_width_m,1.2);
const oldChange=await reviewed('p',{...oldRecord.fields,tambon_name:null,median_width_m:0},oldRecord.expected);
assert.deepEqual((await confirm(oldChange.data.reviewToken)).data,{status:'saved',committed:1});
const editedOld=(await request('p','form-load')).data.manualRecord;
assert.equal(editedOld.fields.tambon_name,null);
assert.equal(editedOld.fields.median_width_m,0);

const loaded=await request('','form-load');
assert.deepEqual(loaded.data.manualRecord.bounds,{km_start_m:69000,km_end_m:90000});
assert.equal((await request('','form-load',null,'s','Z'.repeat(43))).status,403);
assert.equal((await reviewed('',{...values,km_end_m:'90+001'},null)).data.reviewToken,null);
const start=(await reviewed('',values,null)).data;
assert.ok(start.reviewToken,JSON.stringify(start));
const pre=await db.query('select count(*)::int c from public.doh_highway_pavement_segments');
assert.equal(pre.rows[0].c,1);
assert.deepEqual((await confirm(start.reviewToken)).data,{status:'saved',committed:1});
assert.equal((await confirm(start.reviewToken)).status,409);
const core=(await db.query("select id,km_start_m,km_end_m,geometry,side from public.doh_highway_pavement_segments where km_start_m=89919")).rows[0];
assert.equal(core.geometry,null);assert.equal(core.side,'both');
const record=(await request(core.id,'form-load')).data.manualRecord;
assert.equal(record.fields.lane_details[0].shoulder_type,'ลาดยาง');
const future=(await reviewed(core.id,{...values,km_start_m:'89+918',lane_details:[{lane:'L1',surface_type:'Conc.'}]},record.expected)).data;
assert.ok(future.reviewToken,JSON.stringify(future));
assert.deepEqual((await confirm(future.reviewToken)).data,{status:'saved',committed:1});
assert.equal((await reviewed(core.id,values,record.expected)).data.reviewToken,null);
assert.equal((await request(core.id,'form-load',null,'different')).data.reviewToken,null);
assert.equal((await reviewed('',values,null)).data.reviewToken,null);
await db.exec('set role anon');
const pub=(await db.query("select public.pn2_highway_list_segments('s','pavement',2569) j")).rows[0].j;
const result=pub.segments.find(r=>r.id===core.id);assert.equal(result.km_start_m,89918);assert.equal(result.distance_km,.082);assert.equal(result.two_lane_distance_km,.041);
assert.equal(result.tambon_name,'บางเขา');assert.equal(result.median_width_m,0);assert.equal(result.lanes_left,1);
assert.deepEqual(result.lane_details,[{lane:'L1',surface_type:'Conc.'}]);
for(const k of ['note','raw','normalized','roadnet_source','source_batch_id'])assert.ok(!(k in result));
await assert.rejects(db.query("select source from pn_csv_review_draft.pavement_source"),/permission denied/);
assert.equal(await isReady(),true);await db.exec('reset role');
const stored=(await db.query("select source from pn_csv_review_draft.pavement_source where segment_id=$1",[core.id])).rows[0].source;
assert.equal(stored.lane_details[0].surface_type,'Conc.');
assert.equal((await db.query("select count(*)::int n from public.doh_highway_audit_log where action='owner_manual_pavement_form'")).rows[0].n,3);
const current=(await request(core.id,'form-load')).data.manualRecord;
const wrong=(await request(core.id,'form-remove',{expected:current.expected},'different')).data;
assert.equal(wrong.reviewToken,null);
const staleRemove=(await request(core.id,'form-remove',{expected:record.expected})).data;
assert.equal(staleRemove.reviewToken,null);
const removal=(await request(core.id,'form-remove',{expected:current.expected})).data;
assert.ok(removal.reviewToken);
assert.deepEqual((await db.query("select is_active from public.doh_highway_pavement_segments where id=$1",[core.id])).rows,[{is_active:true}]);
assert.deepEqual((await confirm(removal.reviewToken)).data,{status:'saved',committed:1});
assert.equal((await confirm(removal.reviewToken)).status,409);
assert.deepEqual((await db.query("select is_active from public.doh_highway_pavement_segments where id=$1",[core.id])).rows,[{is_active:false}]);
assert.deepEqual((await db.query("select source from pn_csv_review_draft.pavement_source where segment_id=$1",[core.id])).rows,[{source:stored}]);
assert.equal((await db.query("select count(*)::int n from public.doh_highway_audit_log where action='owner_archive_pavement_form'")).rows[0].n,1);
assert.equal((await db.query("select public.pn2_highway_list_segments('s','pavement',2569) j")).rows[0].j.segments.some(x=>x.id===core.id),false);
assert.equal(await isReady(),true);

console.log('PASS Edge + isolated PostgreSQL: create/edit/reopen, reviewed tokens, derived metrics, privacy, clean public read contract.');

// Round-trip the exact visible CSV format through the existing actor-scoped Edge and isolated database.
try {
const visible=async kind=>{
 assert.ok(kind==='pavement'||kind==='row');
 const sql=kind==='pavement'?"select public.pn2_highway_list_segments('s','pavement',2569) j":"select public.pn2_highway_list_segments('s','row',null) j";
 const reply=(await db.query(sql)).rows[0].j;
 assert.ok(Array.isArray(reply?.segments));
 return reply.segments;
};
const pavedBefore=await visible('pavement');
const originalPaved=pavedBefore.find(x=>x.id==='p');
assert.ok(originalPaved);
const exported=buildVisibleHighwaySegmentsCsv(pavedBefore,'pavement');
const modified=exported+'0042,0201,85+000,85+100,100,both,2569,all,AC.,6.50\r\n';
const pavImport=await call('review',{kind:'pavement',sectionId:'s',surveyYear:2569,fileName:'roundtrip-pavement.csv',csv:modified});
assert.ok(pavImport.data.reviewToken,JSON.stringify(pavImport.data));
assert.equal((await visible('pavement')).some(x=>x.km_start_m===85000),false);
assert.deepEqual((await confirm(pavImport.data.reviewToken)).data,{status:'saved',committed:1});
const importedPaved=(await visible('pavement')).find(x=>x.km_start_m===85000);
assert.equal(importedPaved.width_m,6.5);
assert.deepEqual((await visible('pavement')).find(x=>x.id==='p'),originalPaved);
const importedForm=(await request(importedPaved.id,'form-load')).data.manualRecord;
const editPaved=await reviewed(importedPaved.id,{...importedForm.fields,km_start_m:'85+000',km_end_m:'85+100',lanes_left:1,lanes_right:1,width_m:8},importedForm.expected);
assert.ok(editPaved.data.reviewToken,JSON.stringify(editPaved.data));
assert.deepEqual((await confirm(editPaved.data.reviewToken)).data,{status:'saved',committed:1});
assert.equal((await visible('pavement')).find(x=>x.id===importedPaved.id).width_m,8);
const editedImport=(await request(importedPaved.id,'form-load')).data.manualRecord;
const archiveSample=await request(importedPaved.id,'form-remove',{expected:editedImport.expected});
assert.ok(archiveSample.data.reviewToken,JSON.stringify(archiveSample.data));
assert.ok((await visible('pavement')).find(x=>x.id===importedPaved.id));
assert.deepEqual((await confirm(archiveSample.data.reviewToken)).data,{status:'saved',committed:1});
assert.equal((await visible('pavement')).some(x=>x.id===importedPaved.id),false);
assert.deepEqual((await visible('pavement')).find(x=>x.id==='p'),originalPaved);

const rowsBefore=await visible('row');
const originalRow=rowsBefore.find(x=>x.id==='w');
assert.ok(originalRow);
const rowCsv=buildVisibleHighwaySegmentsCsv(rowsBefore,'row')+'0042,0201,85+020,85+090,70,both,9,12,\r\n';
const rowImport=await call('review',{kind:'row',sectionId:'s',fileName:'roundtrip-row.csv',csv:rowCsv});
assert.ok(rowImport.data.reviewToken,JSON.stringify(rowImport.data));
assert.deepEqual((await confirm(rowImport.data.reviewToken)).data,{status:'saved',committed:1});
const importedRow=(await visible('row')).find(x=>x.km_start_m===85020);
assert.equal(importedRow.row_width_left_m,9);
assert.deepEqual((await visible('row')).find(x=>x.id==='w'),originalRow);
const rowEdit=await call('review',{kind:'manual',dataset:'row',sectionId:'s',segmentId:importedRow.id,action:'review',patch:{row_width_left_m:10}});
assert.ok(rowEdit.data.reviewToken,JSON.stringify(rowEdit.data));
assert.deepEqual((await confirm(rowEdit.data.reviewToken)).data,{status:'saved',committed:1});
assert.equal((await visible('row')).find(x=>x.id===importedRow.id).row_width_left_m,10);
assert.deepEqual((await visible('row')).find(x=>x.id==='w'),originalRow);
// A removed ROW record must belong to the exact section and revision, and retain its data.
const rowReq=(action,sectionId='s',patch,auth=token)=>call('review',{kind:'manual',dataset:'row',sectionId,segmentId:importedRow.id,action,...(patch?{patch}:{})},auth);
assert.equal((await rowReq('form-load','s',undefined,'Z'.repeat(43))).status,403);
assert.equal((await rowReq('form-load','different')).data.reviewToken,null);
let rowExpected=(await rowReq('form-load')).data.manualRecord.expected;
assert.equal((await rowReq('form-remove','different',{expected:rowExpected})).data.reviewToken,null);
const oldRowPlan=await rowReq('form-remove','s',{expected:rowExpected});
assert.ok(oldRowPlan.data.reviewToken,JSON.stringify(oldRowPlan.data));
assert.ok((await visible('row')).some(x=>x.id===importedRow.id));
await db.query("update public.doh_highway_row_segments set updated_at=clock_timestamp()+interval '1 second' where id=$1",[importedRow.id]);
assert.deepEqual((await confirm(oldRowPlan.data.reviewToken)).data,{status:'stale'});
assert.ok((await visible('row')).some(x=>x.id===importedRow.id));
rowExpected=(await rowReq('form-load')).data.manualRecord.expected;
const reviewedRowArchive=await rowReq('form-remove','s',{expected:rowExpected});
assert.ok(reviewedRowArchive.data.reviewToken,JSON.stringify(reviewedRowArchive.data));
assert.deepEqual((await confirm(reviewedRowArchive.data.reviewToken)).data,{status:'saved',committed:1});
assert.equal((await visible('row')).some(x=>x.id===importedRow.id),false);
assert.deepEqual((await visible('row')).find(x=>x.id==='w'),originalRow);
assert.equal((await db.query("select is_active,row_width_left_m from public.doh_highway_row_segments where id=$1",[importedRow.id])).rows[0].is_active,false);
assert.equal((await db.query("select count(*)::int n from public.doh_highway_audit_log where action='owner_archive_row_form'")).rows[0].n,1);
assert.equal((await confirm(reviewedRowArchive.data.reviewToken)).status,409);
assert.equal(await isReady(),true);
console.log('Scoped right-of-way archive passed: exact record, stale recheck, replay denied, original unchanged, record retained.');
} catch(error){ throw new Error('CSV round-trip fixture: '+String(error?.message??error)); }

await db.close();
