import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../styles.css', import.meta.url), 'utf8');
const icon = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v12M2 8h12" stroke="currentColor"/></svg>';

for (const theme of ['light','dark'] as const) {
 test('shared icon and label actions center together in '+theme, async ({page}, info) => {
  const widths=info.project.name==='mobile-390'?[320,390]:[info.project.name==='desktop-reference'?1440:768];
  // These geometry assertions use fallback fonts so the isolated CI runner needs no CDN.
  await page.route(url=>url.origin==='https://fonts.googleapis.com'&&url.pathname==='/css2',
   route=>route.fulfill({status:200,contentType:'text/css',body:'/* use local fallback fonts */'}));
  await page.setContent(`<!doctype html><html data-ui-effective-mode="${theme}"><head><meta charset="utf-8"></head><body class="highways-shell">
   <main id="app" class="highways-ui" data-screen="projects">
    <div style="width:min(100%,290px)">
     <button id="new-contract" class="btn primary pn-management-action" style="width:100%">${icon}<span>เพิ่มสัญญา</span></button>
     <button id="new-catalog" class="btn primary pn-catalog-action" style="width:100%">${icon}<span>เพิ่มผู้รับจ้าง</span></button>
     <button id="archive-edit" class="btn pn-management-action" style="width:100%">${icon} เปิดข้อมูลรายสัปดาห์</button>
     <button id="icon-only" class="btn pn-icon-action" data-pn-icon-action="edit" aria-label="แก้ไข">${icon}</button>
     <div class="dashboard-export-menu">
      <button id="menu-item" class="btn pn-management-action" style="display:flex">${icon}<span>ส่งออก</span></button>
     </div>
    </div>
   </main>
  </body></html>`);
  await page.addStyleTag({content:css});
  for (const width of widths) {
   await page.setViewportSize({width,height:850});
   for (const id of ['new-contract','new-catalog','archive-edit']) {
    const button=page.locator('#'+id);
    const layout=await button.evaluate(node=>{
     const bounds=node.getBoundingClientRect(), glyph=node.querySelector('svg')!.getBoundingClientRect();
     const label=node.querySelector('span');
     const range=document.createRange();
     if(label)range.selectNodeContents(label);
     else {
      const text=[...node.childNodes].find(child=>child.nodeType===Node.TEXT_NODE&&child.textContent?.trim())!;
      range.setStart(text,text.textContent!.search(/\S/));range.setEnd(text,text.textContent!.trimEnd().length);
     }
     const t=range.getBoundingClientRect();
     return {height:bounds.height,gap:t.left-glyph.right,offset:(glyph.left+t.right-bounds.left-bounds.right)/2,
      offsetY:t.top+t.height/2-glyph.top-glyph.height/2};
    });
    expect(layout.gap).toBeGreaterThanOrEqual(7);
    expect(layout.gap).toBeLessThanOrEqual(9);
    expect(Math.abs(layout.offset)).toBeLessThanOrEqual(1.5);
    expect(Math.abs(layout.offsetY)).toBeLessThanOrEqual(2);
    if(width<=640)expect(Math.round(layout.height*100)/100).toBeGreaterThanOrEqual(44);
   }
   const standalone=page.locator('#icon-only');
   const center=await standalone.evaluate(button=>{
    const b=button.getBoundingClientRect(),i=button.querySelector('svg')!.getBoundingClientRect();
    return {x:(b.left+b.right-i.left-i.right)/2,y:(b.top+b.bottom-i.top-i.bottom)/2,w:b.width,h:b.height};
   });
   expect(Math.abs(center.x)).toBeLessThanOrEqual(.5);
   expect(Math.abs(center.y)).toBeLessThanOrEqual(.5);
   if(width<=640)expect(Math.round(Math.min(center.w,center.h)*100)/100).toBeGreaterThanOrEqual(44);
   const menu=await page.locator('#menu-item').evaluate(button=>{
    const b=button.getBoundingClientRect(),glyph=button.querySelector('svg')!.getBoundingClientRect(),label=button.querySelector('span')!.getBoundingClientRect();
    return {justify:getComputedStyle(button).justifyContent,offset:(glyph.left+label.right-b.left-b.right)/2};
   });
   expect(menu.justify).toMatch(/^(?:flex-|flow-)?start$/);
   expect(menu.offset).toBeLessThan(-10);
  }
 });
}
