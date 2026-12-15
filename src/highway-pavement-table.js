// The register and Asset History share these four cells; actions belong to the register only.
export const pavementTablePresentation = Object.freeze({
 headings: Object.freeze(['สายทาง / ตอนควบคุม','ช่วง กม.','ชนิดผิวทาง / ช่องจราจร','พื้นที่']),
 cells(seg, esc, showRecordedDetails=false) {
  const admin=highwayPavementAdmin(seg);
  const area=[admin.tambon && 'ต.' + admin.tambon,admin.amphoe && 'อ.' + admin.amphoe,admin.province && 'จ.' + admin.province].filter(Boolean).join(' · ');
  const split=[seg.lanesLeft != null && `ซ้าย ${seg.lanesLeft}`,seg.lanesRight != null && `ขวา ${seg.lanesRight}`].filter(Boolean).join(' / ');
  const derived=showRecordedDetails && seg.lanesLeft != null && seg.lanesRight != null ? seg.lanesLeft+seg.lanesRight : null;
  const total=seg.lanesTotal ?? derived;
  const laneInfo=total != null ? `${total} ช่อง${split ? ` · ${split}` : ''}` : (split || (showRecordedDetails ? 'ไม่ระบุจำนวนช่อง' : seg.lane && seg.lane !== 'all' ? seg.lane : 'ทุกช่อง'));
  const roadInfo=[...new Set([seg.roadType,seg.roadForm].filter(Boolean))].join(' · ');
  const laneDetails=seg.laneDetails??seg.lane_details;
  const lanes=Array.isArray(laneDetails)?laneDetails:[];
  const surfaces=[...new Set(lanes.map(lane=>lane?.surface_type??lane?.surfaceType).filter(Boolean))];
  const aggregate=seg.surfaceType && seg.surfaceType!=='ไม่ระบุ' ? seg.surfaceType : '';
  if(showRecordedDetails && !surfaces.length && aggregate)surfaces.push(aggregate);
  let recorded='';
  if(showRecordedDetails){
   const sides={L:[],R:[],other:[]};
   for(const item of lanes){
    const surface=item?.surface_type??item?.surfaceType,lane=item?.lane;
    if(typeof lane==='string'&&lane&&surface)(sides[lane[0]]||sides.other).push(lane+':'+surface);
   }
   const perLane=Object.values(sides).filter(group=>group.length).map(group=>group.join(' ')).join(' / ');
   const width=seg.widthM==null?'':`ผิวทาง ${{both:'รวม ',left:'ซ้าย ',right:'ขวา '}[seg.side]||''}${seg.widthM} ม.`;
   const median=[seg.medianType,seg.medianWidthM==null?'':`${seg.medianWidthM} ม.`].filter(Boolean).join(' · ');
   const extras=[width,median,aggregate&&!surfaces.includes(aggregate)?`ผิวรวม ${aggregate}`:''].filter(Boolean).join(' · ');
   recorded=[perLane,extras].filter(Boolean).map(line=>`<div class="sub">${esc(line)}</div>`).join('');
  }
  return `<td class="hw-pav-route"><div class="hw-pav-heading"><strong>ทล. ${esc(seg.routeCode)} · ${esc(seg.sectionCode)}</strong></div><div class="sub">${esc(seg.sectionName || '–')}${seg.isReadOnlySample ? ' · <span class="hw-sample-tag">ตัวอย่าง</span>' : ''}</div></td>
   <td class="tabular-nums hw-pav-chain"><strong>${esc(seg.kmStartLabel)} – ${esc(seg.kmEndLabel)}</strong><div class="sub">ระยะทาง ${esc(seg.lengthKm.toFixed(3))} กม.</div></td>
   <td class="hw-pav-surface">${surfaces.map(surface=>`<span class="hw-surface-pill is-${/^ac\.?$/i.test(surface)?'ac':/^conc\.?$/i.test(surface)?'conc':'other'}">${esc(surface)}</span>`).join(' ')}<div class="sub">${esc(laneInfo)}${roadInfo ? ` · ${esc(roadInfo)}` : ''}${showRecordedDetails&&['left','right'].includes(seg.side) ? ` · ${esc(seg.sideLabel)}` : ''}</div>${recorded}</td>
   <td class="hw-pav-location">${esc(area || '–')}</td>`;
 }
});
