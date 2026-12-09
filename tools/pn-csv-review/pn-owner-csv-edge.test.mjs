import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createEdgeCsvHandler} from './pn-owner-csv-edge.mjs';

import {makeCsvReviewSession} from './csv-review-session.mjs';
const {PGlite}=await import(process.env.PGLITE_ENTRY||'@electric-sql/pglite');
const db=new PGlite();
try{
 await db.exec('create role anon; create role authenticated; create role service_role;');
 for(const f of ['../../supabase/migrations/20261208112158_highway_registry.sql','../../supabase/migrations/20261208130338_highway_phase2.sql','phase2-confirm-draft.sql','registry-confirm-draft.sql','owner-csv-plan-store.sql','pn-owner-csv-service.sql'])
  await db.exec(await readFile(f.startsWith('/')?f:new URL(f,import.meta.url),'utf8'));
 await db.exec("insert into doh_highway_routes(id,route_code,official_name) values('r','0042','Fixture'); insert into doh_highway_control_sections(id,route_id,section_code,section_name,km_start_m,km_end_m) values('s','r','0201','เดิม',69000,90000)");
 const projectRef='iiuearxdsbilcpsfzhyp',origin='https://weekly.example',token='M'.repeat(43);
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),v=>v.toString(16).padStart(2,'0')).join('');
 await db.query("insert into pn_csv_review_draft.invite(digest,expires_at) values($1,clock_timestamp()+interval '1 hour')",[digest]);
 const argKeys={
  pn2_owner_csv_authorize:['p_digest'],
  pn2_owner_csv_snapshot:['p_digest','p_part','p_section'],
  pn2_owner_csv_issue_review:['p_digest','p_review_digest','p_kind','p_section','p_file_name','p_file_hash','p_payload'],
  pn2_owner_csv_apply_review:['p_digest','p_review_digest'],
 };
 const handler=createEdgeCsvHandler({projectRef,origin,rpc:async(name,p)=>{
  const keys=argKeys[name];assert.ok(keys);
  const values=keys.map(k=>k==='p_payload'?JSON.stringify(p[k]):p[k]);
  const params=keys.map((k,i)=>'$'+(i+1)+(k==='p_payload'?'::jsonb':'')).join(',');
  const row=await db.query('select public.'+name+'('+params+') result',values);
  return row.rows[0].result;
 }});
 const request=async(name,body,authorized=true)=>{
  const result=await handler(new Request('https://api.example/functions/v1/pn-owner-csv-intake/roadnet/csv/'+name,
   {method:'POST',headers:{origin,'content-type':'application/json',authorization:'Bearer '+(authorized?token:'J'.repeat(43))},body:JSON.stringify(body)}));
  assert.equal(result.headers.get('access-control-allow-origin'),origin);
  assert.equal(result.status,authorized?200:403);return await result.json();
 };
 const current=async()=>(await db.query("select section_name from doh_highway_control_sections where id='s'")).rows[0].section_name;
 const session=makeCsvReviewSession({getReview:args=>request('review',args),commitReview:args=>request('confirm',args)});
 const csv='District Code,District Name,Road No.,CS No.,Depot Code,Depot Name,Description,Start,End,Length,Proclaim Date,Remark\n,,0042,0201,,,จาก CSV,69+000,90+000,21.000,,';
 const first=await session.preview({kind:'registry',fileName:'fixture.csv',csv});
 assert.equal(first.canConfirm,true,JSON.stringify(first));
 assert.equal(await current(),'เดิม');
 await db.exec("update doh_highway_control_sections set section_name='แก้หลังตรวจ' where id='s'");
 const again=await session.confirm(first.id);
 assert.equal(again.status,'needs_confirmation');
 assert.ok(again.review.rows.some(r=>r.changes.some(d=>d.before==='แก้หลังตรวจ'&&d.after==='จาก CSV')));
 assert.equal(await current(),'แก้หลังตรวจ');
 assert.deepEqual(await session.confirm(again.id),{status:'saved',committed:1});
 assert.equal(await current(),'จาก CSV');
 const same=await session.preview({kind:'registry',fileName:'fixture.csv',csv});
 assert.equal(same.canConfirm,false);
 const row=await session.preview({kind:'row',sectionId:'s',fileName:'row.csv',
  csv:'กม. เริ่มต้น,กม. สิ้นสุด,ความกว้างเขตทางซ้าย,ความกว้างเขตทางขวา\n70+000,70+100,20,20'});
 assert.equal(row.canConfirm,true,JSON.stringify(row));
 assert.deepEqual(await session.confirm(row.id),{status:'saved',committed:1});
 const manifest=(await db.query('select count(*)::int n from doh_highway_row_segments')).rows[0].n;
 assert.equal(manifest,1);
 const pavement=await session.preview({kind:'pavement',sectionId:'s',surveyYear:2569,fileName:'surface.csv',
  csv:'กม. เริ่มต้น,กม. สิ้นสุด,ชนิดผิวทาง,ความกว้าง\n70+000,70+100,AC,11.25'});
 assert.equal(pavement.canConfirm,true,JSON.stringify(pavement));
 assert.deepEqual(await session.confirm(pavement.id),{status:'saved',committed:1});
 assert.equal((await db.query('select width_m::float8 n from doh_highway_pavement_segments')).rows[0].n,11.25);
 assert.deepEqual(await request('review',{kind:'registry',csv},false),{code:'not_authorized'});
 const perms=await db.query("select has_function_privilege('anon','public.pn2_owner_csv_apply_review(text,text)','EXECUTE') anon, has_function_privilege('service_role','public.pn2_owner_csv_apply_review(text,text)','EXECUTE') backend");
 assert.deepEqual(perms.rows,[{anon:false,backend:true}]);
 await db.query('update pn_csv_review_draft.invite set expires_at=clock_timestamp() where digest=$1',[digest]);
 const expired=await handler(new Request('https://api.example/pn-owner-csv-intake/roadnet/csv/review',{method:'POST',headers:{origin,authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({kind:'registry',csv})}));
 assert.equal(expired.status,403);
 console.log('PASS browser contract → scoped edge → service calls → isolated PostgreSQL: 3 CSV types, unchanged skipped, stale reapproval, wrong/expired link blocked');
}finally{await db.close();}
