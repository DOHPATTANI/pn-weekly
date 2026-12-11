import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {deflateSync} from 'node:zlib';
import {PGlite} from '@electric-sql/pglite';
const migration=await readFile(new URL('../../supabase/migrations/20261211120000_pn_self_display_profile.sql', import.meta.url),'utf8');
const uuid=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
function pngChunk(type,data) {
 const bytes=Buffer.concat([Buffer.from(type),data]);
 let crc=0xffffffff;
 for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
 const len=Buffer.alloc(4),end=Buffer.alloc(4);len.writeUInt32BE(data.length);end.writeUInt32BE((~crc)>>>0);
 return Buffer.concat([len,bytes,end]);
}
function png(extra=false) {
 const h=Buffer.alloc(13);h.writeUInt32BE(1);h.writeUInt32BE(1,4);h[8]=8;h[9]=6;
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),pngChunk('IHDR',h),...(extra?[pngChunk('tEXt',Buffer.from('name\0hidden'))]:[]),pngChunk('IDAT',deflateSync(Buffer.from([0,255,0,0,255]))),pngChunk('IEND',Buffer.alloc(0))]).toString('base64');
}
test('self-only, verified metadata fallback, bounded photo, no role updates, and session revocation',async()=>{
 const db=new PGlite();
 try {
 await db.exec(`
 create role anon; create role authenticated; create role service_role;
 create schema auth;
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean,deleted_at timestamptz,banned_until timestamptz,raw_user_meta_data jsonb default '{}'::jsonb);
 create table auth.sessions(id uuid primary key,user_id uuid references auth.users(id) on delete cascade,not_after timestamptz);
 create table auth.identities(id uuid primary key,user_id uuid references auth.users(id) on delete cascade,provider text,last_sign_in_at timestamptz,identity_data jsonb);
 create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
 create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;
 create function pn2_site_owner_access() returns boolean language sql stable security definer set search_path='' as $$ select auth.uid()='${uuid(1)}'::uuid $$;
 insert into auth.users(id,email,email_confirmed_at,is_anonymous,raw_user_meta_data) values
 ('${uuid(1)}','owner@example.test',now(),false,'{}'),
 ('${uuid(2)}','unverified@example.test',null,false,'{"name":"Injected Name","email":"owner@example.test","role":"owner"}'),
 ('${uuid(3)}',null,null,true,'{}');
 insert into auth.sessions values ('${uuid(11)}','${uuid(1)}',null),('${uuid(12)}','${uuid(2)}',null),('${uuid(13)}','${uuid(3)}',null),('${uuid(14)}','${uuid(2)}',now()-interval '1 hour');
 insert into auth.identities values
 ('${uuid(21)}','${uuid(1)}','google',now(),'{"full_name":"Google Owner","avatar_url":"https://lh3.googleusercontent.com/a/fixture","email":"wrong@example.test"}'),
 ('${uuid(22)}','${uuid(2)}','line',now(),'{"displayName":"LINE member","pictureUrl":"https://profile.line-scdn.net/fixture"}'),
 ('${uuid(23)}','${uuid(2)}','facebook',now()-interval '1 day','{"name":"Older Facebook","avatar_url":"https://cdn.fbcdn.net/fixture"}');
 `);
 await db.exec(migration); await db.exec(migration);
 const session=async (user,s,role='authenticated')=>{
  await db.exec('reset role; set role '+role);
  await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:user&&uuid(user),session_id:s&&uuid(s)})]);
 };
 const read=async()=> (await db.query('select pn2_my_display_profile() body')).rows[0].body;
 let expected=1;
 const save=async(name,change,avatar=null)=> (await db.query('select pn2_save_my_display_profile($1,$2,$3,$4) body',[uuid(expected),name,change,avatar])).rows[0].body;
 await session(1,11);
 assert.deepEqual(await read(),{displayName:'Google Owner',email:'owner@example.test',provider:'google',providerAvatarUrl:'https://lh3.googleusercontent.com/a/fixture',avatarBase64:null,updatedAt:null});
 assert.equal((await save('My profile',true,png())).avatarBase64,png());
 assert.equal((await save('Only name',false)).avatarBase64,png());
 for(const rejected of [png(true),Buffer.from('<svg/>').toString('base64'),'a'.repeat(87385),png()+'AAAA']) await assert.rejects(save('No write',true,rejected),/invalid_profile_avatar/);
 assert.equal((await read()).displayName,'Only name');
 assert.equal((await save('Only name',true)).avatarBase64,null);
 assert.equal((await read()).providerAvatarUrl,'https://lh3.googleusercontent.com/a/fixture');
 await session(2,12);
 assert.equal((await read()).displayName,'LINE member');
 assert.equal((await read()).email,null);
 await assert.rejects(save('Stale account save',false),/profile_account_changed/);
 expected=2;
 assert.equal((await save('Owner',false)).displayName,'Owner');
 assert.equal((await db.query('select pn2_site_owner_access() v')).rows[0].v,false);
 await assert.rejects(db.query("select pn2_save_my_display_profile($1,'forged',false,null)",[uuid(1)]),/profile_account_changed/);
 await assert.rejects(db.query('select * from pn_user_profile_private.display_profile'),/permission denied/);
 await session(1,11); assert.equal((await read()).displayName,'Only name');
 for(const [u,s] of [[2,11],[2,14],[3,13],[2,null]]) {
  await session(u,s); await assert.rejects(read(),/profile_session_required/); await assert.rejects(save('Denied',false),/profile_session_required/);
 }
 await session(null,null,'anon');await assert.rejects(read(),/permission denied/);
 await session(1,11,'service_role');await assert.rejects(read(),/permission denied/);
 await db.exec(`reset role; update auth.identities set identity_data=identity_data||'{"pictureUrl":"https://profile.line-scdn.net.attacker.invalid/photo"}' where provider='line';`);
 await session(2,12);assert.equal((await read()).providerAvatarUrl,null);
 await db.exec(`reset role; delete from auth.sessions where id='${uuid(12)}';`);
 await session(2,12);await assert.rejects(read(),/profile_session_required/);
 } finally {await db.close();}
});
