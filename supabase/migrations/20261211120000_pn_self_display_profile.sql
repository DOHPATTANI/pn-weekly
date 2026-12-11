-- Preview draft only. Self-owned profile; no changes to authentication, linking or permissions.
begin;
create schema if not exists pn_user_profile_private;
revoke all on schema pn_user_profile_private from public,anon,authenticated,service_role;
create table if not exists pn_user_profile_private.display_profile (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check (char_length(display_name) between 1 and 80 and display_name !~ '[[:cntrl:]]'),
 avatar_png bytea check(avatar_png is null or octet_length(avatar_png) between 45 and 65536),
 updated_at timestamptz not null default now()
);
alter table pn_user_profile_private.display_profile enable row level security;
revoke all on pn_user_profile_private.display_profile from public,anon,authenticated,service_role;

create or replace function pn_user_profile_private.active_actor() returns uuid
language sql stable set search_path='' as $$
 select u.id from auth.users u join auth.sessions s on s.user_id=u.id
 where u.id=auth.uid() and s.id::text=auth.jwt()->>'session_id'
   and not coalesce(u.is_anonymous,false) and u.deleted_at is null
   and (u.banned_until is null or u.banned_until<=now())
   and (s.not_after is null or s.not_after>now())
$$;
revoke all on function pn_user_profile_private.active_actor() from public,anon,authenticated,service_role;

create or replace function public.pn2_my_display_profile()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=pn_user_profile_private.active_actor();
 r pn_user_profile_private.display_profile; meta jsonb; provider_key text;
 source_name text; source_avatar text; verified_email text;
begin
 if actor is null then raise exception 'profile_session_required' using errcode='42501'; end if;
 select * into r from pn_user_profile_private.display_profile where user_id=actor;
 select case when email_confirmed_at is not null then email end into verified_email from auth.users where id=actor;
 -- A provider fallback reflects latest linked identity metadata, not proof of current provider.
 -- OAuth metadata is presentation only; never consult it for identity, role, or enrollment.
 select i.identity_data,i.provider into meta,provider_key from auth.identities i
  where i.user_id=actor and i.provider in ('google','facebook','line','custom:line')
  order by i.last_sign_in_at desc nulls last,i.provider,i.id limit 1;
 source_name:=left(btrim(regexp_replace(coalesce(meta->>'full_name',meta->>'name',meta->>'displayName',''),'[[:cntrl:]]','','g')),80);
 source_avatar:=coalesce(meta->>'avatar_url',meta->>'picture',meta->>'pictureUrl');
 if source_avatar is not null and (
   char_length(source_avatar)>2048 or source_avatar~'[[:cntrl:][:space:]#]' or position(chr(92) in source_avatar)>0
   or not (
     (provider_key='google' and source_avatar ~ '^https://(lh[3-6][.]googleusercontent[.]com|[a-z0-9-]+[.]ggpht[.]com)/[A-Za-z0-9_./=~%-]+$') or
     (provider_key='facebook' and source_avatar ~ '^https://([a-z0-9-]+[.])*(fbcdn[.]net|fbsbx[.]com)/[A-Za-z0-9_./=~%-]+$') or
     (provider_key in ('line','custom:line') and source_avatar ~ '^https://profile[.]line-scdn[.]net/[A-Za-z0-9_./=~%-]+$')
   )
 ) then source_avatar:=null; end if;
 return jsonb_build_object(
   'displayName',coalesce(r.display_name,nullif(source_name,'')),
   'email',verified_email,'provider',provider_key,
   'providerAvatarUrl',source_avatar,
   'avatarBase64',case when r.avatar_png is null then null else replace(encode(r.avatar_png,'base64'),chr(10),'') end,
   'updatedAt',r.updated_at
 );
end
$$;

create or replace function public.pn2_save_my_display_profile(p_expected_user uuid,p_display_name text,p_avatar_update boolean,p_avatar_base64 text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=pn_user_profile_private.active_actor();
 name_input text:=btrim(p_display_name);
 raw bytea; len integer; width_n bigint; height_n bigint; pos integer; chunk_size bigint; chunk_type text; idat boolean:=false;
begin
 if actor is null then raise exception 'profile_session_required' using errcode='42501'; end if;
 if actor is distinct from p_expected_user then raise exception 'profile_account_changed' using errcode='42501'; end if;
 if name_input is null or char_length(name_input) not between 1 and 80 or name_input~'[[:cntrl:]]'
   or p_avatar_update is null or (not p_avatar_update and p_avatar_base64 is not null) then
   raise exception 'invalid_display_profile'; end if;
 if p_avatar_base64 is not null then
  if octet_length(p_avatar_base64) not between 60 and 87384 or p_avatar_base64!~'^[A-Za-z0-9+/]+={0,2}$'
    then raise exception 'invalid_profile_avatar'; end if;
  begin raw:=decode(p_avatar_base64,'base64'); exception when data_exception then raise exception 'invalid_profile_avatar'; end;
  len:=octet_length(raw);
  if len not between 45 and 65536
   or substring(raw from 1 for 16) <> decode('89504e470d0a1a0a0000000d49484452','hex')
   or substring(raw from len-11 for 12) <> decode('0000000049454e44ae426082','hex')
   then raise exception 'invalid_profile_avatar'; end if;
  width_n:=get_byte(raw,16)::bigint*16777216+get_byte(raw,17)*65536+get_byte(raw,18)*256+get_byte(raw,19);
  height_n:=get_byte(raw,20)::bigint*16777216+get_byte(raw,21)*65536+get_byte(raw,22)*256+get_byte(raw,23);
  if width_n not between 1 and 160 or height_n not between 1 and 160
   or get_byte(raw,24)<>8 or get_byte(raw,25) not in (2,6)
   or get_byte(raw,26)<>0 or get_byte(raw,27)<>0 or get_byte(raw,28)<>0
  then raise exception 'invalid_profile_avatar'; end if;
  -- Only canvas pixel data is stored. Reject ancillary chunks, trailing bytes and other content.
  pos:=33;
  while pos<len-12 loop
   if len-12-pos<12 then raise exception 'invalid_profile_avatar'; end if;
   chunk_size:=get_byte(raw,pos)::bigint*16777216+get_byte(raw,pos+1)*65536+get_byte(raw,pos+2)*256+get_byte(raw,pos+3);
   chunk_type:=encode(substring(raw from pos+5 for 4),'hex');
   if chunk_type<>'49444154' or chunk_size>len-12-pos-12 then raise exception 'invalid_profile_avatar'; end if;
   if chunk_size>0 then idat:=true; end if;
   pos:=pos+12+chunk_size::integer;
  end loop;
  if not idat or pos<>len-12 then raise exception 'invalid_profile_avatar'; end if;
 end if;

 insert into pn_user_profile_private.display_profile as d(user_id,display_name,avatar_png)
 values(actor,name_input,raw)
 on conflict(user_id) do update set display_name=excluded.display_name,
  avatar_png=case when p_avatar_update then excluded.avatar_png else d.avatar_png end,updated_at=now();
 return public.pn2_my_display_profile();
end
$$;

revoke all on function public.pn2_my_display_profile() from public,anon,authenticated,service_role;
revoke all on function public.pn2_save_my_display_profile(uuid,text,boolean,text) from public,anon,authenticated,service_role;
grant execute on function public.pn2_my_display_profile() to authenticated;
grant execute on function public.pn2_save_my_display_profile(uuid,text,boolean,text) to authenticated;
notify pgrst, 'reload schema';
commit;
