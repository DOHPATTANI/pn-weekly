const REFERENCE_TONE_COLORS={forest:'#0f766e',green:'#42b997',blue:'#56aee0',amber:'#d6a653',violet:'#a855f7',red:'#e47882',slate:'#94a3b8'};
/** Render crisp SVG progress ring matching plannet_doh_(2).html .v282-ring without external libraries. */
function kpiRingSVG(ratio,color='#42b997'){
 if(!Number.isFinite(Number(ratio)))return '';
 const pct=Math.max(0,Math.min(100,Number(ratio)||0));
 return `<svg class="v282-ring" viewBox="0 0 64 64" role="img" aria-label="${pct.toFixed(1)}%"><circle cx="32" cy="32" r="25" fill="none" stroke="${esc(color)}" stroke-opacity=".18" stroke-width="5"/><circle cx="32" cy="32" r="25" fill="none" stroke="${esc(color)}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(pct*1.5708).toFixed(2)} 157.08" transform="rotate(-90 32 32)"/><text x="32" y="36" text-anchor="middle" fill="${esc(color)}" font-size="12" font-weight="700">${Math.round(pct)}%</text></svg>`;
}
/** Render executive budget summary banner matching plannet_doh_(2).html slim tinted ribbon. */
function renderScopeBudgetStrip(b){
 if(!b)return '';
 const totalVal=(Number(b.totalValue||0)).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
 const actualVal=(Number(b.actualCost||0)).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
 const pctText=b.disbursePct===null?'0%':b.disbursePct.toFixed(1)+'%';
 return `<div class="ref-budget-ribbon" aria-label="สรุปงบประมาณตามขอบเขตที่เลือก">
  <strong>ทุกบัญชีงบประมาณ</strong><span class="sep">|</span>
  <span class="tabular-nums">${b.contractCount} สัญญา</span><span class="sep">|</span>
  <span class="tabular-nums">วงเงิน ${esc(totalVal)} บาท</span><span class="sep">|</span>
  <span class="tabular-nums">เบิกจ่ายจริง ${esc(actualVal)} บาท (${esc(pctText)})</span>
 </div>`;
}
/** Render v282 top-accent + circular ring KPI cards from resolved view model.
 * @param {Array<object>} metrics Resolved labels and values. @param {string} owner Stable section key.
 * @returns {string} Escaped HTML; never binds new business handlers.
 */
function renderReferenceMetrics(metrics,owner){
 return `<section class="reference-metrics v282-kpi-grid" data-reference-metrics="${esc(owner)}" aria-label="ตัวเลขสรุป">${metrics.map((m,i)=>{
  const fallbackColor=['#56aee0','#42b997','#d6a653','#e47882'][i%4];
  const color=REFERENCE_TONE_COLORS[m.tone]||fallbackColor;
  const tag=m.filterKey?'button':'article';
  const attrs=m.filterKey?`type="button" data-p301-filter="${esc(m.filterKey)}" aria-pressed="${m.active?'true':'false'}"`:'';
  const progressBar=Number.isFinite(m.progress)?`<div class="v282-progress-track" aria-hidden="true"><span class="v283-progress" style="width:${Math.min(100,Math.max(0,m.progress))}%;background:${color}"></span>${Number.isFinite(m.target)?`<i class="weekly-metric-target" style="inset-inline-start:${Math.min(100,Math.max(0,m.target))}%"></i>`:''}</div>`:'';
  return `<${tag} ${attrs} class="card relative overflow-hidden reference-metric v282-kpi v283-enter ${esc(m.tone)} ${m.active?'active':''} ${Number.isFinite(Number(m.ratio))?'has-ring':''}"><span class="v282-top-accent tone-${esc(m.tone)}" aria-hidden="true"></span>${Number.isFinite(Number(m.ratio))?kpiRingSVG(m.ratio,color):''}<div class="reference-metric-copy v282-kpi-copy"><h3>${esc(m.label)}</h3><div class="v"><b>${esc(m.value)}</b></div>${progressBar}<div class="s">${esc(m.detail)}</div></div></${tag}>`;
 }).join('')}</section>`;
}

