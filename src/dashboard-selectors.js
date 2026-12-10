// Pure dashboard projections. Existing persisted schemas and lifecycle remain canonical.
export const DASHBOARD_STAGES=Object.freeze([
 {key:'ongoing',label:'กำลังดำเนินการ',color:'#d97a0b'},
 {key:'deliver',label:'รอส่งมอบงาน',color:'#e5a50f'},
 {key:'pay',label:'รอเบิกจ่าย',color:'#50565a'},
 {key:'paid',label:'เบิกจ่ายแล้ว',color:'#16946a'},
 {key:'expired',label:'หมดอายุสัญญา',color:'#e11d48'}
]);
/** Presentation defaults for the two dashboard summary tables and work-type chart. */
export const DASHBOARD_VIEW_CONFIG=Object.freeze({pageSize:8,recentPageSize:2,pendingPageSize:1,workTypeColors:Object.freeze(['#0f766e','#22a06b','#4fbf9f','#c99a2e','#5b6f8f','#d45b72','#8b6bb1','#6b7c72'])});
/** Project the four reference KPI cards from the selected, real weekly rows.
 * @param {Array} rows Canonical report rows, including historical snapshots.
 * @returns {Array<object>} Display-ready metrics; no writes or inferred progress.
 */
export function selectWeeklyReferenceMetrics(rows=[]){
 const count=rows.length,average=key=>count?rows.reduce((sum,x)=>sum+(Number(x.e?.[key])||0),0)/count:0;
 const avgWeekly=average('weekly'),avgActual=average('actual'),avgPlan=average('plan');
 const confirmed=rows.filter(x=>x.e?.confirmed).length,paid=rows.filter(x=>x.e?.payment==='เบิกจ่ายแล้ว').length;
 return [
  {tone:'green',label:'ผลงานเฉลี่ยสัปดาห์นี้',value:(avgWeekly>=0?'+':'')+avgWeekly.toFixed(2)+'%',detail:'จากผลงานรายสัปดาห์ของสัญญาในรอบนี้'},
  {tone:avgActual>=avgPlan?'blue':'amber',label:'ผลงานสะสมจริง',value:avgActual.toFixed(2)+'%',detail:'เป้าหมายแผนสะสม '+avgPlan.toFixed(2)+'%',progress:avgActual,target:avgPlan},
  {tone:'amber',label:'ตรวจยืนยันความถูกต้อง',value:confirmed+' / '+count,detail:'เหลืออีก '+(count-confirmed)+' งานรอตรวจยืนยัน',progress:count?confirmed/count*100:0},
  {tone:'violet',label:'การเบิกจ่ายงวดงาน',value:paid+' สัญญา',detail:'เบิกจ่ายแล้วตามรายงานรอบนี้',progress:count?paid/count*100:0}
 ];
}
/** Project registry summary cards using canonical finance/progress/expiry owners.
 * @param {object} state Live workspace. @param {Array} records Scoped registry records.
 * @returns {Array<object>} Display-ready registry metrics, without mutation.
 */
export function selectRegistryReferenceMetrics(state,records=[]){
 const finance=financialSummary(records),finished=records.filter(r=>registryCurrent(state,r).physicalComplete||registryCurrent(state,r).currentPayment==='เบิกจ่ายแล้ว').length;
 const extended=records.filter(r=>(r.extensions||[]).some(x=>x.approved!==false&&Number(x.days)>0)).length;
 const expiredCount=records.filter(r=>registryExpired(state,r)).length;
 const disburseRatio=finance.contractValue>0?Math.min(100,finance.actualCost/finance.contractValue*100):0;
 return [
  {tone:'blue',label:'วงเงินสัญญารวมทั้งหมด',value:(finance.contractValue/1000000).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2})+' ลบ.',detail:records.length+' สัญญาในขอบเขตที่เลือก',ratio:disburseRatio},
  {tone:'green',label:'สัญญาที่แล้วเสร็จ / ส่งมอบ',value:finished+' สัญญา',detail:'คิดเป็น '+(records.length?finished/records.length*100:0).toFixed(0)+'% ของสัญญาทั้งหมด',ratio:records.length?finished/records.length*100:0},
  {tone:'amber',label:'สัญญาที่ได้รับอนุมัติขยายเวลา',value:extended+' สัญญา',detail:'ตามบันทึกการขยายอายุสัญญา',ratio:records.length?extended/records.length*100:0},
  {tone:'red',label:'สัญญาที่เลยกำหนดสิ้นสุด',value:expiredCount+' สัญญา',detail:'ยังไม่แล้วเสร็จและยังไม่เบิกจ่ายครบ',ratio:records.length?expiredCount/records.length*100:0}
 ];
}
/** Map real highway segments to non-overlapping year lanes on a shared distance axis.
 * @param {Array} rows Canonical assetHistoryRows output.
 * @returns {object} Chart coordinates and explicit missing-range count. No invented ranges.
 */
