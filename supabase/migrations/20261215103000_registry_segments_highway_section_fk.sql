-- Add an internal section reference to the current contract-segment projection.
-- The contract payload and all historical snapshots remain authoritative and unchanged.
begin;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '30s';
SET LOCAL transaction_timeout = '45s';

alter table public.pn2_registry_segments add column if not exists highway_section_id text;
create unique index if not exists doh_highway_sections_workspace_id_uidx
 on public.doh_highway_control_sections(workspace_id,id);
create index if not exists pn2_registry_segments_highway_section_idx
 on public.pn2_registry_segments(workspace_id,highway_section_id) where highway_section_id is not null;

do $migration$
begin
 if not exists (
  select 1 from pg_constraint
  where conrelid='public.pn2_registry_segments'::regclass and conname='pn2_registry_segments_highway_section_fk'
 ) then
  alter table public.pn2_registry_segments
   add constraint pn2_registry_segments_highway_section_fk foreign key(workspace_id,highway_section_id)
   references public.doh_highway_control_sections(workspace_id,id) on delete no action not valid;
 end if;
end
$migration$;

create or replace function public.pn2_registry_resolve_highway_section(
 scope_id uuid, segment jsonb, road_no text, control_section text, strict_explicit boolean
) returns text language plpgsql stable set search_path='' as $function$
declare
 explicit_id text := nullif(btrim(segment->>'highwaySectionId'),'');
 explicit_route text := nullif(btrim(segment->>'highwayRouteId'),'');
 road_code text := nullif(btrim(road_no),'');
 control_code text := nullif(btrim(control_section),'');
 contract_name text;
 stations numeric[];
 matches integer;
 linked_id text;
