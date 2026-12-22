// Page module: /asset-history (/pn-weekly/asset-history)
// Only the Asset History page owns these browse bindings and deferred redraws.
export function createAssetHistoryChoiceLifecycle(){
 const bindings=[];
 let cancel;
 return {
  track(binding){if(binding)bindings.push(binding);},
  defer(picker,paint){
   cancel?.();
   const area=picker.closest('.ah-filter-card'),events=new AbortController();
   let pointer=null,frame=0,focusId=picker.id;
   const queue=()=>{
    if(pointer!==null||frame||events.signal.aborted)return;
    frame=requestAnimationFrame(()=>{
     frame=0;
     if(pointer!==null||area.querySelector('.pn-smart-choice-trigger[aria-expanded="true"]'))return;
     cancel?.();paint(focusId);
    });
   };
   const observer=new MutationObserver(records=>{
    const trigger=records.findLast(record=>record.target.classList.contains('pn-smart-choice-trigger'))?.target;
    if(trigger)focusId=trigger.id;
    queue();
   });
   cancel=()=>{observer.disconnect();events.abort();if(frame)cancelAnimationFrame(frame);cancel=null;};
   observer.observe(area,{attributes:true,subtree:true,attributeFilter:['aria-expanded']});
   const capture={capture:true,signal:events.signal};
   document.addEventListener('pointerdown',event=>{pointer=event.pointerId;},capture);
   for(const type of ['pointerup','pointercancel'])document.addEventListener(type,event=>{
    if(pointer===event.pointerId){pointer=null;queue();}
   },capture);
  },
  dispose(){cancel?.();for(const binding of bindings.splice(0))binding.dispose?.();}
 };
}
export function selectAssetPavementTableRows(context, highwayState, selectPavementViewModel) {
 if (!context?.matched || !context.sectionId || highwayState?.isSyntheticFallback) return [];
 const sectionId = String(context.sectionId);
 const pavementSegments = (highwayState?.pavementForDiagram?.(sectionId) ?? highwayState?.pavementSegments ?? []).filter(row =>
  String(row?.sectionId ?? row?.section_id ?? '') === sectionId
  && !row.isReadOnlySample && (row.sourceSystem ?? row.source_system) !== 'synthetic_phase2_sample');
 return selectPavementViewModel({ registryData: highwayState?.registryData, pavementSegments, filters: { sectionId } }).filteredSegments;
}
export const createAssetHistoryDetail = getBindings => (history, group, contract) => {
 const { esc, fmt, fmtKmPlus, inferSegmentDirectionSide, kmMetres } = getBindings();
 const station = value => { const metres=kmMetres(value);return metres===null?'ยังไม่ระบุ':'กม. '+fmtKmPlus(metres/1000); };
 const range = s => station(s.kmStart)+' – '+station(s.kmEnd);
 const amount = history.amount == null ? 'ยังไม่ระบุ' : history.amount.toLocaleString('th-TH',{maximumFractionDigits:2})+' บาท';
 return `<header class="record-overview"><h3 class="record-title">${esc(history.contract)}</h3><p>${esc(history.title)}</p></header><div class="record-sections pn-grouped-detail">
 ${group('สรุปรายการประวัติ', [['ระยะทางที่ระบุได้',history.distanceKm==null?'ยังไม่ระบุ':history.distanceKm.toFixed(3)+' กม.'],['ยอดเบิกจ่ายจริง',amount],['วันที่หมดประกันสัญญา',maintenanceWarranty(contract,history.workCode)?.display||'ยังไม่ระบุ'],['ขอบเขตยอดเงิน',history.amountIsContractTotal?'ยอดรวมทั้งสัญญา ครอบคลุมหลายสายทางหรือช่วงทางที่ยังระบุไม่ครบ ไม่ได้แยกเฉพาะทรัพย์สินนี้':'ยอดรวมทั้งสัญญา']])}
 ${group('ขอบเขตงาน', history.segments.flatMap((segment,i)=>[[history.segments.length>1?'ช่วง กม. '+(i+1):'ช่วง กม.',range(segment)],['ฝั่งทาง',inferSegmentDirectionSide([segment])],...(segment.workExtent==='coverage'?[['ลักษณะช่วงงาน','ช่วงครอบคลุม ไม่ระบุ กม. ย่อย']]:[]),...(segment.routeNote?[['หมายเหตุช่วงทาง',segment.routeNote]]:[])]))}
 ${group('สัญญาอ้างอิง',[['รหัสงาน',history.workCode],['ปีงบประมาณ',history.year],['วันที่ตรวจรับงาน',history.date?fmt(history.date):'ยังไม่ระบุ'],...(contract?.note?[['หมายเหตุ',contract.note]]:[])]).replace('class="record-section"','class="record-section record-wide"')}
 </div>`;
};
export const createAssetHistoryPage = getBindings => ctx => {
 const { renderContractFilterFrame, renderIconAction, assetRouteKey, esc, fmt, today, fmtKmPlus, formatControlSectionOption, inferSegmentDirectionSide, kmMetres, p301Money, selectAssetDiagramPavement, selectControlSectionTwoLaneDistance, controlSectionTwoLaneCoverageLabel, selectAssetHighwayContext, selectPavementViewModel, pavementTablePresentation, highwayPavementDisplayColors } = getBindings();
 const {
  state, historyPayload, historyLoading, historyError, historyYear, historyFunding, historyYearChoice, historyFundingChoice, year, funding,
  historyRoute, historyControl, historySide = 'all', historyWorkCode='', historyWarrantyStatus='', historyZoom = 1,
  historyShowSegments = false, historyShowAllKm = false, historyQuery,
  historyRows, mergedAssetCatalog, highwayState, getPage, setPage, header, selectField, tableSize, uiMode, miniIcon, renderPnMetricCard
 } = ctx;

 const data = historyPayload;
 const warrantySources=new Map(((data||state)?.contractRegistry??[]).map(record=>[String(record.id),record]));
 const warrantyLabel=row=>{const expiry=maintenanceWarranty(warrantySources.get(String(row.id)),row.workCode);return expiry?'<time>'+esc(expiry.display)+'</time>'+(expiry.estimated?'<small>ค่าประมาณ</small>':''):'–';};
 const assetList = mergedAssetCatalog ? mergedAssetCatalog() : (data?.assets || []);
 const activeAsset = assetList.find(a => a.routeNumber === historyRoute && a.controlSection === historyControl) || assetList[0] || null;
 const hwContext = (activeAsset && typeof selectAssetHighwayContext === 'function')
  ? selectAssetHighwayContext(activeAsset, highwayState?.registryData || {})
  : null;
 // Registry navigation is independent of filter controls and never writes data.
 const registryJump = hwContext && (hwContext.matched || hwContext.status === 'ambiguous')
  ? `<div class="ah-registry-link"><button type="button" class="btn hw-btn-sm ah-registry-jump" data-jump-highways="${esc(hwContext.sectionId || '')}" data-jump-route="${esc(activeAsset.routeNumber || '')}" data-jump-section="${esc(activeAsset.controlSection || '')}"><span>เปิดในทะเบียนทางหลวง</span>${miniIcon('open')}</button></div>`
  : '';
 const allRows = historyRows();

 // Filter by side (ซ้ายทาง / ขวาทาง) & search query using real contract segment metadata
 const withSide = allRows.map(r => ({
  ...r,
  side: inferSegmentDirectionSide(r.segments),
  kmSpans: (r.segments || []).map(s => {
   const a = kmMetres(s.kmStart), b = kmMetres(s.kmEnd);
   return a !== null && b !== null ? { kmStart: Math.min(a, b) / 1000, kmEnd: Math.max(a, b) / 1000, startStr: s.kmStart, endStr: s.kmEnd, direction: s.direction || '', coverageOnly:s.workExtent==='coverage' } : null;
  }).filter(Boolean)
 }));

 const sideFiltered = withSide.filter(r => {
  if (historySide === 'all') return true;
  if (historySide === 'left') return r.side === 'ซ้ายทาง' || r.side === 'ทั้งสองฝั่ง';
  if (historySide === 'right') return r.side === 'ขวาทาง' || r.side === 'ทั้งสองฝั่ง';
  return true;
 });

 const workCodeOptions=[...new Set([...withSide.map(r=>String(r.workCode??'').trim()),historyWorkCode].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'th',{numeric:true})).map(value=>({value,label:value}));
 const shown = sideFiltered.filter(r => (!historyWorkCode||String(r.workCode??'').trim()===historyWorkCode)&&(!historyWarrantyStatus||maintenanceWarrantyStatus(warrantySources.get(String(r.id)),r.workCode,today())===historyWarrantyStatus)&&(!historyQuery || [
  r.contract, r.title, r.workCode, r.year, r.side,
  ...(r.segments || []).map(s => [s.kmStart, s.kmEnd, s.direction].join(' '))
 ].join(' ').toLowerCase().includes(historyQuery.toLowerCase())));

 // Summary is based on the same filtered history ledger, not the road inventory or current page.
 const uniqueHistory=[...new Map(shown.map(row=>[String(row.id),row])).values()];
 const summaryReady=!historyLoading&&!historyError&&!!data;
 const count=uniqueHistory.length;
 const validAmounts=uniqueHistory.filter(r=>!r.amountIsContractTotal&&r.amount!==null&&r.amount!==undefined&&Number.isFinite(Number(r.amount)));
 const paidTotal=validAmounts.reduce((sum,row)=>sum+Number(row.amount),0);
 const warrantyNow=today();
 const warrantyRows=uniqueHistory.map(row=>({status:maintenanceWarrantyStatus(warrantySources.get(String(row.id)),row.workCode,warrantyNow),estimated:!!maintenanceWarranty(warrantySources.get(String(row.id)),row.workCode)?.estimated}));
 const activeWarranty=warrantyRows.filter(row=>row.status==="active").length,expiredWarranty=warrantyRows.filter(row=>row.status==="expired").length,unknownWarranty=count-activeWarranty-expiredWarranty;
 const estimatedWarranty=warrantyRows.filter(row=>row.estimated).length;
 const nfmt=n=>summaryReady?n.toLocaleString("th-TH"):"—";
 const historyCards=[
  {role:"count",tone:"blue",icon:"contracts",title:"สัญญาบำรุงรักษา",metric:`${nfmt(count)} <small>สัญญา</small>`,detail:summaryReady?`ครอบคลุม ${new Set(uniqueHistory.map(r=>r.year).filter(Boolean)).size} ปีงบประมาณ`:"รอข้อมูลประวัติ"},
  {role:"paid",tone:"green",icon:"funds",title:"ยอดเบิกจ่ายจริง",metric:summaryReady&&validAmounts.length?`${(paidTotal/1e6).toLocaleString("th-TH",{minimumFractionDigits:2,maximumFractionDigits:2})} <small>ลบ.</small>`:"—",detail:summaryReady?`ระบุยอดเฉพาะตอนนี้ ${validAmounts.length}/${count} สัญญา`:"รอข้อมูลประวัติ"},
  {role:"active",tone:"violet",icon:"paid",title:"ยังมีประกัน",metric:`${nfmt(activeWarranty)} <small>สัญญา</small>`,detail:summaryReady?`ไม่ระบุประกัน ${unknownWarranty} สัญญา`:"รอข้อมูลประวัติ"},
  {role:"expired",tone:"red",icon:"expired",title:"หมดประกัน",metric:`${nfmt(expiredWarranty)} <small>สัญญา</small>`,detail:summaryReady?`มีวันหมดประกันโดยประมาณ ${estimatedWarranty} สัญญา`:"รอข้อมูลประวัติ"}
 ];
 const size = tableSize('assetHistory');
 const maxPages = Math.max(1, Math.ceil(shown.length / size));
 const currentPage = Math.min(getPage(), maxPages);
 const tableRows=[...shown].sort((a,b)=>Number(b.year)-Number(a.year));
 const yearCounts=new Map();for(const row of tableRows)yearCounts.set(row.year,(yearCounts.get(row.year)||0)+1);
 const pageRows=tableRows.slice((currentPage-1)*size,currentPage*size);
 const historyList=pageRows.map((r,i)=>{
  const yearHeading=i===0||r.year!==pageRows[i-1].year;
  const station=r.segments.map(s=>'กม. '+(s.kmStart||'–')+'–'+(s.kmEnd||'–')).join(' · ');
  const title=esc(r.title||'ไม่ระบุชื่องาน'),detail='ดูรายละเอียด';
  return (yearHeading?`<tr class="ah-year-group"><th scope="row" colspan="4"><strong>ปีงบประมาณ ${esc(r.year)}</strong> <span>${yearCounts.get(r.year)} รายการ</span></th></tr>`:'')+
   `<tr class="ah-history-item" data-select-id="${esc(r.id)}"><td class="ah-history-identity"><strong>${title}</strong><span class="pn-history-identity-badges"><span class="pn-identity-badge pn-id-contract">เลขสัญญา ${esc(r.contract||'–')}</span> <span class="pn-identity-badge pn-id-work">รหัสงาน ${esc(r.workCode||'–')}</span></span><span>${esc(station||'ยังไม่ระบุช่วง กม.')} · ${esc(r.side)}${r.distanceKm===null?'':' · '+r.distanceKm.toLocaleString('th-TH',{maximumFractionDigits:3})+' กม.'}</span></td><td class="ah-history-amount tabular-nums"><span class="ah-history-label">ยอดเบิกจ่ายจริง</span><strong>${r.amount==null?'–':p301Money(r.amount)+' บาท'}</strong>${r.amountIsContractTotal?'<small>ยอดรวมสัญญาหลายสายทาง</small>':''}</td><td class="ah-history-expiry tabular-nums" data-history-warranty><span class="ah-history-label">วันที่หมดประกัน</span>${warrantyLabel(r)}</td><td class="ah-history-action">${renderIconAction('detail','data-history-contract',r.id,{label:detail+' '+String(r.contract||r.title||''),text:detail})}</td></tr>`;
 }).join('');
 setPage(currentPage);

 // The virtual diagram only draws from the pavement account for the matched control section.
 const allSegs = selectAssetDiagramPavement(activeAsset?.controlSection ? hwContext : null, highwayState);
 const tablePavements = selectAssetPavementTableRows(activeAsset?.controlSection ? hwContext : null, highwayState, selectPavementViewModel);
 const pavementColors = historyShowSegments ? highwayPavementDisplayColors({pavementSegments:tablePavements}) : null;
 const diagramSegs = allSegs.filter((s, i, list) => s.withLaneCounts && !list.some((other, j) =>
  j !== i && other.withLaneCounts && s.startKm < other.endKm && s.endKm > other.startKm
  && (!s.roadClass || s.roadClass === 'ทางหลัก') && (!other.roadClass || other.roadClass === 'ทางหลัก')));
 const mainSegs = diagramSegs.filter(x => x.roadClass === 'ทางหลัก' || !x.roadClass).sort((a, b) => a.startKm - b.startKm);
 const frontageSegs = diagramSegs.filter(x => x.roadClass === 'ทางขนาน' || x.roadFeature === 'ทางขนาน').sort((a, b) => a.startKm - b.startKm);
 const uturnSegs = diagramSegs.filter(x => x.roadClass === 'ทางอื่นๆ' || (x.roadFeature || '').includes('U-turn')).sort((a, b) => a.startKm - b.startKm);

 const minKm = hwContext?.section?.kmStartM != null ? hwContext.section.kmStartM / 1000 : allSegs.length ? Math.min(...allSegs.map(x => x.startKm)) : 0;
 const maxKmRaw = hwContext?.section?.kmEndM != null ? hwContext.section.kmEndM / 1000 : allSegs.length ? Math.max(...allSegs.map(x => x.endKm)) : 1;
 const maxKm = maxKmRaw > minKm ? maxKmRaw : +(minKm + 1).toFixed(3);
 const span = Math.max(0.5, maxKm - minKm);
 const totalLen = allSegs.reduce((s, x) => s + (Number(x.length) || 0), 0);
 const mainLen = mainSegs.reduce((s, x) => s + (Number(x.length) || 0), 0);
 const twoLane=selectControlSectionTwoLaneDistance(hwContext?.matched&&activeAsset?.controlSection?hwContext.section:null,highwayState);
 const totalEq2=twoLane.km;
 const twoLaneNote=controlSectionTwoLaneCoverageLabel(twoLane);
 const leftProjectsCount = sideFiltered.filter(c => c.side === 'ซ้ายทาง' || c.side === 'ทั้งสองฝั่ง').length;
 const rightProjectsCount = sideFiltered.filter(c => c.side === 'ขวาทาง' || c.side === 'ทั้งสองฝั่ง').length;

 const surfSummary = Object.create(null);
 allSegs.forEach(x => {
  const k = x.surface || 'ไม่ระบุผิวทาง';
  surfSummary[k] = (surfSummary[k] || 0) + (Number(x.length) || 0);
 });
 const surfEntries = Object.entries(surfSummary);
 const surfBadges = surfEntries.map(([sf, km]) => `${sf} ${km.toFixed(2)} กม.`).join(', ') || 'ไม่มีข้อมูลผิวทาง';
 const surfChipsHTML = surfEntries.length
  ? `<div class="ah-surface-chips" aria-label="สรุปความยาวตามชนิดผิวทาง">${surfEntries.map(([sf, km]) => `<span class="ah-surface-chip">${esc(sf)} <strong class="tabular-nums">${km.toFixed(2)} กม.</strong></span>`).join('')}</div>`
  : '';

 const renderEngineeringHighwayCard = () => {
  if (!activeAsset) {
   return `<section class="card ah-diagram-card"><p class="empty">กรุณาเลือกทางหลวงและตอนควบคุมเพื่อดูข้อมูลจากบัญชีผิวทาง</p></section>`;
  }
  const zoom = Math.max(1, Math.min(5, Number(historyZoom) || 1));
  const isDetail = zoom >= 2;
  const isDark = uiMode === 'dark';
  const padL = 96;
  const padR = 44;
  const roadW = Math.round(960 * zoom);
  const svgW = padL + roadW + padR;
  const xAt = km => padL + ((Math.max(minKm, Math.min(maxKm, km)) - minKm) / span) * roadW;

  const hasLeftFrontage = frontageSegs.some(f => Number(f.leftLanes) > 0);
  const hasRightFrontage = frontageSegs.some(f => Number(f.rightLanes) > 0);
  const maxLeftLanes = Math.max(...mainSegs.map(x => Number(x.leftLanes) || 0), 0);
  const maxRightLanes = Math.max(...mainSegs.map(x => Number(x.rightLanes) || 0), 0);
  const lanePx = 19;
  const shoulderPx = 8;
  const medianMaxH = 12;
  const kmHeaderH = 60;
  const calloutBandH = 34;
  const topFrontageH = hasLeftFrontage ? 34 : 0;
  const botFrontageH = hasRightFrontage ? 34 : 0;
  const roadTop = kmHeaderH + calloutBandH + topFrontageH;
  const centerY = roadTop + shoulderPx + maxLeftLanes * lanePx + medianMaxH / 2;
  const roadBottom = centerY + medianMaxH / 2 + maxRightLanes * lanePx + shoulderPx;
  const rightFrontageY = roadBottom + 8;
  const rightCalloutY = roadBottom + botFrontageH + 10;
  const adminStripY = rightCalloutY + calloutBandH + 10;
  const svgH = adminStripY + 52;

  const paletteList = [
   { fill: 'var(--ah-series-1)', stroke: 'var(--ah-series-1-stroke)', badgeBg: 'var(--ah-series-1-bg)', badgeText: 'var(--ah-series-1-ink)' },
   { fill: 'var(--ah-series-2)', stroke: 'var(--ah-series-2-stroke)', badgeBg: 'var(--ah-series-2-bg)', badgeText: 'var(--ah-series-2-ink)' },
   { fill: 'var(--ah-series-3)', stroke: 'var(--ah-series-3-stroke)', badgeBg: 'var(--ah-series-3-bg)', badgeText: 'var(--ah-series-3-ink)' },
   { fill: 'var(--ah-series-4)', stroke: 'var(--ah-series-4-stroke)', badgeBg: 'var(--ah-series-4-bg)', badgeText: 'var(--ah-series-4-ink)' },
   { fill: 'var(--ah-series-5)', stroke: 'var(--ah-series-5-stroke)', badgeBg: 'var(--ah-series-5-bg)', badgeText: 'var(--ah-series-5-ink)' }
  ];
  const uniqueYears = [...new Set(sideFiltered.map(r => String(r.year)).filter(Boolean))].sort((a, b) => Number(b) - Number(a));
  const yearColors = Object.fromEntries(uniqueYears.map((y, i) => [y, paletteList[i % paletteList.length]]));

  const medianHeight = type => !type ? 0 : String(type).includes('ไม่มี') ? 2 : 12;
  const segGeom = mainSegs.map(seg => {
   const x1 = xAt(seg.startKm);
   const x2 = xAt(seg.endKm);
   const medH = medianHeight(seg.medianType);
   const lLanes = Math.max(0, Number(seg.leftLanes) || 0);
   const rLanes = Math.max(0, Number(seg.rightLanes) || 0);
   const topH = lLanes * lanePx;
   const botH = rLanes * lanePx;
   return {
    ...seg,
    leftLanes: lLanes,
    rightLanes: rLanes,
    x1,
    x2,
    w: Math.max(1.5, x2 - x1),
    medH,
    topH,
    botH,
    yLeftEdge: centerY - medH / 2 - topH,
    yRightEdge: centerY + medH / 2 + botH
   };
  });

  const roadGroups = [];
  let transitionSvg = '';
  segGeom.forEach((g, i) => {
   const before = segGeom[i - 1], after = segGeom[i + 1];
   const prev = before?.endKm === g.startKm ? before : null;
   const next = after?.startKm === g.endKm ? after : null;
   if (!prev) roadGroups.push({ topOuterPts: [], botOuterPts: [], topLanePts: [], botLanePts: [] });
   const { topOuterPts, botOuterPts, topLanePts, botLanePts } = roadGroups.at(-1);
   const isExpandingIn = prev && (g.lanes > prev.lanes || g.medH > prev.medH);
   const isReducingIn = prev && (g.lanes < prev.lanes || g.medH < prev.medH);
   const taperIn = (isExpandingIn || isReducingIn) ? Math.min(isReducingIn ? 28 : 22, g.w * 0.42, prev.w * 0.42) : 0;
   const isExpandingOut = next && (next.lanes > g.lanes || next.medH > g.medH);
   const isReducingOut = next && (next.lanes < g.lanes || next.medH < g.medH);
   const taperOut = (isExpandingOut || isReducingOut) ? Math.min(isReducingOut ? 28 : 22, g.w * 0.42, next.w * 0.42) : 0;

   const sx = taperIn > 0 ? g.x1 + taperIn : g.x1;
   topOuterPts.push([sx, g.yLeftEdge - shoulderPx]);
   topLanePts.push([sx, g.yLeftEdge]);
   botLanePts.push([sx, g.yRightEdge]);
   botOuterPts.push([sx, g.yRightEdge + shoulderPx]);

   const ex = taperOut > 0 ? g.x2 - taperOut : g.x2;
   topOuterPts.push([ex, g.yLeftEdge - shoulderPx]);
   topLanePts.push([ex, g.yLeftEdge]);
   botLanePts.push([ex, g.yRightEdge]);
   botOuterPts.push([ex, g.yRightEdge + shoulderPx]);

   if (prev && (prev.lanes !== g.lanes || (prev.medH <= 2 && g.medH > 2) || (prev.medH > 2 && g.medH <= 2))) {
    const tx1 = g.x1 - taperIn * 0.85, tx2 = g.x1 + taperIn * 0.85;
    const prevM = prev.medH / 2, curM = g.medH / 2;
    if (prev.medH <= 2 && g.medH > 2) {
     transitionSvg += `<polygon points="${tx1},${centerY} ${tx2},${centerY - curM} ${tx2},${centerY + curM}" fill="url(#paintedMedianHatch)" stroke="#facc15" stroke-width="1.3"/><path d="M${tx2},${centerY - curM} Q${tx2 - 5},${centerY} ${tx2},${centerY + curM}" fill="#e2e8f0" stroke="#1e293b" stroke-width="1"/>`;
    } else if (prev.medH > 2 && g.medH <= 2) {
     transitionSvg += `<polygon points="${tx1},${centerY - prevM} ${tx2},${centerY} ${tx1},${centerY + prevM}" fill="url(#paintedMedianHatch)" stroke="#facc15" stroke-width="1.3"/><path d="M${tx1},${centerY - prevM} Q${tx1 + 5},${centerY} ${tx1},${centerY + prevM}" fill="#e2e8f0" stroke="#1e293b" stroke-width="1"/>`;
    }
    if (prev.lanes > g.lanes && prev.w > 34) {
     const mx = g.x1 - Math.min(26, prev.w * 0.4), myL = prev.yLeftEdge + lanePx * 0.55, myR = prev.yRightEdge - lanePx * 0.55;
     transitionSvg += `<path d="M${mx - 6},${myL} L${mx + 3},${myL + 5} M${mx - 1},${myL + 5} L${mx + 4},${myL + 5.5} L${mx + 2},${myL + 1}" stroke="#facc15" stroke-opacity="0.85" stroke-width="1.4" fill="none" stroke-linecap="round"/><path d="M${mx + 6},${myR} L${mx - 3},${myR - 5} M${mx + 1},${myR - 5} L${mx - 4},${myR - 5.5} L${mx - 2},${myR - 1}" stroke="#facc15" stroke-opacity="0.85" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
    }
   }
  });

  const ptsToPoly = (topArr, botArr) => [...topArr, ...botArr.slice().reverse()].map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ') + ' Z';
  const ptsToLine = arr => arr.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const outerRoadPath = roadGroups.map(g => ptsToPoly(g.topOuterPts, g.botOuterPts)).join(' ');
  const travelLanesPath = roadGroups.map(g => ptsToPoly(g.topLanePts, g.botLanePts)).join(' ');
  const topEdgeLine = roadGroups.map(g => ptsToLine(g.topLanePts)).join(' ');
  const botEdgeLine = roadGroups.map(g => ptsToLine(g.botLanePts)).join(' ');

  // KM Stones & 100m Ruler
  let rulerSvg = '';
  const firstWhole = Math.ceil(minKm), lastWhole = Math.floor(maxKm), rulerY = kmHeaderH - 4;
  const kmStep = span > 35 && zoom < 1.5 ? 2 : 1;
  rulerSvg += `<line x1="${xAt(minKm)}" y1="${rulerY}" x2="${xAt(maxKm)}" y2="${rulerY}" stroke="currentColor" stroke-opacity="0.28" stroke-width="1.2"/>`;
  rulerSvg += `<text x="${xAt(minKm)}" y="14" font-size="9.5" font-weight="600" fill="currentColor" opacity="0.72" class="tabular-nums">เริ่ม ${fmtKmPlus(minKm)}</text>`;
  for (let km = firstWhole; km <= lastWhole; km++) {
   const x = xAt(km);
   if (kmStep === 1 || km % kmStep === 0) {
    rulerSvg += `<g><path d="M${x - 12},${rulerY - 12} L${x - 12},${rulerY - 30} Q${x - 12},${rulerY - 36} ${x},${rulerY - 36} Q${x + 12},${rulerY - 36} ${x + 12},${rulerY - 30} L${x + 12},${rulerY - 12} Z" fill="${isDark ? '#1e293b' : '#ffffff'}" stroke="${isDark ? '#64748b' : '#334155'}" stroke-width="1.2"/><path d="M${x - 11.4},${rulerY - 29} Q${x - 11.4},${rulerY - 35.4} ${x},${rulerY - 35.4} Q${x + 11.4},${rulerY - 35.4} ${x + 11.4},${rulerY - 29} L${x + 11.4},${rulerY - 27} L${x - 11.4},${rulerY - 27} Z" fill="${isDark ? '#94a3b8' : '#1e293b'}"/><text x="${x}" y="${rulerY - 16}" text-anchor="middle" font-size="9" font-weight="800" fill="${isDark ? '#f8fafc' : '#0f172a'}" class="tabular-nums">${km}</text><line x1="${x}" y1="${rulerY - 11}" x2="${x}" y2="${rulerY + 2}" stroke="currentColor" stroke-opacity="0.6" stroke-width="1.4"/><line x1="${x}" y1="${roadTop - 6}" x2="${x}" y2="${roadBottom + 6}" stroke="currentColor" stroke-opacity="0.08" stroke-width="1" stroke-dasharray="3 4"/></g>`;
   }
   for (let sub = 1; sub <= 9; sub++) {
    const skm = +(km + sub * 0.1).toFixed(2);
    if (skm > maxKm) break;
    const sx = xAt(skm), isHalf = sub === 5;
    rulerSvg += `<line x1="${sx}" y1="${rulerY - (isHalf ? 8 : 4)}" x2="${sx}" y2="${rulerY}" stroke="currentColor" stroke-opacity="${isHalf ? 0.5 : 0.25}" stroke-width="1"/>`;
    if (zoom >= 3.5 || (isDetail && isHalf)) {
     rulerSvg += `<text x="${sx}" y="${rulerY - 10}" text-anchor="middle" font-size="7.5" fill="currentColor" opacity="0.62" class="tabular-nums">+${sub * 100}</text>`;
    }
   }
  }
  for (let sub = 1; sub <= 9; sub++) {
   const skm = +(firstWhole - 1 + sub * 0.1).toFixed(2);
   if (skm <= minKm || skm >= firstWhole) continue;
   const sx = xAt(skm);
   rulerSvg += `<line x1="${sx}" y1="${rulerY - (sub === 5 ? 8 : 4)}" x2="${sx}" y2="${rulerY}" stroke="currentColor" stroke-opacity="0.25" stroke-width="1"/>`;
  }

  let markingsSvg = '', mediansSvg = '', segHoverSvg = '';
  const laneFillAttr = sf => /^conc\.?$/i.test(sf || '') ? 'url(#concSlabPat)' : /^dst\.?$/i.test(sf || '') ? 'url(#dstChipPat)' : 'none';
  const formatLaneList = (lanes,side) => lanes?.length ? (side==='L'?'ซ้ายทาง: ':'ขวาทาง: ')+lanes.map((sf,i)=>side+(i+1)+' '+(sf ?? 'ไม่ระบุ')).join(' · ') : '';
  segGeom.forEach((g, idx) => {
   const prev = segGeom[idx - 1], next = segGeom[idx + 1];
   const lDesc = formatLaneList(g.leftLaneSurfaces,'L'), rDesc = formatLaneList(g.rightLaneSurfaces,'R');
   const segTip = `กม.${g.startStr} – ${g.endStr} (${Number(g.length || 0).toFixed(3)} กม.) | ${g.lanes} ช่อง [${[lDesc,rDesc].filter(Boolean).join(' | ')}] | ${g.medianType} (${g.medianWidth} ม.) | ต.${g.tambon} อ.${g.amphoe}${g.note ? ' | ' + g.note : ''}`;
   const yLeftInner = centerY - g.medH / 2, yRightInner = centerY + g.medH / 2;

   (g.leftLaneSurfaces || []).forEach((sf, li) => {
    const fill = laneFillAttr(sf);
    if (fill !== 'none') markingsSvg += `<rect x="${g.x1}" y="${yLeftInner - (li + 1) * lanePx}" width="${g.w}" height="${lanePx}" fill="${fill}"/>`;
   });
   (g.rightLaneSurfaces || []).forEach((sf, ri) => {
    const fill = laneFillAttr(sf);
    if (fill !== 'none') markingsSvg += `<rect x="${g.x1}" y="${yRightInner + ri * lanePx}" width="${g.w}" height="${lanePx}" fill="${fill}"/>`;
   });

   const inset = Math.min(12, g.w * 0.18);
   if (g.w > 18) {
    for (let l = 1; l < g.leftLanes; l++) markingsSvg += `<line x1="${g.x1 + inset}" y1="${g.yLeftEdge + l * lanePx}" x2="${g.x2 - inset}" y2="${g.yLeftEdge + l * lanePx}" stroke="#f8fafc" stroke-opacity="0.75" stroke-width="1.15" stroke-dasharray="10 10"/>`;
    for (let l = 1; l < g.rightLanes; l++) markingsSvg += `<line x1="${g.x1 + inset}" y1="${yRightInner + l * lanePx}" x2="${g.x2 - inset}" y2="${yRightInner + l * lanePx}" stroke="#f8fafc" stroke-opacity="0.75" stroke-width="1.15" stroke-dasharray="10 10"/>`;
   }
   if (g.w > 65) {
    const step = isDetail ? 180 : 140, count = Math.max(1, Math.floor(g.w / step));
    for (let k = 0; k < count; k++) {
     const ax = g.x1 + (g.w / (count + 1)) * (k + 1), ayL = g.yLeftEdge + g.topH / 2, ayR = yRightInner + g.botH / 2;
     if (g.leftLanes > 0) markingsSvg += `<path d="M${ax - 6},${ayL} L${ax + 5},${ayL} M${ax + 1},${ayL - 3} L${ax + 5.5},${ayL} L${ax + 1},${ayL + 3}" stroke="#ffffff" stroke-opacity="0.3" stroke-width="1.2" fill="none" stroke-linecap="round"/>`;
     if (g.rightLanes > 0) markingsSvg += `<path d="M${ax + 6},${ayR} L${ax - 5},${ayR} M${ax - 1},${ayR - 3} L${ax - 5.5},${ayR} L${ax - 1},${ayR + 3}" stroke="#ffffff" stroke-opacity="0.3" stroke-width="1.2" fill="none" stroke-linecap="round"/>`;
    }
   }

   const mY = centerY - g.medH / 2, mt = String(g.medianType || '');
   if (mt.includes('ร่อง')) {
    mediansSvg += `<g><rect x="${g.x1}" y="${mY}" width="${g.w}" height="${g.medH}" fill="url(#swaleGrad)"/><line x1="${g.x1}" y1="${mY}" x2="${g.x2}" y2="${mY}" stroke="#facc15" stroke-width="1.3"/><line x1="${g.x1}" y1="${mY + g.medH}" x2="${g.x2}" y2="${mY + g.medH}" stroke="#facc15" stroke-width="1.3"/><line x1="${g.x1}" y1="${centerY}" x2="${g.x2}" y2="${centerY}" stroke="#38bdf8" stroke-opacity="0.45" stroke-width="2" stroke-dasharray="8 5"/></g>`;
   } else if (mt.includes('ดินถม')) {
    mediansSvg += `<g><line x1="${g.x1}" y1="${mY - 1}" x2="${g.x2}" y2="${mY - 1}" stroke="#facc15" stroke-width="1.1"/><line x1="${g.x1}" y1="${mY + g.medH + 1}" x2="${g.x2}" y2="${mY + g.medH + 1}" stroke="#facc15" stroke-width="1.1"/><rect x="${g.x1 + 1}" y="${mY + 0.5}" width="${Math.max(2, g.w - 2)}" height="${Math.max(4, g.medH - 1)}" rx="4" fill="url(#raisedGrassGrad)" stroke="#e2e8f0" stroke-width="1.2"/><line x1="${g.x1 + 6}" y1="${centerY}" x2="${g.x2 - 6}" y2="${centerY}" stroke="#bbf7d0" stroke-opacity="0.55" stroke-width="2.2" stroke-dasharray="2 12" stroke-linecap="round"/></g>`;
   } else if (mt.includes('แบริเออร์')) {
    mediansSvg += `<g><line x1="${g.x1}" y1="${mY - 1}" x2="${g.x2}" y2="${mY - 1}" stroke="#facc15" stroke-width="1.1"/><line x1="${g.x1}" y1="${mY + g.medH + 1}" x2="${g.x2}" y2="${mY + g.medH + 1}" stroke="#facc15" stroke-width="1.1"/><rect x="${g.x1}" y="${mY + 1}" width="${g.w}" height="${Math.max(4, g.medH - 2)}" fill="#cbd5e1" stroke="#475569" stroke-width="1"/><line x1="${g.x1}" y1="${centerY}" x2="${g.x2}" y2="${centerY}" stroke="#64748b" stroke-width="${Math.max(3, g.medH - 3)}" stroke-dasharray="1 10"/><line x1="${g.x1}" y1="${centerY}" x2="${g.x2}" y2="${centerY}" stroke="#f59e0b" stroke-width="1.8" stroke-dasharray="4 18"/></g>`;
   } else if (mt.includes('การ์ดเรล')) {
    mediansSvg += `<g><rect x="${g.x1}" y="${mY}" width="${g.w}" height="${g.medH}" fill="#334155"/><line x1="${g.x1}" y1="${centerY - 2}" x2="${g.x2}" y2="${centerY - 2}" stroke="#e2e8f0" stroke-width="1.6"/><line x1="${g.x1}" y1="${centerY + 2}" x2="${g.x2}" y2="${centerY + 2}" stroke="#e2e8f0" stroke-width="1.6"/><line x1="${g.x1}" y1="${centerY}" x2="${g.x2}" y2="${centerY}" stroke="#94a3b8" stroke-width="4.5" stroke-dasharray="2 10"/><line x1="${g.x1}" y1="${centerY}" x2="${g.x2}" y2="${centerY}" stroke="#facc15" stroke-width="1.5" stroke-dasharray="2 22"/></g>`;
   } else if (mt.includes('สี')) {
    mediansSvg += `<g><rect x="${g.x1}" y="${mY}" width="${g.w}" height="${g.medH}" fill="url(#paintedMedianHatch)"/><line x1="${g.x1}" y1="${mY}" x2="${g.x2}" y2="${mY}" stroke="#facc15" stroke-width="1.4"/><line x1="${g.x1}" y1="${mY + g.medH}" x2="${g.x2}" y2="${mY + g.medH}" stroke="#facc15" stroke-width="1.4"/></g>`;
   } else if (mt.includes('ไม่มี')) {
    const noPassL = (prev && prev.medH > 2) ? Math.min(28, g.w * 0.2) : 0;
    const noPassR = (next && next.medH > 2) ? Math.min(28, g.w * 0.2) : 0;
    mediansSvg += `<line x1="${g.x1 + noPassL}" y1="${centerY}" x2="${g.x2 - noPassR}" y2="${centerY}" stroke="#facc15" stroke-width="1.8" stroke-dasharray="10 7"/>`;
    if (noPassL > 0) mediansSvg += `<line x1="${g.x1}" y1="${centerY - 1.2}" x2="${g.x1 + noPassL}" y2="${centerY - 1.2}" stroke="#facc15" stroke-width="1.2"/><line x1="${g.x1}" y1="${centerY + 1.2}" x2="${g.x1 + noPassL}" y2="${centerY + 1.2}" stroke="#facc15" stroke-width="1.2"/>`;
    if (noPassR > 0) mediansSvg += `<line x1="${g.x2 - noPassR}" y1="${centerY - 1.2}" x2="${g.x2}" y2="${centerY - 1.2}" stroke="#facc15" stroke-width="1.2"/><line x1="${g.x2 - noPassR}" y1="${centerY + 1.2}" x2="${g.x2}" y2="${centerY + 1.2}" stroke="#facc15" stroke-width="1.2"/>`;
   }
   segHoverSvg += `<rect x="${g.x1}" y="${g.yLeftEdge - shoulderPx}" width="${g.w}" height="${(g.yRightEdge - g.yLeftEdge) + shoulderPx * 2}" fill="transparent"><title>${esc(segTip)}</title></rect>`;
  });

  let frontageSvg = '';
  const renderFrontageSide = (list, isLeft) => {
   if (!list.length) return;
   const fH = 17, fY = isLeft ? (roadTop - 25) : (rightFrontageY + 5), mainEdgeY = isLeft ? (roadTop + 2) : (roadBottom - 2);
   const minFx = Math.min(...list.map(fg => xAt(fg.startKm))), maxFx = Math.max(...list.map(fg => xAt(fg.endKm))), rampW = 20;
   frontageSvg += `<text x="10" y="${fY + 12}" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">${isLeft ? 'ทางขนานซ้าย' : 'ทางขนานขวา'}</text>`;
   const sepY = isLeft ? (fY + fH) : mainEdgeY, sepH = Math.max(4, Math.abs(mainEdgeY - (isLeft ? fY + fH : fY)));
   frontageSvg += `<rect pointer-events="none" x="${minFx}" y="${sepY}" width="${Math.max(4, maxFx - minFx)}" height="${sepH}" fill="#15803d" fill-opacity="0.45" stroke="#cbd5e1" stroke-width="0.8"/>`;
   frontageSvg += `<polygon pointer-events="none" points="${minFx - rampW},${mainEdgeY} ${minFx},${isLeft ? fY : fY + fH} ${minFx},${isLeft ? fY + fH : fY} ${minFx - 4},${mainEdgeY}" fill="#374151" stroke="#f8fafc" stroke-width="1"/><polygon pointer-events="none" points="${maxFx},${isLeft ? fY : fY + fH} ${maxFx + rampW},${mainEdgeY} ${maxFx + 4},${mainEdgeY} ${maxFx},${isLeft ? fY : fY + fH}" fill="#374151" stroke="#f8fafc" stroke-width="1"/>`;
   list.forEach(fg => {
    const fx1 = xAt(fg.startKm), fx2 = xAt(fg.endKm), fw = Math.max(4, fx2 - fx1);
    const sf = (isLeft ? fg.leftLaneSurfaces?.[0] : fg.rightLaneSurfaces?.[0]) || 'ไม่ระบุ';
    const fill = sf === 'Conc.' ? 'url(#concSlabPat)' : sf === 'DST.' ? 'url(#dstChipPat)' : '#374151';
    const lanesHere = isLeft ? Number(fg.leftLanes || 1) : Number(fg.rightLanes || 1);
    const fTip = `${isLeft ? 'ทางขนานซ้าย' : 'ทางขนานขวา'} กม.${fg.startStr} – ${fg.endStr} (${fg.length} กม.) | ${lanesHere} ช่อง | ผิว ${sf}`;
    frontageSvg += `<g><title>${esc(fTip)}</title><rect x="${fx1}" y="${fY}" width="${fw}" height="${fH}" fill="${fill}" stroke="#f8fafc" stroke-width="1.2"/>${lanesHere >= 2 ? `<line x1="${fx1}" y1="${fY + fH / 2}" x2="${fx2}" y2="${fY + fH / 2}" stroke="#facc15" stroke-width="1.1" stroke-dasharray="5 4"/>` : ''}</g>`;
   });
  };
  if (hasLeftFrontage) renderFrontageSide(frontageSegs.filter(fg => Number(fg.leftLanes) > 0), true);
  if (hasRightFrontage) renderFrontageSide(frontageSegs.filter(fg => Number(fg.rightLanes) > 0), false);

  const uturnSvg = uturnSegs.map(u => {
   const ux = xAt((Number(u.startKm) + Number(u.endKm)) / 2);
   const uTip = `${u.roadFeature || 'U-turn'} กม.${u.startStr} – ${u.endStr} (${u.lanes} ช่อง, ผิว ${u.surface})`;
   return `<g><title>${esc(uTip)}</title><rect x="${ux - 6}" y="${roadTop - 2}" width="12" height="${roadBottom - roadTop + 4}" fill="none" stroke="#e2e8f0" stroke-width="1.2" stroke-dasharray="3 2"/><circle cx="${ux}" cy="${centerY}" r="9.5" fill="#1d4ed8" stroke="#ffffff" stroke-width="1.6"/><text x="${ux}" y="${centerY + 3.5}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#ffffff">↶</text></g>`;
  }).join('');

  const getRoadOverlayRect = (kmS, kmE, isLeft) => {
   const overlapping = segGeom.filter(g => g.endKm > kmS && g.startKm < kmE);
   const ref = overlapping.length ? overlapping : [segGeom[0]];
   if (!ref[0]) return { y: isLeft ? roadTop : centerY + 6, h: 16 };
   if (isLeft) {
    const minTop = Math.max(...ref.map(g => g.yLeftEdge)), medTop = Math.min(...ref.map(g => centerY - g.medH / 2));
    return { y: minTop + 2, h: Math.max(12, medTop - minTop - 4) };
   }
   const medBot = Math.max(...ref.map(g => centerY + g.medH / 2)), maxBot = Math.min(...ref.map(g => g.yRightEdge));
   return { y: medBot + 2, h: Math.max(12, maxBot - medBot - 4) };
  };

  // Expand contract overlays from real segment spans (each contract can appear on its side)
  const overlayItems = [];
  for (const r of shown) {
   const spans = r.kmSpans.length ? r.kmSpans : [];
   for (const sp of spans) {
    const dSide = inferSegmentDirectionSide([sp]);
    if (dSide === 'ซ้ายทาง' || dSide === 'ทั้งสองฝั่ง') overlayItems.push({ r, isLeft: true, kmStart: sp.kmStart, kmEnd: sp.kmEnd, coverageOnly:sp.coverageOnly, side:dSide });
    if (dSide === 'ขวาทาง' || dSide === 'ทั้งสองฝั่ง') overlayItems.push({ r, isLeft: false, kmStart: sp.kmStart, kmEnd: sp.kmEnd, coverageOnly:sp.coverageOnly, side:dSide });
   }
  }
  const renderProjectOverlays = isLeft => {
   const list = overlayItems.filter(x => x.isLeft === isLeft).sort((a, b) => a.kmStart - b.kmStart);
   let lastPillEnd = -999;
   return list.map(({ r, kmStart, kmEnd, coverageOnly, side }) => {
    const x1 = xAt(kmStart), x2 = xAt(kmEnd), w = Math.max(8, x2 - x1), midX = x1 + w / 2;
    const box = getRoadOverlayRect(kmStart, kmEnd, isLeft);
    const theme = yearColors[String(r.year)] || paletteList[0];
    const tip = `${r.contract} (${side})${coverageOnly ? ' · ช่วงครอบคลุม (ไม่ระบุ กม. ย่อย)' : ''} · กม.${fmtKmPlus(kmStart)}–${fmtKmPlus(kmEnd)} · ปี ${r.year} · ${r.title}`;
    const pillLabel = String(r.contract || '') + (coverageOnly ? ' · ช่วงครอบคลุม' : '');
     const pillW = Math.max(76, pillLabel.length * 7.2 + 20);
    let pillX = Math.max(padL, Math.min(svgW - padR - pillW, midX - pillW / 2));
    if (pillX < lastPillEnd + 6) pillX = lastPillEnd + 6;
    lastPillEnd = pillX + pillW;
    const pillY = isLeft ? (kmHeaderH + 4) : (rightCalloutY + 4);
    const leaderY1 = isLeft ? (pillY + 20) : pillY, leaderY2 = isLeft ? box.y : (box.y + box.h);
    return `<g class="ah-contract-overlay" data-history-contract="${esc(r.id)}" role="button" tabindex="0" aria-label="${esc(tip)}"><title>${esc(tip)}</title><rect class="ah-contract-bar" x="${x1}" y="${box.y}" width="${w}" height="${box.h}" rx="3" fill="${coverageOnly ? 'none' : theme.fill}" fill-opacity="0.42" stroke="${theme.fill}" stroke-width="1.8" ${coverageOnly ? 'stroke-dasharray="6 4" data-coverage-only' : ''}/><line pointer-events="none" x1="${x1}" y1="${box.y}" x2="${x1}" y2="${box.y + box.h}" stroke="#ffffff" stroke-width="1.5"/><line pointer-events="none" x1="${x2}" y1="${box.y}" x2="${x2}" y2="${box.y + box.h}" stroke="#ffffff" stroke-width="1.5"/><line pointer-events="none" x1="${midX}" y1="${leaderY1}" x2="${midX}" y2="${leaderY2}" stroke="${theme.stroke}" stroke-width="1.2" stroke-dasharray="2 2"/><circle pointer-events="none" cx="${midX}" cy="${leaderY2}" r="2.6" fill="${theme.fill}" stroke="#ffffff" stroke-width="1"/><rect class="ah-contract-pill" x="${pillX}" y="${pillY}" width="${pillW}" height="20" rx="10" fill="${theme.badgeBg}" stroke="${theme.stroke}" stroke-width="1.2"/><circle pointer-events="none" cx="${pillX + 10}" cy="${pillY + 10}" r="3.5" fill="${theme.fill}"/><text pointer-events="none" x="${pillX + 18}" y="${pillY + 13.5}" font-size="9.5" font-weight="700" fill="${theme.badgeText}" class="tabular-nums">${esc(pillLabel)}</text></g>`;
   }).join('');
  };

  const cleanAdminLabel = str => !str || str === '-' ? 'ไม่ระบุ' : /^(tambon|amphoe)\d+/i.test(str) ? 'ไม่ระบุชื่อ (รหัสใน RoadNet)' : str;
  const adminGroups = [], mainAdmin = allSegs.filter(seg=>!seg.roadClass||seg.roadClass==='ทางหลัก');
  (mainAdmin.length ? mainAdmin : allSegs).forEach(seg => {
   const tbNorm = /^(tambon)\d+/i.test(String(seg.tambon || '')) ? 'ไม่ระบุชื่อตำบล' : (seg.tambon || '-');
   const apNorm = cleanAdminLabel(seg.amphoe);
   const key = `${tbNorm}|${apNorm}|${cleanAdminLabel(seg.province)}`;
   const last = adminGroups[adminGroups.length - 1];
   if (last && last.key === key && last.endKm === seg.startKm) last.endKm = seg.endKm;
   else adminGroups.push({ key, tambon: tbNorm, amphoe: apNorm, province: cleanAdminLabel(seg.province), startKm: seg.startKm, endKm: seg.endKm });
  });
  const adminSvg = adminGroups.map((g, i) => {
   const x1 = xAt(g.startKm), x2 = xAt(g.endKm), w = Math.max(0.5, x2 - x1);
   const bg = g.tambon === 'ไม่ระบุชื่อตำบล' ? 'rgba(148,163,184,0.16)' : (i % 2 === 0 ? 'rgba(16,185,129,0.14)' : 'rgba(56,189,248,0.14)');
   const labelFull = g.tambon === 'ไม่ระบุชื่อตำบล' ? 'ยังไม่ระบุชื่อตำบล (ข้อมูลรหัสจาก RoadNet)' : `ต.${g.tambon} · อ.${g.amphoe} · จ.${g.province}`;
   const labelShort = g.tambon === 'ไม่ระบุชื่อตำบล' ? 'ไม่ระบุชื่อตำบล' : `ต.${g.tambon}`;
   const textToShow = w > 155 ? labelFull : w > 44 ? labelShort : '';
   return `<g><title>${esc(labelFull)} (กม.${fmtKmPlus(g.startKm)} – ${fmtKmPlus(g.endKm)})</title><rect x="${x1}" y="${adminStripY}" width="${w}" height="24" fill="${bg}" stroke="currentColor" stroke-opacity="0.18" stroke-width="0.8"/>${textToShow ? `<text x="${x1 + w / 2}" y="${adminStripY + 15.5}" text-anchor="middle" font-size="9.5" font-weight="600" fill="currentColor">${esc(textToShow)}</text>` : ''}</g>`;
  }).join('');

  const chevronIcon = expanded => expanded
   ? '<svg class="pn-inline-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'
   : '<svg class="pn-inline-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
  const minusIcon = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg>';
  const plusIcon = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  const panLeftIcon = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>';
  const panRightIcon = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
  const diagramLabel = `แผนภาพวิศวกรรมสายทาง ทล.${activeAsset.routeNumber} ตอน ${activeAsset.controlSection} ตั้งแต่ กม.${fmtKmPlus(minKm)} ถึง กม.${fmtKmPlus(maxKm)}`;

  return `<section class="card ah-diagram-card">
   <div class="ah-diagram-head">
    <div>
     <h2>แผนภาพสายทางเสมือนจริง ทล.${esc(activeAsset.routeNumber)} <small>ตอน ${esc(activeAsset.controlSection)} ${esc(activeAsset.sectionName || '')}</small></h2>
     <p class="sub">ใช้ข้อมูลจากบัญชีผิวทางตามช่วง กม. หากไม่ระบุจำนวนช่องซ้าย–ขวา จะแสดงในตารางโดยไม่วาดช่องเพิ่ม</p>
     ${registryJump}
     ${surfChipsHTML}
     <div class="ah-engineering-summary" aria-label="ข้อมูลกายภาพสายทาง"><span>ช่วง กม. <b>${fmtKmPlus(minKm)} – ${fmtKmPlus(maxKm)}</b></span><span>ระยะทางรวม <b>${totalLen.toFixed(3)} กม.</b> · ทางหลัก ${mainLen.toFixed(3)} กม.</span>${totalEq2===null&&twoLane.complete&&twoLane.singleLane?"":`<span>ระยะทางต่อ 2 ช่องจราจร <b data-section-two-lane-distance>${totalEq2===null?"ไม่ระบุ":totalEq2.toFixed(3)+" กม."}</b> · ${esc(twoLaneNote)}</span>`}<span>ทางหลัก ${mainSegs.length} ช่วง · ขนาน ${frontageSegs.length} · U-turn ${uturnSegs.length}</span><span>โครงการซ้ายทาง ${leftProjectsCount} · ขวาทาง ${rightProjectsCount}</span></div>
    </div>
    <div class="ah-zoom-bar">
     <div class="ah-zoom-slider-group">
      <button type="button" class="ah-zoom-step" id="ah-zoom-out" title="ซูมออก" aria-label="ซูมออก">${minusIcon}</button>
      <input type="range" id="ah-zoom-slider" min="1" max="5" step="0.25" value="${zoom}" aria-label="ปรับระดับซูม">
      <button type="button" class="ah-zoom-step" id="ah-zoom-in" title="ซูมเข้า" aria-label="ซูมเข้า">${plusIcon}</button>
      <span class="ah-zoom-label tabular-nums">${zoom.toFixed(1)}x</span>
     </div>
     <div class="ah-zoom-presets" role="group" aria-label="ช่วงการซูม">
      <button type="button" class="ah-preset ${zoom <= 1.1 ? 'active' : ''}" data-ah-zoom="1">เต็มสาย</button>
      <button type="button" class="ah-preset ${zoom > 1.1 && zoom < 3.5 ? 'active' : ''}" data-ah-zoom="2.5">100 ม.</button>
      <button type="button" class="ah-preset ${zoom >= 3.5 ? 'active' : ''}" data-ah-zoom="4">ละเอียด</button>
     </div>
     <div class="ah-pan-group">
      <button type="button" class="ah-pan-btn" data-ah-pan="-260" title="เลื่อนถนนไปทางซ้าย" aria-label="เลื่อนถนนไปทางซ้าย">${panLeftIcon}</button>
      <button type="button" class="ah-pan-btn" data-ah-pan="260" title="เลื่อนถนนไปทางขวา" aria-label="เลื่อนถนนไปทางขวา">${panRightIcon}</button>
     </div>
    </div>
   </div>

   <div class="ah-legend-row">
    <strong>งานสัญญา:</strong>
    ${uniqueYears.length ? uniqueYears.map(y => `<span class="ah-legend-item"><i style="background:${yearColors[y].fill}"></i>ปี ${esc(y)}</span>`).join('') : '<span class="ah-legend-item">ยังไม่มีสัญญา</span>'}
    <span class="ah-legend-sep" aria-hidden="true"></span>
    <strong>ผิวทาง:</strong>
    <span class="ah-legend-item"><i class="swatch-ac"></i>AC.</span>
    <span class="ah-legend-item"><i class="swatch-conc"></i>Conc.</span>
    <span class="ah-legend-item"><i class="swatch-dst"></i>DST.</span>
    <span class="ah-legend-sep" aria-hidden="true"></span>
    <strong>เกาะกลาง:</strong>
    <span class="ah-legend-item"><i class="med-paint"></i>แบบสี</span>
    <span class="ah-legend-item"><i class="swatch-med-grass"></i>ดินถม</span>
    <span class="ah-legend-item"><i class="swatch-med-swale"></i>แบบร่อง</span>
    <span class="ah-legend-item"><i class="swatch-med-barrier"></i>แบริเออร์</span>
    <span class="ah-legend-item"><i class="swatch-med-guardrail"></i>การ์ดเรล</span>
    <span class="ah-legend-item"><i class="swatch-med-none"></i>ไม่มี</span>
   </div>

   ${!mainSegs.length ? '<p class="sub" role="status">'+(hwContext?.matched&&highwayState?.deferredPavementStatus&&highwayState.deferredPavementStatus!=='ready'&&highwayState.pavementDiagramSnapshot?.status!=='ready'?(highwayState.pavementDiagramSnapshot?.status==='error'?'โหลดข้อมูลผิวทางไม่สำเร็จ กรุณารีเฟรช':'กำลังโหลดข้อมูลผิวทาง…'):'ยังไม่มีข้อมูลจำนวนช่องซ้าย–ขวาที่วาดได้ในตอนควบคุมนี้')+'</p>' : ''}
   <div id="roadViewport" class="ah-road-viewport">
    <svg role="img" aria-label="${esc(diagramLabel)}" viewBox="0 0 ${svgW} ${svgH}" style="width:${zoom > 1 ? svgW + 'px' : '100%'};min-width:780px;height:auto;display:block">
     <defs>
      <linearGradient id="asphaltGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#374151"/><stop offset="50%" stop-color="#262f3b"/><stop offset="100%" stop-color="#374151"/></linearGradient>
      <linearGradient id="raisedGrassGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#15803d"/><stop offset="50%" stop-color="#16a34a"/><stop offset="100%" stop-color="#15803d"/></linearGradient>
      <linearGradient id="swaleGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#14532d"/><stop offset="50%" stop-color="#0f3d2e"/><stop offset="100%" stop-color="#14532d"/></linearGradient>
      <pattern id="concSlabPat" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#94a3b8" fill-opacity="0.82"/><line x1="16" y1="0" x2="16" y2="16" stroke="#475569" stroke-opacity="0.45" stroke-width="0.9"/></pattern>
      <pattern id="dstChipPat" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#57534e"/><circle cx="2" cy="2" r="0.9" fill="#a8a29e" fill-opacity="0.7"/><circle cx="6" cy="5" r="0.9" fill="#d6d3d1" fill-opacity="0.6"/><circle cx="4" cy="7" r="0.7" fill="#292524" fill-opacity="0.6"/></pattern>
      <pattern id="paintedMedianHatch" width="7" height="7" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#262f3b"/><line x1="0" y1="0" x2="0" y2="7" stroke="#facc15" stroke-width="1.6" stroke-opacity="0.85"/></pattern>
      <filter id="roadShadow" x="-2%" y="-10%" width="104%" height="125%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#0f172a" flood-opacity="0.22"/></filter>
     </defs>
     ${rulerSvg}${frontageSvg}
     <path d="${outerRoadPath}" fill="#475569" stroke="${isDark ? '#64748b' : '#94a3b8'}" stroke-width="1.8" filter="url(#roadShadow)"/>
     <path d="${travelLanesPath}" fill="#475569"/>
     <path d="${topEdgeLine}" fill="none" stroke="#f8fafc" stroke-opacity="0.95" stroke-width="1.8"/>
     <path d="${botEdgeLine}" fill="none" stroke="#f8fafc" stroke-opacity="0.95" stroke-width="1.8"/>
     ${markingsSvg}${mediansSvg}${transitionSvg}${uturnSvg}${segHoverSvg}
     <text x="10" y="${centerY - 26}" font-size="11" font-weight="700" fill="currentColor">ซ้ายทาง →</text>
     <text x="10" y="${centerY - 13}" font-size="9" fill="currentColor" opacity="0.65">${maxLeftLanes ? 'สูงสุด ' + maxLeftLanes + ' ช่อง' : 'ไม่ระบุจำนวนช่อง'}</text>
     <text x="10" y="${centerY + 22}" font-size="11" font-weight="700" fill="currentColor">← ขวาทาง</text>
     <text x="10" y="${centerY + 35}" font-size="9" fill="currentColor" opacity="0.65">${maxRightLanes ? 'สูงสุด ' + maxRightLanes + ' ช่อง' : 'ไม่ระบุจำนวนช่อง'}</text>
     ${renderProjectOverlays(true)}
     ${renderProjectOverlays(false)}
     <text x="10" y="${adminStripY + 15.5}" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">เขตพื้นที่</text>
     ${adminSvg}
     <text x="${xAt(minKm)}" y="${adminStripY + 42}" font-size="10" fill="currentColor" opacity="0.7" class="tabular-nums">เริ่มต้นตอนควบคุม: กม.${fmtKmPlus(minKm)}</text>
     <text x="${xAt(maxKm)}" y="${adminStripY + 42}" text-anchor="end" font-size="10" fill="currentColor" opacity="0.7" class="tabular-nums">สิ้นสุดตอนควบคุม: กม.${fmtKmPlus(maxKm)}</text>
    </svg>
   </div>

   ${!historyShowSegments && !tablePavements.length ? '<p class="hint">ไม่พบข้อมูลบัญชีผิวทางสำหรับตอนควบคุมนี้</p>' : ''}

   <div class="ah-disclosure-row" role="group" aria-label="รายละเอียดใต้แผนภาพสายทาง">
    <button type="button" class="ah-disclosure-btn" id="toggle-ah-segments" aria-controls="ah-pavement-table" aria-expanded="${historyShowSegments}">
     <span class="ah-disclosure-arrow" aria-hidden="true">${chevronIcon(historyShowSegments)}</span><span class="ah-disclosure-label">ดูตารางบัญชีลักษณะผิวทาง</span><span class="ah-disclosure-count">${tablePavements.length} ช่วง</span>
    </button>
    <button type="button" class="ah-disclosure-btn" id="toggle-ah-all-km" aria-controls="ah-readable-km" aria-expanded="${historyShowAllKm}">
     <span class="ah-disclosure-arrow" aria-hidden="true">${chevronIcon(historyShowAllKm)}</span><span class="ah-disclosure-label">อ่านเลขสัญญาและช่วงกิโลเมตรทั้งหมด</span><span class="ah-disclosure-count">${shown.length} รายการ</span>
    </button>
   </div>

   ${historyShowSegments ? `<div id="ah-pavement-table" class="table-scroll ah-subtable-wrap" role="region" aria-labelledby="toggle-ah-segments" tabindex="0"><table class="tbl operational-table hw-table" data-pavement-table data-own-row-details><thead><tr>${pavementTablePresentation.headings.map(label=>'<th scope="col">'+label+'</th>').join('')}</tr></thead><tbody>${tablePavements.map(seg=>
    `<tr data-asset-pavement-segment="${esc(seg.id)}" data-pavement-accent style="--hw-route-color:${esc(pavementColors.get(seg.id))}">${pavementTablePresentation.cells(seg,esc,true)}</tr>`
   ).join('') || '<tr><td colspan="5" class="empty">ไม่พบข้อมูลบัญชีผิวทางสำหรับตอนควบคุมนี้</td></tr>'}</tbody></table></div>` : '<div id="ah-pavement-table" hidden></div>'}

   ${historyShowAllKm ? `<div id="ah-readable-km" class="highway-readable-list ah-km-grid" role="region" aria-labelledby="toggle-ah-all-km">${shown.map(r => `<div class="ah-km-item tabular-nums"><strong>${esc(r.contract)}</strong><span class="ah-meta-item">ปี ${r.year}</span><span class="ah-meta-item">${esc(r.side)}</span><span class="ah-meta-item">${esc(r.segments.map(s => 'กม.' + (s.kmStart || '–') + '–' + (s.kmEnd || '–')).join(', '))}</span></div>`).join('') || '<p class="hint">ไม่มีรายการ</p>'}</div>` : '<div id="ah-readable-km" hidden></div>'}
  </section>`;
 };

 return header(
  'ประวัติทรัพย์สิน',
  'แผนภาพสายทางเสมือนจริงอ้างอิงบัญชีลักษณะผิวทางตามตอนควบคุมและช่วง กม.',
  `<button type="button" class="btn" id="history-preview" data-ref-visible="true" ${activeAsset ? '' : 'disabled'}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg><span>พิมพ์ / รายงาน</span></button>`
  + `<button type="button" class="btn" id="history-refresh">โหลดข้อมูลล่าสุด</button>`
  + `<button type="button" class="btn" id="history-back">ทะเบียนคุมทรัพย์สิน</button>`
 )
  + `<section class="card pn-shared-contract-filter pn-contract-controls ah-filter-card" aria-label="ค้นหาและตัวกรองประวัติทรัพย์สิน"><input class="search" type="search" id="history-search" placeholder="ค้นหาสัญญา งาน รหัสงาน หรือ กม. (กด /)" aria-label="ค้นหาประวัติทรัพย์สิน" value="${esc(historyQuery)}">${renderContractFilterFrame({clear:true,fields:`${selectField('กลุ่มงบ', 'historyFunding', [{ value: '', label: 'ตามแถบหัว: ' + (state.fundingSources.find(x => x.id === funding)?.name || funding) }, { value: 'all', label: 'ทุกกลุ่มงบ' }, ...(data?.fundingSources || state.fundingSources).map(x => ({ value: x.id, label: x.name }))], historyFundingChoice)}${selectField('ปีงบประมาณ', 'historyYear', [{ value: '', label: 'ตามแถบหัว: ปีงบฯ ' + year }, { value: 'all', label: 'ทุกปีงบประมาณ' }, ...(data?.years || state.years).map(y => ({ value: String(y), label: 'ปีงบฯ ' + y }))], historyYearChoice)}${selectField('ทางหลวง / ตอนควบคุม', 'historyAsset', [...(!activeAsset ? [{ value: assetRouteKey('', ''), label: 'เลือกทางหลวงและตอนควบคุม' }] : []), ...assetList.map(a => ({ value: assetRouteKey(a.routeNumber, a.controlSection), label: formatControlSectionOption(a) }))], assetRouteKey(historyRoute, historyControl))}${selectField('ฝั่งทาง', 'historySide', [{ value: 'all', label: 'ทุกฝั่งทาง (ซ้าย+ขวา)' }, { value: 'left', label: 'ซ้ายทาง' }, { value: 'right', label: 'ขวาทาง' }], historySide)}${selectField('รหัสงาน','historyWorkCode',[{value:'',label:'ทุกรหัสงาน'},...workCodeOptions],historyWorkCode)}${selectField('สถานะประกัน','historyWarrantyStatus',[{value:'',label:'ทุกสถานะประกัน'},{value:'active',label:'ยังมีประกัน'},{value:'expired',label:'หมดประกัน'},{value:'unknown',label:'ไม่ระบุ'}],historyWarrantyStatus)}`})}${data?.offline ? '<p class="notice ah-filter-notice">ออฟไลน์: แสดงเฉพาะข้อมูลที่เคยเก็บไว้ในเครื่อง ไม่ยืนยันว่าครบทุกปีงบประมาณ</p>' : ''}</section>`
  + `<section class="ah-kpi-grid ah-maintenance-kpis" aria-label="สรุปประวัติบำรุงรักษาตามตัวกรอง">${historyCards.map(({role,tone,icon,title,metric,detail})=>renderPnMetricCard({
   iconRole:icon,className:"card ah-kpi ah-history-kpi "+tone,attrs:`data-history-metric="${role}"`,
   heading:`<div class="ah-kpi-label">${title}</div>`,metric:`<div class="ah-kpi-val tabular-nums">${metric}</div>`,
   detail:`<div class="ah-kpi-sub">${detail}</div>`
  })).join("")}</section>`
  + (historyLoading ? '<section class="card" role="status" aria-busy="true">กำลังโหลดประวัติทรัพย์สิน…</section>' : historyError ? '<section class="card notice" role="alert">โหลดไม่สำเร็จ: ' + esc(historyError) + ' กรุณาตรวจอินเทอร์เน็ตแล้วกดโหลดข้อมูลล่าสุด</section>' : renderEngineeringHighwayCard() + `<section class="card history-panel ah-ledger-card"><div class="table-scroll"><table class="asset-history-table ah-history-list" aria-label="รายการประวัติบำรุงทาง" data-own-row-details data-own-mobile-layout data-table-owner="assetHistory" data-selection-key="assetHistory:${esc(assetRouteKey(historyRoute, historyControl))}:${historyYear}:${historyFunding}" data-selection-ids="${esc(JSON.stringify(shown.map(r=>r.id)))}"><thead class="sr-only"><tr><th scope="col">รายการ</th><th scope="col">ยอดเบิกจ่ายจริง</th><th scope="col">วันที่หมดประกัน</th><th scope="col">รายละเอียด</th></tr></thead><tbody>${historyList||'<tr><td colspan="4" class="empty">ยังไม่มีโครงการที่ตรงกับตัวกรอง หรือยังไม่ได้เชื่อมหมายเลขทางหลวงและตอนควบคุม</td></tr>'}</tbody></table></div><div class="table-foot"><span>หน้า ${currentPage} / ${maxPages}</span><div class="actions"><button type="button" class="btn" data-page="${currentPage - 1}" ${currentPage === 1 ? 'disabled' : ''}>ก่อนหน้า</button><button type="button" class="btn" data-page="${currentPage + 1}" ${currentPage * size >= shown.length ? 'disabled' : ''}>ถัดไป</button></div></div></section>`);
};
// Explicit pages share one data projection across PDF, image and editable Excel output.
const maintenanceTitle='ประวัติบำรุงรักษาทางหลวง';
const maintenanceFootnote='* ยอดเบิกจ่ายจริงเป็นยอดรวมทั้งสัญญา ไม่ได้จัดสรรให้เฉพาะช่วงนี้; ไม่แสดงปริมาณงานที่ยังแยกเฉพาะช่วงไม่ได้';
// Most frequent observed duration per exact PN work code; longer duration breaks a tie.
const warrantyYears=new Map(Object.entries({
 31200:1,31300:1,31500:1,33200:1,
 11100:2,11400:2,12100:2,13000:2,20500:2,20530:2,20540:2,22100:2,22200:2,23200:2,23300:2,24100:2,25200:2,26200:2,26300:2,27100:2,27200:2,28003:2,28004:2,29100:2,31800:2,33100:2,33300:2,33500:2,
 31400:3,31410:3,31430:3
}));
export const maintenancePrintHeadings=['ปีงบประมาณ','ที่','รหัสงาน','ลักษณะงาน','กม.ดำเนินการ','ปริมาณงาน','เลขที่สัญญา','ลงวันที่','ค่างาน','วันที่ส่งมอบงาน','วันที่คณะกรรมการตรวจรับ','วันที่หมดประกันสัญญา','หมายเหตุ'];
const headerLines=[['ปีงบประมาณ'],['ที่'],['รหัสงาน'],['ลักษณะงาน'],['กม.','ดำเนินการ'],['ปริมาณงาน'],['เลขที่สัญญา'],['ลงวันที่'],['ค่างาน'],['วันที่','ส่งมอบงาน'],['วันที่','คณะกรรมการ','ตรวจรับ'],['วันที่','หมดประกัน','สัญญา'],['หมายเหตุ']];
const defaultWidths=[76,28,47,132,108,63,77,75,77,75,85,85,114];
const pageWidth=1122.52,pageHeight=793.70,contentWidth=1042,lineHeight=20,rowPadding=9,fontSize=18,bodyHeight=560;
const printEscape=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const words=new Intl.Segmenter('th',{granularity:'word'}),graphemes=new Intl.Segmenter('th',{granularity:'grapheme'});
function maintenanceWrap(value,max,measure,{stations=false}={}){
 return String(value??'').split('\n').flatMap(paragraph=>{
  const lines=[];let line='';
  const push=()=>{if(line)lines.push(line.trimEnd());line='';};
  const tokens=stations?paragraph.split(/(\d+[+]\d{3})/).flatMap(token=>/^\d+[+]\d{3}$/.test(token)?[token]:Array.from(words.segment(token),part=>part.segment)):Array.from(words.segment(paragraph),part=>part.segment);
  for(const segment of tokens){
   if(measure(line+segment)<=max){line+=segment;continue;}
   push();
   if(measure(segment)<=max||stations&&/^\d+[+]\d{3}$/.test(segment)){line=segment.trimStart();continue;}
   for(const {segment:glyph} of graphemes.segment(segment)){
    if(line&&measure(line+glyph)>max)push();
    line+=glyph;
   }
  }
  push();return lines.length?lines:[''];
 });
}
export function maintenancePrintWidths(layout){
 const raw=layout?.widths;
 if(!raw||raw.length===5)return [...defaultWidths];
 if(!Array.isArray(raw)||raw.length!==13||raw.some(value=>!Number.isFinite(Number(value))||Number(value)<28||Number(value)>600))throw Error('ความกว้างต้องมี 13 คอลัมน์ และอยู่ระหว่าง 28–600');
 const widths=raw.map(Number),sum=widths.reduce((a,b)=>a+b,0),scaled=widths.map(w=>w/sum*contentWidth);
 if(scaled.some(w=>w<22))throw Error('บางคอลัมน์แคบเกินไปสำหรับกระดาษ A4 กรุณาปรับความกว้างอีกครั้ง');
 return scaled;
}
const thaiNumber=new Intl.NumberFormat('th-TH',{maximumFractionDigits:3});
const thaiAmount=new Intl.NumberFormat('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
function maintenanceDate(value){
 const iso=String(value??''),match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
 if(!match)return null;
 const date=new Date(iso+'T00:00:00Z');
 if(!Number.isFinite(+date)||date.toISOString().slice(0,10)!==iso)return null;
 const [,year,month,day]=match;
 return {display:day+'/'+month+'/'+(Number(year)+543),serial:(+date-Date.UTC(1899,11,30))/86400000};
}
function maintenanceWarrantyEstimate(delivery,workCode){
 const years=warrantyYears.get(String(workCode??'').trim());
 if(!years||!maintenanceDate(delivery))return null;
 const date=new Date(delivery+'T00:00:00Z'),month=date.getUTCMonth();
 date.setUTCFullYear(date.getUTCFullYear()+years);
 if(date.getUTCMonth()!==month)date.setUTCDate(0);
 return maintenanceDate(date.toISOString().slice(0,10));
}
function maintenanceWarranty(contract,workCode){
 const confirmed=maintenanceDate(contract?.warrantyExpiryDate);
 const date=confirmed??maintenanceWarrantyEstimate(contract?.deliveryDate,workCode);
 return date?{...date,estimated:!confirmed}:null;
}
function maintenanceWarrantyStatus(contract,workCode,asOf){
 const expiry=maintenanceWarranty(contract,workCode),day=maintenanceDate(asOf);
 return expiry&&day?(expiry.serial>=day.serial?'active':'expired'):'unknown';
}
const scopeHint='แสดงเฉพาะรายการที่ผูกกับรหัสตอนควบคุมในทะเบียน ไม่รวมรายการเดิมที่ยังไม่ผูก; ไม่แสดงยอดรวมสัญญาที่แยกเฉพาะตอนนี้ไม่ได้';
const sheetKey=section=>[section.routeNumber,section.controlSection].join(' ');
// Match zero-padding variants only to locate RPC batches; rows still use official section IDs.
const lookupPart=value=>String(value??'').normalize('NFKC').trim().replace(/^0+(?=\d+$)/,'');
const lookupKey=section=>JSON.stringify([lookupPart(section.routeNumber),lookupPart(section.controlSection)]);
export async function createMaintenanceWorkbookSheets({sections,read,project,build,active,selected,query='',side='all',sideOf,workCode='',warrantyStatus='',asOf=''}){
 const ordered=sections.map(section=>({...section}));
 if(!ordered.length||ordered.some(s=>!s.id||!/^\d+ \d+$/.test(sheetKey(s)))||new Set(ordered.map(lookupKey)).size!==ordered.length||new Set(ordered.map(s=>s.id)).size!==ordered.length)throw Error('ทะเบียนตอนควบคุมไม่ครบหรือมีรหัสซ้ำ จึงยังส่งออกทุกตอนไม่ได้');
 const alive=()=>{if(!active())throw Error('ขอบเขตรายงานเปลี่ยนหรือปิดแล้ว จึงไม่ได้ส่งออก Excel');};
 alive();
 const baseline=await read();
 alive();
 if(baseline?.revision==null||!Array.isArray(baseline.assets)||!Array.isArray(baseline.contractRegistry))throw Error('โหลดขอบเขตประวัติทรัพย์สินไม่ครบ กรุณาลองใหม่');
 const officialKeys=new Set(ordered.map(lookupKey));
 const batches=new Map();
 for(const source of baseline.assets){
  if(!source||!officialKeys.has(lookupKey(source)))continue;
  const tuple=[String(source.routeNumber),String(source.controlSection)];
  batches.set(JSON.stringify(tuple),tuple);
 }
 const requested=[...batches.values()];
 const records=new Map();
 let next=0,failed=false;
 const worker=async()=>{
  while(!failed&&next<requested.length){
   alive();
   const [route,control]=requested[next++],batch=await read(route,control);
   alive();
   if(batch?.revision!==baseline.revision||!Array.isArray(batch.contractRegistry)||!batch.asset||String(batch.asset.routeNumber)!==route||String(batch.asset.controlSection)!==control)throw Error('ข้อมูลประวัติทรัพย์สินเปลี่ยนหรือโหลดไม่ครบ กรุณาลองส่งออกใหม่');
   for(const r of batch.contractRegistry)records.set(String(r.id),r);
  }
 };
 await Promise.all(Array.from({length:Math.min(requested.length,3)},()=>worker().catch(e=>{failed=true;throw e;})));
 alive();
 if((await read())?.revision!==baseline.revision)throw Error('ข้อมูลประวัติทรัพย์สินเปลี่ยน กรุณาลองส่งออกใหม่');
 alive();
 const contracts=[...records.values()],queryText=query.toLowerCase();
 return ordered.map(section=>{
  const rows=project({contractRegistry:contracts},section).filter(r=>{
   if(selected&&!selected.has(String(r.id)))return false;
   if(workCode&&String(r.workCode??'').trim()!==workCode)return false;
   if(warrantyStatus&&maintenanceWarrantyStatus(records.get(String(r.id)),r.workCode,asOf)!==warrantyStatus)return false;
   const label=sideOf(r.segments);
   if(side!=='all'&&label!=='ทั้งสองฝั่ง'&&(side==='left'?label!=='ซ้ายทาง':label!=='ขวาทาง'))return false;
   return !queryText||[r.contract,r.title,r.workCode,r.year,label,...r.segments.map(s=>[s.kmStart,s.kmEnd,s.direction].join(' '))].join(' ').toLowerCase().includes(queryText);
  }).map(r=>r.amountIsContractTotal?{...r,amount:null,contractQuantity:null}:r);
  return {name:sheetKey(section),report:{...build(section,rows,contracts),sheetNote:scopeHint}};
 });
}
const fiscalNumber=value=>/^\d{4}$/.test(String(value??''))?Number(value):null;
export function createMaintenanceSections(rows,contracts,contractors,widths,measure,capacity=bodyHeight){
 const source=new Map((contracts??[]).map(x=>[String(x.id),x]));
 const names=new Map((contractors??[]).map(x=>[String(x.id),x.name]));
 const ordered=[...rows].sort((a,b)=>(fiscalNumber(b.year)??-1)-(fiscalNumber(a.year)??-1)
  ||String(a.date||a.signedAt||'').localeCompare(String(b.date||b.signedAt||''))
  ||String(a.contract??'').localeCompare(String(b.contract),'th',{numeric:true}));
 const pages=[];let page=[],remaining=capacity,previousYear,ordinal=0,printedYear;
 const nextPage=()=>{pages.push(page);page=[];remaining=capacity;printedYear=undefined;};
 for(const row of ordered){
  const fy=fiscalNumber(row.year)??'',contract=source.get(String(row.id));
  if(fy!==previousYear){ordinal=0;previousYear=fy;}
  ordinal++;
  const ranges=(row.segments??[]).map(seg=>{
   const begin=String(seg.kmStart??'').trim(),end=String(seg.kmEnd??'').trim(),direction=String(seg.direction??'').trim();
   return [begin||end?[begin,end].filter(Boolean).join(' – '):'',direction].filter(Boolean).join(' ');
  }).filter(Boolean).join('\n');
  const amount=Number.isFinite(row.amount)?row.amount:null,quantity=Number.isFinite(row.quantity)?row.quantity:null;
  const quantityDisplay=quantity===null?'':[thaiNumber.format(quantity),row.unit].filter(Boolean).join(' ');
  const name=String(names.get(String(contract?.contractorId))||contract?.contractorRaw||'').trim();
  const aggregate=Boolean(row.amountIsContractTotal&&(amount!==null||row.contractQuantity!==''&&row.contractQuantity!=null));
  const dates=[maintenanceDate(row.signedAt),maintenanceDate(contract?.deliveryDate),maintenanceDate(row.date)];
  const warranty=maintenanceWarranty(contract,row.workCode);
  const values=[fy,ordinal,row.workCode,row.title,ranges,quantityDisplay,row.contract,dates[0]?.display,amount===null?'':thaiAmount.format(amount)+(aggregate?'*':''),dates[1]?.display,dates[2]?.display,warranty?.display,name];
  const typed={0:typeof fy==='number'?fy:null,1:ordinal,5:row.unit||quantity===null?null:quantity,7:dates[0]?.serial??null,8:amount,9:dates[1]?.serial??null,10:dates[2]?.serial??null,11:warranty?.serial??null};
  const lines=values.map((value,i)=>[0,1,2,6,7,9,10,11].includes(i)?[String(value??'')]:maintenanceWrap(value,widths[i]-12,measure,{stations:i===4}));
  const count=Math.max(...lines.map(x=>x.length)),height=count*lineHeight+rowPadding;
  if(page.length&&height>remaining)nextPage();
  let offset=0;
  while(offset<count){
   const available=Math.floor((remaining-rowPadding)/lineHeight);
   if(available<1){nextPage();continue;}
   const take=Math.min(count-offset,available);
   const chunk=lines.map(cell=>cell.slice(offset,offset+take).join('\n'));
   chunk[0]=printedYear===fy?'':String(fy);printedYear=fy;
   if(offset)chunk[1]=String(ordinal);
   page.push({fiscalYear:fy,ordinal,continuation:offset>0,cells:chunk,typed:offset?{0:typed[0],1:ordinal}:typed,aggregate,height:take*lineHeight+rowPadding});
   remaining-=take*lineHeight+rowPadding;
   offset+=take;
   if(offset<count)nextPage();
  }
 }
 if(page.length||!pages.length)pages.push(page);
 return pages;
}
export function createAssetHistoryMaintenanceReport(asset,rows,{contracts=[],contractors=[],canonical,formatSection,layout}){
 const ctx=document.createElement('canvas').getContext('2d');
 ctx.font=fontSize+'px "TH SarabunPSK"';
 const measure=text=>ctx.measureText(text).width,widths=maintenancePrintWidths(layout);
 const subtitle=canonical?.matched?formatSection(canonical.section):formatSection(asset)+' · ยังไม่พบช่วง กม. ในทะเบียน';
 const subtitleLines=maintenanceWrap(subtitle,contentWidth-8,measure);
 const heads=headerLines;
 const fit=(text,i,bold=false)=>{
  ctx.font=(bold?'bold ':'')+fontSize+'px "TH SarabunPSK"';
  const width=ctx.measureText(text).width;
  ctx.font=fontSize+'px "TH SarabunPSK"';
  return width>widths[i]-12?Math.floor(10*fontSize*(widths[i]-12)/width)/10:fontSize;
 };
 const headerHeight=Math.max(...heads.map(x=>x.length))*lineHeight+rowPadding;
 const pages=createMaintenanceSections(rows,contracts,contractors,widths,measure,Math.max(90,bodyHeight-headerHeight+49-24*(subtitleLines.length-1)));
 const sheetName=canonical?.matched?[asset.routeNumber,asset.controlSection].join(' '):undefined;
 return {widths,pages,subtitle,subtitleLines,heads,headerHeight,fit,sheetName};
}
const titleFor=i=>maintenanceTitle+(i?' (ต่อ)':'');
export function maintenanceReportHTML(report){
 const line=(value,i,bold=false)=>'<span style="white-space:nowrap;font-size:'+(report.fit?.(value,i,bold)??fontSize)+'px">'+printEscape(value)+'</span>';
 const columns=report.widths.map(w=>'<col style="width:'+w+'px">').join('');
 return '<article class="maintenance-register">'+report.pages.map((page,i)=>'<section class="p301-page maintenance-page" data-page-number="'+(i+1)+'"><header><h1>'+titleFor(i)+'</h1><p>'+printEscape(report.subtitle)+'</p></header><table><colgroup>'+columns+'</colgroup><thead><tr>'+maintenancePrintHeadings.map((h,j)=>'<th scope="col" aria-label="'+h+'">'+report.heads[j].map(value=>line(value,j,true)).join('')+'</th>').join('')+'</tr></thead><tbody>'+
  (page.length?page.map(r=>'<tr data-fiscal-year="'+r.fiscalYear+'" data-order="'+r.ordinal+'"'+(r.continuation?' data-record-continuation':'')+'>'+r.cells.map((c,j)=>'<td>'+c.split('\n').map(value=>line(value,j)).join('')+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="13">ไม่พบรายการตามขอบเขตที่เลือก</td></tr>')+'</tbody></table>'+
  (page.some(r=>r.aggregate)?'<p class="maintenance-footnote">'+maintenanceFootnote+'</p>':'')+'</section>').join('')+'</article>';
}
export function maintenanceImageDocument(report){
 const xs=[40];report.widths.forEach(w=>xs.push(xs.at(-1)+w));
 return {pages:report.pages.map((rows,index)=>{
  const commands=[],text=(value,x,y,size=fontSize,align='left',bold=false)=>commands.push({type:'text',text:String(value??''),x,y,size,align,bold}),line=(x,y,x2,y2)=>commands.push({type:'line',x,y,x2,y2});
  text(titleFor(index),pageWidth/2,57,28,'center',true);
  report.subtitleLines.forEach((value,i)=>text(value,pageWidth/2,81+24*i,20,'center',true));
  let y=96+24*(report.subtitleLines.length-1);const top=y;
  line(xs[0],y,xs.at(-1),y);
  report.heads.forEach((cell,i)=>cell.forEach((value,j)=>text(value,(xs[i]+xs[i+1])/2,y+18+j*lineHeight,report.fit?.(value,i,true)??fontSize,'center',true)));
  y+=report.headerHeight;line(xs[0],y,xs.at(-1),y);
  if(!rows.length){text('ไม่พบรายการตามขอบเขตที่เลือก',pageWidth/2,y+24,18,'center');y+=36;line(xs[0],y,xs.at(-1),y);}
  for(const row of rows){
   row.cells.forEach((cell,i)=>{
    const align=[5,8].includes(i)?'right':[3,4,12].includes(i)?'left':'center';
    const x=align==='right'?xs[i+1]-5:align==='left'?xs[i]+5:(xs[i]+xs[i+1])/2;
    cell.split('\n').forEach((value,j)=>text(value,x,y+18+j*lineHeight,report.fit?.(value,i)??fontSize,align));
   });
   y+=row.height;line(xs[0],y,xs.at(-1),y);
  }
  xs.forEach(x=>line(x,top,x,y));
  if(rows.some(r=>r.aggregate))text(maintenanceFootnote,xs[0],y+22,15);
  return {width:pageWidth,height:pageHeight,commands};
 })};
}

const workbookNS=()=>{
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships',xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 return {ns,rel,pkg,xml};
};
function maintenanceWorksheet(report,{ns,xml}){
 const rows=[],merges=[],breaks=[];let line=1;
 const cell=(value,index,number=null,style=0)=>`<c r="${String.fromCharCode(65+index)}${line}" s="${style}"${number===null?' t="inlineStr"':''}>${number===null?'<is><t xml:space="preserve">'+printEscape(value)+'</t></is>':'<v>'+number+'</v>'}</c>`;
 const row=(cells,height)=>{rows.push(`<row r="${line}" ht="${height*.75}" customHeight="1">${cells.join('')}</row>`);line++;};
 const banner=(value,height)=>{merges.push('A'+line+':M'+line);row([cell(value,0,null,1)],height);};
 report.pages.forEach((page,index)=>{
  banner(titleFor(index),34);banner(report.subtitle,24*report.subtitleLines.length);
  row(maintenancePrintHeadings.map((value,i)=>cell(value,i,null,1)),report.headerHeight);
  let year='',start=0;
  const flush=()=>{if(start&&line-start>1)merges.push('A'+start+':A'+(line-1));};
  page.forEach(record=>{
   const newYear=record.fiscalYear!==year||!start;
   if(newYear){flush();year=record.fiscalYear;start=line;}
   row(record.cells.map((value,i)=>{
    const typed=i===0&&!newYear?null:record.typed[i]??null;
    const serial=[7,9,10,11].includes(i)&&typed!==null;
    return cell(i===0&&!newYear?'':value,i,typed,serial?2:i===8&&typed!==null?(record.aggregate?4:3):0);
   }),record.height);
  });
  flush();if(!page.length)banner('ไม่พบรายการตามขอบเขตที่เลือก',28);
  if(page.some(r=>r.aggregate))banner(maintenanceFootnote,25);
  if(index===0&&report.sheetNote)banner(report.sheetNote,25);
  if(index<report.pages.length-1)breaks.push(line-1);
 });
 return xml+`<worksheet xmlns="${ns}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><cols>${report.widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w/7}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.join('')}</sheetData><mergeCells count="${merges.length}">${merges.map(ref=>'<mergeCell ref="'+ref+'"/>').join('')}</mergeCells><pageMargins left="0.3" right="0.3" top="0.3" bottom="0.3" header="0" footer="0"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>${breaks.length?'<rowBreaks count="'+breaks.length+'" manualBreakCount="'+breaks.length+'">'+breaks.map(id=>'<brk id="'+id+'" min="0" max="16383" man="1"/>').join('')+'</rowBreaks>':''}</worksheet>`;
}

export function maintenanceWorkbook(report,zip){
 const scope=workbookNS(),{ns,rel,pkg,xml}=scope;
 const sheets=Array.isArray(report)?report:[{name:report.sheetName||maintenanceTitle,report}];
 if(!sheets.length||new Set(sheets.map(sheet=>sheet.name)).size!==sheets.length||sheets.some(({name})=>!name||name.length>31||/[\\:/?*\[\]]/.test(name)))throw Error('รหัสตอนควบคุมไม่ครบหรือซ้ำกัน จึงยังสร้างไฟล์ Excel ไม่ได้');
 const sheetEntries={},parts=[],refs=[],tabs=[];
 for(const [i,{name,report:sheet}] of sheets.entries()){
  const id=i+1,part='worksheets/sheet'+id+'.xml';
  sheetEntries['xl/'+part]=maintenanceWorksheet(sheet,scope);
  parts.push('<Override PartName="/xl/'+part+'" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>');
  refs.push('<Relationship Id="rId'+id+'" Type="'+rel+'/worksheet" Target="'+part+'"/>');
  tabs.push('<sheet name="'+printEscape(name)+'" sheetId="'+id+'" r:id="rId'+id+'"/>');
 }
 const styles=xml+`<styleSheet xmlns="${ns}"><numFmts count="2"><numFmt numFmtId="164" formatCode="[$-th-TH]dd/mm/bbbb"/><numFmt numFmtId="165" formatCode="#,##0.00&quot;*&quot;"/></numFmts><fonts count="2"><font><sz val="13.5"/><name val="TH SarabunPSK"/></font><font><b/><sz val="13.5"/><name val="TH SarabunPSK"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left style="thin"/><right style="thin"/><top style="thin"/><bottom style="thin"/><diagonal/></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5">${[0,0,164,4,165].map((n,i)=>`<xf numFmtId="${n}" fontId="${i===1?1:0}" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top" horizontal="${i===1||i===2?'center':i>=3?'right':'left'}" wrapText="1"/></xf>`).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
 return zip({
  '[Content_Types].xml':xml+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+parts.join('')+'<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
  '_rels/.rels':xml+`<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
  'xl/workbook.xml':xml+`<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets>${tabs.join('')}</sheets></workbook>`,
  'xl/_rels/workbook.xml.rels':xml+`<Relationships xmlns="${pkg}">${refs.join('')}<Relationship Id="rId${sheets.length+1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
  ...sheetEntries,'xl/styles.xml':styles
 });
}

export function createMaintenanceTools(getBindings){
 return {
  build:(asset,rows,layout)=>createAssetHistoryMaintenanceReport(asset,rows,getBindings().maintenanceOptions(asset,layout)),
  districtExcel:async frame=>{
   const {districtOptions,districtStem,maintenanceOptions,zip}=getBindings();
   const reports=await createMaintenanceWorkbookSheets({...districtOptions(frame),build:(asset,rows,contracts)=>createAssetHistoryMaintenanceReport(asset,rows,{...maintenanceOptions(asset),contracts})});
   return {workbook:maintenanceWorkbook(reports,zip),stem:districtStem()};
  },
  html:maintenanceReportHTML,image:maintenanceImageDocument,excel:maintenanceWorkbook,
  headings:maintenancePrintHeadings,widths:maintenancePrintWidths
 };
}
