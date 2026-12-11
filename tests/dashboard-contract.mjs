import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../app.js';
const row=(id,actual,payment='รอส่งมอบงาน',end='2026-10-20')=>({p:{id,contract:id,title:'งาน '+id,end,start:'2026-01-01',extensions:[]},e:{plan:90,actual,weekly:0,payment}});
test('five dashboard stages are exclusive, calendar-reference aware and immutable',()=>{
 const rows=[row('late',50),row('active',20,'รอส่งมอบงาน','2026-12-31'),row('delivery',100),row('payment',100,'รอเบิกจ่าย'),row('paid',100,'เบิกจ่ายแล้ว')],before=structuredClone(rows);
 const dist=A.computeStatusDistribution(rows,'2026-10-26');assert.deepEqual(dist.map(x=>x.count),[1,1,1,1,1]);assert.equal(dist.reduce((n,x)=>n+x.percent,0),100);assert.equal(A.deriveContractStage(rows[0],'2026-10-19'),'ongoing');assert.equal(A.selectPendingActionRows(rows,'2026-10-26')[0].p.id,'late');assert.equal(A.selectPendingActionRows(rows,'2026-10-26').length,4);assert.deepEqual(rows,before);
});
test('budget averages and filters use registry identities, preserve route zeros and escape-independent values',()=>{
 const rows=[row('p',20),row('q',80)],registry=[{id:'r',projectId:'p',budgetAccount:'สป.',workTypeId:'T',segments:[{routeNumber:'0042',controlSection:'0100'}]},{id:'s',projectId:'q',budgetAccount:'สป.'}];
 assert.equal(A.aggregateProgressByBudgetAccount(rows,registry)[0].actual,50);assert.equal(A.filterDashboardRows(rows,{route:'0042'},registry).length,1);assert.equal(A.filterDashboardRows(rows,{query:'0100'},registry).length,1);assert.equal(A.filterDashboardRows(rows,{route:'42'},registry).length,0);
 registry[0].workCodeId='wc-1';assert.equal(A.filterDashboardRows(rows,{query:'สป.'},registry).length,2);assert.equal(A.filterDashboardRows(rows,{query:'WC001'},registry,'2026-10-26',[{id:'wc-1',code:'WC001'}]).length,1);
});
test('dashboard view model derives actual scope values and keeps source rows immutable',()=>{
 const rows=[row('p',25,'รอส่งมอบงาน','2026-12-31'),row('q',100,'เบิกจ่ายแล้ว','2026-12-31')],before=structuredClone(rows);
 const state={contractRegistry:[{id:'r',projectId:'p',year:2569,funding:'DOH',budgetAccount:'สป.',workTypeId:'road',contractValue:100,actualCost:25},{id:'s',projectId:'q',year:2569,funding:'DOH',budgetAccount:'สป.',workTypeId:'road',contractValue:200,actualCost:100}],projects:[],workTypes:[{id:'road',name:'งานทาง'}],reports:[]};
 const model=A.selectDashboardViewModel({state,rows,year:2569,funding:'DOH',asOfDate:'2026-10-26'});
 assert.equal(model.actual,62.5);assert.equal(model.plan,90);assert.equal(model.metrics.total,2);assert.equal(model.statusDistribution.reduce((sum,item)=>sum+item.count,0),2);
 assert.equal(model.diffActual,null,'no previous report must not imply a measured zero change');
 const empty=A.selectDashboardViewModel({state,rows,filters:{query:'NO MATCH'},year:2569,funding:'DOH',asOfDate:'2026-10-26'});
 assert.equal(empty.rows.length,0);assert.equal(empty.diffActual,null,'empty search must not produce a negative trend');
 assert.equal(model.workTypes[0].count,2);assert.equal(model.workTypes[0].name,'งานทาง');assert.equal(model.pendingCounts.incomplete,1);assert.equal(model.pendingCounts.followup,0);assert.equal(A.selectDashboardViewModel({state,rows,year:2569,funding:'DOH',asOfDate:'2026-10-26',pendingQuery:'NO MATCH'}).pendingProjectRows.length,0);assert.equal(model.workTypes[0].percent,100);assert.equal(model.projectRows[0].record.id,'r');assert.equal(model.pendingRows.length,1);
 assert.equal(A.DASHBOARD_VIEW_CONFIG.pageSize,8);assert.deepEqual(rows,before);
});
test('dashboard layout presets remain UI-only, ordered and safely fall back',()=>{
 assert.equal(A.dashboardLayoutPreset('operational').showStatusDonut,true);
 assert.equal(A.dashboardLayoutPreset('executive').showStatusDonut,false);
 assert.equal(A.dashboardLayoutPreset('executive').showPendingBreakdown,false);
 assert.deepEqual(A.dashboardLayoutPreset('executive').cardOrder,['summary','budget','pipeline']);
 assert.equal(A.dashboardLayoutPreset('unknown'),A.DASHBOARD_LAYOUT_PRESETS.operational);
 assert(Object.isFrozen(A.DASHBOARD_LAYOUT_PRESETS));
});
test('date and workspace guards reject malformed data before replacement',()=>{
 for(const date of ['2026-02-29','2026-02-31','2026-13-01','not-date']){assert.equal(A.isValidISODate(date),false);assert.throws(()=>A.validateDates({paymentDate:date}));}
 assert(A.isValidISODate('2028-02-29'));assert.throws(()=>A.validateLoadedWorkspace({loadedScope:{}}),/โครงสร้าง/);assert.throws(()=>A.validateBackup(null),/รูปแบบ/);
 assert.throws(()=>A.validateFinancialAmounts({contractValue:100,actualCost:101}),/ไม่เกิน/);assert.throws(()=>A.validateFinancialAmounts({actualCost:-1}),/ไม่ติดลบ/);assert.doesNotThrow(()=>A.validateFinancialAmounts({contractValue:100,actualCost:100}));assert.doesNotThrow(()=>A.validateFinancialAmounts({contractValue:'',actualCost:''}));
});
test('clean path router resolves GitHub Pages subpath and root paths deterministically',()=>{
 assert.equal(A.detectBasePath('/pn-weekly/dashboard'),'/pn-weekly');
 assert.equal(A.detectBasePath('/weekly'), '');
 assert.equal(A.viewToPath('assetHistory','/pn-weekly'),'/pn-weekly/asset-history');
 assert.equal(A.viewToPath('projects',''),'/projects');
 assert.equal(A.pathToView('/pn-weekly/p301','/pn-weekly'),'p301');
 assert.equal(A.pathToView('/pn-weekly/asset-history/','/pn-weekly'),'assetHistory');
 assert.equal(A.pathToView('/unknown-route',''),'dashboard');
});
test('extended live-data selectors summarize budgets and sub-pages without mutation',()=>{
 const state={contractors:[{id:'c1'}],supervisors:[{id:'s1'}],workCodes:[{id:'wc1'}],budgetAccounts:[{id:'b1'}],settings:{roadSections:[{routeNumber:'42',controlSection:'0100'}]},reports:[],contractRegistry:[]};
 const records=[{id:'r1',projectId:'p1',year:2569,funding:'DOH',contractValue:5000000,actualCost:3000000,payment:'เบิกจ่ายแล้ว',finalPaymentDate:'2026-08-01'},{id:'r2',projectId:'p2',year:2569,funding:'DOH',contractValue:5000000,actualCost:1000000}];
 const budget=A.selectScopeBudgetSummary(state,records,[row('p1',100,'เบิกจ่ายแล้ว'),row('p2',40)]);
 assert.equal(budget.totalValue,10000000);assert.equal(budget.actualCost,4000000);assert.equal(budget.remaining,6000000);assert.equal(budget.disbursePct,40);assert.equal(budget.completed,1);
 assert.equal(A.selectReportsReferenceMetrics([{id:'r1',locked:true},{id:'r2',locked:false,modifiedAt:'2026-09-01'}])[1].value,'1 รอบ');
 assert.equal(A.selectCatalogReferenceMetrics(state)[0].value,'1 ราย');
 assert.equal(A.selectManagementReferenceMetrics({openIssues:3,reviewedIssues:7,importCount:2,auditCount:9})[1].value,'7 รายการ');
});
test('DOH surface ledger helpers parse KM, preserve saved ledgers immutably, and parse RoadNet CSV',()=>{
 assert.equal(A.parseKmText('14+220'),14.22);
 assert.equal(A.fmtKmPlus(14.22),'14+220');
 assert.equal(A.inferSegmentDirectionSide([{direction:'LT'}]),'ซ้ายทาง');
 assert.equal(A.inferSegmentDirectionSide([{direction:'RT'}]),'ขวาทาง');
 assert.equal(A.inferSegmentDirectionSide([{direction:'LT+RT'}]),'ทั้งสองฝั่ง');
 const key=A.highwayLedgerKey('42','0100');
 const state={settings:{surfaceLedgers:{[key]:[{startStr:'0+000',endStr:'1+500',startKm:0,endKm:1.5,length:1.5,leftLanes:2,rightLanes:2,leftLaneSurfaces:['AC.','Conc.'],rightLaneSurfaces:['AC.','DST.'],medianType:'เกาะกลางแบบร่อง',roadClass:'ทางหลัก'}]}}};
 const snapshot=structuredClone(state);
 const resolved=A.resolveAssetSurfaceSegments(state,{routeNumber:'42',controlSection:'0100'},[]);
 assert.equal(resolved.length,1);assert.equal(resolved[0].medianType,'เกาะกลางแบบร่อง');assert.deepEqual(resolved[0].leftLaneSurfaces,['AC.','Conc.']);
 const fallback=A.resolveAssetSurfaceSegments({settings:{}},{routeNumber:'43',controlSection:'0200',sectionName:'ทดสอบ'},[{title:'งานคอนกรีต',segments:[{kmStart:'5+000',kmEnd:'7+250'}]}]);
 assert.equal(fallback[0].startKm,5);assert.equal(fallback[0].endKm,7.25);assert.equal(fallback[0].surface,'Conc.');
 assert.deepEqual(state,snapshot);
 const csv='\uFEFFหมายเลขทางหลวง,ตอนควบคุม,ชื่อตอน,เริ่ม,สิ้นสุด,ระยะทาง (กม.),ช่อง,ช่องซ้าย,ช่องขวา,ประเภทฉนวนกั้นกลาง,ความกว้างฉนวนกั้นกลาง,ประเภททาง,ลักษณะทาง,ผิว,ตำบล,อำเภอ\n409,0100,นาเกตุ,0+000,2+500,2.500,4,2,2,เกาะกลางแบบร่อง,4.0,ทางหลัก,ลาดยาง,AC.,นาเกตุ,โคกโพธิ์';
 const parsed=A.parseRoadNetCSV(csv);
 assert.equal(parsed.routeNumber,'409');assert.equal(parsed.controlSection,'0100');assert.equal(parsed.segments.length,1);assert.equal(parsed.segments[0].medianType,'เกาะกลางแบบร่อง');assert.equal(parsed.segments[0].leftLanes,2);
 assert.throws(()=>A.parseRoadNetCSV('bad,header\n1,2'),/ไม่พบคอลัมน์/);
});

