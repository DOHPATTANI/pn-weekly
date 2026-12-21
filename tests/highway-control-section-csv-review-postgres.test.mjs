import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import {createPGliteSupabaseFixture,installPGliteSupabaseFixture} from './pglite-supabase-fixture.mjs';
import {buildVisibleHighwayRegistryCsv} from '../src/highway-import.js';
import {planControlSectionCsvReview} from '../roadnet.js';

const depotA='00000000-0000-0000-0000-000000000021';
const depotB='00000000-0000-0000-0000-000000000022';
const geometry={type:'LineString',coordinates:[[101,6.8],[101.1,6.85]]};

test('canonical control CSV commit is field-limited, atomic and conditional on exact prior identity',async()=>{
 const db=await createPGliteSupabaseFixture();
 const scalar=async(sql,args=[])=>Object.values((await db.query(sql,args)).rows[0])[0];
 const readSection=(id='qa-a')=>scalar('select to_jsonb(s) from public.doh_highway_control_sections s where id=$1',[id]);
 const audit=()=>scalar("select count(*)::int from public.doh_highway_audit_log where entity_kind='section'");
 const commit=(rows,confirmed=true)=>db.transaction(async tx=>{
  await tx.exec('set local role anon');
  const result=await tx.query('select public.pn2_highway_commit_control_section_csv_review_v1($1::jsonb,$2) result',
    [JSON.stringify(rows),confirmed]);
  return result.rows[0].result;
 });
 try{
  await installPGliteSupabaseFixture(db);
  await db.exec(await readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8'));
  await db.query("insert into public.doh_highway_maintenance_depots(id,depot_code,depot_name) values ($1,'qa-depot-a','หมวดสังเคราะห์หนึ่ง'),($2,'qa-depot-b','หมวดสังเคราะห์สอง')",[depotA,depotB]);
  await db.exec("insert into public.doh_highway_routes(id,route_code,official_name) values ('qa-route','4157','สายทดสอบ')");
  const seed=(id,name,lo,hi)=>db.query(`insert into public.doh_highway_control_sections (id,route_id,section_code,section_name,origin_name,destination_name,
   km_start_m,km_end_m,reference_geom,km_direction_status,geometry_revision,source_system,source_record_id,depot_id,updated_at)
   values($1,'qa-route','0101',$2,'ต้นทางเดิม','ปลายทางเดิม',$3,$4,$5::jsonb,'ascending',3,'manual','qa-origin',$6,'2026-12-21T10:00:00.001002Z')`,[id,name,lo,hi,JSON.stringify(geometry),depotA]);
  await seed('qa-a','ตอนสังเคราะห์ ก',0,2185);
  await seed('qa-b','ตอนสังเคราะห์ ข',5385,10500);
  const before=await readSection(),beforeB=await readSection('qa-b');
  const registry={routes:[{id:'qa-route',route_code:'4157',is_active:true}],sections:[before,beforeB],depot_assignment_v1:true,
   depots:[{id:depotA},{id:depotB}]};
  const patch=sections=>planControlSectionCsvReview(buildVisibleHighwayRegistryCsv(registry.routes,sections).csv,registry,{depotId:depotA}).rows;
  const [changeA,changeB]=patch([{...before,section_name:'ชื่อใหม่ ก'},{...beforeB,section_name:'ชื่อใหม่ ข'}]);
  assert.ok(changeA&&changeB);
  assert.deepEqual(patch([before,beforeB]),[]);
  assert.equal((await commit([])).changed_count,0);
  const unchanged=await commit([{...changeA,patch:{section_name:before.section_name}}]);
  assert.deepEqual([unchanged.changed_count,unchanged.unchanged_count],[0,1]);
  assert.deepEqual(await readSection(),before);
  assert.equal(await audit(),0);

  await assert.rejects(commit([changeA],false),/กรุณาตรวจไฟล์/);
  await assert.rejects(commit([{...changeA,patch:{...changeA.patch,origin_name:'พยายามแก้ต้นทาง'}}]),/แก้เฉพาะชื่อตอน/);
  await assert.rejects(commit([{...changeA,patch:{...changeA.patch,reference_geom:geometry}}]),/แก้เฉพาะชื่อตอน/);
  await assert.rejects(commit([changeA,changeA]),/ซ้ำ/);
  await assert.rejects(commit([{...changeA,expected:{...changeA.expected,section_name:'ชื่อไม่ตรง'}}]),e=>e.code==='40001');
  await assert.rejects(commit([{...changeA,expected:{...changeA.expected,updated_at:'2020-01-01T00:00:00Z'}}]),e=>e.code==='40001');
  await assert.rejects(commit([{...changeA,expected:{...changeA.expected,km_start_m:1}}]),e=>e.code==='40001');
  await db.query("update public.doh_highway_control_sections set depot_id=$1 where id='qa-b'",[depotB]);
  await assert.rejects(commit([changeA,changeB]),e=>e.code==='40001');
  assert.deepEqual(await readSection(),before,'later stale depot rolls back earlier update');
  assert.equal(await audit(),0,'rolled-back change adds no audit');
  await db.exec("delete from public.doh_highway_control_sections where id='qa-b'");
  await assert.rejects(commit([changeB]),e=>e.code==='40001');
  await seed('qa-replacement',beforeB.section_name,5385,10500);
  const replacement=await readSection('qa-replacement');
  await assert.rejects(commit([changeB]),e=>e.code==='40001');
  assert.deepEqual(await readSection('qa-replacement'),replacement);
  assert.equal(await scalar("select count(*)::int from public.doh_highway_control_sections"),2);

  const committed=await commit([changeA]);
  assert.equal(committed.supportsControlSectionCsvReviewV1,true);
  assert.equal(committed.changed_count,1);
  assert.equal(committed.updated_rows[0].section_id,before.id);
  assert.equal(committed.updated_rows[0].section_name,'ชื่อใหม่ ก');
  const saved=await readSection();
  assert.equal(saved.section_name,'ชื่อใหม่ ก');
  assert.notEqual(saved.updated_at,before.updated_at);
  assert.deepEqual({...saved,section_name:before.section_name,updated_at:before.updated_at},before);
  const h=await scalar("select public.pn2_highway_record_history_v1('section','qa-a')");
  assert.equal(h.entries.length,1);
  assert.equal(h.entries[0].beforeDoc.section_name,before.section_name);
  assert.equal(h.entries[0].afterDoc.section_name,saved.section_name);
  await assert.rejects(commit([changeA]),e=>e.code==='40001');
  assert.equal(await audit(),1,'stale replay does not write a second audit');
 }finally{await db.close();}
});
