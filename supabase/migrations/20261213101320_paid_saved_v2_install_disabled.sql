-- PN Weekly: install paid-saved v2 disabled. No production data changes.
-- Only scoped deltas are embedded. Match a complete approved function/metadata profile.
-- Never enable this behavior or reconcile unrelated Supabase migration history here.
BEGIN;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='45s';
SET LOCAL search_path=pg_catalog;
SELECT pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('00000000-0000-0000-0000-000000000001',0));
DO $paid_install$
DECLARE
 body text; oldpart text; newpart text; instr record;
 prof text; active_profile text; private_exists boolean; had_install boolean;
 p_before integer; p_after integer; n_after integer;
 profiles constant jsonb := $profiles$[
{"profile":"live","sig":"public.pn2_load_scope(text,integer,text)","pre_md5":"880e7b08d825b18c3d9d7937c09e7bbe","post_md5":"880e7b08d825b18c3d9d7937c09e7bbe","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}","definer":false,"settings":["search_path=\"\"","statement_timeout=15s"]},
{"profile":"canon","sig":"public.pn2_load_scope(text,integer,text)","pre_md5":"c57b420a0ed7b15f82a05b77408b75dd","post_md5":"c57b420a0ed7b15f82a05b77408b75dd","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=15s"]},
{"profile":"live","sig":"public.pn2_load_screen(text,integer,text)","pre_md5":"175cd5d7fa8d0e8b2a74e8d7fb6f2eec","post_md5":"e9cbf515e8e0c2c2f32b6fdcce637957","acl":"{=X/postgres,postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=15s"]},
{"profile":"canon","sig":"public.pn2_load_screen(text,integer,text)","pre_md5":"175cd5d7fa8d0e8b2a74e8d7fb6f2eec","post_md5":"e9cbf515e8e0c2c2f32b6fdcce637957","acl":"{=X/postgres,postgres=X/postgres,anon=X/postgres,authenticated=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=15s"]},
{"profile":"live","sig":"public.pn2_patch_workspace(jsonb,bigint,text)","pre_md5":"ff1e9034b27e97eaec55096180a620ce","post_md5":"ff1e9034b27e97eaec55096180a620ce","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=25s"]},
{"profile":"canon","sig":"public.pn2_patch_workspace(jsonb,bigint,text)","pre_md5":"c7f97e3a055af5ec7278e510a0397d29","post_md5":"c7f97e3a055af5ec7278e510a0397d29","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=25s"]},
{"profile":"live","sig":"public.pn2_save_workspace(jsonb,bigint)","pre_md5":"92ff6136ea1fa4c2ff352c126fbf7258","post_md5":"543050de5552d6c370ece7defb278795","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=25s"]},
{"profile":"canon","sig":"public.pn2_save_workspace(jsonb,bigint)","pre_md5":"92ff6136ea1fa4c2ff352c126fbf7258","post_md5":"543050de5552d6c370ece7defb278795","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=25s"]},
{"profile":"live","sig":"public.pn2_amend_report(text,jsonb,bigint)","pre_md5":"60e4875c76c531a198b94021d279d46c","post_md5":"60e4875c76c531a198b94021d279d46c","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}","definer":true,"settings":["search_path=\"\""]},
{"profile":"canon","sig":"public.pn2_amend_report(text,jsonb,bigint)","pre_md5":"60e4875c76c531a198b94021d279d46c","post_md5":"60e4875c76c531a198b94021d279d46c","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres}","definer":true,"settings":["search_path=\"\""]},
{"profile":"live","sig":"public.pn2_amend_report_delta(text,jsonb,bigint)","pre_md5":"57b7b5c156504d7f0493db93c9c90674","post_md5":"57b7b5c156504d7f0493db93c9c90674","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=25s"]},
{"profile":"canon","sig":"public.pn2_amend_report_delta(text,jsonb,bigint)","pre_md5":"57b7b5c156504d7f0493db93c9c90674","post_md5":"57b7b5c156504d7f0493db93c9c90674","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=25s"]},
{"profile":"live","sig":"public.pn2_import_workspace(jsonb,bigint,jsonb)","pre_md5":"9c1002b0617696f99a81faae56642f83","post_md5":"9c1002b0617696f99a81faae56642f83","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=25s"]},
{"profile":"canon","sig":"public.pn2_import_workspace(jsonb,bigint,jsonb)","pre_md5":"a7f9e6c848f8a93e7758071c02f37a8c","post_md5":"a7f9e6c848f8a93e7758071c02f37a8c","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=25s"]},
{"profile":"live","sig":"public.pn2_import_changes(jsonb,bigint,jsonb)","pre_md5":"7bae861094f54b64ff877b7fe4298b84","post_md5":"7bae861094f54b64ff877b7fe4298b84","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=25s"]},
{"profile":"canon","sig":"public.pn2_import_changes(jsonb,bigint,jsonb)","pre_md5":"7bae861094f54b64ff877b7fe4298b84","post_md5":"7bae861094f54b64ff877b7fe4298b84","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=25s"]},
{"profile":"live","sig":"public.pn2_save_entry(text,text,jsonb,jsonb,bigint,text)","pre_md5":"389e28d4284b2834fc230f048165ff50","post_md5":"389e28d4284b2834fc230f048165ff50","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=25s"]},
{"profile":"canon","sig":"public.pn2_save_entry(text,text,jsonb,jsonb,bigint,text)","pre_md5":"389e28d4284b2834fc230f048165ff50","post_md5":"389e28d4284b2834fc230f048165ff50","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=25s"]}
]$profiles$;
BEGIN
 IF current_user<>'postgres' THEN RAISE EXCEPTION 'paid-saved migration: expected schema owner'; END IF;
 private_exists:=pg_catalog.to_regnamespace('pn2_paid_carry_private') IS NOT NULL;
 FOR prof IN SELECT unnest(ARRAY['live','canon']) LOOP
  SELECT count(*) FILTER (WHERE
      p.oid IS NOT NULL AND pg_catalog.pg_get_userbyid(p.proowner)='postgres'
      AND p.proacl::text = expected.acl AND p.prosecdef=expected.definer AND p.proconfig=expected.settings
      AND pg_catalog.md5(pg_catalog.replace(pg_catalog.pg_get_functiondef(p.oid),E'\r\n',E'\n'))=expected.pre_md5)
  FROM pg_catalog.jsonb_to_recordset(profiles)
    expected(profile text,sig text,pre_md5 text,post_md5 text,acl text,definer bool,settings text[])
  LEFT JOIN pg_catalog.pg_proc p ON p.oid=pg_catalog.to_regprocedure(expected.sig)
  WHERE expected.profile=prof INTO p_before;
  SELECT count(*) FILTER (WHERE
      p.oid IS NOT NULL AND pg_catalog.pg_get_userbyid(p.proowner)='postgres'
      AND p.proacl::text = expected.acl AND p.prosecdef=expected.definer AND p.proconfig=expected.settings
      AND pg_catalog.md5(pg_catalog.replace(pg_catalog.pg_get_functiondef(p.oid),E'\r\n',E'\n'))=expected.post_md5)
  FROM pg_catalog.jsonb_to_recordset(profiles)
    expected(profile text,sig text,pre_md5 text,post_md5 text,acl text,definer bool,settings text[])
  LEFT JOIN pg_catalog.pg_proc p ON p.oid=pg_catalog.to_regprocedure(expected.sig)
  WHERE expected.profile=prof INTO p_after;
  IF (p_before=9 AND NOT private_exists) OR (p_after=9 AND private_exists) THEN
   IF active_profile IS NOT NULL THEN RAISE EXCEPTION 'paid-saved migration: ambiguous schema profile'; END IF;
   active_profile:=prof; had_install:=private_exists;
  END IF;
 END LOOP;
 IF active_profile IS NULL THEN RAISE EXCEPTION 'paid-saved migration: unrecognized or partial schema profile'; END IF;
 IF NOT had_install THEN
