const PN_STATUS_ART=Object.freeze({
 all:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7 8h10M7 12h10M7 16h6"/>',
 ongoing:'<path d="M4 20h16M6 20 10 4h4l4 16M8.5 10h7M7.3 15h9.4"/>',
 deliver:'<rect x="5" y="5" width="14" height="16" rx="2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="m9 13 2 2 4-4M9 18h6"/>',
 pay:'<path d="M20 8H6a3 3 0 0 1 0-6h11v3M3 5v12a2 2 0 0 0 2 2h6M20 8v3m-11 1h2"/><circle cx="17.5" cy="17" r="4.5"/><path d="M17.5 14.8V17l1.3 1"/>',
 paid:'<path d="M3 8h18v6H3zM5 5h14M5 17h6M6 20h5m3-2 2 2 4-4"/><circle cx="12" cy="11" r="1.3"/>',
 expired:'<rect x="4" y="5" width="16" height="16" rx="3"/><path d="M8 3v4m8-4v4M4 10h16m-8 3v2m0 3h.01"/>'
});

/** Presentation-only status artwork shared by overview and weekly views. */
function renderPnStatusIcon(key, className){
 const path=PN_STATUS_ART[key];
 return path?`<svg class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${path}</svg>`:'';
}
const REFERENCE_TONE_COLORS={forest:'var(--tone-forest, var(--primary))',green:'var(--tone-green, var(--status-success-fg))',blue:'var(--tone-blue, var(--status-info-fg))',amber:'var(--tone-amber, var(--status-warning-fg))',violet:'var(--tone-violet, var(--status-delivery-fg))',red:'var(--tone-red, var(--status-danger-fg))',slate:'var(--tone-slate, var(--text-muted))'};
/** Render crisp SVG progress ring matching plannet_doh_(2).html .v282-ring without external libraries. */
function kpiRingSVG(ratio,color='var(--tone-green, var(--primary))'){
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
  const fallbackColor=['var(--tone-blue, var(--status-info-fg))','var(--tone-green, var(--status-success-fg))','var(--tone-amber, var(--status-warning-fg))','var(--tone-red, var(--status-danger-fg))'][i%4];
  const color=REFERENCE_TONE_COLORS[m.tone]||fallbackColor;
  const tag=m.filterKey?'button':'article';
  const attrs=m.filterKey?`type="button" data-p301-filter="${esc(m.filterKey)}" aria-pressed="${m.active?'true':'false'}"`:'';
  const progressBar=Number.isFinite(m.progress)?`<div class="v282-progress-track" aria-hidden="true"><span class="v283-progress" style="width:${Math.min(100,Math.max(0,m.progress))}%;background:${color}"></span>${Number.isFinite(m.target)?`<i class="weekly-metric-target" style="inset-inline-start:${Math.min(100,Math.max(0,m.target))}%"></i>`:''}</div>`:'';
  return `<${tag} ${attrs} class="card relative overflow-hidden reference-metric v282-kpi v283-enter ${esc(m.tone)} ${m.active?'active':''} ${Number.isFinite(Number(m.ratio))?'has-ring':''}"><span class="v282-top-accent tone-${esc(m.tone)}" aria-hidden="true"></span>${Number.isFinite(Number(m.ratio))?kpiRingSVG(m.ratio,color):''}<div class="reference-metric-copy v282-kpi-copy"><span class="kpi-label">${esc(m.label)}</span><div class="v"><b>${esc(m.value)}</b></div>${progressBar}${owner==='p301'&&!m.detail ? '' : `<div class="s">${esc(m.detail)}</div>`}</div></${tag}>`;
 }).join('')}</section>`;
}

/** Place existing bound fragments cleanly matching plannet_doh_(2).html hierarchy.
 * @returns {void} Moves original nodes; leaves CRUD, filter and export handlers intact.
 */

/** Match the reviewed first-visible sweep and read-only percentage tooltip. */
let pnOverviewRingObserver;
function mountPnOverviewRing(app){
 pnOverviewRingObserver?.disconnect();
 pnOverviewRingEvents?.abort();
 const panel=app.querySelector('.pn-overview-progress'),ring=panel?.querySelector('.pn-overview-ring');
 const group=ring?.parentElement,tip=group?.querySelector('.pn-overview-ring-tip');
 if(!ring||!tip||ring.dataset.completion==='')return;
 const pct=Number(ring.dataset.completion),done=ring.querySelector('.pn-overview-ring-completed');
 if(!Number.isFinite(pct))return;
 const motion=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches&&document.documentElement.dataset.uiMotion!=='off';
 if(done&&motion()&&typeof IntersectionObserver==='function'){
  pnOverviewRingObserver=new IntersectionObserver(entries=>{
   if(!entries.some(e=>e.isIntersecting&&e.intersectionRatio>=.3))return;
   pnOverviewRingObserver.unobserve(ring);
   if(!motion())return;
   // Same 1180ms ease-out sweep as the reviewed project-progress card.
   const frames=draw=>Array.from({length:21},(_,i)=>draw(1-Math.pow(1-i/20,1.75)));
   const timing={duration:1180,easing:'linear'};
   done.animate(frames(n=>({strokeDasharray:(pct*n)+' 100'})),timing);
   for(const meter of panel.querySelectorAll('.pn-stage-meter i[data-status-percent]')){
    const target=Math.max(0,Math.min(100,Number(meter.dataset.statusPercent)||0));
    meter.animate(frames(n=>({width:(target*n)+'%'})),timing);
   }
  },{threshold:.3});pnOverviewRingObserver.observe(ring);
 }
 const labels=[
  ring.querySelector('.pn-overview-ring-completed title')?.textContent||'แล้วเสร็จ 0%',
  ring.querySelector('.pn-overview-ring-remaining title')?.textContent||'ยังไม่แล้วเสร็จ 0%'
 ];
 let pinned=null;
 const hide=()=>{tip.hidden=true;tip.textContent='';};
 const show=i=>{tip.textContent=labels[i];tip.hidden=false;};
 const segment=event=>{
  const box=ring.getBoundingClientRect();
  const x=(event.clientX-box.left-box.width/2)*120/box.width;
  const y=(event.clientY-box.top-box.height/2)*120/box.height;
  const radius=Math.hypot(x,y);if(radius<39||radius>58)return null;
  return (Math.atan2(y,x)*180/Math.PI+450)%360/3.6<pct?0:1;
 };
 ring.addEventListener('pointermove',event=>{if(event.pointerType==='touch'||pinned!==null)return;const i=segment(event);if(i===null)hide();else show(i);});
 ring.addEventListener('pointerleave',()=>{if(pinned===null)hide();});
 ring.addEventListener('click',event=>{const i=segment(event);pinned=pinned===i?null:i;if(pinned===null)hide();else show(pinned);});
 for(const [i,button] of [...group.querySelectorAll('.pn-overview-key button')].entries()){
  button.addEventListener('focus',()=>{button.setAttribute('aria-describedby',tip.id);show(i);});
  button.addEventListener('blur',()=>{button.removeAttribute('aria-describedby');if(pinned===null)hide();});
 }
 const close=()=>{pinned=null;hide();};
 const abort=new AbortController();
 pnOverviewRingEvents=abort;
 document.addEventListener('pointerdown',event=>{if(!group.contains(event.target))close();},{capture:true,passive:true,signal:abort.signal});
 document.addEventListener('keydown',event=>{if(event.key==='Escape')close();},{signal:abort.signal});
}
let pnOverviewRingEvents;
function mountReferenceLayout({$,view,state,report,sharedRegistryRows}){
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
  const dock=app.querySelector('.operational-dock');
  if(view==='weekly'){
   // Place status summary first, leaving the existing actions and archive controls in place.
   const summary=app.querySelector('.weekly-summary');
   if(dock&&summary)dock.before(summary);
  }else{
   const template=document.createElement('template');
   template.innerHTML=renderReferenceMetrics(selectRegistryReferenceMetrics(state,sharedRegistryRows()),view);
   if(dock)dock.after(template.content);else app.prepend(template.content);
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
 if(view==='dashboard')mountPnOverviewRing(app);
 else {pnOverviewRingObserver?.disconnect();pnOverviewRingEvents?.abort();}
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
 }
}
