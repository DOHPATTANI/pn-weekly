// Read-only summary. No unsupported CSV values (or unknown raw columns) enter the write plan.
const nonblank=v=>!!String(v??'').trim()&&!/^[-–—]$/.test(String(v).trim());
const activeKeys={
 pavement:['route_code','section_code','survey_year','km_start','km_end','side','lane','surface_type','width_m'],
 row:['route_code','section_code','km_start','km_end','side','row_width_left_m','row_width_right_m','legal_reference','row_width_m']
};
const ledger=new Set(['lanes_left','lanes_right','median_type','median_width_m','road_type','road_form','tambon_name','amphoe_name']);
export function summarizeCsvProjection(kind,parsed,pavementLengthValidated=false) {
 const keys=new Set(activeKeys[kind]);
 // ROW total is checked against L+R; interval source distance is calculated from canonical chainage.
 if(kind==='pavement'&&pavementLengthValidated)keys.add('distance_km');
 const mapped=new Map(Object.entries(parsed.columns).map(([k,h])=>[h,k]));
 return parsed.headers.flatMap(header=>{
  const key=mapped.get(header);
  if(keys.has(key))return [];
  const rowNumbers=parsed.records.flatMap((r,i)=>nonblank(r.raw[header])?[i+1]:[]);
  if(!rowNumbers.length)return [];
  let availability='ยังไม่มีช่องกรอกในทะเบียน';
  if(kind==='pavement'&&ledger.has(key))availability='กรอกได้ที่ Asset › ประวัติทรัพย์สิน (เป็นบัญชีแยกจากทะเบียน)';
  if(kind==='pavement'&&['lanes_total','two_lane_distance_km'].includes(key))availability='ระบบคำนวณในบัญชี Asset แยกจากทะเบียน ไม่ได้เก็บค่าจากไฟล์นี้';
  return [{header:header.slice(0,160),rowNumbers,availability}];
 });
}
