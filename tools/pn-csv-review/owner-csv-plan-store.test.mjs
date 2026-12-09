import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {PGlite}=await import(process.env.PGLITE_ENTRY||'@electric-sql/pglite');
const db=new PGlite();
try{
 await db.exec('create role anon; create role authenticated;');
 for(const f of ['../../supabase/migrations/20261208112158_highway_registry.sql','../../supabase/migrations/20261208130338_highway_phase2.sql','phase2-confirm-draft.sql','registry-confirm-draft.sql','owner-csv-plan-store.sql']){
  await db.exec(await readFile(f.startsWith('/')?f:new URL(f,import.meta.url),'utf8'));
 }
 const namespace='pn_csv_review_draft';
 await db.exec("insert into doh_highway_routes(id,route_code,official_name) values('r','0042','Fixture'); insert into doh_highway_control_sections(id,route_id,section_code,section_name,km_start_m,km_end_m) values('s','r','0201','เดิม',69000,90000)");
 const plan={status:'changed',owner:'DOH',routeCode:'0042',routeId:'r',sectionCode:'0201',sectionId:'s',start:69000,end:90000,expected:{section_name:'เดิม'},values:{section_name:'จาก CSV'}};
 const issue=(hash,p)=>db.query(`insert into ${namespace}.review_plan values($1,'fee','registry',null,'fixture.csv',$1,$2::jsonb,clock_timestamp()+interval '1 minute',null)`,[hash.repeat(64),JSON.stringify([p])]);
 const confirm=async(hash,actor='fee')=>(await db.query(`select ${namespace}.confirm($1,$2) r`,[hash.repeat(64),actor])).rows[0].r;
 const name=async()=>(await db.query("select section_name from doh_highway_control_sections where id='s'")).rows[0].section_name;
 await issue('b',plan);
 assert.deepEqual(await confirm('b','other'),{status:'review_not_available'});assert.equal(await name(),'เดิม');
 await db.exec("update doh_highway_control_sections set section_name='คนแก้ก่อน' where id='s'");
 assert.deepEqual(await confirm('b'),{status:'stale'});assert.equal(await name(),'คนแก้ก่อน');
 assert.deepEqual(await confirm('b'),{status:'review_not_available'});
 await issue('c',{...plan,expected:{section_name:'คนแก้ก่อน'}});
 assert.deepEqual(await confirm('c'),{status:'saved',committed:1});assert.equal(await name(),'จาก CSV');
 assert.deepEqual(await confirm('c'),{status:'review_not_available'});
 const allow=await db.query("select has_function_privilege('anon','pn_csv_review_draft.confirm(text,text)','execute') allowed");
 assert.deepEqual(allow.rows,[{allowed:false}]);console.log('PASS operator scope, stale→reconfirm, once-only real transaction, anon denied');
}finally{await db.close();}
