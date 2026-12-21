import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import {createPGliteSupabaseFixture, installPGliteSupabaseFixture} from './pglite-supabase-fixture.mjs';

const sha='c21da34228552c77152d4ec9cdd06f2727893b0e6febc474b1e3ae22e09ffca2';
const workspace='00000000-0000-0000-0000-000000000001';
const line=(a,b,y=6.7)=>({type:'LineString',coordinates:[[a,y],[b,y]]});
const json=x=>JSON.stringify(x);
const shared=line(101,101.1),rowAxis=line(101,101.1,6.8);
const left=line(101.1,101.2),right=line(101.2,101.1,6.702), latest=line(101.1,101.21,6.701);
const rowBounds=[[0,1000],[1000,2000],[2000,3000],[3000,4000]];
const ids=['qa-shared','qa-pair','qa-held','qa-away'];
const feature=(i,source_id,direction,geometry)=>({
 section_id:ids[i],route_code:'0415',section_code:'0101',km_start_m:rowBounds[i][0],km_end_m:rowBounds[i][1],source_id,direction,geometry
});
const batch={schema:'pn-weekly-operational-source-preview-v1',source_sha256:sha,features:[
 feature(0,'shared','BOTH',shared),
 feature(1,'pair-left','A_TO_B',left),feature(1,'pair-right','B_TO_A',right),
 feature(2,'held-left','A_TO_B',left),feature(2,'held-right','B_TO_A',right)
]};

