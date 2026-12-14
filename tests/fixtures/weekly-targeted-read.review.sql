-- Disposable benchmark candidate. No production RPC or deployment.
CREATE FUNCTION public.pn2_weekly_targeted_read_review(requested_funding text, requested_year integer, requested_report text, requested_intent text)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path TO '' SET statement_timeout TO '15s'
AS $function$
DECLARE
 d jsonb; screen_report jsonb; projected jsonb;
 uid constant uuid:='00000000-0000-0000-0000-000000000001';
 normalized public.pn2_reports%rowtype; rev bigint;
BEGIN
 IF requested_intent IS DISTINCT FROM 'ordinary_online' OR requested_funding IS NULL OR requested_year IS NULL OR requested_report IS NULL THEN RETURN NULL; END IF;
 SELECT * INTO normalized FROM public.pn2_reports r
 WHERE r.workspace_id=uid AND r.id=requested_report AND r.fiscal_year=requested_year
   AND r.funding_source=requested_funding AND NOT r.locked AND NOT r.imported;
 IF NOT FOUND OR normalized.start_date IS NULL OR normalized.end_date IS NULL OR EXISTS(
   SELECT FROM public.pn2_report_snapshots s WHERE s.workspace_id=uid AND s.report_id=requested_report
 ) THEN RETURN NULL; END IF;
 -- STABLE gives all statements in this read the caller's MVCC snapshot.
 SELECT document,revision INTO d,rev FROM public.pn2_workspaces WHERE workspace_id=uid;
 IF d IS NULL OR rev IS NULL OR rev<0 OR jsonb_typeof(d->'reports') IS DISTINCT FROM 'array'
   OR NOT coalesce(d->'years' @> to_jsonb(ARRAY[requested_year]),false)
   OR NOT EXISTS(SELECT FROM jsonb_array_elements(d->'fundingSources') v WHERE v->>'id'=requested_funding)
 THEN RETURN NULL; END IF;
 SELECT v INTO screen_report FROM jsonb_array_elements(d->'reports') v
 WHERE v->>'id'=requested_report AND v->'year'=to_jsonb(requested_year) AND coalesce(v->>'funding','DOH')=requested_funding
   AND v->>'start'=normalized.start_date::text AND v->>'end'=normalized.end_date::text;
 IF NOT FOUND OR (SELECT count(*) FROM jsonb_array_elements(d->'reports') v WHERE v->>'id'=requested_report)<>1 THEN RETURN NULL; END IF;
 -- Match all fields from normalized entries that participate in eligibility or whole counts.
 -- Other displayed value fields are read from the exact raw report.
 IF jsonb_typeof(screen_report->'entries') IS DISTINCT FROM 'object' OR EXISTS(
   WITH raw_rows AS (SELECT * FROM jsonb_each(screen_report->'entries')),
        sql_rows AS (SELECT * FROM public.pn2_entries e WHERE e.workspace_id=uid AND e.report_id=requested_report)
   SELECT FROM raw_rows e FULL JOIN sql_rows n ON n.contract_id=e.key
   WHERE e.key IS NULL OR n.contract_id IS NULL
    OR e.value->'actual' IS DISTINCT FROM to_jsonb(n.actual_percent)
    OR e.value->>'payment' IS DISTINCT FROM n.payment_status
    OR e.value->'confirmed' IS DISTINCT FROM to_jsonb(n.confirmed)
    OR nullif(e.value->>'paymentDate','') IS DISTINCT FROM n.payment_date::text
    OR nullif(e.value->>'acceptanceDate','') IS DISTINCT FROM n.acceptance_date::text
 ) THEN RETURN NULL; END IF;
  IF screen_report->'locked'='false'::jsonb AND coalesce(screen_report->'imported','false')='false'::jsonb AND coalesce(screen_report->'_unloaded','false')='false'::jsonb AND coalesce(screen_report->'snapshots','{}')='{}'::jsonb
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
 false locked,rev revision,d document,screen_report report
), entries AS MATERIALIZED (
 SELECT e.key contract_id,e.value entry,p.item project,
 (e.value->>'plan')::numeric plan_percent,(e.value->>'weekly')::numeric weekly_percent,
 (e.value->>'actual')::numeric actual_percent,(e.value->>'confirmed')::boolean confirmed,
 nullif(e.value->>'paymentDate','') payment_date,
 CASE WHEN (e.value->>'actual')::numeric<>100 THEN 'ongoing'
      WHEN e.value->>'payment'='เบิกจ่ายแล้ว' THEN 'paid'
      WHEN e.value->>'payment'='รอเบิกจ่าย' THEN 'pay' ELSE 'deliver' END AS status
 FROM target t CROSS JOIN LATERAL jsonb_each(t.report->'entries') e
 CROSS JOIN LATERAL (SELECT c.payload item FROM public.pn2_contracts c WHERE c.workspace_id=uid AND c.id=e.key AND c.fiscal_year=requested_year AND c.funding_source=requested_funding) p
 WHERE p.item->'year'=to_jsonb(requested_year) AND coalesce(nullif(p.item->>'funding',''),'DOH')=requested_funding
), date_quality AS MATERIALIZED (
 SELECT entries.*,CASE
  WHEN payment_date ~ '^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'
    AND substring(payment_date,1,4)<>'0000'
   THEN substring(payment_date,9,2)::integer <= extract(day FROM
    make_date(substring(payment_date,1,4)::integer,substring(payment_date,6,2)::integer,1)+interval '1 month - 1 day')
   ELSE false END AS payment_date_valid
 FROM entries
), total AS (
 SELECT jsonb_build_object('all',count(*),'confirmed',count(*) FILTER(WHERE confirmed),
 'ongoing',count(*) FILTER(WHERE status='ongoing'),'deliver',count(*) FILTER(WHERE status='deliver'),
 'pay',count(*) FILTER(WHERE status='pay'),'paid',count(*) FILTER(WHERE entry->>'payment'='เบิกจ่ายแล้ว'),
 'avgPlan',coalesce(avg(plan_percent),0),'avgWeekly',coalesce(avg(weekly_percent),0),
 'avgActual',coalesce(avg(actual_percent),0),
 'missingPaymentDate',count(*) FILTER(WHERE entry->>'payment'='เบิกจ่ายแล้ว' AND payment_date IS NULL)) AS value FROM date_quality
), shown AS MATERIALIZED (
 SELECT * FROM date_quality WHERE status<>'paid' OR NOT payment_date_valid
 OR (entry->>'acceptanceDate' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' AND payment_date<entry->>'acceptanceDate')
), projected AS (
 SELECT e.contract_id,jsonb_build_object('id',e.contract_id,'project',e.project,
 'entry',e.entry,
 'previous',coalesce(earlier.entry,t.document#>ARRAY['settings','reportBaselines',t.id,e.contract_id]),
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
 FROM (SELECT c.payload AS value FROM public.pn2_contract_registry c WHERE c.workspace_id=uid
  AND c.fiscal_year=requested_year AND c.funding_source=requested_funding AND c.payload->>'projectId'=e.contract_id) r
 LIMIT 1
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

    IF (projected#>>'{totals,all}')::integer <> (SELECT count(*) FROM jsonb_object_keys(screen_report->'entries')) THEN RETURN NULL; END IF;
    RETURN projected;
  END IF;
 RETURN NULL;
END $function$;
