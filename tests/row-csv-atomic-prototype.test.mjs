import { PGlite } from '@electric-sql/pglite';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { planRightOfWayCsvGeometryPreview } from './fixtures/row-csv-geometry-planner.mjs';
import { makeRowCsvConfirmationFixture,makeDurableRowCsvConfirmationFixture } from './fixtures/row-csv-confirmation-adapter.mjs';
import { installPGliteSupabaseFixture } from './pglite-supabase-fixture.mjs';

const db = new PGlite();
const migrationNames = [
  '20261208112158_highway_registry.sql',
  '20261208130338_highway_phase2.sql',
  '20261212101000_highway_segment_open_writes.sql',
  '20261213192249_highway_row_stored_distance.sql',
];
const baseAt='2026-12-11 07:30:00+00';
const fixed={route_id:'routeA',section_id:'sectionA',route_code:'0043',network_owner_code:'DOH',
  section_code:'0302',expected_route_updated_at:baseAt,expected_section_updated_at:baseAt,expected_reference_revision:5};
const geom={type:'LineString', coordinates:[[101,6],[101.02,6.01]]};
const newGeom={type:'LineString', coordinates:[[101,6],[101.015,6.03]]};
const options=(changes={})=>({...fixed,action:'insert',side:'left',km_start_m:100,km_end_m:200,
  geometry_source:'supplied_geojson',geometry:newGeom,...changes});
const replace=(changes={})=>options({action:'replace',row_id:'old',expected_updated_at:baseAt,
  expected_geometry_revision:3,...changes});
const call=async(...items)=>(await db.query('select pn_row_csv_test.commit_rows($1::jsonb) as result',[JSON.stringify(items)])).rows[0].result;
const row=async(id)=>(await db.query('select to_jsonb(r) as d from public.doh_highway_row_segments r where id=$1',[id])).rows[0]?.d;
const audit=async()=>(await db.query('select action,entity_id,before_doc,after_doc from public.doh_highway_audit_log order by id')).rows;
const snapshot=async()=>(await db.query('select jsonb_agg(to_jsonb(r) order by id) as rows from public.doh_highway_row_segments r')).rows[0].rows;

before(async()=>{
  await installPGliteSupabaseFixture(db);
  for(const file of migrationNames) await db.exec(await readFile(new URL('../supabase/migrations/'+file,import.meta.url),'utf8'));
  await db.exec(await readFile(new URL('./fixtures/row-csv-atomic-prototype.sql',import.meta.url),'utf8'));
});
after(()=>db.close());
async function seed(){
  await db.exec('truncate pn_row_csv_test.preview_stage, public.doh_highway_audit_log, public.doh_highway_row_segments, public.doh_highway_pavement_segments, public.doh_highway_control_sections, public.doh_highway_routes restart identity;');
  await db.query("insert into public.doh_highway_routes(id,route_code,official_name,updated_at) values ('routeA','0043','Synthetic route A',$1),('routeB','0044','Synthetic route B',$1)",[baseAt]);
  await db.query("insert into public.doh_highway_control_sections (id,route_id,section_code,section_name,km_start_m,km_end_m,reference_geom,geometry_revision,km_direction_status,updated_at) values ('sectionA','routeA','0302','Section A',0,500,$1,5,'ascending',$2),('sectionB','routeB','0303','Section B',0,500,$1,6,'ascending',$2)",[JSON.stringify(geom),baseAt]);
  await db.query("insert into public.doh_highway_row_segments (id,section_id,side,km_start_m,km_end_m,geometry,geometry_revision,row_width_left_m,row_width_right_m,legal_reference,details,updated_at) values ('old','sectionA','left',100,200,$1,3,5,9,'legacy law',$2,$3)",[JSON.stringify(geom),JSON.stringify({row_width_m:17,legacy:'keep'}),baseAt]);
}

test('inserts only exact new grain, accepts adjacent same-side and overlapping opposite-side', async()=>{
  await seed();
  const [a,b]=await call(options({km_start_m:200,km_end_m:300,row_width_m:'51'}),options({side:'right'}));
  const x=await row(a.id), y=await row(b.id);
  assert.equal(x.distance_km,.1);
  assert.deepEqual(x.geometry,newGeom);
  assert.equal(x.details.row_width_m,51);
  assert.equal(x.row_width_left_m,null,'never infer width from the total');
  assert.equal(y.side,'right');
  assert.equal(y.geometry_revision,1);
  const history=await audit();
  assert.equal(history.length,2);
  assert.equal(history[0].action,'row_csv_geometry_insert');
  assert.equal(history[0].before_doc,null);
  assert.deepEqual(history[0].after_doc.geometry,newGeom);
  assert.equal(history[0].after_doc._row_csv_geometry.station_calibration_verified,false);
});

