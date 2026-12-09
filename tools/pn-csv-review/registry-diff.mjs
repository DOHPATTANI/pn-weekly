// Roadnet3 CSV-only preview. Never turn this projection into a legacy full-row upsert.
const pnText = value => typeof value === 'string' ? value.normalize('NFC').trim() : '';
const pnNonblank = value => {const t=pnText(value); return t && t!=='-' ? t : null;};
const pnCode = value => /^\d{1,12}$/.test(String(value??'').trim()) ? String(value).trim().replace(/^0+(?=\d)/,'') : null;
const pnMeter = value => {
 if (typeof value==='string' && !/^\d+$/.test(value.trim())) return null;
 if (typeof value!=='number' && typeof value!=='string') return null;
 const n=Number(value);return Number.isInteger(n)&&n>=0&&n<=2147483647?n:null;
};
const pnOwner = value => String(value??'').trim().toUpperCase();
const pnCmpText = (field,value) => {
 const t=pnNonblank(value);
 return field==='section_name'&&t ? t.replace(/\s*[-–—]\s*/g,' - ').replace(/\s+/g,' ') : t;
};
const pnOld = (record,snake,camel) => Object.hasOwn(record,snake)?[true,record[snake]]:Object.hasOwn(record,camel)?[true,record[camel]]:[false,null];
const pnClosed = record => record.is_active===false||record.isActive===false;
const pnIsoDate = value => {
 if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
 const d=new Date(value+'T00:00:00.000Z');
 return Number.isFinite(d.valueOf()) && d.toISOString().slice(0,10)===value;
};

