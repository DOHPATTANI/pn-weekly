-- Disposable fixture only. No live SQL, privileges, or RPC.
WITH target AS (
 SELECT r.workspace_id,r.id,r.fiscal_year,r.funding_source,r.start_date,r.end_date,r.reference_date,r.title,r.locked,w.revision,w.document
 FROM pn2_reports r JOIN pn2_workspaces w USING(workspace_id)
 WHERE r.workspace_id='00000000-0000-0000-0000-000000000001'::uuid AND r.funding_source=$1 AND r.fiscal_year=$2::integer AND r.id=$3
), entries AS MATERIALIZED (
 SELECT e.*,c.payload AS project,
 CASE WHEN e.actual_percent<>100 THEN 'ongoing'
      WHEN e.payment_status='เบิกจ่ายแล้ว' THEN 'paid'
      WHEN e.payment_status='รอเบิกจ่าย' THEN 'pay' ELSE 'deliver' END AS status
 FROM target t JOIN pn2_entries e ON (e.workspace_id,e.report_id)=(t.workspace_id,t.id)
 JOIN pn2_contracts c ON (c.workspace_id,c.id,c.fiscal_year,c.funding_source)=(e.workspace_id,e.contract_id,t.fiscal_year,t.funding_source)
 WHERE t.locked=false
), total AS (
 SELECT jsonb_build_object('all',count(*),'confirmed',count(*) FILTER(WHERE confirmed),
 'ongoing',count(*) FILTER(WHERE status='ongoing'),'deliver',count(*) FILTER(WHERE status='deliver'),
 'pay',count(*) FILTER(WHERE status='pay'),'paid',count(*) FILTER(WHERE status='paid'),
 'avgPlan',coalesce(avg(plan_percent),0),'avgWeekly',coalesce(avg(weekly_percent),0),
 'avgActual',coalesce(avg(actual_percent),0),
 'missingPaymentDate',count(*) FILTER(WHERE status='paid' AND payment_date IS NULL)) AS value FROM entries
), shown AS MATERIALIZED (
 SELECT * FROM entries WHERE $4::boolean OR status<>'paid' OR payment_date IS NULL
), projected AS (
 SELECT e.contract_id,jsonb_build_object('id',e.contract_id,'project',e.project,
 'entry',jsonb_build_object('plan',e.plan_percent,'weekly',e.weekly_percent,'actual',e.actual_percent,
 'note',e.note,'payment',e.payment_status,'confirmed',e.confirmed,
 'deliveryDate',coalesce(e.delivery_date::text,''),'acceptanceDate',coalesce(e.acceptance_date::text,''),'paymentDate',coalesce(e.payment_date::text,'')),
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
 'report',to_jsonb(target)-'workspace_id'-'revision'-'document','totals',total.value,
 'rows',(SELECT coalesce(jsonb_agg(value ORDER BY contract_id),'[]') FROM projected)) END
 FROM target CROSS JOIN total) AS result;