test('replaces only geometry and intended fields; preserves blank legacy values and full before/after audit', async()=>{
  await seed();
  const old=await row('old');
  const [{geometry_revision}]=await call(replace({row_width_left_m:' ',row_width_right_m:'',row_width_m:null,legal_reference:' '}));
  assert.equal(geometry_revision,4);
  const actual=await row('old');
  for(const field of ['section_id','km_start_m','km_end_m','side','row_width_left_m','row_width_right_m','legal_reference','details','created_at','source_batch_id']){
    assert.deepEqual(actual[field],old[field],field);
  }
  assert.deepEqual(actual.geometry,newGeom);
  const [entry]=await audit();
  assert.equal(entry.action,'row_csv_geometry_replace');
  assert.deepEqual(entry.before_doc,old);
  assert.deepEqual(entry.after_doc.geometry,newGeom);
  assert.equal(entry.after_doc.geometry_revision,4);
  await assert.rejects(call(replace()),/stale or changed immutable/);
  const [second]=await call(replace({expected_updated_at:actual.updated_at,expected_geometry_revision:4,row_width_left_m:'0'}));
  assert.equal(second.geometry_revision,4,'identical geometry does not bump revision');
  const updated=await row('old');
  assert.equal(updated.row_width_left_m,0);
  assert.equal(updated.details.row_width_m,17);
});

test('only accepts a fresh, direction-confirmed, exact full registered line; never derives partial geometry', async()=>{
  await seed();
  const full=options({side:'right',km_start_m:0,km_end_m:500,geometry_source:'registered_full_line',geometry:undefined});
  await assert.rejects(call({...full,km_end_m:400}),/exact ascending full/);
  await assert.rejects(call({...full,expected_reference_revision:4}),/stale.*section/);
  await assert.rejects(call({...full,geometry:newGeom}),/no supplied line/);
  await db.exec("update public.doh_highway_control_sections set km_direction_status='unconfirmed' where id='sectionA'");
  await assert.rejects(call(full),/exact ascending full/);
  await db.exec("update public.doh_highway_control_sections set km_direction_status='ascending', reference_geom=null where id='sectionA'");
  await assert.rejects(call(full),/invalid ROW LineString/);
  await db.query("update public.doh_highway_control_sections set reference_geom=$1::jsonb where id='sectionA'",[JSON.stringify(geom)]);
  const [{id}]=await call(full);
  assert.deepEqual((await row(id)).geometry,geom);
  assert.equal((await audit())[0].after_doc._row_csv_geometry.geometry_source,'registered_full_line');
});

test('rejects stale row and reference revisions, changed scope, route or section deactivation', async()=>{
  await seed();
  const before=await snapshot();
  for(const delta of [{expected_updated_at:undefined},{expected_geometry_revision:2},{expected_geometry_revision:undefined},
    {side:'right'},{km_end_m:199},{row_id:'missing'}]){
    await assert.rejects(call(replace(delta)),/stale or changed immutable/);
  }
  for(const delta of [{route_code:'0044'},{expected_route_updated_at:undefined},{network_owner_code:'notDOH'}]){
    await assert.rejects(call(replace(delta)),/stale or inactive ROW route/);
  }
  for(const delta of [{section_code:'0303'},{expected_section_updated_at:undefined},{expected_reference_revision:undefined},{km_end_m:501}]){
    await assert.rejects(call(replace(delta)),/stale.*section/);
  }
  await db.exec("update public.doh_highway_routes set is_active=false where id='routeA'");
  await assert.rejects(call(replace()),/stale or inactive ROW route/);
  await db.exec("update public.doh_highway_routes set is_active=true where id='routeA'; update public.doh_highway_control_sections set is_active=false where id='sectionA'");
  await assert.rejects(call(replace()),/stale.*section/);
  assert.deepEqual(await snapshot(),before);
  assert.deepEqual(await audit(),[]);
});

