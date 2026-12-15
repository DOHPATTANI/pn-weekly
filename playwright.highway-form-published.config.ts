import {defineConfig,devices} from '@playwright/test';

const webkit=process.env.PN_FORM_GROUPS_ENGINE==='webkit';
const browserName=webkit?'webkit':'chromium';
export default defineConfig({
 testDir:'tests/visual',testMatch:'highway-form-groups-published.spec.ts',
 workers:1,retries:0,timeout:70000,reporter:'line',
 expect:{timeout:10000},
 use:{browserName,locale:'th-TH',timezoneId:'Asia/Bangkok',serviceWorkers:'block',trace:'off',screenshot:'off',video:'off'},
 projects:[
  {name:'desktop-reference',use:{...devices[webkit?'Desktop Safari':'Desktop Chrome'],browserName,viewport:{width:1440,height:900}}},
  {name:'mobile-390',use:{...devices['iPhone 13'],browserName,viewport:{width:390,height:844}}},
 ],
});
