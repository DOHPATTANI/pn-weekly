// Presentation wrapper for existing filters. All search and filter handlers remain on their original controls.
const mountPNCompactFilters=(()=>{
 const elt=(tag,cls)=>{const node=document.createElement(tag);if(cls)node.className=cls;return node;};
 const firstText=el=>[...el?.childNodes||[]].filter(n=>n.nodeType===3).map(n=>n.textContent.trim()).filter(Boolean).join(' ');
 const foldOpen=new Map();
 function filterIcon(){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  for(const [key,value] of Object.entries({viewBox:'0 0 24 24',width:'21',height:'21',fill:'none',stroke:'currentColor','stroke-width':'1.8','aria-hidden':'true'}))svg.setAttribute(key,value);
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d','M4 7h16M7 12h10m-7 5h4');path.setAttribute('stroke-linecap','round');
  svg.append(path);return svg;
 }
 function moveSearch(host,selector){
  const input=host.closest('#app')?.querySelector(selector);if(!input)return;
  const existing=input.closest('.search-field');
  const source=existing?.contains(input)?existing:input;
  if(source.parentElement===host&&source.classList.contains('pn-filter-search'))return;
  const focused=input===document.activeElement;
  if(!input.hasAttribute('aria-label')){
   const title=firstText(input.closest('label'));
   input.setAttribute('aria-label',title||'ค้นหา');
  }
  const field=existing||elt('div','search-field');
  if(!existing){
   const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
   for(const [key,val] of Object.entries({viewBox:'0 0 24 24',width:'16',height:'16',fill:'none',stroke:'currentColor','stroke-width':'1.8','aria-hidden':'true'}))icon.setAttribute(key,val);
   const shape=document.createElementNS(icon.namespaceURI,'path');
   shape.setAttribute('d','M16 16l5 5m-3-10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z');icon.append(shape);field.append(icon,input);
  }
  field.classList.add('pn-filter-search');host.prepend(field);
  if(focused)input.focus({preventScroll:true});
 }
 function compactFacets(panel){
  for(const select of panel.querySelectorAll('label>select')){
   const wrap=select.parentElement;
   if(!wrap.hasAttribute('data-pn-facet-value')){
    const title=select.getAttribute('aria-label')||firstText(wrap);
    if(!title)continue;
    select.setAttribute('aria-label',title);
    for(const node of [...wrap.childNodes])if(node.nodeType===3&&node.textContent.trim())node.remove();
    const defaultOption=[...select.options].find(o=>/^(?:|all)$/.test(o.value));
    if(defaultOption&&/^\s*(ทุก|ทั้งหมด)/.test(defaultOption.textContent))defaultOption.textContent=title+' (ทั้งหมด)';
    select.addEventListener('change',()=>sync());
   }
   function sync(){const visible=select.selectedOptions[0]?.textContent.trim()||'';if(wrap.dataset.pnFacetValue!==visible)wrap.dataset.pnFacetValue=visible;}
   sync();
  }
 }
 function setupFilterHost(host,panel,key,search){
  if(!host||!panel)return;
  host.classList.add('pn-filter-host');
  if(search)moveSearch(host,search);
  if(!panel.hasAttribute('data-pn-fold-panel')){
   const control=elt('button','btn pn-filter-icon');
   control.type='button';control.dataset.pnFoldToggle='';control.append(filterIcon());control.setAttribute('aria-label','ตัวกรอง');
   panel.id||='pn-fold-'+key.replace(/[^a-z0-9-]/gi,'-');
   control.setAttribute('aria-controls',panel.id);
   panel.setAttribute('data-pn-fold-panel','');
   const set=open=>{foldOpen.set(key,open);panel.hidden=!open;control.setAttribute('aria-expanded',String(open));};
   control.addEventListener('click',()=>set(panel.hidden));
   panel.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){e.preventDefault();set(false);control.focus();}});
   host.append(control,panel);set(foldOpen.get(key)??false);
  }
  compactFacets(panel);
 }
 return function mountPNCompactFilters(app,view){
  if(!app)return;
  if(['dashboard','weekly','projects'].includes(view)){
   const host=app.querySelector('.pn-contract-controls'),toggle=host?.querySelector('#dashboard-tools-toggle');
   if(!toggle)return;
   host.classList.add('pn-filter-host','pn-filter-shared');
   toggle.classList.add('pn-filter-icon');toggle.setAttribute('aria-label','ตัวกรอง');
   moveSearch(host,view==='projects'?'#registry-search':'#search');
   if(view==='weekly'){
    const pending=app.querySelector('[data-filter-unconfirmed]');
    const panel=host.querySelector('#dashboard-tools-panel');
    const actions=panel?.querySelector('.pn-review-filter-actions');
    if(pending&&actions&&!panel.contains(pending)){
     pending.classList.add('pn-weekly-unconfirmed-facet');
     pending.setAttribute('aria-pressed',String(pending.classList.contains('active')));
     panel.insertBefore(pending,actions);
    }
   }
  }
  if(view==='highways'){
   const host=app.querySelector('.hw-filter-bar');
   if(!host)return;
   let panel=host.querySelector('[data-pn-fold-panel]');
   const grid=host.querySelector('.hw-filter-grid,.hw-list-toolbar');
   if(!grid)return;
   const field=grid.querySelector('.hw-filter-search,.hw-toolbar-search');
   const input=field?.querySelector('input.search');
   const selector=input?.id?'#'+input.id:host.querySelector('.pn-filter-search input')?.id?'#'+host.querySelector('.pn-filter-search input').id:null;
   if(!panel){
    if(input&&selector){moveSearch(host,selector);field.remove();}
    panel=elt('div','pn-filter-road-panel');panel.append(grid);
    const actions=host.querySelector('.hw-filter-actions');if(actions)panel.append(actions);
    grid.classList.add('pn-filter-grid');
   }
   setupFilterHost(host,panel,host.getAttribute('aria-label')||'highways',selector);
  }
  if(view==='assetHistory'){
   const host=app.querySelector('.ah-filter-card'),panel=host?.querySelector('.history-filters');
   if(panel)panel.classList.add('pn-filter-grid');
   setupFilterHost(host,panel,'asset-history','#history-search');
  }
  if(view==='reports'){
   const host=app.querySelector('.archive-period.filter-bar-inline'),panel=host?.querySelector('.period-control');
   if(host&&panel){
    // The existing global year/funding controls already scope this page.
    // The local archive panel contains only their intentionally hidden duplicates.
    panel.hidden=true;
    panel.setAttribute('data-pn-fold-panel','');
    host.classList.add('pn-filter-host','pn-filter-search-only');
    moveSearch(host,'#archive-search');
   }
  }
  if(view==='audit'){
   const host=app.querySelector('.audit-toolbar'),panel=host?.querySelector('.audit-filter-tabs');
   if(panel)panel.classList.add('pn-filter-grid');
   setupFilterHost(host,panel,'audit','#audit-search');
  }
  if(view==='quality'){
   const panel=app.querySelector('.quality-panel>.tabs');
   if(panel){
    let host=panel.closest('.pn-filter-host');
    if(!host){host=elt('div','pn-quality-filter');panel.before(host);}
    panel.classList.add('pn-filter-grid');
    setupFilterHost(host,panel,'quality');
   }
  }
  if(view==='p301'){
   const host=app.querySelector('.p301-table-tools'),details=host?.querySelector('.advanced-filter-menu'),control=details?.querySelector('summary'),panel=details?.querySelector('.advanced-filter-panel');
   if(!panel||!control)return;
   host.classList.add('pn-filter-host','pn-filter-asset');
   moveSearch(host,'#p301-search');
   if(!control.classList.contains('pn-filter-icon')){
    control.classList.add('pn-filter-icon');control.replaceChildren(filterIcon());
    panel.id='pn-fold-p301';control.setAttribute('aria-controls',panel.id);
    details.addEventListener('keydown',event=>{
     if(event.key!=='Escape'||event.defaultPrevented||!details.open)return;
     event.preventDefault();
     details.open=false;
     control.focus();
    });
   }
   details.querySelector('.advanced-filter-grid')?.classList.add('pn-filter-grid');
   compactFacets(panel);
  }
 };
})();
