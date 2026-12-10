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
 const count = n => n.toLocaleString('th-TH');
 const pct = n => n===null?'—':n.toFixed(2)+'%';
 const ratio=n=>totalCount?n/totalCount*100:null;
 const ratioLabel=n=>n===null?'—':n.toLocaleString('th-TH',{maximumFractionDigits:1})+'%';
 const completedPercent = ratio(m.done);
 const expired=byStage.get('expired')?.count||0;
 const {actual,plan,gap}=m.cumulative;
 const delta=gap===null?null:Number(gap.toFixed(2));
 const gapNumber=delta===null?'':(delta>0?'+':delta<0?'−':'')+Math.abs(delta).toFixed(2);
 const gapText=delta===null?(totalCount?'ข้อมูลผลงานจริงหรือแผนสะสมยังไม่ครบ':'ไม่มีข้อมูลในตัวกรองที่เลือก'):delta<0?'ผลงานสะสมต่ำกว่าแผน':delta>0?'ผลงานสะสมสูงกว่าแผน':'ผลงานสะสมเท่ากับแผน';
 const icon=(path)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
 const item=(label,n,tone,path)=>`<span class="dash-portfolio-stat ${tone}">${icon(path)}<span><b>${count(n)}</b> ${label} <small>${ratioLabel(ratio(n))}</small></span></span>`;
 const track=(value,tone) => `<span class="dash-comparison-track ${tone}">${value===null?'':`<i style="--overview-pct:${Math.min(100,Math.max(0,value))}%"></i>`}</span>`;
 const value=(label,n,tone)=>`<div class="dash-comparison-value ${tone}"><span>${label}</span><b>${pct(n)}</b></div>`;
 const executivePanels=`<div class="dash-executive-pair">
  <button type="button" class="dash-executive-panel dash-portfolio" data-go-pending aria-controls="dashboard-pending-table" aria-labelledby="dash-portfolio-title" aria-describedby="dash-portfolio-description dash-portfolio-ratio dash-portfolio-action">
   <span class="dash-executive-eyebrow">PORTFOLIO · ปีงบฯ ${esc(year)}</span>
   <span class="dash-executive-title" id="dash-portfolio-title">ความคืบหน้าโครงการ</span>
   <span class="dash-portfolio-content">
    <span class="dash-portfolio-stats" id="dash-portfolio-description">
     ${item('แล้วเสร็จ',m.done,'is-done','<circle cx="12" cy="12" r="8"/><path d="m8.5 12 2.5 2.5 4.5-5"/>')}
     ${item('คงเหลือ',totalCount-m.done,'is-remaining','<circle cx="12" cy="12" r="8"/><path d="M12 7.8V12l3 1.7"/>')}
     ${item('ต้องติดตาม',attention,'is-attention','<path d="m12 4 9 15H3zM12 9v4m0 3v.1"/>')}
     ${item('หมดอายุสัญญา',expired,'is-expired','<path d="M5 6h14v14H5zM5 10h14M8 4v4m8-4v4m-6 5 4 4m0-4-4 4"/>')}
    </span>
    <span class="dash-portfolio-ring">
     <svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50" fill="none" stroke-width="10"></circle><circle class="dash-portfolio-ring-done" cx="60" cy="60" r="50" pathLength="100" fill="none" stroke-width="10" stroke-dasharray="${completedPercent??0} 100"></circle></svg>
     <span id="dash-portfolio-ratio"><b>${ratioLabel(completedPercent)}</b><small>เสร็จ ${count(m.done)} / ${count(totalCount)} สัญญา</small></span>
    </span>
   </span>
   <span class="sr-only" id="dash-portfolio-action">เปิดตารางโครงการที่ต้องติดตาม</span>
  </button>
  <section class="dash-executive-panel dash-comparison" aria-labelledby="dash-comparison-title">
   <div class="dash-executive-eyebrow">PERFORMANCE · ${r?.title?esc(r.title):'รอบรายงานที่แสดง'}</div>
   <h2 class="dash-executive-title" id="dash-comparison-title">ผลงานจริงเทียบแผนสะสม</h2>
   <div class="dash-comparison-values">${value('ผลงานจริง',actual,'is-actual')}${value('แผนสะสม',plan,'is-plan')}</div>
   <div class="dash-comparison-scale" aria-hidden="true">${track(actual,'is-actual')}${track(plan,'is-plan')}<div class="dash-comparison-ticks"><span>0%</span><span>25%</span><span>50%</span><span>75%</span><span>100%</span></div></div>
   <p class="dash-comparison-gap">${gapNumber?`<b>${gapNumber} จุดเปอร์เซ็นต์</b> · `:''}${gapText}</p>
  </section>
 </div>`;
 const dashboardCards = [
  {tone:'k1',action:'data-dashboard-status="all"',icon:'<path d="M6 20 9 4m9 16L15 4m-3 2v3m0 3v3m0 3v2"/>',label:'โครงการทั้งหมด',
   value:totalCount.toLocaleString('th-TH'),unit:'สัญญา',detail:'รายการตามตัวกรองที่เลือก',link:'ดูโครงการทั้งหมด'},
  {tone:'k3',action:'data-dashboard-status="paid"',icon:'<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01m12 0h.01"/>',label:'เบิกจ่ายงบประมาณ',
   value:disbursedTxt,unit:m.finance.known?'ลบ.':'',detail:`จากวงเงิน ${contractTxt} ลบ.${m.disbursedPct===null?'':` · ${m.disbursedPct}%`}`,
   visual:percentBar(m.disbursedPct),link:'ดูสัญญา'},
  {tone:'k2',action:'data-view="weekly"',icon:'<path d="M3 4v16h18M6 15l5-5 4 3 5-7"/>',label:'รายงานรายสัปดาห์',
   value:m.history.length?count(m.history.length):'—',unit:m.history.length?'รอบล่าสุด':'',detail:`<span class="dash-kpi-spark">${spark(m.history.map(item=>item.actual))}</span>`,link:'ดูผลงานรายสัปดาห์'}
 ];
 const chip = (key, label, count) => `<button type="button" class="chip ${dashboardStage === key ? 'on' : ''}" data-dashboard-status="${key}">${esc(label)}<b>${count}</b></button>`;
 const stagePill = (item, index) => `<button type="button" class="pill-box p${[2, 1, 3, 4, 5][index]}" data-dashboard-status="${item.key}" title="${esc(item.label)}"><span>${esc(item.label)}</span><b>${item.count} สัญญา</b><div class="pill-foot"><span class="pill-bar"><i style="width:${item.percent}%;background:${item.color}"></i></span><em class="pill-tag">${item.percent.toFixed(2)}%</em></div></button>`;

 return `<div class="dashboard-shell dash-reference-dashboard">
  <div class="dash-v25-filter card">
   <select class="sel input-ctrl" id="category-filter" aria-label="ประเภทงาน"><option value="">ทุกประเภทงาน</option><option value="__none__" ${category === '__none__' ? 'selected' : ''}>ยังไม่ระบุประเภทงาน</option>${types.map(item => `<option value="${esc(item.id)}" ${category === item.id ? 'selected' : ''}>${esc(item.name)}</option>`).join('')}</select>
   <label class="dash-v25-search search-field"><svg class="search-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg><input id="search" class="search" aria-label="ค้นหาโครงการ" type="search" placeholder="ค้นหาเลขสัญญา ชื่องาน หรือผู้รับจ้าง... (กด /)" value="${esc(query)}"></label>
   <button type="button" class="btn-primary dash-create-btn" data-action="new-report">＋ สร้างสัปดาห์รายงาน</button>
   ${renderReferenceDashboardTools(m)}
  </div>
  ${executivePanels}
  <div class="dash-kpis v282-kpi-grid dash-executive-metrics dash-executive-secondary">${dashboardCards.map(metric).join('')}</div>
  ${renderDashboardVisualPanels(layout, { stages, m, stagePill, weekLabel })}
  <div class="dash-table-grid">${renderReferenceDashboardTable(m.projectRows, m, false, chip)}${layout.showPendingBreakdown ? renderReferenceDashboardTable(m.pendingProjectRows, m, true, chip) : ''}</div>
 </div>`;
};
