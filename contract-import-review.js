import {isScopedRegistryFile} from './province-g3.js';
// A file cannot authorize an explicit highway link. Retain only a provable incumbent.
const importRoadFields=['routeNumber','controlSection','sectionName','kmStart','kmEnd'];
const segmentBusinessKeys=[...importRoadFields,'direction','routeNote'];
const segmentText=v=>String(v??'').trim();
export const systemSegmentBusiness=seg=>Object.fromEntries(segmentBusinessKeys.filter(k=>segmentText(seg[k])).map(k=>[k,segmentText(seg[k])]));
const segmentContains=(span,flat)=>Object.entries(flat).every(([k,v])=>segmentText(span?.[k])===segmentText(v));
export function systemRegistryFileRow(row){
 const spans=(row.segments||[]).map(systemSegmentBusiness).filter(x=>Object.keys(x).length);
 const projected={...row,segments:spans.length>1?spans:undefined};
 for(const key of segmentBusinessKeys)projected[key]=spans.length>1?undefined:spans.length===1?spans[0][key]:row[key];
 return projected;
}
export function registryImportSegments(row,prior,canonicalData,system=false){
 const flat=Object.fromEntries([...importRoadFields,'routeNote','direction'].filter(k=>segmentText(row[k])).map(k=>[k,row[k]]));
 const structured=Array.isArray(row.segments)&&row.segments.length;
 let supplied=structured?row.segments:importRoadFields.some(k=>Object.hasOwn(flat,k))?[flat]:null;
 const old=Array.isArray(prior?.segments)?prior.segments:[];
 if(system&&Object.keys(flat).length&&!structured){
  if(old.some(span=>segmentContains(span,flat))||(prior&&segmentContains(prior,flat)))return {segments:old.length?old:undefined,error:''};
  if(old.length>1)return {segments:undefined,error:'สัญญานี้มีหลายช่วงทาง กรุณาแก้ผ่านคอลัมน์ช่วงทาง JSON หรือข้ามรายการ'};
  if(old.length===1)supplied=[{...systemSegmentBusiness(old[0]),...systemSegmentBusiness(flat)}];
 }
 if(system&&structured&&Object.keys(flat).length&&!segmentContains(supplied[0],flat)&&!(prior&&segmentContains(prior,flat)))return {segments:undefined,error:'คอลัมน์ช่วงทางกับช่วงทาง JSON ไม่ตรงกัน กรุณาใช้เพียงรูปแบบเดียว'};
 const error='ช่วงทางที่เชื่อมไว้เดิมจับคู่กับไฟล์ไม่ได้แน่นอน กรุณาตรวจและแก้ในหน้าสัญญาก่อนนำเข้า';
 if(!supplied)return {segments:undefined,error:''};
 if(supplied.some(x=>!x||typeof x!=='object'||Array.isArray(x)))return {segments:undefined,error:'ข้อมูลช่วงทางในไฟล์ไม่ถูกต้อง'};
 const links=['highwaySectionId','highwayRouteId','highwaySectionLabel','highwayLinkedAt'];
 if(system&&supplied.some(x=>segmentBusinessKeys.some(k=>x[k]!=null&&!['string','number'].includes(typeof x[k]))||!Object.keys(systemSegmentBusiness(x)).length))return {segments:undefined,error:'ข้อมูลช่วงทางในไฟล์ไม่ถูกต้อง'};
 const withoutIds=system?systemSegmentBusiness:data=>Object.fromEntries(Object.entries(data).filter(([key])=>!links.includes(key))),clean=supplied.map(withoutIds),oldBusiness=old.map(withoutIds);
 const key=seg=>JSON.stringify(importRoadFields.map(k=>segmentText(seg[k])));
 if(canonicalData(clean)===canonicalData(oldBusiness))return {segments:old,error:''};
 if(system&&structured)for(const span of clean){
  const identity=key(span),peers=oldBusiness.filter(x=>key(x)===identity);
  const blanks=['direction','routeNote'].filter(k=>!span[k]&&peers.some(p=>p[k]));
  if(!blanks.length)continue;
  if(peers.length!==1||clean.filter(x=>key(x)===identity).length!==1)return {segments:undefined,error:'ช่วงทางซ้ำ ทำให้รักษาฝั่งหรือหมายเหตุเดิมไม่ได้ กรุณาระบุให้ครบหรือข้ามรายการ'};
  for(const k of blanks)span[k]=peers[0][k];
 }
 if(system&&canonicalData(clean)===canonicalData(oldBusiness))return {segments:old,error:''};
 const next=clean.map(x=>{
  if(!system)return {...x};
  const same=old.filter(y=>key(x)===key(y));
  if(same.length!==1||clean.filter(y=>key(x)===key(y)).length!==1)return {...x};
  return {...Object.fromEntries(Object.entries(same[0]).filter(([k])=>!segmentBusinessKeys.includes(k)&&!links.includes(k))),...x};
 });
 for(const prior of old){
  if(!prior.highwaySectionId)continue;
  const identity=key(prior),oldMatches=old.filter(x=>key(x)===identity),matches=clean.map((x,i)=>key(x)===identity?i:-1).filter(i=>i>=0);
  if(oldMatches.length!==1||matches.length!==1)return {segments:undefined,error};
  Object.assign(next[matches[0]],Object.fromEntries(links.filter(k=>Object.hasOwn(prior,k)).map(k=>[k,prior[k]])));
 }
 return {segments:next,error:''};
}
export function registryImportRoadNote(row,prior,normalized,canonicalData,p301WorkRule){
 const hasRoad=seg=>importRoadFields.some(k=>k!=='sectionName'&&String(seg[k]??'').trim())||seg.highwaySectionId;
 const segments=normalized??prior?.segments??[];
 if(p301WorkRule(row.workCode||prior?.workCode).assetCategory==='สิ่งก่อสร้าง'&&!segments.some(hasRoad))return 'งานสิ่งก่อสร้างนอกช่วงทาง: ไม่จับคู่';
 if(normalized===undefined||canonicalData(segments)===canonicalData(prior?.segments||[]))return 'ไม่มีช่วงทางใหม่ให้จับคู่';
 if(!segments.some(hasRoad))return 'ไม่มีข้อมูลช่วงทางให้จับคู่อัตโนมัติ';
 const incomplete=segments.some(x=>!x.highwaySectionId&&importRoadFields.some(k=>!String(x[k]??'').trim()));
 if(incomplete)return 'ข้อมูลช่วงทางไม่ครบ: ช่วงที่ขาดข้อมูลจะไม่จับคู่อัตโนมัติ ให้เลือกตอนเองในหน้าสัญญาหลังนำเข้า';
 return 'ระบบจะตรวจทะเบียนเมื่อบันทึก จับคู่อัตโนมัติเฉพาะเลขทางหลวง รหัสและชื่อตอน และ กม.ต้น–ปลาย ที่ตรงกับตอนใช้งานหนึ่งเดียว ถ้าข้อมูลไม่ครบหรือขัดกัน ให้เลือกตอนเองในหน้าสัญญาหลังนำเข้า';
}

