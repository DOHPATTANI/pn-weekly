import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {deflateSync} from 'node:zlib';
import {PGlite} from '@electric-sql/pglite';
const owner='10000000-0000-4000-8000-000000000001',other='10000000-0000-4000-8000-000000000002';
const sql=async name=>readFile(new URL('../../supabase/migrations/'+name,import.meta.url),'utf8');
const fixturePng=(size=1,extra=false)=>{
 function chunk(type,data){
  const body=Buffer.concat([Buffer.from(type),Buffer.from(data)]);let crc=0xffffffff;
  for(const b of body){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^(crc&1?0xedb88320:0);}
  const header=Buffer.alloc(4),tail=Buffer.alloc(4);header.writeUInt32BE(data.length);tail.writeUInt32BE((crc^0xffffffff)>>>0);
  return Buffer.concat([header,body,tail]);
 }
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(size);ihdr.writeUInt32BE(1,4);ihdr[8]=8;ihdr[9]=2;
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',ihdr),
  ...(extra?[chunk('tEXt',Buffer.from('undesired data'))]:[]),chunk('IDAT',deflateSync(Buffer.from([0,255,0,0]))),chunk('IEND',[]) ]).toString('base64');
};
test('private Supabase display profile is scoped separately from auth and avatar removal preserves details',async t=>{
 const db=new PGlite();t.after(()=>db.close());
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth;
  CREATE TABLE auth.users(id uuid PRIMARY KEY,email_confirmed_at timestamptz,deleted_at timestamptz,is_anonymous boolean,banned_until timestamptz);
  CREATE FUNCTION auth.uid() RETURNS uuid STABLE LANGUAGE sql AS $$
   SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;`);
 await db.exec(await sql('20261210090213_pn_site_owner_status_only.sql'));
 await db.exec(await sql('20261210221100_pn_owner_display_profile.sql'));
 const as=async(role,id='')=>{await db.exec('reset role');await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[id]);if(role)await db.exec('set role '+role);};
 const load=async()=>(await db.query('select public.pn2_owner_display_profile() as p')).rows[0].p;
 const save=async (name='ชื่อที่แสดง',about='แนะนำตัว',change=false,avatar=null)=>(await db.query('select public.pn2_save_owner_display_profile($1,$2,$3,$4) as p',[name,about,change,avatar])).rows[0].p;
 const remove=async()=>(await db.query('select public.pn2_remove_owner_display_avatar() as p')).rows[0].p;
 const access=async()=>(await db.query('select public.pn2_site_owner_access() as ok')).rows[0].ok;
 await db.query('insert into auth.users(id,email_confirmed_at) values ($1,now()),($2,now())',[owner,other]);
 await db.query('insert into pn_site_owner_private.owner_account(user_id) values ($1)',[owner]);
 await as('anon',owner);
 for(const fn of [load,save,remove])await assert.rejects(fn,/permission denied/);
 await as('authenticated',other);
 for(const fn of [load,save,remove])await assert.rejects(fn,/owner_required/);
 await as('authenticated',owner);
 assert.equal(await access(),true);
 assert.equal(await load(),null);
 await assert.rejects(()=>db.query('select * from pn_site_owner_private.display_profile'),/permission denied/);
 for(const bad of [Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>').toString('base64'),fixturePng(161),fixturePng(1,true),'A'.repeat(87385)])
  await assert.rejects(()=>save('ชื่อ','',true,bad),/invalid_profile_avatar/);
 await assert.rejects(()=>save('ก'.repeat(81)),/invalid_display_profile/);
 await assert.rejects(()=>save('ชื่อ','ก'.repeat(161)),/invalid_display_profile/);
 const pic=fixturePng();
 const saved=await save('ชื่อที่แสดง','แนะนำตัว',true,pic);
 assert.deepEqual(Object.keys(saved).sort(),['about','avatarBase64','displayName','updatedAt']);
 assert.equal(saved.avatarBase64,pic);
 assert.deepEqual(await load(),saved);
 assert.equal((await save('ชื่อใหม่')).avatarBase64,pic);
 const removed=await remove();
 assert.deepEqual([removed.displayName,removed.about,removed.avatarBase64],['ชื่อใหม่','แนะนำตัว',null]);
 await save('owner@example.invalid','display-only');
 assert.equal(await access(),true);
 await as();
 assert.deepEqual((await db.query('select user_id::text from pn_site_owner_private.owner_account')).rows,[{user_id:owner}]);
 await db.query('update pn_site_owner_private.owner_account set user_id=$1',[other]);
 await as('authenticated',other);assert.equal(await access(),true);assert.equal(await load(),null);
 await save('Second fixture');
 await as('authenticated',owner);assert.equal(await access(),false);await assert.rejects(load,/owner_required/);
 await as();
 await db.exec(await sql('20261210221100_pn_owner_display_profile.sql')); // idempotency does not overwrite either row.
 assert.equal((await db.query('select count(*)::int as n from pn_site_owner_private.display_profile')).rows[0].n,2);
});
