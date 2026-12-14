-- Disposable normalized inner query; not a DTO, RPC or migration.
-- $1 workspace UUID, $2 funding, $3 fiscal year, $4 exact report, $5 caller intent.
WITH target AS (
 SELECT r.id,r.workspace_id,r.start_date
 FROM public.pn2_reports r
 WHERE r.workspace_id=$1::uuid AND r.funding_source=$2 AND r.fiscal_year=$3
   AND r.id=$4 AND $5='ordinary_online' AND NOT r.locked AND NOT r.imported
   AND r.start_date IS NOT NULL AND r.end_date IS NOT NULL
   AND NOT EXISTS(SELECT FROM public.pn2_reports later
     WHERE later.workspace_id=r.workspace_id AND later.funding_source=r.funding_source
       AND later.fiscal_year=r.fiscal_year AND later.id<>r.id AND later.end_date>=r.end_date)
   AND NOT EXISTS(SELECT FROM public.pn2_report_snapshots s
     WHERE s.workspace_id=r.workspace_id AND s.report_id=r.id)
), records AS MATERIALIZED (
 SELECT e.*, c.id AS matched, CASE
   WHEN e.actual_percent<>100 THEN 'ongoing'
   WHEN e.payment_status='เบิกจ่ายแล้ว' THEN 'paid'
   WHEN e.payment_status='รอเบิกจ่าย' THEN 'pay' ELSE 'deliver' END stage
 FROM target t JOIN public.pn2_entries e ON (e.workspace_id,e.report_id)=(t.workspace_id,t.id)
 LEFT JOIN public.pn2_contracts c ON
  (c.workspace_id,c.id,c.fiscal_year,c.funding_source)=(e.workspace_id,e.contract_id,$3,$2)
), reduced AS (
 SELECT count(*) total_count, count(*) FILTER(WHERE confirmed) confirmed_count,
 count(*) FILTER(WHERE payment_status='เบิกจ่ายแล้ว') paid_count,
 count(*) FILTER(WHERE matched IS NULL) unmatched_count,
 coalesce(jsonb_agg(contract_id ORDER BY contract_id) FILTER(
 WHERE stage<>'paid' OR payment_date IS NULL OR payment_date<acceptance_date),'[]') shown
 FROM records
)
SELECT jsonb_build_object('all',total_count,'confirmed',confirmed_count,'paid',paid_count,'ids',shown) body
FROM target CROSS JOIN reduced WHERE unmatched_count=0;
