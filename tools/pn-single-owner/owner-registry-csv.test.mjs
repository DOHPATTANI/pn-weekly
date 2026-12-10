import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {PGlite} from '@electric-sql/pglite';

const migrations=['20261208112158_highway_registry.sql','20261208130338_highway_phase2.sql',
 '20261210090213_pn_site_owner_status_only.sql','20261210100656_pn_site_owner_canonical_writer.sql','20261210204830_pn_owner_registry_csv_review.sql'];
const fixtures=['10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002'];
const row=(section_code='0100', section_name='Existing',overrides={})=>({route_code:'042',section_code,section_name,km_start_m:1000,km_end_m:2000,...overrides});
test('owner-only registry CSV is reviewed then atomic, preserves omitted data, and never writes ledgers',async t=>{
 const db=new PGlite();t.after(()=>db.close());
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth;
 CREATE TABLE auth.users(id uuid PRIMARY KEY,email_confirmed_at timestamptz,deleted_at timestamptz,is_anonymous boolean,banned_until timestamptz);
 CREATE FUNCTION auth.uid() RETURNS uuid STABLE LANGUAGE sql AS $$
 SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;`);
 for(const name of migrations)await db.exec(await readFile(new URL('../../supabase/migrations/'+name,import.meta.url),'utf8'));
 const as=async(role,id='')=>{await db.exec('reset role');await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[id]);if(role)await db.exec('set role '+role);};
 const call=async(action,args)=>(await db.query('select public.pn2_site_owner_write($1,$2::jsonb) as result',[action,JSON.stringify(args)])).rows[0].result;
 const status=()=>call('pn2_highway_registry_csv_status',{});
 const review=(...rows)=>call('pn2_highway_review_registry_csv',{rows});
 const confirm=review_id=>call('pn2_highway_confirm_registry_csv',{review_id});
 await db.query('insert into auth.users(id,email_confirmed_at) values ($1,now()),($2,now())',fixtures);
 await db.query('insert into pn_site_owner_private.owner_account(user_id) values ($1)',[fixtures[0]]);
 await db.exec(`insert into doh_highway_routes(id,route_code,official_name,aliases,is_active) values('r42','0042','Canonical route','["original"]',false);
 insert into doh_highway_control_sections(id,route_id,section_code,section_name,km_start_m,km_end_m,origin_name,amphoe_name,tambon_name,province_name,reference_geom,geometry_revision,km_direction_status,is_active)
 values('s100','r42','0100','Existing',1000,2000,'Origin','District','Tambon','Province',
 '{"type":"LineString","coordinates":[[101,7],[101.1,7.1]]}',3,'reversed',false)`);
 const audits=async()=>(await db.query('select count(*)::int as count from doh_highway_audit_log')).rows[0].count;
 await as('anon',fixtures[0]);await assert.rejects(()=>review(row()),/permission denied/);await assert.rejects(status,/permission denied/);
 await as('authenticated',fixtures[1]);await assert.rejects(()=>review(row()),/owner_required/);await assert.rejects(status,/owner_required/);
 await as('authenticated',fixtures[0]);
 assert.deepEqual(await status(),{contract:'pn_registry_csv_v1',ready:true});
 await assert.rejects(()=>db.query('select * from pn_site_owner_private.registry_csv_review'),/permission denied/);
 await assert.rejects(()=>review(row('0100','new',{is_active:true})),/invalid_row/);
 await assert.rejects(()=>review(row('0100','one'),row('0100','two')),/conflicting_duplicate/);
 await assert.rejects(()=>review(row('0100','overlap',{km_start_m:1100,km_end_m:1500})),/overlapping_section/);
 const existing=await review(row());assert.equal(existing.rows[0].status,'unchanged');
 const batch=await review(row('0100','Updated'),row('0200','New'),row('0200','New'),
   row('0201','New route',{route_code:'43'}),row('0202','Same new route',{route_code:'0043'}));
 assert.equal(batch.duplicates,1);assert.deepEqual(batch.rows.map(r=>r.status),['changed','new','new','new']);
 assert.equal(batch.rows[0].before.section_name,'Existing');
 assert.equal(await audits(),0); // no canonical mutation from review alone
 await as('authenticated',fixtures[1]);await assert.rejects(()=>confirm(batch.review_id),/owner_required/);
 await as('authenticated',fixtures[0]);
 const result=await confirm(batch.review_id);
 assert.deepEqual([result.added,result.changed,result.duplicates,result.routes_added],[3,1,1,1]);
 assert.deepEqual(await confirm(batch.review_id),result);assert.equal(await audits(),5);
 const saved=(await db.query("select section_name, origin_name,amphoe_name,tambon_name,province_name,geometry_revision,is_active,import_batch_id,reference_geom from doh_highway_control_sections where id='s100'")).rows[0];
 assert.deepEqual([saved.section_name,saved.origin_name,saved.amphoe_name,saved.tambon_name,saved.province_name,saved.geometry_revision,saved.is_active,saved.import_batch_id,saved.reference_geom.type],
  ['Updated','Origin','District','Tambon','Province',3,false,batch.review_id,'LineString']);
 await assert.rejects(()=>confirm(existing.review_id),/review_stale/);
 const atomic=await review(row('0300','Good',{route_code:'44'}),row('0400','Forced failure',{route_code:'45'}));
 await as();
 await db.exec("alter table doh_highway_control_sections add constraint csv_fixture_force_failure check (section_name<>'Forced failure')");
 await as('authenticated',fixtures[0]);
 await assert.rejects(()=>confirm(atomic.review_id),/csv_fixture_force_failure/);
 assert.equal(await audits(),5);
 assert.equal((await db.query("select count(*)::int n from doh_highway_routes where route_code in ('0044','0045')")).rows[0].n,0);
 await as();
 await db.query("update pn_site_owner_private.registry_csv_review set created_at=now()-interval '30 minutes' where id=$1",[atomic.review_id]);
 await as('authenticated',fixtures[0]);await assert.rejects(()=>confirm(atomic.review_id),/review_expired/);
 await as();await db.exec('update pn_site_owner_private.owner_account set revoked_at=now()');
 await as('authenticated',fixtures[0]);await assert.rejects(()=>confirm(batch.review_id),/owner_required/);
});
