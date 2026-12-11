import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {PGlite} from '@electric-sql/pglite';

const signatures={
 pn2_patch_workspace:'jsonb,bigint,text',pn2_save_workspace:'jsonb,bigint',pn2_save_entry:'text,text,jsonb,jsonb,bigint,text',
 pn2_amend_report_delta:'text,jsonb,bigint',pn2_import_workspace:'jsonb,bigint,jsonb',pn2_import_changes:'jsonb,bigint,jsonb',
 pn2_highway_upsert_route:'jsonb',pn2_highway_upsert_control_section:'jsonb',pn2_highway_toggle_active:'text,text,boolean',
 pn2_highway_stage_import:'jsonb',pn2_highway_commit_import:'text',pn2_highway_discard_import:'text',
};
test('site owner router preserves exact established RPC signatures and denies unknown commands',async t=>{
 const db=new PGlite();t.after(()=>db.close());
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated;
 CREATE SCHEMA auth;
 CREATE TABLE auth.users(id uuid PRIMARY KEY,email_confirmed_at timestamptz,deleted_at timestamptz,is_anonymous boolean,banned_until timestamptz);
 CREATE FUNCTION auth.uid() RETURNS uuid STABLE LANGUAGE sql AS $$
 SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 GRANT USAGE ON SCHEMA public TO authenticated,anon;`);
 await db.exec(await readFile(new URL('./access-v1.sql',import.meta.url),'utf8'));
 const owner='10000000-0000-4000-8000-000000000001',other='10000000-0000-4000-8000-000000000002';
 await db.query('INSERT INTO auth.users(id,email_confirmed_at) VALUES($1,now()),($2,now())',[owner,other]);
 await db.query('INSERT INTO pn_site_owner_private.owner_account(user_id) VALUES($1)',[owner]);
 for(const [name,signature] of Object.entries(signatures)){
  const args=signature.split(',').map((_,i)=>'$'+(i+1)).join(',');
  await db.exec(`CREATE FUNCTION public.${name}(${signature}) RETURNS jsonb LANGUAGE sql AS $$SELECT jsonb_build_object('name','${name}','args',jsonb_build_array(${args}))$$;
    REVOKE ALL ON FUNCTION public.${name}(${signature}) FROM PUBLIC, anon, authenticated;`);
 }
 await db.exec(await readFile(new URL('./mutation-router-v1.sql',import.meta.url),'utf8'));
 const as=async(role,id)=>{await db.exec('reset role');await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[id]);await db.exec('set role '+role);};
 const write=async(action,args)=>(await db.query('SELECT public.pn2_site_owner_write($1,$2) result',[action,JSON.stringify(args)])).rows[0].result;
 await as('anon',owner);
 await assert.rejects(()=>write('pn2_patch_workspace',{}),/permission denied/);
 await as('authenticated',other);
 await assert.rejects(()=>write('pn2_patch_workspace',{}),/owner_required/);
 await as('authenticated',owner);
 for(const action of Object.keys(signatures)){
  const args=action==='pn2_highway_toggle_active'?{entity_kind:'route',target_id:'fixture',next_active:false}:{};
  assert.equal((await write(action,args)).name,action);
 }
 assert.deepEqual((await write('pn2_save_entry',{report_id:'test',contract_id:'other',entry:{v:1},changes:{},expected_revision:9,action:'fixture'})).args,['test','other',{v:1},{},9,'fixture']);
 await assert.rejects(()=>write('pn2_load_workspace',{}),/unsupported_owner_action/);
 await assert.rejects(()=>write('pn2_patch_workspace',{workspace_id:'other'}),/invalid_owner_arguments/);
 await assert.rejects(()=>write('pn2_highway_toggle_active',{entity_kind:'archive',target_id:'fixture',next_active:false}),/invalid_highway_target/);
 await db.exec('reset role');
 await db.exec('UPDATE pn_site_owner_private.owner_account SET revoked_at=now()');
 await as('authenticated',owner);
 await assert.rejects(()=>write('pn2_highway_commit_import',{}),/owner_required/);
});
