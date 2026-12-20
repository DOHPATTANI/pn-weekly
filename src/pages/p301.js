// Page module: /p301 (/pn-weekly/p301)
const P301_ALL_FUNDING=":all:";
const P301_PREVIEW_GROUP_LIMIT=4;
export const createP301Page = getBindings => ctx => {
 const { esc, fmt, p301Record, p301WorkflowStatus, p301MatchesFilteredRecord, registryRecords, renderReferenceMetrics, selectP301ReferenceMetrics } = getBindings();
 const {
  state, year, funding, p301Filter, p301Query,
  getPage, setPage, header, periodBar, advancedFilterMatch, tableSize, miniIcon, selectField
 } = ctx;
 const records = registryRecords(state, year, funding).map(r => ({ r, data: p301Record(state, r) }));
 const filters = {p301Filter,p301Query,advancedFilterMatch,p301WorkflowStatus};
 const shown = records.filter(item => p301MatchesFilteredRecord(item, filters));
 const size = tableSize('p301');
 const maxPages = Math.max(1, Math.ceil(shown.length / size));
 const currentPage = Math.min(getPage(), maxPages);
 setPage(currentPage);
 const metrics = selectP301ReferenceMetrics(records).map(item => ({ ...item, active: p301Filter === item.filterKey }));
 const summaryMetrics = renderReferenceMetrics(metrics, 'p301');

 return header('ทะเบียนคุมทรัพย์สิน', 'จัดการทะเบียนคุมทรัพย์สินและข้อมูลประกอบ', `<button type="button" class="btn pn-management-action" id="p301-preview-all" data-ref-visible="true">${miniIcon('eye')}<span>ตัวอย่างรายงาน พ.3-01</span></button><button type="button" class="btn primary pn-management-action" id="p301-year-export" data-ref-visible="true">${miniIcon('export')}<span>PDF รวมทุกปี</span></button><button type="button" class="btn pn-management-action" id="p301-defaults">${miniIcon('edit')}<span>ตั้งค่าแบบฟอร์ม</span></button><button type="button" class="btn pn-management-action" id="p301-routes">${miniIcon('open')}<span>ประวัติทรัพย์สิน</span></button>`)
  + `<section class="card p301-scope">${periodBar(false)}<p class="hint">ข้อมูลจากทะเบียนสัญญา เริ่มคิดค่าเสื่อมจากวันตรวจรับงาน และใช้มูลค่าจากยอดเบิกจ่ายรวมโครงการ</p></section>`
  + `<details class="card" id="p301-scope-preview"><summary>ดูทะเบียน พ.3-01 แยกตามปีและกลุ่มงบ</summary><p class="hint">ดูอย่างเดียว ตัวเลือกนี้ไม่เปลี่ยนแถบหัว รายการหลัก หรือเอกสารทางการ</p><div class="form-grid">${selectField('ปีงบประมาณ','p301PreviewYear',[{value:'',label:'ตามแถบหัว: '+year},{value:'all',label:'ทุกปีงบประมาณ'},...state.years.map(y=>({value:String(y),label:String(y)}))],'')}${selectField('กลุ่มงบ','p301PreviewFunding',[{value:'',label:'ตามแถบหัว: '+(state.fundingSources.find(x=>x.id===funding)?.name||funding)},...(!state.fundingSources.some(x=>x.id===P301_ALL_FUNDING)?[{value:P301_ALL_FUNDING,label:'ทุกกลุ่มงบ'}]:[]),...state.fundingSources.map(x=>({value:x.id,label:x.name}))],'')}</div><p data-p301-scope-status role="status" aria-live="polite"></p><div data-p301-scope-result></div></details>`
  + summaryMetrics
  + `<section class="card p301-register"><div class="p301-table-tools"><input id="p301-search" class="search" placeholder="ค้นหาเลขสัญญา ชื่องาน รหัสงาน หรือผู้รับจ้าง (กด /)" aria-label="ค้นหาทะเบียนคุมทรัพย์สิน" value="${esc(p301Query)}"><button type="button" class="p301-stat reference-all-assets ${p301Filter === 'all' ? 'active' : ''}" data-p301-filter="all" aria-pressed="${p301Filter === 'all'}">สถานะ พ.3-01: ทั้งหมด (${records.length})</button></div><div class="table-scroll"><table class="p301-table" data-table-owner="p301" data-selection-key="p301:${funding}:${year}" data-selection-ids="${esc(JSON.stringify(shown.map(x => x.r.id)))}"><thead><tr>${['เลขสัญญา', 'ชื่องาน / สายทาง', 'รหัสงาน / ประเภทสินทรัพย์', 'วันที่เริ่มคิดค่าเสื่อม', 'มูลค่าทรัพย์สิน', 'อายุ / อัตราต่อปี', 'สถานะ พ.3-01', 'จัดการ'].map(x => '<th>' + x + '</th>').join('')}</tr></thead><tbody>${shown.slice((currentPage - 1) * size, currentPage * size).map(({ r, data: d }) => `<tr data-select-id="${esc(r.id)}"><td><strong class="contract-link">${esc(r.contract)}</strong></td><td class="p301-job"><strong>${esc(r.title)}</strong><small>${esc((r.segments || []).map(x => [x.routeNumber, x.sectionName].filter(Boolean).join(' ')).join('; '))}</small></td><td>${r.funding==='PROVINCE'?'<span data-p301-effective-code>'+esc(d.workCode||'ยังไม่ได้เลือกรหัส พ.3-01')+'</span>':`<button type="button" class="link" data-p301-rule="${esc(r.workCodeId || '')}">${esc(r.workCode || 'ยังไม่ระบุรหัส')}</button>`}<small>${esc(d.assetCategory || 'ยังไม่กำหนดประเภท')}</small></td><td class="tabular-nums">${d.acquisitionDate ? fmt(d.acquisitionDate) : '–'}</td><td class="num tabular-nums">${Number.isFinite(d.totalCost) && d.totalCost > 0 ? d.totalCost.toLocaleString('th-TH', { minimumFractionDigits: 2 }) : '<span class="p301-no-cost">ยังไม่มียอดเบิกจ่าย</span>'}<small>${esc(d.costSource)}</small></td><td class="tabular-nums">${d.usefulLifeYears ? d.usefulLifeYears + ' ปี (' + d.depreciationRate + '%)' : r.funding==='PROVINCE'&&d.recognitionType!=='expense'?'ยังไม่คำนวณ':'ค่าใช้จ่าย'}</td><td><span class="pill ${d.issues.length ? 'warn' : ''}">${d.status === 'exempt' ? 'รับรู้เป็นค่าใช้จ่าย' : d.confirmed && !d.issues.length ? 'จัดทำแล้ว' : d.status === 'pending' ? 'รอคิดค่าเสื่อม' : d.issues.length ? 'รอตรวจข้อมูล' : 'พร้อมจัดทำ'}</span><small>${esc(d.issues.join(', '))}</small></td><td><div class="p301-row-actions"><button type="button" class="btn pn-management-action" data-p301-edit="${esc(r.id)}">${miniIcon('edit')}<span>ตั้งค่า พ.3-01</span></button><button type="button" class="btn pn-management-action" data-p301-preview="${esc(r.id)}" ${d.status !== 'ready' || d.issues.length ? 'disabled' : ''}>${miniIcon('eye')}<span>ดู / พิมพ์</span></button><button type="button" class="btn pn-management-action" data-p301-export="${esc(r.id)}" ${d.status !== 'ready' || d.issues.length ? 'disabled' : ''}>${miniIcon('export')}<span>Excel</span></button></div></td></tr>`).join('') || '<tr><td colspan="8" class="empty">ไม่พบสัญญา ลองเปลี่ยนกลุ่มงบ ปี หรือคำค้น หรือตรวจข้อมูลในทะเบียนสัญญา</td></tr>'}</tbody></table></div><div class="table-foot"><span>หน้า ${currentPage} / ${maxPages}</span><div class="actions"><button type="button" class="btn" data-page="${currentPage - 1}" ${currentPage === 1 ? 'disabled' : ''}>ก่อนหน้า</button><button type="button" class="btn" data-page="${currentPage + 1}" ${currentPage * size >= shown.length ? 'disabled' : ''}>ถัดไป</button></div></div><p class="hint">หมายเหตุ: รายการที่ยังไม่มียอดเบิกจ่ายจริงยังส่งออก พ.3-01 ไม่ได้ กรุณาตรวจข้อมูลในทะเบียนสัญญาก่อน</p></section>`;
};

