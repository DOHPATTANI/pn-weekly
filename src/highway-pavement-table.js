// The register and Asset History share these cells; actions belong to the register only.
const knownPavementLaneCount=count=>Number.isInteger(count)&&count>=0&&count<=4;
const pavementLaneTotal=({lanesLeft,lanesRight})=>knownPavementLaneCount(lanesLeft)&&knownPavementLaneCount(lanesRight)?lanesLeft+lanesRight:null;
const pavementRecordedLanes=(seg,side,count)=>{
 if(count===0)return [];
 const laneDetails=seg.laneDetails??seg.lane_details;
 const lanes=Array.isArray(laneDetails)?laneDetails:[];
 const entries=new Map(),laneCode=new RegExp('^'+side+'[1-9][0-9]*$');
 for(const item of lanes){
  const value=item?.surface_type??item?.surfaceType;
  if(laneCode.test(item?.lane)&&value)entries.set(item.lane,[...new Set([...(entries.get(item.lane)??[]),value])]);
 }
 return [...entries].filter(([,values])=>values.length===1).sort(([a],[b])=>+a.slice(1)-+b.slice(1));
};
export const pavementTablePresentation = Object.freeze({
 laneLabel(lane, withSide=true) {
  const key=/^([LR])([1-9]\d*)$/.exec(lane);
  return (key&&withSide?(key[1]==='L'?'ซ้ายทาง ':'ขวาทาง '):'')+'ช่อง '+(key?key[2]:lane);
 },
 headings: Object.freeze(['สายทาง / ตอนควบคุม','ช่วง กม.','ชนิดผิวทาง / ช่องจราจร','ช่องจราจร','พื้นที่']),
 ledgerHeadings: Object.freeze(['สายทาง / ตอนควบคุม','ช่วง กม.','ช่องจราจร','ชนิดผิวทาง','พื้นที่']),
 sortValue(seg,key) {
  if(key==='laneTotal')return pavementLaneTotal(seg);
  if(key==='laneSurfaces'){
   const lanes=[...pavementRecordedLanes(seg,'L',seg.lanesLeft),...pavementRecordedLanes(seg,'R',seg.lanesRight)];
   return lanes.map(([lane,[surface]])=>lane+' '+surface).join(' | ');
  }
  if(key==='area'){
   const {province,amphoe,tambon}=highwayPavementAdmin(seg);
   return [tambon,amphoe,province];
  }
  return seg[key];
 },
 cells(seg, esc, showRecordedDetails=false, {ledger=false}={}) {
  const admin=highwayPavementAdmin(seg);
  const area=[admin.province && 'จ.' + admin.province,admin.amphoe && 'อ.' + admin.amphoe,admin.tambon && 'ต.' + admin.tambon].filter(Boolean).join(' · ');
  const {lanesLeft,lanesRight}=seg;
  const total=pavementLaneTotal(seg);
  const laneInfo=[lanesLeft!=null && 'ซ้าย '+lanesLeft,lanesRight!=null && 'ขวา '+lanesRight,
   ...new Set([seg.roadType,seg.roadForm].filter(Boolean))].filter(Boolean).join(' · ');
  const laneGroups=[['L','ซ้ายทาง',lanesLeft],['R','ขวาทาง',lanesRight]].map(([side,label,count])=>{
   const recorded=pavementRecordedLanes(seg,side,count);
   return recorded.length ? `<div class="hw-pav-lanes"><span class="hw-pav-lane-side">${label}</span><ul aria-label="${label}">${recorded.map(([key,[surface]])=>
    `<li class="hw-pav-lane-chip" aria-label="${pavementTablePresentation.laneLabel(key)} (${key}): ${esc(surface)}"><span>${key}</span><strong>${esc(surface)}</strong></li>`
   ).join('')}</ul></div>` : '';
  }).join('');
  const ledgerArea=[admin.tambon && 'ต.' + admin.tambon,admin.amphoe && 'อ.' + admin.amphoe,admin.province && 'จ.' + admin.province].filter(Boolean).join(' · ');
  const ledgerSummary=[knownPavementLaneCount(lanesLeft)?'ซ้าย '+lanesLeft:'ซ้าย ไม่ระบุ',knownPavementLaneCount(lanesRight)?'ขวา '+lanesRight:'ขวา ไม่ระบุ',...new Set([seg.roadType,seg.roadForm].filter(Boolean))].join(' · ');
  const ledgerCount=total==null?'ไม่ระบุจำนวนช่องจราจร':total+' ช่องจราจร';
  const ledgerGroups=[['L','ซ้ายทาง',lanesLeft],['R','ขวาทาง',lanesRight]].map(([side,label,count])=>{
   const recorded=pavementRecordedLanes(seg,side,count);
   const missing=knownPavementLaneCount(count)?Math.max(0,count-recorded.length):0;
   return recorded.length||missing?'<div class="hw-pav-lanes"><span class="hw-pav-lane-side">'+label+'</span><ul aria-label="'+label+'">'+recorded.map(([key,[surface]])=>'<li class="hw-pav-lane-chip" aria-label="'+pavementTablePresentation.laneLabel(key)+' ('+key+'): '+esc(surface)+'"><span>'+key+'</span><strong>'+esc(surface)+'</strong></li>').join('')+'</ul>'+(missing?'<span class="sub hw-pav-lane-missing">ไม่ระบุผิวทาง '+missing+' ช่อง</span>':'')+'</div>':'';
  }).join('');
  const width=seg.widthM==null?'':`ผิวทาง ${{left:'ซ้าย',right:'ขวา',both:'รวม'}[seg.side]??'ไม่ระบุฝั่ง'} ${seg.widthM} ม.`;
  const median=[seg.medianType,seg.medianWidthM==null?'':`${seg.medianWidthM} ม.`].filter(Boolean).join(' · ');
  const extras=showRecordedDetails?[width,median].filter(Boolean).join(' · '):'';
  return `<td class="hw-pav-route"><div class="hw-pav-heading"><strong>ทล. ${esc(seg.routeCode)} · ${esc(seg.sectionCode)}</strong></div><div class="sub">${esc(seg.sectionName || '–')}${seg.isReadOnlySample ? ' · <span class="hw-sample-tag">ตัวอย่าง</span>' : ''}</div></td>
   <td class="tabular-nums hw-pav-chain"><strong>${esc(seg.kmStartLabel)} – ${esc(seg.kmEndLabel)}</strong><div class="sub">ระยะทาง ${esc(seg.lengthKm.toFixed(3))} กม.</div></td>
   ${ledger? `<td class="tabular-nums hw-pav-total"><strong class="hw-pav-lane-count">${esc(ledgerCount)}</strong><div class="sub hw-pav-lane-summary">${esc(ledgerSummary)}</div></td>
   <td class="hw-pav-surface">${ledgerGroups||'<span class="sub">ไม่ระบุ</span>'}</td>
   <td class="hw-pav-location"><span class="hw-pav-area-desktop">${esc(ledgerArea || '–')}</span><span class="hw-pav-area-mobile">${esc(area || '–')}</span></td>`: `<td class="hw-pav-surface"><strong class="hw-pav-lane-count">จำนวนช่องจราจร</strong><div class="sub hw-pav-lane-summary">${esc(laneInfo)}</div>${laneGroups}${extras ? `<div class="sub">${esc(extras)}</div>` : ''}</td>
   <td class="tabular-nums hw-pav-total"><strong>${esc(total ?? '–')}</strong></td>
   <td class="hw-pav-location">${esc(area || '–')}</td>`}`;
 }
});