test('rolls back every prior row and audit if a later claim duplicates, conflicts or contains bad geometry', async()=>{
  await seed();
  const before=await snapshot();
  const valid=options({side:'right',km_start_m:100,km_end_m:220});
  await assert.rejects(call(valid,valid),/duplicate ROW claim/);
  await assert.rejects(call(replace(),replace()),/duplicate ROW claim/);
  await assert.rejects(call(valid,options({side:'both',km_start_m:201,km_end_m:300})),/overlapping or ambiguous/);
  await assert.rejects(call(valid,options({side:'both'})),/overlapping or ambiguous/);
  for(const invalid of [null,{}, {type:'LineString',coordinates:[[6,181],[101,6]]},
    {type:'LineString',coordinates:[[101,6],[101,6]]},{type:'LineString',coordinates:[[101,'6'],[102,6]]}]){
    await assert.rejects(call(valid,options({side:'right',km_start_m:220,km_end_m:300,geometry:invalid})),/invalid ROW|degenerate ROW/);
  }
  assert.deepEqual(await snapshot(),before);
  assert.deepEqual(await audit(),[]);
});


test('acquires both existing workspace transaction locks and releases them on rollback', async()=>{
  await seed();
  const before=await snapshot();
  const key='00000000-0000-0000-0000-000000000001';
  const owned=async()=>(await db.query("with keys as (select hashtextextended($1||suffix,0) as k from unnest(array[':highway',':highway_p2']) as n(suffix)) select count(*)::int as n from pg_locks p join keys on p.classid::bigint=((keys.k>>32)&4294967295) and p.objid::bigint=(keys.k&4294967295) where p.locktype='advisory' and p.objsubid=1 and p.granted and p.pid=pg_backend_pid()",[key])).rows[0].n;
  assert.equal(await owned(),0);
  await db.exec('begin');
  try{
    await call(options({side:'right'}));
    assert.equal(await owned(),2);
    assert.equal((await audit()).length,1);
  } finally {await db.exec('rollback');}
  assert.equal(await owned(),0);
  assert.deepEqual(await snapshot(),before);
  assert.deepEqual(await audit(),[]);
});

test('remap requires explicit old stations and a new line, preserves the record ID and audits both ranges', async()=>{
 await seed();
 const initial=await row('old');
 const payload=replace({action:'remap',km_start_m:150,km_end_m:250,previous_km_start_m:100,previous_km_end_m:200});
 for(const edit of [{previous_km_end_m:undefined},{previous_km_end_m:199},{geometry_source:'preserve_existing',geometry:undefined},{side:'right'}]){
  await assert.rejects(call({...payload,...edit}),/explicit previous|immutable|distinct verified/);
  assert.deepEqual(await row('old'),initial);
 }
 const [{id,geometry_revision}]=await call(payload);
 assert.equal(id,'old');assert.equal(geometry_revision,4);
 const result=await row(id);
 assert.equal(result.km_start_m,150);assert.equal(result.km_end_m,250);
 assert.deepEqual(result.geometry,newGeom);
 assert.equal(result.row_width_left_m,initial.row_width_left_m);
 const [entry]=await audit();
 assert.equal(entry.action,'row_csv_geometry_remap');
 assert.equal(entry.before_doc.km_start_m,100);assert.equal(entry.after_doc.km_start_m,150);
 await assert.rejects(call(payload),/stale/);
});

test('a field-only correction explicitly preserves old geometry and revision',async()=>{
 await seed();
 const old=await row('old');
 await assert.rejects(call(options({side:'right',geometry_source:'preserve_existing',geometry:undefined})),/keep-line action/);
 const [res]=await call(replace({geometry_source:'preserve_existing',geometry:undefined,row_width_right_m:'12'}));
 const newer=await row(res.id);
 assert.equal(newer.geometry_revision,old.geometry_revision);
 assert.deepEqual(newer.geometry,old.geometry);
 assert.equal(newer.row_width_right_m,12);
 assert.equal(newer.row_width_left_m,old.row_width_left_m);
});

