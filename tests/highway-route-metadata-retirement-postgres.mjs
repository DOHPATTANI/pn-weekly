import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {createPGliteSupabaseFixture,installPGliteSupabaseFixture} from './pglite-supabase-fixture.mjs';

const name='20261215100000_retire_highway_route_metadata.sql';
const schema=await readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8');
const migration=await readFile(new URL('../supabase/migrations/'+name,import.meta.url),'utf8');
const prior=schema.split('-- Source: '+name)[0];
const retired=['network_owner_code','highway_class','valid_from','valid_to'];
const acl=`select n.nspname,p.proname,pg_get_function_identity_arguments(p.oid) args,p.proacl::text,p.proconfig,p.prosecdef,p.provolatile,p.proowner from pg_proc p join pg_namespace n on n.oid=p.pronamespace where p.proname in ('pn2_highway_list_registry','pn2_highway_upsert_route','pn2_highway_toggle_active','pn2_highway_upsert_control_section') order by 1,2,3`;

test('route retirement preserves section geometry, dates, and existing RPC scope',async()=>{
 const db=await createPGliteSupabaseFixture();
 try{
  await installPGliteSupabaseFixture(db);
  await db.exec(prior);
  const q=async(sql)=>(await db.query(sql)).rows;
  await db.exec(`insert into public.doh_highway_routes(id,route_code,official_name) values('qa-r','0043','Fixture');
   insert into public.doh_highway_routes(id,workspace_id,route_code,official_name) values('qa-other','00000000-0000-0000-0000-000000000099','0043','Other workspace');
   insert into public.doh_highway_control_sections(id,route_id,section_code,section_name,km_start_m,km_end_m,valid_from,valid_to,reference_geom)
   values('qa-s','qa-r','0010','Synthetic section',0,100,'2023-01-01','2030-01-01','{"type":"LineString","coordinates":[[101,6],[101.1,6.1]]}');`);
  const sections=await q('select to_jsonb(s) data from public.doh_highway_control_sections s order by id');
  const before=await q(acl);
  const legacy=await q("select public.pn2_highway_list_registry(null,'0043',false) data");
  assert.equal(legacy[0].data.routes[0].network_owner_code,'DOH');
  await db.exec("update public.doh_highway_routes set valid_from='2020-01-01' where id='qa-r'");
  await assert.rejects(db.exec(migration),/Route metadata is not reversible/);
  await db.exec('rollback;');
  await db.exec("update public.doh_highway_routes set valid_from=null where id='qa-r'");
  await db.exec(migration);
  await db.exec(migration);
  assert.deepEqual(await q(acl),before);
  assert.deepEqual(await q('select to_jsonb(s) data from public.doh_highway_control_sections s order by id'),sections);
  const columns=(await q("select column_name from information_schema.columns where table_schema='public' and table_name='doh_highway_routes'")).map(x=>x.column_name);
  for(const key of retired)assert.ok(!columns.includes(key),key);
  const read=async()=> (await q("select public.pn2_highway_list_registry(null,'0043',false) data"))[0].data;
  const published=await read();
  assert.deepEqual(published.routes.map(x=>x.id),['qa-r']);
  assert.equal(published.sections[0].valid_from,'2023-01-01');
  for(const key of retired)assert.ok(!Object.hasOwn(published.routes[0],key),key);
  await db.exec('set role anon');
  try{
   const renamed=(await q(`select public.pn2_highway_upsert_route('{"id":"qa-r","routeCode":"0043","officialName":"Renamed","networkOwnerCode":"DOH"}') data`))[0].data;
   assert.equal(renamed.route.id,'qa-r');
   await q("select public.pn2_highway_toggle_active('route','qa-r',false)");
   assert.equal((await read()).routes.length,0);
   await q("select public.pn2_highway_toggle_active('route','qa-r',true)");
  }finally{await db.exec('reset role');}
  assert.equal((await read()).routes[0].official_name,'Renamed');
  assert.deepEqual(await q('select to_jsonb(s) data from public.doh_highway_control_sections s order by id'),sections);
 }finally{await db.close();}
});
