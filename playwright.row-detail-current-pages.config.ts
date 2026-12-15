import {defineConfig,devices} from '@playwright/test';
const safari=process.env.PN_GLOBAL_ENGINE==='webkit';
const browserName=safari?'webkit':'chromium';
export default defineConfig({testDir:'tests/visual',testMatch:'row-detail-current-pages.spec.ts',
 workers:1,retries:0,timeout:65000,reporter:'line',
 use:{browserName,locale:'th-TH',timezoneId:'Asia/Bangkok',serviceWorkers:'block',trace:'off',screenshot:'off',video:'off'},
 projects:[{name:'desktop-reference',use:{...devices[safari?'Desktop Safari':'Desktop Chrome'],browserName,viewport:{width:1440,height:900}}},
 {name:'mobile-390',use:{...devices['iPhone 13'],browserName,viewport:{width:390,height:844}}}]
});
