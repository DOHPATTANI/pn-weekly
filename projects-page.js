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
  + `<details id="registry-browse" class="panel"><summary>ดูทะเบียนต่างปีหรือกลุ่มงบเฉพาะหน้านี้</summary><p class="sub">สำหรับดูข้อมูล ไม่เปลี่ยนแถบหัว รายการแก้ไข หรืองานส่งออกด้านล่าง</p><div class="form-grid" data-registry-browse-fields></div><p role="status" class="sub"></p><div data-registry-browse-results></div></details>`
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

// Independent read-only scope; no projection is passed to the operational registry.
export function createRegistryBrowse(){
 const local={year:'follow',funding:'follow',open:false},inflight=new Set(),cap=8,perPage=25,rowCap=5000;
 return function bindRegistryBrowse({pane,current,read,onConfigChange,mountNativeSmartChoice,esc}){
  if(!pane||local.pane===pane)return;
  local.dispose?.();local.pane=pane;
  const {state,year,funding,connection}=current(),revision=state.revision;if(local.blockedState!==state)local.blockedState=null;
  const years=[...new Set(state.years.filter(Number.isSafeInteger))].sort((a,b)=>b-a);
  const groups=new Map(state.fundingSources.filter(g=>g.id&&!['follow','all'].includes(g.id)).map(g=>[g.id,g.name]));
  const output=pane.querySelector('[data-registry-browse-results]'),status=pane.querySelector('[role=status]'),fields=pane.querySelector('[data-registry-browse-fields]');
  const axes=[['year','ปีงบประมาณ','ทุกปีงบประมาณ',years.map(y=>[y,y])],['funding','กลุ่มงบ','ทุกกลุ่มงบ',[...groups]]];
  fields.innerHTML=axes.map(([axis,label,all,items])=>'<label class="field">'+label+'<select id="registry-browse-native-'+axis+'">'+[['follow','ตามแถบหัว'],['all',all],...items].map(([id,name])=>'<option value="'+esc(id)+'" '+(String(id)===local[axis]?'selected':'')+'>'+esc(name)+'</option>').join('')+'</select></label>').join('');
  const handles=axes.map(([axis,label])=>{const el=fields.querySelector('#registry-browse-native-'+axis);el.onchange=()=>{local[axis]=el.value;local.page=1;refresh();};return mountNativeSmartChoice(el,'registry-browse-'+axis,label);});
  let token=0;
  const isCurrent=t=>{const now=current();return token===t&&pane.isConnected&&pane.open&&now.view==='projects'&&now.connection===connection&&now.state===state&&now.state.revision===revision&&now.year===year&&now.funding===funding;};
  const paint=records=>{
   status.textContent=records.length?'ข้อมูลต่างขอบเขตสำหรับดูเท่านั้น · '+records.length+' รายการ':'ไม่พบรายการในขอบเขตนี้';
   if(!records.length)return;
   const pages=Math.ceil(records.length/perPage),page=local.page=Math.max(1,Math.min(pages,local.page||1));
   output.innerHTML='<div class="table-scroll"><table aria-label="ทะเบียนสัญญาแบบดูอย่างเดียว" data-table-owner="registry-browse" data-own-row-details><thead><tr><th scope="col">ปีงบ</th><th scope="col">กลุ่มงบ</th><th scope="col">เลขสัญญา</th><th scope="col">ชื่องาน</th></tr></thead><tbody>'+records.slice((page-1)*perPage,page*perPage).map(r=>'<tr><td>'+r.year+'</td><td>'+esc(groups.get(r.funding))+'</td><td>'+esc(r.contract||'—')+'</td><td>'+esc(r.title||'—')+'</td></tr>').join('')+'</tbody></table></div>'+(pages>1?'<div class="actions"><button type="button" class="btn" data-registry-browse-page="-1" '+(page===1?'disabled':'')+'>หน้าก่อน</button><span>หน้า '+page+' / '+pages+'</span><button type="button" class="btn" data-registry-browse-page="1" '+(page===pages?'disabled':'')+'>หน้าถัดไป</button></div>':'');
   output.querySelectorAll('[data-registry-browse-page]').forEach(el=>el.onclick=()=>{const delta=el.dataset.registryBrowsePage;local.page+=Number(delta);paint(records);(output.querySelector('[data-registry-browse-page="'+delta+'"]:enabled')||output.querySelector('[data-registry-browse-page]:enabled'))?.focus();});
  };

 async function readBoundedRegistryScope(key,scope,connection,owner,state,alive){
  while(alive()){
   const old=[...inflight].find(p=>p.connection===connection&&p.key===key);
   if(old?.owner===owner&&old.state===state)return old.promise;
   if(old){await old.promise.catch(()=>{});continue;}
   if(inflight.size>=2){await Promise.race([...inflight].map(p=>p.promise.catch(()=>{})));continue;}
   const item={connection,key,owner,state,promise:read(scope)};
   inflight.add(item);try{return await item.promise;}finally{inflight.delete(item);}
  }
 }
  async function refresh(){
   const t=++token;output.replaceChildren();status.textContent='';
   if(!isCurrent(t)||local.blockedState===state){if(current().connection!==connection||local.blockedState===state)status.textContent='เปลี่ยนแหล่งข้อมูลแล้ว กรุณารอให้ข้อมูลใหม่โหลดเสร็จ';return;}
   const yy=local.year==='all'?years:[local.year==='follow'?year:Number(local.year)],ff=local.funding==='all'?[...groups.keys()]:[local.funding==='follow'?funding:local.funding],count=yy.length*ff.length;
   if(count>cap){status.textContent='ขอบเขตมี '+count+' ชุดข้อมูล เลือกปีหรือกลุ่มงบให้เหลือไม่เกิน '+cap+' ชุด';return;}
   if(!count||yy.some(y=>!years.includes(y))||ff.some(f=>!groups.has(f))){status.textContent='ไม่พบปีหรือกลุ่มงบที่เลือก';return;}
   if(count===1&&yy[0]===year&&ff[0]===funding){status.textContent='กำลังแสดงข้อมูลตามแถบหัวในทะเบียนด้านล่าง';return;}
   if(!connection||!navigator.onLine||!current().cloudMode){status.textContent='ต้องเชื่อมต่อเพื่อดูข้อมูลนอกแถบหัว';return;}
   if(!current().workspaceReady||!Number.isSafeInteger(revision)){status.textContent='ยังไม่ยืนยันข้อมูลของแหล่งนี้ กรุณาโหลดข้อมูลล่าสุด';return;}
   const scopes=yy.flatMap(y=>ff.map(f=>({year:y,funding:f}))),key=JSON.stringify([revision,scopes]);
   if(local.basket?.connection===connection&&local.basket.state===state&&local.basket.key===key){paint(local.basket.records);return;}
   let index=0,failed=false;const records=[],ids=new Set();
   const owner=local.owner??=Symbol(),alive=()=>current().workspaceReady&&navigator.onLine&&isCurrent(t)&&!failed;
   async function worker(){
    while(alive()&&index<scopes.length){
     const scope=scopes[index++],k=JSON.stringify([revision,scope]);
     try{
      const doc=await readBoundedRegistryScope(k,scope,connection,owner,state,alive);
      if(!alive())return;
      if(doc?.revision!==revision||doc.loadedScope?.year!==scope.year||doc.loadedScope.funding!==scope.funding||!Array.isArray(doc.contractRegistry)||doc.contractRegistry.length>rowCap)throw Error('scope');
      for(const r of doc.contractRegistry){
       if(!r||r.year!==scope.year||(r.funding||'DOH')!==scope.funding||typeof r.id!=='string'||!r.id||ids.has(r.id))throw Error('row');
       ids.add(r.id);if(ids.size>rowCap)throw Error('rows');
       if(!r.deletedAt)records.push({year:r.year,funding:scope.funding,contract:String(r.contract||''),title:String(r.title||'')});
      }
     }catch{
      failed=true;if(isCurrent(t)){status.textContent='ตรวจข้อมูลครบทุกขอบเขตไม่ได้ กรุณาโหลดหน้าล่าสุดหรือลองใหม่';const button=document.createElement('button');button.type='button';button.className='btn';button.textContent='ลองอีกครั้ง';button.onclick=refresh;output.replaceChildren(button);}return;
     }
    }
   }
   status.textContent='กำลังตรวจข้อมูล '+count+' ชุด';
   await Promise.all([worker(),worker()]);
   if(alive()){records.sort((a,b)=>b.year-a.year||a.funding.localeCompare(b.funding)||a.contract.localeCompare(b.contract,'th',{numeric:true}));local.basket={connection,state,key,records};paint(records);}
  }
  pane.open=local.open;pane.ontoggle=()=>{if(pane.open!==local.open){local.open=pane.open;refresh();}};
  const invalidate=message=>{++token;local.basket=null;local.owner=Symbol();output.replaceChildren();status.textContent=message;};
  const disconnect=onConfigChange(()=>{local.blockedState=current().state;invalidate('เปลี่ยนแหล่งข้อมูลแล้ว กรุณารอให้ข้อมูลใหม่โหลดเสร็จ');});
  const offline=()=>invalidate('ต้องเชื่อมต่อเพื่อดูข้อมูลนอกแถบหัว');
  window.addEventListener('offline',offline);
  local.dispose=()=>{++token;disconnect();window.removeEventListener('offline',offline);handles.forEach(handle=>handle?.dispose());};
  if(pane.open)refresh();
 };
}
// Registry table and budget summary rendering; edits, data and paging ownership stay in the shell.
export function createProjectsRenderers(getBindings){
 function context(){
 const {registryVisibleRecords,financialSummary,budgetFilter,esc,money,state,assignmentDetails,registryCurrent,fmt,effectiveEnd,dataChangeBadge,registryExpired,latestContractEntry,view,sharedRegistryRows,advancedFilterMatch,registryFilter,query,personnelNames,registryColumnDefinitions,registrySort,compareTableValues,tableSize,getPage,setPage,sortHead,funding,year,iconButton}=getBindings();
const catalogNames=rows=>new Map((rows||[]).filter(row=>!row.archived&&!row.deletedAt).map(row=>[row.id,row.name]));
const budgets=catalogNames(state.budgetAccounts),codes=catalogNames(state.workCodes),jobs=catalogNames(state.workNames);
const currentLabel=(r,lookup,id,recorded,label)=>{const value=id&&lookup.get(id);return !r.deletedAt&&!r.archived&&value&&value!==recorded?`<div class="muted">${esc(label)}: ${esc(value)}</div>`:'';};
function registrySummary(rows){const records=rows||registryVisibleRecords(),groups=new Map();for(const r of records){const key=r.budgetAccount||'ยังไม่ระบุ';if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);}return `<section class="register-summary registry-bento-summary" aria-label="สรุปตามบัญชีงบประมาณ"><div class="summary-items budget-summary-grid">${[['',records],...[...groups].sort(([a],[b])=>a.localeCompare(b,'th'))].map(([key,list])=>{const f=financialSummary(list);return `<button type="button" class="summary-count budget-summary-card ${budgetFilter===key?'selected':''}" data-budget-filter="${esc(key)}" aria-pressed="${budgetFilter===key}"><span class="budget-card-label">${esc(key||'ทุกบัญชีงบประมาณ')}</span><strong>${list.length}<small> สัญญา</small></strong><span class="sub">วงเงิน ${money(f.contractValue)} บาท</span><span class="sub">เบิกจ่ายจริง ${f.known?money(f.actualCost):'ยังไม่ระบุ'}</span>${f.missing?`<span class="sub budget-missing-note">ยังขาดข้อมูล ${f.missing} รายการ</span>`:''}</button>`;}).join('')}</div></section>`;}
function registryColumnValue(r,key){const segments=r.segments||[];switch(key){case'sourceId':return r.sourceId||'';case'contract':return r.contract||'';case'title':return[r.workCode,r.title].filter(Boolean).join(' ');case'workType':return state.workTypes.find(x=>x.id===r.workTypeId)?.name||'';case'budgetAccount':return r.budgetAccount||'';case'contractValue':return Number(r.contractValue)||0;case'actualCost':return r.actualCost===''||r.actualCost==null?'':Number(r.actualCost);case'contractorName':return r.contractorName||r.contractorRaw||'';case'highway':return segments.map(x=>[x.highway||x.roadNo,x.controlSection||x.control].filter(Boolean).join(' / ')).join('\n');case'committee':return assignmentDetails(state,r,'inspection').map(x=>x.name+(x.duty?' ('+x.duty+')':'')).join('\n');case'supervisor':return assignmentDetails(state,r,'supervision').map(x=>x.name+(x.duty?' ('+x.duty+')':'')).join('\n');case'progress':return Number(registryCurrent(state,r).currentActual)||0;case'handover':return[r.deliveryDate?`ส่งมอบ ${fmt(r.deliveryDate)}`:'',r.acceptanceDate?`ตรวจรับ ${fmt(r.acceptanceDate)}`:''].filter(Boolean).join(', ');case'payment':return r.finalPaymentDate?`เบิกจ่ายแล้ว ${fmt(r.finalPaymentDate)}`:r.payment||'ยังไม่ระบุ';case'duration':return[r.start&&r.end?`${fmt(r.start)} – ${fmt(effectiveEnd(r))}`:'',r.duration?`(${r.duration} วัน)`:''].filter(Boolean).join(' ');case'details':return[r.quantity!==''&&r.quantity!=null?`${r.quantity} ${r.unit||''}`.trim():'',r.note||r.notes||''].filter(Boolean).join(', ');default:return'';}}
function registryColumnCell(r,key,value){if(key==='sourceId')return `<td class="source-code">${esc(value||'–')}</td>`;if(key==='contract')return `<td><strong>${esc(r.contract||'–')}</strong><div>${dataChangeBadge(r)}${registryExpired(state,r)?'<span class="pill warn">หมดอายุสัญญาแล้ว</span>':''}</div></td>`;if(key==='title')return `<td class="registry-job"><strong><span class="work-code">${esc(r.workCode||'–')}</span> ${esc(r.title)}</strong>${currentLabel(r,codes,r.workCodeId,r.workCode,'รหัสงานปัจจุบัน')}${currentLabel(r,jobs,r.workNameId,r.title,'ชื่อในบัญชีกลาง')}${currentLabel(r,budgets,r.budgetAccountId,r.budgetAccount,'บัญชีกลางปัจจุบัน')}${latestContractEntry(state,r)?.entry?`<div class="progress registry-latest-progress" aria-label="ผลงานล่าสุด"><div class="track"><span style="width:${Math.max(0,Math.min(100,Number(registryCurrent(state,r).currentActual)||0))}%"></span></div><small>ผลงานล่าสุด ${Number(registryCurrent(state,r).currentActual||0).toFixed(2)}%</small></div>`:'<small class="sub">ยังไม่มีข้อมูลผลงาน</small>'}</td>`;if(['contractValue','actualCost'].includes(key))return `<td class="num">${value===''?'ยังไม่ระบุ':Number(value).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2})}</td>`;if(key==='progress')return `<td><div class="progress"><div class="track"><span style="width:${Math.max(0,Math.min(100,Number(value)||0))}%"></span></div>${Number(value||0).toFixed(2)}%</div></td>`;if(['committee','supervisor'].includes(key))return `<td>${String(value).split('\n').filter(Boolean).map(x=>`<div class="registry-person">${esc(x)}</div>`).join('')||'–'}</td>`;return `<td>${esc(value||'–')}</td>`;}
function registryTable(all){all||=registryVisibleRecords();const rows=(view==='projects'?sharedRegistryRows(all):all).filter(r=>(view==='projects'||advancedFilterMatch({r}))&&(!registryFilter||(registryFilter==='unmatched'?(r.contractorNeedsReview||!r.contractorId):registryFilter==='expired'?registryExpired(state,r):registryFilter==='ongoing'?(!r.finalPaymentDate&&!r.acceptanceDate&&r.payment!=='เบิกจ่ายแล้ว'):registryFilter==='pay'?(Boolean(r.acceptanceDate)&&!r.finalPaymentDate&&r.payment!=='เบิกจ่ายแล้ว'):registryFilter==='paid'?(Boolean(r.finalPaymentDate)||r.payment==='เบิกจ่ายแล้ว'):true))&&(view==='projects'||!budgetFilter||(r.budgetAccount||'ยังไม่ระบุ')===budgetFilter)&&(view==='projects'||!query||[r.sourceId,r.contract,r.title,r.workCode,r.budgetAccount,r.contractorRaw,r.contractorName,...personnelNames(state,r)].join(' ').toLowerCase().includes(query.toLowerCase())));
 // Read each scoped row's columns once for sort, table metadata and visible cells.
 const columns=new Map(rows.map(r=>[r,registryColumnDefinitions.map(([key])=>registryColumnValue(r,key))]));
 const sortIndex=registryColumnDefinitions.findIndex(([key])=>key===registrySort.key);
 const sortValues=sortIndex<0?new Map(rows.map(r=>[r,registryColumnValue(r,registrySort.key)])):null;
 const sortValue=r=>sortValues?sortValues.get(r):columns.get(r)[sortIndex];
 rows.sort((a,b)=>compareTableValues(sortValue(a),sortValue(b))*registrySort.dir);
 const size=tableSize('registry'),pages=Math.max(1,Math.ceil(rows.length/size));const page=Math.min(getPage(),pages);setPage(page);const prevSvg='<svg class="pn-inline-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',nextSvg='<svg class="pn-inline-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';return `<div class="registry-panel"><div class="table-scroll"><table class="registry-table" data-own-row-details data-table-owner="registry" data-column-values="${esc(JSON.stringify(rows.map(r=>columns.get(r))))}" data-selection-key="registry:${funding}:${year}" data-selection-ids="${esc(JSON.stringify(rows.map(x=>x.id)))}"><thead><tr>${registryColumnDefinitions.map(([key,label])=>sortHead(label,key,'registry',registrySort)).join('')}<th scope="col" class="management-column">จัดการ</th></tr></thead><tbody>${rows.slice((page-1)*size,page*size).map(r=>`<tr data-registry-row="${r.id}" tabindex="0" aria-label="ดูสัญญา ${esc(r.contract)}">${registryColumnDefinitions.map(([key],index)=>registryColumnCell(r,key,columns.get(r)[index])).join('')}<td class="management-column"><div class="row-actions">${iconButton('detail','ดูสัญญา '+r.contract,'data-registry-view',r.id)}${iconButton('edit','แก้ไขสัญญา','data-registry-edit',r.id)}${iconButton('delete','ลบสัญญา','data-registry-delete',r.id)}</div></td></tr>`).join('')||`<tr><td colspan="${registryColumnDefinitions.length+1}" class="empty">ไม่มีสัญญาตามตัวกรองนี้</td></tr>`}</tbody></table></div><div class="table-foot"><span>หน้า ${page} / ${pages}</span><div class="actions"><button type="button" class="btn" data-registry-page="${page-1}" ${page<=1?'disabled':''}>${prevSvg}<span>ก่อนหน้า</span></button><button type="button" class="btn" data-registry-page="${page+1}" ${page>=pages?'disabled':''}><span>ถัดไป</span>${nextSvg}</button></div></div></div>`;}
 return {table:registryTable,summary:registrySummary};
 }
 return {table:rows=>context().table(rows),summary:rows=>context().summary(rows)};
}
