import {expect,test} from '@playwright/test';

test.use({serviceWorkers:'block'});
test('shared modal buttons preserve submit, confirmation, focus and palette',async({page})=>{
 const writes:string[]=[];
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(url.pathname==='/modal-action-fixture')return route.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><html data-ui-theme="emerald" data-ui-mode="light" data-ui-effective-mode="light" lang="th"><head><meta charset=utf-8><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/styles.css"></head><body class="highways-shell"><button id="open">เปิดทดสอบ</button><dialog id="modal" aria-label="ทดสอบ"><form id="draft"><div class="dialog-actions" id="actions"></div></form></dialog><script type="module">
  import {renderModalAction,setModalActionLabel,askActionConfirmation} from '/app.js';
  const dialog=document.querySelector('#modal'),draft=document.querySelector('#draft');
  document.querySelector('#actions').innerHTML=renderModalAction('save',{label:'บันทึกฉบับทดสอบ',type:'submit',hook:'data-save-draft'});
  document.querySelector('#open').onclick=()=>dialog.showModal();
  draft.onsubmit=async event=>{
    event.preventDefault();
    const opener=event.submitter;
    setModalActionLabel(opener,'ตรวจข้อมูลก่อนบันทึก');
    const accepted=await askActionConfirmation(dialog,{kind:'archive-delete',title:'ยืนยันลบรายการทดสอบ',message:'<p>ข้อมูลจำลอง</p>',confirmText:'ยืนยันลบ',danger:true,opener});
    if(accepted)document.body.dataset.confirmed=String(Number(document.body.dataset.confirmed||0)+1);
  };
  </script></body></html>`});
  if(url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname))return route.continue();
  if(route.request().method()!=='GET')writes.push(url.pathname);return route.abort();
 });
 await page.goto('/modal-action-fixture');
 await page.getByRole('button',{name:'เปิดทดสอบ'}).click();
 const draft=page.locator('#modal[open]'),save=draft.locator('[data-save-draft]');
 await expect(save).toHaveAttribute('type','submit');
 await expect(save.locator('svg')).toHaveAttribute('aria-hidden','true');
 await save.press('Enter');
 let confirm=draft.locator('[data-archive-delete-confirm][open]');
 const cancel=confirm.getByRole('button',{name:'ยกเลิก',exact:true});
 await expect(cancel).toBeFocused();
 await expect(save).toHaveAccessibleName('ตรวจข้อมูลก่อนบันทึก');
 await expect(save.locator('svg')).toHaveCount(1);
 await expect(confirm.getByRole('button',{name:'ปิดหน้าต่างยืนยัน'}).locator('[data-action-label]')).toHaveCount(0);
 const remove=confirm.getByRole('button',{name:'ยืนยันลบ',exact:true});
 await expect(remove).toHaveAttribute('type','button');
 await expect(remove.locator('[data-action-label]')).toHaveText('ยืนยันลบ');
 const paints:string[]=[];
 for(const theme of ['emerald','ocean','slate'])for(const mode of ['light','dark']){
  await page.evaluate(({theme,mode})=>Object.assign(document.documentElement.dataset,{uiTheme:theme,uiMode:mode,uiEffectiveMode:mode}),{theme,mode});
  const info=await remove.evaluate(button=>{
   const icon=button.querySelector('svg')!,style=getComputedStyle(button),glyph=getComputedStyle(icon);
   const probe=document.createElement('span');probe.style.color='var(--status-danger-fg)';button.append(probe);
   const danger=getComputedStyle(probe).color;probe.remove();
   return {tone:style.color,gradient:style.backgroundImage,stroke:glyph.stroke};
  });
  expect(info.tone).toBe('rgb(255, 255, 255)');expect(info.gradient).toContain('linear-gradient');
  expect(info.stroke).toBe(info.tone);
  await expect.poll(()=>remove.evaluate(button=>button.getBoundingClientRect().height),{message:theme+'/'+mode+' target height'}).toBeGreaterThanOrEqual(44);
  paints.push(info.gradient);
 }
 expect(new Set(paints).size).toBe(1);const expected=await remove.evaluate(el=>{const p=document.createElement('span');p.style.backgroundImage='var(--pn-icon-delete-gradient)';el.append(p);const g=getComputedStyle(p).backgroundImage;p.remove();return g;});expect(paints[0]).toBe(expected);expect(await save.evaluate(el=>getComputedStyle(el).backgroundImage)).not.toBe(paints[0]);
 await expect(confirm.getByRole('button',{name:'ปิดหน้าต่างยืนยัน'})).toHaveCSS('border-top-width','0px');
 expect(await cancel.evaluate(el=>el.getBoundingClientRect().left)).toBeLessThan(await remove.evaluate(el=>el.getBoundingClientRect().left));
 await page.keyboard.press('Escape');
 await expect(confirm).toHaveCount(0);
 await expect(save).toBeFocused();
 expect(await page.locator('body').getAttribute('data-confirmed')).toBeNull();
 await save.click();
 confirm=draft.locator('[data-archive-delete-confirm][open]');
 await confirm.getByRole('button',{name:'ยืนยันลบ',exact:true}).click();
 await expect(page.locator('body')).toHaveAttribute('data-confirmed','1');
 await expect(confirm).toHaveCount(0);
 await expect(draft).toBeVisible();
 expect(writes).toEqual([]);
});
