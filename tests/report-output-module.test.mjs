import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeState, reportHTML, weeklyExportStem, xlsxBlob } from '../app.js';

test('generated report module keeps export working for one project entry', async () => {
 const year=2569, project={id:'one',contract:'1/2569',title:'รายการทดสอบเดียว',year,funding:'DOH',start:'2026-12-01',end:'2027-01-20',duration:51};
 const report={id:'week',funding:'DOH',year,start:'2026-12-08',end:'2026-12-14',reference:'2026-12-14',entries:{one:{plan:50,actual:40,weekly:5,note:'หมายเหตุทดสอบ'}}};
 const state=normalizeState({version:1,revision:0,projects:[project],contractors:[],years:[year],reports:[report],settings:{}});
 const week=state.reports[0];
 assert.equal(Object.keys(week.entries).length,1);
 assert.match(reportHTML(state,week,year),/รายการทดสอบเดียว/);
 assert.match(weeklyExportStem(week),/8 ธันวาคม 2569 ถึงวันที่ 14 ธันวาคม 2569/);
 const bytes=await xlsxBlob(state,week,year).arrayBuffer();
 assert.equal(new DataView(bytes).getUint32(0,true),0x04034b50);
 assert.match(new TextDecoder().decode(bytes),/รายการทดสอบเดียว/);
});
