import { PGlite } from '@electric-sql/pglite';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { planRightOfWayCsvGeometryPreview } from '../roadnet.js';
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
  await db.exec('truncate public.doh_highway_audit_log, public.doh_highway_row_segments, public.doh_highway_pavement_segments, public.doh_highway_control_sections, public.doh_highway_routes restart identity;');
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