test('an explicitly selected CSV preview row reaches the transaction as the same old and new ranges', async()=>{
 await seed();
 const selected=await row('old');
 const scope={routeId:'routeA',sectionId:'sectionA',kind:'row',roadPart:'section-ledger',startM:0,endM:500};
 const record={...scope,id:selected.id,side:selected.side,startM:selected.km_start_m,endM:selected.km_end_m,
   geometry:selected.geometry,geometryRevision:selected.geometry_revision,updatedAt:selected.updated_at};
 const encoded='"'+JSON.stringify(newGeom).replaceAll('"','""')+'"';
 const csv='route_code,section_code,km_start,km_end,side,previous_km_start,previous_km_end,geometry_geojson\n0043,0302,0+150,0+250,left,0+100,0+200,'+encoded;
 const preview=planRightOfWayCsvGeometryPreview(csv,{scope,routeCode:'0043',sectionCode:'0302',existing:[record]});
 assert.equal(preview[0].status,'replace');
 assert.deepEqual(preview[0].oldGeometry,selected.geometry);
 assert.deepEqual(preview[0].newGeometry,newGeom);
 const chosen=preview.find(r=>r.rowNumber===2);
 const payload={...fixed,action:'remap',row_id:chosen.rowId,side:chosen.range.side,
  km_start_m:chosen.range.startM,km_end_m:chosen.range.endM,
  previous_km_start_m:chosen.previousRange.startM,previous_km_end_m:chosen.previousRange.endM,
  expected_updated_at:chosen.expectedUpdatedAt,expected_geometry_revision:chosen.expectedGeometryRevision,
  geometry_source:'supplied_geojson',geometry:chosen.newGeometry};
 assert.deepEqual(await audit(),[],'preview did not write');
 const [result]=await call(payload);
 const [entry]=await audit();
 assert.equal(result.id,chosen.rowId);
 assert.deepEqual(entry.before_doc.geometry,chosen.oldGeometry);
 assert.deepEqual(entry.after_doc.geometry,chosen.newGeometry);
 assert.equal(entry.before_doc.km_start_m,chosen.previousRange.startM);
 assert.equal(entry.after_doc.km_start_m,chosen.range.startM);
});

const scoped={routeId:'routeA',sectionId:'sectionA',kind:'row',roadPart:'section-ledger',startM:0,endM:500};
const fixtureCsv='route_code,section_code,km_start,km_end,side,previous_km_start,previous_km_end,geometry_geojson,row_width_left_m,row_width_right_m,legal_reference\n'
  +'0043,0302,0+150,0+250,left,0+100,0+200,"'+JSON.stringify(newGeom).replaceAll('"','""')+'",0,,\n'
  +'0043,0302,0+300,0+400,right,,,,,,\n'
  +'0043,0302,0+400,0+450,right,,,,,,\n'
  +'0044,0303,0+300,0+400,left,,,,,,\n';
async function confirmationScope(){
 const rows=(await snapshot())??[];
 return {scope:scoped,routeCode:'0043',sectionCode:'0302',proof:fixed,existing:rows
  .filter(r=>r.section_id===scoped.sectionId)
  .map(r=>({...scoped,id:r.id,side:r.side,startM:r.km_start_m,endM:r.km_end_m,geometry:r.geometry,
      geometryRevision:r.geometry_revision,updatedAt:r.updated_at,widthLeftM:r.row_width_left_m,
      widthRightM:r.row_width_right_m,legalReference:r.legal_reference}))};
}
async function seedComparison(){
 await seed();
 await db.query("insert into public.doh_highway_row_segments (id,section_id,side,km_start_m,km_end_m,geometry,geometry_revision,updated_at) values ('keep','sectionA','right',300,400,$1,2,$2)",[JSON.stringify(geom),baseAt]);
}
const choice=(preview,selectedRows=[2],remapRows=[2])=>({previewId:preview.id,selectedRows,remapRows});

