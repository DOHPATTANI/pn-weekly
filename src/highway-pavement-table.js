// The register and Asset History share these four cells; actions belong to the register only.
export const pavementTablePresentation = Object.freeze({
 laneLabel(lane, withSide=true) {
  const key=/^([LR])([1-9]\d*)$/.exec(lane);
  return (key&&withSide?(key[1]==='L'?'ซ้ายทาง ':'ขวาทาง '):'')+'ช่อง '+(key?key[2]:lane);
 },
 headings: Object.freeze(['สายทาง / ตอนควบคุม','ช่วง กม.','ชนิดผิวทาง / ช่องจราจร','พื้นที่']),
 cells(seg, esc, showRecordedDetails=false) {
  const admin=highwayPavementAdmin(seg);
  const area=[admin.tambon && 'ต.' + admin.tambon,admin.amphoe && 'อ.' + admin.amphoe,admin.province && 'จ.' + admin.province].filter(Boolean).join(' · ');
  const split=[seg.lanesLeft != null && `ซ้าย ${seg.lanesLeft}`,seg.lanesRight != null && `ขวา ${seg.lanesRight}`].filter(Boolean).join(' / ');
  const derived=showRecordedDetails && seg.lanesLeft != null && seg.lanesRight != null ? seg.lanesLeft+seg.lanesRight : null;
  const total=seg.lanesTotal ?? derived;
  const laneInfo=total != null ? `${total} ช่อง${split ? ` · ${split}` : ''}` : (split || (showRecordedDetails ? 'ไม่ระบุจำนวนช่อง' : seg.lane && seg.lane !== 'all' ? ( /^[LR][1-9]\d*$/.test(seg.lane) ? pavementTablePresentation.laneLabel(seg.lane) : seg.lane ) : 'ทุกช่อง'));
  const roadInfo=[...new Set([seg.roadType,seg.roadForm].filter(Boolean))].join(' · ');
  const laneDetails=seg.laneDetails??seg.lane_details;
  const lanes=Array.isArray(laneDetails)?laneDetails:[];
  const surfaces=[...new Set(lanes.map(lane=>lane?.surface_type??lane?.surfaceType).filter(Boolean))];
  const aggregate=seg.surfaceType && seg.surfaceType!=='ไม่ระบุ' ? seg.surfaceType : '';
  if(showRecordedDetails && !surfaces.length && aggregate)surfaces.push(aggregate);
  let recorded='';
  if(showRecordedDetails){
   const laneGroups=[['L','ซ้ายทาง',seg.lanesLeft],['R','ขวาทาง',seg.lanesRight]].map(([side,label,count])=>{
    if(count===0)return '';
    const entries=new Map(), laneCode=new RegExp('^'+side+'[1-9][0-9]*$');
    for(const item of lanes){
     const value=item?.surface_type??item?.surfaceType;
     if(laneCode.test(item?.lane)&&value)entries.set(item.lane,[...new Set([...(entries.get(item.lane)??[]),value])]);
    }
    const recorded=[...entries].filter(([,values])=>values.length===1).sort(([a],[b])=>+a.slice(1)-+b.slice(1));
    return recorded.length ? `<div class="hw-pav-lanes"><span class="hw-pav-lane-side">${label}</span><ul aria-label="${label}">${recorded.map(([key,[surface]])=>
     `<li class="hw-pav-lane-chip" aria-label="${pavementTablePresentation.laneLabel(key)} (${key}): ${esc(surface)}"><span>${key}</span><strong>${esc(surface)}</strong></li>`
    ).join('')}</ul></div>` : '';
   }).join('');
   const width=seg.widthM==null?'':`ผิวทาง ${{both:'รวม ',left:'ซ้าย ',right:'ขวา '}[seg.side]||''}${seg.widthM} ม.`;
   const median=[seg.medianType,seg.medianWidthM==null?'':`${seg.medianWidthM} ม.`].filter(Boolean).join(' · ');
   const extras=[width,median,aggregate&&!surfaces.includes(aggregate)?`ผิวรวม ${aggregate}`:''].filter(Boolean).join(' · ');
   recorded=laneGroups+(extras ? `<div class="sub">${esc(extras)}</div>` : '');
  }
  return `<td class="hw-pav-route"><div class="hw-pav-heading"><strong>ทล. ${esc(seg.routeCode)} · ${esc(seg.sectionCode)}</strong></div><div class="sub">${esc(seg.sectionName || '–')}${seg.isReadOnlySample ? ' · <span class="hw-sample-tag">ตัวอย่าง</span>' : ''}</div></td>
   <td class="tabular-nums hw-pav-chain"><strong>${esc(seg.kmStartLabel)} – ${esc(seg.kmEndLabel)}</strong><div class="sub">ระยะทาง ${esc(seg.lengthKm.toFixed(3))} กม.</div></td>
   <td class="hw-pav-surface">${surfaces.map(surface=>`<span class="hw-surface-pill is-${/^ac\.?$/i.test(surface)?'ac':/^conc\.?$/i.test(surface)?'conc':'other'}">${esc(surface)}</span>`).join(' ')}<div class="sub">${esc(laneInfo)}${roadInfo ? ` · ${esc(roadInfo)}` : ''}${showRecordedDetails&&['left','right'].includes(seg.side) ? ` · ${esc(seg.sideLabel)}` : ''}</div>${recorded}</td>
   <td class="hw-pav-location">${esc(area || '–')}</td>`;
 }
});
