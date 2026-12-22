// Shared table surface; owner-specific actions and write flows remain in their own modules.
export function findTableManagementHeading(table){
 const row=table.tHead?.rows[0];
 return row&&[...row.cells].find(cell=>cell.colSpan===1&&/^(จัดการ|ดำเนินการ)$/.test(cell.textContent.trim()));
}

export function alignTableManagementColumn(table,heading=findTableManagementHeading(table)){
 if(!heading||table.tHead?.rows.length!==1||!table.tBodies[0])return false;
 const index=heading.cellIndex,count=heading.parentElement.cells.length;
 for(const row of [heading.parentElement,...table.tBodies[0].rows]){
  if(row.cells.length!==count||[...row.cells].some(cell=>cell.colSpan!==1))continue;
  const cell=row.cells[index];
  cell.classList.add('management-column');
  if(cell!==row.lastElementChild)row.append(cell);
 }
 return true;
}

// Tables without a bulk model still disclose their existing row actions consistently.
export function mountStandaloneTableManagement(root){
 for(const table of root?.querySelectorAll('table')||[]){
  if(table.dataset.selectionKey||table.hasAttribute('data-standalone-management'))continue;
  const owner=table.dataset.tableOwner;
  const editableContractTable=table.closest('#modal-content')&&table.matches('.segment-edit-table,.personnel-edit-table,[data-contract-child-managed],[data-contract-dossier-personnel]');
  if(!editableContractTable&&!['pending','highways-import-batches'].includes(owner))continue;
  if(table.closest('.report-preview,.print-report,.p301-paper,.history-paper'))continue;
  const heading=findTableManagementHeading(table);
  if(!alignTableManagementColumn(table,heading))continue;
  heading.textContent='จัดการ';
  table.dataset.standaloneManagement='';
  const scroll=table.closest('.table-scroll')||table;
  let bar=scroll.previousElementSibling;
  if(!bar?.classList.contains('table-density')){
   bar=document.createElement('div');bar.className='table-density';scroll.before(bar);
  }
  bar.classList.add('pn-standalone-table-controls');
  const button=document.createElement('button');
  button.type='button';button.className='btn pn-management-action';button.dataset.selectionMode='';
  const paint=active=>{
   table.classList.toggle('standalone-management-open',active);
   button.setAttribute('aria-expanded',String(active));
   button.innerHTML=miniIcon(active?'close':'edit')+'<span data-management-label>'+(active?'ยกเลิกการเลือก':'จัดการ')+'</span>';
  };
  button.onclick=()=>paint(!table.classList.contains('standalone-management-open'));
  bar.append(button);paint(false);
 }
}