test('stale mixed CSV preview refreshes read-only and requires a new exact remap selection',async()=>{
 await seedComparison();
 let sent=0;
 const adapter=makeRowCsvConfirmationFixture({readScope:confirmationScope,commitRows:rows=>{sent++;return call(...rows);}});
 const original=await adapter.preview(fixtureCsv);
 assert.deepEqual(original.rows.map(r=>[r.rowNumber,r.status]),[[2,'replace'],[3,'unchanged'],[4,'conflict'],[5,'conflict']]);
 for(const claim of [choice(original,[2],[]),choice(original,[2,2],[2]),choice(original,[3],[]),choice(original,[4],[]),
   choice(original,[5],[]),choice(original,[99],[]),{...choice(original),sectionId:'sectionB'},{...choice(original),previewId:'guessed-token'}])
  await assert.rejects(adapter.confirm(claim),/unknown|selection|not actionable|explicit remap/);
 assert.equal(sent,0);
 assert.deepEqual(await audit(),[]);
 const old=await row('old'), keep=await row('keep');
 const revisedGeom={type:'LineString',coordinates:[[101,6],[101.023,6.013]]};
 await db.query("update public.doh_highway_row_segments set geometry=$1,geometry_revision=geometry_revision+1,updated_at=$2 where id='old'",[JSON.stringify(revisedGeom),'2026-12-11 07:31:00+00']);
 const afterOtherWriter=await snapshot();
 const stale=await adapter.confirm(choice(original));
 assert.equal(stale.status,'stale');
 assert.notEqual(stale.preview.id,original.id);
 assert.equal(sent,0,'stale confirmation only reads');
 assert.deepEqual(stale.preview.rows[0].oldGeometry,revisedGeom);
 assert.equal(stale.preview.rows[0].expectedGeometryRevision,old.geometry_revision+1);
 assert.deepEqual(await snapshot(),afterOtherWriter);
 await assert.rejects(adapter.confirm(choice(original)),/unknown or consumed/);
 await assert.rejects(adapter.confirm(choice(stale.preview,[2],[])),/explicit remap/);
 // UI edits cannot swap geometry or the old grain on the private preview snapshot.
 stale.preview.rows[0].newGeometry=geom;
 stale.preview.rows[0].rowId='keep';
 stale.preview.scope.sectionId='sectionB';
 const completed=await adapter.confirm(choice(stale.preview));
 assert.equal(completed.status,'committed');
 assert.equal(sent,1);
 assert.equal(completed.result[0].id,'old');
 const [entry]=await audit();
 assert.equal(entry.action,'row_csv_geometry_remap');
 assert.deepEqual(entry.before_doc.geometry,revisedGeom);
 assert.deepEqual(entry.after_doc.geometry,newGeom);
 assert.equal(entry.before_doc.km_start_m,100);
 assert.equal(entry.after_doc.km_start_m,150);
 assert.equal(entry.after_doc.row_width_left_m,0);
 assert.equal(entry.after_doc.row_width_right_m,old.row_width_right_m);
 assert.equal(entry.after_doc.legal_reference,old.legal_reference);
 assert.deepEqual(await row('keep'),keep);
 assert.equal((await snapshot()).length,2);
 await assert.rejects(adapter.confirm(choice(stale.preview)),/unknown or consumed/);
});

test('a target scope switch never forwards an old confirmation to the transaction',async()=>{
 await seedComparison();
 let switched=false, sent=0;
 const adapter=makeRowCsvConfirmationFixture({
  readScope:async()=>switched?{
   scope:{...scoped,routeId:'routeB',sectionId:'sectionB'},routeCode:'0044',sectionCode:'0303',existing:[],
   proof:{...fixed,route_id:'routeB',section_id:'sectionB',route_code:'0044',section_code:'0303',expected_reference_revision:6}
  }:confirmationScope(),
  commitRows:rows=>{sent++;return call(...rows);}
 });
 const staged=await adapter.preview(fixtureCsv), before=await snapshot();
 switched=true;
 const refreshed=await adapter.confirm(choice(staged));
 assert.equal(refreshed.status,'stale');
 assert.equal(refreshed.preview.scope.sectionId,'sectionB');
 assert.equal(refreshed.preview.rows[0].reason,'wrong-import-scope');
 assert.equal(sent,0);
 assert.deepEqual(await snapshot(),before);
 assert.deepEqual(await audit(),[]);
});

test('a race after the adapter reread is rejected by SQL; never refreshed or retried implicitly',async()=>{
 await seedComparison();
 let sent=0;
 const adapter=makeRowCsvConfirmationFixture({
  readScope:confirmationScope,
  async commitRows(rows){
   sent++;
   await db.query("update public.doh_highway_row_segments set row_width_right_m=12,updated_at=$1 where id='old'",['2026-12-11 07:32:00+00']);
   return call(...rows);
  }
 });
 const stage=await adapter.preview(fixtureCsv), before=await row('old');
 await assert.rejects(adapter.confirm(choice(stage)),/stale or changed immutable/);
 assert.equal(sent,1);
 const after=await row('old');
 assert.equal(after.row_width_right_m,12);
 assert.equal(after.km_start_m,before.km_start_m);
 assert.equal(after.geometry_revision,before.geometry_revision);
 assert.deepEqual(after.geometry,before.geometry);
 assert.deepEqual(await audit(),[]);
 await assert.rejects(adapter.confirm(choice(stage)),/unknown or consumed/);
 assert.equal(sent,1);
});