begin
 if explicit_id is not null then
  select s.id into linked_id
  from public.doh_highway_control_sections s
  join public.doh_highway_routes r on r.workspace_id=s.workspace_id and r.id=s.route_id
  where s.workspace_id=scope_id and s.id=explicit_id
    and (explicit_route is null or explicit_route=r.id)
    and (road_code is null or road_code=r.route_code
      or (road_code~'^[0-9]+$' and r.route_code~'^[0-9]+$' and ltrim(road_code,'0')=ltrim(r.route_code,'0')))
    and (control_code is null or control_code=s.section_code
      or (control_code~'^[0-9]+$' and s.section_code~'^[0-9]+$' and ltrim(control_code,'0')=ltrim(s.section_code,'0')));
  if linked_id is null and strict_explicit then
   raise exception using errcode='23514',message='ตอนควบคุมที่อ้างอิงไม่ตรงกับทะเบียนทางหลวง กรุณาเลือกใหม่';
  end if;
  return linked_id;
 end if;
 if coalesce(road_code,'')!~'^[0-9]+$' or coalesce(control_code,'')!~'^[0-9]+$' then return null; end if;
 contract_name:=lower(regexp_replace(regexp_replace(btrim(normalize(segment->>'sectionName',NFKC)),
  '[[:space:]]+',' ','g'),'[[:space:]]*[-‐‑–—−][[:space:]]*',' - ','g'));
 if nullif(contract_name,'') is null then return null; end if;
 select array_agg(case jsonb_typeof(raw)
  when 'number' then case when raw::text::numeric between 0 and 9007199254740991
   and trunc(raw::text::numeric)=raw::text::numeric then raw::text::numeric end
  when 'string' then case when v~'^[0-9]{1,13}[+][0-9]{1,3}$'
   then split_part(v,'+',1)::numeric*1000+split_part(v,'+',2)::numeric end
  end order by ord) into stations
 from (values (1,segment->'kmStart'),(2,segment->'kmEnd')) x(ord,raw)
 cross join lateral (values (btrim(normalize(raw#>>'{}',NFKC)))) t(v);
 if stations[1] is null or stations[2] is null or stations[1]>stations[2]
  or stations[2]>9007199254740991 then return null; end if;
 select count(*),min(s.id) into matches,linked_id
 from public.doh_highway_control_sections s
 join public.doh_highway_routes r on r.workspace_id=s.workspace_id and r.id=s.route_id
 cross join lateral (values (lower(regexp_replace(regexp_replace(btrim(normalize(s.section_name,NFKC)),
  '[[:space:]]+',' ','g'),'[[:space:]]*[-‐‑–—−][[:space:]]*',' - ','g')))) n(section_name)
 where s.workspace_id=scope_id and s.is_active and r.is_active
   and (explicit_route is null or explicit_route=r.id)
   and r.route_code~'^[0-9]+$' and ltrim(r.route_code,'0')=ltrim(road_code,'0')
   and s.section_code~'^[0-9]+$' and ltrim(s.section_code,'0')=ltrim(control_code,'0')
   and nullif(n.section_name,'') is not null
   and (contract_name=n.section_name or regexp_replace(contract_name,'[[:space:]]+ตอน[[:space:]]+[0-9]+$','')=n.section_name)
   and stations[1]>=s.km_start_m and stations[1]<s.km_end_m and stations[2]<=s.km_end_m;
 return case when matches=1 then linked_id end;
end
$function$;

-- Keep the current parent projection and resolve only when rebuilding segment rows.
CREATE OR REPLACE FUNCTION public.pn2_sync_registry_relations()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE item jsonb;expected jsonb;group_key text;old_segments jsonb;section_ids text[];ambiguous_previous boolean;BEGIN
 IF TG_OP='UPDATE' THEN old_segments:=OLD.payload->'segments'; END IF;
 IF TG_OP='UPDATE' AND OLD.payload->'segments' IS NOT DISTINCT FROM NEW.payload->'segments' AND OLD.payload->'committeeIds' IS NOT DISTINCT FROM NEW.payload->'committeeIds' AND OLD.payload->'supervisorIds' IS NOT DISTINCT FROM NEW.payload->'supervisorIds' AND OLD.payload->'personnelAssignments' IS NOT DISTINCT FROM NEW.payload->'personnelAssignments' THEN RETURN NEW;END IF;
 IF jsonb_typeof(coalesce(NEW.payload->'segments','[]'))<>'array' OR jsonb_typeof(coalesce(NEW.payload->'committeeIds','[]'))<>'array' OR jsonb_typeof(coalesce(NEW.payload->'supervisorIds','[]'))<>'array' THEN RAISE EXCEPTION 'ช่วงทางและบุคลากรต้องเป็นรายการ';END IF;
 -- Personnel-only saves must not re-resolve unchanged, previously linked highway segments.
 IF TG_OP='INSERT' OR old_segments IS DISTINCT FROM NEW.payload->'segments' THEN
  -- Match exact rows first, then unique remaining identities. Ordinals are not stable across a reorder.
  WITH segment_rows AS (
   SELECT false AS incoming,x,ord,s.highway_section_id
   FROM jsonb_array_elements(CASE WHEN jsonb_typeof(old_segments)='array' THEN old_segments ELSE '[]'::jsonb END)
    WITH ORDINALITY a(x,ord)
   LEFT JOIN public.pn2_registry_segments s ON s.workspace_id=NEW.workspace_id AND s.registry_id=NEW.id AND s.ordinal=ord
   UNION ALL
   SELECT true,x,ord,null::text
   FROM jsonb_array_elements(coalesce(NEW.payload->'segments','[]')) WITH ORDINALITY a(x,ord)
  ), marked AS (
   SELECT *,count(*) over (partition by incoming,x) AS copies,
    jsonb_build_array(nullif(btrim(x->>'highwaySectionId'),''),nullif(btrim(x->>'highwayRouteId'),''),
     CASE WHEN btrim(x->>'routeNumber')~'^[0-9]+$' THEN ltrim(btrim(x->>'routeNumber'),'0') ELSE nullif(btrim(x->>'routeNumber'),'') END,
     CASE WHEN btrim(x->>'controlSection')~'^[0-9]+$' THEN ltrim(btrim(x->>'controlSection'),'0') ELSE nullif(btrim(x->>'controlSection'),'') END) AS identity
   FROM segment_rows
  ), divergent_twins AS (
   SELECT o.x FROM marked o WHERE NOT o.incoming AND o.identity->>0 IS NULL
   GROUP BY o.x
   HAVING (count(DISTINCT o.highway_section_id)>1
     OR (count(o.highway_section_id)>0 AND count(o.highway_section_id)<count(*)))
    AND EXISTS (SELECT 1 FROM marked n WHERE n.incoming AND n.x=o.x)
    AND array_agg(o.ord ORDER BY o.ord) IS DISTINCT FROM
     (SELECT array_agg(n.ord ORDER BY n.ord) FROM marked n WHERE n.incoming AND n.x=o.x)
  ), exact_matches AS (
   SELECT n.ord AS new_ord,o.ord AS old_ord FROM marked n JOIN marked o ON n.incoming AND NOT o.incoming AND n.x=o.x
   WHERE n.ord=o.ord OR (n.copies=1 AND o.copies=1)
  ), remaining AS (
   SELECT a.*,count(*) over (partition by incoming,identity) AS siblings
   FROM marked a WHERE NOT EXISTS (
    SELECT 1 FROM exact_matches m WHERE a.ord=(CASE WHEN a.incoming THEN m.new_ord ELSE m.old_ord END)
   )
  ), matches AS (
   SELECT * FROM exact_matches
   UNION ALL
   SELECT n.ord,o.ord FROM remaining n JOIN remaining o ON n.incoming AND NOT o.incoming AND n.identity=o.identity
   WHERE n.siblings=1 AND o.siblings=1
  ), old_groups AS (
   SELECT identity,count(*) AS slots,count(highway_section_id) AS linked,min(highway_section_id) AS low,max(highway_section_id) AS high
   FROM remaining WHERE NOT incoming GROUP BY identity
  ), choices AS (
   SELECT n.*,m.old_ord,o.highway_section_id AS previous_id,g.low AS common_id,coalesce(g.linked,0) AS prior_links,
    coalesce(g.slots=u.siblings AND (g.linked=0 OR (g.linked=g.slots AND g.low=g.high)),false) AS common_outcome
   FROM marked n
   LEFT JOIN matches m ON m.new_ord=n.ord
   LEFT JOIN marked o ON NOT o.incoming AND o.ord=m.old_ord
   LEFT JOIN remaining u ON u.incoming AND u.ord=n.ord
   LEFT JOIN old_groups g ON g.identity=u.identity AND u.identity->>0 IS NULL
   WHERE n.incoming
  )
  SELECT array_agg(CASE
   WHEN old_ord IS NOT NULL THEN previous_id
   WHEN common_outcome THEN common_id
   WHEN prior_links=0 THEN public.pn2_registry_resolve_highway_section(NEW.workspace_id,x,x->>'routeNumber',x->>'controlSection',true)
   END ORDER BY ord),
   coalesce(bool_or(old_ord IS NULL AND NOT common_outcome AND prior_links>0),false)
    OR EXISTS (SELECT 1 FROM divergent_twins)
  INTO section_ids,ambiguous_previous FROM choices;
  IF ambiguous_previous THEN
   RAISE EXCEPTION USING errcode='23514',message='ไม่สามารถรักษาการจับคู่ช่วงทางเดิมได้ กรุณาระบุตอนควบคุมให้ชัดเจน';
  END IF;
  DELETE FROM public.pn2_registry_segments WHERE workspace_id=NEW.workspace_id AND registry_id=NEW.id;
  INSERT INTO public.pn2_registry_segments (
   workspace_id,registry_id,ordinal,road_no,control_section,section_name,km_start,km_end,direction,note,highway_section_id
  )
  SELECT NEW.workspace_id,NEW.id,ord::integer,x->>'routeNumber',x->>'controlSection',x->>'sectionName',
   x->>'kmStart',x->>'kmEnd',x->>'direction',x->>'routeNote',section_ids[ord::integer]
  FROM jsonb_array_elements(coalesce(NEW.payload->'segments','[]')) WITH ORDINALITY a(x,ord);
 END IF;
 DELETE FROM public.pn2_registry_personnel WHERE workspace_id=NEW.workspace_id AND registry_id=NEW.id;
 IF NEW.payload ? 'personnelAssignments' THEN
  IF jsonb_typeof(NEW.payload->'personnelAssignments')<>'array' THEN RAISE EXCEPTION 'รูปแบบบุคลากรไม่ถูกต้อง';END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(NEW.payload->'personnelAssignments') LOOP
   IF item->>'group' NOT IN('inspection','supervision') OR nullif(item->>'personId','') IS NULL OR coalesce(item->>'ordinal','') !~ '^[1-9][0-9]*$' THEN RAISE EXCEPTION 'ประเภท คีย์ หรือลำดับบุคลากรไม่ถูกต้อง';END IF;
   IF (item->>'group'='inspection' AND item->>'duty' NOT IN('ประธาน','กรรมการ')) OR (item->>'group'='supervision' AND item->>'duty' NOT IN('ผู้ควบคุมงาน','ผู้ช่วยผู้ควบคุมงาน')) OR item->>'duty' IS NULL THEN RAISE EXCEPTION 'บทบาทบุคลากรไม่ถูกต้อง';END IF;
   INSERT INTO public.pn2_registry_personnel(workspace_id,registry_id,person_id,role,ordinal,position_name,duty) VALUES(NEW.workspace_id,NEW.id,item->>'personId',item->>'group',(item->>'ordinal')::integer,coalesce(item->>'position',''),item->>'duty');
  END LOOP;
  FOREACH group_key IN ARRAY ARRAY['inspection','supervision'] LOOP
   SELECT coalesce(jsonb_agg(person_id ORDER BY ordinal),'[]') INTO expected FROM public.pn2_registry_personnel WHERE workspace_id=NEW.workspace_id AND registry_id=NEW.id AND role=group_key;
   IF expected IS DISTINCT FROM coalesce(NEW.payload->(CASE WHEN group_key='inspection' THEN 'committeeIds' ELSE 'supervisorIds' END),'[]') THEN RAISE EXCEPTION 'รายการบุคลากรและคีย์อ้างอิงไม่ตรงกัน';END IF;
   IF jsonb_array_length(expected)>0 AND (SELECT count(*) FROM public.pn2_registry_personnel WHERE workspace_id=NEW.workspace_id AND registry_id=NEW.id AND role=group_key AND duty=CASE WHEN group_key='inspection' THEN 'ประธาน' ELSE 'ผู้ควบคุมงาน' END)<>1 THEN RAISE EXCEPTION 'ต้องมีประธานหรือผู้ควบคุมงานหลักเพียงหนึ่งคนต่อกลุ่ม';END IF;
  END LOOP;
 ELSE
  INSERT INTO public.pn2_registry_personnel(workspace_id,registry_id,person_id,role,ordinal,duty) SELECT NEW.workspace_id,NEW.id,x#>>'{}','inspection',ord::integer,CASE WHEN ord=1 THEN 'ประธาน' ELSE 'กรรมการ' END FROM jsonb_array_elements(coalesce(NEW.payload->'committeeIds','[]')) WITH ORDINALITY a(x,ord);
  INSERT INTO public.pn2_registry_personnel(workspace_id,registry_id,person_id,role,ordinal,duty) SELECT NEW.workspace_id,NEW.id,x#>>'{}','supervision',ord::integer,CASE WHEN ord=1 THEN 'ผู้ควบคุมงาน' ELSE 'ผู้ช่วยผู้ควบคุมงาน' END FROM jsonb_array_elements(coalesce(NEW.payload->'supervisorIds','[]')) WITH ORDINALITY a(x,ord);
 END IF;
 RETURN NEW;
END $$;

revoke all on function public.pn2_registry_resolve_highway_section(uuid,jsonb,text,text,boolean) from public,anon,authenticated;

-- Preexisting ambiguous, malformed or contradictory rows retain no key; never guess their identity.
with candidates as materialized (
 select s.workspace_id,s.registry_id,s.ordinal,
  public.pn2_registry_resolve_highway_section(
   s.workspace_id,(r.payload->'segments')->(s.ordinal-1),s.road_no,s.control_section,false
  ) as section_id
 from public.pn2_registry_segments s
 join public.pn2_contract_registry r on r.workspace_id=s.workspace_id and r.id=s.registry_id
 where s.highway_section_id is null
)
update public.pn2_registry_segments s
set highway_section_id=c.section_id
from candidates c
where (s.workspace_id,s.registry_id,s.ordinal)=(c.workspace_id,c.registry_id,c.ordinal)
 and c.section_id is not null;

alter table public.pn2_registry_segments validate constraint pn2_registry_segments_highway_section_fk;
notify pgrst, 'reload schema';
commit;
