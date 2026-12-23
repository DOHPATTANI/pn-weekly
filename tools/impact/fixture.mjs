import {test as base} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
export * from '@playwright/test';
export const test = base.extend({
  page: async ({page},use,info) => {
    const started = Date.now(), hits = new Set();
    let complete = false;
    await page.coverage.startJSCoverage({resetOnNavigation:false});
    try { await use(page); }
    finally {
      if (!page.isClosed()) {
        const entries = await page.coverage.stopJSCoverage();
        for (const entry of entries) {
          if (!/^http:\/\/(127\.0\.0\.1|localhost):4173\//.test(entry.url)) continue;
          const file = new URL(entry.url).pathname.split('/').pop();
          for (const fn of entry.functions) {
            if (fn.functionName && fn.ranges[0]?.count>0) hits.add(file+'#'+fn.functionName);
          }
        }
        complete = true;
      }
      mkdirSync('impact-out/rows',{recursive:true});
      writeFileSync('impact-out/rows/'+randomUUID()+'.json',JSON.stringify({
        file:info.file.split('/').pop(), id:info.project.name+':'+info.testId,
        ms:Date.now()-started, hits:[...hits],complete,failed:info.status!==info.expectedStatus
      }));
    }
  }
});