test('a newer review supersedes a confirmation that has not reached the transaction',async()=>{
 await seedComparison();
 let release, started;
 const entering=new Promise(resolve=>{started=resolve;});
 let oldRead;
 let entered=0, sent=0;
 const adapter=makeRowCsvConfirmationFixture({
  async readScope(){
   const seq=++entered;
   const input=await confirmationScope();
   if(seq!==2)return input;
   oldRead=new Promise(resolve=>{release=resolve;});
   started();
   await oldRead;
   return input;
  },
  commitRows:rows=>{sent++;return call(...rows);}
 });
 const first=await adapter.preview(fixtureCsv);
 const original=await snapshot();
 const trying=adapter.confirm(choice(first));
 await entering;
 const newest=await adapter.preview(fixtureCsv);
 release();
 await assert.rejects(trying,/preview superseded/);
 assert.equal(sent,0);
 assert.deepEqual(await snapshot(),original);
 assert.deepEqual(await audit(),[]);
 const completed=await adapter.confirm(choice(newest));
 assert.equal(completed.status,'committed');
 assert.equal(sent,1);
});

const durableClaim=(preview,selectedRows=[2],remapRows=[2])=>({
 handle:preview.handle,scopeHash:preview.scopeHash,requestHash:preview.requestHash,
 previewHash:preview.previewHash,selectedRows,remapRows
});
const durableReceipt=async(handle)=>(await db.query(
 'select receipt,superseded_at is not null as superseded from pn_row_csv_test.preview_stage where handle=$1::uuid',[handle]
)).rows[0];

test('durable preview survives recreating every adapter and atomically receipts exact grouped replay',async()=>{
 await seedComparison();
 const untouched=await row('keep');
 const stage=await makeDurableRowCsvConfirmationFixture({db,readScope:confirmationScope}).preview(fixtureCsv);
 const newInstance=()=>makeDurableRowCsvConfirmationFixture({db,readScope:confirmationScope});
 for(const key of ['scopeHash','requestHash','previewHash']){
   await assert.rejects(newInstance().confirm({...durableClaim(stage),[key]:'0'.repeat(64)}),/binding mismatch/);
 }
 for(const claim of [durableClaim(stage,[2],[]),durableClaim(stage,[3],[]),durableClaim(stage,[4],[]),durableClaim(stage,[5],[]),
                    durableClaim(stage,[2,2],[2]),durableClaim(stage,[2],[2,2]),{...durableClaim(stage),line:geom}]){
  await assert.rejects(newInstance().confirm(claim),/confirmation required|not actionable|invalid grouped|binding mismatch/);
 }
 assert.equal((await durableReceipt(stage.handle)).receipt,null);
 assert.deepEqual(await audit(),[]);
 // The displayed DTO can be modified, but the transaction only uses persisted candidates.
 stage.rows[0].newGeometry=geom;stage.rows[0].range={startM:2,endM:3,side:'right'};
 const first=await newInstance().confirm(durableClaim(stage));
 assert.equal(first.status,'committed');
 const saved=await row('old');
 assert.deepEqual(saved.geometry,newGeom);
 assert.equal(saved.km_start_m,150);
 assert.equal(saved.km_end_m,250);
 assert.equal(saved.row_width_left_m,0);
 assert.equal(saved.row_width_right_m,9);
 assert.equal(saved.legal_reference,'legacy law');
 assert.deepEqual(await row('keep'),untouched);
 const receipt=(await durableReceipt(stage.handle)).receipt, beforeReplay=await snapshot();
 assert.deepEqual(receipt.result,first.result);
 const recovered=await makeDurableRowCsvConfirmationFixture({db,readScope:()=>{throw Error('receipt must not reread');}})
  .confirm(durableClaim(stage));
 assert.deepEqual(recovered,{status:'replayed',result:first.result});
 await assert.rejects(newInstance().confirm(durableClaim(stage,[2,3],[2])),/receipt selection mismatch/);
 assert.deepEqual(await snapshot(),beforeReplay);
 assert.equal((await audit()).length,1);
});

