// Page module: /dashboard (/pn-weekly/dashboard)
export const createDashboardPage = getBindings => ctx => {
 const { dashboardLayoutPreset, esc, miniSparklineSVG, renderPnStatusIcon, selectDashboardViewModel, today } = getBindings();
 const {
  state, year, funding, query, category,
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
 const arrowRightSvg = '<svg class="pn-inline-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>';
 const spark = values => values.length > 1
  ? `<span class="spark" aria-hidden="true">${miniSparklineSVG(values, 'currentColor')}</span><span class="trend-caption">แนวโน้ม ${values.length} รอบรายงานล่าสุด</span>`
  : '<span class="trend-caption">ยังไม่มีแนวโน้มรายสัปดาห์</span>';
 const metric = ({tone, action, icon, label, value, unit='', detail, visual='', link}) =>
  `<button type="button" class="dash-v25-kpi-card v282-kpi dash-exec-kpi ${tone}" ${action}><div class="v282-kpi-copy kpi-copy">
   <span class="kpi-label">${label}</span><div class="v"><b>${value}</b>${unit ? ` <small>${unit}</small>` : ''}</div>
   <div class="s">${detail}</div>${visual}<span class="kpi-link premium-link"><span>${link}</span>${arrowRightSvg}</span>
  </div><span class="dash-exec-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${icon}</svg></span></button>`;
 const percentBar = p => Number.isFinite(p)
  ? `<span class="dash-exec-track" aria-hidden="true"><i style="inline-size:${Math.max(0,Math.min(100,p))}%"></i></span>` : '';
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
    <h2 id="pn-overview-title">ความคืบหน้าโครงการ</h2>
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
    <h2 id="pn-comparison-title">ผลงานจริงเทียบแผนสะสม</h2>
    <span class="pn-overview-meta">${r?.title?esc(r.title):'รอบรายงานที่แสดง'}</span>
   </div>
   <div class="pn-compare-values">${comparisonValue('ผลงานจริง',m.comparison.actual,'is-actual')}${comparisonValue('แผนสะสม',m.comparison.plan,'is-plan')}</div>
   <div class="pn-compare-scale" aria-hidden="true">${comparisonBar(m.comparison.actual,'is-actual')}${comparisonBar(m.comparison.plan,'is-plan')}<div><span>0%</span><span>25%</span><span>50%</span><span>75%</span><span>100%</span></div></div>
   <p class="pn-compare-summary">${diff!==null?`<b>${diff>0?'+':''}${diff.toFixed(2)} จุดเปอร์เซ็นต์</b> <span>${diffText}</span>`:totalCount?'ข้อมูลแผนหรือผลงานไม่ครบ จึงยังเปรียบเทียบไม่ได้':'ไม่มีข้อมูลในตัวกรองที่เลือก'}</p>
  </section>
 </div>`;
 const dashboardCards = [
  {tone:'k1',action:'data-dashboard-status="all"',icon:'<path d="M6 20 9 4m9 16L15 4m-3 2v3m0 3v3m0 3v2"/>',label:'โครงการทั้งหมด',
   value:totalCount.toLocaleString('th-TH'),unit:'สัญญา',detail:`<span>แล้วเสร็จ ${m.done}</span> <span>คงเหลือ ${totalCount-m.done}</span>`,link:'ดูโครงการทั้งหมด'},
  {tone:'k3',action:'data-dashboard-status="paid"',icon:'<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01m12 0h.01"/>',label:'เบิกจ่ายงบประมาณ',
   value:disbursedTxt,unit:m.finance.known?'ลบ.':'',detail:`จากวงเงิน ${contractTxt} ลบ.${m.disbursedPct===null?'':` (${m.disbursedPct}%)`}`,
   visual:percentBar(m.disbursedPct),link:'ดูสัญญา'},
  {tone:'k2',action:'data-view="weekly"',icon:'<path d="M3 4v16h18M6 15l5-5 4 3 5-7"/>',label:'ความคืบหน้าสะสม',
   value:m.rows.length?m.actual.toFixed(2)+'%':'—',detail:`<span class="dash-kpi-spark">${spark(m.history.map(item=>item.actual))}</span>`,link:'ดูผลงานรายสัปดาห์'},
  {tone:attention?'k4 has-attention':'k4',action:'data-go-pending',icon:'<path d="M10.3 4.8 3.2 18a1.6 1.6 0 0 0 1.4 2.3h14.8a1.6 1.6 0 0 0 1.4-2.3L13.7 4.8a2 2 0 0 0-3.4 0ZM12 9v4m0 3h.01"/>',label:'โครงการที่ต้องติดตาม',
   value:attention.toLocaleString('th-TH'),unit:'สัญญา',detail:attention?`หมดอายุ ${byStage.get('expired')?.count||0} สัญญา`:'ไม่มีรายการที่ต้องติดตาม',link:'เปิดรายการที่ต้องติดตาม'}
 ];
 const chip = (key, label, count) => `<button type="button" class="chip ${dashboardStage === key ? 'on' : ''}" data-dashboard-status="${key}">${esc(label)}<b>${count}</b></button>`;
 const stagePill = (item, index) => `<button type="button" class="pill-box p${[2, 1, 3, 4, 5][index]}" data-dashboard-status="${item.key}" title="${esc(item.label)}"><span>${esc(item.label)}</span><b>${item.count} สัญญา</b><div class="pill-foot"><span class="pill-bar"><i style="width:${item.percent}%;background:var(--stage-${esc(item.key)})"></i></span><em class="pill-tag">${item.percent.toFixed(2)}%</em></div></button>`;

 return `<div class="dashboard-shell dash-reference-dashboard">
  <div class="dash-v25-filter pn-contract-controls card">
   <select class="sel input-ctrl" id="category-filter" aria-label="ประเภทงาน"><option value="">ทุกประเภทงาน</option><option value="__none__" ${category === '__none__' ? 'selected' : ''}>ยังไม่ระบุประเภทงาน</option>${types.map(item => `<option value="${esc(item.id)}" ${category === item.id ? 'selected' : ''}>${esc(item.name)}</option>`).join('')}</select>
   <label class="dash-v25-search search-field"><svg class="search-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg><input id="search" class="search" aria-label="ค้นหาโครงการ" type="search" placeholder="เลขสัญญา ชื่องาน หรือผู้รับจ้าง" value="${esc(query)}"></label>
   ${renderReferenceDashboardTools()}
  </div>
  <details id="dashboard-browse" class="panel">
   <summary>ดูข้อมูลปีและกลุ่มงบเฉพาะหน้านี้</summary>
   <p class="sub">ดูอย่างเดียว ไม่เปลี่ยนแถบหัวหรืองานด้านล่าง</p>
   <div class="form-grid" data-dash-browse-fields></div>
   <p class="sub" role="status" aria-live="polite"></p>
   <div class="form-grid" data-dash-browse-results></div>
   <button type="button" class="btn" data-dash-browse-retry hidden aria-label="ตรวจข้อมูลขอบเขตนี้อีกครั้ง">ตรวจอีกครั้ง</button>
  </details>
  ${executivePanels}
  <div class="dash-kpis v282-kpi-grid dash-executive-metrics">${dashboardCards.map(metric).join('')}</div>
  ${renderDashboardVisualPanels(layout, { stages, m, stagePill, weekLabel, omitStatusCard: true })}
  <div class="dash-table-grid">${renderReferenceDashboardTable(m.projectRows, m, false, chip)}${layout.showPendingBreakdown ? renderReferenceDashboardTable(m.pendingProjectRows, m, true, chip) : ''}</div>
 </div>`;
};

// Dashboard browse scope never becomes the selected report or canonical workspace scope.
export function createDashboardBrowse(){
const dashboardBrowse={year:'follow',funding:'follow',open:false};
const DASHBOARD_BROWSE_CAP=8;
const dashboardBrowseReads=new Set();
function dashboardBrowseSummary(doc,scope,report,rowsFor){
 if(!report)return {scope,date:'ไม่มีรอบรายงาน'};
 const entries=report.entries,validMap=value=>value&&typeof value==='object'&&!Array.isArray(value);
 if(report._unloaded||!validMap(entries)||!/^\d{4}-\d{2}-\d{2}$/.test(report.end||report.reference||''))throw Error('report');
 const scoped={...doc,activeFunding:scope.funding},rows=rowsFor(scoped,report,scope.year);
 if(rows.length!==Object.keys(entries).length)throw Error('rows');
 const average=key=>rows.length&&rows.every(({e})=>typeof e?.[key]==='number'||typeof e?.[key]==='string'&&e[key].trim()!=='')&&rows.every(({e})=>Number.isFinite(Number(e[key])))?rows.reduce((sum,{e})=>sum+Number(e[key]),0)/rows.length:null;
 const [y,m,d]=(report.end||report.reference).split('-').map(Number);
 return {scope,date:d+'/'+m+'/'+(y+543),count:rows.length,plan:average('plan'),actual:average('actual')};
}
function dashboardBrowseResult(doc,scope,revision,rowsFor){
 if(!doc||doc.revision!==revision||doc.loadedScope?.year!==scope.year||doc.loadedScope.funding!==scope.funding||!Array.isArray(doc.projects)||!Array.isArray(doc.contractRegistry)||!Array.isArray(doc.reports))throw Error('scope');
 const reports=doc.reports.filter(r=>r.year===scope.year&&(r.funding||'DOH')===scope.funding),selected=reports.find(r=>r.id===doc.loadedScope.reportId);
 if(doc.loadedScope.reportId==null?reports.length:!selected||reports.some(r=>(r.end||r.reference||'')>(selected.end||selected.reference||'')))throw Error('latest');
 return dashboardBrowseSummary(doc,scope,selected,rowsFor);
}
return function bindDashboardBrowse({pane,scope:current,read,onConfigChange,mountNativeSmartChoice,rowsFor,esc}){
 if(!pane||dashboardBrowse.pane===pane)return;
 dashboardBrowse.dispose?.();
 dashboardBrowse.pane=pane;
 const {state,year,funding,cloudMode,connection}=current();if(dashboardBrowse.blockedState!==state)dashboardBrowse.blockedState=null;
 const years=[...new Set(state.years.filter(Number.isSafeInteger))].sort((a,b)=>b-a),groups=[...new Map(state.fundingSources.filter(group=>group.id&&!['follow','all'].includes(group.id)).map(group=>[group.id,group])).values()];
 const revision=state.revision,headerYear=year,headerFunding=funding;
 const options=(items,value)=>items.map(([id,label])=>'<option value="'+esc(id)+'" '+(String(id)===String(value)?'selected':'')+'>'+esc(label)+'</option>').join('');
 const config=[['year','ปีงบประมาณ',['all','ทุกปีงบประมาณ'],years.map(y=>[y,String(y)])],['funding','กลุ่มงบ',['all','ทุกกลุ่มงบ'],groups.map(g=>[g.id,g.name])]];
 const invalid=()=>{const active=current();return active.view!=='dashboard'||!pane.isConnected||!pane.open||dashboardBrowse.pane!==pane||active.connection!==connection||active.state!==state||active.state.revision!==revision||headerYear!==active.year||headerFunding!==active.funding;};
 const retry=pane.querySelector('[data-dash-browse-retry]'),fields=pane.querySelector('[data-dash-browse-fields]'),status=pane.querySelector('[role=status]'),output=pane.querySelector('[data-dash-browse-results]');
 pane.open=dashboardBrowse.open;
 fields.innerHTML=config.map(([axis,label,all,items])=>'<label class="field">'+label+'<select id="dashboard-browse-native-'+axis+'">'+options([['follow','ตามแถบหัว'],all,...items],dashboardBrowse[axis])+'</select></label>').join('');
 const handles=config.map(([axis,label])=>{const input=fields.querySelector('#dashboard-browse-native-'+axis);input.onchange=()=>{dashboardBrowse[axis]=input.value;refresh();};return mountNativeSmartChoice(input,'dashboard-browse-'+axis,label);});
 let request=0;
 const show=rows=>{
  const pct=value=>value==null?'—':value.toLocaleString('th-TH',{maximumFractionDigits:1})+'%';
  output.innerHTML=rows.map(({scope,date,count,plan,actual})=>'<div class="panel"><strong>'+esc(groups.find(group=>group.id===scope.funding)?.name||scope.funding)+' · ปี '+scope.year+'</strong><p class="sub">'+esc(count==null?date:'สิ้นสุดรอบรายงาน '+date+' · '+count+' โครงการ')+'</p>'+(count==null?'':'<p>แผนสะสม '+pct(plan)+' · ผลสะสม '+pct(actual)+'</p>')+'</div>').join('');
 };

 async function readBoundedDashboardScope(key,scope,connection,owner,state,alive){
  while(alive()){
   const old=[...dashboardBrowseReads].find(p=>p.connection===connection&&p.key===key);
   if(old?.owner===owner&&old.state===state)return old.promise;
   if(old){await old.promise.catch(()=>{});continue;}
   if(dashboardBrowseReads.size>=2){await Promise.race([...dashboardBrowseReads].map(p=>p.promise.catch(()=>{})));continue;}
   const item={connection,key,owner,state,promise:read(scope)};
   dashboardBrowseReads.add(item);try{return await item.promise;}finally{dashboardBrowseReads.delete(item);}
  }
 }
 async function refresh(){
  const token=++request;
  output.replaceChildren();status.textContent='';retry.hidden=true;
  if(invalid()||dashboardBrowse.blockedState===state){if(current().connection!==connection||dashboardBrowse.blockedState===state)status.textContent='เปลี่ยนแหล่งข้อมูลแล้ว กรุณารอให้ข้อมูลใหม่โหลดเสร็จ';return;}
  const localYears=dashboardBrowse.year==='all'?years:[dashboardBrowse.year==='follow'?headerYear:Number(dashboardBrowse.year)];
  const localFundings=dashboardBrowse.funding==='all'?groups.map(g=>g.id):[dashboardBrowse.funding==='follow'?headerFunding:dashboardBrowse.funding];
  const size=localYears.length*localFundings.length;
  if(size>DASHBOARD_BROWSE_CAP){status.textContent='ขอบเขตนี้มี '+size+' ชุดข้อมูล เลือกปีหรือกลุ่มงบให้เหลือไม่เกิน '+DASHBOARD_BROWSE_CAP+' ชุด';return;}
  if(!size||localYears.some(y=>!years.includes(y))||localFundings.some(f=>!groups.some(g=>g.id===f))){status.textContent='ไม่พบปีหรือกลุ่มงบที่เลือก';return;}
  if(size===1&&localYears[0]===headerYear&&localFundings[0]===headerFunding){status.textContent='กำลังแสดงข้อมูลตามแถบหัวในแดชบอร์ดด้านล่าง';return;}
  if(!connection||!navigator.onLine||!cloudMode){status.textContent='ต้องเชื่อมต่อเพื่อดูข้อมูลนอกแถบหัว';return;}
  if(!current().workspaceReady||!Number.isSafeInteger(revision)){status.textContent='ยังไม่ยืนยันข้อมูลของแหล่งนี้ กรุณาโหลดข้อมูลล่าสุด';return;}
  const scopes=localYears.flatMap(y=>localFundings.map(f=>({year:y,funding:f}))),out=[],basket=JSON.stringify([revision,scopes]);
  const complete=rows=>{status.textContent='แยกตามรอบรายงานของแต่ละปีและกลุ่มงบ ไม่รวมเปอร์เซ็นต์ข้ามชุด';show(rows);};
  if(dashboardBrowse.basket?.connection===connection&&dashboardBrowse.basket.state===state&&dashboardBrowse.basket.key===basket){complete(dashboardBrowse.basket.rows);return;}
  let next=0,failed=false;
  const owner=dashboardBrowse.owner??=Symbol(),alive=()=>current().workspaceReady&&navigator.onLine&&!invalid()&&request===token&&!failed;
  async function worker(){
   while(alive()&&next<scopes.length){
    const i=next++,scope=scopes[i],key=JSON.stringify([revision,scope]);
    try {
     const receipt=await readBoundedDashboardScope(key,scope,connection,owner,state,alive);
     if(!alive())return;
     out[i]=dashboardBrowseResult(receipt,scope,revision,rowsFor);
    }catch{failed=true;if(!invalid()&&request===token){status.textContent='ตรวจข้อมูลครบทุกขอบเขตไม่ได้ โหลดหน้าล่าสุดหรือเลือกขอบเขตอีกครั้ง';retry.hidden=false;}return;}
   }
  }
  status.textContent='กำลังตรวจข้อมูล '+size+' ชุด';
  await Promise.all([worker(),worker()]);
  if(alive()&&out.length===scopes.length){dashboardBrowse.basket={connection,state,key:basket,rows:out};complete(out);}
 }
 pane.ontoggle=()=>{if(pane.open!==dashboardBrowse.open){dashboardBrowse.open=pane.open;refresh();}};
 retry.onclick=refresh;
 const invalidate=message=>{++request;dashboardBrowse.basket=null;dashboardBrowse.owner=Symbol();output.replaceChildren();retry.hidden=true;status.textContent=message;};
 const disconnect=onConfigChange(()=>{dashboardBrowse.blockedState=current().state;invalidate('เปลี่ยนแหล่งข้อมูลแล้ว กรุณารอให้ข้อมูลใหม่โหลดเสร็จ');});
 const offline=()=>invalidate('ต้องเชื่อมต่อเพื่อดูข้อมูลนอกแถบหัว');
 window.addEventListener('offline',offline);
 dashboardBrowse.dispose=()=>{++request;disconnect();window.removeEventListener('offline',offline);handles.forEach(handle=>handle?.dispose());};
 if(pane.open)refresh();
}

}