export function selectHighwayReferenceTimeline(rows=[]){
 const segments=[],missing=[];
 for(const row of rows)for(const segment of row.segments||[]){const a=kmMetres(segment.kmStart),b=kmMetres(segment.kmEnd);if(a===null||b===null||a===b){missing.push(row.id);continue;}segments.push({id:row.id,contract:row.contract,title:row.title,year:row.year,start:Math.min(a,b),end:Math.max(a,b),direction:segment.direction||''});}
 if(!segments.length)return {years:[],ticks:[],missingCount:new Set(missing).size,minKm:null,maxKm:null};
 const min=Math.min(...segments.map(x=>x.start)),max=Math.max(...segments.map(x=>x.end)),span=max-min;
 const years=[...new Set(segments.map(x=>x.year))].sort((a,b)=>Number(b)-Number(a)).map((year,index)=>{const laneEnds=[],items=segments.filter(x=>x.year===year).sort((a,b)=>a.start-b.start||a.end-b.end).map(item=>{let lane=laneEnds.findIndex(end=>end<item.start);if(lane<0)lane=laneEnds.length;laneEnds[lane]=item.end;return {...item,lane,left:(item.start-min)/span*100,width:(item.end-item.start)/span*100,startLabel:(item.start/1000).toFixed(3),endLabel:(item.end/1000).toFixed(3)};});return {year,index,items,laneCount:laneEnds.length,count:new Set(items.map(x=>x.id)).size};});
 return {years,ticks:Array.from({length:6},(_,i)=>({position:i*20,label:((min+span*i/5)/1000).toFixed(3)})),missingCount:new Set(missing).size,minKm:min/1000,maxKm:max/1000};
}
/** UI-only layout presets. They never change the live dashboard view model or business calculations. */
export const DASHBOARD_LAYOUT_PRESETS=Object.freeze({
 operational:Object.freeze({showBudgetChart:true,showStatusDonut:true,showPendingBreakdown:true,cardOrder:Object.freeze(['summary','pipeline','budget','distribution'])}),
 executive:Object.freeze({showBudgetChart:true,showStatusDonut:false,showPendingBreakdown:false,cardOrder:Object.freeze(['summary','budget','pipeline'])})
});
/** Resolve a safe UI-only Dashboard layout preset.
 * @param {string} name Requested preset name.
 * @returns {Readonly<object>} A known layout preset, falling back to operational.
 */
export function dashboardLayoutPreset(name='operational'){
 return DASHBOARD_LAYOUT_PRESETS[name]||DASHBOARD_LAYOUT_PRESETS.operational;
}
/** @param {Array} rows Report rows. @param {object} filters Committed filters.
 * @param {Array} registry Scope registry. @param {string} date Reference date.
 * @param {Array} workCodes Loaded work-code masters.
 * @returns {Array} Matching projections; never mutates data or accesses DOM.
 */
