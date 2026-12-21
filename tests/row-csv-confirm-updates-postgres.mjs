import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {createPGliteSupabaseFixture,installPGliteSupabaseFixture} from './pglite-supabase-fixture.mjs';

test('ROW CSV confirms only the frozen preview identity and writes only changed widths',async(t)=>{
 const db=await createPGliteSupabaseFixture();
 const one=async(sql,params=[])=>Object.values((await db.query(sql,params)).rows[0])[0];
 const load=async p=>db.exec(await readFile(new URL('../supabase/'+p,import.meta.url),'utf8'));
 const stamp='2026-12-21T12:00:00.123456+00:00';
 const depot='10000000-0000-0000-0000-000000000001';
 const depot2='10000000-0000-0000-0000-000000000002';
 const migration='migrations/20261221170900_highway_row_csv_confirm_updates_v1.sql';
 const confirm=(rows,scope=null)=>one('select public.pn2_highway_confirm_row_csv_updates_v1($1,$2)',[JSON.stringify(rows),scope]);
 const state=id=>one('select to_jsonb(r) from doh_highway_row_segments r where id=$1',[id]);
 const audits=()=>one("select count(*)::int from doh_highway_audit_log where action='import_row_update'");
 const row=(id,widths={},version=stamp)=>({
  normalized:{section_id:id==='c'?'s2':'s1',km_start_m:id==='b'?10200:10000.06,km_end_m:id==='b'?10400:10200,...widths},
  expected:{id,updated_at:version}
 });
 const left=v=>({row_width_left_m:v});
 try{
  await installPGliteSupabaseFixture(db);
  await load('schema.sql'); await load(migration); await load(migration);
  await db.exec(`
   insert into doh_highway_maintenance_depots(id,depot_code,depot_name) values ('${depot}','01','โคกโพธิ์'),('${depot2}','02','หนองจิก');
   insert into doh_highway_routes(id,route_code,official_name) values ('route','0042','Fixture');
   insert into doh_highway_control_sections(id,route_id,section_code,section_name,km_start_m,km_end_m,depot_id)
    values ('s1','route','0201','Fixture 1',10000,30000,'${depot}'),('s2','route','0202','Fixture 2',10000,30000,'${depot2}');
   insert into doh_highway_row_segments(id,section_id,km_start_m,km_end_m,row_width_left_m,row_width_right_m,updated_at,details,geometry)
    values ('a','s1',10000.06,10200,null,7,'${stamp}','{"keep":1}','{"type":"LineString","coordinates":[[101,6],[101.1,6.1]]}'),
     ('b','s1',10200,10400,4,5,'${stamp}','{}',null),
     ('c','s2',10000.06,10200,4,5,'${stamp}','{}',null);
  `);
  await t.test('anon/authenticated permitted; empty and same/blank values are no-ops',async()=>{
   const before=await state('b');
   for(const role of ['anon','authenticated']){
    await db.exec('set role '+role);
    try{
     assert.deepEqual(await confirm([]),{updated:0,skipped:0});
     assert.deepEqual(await confirm([row('b',{...left(4),row_width_right_m:''})],depot),{updated:0,skipped:1});
    }finally{await db.exec('reset role');}
   }
   assert.deepEqual(await state('b'),before);assert.equal(await audits(),0);
  });
  await t.test('stale second row and different depot each roll back the whole batch',async()=>{
   const before=await state('a');
   await assert.rejects(confirm([row('a',left(1)),row('b',left(2),'2026-12-21T12:00:00.123000+00:00')],depot),{code:'40001'});
   await assert.rejects(confirm([row('a',left(1)),row('c',left(2))],depot),{code:'40001'});
   assert.deepEqual(await state('a'),before);assert.equal(await audits(),0);
  });
  await t.test('duplicate, foreign keys in patch, and nonmatching decimal station cannot write',async()=>{
   await assert.rejects(confirm([row('a',left(1)),row('a',left(2))]),{code:'22023'});
   await assert.rejects(confirm([row('a',{...left(2),geometry:{}})]),{code:'22023'});
   await assert.rejects(confirm([row('a',{...left(2),km_start_m:10000.07})]),{code:'40001'});
   assert.equal(await audits(),0);
  });
  await t.test('ordinary no-map row accepts explicit zero, retains opposite/geometry, and creates one audit',async()=>{
   const before=await state('a');
   assert.deepEqual(await confirm([row('a',{...left(0),row_width_right_m:null})],depot),{updated:1,skipped:0});
   const after=await state('a');
   assert.equal(after.row_width_left_m,0);assert.notEqual(after.updated_at,before.updated_at);
   for(const k of ['row_width_right_m','geometry','details','geometry_revision','source_batch_id']) assert.deepEqual(after[k],before[k]);
   assert.equal(await audits(),1);
   await assert.rejects(confirm([row('a',left(0))],depot),{code:'40001'});
  });
  await t.test('row with a map placement requires the current ordinary edit token; placement stays intact',async()=>{
   await db.exec(`insert into doh_highway_row_map_placements_v2(workspace_id,row_id,section_id,revision,source_basis,legal_basis,geometry,placement_method)
    values ('00000000-0000-0000-0000-000000000001','c','s2',1,'{}','{}','{"type":"LineString","coordinates":[[101,6],[101.1,6.1]]}','registry-aligned-approximate');`);
   const before=await one("select to_jsonb(m) from doh_highway_row_map_placements_v2 m where row_id='c'");
   const edit=(token)=>{const draft=row('c',left(6));if(token) draft.expected.row_edit_version_v1=token;return draft;};
   await assert.rejects(confirm([edit()],depot2),{code:'40001'});
   await assert.rejects(confirm([edit('a'.repeat(64))],depot2),{code:'40001'});
   const token=await one("select pn2_row_ordinary_edit_version_v1(r) from doh_highway_row_segments r where id='c'");
   assert.deepEqual(await confirm([edit(token)],depot2),{updated:1,skipped:0});
   assert.deepEqual(await one("select to_jsonb(m) from doh_highway_row_map_placements_v2 m where row_id='c'"),before);
  });
  await t.test('deleted identity replaced at same stations is never mistaken for the reviewed record',async()=>{
   await db.exec("delete from doh_highway_row_segments where id='b'; insert into doh_highway_row_segments(id,section_id,km_start_m,km_end_m,row_width_left_m,row_width_right_m) values ('b2','s1',10200,10400,7,8)");
   const before=await state('b2');
   await assert.rejects(confirm([row('b',left(2))],depot),{code:'40001'});
   assert.deepEqual(await state('b2'),before);assert.equal(await audits(),2);
  });
 }finally{await db.close();}
});