/** Render the existing P.3-01 detail from the active snapshot; the shell still owns every action. */
export function createP301Detail(getBindings){
 const actions=row=>[
  ['preview',row.querySelector('[data-p301-preview]')],['export',row.querySelector('[data-p301-export]')],['rule',row.querySelector('[data-p301-rule]')]
 ].filter(([,button])=>button);
 function commands(assetActions){
  const {renderModalAction}=getBindings();
  return assetActions.length?'<section class="record-section"><h3>เอกสารและรหัสงาน พ.3-01</h3><div class="actions">'+assetActions.map(([key,button])=>renderModalAction({preview:'preview',export:'export',rule:'open'}[key],{hook:'data-asset-detail-action',value:key,disabled:button.disabled,label:key==='rule'?"ดูข้อมูลรหัสงาน":button.textContent.trim(),className:'pn-management-action'})).join('')+'</div></section>':'';
 }
 function render(state,reg,assetDetailCommands){
  const {esc,fmt,money,p301Record,registryCurrent,latestContractEntry,rowFactsHTML,renderIconAction,renderModalAction}=getBindings();
  const action=(kind,hook,label)=>renderModalAction(kind,{hook:'data-row-detail-'+hook,label});
  function p301DetailHTML(r){
   const d=p301Record(state,r),current=registryCurrent(state,r),amount=n=>n===null||n===undefined||n===''||!Number.isFinite(Number(n))?'ยังไม่ระบุ':money(n)+' บาท',date=v=>v?fmt(v):'ยังไม่ระบุ',section=(title,items,note='')=>`<section class="record-section"><h3>${title}</h3>${rowFactsHTML(items)}${note}</section>`;
   const expense=d.recognitionType==='expense',status=expense?'รับรู้เป็นค่าใช้จ่าย':d.confirmed&&!d.issues.length?'จัดทำแล้ว':d.status==='pending'?'รอคิดค่าเสื่อม':d.issues.length?'รอตรวจข้อมูล':'พร้อมจัดทำ',basis=d.costSource,paid=Number.isFinite(d.totalCost)&&d.totalCost>0&&r.actualCost!==''&&r.actualCost!=null;
   const routes=(r.segments||[]).map(x=>[x.routeNumber&&'ทล. '+x.routeNumber,x.controlSection,x.sectionName,x.kmStart&&x.kmEnd?'กม. '+x.kmStart+' – '+x.kmEnd:'',x.direction].filter(Boolean).join(' · ')).filter(Boolean);
   return `<header class="record-overview"><div class="record-state"><span class="pill">${esc(status)}</span><span class="pill">${esc(current.currentPayment||'กำลังดำเนินการ')}</span></div><p class="record-contract">เลขสัญญา ${esc(r.contract)}</p><h3 class="record-title">${esc(r.title)}</h3><p class="record-identity">รหัสงาน ${esc(d.registryWorkCode||'ยังไม่ระบุ')} · ปีงบประมาณ ${esc(r.year)}${routes.length?' · '+esc(routes.join(' / ')):''}</p><h4 class="pn-dossier-summary-title">สรุปทะเบียน พ.3-01</h4>${rowFactsHTML([['การรับรู้รายการ',expense?'ค่าใช้จ่าย':'สินทรัพย์'],['มูลค่าทรัพย์สิน',expense?'ไม่ขึ้นทะเบียนสินทรัพย์':paid?amount(d.totalCost):'ยังไม่มียอดเบิกจ่าย'],['เริ่มคิดค่าเสื่อม',expense?'ไม่คิดค่าเสื่อม':date(d.acquisitionDate)]]).replace('record-facts','record-summary')}</header><div class="record-sections">${section('ข้อมูลทะเบียน',[['ประเภทสินทรัพย์',d.assetCategory||'ยังไม่กำหนด'],...(r.funding==='PROVINCE'?[['รหัสงาน พ.3-01',d.workCode||'ยังไม่ได้เลือกรหัส พ.3-01']]:d.workCode!==d.registryWorkCode?[['รหัสค่าเสื่อม',d.workCode]]:[]),['ที่มาของมูลค่า',basis]],d.issues.length?'<p class="hint">'+esc(d.issues.join(' · '))+'</p>':'')}${section('ค่าเสื่อมราคา',[['อายุ / อัตราต่อปี',expense?'ไม่คิดค่าเสื่อม':d.usefulLifeYears?d.usefulLifeYears+' ปี / '+d.depreciationRate+'%':'ยังไม่ระบุ']])}${section('สัญญาอ้างอิง',[['วงเงินสัญญา',amount(r.contractValue)],['ผลงานสะสมล่าสุด',latestContractEntry(state,r)||r.sourceActual!=null&&r.sourceActual!==''||r.actual!=null&&r.actual!==''?current.currentActual+'%':'ยังไม่ระบุ'],['สิ้นสุดสัญญาปัจจุบัน',date(r.end)]],'<p class="hint">วงเงินสัญญาไม่ใช่มูลค่าที่ใช้ขึ้นทะเบียนทรัพย์สิน</p>'+renderIconAction('open','data-open-asset-contract',undefined,{label:'รายละเอียดสัญญาอ้างอิง',text:'รายละเอียดสัญญาอ้างอิง'})+'')}</div>`;
  }
  return `<article class="row-detail pn-grouped-dossier">${p301DetailHTML(reg)}${assetDetailCommands}<p class="hint">การลบมีผลกับสัญญาต้นทาง ไม่ใช่เฉพาะรายการ พ.3-01</p><div class="dialog-actions record-actions">${action('delete','delete','ลบสัญญา')}${action('close','close','ปิดหน้าต่าง')}${action('edit','edit','ตั้งค่า พ.3-01')}</div></article>`;
 }
 return {actions,commands,render};
}