export function filterDashboardRows(rows=[],filters={},registry=[],date=today(),workCodes=[]){
 const byId=new Map();for(const r of registry){byId.set(r.id,r);if(r.projectId)byId.set(r.projectId,r);}
 const codeById=new Map(workCodes.map(code=>[code.id,code]));
 const needle=String(filters.query||'').trim().toLocaleLowerCase('th');
 return rows.filter(row=>{const p=row.p||{},e=row.e||{},r=byId.get(p.registryId)||byId.get(p.id)||{},segments=r.segments||[],type=p.workTypeId||r.workTypeId||'';
 return (!filters.route||segments.some(s=>s.routeNumber===filters.route))&&(!filters.supervisor||p.supervisor===filters.supervisor)&&(!filters.category||(filters.category==='__none__'?!type:type===filters.category))&&(!filters.budget||r.budgetAccount===filters.budget)&&(!filters.status||filters.status==='all'||deriveContractStage(row,date)===filters.status)&&(!needle||[p.contract,p.title,p.contractor,p.supervisor,r.budgetAccount,r.workCodeId,codeById.get(r.workCodeId)?.code,codeById.get(r.workCodeId)?.name,...segments.flatMap(s=>[s.routeNumber,s.controlSection,s.sectionName])].join(' ').toLocaleLowerCase('th').includes(needle));});
}
/** Derive one display stage from a report projection without changing its entry.
 * @param {{p:object,e:object}} row Report snapshot and entry.
 * @param {string} asOfDate ISO CE reference day. @returns {string} Display stage. No side effects.
 */
export function deriveContractStage({p={},e={}}={},asOfDate=today()){
 const stage=statusKey(e);
 if(stage==='paid')return 'paid';
 if(stage==='pay')return 'pay';
 if(Number(e.actual)>=100||stage==='deliver')return 'deliver';
 const end=effectiveEnd(p);
 return end&&end<asOfDate?'expired':'ongoing';
}
/** @param {Array} rows Report rows. @param {string} asOfDate Reference date.
 * @returns {Array} New priority-sorted pending projections; never mutates inputs.
 */
export function selectPendingActionRows(rows=[],asOfDate=today()){
 const priority={expired:0,pay:1,deliver:2,ongoing:3};
 return rows.map(row=>({...row,stage:deriveContractStage(row,asOfDate),diffPct:Number(row.e?.actual||0)-Number(row.e?.plan||0),remainingDays:effectiveEnd(row.p||{})?days(effectiveEnd(row.p),asOfDate):null})).filter(row=>row.stage!=='paid').sort((a,b)=>priority[a.stage]-priority[b.stage]||a.diffPct-b.diffPct||String(a.p?.contract).localeCompare(String(b.p?.contract),'th'));
}
/** @param {Array} rows Report projections. @param {string} asOfDate Reference date.
 * @returns {Array} Exclusive distribution summing to the row count. No side effects.
 */
export function computeStatusDistribution(rows=[],asOfDate=today()){
 const counts=new Map(DASHBOARD_STAGES.map(stage=>[stage.key,0]));
 for(const row of rows){const key=deriveContractStage(row,asOfDate);counts.set(key,counts.get(key)+1);}
 return DASHBOARD_STAGES.map(stage=>({...stage,count:counts.get(stage.key),percent:rows.length?counts.get(stage.key)/rows.length*100:0}));
}
/** @param {Array} rows Report projections. @param {Array} registry Scoped registry records.
 * @returns {Array} Account averages and counts. No mutation or DOM access.
 */
export function aggregateProgressByBudgetAccount(rows=[],registry=[]){
 const byId=new Map(),groups=new Map();for(const record of registry){byId.set(record.id,record);if(record.projectId)byId.set(record.projectId,record);}
 for(const {p={},e={}}of rows){const record=byId.get(p.registryId)||byId.get(p.id),name=record?.budgetAccount||'ยังไม่ระบุ',g=groups.get(name)||{name,count:0,sumActual:0,sumPlan:0};g.count++;g.sumActual+=Number(e.actual||0);g.sumPlan+=Number(e.plan||0);groups.set(name,g);}
 return [...groups.values()].map(g=>({name:g.name,count:g.count,actual:g.sumActual/g.count,plan:g.sumPlan/g.count})).sort((a,b)=>b.actual-a.actual||b.count-a.count);
}
/** @param {Array} rows Filtered report rows. @param {Array} registry Scoped contracts.
 * @returns {object} Known finance and plan-comparison counts. No side effects.
 */
export function computeKpiMetrics(rows=[],registry=[]){const ids=new Set(rows.map(x=>x.p?.id)),records=registry.filter(r=>ids.has(r.id)||ids.has(r.projectId)),comparison={ahead:0,onPlan:0,behind:0};for(const row of rows){const difference=Number(row.e?.actual||0)-Number(row.e?.plan||0);comparison[difference>.005?'ahead':difference<-.005?'behind':'onPlan']++;}return {total:rows.length,finance:financialSummary(records),...comparison};}