CREATE SCHEMA pn2_paid_carry_private;
REVOKE ALL ON SCHEMA pn2_paid_carry_private FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE pn2_paid_carry_private.control(enabled boolean NOT NULL, singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton));
INSERT INTO pn2_paid_carry_private.control(enabled) VALUES(false);
CREATE TABLE pn2_paid_carry_private.archive_provenance(
 workspace_id uuid NOT NULL,report_id text NOT NULL,contract_id text NOT NULL,
 verified_against_revision bigint NOT NULL, archive_revision bigint NOT NULL,
 fingerprint text NOT NULL,
 PRIMARY KEY(workspace_id,report_id,contract_id),
 CHECK(archive_revision>verified_against_revision)
);
REVOKE ALL ON ALL TABLES IN SCHEMA pn2_paid_carry_private FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION pn2_paid_carry_private.entry_fingerprint(report jsonb, cid text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $fp$
 SELECT encode(sha256(convert_to(jsonb_build_array(report->>'id',report->>'year',coalesce(report->>'funding','DOH'),
  report->>'start',report->>'end',report->>'reference',report->>'lockedAt',report->'locked',report->'imported',
  cid,report->'entries'->cid)::text,'UTF8')),'hex')
$fp$;
REVOKE ALL ON FUNCTION pn2_paid_carry_private.entry_fingerprint(jsonb,text) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION pn2_paid_carry_private.pn2_verified_paid_carry_ids(
 p_workspace uuid,p_report_id text,p_year integer,p_funding text,p_start date,
 p_revision bigint,p_submitted_entries jsonb DEFAULT NULL
) RETURNS jsonb
LANGUAGE sql STABLE SET search_path=''
AS $carry$
 SELECT COALESCE(jsonb_agg(e.contract_id ORDER BY e.contract_id),'[]'::jsonb)
 FROM public.pn2_workspaces ws
 JOIN public.pn2_reports r ON r.workspace_id=ws.workspace_id
 JOIN public.pn2_entries e ON e.workspace_id=r.workspace_id AND e.report_id=r.id
 WHERE (SELECT enabled FROM pn2_paid_carry_private.control WHERE singleton)
   AND ws.workspace_id=p_workspace AND ws.revision=p_revision
   AND r.id=p_report_id AND NOT r.locked AND NOT r.imported
   AND r.fiscal_year=p_year AND r.funding_source=p_funding AND r.start_date=p_start
   AND (p_submitted_entries IS NULL OR NOT e.confirmed) AND e.actual_percent=100 AND e.payment_status='เบิกจ่ายแล้ว'
   AND e.delivery_date IS NOT NULL AND e.acceptance_date IS NOT NULL AND e.payment_date IS NOT NULL
   AND e.delivery_date<=e.acceptance_date AND e.acceptance_date<=e.payment_date AND e.payment_date<=r.end_date
   AND (p_submitted_entries IS NULL OR jsonb_build_object(
     'plan',e.plan_percent,'weekly',e.weekly_percent,'actual',e.actual_percent,
     'payment',e.payment_status,'note',e.note,
     'deliveryDate',to_char(e.delivery_date,'YYYY-MM-DD'),
     'acceptanceDate',to_char(e.acceptance_date,'YYYY-MM-DD'),
     'paymentDate',to_char(e.payment_date,'YYYY-MM-DD')
   ) <@ (p_submitted_entries->e.contract_id))
$carry$;
REVOKE ALL ON FUNCTION pn2_paid_carry_private.pn2_verified_paid_carry_ids(uuid,text,integer,text,date,bigint,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;

  SELECT pg_catalog.pg_get_functiondef(pg_catalog.to_regprocedure('public.pn2_load_screen(text,integer,text)')) INTO body;
  FOR instr IN SELECT ordinal, old_text, new_text FROM (VALUES
       (1,$anchor$AS $function$
DECLARE d jsonb; BEGIN
 d:=public.pn2_load_scope(requested_funding,requested_year,requested_report);
 IF d IS NULL THEN RETURN NULL;END IF;
 d:=jsonb_set(d,'{settings}',(d->'settings')-'logo');
$anchor$,$change$AS $function$
DECLARE d jsonb;paid_report jsonb;proof jsonb; BEGIN
 d:=public.pn2_load_scope(requested_funding,requested_year,requested_report);
 IF d IS NULL THEN RETURN NULL;END IF;
 IF requested_report IS NOT NULL AND requested_funding IS NOT NULL AND requested_year IS NOT NULL
    AND nullif(current_setting('request.headers',true),'')::jsonb->>'x-client-info'='pn-weekly/paid-saved-v2' THEN
  IF d#>>'{loadedScope,reportId}' IS DISTINCT FROM requested_report
     OR d#>>'{loadedScope,funding}' IS DISTINCT FROM requested_funding
     OR d#>>'{loadedScope,year}' IS DISTINCT FROM requested_year::text THEN RETURN NULL; END IF;
  SELECT x INTO paid_report FROM jsonb_array_elements(d->'reports') x WHERE x->>'id'=requested_report;
  IF paid_report IS NULL OR coalesce(paid_report->>'locked','false')<>'false' OR coalesce(paid_report->>'imported','false')<>'false' OR paid_report->>'start' IS NULL THEN RETURN NULL; END IF;
  proof:=jsonb_build_object('reportId',requested_report,'year',requested_year,'funding',requested_funding,'revision',d->'revision','ids',
    pn2_paid_carry_private.pn2_verified_paid_carry_ids('00000000-0000-0000-0000-000000000001'::uuid,requested_report,requested_year,requested_funding,(paid_report->>'start')::date,(d->>'revision')::bigint));
  IF octet_length(proof::text)>16384 THEN RETURN NULL; END IF;
  RETURN jsonb_build_object('paidCarryVerification',proof);
 END IF;
 d:=jsonb_set(d,'{settings}',(d->'settings')-'logo');
$change$),
       (2,$anchor$RETURN jsonb_set(d-'amendments','{contractRegistry}',coalesce((SELECT jsonb_agg(r-ARRAY['sourceSheet','sourceRow','sourceEnd']) FROM jsonb_array_elements(d->'contractRegistry') r),'[]'))||jsonb_build_object('referenceDeferred',true);$anchor$,$change$DECLARE payload jsonb; BEGIN payload:=jsonb_set(d-'amendments','{contractRegistry}',coalesce((SELECT jsonb_agg(r-ARRAY['sourceSheet','sourceRow','sourceEnd']) FROM jsonb_array_elements(d->'contractRegistry') r),'[]'))||jsonb_build_object('referenceDeferred',true);
-- REVIEW FRAGMENT ONLY: insert after calculating the EXACT existing pn2_load_screen ordinary representation as payload.
-- Do not install or replace any live RPC. Existing scope resolution and paid-saved-v2 early branch run unchanged.
DECLARE marker text; tag text; binding jsonb; ver bigint;
BEGIN
 marker:=nullif(current_setting('request.headers',true),'')::jsonb->>'x-client-info';
 IF requested_year IS NULL AND requested_report IS NULL
 AND (marker='pn-weekly/weekly-revalidate-v1' OR marker ~ '^pn-weekly/weekly-revalidate-v1;[0-9]{1,16};[0-9a-f]{64}$')
 AND jsonb_typeof(payload->'revision')='number'
 AND payload->>'revision' ~ '^[0-9]{1,16}$'
 AND payload#>>'{loadedScope,reportId}' IS NOT NULL
 AND payload#>>'{loadedScope,funding}' IS NOT NULL
 AND jsonb_typeof(payload#>'{loadedScope,year}')='number'
 AND (requested_funding IS NULL OR payload#>>'{loadedScope,funding}'=requested_funding)
 AND EXISTS (SELECT 1 FROM jsonb_array_elements(payload->'reports') x
      WHERE x->>'id'=payload#>>'{loadedScope,reportId}' AND x->'locked'='false'::jsonb)
 THEN
   ver:=(payload->>'revision')::bigint;
   tag:=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(payload::text,'UTF8')),'hex');
   binding:=jsonb_build_array(payload#>>'{loadedScope,funding}',payload#>'{loadedScope,year}',payload#>>'{loadedScope,reportId}');
   IF marker='pn-weekly/weekly-revalidate-v1;'||ver::text||';'||tag THEN
     RETURN jsonb_build_object('version','weekly-revalidate-v1','status','notModified','tag',tag,'scope',binding,'revision',ver);
   END IF;
   RETURN jsonb_build_object('version','weekly-revalidate-v1','status','full','tag',tag,'data',payload);
 END IF;
 RETURN payload;
END;

END;$change$)
  ) AS edit(ordinal,old_text,new_text) ORDER BY ordinal LOOP
   oldpart:=pg_catalog.replace(instr.old_text,E'\r\n',E'\n');
   newpart:=pg_catalog.replace(instr.new_text,E'\r\n',E'\n');
   IF pg_catalog.strpos(body,oldpart)=0 THEN
    oldpart:=pg_catalog.replace(oldpart,E'\n',E'\r\n');
    newpart:=pg_catalog.replace(newpart,E'\n',E'\r\n');
   END IF;
   IF pg_catalog.strpos(body,oldpart)=0 OR pg_catalog.strpos(pg_catalog.substr(body,pg_catalog.strpos(body,oldpart)+pg_catalog.length(oldpart)),oldpart)>0 THEN
    RAISE EXCEPTION 'paid-saved migration: missing or duplicate pn2_load_screen substitution %', instr.ordinal;
   END IF;
   body:=pg_catalog.replace(body,oldpart,newpart);
  END LOOP;
  EXECUTE body;

  SELECT pg_catalog.pg_get_functiondef(pg_catalog.to_regprocedure('public.pn2_save_workspace(jsonb,bigint)')) INTO body;
  FOR instr IN SELECT ordinal, old_text, new_text FROM (VALUES
       (1,$anchor$AS $function$
declare uid uuid:='00000000-0000-0000-0000-000000000001'::uuid;old_doc jsonb;old_rev bigint;new_rev bigint;v jsonb;r jsonb;e record;p jsonb;prev jsonb;prior_actual numeric;existing jsonb;ext jsonb;old_reports jsonb;new_reports jsonb;report_list jsonb;project_list jsonb;previous_entries jsonb;history_list jsonb;delta_ids jsonb;
begin
$anchor$,$change$AS $function$
declare uid uuid:='00000000-0000-0000-0000-000000000001'::uuid;old_doc jsonb;old_rev bigint;new_rev bigint;v jsonb;r jsonb;e record;p jsonb;prev jsonb;prior_actual numeric;existing jsonb;ext jsonb;old_reports jsonb;new_reports jsonb;report_list jsonb;project_list jsonb;previous_entries jsonb;history_list jsonb;delta_ids jsonb;verified_paid_carry jsonb;archive_paid_carry jsonb:='{}'::jsonb;amend_paid_carry jsonb; amended_proofs jsonb:='{}'::jsonb;
begin
$change$),
       (2,$anchor$ SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}'::jsonb) INTO new_reports FROM jsonb_array_elements(report_list) x;
 -- Published history cannot be removed or edited by changing the browser request.
$anchor$,$change$ SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}'::jsonb) INTO new_reports FROM jsonb_array_elements(report_list) x;
 -- A JSON/CSV import can update unrelated data but cannot replace or remove a proof-bound archive.
 IF current_setting('pn2.importing',true)='yes' AND EXISTS (
  SELECT 1 FROM pn2_paid_carry_private.archive_provenance proof WHERE proof.workspace_id=uid
   AND (delta_ids IS NULL OR delta_ids ? proof.report_id)
   AND ((old_reports->proof.report_id) IS NULL OR old_reports->proof.report_id IS DISTINCT FROM new_reports->proof.report_id)
 ) THEN RAISE EXCEPTION 'รายการเก็บถาวรที่มีประวัติการตรวจสอบต้องใช้การแก้ไขย้อนหลัง'; END IF;
 -- Published history cannot be removed or edited by changing the browser request.
$change$),
       (3,$anchor$  end if;
  for e in select key,value from jsonb_each(r->'entries') loop
$anchor$,$change$  end if;
  verified_paid_carry:='[]'::jsonb;
  if coalesce((r->>'locked')::boolean,false) and coalesce(old_reports->(r->>'id')->>'locked','false')<>'true' then
   verified_paid_carry:=pn2_paid_carry_private.pn2_verified_paid_carry_ids(uid,r->>'id',(r->>'year')::integer,coalesce(r->>'funding','DOH'),(r->>'start')::date,old_rev,r->'entries');
   if jsonb_array_length(verified_paid_carry)>0 then
    archive_paid_carry:=archive_paid_carry||jsonb_build_object(r->>'id',verified_paid_carry);
   end if;
  end if;
  amend_paid_carry:='{}'::jsonb;
  if coalesce((r->>'locked')::boolean,false) and coalesce(old_reports->(r->>'id')->>'locked','false')='true'
     and current_setting('pn2.amending',true)='yes' then
   SELECT coalesce(jsonb_object_agg(proof.contract_id,true),'{}') INTO amend_paid_carry
   FROM pn2_paid_carry_private.archive_provenance proof
   WHERE proof.workspace_id=uid AND proof.report_id=r->>'id'
     AND (old_reports->(r->>'id')->'entries') ? proof.contract_id
     AND (r->'entries') ? proof.contract_id
     AND proof.fingerprint=pn2_paid_carry_private.entry_fingerprint(old_reports->(r->>'id'),proof.contract_id);
   IF amend_paid_carry<>'{}'::jsonb THEN
    amended_proofs:=amended_proofs||jsonb_build_object(r->>'id',amend_paid_carry);
   END IF;
  end if;
  for e in select key,value from jsonb_each(r->'entries') loop
$change$),
       (4,$anchor$    if abs((v->>'actual')::numeric-prior_actual-(v->>'weekly')::numeric)>0.011 then raise exception 'ผลงานสะสมไม่ตรงกับรอบก่อนบวกผลงานรายสัปดาห์';end if;
    if (r->>'locked')::boolean and not (v->>'confirmed')::boolean then raise exception 'ต้องยืนยันทุกโครงการก่อนปิดรายงาน';end if;
    if (r->>'locked')::boolean and (r->'snapshots'->e.key) is null then raise exception 'รายงานที่ปิดแล้วต้องมีข้อมูลสัญญา ณ วันรายงาน';end if;
$anchor$,$change$    if abs((v->>'actual')::numeric-prior_actual-(v->>'weekly')::numeric)>0.011 then raise exception 'ผลงานสะสมไม่ตรงกับรอบก่อนบวกผลงานรายสัปดาห์';end if;
    if amend_paid_carry ? e.key and v->>'payment'='เบิกจ่ายแล้ว'
       and (nullif(v->>'deliveryDate','') is null or nullif(v->>'acceptanceDate','') is null or nullif(v->>'paymentDate','') is null or (v->>'actual')::numeric IS DISTINCT FROM 100::numeric)
    then raise exception 'สัญญา %: กรุณาบันทึกวันที่ส่งมอบ ตรวจรับ และเบิกจ่ายให้ครบ และผลงานสะสม 100%%',e.key;end if;
    if (r->>'locked')::boolean and not (v->>'confirmed')::boolean
       and not (verified_paid_carry ? e.key) and not (amend_paid_carry ? e.key)
    then raise exception 'ต้องยืนยันทุกโครงการก่อนปิดรายงาน';end if;
    if (r->>'locked')::boolean and (r->'snapshots'->e.key) is null then raise exception 'รายงานที่ปิดแล้วต้องมีข้อมูลสัญญา ณ วันรายงาน';end if;
$change$),
       (5,$anchor$  insert into public.pn2_entries(workspace_id,report_id,contract_id,plan_percent,weekly_percent,actual_percent,note,payment_status,confirmed,contract_snapshot,payment_date,delivery_date,acceptance_date) select uid,r->>'id',entry_row.key,(entry_row.value->>'plan')::numeric,(entry_row.value->>'weekly')::numeric,(entry_row.value->>'actual')::numeric,coalesce(entry_row.value->>'note',''),entry_row.value->>'payment',(entry_row.value->>'confirmed')::boolean,NULL,nullif(entry_row.value->>'paymentDate','')::date,nullif(entry_row.value->>'deliveryDate','')::date,nullif(entry_row.value->>'acceptanceDate','')::date from jsonb_each(r->'entries') AS entry_row on conflict(workspace_id,report_id,contract_id) do update set plan_percent=excluded.plan_percent,weekly_percent=excluded.weekly_percent,actual_percent=excluded.actual_percent,note=excluded.note,payment_status=excluded.payment_status,confirmed=excluded.confirmed,contract_snapshot=excluded.contract_snapshot,payment_date=excluded.payment_date,delivery_date=excluded.delivery_date,acceptance_date=excluded.acceptance_date where pn2_entries is distinct from excluded;
 end loop;
$anchor$,$change$  insert into public.pn2_entries(workspace_id,report_id,contract_id,plan_percent,weekly_percent,actual_percent,note,payment_status,confirmed,contract_snapshot,payment_date,delivery_date,acceptance_date) select uid,r->>'id',entry_row.key,(entry_row.value->>'plan')::numeric,(entry_row.value->>'weekly')::numeric,(entry_row.value->>'actual')::numeric,coalesce(entry_row.value->>'note',''),entry_row.value->>'payment',(entry_row.value->>'confirmed')::boolean,NULL,nullif(entry_row.value->>'paymentDate','')::date,nullif(entry_row.value->>'deliveryDate','')::date,nullif(entry_row.value->>'acceptanceDate','')::date from jsonb_each(r->'entries') AS entry_row on conflict(workspace_id,report_id,contract_id) do update set plan_percent=excluded.plan_percent,weekly_percent=excluded.weekly_percent,actual_percent=excluded.actual_percent,note=excluded.note,payment_status=excluded.payment_status,confirmed=excluded.confirmed,contract_snapshot=excluded.contract_snapshot,payment_date=excluded.payment_date,delivery_date=excluded.delivery_date,acceptance_date=excluded.acceptance_date where pn2_entries is distinct from excluded;
  IF archive_paid_carry ? (r->>'id') THEN
   INSERT INTO pn2_paid_carry_private.archive_provenance(workspace_id,report_id,contract_id,verified_against_revision,archive_revision,fingerprint)
   SELECT uid,r->>'id',entry_cid,old_rev,new_rev,pn2_paid_carry_private.entry_fingerprint(r,entry_cid)
   FROM jsonb_array_elements_text(archive_paid_carry->(r->>'id')) x(entry_cid);
  END IF;
  IF amended_proofs ? (r->>'id') THEN
   UPDATE pn2_paid_carry_private.archive_provenance proof SET fingerprint=pn2_paid_carry_private.entry_fingerprint(r,proof.contract_id)
   WHERE proof.workspace_id=uid AND proof.report_id=r->>'id'
     AND (amended_proofs->(r->>'id')) ? proof.contract_id;
  END IF;
 end loop;
$change$)
  ) AS edit(ordinal,old_text,new_text) ORDER BY ordinal LOOP
   oldpart:=pg_catalog.replace(instr.old_text,E'\r\n',E'\n');
   newpart:=pg_catalog.replace(instr.new_text,E'\r\n',E'\n');
   IF pg_catalog.strpos(body,oldpart)=0 THEN
    oldpart:=pg_catalog.replace(oldpart,E'\n',E'\r\n');
    newpart:=pg_catalog.replace(newpart,E'\n',E'\r\n');
   END IF;
   IF pg_catalog.strpos(body,oldpart)=0 OR pg_catalog.strpos(pg_catalog.substr(body,pg_catalog.strpos(body,oldpart)+pg_catalog.length(oldpart)),oldpart)>0 THEN
    RAISE EXCEPTION 'paid-saved migration: missing or duplicate pn2_save_workspace substitution %', instr.ordinal;
   END IF;
   body:=pg_catalog.replace(body,oldpart,newpart);
  END LOOP;
  EXECUTE body;
 END IF;

 SELECT count(*) FILTER (WHERE
      p.oid IS NOT NULL AND pg_catalog.pg_get_userbyid(p.proowner)='postgres'
      AND p.proacl::text = expected.acl AND p.prosecdef=expected.definer AND p.proconfig=expected.settings
      AND pg_catalog.md5(pg_catalog.replace(pg_catalog.pg_get_functiondef(p.oid),E'\r\n',E'\n'))=expected.post_md5)
  FROM pg_catalog.jsonb_to_recordset(profiles)
    expected(profile text,sig text,pre_md5 text,post_md5 text,acl text,definer bool,settings text[])
  LEFT JOIN pg_catalog.pg_proc p ON p.oid=pg_catalog.to_regprocedure(expected.sig)
  WHERE expected.profile=active_profile INTO n_after;
 IF n_after<>9 THEN RAISE EXCEPTION 'paid-saved migration: unexpected output definitions or metadata'; END IF;
 IF (SELECT count(*) FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
     WHERE n.nspname='pn2_paid_carry_private' AND pg_catalog.pg_get_userbyid(n.nspowner)='postgres'
       AND pg_catalog.pg_get_userbyid(p.proowner)='postgres' AND NOT p.prosecdef
       AND p.proconfig=ARRAY['search_path=""'] AND p.proacl::text='{postgres=X/postgres}'
       AND (p.proname,pg_catalog.md5(pg_catalog.replace(pg_catalog.pg_get_functiondef(p.oid),E'\r\n',E'\n'))) IN
          (('entry_fingerprint','7c00e8e38e747764177eebf8dc2640b2'),('pn2_verified_paid_carry_ids','7f7e23df9361cfe3af8a1291cbfa0c35')))<>2
 OR (SELECT count(*) FROM pg_catalog.pg_class t
     WHERE t.oid IN ('pn2_paid_carry_private.control'::regclass,'pn2_paid_carry_private.archive_provenance'::regclass)
       AND pg_catalog.pg_get_userbyid(t.relowner)='postgres' AND NOT t.relrowsecurity)<>2
 OR (SELECT count(*) FROM pn2_paid_carry_private.control WHERE singleton)<>1
 OR (NOT had_install AND ((SELECT enabled FROM pn2_paid_carry_private.control WHERE singleton) IS DISTINCT FROM false
       OR EXISTS(SELECT 1 FROM pn2_paid_carry_private.archive_provenance)))
 OR EXISTS (SELECT 1 FROM unnest(ARRAY['anon','authenticated','service_role']) AS x(role)
    WHERE has_schema_privilege(x.role,'pn2_paid_carry_private','USAGE')
       OR has_table_privilege(x.role,'pn2_paid_carry_private.control','SELECT,INSERT,UPDATE,DELETE')
       OR has_table_privilege(x.role,'pn2_paid_carry_private.archive_provenance','SELECT,INSERT,UPDATE,DELETE')
       OR has_function_privilege(x.role,'pn2_paid_carry_private.pn2_verified_paid_carry_ids(uuid,text,integer,text,date,bigint,jsonb)','EXECUTE')
       OR has_function_privilege(x.role,'pn2_paid_carry_private.entry_fingerprint(jsonb,text)','EXECUTE'))
 THEN RAISE EXCEPTION 'paid-saved migration: invalid private sidecar state'; END IF;
END $paid_install$;
notify pgrst, 'reload schema';
COMMIT;
