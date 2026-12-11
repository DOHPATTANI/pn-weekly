// Contract coverage is independent of navigation. Never infer a side for a shared inventory row.
const CONTRACT_SIDES = { LT:['left'], RT:['right'], 'LT+RT':['left','right'] };
function coveredLength(intervals) {
 let total=0, tail=-1;
 for (const [start,end] of [...intervals].sort((a,b)=>a[0]-b[0])) {
  total+=Math.max(0,end-Math.max(start,tail));
  tail=Math.max(tail,end);
 }
 return total;
}
export function contractPavementCoverage(segment, linkedInventory) {
 const {workspaceId,sectionId,kmStartM,kmEndM,direction,surveyYear}=segment;
 const requested=Object.hasOwn(CONTRACT_SIDES,direction)?CONTRACT_SIDES[direction]:null;
 if(!workspaceId||!sectionId||!requested||!Number.isInteger(surveyYear)
    ||!Number.isInteger(kmStartM)||!Number.isInteger(kmEndM)||kmStartM<0||kmEndM<=kmStartM)
  throw new TypeError('ระบุตอนควบคุม ช่วง กม. ฝั่ง และปีสำรวจให้ครบก่อนสรุปผิวทาง');
 const grouped={left:[],right:[],shared:[]};
 for (const row of linkedInventory) {
  if(row.workspace_id!==workspaceId||row.section_id!==sectionId||row.survey_year!==surveyYear||row.is_active!==true)
   throw new Error('รายการผิวทางไม่ตรงกับขอบเขตช่วงงานหรือปีสำรวจ');
  if(!['left','right','both'].includes(row.side)||!Number.isInteger(row.km_start_m)||!Number.isInteger(row.km_end_m))
   throw new TypeError('ข้อมูลช่วงหรือฝั่งของผิวทางไม่ถูกต้อง');
  if(row.side!=='both'&&!requested.includes(row.side))continue;
  const start=Math.max(kmStartM,row.km_start_m),end=Math.min(kmEndM,row.km_end_m);
  if(end<=start)continue;
  const lane=String(row.lane??'').trim().toUpperCase();
  const key=row.side==='both'?'shared':row.side;
  const laneVerified=(key==='left'&&/^L[1-9]\d*$/.test(lane))||(key==='right'&&/^R[1-9]\d*$/.test(lane));
  grouped[key].push({id:row.id, side:row.side, lane, laneVerified, startM:start,endM:end,surfaceType:row.surface_type, widthM:row.width_m,
   mapSource:row.side!=='both'&&row.geometry?'recorded-side':'reference-only'});
 }
 const sides=requested.map(side=>{
  const records=grouped[side], lanes=new Map();
  for(const r of records) if(r.laneVerified) {
   if(!lanes.has(r.lane))lanes.set(r.lane,[]);
   lanes.get(r.lane).push([r.startM,r.endM]);
  }
  return {side, records,
   actualCoveredM:records.length?coveredLength(records.map(r=>[r.startM,r.endM])):null,
   equivalentTwoLaneM:records.length&&records.every(r=>r.laneVerified)?[...lanes.values()].reduce((n,x)=>n+coveredLength(x),0)/2:null};
 });
 return {contractLengthM:kmEndM-kmStartM,sides,shared:grouped.shared};
}