/** Build the dashboard's read-only view model from the loaded scope. No DOM or writes.
 * @param {{state:object,rows:Array,filters:object,year:number,funding:string,asOfDate:string}} input Loaded workspace and selected scope.
 * @returns {object} Resolved metrics, trend, charts and table rows for presentation.
 */
export function selectDashboardViewModel({state,rows=[],filters={},pendingQuery='',pendingMode='all',year,funding,asOfDate=today()}){
 const registry=state.contractRegistry||[];
 rows=filterDashboardRows(rows,filters,registry,asOfDate,state.workCodes||[]);
 const scopedRegistry=registry.filter(r=>!r.deletedAt&&(r.funding||'DOH')===funding&&r.year===year);
 const average=(items,key)=>items.length?items.reduce((sum,row)=>sum+Number(row.e?.[key]||0),0)/items.length:0;
 const actual=average(rows,'actual'),plan=average(rows,'plan');
 const history=(state.reports||[]).filter(r=>reportMatchesScope(state,r,year,funding)&&Object.keys(r.entries||{}).length).sort((a,b)=>(b.end||b.reference||'').localeCompare(a.end||a.reference||'')).slice(0,6).reverse().map(report=>{
  const reportRows=filterDashboardRows(rowsFor({...state,activeFunding:funding},report,year),filters,registry,asOfDate,state.workCodes||[]);
  return {report,rows:reportRows,actual:average(reportRows,'actual'),plan:average(reportRows,'plan'),pendingCount:selectPendingActionRows(reportRows,report.end||asOfDate).length,entryCount:Object.keys(report.entries||{}).length};
 });
 const previous=history.length>1?history[history.length-2]:null;
 const diffActual=rows.length&&previous?.rows.length?actual-previous.actual:null;
 const metrics=computeKpiMetrics(rows,scopedRegistry),finance=metrics.finance;
 const delayedDiff=metrics.behind-(previous?computeKpiMetrics(previous.rows,scopedRegistry).behind:metrics.behind);
 const byId=new Map();for(const record of registry){byId.set(record.id,record);if(record.projectId)byId.set(record.projectId,record);}
 const projectTypes=new Map((state.projects||[]).map(p=>[p.id,p.workTypeId]));
 const typeNames=new Map((state.workTypes||[]).map(type=>[type.id,type.name]));
 const workTypeMap=new Map();
 for(const {p={}} of rows){const id=p.workTypeId||projectTypes.get(p.id)||(byId.get(p.registryId)||byId.get(p.id))?.workTypeId||'__none__',name=typeNames.get(id)||'ยังไม่ระบุประเภทงาน',item=workTypeMap.get(id)||{id,name,count:0};item.count++;workTypeMap.set(id,item);}
 let offset=0;
 const workTypes=[...workTypeMap.values()].sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'th')).map(item=>{const percent=rows.length?item.count/rows.length*100:0,result={...item,percent,offset};offset+=percent;return result;});
 const projectRows=rows.map(({p={},e={}})=>{const record=byId.get(p.registryId)||byId.get(p.id)||{},stage=deriveContractStage({p,e},asOfDate);const behind=Number(e.actual)<Number(e.plan)&&!complete(e);return {p,e,record,stage:DASHBOARD_STAGES.find(item=>item.key===stage),actualPct:Math.min(100,Math.max(0,Number(e.actual)||0)),planPct:Math.min(100,Math.max(0,Number(e.plan)||0)),statusLabel:stage==='ongoing'&&behind?'ล่าช้า':DASHBOARD_STAGES.find(item=>item.key===stage)?.label||'ยังไม่ระบุ',statusTone:stage==='expired'||behind?'red':stage==='paid'?'green':stage==='deliver'||stage==='pay'?'blue':'amber'};});
 const attention=rows.filter(({p={},e={}})=>!complete(e)&&(expired(p,asOfDate)||Number(e.actual)<Number(e.plan))).sort((a,b)=>(Number(b.e?.plan)-Number(b.e?.actual))-(Number(a.e?.plan)-Number(a.e?.actual)));
 const pendingAll=selectPendingActionRows(rows,asOfDate),projectById=new Map(projectRows.map(item=>[item.p.id,item]));
 const meanKnown=key=>{
  const values=rows.map(row=>row.e?.[key]);
  if(!values.length||values.some(value=>(typeof value!=='number'&&typeof value!=='string')||String(value).trim()===''||!Number.isFinite(Number(value))))return null;
  return average(rows,key);
 };
 const actualKnown=meanKnown('actual'),planKnown=meanKnown('plan');
 const cumulative={actual:actualKnown,plan:planKnown,gap:actualKnown===null||planKnown===null?null:actualKnown-planKnown};

 const pendingCounts={all:pendingAll.length,incomplete:pendingAll.filter(item=>!complete(item.e)).length,expired:pendingAll.filter(item=>item.stage==='expired').length,followup:pendingAll.filter(item=>['deliver','pay'].includes(item.stage)).length};
 const needle=String(pendingQuery||'').trim().toLocaleLowerCase('th');
 const pendingProjectRows=(pendingMode==='attention'?attention:pendingAll).filter(item=>(pendingMode==='all'||pendingMode==='attention'||pendingMode==='incomplete'&&!complete(item.e)||pendingMode==='expired'&&item.stage==='expired'||pendingMode==='followup'&&['deliver','pay'].includes(item.stage))&&(!needle||[item.p.contract,item.p.title,item.p.contractor].join(' ').toLocaleLowerCase('th').includes(needle))).map(item=>projectById.get(item.p.id)).filter(Boolean);
 return {routeOptions:[...new Set(scopedRegistry.flatMap(record=>(record.segments||[]).map(segment=>segment.routeNumber)).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'th',{numeric:true})),supervisorOptions:[...new Set(rows.map(item=>item.p.supervisor).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'th')),rows,pendingCounts,pendingProjectRows,cumulative,incompleteCount:rows.filter(item=>!complete(item.e)).length,actual,plan,overallDiff:actual-plan,done:rows.filter(({e})=>complete(e)).length,metrics,finance,budgetSummary:selectScopeBudgetSummary(state,scopedRegistry,rows),disbursedMB:finance.actualCost/1000000,disbursedPct:finance.percent===null?null:+finance.percent.toFixed(1),diffActual,delayedDiff,history,attention,statusDistribution:computeStatusDistribution(rows,asOfDate),pendingRows:selectPendingActionRows(rows,asOfDate),budgetGroups:aggregateProgressByBudgetAccount(rows,registry),workTypes,projectRows};
}
const formatMillionsTH=amount=>(Number(amount||0)/1000000).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2})+' ลบ.';
/** Summarize contract value and disbursement from live registry and report rows. No mock values.
 * @param {object} state Live workspace. @param {Array} records Scoped registry records. @param {Array} rows Report rows.
 * @returns {object} Display-ready budget totals and ratios.
 */
