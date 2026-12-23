// Page module: /projects (/pn-weekly/projects)
export const createProjectsPage = getBindings => ctx => {
 const { esc } = getBindings();
 const {
  state, query, header, periodBar, registryVisibleRecords,
  registrySummary, registryTable, fileOperationsMenu, importResultCard, sharedFilterSection, sharedRegistryRows, miniIcon
 } = ctx;
 const rows = registryVisibleRecords();
 return header('ทะเบียนสัญญา', 'บริหารทะเบียนสัญญา วงเงิน และสถานะการดำเนินงาน', `${fileOperationsMenu('registry')}<button type="button" class="btn primary pn-management-action" data-action="new-project" data-ref-visible="true" title="เพิ่มสัญญา">${miniIcon('add')}<span>เพิ่มสัญญา</span></button>`)
  + importResultCard(state, 'contractRegistry')
  + `<div class="registry-ribbon-host">${periodBar(false)}${registrySummary(sharedRegistryRows(rows))}</div>`
  + sharedFilterSection()
  + `<div class="card registry-panel-shell"><div class="registry-control-tools"><input id="registry-search" class="search" type="search" aria-label="ค้นหาทะเบียน" placeholder="ค้นหา ID Code เลขสัญญา ชื่องาน ผู้รับจ้าง (กด /)" value="${esc(query)}"><div id="registry-control-tools"></div></div>${registryTable(rows)}</div>`;
};

// The cold path is loaded only when a registry action needs it.
export async function executeRegistryHardDelete({cloud,targetIds,revision,bulk,refreshText,isCurrent}){
 const unknown='ยังตรวจยืนยันผลการลบไม่ได้ กรุณาโหลดข้อมูลล่าสุดก่อนทำรายการซ้ำ';
 if(!isCurrent())throw Error(refreshText);
 let fresh;
 try{fresh=await cloud.loadFullCloud();}catch{throw Error(refreshText);}
 if(!isCurrent()||fresh?.revision!==revision||
    !Array.isArray(fresh.contractRegistry)||targetIds.some(id=>!fresh.contractRegistry.some(r=>r.id===id&&!r.deletedAt)))
  throw Error(refreshText);
 const linkedIds=fresh.contractRegistry.filter(r=>targetIds.includes(r.id)).map(r=>r.projectId).filter(Boolean);
 let receipt;
 try{receipt=await cloud.deleteRegistryHardCloud(targetIds,revision,bulk);}
 catch(err){
  if(err.code==='PGRST202'||err.code==='42883'||err.status===404)throw Error('ฐานข้อมูลยังไม่รองรับการลบถาวร จึงไม่ได้ลบหรือซ่อนรายการ');
  if(err.code==='23503')throw Error('สัญญาที่เลือกยังมีข้อมูลเชื่อมโยงหรือประวัติอ้างอิง จึงไม่ได้ลบรายการใด');
  if(err.code==='40001'||err.code==='P0002')throw Error(refreshText);
  throw Error(unknown);
 }
 if(receipt?.status!=='deleted'||receipt.revision!==revision+targetIds.length||
    (bulk?receipt.count!==targetIds.length:receipt.registryId!==targetIds[0]))throw Error(unknown);
 let verified;
 try{verified=await cloud.loadFullCloud();}catch{throw Error(unknown);}
 if(!isCurrent()||!Number.isSafeInteger(verified?.revision)||verified.revision<receipt.revision||
    !Array.isArray(verified.contractRegistry)||verified.contractRegistry.some(r=>targetIds.includes(r.id))||
    !Array.isArray(verified.projects)||verified.projects.some(p=>linkedIds.includes(p.id)||targetIds.includes(p.registryId)))
  throw Error(unknown);
 return verified;
}
