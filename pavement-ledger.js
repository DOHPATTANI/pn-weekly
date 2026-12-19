// Roadnet3 form values shared by browser and the owner review boundary.
export const PN_PAVEMENT_FORM_PROFILE = 'roadnet-pavement-v1';
export const PN_PAVEMENT_FORM_FIELDS = Object.freeze([
 ['km_start_m','กม. เริ่มต้น','km'],['km_end_m','กม. สิ้นสุด','km'],['survey_year','ปีสำรวจ','count'],
 ['lanes_left','ช่องซ้าย','count'],['lanes_right','ช่องขวา','count'],
 ['surface_type','ชนิดผิวทางรวม','text'],['width_m','ความกว้างผิวทาง (ม.)','decimal'],
 ['median_type','ประเภทฉนวนกั้นกลาง','text'],['median_width_m','ความกว้างฉนวนกั้นกลาง (ม.)','decimal'],
 ['eq','ค่า EQ','text'],['mission','ภารกิจทาง','text'],['road_type','ประเภททาง','text'],['road_form','ลักษณะทาง','text'],
 ['province_name','จังหวัด','text'],['amphoe_name','อำเภอ','text'],['tambon_name','ตำบล','text'],['note','หมายเหตุ','text']
]);
function pnPavementText(value,max=100,multiline=false) {
 if(value==null || value==='')return null;
 if(typeof value!=='string' || (multiline?/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/:/[\u0000-\u001f\u007f]/).test(value) || value.length>max) throw Error('ข้อมูลข้อความไม่ถูกต้อง');
 return value.normalize('NFC').trim()||null;
}
export function pnPavementStation(value) {
 if(typeof value==='number'&&Number.isInteger(value)&&value>=0&&value<=2147483647)return value;
 if(typeof value!=='string')return null;
 const m=value.normalize('NFKC').trim().match(/^(\d{1,7})\+(\d{3})$/);
 if(!m)return null;
 const n=Number(m[1])*1000+Number(m[2]);
 return n<=2147483647?n:null;
}
export function pnPavementLaneCount(value) {
 const s=String(value??'').trim();
 return /^\d{1,2}$/.test(s)&&Number(s)<=16?Number(s):null;
}
export function pnPavementDistances(start,end,left,right) {
 const a=pnPavementStation(start),b=pnPavementStation(end),l=pnPavementLaneCount(left),r=pnPavementLaneCount(right);
 const lengthM=a!==null&&b!==null&&a<b?b-a:null;
 return {distanceKm:lengthM===null?null:lengthM/1000,
  twoLaneDistanceKm:lengthM===null||l===null||r===null||l+r===0?null:Math.round(lengthM*(l+r)/2)/1000};
}
export function pnPavementLaneKeys(left,right) {
 if(left===null||right===null)return [];
 return [...Array.from({length:left},(_,i)=>'L'+(i+1)),...Array.from({length:right},(_,i)=>'R'+(i+1))];
}
export function pnValidatePavementForm(input, section) {
 if(!input||Object.getPrototypeOf(input)!==Object.prototype) throw Error('ข้อมูลบัญชีผิวทางไม่ถูกต้อง');
 const allowed=new Set([...PN_PAVEMENT_FORM_FIELDS.map(([key])=>key),'lane_details']);
 if(Object.keys(input).some(key=>!allowed.has(key)))throw Error('พบช่องข้อมูลที่ระบบไม่รองรับ');
 const start=pnPavementStation(input.km_start_m),end=pnPavementStation(input.km_end_m);
 const s0=pnPavementStation(section?.km_start_m),s1=pnPavementStation(section?.km_end_m);
 if(start===null||end===null||start>=end||s0===null||s1===null||start<s0||end>s1)
  throw Error('ช่วง กม. ต้องเรียงจากน้อยไปมากและอยู่ในตอนควบคุม');
 const left=pnPavementLaneCount(input.lanes_left),right=pnPavementLaneCount(input.lanes_right);
 if(left===null||right===null||left+right<1)throw Error('กรอกจำนวนช่องซ้ายและขวาให้ครบ รวมอย่างน้อย 1 ช่อง');
 const year=String(input.survey_year??'').trim();
 if(!/^\d{4}$/.test(year)||Number(year)<1900||Number(year)>2700)throw Error('กรุณาระบุปีสำรวจ');
 const row={km_start_m:start,km_end_m:end,survey_year:Number(year),lanes_left:left,lanes_right:right};
 for(const [key,label,type] of PN_PAVEMENT_FORM_FIELDS){
  if(type==='text')row[key]=pnPavementText(input[key],key==='note'?300:80,key==='note');
  if(type==='decimal'){
   const value=String(input[key]??'').trim(), places=key==='width_m'?2:3;
   if(value&&!new RegExp('^\\d{1,4}(\\.\\d{1,'+places+'})?$').test(value))throw Error(label+' ไม่ถูกต้อง');
   row[key]=value?Number(value):null;
   if(key==='width_m'&&row[key]===0)throw Error('ความกว้างผิวทางต้องมากกว่า 0');
  }
 }
 if(!row.surface_type)throw Error('กรุณาระบุชนิดผิวทางรวม');
 if(row.tambon_name&&(!row.amphoe_name||!row.province_name)||row.amphoe_name&&!row.province_name)
  throw Error('กรุณาระบุจังหวัด อำเภอ และตำบลตามลำดับ');
 const laneKeys=pnPavementLaneKeys(left,right), laneInputs=input.lane_details??[];
 if(!Array.isArray(laneInputs)||laneInputs.length>laneKeys.length)throw Error('จำนวนรายละเอียดรายช่องไม่ตรง');
 const byKey=new Map();
 for(const lane of laneInputs) {
  if(!lane||Object.getPrototypeOf(lane)!==Object.prototype||Object.keys(lane).some(k=>!['lane','surface_type','shoulder_type'].includes(k))
    ||!laneKeys.includes(lane.lane)||byKey.has(lane.lane))throw Error('รหัสช่องจราจรไม่ตรงหรือซ้ำ');
  byKey.set(lane.lane,lane);
 }
 row.lane_details=laneKeys.map(lane=>({lane,surface_type:pnPavementText(byKey.get(lane)?.surface_type,60),shoulder_type:pnPavementText(byKey.get(lane)?.shoulder_type,60)}));
 return row;
}
// Browser-side review state only. The writer still has to recheck authorization
// and apply the exact reviewed changes transactionally in the database.
export function mapCsvDiffForReview(target, result) {
 const phase1=target==='registry';
 const stateMap={added:'new',new:'new',changed:'changed',equal:'unchanged',unchanged:'unchanged',protected:'conflict',conflict:'conflict'};
 const rows=Array.isArray(result?.rows) ? result.rows.map(record=>{
  const id=record.identity??{};
  const label=record.label??(phase1
   ? ['ทล.',id.routeCode??id.route_code??id.route,'ตอน',id.sectionCode??id.section_code??id.section].filter(x=>x!=null).join(' ')
   : `แถว ${record.row_no??'–'}`);
  const status=stateMap[record.status];
  if(!status)throw Error('สถานะผลตรวจไม่ถูกต้อง');
  return {status,label,reason:record.reason??record.error,summary:record.summary,changes:(record.changes??[]).map(d=>({
   field:d.field,label:d.label,before:Object.hasOwn(d,'oldValue')?d.oldValue:d.old,after:Object.hasOwn(d,'newValue')?d.newValue:d.new,
  }))};
 }) : [];
 const seen=new Set(rows.filter(r=>r.status==='conflict').map(r=>String(r.reason)));
 for(const error of result?.errors??[]) {
  const reason=typeof error==='string'?error:error.message??error.reason??String(error.code??'ข้อมูลขัดกัน');
  if(!seen.has(reason)){rows.push({status:'conflict',label:'ไฟล์ CSV',reason});seen.add(reason);}
 }
 return rows;
}
export function makeCsvReviewSession({ getReview, commitReview }) {
 let current=null,seq=0;
 async function loadReview(request, refresh=false){
  current=null;
  const ticket=++seq;
  const frozenRequest=structuredClone(request);
  const next=await getReview(structuredClone(frozenRequest));
  if(ticket!==seq)return null;
  if(!next||!Array.isArray(next.rows))throw Error('ไม่พบผลตรวจไฟล์');
  const locked=structuredClone(next);
  current={id:ticket,data:locked,request:frozenRequest,submitting:false};
  return { id:ticket, review:structuredClone(locked), showUpdatedPopup:refresh,
   canConfirm:typeof commitReview==='function'&&typeof locked.reviewToken==='string'&&locked.reviewToken.length>0&&
    !locked.rows.some(r=>r.status==='conflict')&&locked.rows.some(r=>r.status==='new'||r.status==='changed') };
 }
 return {
  clear(){seq++;current=null;},
  preview(request){return loadReview(request);},
  async confirm(id){
   const x=current;
   if(!x||x.id!==id||x.submitting||typeof commitReview!=='function'||!x.data.reviewToken||
    x.data.rows.some(r=>r.status==='conflict')||!x.data.rows.some(r=>r.status==='new'||r.status==='changed'))
    throw Error('กรุณาตรวจไฟล์ล่าสุดก่อนยืนยัน');
   x.submitting=true;
   try{
    // Stale is a structured result from the trusted writer, never an arbitrary error.
    const reply=await commitReview({reviewToken:x.data.reviewToken});
    if(reply?.status==='stale'){
     // Keep the selected CSV, show fresh values, and let the owner decide.
     // Never resubmit or reopen an obsolete popup after clear/new file.
     if(current!==x)return null;
     const preview=await loadReview(x.request,true);
     if(!preview)return null;
     return {status:'needs_confirmation',...preview};
    }
    return reply;
   }finally{
    if(current===x){current=null;seq++;}
   }
  }
 };
}