export function selectScopeBudgetSummary(state,records=[],rows=[]){
 const finance=financialSummary(records),totalValue=Number(finance.contractValue||0),actualCost=Number(finance.actualCost||0);
 const remaining=Math.max(0,totalValue-actualCost),disbursePct=totalValue>0?+(actualCost/totalValue*100).toFixed(1):null;
 const count=rows.length,avgActual=count?rows.reduce((sum,x)=>sum+(Number(x.e?.actual)||0),0)/count:0,avgPlan=count?rows.reduce((sum,x)=>sum+(Number(x.e?.plan)||0),0)/count:0;
 const completed=records.filter(r=>registryCurrent(state,r).physicalComplete||registryCurrent(state,r).currentPayment==='เบิกจ่ายแล้ว').length;
 const expiredCount=records.filter(r=>registryExpired(state,r)).length;
 return {contractCount:records.length,known:finance.known,totalValue,actualCost,remaining,disbursePct,disbursedMB:formatMillionsTH(actualCost),totalValueMB:formatMillionsTH(totalValue),remainingMB:formatMillionsTH(remaining),avgActual,avgPlan,completed,expiredCount,percentCompleted:records.length?+(completed/records.length*100).toFixed(1):0};
}
/** Project P.3-01 asset value and readiness cards from live registry records. No writes.
 * @param {Array} items Evaluated P.3-01 records `{r,data}`.
 * @returns {Array<object>} 4 executive KPI cards with live values and ratios.
 */
