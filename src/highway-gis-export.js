// Export projections use the user's table and exact recorded source, never the map fallback overlay.
const pnGisDatasetLabels = Object.freeze({
 routes:'ทะเบียนสายทาง',sections:'ตอนควบคุม',pavement:'บัญชีผิวทาง',row:'บัญชีเขตทาง'
});
const pnGisValue=(row,camel,snake)=>row?.[camel]??row?.[snake];
const pnGisNumber=value=>value==null||String(value).trim()===''||!Number.isFinite(Number(value))?null:Number(value);
const pnGisText=value=>String(value??'').trim().slice(0,160);
const pnGisStation=(row,which)=>pnGisNumber(which==='start'?pnGisValue(row,'kmStartM','km_start_m'):pnGisValue(row,'kmEndM','km_end_m'));
const pnGisScope=(row,owner)=>pnGisStation(owner,'start')!==null&&pnGisStation(owner,'end')>pnGisStation(owner,'start')&&
 pnGisStation(row,'start')===pnGisStation(owner,'start')&&pnGisStation(row,'end')===pnGisStation(owner,'end');
const pnGisReal=row=>row&&!row.isReadOnlySample&&!/^synthetic/.test(pnGisValue(row,'sourceSystem','source_system')??'');
const pnGisId=(row,key)=>String(row?.[key]??'');
const pnGisSide=value=>['left','right','both'].includes(value)?value:null;
function pnGisParts(geometry){
 const lines=geometry?.type==='LineString'?[geometry.coordinates]:geometry?.type==='MultiLineString'?geometry.coordinates:null;
 if(!Array.isArray(lines)||!lines.length||!lines.every(line=>Array.isArray(line)&&line.length>=2&&line.every(p=>
  Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90)&&line.some(p=>p[0]!==line[0][0]||p[1]!==line[0][1])))return null;
 return lines;
}
function pnGisIndex(rows,key){
 const dest=new Map();
 if(!Array.isArray(rows))return dest;
 for(const item of rows)if(pnGisId(item,key)){
  const id=pnGisId(item,key), existing=dest.get(id);
  if(existing)existing.push(item);else dest.set(id,[item]);
 }
 return dest;
}
function pnGisExactLines(candidates,owner,sectionId){
 const accepted=(candidates??[]).filter(row=>pnGisId(row,'section_id')===sectionId&&pnGisScope(row,owner)&&pnGisSide(row.side)&&pnGisParts(row.geometry));
 const sides=new Set(accepted.map(row=>row.side));
 if(!accepted.length||sides.size!==accepted.length||(sides.has('both')&&sides.size!==1))return [];
 return accepted;
}
function pnGisFeature(properties,geometry){
 return {type:'Feature',properties,geometry};
}
function pnGisSectionLabel(row){
 return [pnGisValue(row,'routeCode','route_code'),pnGisValue(row,'sectionCode','section_code'),pnGisValue(row,'sectionName','section_name')].map(pnGisText).filter(Boolean).join(' ');
}
function pnGisRouteLabel(row){
 return [pnGisValue(row,'routeCode','route_code'),pnGisValue(row,'officialName','official_name')].map(pnGisText).filter(Boolean).join(' ');
}
const pnGisKmLabel=value=>{
 if(value==null)return '';
 const [metres,decimal]=String(+(value%1000).toFixed(2)).split('.');
 return Math.floor(value/1000)+'+'+metres.padStart(3,'0')+(decimal?'.'+decimal:'');
};
const pnGisKnown=(row,key)=>pnGisText(pnGisValue(row,key.replace(/_([a-z])/g,(_,c)=>c.toUpperCase()),key));