/** The preview is a separate read surface. Workspace, reports and canonical actions remain shell-owned. */
export function createP301ScopePreview(getBindings){
 let yearChoice='',fundingChoice='',open=false,sequence=0,cache;
 const pendingReads=new Set();
 return root=>{
  if(!root)return;
  const {esc,p301Record,p301WorkflowStatus,mountNativeSmartChoice,scopeContext,readP301Preview}=getBindings();
  const fields=root.querySelectorAll('select'),[year,funding]=fields,output=root.querySelector('[data-p301-scope-result]'),status=root.querySelector('[data-p301-scope-status]');
  if([...year.options].some(o=>o.value===yearChoice))year.value=yearChoice;else yearChoice='';
  if([...funding.options].some(o=>o.value===fundingChoice))funding.value=fundingChoice;else fundingChoice='';
  mountNativeSmartChoice(year,'p301-preview-year','ปีงบประมาณ');
  mountNativeSmartChoice(funding,'p301-preview-funding','กลุ่มงบ');
  async function readBounded(group,connection,mayRead){
   while(mayRead()){
    const existing=[...pendingReads].find(item=>item.group===group&&item.connection===connection);
    if(existing)return existing.promise;
    if(pendingReads.size<2){
     const item={group,connection,promise:readP301Preview(group)};
     pendingReads.add(item);
     try{return await item.promise;}finally{pendingReads.delete(item);}
    }
    await Promise.race([...pendingReads].map(item=>item.promise.catch(()=>{})));
   }
   return null;
  }
  const renderRows=(scope,documents)=>{
   const labels={exempt:'รับรู้เป็นค่าใช้จ่าย',done:'จัดทำแล้ว',ready:'พร้อมจัดทำ',pending:'รอตรวจข้อมูล'};
   const groupName=id=>scope.header.state.fundingSources.find(f=>f.id===id)?.name||id;
   const rows=documents.flatMap(data=>(data.contractRegistry||[]).filter(r=>!r.deletedAt&&(scope.all||(r.funding||'DOH')===scope.funding)&&(scope.year==='all'||String(r.year)===scope.year)).map(r=>({r,data})))
    .sort((a,b)=>Number(b.r.year)-Number(a.r.year)||String(a.r.contract).localeCompare(String(b.r.contract),'th',{numeric:true}));
   status.textContent=(scope.year==='all'?'ทุกปีงบประมาณ':'ปีงบประมาณ '+scope.year)+' · '+(scope.all?'ทุกกลุ่มงบ':groupName(scope.funding))+' · '+rows.length+' รายการ';
   if(!rows.length){output.textContent='ไม่พบรายการในขอบเขตที่เลือก';return;}
   let page=0;
   const paint=()=>{
    output.innerHTML=`<div class="table-scroll"><table data-table-owner="p301-scope-preview" data-own-row-details aria-label="ทะเบียน พ.3-01 แบบดูอย่างเดียว"><thead><tr><th scope="col">ปีงบประมาณ</th><th scope="col">กลุ่มงบ</th><th scope="col">เลขสัญญา</th><th scope="col">ชื่องาน</th><th scope="col">สถานะ พ.3-01</th></tr></thead><tbody>${rows.slice(25*page,25*page+25).map(({r,data})=>`<tr><td>${esc(r.year)}</td><td>${esc(groupName(r.funding||'DOH'))}</td><td>${esc(r.contract||'–')}</td><td>${esc(r.title||'–')}</td><td>${labels[p301WorkflowStatus(p301Record(data,r))]}</td></tr>`).join('')}</tbody></table></div>${rows.length>25?`<div class="table-foot"><span>หน้า ${page+1} / ${Math.ceil(rows.length/25)}</span><div class="actions"><button class="btn" type="button" data-preview-dir="-1" ${page===0?'disabled':''}>ก่อนหน้า</button><button class="btn" type="button" data-preview-dir="1" ${(page+1)*25>=rows.length?'disabled':''}>ถัดไป</button></div></div>`:''}`;
    output.querySelectorAll('[data-preview-dir]').forEach(button=>{button.onclick=()=>{page+=Number(button.dataset.previewDir);paint();output.querySelector('[data-preview-dir="'+button.dataset.previewDir+'"]:not(:disabled)')?.focus();};});
   };
   paint();
  };
  async function update(){
   const request=++sequence,header=scopeContext(),scope={header,year:year.value||String(header.year),funding:funding.value||header.funding};
   scope.all=funding.value===P301_ALL_FUNDING&&!header.state.fundingSources.some(group=>group.id===P301_ALL_FUNDING);
   const baseRevision=header.state.revision;
   const current=()=>{const h=scopeContext();return request===sequence&&root.isConnected&&root.open&&h.view==='p301'&&h.year===header.year&&h.funding===header.funding&&h.connection===header.connection&&h.state===header.state&&h.state.revision===baseRevision;};
   if(!current())return;
   output.replaceChildren();
   if(scope.year===String(header.year)&&scope.funding===header.funding){renderRows(scope,[header.state]);return;}
   if(!header.online){status.textContent='ออฟไลน์: ดูได้เฉพาะปีและกลุ่มงบในแถบหัว';return;}
   if(!header.workspaceReady){status.textContent='ยังไม่ยืนยันข้อมูลของแหล่งนี้ กรุณาโหลดข้อมูลล่าสุด';return;}
   const groups=scope.all?header.state.fundingSources.map(group=>group.id):[scope.funding],key=JSON.stringify(groups);
   if(scope.all&&(!groups.length||groups.length>P301_PREVIEW_GROUP_LIMIT||new Set(groups).size!==groups.length||groups.some(group=>typeof group!=='string'||!group.trim()||group.length>128||group===P301_ALL_FUNDING))){
    status.textContent='ยังดูพร้อมกันทุกกลุ่มงบไม่ได้ กรุณาเลือกทีละกลุ่ม';return;
   }
   status.textContent='กำลังโหลดข้อมูลสำหรับดูอย่างเดียว…';
   try{
    let documents=cache?.connection===header.connection&&cache.baseRevision===baseRevision&&cache.key===key&&cache.all===scope.all?cache.documents:null;
    if(!documents){
     documents=[];let received=0;
     for(let i=0;i<groups.length;i+=2){
      const batch=await Promise.all(groups.slice(i,i+2).map(group=>readBounded(group,header.connection,()=>current()&&scopeContext().workspaceReady&&scopeContext().online)));
      if(!current()||!scopeContext().workspaceReady)return;
      if(!scopeContext().online){status.textContent='ออฟไลน์: ดูได้เฉพาะปีและกลุ่มงบในแถบหัว';return;}
      for(const [offset,data] of batch.entries()){
       const group=groups[i+offset];
       // An all-groups result is complete only against the same revision as its header catalogue.
       if(data?.activeFunding!==group||!Number.isSafeInteger(data.revision)||(scope.all?data.revision!==baseRevision:data.revision<baseRevision)||!Array.isArray(data.contractRegistry)||!Array.isArray(data.contractors)||!Array.isArray(data.workCodes)||!data.settings?.p301||data.contractRegistry.some(r=>!r||(r.funding||'DOH')!==group))throw Error('scope mismatch');
       received+=data.contractRegistry.length;if(scope.all&&received>5000)throw Error('aggregate cap');
       documents.push(data);
      }
     }
    }
    if(scope.all){
     const ids=documents.flatMap(data=>data.contractRegistry.map(r=>r.id));
     if(ids.some(id=>typeof id!=='string'||!id)||new Set(ids).size!==ids.length)throw Error('unverified aggregate');
    }
    cache={connection:header.connection,baseRevision,key,all:scope.all,documents};
    renderRows(scope,documents);
   }catch{if(current()){status.textContent=scope.all?'ยังยืนยันข้อมูลครบทุกกลุ่มงบไม่ได้ กรุณาโหลดหน้าล่าสุดหรือเลือกทีละกลุ่ม':'ตรวจข้อมูลสำหรับขอบเขตนี้ไม่ได้';const retry=document.createElement('button');retry.type='button';retry.className='btn';retry.textContent='ลองโหลดอีกครั้ง';retry.onclick=update;output.replaceChildren(retry);}}
  }
  year.onchange=()=>{yearChoice=year.value;void update();};
  funding.onchange=()=>{fundingChoice=funding.value;void update();};
  root.ontoggle=()=>{open=root.open;if(open)void update();else sequence++;};
  if(open)root.open=true;
 };
}
