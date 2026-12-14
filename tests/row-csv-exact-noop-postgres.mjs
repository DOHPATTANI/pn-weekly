import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {createPGliteSupabaseFixture,installPGliteSupabaseFixture} from './pglite-supabase-fixture.mjs';

test('ROW CSV inserts the new interval without rewriting unchanged exact matches',async()=>{
 const db=await createPGliteSupabaseFixture(),shape={type:'LineString',coordinates:[[101,6],[101.001,6.001]]};
 const one=async(sql,params=[])=>Object.values((await db.query(sql,params)).rows[0])[0];
 const originals=()=>one("select jsonb_agg(to_jsonb(r) order by r.id) from doh_highway_row_segments r where r.id like 'round-original-%'");
 const build=(id,rows)=>one('select pn2_highway_stage_import($1::jsonb)',[JSON.stringify({
  kind:'row_csv',file_name:id+'.csv',file_sha256:(id==='roundtrip'?'a':'b').repeat(64),rows:rows.map(normalized=>({normalized}))
 })]);
 const row=(km,end,i)=>({section_id:'round-section',side:'both',km_start_m:km,km_end_m:end,row_width_left_m:5,row_width_right_m:5,legal_reference:'row-'+i});
 try{
  await installPGliteSupabaseFixture(db);
  await db.exec(await readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8'));
  await db.exec("insert into doh_highway_routes(id,route_code,official_name) values ('round-route','0042','Fixture'); insert into doh_highway_control_sections(id,route_id,section_code,section_name,km_start_m,km_end_m) values ('round-section','round-route','0201','Fixture section',10000,30000);");
  const rows=Array.from({length:10},(_,i)=>row(10000+600*i,10200+600*i,i));
  for(const [i,r] of rows.entries())await db.query('insert into doh_highway_row_segments(id,section_id,side,km_start_m,km_end_m,row_width_left_m,row_width_right_m,legal_reference,geometry) values($1,$2,$3,$4,$5,$6,$7,$8,$9)',[
   'round-original-'+i,r.section_id,r.side,r.km_start_m,r.km_end_m,r.row_width_left_m,r.row_width_right_m,r.legal_reference,shape
  ]);
  const before=await originals(),inserted=row(12050,12200,999);
  const batch=await build('roundtrip',[...rows.slice(0,4),inserted,...rows.slice(4)]);
  assert.ok(batch.batch?.id);
  const result=await one('select pn2_highway_commit_import($1)',[batch.batch.id]);
  assert.equal(result.batch.committed_count,1);
  assert.equal(result.batch.skipped_count,10);
  assert.deepEqual(await originals(),before);
  const created=await one('select id from doh_highway_row_segments where km_start_m=12050 and km_end_m=12200 and source_batch_id=$1',[batch.batch.id]);
  assert.match(created,/^HWY-ROW-/);
  assert.equal(await one("select count(*)::int from doh_highway_audit_log where action='import_row_update'"),0);
  await db.query('delete from doh_highway_row_segments where id=$1',[created]);
  await db.query('delete from doh_highway_import_rows where batch_id=$1',[batch.batch.id]);
  await db.query('delete from doh_highway_import_batches where id=$1',[batch.batch.id]);
  assert.deepEqual(await originals(),before);
  const partial=await build('change',[{...rows[0],row_width_left_m:6,row_width_right_m:null,legal_reference:null}]);
  const result2=await one('select pn2_highway_commit_import($1)',[partial.batch.id]);
  assert.equal(result2.batch.committed_count,1);
  const after=await originals();
  assert.equal(after[0].row_width_left_m,6);
  assert.equal(after[0].row_width_right_m,5);
  assert.deepEqual(after[0].geometry,shape);
  assert.equal(after[0].legal_reference,'row-0');
  assert.deepEqual(after.slice(1),before.slice(1));
 }finally{await db.close();}
});
