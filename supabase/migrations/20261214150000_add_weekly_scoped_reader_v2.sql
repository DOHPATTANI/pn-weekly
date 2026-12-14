begin;
-- Additive, display-only weekly projection; never replaces the established readers or writers.
CREATE OR REPLACE FUNCTION public.pn2_load_weekly_scope_v2(requested_funding text, requested_year integer, requested_report text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY INVOKER
 SET search_path TO ''
 SET statement_timeout TO '15s'
AS $function$
DECLARE d jsonb;screen_report jsonb;projected jsonb; BEGIN
 IF nullif(btrim(requested_funding),'') IS NULL OR requested_year IS NULL OR nullif(btrim(requested_report),'') IS NULL THEN RETURN jsonb_build_object('version','weekly-scope-v2','status','use-existing-loader'); END IF;
 d:=public.pn2_load_scope(requested_funding,requested_year,requested_report);
 IF d IS NULL THEN RETURN jsonb_build_object('version','weekly-scope-v2','status','use-existing-loader');END IF;

 -- The canonical loader remains responsible for its usual access and normalization.
 IF d#>>'{loadedScope,funding}'=requested_funding
 AND d#>>'{loadedScope,year}'=requested_year::text
 AND d#>>'{loadedScope,reportId}'=requested_report
 AND jsonb_typeof(d->'revision')='number' THEN
  SELECT x INTO screen_report FROM jsonb_array_elements(d->'reports') WITH ORDINALITY a(x,ord) WHERE x->>'id'=requested_report
  ORDER BY nullif(x->>'end','') DESC,ord LIMIT 1;
  -- Avoid approximating legacy types, snapshot precedence or closed history.
  IF screen_report->'locked'='false'::jsonb AND coalesce(screen_report->'snapshots','{}')='{}'::jsonb
   AND NOT EXISTS(SELECT FROM jsonb_array_elements(d->'reports') x WHERE x->>'id'<>requested_report
    AND coalesce(x->>'funding','DOH')=requested_funding AND x->>'year'=requested_year::text
    AND x->>'end'>=screen_report->>'end')
   AND screen_report->>'start' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' AND screen_report->>'end' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
   AND jsonb_typeof(screen_report->'entries')='object'
   AND NOT EXISTS(SELECT FROM jsonb_each(screen_report->'entries') e WHERE
    jsonb_typeof(e.value->'actual') IS DISTINCT FROM 'number' OR jsonb_typeof(e.value->'plan') IS DISTINCT FROM 'number'
    OR jsonb_typeof(e.value->'weekly') IS DISTINCT FROM 'number' OR jsonb_typeof(e.value->'confirmed') IS DISTINCT FROM 'boolean'
    OR (e.value ? 'paymentDate' AND jsonb_typeof(e.value->'paymentDate') NOT IN ('string','null'))) THEN
WITH target AS (
 SELECT screen_report->>'id' id,requested_year fiscal_year,requested_funding funding_source,
 screen_report->>'start' start_date,screen_report->>'end' end_date,screen_report->>'reference' reference_date,screen_report->>'title' title,
 false locked,(d->>'revision')::bigint revision,d document,screen_report report
), entries AS MATERIALIZED (
 SELECT e.key contract_id,e.value entry,p.item project,
 (e.value->>'plan')::numeric plan_percent,(e.value->>'weekly')::numeric weekly_percent,
 (e.value->>'actual')::numeric actual_percent,(e.value->>'confirmed')::boolean confirmed,
 nullif(e.value->>'paymentDate','') payment_date,t.end_date AS report_end,
 CASE WHEN (e.value->>'actual')::numeric<>100 THEN 'ongoing'
      WHEN e.value->>'payment'='เบิกจ่ายแล้ว' THEN 'paid'
      WHEN e.value->>'payment'='รอเบิกจ่าย' THEN 'pay' ELSE 'deliver' END AS status
 FROM target t CROSS JOIN LATERAL jsonb_each(t.report->'entries') e
 CROSS JOIN LATERAL (SELECT v item FROM jsonb_array_elements(t.document->'projects') v WHERE v->>'id'=e.key LIMIT 1) p
 WHERE p.item->'year'=to_jsonb(requested_year) AND coalesce(nullif(p.item->>'funding',''),'DOH')=requested_funding
), date_quality AS MATERIALIZED (
 -- Mirror the canonical paid-carry date requirements before hiding a row.
 SELECT entries.*, weekly_percent BETWEEN 0 AND 100
  AND entry->>'deliveryDate' <= entry->>'acceptanceDate'
  AND entry->>'acceptanceDate' <= payment_date
  AND payment_date <= report_end
  AND NOT EXISTS (
   SELECT 1 FROM unnest(ARRAY[entry->>'deliveryDate',entry->>'acceptanceDate',payment_date,report_end]) AS d(value)
   WHERE CASE
    WHEN value ~ '^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$' AND left(value,4)<>'0000'
    THEN substring(value,9,2)::integer > extract(day FROM
     make_date(left(value,4)::integer,substring(value,6,2)::integer,1)+interval '1 month - 1 day')
    ELSE true END
  ) AS paid_carry_dates_valid
 FROM entries
), total AS (
 SELECT jsonb_build_object('all',count(*),'confirmed',count(*) FILTER(WHERE confirmed),
 'reviewRequired',count(*) FILTER(WHERE entry->>'payment' IS DISTINCT FROM 'เบิกจ่ายแล้ว'),
 'reviewConfirmed',count(*) FILTER(WHERE confirmed AND entry->>'payment' IS DISTINCT FROM 'เบิกจ่ายแล้ว'),
 'ongoing',count(*) FILTER(WHERE status='ongoing'),'deliver',count(*) FILTER(WHERE status='deliver'),
 'pay',count(*) FILTER(WHERE status='pay'),'paid',count(*) FILTER(WHERE entry->>'payment'='เบิกจ่ายแล้ว'),
 'avgPlan',coalesce(avg(plan_percent),0),'avgWeekly',coalesce(avg(weekly_percent),0),
 'avgActual',coalesce(avg(actual_percent),0),
 'missingPaymentDate',count(*) FILTER(WHERE entry->>'payment'='เบิกจ่ายแล้ว' AND payment_date IS NULL)) AS value FROM date_quality
), shown AS MATERIALIZED (
 SELECT * FROM date_quality WHERE status<>'paid' OR paid_carry_dates_valid IS NOT TRUE
), projected AS (
 SELECT e.contract_id,jsonb_build_object('id',e.contract_id,'project',e.project,
 'entry',e.entry,
 'previous',coalesce(earlier.entry,t.document#>ARRAY['loadedScope','previousEntries',e.contract_id],t.document#>ARRAY['settings','reportBaselines',t.id,e.contract_id]),
 'nameContext',jsonb_build_object('reports',names.reports,'settings',names.settings||
  jsonb_build_object('reportNameHistory',jsonb_build_object(e.contract_id,t.document#>ARRAY['settings','reportNameHistory',e.contract_id])),
 'contractRegistry',case when registry.value is null then '[]'::jsonb else jsonb_build_array(registry.value) end,'supervisors',staff.value)) AS value
 FROM shown e CROSS JOIN target t
 LEFT JOIN LATERAL(
 SELECT j.value->'entries'->e.contract_id AS entry
 FROM jsonb_array_elements(coalesce(t.document->'reports','[]')) WITH ORDINALITY j(value,ord)
 WHERE j.value->>'id'<>t.id AND j.value->>'end'<t.start_date::text
 AND coalesce(j.value->>'funding','DOH')=t.funding_source
 AND (j.value->>'year' IS NULL OR j.value->>'year'=t.fiscal_year::text)
 AND jsonb_typeof(j.value->'entries'->e.contract_id)='object'
 ORDER BY j.value->>'end' DESC,j.ord LIMIT 1
 ) earlier ON true
 LEFT JOIN LATERAL(
 SELECT jsonb_build_object('projectId',e.contract_id,'personnelAssignments',r.value->'personnelAssignments',
  'supervisorIds',r.value->'supervisorIds','supervisorId',r.value->'supervisorId') value
 FROM jsonb_array_elements(coalesce(t.document->'contractRegistry','[]')) WITH ORDINALITY r(value,ord)
 WHERE r.value->>'projectId'=e.contract_id ORDER BY r.ord LIMIT 1
 ) registry ON true
 CROSS JOIN LATERAL (
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',s.value->>'id','name',s.value->>'name') ORDER BY s.ord),'[]') AS value
 FROM jsonb_array_elements(coalesce(t.document->'supervisors','[]')) WITH ORDINALITY s(value,ord)
 WHERE s.value->>'id'=registry.value->>'supervisorId'
 OR coalesce(registry.value->'supervisorIds','[]') ? (s.value->>'id')
 OR EXISTS(SELECT 1 FROM jsonb_array_elements(case when jsonb_typeof(registry.value->'personnelAssignments')='array' then registry.value->'personnelAssignments' else '[]' end) a(value) WHERE a.value->>'personId'=s.value->>'id')
 ) staff
 CROSS JOIN LATERAL (
 WITH relevant AS (
 SELECT j.value->>'id' id,j.value->>'end' end_on,j.ord,
 t.document#>ARRAY['settings','reportDisplayNames',j.value->>'id',e.contract_id] title,
 t.document#>ARRAY['settings','reportSupervisorNames',j.value->>'id',e.contract_id] supervisor,
 t.document#>ARRAY['settings','reportContractorNames',j.value->>'id',e.contract_id] contractor
 FROM jsonb_array_elements(coalesce(t.document->'reports','[]')) WITH ORDINALITY j(value,ord)
 WHERE j.value->>'id'=t.id OR (nullif(j.value->>'end','') IS NOT NULL AND j.value->>'end'<=t.end_date::text)
 )
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'end',end_on) ORDER BY ord)
 FILTER (WHERE title IS NOT NULL OR supervisor IS NOT NULL OR contractor IS NOT NULL),'[]') reports,
 jsonb_build_object(
 'reportDisplayNames',coalesce(jsonb_object_agg(id,jsonb_build_object(e.contract_id,title)) FILTER(WHERE title IS NOT NULL),'{}'),
 'reportSupervisorNames',coalesce(jsonb_object_agg(id,jsonb_build_object(e.contract_id,supervisor)) FILTER(WHERE supervisor IS NOT NULL),'{}'),
 'reportContractorNames',coalesce(jsonb_object_agg(id,jsonb_build_object(e.contract_id,contractor)) FILTER(WHERE contractor IS NOT NULL),'{}')) settings FROM relevant
 ) names
)
SELECT (SELECT CASE WHEN target.locked THEN jsonb_build_object('version','weekly-scope-v2','status','use-existing-locked-report','revision',target.revision)
 ELSE jsonb_build_object('version','weekly-scope-v2','status','ready','revision',target.revision,
 'report',to_jsonb(target)-'revision'-'document'-'report','totals',total.value,
 'rows',(SELECT coalesce(jsonb_agg(value ORDER BY contract_id),'[]') FROM projected)) END
 FROM target CROSS JOIN total) INTO projected;

    IF projected#>>'{totals,all}' IS DISTINCT FROM (SELECT count(*)::text FROM jsonb_object_keys(screen_report->'entries')) THEN RETURN jsonb_build_object('version','weekly-scope-v2','status','use-existing-loader'); END IF;
    RETURN projected;
  END IF;
 END IF;
 RETURN jsonb_build_object('version','weekly-scope-v2','status','use-existing-loader');
END $function$;
REVOKE ALL ON FUNCTION public.pn2_load_weekly_scope_v2(text,integer,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn2_load_weekly_scope_v2(text,integer,text) TO anon, authenticated, service_role;
NOTIFY pgrst,'reload schema';
commit;
