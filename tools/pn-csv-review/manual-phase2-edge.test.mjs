import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createEdgeCsvHandler} from './pn-owner-csv-edge.mjs';
const {PGlite}=await import(process.env.PGLITE_ENTRY||'@electric-sql/pglite');
const sql=await Promise.all([
 '../../supabase/migrations/20261208112158_highway_registry.sql',
 '../../supabase/migrations/20261208130338_highway_phase2.sql',
 'phase2-confirm-draft.sql','registry-confirm-draft.sql','owner-csv-plan-store.sql','pn-owner-csv-service.sql','manual-phase2-draft.sql'
].map(f=>readFile(new URL(f,import.meta.url),'utf8')));
const db=new PGlite();
await db.exec('create role anon;create role authenticated;create role service_role;');
for(const s of sql)await db.exec(s);
const projectRef='iiuearxdsbilcpsfzhyp',origin='https://weekly.example',token='M'.repeat(43);
const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),v=>v.toString(16).padStart(2,'0')).join('');
await db.query("insert into pn_csv_review_draft.invite(digest,expires_at) values($1,clock_timestamp()+interval '5 minutes')",[digest]);
await db.exec("insert into doh_highway_routes(id,route_code,official_name) values('r','0042','Fixture'); insert into doh_highway_control_sections(id,route_id,section_code,section_name,km_start_m,km_end_m) values('s','r','0201','Fixture',69000,90000),('different','r','0202','Fixture 2',90000,100000); insert into doh_highway_pavement_segments(id,section_id,survey_year,surface_type,width_m,km_start_m,km_end_m) values('p','s',2569,'AC',13,70000,70100); insert into doh_highway_row_segments(id,section_id,km_start_m,km_end_m,row_width_left_m,row_width_right_m) values('w','s',70000,70100,8,12);");
const rpcKeys={pn2_owner_csv_authorize:['p_digest'],pn2_owner_csv_snapshot:['p_digest','p_part','p_section'],pn2_owner_csv_issue_review:['p_digest','p_review_digest','p_kind','p_section','p_file_name','p_file_hash','p_payload'],pn2_owner_csv_apply_review:['p_digest','p_review_digest']};
const handler=createEdgeCsvHandler({projectRef,origin,rpc:async(name,args)=>{
 const out=await db.query('select public.'+name+'('+rpcKeys[name].map((k,i)=>'$'+(i+1)).join(',')+') as x',rpcKeys[name].map(k=>k==='p_payload'?JSON.stringify(args[k]):args[k]));
 return out.rows[0].x;
}});
const call=async(endpoint,body,auth=token)=>{
 const r=await handler(new Request(origin+'/roadnet/csv/'+endpoint,{method:'POST',headers:{origin,authorization:'Bearer '+auth,'content-type':'application/json'},body:JSON.stringify(body)}));return {status:r.status,data:await r.json()};
};
const request=(dataset,segmentId,action='load',patch,sectionId='s')=>call('review',{kind:'manual',dataset,sectionId,segmentId,action,...(action==='review'?{patch}:{})});
// No third import mode even for the currently authorized exact actor.
const registry=await call('review',{kind:'registry',csv:'Road No.,CS No.\n0042,0201'});
assert.deepEqual(registry,{status:400,data:{code:'invalid_request'}});
const toHash=async token=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),v=>v.toString(16).padStart(2,'0')).join('');
const legacyToken='G'.repeat(43),legacyDigest=await toHash(legacyToken);
const legacyPlan=[{status:'changed',owner:'DOH',routeCode:'0042',routeId:'r',sectionCode:'0201',sectionId:'s',start:69000,end:90000,expected:{section_name:'Fixture'},values:{section_name:'ไม่เปิด'}}];
const issueDirect=(kind,section,payload)=>db.query('select public.pn2_owner_csv_issue_review($1,$2,$3,$4,$5,$6,$7::jsonb)',
 [digest,legacyDigest,kind,section,'fixture.csv','a'.repeat(64),JSON.stringify(payload)]);
await assert.rejects(issueDirect('registry','s',legacyPlan),/invalid_plan/);
await db.query("insert into pn_csv_review_draft.review_plan(digest,actor,kind,section_id,file_name,file_hash,payload,expires_at) select $1,id::text,'registry','s','old.csv',$2,$3::jsonb,clock_timestamp()+interval '1 minute' from pn_csv_review_draft.invite where digest=$4",
 [legacyDigest,'a'.repeat(64),JSON.stringify(legacyPlan),digest]);
