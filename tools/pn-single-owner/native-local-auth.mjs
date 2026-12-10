import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {registryOwnerCommand} from './owner-transport.mjs';

if (process.env.PN_OWNER_LOCAL_STACK !== '1' || process.argv.length !== 3)
 throw Error('Run only with the dedicated disposable local stack');
const state=JSON.parse(readFileSync(process.argv[2],'utf8'));
const api=new URL(state.API_URL), db=new URL(state.DB_URL);
assert.equal(api.origin,'http://127.0.0.1:54321');
assert.equal(db.protocol,'postgresql:');
assert.equal(db.hostname,'127.0.0.1');
assert.equal(db.port,'54322');
assert.equal(db.pathname,'/postgres');
const anon=state.ANON_KEY, service=state.SERVICE_ROLE_KEY;
assert.ok(typeof anon==='string' && typeof service==='string' && anon!==service);
const sql=sqlText=>execFileSync('psql',[db.href,'-X','-q','-v','ON_ERROR_STOP=1'],{input:sqlText,stdio:['pipe','ignore','pipe']});
async function call(path,{key=anon,bearer=key,method='POST',body={}}={}){
 const endpoint=new URL(path,api);assert.equal(endpoint.origin,api.origin);
 const res=await fetch(endpoint,{method,headers:{apikey:key,authorization:'Bearer '+bearer,'content-type':'application/json'},
  redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10_000),body:JSON.stringify(body)});
 return {status:res.status,json:await res.json().catch(()=>null)};
}
async function nativeAccount(email){
 const password=crypto.randomUUID()+crypto.randomUUID();
 const created=await call('/auth/v1/admin/users',{key:service,body:{email,password,email_confirm:true}});
 assert.ok(created.status===200||created.status===201,'synthetic local account creation');
 const id=created.json?.id;
 assert.match(id,/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
 const signed=await call('/auth/v1/token?grant_type=password',{body:{email,password}});
 assert.equal(signed.status,200);
 assert.ok(signed.json?.access_token);
 const session=JSON.parse(Buffer.from(signed.json.access_token.split('.')[1],'base64url')).session_id;
 assert.match(session,/^[0-9a-f-]{36}$/);
 return {id,session,token:signed.json.access_token};
}
const status = bearer=>call('/rest/v1/rpc/pn2_site_owner_access',{bearer});
const lease=({id,session},digest,bearer=service,key=service)=>call('/rest/v1/rpc/pn2_site_owner_ledger_lease',{
 key,bearer,body:{p_owner:id,p_session:session,p_digest:digest}
});
const digest='a'.repeat(64);
const writer=(bearer,name,changes)=>call('/rest/v1/rpc/pn2_site_owner_write',{
 bearer,body:{p_action:name,p_arguments:changes}
});
function expectDenied(result){
 assert.ok(result.status===401||result.status===403,'owner operation was not denied');
}
const ddl=(name)=>readFileSync(new URL('./'+name,import.meta.url),'utf8');
sql(readFileSync(new URL('../../supabase/migrations/20261208112158_highway_registry.sql',import.meta.url),'utf8'));
// Disposable stack cutover model: only the exact owner router may call these
// canonical writes. No change to live grants; keep the existing list reader.
sql(`REVOKE EXECUTE ON FUNCTION public.pn2_highway_upsert_route(jsonb),
 public.pn2_highway_upsert_control_section(jsonb), public.pn2_highway_toggle_active(text,text,boolean)
 FROM PUBLIC, anon, authenticated;
 INSERT INTO public.doh_highway_routes(id,route_code,official_name) VALUES('keep-route','9998','Keep baseline');
 INSERT INTO public.doh_highway_control_sections(id,route_id,section_code,section_name,km_start_m,km_end_m)
 VALUES('keep-section','keep-route','0100','Keep baseline',0,100);`);
sql(ddl('access-v1.sql'));
// Isolated fixture targets: exercise the real owner SQL gate and signed
// JWT, not a claim that the canonical workspace/ledger writer ran here.
sql(`CREATE SCHEMA pn_csv_review_draft;
CREATE TABLE pn_csv_review_draft.invite(digest text PRIMARY KEY,expires_at timestamptz NOT NULL,revoked boolean NOT NULL DEFAULT false);
CREATE SCHEMA pn_local_fixture;
CREATE TABLE pn_local_fixture.entries(id text PRIMARY KEY, value jsonb NOT NULL);
CREATE FUNCTION public.pn2_save_entry(text,text,jsonb,jsonb,bigint,text) RETURNS jsonb
LANGUAGE plpgsql SET search_path TO '' AS $fixture$
BEGIN
 INSERT INTO pn_local_fixture.entries VALUES ($2,$3)
 ON CONFLICT (id) DO UPDATE SET value=EXCLUDED.value;
 RETURN (SELECT value FROM pn_local_fixture.entries WHERE id=$2);
END; $fixture$;
REVOKE ALL ON FUNCTION public.pn2_save_entry(text,text,jsonb,jsonb,bigint,text) FROM PUBLIC,anon,authenticated;`);
sql(ddl('mutation-router-v1.sql'));
sql(ddl('ledger-lease-v1.sql'));
sql("NOTIFY pgrst,'reload schema';");
const owner=await nativeAccount('synthetic-owner@example.invalid');
const outsider=await nativeAccount('synthetic-other@example.invalid');
assert.deepEqual(await status(owner.token),{status:200,json:false});
sql("INSERT INTO pn_site_owner_private.owner_account(user_id) VALUES ('"+owner.id+"');");
assert.deepEqual(await status(owner.token),{status:200,json:true});
assert.deepEqual(await status(outsider.token),{status:200,json:false});
const anonymous=await status();
assert.ok(anonymous.status>=400&&anonymous.json!==true,'public client is denied');
const save=(bearer,v)=>writer(bearer,'pn2_save_entry',{report_id:'test-report',contract_id:'test-item',entry:{v},changes:{},expected_revision:0,action:'test'});
expectDenied(await save(outsider.token,99));
expectDenied(await save(anon,99));
assert.deepEqual(await save(owner.token,1),{status:200,json:{v:1}});
assert.deepEqual(await save(owner.token,2),{status:200,json:{v:2}});
const registry=(bearer,kind,value)=>writer(bearer,...registryOwnerCommand(kind,value));
const routeName={routeCode:'9999',officialName:'Synthetic route'};
expectDenied(await registry(outsider.token,'route',routeName));
expectDenied(await registry(anon,'route',routeName));
const createRoute=await registry(owner.token,'route',routeName);
assert.equal(createRoute.status,200,JSON.stringify(createRoute.json));
const routeId=createRoute.json.route.id;
assert.equal(createRoute.json.action,'create');
const editRoute=await registry(owner.token,'route',{...routeName,id:routeId,officialName:'Synthetic route updated'});
assert.equal(editRoute.status,200,JSON.stringify(editRoute.json));
assert.equal(editRoute.json.action,'update');
const section={routeId,sectionCode:'0100',sectionName:'Synthetic section',kmStartM:0,kmEndM:100};
const createSection=await registry(owner.token,'section',section);
assert.equal(createSection.status,200,JSON.stringify(createSection.json));
const sectionId=createSection.json.section.id;
const editSection=await registry(owner.token,'section',{...section,id:sectionId,kmEndM:125});
assert.equal(editSection.status,200,JSON.stringify(editSection.json));
async function readRegistry(includeInactive=false){
 const res=await call('/rest/v1/rpc/pn2_highway_list_registry',{bearer:owner.token,body:{requested_include_inactive:includeInactive}});
 assert.equal(res.status,200,JSON.stringify(res.json));
 return res.json;
}
const updated=await readRegistry();
assert.equal(updated.routes.find(r=>r.id===routeId)?.official_name,'Synthetic route updated');
assert.equal(updated.sections.find(r=>r.id===sectionId)?.km_end_m,125);
for(const [kind,id] of [['section',sectionId],['route',routeId]]){
 const deactivate={entity_kind:kind,target_id:id,next_active:false};
 expectDenied(await registry(outsider.token,'active',deactivate));
 const done=await registry(owner.token,'active',deactivate);
 assert.equal(done.status,200,JSON.stringify(done.json));
 assert.equal(done.json[kind].id,id);
 assert.equal(done.json[kind].is_active,false);
}
const activeRegistry=await readRegistry(), fullRegistry=await readRegistry(true);
assert.deepEqual(activeRegistry.routes.map(r=>r.id),['keep-route']);
assert.deepEqual(activeRegistry.sections.map(r=>r.id),['keep-section']);
assert.equal(fullRegistry.routes.find(r=>r.id===routeId)?.is_active,false);
assert.equal(fullRegistry.sections.find(r=>r.id===sectionId)?.is_active,false);
assert.equal(fullRegistry.sections.find(r=>r.id==='keep-section')?.section_name,'Keep baseline');
expectDenied(await lease(owner,digest,owner.token,anon));
assert.deepEqual(await lease(outsider,digest),{status:200,json:false});
assert.deepEqual(await lease({...owner,session:outsider.session},digest),{status:200,json:false});
assert.deepEqual(await lease(owner,digest),{status:200,json:true});
assert.deepEqual(await lease(owner,digest),{status:200,json:true});
assert.deepEqual(await lease(owner,'b'.repeat(64)),{status:200,json:false});
sql("UPDATE pn_site_owner_private.owner_account SET revoked_at=now() WHERE user_id='"+owner.id+"';");
assert.deepEqual(await status(owner.token),{status:200,json:false});
expectDenied(await save(owner.token,99));
expectDenied(await registry(owner.token,'route',routeName));
assert.deepEqual(await lease(owner,digest),{status:200,json:false});
sql(`DO $verify$ BEGIN
 IF (SELECT count(*) FROM pn_local_fixture.entries)<>1 OR
    (SELECT value FROM pn_local_fixture.entries WHERE id='test-item') IS DISTINCT FROM '{"v":2}'::jsonb
 THEN RAISE EXCEPTION 'Signed rehearsal data did not survive exactly as saved'; END IF;
 END; $verify$;`);
console.log('Disposable native Supabase passed: JWT owner status, fixture add/edit/readback, canonical registry route and section CRUD/soft deactivate, scoped ledger lease, and anonymous/other/revoked denial.');
