import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import {createPGliteSupabaseFixture,installPGliteSupabaseFixture} from './pglite-supabase-fixture.mjs';

test('shared pavement continuity check rolls back each real writer and validates final CSV set',async()=>{
 const db=await createPGliteSupabaseFixture();
 const sql=async path=>db.exec(await readFile(new URL(path,import.meta.url),'utf8'));
 const one=async(q,p=[])=>Object.values((await db.query(q,p)).rows[0])[0];
 const writer=(kind,p)=>one('select pg_temp.prove_pavement_writer($1,$2::jsonb)',[kind,JSON.stringify(p)]);
 const row=(a,b,type='ทางหลัก',extra={})=>({section_id:'qa-sec',survey_year:2569,side:'both',lane:'all',km_start_m:a,km_end_m:b,road_type:type,surface_type:'AC.',...extra});
 const stage=(ranges,hex)=>one('select public.pn2_highway_stage_import($1::jsonb)',[JSON.stringify({kind:'pavement_xml',file_name:'fixture.csv',file_sha256:hex.repeat(64),rows:ranges.map(([a,b])=>({normalized:{...row(a,b),pavement_details_v2:{road_type:'ทางหลัก'}}}))})]);
 const fingerprint=()=>one(`select jsonb_build_array(
  (select jsonb_agg(to_jsonb(p) order by p.id) from public.doh_highway_pavement_segments p),
  (select count(*) from public.doh_highway_audit_log)
 )`);
 const gap=e=>e.code==='23514' && /ต่อเนื่อง/.test(e.message);
 try{
  await installPGliteSupabaseFixture(db);
  await sql('../supabase/schema.sql');
  await sql('./fixtures/pavement-writers-atomic.review.sql');
  await db.exec("insert into doh_highway_routes(id,route_code,official_name) values('qa-route','0042','Fixture'); insert into doh_highway_control_sections(id,route_id,section_code,section_name,km_start_m,km_end_m) values('qa-sec','qa-route','0201','Fixture',1000,14000);");
  await writer('manual',row(1000,2000));
  await writer('manual',row(2000,3000));
  const before=await fingerprint();
  await assert.rejects(writer('manual',row(4000,5000)),gap);
  assert.deepEqual(await fingerprint(),before);
  const rejected=await stage([[4000,5000]],'a');
  assert.equal(rejected.batch.error_count,0);
  const staged=await fingerprint();
  await assert.rejects(writer('csv',{id:rejected.batch.id}),gap);
  assert.deepEqual(await fingerprint(),staged);
  assert.equal(await one("select status from public.doh_highway_import_batches where id=$1",[rejected.batch.id]),'staged');
  const accepted=await stage([[4000,5000],[3000,4000]],'b');
  assert.equal(accepted.batch.error_count,0);
  assert.equal((await writer('csv',{id:accepted.batch.id})).committed,2);
  const id=await one('select id from public.doh_highway_pavement_segments where km_start_m=2000');
  const joined=await fingerprint();
  await assert.rejects(writer('toggle',{id,is_active:false}),gap);
  assert.deepEqual(await fingerprint(),joined);
  await writer('manual',row(7000,8000,'ทางขนาน'));
  assert.equal(await one('select count(*)::int from public.doh_highway_pavement_segments'),5);
 }finally{await db.close();}
});
