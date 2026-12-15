import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import {selectControlSectionTwoLaneDistance as calculate} from '../app.js';
import {createPGliteSupabaseFixture,installPGliteSupabaseFixture} from './pglite-supabase-fixture.mjs';

test('read-only thin pavement RPC preserves canonical two-lane effects without returning geometry or notes',async()=>{
 const db=await createPGliteSupabaseFixture();
 const one=async(q,p=[])=>Object.values((await db.query(q,p)).rows[0])[0];
 const sec={id:'qa-sec',kmStartM:1000,kmEndM:5000};
 const shape={type:'LineString',coordinates:[[101,6],[101.02,6.02]]};
 const limits=(start,end,counts)=>({road_type:'ทางหลัก',lanes_left:counts,lanes_right:counts,road_form:'ทางหลัก',note:'not part of distance'});
 const put=(id,s,a,b,extra,active=true)=>db.query('insert into doh_highway_pavement_segments(id,section_id,side,lane,survey_year,surface_type,km_start_m,km_end_m,geometry,details,is_active) values($1,$2,$3,$4,2569,$5,$6,$7,$8,$9,$10)',[id,s,'both','all','AC.',a,b,shape,extra,active]);
 try{
  await installPGliteSupabaseFixture(db);
  await db.exec(await readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8'));
  assert.deepEqual((await one('select public.pn2_highway_pavement_distance_v1()')).segments,[]);
  await db.exec("insert into doh_highway_routes(id,route_code,official_name) values('qa-road','0042','Fixture'); insert into doh_highway_control_sections(id,route_id,section_code,section_name,km_start_m,km_end_m) values('qa-sec','qa-road','0201','Fixture',1000,5000),('qa-other','qa-road','0202','Fixture',6000,9000);");
  await put('qa-main-1','qa-sec',1000,3000,limits(1000,3000,1));
  await put('qa-main-2','qa-sec',3000,5000,limits(3000,5000,2));
  await put('qa-parallel','qa-sec',2000,3000,{...limits(2000,3000,4),road_type:'ทางขนาน'});
  await put('qa-other','qa-other',6000,9000,{roadType:'ทางหลัก',lanesLeft:1,lanesRight:1});
  await put('qa-disabled','qa-sec',3500,4500,limits(3500,4500,4),false);
  const snapshot=()=>one("select jsonb_agg(to_jsonb(p) order by p.id) from doh_highway_pavement_segments p");
  const before=await snapshot();
  await db.exec('set role anon');
  const full=await one("select public.pn2_highway_list_segments(null,'pavement',null)");
  const thin=await one("select public.pn2_highway_pavement_distance_v1()");
  assert.equal(thin.kind,'pavement-distance-v1');
  assert.deepEqual(thin.segments.map(x=>x.id),full.segments.map(x=>x.id));
  for(const active of [sec,{id:'qa-other',kmStartM:6000,kmEndM:9000}]){
   assert.deepEqual(calculate(active,{pavementSegments:thin.segments}),calculate(active,{pavementSegments:full.segments}));
  }
  assert.equal(calculate(sec,{pavementSegments:thin.segments}).km,6);
  assert.ok(thin.segments.every(r=>!('geometry'in r)&&!('note'in r)&&!('surface_type'in r)));
  assert.ok(JSON.stringify(thin).length<JSON.stringify(full).length);
  await db.exec('reset role');
  assert.deepEqual(await snapshot(),before);
  await db.exec('drop function public.pn2_highway_pavement_distance_v1()');
  assert.deepEqual(await snapshot(),before);
  assert.deepEqual(await one("select public.pn2_highway_list_segments(null,'pavement',null)"),full);
 }finally{await db.close();}
});

