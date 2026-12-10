-- Additive, private display-only profile. Never an input to owner authorization.
begin;
create table if not exists pn_site_owner_private.display_profile (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check (char_length(display_name) between 1 and 80 and display_name !~ '[[:cntrl:]]'),
 about text not null default '' check (char_length(about)<=160 and about !~ '[[:cntrl:]]'),
 avatar_png bytea check (avatar_png is null or octet_length(avatar_png) between 45 and 65536),
 updated_at timestamptz not null default now()
);
alter table pn_site_owner_private.display_profile enable row level security;
revoke all on pn_site_owner_private.display_profile from public, anon, authenticated;
drop policy if exists display_profile_self on pn_site_owner_private.display_profile;
create policy display_profile_self on pn_site_owner_private.display_profile for all to authenticated
 using ((select auth.uid())=user_id and (select public.pn2_site_owner_access()))
 with check ((select auth.uid())=user_id and (select public.pn2_site_owner_access()));

create or replace function pn_site_owner_private.display_profile_doc(r pn_site_owner_private.display_profile)
returns jsonb language sql immutable set search_path='' as $f$
 select case when r.user_id is null then null else jsonb_build_object(
  'displayName',r.display_name,'about',r.about,'updatedAt',r.updated_at,
  'avatarBase64',case when r.avatar_png is null then null else replace(encode(r.avatar_png,'base64'),chr(10),'') end) end;
$f$;
revoke all on function pn_site_owner_private.display_profile_doc(pn_site_owner_private.display_profile) from public, anon, authenticated;

create or replace function public.pn2_owner_display_profile()
returns jsonb language plpgsql stable security definer set search_path='' as $f$
declare actor uuid:=auth.uid(); r pn_site_owner_private.display_profile;
begin
 if actor is null or public.pn2_site_owner_access() is distinct from true then
  raise exception 'owner_required' using errcode='42501';
 end if;
 select * into r from pn_site_owner_private.display_profile where user_id=actor;
 return pn_site_owner_private.display_profile_doc(r);
end;
$f$;

create or replace function public.pn2_save_owner_display_profile(p_display_name text,p_about text,p_avatar_update boolean,p_avatar_base64 text)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare
 actor uuid:=auth.uid(); r pn_site_owner_private.display_profile;
 name_input text:=btrim(p_display_name); about_input text:=btrim(coalesce(p_about,''));
 raw bytea; len integer; width_n bigint; height_n bigint; pos integer; chunk_size bigint; chunk_type text; idat boolean:=false;
begin
 if actor is null or public.pn2_site_owner_access() is distinct from true then
  raise exception 'owner_required' using errcode='42501';
 end if;
 if name_input is null or char_length(name_input) not between 1 and 80 or name_input~'[[:cntrl:]]'
  or char_length(about_input)>160 or about_input~'[[:cntrl:]]' or p_avatar_update is null
  or (not p_avatar_update and p_avatar_base64 is not null) then raise exception 'invalid_display_profile'; end if;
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
 insert into pn_site_owner_private.display_profile as d(user_id,display_name,about,avatar_png)
 values(actor,name_input,about_input,raw)
 on conflict(user_id) do update set display_name=excluded.display_name,about=excluded.about,
  avatar_png=case when p_avatar_update then excluded.avatar_png else d.avatar_png end,updated_at=now()
 returning * into r;
 return pn_site_owner_private.display_profile_doc(r);
end;
$f$;

create or replace function public.pn2_remove_owner_display_avatar()
returns jsonb language plpgsql security definer set search_path='' as $f$
declare actor uuid:=auth.uid(); r pn_site_owner_private.display_profile;
begin
 if actor is null or public.pn2_site_owner_access() is distinct from true then
  raise exception 'owner_required' using errcode='42501';
 end if;
 update pn_site_owner_private.display_profile set avatar_png=null,updated_at=now()
 where user_id=actor returning * into r;
 return pn_site_owner_private.display_profile_doc(r);
end;
$f$;
revoke all on function public.pn2_owner_display_profile() from public, anon, authenticated;
revoke all on function public.pn2_save_owner_display_profile(text,text,boolean,text) from public, anon, authenticated;
revoke all on function public.pn2_remove_owner_display_avatar() from public, anon, authenticated;
grant execute on function public.pn2_owner_display_profile() to authenticated;
grant execute on function public.pn2_save_owner_display_profile(text,text,boolean,text) to authenticated;
grant execute on function public.pn2_remove_owner_display_avatar() to authenticated;
notify pgrst, 'reload schema';
commit;
