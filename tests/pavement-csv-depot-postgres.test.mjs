import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createPGliteSupabaseFixture,installPGliteSupabaseFixture} from './pglite-supabase-fixture.mjs';
import {buildPavementPublicExportCsv,planPavementDepotReviewCsv} from '../roadnet.js';

test('Pavement returned CSV stages and commits the exact reviewed changes across two sections',async()=>{
 const db=await createPGliteSupabaseFixture();
 const rpc=(sql,args=[])=>db.transaction(async tx=>{
  await tx.exec('set local role anon');
  return (await tx.query(sql,args)).rows[0]?.value;
 });
 const data=async()=>(await db.query("select jsonb_agg(to_jsonb(p) order by id) as value from public.doh_highway_pavement_segments p")).rows[0].value;
 try{
  await installPGliteSupabaseFixture(db);
  await db.exec(await readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8'));
  await db.exec(`
   insert into public.doh_highway_routes(id,route_code,official_name) values ('pv-road','0042','Test road');
   insert into public.doh_highway_control_sections(id,route_id,section_code,section_name,km_start_m,km_end_m)
   values ('pv-s1','pv-road','0201','A',1000,2000),('pv-s2','pv-road','0202','B',2000,3000);
   insert into public.doh_highway_pavement_segments(id,section_id,km_start_m,km_end_m,survey_year,lane,surface_type,width_m,details)
   values ('pv-a','pv-s1',1000,1400,2569,'all','AC.',7,'{"lanes_left":1,"lanes_right":1}'),
          ('pv-b','pv-s2',2000,2400,2569,'all','AC.',7,'{"lanes_left":1,"lanes_right":1}'),
          ('pv-c','pv-s2',2400,2800,2569,'all','AC.',7,'{"lanes_left":1,"lanes_right":1}');
  `);
  const before=await data();
  const registry=await rpc('select public.pn2_highway_list_registry(null,null,false) as value');
  const ledger=await rpc("select public.pn2_highway_list_segments(null,'pavement',null) as value");
  // The tracked compatibility migration deliberately withholds this capability.
  // The browser therefore stays blocked on this baseline; test its guarded SQL writer separately.
  assert.equal(ledger.pavement_details_csv_v2,undefined);
  const csv=buildPavementPublicExportCsv(ledger.segments.map(r=>({...r,route_code:'0042',section_code:r.section_id==='pv-s1'?'0201':'0202',lanes_left:r.id==='pv-c'?1:2})));
  const plan=planPavementDepotReviewCsv(csv,{...registry,segments:ledger.segments,fallbackYear:2569});
  assert.equal(plan.reviewRows.filter(r=>r.status==='unchanged').length,1);
  assert.deepEqual(plan.rows.map(r=>r.normalized.pavement_expected_id),['pv-a','pv-b']);
  assert.deepEqual(await data(),before);
  const payload={kind:'pavement_xml',file_name:'พิสูจน์.csv',file_sha256:'b'.repeat(64),survey_year:2569,rows:plan.rows};
  const result=await rpc('select public.pn2_highway_stage_import($1::jsonb) as value',[JSON.stringify(payload)]);
  assert.deepEqual(await data(),before,'staging does not write ledger');
  const saved=await rpc('select public.pn2_highway_commit_import($1) as value',[result.batch.id]);
  assert.equal(saved.committed,2);
  assert.equal(saved.skipped,0);
  const after=await data();
  assert.deepEqual(after.map(r=>r.details.lanes_left),[2,2,1]);
  assert.deepEqual(after.map(r=>r.lanes_total),[3,3,2]);
  assert.deepEqual(after.map(r=>r.source_batch_id),[result.batch.id,result.batch.id,null]);
  assert.deepEqual(after[2],before[2],'unchanged row receives neither new revision nor batch metadata');
  for(let i=0;i<2;i++){
   const row=after[i];
   assert.deepEqual({...row,details:before[i].details,updated_at:before[i].updated_at,
    source_batch_id:before[i].source_batch_id,lanes_total:before[i].lanes_total},before[i]);
  }
 }finally{await db.close();}
});