export function planPnRegistryCsv(parsed, registry) {
 const fields=[
  ['section_name','sectionName','ชื่อตอนควบคุม'],
  ['district_code','districtCode','แขวงทางหลวง'],
  ['subdistrict_code','subdistrictCode','หมวดทางหลวง'],
  ['valid_from','validFrom','วันที่ประกาศ']
 ];
 const errors=[...(parsed?.errors??[])];
 if (!Array.isArray(parsed?.records)||!parsed.records.length) errors.push('ไม่พบรายการในไฟล์ทะเบียน');
 if (!Array.isArray(registry?.routes)||!Array.isArray(registry?.sections)) errors.push('ไม่ได้โหลดทะเบียนเดิมครบ');
 const owner='DOH';
 const byRoute=new Map();
 for(const r of registry?.routes??[]){
  if(pnOwner(r.network_owner_code??r.networkOwnerCode)!==owner) continue;
  const code=pnCode(r.route_code??r.routeCode);
  if(!code)continue;
  const a=byRoute.get(code)??[];a.push(r);byRoute.set(code,a);
 }
 const sections=new Map();
 for(const s of registry?.sections??[]){
  const routeId=s.route_id??s.routeId;
  const lo=pnMeter(s.km_start_m??s.kmStartM),hi=pnMeter(s.km_end_m??s.kmEndM);
  const code=pnCode(s.section_code??s.sectionCode);
  if(!routeId)continue;
  const a=sections.get(routeId)??[];a.push({record:s,lo,hi,code});sections.set(routeId,a);
 }
 const idx=new Map(),plans=[], routeAdds=new Map();
 for(const src of parsed?.records??[]){
  const routeCode=pnText(src.route_code),sectionCode=pnText(src.section_code),name=pnNonblank(src.section_name);
  const route=pnCode(routeCode),section=pnCode(sectionCode),start=pnMeter(src.km_start_m),end=pnMeter(src.km_end_m);
  const row={sourceIndex:src.sourceIndex,owner,routeCode,sectionCode,start,end,status:'conflict',sectionId:null,routeId:null,changes:[],values:null,expected:null,reason:null};
  const reject=reason=>{row.status='conflict';row.reason=reason;return row;};
  let state;
  if(src.errors?.length||!route||!section||!name||start===null||end===null||start>=end)
   state=reject('รหัสสาย รหัสตอน หรือช่วง กม. ใน CSV ไม่ถูกต้อง');
  else{
   const list=idx.get(route)??[];list.push(row);idx.set(route,list);
   const r=byRoute.get(route)??[];
   if(r.length>1||r.length===1&&!r[0].id) state=reject('ทะเบียนเดิมมีสายทางตรงกันไม่เพียงหนึ่งรหัส');
   else if(r.length===1&&pnClosed(r[0])) {row.status='protected';row.reason='สายทางเดิมถูกปิดใช้งาน';state=row;}
   else {
    row.routeId=r[0]?.id??null;
    const oldSections=sections.get(row.routeId)??[];
    const intersects=oldSections.filter(s=>s.lo===null||s.hi===null||s.code===null||(s.lo<end&&start<s.hi));
    const exact=intersects.find(s=>s.code===section&&s.lo===start&&s.hi===end);
    if(intersects.length>1||intersects.length===1&&!exact||exact&&!exact.record.id)
     state=reject('ช่วง กม. ทับกับทะเบียนเดิมหรือจับคู่ตอนเดิมไม่ได้');
    else if(exact&&pnClosed(exact.record)){row.sectionId=exact.record.id;row.status='protected';row.reason='ตอนควบคุมเดิมถูกปิดใช้งาน';state=row;}
    else {
     const old=exact?.record;
     row.sectionId=old?.id??null;
     const propose={section_name:[name]};
     // Existing Roadnet merge stores the readable district/depot label in these legacy columns.
     // If the existing row uses the numeric source code and both code/name were supplied, keep its representation.
     const district=[pnNonblank(src.district_name),pnNonblank(src.district_code)].filter(Boolean);
     const depot=[pnNonblank(src.depot_name),pnNonblank(src.depot_code)].filter(Boolean);
     if(district.length)propose.district_code=district;
     if(depot.length)propose.subdistrict_code=depot;
     if(pnNonblank(src.proclaim_date)){
      if(!pnIsoDate(src.proclaim_date))state=reject('วันที่ประกาศใน CSV ไม่ใช่วันที่จริง');
      else propose.valid_from=[src.proclaim_date];
     }
     if(!state){
      const changes=[],values={},expected={};
      for(const [field,alias,label] of fields){
       const choices=propose[field];
       if(!choices)continue;
       const [known,oldValue]=old?pnOld(old,field,alias):[true,null];
       if(!known){state=reject('ไม่ได้โหลดค่าเดิมของ '+label);break;}
       const previous=pnCmpText(field,oldValue);
       if(choices.some(v=>pnCmpText(field,v)===previous||
          (['district_code','subdistrict_code'].includes(field)&&pnCode(v)!==null&&pnCode(v)===pnCode(previous)))) continue;
       const next=(['district_code','subdistrict_code'].includes(field)&&pnCode(previous)!==null
            ? (choices.find(v=>pnCode(v)!==null)??choices[0]) : choices[0]);
       changes.push({field,label,oldValue:oldValue??null,newValue:next});
       values[field]=next;
       if(old)expected[field]=oldValue??null;
      }
      if(!state){
       row.status=old?(changes.length?'changed':'unchanged'):'added';
       row.changes=changes;
       row.values=old?values:{section_code:sectionCode,km_start_m:start,km_end_m:end,...values};
       row.expected=old?expected:null;
       state=row;
       if(!r.length&&!routeAdds.has(route))
        routeAdds.set(route,{network_owner_code:owner,route_code:routeCode,official_name:'ทางหลวงแผ่นดินหมายเลข '+routeCode});
      }
     }
    }
   }
  }
  plans.push(state);
 }
 // Any overlaps in a CSV route, including duplicate identical rows, block the affected rows; adjacent windows are valid.
 for(const list of idx.values()){
  list.sort((a,b)=>a.start-b.start||a.end-b.end);
  let far=null;
  for(const row of list){
   if(far&&row.start<far.end){
    for(const p of [far,row]){p.status='conflict';p.reason='ช่วง กม. ในไฟล์ซ้ำหรือทับกัน';p.changes=[];p.values=null;p.expected=null;}
   }
   if(!far||row.end>far.end)far=row;
  }
 }
 const counts={added:0,changed:0,unchanged:0,protected:0,conflict:0};
 for(const row of plans)counts[row.status]++;
 const canApply=!errors.length&&!counts.conflict&&counts.added+counts.changed>0;
 const newRoutes=[...routeAdds.entries()].filter(([code])=>plans.some(p=>p.status==='added'&&!p.routeId&&pnCode(p.routeCode)===code)).map(([,r])=>r);
 return {rows:plans,newRoutes,counts,errors,canApply};
}
