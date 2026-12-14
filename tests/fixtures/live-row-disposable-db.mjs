import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {btree_gist} from '@electric-sql/pglite/contrib/btree_gist';
import {installPGliteSupabaseFixture} from '../pglite-supabase-fixture.mjs';

const migrations=['20261208112158_highway_registry.sql','20261208130338_highway_phase2.sql',
 '20261212101000_highway_segment_open_writes.sql','20261213192249_highway_row_stored_distance.sql'];
const route='live-qa-route',section='live-qa-section';
export async function openLiveRowFixture(){
 const db=new PGlite({extensions:{btree_gist}}),issued=new Set();
 const one=async(sql,params=[])=>Object.values((await db.query(sql,params)).rows[0])[0];
 const counts=()=>one(`select jsonb_build_object('rows',(select count(*) from doh_highway_row_segments),'audit',(select count(*) from doh_highway_audit_log),
 'stageRows',(select count(*) from doh_highway_import_rows),'batches',(select count(*) from doh_highway_import_batches),
 'sections',(select count(*) from doh_highway_control_sections),'routes',(select count(*) from doh_highway_routes))`);
 try{
  await installPGliteSupabaseFixture(db);
  for(const m of migrations)await db.exec(await readFile(new URL('../../supabase/migrations/'+m,import.meta.url),'utf8'));
  await db.exec(await readFile(new URL('./row-csv-exact-match-noop.sql',import.meta.url),'utf8'));
  await db.exec(`create extension btree_gist;
   alter table doh_highway_row_segments add constraint doh_highway_row_active_interval_excl
    exclude using gist (workspace_id with =,section_id with =,int4range(km_start_m,km_end_m,'[)') with &&,
     (case side when 'left' then int4range(0,1,'[)') when 'right' then int4range(1,2,'[)') else int4range(0,2,'[)') end) with &&)
    where (is_active);
   insert into doh_highway_routes (id,route_code,official_name) values ('live-qa-route','0042','Synthetic QA route');
   insert into doh_highway_control_sections(id,route_id,section_code,section_name,km_start_m,km_end_m)
    values ('live-qa-section','live-qa-route','0201','Synthetic QA section',10000,30000);
   insert into doh_highway_row_segments (id,section_id,side,km_start_m,km_end_m,row_width_left_m,row_width_right_m,legal_reference,geometry)
    select 'synthetic-row-'||n,'live-qa-section','both',10000+n*600,10200+n*600,5,5,'fixture-'||n,'{"type":"LineString","coordinates":[[101,6],[101.001,6.001]]}'::jsonb from generate_series(0,9) n;`);
  const originals=()=>one("select jsonb_agg(to_jsonb(r) order by r.id) from doh_highway_row_segments r where r.id like 'synthetic-row-%'");
  return {
   route,section,counts,originals,
   async removeAdded(){
    const count=await one("with removed as (delete from doh_highway_row_segments where section_id='live-qa-section' and km_start_m=12050 and km_end_m=12200 and id not like 'synthetic-row-%' returning id) select count(*)::int from removed");
    assert.equal(count,1);return counts();
   },
   async rpc(name,args){
    switch(name){
     case 'pn2_highway_list_registry':return one('select pn2_highway_list_registry(null,null,false)');
     case 'pn2_highway_list_segments':
      assert.ok(['pavement','row'].includes(args.requested_kind));return one('select pn2_highway_list_segments(null,$1,null)',[args.requested_kind]);
     case 'pn2_highway_list_import_batch':
      assert.ok(!args.requested_batch_id||issued.has(args.requested_batch_id));return one('select pn2_highway_list_import_batch($1)',[args.requested_batch_id??null]);
     case 'pn2_highway_stage_import':{
      const p=args.payload;
      assert.equal(p.file_name,'synthetic-roundtrip.csv');assert.equal(p.kind,'row_csv');assert.equal(p.rows.length,11);
      const rows=p.rows.map(x=>x.normalized);
      assert.ok(rows.every(x=>x.section_id===section&&x.side==='both'));
      assert.equal(rows[4].km_start_m,12050);assert.equal(rows[4].km_end_m,12200);
      assert.equal(rows.filter(x=>x.km_start_m===12050).length,1);
      const result=await one('select pn2_highway_stage_import($1::jsonb)',[JSON.stringify(p)]);
      assert.ok(result.batch?.id);issued.add(result.batch.id);return result;
     }
     case 'pn2_highway_commit_import':
      assert.ok(issued.has(args.requested_batch_id));return one('select pn2_highway_commit_import($1)',[args.requested_batch_id]);
     default:throw Error('Disallowed fixture RPC');
    }
   },
   async cleanup(){
    try{
     const before=await counts();
     await db.exec("delete from doh_highway_row_segments where section_id='live-qa-section' and km_start_m=12050 and km_end_m=12200 and id not like 'synthetic-row-%'; delete from doh_highway_audit_log; delete from doh_highway_import_rows; delete from doh_highway_import_batches;");
     const after=await counts();assert.equal(after.rows,10);
     for(const key of ['audit','stageRows','batches'])assert.equal(after[key],0);
     return {before,after,originals:await originals(),fixtureClosed:true};
    }finally{await db.close();}
   }
  };
 }catch(e){await db.close();throw e;}
}
