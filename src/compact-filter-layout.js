// Central Smart Search + filter frame. Shared data choice bindings remain in contract-work-code-picker / contract-native-choices.

function renderContractFilterClear(){
 return '<div class="pn-review-filter-actions"><button type="button" class="btn pn-management-action" id="dashboard-clear" aria-label="ล้างตัวกรอง">'+miniIcon('close')+'<span>ล้าง</span></button></div>';
}
function renderContractFilterFrame({open=false,active='',fields='',people=null,clear=false}={}){
 return `<button type="button" class="btn pn-review-filter-toggle" id="dashboard-tools-toggle" aria-expanded="${open}" aria-controls="dashboard-tools-panel"><svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="1.8" fill="none" aria-hidden="true"><path d="M4 7h16M7 12h10m-7 5h4" stroke-linecap="round"/></svg><span>ตัวกรอง</span></button>
 ${active}
 <div id="dashboard-tools-panel" class="dash-reference-tools-panel pn-facet-panel" ${open?'':'hidden'}>
 ${fields}${people??''}${clear?renderContractFilterClear():''}</div>`;
}
function renderContractFilterField(key,label,options,value='',empty='',extra='',selectAttrs=''){
 const fallback=value&&value!==empty&&!options.some(o=>o.value===value)?[{value,label:'ค่าที่เลือกไว้ · ไม่พบในหน้านี้'}]:[];
 return `<label ${extra}><select id="dashboard-${key}" aria-label="${esc(label)}" ${selectAttrs}><option value="${empty}">${esc(label)} (ทั้งหมด)</option>${[...options,...fallback].map(o=>`<option value="${esc(o.value)}" ${o.value===value?'selected':''}>${esc(o.label)}</option>`).join('')}</select></label>`;
}

// Shared search affordance. Dispatch through the existing input/change owners.
function bindClearSearches(root=document){for(const input of root.querySelectorAll('input.search,input[type=search],input[id*="search"],input[list]')){if(input.closest('.search-field,.datalist-field,.pn-smart-choice')||input.type==='hidden'||input.disabled||input.readOnly)continue;const isSearch=input.classList.contains('search')||input.type==='search'||/search/i.test(input.id);const wrap=document.createElement('span');wrap.className=isSearch?('search-box search-field'+(input.classList.contains('search')?' search':'')):'datalist-field';input.before(wrap);let kbd=null;if(isSearch){const icon=document.createElement('span');icon.className='search-icon';icon.setAttribute('aria-hidden','true');icon.innerHTML=smartChoiceSearchIcon;wrap.append(icon);wrap.append(input);kbd=document.createElement('kbd');kbd.className='search-shortcut';kbd.setAttribute('aria-hidden','true');kbd.textContent='/';wrap.append(kbd);}else{wrap.append(input);}const clear=document.createElement('button');clear.type='button';clear.className='search-clear';clear.title=isSearch?'ล้างคำค้น':'ล้างข้อความ';clear.setAttribute('aria-label',clear.title);clear.dataset.clearSearch='true';clear.innerHTML='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';wrap.append(clear);const update=()=>{const hasVal=Boolean(input.value);clear.hidden=!hasVal;if(kbd)kbd.hidden=hasVal;};input.addEventListener('input',update);input.addEventListener('change',update);input.addEventListener('compositionend',()=>input.dispatchEvent(new Event('input',{bubbles:true})));clear.onpointerdown=e=>e.preventDefault();clear.onclick=()=>{input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));if(input.isConnected){input.dispatchEvent(new Event('change',{bubbles:true}));input.focus();update();}else if(input.id)document.getElementById(input.id)?.focus();};update();}}

