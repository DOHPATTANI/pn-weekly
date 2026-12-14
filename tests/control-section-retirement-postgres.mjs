import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createPGliteSupabaseFixture,installPGliteSupabaseFixture} from './pglite-supabase-fixture.mjs';

const migration=new URL('../supabase/migrations/20261214141000_retire_control_section_metadata.sql',import.meta.url);
const fields=['bureau_code','district_code','subdistrict_code','province_name','amphoe_name','tambon_name'];

test('retire control-section metadata without changing records or breaking anonymous registry writes',async()=>{
 const db=await createPGliteSupabaseFixture();
 try{
  await installPGliteSupabaseFixture(db);
  const snapshot=await readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8');
  const sourceRef='-- Source: '+migration.pathname.split('/').at(-1);
  assert.ok(snapshot.includes(sourceRef));
  await db.exec(snapshot.split(sourceRef)[0]);
  await db.exec("insert into public.doh_highway_routes(id,route_code,official_name) values ('QA-RETIRE-ROUTE','9876','QA route')");
  const payload={route_id:'QA-RETIRE-ROUTE',section_code:'0123',section_name:'QA section',km_start_m:1000,km_end_m:3000,bureau_code:'QA1',district_code:'QA2',subdistrict_code:'QA3',province_name:'QA4',amphoe_name:'QA5',tambon_name:'QA6',reference_geom:{type:'LineString',coordinates:[[101,6.8],[101.1,6.9]]}};
  const write=async p=>(await db.query('select public.pn2_highway_upsert_control_section($1::jsonb) out',[JSON.stringify(p)])).rows[0].out.section;
  await db.exec('set role anon');
  const prior=await write(payload);
  await db.exec('reset role');
  const preserve=async()=>(await db.query('select id,route_id,section_code,km_start_m,km_end_m,reference_geom,geometry_revision,is_active from public.doh_highway_control_sections where id=$1',[prior.id])).rows[0];
  const before=await preserve();
  const step=await readFile(migration,'utf8');
  await db.exec(step);
  await db.exec(step);
  assert.deepEqual(await preserve(),before);
  const names=(await db.query("select column_name from information_schema.columns where table_schema='public' and table_name='doh_highway_control_sections'")).rows.map(r=>r.column_name);
  for(const name of fields)assert.ok(!names.includes(name),name);
  await db.exec('set role anon');
  const updated=await write({...payload,id:prior.id,section_name:'QA updated'});
  assert.equal(updated.id,prior.id);
  assert.equal(updated.section_name,'QA updated');
  for(const name of fields)assert.ok(!(name in updated),name);
  for(const isActive of [false,true]){
   const r=(await db.query("select public.pn2_highway_toggle_active('section',$1,$2) out",[prior.id,isActive])).rows[0].out.section;
   assert.equal(r.is_active,isActive);
  }
  await db.exec('reset role');
  const newRow=await write({...payload,section_code:'0124',km_start_m:3000,km_end_m:4000});
  assert.notEqual(newRow.id,prior.id);
 }finally{await db.close();}
});
