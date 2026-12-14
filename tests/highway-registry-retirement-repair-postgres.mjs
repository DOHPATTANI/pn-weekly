
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {createPGliteSupabaseFixture,installPGliteSupabaseFixture} from './pglite-supabase-fixture.mjs';

const filename='20261214164000_repair_highway_registry_retired_metadata.sql';
const snapshot=await readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8');
const migration=await readFile(new URL('../supabase/migrations/'+filename,import.meta.url),'utf8');
const retired=['bureau_code','district_code','subdistrict_code','province_name','amphoe_name','tambon_name'];
const publicWrapper=`CREATE OR REPLACE FUNCTION public.pn2_highway_list_registry(requested_province text DEFAULT NULL::text, requested_query text DEFAULT NULL::text, requested_include_inactive boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET statement_timeout TO '15s'
AS $function$
  with original as (
    select pn_roadnet_private.pn2_highway_list_registry(
      requested_province, requested_query, requested_include_inactive) as doc
  )
  select jsonb_build_object(
    'routes', doc->'routes', 'sections', doc->'sections',
    'audit', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a->'id', 'entity_kind', a->'entity_kind', 'entity_id', a->'entity_id',
        'action', a->'action', 'changed_at', a->'changed_at'
      ) order by ordinal)
      from jsonb_array_elements(doc->'audit') with ordinality as x(a,ordinal)
    ), '[]'::jsonb)
  ) from original;
$function$
`;
const fingerprints="select n.nspname,md5(p.prosrc) body_md5,p.proacl::text acl,p.proconfig,p.prosecdef,p.provolatile,pg_get_userbyid(p.proowner) owner from pg_proc p join pg_namespace n on n.oid=p.pronamespace where p.proname='pn2_highway_list_registry' and n.nspname in ('public','pn_roadnet_private') order by 1";
const ids=xs=>xs.map(x=>x.id).sort();
for(const privateWrapper of [false,true])test('registry repair preserves '+(privateWrapper?'deployed wrapper':'pristine reader')+' scope, codes, audit, and ACLs',async()=>{
 const db=await createPGliteSupabaseFixture();
 try{
  await installPGliteSupabaseFixture(db);
  await db.exec(snapshot.split('-- Source: '+filename)[0]);
  if(privateWrapper)await db.exec("create schema pn_roadnet_private; alter function public.pn2_highway_list_registry(text,text,boolean) set schema pn_roadnet_private; revoke execute on function pn_roadnet_private.pn2_highway_list_registry(text,text,boolean) from public,anon,authenticated; grant execute on function pn_roadnet_private.pn2_highway_list_registry(text,text,boolean) to service_role; do $$ declare src text; ddl text; begin select prosrc,pg_get_functiondef(oid) into src,ddl from pg_proc where oid='pn_roadnet_private.pn2_highway_list_registry(text,text,boolean)'::regprocedure; execute replace(ddl,src,replace(src,chr(10),chr(13)||chr(10))); end $$;"+publicWrapper+"; revoke execute on function public.pn2_highway_list_registry(text,text,boolean) from public; grant execute on function public.pn2_highway_list_registry(text,text,boolean) to anon,authenticated,service_role;");
  await db.exec("insert into public.doh_highway_routes(id,route_code,official_name,workspace_id,is_active) values ('r','0042','Fixture route','00000000-0000-0000-0000-000000000001',true),('solo','0088','Orphan route','00000000-0000-0000-0000-000000000001',true),('foreign','0099','Foreign route','00000000-0000-0000-0000-000000000002',true); insert into public.doh_highway_control_sections(id,route_id,section_code,section_name,km_start_m,km_end_m,is_active,workspace_id) values ('s','r','0201','Horizon link',100,200,true,'00000000-0000-0000-0000-000000000001'),('inactive','r','0202','Inactive link',200,300,false,'00000000-0000-0000-0000-000000000001'),('foreign-s','foreign','0201','Foreign link',100,200,true,'00000000-0000-0000-0000-000000000002'); insert into public.doh_highway_audit_log(entity_kind,entity_id,action,before_doc,after_doc,workspace_id) values ('section','s','update',jsonb_build_object('internal',1),jsonb_build_object('internal',2),'00000000-0000-0000-0000-000000000001'),('section','foreign-s','update',null,null,'00000000-0000-0000-0000-000000000002');");
  const before=(await db.query(fingerprints)).rows;
  if(privateWrapper)assert.deepEqual(before.map(x=>x.body_md5),['c0c85f34b68f51dc2472ed8ce021a121','e7df0e3bd7ca981e950ba67d7feb484d']);
  await assert.rejects(db.query('select public.pn2_highway_list_registry(null,null,false)'),e=>e.code==='42703');
  await db.exec(migration);
  const after=(await db.query(fingerprints)).rows;
  assert.deepEqual(after.map(({body_md5,...x})=>x),before.map(({body_md5,...x})=>x));
  if(privateWrapper)assert.deepEqual(after.find(x=>x.nspname==='public'),before.find(x=>x.nspname==='public'));
  await db.exec(migration);
  assert.deepEqual((await db.query(fingerprints)).rows,after);
  await db.exec('set role anon');
  const get=async(p,q,i)=>(await db.query('select public.pn2_highway_list_registry($1,$2,$3) as data',[p,q,i])).rows[0].data;
  const list=await get(null,null,false);
  assert.deepEqual(ids(list.routes),['r','solo']);
  assert.deepEqual(ids(list.sections),['s']);
  assert.equal(list.sections[0].section_code,'0201');
  assert.equal(list.sections[0].km_start_m,100);
  assert.equal(list.sections[0].km_end_m,200);
  assert.equal(list.routes.find(x=>x.id==='r').route_code,'0042');
  assert.ok(retired.every(name=>!Object.hasOwn(list.sections[0],name)));
  assert.deepEqual(await get('ignored compatibility value',null,false),list);
  assert.deepEqual(ids((await get(null,'42',false)).sections),['s']);
  assert.deepEqual(ids((await get(null,'201',false)).routes),['r']);
  assert.deepEqual(ids((await get(null,'horizon',false)).sections),['s']);
  assert.deepEqual(ids((await get(null,null,true)).sections),['inactive','s']);
  assert.equal(list.audit.length,1);
  assert.equal(list.audit[0].entity_id,'s');
  assert.deepEqual(Object.keys(list.audit[0]).sort(),['action','changed_at','entity_id','entity_kind','id']);
 }finally{await db.close();}
});
