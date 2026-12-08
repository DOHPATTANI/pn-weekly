// Page module: /dashboard (/pn-weekly/dashboard)
PN_PAGES.dashboard = ctx => {
 const {
  state, year, funding, query, category, budgetFilter, dashboardRoute,
  dashboardSupervisor, dashboardStage, dashboardPendingQuery, dashboardPendingMode,
  activeRows, latestScopeReport, renderReferenceDashboardTools,
  renderDashboardVisualPanels, renderReferenceDashboardTable, weekLabel, archiveDateRange
 } = ctx;
 const m = selectDashboardViewModel({
  state,
  rows: activeRows(),
  filters: {
   query,
   category,
   budget: budgetFilter,
   route: dashboardRoute,
   supervisor: dashboardSupervisor,
   status: dashboardStage
  },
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
 const doneRatio = totalCount ? (m.done / totalCount) * 100 : 0;
 const delayedRatio = totalCount ? (m.metrics.behind / totalCount) * 100 : 0;
 const spark = (values, color) => values.length > 1
  ? `<span class="spark" aria-hidden="true">${miniSparklineSVG(values, color)}</span><span class="trend-caption">แนวโน้ม ${values.length} รอบรายงานล่าสุด · ตัวกรองเดียวกัน</span>`
  : '<span class="trend-caption">ยังไม่มีประวัติเพียงพอสำหรับกราฟแนวโน้ม</span>';
 const chip = (key, label, count) => `<button type="button" class="chip ${dashboardStage === key ? 'on' : ''}" data-dashboard-status="${key}">${esc(label)}<b>${count}</b></button>`;
 const stagePill = (item, index) => `<button type="button" class="pill-box p${[2, 1, 3, 4, 5][index]}" data-dashboard-status="${item.key}" title="${esc(item.label)}"><span>${esc(item.label)}</span><b>${item.count} สัญญา</b><div class="pill-foot"><span class="pill-bar"><i style="width:${item.percent}%;background:${item.color}"></i></span><em class="pill-tag">${item.percent.toFixed(2)}%</em></div></button>`;

 return `<div class="dashboard-shell dash-reference-dashboard">
  <div class="dash-v25-filter card">
   <select class="sel input-ctrl" id="category-filter" aria-label="ประเภทงาน"><option value="">ทุกประเภทงาน</option><option value="__none__" ${category === '__none__' ? 'selected' : ''}>ยังไม่ระบุประเภทงาน</option>${types.map(item => `<option value="${esc(item.id)}" ${category === item.id ? 'selected' : ''}>${esc(item.name)}</option>`).join('')}</select>
   <label class="dash-v25-search search-field"><svg class="search-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg><input id="search" class="search" aria-label="ค้นหาโครงการ" type="search" placeholder="ค้นหาเลขสัญญา ชื่องาน หรือผู้รับจ้าง... (กด /)" value="${esc(query)}"></label>
   <button type="button" class="btn-primary dash-create-btn" data-action="new-report">＋ สร้างสัปดาห์รายงาน</button>
   ${renderReferenceDashboardTools(m)}
  </div>
  <div class="dash-kpis v282-kpi-grid">
   ${(() => {
    const v282Ring = (pct, color) => {
     const radius = 25, circ = +(2 * Math.PI * radius).toFixed(2), val = Math.max(0, Math.min(100, Number(pct) || 0)), off = +(circ * (1 - val / 100)).toFixed(2);
     return `<svg class="v282-ring" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="${radius}" fill="none" stroke="currentColor" stroke-opacity="0.14" stroke-width="5.5"/><circle cx="32" cy="32" r="${radius}" fill="none" stroke="${color}" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${off}" transform="rotate(-90 32 32)"/><text x="32" y="36" text-anchor="middle" fill="${color}" font-size="13" font-weight="700">${Math.round(val)}%</text></svg>`;
    };
    const disbursedTxt = m.finance.known ? m.disbursedMB.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ลบ.' : 'ยังไม่ระบุ';
    const contractTxt = (m.finance.contractValue / 1000000).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ลบ.';
    const attPct = totalCount ? (m.attention.length / totalCount) * 100 : 0;
    return `<button type="button" class="dash-v25-kpi-card k1 v282-kpi v283-enter has-ring" data-dashboard-status="all"><span class="v282-top-accent" style="--kpi-accent:#56aee0"></span>${v282Ring(doneRatio, '#56aee0')}<div class="v282-kpi-copy kpi-copy"><h3>โครงการทั้งหมด</h3><div class="v"><b>${totalCount.toLocaleString('th-TH')}</b> <small>สัญญา</small></div><div class="s">แล้วเสร็จ ${m.done} · คงเหลือ ${totalCount - m.done}</div><span class="kpi-link premium-link">ดูโครงการทั้งหมด →</span></div></button>`
     + `<button type="button" class="dash-v25-kpi-card k3 v282-kpi v283-enter has-ring" data-dashboard-status="paid"><span class="v282-top-accent" style="--kpi-accent:#42b997"></span>${v282Ring(m.disbursedPct ?? 0, '#42b997')}<div class="v282-kpi-copy kpi-copy"><h3>เบิกจ่ายงบประมาณ</h3><div class="v"><b>${disbursedTxt}</b></div><div class="s">จากวงเงิน ${contractTxt} · ${m.disbursedPct === null ? '—' : m.disbursedPct + '%'}</div><span class="kpi-link premium-link">ดูสัญญา →</span></div></button>`
     + `<button type="button" class="dash-v25-kpi-card k2 v282-kpi v283-enter has-ring" data-view="weekly"><span class="v282-top-accent" style="--kpi-accent:#d6a653"></span>${v282Ring(totalCount ? m.actual : 0, '#d6a653')}<div class="v282-kpi-copy kpi-copy"><h3>ความคืบหน้าสะสม</h3><div class="v"><b>${m.rows.length ? m.actual.toFixed(2) + '%' : '—'}</b></div><div class="s dash-kpi-spark">${spark(m.history.map(item=>item.actual), '#eec15e', 'rgba(238,193,94,0.28)')}</div><span class="kpi-link premium-link">เปิดผลงานรายสัปดาห์ →</span></div></button>`
     + `<button type="button" class="dash-v25-kpi-card k4 v282-kpi premium-warning v283-enter has-ring" data-go-pending><span class="v282-top-accent" style="--kpi-accent:#e47882"></span>${v282Ring(attPct, '#e47882')}<div class="v282-kpi-copy kpi-copy"><h3>โครงการที่ต้องติดตาม</h3><div class="v premium-number"><b>${m.attention.length.toLocaleString('th-TH')}</b> <small>สัญญา</small></div><div class="s">สัดส่วน ${attPct.toFixed(1)}% · ${byStage.get('expired')?.count || 0} หมดอายุ</div><span class="kpi-link premium-link">เปิดรายการที่ต้องติดตาม →</span></div></button>`;
   })()}
  </div>
  ${renderDashboardVisualPanels(layout, { stages, m, stagePill, weekLabel })}
  <div class="dash-table-grid">${renderReferenceDashboardTable(m.projectRows, m, false, chip)}${layout.showPendingBreakdown ? renderReferenceDashboardTable(m.pendingProjectRows, m, true, chip) : ''}</div>
 </div>`;
};
