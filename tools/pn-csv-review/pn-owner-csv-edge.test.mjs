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
 const request=async(name,body,authorized=true,expected=authorized?200:403)=>{
  const result=await handler(new Request('https://api.example/functions/v1/pn-owner-csv-intake/roadnet/csv/'+name,
   {method:'POST',headers:{origin,'content-type':'application/json',authorization:'Bearer '+(authorized?token:'J'.repeat(43))},body:JSON.stringify(body)}));
  assert.equal(result.headers.get('access-control-allow-origin'),origin);
  assert.equal(result.status,expected);return await result.json();
 };
 const session=makeCsvReviewSession({getReview:args=>request('review',args),commitReview:args=>request('confirm',args)});
 const registryCsv='Road No.,CS No.,Description,Start,End\n0042,0201,ไม่ได้อนุญาต,69+000,90+000';
 assert.deepEqual(await request('review',{kind:'registry',csv:registryCsv},true,400),{code:'invalid_request'});
 const legacyToken='G'.repeat(43);
 const legacyDigest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(legacyToken))),v=>v.toString(16).padStart(2,'0')).join('');
 const legacyPlan=[{status:'changed',owner:'DOH',routeCode:'0042',routeId:'r',sectionCode:'0201',sectionId:'s',start:69000,end:90000,expected:{section_name:'เดิม'},values:{section_name:'ไม่ได้อนุญาต'}}];
 await assert.rejects(db.query("select public.pn2_owner_csv_issue_review($1,$2,'registry',null,'old.csv',$3,$4::jsonb)",
  [digest,legacyDigest,'c'.repeat(64),JSON.stringify(legacyPlan)]),/invalid_plan/);
 // Simulate a valid, unexpired, same-actor registry plan minted by an older release.
 await db.query("insert into pn_csv_review_draft.review_plan(digest,actor,kind,section_id,file_name,file_hash,payload,expires_at) select $1,id::text,'registry','s','old.csv',$2,$3::jsonb,clock_timestamp()+interval '1 minute' from pn_csv_review_draft.invite where digest=$4",
  [legacyDigest,'c'.repeat(64),JSON.stringify(legacyPlan),digest]);
 assert.deepEqual(await request('confirm',{reviewToken:legacyToken},true,409),{code:'review_not_available'});
 assert.deepEqual((await db.query("select section_name from doh_highway_control_sections where id='s'")).rows,[{section_name:'เดิม'}]);
 assert.deepEqual((await db.query("select used_at from pn_csv_review_draft.review_plan where digest=$1",[legacyDigest])).rows,[{used_at:null}]);
 await db.exec("insert into doh_highway_pavement_segments(id,section_id,survey_year,surface_type,width_m,km_start_m,km_end_m) values('p','s',2569,'AC',10,70000,70100)");
 const pavCsv='กม. เริ่มต้น,กม. สิ้นสุด,ชนิดผิวทาง,ความกว้าง\n70+000,70+100,AC,11.25';
 const pavInput={kind:'pavement',sectionId:'s',surveyYear:2569,fileName:'surface.csv',csv:pavCsv};
 const first=await session.preview(pavInput);
 assert.equal(first.canConfirm,true);
 await db.exec("update doh_highway_pavement_segments set width_m=10.75,updated_at=clock_timestamp() where id='p'");
 const again=await session.confirm(first.id);
 assert.equal(again.status,'needs_confirmation');
 assert.ok(again.review.rows.some(r=>r.changes.some(d=>d.before===10.75&&d.after===11.25)));
 assert.deepEqual(await session.confirm(again.id),{status:'saved',committed:1});
 assert.equal((await session.preview(pavInput)).canConfirm,false);
 const row=await session.preview({kind:'row',sectionId:'s',fileName:'row.csv',
  csv:'กม. เริ่มต้น,กม. สิ้นสุด,ความกว้างเขตทางซ้าย,ความกว้างเขตทางขวา\n70+000,70+100,20,20'});
 assert.equal(row.canConfirm,true,JSON.stringify(row));
 assert.deepEqual(await session.confirm(row.id),{status:'saved',committed:1});
 const manifest=(await db.query('select count(*)::int n from doh_highway_row_segments')).rows[0].n;
 assert.equal(manifest,1);
 assert.equal((await db.query('select width_m::float8 n from doh_highway_pavement_segments')).rows[0].n,11.25);
 assert.deepEqual(await request('review',{kind:'row',csv:pavCsv},false),{code:'not_authorized'});
 const perms=await db.query("select has_function_privilege('anon','public.pn2_owner_csv_apply_review(text,text)','EXECUTE') anon, has_function_privilege('service_role','public.pn2_owner_csv_apply_review(text,text)','EXECUTE') backend");
 assert.deepEqual(perms.rows,[{anon:false,backend:true}]);
 await db.query('update pn_csv_review_draft.invite set expires_at=clock_timestamp() where digest=$1',[digest]);
 const expired=await handler(new Request('https://api.example/pn-owner-csv-intake/roadnet/csv/review',{method:'POST',headers:{origin,authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({kind:'row',csv:pavCsv})}));
 assert.equal(expired.status,403);
 console.log('PASS browser contract → scoped edge → service calls → isolated PostgreSQL: ROW+pavement only, old registry token rejected without consumption, unchanged skipped, stale reapproval, wrong/expired link blocked');
}finally{await db.close();}
