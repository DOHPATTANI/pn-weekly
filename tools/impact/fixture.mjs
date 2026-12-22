import {test as base} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
export * from '@playwright/test';
const coverage = base.extend({
  page: async ({page},use,info) => {
    const started = Date.now(), hits = new Set();
    let complete = false;
    const origins = new Set();
    const recordOrigin = frame => {
      if (frame !== page.mainFrame()) return;
      const url = new URL(frame.url());
      if (url.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) origins.add(url.origin);
    };
    page.on('framenavigated', recordOrigin);
    recordOrigin(page.mainFrame());
    await page.coverage.startJSCoverage({resetOnNavigation:false});
    try { await use(page); }
    finally {
      if (!page.isClosed()) {
        const entries = await page.coverage.stopJSCoverage();
        for (const entry of entries) {
          if (!URL.canParse(entry.url)) continue;
          const url = new URL(entry.url);
          if (!origins.has(url.origin)) continue;
          const file = url.pathname.split('/').pop();
          for (const fn of entry.functions) {
            if (fn.functionName && fn.ranges[0]?.count>0) hits.add(file+'#'+fn.functionName);
          }
        }
        complete = true;
      }
      if (process.env.PN_CANARY_MODE === 'coverage') {
        // Preflight evidence belongs to the job log, not the full coverage baseline.
        console.log(JSON.stringify({ coveredFunctions: hits.size, coverageComplete: complete }));
        if (!complete || !hits.size) throw new Error('Canary captured no app coverage');
      } else if (process.env.PN_SHADOW_FOCUSED === 'coverage') {
        if (!complete) throw Error('Focused pair coverage capture incomplete');
        const appNamedHits = [...hits].filter(hit=>hit.startsWith('app.js#')).length;
        console.log(`[shadow-focused] appNamedHits=${appNamedHits}`);
      } else {
        mkdirSync('impact-out/rows',{recursive:true});
        writeFileSync('impact-out/rows/'+randomUUID()+'.json',JSON.stringify({
          file:info.file.split('/').pop(), id:info.project.name+':'+info.testId,
          ms:Date.now()-started, hits:[...hits],complete,failed:info.status!==info.expectedStatus
        }));
      }
    }
  }
});

const startupCanary = engine => engine.extend({
  page: async ({ page }, use) => {
    let loadRequests = 0;
    let loadResponses = 0;
    let bootOnline = null;
    const isScreen = item => new URL(item.url()).pathname.endsWith('/rpc/pn2_load_screen');
    page.on('request', request => { if (isScreen(request)) loadRequests++; });
    page.on('response', response => { if (isScreen(response) && response.ok()) loadResponses++; });
    page.once('domcontentloaded', async () => {
      bootOnline = await page.evaluate(() => navigator.onLine).catch(() => null);
    });
    try { await use(page); }
    finally {
      const state = await page.evaluate(() => ({
        online: navigator.onLine,
        hasFixtureReport: Boolean(document.querySelector('#report-select option[value="archive-delete-closed"]')),
      })).catch(() => null);
      console.log(JSON.stringify({ mode, bootOnline, loadRequests, loadResponses, state }));
    }
  },
});

const mode = process.env.PN_CANARY_MODE;
export const test = process.env.PN_SHADOW_FOCUSED === 'plain' ? base :
  mode ? startupCanary(mode === 'coverage' ? coverage : base) : coverage;