/** Refresh reference metrics after canonical inline autosave without replacing active inputs.
 * @returns {void} Replaces the metric section only.
 */
function refreshReferenceMetrics({$,state,report,year,rowsFor}){
 const current=$('[data-reference-metrics=weekly]');
 if(current){
  const template=document.createElement('template');
  template.innerHTML=renderReferenceMetrics(selectWeeklyReferenceMetrics(rowsFor(state,report(),year)),'weekly');
  current.replaceWith(template.content.firstElementChild);
 }
}

/** Place existing bound fragments cleanly matching plannet_doh_(2).html hierarchy.
 * @returns {void} Moves original nodes; leaves CRUD, filter and export handlers intact.
 */
function mountReferenceLayout({$,view,state,year,report,rowsFor,registryVisibleRecords}){
 const app=$('#app'),context=$('.topbar .page-context');
 if(view==='dashboard'){
  const tools=app.querySelector('.dash-reference-tools'),bar=app.querySelector('.dash-v25-filter');
  if(tools&&bar)bar.append(tools);
 }
 if(view==='weekly'||view==='projects'){
  if(view==='weekly'){
   const extra=app.querySelector('.weekly-control-tools'),host=app.querySelector('.weekly-table-panel .table-density');
   if(extra&&host){host.append(extra);extra.classList.remove('filters');}
   const empty=app.querySelector('.weekly-controls');
   if(empty&&!empty.querySelector('input,select,button,details'))empty.remove();
  }
  const metricsHtml=renderReferenceMetrics(view==='weekly'?selectWeeklyReferenceMetrics(rowsFor(state,report(),year)):selectRegistryReferenceMetrics(state,registryVisibleRecords()),view);
  const template=document.createElement('template');
  template.innerHTML=metricsHtml;
  const dock=app.querySelector('.operational-dock');
  if(view==='weekly'){
   if(dock)dock.before(template.content);else app.prepend(template.content);
  }else if(dock){
   dock.after(template.content);
  }else{
   app.prepend(template.content);
  }
  const status=app.querySelector('.weekly-archive-status');
  if(view==='weekly'&&status){
   status.classList.add('reference-week-status');
   context.prepend(status);
   context.hidden=false;
  }
 }
 if(view==='p301'){
  const all=app.querySelector('[data-p301-filter=all]'),tools=app.querySelector('.p301-table-tools');
  if(all&&tools){all.classList.add('reference-all-assets');tools.append(all);}
  const scope=app.querySelector('.p301-scope');
  if(scope){const hint=scope.querySelector('.hint');if(hint)$('#page-description').textContent=hint.textContent;scope.remove();}
 }
 if(view==='catalog'){
  const tabs=app.querySelector('.catalog-tabs');
  if(tabs&&!tabs.closest('.basic-data')){app.querySelector('.basic-data')?.prepend(tabs);}
 }
 if(view!=='dashboard'){
  const dock=app.querySelector('.operational-dock');
  if(dock){
   // Keep dock cleanly at top under hero matching plannet_doh_(2).html action bars!
   dock.classList.add('ref-top-action-strip');
   const metrics=app.querySelector('.reference-metrics');
   if(metrics&&view!=='weekly'&&view!=='assetHistory')metrics.before(dock);
  }
  for(const empty of app.querySelectorAll('.table-top,.command-search-row,.registry-control-tools,.weekly-control-tools'))if(!empty.textContent.trim()&&!empty.querySelector('input,select,button,details'))empty.remove();
  if(view==='settings')app.querySelector('.operational-dock')?.remove();
  if(view==='settings'){
   const heading=app.querySelector('#theme-settings-title');
   if(heading)heading.textContent='การแสดงผลบนอุปกรณ์นี้';
   const save=app.querySelector('#settings-form [type=submit]');
   if(save)save.textContent='บันทึกข้อมูลระบบส่วนกลาง';
  }
 }
 if(view==='weekly'){
  app.dataset.reportLocked=String(!!report().locked);
  const batch=app.querySelector('.operational-dock .weekly-batch-tools');
  if(batch&&report().locked)batch.hidden=true;
 }
}