export function selectP301ReferenceMetrics(items=[]){
 const total=items.length;
 const readyCount=items.filter(x=>p301WorkflowStatus(x.data)==='ready').length;
 const doneCount=items.filter(x=>p301WorkflowStatus(x.data)==='done').length;
 const pendingCount=items.filter(x=>p301WorkflowStatus(x.data)==='pending').length;
 const exemptCount=items.filter(x=>p301WorkflowStatus(x.data)==='exempt').length;
 return [
  {filterKey:'ready',tone:'blue',label:'พร้อมจัดทำ',value:String(readyCount),detail:'สัญญาพร้อมพิมพ์ พ.3-01',ratio:total?readyCount/total*100:0},
  {filterKey:'done',tone:'green',label:'จัดทำแล้ว',value:String(doneCount),detail:'ยืนยันทะเบียนทรัพย์สินแล้ว',ratio:total?doneCount/total*100:0},
  {filterKey:'pending',tone:'amber',label:'รอคิดค่าเสื่อม',value:String(pendingCount),detail:'รอวันตรวจรับหรือยอดเบิกจ่าย',ratio:total?pendingCount/total*100:0},
  {filterKey:'exempt',tone:'slate',label:'รับรู้เป็นค่าใช้จ่าย',value:String(exemptCount),detail:'งานบำรุง/ซ่อมที่ไม่คิดค่าเสื่อม',ratio:total?exemptCount/total*100:0}
 ];
}
/** Project Highway Asset History KPI cards from live filtered asset rows. No writes.
 * @param {Array} rows Filtered asset history rows. @param {object|null} payload Loaded route catalog payload.
 * @returns {Array<object>} 4 summary cards grounded in actual road-segment records.
 */
export function selectAssetHistoryReferenceMetrics(rows=[],payload=null){
 const total=rows.length,totalKm=rows.reduce((sum,r)=>sum+(Number.isFinite(r.distanceKm)?r.distanceKm:0),0);
 const totalValue=rows.reduce((sum,r)=>sum+(Number.isFinite(r.amount)?r.amount:0),0);
 const yearsCount=new Set(rows.map(r=>r.year).filter(Boolean)).size;
 return [
  {tone:'forest',label:'ประวัติงานบนสายทาง',value:total+' สัญญา',detail:payload?.asset?'ทล. '+payload.asset.routeNumber+' ตอน '+payload.asset.controlSection:'เลือกสายทางเพื่อดูรายละเอียด',ratio:total?100:0},
  {tone:'green',label:'ระยะทางซ่อมบำรุงรวม',value:totalKm.toLocaleString('th-TH',{maximumFractionDigits:2})+' กม.',detail:'คำนวณจากช่วง กม. ที่บันทึกครบถ้วน',ratio:rows.some(r=>r.distanceKm>0)?100:0},
  {tone:'blue',label:'งบประมาณตามประวัติสายทาง',value:formatMillionsTH(totalValue),detail:'รวมจากยอดเบิกจ่าย / วงเงินสัญญาจริง',ratio:totalValue>0?100:0},
  {tone:'amber',label:'ความครอบคลุมรายปีงบฯ',value:yearsCount+' ปีงบ',detail:payload?.unlinkedContracts?'ยังมี '+payload.unlinkedContracts+' สัญญายังไม่ผูกตอน':'เชื่อมตอนควบคุมครบถ้วน',ratio:yearsCount?Math.min(100,yearsCount*20):0}
 ];
}
/** Project Report Archive KPI cards from live weekly reports in scope. No writes.
 * @param {Array} reports Scoped reports list.
 * @returns {Array<object>} 4 archive summary cards.
 */
