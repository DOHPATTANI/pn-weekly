const PN_PAVEMENT_FORM_ENABLED = true;
// Choice labels read from the Roadnet3 primary/parallel-road editor, 0042/0201.
const PN_ROADNET_SURFACES=['Conc.','AC.','Mod AC.','Cold Mix','Micro Seal','Slurry Seal','Cape Seal','DST.','SST.','P.M.','Un Std.PM.','SA','Para Seal','Un P.M. Road'];
const PN_ROADNET_MEDIANS=['เกาะกลางแบบสี','เกาะกลางแบบดินถมยกขึ้น','เกาะกลางแบบร่อง','อุปกรณ์กั้นกลางถนน(แบริเออร์)','อุปกรณ์กั้นกลางถนน(การ์ดเรล)','ไม่มีเกาะกลาง'];
const PN_ROADNET_MISSIONS=['ทางบำรุง','ทางก่อสร้าง','ทางรักษาสภาพ'];
const PN_ROADNET_ROAD_TYPES=['ทางหลัก','ทางขนาน'];
const PN_ROADNET_PROVINCES='กระบี่ กรุงเทพมหานคร กาญจนบุรี กาฬสินธุ์ กำแพงเพชร ขอนแก่น จันทบุรี ฉะเชิงเทรา ชลบุรี ชัยนาท ชัยภูมิ ชุมพร เชียงราย เชียงใหม่ ตรัง ตราด ตาก นครนายก นครปฐม นครพนม นครราชสีมา นครศรีธรรมราช นครสวรรค์ นนทบุรี นราธิวาส น่าน บึงกาฬ บุรีรัมย์ ปทุมธานี ประจวบคีรีขันธ์ ปราจีนบุรี ปัตตานี พระนครศรีอยุธยา พะเยา พังงา พัทลุง พิจิตร พิษณุโลก เพชรบุรี เพชรบูรณ์ แพร่ ภูเก็ต มหาสารคาม มุกดาหาร แม่ฮ่องสอน ยโสธร ยะลา ร้อยเอ็ด ระนอง ระยอง ราชบุรี ลพบุรี ลำปาง ลำพูน เลย ศรีสะเกษ สกลนคร สงขลา สตูล สมุทรปราการ สมุทรสงคราม สมุทรสาคร สระแก้ว สระบุรี สิงห์บุรี สุโขทัย สุพรรณบุรี สุราษฎร์ธานี สุรินทร์ หนองคาย หนองบัวลำภู อ่างทอง อำนาจเจริญ อุดรธานี อุตรดิตถ์ อุทัยธานี อุบลราชธานี'.split(' ');
const PN_ROADNET_PATTANI=Object.fromEntries(Object.entries({
 'กะพ้อ':'กะรุบี ตะโละดือรามัน ปล่องหอย',
 'โคกโพธิ์':'ควนโนรี โคกโพธิ์ ช้างให้ตก ทรายขาว ท่าเรือ ทุ่งพลา นาเกตุ นาประดู่ บางโกระ ปากล่อ ป่าบอน มะกรูด',
 'ทุ่งยางแดง':'ตะโละแมะนา น้ำดำ ปากู พิเทน',
 'ปะนาเระ':'ควน คอกกระบือ ดอน ท่าข้าม ท่าน้ำ บ้านกลาง บ้านนอก บ้านน้ำบ่อ ปะนาเระ พ่อมิ่ง',
 'มายอ':'กระเสาะ กระหวะ เกาะจัน ตรัง ถนน ปะโด ปานัน มายอ ลางา ลุโบะยิไร สะกำ สาคอใต้ สาคอบน',
 'เมืองปัตตานี':'กะมิยอ คลองมานิง จะบังติกอ ตะลุโบะ ตันหยงลุโละ บานา บาราโหม บาราเฮาะ ปะกาฮะรัง ปุยุด รูสะมิแล สะบารัง อาเนาะรู',
 'แม่ลาน':'ป่าไร่ ม่วงเตี้ย แม่ลาน',
 'ไม้แก่น':'ดอนทราย ตะโละไกรทอง ไทรทอง ไม้แก่น',
 'ยะรัง':'กระโด กอลำ เขาตูม คลองใหม่ ประจัน ปิตูมุดี เมาะมาวี ยะรัง ระแว้ง วัด สะดาวา สะนอ',
 'ยะหริ่ง':'จะรัง ตอหลัง ตะโละ ตะโละกาโปร์ ตันหยงจึงงา ตันหยงดาลอ ตาแกะ ตาลีอายร์ บางปู บาโลย ปิยามุมัง ปุลากง มะนังยง ยามู ราตาปันยัง สาบัน หนองแรต แหลมโพธิ์',
 'สายบุรี':'กะดุนง ตะบิ้ง ตะลุบัน เตราะบอน ทุ่งคล้า บางเก่า บือเระ ปะเสยะวอ แป้น มะนังดาลำ ละหาร',
 'หนองจิก':'เกาะเปาะ คอลอตันหยง ดอนรัก ดาโต๊ะ ตุยง ท่ากำชำ บ่อทอง บางเขา บางตาวา ปุโละปุโย ยาบี ลิปะสะโง',
}).map(([district,subdistricts])=>[district,subdistricts.split(' ')]));
function pnPavementRoadnetCatalog(key,parents={}){
 if(key==='province_name')return PN_ROADNET_PROVINCES;
 if(key==='amphoe_name'&&parents.province_name==='ปัตตานี')return Object.keys(PN_ROADNET_PATTANI);
 if(key==='tambon_name'&&parents.province_name==='ปัตตานี'&&Object.hasOwn(PN_ROADNET_PATTANI,parents.amphoe_name))return PN_ROADNET_PATTANI[parents.amphoe_name];
 return ({surface_type:PN_ROADNET_SURFACES,lane_surface:PN_ROADNET_SURFACES,median_type:PN_ROADNET_MEDIANS,mission:PN_ROADNET_MISSIONS,road_type:PN_ROADNET_ROAD_TYPES})[key]??null;
}
const pnPavementEqNumber=/^\d{1,12}(?:\.\d{1,8})?$/;
export function pnPavementEqInputs(raw){
 const value=String(raw??'').trim(), pair=value.split(/\s*\/\s*/);
 return pair.length===2&&pair.every(v=>pnPavementEqNumber.test(v))?{first:pair[0],second:pair[1],legacy:''}:{first:'',second:'',legacy:value};
}
export function pnPavementEqValue(raw,first,second,changed){
 if(!changed)return raw;
 const pair=[first,second].map(v=>String(v??'').normalize('NFKC').trim());
 if(pair.every(v=>!v))return '';
 if(!pair.every(v=>pnPavementEqNumber.test(v)))throw Error('กรุณากรอกค่า EQ ให้ครบทั้งสองช่องเป็นตัวเลข หรือเว้นว่างทั้งคู่');
 return pair.join(' / ');
}
const PN_PAVEMENT_AREAS=['province_name','amphoe_name','tambon_name'];
const PN_PAVEMENT_CHOICES=new Set(['surface_type','median_type','mission','road_type','road_form','province_name','amphoe_name','tambon_name','lanes_left','lanes_right']);
export function pnPavementChoices(rows,key,parents={}){
 const roadnet=pnPavementRoadnetCatalog(key,parents);
 if(roadnet)return [...roadnet];
 const field=key;
 const aliases={province_name:'provinceName',amphoe_name:'amphoeName',tambon_name:'tambonName',surface_type:'surfaceType',median_type:'medianType',road_type:'roadType',road_form:'roadForm',shoulder_type:'shoulderType'};
 const value=(r,k)=>String(r?.[k]??r?.[aliases[k]]??'').normalize('NFC').trim();
 const area=PN_PAVEMENT_AREAS.indexOf(key);
 const active=rows.filter(r=>r?.is_active!==false&&r?.isActive!==false&&(area<0||PN_PAVEMENT_AREAS.slice(0,area).every(k=>parents[k]&&value(r,k)===parents[k])));
 const perLane=key==='lane_surface'||key==='shoulder_type';
 const known=active.flatMap(r=>perLane?(Array.isArray(r.lane_details??r.laneDetails)?(r.lane_details??r.laneDetails).map(x=>value(x,field)):[]):[value(r,field)]);
 if(key==='lanes_left'||key==='lanes_right')return Array.from({length:17},(_,i)=>String(i));
 const seen=new Map();
 for(const v of known)if(v&&v!=='-'&&v!=='–'&&!seen.has(v.toLowerCase()))seen.set(v.toLowerCase(),v);
 return [...seen.values()];
}
// Owner-only add/edit form; reads and writes via the existing reviewed owner session.
function createPnPavementDialogs({pnOwnerCsvSecret,getView,getHighwayState,loadHighwayRegistry,modal,esc,$,toast,
 pnOwnerCsvRequest,makeCsvReviewSession,renderCsvReviewPanel,withButtonLock}){
async function openPnPavementForm(segment=null){
 const highwayState=getHighwayState();
 if(!pnOwnerCsvSecret||getView()!=='highways'||highwayState.isSyntheticFallback)return;
 if(highwayState.loading)await loadHighwayRegistry({silent:true});
 if(getView()!=='highways')return;
 const {sections=[],routes=[]}=highwayState.registryData??{};
 const routeIds=new Map(routes.filter(r=>r.is_active!==false&&r.isActive!==false).map(r=>[String(r.id),r]));
 const options=sections.filter(s=>s.is_active!==false&&s.isActive!==false&&routeIds.has(String(s.route_id??s.routeId))).map(s=>{
  const r=routeIds.get(String(s.route_id??s.routeId));
  return `<option value="${esc(s.id)}">ทล. ${esc(r.route_code??r.routeCode??'')} ตอน ${esc(s.section_code??s.sectionCode??'')} · ${esc(s.section_name??s.sectionName??'')}</option>`;
 }).join('');
 const catalog=Array.isArray(highwayState.pavementSegments)?highwayState.pavementSegments:[];
 const choice=(name,label,key=name,max=80,current='')=>`<div class="field" data-pav-choice="${key}"><label><span>${esc(label)}</span><select aria-label="${esc(label)}" data-pav-select></select></label><input name="${name}" aria-label="${esc(label)} (ระบุเอง)" maxlength="${max}" value="${esc(current)}" data-pav-choice-value hidden></div>`;
 const segId=String(segment?.id??''), hasEdit=Boolean(segId), group=(title,keys,hint='')=>`<section class="card pn-pav-form-section"><h3>${title}</h3>${hint}<div class="form-grid">${keys.map(key=>{
  const [name,label,type]=PN_PAVEMENT_FORM_FIELDS.find(f=>f[0]===key);
  if(PN_PAVEMENT_CHOICES.has(name))return choice(name,label);
  if(name==='eq')return `<div class="field"><span>ค่า EQ</span><div class="form-grid">
   <input aria-label="ค่า EQ 1" name="eq_first" inputmode="decimal" maxlength="21" placeholder="ค่า 1">
   <input aria-label="ค่า EQ 2" name="eq_second" inputmode="decimal" maxlength="21" placeholder="ค่า 2">
  </div><input type="hidden" name="eq"><small class="hint" data-pav-eq-legacy hidden></small></div>`;
  return `<label class="field">${esc(label)}<input name="${name}" ${type==='count'?'inputmode="numeric"':type==='decimal'?'inputmode="decimal"':type==='km'?'placeholder="เช่น 69+759" aria-describedby="pn-pav-km-format"':''} maxlength="${name==='note'?300:80}"></label>`;
 }).join('')}</div></section>`;
 modal(hasEdit?'แก้ไขบัญชีผิวทาง':'เพิ่มช่วงบัญชีผิวทาง',`<form id="pn-roadnet-pavement-form">
  <label class="field">ตอนควบคุม<select name="sectionId" ${hasEdit?'disabled':''}><option value="">เลือกตอนควบคุม</option>${options}</select></label>
  <p class="hint" data-pav-bounds></p>
  <p role="status" data-pav-status></p><p role="alert" data-pav-error></p>
  <div data-pav-content hidden>
   ${group('1 · ช่วงทางและช่องจราจร',['km_start_m','km_end_m','survey_year','lanes_left','lanes_right'],'<p class="hint" id="pn-pav-km-format">กรอกหลัก กม. เช่น 69+759 (กม. 69 และ 759 เมตร)</p>')}
   <div class="form-grid pn-pav-totals" aria-live="polite">
    <div class="card"><span class="sub">ระยะทาง (กม.)</span><br><output data-pav-calc="distanceKm">–</output></div>
    <div class="card"><span class="sub">ระยะทางเทียบ 2 ช่อง (กม.)</span><br><output data-pav-calc="twoLaneDistanceKm">–</output></div>
   </div>
   ${group('2 · ผิวทางและฉนวนกั้นกลาง',['surface_type','width_m','median_type','median_width_m','eq','mission','road_type','road_form'])}
   <details class="card pn-pav-form-section"><summary>รายละเอียดผิวทางและไหล่ทางรายช่อง</summary><p class="hint">แสดงช่องตามจำนวนซ้ายและขวา เลือกผิวทางของแต่ละช่องแยกกันได้</p><div data-pav-lanes></div></details>
   ${group('3 · ตำแหน่งและหมายเหตุ',['province_name','amphoe_name','tambon_name','note'])}
  </div>
  <div data-pav-review></div>
  <div class="actions"><button type="button" class="btn" data-pav-close>ปิด</button><button class="btn primary" type="submit" disabled>ตรวจข้อมูลก่อนบันทึก</button></div>
 </form>`);
 const form=$('#pn-roadnet-pavement-form');if(!form)return;
 const fields=form.querySelector('[data-pav-content]'), errors=form.querySelector('[data-pav-error]'), status=form.querySelector('[data-pav-status]');
 const panel=form.querySelector('[data-pav-review]'), submit=form.querySelector('[type=submit]'), lanes=form.querySelector('[data-pav-lanes]'), close=form.querySelector('[data-pav-close]');
 const el=form.elements, session=makeCsvReviewSession({getReview:p=>pnOwnerCsvRequest('review',p),commitReview:p=>pnOwnerCsvRequest('confirm',p)});
 let record=null,seq=0,busy=false,cache=new Map(),keySig='',eqChanged=false;
 const fmt=m=>m==null?'':Math.floor(Number(m)/1000)+'+'+String(Number(m)%1000).padStart(3,'0');
 const scope=()=>({kind:'manual',dataset:'pavement',sectionId:el.sectionId.value,segmentId:segId});
 const areaValues=()=>Object.fromEntries(PN_PAVEMENT_AREAS.map(k=>[k,el[k].value.trim().normalize('NFC')]));
 function fillChoice(box){
  const {pavChoice:key}=box.dataset,input=box.querySelector('[data-pav-choice-value]'),select=box.querySelector('select');
  const parents=areaValues(),roadnet=pnPavementRoadnetCatalog(key,parents);
  const fixed=key==='lanes_left'||key==='lanes_right'||Boolean(roadnet);
  const values=pnPavementChoices(catalog,key,parents);
  let selected=values.findIndex(v=>v.toLowerCase()===input.value.toLowerCase());
  if(input.value&&selected<0)selected=values.push(input.value)-1;
  select.replaceChildren(new Option(roadnet?'ไม่ระบุ':'เลือกหรือเว้นว่าง',''),...values.map((v,i)=>new Option(v,String(i))),...(fixed?[]:[new Option('อื่น ๆ (ระบุเอง)','other')]));
  select.value=selected>=0?String(selected):'';
  input.hidden=true;
 }
 function refreshAreasFrom(parent){
  const index=PN_PAVEMENT_AREAS.indexOf(parent);
  if(index<0)return;
  for(const key of PN_PAVEMENT_AREAS.slice(index+1)){
   if(!pnPavementChoices(catalog,key,areaValues()).includes(el[key].value))el[key].value='';
   fillChoice(fields.querySelector('[data-pav-choice="'+key+'"]'));
  }
 }
 function resetReview(){panel.replaceChildren();session.clear();errors.textContent='';}
 fields.addEventListener('change',e=>{
  const box=e.target.closest('[data-pav-choice]');
  if(!box)return;
  const key=box.dataset.pavChoice,input=box.querySelector('[data-pav-choice-value]'),select=box.querySelector('select');
  if(e.target===select){
   const other=select.value==='other';
   input.value=other||!select.value?'':select.selectedOptions[0].text;
   input.hidden=!other;if(other)input.focus();
  }
  refreshAreasFrom(key); resetReview();
  if(key==='lanes_left'||key==='lanes_right')sync();
 });
 function retainLanes(){
  for(const row of lanes.querySelectorAll('[data-pav-lane]')){
   const inputs=row.querySelectorAll('input');cache.set(row.dataset.pavLane,{lane:row.dataset.pavLane,surface_type:inputs[0].value,shoulder_type:inputs[1].value});
  }
 }
 function sync(){
  const d=pnPavementDistances(el.km_start_m.value,el.km_end_m.value,el.lanes_left.value,el.lanes_right.value);
  for(const output of form.querySelectorAll('[data-pav-calc]'))output.textContent=d[output.dataset.pavCalc]?.toFixed(3)??'–';
  const keys=pnPavementLaneKeys(pnPavementLaneCount(el.lanes_left.value),pnPavementLaneCount(el.lanes_right.value));
  if(keys.join()===keySig)return;
  retainLanes();
  keySig=keys.join();
  const laneRow=lane=>`<fieldset class="form-grid pn-pav-lane" data-pav-lane="${lane}"><legend>ช่อง ${lane}</legend>
   ${choice(lane+'_surface','ผิวทาง '+lane,'lane_surface',60,cache.get(lane)?.surface_type)}
   ${choice(lane+'_shoulder','ไหล่ทาง '+lane,'shoulder_type',60,cache.get(lane)?.shoulder_type)}</fieldset>`;
  lanes.innerHTML=[['L','ฝั่งซ้าย'],['R','ฝั่งขวา']].map(([side,label])=>{
   const group=keys.filter(key=>key.startsWith(side));
   return group.length?`<section aria-label="${label}"><h4>${label}</h4>${group.map(laneRow).join('')}</section>`:'';
  }).join('');
  if(keys.length)lanes.closest('details').open=true;
  for(const box of lanes.querySelectorAll('[data-pav-choice]'))fillChoice(box);
 }
 function setBusy(value){
  busy=value;form.setAttribute('aria-busy',String(value));
  el.sectionId.disabled=hasEdit||value;
  for(const node of fields.querySelectorAll('input,select'))node.disabled=value||
   (record?.preserveGeometry&&['km_start_m','km_end_m'].includes(node.name));
  submit.disabled=value||!record;close.disabled=value;
 }
 async function load(){
  const id=++seq, req=scope();
  record=null;fields.hidden=true;submit.disabled=true;session.clear();panel.replaceChildren();errors.textContent='';
  form.querySelector('[data-pav-bounds]').textContent='';
  status.textContent=req.sectionId?'กำลังโหลดข้อมูลช่วงทาง…':'เลือกตอนควบคุมก่อน';
  if(!req.sectionId)return;
  try{
   const reply=await pnOwnerCsvRequest('review',{...req,action:'form-load'});
   if(id!==seq||!form.isConnected)return;
   const data=reply.manualRecord;
   if(!data?.fields||data.segmentId!==segId||data.sectionId!==req.sectionId||!data.bounds)throw Error(reply.rows?.[0]?.reason||'ระบบยังไม่พร้อมเปิดฟอร์มบัญชีผิวทาง');
   record=data;cache=new Map((data.fields.lane_details??[]).map(x=>[x.lane,x]));lanes.replaceChildren();keySig='';
   for(const [key,,type] of PN_PAVEMENT_FORM_FIELDS){
    const val=data.fields[key];
    el[key].value=type==='km'?fmt(val):val??'';
   }
   const eqInputs=pnPavementEqInputs(el.eq.value);
   eqChanged=false;el.eq_first.value=eqInputs.first;el.eq_second.value=eqInputs.second;
   const oldEq=fields.querySelector('[data-pav-eq-legacy]');
   oldEq.hidden=!eqInputs.legacy;oldEq.textContent=eqInputs.legacy?'ค่าเดิม: '+eqInputs.legacy:'';
   for(const box of fields.querySelectorAll('[data-pav-choice]'))fillChoice(box);
   form.querySelector('[data-pav-bounds]').textContent='ขอบเขตตอน '+fmt(data.bounds.km_start_m)+' ถึง '+fmt(data.bounds.km_end_m)+
    (data.preserveGeometry?' · ช่วง กม. นี้ล็อกไว้เพราะมีแนวเส้นที่บันทึกแล้ว':'');
   fields.hidden=false;status.textContent='';setBusy(false);sync();
  }catch(e){if(id===seq&&form.isConnected){status.textContent='';errors.textContent=e.message;}}
 }
 function paint(state){
  if(!state||!form.isConnected)return;
  panel.innerHTML=renderCsvReviewPanel({rows:state.review.rows,manual:true,allowConfirm:state.canConfirm,showUpdatedPopup:state.showUpdatedPopup});
  panel.querySelector('[data-hw-action="confirm-csv-review"]')?.addEventListener('click',e=>withButtonLock(e.currentTarget,async()=>{
   setBusy(true);
   try{
    const reply=await session.confirm(state.id);
    if(!reply||!form.isConnected)return;
    if(reply.status==='needs_confirmation'){paint(reply);return;}
    if(reply.status!=='saved')throw Error('ยังไม่ได้บันทึก กรุณาตรวจข้อมูลอีกครั้ง');
    form.closest('dialog')?.close();
    toast('บันทึกบัญชีผิวทางแล้ว');
    await loadHighwayRegistry({force:true,silent:true,renderAfter:true});
   }finally{if(form.isConnected)setBusy(false);}
  },e=>{errors.textContent=e.message;}));
 }
 form.onsubmit=e=>{
  e.preventDefault();if(!record||busy)return;
  void withButtonLock(submit,async()=>{
   errors.textContent='';panel.replaceChildren();session.clear();retainLanes();
   const values=Object.fromEntries(PN_PAVEMENT_FORM_FIELDS.map(([key])=>[key,el[key].value]));
   values.eq=pnPavementEqValue(el.eq.value,el.eq_first.value,el.eq_second.value,eqChanged);
   values.lane_details=[...lanes.querySelectorAll('[data-pav-lane]')].map(row=>cache.get(row.dataset.pavLane));
   const checked=pnValidatePavementForm(values,record.bounds);
   setBusy(true);
   try{paint(await session.preview({...scope(),action:'form-review',patch:{values:checked,expected:record.expected}}));}
   finally{if(form.isConnected)setBusy(false);}
  },err=>{errors.textContent=err.message;});
 };
 form.addEventListener('input',e=>{
  if(!fields.contains(e.target))return;
  if(['eq_first','eq_second'].includes(e.target.name)){eqChanged=true;fields.querySelector('[data-pav-eq-legacy]').hidden=true;}
  resetReview();
  if(['km_start_m','km_end_m'].includes(e.target.name))sync();
 });
 close.onclick=()=>{if(!busy)form.closest('dialog')?.close();};
 el.sectionId.onchange=load;
 el.sectionId.value=String(segment?.sectionId??highwayState.pavementFilters?.sectionId??'');
 void load();
}

function openPnPavementDetail(segmentId,{confirmRemoval=false}={}){
 const highwayState=getHighwayState();
 const row=(highwayState.pavementSegments??[]).find(x=>String(x.id)===String(segmentId)&&x.is_active!==false&&x.isActive!==false);
 if(!row)return;
 const get=(a,b)=>row[a]??row[b];
 const fmt=m=>m==null?'':Math.floor(Number(m)/1000)+'+'+String(Number(m)%1000).padStart(3,'0');
 const textValue=v=>v==null||v===''?'ไม่ระบุ':String(v);
 const length=get('distance_km','distanceKm')??(get('km_end_m','kmEndM')-get('km_start_m','kmStartM'))/1000;
 const metric=x=>x!=null&&Number.isFinite(Number(x))?Number(x).toFixed(3)+' กม.':null;
 const laneDetails=get('lane_details','laneDetails');
 const card=(name,list)=>`<section class="card pn-pav-form-section"><h3>${name}</h3><dl class="form-grid pn-pav-detail-dl">${list.map(([k,v])=>`<div><dt class="sub">${k}</dt><dd>${esc(textValue(v))}</dd></div>`).join('')}</dl></section>`;
 const secId=String(get('section_id','sectionId')??'');
 const section=(highwayState.registryData?.sections??[]).find(s=>String(s.id)===secId);
 const routeId=String(section?.route_id??section?.routeId??'');
 const route=(highwayState.registryData?.routes??[]).find(r=>String(r.id)===routeId);
 const cleanId=value=>{const s=String(value??'').trim();return /^\d{1,4}$/.test(s)?s.padStart(4,'0'):s;};
 const routeLabel=cleanId(route?.route_code??route?.routeCode??get('route_code','routeCode'));
 const sectionLabel=cleanId(section?.section_code??section?.sectionCode??get('section_code','sectionCode'));
 const sectionName=String(section?.section_name??section?.sectionName??get('section_name','sectionName')??'').trim().replace(/^ตอน\s+/, '');
 const header=[routeLabel,sectionLabel,sectionName?'ตอน '+sectionName:''].filter(Boolean).join(' ');
 const location=[['ต.',get('tambon_name','tambonName')],['อ.',get('amphoe_name','amphoeName')],['จ.',get('province_name','provinceName')]]
  .filter(([,name])=>name&&name!=='-').map(([prefix,name])=>esc(String(name).trim().startsWith(prefix)?String(name).trim():prefix+name));
 const pin='<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 5-8 10-8 10s-8-5-8-10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>';
 const counts=[pnPavementLaneCount(get('lanes_left','lanesLeft')),pnPavementLaneCount(get('lanes_right','lanesRight'))];
 const byLane=new Map((Array.isArray(laneDetails)?laneDetails:[]).filter(l=>l&&/^[LR]([1-9]|1[0-6])$/.test(l.lane)).map(l=>[l.lane,l]));
 const laneKeys=counts.every(n=>n!==null)?pnPavementLaneKeys(...counts):[...byLane.keys()].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
 const surface=s=>{
  const value=typeof s==='string'?s.trim():'';
  const key=value.toLowerCase().replace(/[.\s]/g,'');
  if(key==='ac'||key==='แอสฟัลต์')return {text:'AC.',tone:'ac'};
  if(key==='conc'||key==='concrete'||key==='คอนกรีต')return {text:'CONC.',tone:'conc'};
  return {text:value||'ไม่ระบุ',tone:value?'other':'unknown'};
 };
 const sideCards=(side,label)=>{
  const items=laneKeys.filter(k=>k.startsWith(side));
  return items.length?`<div class="pn-pav-lane-side"><h4>${label}</h4><div class="pn-pav-lane-map">${items.map(key=>{
   const lane=byLane.get(key), paint=surface(lane?.surface_type);
   return `<div class="pn-pav-lane-card is-${paint.tone}" aria-label="ช่อง ${key}: ${esc(paint.text)}">
    <b>${key}</b><span class="pn-pav-lane-surface">${esc(paint.text)}</span>
    ${lane?.shoulder_type?`<small>ไหล่ ${esc(lane.shoulder_type)}</small>`:''}
   </div>`;
  }).join('')}</div></div>`:'';
 };
 modal(header||'รายละเอียดบัญชีผิวทาง',`<article id="pn-pavement-detail">
  <section class="pn-pav-form-section pn-pav-detail-hero" aria-label="ช่วงกิโลเมตร">
   <div class="pn-pav-detail-chain"><div><span class="sub">ช่วงกิโลเมตร</span><br><strong>${esc(fmt(get('km_start_m','kmStartM')))} – ${esc(fmt(get('km_end_m','kmEndM')))}</strong></div><span class="pill">ปีสำรวจ ${esc(textValue(get('survey_year','surveyYear')))}</span></div>
   <div class="form-grid pn-pav-totals">
    <div><span class="sub">ระยะทาง</span><br><strong>${esc(textValue(metric(length)))}</strong></div>
    <div><span class="sub">ระยะทางเทียบ 2 ช่องจราจร</span><br><strong>${esc(textValue(metric(get('two_lane_distance_km','twoLaneDistanceKm'))))}</strong></div>
   </div>
  </section>
  <section class="card pn-pav-form-section pn-pav-location" aria-label="พื้นที่">
   ${pin}<div data-pav-location>${location.length?location.map(x=>`<b>${x}</b>`).join('<span aria-hidden="true"> · </span>'):'ไม่ระบุตำแหน่ง'}</div>
  </section>
  ${card('ผิวทางและกายภาพ',[
   ['ชนิดผิวทาง',get('surface_type','surfaceType')],['ความกว้างผิวทาง (ม.)',get('width_m','widthM')],
   ['ช่องซ้าย',get('lanes_left','lanesLeft')],['ช่องขวา',get('lanes_right','lanesRight')],
   ['ประเภทฉนวนกั้นกลาง',get('median_type','medianType')],['ความกว้างฉนวนกั้นกลาง (ม.)',get('median_width_m','medianWidthM')],
   ['ประเภททาง',get('road_type','roadType')],['ลักษณะทาง',get('road_form','roadForm')],['ภารกิจทาง',row.mission],['ค่า EQ',row.eq]
  ])}
  <section class="card pn-pav-form-section"><h3>ผิวทางและไหล่ทางรายช่อง</h3>
   ${laneKeys.length?`<div class="pn-pav-lane-sides">${sideCards('L','ซ้ายทาง')}${sideCards('R','ขวาทาง')}</div>`:''}
   ${laneKeys.every(key=>!byLane.get(key)?.surface_type)?'<p class="hint">ยังไม่มีข้อมูลชนิดผิวรายช่อง ชนิดผิวรวมไม่ได้บอกว่าช่องไหนเป็นผิวชนิดใด</p>':''}
  </section>
  ${pnOwnerCsvSecret?'<div data-pav-private-detail></div>':''}
  <div data-pav-archive-review></div>
  <p class="hint" role="status" id="pn-pavement-access-status" data-pav-access-status></p>
  <div class="actions">
   <button type="button" class="btn" data-pav-detail-close>ปิด</button>
   ${PN_PAVEMENT_FORM_ENABLED&&pnOwnerCsvSecret&&!highwayState.isSyntheticFallback?'<button type="button" class="btn" data-pav-detail-add>เพิ่มรายการ</button>':'<button type="button" class="btn" disabled aria-describedby="pn-pavement-access-status">เพิ่มรายการ</button>'}
   ${PN_PAVEMENT_FORM_ENABLED?`<button type="button" class="btn" data-pav-detail-edit>แก้ไข</button>
    <button type="button" class="btn danger" data-pav-detail-remove>ลบ</button>`:''}
  </div>
 </article>`);
 const detail=$('#pn-pavement-detail');
 if(header){
  const h=$('#dialog-title');
  if(h){const label=document.createElement('small');label.className='pn-pav-kicker';label.textContent='รายละเอียดบัญชีผิวทาง';h.prepend(label);}
 }
 if(detail){
  detail.querySelector('[data-pav-detail-close]').onclick=()=>detail.closest('dialog')?.close();
  const sectionId=String(get('section_id','sectionId')??'');
  const add=detail.querySelector('[data-pav-detail-add]');
  if(add)add.onclick=()=>{detail.closest('dialog')?.close();void openPnPavementForm();};
  const edit=detail.querySelector('[data-pav-detail-edit]'), remove=detail.querySelector('[data-pav-detail-remove]');
  const reviewBox=detail.querySelector('[data-pav-archive-review]');
  function requireOwner(){
   if(pnOwnerCsvSecret)return true;
   detail.querySelector('[data-pav-access-status]').textContent='ยังไม่มีสิทธิ์แก้ไขหรือลบ กรุณาเปิดด้วยลิงก์ที่มีสิทธิ์ ข้อมูลยังไม่ถูกเปลี่ยน';
   return false;
  }
  if(edit)edit.onclick=()=>{
   if(!requireOwner())return;
   detail.closest('dialog')?.close();
   void openPnPavementForm({id:segmentId,sectionId});
  };
  const startRemoval=()=>withButtonLock(remove,async()=>{
   if(!requireOwner())return;
   const scope={kind:'manual',dataset:'pavement',sectionId,segmentId:String(segmentId)};
   reviewBox.innerHTML='<p role="status" class="hint">กำลังตรวจช่วงทางก่อนนำออก…</p>';
   const reply=await pnOwnerCsvRequest('review',{...scope,action:'form-load'});
   if(!reply.manualRecord?.expected)throw Error(reply.rows?.[0]?.reason||'ยังไม่พบรายการที่ใช้งาน');
   const session=makeCsvReviewSession({getReview:p=>pnOwnerCsvRequest('review',p),commitReview:p=>pnOwnerCsvRequest('confirm',p)});
   const state=await session.preview({...scope,action:'form-remove',patch:{expected:reply.manualRecord.expected}});
   if(!detail.isConnected||!state)return;
   reviewBox.innerHTML=`<section class="notice" role="group" aria-label="ตรวจรายการก่อนลบ"><strong>ลบออกจากบัญชีที่ใช้งาน?</strong>
     <p>${esc(header)} · กม. ${esc(fmt(get('km_start_m','kmStartM')))} – ${esc(fmt(get('km_end_m','kmEndM')))}</p>
     <p>ช่วงนี้จะไม่แสดงในบัญชีผิวทางหรือแผนที่ แต่ระบบยังเก็บข้อมูลและประวัติเดิมไว้</p>
     <button type="button" class="btn" data-pav-archive-cancel>ยกเลิกการลบ</button>
    </section>${renderCsvReviewPanel({rows:state.review.rows,manual:true,allowConfirm:state.canConfirm})}`;
   reviewBox.querySelector('[data-pav-archive-cancel]').onclick=()=>{session.clear();reviewBox.replaceChildren();remove.focus();};
   const confirm=reviewBox.querySelector('[data-hw-action="confirm-csv-review"]');
   if(confirm){confirm.textContent='ยืนยันลบออกจากบัญชี';confirm.classList.add('danger');
    confirm.onclick=()=>withButtonLock(confirm,async()=>{
     const reply=await session.confirm(state.id);
     if(reply?.status!=='saved')throw Error('ข้อมูลเปลี่ยนหลังตรวจ กรุณาเปิดช่วงล่าสุดแล้วตรวจใหม่');
     detail.closest('dialog')?.close();toast('นำช่วงออกจากบัญชีผิวทางแล้ว ประวัติยังอยู่');
     await loadHighwayRegistry({force:true,silent:true,renderAfter:true});
    },err=>{reviewBox.textContent=err.message;});
    reviewBox.querySelector('[data-pav-archive-cancel]').focus();}
  },err=>{reviewBox.textContent=err.message;});
  if(remove){
   remove.onclick=startRemoval;
   if(confirmRemoval&&pnOwnerCsvSecret)void startRemoval();
  }
 }
 if(pnOwnerCsvSecret){
  const box=$('[data-pav-private-detail]');
  void pnOwnerCsvRequest('review',{kind:'manual',dataset:'pavement',action:'form-load',sectionId:String(get('section_id','sectionId')),segmentId:String(segmentId)})
   .then(reply=>{if(box?.isConnected&&reply.manualRecord)box.innerHTML=card('รายละเอียดสำหรับเจ้าของ',[['หมายเหตุ',reply.manualRecord.fields?.note]]);})
   .catch(()=>{if(box?.isConnected)box.textContent='ยังอ่านหมายเหตุสำหรับเจ้าของไม่ได้';});
 }
}

return {openPnPavementForm,openPnPavementDetail};
}
