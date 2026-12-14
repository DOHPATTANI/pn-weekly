import {expect,type Page} from '@playwright/test';

/** Assert mobile toolbar geometry, mode toggle, and retained focus. @param page Fixture page. @param owner Table-size scope. @returns Finished Playwright assertions. */
export async function expectMobileManageAtRight(page: Page, owner: string){
 const size=page.locator('[data-table-size="'+owner+'"]');
 const density=size.locator('xpath=../..');
 const button=density.getByRole('button',{name:'จัดการ',exact:true});
 const count=size.locator('..');
 await expect(button).toBeVisible();
 const [frame,manage,rows]=await Promise.all([density.boundingBox(),button.boundingBox(),count.boundingBox()]);
 expect(frame && manage && rows).toBeTruthy();
 if(!frame||!manage||!rows)throw Error('missing toolbar bounds');
 expect(manage.x).toBeGreaterThanOrEqual(rows.x+rows.width);
 expect(Math.abs(manage.y+manage.height/2-rows.y-rows.height/2)).toBeLessThan(2);
 expect(frame.x+frame.width-manage.x-manage.width).toBeLessThanOrEqual(20);
 expect(manage.width).toBeGreaterThanOrEqual(44);
 expect(manage.height).toBeGreaterThanOrEqual(44);
 expect(await density.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
 // CSS moves the idle command visually; the existing DOM and keyboard order stay intact.
 expect(await button.evaluate(el=>!!(el.compareDocumentPosition(el.closest('.table-density')!.querySelector('select')!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
 await button.focus();
 await expect(button).toBeFocused();
 await button.press('Enter');
 const cancel=density.getByRole('button',{name:'ยกเลิกการเลือก',exact:true});
 await expect(cancel).toBeVisible();
 await expect(cancel).toBeFocused();
 await expect(size).toBeVisible();
 await expect(density.locator('.selection-toolbar')).toHaveClass(/is-selecting/);
 await cancel.press('Enter');
 await expect(button).toBeFocused();
}