assert.deepEqual(await call('confirm',{reviewToken:legacyToken}),{status:409,data:{code:'review_not_available'}});
assert.deepEqual((await db.query("select section_name from doh_highway_control_sections where id='s'")).rows,[{section_name:'Fixture'}]);
assert.deepEqual((await db.query("select used_at from pn_csv_review_draft.review_plan where digest=$1",[legacyDigest])).rows,[{used_at:null}]);
const canonical=(await db.query("select to_jsonb(t) d from doh_highway_pavement_segments t where id='p'")).rows[0].d;
const manual={manual:true,segment_id:'p',updated_at:canonical.updated_at,geometry_revision:canonical.geometry_revision,expected:{lanes_left:null},patch:{lanes_left:2}};
await assert.rejects(issueDirect('pavement','different',[manual]),/invalid_plan/);
await assert.rejects(issueDirect('pavement','s',[{...manual,normalized:{section_id:'s'}}]),/invalid_plan/);
await assert.rejects(issueDirect('pavement','s',[manual,{normalized:{section_id:'s'}}]),/invalid_plan/);
await assert.rejects(issueDirect('row','s',[manual]),/invalid_plan/);
await assert.rejects(issueDirect('pavement','s',[{normalized:{section_id:'different'}}]),/invalid_plan/);
const prev=(await request('pavement','p')).data;assert.equal(prev.manualRecord.values.width_m.value,13);assert.equal(prev.manualRecord.values.lanes_left.value,null);
const edit=(await request('pavement','p','review',{lanes_left:'2',lanes_right:1,median_width_m:0,tambon_name:'ตัวอย่าง'})).data;
assert.equal(edit.rows[0].changes.length,4);assert.ok(edit.reviewToken);assert.equal((await request('pavement','p')).data.manualRecord.values.lanes_left.value,null);
assert.deepEqual((await call('confirm',{reviewToken:edit.reviewToken})).data,{status:'saved',committed:1});
const p=(await request('pavement','p')).data.manualRecord.values;assert.equal(p.lanes_left.value,2);assert.equal(p.width_m.value,13);assert.equal(p.median_width_m.value,0);assert.equal(p.tambon_name.value,'ตัวอย่าง');
assert.equal((await call('confirm',{reviewToken:edit.reviewToken})).status,409);
const same=(await request('pavement','p','review',{lanes_left:2})).data;assert.equal(same.rows[0].status,'unchanged');assert.equal(same.reviewToken,null);
const stale=(await request('pavement','p','review',{lanes_left:4})).data;const newPlan=(await request('pavement','p','review',{lanes_right:3})).data;
assert.equal((await call('confirm',{reviewToken:newPlan.reviewToken})).data.status,'saved');assert.equal((await call('confirm',{reviewToken:stale.reviewToken})).data.status,'stale');
assert.equal((await request('pavement','p','load',undefined,'different')).data.rows[0].status,'conflict');
assert.equal((await request('pavement','p','review',{geometry:{type:'Point'}})).data.rows[0].status,'conflict');
assert.equal((await request('pavement','p','review',{width_m:'12.345'})).data.rows[0].status,'conflict');
const rw=(await request('row','w','review',{source_status:'ตัวอย่าง',note:'หมายเหตุทดสอบ'})).data;
assert.equal((await call('confirm',{reviewToken:rw.reviewToken})).data.status,'saved');
const rw2=(await request('row','w','review',{source_status:null})).data;
assert.equal((await call('confirm',{reviewToken:rw2.reviewToken})).data.status,'saved');
const row=(await request('row','w')).data.manualRecord.values;
assert.equal(row.source_status.value,null);assert.equal(row.note.value,'หมายเหตุทดสอบ');assert.equal(row.row_width_left_m.value,8);
const publicInfo=await db.query("SELECT has_table_privilege('anon','pn_csv_review_draft.pavement_source','select') s, has_function_privilege('anon','public.pn2_owner_csv_snapshot(text,text,text)','execute') f, public.pn2_highway_list_segments('s','pavement',2569) d");
assert.equal(publicInfo.rows[0].s,false);assert.equal(publicInfo.rows[0].f,false);assert.ok(!JSON.stringify(publicInfo.rows[0].d).includes('roadnet_source'));
await db.exec("update pn_csv_review_draft.invite set expires_at=clock_timestamp()-interval '1 minute'");
assert.equal((await request('pavement','p')).status,403);
console.log('PASS private manual-save/reopen via exact Edge auth, isolated PostgreSQL: ROW + pavement, preserve width/geometry, zero vs null, stale/replay/wrong section, unsupported fields, expiry; first release scope and old registry denial preserved; public projection unchanged');
await db.close();