const roadCode=v=>/^\d+$/.test(String(v??'').trim())?String(v).trim().replace(/^0+(?=\d)/,''):'';
const sectionName=v=>String(v??'').normalize('NFKC').trim().replace(/\s+/g,' ').replace(/\s*[-‐‑–—−]\s*/g,' - ').toLowerCase();
const metre=v=>{if(typeof v==='number')return Number.isSafeInteger(v)&&v>=0?v:null;const m=String(v??'').normalize('NFKC').trim().match(/^(\d{1,13})\+(\d{1,3})$/);const n=m?Number(m[1])*1000+Number(m[2]):null;return Number.isSafeInteger(n)?n:null;};
const stamp=n=>Math.floor(n/1000)+'+'+String(n%1000).padStart(3,'0');

// Mirror the strict SQL rule for display only; never claim an inferred ID is the stored FK.
export function resolveImportedContractSection(seg,registry){
 if(!seg||String(seg.highwaySectionId??'').trim())return null;
 const code=roadCode(seg.routeNumber),control=roadCode(seg.controlSection),name=sectionName(seg.sectionName),start=metre(seg.kmStart),end=metre(seg.kmEnd);
 if(!code||!control||!name||start===null||end===null||start>end)return null;
 const routes=new Map((registry?.routes??[]).filter(r=>(r.is_active??r.isActive)===true&&roadCode(r.route_code??r.routeCode)===code&&(!seg.highwayRouteId||String(r.id)===String(seg.highwayRouteId))).map(r=>[String(r.id),r]));
 const names=[name,name.replace(/\s+ตอน\s+\d+$/,'')];
 const matches=(registry?.sections??[]).filter(s=>{
  const from=s.km_start_m??s.kmStartM,to=s.km_end_m??s.kmEndM,n=sectionName(s.section_name??s.sectionName);
  return s.id&&(s.is_active??s.isActive)===true&&routes.has(String(s.route_id??s.routeId))&&roadCode(s.section_code??s.sectionCode)===control
   &&n&&names.includes(n)&&Number.isSafeInteger(from)&&Number.isSafeInteger(to)&&start>=from&&start<to&&end<=to;
 });
 return matches.length===1?matches[0]:null;
}
export function contractImportSplitProposal(seg,registry){
 if(!seg||seg.highwaySectionId)return null;
 const code=roadCode(seg.routeNumber),control=roadCode(seg.controlSection),name=sectionName(seg.sectionName),start=metre(seg.kmStart),end=metre(seg.kmEnd);
 if(!code||!control||!name||start===null||end===null||start>=end)return null;
 const routes=(Array.isArray(registry?.routes)?registry.routes:[]).filter(r=>r.is_active===true&&roadCode(r.route_code)===code);
 if(routes.length!==1)return null;
 const active=(Array.isArray(registry?.sections)?registry.sections:[]).filter(s=>s.is_active===true&&s.route_id===routes[0].id).map(s=>({s,start:s.km_start_m,end:s.km_end_m}));
 if(active.some(x=>!Number.isSafeInteger(x.start)||!Number.isSafeInteger(x.end)||x.start<0||x.start>=x.end))return null;
 const pieces=active.filter(x=>x.end>start&&x.start<end).sort((a,b)=>a.start-b.start);
 if(pieces.length<2||pieces[0].start>start||pieces.at(-1).end<end)return null;
 if(![pieces[0],pieces.at(-1)].some(({s})=>roadCode(s.section_code)===control&&[name,name.replace(/\s+ตอน\s+\d+$/,'')].includes(sectionName(s.section_name))))return null;
 if(pieces.some(({s,start,end},i)=>!roadCode(s.section_code)||!sectionName(s.section_name)||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=end||(i>0&&pieces[i-1].end!==start)))return null;
 return {source:seg,sectionKeys:pieces.map(({s,start,end})=>[s.id,start,end]),segments:pieces.map(({s,start:a,end:b})=>({...seg,routeNumber:routes[0].route_code,controlSection:s.section_code,sectionName:s.section_name,kmStart:stamp(Math.max(start,a)),kmEnd:stamp(Math.min(end,b))}))};
}
export function contractSegmentDisplay(inferSegmentDirectionSide,key,value){
 if(key!=='direction')return value||'ยังไม่ระบุ';
 const side=inferSegmentDirectionSide([{direction:value}]);return side==='ยังไม่ระบุฝั่ง'&&value?value:side;
}
export function contractImportSplitText(s){return 'ทล.'+s.routeNumber+' / '+s.controlSection+' '+s.sectionName+' · กม.'+s.kmStart+'–'+s.kmEnd;}

