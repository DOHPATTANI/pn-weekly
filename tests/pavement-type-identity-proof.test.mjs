import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createPGliteSupabaseFixture,installPGliteSupabaseFixture} from './pglite-supabase-fixture.mjs';

test('current pavement storage key conflates main and parallel at identical KM; a typed key separates them without ignoring same-kind duplicates',async()=>{
 const db=await createPGliteSupabaseFixture();
 try{
  await installPGliteSupabaseFixture(db);
  await db.exec(await readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8'));
  await db.exec("insert into doh_highway_routes(id,route_code,official_name) values('qa-road','0042','Fixture'); insert into doh_highway_control_sections(id,route_id,section_code,section_name,km_start_m,km_end_m) values('qa-section','qa-road','0201','Fixture',1000,14000);");
  const put=(id,kind,a=10000,b=11000)=>db.query("insert into doh_highway_pavement_segments(id,section_id,survey_year,side,lane,surface_type,km_start_m,km_end_m,details) values($1,'qa-section',2569,'both','all','AC',$2,$3,$4::jsonb)",[id,a,b,JSON.stringify(kind==null?{}:{road_type:kind})]);
  await put('qa-main','ทางหลัก');
  await assert.rejects(put('qa-parallel','ทางขนาน'),e=>e.code==='23505'&&e.constraint==='doh_highway_pavement_active_key_uidx');
  const before=(await db.query("select to_jsonb(p) j from doh_highway_pavement_segments p where id='qa-main'")).rows[0].j;
  // Isolated experiment only. Both actual write paths also need type-aware matching;
  // do not promote this index experiment as a standalone production migration.
  await db.exec(`drop index public.doh_highway_pavement_active_key_uidx;
    create unique index qa_pavement_typed on public.doh_highway_pavement_segments
    (workspace_id,section_id,survey_year,side,lane,km_start_m,km_end_m,(coalesce(nullif(btrim(details->>'road_type'),''),''))) where is_active;`);
  await put('qa-parallel','ทางขนาน');
  await assert.rejects(put('qa-main-dupe','ทางหลัก'),e=>e.code==='23505'&&e.constraint==='qa_pavement_typed');
  await assert.rejects(put('qa-parallel-dupe','ทางขนาน'),e=>e.code==='23505'&&e.constraint==='qa_pavement_typed');
  await put('qa-unknown',null,12000,13000);
  await assert.rejects(put('qa-unknown-dupe',null,12000,13000),e=>e.code==='23505');
  assert.deepEqual((await db.query("select to_jsonb(p) j from doh_highway_pavement_segments p where id='qa-main'")).rows[0].j,before);
  assert.equal((await db.query("select count(*)::int n from doh_highway_pavement_segments")).rows[0].n,3);
 }finally{await db.close();}
});
