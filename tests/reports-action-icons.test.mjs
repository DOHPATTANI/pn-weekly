import test from 'node:test';
import assert from 'node:assert/strict';
import {createReportsPage} from '../src/pages/reports.js';

const esc = text=>String(text).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
const render = createReportsPage(()=>({
 esc, fmt:String, reportMatchesScope:(s,r,y,f)=>r.year===y&&r.funding===f, rowsFor:()=>[],
 sortTableRecords:items=>items, miniIcon:key=>'<svg aria-hidden="true" data-fixture-icon="'+key+'"></svg>'
}));
const context = (reports, archiveQuery='')=>({
 state:{reports}, year:2569, funding:'DOH', archiveQuery, getArchivePage:()=>1, setArchivePage:()=>{},
 header:()=>'', archiveFilters:()=>'', tableSize:()=>10, weekLabel:r=>r.title, archiveDateRange:()=>'-'
});
for (const locked of [false,true]) test('archive actions keep labels and report ID; locked='+locked, ()=>{
 const html=render(context([{id:'safe&"id', title:'test', year:2569,funding:'DOH',locked,end:'2026-12-07', entries:{}}]));
 assert.match(html, /class="btn pn-management-action" type="button" data-preview-archive-report="safe&amp;&quot;id"><svg aria-hidden="true" data-fixture-icon="eye"><\/svg><span>ดูตัวอย่างรายงาน<\/span>/);
 assert.match(html, /class="btn pn-management-action" type="button" data-open-report="safe&amp;&quot;id"><svg aria-hidden="true" data-fixture-icon="open"><\/svg><span>เปิดข้อมูลรายสัปดาห์<\/span>/);
 assert.match(html,locked?/ส่งรายงานแล้ว/:/กำลังตรวจยืนยัน/);
});
test('archive stays empty without extra action when reports are missing or filtered', ()=>{
 const example={id:'hide',title:'test',year:2569,funding:'DOH',end:'2026-12-07'};
 for (const ctx of [context([]), context([example],'no-match'),context([{...example,year:2568}])]) {
  const html=render(ctx);assert.match(html,/ไม่พบรายงาน/);assert.doesNotMatch(html,/data-(?:preview-archive-report|open-report)=/);
 }
});
