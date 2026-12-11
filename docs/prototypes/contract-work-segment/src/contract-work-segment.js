import {contractPavementCoverage} from './contract-pavement-coverage.js';

const sideLabels={left:'ซ้ายทาง',right:'ขวาทาง',both:'ข้อมูลทั้งสองฝั่ง (ไม่แยกฝั่ง)'};
const directions=new Map([['LT','ซ้ายทาง'],['RT','ขวาทาง'],['LT+RT','ทั้งสองฝั่ง']]);
const kmFmt=new Intl.NumberFormat('th-TH',{minimumFractionDigits:3,maximumFractionDigits:3});
const distance=n=>n==null?'ยังคำนวณไม่ได้':kmFmt.format(n/1000)+' กม.';
export function parseChainage(raw){
 const value=String(raw??'').trim().replace(/^กม\.\s*/,'').replace(/[๐-๙]/g,d=>String(d.charCodeAt(0)-0xe50));
 const plus=value.match(/^(\d{1,6})\s*\+\s*(\d{1,3})$/);
 if(plus)return Number(plus[1])*1000+Number(plus[2]);
 const km=value.match(/^(\d{1,6})(?:\.(\d{1,3}))?$/);
 return km?Number(km[1])*1000+Number((km[2]??'').padEnd(3,'0')):null;
}
const asChainage=n=>Math.floor(n/1000)+'+'+String(n%1000).padStart(3,'0');
const sid=x=>String(x??'');
const active=x=>(x.is_active??x.isActive)!==false;
function range(section){
 const start=section?.km_start_m??section?.kmStartM;
 const end=section?.km_end_m??section?.kmEndM;
 return Number.isInteger(start)&&Number.isInteger(end)&&end>=start?[start,end]:null;
}
export function eligibleRows(rows, segment) {
 const {workspaceId,sectionId,surveyYear,kmStartM,kmEndM,direction}=segment;
 if(!workspaceId||!sectionId||!directions.has(direction)||!Number.isInteger(surveyYear)||!Number.isInteger(kmStartM)||!Number.isInteger(kmEndM)||kmEndM<=kmStartM)return [];
 const sides=direction==='LT'?['left','both']:direction==='RT'?['right','both']:['left','right','both'];
 const seen=new Set();
 return rows.filter(r=>{
  if(!r.id||seen.has(r.id)||r.workspace_id!==workspaceId||r.section_id!==sectionId||r.survey_year!==surveyYear
   ||r.is_active!==true||!sides.includes(r.side)||!Number.isInteger(r.km_start_m)||!Number.isInteger(r.km_end_m)
   ||r.km_start_m<0||r.km_end_m<=r.km_start_m||r.km_end_m<=kmStartM||r.km_start_m>=kmEndM)return false;
  seen.add(r.id);return true;
 });
}
// UI owns draft state only. The caller's injected adapter is read-only; there is no persist hook.
export function mountContractWorkSegment(root,{workspaceId,routes,sections,years,inventory,initial={}}) {
 root.replaceChildren(); root.classList.add('pn-work-segment');
 const el=(tag,text)=>{const node=root.ownerDocument.createElement(tag);if(text!=null)node.textContent=text;return node;};
 const renderOpts=(select,opts,placeholder)=>select.replaceChildren(new Option(placeholder,''),...opts.map(([id,text])=>new Option(text,id)));
 const grid=el('div');grid.className='form-grid';root.append(grid);
 const field=(label,tag='select')=>{const wrap=el('label',label),input=el(tag);wrap.className='field';wrap.append(input);grid.append(wrap);return input;};
 const route=field('สายทางจากทะเบียน'),section=field('ตอนควบคุมจากทะเบียน');
 const start=field('กม. เริ่มต้น','input'),end=field('กม. สิ้นสุด','input');
 const direction=field('ฝั่งที่ทำงาน'),year=field('ปีสำรวจผิวทาง');
 for(const x of [start,end])x.placeholder='เช่น 10+100';
 renderOpts(route,routes.filter(active).map(r=>[sid(r.id),'ทล.'+(r.route_code??r.routeCode)+' · '+(r.official_name??r.officialName??'')]),'เลือกสายทาง');
 renderOpts(direction,[...directions],'ยังไม่ระบุฝั่ง');
 renderOpts(year,years.filter(Number.isInteger).map(yr=>[yr,yr<2400?'พ.ศ. '+(yr+543):'พ.ศ. '+yr]),'เลือกปีสำรวจ');
 route.value=sid(initial.routeId);direction.value=directions.has(initial.direction)?initial.direction:'';year.value=sid(initial.surveyYear);
 start.value=initial.kmStart??'';end.value=initial.kmEnd??'';
 const fields=el('fieldset');fields.append(el('legend','รายการผิวทางที่ตรงกับช่วงงาน'));root.append(fields);
 const status=el('p');status.setAttribute('role','status');root.append(status);
 const results=el('div');results.className='pn-segment-results';root.append(results);
 root.append(el('p','ฉบับร่างเท่านั้น · การเลือกผิวทางจะยังไม่ถูกบันทึก'));
 let selected=new Set();
 const choices=()=>sections.filter(s=>active(s)&&sid(s.route_id??s.routeId)===route.value);
 const fillSections=keep=>{renderOpts(section,route.value?choices().map(s=>[sid(s.id),(s.section_code??s.sectionCode)+' · '+(s.section_name??s.sectionName??'')]):[],'เลือกตอนควบคุม');section.value=keep; if(!section.value)section.value='';section.disabled=!route.value;};
 fillSections(sid(initial.sectionId));
 const current=()=>({workspaceId,sectionId:section.value,kmStartM:parseChainage(start.value),kmEndM:parseChainage(end.value),direction:direction.value,surveyYear:year.value?Number(year.value):null});
 const knownRange=()=>range(choices().find(s=>sid(s.id)===section.value));
 const validSpan=x=>Number.isInteger(x.kmStartM)&&Number.isInteger(x.kmEndM)&&x.kmEndM>x.kmStartM;
 const inBounds=x=>{const r=knownRange();return !r||(x.kmStartM>=r[0]&&x.kmEndM<=r[1]);};
 const listFor=x=>inBounds(x)?eligibleRows(inventory,x):[];
 const show=()=>{
  results.replaceChildren();const x=current();
  if(validSpan(x))results.append(el('p','ระยะทางจริงของช่วงงาน: '+distance(x.kmEndM-x.kmStartM)));
  if(!validSpan(x)||!inBounds(x)||!x.sectionId||!x.direction||!x.surveyYear)return;
  const data=contractPavementCoverage(x,listFor(x).filter(r=>selected.has(r.id)));
  for(const side of data.sides){
   const pane=el('section');pane.append(el('h4',sideLabels[side.side]),el('p','ระยะที่มีข้อมูลผิวทาง: '+distance(side.actualCoveredM)),el('p','ระยะทางเทียบ 2 ช่องจราจร: '+distance(side.equivalentTwoLaneM)));
   if(!side.records.some(r=>r.mapSource==='recorded-side'))pane.append(el('p','ไม่มีแนวเส้นสำรวจของฝั่งนี้'));
   results.append(pane);
  }
  if(data.shared.length)results.append(el('p','ข้อมูลทั้งสองฝั่ง '+data.shared.length+' รายการ: แสดงแยก ไม่รวมในระยะของแต่ละฝั่ง'));
 };
 const render=()=>{
  fields.replaceChildren(el('legend','รายการผิวทางที่ตรงกับช่วงงาน'));
  const x=current(),list=listFor(x),ids=new Set(list.map(r=>r.id));selected=new Set([...selected].filter(id=>ids.has(id)));
  status.textContent=!route.value?'เลือกสายทางก่อน':!section.value?'เลือกตอนควบคุมก่อน':!validSpan(x)?'ระบุช่วง กม. ที่ถูกต้อง (สิ้นสุดต้องมากกว่าเริ่มต้น)':!inBounds(x)?'ช่วง กม. อยู่นอกขอบเขตตอนควบคุม':!x.direction?'ระบุฝั่งที่ทำงานก่อนเลือกผิวทาง':!x.surveyYear?'เลือกปีสำรวจผิวทาง':!list.length?'ไม่พบรายการผิวทางที่ตรงกัน':'เลือกเฉพาะรายการผิวทางที่ใช้กับช่วงงาน';
  for(const group of ['left','right','both']){
   const rows=list.filter(r=>r.side===group);if(!rows.length)continue;
   fields.append(el('h4',sideLabels[group]));
   for(const row of rows){
    const label=el('label'),box=el('input');box.type='checkbox';box.checked=selected.has(row.id);
    label.append(box,el('span',[row.lane||'ไม่ระบุช่อง',row.surface_type||'ไม่ระบุผิวทาง',asChainage(row.km_start_m)+'–'+asChainage(row.km_end_m)].join(' · ')));
    label.className='pn-segment-check';
    box.addEventListener('change',()=>{if(box.checked)selected.add(row.id);else selected.delete(row.id);show();});
    fields.append(label);
   }
  }
  show();
 };
 route.addEventListener('change',()=>{selected.clear();fillSections('');render();});
 for(const pick of [section,direction,year])pick.addEventListener('change',()=>{selected.clear();render();});
 for(const input of [start,end])input.addEventListener('input',render);
 render();
 return {readDraft(){return {...current(),routeId:route.value,pavementRowIds:[...selected]};}};
}
