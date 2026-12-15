import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {applyWorkCodeCatalog,normalizeState} from '../app.js';
import {createPGliteSupabaseFixture,installPGliteSupabaseFixture} from './pglite-supabase-fixture.mjs';
const filename='20261215103000_registry_segments_highway_section_fk.sql';
const sql=await readFile(new URL('../supabase/migrations/'+filename,import.meta.url),'utf8');
const snapshot=await readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8');
const uid='00000000-0000-0000-0000-000000000001';
const other='00000000-0000-0000-0000-000000000002';
const segment=(routeNumber,controlSection,extra={})=>({routeNumber,controlSection,sectionName:'fixture',kmStart:'0+010',kmEnd:'0+020',...extra});
const seed=[
 segment('42','201'),
 segment('0042','0202'),
 segment('0042','0202',{highwaySectionId:'amb-one',highwayRouteId:'r42'}),
 segment('0042','0201',{highwaySectionId:'foreign'}),
 segment('0042','0299'),
 segment('',''),
 segment('0043','0201'),
 segment('0043','0201',{highwaySectionId:'inactive',highwayRouteId:'r43'})
];
test('workspace-safe segment FK keeps existing authority and survives projection rebuild',async()=>{
 const db=await createPGliteSupabaseFixture();
 try{
  await installPGliteSupabaseFixture(db);
  await db.exec(snapshot.split('-- Source: '+filename)[0]);
  await db.query("insert into public.pn2_workspaces(workspace_id,revision,document) values($1,0,'{}')",[uid]);
  await db.query('insert into public.pn2_fiscal_years(workspace_id,year) values($1,2569)',[uid]);
  await db.query("insert into public.pn2_funding_sources(workspace_id,id,name) values($1,'DOH','Synthetic')",[uid]);
  await db.query(`insert into public.doh_highway_routes(id,workspace_id,route_code,official_name)
   values('r42',$1,'0042','Fixture'),('alt42',$1,'42','Fixture'),('r43',$1,'0043','Fixture'),('rx',$2,'0042','Fixture')`,[uid,other]);
  await db.query(`insert into public.doh_highway_control_sections(id,workspace_id,route_id,section_code,section_name,km_start_m,km_end_m,is_active)
   values ('unique',$1,'r42','0201','Fixture',0,100,true),('amb-one',$1,'r42','0202','Fixture',0,100,true),
    ('amb-two',$1,'alt42','202','Fixture',100,200,true),('inactive',$1,'r43','0201','Fixture',0,100,false),
    ('foreign',$2,'rx','0201','Fixture',0,100,true)`,[uid,other]);
  const insert=(id,segments)=>db.query(`insert into public.pn2_contract_registry(workspace_id,id,contract_no,fiscal_year,funding_source,title,start_date,end_date,base_days,payload)
   values ($1,$2,$2,2569,'DOH','Fixture','2026-10-01','2026-10-07',7,$3)`,[uid,id,JSON.stringify({segments})]);
  await insert('historical',seed);
  const workspaceBefore=(await db.query('select document,revision from public.pn2_workspaces where workspace_id=$1',[uid])).rows;
  const ids=async id=>(await db.query(`select highway_section_id from public.pn2_registry_segments where workspace_id=$1 and registry_id=$2 order by ordinal`,[uid,id])).rows.map(x=>x.highway_section_id);
  const payload=async id=>(await db.query('select payload from public.pn2_contract_registry where workspace_id=$1 and id=$2',[uid,id])).rows[0].payload;
  await db.exec(sql);
  const after=['unique',null,'amb-one',null,null,null,null,'inactive'];
  assert.deepEqual(await ids('historical'),after);
  assert.deepEqual((await payload('historical')).segments,seed);
  await db.exec(sql);
  assert.deepEqual(await ids('historical'),after);
  await insert('current',[seed[0],seed[2],seed[1]]);
  assert.deepEqual(await ids('current'),['unique','amb-one',null]);
  await db.query(`update public.pn2_contract_registry set payload=$3 where workspace_id=$1 and id=$2`,
   [uid,'current',JSON.stringify({segments:[seed[2],seed[0],seed[1]]})]);
  assert.deepEqual(await ids('current'),['amb-one','unique',null]);
  for(const explicit of [
   segment('0042','0201',{highwaySectionId:'foreign'}),
   segment('0042','0201',{highwaySectionId:'does-not-exist'}),
   segment('0042','0201',{highwaySectionId:'amb-one'}),
   segment('0042','0201',{highwaySectionId:'unique',highwayRouteId:'alt42'})
  ])await assert.rejects(insert('rejected',[explicit]),e=>e.code==='23514');
  await assert.rejects(db.query(`update public.pn2_registry_segments set highway_section_id='foreign' where workspace_id=$1 and registry_id='current'`,[uid]),e=>e.code==='23503');
  await db.query(`update public.doh_highway_control_sections set is_active=false where id='unique'`);
  assert.deepEqual(await ids('current'),['amb-one','unique',null]);
  await assert.rejects(db.query(`delete from public.doh_highway_control_sections where id='unique'`),e=>e.code==='23503');
  const security=(await db.query(`select convalidated, not has_function_privilege('anon','public.pn2_registry_resolve_highway_section(uuid,jsonb,text,text,boolean)','execute') as helper_private
   from pg_constraint where conrelid='public.pn2_registry_segments'::regclass and conname='pn2_registry_segments_highway_section_fk'`)).rows;
  assert.deepEqual(security,[{convalidated:true,helper_private:true}]);
  assert.deepEqual((await db.query('select document,revision from public.pn2_workspaces where workspace_id=$1',[uid])).rows,workspaceBefore);
  await db.exec(`begin;
   drop trigger pn2_registry_segment_highway_link on public.pn2_registry_segments;
   alter table public.pn2_registry_segments drop constraint pn2_registry_segments_highway_section_fk;
   drop index public.pn2_registry_segments_highway_section_idx;
   alter table public.pn2_registry_segments drop column highway_section_id;
   drop index public.doh_highway_sections_workspace_id_uidx;
   drop function public.pn2_registry_segment_highway_link();
   drop function public.pn2_registry_resolve_highway_section(uuid,jsonb,text,text,boolean);
   notify pgrst, 'reload schema';
   commit;`);
  await insert('legacy-after-rollback',[seed[0]]);
  assert.equal((await db.query("select road_no from public.pn2_registry_segments where registry_id='legacy-after-rollback'")).rows[0].road_no,'42');
  assert.deepEqual((await payload('historical')).segments,seed);
 }finally{await db.close()}
});

