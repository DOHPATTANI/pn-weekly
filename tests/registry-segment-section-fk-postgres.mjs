import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {applyWorkCodeCatalog,normalizeState} from '../app.js';
import {createPGliteSupabaseFixture,installPGliteSupabaseFixture} from './pglite-supabase-fixture.mjs';
const filename='20261215103000_registry_segments_highway_section_fk.sql';
const sql=await readFile(new URL('../supabase/migrations/'+filename,import.meta.url),'utf8');
const snapshot=await readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8');
const priorSnapshot=snapshot.split('-- Source: '+filename)[0];
const writerStart=priorSnapshot.lastIndexOf('CREATE OR REPLACE FUNCTION public.pn2_sync_registry_relations()');
const writerEnd=priorSnapshot.indexOf('END $$;',writerStart)+6;
const priorWriter=priorSnapshot.slice(writerStart,writerEnd);
assert.ok(priorWriter.startsWith('CREATE OR REPLACE FUNCTION public.pn2_sync_registry_relations()'));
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
  await db.exec(priorSnapshot);
  await db.query("insert into public.pn2_workspaces(workspace_id,revision,document) values($1,0,'{}')",[uid]);
  await db.query('insert into public.pn2_fiscal_years(workspace_id,year) values($1,2569)',[uid]);
  await db.query("insert into public.pn2_funding_sources(workspace_id,id,name) values($1,'DOH','Synthetic'),($1,'PROVINCE','Synthetic province')",[uid]);
  await db.query(`insert into public.doh_highway_routes(id,workspace_id,route_code,official_name)
   values('r42',$1,'0042','Fixture'),('alt42',$1,'42','Fixture'),('r43',$1,'0043','Fixture'),('rx',$2,'0042','Fixture')`,[uid,other]);
  await db.query(`insert into public.doh_highway_control_sections(id,workspace_id,route_id,section_code,section_name,km_start_m,km_end_m,is_active)
   values ('unique',$1,'r42','0201','Fixture',0,100,true),('amb-one',$1,'r42','0202','Fixture',0,100,true),
    ('amb-two',$1,'alt42','202','Fixture',100,200,true),('inactive',$1,'r43','0201','Fixture',0,100,false),
    ('foreign',$2,'rx','0201','Fixture',0,100,true)`,[uid,other]);
  const insert=(id,segments,funding='DOH')=>db.query(`insert into public.pn2_contract_registry(workspace_id,id,contract_no,fiscal_year,funding_source,title,start_date,end_date,base_days,payload)
   values ($1,$2,$2,2569,$4,'Fixture','2026-10-01','2026-10-07',7,$3)`,[uid,id,JSON.stringify({segments}),funding]);
  await insert('historical',seed);
  const workspaceBefore=(await db.query('select document,revision from public.pn2_workspaces where workspace_id=$1',[uid])).rows;
  const ids=async id=>(await db.query(`select highway_section_id from public.pn2_registry_segments where workspace_id=$1 and registry_id=$2 order by ordinal`,[uid,id])).rows.map(x=>x.highway_section_id);
  const payload=async id=>(await db.query('select payload from public.pn2_contract_registry where workspace_id=$1 and id=$2',[uid,id])).rows[0].payload;
  await db.exec(sql);
  const after=['unique','amb-one','amb-one',null,null,null,null,'inactive'];
  for(const funding of ['DOH','PROVINCE']){
   const row=segment('42','0201',{kmStart:'0+000',kmEnd:'0+100'});
   const key='new-import-'+funding;
   await insert(key,[row],funding);
   assert.deepEqual(await ids(key),['unique']);
   assert.deepEqual((await payload(key)).segments,[row],'authoritative FK is stored separately from original payload');
  }
  const strict=[
   segment('0042','0201',{sectionName:'  Fixture  ตอน 1 ',kmStart:'0+010',kmEnd:'0+100'}),
   segment('0042','0201',{sectionName:'similar Fixture'}),
   segment('0042','0201',{kmStart:'0+090',kmEnd:'0+120'}),
   segment('0042','0201',{kmStart:'0+021',kmEnd:'0+004'}),
   segment('0042','0201',{kmEnd:''}),
   segment('0042','0201',{kmEnd:'1,357+700'}),
   segment('0042','0201',{kmStart:'0+100',kmEnd:'0+100'}),
   segment('0042','0201',{kmStart:10,kmEnd:80}),
   segment('0042','0201',{kmStart:10.5,kmEnd:80}),
   segment('0042','0203',{sectionName:'Fixture'}),
   segment('0042','0201',{kmEnd:'',highwaySectionId:'unique',highwayRouteId:'r42'})
  ];
  await insert('strict',[...strict]);
  assert.deepEqual(await ids('strict'),['unique',null,null,null,null,null,null,'unique',null,null,'unique']);
  assert.deepEqual((await payload('strict')).segments,strict);
  await db.query(`insert into public.doh_highway_control_sections(id,workspace_id,route_id,section_code,section_name,km_start_m,km_end_m)
   values('overlap',$1,'alt42','201','Fixture',0,100)`,[uid]);
  await insert('no-guess',[segment('0042','0201')]);
  assert.deepEqual(await ids('no-guess'),[null],'never pick among two active full-evidence candidates');
  await db.query("delete from public.doh_highway_control_sections where id='overlap'");


  assert.deepEqual(await ids('historical'),after);
  assert.deepEqual((await payload('historical')).segments,seed);
  await db.exec(sql);
  assert.deepEqual(await ids('historical'),after);
  const editHistorical=(segments,personnelAssignments=[])=>db.query(
   'update public.pn2_contract_registry set payload=$3 where workspace_id=$1 and id=$2',
   [uid,'historical',JSON.stringify({segments,personnelAssignments})]);
  await editHistorical(seed);
  assert.deepEqual(await ids('historical'),after,'personnel-only rebuild must preserve unresolved old links');
  const editedKm=seed.map((s,i)=>i===3?{...s,kmStart:'0+011'}:s);
  await editHistorical(editedKm);
  assert.deepEqual(await ids('historical'),after,'non-link segment edits must preserve unresolved old links');
  await assert.rejects(editHistorical([...editedKm,seed[3]]),e=>e.code==='23514');
  await assert.rejects(editHistorical(editedKm.map((s,i)=>i===3?{...s,highwaySectionId:'new-invalid'}:s)),e=>e.code==='23514');
  await editHistorical(seed);
  assert.deepEqual((await payload('historical')).segments,seed);
  await insert('current',[seed[0],seed[2],seed[1]]);
  assert.deepEqual(await ids('current'),['unique','amb-one','amb-one']);
  await db.query(`update public.pn2_contract_registry set payload=$3 where workspace_id=$1 and id=$2`,
   [uid,'current',JSON.stringify({segments:[seed[2],seed[0],seed[1]]})]);
  assert.deepEqual(await ids('current'),['amb-one','unique','amb-one']);
  for(const explicit of [
   segment('0042','0201',{highwaySectionId:'foreign'}),
   segment('0042','0201',{highwaySectionId:'does-not-exist'}),
   segment('0042','0201',{highwaySectionId:'amb-one'}),
   segment('0042','0201',{highwaySectionId:'unique',highwayRouteId:'alt42'})
  ])await assert.rejects(insert('rejected',[explicit]),e=>e.code==='23514');
  await assert.rejects(db.query(`update public.pn2_registry_segments set highway_section_id='foreign' where workspace_id=$1 and registry_id='current'`,[uid]),e=>e.code==='23503');
  await db.query(`update public.doh_highway_control_sections set is_active=false where id='unique'`);
  assert.deepEqual(await ids('current'),['amb-one','unique','amb-one']);
  await db.query(`update public.pn2_contract_registry set payload=jsonb_set(payload,'{personnelAssignments}','[]')
   where workspace_id=$1 and id=$2`,[uid,'current']);
  assert.deepEqual(await ids('current'),['amb-one','unique','amb-one'],'personnel save cannot clear retired inferred FK');
  await assert.rejects(db.query(`delete from public.doh_highway_control_sections where id='unique'`),e=>e.code==='23503');
  const security=(await db.query(`select convalidated, not has_function_privilege('anon','public.pn2_registry_resolve_highway_section(uuid,jsonb,text,text,boolean)','execute') as helper_private
   from pg_constraint where conrelid='public.pn2_registry_segments'::regclass and conname='pn2_registry_segments_highway_section_fk'`)).rows;
  assert.deepEqual(security,[{convalidated:true,helper_private:true}]);
  assert.deepEqual((await db.query('select document,revision from public.pn2_workspaces where workspace_id=$1',[uid])).rows,workspaceBefore);
  await db.exec(`begin;
   ${priorWriter};
   alter table public.pn2_registry_segments drop constraint pn2_registry_segments_highway_section_fk;
   drop index public.pn2_registry_segments_highway_section_idx;
   alter table public.pn2_registry_segments drop column highway_section_id;
   drop index public.doh_highway_sections_workspace_id_uidx;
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

test('inferred links survive non-identity edits and reorder without guessing duplicate history',async()=>{
 const db=await createPGliteSupabaseFixture();
 try{
  await installPGliteSupabaseFixture(db);
  await db.exec(snapshot);
  await db.query("insert into public.pn2_workspaces(workspace_id,revision,document) values($1,0,'{}')",[uid]);
  await db.query('insert into public.pn2_fiscal_years(workspace_id,year) values($1,2569)',[uid]);
  await db.query("insert into public.pn2_funding_sources(workspace_id,id,name) values($1,'DOH','Synthetic')",[uid]);
  await db.query(`insert into public.doh_highway_routes(id,workspace_id,route_code,official_name)
   values('old-route',$1,'0042','Fixture'),('new-route',$1,'42','Fixture')`,[uid]);
  await db.query(`insert into public.doh_highway_control_sections(id,workspace_id,route_id,section_code,section_name,km_start_m,km_end_m,is_active)
   values('old-section',$1,'old-route','0201','Fixture',0,100,true),
    ('new-section',$1,'new-route','201','Fixture',0,100,false)`,[uid]);
  const first=segment('0042','0201'),second={...first,kmStart:'0+030',kmEnd:'0+040'};
  const insert=(id,segments)=>db.query(`insert into public.pn2_contract_registry(workspace_id,id,contract_no,fiscal_year,funding_source,title,start_date,end_date,base_days,payload)
   values ($1,$2,$2,2569,'DOH','Fixture','2026-10-01','2026-10-07',7,$3)`,[uid,id,{segments}]);
  const update=(id,segments)=>db.query('update public.pn2_contract_registry set payload=$3 where workspace_id=$1 and id=$2',[uid,id,{segments}]);
  const links=async id=>(await db.query('select highway_section_id from public.pn2_registry_segments where workspace_id=$1 and registry_id=$2 order by ordinal',[uid,id])).rows.map(row=>row.highway_section_id);
  await insert('sole',[first]);
  await insert('duplicate',[first]);
  await insert('twins',[first]);
  await insert('twins-remove',[first]);
  assert.deepEqual(await links('sole'),['old-section']);
  await db.exec("update public.doh_highway_control_sections set is_active=false where id='old-section'");
  await update('sole',[{...first,routeNote:'No active replacement'}]);
  assert.deepEqual(await links('sole'),['old-section']);
  await db.exec("update public.doh_highway_control_sections set is_active=true where id='new-section'");
  await update('sole',[{...first,routeNumber:'42',kmEnd:'0+025'}]);
  assert.deepEqual(await links('sole'),['old-section'],'KM edit must not retarget an inferred link');
  await update('sole',[{...first,highwaySectionId:'new-section',highwayRouteId:'new-route'}]);
  assert.deepEqual(await links('sole'),['new-section'],'explicit reviewed choice may retarget');

  for(const id of ['twins','twins-remove']){
   await update(id,[first,first]);
   assert.deepEqual(await links(id),['old-section','new-section']);
   await assert.rejects(update(id,[first]),e=>e.code==='23514'&&e.message.includes('รักษาการจับคู่ช่วงทางเดิม'));
   assert.deepEqual(await links(id),['old-section','new-section'],'same raw row with differing old links cannot be selected by ordinal');
  }
  await update('twins',[first,first,second]);
  await assert.rejects(update('twins',[second,first,first]),e=>e.code==='23514');
  assert.deepEqual(await links('twins'),['old-section','new-section','new-section']);
  await update('twins',[{...first,highwaySectionId:'new-section',highwayRouteId:'new-route'}]);
  assert.deepEqual(await links('twins'),['new-section'],'explicit selection can disambiguate a remaining twin');
  await update('twins-remove',[]);
  assert.deepEqual(await links('twins-remove'),[],'removing every ambiguous twin needs no selection');

  const third=segment('0044','0201');
  await insert('mixed-null',[third]);
  await db.query(`insert into public.doh_highway_routes(id,workspace_id,route_code,official_name)
   values('third-route',$1,'0044','Fixture')`,[uid]);
  await db.query(`insert into public.doh_highway_control_sections(id,workspace_id,route_id,section_code,section_name,km_start_m,km_end_m)
   values('third-section',$1,'third-route','0201','Fixture',0,100)`,[uid]);
  await update('mixed-null',[third,third]);
  assert.deepEqual(await links('mixed-null'),[null,'third-section']);
  await assert.rejects(update('mixed-null',[third]),e=>e.code==='23514');
  assert.deepEqual(await links('mixed-null'),[null,'third-section']);

  await update('duplicate',[first,second]);
  assert.deepEqual(await links('duplicate'),['old-section','new-section'],'addition must not copy an existing inferred link');
  await update('duplicate',[second,first]);
  assert.deepEqual(await links('duplicate'),['new-section','old-section'],'exact reorder must move each own link');
  const changedSecond={...second,kmStart:'0+033'};
  await update('duplicate',[changedSecond,first]);
  assert.deepEqual(await links('duplicate'),['new-section','old-section'],'unique remaining match can preserve a changed row');
  const conflict=[{...changedSecond,routeNote:'changed B'},{...first,routeNote:'changed A'}];
  await assert.rejects(update('duplicate',conflict),e=>e.code==='23514'&&e.message.includes('รักษาการจับคู่ช่วงทางเดิม'));
  assert.deepEqual(await links('duplicate'),['new-section','old-section']);
  assert.deepEqual((await db.query("select payload from public.pn2_contract_registry where id='duplicate'")).rows[0].payload.segments,[changedSecond,first]);
  await update('duplicate',[first]);
  assert.deepEqual(await links('duplicate'),['old-section'],'deletion must not copy the removed row link');
 }finally{await db.close()}
});