test('durable stale refresh atomically supersedes the old handle; additional instance requires an explicit new confirmation',async()=>{
 await seedComparison();
 const build=()=>makeDurableRowCsvConfirmationFixture({db,readScope:confirmationScope});
 const old=await build().preview(fixtureCsv);
 await db.query("update public.doh_highway_row_segments set updated_at=$1,row_width_right_m=13 where id='old'",['2026-12-11 07:36:00+00']);
 const externallyChanged=await snapshot();
 const refresh=await build().confirm(durableClaim(old));
 assert.equal(refresh.status,'stale');
 assert.notEqual(refresh.preview.handle,old.handle);
 assert.equal(refresh.preview.requestHash,old.requestHash);
 assert.notEqual(refresh.preview.previewHash,old.previewHash);
 assert.equal((await durableReceipt(old.handle)).superseded,true);
 assert.equal((await durableReceipt(refresh.preview.handle)).receipt,null);
 await assert.rejects(build().confirm(durableClaim(old)),/expired or superseded/);
 await assert.rejects(build().confirm(durableClaim(refresh.preview,[2],[])),/confirmation required/);
 assert.deepEqual(await snapshot(),externallyChanged,'refresh is read-only on ledger and audit');
 assert.deepEqual(await audit(),[]);
 assert.equal((await build().confirm(durableClaim(refresh.preview))).status,'committed');
 assert.equal((await row('old')).row_width_right_m,13);
});

test('an expired durable handle fails closed after restart without reading scope or writing ledger',async()=>{
 await seedComparison();
 const stage=await makeDurableRowCsvConfirmationFixture({db,readScope:confirmationScope}).preview(fixtureCsv);
 await db.query("update pn_row_csv_test.preview_stage set expires_at=clock_timestamp()-interval '1 second' where handle=$1::uuid",[stage.handle]);
 const before=await snapshot();
 const reopened=makeDurableRowCsvConfirmationFixture({db,readScope:()=>{throw Error('expiry must precede reread');}});
 await assert.rejects(reopened.confirm(durableClaim(stage)),/expired or superseded/);
 assert.deepEqual(await snapshot(),before);
 assert.deepEqual(await audit(),[]);
 assert.equal((await durableReceipt(stage.handle)).receipt,null);
});

test('durable receipt rolls back with the whole group when SQL rejects a race after preview reread',async()=>{
 await seedComparison();
 const geometry='"'+JSON.stringify(newGeom).replaceAll('"','""')+'"';
 const csv=fixtureCsv+'0043,0302,0+460,0+490,right,,,'+geometry+',,,\n';
 const stage=await makeDurableRowCsvConfirmationFixture({db,readScope:confirmationScope}).preview(csv);
 assert.equal(stage.rows.find(r=>r.rowNumber===6).status,'insert');
 let submitted=0;
 const raceDb={query:async(sql,params)=>{
  if(sql.includes('select pn_row_csv_test.confirm_preview(')){
   submitted++;
   // Simulates a competing persisted change after the read and before BEGIN.
   await db.query("update public.doh_highway_row_segments set row_width_right_m=14,updated_at=$1 where id='old'",['2026-12-11 07:38:00+00']);
  }
  return db.query(sql,params);
 }};
 const before=await row('old');
 const resumed=makeDurableRowCsvConfirmationFixture({db:raceDb,readScope:confirmationScope});
 await assert.rejects(resumed.confirm(durableClaim(stage,[6,2],[2])),/stale or changed immutable/);
 assert.equal(submitted,1);
 const after=await row('old');
 assert.equal(after.row_width_right_m,14);
 assert.equal(after.km_start_m,before.km_start_m);
 assert.deepEqual(after.geometry,before.geometry);
 assert.equal((await snapshot()).length,2);
 assert.deepEqual(await audit(),[]);
 assert.equal((await durableReceipt(stage.handle)).receipt,null);
});

