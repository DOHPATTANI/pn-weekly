import {test,expect} from './fixture.mjs';
test('Weekly detail renderer', async ({page})=>{
 await page.route('**/*', r=>r.request().url().endsWith('.js')?r.fulfill({path:'src/pages/weekly-table.js',contentType:'application/javascript'}):r.fulfill({body:'<html></html>',contentType:'text/html'}));
 await page.goto('http://127.0.0.1:4173/');
 const result=await page.evaluate(async()=>{
 const {createWeeklyRenderers}=await import('/weekly-page.js');
 return createWeeklyRenderers(()=>({esc:String})).detailDialog('','ok',false,'',()=> '');
 });
 expect(result).toContain('row-detail-limits');
});
