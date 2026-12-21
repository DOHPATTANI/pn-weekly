import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import {createPGliteSupabaseFixture,installPGliteSupabaseFixture} from './pglite-supabase-fixture.mjs';

test('ROW snapshot locks attributes to canonical staging, preserves geometry, and replays only the same committed batch',async()=>{
 const db=await createPGliteSupabaseFixture();
 const one=async(q,p=[])=>Object.values((await db.query(q,p)).rows[0])[0];
 const shape={type:'LineString',coordinates:[[101,6],[101.02,6.02]]};
 const insert=(a,b,extra={})=>({normalized:{section_id:'qa-section',side:'both',km_start_m:a,km_end_m:b,row_width_left_m:4,row_width_right_m:4,...extra}});
 const stage=rows=>one('select public.pn2_highway_stage_row_csv_v1($1::jsonb)',[JSON.stringify({file_name:'QA.csv',rows})]);
 const save=id=>one('select public.pn2_highway_commit_row_csv_v1($1)',[id]);
 const rowCount=()=>one('select count(*)::int from public.doh_highway_row_segments');
 try{
  await installPGliteSupabaseFixture(db);
  await db.exec(await readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8'));
  await db.exec("insert into doh_highway_routes(id,route_code,official_name) values('qa-road','0042','Fixture'); insert into doh_highway_control_sections(id,route_id,section_code,section_name,km_start_m,km_end_m) values('qa-section','qa-road','0201','Fixture',1000,14000);");
  await db.query("insert into doh_highway_row_segments(id,section_id,km_start_m,km_end_m,row_width_left_m,row_width_right_m,details,geometry) values('qa-original','qa-section',1000,10000,4,4,$1,$2)",[{marker:'before'},shape]);
  assert.equal(await rowCount(),1);
  const incoming=[insert(10000,11000,{geometry:{type:'LineString',coordinates:[[0,0],[1,1]]}})];
  const first=await stage(incoming);
  assert.match(first.batch.source_dataset_version,/^row-csv-v1:[a-f0-9]{64}$/);
  assert.equal(await rowCount(),1);
  assert.equal(first.rows[0].normalized.geometry,null);
  await db.exec('set role anon');
  for(const key of ['source_dataset_version','sourceDatasetVersion']){
   await assert.rejects(one('select public.pn2_highway_stage_import($1::jsonb)',[JSON.stringify({
    kind:'row_csv',file_name:'QA.csv',file_sha256:'f'.repeat(64),[key]:' '+first.batch.source_dataset_version,incoming,rows:incoming
   })]),e=>e.code==='22023');
  }
  await assert.rejects(one('select public.pn2_highway_commit_import($1)',[first.batch.id]),e=>e.code==='22023');
  await assert.rejects(one('select public.pn2_highway_commit_import_internal_row_v1($1)',[first.batch.id]),e=>e.code==='42501');
  await db.exec('reset role');
  await db.exec("update doh_highway_row_segments set details=jsonb_build_object('marker','after') where id='qa-original'");
  await assert.rejects(save(first.batch.id),e=>e.code==='40001');
  assert.equal(await rowCount(),1);
  const fresh=await stage(incoming);
  assert.notEqual(fresh.batch.id,first.batch.id);
  const saved=await save(fresh.batch.id);
  assert.equal(saved.committed,1);
  assert.equal(await one('select distance_km::float8 from doh_highway_row_segments where km_start_m=10000'),1);
  assert.equal(await one('select geometry from doh_highway_row_segments where km_start_m=10000'),null);
  const replay=await save(fresh.batch.id);
  assert.equal(replay.already_committed,true);
  assert.equal(await rowCount(),2);
  const change=await stage([{normalized:{section_id:'qa-section',km_start_m:1000,km_end_m:10000,row_width_left_m:6,row_width_right_m:null}}]);
  assert.equal((await save(change.batch.id)).committed,1);
  const original=await one("select to_jsonb(r) from doh_highway_row_segments r where id='qa-original'");
  assert.equal(original.row_width_left_m,6);
  assert.equal(original.row_width_right_m,4);
  assert.deepEqual(original.details,{marker:'after'});
  assert.deepEqual(original.geometry,shape);
  assert.equal(await rowCount(),2);
  const overlap=await stage([insert(11000,12000),insert(9500,10500)]);
  await assert.rejects(save(overlap.batch.id),e=>e.code==='23P01');
  assert.equal(await rowCount(),2);
  const decline=await stage([insert(13000,14300)]);
  await assert.rejects(save(decline.batch.id),e=>e.code==='22023');
  assert.equal(await rowCount(),2);
  const fractional=await stage([insert(12000.02,12001.11,{distance_km:0.00109})]);
  assert.equal((await save(fractional.batch.id)).committed,1);
  assert.deepEqual(await one("select jsonb_build_array(km_start_m::text,km_end_m::text,distance_km::text) from doh_highway_row_segments where source_batch_id=$1",[fractional.batch.id]),['12000.02','12001.11','0.00109']);
  assert.equal((await save(fractional.batch.id)).already_committed,true);
  assert.deepEqual(await one("select to_jsonb(r) from doh_highway_row_segments r where id='qa-original'"),original);
 }finally{await db.close();}
});