test('current Open Access contract patch RPC writes and re-reads an explicit section link after route retirement',async()=>{
 const db=await createPGliteSupabaseFixture();
 try{
  await installPGliteSupabaseFixture(db);
  await db.exec(snapshot);
  const base=applyWorkCodeCatalog(normalizeState({version:1,years:[2569],projects:[],contractRegistry:[],categories:[],settings:{title:'Fixture'},reports:[],audit:[]}));
  base.reports=[{id:'QA-FK-REPORT',year:2569,funding:'DOH',title:'Fixture',start:'2026-10-13',end:'2026-10-19',reference:'2026-10-19',locked:false,imported:false,entries:{}}];
  await db.query('select public.pn2_save_workspace($1,0)',[JSON.stringify(base)]);
  await db.query(`insert into public.doh_highway_routes(id,workspace_id,route_code,official_name) values('rpc-route',$1,'0042','Fixture')`,[uid]);
  await db.query(`insert into public.doh_highway_control_sections(id,workspace_id,route_id,section_code,section_name,km_start_m,km_end_m) values
   ('rpc-sec',$1,'rpc-route','0201','Fixture',0,100),('rpc-other',$1,'rpc-route','0202','Fixture',100,200)`,[uid]);
  const current=()=>db.query('select document,revision from public.pn2_workspaces where workspace_id=$1',[uid]).then(r=>r.rows[0]);
  const record={id:'QA-REG-FK',contract:'QA/2569',title:'Synthetic only',year:2569,funding:'DOH',duration:7,start:'2026-10-01',end:'2026-10-07',originalEnd:'2026-10-07',extensions:[],segments:[segment('0042','0201',{highwaySectionId:'rpc-sec',highwayRouteId:'rpc-route'})]};
  const patch=async (row,revision)=>{
   await db.exec('set role anon');
   try{
    return (await db.query('select public.pn2_patch_workspace($1,$2,$3) as response',
     [{collections:{contractRegistry:{upsert:[row],remove:[]}}},revision,'ทดสอบเท่านั้น'])).rows[0].response;
   }finally{await db.exec('reset role')}
  };
  const rev=Number((await current()).revision);
  assert.equal(Number((await patch(record,rev)).revision),rev+1);
  const linked=() => db.query(`select highway_section_id,payload->'segments'->0->>'highwaySectionId' as public_link
   from public.pn2_registry_segments s join public.pn2_contract_registry r on (s.workspace_id,s.registry_id)=(r.workspace_id,r.id)
   where s.workspace_id=$1 and s.registry_id='QA-REG-FK'`,[uid]).then(r=>r.rows);
  assert.deepEqual(await linked(),[{highway_section_id:'rpc-sec',public_link:'rpc-sec'}]);
  const loaded=await db.transaction(async tx=>{
   await tx.exec('set local role anon');
   return (await tx.query("select public.pn2_load_screen('DOH',2569,null) as data")).rows[0].data;
  });
  assert.equal(loaded.contractRegistry.find(r=>r.id===record.id).segments[0].highwaySectionId,'rpc-sec');
  const saved=await current();
  await assert.rejects(patch({...record,segments:[segment('0042','0201',{highwaySectionId:'rpc-other',highwayRouteId:'rpc-route'})]},rev+1),e=>e.code==='23514');
  assert.deepEqual(await current(),saved);
  assert.deepEqual(await linked(),[{highway_section_id:'rpc-sec',public_link:'rpc-sec'}]);
 }finally{await db.close()}
});