export function contractImportSplitMarkup(proposals,index,esc){
 if(!proposals?.some(Boolean))return '';
 return proposals.map((proposal,i)=>proposal?`<details><summary>ทางเลือกแยกช่วงทางที่ ${i+1} · ค่าเริ่มต้น: แยกและผูกตอนเมื่อยืนยันนำเข้า</summary><p>${esc(contractImportSplitText(proposal.source))}</p><ul>${proposal.segments.map(s=>`<li>${esc(contractImportSplitText(s))}</li>`).join('')}</ul><label>การนำเข้าช่วงทาง <select data-import-split="${index}:${i}"><option value="split">ใช้ช่วงที่แยก</option><option value="keep">คงแถวเดิมโดยไม่ผูก</option></select></label></details>`:'').join('');
}
export function contractImportConfirmSplits(items,chosen,values,registry,canonicalData){
 return items.map(item=>{
  if(!chosen.has(String(item.index))||item.errors.length||!item.importRoadSegments)return item;
  let changed=false;
  const next=item.importRoadSegments.flatMap((segment,i)=>{
   const choice=values.get(item.index+':'+i);if(!choice)return segment;
   const accepted=item.proposals?.[i],current=contractImportSplitProposal(segment,registry);
   if(!accepted||!current||canonicalData(accepted)!==canonicalData(current))throw Error('ทะเบียนทางหลวงเปลี่ยน กรุณาอ่านไฟล์และตรวจทางเลือกใหม่ก่อนนำเข้า');
   if(choice!=='split')return segment;
   changed=true;return current.segments;
  });
  if(!changed)return item;const record={...item.record,segments:next};if(isScopedRegistryFile(record))for(const key of segmentBusinessKeys)delete record[key];return {...item,record};
 });
}