export function selectReportsReferenceMetrics(reports=[]){
 const realReports=reports.filter(r=>r.id!=='EMPTY'),total=realReports.length;
 const locked=realReports.filter(r=>r.locked).length,drafts=total-locked,amended=realReports.filter(r=>r.modifiedAt).length;
 return [
  {tone:'forest',label:'สัปดาห์รายงานทั้งหมด',value:total+' รอบ',detail:'เฉพาะกลุ่มงบและปีงบประมาณที่เลือก',ratio:total?100:0},
  {tone:'green',label:'ปิดและเก็บเข้าคลังแล้ว',value:locked+' รอบ',detail:'ล็อกข้อมูลอ้างอิงรายงานราชการ',ratio:total?locked/total*100:0},
  {tone:'amber',label:'ฉบับร่างกำลังอัปเดต',value:drafts+' รอบ',detail:'แก้ไขและตรวจยืนยันก่อนเก็บเข้าคลัง',ratio:total?drafts/total*100:0},
  {tone:'blue',label:'รอบที่มีแก้ไขย้อนหลัง',value:amended+' รอบ',detail:'บันทึกประวัติผู้แก้ไขและเหตุผลครบถ้วน',ratio:total?amended/total*100:0}
 ];
}
/** Project Master Data & Management KPI cards from live state and highway registry. No writes.
 * @param {object} [state] Live workspace.
 * @param {object|null} [registryData] Highway registry `{ routes, sections }`; falls back to `state.settings?.roadSections` only when null/omitted.
 * @returns {Array<object>} 4 catalog summary cards.
 */
export function selectCatalogReferenceMetrics(state={},registryData=null){
 const contractors=(state.contractors||[]).filter(x=>!x.deletedAt).length;
 const supervisors=(state.supervisors||[]).filter(x=>!x.deletedAt).length;
 const hasRegistry=registryData!==null&&registryData!==undefined;
 const inactiveRouteIds=hasRegistry&&Array.isArray(registryData.routes)?new Set(registryData.routes.filter(r=>r&&(r.isActive??r.is_active??true)===false).map(r=>String(r.id??''))):new Set();
 const roads=hasRegistry?(Array.isArray(registryData.sections)?registryData.sections.filter(s=>s&&(s.isActive??s.is_active??true)!==false&&!inactiveRouteIds.has(String(s.routeId??s.route_id??''))).length:0):(state.settings?.roadSections||[]).length;
 const workCodes=(state.workCodes||[]).filter(x=>!x.deletedAt).length;
 const budgets=(state.budgetAccounts||[]).filter(x=>!x.deletedAt).length;
 return [
  {tone:'forest',label:'ผู้รับจ้างในระบบ',value:contractors+' ราย',detail:'เชื่อมโยงกับรหัสหลัก 6 หลักอัตโนมัติ',ratio:contractors?100:0},
  {tone:'green',label:'บุคลากรผู้ควบคุม/ตรวจรับ',value:supervisors+' คน',detail:'พร้อมระบุตำแหน่งและบทบาทใน ก-4',ratio:supervisors?100:0},
  {tone:'blue',label:'ตอนควบคุมทางหลวง',value:roads+' ตอน',detail:'ใช้เชื่อมโยงประวัติทรัพย์สินสายทาง',ratio:roads?100:0},
  {tone:'amber',label:'รหัสงานและบัญชีงบ',value:workCodes+' / '+budgets,detail:'รหัสงานมาตรฐาน / บัญชีงบประมาณ',ratio:workCodes?100:0}
 ];
}
/** Project Data Quality & Audit summary metrics from live counts. No writes.
 * @param {object} counts Counts derived from live quality/audit collections.
 * @returns {Array<object>} 4 summary cards.
 */
export function selectManagementReferenceMetrics({openIssues=0,reviewedIssues=0,importCount=0,auditCount=0}={}){
 const totalIssues=openIssues+reviewedIssues,resolvedPct=totalIssues?reviewedIssues/totalIssues*100:100;
 return [
  {tone:'amber',label:'ประเด็นรอตรวจสอบ',value:openIssues+' รายการ',detail:'รายการที่ควรตรวจแก้ในทะเบียนสัญญา',ratio:totalIssues?openIssues/totalIssues*100:0},
  {tone:'green',label:'ตรวจสอบแล้ว / ผ่าน',value:reviewedIssues+' รายการ',detail:'บันทึกการตรวจยืนยันความถูกต้องแล้ว',ratio:resolvedPct},
  {tone:'blue',label:'ประวัตินำเข้าและแก้ไข',value:importCount+' ครั้ง',detail:'ติดตามความเปลี่ยนแปลงรายฟิลด์ได้ครบ',ratio:importCount?100:0},
  {tone:'forest',label:'กิจกรรมในระบบล่าสุด',value:auditCount+' รายการ',detail:'Audit Trail พร้อมเวลาอ้างอิงประเทศไทย',ratio:auditCount?100:0}
 ];
}

