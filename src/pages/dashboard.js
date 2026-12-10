// Page module: /dashboard (/pn-weekly/dashboard)
PN_PAGES.dashboard = ctx => {
 const {
  state, year, funding, query, category,
  dashboardStage, dashboardPendingQuery, dashboardPendingMode, sharedContractFilters,
  activeRows, latestScopeReport, renderReferenceDashboardTools,
  renderDashboardVisualPanels, renderReferenceDashboardTable, weekLabel, archiveDateRange
 } = ctx;
 const m = selectDashboardViewModel({
  state,
  rows: activeRows(),
  filters: sharedContractFilters(),
  pendingQuery: dashboardPendingQuery,
  pendingMode: dashboardPendingMode,
  year,
  funding,
  asOfDate: today()
 });
 const stages = m.statusDistribution;
 const byStage = new Map(stages.map(item => [item.key, item]));
 const types = state.workTypes.filter(item => !item.deletedAt);
 const r = latestScopeReport();
 const layout = dashboardLayoutPreset();
 const totalCount = m.metrics.total || 0;
 const spark = values => values.length > 1
  ? `<span class="spark" aria-hidden="true">${miniSparklineSVG(values, 'currentColor')}</span><span class="trend-caption">แนวโน้ม ${values.length} รอบรายงานล่าสุด</span>`
  : '<span class="trend-caption">ยังไม่มีแนวโน้มรายสัปดาห์</span>';
 const metric = ({tone, action, icon, label, value, unit='', detail, visual='', link}) =>
  `<button type="button" class="dash-v25-kpi-card v282-kpi dash-exec-kpi ${tone}" ${action}><div class="v282-kpi-copy kpi-copy">
   <h3>${label}</h3><div class="v"><b>${value}</b>${unit ? ` <small>${unit}</small>` : ''}</div>
   <div class="s">${detail}</div>${visual}<span class="kpi-link premium-link">${link} <span aria-hidden="true">→</span></span>
  </div><span class="dash-exec-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${icon}</svg></span></button>`;
 const percentBar = p => Number.isFinite(p)
  ? `<span class="dash-exec-track" aria-hidden="true"><i style="inline-size:${Math.max(0,Math.min(100,p))}%"></i></span>` : '';
 const disbursedTxt = m.finance.known ? m.disbursedMB.toLocaleString('th-TH', {minimumFractionDigits:2,maximumFractionDigits:2}) : 'ยังไม่ระบุ';
 const contractTxt = (m.finance.contractValue/1000000).toLocaleString('th-TH', {minimumFractionDigits:2,maximumFractionDigits:2});
 const attention = m.attention.length;
 const dashboardCards = [
  {tone:'k1',action:'data-dashboard-status="all"',icon:'<path d="M6 20 9 4m9 16L15 4m-3 2v3m0 3v3m0 3v2"/>',label:'โครงการทั้งหมด',
   value:totalCount.toLocaleString('th-TH'),unit:'สัญญา',detail:`แล้วเสร็จ ${m.done} · คงเหลือ ${totalCount-m.done}`,link:'ดูโครงการทั้งหมด'},
  {tone:'k3',action:'data-dashboard-status="paid"',icon:'<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01m12 0h.01"/>',label:'เบิกจ่ายงบประมาณ',
   value:disbursedTxt,unit:m.finance.known?'ลบ.':'',detail:`จากวงเงิน ${contractTxt} ลบ.${m.disbursedPct===null?'':` · ${m.disbursedPct}%`}`,
   visual:percentBar(m.disbursedPct),link:'ดูสัญญา'},
  {tone:'k2',action:'data-view="weekly"',icon:'<path d="M3 4v16h18M6 15l5-5 4 3 5-7"/>',label:'ความคืบหน้าสะสม',
   value:m.rows.length?m.actual.toFixed(2)+'%':'—',detail:`<span class="dash-kpi-spark">${spark(m.history.map(item=>item.actual))}</span>`,link:'ดูผลงานรายสัปดาห์'},
  {tone:attention?'k4 has-attention':'k4',action:'data-go-pending',icon:'<path d="M10.3 4.8 3.2 18a1.6 1.6 0 0 0 1.4 2.3h14.8a1.6 1.6 0 0 0 1.4-2.3L13.7 4.8a2 2 0 0 0-3.4 0ZM12 9v4m0 3h.01"/>',label:'โครงการที่ต้องติดตาม',
   value:attention.toLocaleString('th-TH'),unit:'สัญญา',detail:attention?`หมดอายุ ${byStage.get('expired')?.count||0} สัญญา`:'ไม่มีรายการที่ต้องติดตาม',link:'เปิดรายการที่ต้องติดตาม'}
 ];
 const chip = (key, label, count) => `<button type="button" class="chip ${dashboardStage === key ? 'on' : ''}" data-dashboard-status="${key}">${esc(label)}<b>${count}</b></button>`;
 const stagePill = (item, index) => `<button type="button" class="pill-box p${[2, 1, 3, 4, 5][index]}" data-dashboard-status="${item.key}" title="${esc(item.label)}"><span>${esc(item.label)}</span><b>${item.count} สัญญา</b><div class="pill-foot"><span class="pill-bar"><i style="width:${item.percent}%;background:${item.color}"></i></span><em class="pill-tag">${item.percent.toFixed(2)}%</em></div></button>`;

 return `<div class="dashboard-shell dash-reference-dashboard">
  <div class="dash-v25-filter pn-contract-controls card">
   <select class="sel input-ctrl" id="category-filter" aria-label="ประเภทงาน"><option value="">ทุกประเภทงาน</option><option value="__none__" ${category === '__none__' ? 'selected' : ''}>ยังไม่ระบุประเภทงาน</option>${types.map(item => `<option value="${esc(item.id)}" ${category === item.id ? 'selected' : ''}>${esc(item.name)}</option>`).join('')}</select>
   <label class="dash-v25-search search-field"><svg class="search-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg><input id="search" class="search" aria-label="ค้นหาโครงการ" type="search" placeholder="เลขสัญญา ชื่องาน หรือผู้รับจ้าง" value="${esc(query)}"></label>
   <button type="button" class="btn-primary dash-create-btn" data-action="new-report" aria-label="สร้างสัปดาห์รายงาน"><span aria-hidden="true">＋</span><span class="pn-label-wide">สร้างสัปดาห์รายงาน</span><span class="pn-label-narrow">สร้างรอบรายงาน</span></button>
   ${renderReferenceDashboardTools()}
  </div>
  <div class="dash-kpis v282-kpi-grid dash-executive-metrics">${dashboardCards.map(metric).join('')}</div>
  ${renderDashboardVisualPanels(layout, { stages, m, stagePill, weekLabel })}
  <div class="dash-table-grid">${renderReferenceDashboardTable(m.projectRows, m, false, chip)}${layout.showPendingBreakdown ? renderReferenceDashboardTable(m.pendingProjectRows, m, true, chip) : ''}</div>
 </div>`;
};