export function buildHighwayGisExport({dataset,rows,registry,operationalSource,depotId,selectedId}){
 const label=pnGisDatasetLabels[dataset];
 if(!label)throw Error('ไม่รองรับตารางนี้');
 const sectionLines=pnGisIndex(operationalSource?.section_lines,'section_id');
 const pavementLines=pnGisIndex(operationalSource?.pavement_lines,'segment_id');
 const sections=(registry?.sections??[]).filter(pnGisReal);
 const sectionsByRoute=new Map();
 for(const section of sections){
  const routeId=String(pnGisValue(section,'routeId','route_id')??'');
  if((section.isActive??section.is_active)!==false&&routeId){
   const group=sectionsByRoute.get(routeId);
   if(group)group.push(section);else sectionsByRoute.set(routeId,[section]);
  }
 }
 const depotNames=new Map((registry?.depots??[]).map(item=>[String(item.id),pnGisText(item.name)]));
 const sectionById=new Map(sections.map(row=>[String(row.id),row]));
 const matched=(rows??[]).filter(row=>pnGisReal(row)&&(!selectedId||String(row.id)===selectedId));
 const features=[];
 let exportable=0,partial=0,missingSections=0;
 for(const row of matched){
  const id=String(row.id),route_code=pnGisKnown(row,'route_code');
  if(!route_code)continue;
  if(dataset==='routes'){
   const linked=sectionsByRoute.get(id)??[];
   const lines=linked.map(sec=>pnGisExactLines(sectionLines.get(String(sec.id)),sec,String(sec.id)));
   const missing=lines.filter(pieces=>!pieces.length).length;
   missingSections+=missing;
   if(missing&&missing!==linked.length)partial++;
   const routeProps={dataset,route_code,official_name:pnGisKnown(row,'official_name'),section_count:linked.length,is_active:(row.isActive??row.is_active)!==false};
   // Whole-route export preserves exact section business identity and uses disjoint features, not a synthetic connector.
   for(let i=0;i<linked.length;i++)for(const piece of lines[i]){
    const sec=linked[i];
    features.push(pnGisFeature({...routeProps,section_code:pnGisKnown(sec,'section_code'),km_start_m:pnGisStation(sec,'start'),km_end_m:pnGisStation(sec,'end'),side:piece.side},piece.geometry));
   }
   if(lines.some(pieces=>pieces.length))exportable++;
   continue;
  }
  const sectionId=dataset==='sections'?id:String(pnGisValue(row,'sectionId','section_id')??'');
  const section=sectionById.get(sectionId);
  const section_code=pnGisKnown(row,'section_code');
  const km_start_m=pnGisStation(row,'start'),km_end_m=pnGisStation(row,'end');
  if(!section||!section_code||km_start_m==null||!(km_end_m>km_start_m))continue;
  const identity={dataset,route_code,section_code,km_start_m,km_end_m,distance_km:+((km_end_m-km_start_m)/1000).toFixed(5)};
  if(dataset==='row'){
   if(!pnGisSide(row.side)||!pnGisParts(row.recordedGeometry))continue;
   features.push(pnGisFeature({...identity,side:row.side,row_width_left_m:pnGisNumber(row.rowWidthLeftM),
    row_width_right_m:pnGisNumber(row.rowWidthRightM),row_width_m:pnGisNumber(row.totalRowWidthM)},row.recordedGeometry));
   exportable++;
   continue;
  }
  const pavementSide=dataset==='pavement'?pnGisSide(row.side):null;
  const candidates=(dataset==='sections'?sectionLines:pavementLines).get(id);
  const pieces=pnGisExactLines(pavementSide&&pavementSide!=='both'?candidates?.filter(item=>item.side===pavementSide):candidates,row,sectionId);
  if(!pieces.length)continue;
  const properties=dataset==='sections'?{
   section_name:pnGisKnown(row,'section_name'),depot_name:depotNames.get(String(section.depot_id??''))??'',is_active:(row.isActive??row.is_active)!==false
  }:{
   surface_type:pnGisKnown(row,'surface_type'),road_type:pnGisKnown(row,'road_type'),
   survey_year:pnGisNumber(pnGisValue(row,'surveyYear','survey_year')),lane:pnGisText(row.lane),
   lanes_total:pnGisNumber(row.lanesTotal),lanes_left:pnGisNumber(row.lanesLeft),lanes_right:pnGisNumber(row.lanesRight),
   tambon_name:pnGisText(row.tambonName??row.subdistrict),amphoe_name:pnGisText(row.amphoeName??row.district),
   province_name:pnGisText(row.provinceName??row.province)
  };
  exportable++;
  for(const piece of pieces)features.push(pnGisFeature({...identity,...properties,side:piece.side},piece.geometry));
 }
 const one=matched.length===1?matched[0]:null;
 const depot=depotNames.get(String(depotId??''));
 const routeCodes=new Set(matched.map(row=>pnGisKnown(row,'route_code')).filter(Boolean));
 const matchedRoute=routeCodes.size===1?(registry?.routes??[]).filter(route=>routeCodes.has(pnGisKnown(route,'route_code'))):[];
 const routeScope=matchedRoute.length===1?pnGisRouteLabel(matchedRoute[0]):'';
 const name=one?(dataset==='routes'?pnGisRouteLabel(one):[pnGisSectionLabel(one),
  dataset==='sections'?'':[pnGisKmLabel(pnGisStation(one,'start')),pnGisKmLabel(pnGisStation(one,'end'))].filter(Boolean).join('-')
 ].filter(Boolean).join(' ')):depot?'หมวดทางหลวง'+depot+(routeScope?' '+routeScope:''):routeScope||'ตามตัวกรอง';
 return {label,name,matched:matched.length,exportable,missing:matched.length-exportable,partial,missingSections,
  collection:{type:'FeatureCollection',features}};
}

export function highwayGisFilename(label,name,extension,now=new Date()){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',
  month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(now).map(({type,value})=>[type,value]));
 const stem=([label,name].filter(Boolean).join('_').replace(/[\u0000-\u001f\\/:*?"<>|]/g,'-').replace(/\s+/g,' ').trim()).slice(0,124).replace(/[. ]+$/g,'');
 return stem+'_'+parts.year+'-'+parts.month+'-'+parts.day+'_'+parts.hour+parts.minute+parts.second+'.'+extension;
}
