// Preview only: do not pass these plans into the full registry upsert writer.

const fields=['road no.','cs no.','description','start','end','length'];
const codeKey=value=>highwayCodeSearchKey(value).toLowerCase();
const nameForExport=value=>String(value??'').normalize('NFKC').trim().normalize('NFC');
const active=row=>row?.id&&(row.is_active??row.isActive)===true
 && !row.isReadOnlySample && (row.source_system??row.sourceSystem)!=='synthetic_phase1_sample';
const add=(index,key,value)=>{
 if(!index.has(key))index.set(key,[]);
 index.get(key).push(value);
};
const matchKey=(route,section,start,end)=>JSON.stringify([route,section,start,end]);

/**
 * Review the visible control-section exchange CSV against the complete current registry.
 * Only Description is editable. Route code, control code and both bounds together
 * identify the existing row; Length is a consistency check and is never a patch.
 */
export function planControlSectionCsvReview(text, registry, {depotId=''}={}) {
 const result={fileErrors:[],reviewRows:[],rows:[]};
 const fail=(code,message)=>{
  result.fileErrors.push({code,message});
  return result;
 };
 if(typeof text!=='string'||text.length>2_000_000)return fail('file_size','ไฟล์ CSV ไม่ถูกต้องหรือใหญ่เกินกำหนด');
 const {rows,unterminatedQuote}=tokenizeCsv(text);
 if(unterminatedQuote)return fail('invalid_csv','ไฟล์ CSV มีเครื่องหมายคำพูดไม่ครบ');
 if(rows.length<2)return fail('empty_csv','ไม่พบแถวข้อมูลในไฟล์ CSV');
 if(rows.length>25001)return fail('too_many_rows','ไฟล์ CSV มีข้อมูลเกิน 25,000 แถว');
 const headers=rows[0].map(h=>h.normalize('NFKC').trim().toLowerCase());
 if(headers.length!==fields.length||new Set(headers).size!==fields.length||!fields.every(h=>headers.includes(h))) {
  return fail('unexpected_headers','ต้องใช้ CSV ตอนควบคุมที่มี Road No., CS No., Description, Start, End และ Length เท่านั้น');
 }
 if(!Array.isArray(registry?.routes)||!Array.isArray(registry?.sections)){
  return fail('registry_unavailable','ยังไม่มีทะเบียนล่าสุดสำหรับตรวจไฟล์');
 }
 const wantedDepot=typeof depotId==='string'?depotId.trim():'';
 const knownDepots=new Set(Array.isArray(registry.depots)?registry.depots.map(x=>x?.id).filter(Boolean):[]);
 if((depotId&&!wantedDepot)||wantedDepot&&(registry.depot_assignment_v1!==true||!Array.isArray(registry.depots)
     ||wantedDepot!=='unassigned'&&!knownDepots.has(wantedDepot))){
  return fail('depot_unavailable','ตรวจสอบหมวดทางหลวงที่เลือกไม่ได้ กรุณาโหลดทะเบียนใหม่');
 }
 const routes=new Map(), sections=new Map(), spans=new Map();
 for(const route of registry.routes.filter(active)){
  const code=codeKey(route.route_code??route.routeCode);
  if(code)add(routes,code,route);
 }
 for(const section of registry.sections.filter(active)){
  const routeId=section.route_id??section.routeId;
  const code=codeKey(section.section_code??section.sectionCode);
  const start=parseKmMetresStrict(section.km_start_m??section.kmStartM);
  const end=parseKmMetresStrict(section.km_end_m??section.kmEndM);
  if(!routeId||!code||start===null||end===null||end<=start)continue;
  const entry={section,start,end};
  add(sections,JSON.stringify([routeId,code]),entry);
  add(spans,matchKey(routeId,code,start,end),entry);
 }
 const [routeCol,sectionCol,nameCol,startCol,endCol,lengthCol]=fields.map(h=>headers.indexOf(h));
 const keys=new Map();
 const records=rows.slice(1).map((cells,i)=>{
  const routeCode=(cells[routeCol]??'').trim(),sectionCode=(cells[sectionCol]??'').trim();
  const start=parseKmMetresStrict(cells[startCol]),end=parseKmMetresStrict(cells[endCol]);
  const validKey=routeCode&&sectionCode&&start!==null&&end!==null&&end>start;
  const key=validKey?matchKey(codeKey(routeCode),codeKey(sectionCode),start,end):null;
  if(key)keys.set(key,(keys.get(key)??0)+1);
  return { cells,number:i+2,routeCode,sectionCode,start,end,key };
 });
 for(const {cells,number,routeCode,sectionCode,start,end,key} of records){
  const row={row_no:number,label:'แถว '+number,route_code:routeCode,section_code:sectionCode,km_start_m:start,km_end_m:end};
  const conflict=(code,reason)=>result.reviewRows.push({...row,status:'conflict',code,reason});
  if(cells.length!==fields.length){conflict('invalid_column_count','จำนวนคอลัมน์ในแถวไม่ตรงกับหัวตาราง');continue;}
  if(!key){conflict('missing_identity','ต้องระบุสายทาง ตอนควบคุม และช่วง กม. ที่ถูกต้อง');continue;}
  if(keys.get(key)!==1){conflict('duplicate_identity','พบช่วงสายทางและตอนควบคุมซ้ำในไฟล์');continue;}
  const routeMatches=routes.get(codeKey(routeCode))??[];
  if(routeMatches.length!==1){
   conflict('route_not_unique',routeMatches.length?'พบสายทางใช้งานรหัสเดียวกันหลายรายการ':'ไม่พบสายทางที่ใช้งาน');
   continue;
  }
  const route=routeMatches[0],sectionKey=codeKey(sectionCode);
  const exact=spans.get(matchKey(route.id,sectionKey,start,end))??[];
  if(exact.length!==1){
   const hasSection=sections.has(JSON.stringify([route.id,sectionKey]));
   if(exact.length)conflict('section_ambiguous','พบหลายตอนที่รหัสและช่วง กม. ตรงกัน');
   else if(hasSection)conflict('station_mismatch','ช่วง กม. ไม่ตรงกับทะเบียนเดิม ระบบจะไม่ย้ายช่วงหรือสร้างตอนใหม่');
   else conflict('section_not_found','ไม่พบตอนควบคุมที่ใช้งาน');
   continue;
  }
  const {section}=exact[0];
  const depot=section.depot_id??section.depotId??null;
  if(wantedDepot&&(wantedDepot==='unassigned'?depot!==null:depot!==wantedDepot)){
   conflict('wrong_depot','ตอนควบคุมไม่อยู่ในหมวดที่เลือก');
   continue;
  }
  const length=cells[lengthCol].normalize('NFKC').trim();
  if(length){
   const parts=/^(\d+)(?:\.(\d{1,3}))?$/.exec(length);
   const metres=parts?Number(parts[1])*1000+Number((parts[2]??'').padEnd(3,'0')):NaN;
   if(metres!==end-start){conflict('length_mismatch','ระยะทางไม่ตรงกับช่วง กม. ระบบจะไม่แก้ค่าคำนวณ');continue;}
  }
  const before=section.section_name??section.sectionName;
  if(typeof before!=='string'||!before.trim()){
   conflict('missing_current_name','ตรวจชื่อเดิมไม่ได้ กรุณาโหลดทะเบียนใหม่');
   continue;
  }
  const after=cells[nameCol].trim(),exported=nameForExport(before);
  const sheetQuoted=/^[=+@-]/.test(exported)&&exported!=='-'?"'"+exported:exported;
  row.route_code=route.route_code??route.routeCode;
  row.section_code=section.section_code??section.sectionCode;
  row.section_id=section.id;
  row.depot_id=depot;
  if(!after||after===before||after===exported||after===sheetQuoted){
   result.reviewRows.push({...row,status:'unchanged'});continue;
  }
  if(after.length>300||/[\u0000-\u001f\u007f]/.test(after)){
   conflict('invalid_name','ชื่อตอนต้องอยู่บรรทัดเดียวและไม่เกิน 300 ตัวอักษร');
   continue;
  }
  const updatedAt=section.updated_at??section.updatedAt;
  if(typeof updatedAt!=='string'||!Number.isFinite(Date.parse(updatedAt))){
   conflict('missing_revision','ตรวจรุ่นข้อมูลเดิมไม่ได้ กรุณาโหลดทะเบียนใหม่');
   continue;
  }
  result.reviewRows.push({...row,status:'changed',changes:[{field:'section_name',label:'ชื่อตอนควบคุม',before,after}]});
  result.rows.push({row_no:number,
   expected:{section_id:section.id,route_id:route.id,route_code:row.route_code,section_code:row.section_code,
    km_start_m:start,km_end_m:end,depot_id:depot,updated_at:updatedAt,section_name:before},
   patch:{section_name:after}});
 }
 return result;
}