// The table owner and named headers are stable across filtering and pagination.
const pnColumnWidthPresets = new Map();
export function mountDesktopTableColumnWidths(table, toolbar) {
 const heads=[...table.querySelectorAll('thead th:is([data-pn-sort-column],[data-pn-width-column])')];
 const keyFor=head=>head.dataset.pnSortColumn??head.dataset.pnWidthColumn;
 if(!heads.length)return;
 const storageKey='pn-weekly-column-widths-v1:'+table.dataset.tableOwner;
 const desktop=matchMedia('(min-width: 901px) and (hover: hover) and (pointer: fine)');
 const minWidth=head=>head.classList.contains('num')?132:keyFor(head)==='status'?124:96;
 const maxWidth=1200;
 const widths=pnColumnWidthPresets.has(storageKey)?pnColumnWidthPresets.get(storageKey):(()=>{
  try{
   const value=JSON.parse(localStorage.getItem(storageKey));
   return value&&heads.every(head=>Number.isInteger(value[keyFor(head)])&&value[keyFor(head)]>=minWidth(head)&&value[keyFor(head)]<=maxWidth)?value:null;
  }catch{return null;}
 })();
 let saved=widths;
 const handles=new Map();
 const announce=(head,handle)=>{
  const width=Math.round(head.getBoundingClientRect().width);
  if(!width)return;
  // Automatic layout may fall outside the limits used for manual resizing.
  handle.setAttribute('aria-valuemin',String(Math.min(minWidth(head),width)));
  handle.setAttribute('aria-valuemax',String(Math.max(maxWidth,width)));
  handle.setAttribute('aria-valuenow',String(width));
 };
 const apply=value=>{
  table.toggleAttribute('data-pn-width-locked',Boolean(value));
  for(const head of heads){
   const width=value?.[keyFor(head)];
   if(width)head.style.setProperty('--pn-column-width',width+'px');
   else head.style.removeProperty('--pn-column-width');
  }
  if(value)table.style.setProperty('--pn-table-column-width',heads.reduce((sum,head)=>sum+value[keyFor(head)],0)+'px');
  else table.style.removeProperty('--pn-table-column-width');
  for(const [head,handle] of handles)announce(head,handle);
 };
 const persist=value=>{
  saved=value;
  pnColumnWidthPresets.set(storageKey,value);
  try{
   if(value)localStorage.setItem(storageKey,JSON.stringify(value));
   else localStorage.removeItem(storageKey);
  }catch{/* The current browser session can still retain the preference in memory. */}
 };
 const measure=()=>Object.fromEntries(heads.map(head=>[keyFor(head),Math.max(minWidth(head),Math.min(maxWidth,Math.round(head.getBoundingClientRect().width)))]));
 const menu=document.createElement('details');
 menu.dataset.pnColumnMenu='';
 menu.innerHTML='<summary class="btn pn-icon-action" aria-label="ปรับคอลัมน์" title="ปรับคอลัมน์">'+miniIcon('columns')+'</summary><button class="btn" type="button" data-pn-column-reset>คืนขนาดอัตโนมัติ</button>';
 const manage=toolbar.querySelector('[data-highway-table-manage]');
 let anchor=manage;while(anchor&&anchor.parentElement!==toolbar)anchor=anchor.parentElement;
 toolbar.insertBefore(menu,anchor??null);
 const reset=menu.querySelector('button');
 reset.onclick=()=>{
  persist(null);apply(null);reset.disabled=true;menu.open=false;menu.querySelector('summary').focus();
 };
 reset.disabled=!saved;
 for(const head of heads){
  const key=keyFor(head),min=minWidth(head);
  const handle=document.createElement('span');
  handle.dataset.pnColumnResize=key;
  handle.tabIndex=0;handle.setAttribute('role','separator');handle.setAttribute('aria-orientation','vertical');
  handle.setAttribute('aria-label','ปรับความกว้าง '+(head.querySelector('button')?.textContent??head.textContent).trim());
  handle.setAttribute('aria-valuemin',String(min));handle.setAttribute('aria-valuemax',String(maxWidth));
  handles.set(head,handle);
  handle.onfocus=()=>announce(head,handle);
  const adjusted=(base,width)=>({...base,[key]:Math.max(min,Math.min(maxWidth,Math.round(width)))});
  const commit=value=>{persist(value);apply(value);reset.disabled=false;};
  let drag;
  handle.onpointerdown=event=>{
   if(event.button!==0||!desktop.matches)return;
   event.preventDefault();handle.focus({preventScroll:true});handle.setPointerCapture(event.pointerId);
   drag={id:event.pointerId,startX:event.clientX,base:saved??measure(),next:null};
  };
  handle.onpointermove=event=>{
   if(drag?.id!==event.pointerId)return;
   const delta=event.clientX-drag.startX;
   if(!delta&&!drag.next)return;
   drag.next=adjusted(drag.base,drag.base[key]+delta);
   apply(drag.next);
  };
  handle.onpointerup=event=>{
   if(drag?.id!==event.pointerId)return;
   const next=drag.next;drag=null;
   if(next)commit(next);
  };
  const cancel=()=>{if(drag){drag=null;apply(saved);}};
  handle.onpointercancel=cancel;handle.onlostpointercapture=cancel;
  handle.onkeydown=event=>{
   if(!desktop.matches||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
   event.preventDefault();const base=saved??measure();
   const next=event.key==='Home'?min:event.key==='End'?maxWidth:base[key]+(event.key==='ArrowRight'?1:-1)*(event.shiftKey?32:8);
   commit(adjusted(base,next));
  };
  head.append(handle);
 }
 apply(saved);
}