// Presentation wrapper for existing filters. All search and filter handlers remain on their original controls.
const mountPNCompactFilters=(()=>{
 const elt=(tag,cls)=>{const node=document.createElement(tag);if(cls)node.className=cls;return node;};
 const firstText=el=>[...el?.childNodes||[]].filter(n=>n.nodeType===3).map(n=>n.textContent.trim()).filter(Boolean).join(' ');
 const foldOpen=new Map();
 function moveSearch(host,selector){
  const input=host.closest('#app')?.querySelector(selector);if(!input)return;
  if(!input.closest('.search-field'))bindClearSearches(input.parentElement);
  const existing=input.closest('.search-field');
  const source=existing?.contains(input)?existing:input;
  if(source.parentElement===host&&source.classList.contains('pn-filter-search'))return;
  const focused=input===document.activeElement;
  if(!input.hasAttribute('aria-label')){
   const title=firstText(input.closest('label'));
   input.setAttribute('aria-label',title||'ค้นหา');
  }
  const field=existing;if(!field)return;
  field.classList.add('pn-filter-search');host.prepend(field);
  if(focused)input.focus({preventScroll:true});
 }
 function setupFilterHost(host,panel,key,search,onAuditClear){
  if(!host||!panel)return;
  host.classList.add('card','pn-shared-contract-filter','pn-contract-controls','pn-filter-host','pn-filter-shared');
  if(search)moveSearch(host,search);
  if(!panel.hasAttribute('data-pn-fold-panel')){
   const template=document.createElement('template');template.innerHTML=renderContractFilterFrame({clear:true});
   const control=template.content.querySelector('#dashboard-tools-toggle');
   control.classList.add('pn-filter-icon');control.dataset.pnFoldToggle='';control.setAttribute('aria-label','ตัวกรอง');
   panel.id='dashboard-tools-panel';panel.classList.add('dash-reference-tools-panel','pn-facet-panel');panel.setAttribute('data-pn-fold-panel','');
   const set=open=>{foldOpen.set(key,open);panel.hidden=!open;control.setAttribute('aria-expanded',String(open));};
   control.addEventListener('click',()=>set(panel.hidden));
   panel.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.defaultPrevented&&!panel.hidden){e.preventDefault();set(false);control.focus();}});
   const action=template.content.querySelector('.pn-review-filter-actions'),clear=action.querySelector('#dashboard-clear');
   if(host.matches('.hw-filter-bar')){
    const oldReset=panel.querySelector('[data-hw-action^="reset-"]');
    clear.dataset.hwAction=oldReset?.dataset.hwAction||'reset-registry-filters';oldReset?.remove();
   }else if(key==='audit'&&onAuditClear){clear.onpointerdown=e=>e.preventDefault();clear.onclick=onAuditClear;}
   else if(key==='quality'){clear.onclick=()=>{qualityMode='open';qualityPage=1;render();};}
   panel.append(action);template.content.querySelector('#dashboard-tools-panel').replaceWith(panel);host.append(template.content);set(foldOpen.get(key)??false);
  }
  for(const select of panel.querySelectorAll('label>select')){const title=select.getAttribute('aria-label')||firstText(select.parentElement);if(title){select.setAttribute('aria-label',title);const option=[...select.options].find(o=>/^(?:|all)$/.test(o.value));if(option&&/^\s*(ทุก|ทั้งหมด)/.test(option.textContent))option.textContent=title+' (ทั้งหมด)';}}
 }
 return function mountPNCompactFilters(app,view,{onAuditClear}={}){
  if(!app)return;
  if(['dashboard','weekly','projects','p301','assetHistory','reports','catalog'].includes(view)){
   const host=app.querySelector('.pn-contract-controls'),toggle=host?.querySelector('#dashboard-tools-toggle');
   if(!toggle)return;
   host.classList.add('pn-filter-host','pn-filter-shared');
   toggle.classList.add('pn-filter-icon');toggle.setAttribute('aria-label','ตัวกรอง');
   moveSearch(host,view==='projects'?'#registry-search':view==='p301'?'#p301-search':view==='assetHistory'?'#history-search':view==='reports'?'#archive-search':view==='catalog'?'#catalog-search':'#search');
   if(view==='assetHistory'){const panel=host.querySelector('#dashboard-tools-panel');const set=open=>{foldOpen.set('asset-history',open);panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));};toggle.onclick=()=>set(panel.hidden);panel.onkeydown=e=>{if(e.key==='Escape'&&!e.defaultPrevented){e.preventDefault();set(false);toggle.focus();}};set(foldOpen.get('asset-history')??false);}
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
    panel=grid;panel.classList.add('pn-filter-road-panel');
    const actions=host.querySelector('.hw-filter-actions');if(actions){actions.classList.add('pn-page-filter-actions');panel.append(actions);}
   }
   setupFilterHost(host,panel,host.getAttribute('aria-label')||'highways',selector);
  }
  if(view==='audit'){
   const host=app.querySelector('.audit-toolbar'),panel=host?.querySelector('.audit-filter-tabs');
   if(host&&panel){const card=host.closest('.audit-panel');if(card)card.before(host);}
   setupFilterHost(host,panel,'audit','#audit-search',onAuditClear);
  }
  if(view==='quality'){
   const panel=app.querySelector('.quality-panel>.tabs');
   if(panel){
    let host=panel.closest('.pn-filter-host');
    if(!host){host=elt('div','pn-quality-filter');panel.before(host);}
    setupFilterHost(host,panel,'quality');
   }
  }

 };
})();
