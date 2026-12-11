import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {PGlite} from '@electric-sql/pglite';
import {createPnOwnerLedgerServer} from './ledger-server.mjs';

const migrations=['20261208112158_highway_registry.sql','20261208130338_highway_phase2.sql'];
const ledger=['phase2-confirm-draft.sql','registry-confirm-draft.sql','owner-csv-plan-store.sql','pn-owner-csv-service.sql','manual-phase2-draft.sql'];
const rpcArgs={
 pn2_site_owner_ledger_lease:['p_owner','p_session','p_digest'],
 pn2_owner_csv_authorize:['p_digest'],
 pn2_owner_csv_snapshot:['p_digest','p_part','p_section'],
 pn2_owner_csv_issue_review:['p_digest','p_review_digest','p_kind','p_section','p_file_name','p_file_hash','p_payload'],
 pn2_owner_csv_apply_review:['p_digest','p_review_digest'],
};
const owner='10000000-0000-4000-8000-000000000001';
const other='10000000-0000-4000-8000-000000000002';
const one='20000000-0000-4000-8000-000000000001';
const two='20000000-0000-4000-8000-000000000002';
const outsider='20000000-0000-4000-8000-000000000003';
const project='https://iiuearxdsbilcpsfzhyp.supabase.co';
const origin='https://dohpattani.github.io';
const jwt=(sub,session_id)=>'fixture.'+Buffer.from(JSON.stringify({iss:project+'/auth/v1',sub,session_id})).toString('base64url')+'.signature';

test('same-site owner ledger reaches the actual review and confirm SQL for pavement and right of way',async(t)=>{
 const db=new PGlite();
 t.after(()=>db.close());
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
 CREATE SCHEMA auth;
 CREATE TABLE auth.users(id uuid PRIMARY KEY,email_confirmed_at timestamptz,deleted_at timestamptz,is_anonymous boolean,banned_until timestamptz);
 CREATE TABLE auth.sessions(id uuid PRIMARY KEY,user_id uuid REFERENCES auth.users(id),not_after timestamptz);
 CREATE FUNCTION auth.uid() RETURNS uuid STABLE LANGUAGE sql AS 'SELECT null::uuid';`);
 for(const f of [...migrations.map(x=>'../../supabase/migrations/'+x),...ledger.map(x=>'../pn-csv-review/'+x),'./access-v1.sql','./ledger-lease-v1.sql'])
  await db.exec(await readFile(new URL(f,import.meta.url),'utf8'));
 await db.query('INSERT INTO auth.users(id,email_confirmed_at) VALUES($1,now()),($2,now())',[owner,other]);
 await db.query('INSERT INTO auth.sessions(id,user_id) VALUES($1,$2),($3,$2),($4,$5)',[one,owner,two,outsider,other]);
 await db.query('INSERT INTO pn_site_owner_private.owner_account(user_id) VALUES($1)',[owner]);
 await db.exec(`INSERT INTO doh_highway_routes(id,route_code,official_name) VALUES('r','0042','Fixture');
 INSERT INTO doh_highway_control_sections(id,route_id,section_code,section_name,km_start_m,km_end_m) VALUES('s','r','0201','Fixture',69000,90000);`);
 const good=jwt(owner,one),wrong=jwt(other,outsider);
 const actors=new Map([[good,owner],[jwt(owner,two),owner],[wrong,other]]);
 const handle=createPnOwnerLedgerServer({enabled:true,projectUrl:project,publishableKey:'fixture-public',serviceKey:'fixture-service',bridgeKey:new Uint8Array(32).fill(7),
  async transport(url,options){
   assert.equal(new URL(url).origin,project);
   const headers=new Headers(options.headers);
   const token=headers.get('authorization')?.slice(7);
   if(url.endsWith('/auth/v1/user')){
    assert.equal(headers.get('apikey'),'fixture-public');
    return actors.has(token)?Response.json({id:actors.get(token),email_confirmed_at:'2026-12-10',is_anonymous:false}):new Response(null,{status:401});
   }
   assert.equal(token,'fixture-service');
   const name=url.split('/').at(-1), args=rpcArgs[name];
   assert.ok(args);
   const body=JSON.parse(options.body);
   await db.exec('SET ROLE service_role');
   try{
    const query='SELECT public.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') AS result';
    const {rows}=await db.query(query,args.map(x=>x==='p_payload'?JSON.stringify(body[x]):body[x]));
    return Response.json(rows[0].result);
   }finally{await db.exec('RESET ROLE');}
  },
 });
 const call=async (stage,body,token=good)=>{
  const r=await handle(new Request(project+'/functions/v1/pn-owner-site-ledger/roadnet/csv/'+stage,{method:'POST',
   headers:{origin,authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(body)}));
  return {status:r.status,json:await r.json()};
 };
 const data=[
  ['pavement','route_code,section_code,km_start,km_end,length_m,side,survey_year,lane,surface_type,width_m\r\n0042,0201,85+000,85+100,100,both,2569,all,AC.,6.5\r\n','doh_highway_pavement_segments','width_m',6.5],
  ['row','route_code,section_code,km_start,km_end,length_m,side,row_width_left_m,row_width_right_m,note\r\n0042,0201,85+020,85+090,70,both,9,12,\r\n','doh_highway_row_segments','row_width_left_m',9],
 ];
 for(const [kind,csv,table,column,value] of data){
  const review={kind,csv,sectionId:'s',surveyYear:2569,fileName:kind+'.csv'};
  assert.equal((await call('review',review,wrong)).status,403);
  const plan=await call('review',review);
  assert.ok(plan.json.reviewToken,JSON.stringify(plan));
  const select=()=>db.query('SELECT '+column+' AS value FROM public.'+table+' WHERE section_id=$1',['s']);
  assert.equal((await select()).rows.length,0);
  const differentSession=await call('confirm',{reviewToken:plan.json.reviewToken},jwt(owner,two));
  assert.notEqual(differentSession.json.status,'saved');
  assert.equal((await select()).rows.length,0);
  assert.deepEqual((await call('confirm',{reviewToken:plan.json.reviewToken})).json,{status:'saved',committed:1});
  assert.equal(Number((await select()).rows[0].value),value);
 }
 await db.exec('UPDATE pn_site_owner_private.owner_account SET revoked_at=now()');
 assert.equal((await call('review',{kind:'row'})).status,403);
});
