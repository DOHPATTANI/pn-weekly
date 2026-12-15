import {defineConfig,devices} from '@playwright/test';

export default defineConfig({
 testDir:'./tests/visual',testMatch:['highway-row-deferred-full-host.spec.ts','row-csv-overlap-review.spec.ts','highway-row-action-footer.spec.ts','row-visible-export.spec.ts','highway-search-management.spec.ts'],
 timeout:45_000,workers:1,retries:0,reporter:'list',
 use:{baseURL:'http://127.0.0.1:4173',serviceWorkers:'block',trace:'off',screenshot:'off',video:'off'},
 projects:[
  {name:'chromium-mobile',use:{...devices['iPhone 13'],browserName:'chromium'}},
  {name:'webkit-mobile',use:{...devices['iPhone 13'],browserName:'webkit'}}
 ],
 webServer:{command:'PORT=4173 node tools.mjs serve',url:'http://127.0.0.1:4173',timeout:60_000}
});
