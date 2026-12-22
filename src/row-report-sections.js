// An official control section can have disconnected district intervals stored under distinct stable IDs.
const logicalSectionFinite=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
export function containsLogicalSectionRange(section,row){
 return logicalSectionFinite(section?.kmStartM)&&logicalSectionFinite(section?.kmEndM)&&
  logicalSectionFinite(row.kmStartM)&&logicalSectionFinite(row.kmEndM)&&row.kmStartM<row.kmEndM&&
  row.kmStartM>=section.kmStartM&&row.kmEndM<=section.kmEndM;
}
const logicalSectionConflict=()=>{throw Error('ตอนควบคุมรหัสเดียวกันมีข้อมูลขัดแย้ง กรุณาตรวจทะเบียนทางหลวงก่อนส่งออก');};
export function resolveLogicalControlSections(sections){
 const byCode=new Map(),seen=new Set();
 for(const s of sections){
  const id=String(s.id??'');
  if(!id||seen.has(id))throw Error('ข้อมูลตอนควบคุมซ้ำหรือไม่สมบูรณ์');
  if(s.isActive===false||!/^\d{4}$/.test(s.routeCode)||!/^\d{4}$/.test(s.sectionCode)||!String(s.sectionName??'').trim())
   throw Error('กรุณาตรวจข้อมูลตอนควบคุมจากทะเบียนทางหลวงก่อนส่งออก');
  seen.add(id);
  const name=s.routeCode+' '+s.sectionCode;
  if(!byCode.has(name))byCode.set(name,[]);
  byCode.get(name).push(s);
 }
 return [...byCode.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([name,members])=>{
  if(members.length>1){
   const anchor=members[0];
   if(typeof anchor.routeId!=='string'||!anchor.routeId.trim()||typeof anchor.depotId!=='string'||!anchor.depotId.trim())logicalSectionConflict();
   if(members.some(s=>s.sectionName!==anchor.sectionName||s.routeId!==anchor.routeId||s.depotId!==anchor.depotId||
    !logicalSectionFinite(s.kmStartM)||!logicalSectionFinite(s.kmEndM)||s.kmStartM>=s.kmEndM))logicalSectionConflict();
   members.sort((a,b)=>a.kmStartM-b.kmStartM);
   if(members.some((s,i)=>i>0&&s.kmStartM<members[i-1].kmEndM))logicalSectionConflict();
  }
  return {name,section:members[0],members,ranges:members.map(s=>({start:s.kmStartM,end:s.kmEndM}))};
 });
}
export function resolveRowReportGroups({rows,sections,sectionId='',sectionIds=null}){
 if(!Array.isArray(rows)||!rows.length)throw Error('ไม่พบรายการบัญชีเขตทางตามตัวกรอง');
 if(!Array.isArray(sections))throw Error('ข้อมูลทะเบียนตอนควบคุมไม่พร้อม');
 const byId=new Map(),registry=new Map(),selected=String(sectionId??'');
 const selectedMembers=sectionIds===null?(selected?new Set([selected]):null):new Set(sectionIds.map(String));
 for(const s of sections){
  const id=String(s.id??'');
  if(!id||registry.has(id))throw Error('ข้อมูลตอนควบคุมซ้ำหรือไม่สมบูรณ์');
  registry.set(id,s);
 }
 for(const row of rows){
  const id=String(row.sectionId??'');
  if(selectedMembers&&!selectedMembers.has(id))throw Error('รายงานไม่ตรงกับตอนควบคุมที่เลือก');
  if(!registry.has(id))throw Error('กรุณาตรวจข้อมูลตอนควบคุมจากทะเบียนทางหลวงก่อนส่งออก');
  if(!byId.has(id))byId.set(id,[]);
  byId.get(id).push(row);
 }
 return resolveLogicalControlSections([...byId.keys()].map(id=>registry.get(id))).map(g=>{
  const items=g.members.flatMap(s=>{
   const items=byId.get(String(s.id));
   if((g.members.length>1||selectedMembers?.size>1)&&items.some(r=>!containsLogicalSectionRange(s,r)))logicalSectionConflict();
   return items;
  });
  return {...g,items:items.sort((a,b)=>a.kmStartM-b.kmStartM||a.kmEndM-b.kmEndM)};
 });
}
