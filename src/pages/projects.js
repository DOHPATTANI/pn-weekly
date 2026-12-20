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