test('operational source requires exact route, station and approvals and never reads or changes ROW',async()=>{
 const db=await createPGliteSupabaseFixture();
 const scalar=async(sql,args=[])=>Object.values((await db.query(sql,args)).rows[0])[0];
 const preview=x=>scalar('select public.pn2_highway_load_operational_source_v1($1::jsonb)',[json(x)]);
 const commit=(x,r)=>scalar('select public.pn2_highway_load_operational_source_v1($1::jsonb,$2::jsonb)',[json(x),json(r)]);
 const read=async()=> (await scalar('select public.pn2_highway_read_operational_source_v1()')).operational_source_v1;
 try{
  await installPGliteSupabaseFixture(db);
  const schema=await readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8');
  await db.exec(schema);
  // The new table is absent from sources without an explicit intake receipt.
  await db.exec("insert into public.doh_highway_routes(id,route_code,official_name) values ('qa-route','0415','แนวสังเคราะห์')");
  for(const [i,id] of ids.entries())await db.query(
   "insert into public.doh_highway_control_sections(id,route_id,section_code,section_name,km_start_m,km_end_m,reference_geom,km_direction_status) values ($1,'qa-route','0101','ตอนทดสอบ',$2,$3,$4::jsonb,'ascending')",
   [id,...rowBounds[i],json(rowAxis)]);
  await db.query(`insert into public.doh_highway_row_segments(id,section_id,km_start_m,km_end_m,geometry,row_width_left_m,row_width_right_m)
    values ('qa-row','qa-shared',100,200,$1::jsonb,17,22)`,[json(rowAxis)]);
  await db.exec("insert into public.doh_highway_pavement_segments(id,section_id,km_start_m,km_end_m,lane,surface_type,survey_year) values ('qa-pavement','qa-pair',1200,1350,'L1','AC',2569)");
  for(const [side,source,geometry] of [['left','pair-left',left],['right','pair-right',right]])await db.query(`
   insert into public.doh_highway_direction_scope_v2 (section_id,side,workspace_id,route_id,km_start_m,km_end_m,km_direction_status,west,south,east,north,source_id,source_file_sha256,source_geometry,read_enabled)
   values ('qa-pair',$1,$2,'qa-route',1000,2000,'ascending',100,6,102,8,$3,$4,$5::jsonb,true)`,[side,workspace,source,sha,json(geometry)]);
  assert.deepEqual(await read(),{section_lines:[],pavement_lines:[]});

  const capture=()=>scalar(`select jsonb_build_object('sections',(select jsonb_agg(to_jsonb(s) order by id) from public.doh_highway_control_sections s),
    'row',(select to_jsonb(w) from public.doh_highway_row_segments w where id='qa-row'),
    'scope',(select jsonb_agg(to_jsonb(g) order by side) from public.doh_highway_direction_scope_v2 g))`);
  const untouched=await capture();

  const wrongStart=structuredClone(batch); wrongStart.features[0].km_start_m=1;
  await assert.rejects(preview(wrongStart),/exact active route/);
  const wrongId=structuredClone(batch); wrongId.features[0].section_id='qa-away';
  await assert.rejects(preview(wrongId),/exact active route/);
  const invalid=structuredClone(batch); invalid.features[0].geometry=line(0,1);
  await assert.rejects(preview(invalid),/invalid geometry/);
  const duplicate=structuredClone(batch); duplicate.features.push(duplicate.features[0]);
  await assert.rejects(preview(duplicate),/Duplicate or incomplete/);
  const wrongHash=structuredClone(batch); wrongHash.source_sha256='e'.repeat(64);
  await assert.rejects(preview(wrongHash),/source hash mismatch/);
  const revised=structuredClone(batch); revised.features[1].geometry=latest;
  const held=await preview(revised);
  assert.equal(held.paired_sections,0);assert.equal(held.held_pair_sections,2);
  const r=await preview(batch);
  assert.deepEqual([r.shared_sections,r.paired_sections,r.held_pair_sections],[1,1,1]);
  assert.deepEqual(await read(),{section_lines:[],pavement_lines:[]});
  await assert.rejects(commit(revised,r),/preview has changed/);
  assert.equal((await commit(batch,r)).added_sections,2);
  assert.equal((await commit(batch,r)).added_sections,0);
  assert.deepEqual(await capture(),untouched);

  let output=await read();
  assert.deepEqual(output.section_lines.map(x=>[x.section_id,x.side]),[['qa-pair','left'],['qa-pair','right'],['qa-shared','both']]);
  assert.deepEqual(output.section_lines.find(x=>x.side==='both').geometry,shared);
  assert.deepEqual(output.pavement_lines,[],'initial inferred clipping never exported');
  const paving=await scalar("select public.pn2_highway_read_pavement_direction_v1('qa-pavement','qa-pair','left')");
  assert.equal(paving.status,'ready');
  await db.query("insert into public.doh_pavement_direction_segment_versions_v1(pavement_id,side,revision,scope,geometry) values ('qa-pavement','left',2,$1::jsonb,$2::jsonb)",[json(paving.scope),json(paving.geometry)]);
  await db.query("insert into public.doh_highway_direction_versions_v2(section_id,side,revision,activation_revision,geometry,saved_from,saved_owner_id) values ('qa-pair','left',2,1,$1::jsonb,'control','qa-pair')",[json(latest)]);
  output=await read();
  assert.deepEqual(output.section_lines.find(x=>x.side==='left').geometry,left,'map cannot label edited geometry as uploaded source');
  const edit=await scalar("select public.pn2_highway_read_direction_line_v2('control','qa-pair','qa-pair','left')");
  assert.equal(edit.revision,2);
  assert.deepEqual(edit.geometry,latest,'the ordinary editor still reads its latest saved edit');
  assert.deepEqual(output.pavement_lines,[],'stored pavement edits are not proof of original upload');
  await db.exec('set role anon');
  assert.equal((await read()).section_lines.length,3);
  await assert.rejects(preview(batch),/permission denied/);
  await assert.rejects(db.query('select section_id from public.doh_highway_operational_sources_v1'),/permission denied/);
  await db.exec('reset role');
  await db.exec("update public.doh_highway_direction_scope_v2 set read_enabled=false where section_id='qa-pair' and side='left'");
  output=await read();
  assert.deepEqual(output.section_lines.map(x=>x.section_id),['qa-shared']);
  assert.deepEqual(output.pavement_lines,[]);
  await db.exec("update public.doh_highway_control_sections set km_end_m=999 where id='qa-shared'");
  assert.deepEqual(await read(),{section_lines:[],pavement_lines:[]},'stale station or gate excludes a source, not fallback to ROW');
 }finally{await db.close();}
});
