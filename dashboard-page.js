// Page module: /dashboard (/pn-weekly/dashboard)
export const createDashboardPage = getBindings => ctx => {
 const { dashboardLayoutPreset, esc, miniSparklineSVG, renderPnStatusIcon, selectDashboardViewModel, today } = getBindings();
 const {
  renderPnMetricCard, state, year, funding, query, category,
  dashboardStage, dashboardCompletion, dashboardPendingQuery, dashboardPendingMode, sharedContractFilters,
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
 const spark = values => {
  const data=values.filter(v=>v!==null&&v!==''&&Number.isFinite(Number(v))).map(Number);
  if(data.length<2)return '<span class="trend-caption">ยังไม่มีแนวโน้มรายสัปดาห์</span>';
  const low=Math.min(...data),high=Math.max(...data),span=high-low;
  const points=data.map((value,index)=>[5+index*210/(data.length-1),span?37-(value-low)/span*28:23]);
  const path=points.map(([x,y],index)=>(index?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)).join(' ');
  const [lastX,lastY]=points.at(-1);
  return `<div class="dash-kpi-trend"><svg class="dash-kpi-area" viewBox="0 0 220 44" preserveAspectRatio="none" role="img" aria-label="แนวโน้มความคืบหน้า ${data.length} รอบล่าสุด จาก ${data[0].toFixed(2)} ถึง ${data.at(-1).toFixed(2)} เปอร์เซ็นต์"><defs><linearGradient id="dash-trend-area-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#a0ffdd" stop-opacity=".52"/><stop offset="100%" stop-color="#a0ffdd" stop-opacity=".03"/></linearGradient></defs><path d="M5 14H215 M5 26H215 M5 38H215" stroke="rgba(255,255,255,.19)" stroke-width=".7" stroke-dasharray="3 4" vector-effect="non-scaling-stroke"/><path d="${path} L215 42 L5 42 Z" fill="url(#dash-trend-area-fill)"/><path d="${path}" fill="none" stroke="#b1ffde" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><circle cx="${lastX}" cy="${lastY}" r="3.2" fill="#b1ffde" stroke="#fff" stroke-width="1.1" vector-effect="non-scaling-stroke"/></svg><span class="trend-caption">แนวโน้ม ${data.length} รอบรายงานล่าสุด</span></div>`;
 };
 const metric = ({tone, action, icon, label, value, unit='', detail, visual='', progress=null, link}) => renderPnMetricCard({
  tag:'button',attrs:'type="button" '+action+' title="'+esc(link)+'"',iconRole:({k1:'contracts',k3:'funds',k2:'trend',k4:'attention'}[tone.split(' ')[0]]??'all'),className:`dash-v25-kpi-card v282-kpi dash-exec-kpi ${tone}`,copyClass:'v282-kpi-copy kpi-copy',
  heading:`<span class="kpi-label">${label}</span>`,
  metric:`<div class="v"><b>${value}</b>${unit ? ` <small>${unit}</small>` : ''}</div>`,detail:detail?(progress!==null&&Number.isFinite(progress)?percentBand(progress,detail):`<div class="s">${detail}</div>`):'',visual
 });
 const percentBand = (p,detail) => `<div class="dash-kpi-percent-band" data-percent="${Math.max(0,Math.min(100,p))}"><i aria-hidden="true" style="inline-size:${Math.max(0,Math.min(100,p))}%"></i><div class="dash-kpi-percent-reading"><strong>${ratioText(p)}</strong><span class="s">${detail}</span></div></div>`;
 const disbursedTxt = m.finance.known ? m.disbursedMB.toLocaleString('th-TH', {minimumFractionDigits:2,maximumFractionDigits:2}) : 'ยังไม่ระบุ';
 const contractTxt = (m.finance.contractValue/1000000).toLocaleString('th-TH', {minimumFractionDigits:2,maximumFractionDigits:2});
 const attention = m.attention.length;

 const ratio = count => totalCount ? count / totalCount * 100 : null;
 const ratioText = value => value === null ? '—' : value.toLocaleString('th-TH',{maximumFractionDigits:1})+'%';
 const completed = ratio(m.done);
 const completedText = ratioText(completed);
 const remainingText = ratioText(ratio(totalCount-m.done));
 const comparisonValue = (label,value,tone) => `<div class="pn-compare-value ${tone}"><span>${label}</span><b>${value===null?'—':value.toFixed(2)+'%'}</b></div>`;
 const comparisonBar = (value,tone) => `<span class="pn-compare-bar ${tone}">${value===null?'':`<i style="--pn-chart-fill:${Math.max(0,Math.min(100,value))}%"></i>`}</span>`;
 const diff = m.comparison.gap===null?null:+m.comparison.gap.toFixed(2);
 const diffText = diff<0?'ผลงานสะสมต่ำกว่าแผน':diff>0?'ผลงานสะสมสูงกว่าแผน':'ผลงานสะสมเท่ากับแผน';
 const executivePanels = `<div class="pn-overview-pair">
  <section class="card pn-overview-panel pn-overview-progress" aria-labelledby="pn-overview-title">
   <div class="pn-overview-head">
    <h2 id="pn-overview-title"><svg class="pn-chart-emblem" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3v9l7 5"/></svg><span>ความคืบหน้าโครงการ</span></h2>
    <span class="pn-overview-meta">ปีงบฯ ${esc(year)}</span>
   </div>
   <div class="pn-overview-progress-body">
    <ul class="pn-overview-stages">
     ${stages.map(item=>`<li class="pn-overview-stage pn-stage-${esc(item.key)}"><button type="button" data-dashboard-status="${esc(item.key)}" aria-pressed="${dashboardStage===item.key}">
      <span class="pn-stage-copy">${renderPnStatusIcon(item.key,'pn-stage-icon')} <span><b>${item.count.toLocaleString('th-TH')}</b> ${esc(item.label)}</span> <small>${ratioText(ratio(item.count))}</small></span>
      <span class="pn-stage-meter" aria-hidden="true"><i data-status-percent="${item.percent}" style="--pn-chart-fill:${item.percent}%"></i></span>
     </button></li>`).join('')}
    </ul>
    <div class="pn-overview-ring-group">
     <div class="pn-overview-ring" aria-label="แล้วเสร็จ ${completedText} จาก ${totalCount} สัญญา" data-completion="${completed??''}">
      <svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
       <circle cx="60" cy="60" r="49" pathLength="100" class="pn-overview-ring-bed"/>
       ${totalCount ? `<circle cx="60" cy="60" r="49" pathLength="100" class="pn-overview-ring-remaining"><title>ยังไม่แล้วเสร็จ ${remainingText}</title></circle>
       ${completed>0?`<circle cx="60" cy="60" r="49" pathLength="100" class="pn-overview-ring-completed" stroke-dasharray="${completed} 100"><title>แล้วเสร็จ ${completedText}</title></circle>`:''}`:''}
      </svg>
      <span class="pn-overview-ring-center"><b>${completedText}</b><small>${totalCount ? m.done.toLocaleString('th-TH')+' / '+totalCount.toLocaleString('th-TH')+' สัญญา' : 'ไม่มีข้อมูล'}</small></span>
     </div>
     <div class="pn-overview-ring-tip" id="pn-overview-ring-tip" role="tooltip" hidden></div>
     <div class="pn-overview-key">
      <button type="button" data-dashboard-completion="complete" aria-pressed="${dashboardCompletion==='complete'}" aria-controls="dashboard-project-table" title="แล้วเสร็จ ${completedText}" aria-label="แล้วเสร็จ ${completedText} เปิดทะเบียนโครงการที่แล้วเสร็จ"><i aria-hidden="true"></i>แล้วเสร็จ</button>
      <button type="button" data-dashboard-completion="incomplete" aria-pressed="${dashboardCompletion==='incomplete'}" aria-controls="dashboard-project-table" title="ยังไม่แล้วเสร็จ ${remainingText}" aria-label="ยังไม่แล้วเสร็จ ${remainingText} เปิดทะเบียนโครงการที่ยังไม่แล้วเสร็จ"><i aria-hidden="true"></i>ยังไม่แล้วเสร็จ</button>
     </div>
    </div>
   </div>
  </section>
  <section class="card pn-overview-panel pn-overview-comparison" aria-labelledby="pn-comparison-title">
   <div class="pn-overview-head">
    <h2 id="pn-comparison-title"><svg class="pn-chart-emblem" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M4 17h16M8 4v6m8 4v6"/></svg><span>ผลงานจริงเทียบแผนสะสม</span></h2>
    <span class="pn-overview-meta">${r?.title?esc(r.title):'รอบรายงานที่แสดง'}</span>
   </div>
   <div class="pn-compare-values">${comparisonValue('ผลงานจริง',m.comparison.actual,'is-actual')}${comparisonValue('แผนสะสม',m.comparison.plan,'is-plan')}</div>
   <div class="pn-compare-scale" aria-hidden="true">${comparisonBar(m.comparison.actual,'is-actual')}${comparisonBar(m.comparison.plan,'is-plan')}<div><span>0%</span><span>25%</span><span>50%</span><span>75%</span><span>100%</span></div></div>
   <p class="pn-compare-summary">${diff!==null?`<b>${diff>0?'+':''}${diff.toFixed(2)} จุดเปอร์เซ็นต์</b> <span>${diffText}</span>`:totalCount?'ข้อมูลแผนหรือผลงานไม่ครบ จึงยังเปรียบเทียบไม่ได้':'ไม่มีข้อมูลในตัวกรองที่เลือก'}</p>
  </section>
 </div>`;
 const dashboardCards = [
  {tone:'k1',action:'data-dashboard-status="all"',icon:'<path d="M6 20 9 4m9 16L15 4m-3 2v3m0 3v3m0 3v2"/>',label:'โครงการทั้งหมด',
   value:totalCount.toLocaleString('th-TH'),unit:'สัญญา',detail:`<span>แล้วเสร็จ ${m.done}</span> <span>คงเหลือ ${totalCount-m.done}</span>`,progress:completed,link:'ดูโครงการทั้งหมด'},
  {tone:'k3',action:'data-dashboard-status="paid"',icon:'<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01m12 0h.01"/>',label:'เบิกจ่ายงบประมาณ',
   value:disbursedTxt,unit:m.finance.known?'ลบ.':'',detail:`จากวงเงิน ${contractTxt} ลบ.`,
   progress:m.disbursedPct,link:'ดูสัญญา'},
  {tone:'k2',action:'data-view="weekly"',icon:'<path d="M3 4v16h18M6 15l5-5 4 3 5-7"/>',label:'ความคืบหน้าสะสม',
   value:m.rows.length?m.actual.toFixed(2)+'%':'—',detail:'',visual:spark(m.history.map(item=>item.actual)),link:'ดูผลงานรายสัปดาห์'},
  {tone:attention?'k4 has-attention':'k4',action:'data-go-pending',icon:'<path d="M10.3 4.8 3.2 18a1.6 1.6 0 0 0 1.4 2.3h14.8a1.6 1.6 0 0 0 1.4-2.3L13.7 4.8a2 2 0 0 0-3.4 0ZM12 9v4m0 3h.01"/>',label:'โครงการที่ต้องติดตาม',
   value:attention.toLocaleString('th-TH'),unit:'สัญญา',detail:attention?`หมดอายุ ${byStage.get('expired')?.count||0} สัญญา`:'ไม่มีรายการที่ต้องติดตาม',progress:ratio(attention),link:'เปิดรายการที่ต้องติดตาม'}
 ];
 const chip = (key, label, count) => `<button type="button" class="chip ${dashboardStage === key ? 'on' : ''}" data-dashboard-status="${key}">${esc(label)}<b>${count}</b></button>`;
 const stagePill = (item, index) => `<button type="button" class="pill-box p${[2, 1, 3, 4, 5][index]}" data-dashboard-status="${item.key}" title="${esc(item.label)}"><span>${esc(item.label)}</span><b>${item.count} สัญญา</b><div class="pill-foot"><span class="pill-bar"><i style="width:${item.percent}%;background:var(--stage-${esc(item.key)})"></i></span><em class="pill-tag">${item.percent.toFixed(2)}%</em></div></button>`;

 return `<div class="dashboard-shell dash-reference-dashboard">
  <div class="dash-v25-filter pn-contract-controls card">
   <select class="sel input-ctrl" id="category-filter" aria-label="ประเภทงาน"><option value="">ทุกประเภทงาน</option><option value="__none__" ${category === '__none__' ? 'selected' : ''}>ยังไม่ระบุประเภทงาน</option>${types.map(item => `<option value="${esc(item.id)}" ${category === item.id ? 'selected' : ''}>${esc(item.name)}</option>`).join('')}</select>
   <label class="dash-v25-search search-field"><svg class="search-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg><input id="search" class="search" aria-label="ค้นหาโครงการ" type="search" placeholder="เลขสัญญา ชื่องาน หรือผู้รับจ้าง" value="${esc(query)}"></label>
   ${renderReferenceDashboardTools()}
  </div>
  ${executivePanels}
  <div class="dash-kpis v282-kpi-grid dash-executive-metrics">${dashboardCards.map(metric).join('')}</div>
  ${renderDashboardVisualPanels(layout, { stages, m, stagePill, weekLabel, omitStatusCard: true })}
  <div class="dash-table-grid">${renderReferenceDashboardTable(m.projectRows, m, false, chip)}${layout.showPendingBreakdown ? renderReferenceDashboardTable(m.pendingProjectRows, m, true, chip) : ''}</div>
 </div>`;
};