test('a filesystem-backed preview and exact receipt survive separate Node processes',async()=>{
 await seedComparison();
 // Start from the disposable fixture SQL and copy only its test data into a new temp database.
 const parent=await makeDurableRowCsvConfirmationFixture({db,readScope:confirmationScope}).preview(fixtureCsv);
 const claim=durableClaim(parent);
 const dir=await mkdtemp(join(tmpdir(),'pn-row-preview-pglite-'));
 const fixtureFile=join(dir,'database');
 try{
  const disk=new PGlite(fixtureFile,{loadDataDir:await db.dumpDataDir('none')});
  try{
   await disk.waitReady;
   assert.equal((await disk.query('select count(*)::integer as count from pn_row_csv_test.preview_stage')).rows[0].count,1);
  }finally{await disk.close();}
  const worker="import {PGlite} from '@electric-sql/pglite';\nimport {makeDurableRowCsvConfirmationFixture} from './tests/fixtures/row-csv-confirmation-adapter.mjs';\nconst [path,json,mode]=process.argv.slice(1);\nconst {claim,scoped,fixed}=JSON.parse(json);\nconst db=new PGlite(path);\ntry{\n const out=await makeDurableRowCsvConfirmationFixture({db,readScope:async()=>{\n  if(mode==='replay')throw Error('replay must not reread');\n  const {rows}=await db.query(\"select to_jsonb(r) as data from public.doh_highway_row_segments r where section_id=$1 order by id\",[scoped.sectionId]);\n  return {scope:scoped,routeCode:'0043',sectionCode:'0302',proof:fixed,existing:rows.map(({data:r})=>({...scoped,id:r.id,side:r.side,\n    startM:r.km_start_m,endM:r.km_end_m,geometry:r.geometry,geometryRevision:r.geometry_revision,updatedAt:r.updated_at,\n    widthLeftM:r.row_width_left_m,widthRightM:r.row_width_right_m,legalReference:r.legal_reference}))};\n }}).confirm(claim);\n const {rows:[{count:auditCount}]}=await db.query('select count(*)::integer as count from public.doh_highway_audit_log');\n console.log(JSON.stringify({pid:process.pid,out,auditCount}));\n}finally{await db.close();}";
  const run=async mode=>{
   const {stdout}=await promisify(execFile)(process.execPath,['--input-type=module','-e',worker,fixtureFile,JSON.stringify({claim,scoped,fixed}),mode],
    {cwd:fileURLToPath(new URL('../',import.meta.url)),timeout:30000});
   return JSON.parse(stdout);
  };
  const first=await run('confirm'), recovered=await run('replay');
  assert.notEqual(first.pid,process.pid);
  assert.notEqual(recovered.pid,process.pid);
  assert.equal(first.out.status,'committed');
  assert.deepEqual(recovered.out,{status:'replayed',result:first.out.result});
  assert.equal(first.auditCount,1);
  assert.equal(recovered.auditCount,1);
  assert.deepEqual(await audit(),[],'parent fixture is isolated from filesystem copy');
 }finally{await rm(dir,{recursive:true,force:true});}
});

test('gated client over durable SQL never treats a lost receipt as success or repeats a write',async()=>{
 const {createRowCsvConfirmation}=await import('../src/row-csv-confirmation.js');
 await seed();
 const snap=await confirmationScope(),protocol='pn-weekly/row-geometry-confirm-v1';
 let pool=makeDurableRowCsvConfirmationFixture({db,readScope:confirmationScope}), frozen, claim, sends=0, omit=false,wrong=false;
 const client=createRowCsvConfirmation({capability:{protocol,enabled:true},stage:async ({csv,scope})=>{
  frozen=await pool.preview(csv);
  return {protocol,scope:wrong?{...scope,sectionId:'sectionB'}:frozen.scope,
   previewId:frozen.handle,snapshotHash:frozen.previewHash,rows:frozen.rows};
 },commit:async ({previewId,snapshotHash,selectedRows,remapRows})=>{
  sends++;
  claim={handle:previewId,scopeHash:frozen.scopeHash,requestHash:frozen.requestHash,previewHash:snapshotHash,selectedRows,remapRows};
  const result=await pool.confirm(claim);
  if(omit)throw Error('fixture transport lost response');
  return {...result,protocol,scope:scoped,previewId,snapshotHash,selectedRows,remapRows};
 }});
 wrong=true;
 await assert.rejects(client.preview(fixtureCsv,scoped),/ตรวจสอบ/);
 wrong=false;
 const stale=await client.preview(fixtureCsv,scoped);
 await db.query("update public.doh_highway_row_segments set geometry_revision=geometry_revision+1 where id='old'");
 assert.deepEqual(await client.confirm(stale.previewId,[2],[2]),{status:'stale'});
 const fresh=await client.preview(fixtureCsv,scoped);omit=true;
 await assert.rejects(client.confirm(fresh.previewId,[2],[2]),/lost response/);
 await assert.rejects(client.confirm(fresh.previewId,[2],[2]),/หมดอายุ/);
 assert.equal(sends,2);
 const count=await audit();assert.equal(count.length,1);
 pool=makeDurableRowCsvConfirmationFixture({db,readScope:()=>{throw Error('receipt lookup must not reread');}});
 const received=await pool.confirm(claim);assert.equal(received.status,'replayed');
 assert.deepEqual(await audit(),count);
 assert.equal(snap.scope.sectionId,scoped.sectionId);
});
