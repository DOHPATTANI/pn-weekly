import test from 'node:test';
import assert from 'node:assert/strict';
import { esc } from '../src/executive-reports.js';
import { renderIconAction, renderPnStatusBadge } from '../src/master-data.js';
import { createReportsPage } from '../src/pages/reports.js';

// The bundled runtime supplies esc from its shared lexical scope.
const bindSharedEsc=renderer=>(...args)=>{
 const previous=globalThis.esc;
 globalThis.esc=esc;
 try { return renderer(...args); }
 finally { if(previous===undefined)delete globalThis.esc;else globalThis.esc=previous; }
};
const render = createReportsPage(()=>({
 esc, fmt:String, reportMatchesScope:(s,r,y,f)=>r.year===y&&r.funding===f, rowsFor:()=>[],
 sortTableRecords:items=>items,
 renderIconAction:bindSharedEsc(renderIconAction),
 renderPnStatusBadge:bindSharedEsc(renderPnStatusBadge)
}));
const context = (reports, archiveQuery='')=>({
 state:{reports}, year:2569, funding:'DOH', archiveQuery, getArchivePage:()=>1, setArchivePage:()=>{},
 header:()=>'', archiveFilters:()=>'', tableSize:()=>10, weekLabel:r=>r.title, archiveDateRange:()=>'-'
});
for (const locked of [false,true]) test('archive actions keep labels and report ID; locked='+locked, ()=>{
 const html=render(context([{id:'safe&"id', title:'test', year:2569,funding:'DOH',locked,end:'2026-12-07', entries:{}}]));
 const buttons=html.match(/<button[^>]+data-pn-icon-action[^>]*>/g);
 assert.equal(buttons?.length,2);
 assert.match(html,locked?/<span class="pill pn-status-badge pn-status-success"/ : /<span class="pill pn-status-badge pn-status-warning"/);
 const [preview,open]=buttons;
 assert.match(preview,/data-pn-icon-action="preview"/);
 assert.match(preview,/data-preview-archive-report="safe&amp;&quot;id"/);
 assert.match(preview,/aria-label="ดูตัวอย่างรายงาน"/);
 assert.match(open,/data-open-report="safe&amp;&quot;id"/);
 if(locked){
  assert.match(open,/data-pn-icon-action="edit"/);
  assert.match(open,/data-edit-week-from-archive/);
  assert.match(open,/aria-label="เปิดเพื่อแก้ไข"/);
  assert.match(html,/เก็บแล้ว \(แก้ไขได้\)/);
 }else{
  assert.match(open,/data-pn-icon-action="open"/);
  assert.doesNotMatch(open,/data-edit-week-from-archive/);
  assert.match(open,/aria-label="เปิดข้อมูลรายสัปดาห์"/);
  assert.match(html,/กำลังตรวจยืนยัน/);
 }
});
test('archive stays empty without extra action when reports are missing or filtered', ()=>{
 const example={id:'hide',title:'test',year:2569,funding:'DOH',end:'2026-12-07'};
 for (const ctx of [context([]), context([example],'no-match'),context([{...example,year:2568}])]) {
  const html=render(ctx);assert.match(html,/ไม่พบรายงาน/);assert.doesNotMatch(html,/data-(?:preview-archive-report|open-report)=/);
 }
});