// Pavement, right-of-way and the CSV/manual entry points share the existing
// authenticated ledger adapter. Confirm exchanges only a previously reviewed token.
export function makeLedgerSaveSession(request){
 if(typeof request!=='function')throw TypeError('ไม่พบช่องทางบันทึกบัญชีช่วงทางเดิม');
 return makeCsvReviewSession({
  getReview: payload=>request('review',payload),
  commitReview: payload=>request('confirm',payload),
 });
}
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
 return ({surface_type:PN_ROADNET_SURFACES,lane_surface:PN_ROADNET_SURFACES,shoulder_type:PN_ROADNET_SURFACES,median_type:PN_ROADNET_MEDIANS,mission:PN_ROADNET_MISSIONS,road_type:PN_ROADNET_ROAD_TYPES})[key]??null;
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
const PN_PAVEMENT_SMART_FIELDS=['median_type','mission','road_type'];
const PN_PAVEMENT_CHOICES=new Set(['median_type','mission','road_type','province_name','amphoe_name','tambon_name','lanes_left','lanes_right']);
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
 if(key==='lanes_left'||key==='lanes_right')return ['1','2','3','4'];
 const seen=new Map();
 for(const v of known)if(v&&v!=='-'&&v!=='–'&&!seen.has(v.toLowerCase()))seen.set(v.toLowerCase(),v);
 return [...seen.values()];
}
// Complete the existing save contract without a second button for manual entry.
export async function pnSavePavementOnce(session,request){
 const plan=await session.preview(request);
 if(!plan?.canConfirm)throw Error(plan?.review?.rows?.find(r=>r.status==='conflict')?.reason||'ยังบันทึกไม่ได้ กรุณาตรวจข้อมูล');
 const result=await session.confirm(plan.id);
 if(result?.status==='needs_confirmation')throw Error('รายการมีการเปลี่ยนแปลง กรุณาเปิดข้อมูลล่าสุดก่อนแก้ไขอีกครั้ง');
 if(result?.status!=='saved')throw Error('ยังไม่ได้บันทึก กรุณาลองใหม่');
 return result;
}
// Shared open-access add/edit form.
function createPnPavementDialogs({getView,getHighwayState,loadHighwayRegistry,refreshHighwayPavementSection,modal,esc,$,toast,
 pnPublicCsvRequest,makeLedgerSaveSession,renderCsvReviewPanel,withButtonLock,removeLedgerFromEdit,formatControlSectionOption,renderModalAction,pavementTablePresentation,mountNativeSmartChoice}){
async function openPnPavementForm(segment=null){
 const highwayState=getHighwayState();
 if(getView()!=='highways'||highwayState.isSyntheticFallback)return;
 if(highwayState.loading)await loadHighwayRegistry({silent:true});
 if(getView()!=='highways')return;
 const {sections=[],routes=[]}=highwayState.registryData??{};
 const routeIds=new Map(routes.filter(r=>r.is_active!==false&&r.isActive!==false).map(r=>[String(r.id),r]));
 const options=sections.filter(s=>s.is_active!==false&&s.isActive!==false&&routeIds.has(String(s.route_id??s.routeId))).map(s=>{
  const r=routeIds.get(String(s.route_id??s.routeId));
  return `<option value="${esc(s.id)}">${esc(formatControlSectionOption(s,r.route_code??r.routeCode))}</option>`;
 }).join('');
 const catalog=Array.isArray(highwayState.pavementSegments)?highwayState.pavementSegments:[];
 const choice=(name,label,key=name,max=80,current='')=>`<div class="field" data-pav-choice="${key}"><label><span>${esc(label)}</span><select aria-label="${esc(label)}" data-pav-select></select></label><input name="${name}" aria-label="${esc(label)} (ระบุเอง)" maxlength="${max}" value="${esc(current)}" data-pav-choice-value hidden></div>`;
 const legacy={};
 const legacyKeys=new Set(['survey_year','surface_type','width_m']);
 const segId=String(segment?.id??''), hasEdit=Boolean(segId), group=(title,keys,hint='',id='')=>`<section class="card pn-pav-form-section" ${id?`id="${id}" data-form-section tabindex="-1"`:''}><h3>${title}</h3>${hint}<div class="form-grid">${keys.map(key=>{
  const [name,label,type]=PN_PAVEMENT_FORM_FIELDS.find(f=>f[0]===key);
  if(name==='lanes_left'||name==='lanes_right')return `<label class="field">${esc(label)}<select name="${name}"><option value="">เลือกจำนวนช่อง</option><option value="0">0</option><option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option></select></label>`;
  if(PN_PAVEMENT_CHOICES.has(name))return choice(name,label);
  if(name==='note')return `<label class="field">${esc(label)}<textarea name="note" rows="3" maxlength="300"></textarea></label>`;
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
   <nav class="form-section-rail" aria-label="ไปยังหัวข้อบัญชีผิวทาง">
    <button type="button" class="btn" aria-controls="pn-pav-step-1" aria-label="ช่วงทางและช่องจราจร" data-pav-jump="pn-pav-step-1">ช่วงทาง</button>
    <button type="button" class="btn" aria-controls="pn-pav-step-2" aria-label="เกาะกลางและประเภททาง" data-pav-jump="pn-pav-step-2">เกาะกลาง</button>
    <button type="button" class="btn" aria-controls="pn-pav-step-3" data-pav-jump="pn-pav-step-3">ตำแหน่ง</button>
    <button type="button" class="btn" aria-controls="pn-pav-step-4" data-pav-jump="pn-pav-step-4">หมายเหตุ</button>
   </nav>
   <section id="pn-pav-step-1" data-form-section tabindex="-1" aria-label="ช่วงทางและช่องจราจร">
   ${group('1. ช่วงทางและช่องจราจร',['km_start_m','km_end_m','lanes_left','lanes_right'],'<p class="hint" id="pn-pav-km-format">กรอกหลัก กม. เช่น 69+759 (กม. 69 และ 759 เมตร)</p>')}
   <div class="form-grid pn-pav-totals" aria-live="polite">
    <div class="card"><span class="sub">ระยะทาง (กม.)</span><br><output data-pav-calc="distanceKm">–</output></div>
    <div class="card" data-pav-equivalent-card><span class="sub">ระยะทางเทียบ 2 ช่อง (กม.)</span><br><output data-pav-calc="twoLaneDistanceKm">–</output></div>
   </div>
   <details class="card pn-pav-form-section"><summary>รายละเอียดผิวทางและไหล่ทางรายช่อง</summary><p class="hint">แสดงช่องตามจำนวนซ้ายและขวา เลือกผิวทางของแต่ละช่องแยกกันได้</p><div data-pav-lanes></div></details>
   </section>
   ${group('2. เกาะกลางและประเภททาง',['median_type','median_width_m','eq','mission','road_type','road_form'],'','pn-pav-step-2')}
   ${group('3. ตำแหน่ง',['province_name','amphoe_name','tambon_name'],'','pn-pav-step-3')}
   ${group('4. หมายเหตุ',['note'],'','pn-pav-step-4')}
  </div>
  <div class="actions ledger-edit-actions">${hasEdit?renderModalAction('delete',{hook:'data-ledger-edit-remove',disabled:true}):''}${renderModalAction('close',{hook:'data-pav-close'})}${renderModalAction('save',{type:'submit',disabled:true})}</div>
 </form>`);
 const form=$('#pn-roadnet-pavement-form');if(!form)return;
 const dialog=form.closest('dialog');
 const fields=form.querySelector('[data-pav-content]'), errors=form.querySelector('[data-pav-error]'), status=form.querySelector('[data-pav-status]');
 const submit=form.querySelector('[type=submit]'), lanes=form.querySelector('[data-pav-lanes]'), close=form.querySelector('[data-pav-close]');
 const remove=form.querySelector('[data-ledger-edit-remove]');
 const el=form.elements, session=makeLedgerSaveSession(pnPublicCsvRequest);
 let record=null,seq=0,busy=false,cache=new Map(),keySig='',eqChanged=false;
 if(remove)remove.onclick=()=>withButtonLock(remove,async()=>{if(busy||!record)return;setBusy(true);try{await removeLedgerFromEdit(remove,scope(),record);}finally{if(form.isConnected){setBusy(false);remove.focus({preventScroll:true});}}},e=>{errors.textContent=e.message;});
 const shoulderOverrides=new Set();
 const smartChoices=new Map([...PN_PAVEMENT_SMART_FIELDS,...PN_PAVEMENT_AREAS].map(key=>{
  const select=fields.querySelector('[data-pav-choice="'+key+'"] select');
  return [select,mountNativeSmartChoice?.(select,'pn-pav-'+key,esc(select.getAttribute('aria-label')))];
 }));
 const countChoices=new Map(),countSearches=new Set();
 for(const [key,label] of PN_PAVEMENT_FORM_FIELDS.filter(([key])=>key==='lanes_left'||key==='lanes_right')){
  const select=el[key],id='pn-pav-'+key,binding=mountNativeSmartChoice?.(select,id,esc(label));
  if(!binding)continue;
  countChoices.set(select,binding);countSearches.add(form.querySelector('#'+id+'-search'));
  select.addEventListener('change',()=>{if(record&&!busy){resetReview();sync();}});
 }
 const laneChoices=new Map();
 const isChoiceSearch=target=>countSearches.has(target)||target.matches('.pn-smart-choice-input > input[type="search"]')&&isManagedChoice(target.closest('[data-pav-choice]')?.querySelector('[data-pav-select]'));
 const isManagedChoice=select=>smartChoices.has(select)||laneChoices.has(select);
 let originalLaneKeys=new Set();
 const laneCount=(key)=>{
  const value=el[key].value.trim();
  return /^[0-4]$/.test(value)||hasEdit&&value!==''&&Number(value)===Number(record?.fields[key])?pnPavementLaneCount(value):null;
 };
 const fmt=m=>m==null?'':Math.floor(Number(m)/1000)+'+'+String(Number(m)%1000).padStart(3,'0');
 const scope=()=>({kind:'manual',dataset:'pavement',sectionId:el.sectionId.value,segmentId:segId});
 const areaValues=()=>Object.fromEntries(PN_PAVEMENT_AREAS.map(k=>[k,el[k].value.trim().normalize('NFC')]));
 function fillChoice(box,onlyChanged=false,preserveOpen=false){
  const {pavChoice:key}=box.dataset,input=box.querySelector('[data-pav-choice-value]'),select=box.querySelector('select');
  const parents=areaValues(),roadnet=pnPavementRoadnetCatalog(key,parents);
  const fixed=key==='lanes_left'||key==='lanes_right'||Boolean(roadnet);
  const values=pnPavementChoices(catalog,key,parents);
  let selected=values.findIndex(v=>v.toLowerCase()===input.value.toLowerCase());
  if(input.value&&selected<0)selected=values.push(input.value)-1;
  const options=[new Option(roadnet?'ไม่ระบุ':'เลือกหรือเว้นว่าง',''),...values.map((v,i)=>new Option(v,String(i))),...(fixed?[]:[new Option('อื่น ๆ (ระบุเอง)','other')])];
  const selectedValue=selected>=0?String(selected):'';
  if(onlyChanged&&input.hidden&&select.value===selectedValue&&select.options.length===options.length&&options.every((option,i)=>{
   const current=select.options[i];return option.value===current.value&&option.text===current.text&&option.disabled===current.disabled;
  }))return;
  select.replaceChildren(...options);
  select.value=selectedValue;
  input.hidden=true;(smartChoices.get(select)||laneChoices.get(select))?.(preserveOpen);
 }
 function refreshAreasFrom(parent,preserveOpen=false){
  const index=PN_PAVEMENT_AREAS.indexOf(parent);
  if(index<0)return;
  for(const key of PN_PAVEMENT_AREAS.slice(index+1)){
   if(!pnPavementChoices(catalog,key,areaValues()).includes(el[key].value))el[key].value='';
   fillChoice(fields.querySelector('[data-pav-choice="'+key+'"]'),true,preserveOpen);
  }
 }
 function resetReview(){session.clear();errors.textContent='';}
 fields.addEventListener('change',e=>{
  const box=e.target.closest('[data-pav-choice]');
  if(!box||isChoiceSearch(e.target))return;
  const key=box.dataset.pavChoice,input=box.querySelector('[data-pav-choice-value]'),select=box.querySelector('select');
  if(e.target===select){
   const other=select.value==='other';
   input.value=other||!select.value?'':select.selectedOptions[0].text;
   input.hidden=!other;if(other)input.focus();
  }
  const lane=box.closest('[data-pav-lane]');
  if(e.target===select&&key==='shoulder_type'&&lane)shoulderOverrides.add(lane.dataset.pavLane);
  if(e.target===select&&key==='lane_surface'&&lane&&!shoulderOverrides.has(lane.dataset.pavLane)){
   const shoulder=lane.querySelector('[data-pav-choice="shoulder_type"]');
   shoulder.querySelector('[data-pav-choice-value]').value=input.value;fillChoice(shoulder);
  }
  refreshAreasFrom(key,e.target===input&&select.value==='other');resetReview();
 });
 function retainLanes(){
  for(const row of lanes.querySelectorAll('[data-pav-lane]')){
   const material=key=>row.querySelector('[data-pav-choice="'+key+'"] [data-pav-choice-value]').value;
   cache.set(row.dataset.pavLane,{lane:row.dataset.pavLane,surface_type:material('lane_surface'),shoulder_type:material('shoulder_type')});
  }
 }
 function disposeLaneChoices(){
  for(const binding of laneChoices.values())binding.dispose?.();
  laneChoices.clear();
 }
 function sync(){
  const left=laneCount('lanes_left'),right=laneCount('lanes_right');
  form.querySelector("[data-pav-equivalent-card]").hidden=left!==null&&right!==null&&left+right===1;
  const d=pnPavementDistances(el.km_start_m.value,el.km_end_m.value,left,right);
  for(const output of form.querySelectorAll('[data-pav-calc]'))output.textContent=d[output.dataset.pavCalc]?.toFixed(3)??'–';
  const keys=pnPavementLaneKeys(left,right);
  if(keys.join()===keySig)return;
  retainLanes();disposeLaneChoices();
  const first=!keySig;
  keySig=keys.join();
  const laneRow=lane=>{
   const prior=cache.get(lane);
   const surface=prior?.surface_type??(originalLaneKeys.has(lane)?'':'AC.');
   const shoulder=prior ? (prior.shoulder_type??'') : (originalLaneKeys.has(lane)?'':surface);
   const label=pavementTablePresentation.laneLabel(lane);
   return `<fieldset class="form-grid pn-pav-lane" data-pav-lane="${lane}"><legend>${pavementTablePresentation.laneLabel(lane,false)} (${lane})</legend>
   ${choice(lane+'_surface','ชนิดผิวทาง · '+label,'lane_surface',60,surface)}
   ${choice(lane+'_shoulder','ไหล่ทาง · '+label,'shoulder_type',60,shoulder)}</fieldset>`;
  };
  lanes.innerHTML=[['L','ฝั่งซ้าย'],['R','ฝั่งขวา']].map(([side,label])=>{
   const group=keys.filter(key=>key.startsWith(side));
   return group.length?`<section aria-label="${label}"><h4>${label}</h4>${group.map(laneRow).join('')}</section>`:'';
  }).join('');
  if(first&&keys.length)lanes.closest('details').open=true;
  for(const box of lanes.querySelectorAll('[data-pav-choice]')){
   fillChoice(box);
   const select=box.querySelector('[data-pav-select]'),name=box.querySelector('[data-pav-choice-value]').name;
   const binding=mountNativeSmartChoice?.(select,'pn-pav-'+name,esc(select.getAttribute('aria-label')));
   if(binding)laneChoices.set(select,binding);
  }
 }
 function setBusy(value){
  busy=value;form.setAttribute('aria-busy',String(value));
  const sectionDisabled=hasEdit||value;
  if(el.sectionId.disabled!==sectionDisabled){el.sectionId.disabled=sectionDisabled;syncSection?.();}
  for(const node of fields.querySelectorAll('input,select,textarea'))node.disabled=value||
   (record?.preserveGeometry&&['km_start_m','km_end_m'].includes(node.name));
  for(const syncChoice of smartChoices.values())syncChoice?.();
  for(const syncCount of countChoices.values())syncCount();
  for(const syncLane of laneChoices.values())syncLane();
  submit.disabled=value||!record;close.disabled=value;if(remove)remove.disabled=value||!record?.expected;
 }
 async function load(){
  const id=++seq, req=scope();
  const current=()=>id===seq&&form.isConnected&&dialog?.open;
  disposeLaneChoices();record=null;fields.hidden=true;submit.disabled=true;if(remove)remove.disabled=true;session.clear();errors.textContent='';
  form.querySelector('[data-pav-bounds]').textContent='';
  status.textContent=req.sectionId?'กำลังโหลดข้อมูลช่วงทาง…':'เลือกตอนควบคุมก่อน';
  if(!req.sectionId)return;
  try{
   const reply=await pnPublicCsvRequest('review',{...req,action:'form-load'});
   if(!current())return;
   const data=reply.manualRecord;
   if(!data?.fields||data.segmentId!==segId||data.sectionId!==req.sectionId||!data.bounds)throw Error(reply.rows?.[0]?.reason||'ระบบยังไม่พร้อมเปิดฟอร์มบัญชีผิวทาง');
   record=data;cache=new Map((data.fields.lane_details??[]).map(x=>[x.lane,x]));lanes.replaceChildren();keySig='';
   // Existing lane blanks are legacy values, not defaults to write back on edit.
   originalLaneKeys=hasEdit?new Set([...pnPavementLaneKeys(
    pnPavementLaneCount(data.fields.lanes_left)??0,pnPavementLaneCount(data.fields.lanes_right)??0),...cache.keys()]):new Set();
   shoulderOverrides.clear();
   for(const [lane,value] of cache)if(value.shoulder_type)shoulderOverrides.add(lane);
   for(const [key,,type] of PN_PAVEMENT_FORM_FIELDS){
    let val=data.fields[key];
    if(legacyKeys.has(key)){legacy[key]=val;continue;}
    if(!hasEdit){
     if(key==='lanes_left'||key==='lanes_right')val=1;
     if(key==='mission')val='ทางบำรุง';
     if(key==='province_name'&&!val)val='ปัตตานี';
    }
    if((key==='lanes_left'||key==='lanes_right')&&val!=null&&pnPavementLaneCount(val)!==null&&Number(val)>4)el[key].add(new Option(String(val),String(val)));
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
  }catch(e){if(current()){status.textContent='';errors.textContent=e.message;}}
 }
 form.onsubmit=e=>{
  e.preventDefault();if(!record||busy)return;
  void withButtonLock(submit,async()=>{
   errors.textContent='';session.clear();retainLanes();
   const left=laneCount('lanes_left'),right=laneCount('lanes_right');
   if(left===null||right===null||left+right<1)throw Error('เลือกจำนวนช่องซ้ายและขวา 0 ถึง 4 ให้รวมอย่างน้อย 1 ช่อง');
   const values=Object.fromEntries(PN_PAVEMENT_FORM_FIELDS.map(([key])=>[key,legacyKeys.has(key)?legacy[key]:el[key].value]));
   values.surface_type ||= 'AC.'; // Compatibility until the legacy database column is retired.
   values.eq=pnPavementEqValue(el.eq.value,el.eq_first.value,el.eq_second.value,eqChanged);
   values.lane_details=[...lanes.querySelectorAll('[data-pav-lane]')].map(row=>cache.get(row.dataset.pavLane));
   const checked=pnValidatePavementForm(values,record.bounds);
   setBusy(true);
   try{
    const request={...scope(),action:'form-review',patch:{values:checked,expected:record.expected}};
    await pnSavePavementOnce(session,request);
    if(form.isConnected)form.closest('dialog')?.close();
    const current=await refreshHighwayPavementSection(request.sectionId);
    toast(current?'บันทึกบัญชีผิวทางแล้ว':'บันทึกบัญชีผิวทางแล้ว แต่ยังโหลดข้อมูลล่าสุดไม่สำเร็จ');
   }finally{if(form.isConnected)setBusy(false);}
  },err=>{errors.textContent=err.message;});
 };
 form.addEventListener('input',e=>{
  if(!fields.contains(e.target)||isChoiceSearch(e.target)||countChoices.has(e.target))return;
  if(['eq_first','eq_second'].includes(e.target.name)){eqChanged=true;fields.querySelector('[data-pav-eq-legacy]').hidden=true;}
  resetReview();
  if(['km_start_m','km_end_m','lanes_left','lanes_right'].includes(e.target.name))sync();
 });
 for(const button of form.querySelectorAll('[data-pav-jump]'))button.onclick=()=>{
  const target=form.querySelector('#'+button.dataset.pavJump);
  target?.focus({preventScroll:true}); target?.scrollIntoView({block:'start'});
 };
 close.onclick=()=>{if(!busy)form.closest('dialog')?.close();};
 el.sectionId.onchange=load;
 el.sectionId.value=String(segment?.sectionId??highwayState.pavementFilters?.sectionId??'');
 const syncSection=hasEdit?null:mountNativeSmartChoice?.(el.sectionId,'pn-pav-section','ตอนควบคุม');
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
 const hasValue=v=>v!=null&&!['','-','–','—'].includes(String(v).trim());
 const card=(name,list)=>{
  const shown=list.filter(([,value])=>hasValue(value));
  return shown.length?`<section class="card pn-pav-form-section"><h3>${name}</h3><dl class="form-grid pn-pav-detail-dl">${shown.map(([k,v])=>`<div><dt class="sub">${k}</dt><dd>${esc(textValue(v))}</dd></div>`).join('')}</dl></section>`:'';
 };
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
  .filter(([,name])=>hasValue(name)).map(([prefix,name])=>esc(String(name).trim().startsWith(prefix)?String(name).trim():prefix+name));
 const pin='<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 5-8 10-8 10s-8-5-8-10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>';
 const counts=[pnPavementLaneCount(get('lanes_left','lanesLeft')),pnPavementLaneCount(get('lanes_right','lanesRight'))];
 const calculated=pnPavementDistances(get('km_start_m','kmStartM'),get('km_end_m','kmEndM'),...counts);
 const reported=get('two_lane_distance_km','twoLaneDistanceKm');
 const twoLane=calculated.twoLaneDistanceKm??(counts.includes(null)&&hasValue(reported)&&Number(reported)>0?reported:null);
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
  const items=laneKeys.filter(k=>k.startsWith(side)&&(hasValue(byLane.get(k)?.surface_type)||hasValue(byLane.get(k)?.shoulder_type)));
  return items.length?`<div class="pn-pav-lane-side"><h4>${label}</h4><div class="pn-pav-lane-map">${items.map(key=>{
   const lane=byLane.get(key), paint=surface(lane?.surface_type);
   return `<div class="pn-pav-lane-card is-${paint.tone}" aria-label="${pavementTablePresentation.laneLabel(key)}: ${esc(paint.text)}">
    <b>${key}</b>${hasValue(lane?.surface_type)?`<span class="pn-pav-lane-surface">${esc(paint.text)}</span>`:''}
    ${hasValue(lane?.shoulder_type)?`<small>ไหล่ ${esc(lane.shoulder_type)}</small>`:''}
   </div>`;
  }).join('')}</div></div>`:'';
 };
 const laneCards=sideCards('L','ซ้ายทาง')+sideCards('R','ขวาทาง');
 modal(header?'รายละเอียดบัญชีผิวทาง: '+header:'รายละเอียดบัญชีผิวทาง',`<article id="pn-pavement-detail">
  <section class="pn-pav-form-section pn-pav-detail-hero" aria-label="ช่วงกิโลเมตร">
   <div class="pn-pav-detail-chain"><div><span class="sub">ช่วงกิโลเมตร</span><br><strong>${esc(fmt(get('km_start_m','kmStartM')))} – ${esc(fmt(get('km_end_m','kmEndM')))}</strong></div></div>
   <div class="form-grid pn-pav-totals">
    <div><span class="sub">ระยะทาง</span><br><strong data-pav-detail-distance>${esc(textValue(metric(calculated.distanceKm??length)))}</strong></div>
    <div><span class="sub">ระยะทางเทียบ 2 ช่องจราจร</span><br><strong data-pav-detail-two-lane>${esc(textValue(metric(twoLane)))}</strong></div>
   </div>
  </section>
  ${location.length?`<section class="card pn-pav-form-section pn-pav-location" aria-label="พื้นที่">
   ${pin}<div data-pav-location class="pn-pav-location-list">${location.map(x=>`<span class="pn-pav-location-chip">${x}</span>`).join('')}</div>
  </section>`:''}
  ${card('เกาะกลางและลักษณะทาง',[
   ['ช่องซ้าย',get('lanes_left','lanesLeft')],['ช่องขวา',get('lanes_right','lanesRight')],
   ['ประเภทฉนวนกั้นกลาง',get('median_type','medianType')],['ความกว้างฉนวนกั้นกลาง (ม.)',get('median_width_m','medianWidthM')],
   ['ประเภททาง',get('road_type','roadType')],['ลักษณะทาง',get('road_form','roadForm')],['ภารกิจทาง',row.mission],['ค่า EQ',row.eq]
  ])}
  ${laneCards?`<section class="card pn-pav-form-section"><h3>ผิวทางและไหล่ทางรายช่อง</h3><div class="pn-pav-lane-sides">${laneCards}</div></section>`:''}
  ${card('หมายเหตุ',[['หมายเหตุ',row.note]])}
  ${'<div data-pav-private-detail></div>'}
  <div data-pav-archive-review></div>
  <p class="hint" role="status" id="pn-pavement-access-status" data-pav-access-status></p>
  <div class="actions">
   ${renderModalAction('close',{hook:'data-pav-detail-close'})}
   ${PN_PAVEMENT_FORM_ENABLED&&!highwayState.isSyntheticFallback?renderModalAction('add',{hook:'data-pav-detail-add',label:'เพิ่มรายการ',variant:'neutral'}):renderModalAction('add',{label:'เพิ่มรายการ',variant:'neutral',disabled:true,describedBy:'pn-pavement-access-status'})}
   ${PN_PAVEMENT_FORM_ENABLED?`${renderModalAction('edit',{hook:'data-pav-detail-edit',iconOnly:true})}
    ${renderModalAction('delete',{hook:'data-pav-detail-remove',iconOnly:true})}`:''}
  </div>
 </article>`);
 const detail=$('#pn-pavement-detail');
 if(detail){
  detail.querySelector('[data-pav-detail-close]').onclick=()=>detail.closest('dialog')?.close();
  const sectionId=String(get('section_id','sectionId')??'');
  const add=detail.querySelector('[data-pav-detail-add]');
  if(add)add.onclick=()=>{detail.closest('dialog')?.close();void openPnPavementForm();};
  const edit=detail.querySelector('[data-pav-detail-edit]'), remove=detail.querySelector('[data-pav-detail-remove]');
  const reviewBox=detail.querySelector('[data-pav-archive-review]');
  if(edit)edit.onclick=()=>{
   detail.closest('dialog')?.close();
   void openPnPavementForm({id:segmentId,sectionId});
  };
  const startRemoval=()=>withButtonLock(remove,async()=>{
   const scope={kind:'manual',dataset:'pavement',sectionId,segmentId:String(segmentId)};
   reviewBox.innerHTML='<p role="status" class="hint">กำลังตรวจช่วงทางก่อนนำออก…</p>';
   const reply=await pnPublicCsvRequest('review',{...scope,action:'form-load'});
   if(!reply.manualRecord?.expected)throw Error(reply.rows?.[0]?.reason||'ยังไม่พบรายการที่ใช้งาน');
   const session=makeLedgerSaveSession(pnPublicCsvRequest);
   const state=await session.preview({...scope,action:'form-remove',patch:{expected:reply.manualRecord.expected}});
   if(!detail.isConnected||!state)return;
   reviewBox.innerHTML=`<section class="notice" role="group" aria-label="ตรวจรายการก่อนลบ"><strong>ลบออกจากบัญชีที่ใช้งาน?</strong>
     <p>${esc(header)} · กม. ${esc(fmt(get('km_start_m','kmStartM')))} – ${esc(fmt(get('km_end_m','kmEndM')))}</p>
     <p>ช่วงนี้จะไม่แสดงในบัญชีผิวทางหรือแผนที่ แต่ระบบยังเก็บข้อมูลและประวัติเดิมไว้</p>
     ${renderModalAction('cancel',{hook:'data-pav-archive-cancel',label:'ยกเลิกการลบ'})}
    </section>${renderCsvReviewPanel({rows:state.review.rows,manual:true,allowConfirm:state.canConfirm,archiveSegment:true})}`;
   reviewBox.querySelector('[data-pav-archive-cancel]').onclick=()=>{session.clear();reviewBox.replaceChildren();remove.focus();};
   const confirm=reviewBox.querySelector('[data-hw-action="confirm-csv-review"]');
   if(confirm){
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
   if(confirmRemoval)void startRemoval();
  }
 }
}

return {openPnPavementForm,openPnPavementDetail};
}
export {
  PN_PAVEMENT_FORM_ENABLED, createPnPavementDialogs
};
