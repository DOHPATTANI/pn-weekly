import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';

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
 return {id,token:signed.json.access_token};
}
const status = bearer=>call('/rest/v1/rpc/pn2_site_owner_access',{bearer});
sql(readFileSync(new URL('./access-v1.sql',import.meta.url),'utf8'));
const owner=await nativeAccount('synthetic-owner@example.invalid');
const outsider=await nativeAccount('synthetic-other@example.invalid');
assert.deepEqual(await status(owner.token),{status:200,json:false});
sql("INSERT INTO pn_site_owner_private.owner_account(user_id) VALUES ('"+owner.id+"');");
assert.deepEqual(await status(owner.token),{status:200,json:true});
assert.deepEqual(await status(outsider.token),{status:200,json:false});
const anonymous=await status();
assert.ok(anonymous.status>=400&&anonymous.json!==true,'public client is denied');
sql("UPDATE pn_site_owner_private.owner_account SET revoked_at=now() WHERE user_id='"+owner.id+"';");
assert.deepEqual(await status(owner.token),{status:200,json:false});
console.log('Disposable native Supabase JWT contract passed: unregistered, owner, other, anonymous, revoked.');
