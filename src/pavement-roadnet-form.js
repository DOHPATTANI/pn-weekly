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
// Coverage is complete only when every metre of the selected section has a known, unambiguous value.
export function selectAssetPavementTwoLaneTotal(segments,section) {
 const metres = km => Number.isFinite(km) ? Number((km * 1000).toFixed(6)) : NaN;
 const spans = segments.map(seg => ({seg,start:metres(seg.startKm),end:metres(seg.endKm)}))
  .sort((a,b)=>a.start-b.start||a.end-b.end);
 if(!spans.length)return {km:null,complete:false,overlap:false};
 let known = 0, total = 0, end = section?.kmStartM;
 let complete = Number.isFinite(end) && Number.isFinite(section?.kmEndM);
 for(const [i,{seg,start,end:next}] of spans.entries()){
  if(!Number.isFinite(start)||!Number.isFinite(next)||next<=start)
   return {km:null,complete:false,overlap:false};
  if(i&&start<end)return {km:null,complete:false,overlap:true};
  if(start!==end)complete=false;
  end=next;
  const value=seg.conflictedLaneCounts ? null : pnPavementDistances(start,next,seg.leftLanes,seg.rightLanes).twoLaneDistanceKm
   ?? (Number.isFinite(seg.eq2Lane)&&seg.eq2Lane>0?seg.eq2Lane:null);
  if(value===null)complete=false;
  else {known++;total+=value;}
 }
 return {km:known?total:null,complete:complete&&end===section?.kmEndM,overlap:false};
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
