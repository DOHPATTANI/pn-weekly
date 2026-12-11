import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {PGlite} from '@electric-sql/pglite';

test('single site owner: confirmed owner only; public and revoked users fail closed',async t=>{
 const db=new PGlite();t.after(()=>db.close());
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated;
 CREATE SCHEMA auth;
 CREATE TABLE auth.users(
   id uuid PRIMARY KEY,email_confirmed_at timestamptz,deleted_at timestamptz,is_anonymous boolean,banned_until timestamptz);
 CREATE FUNCTION auth.uid() RETURNS uuid STABLE LANGUAGE sql AS $$
   SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 GRANT USAGE ON SCHEMA public TO authenticated,anon;
 INSERT INTO auth.users VALUES ('10000000-0000-4000-8000-000000000001',now(),NULL,false,NULL),('10000000-0000-4000-8000-000000000002',now(),NULL,false,NULL);`);
 await db.exec(await readFile(new URL('./access-v1.sql',import.meta.url),'utf8'));
 const owner='10000000-0000-4000-8000-000000000001',other='10000000-0000-4000-8000-000000000002';
 const as=async(role,id='')=>{await db.exec('reset role');await db.query(`SELECT set_config('request.jwt.claim.sub',$1,false)`,[id]);await db.exec('set role '+role);};
 const can=async()=>(await db.query('SELECT public.pn2_site_owner_access() AS ok')).rows[0].ok;
 await as('anon',owner);
 await assert.rejects(()=>can(),/permission denied/);
 await as('authenticated',owner);
 assert.equal(await can(),false);
 await assert.rejects(()=>db.query('SELECT * FROM pn_site_owner_private.owner_account'),/permission denied/);
 await db.exec('reset role');
 await db.query('INSERT INTO pn_site_owner_private.owner_account(user_id) VALUES($1)',[owner]);
 await assert.rejects(()=>db.query('INSERT INTO pn_site_owner_private.owner_account(user_id) VALUES($1)',[other]),/duplicate key/);
 await as('authenticated',other);
 assert.equal(await can(),false);
 await as('authenticated',owner);
 assert.equal(await can(),true);
 for(const patch of ['banned_until=now()+interval \'1 hour\'','banned_until=null,email_confirmed_at=null','email_confirmed_at=now(),is_anonymous=true','is_anonymous=false,deleted_at=now()']){
  await db.exec('reset role');
  await db.query('UPDATE auth.users SET '+patch+' WHERE id=$1',[owner]);
  await as('authenticated',owner);
  assert.equal(await can(),false);
 }
 await db.exec('reset role');
 await db.query('UPDATE auth.users SET deleted_at=null WHERE id=$1',[owner]);
 await db.exec('UPDATE pn_site_owner_private.owner_account SET revoked_at=now()');
 await as('authenticated',owner);
 assert.equal(await can(),false);
});
