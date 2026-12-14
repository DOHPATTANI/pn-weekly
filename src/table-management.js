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
