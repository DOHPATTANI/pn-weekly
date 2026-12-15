import {defineConfig,devices} from '@playwright/test';
const webkit=process.env.PN_DRAWER_ENGINE==='webkit',browserName=webkit?'webkit':'chromium';
export default defineConfig({
 testDir:'tests/visual',testMatch:'mobile-drawer-feedback-published.spec.ts',
 workers:2,retries:0,timeout:75000,reporter:'line',
 expect:{timeout:10000},
 use:{browserName,locale:'th-TH',timezoneId:'Asia/Bangkok',serviceWorkers:'block',trace:'off',screenshot:'off',video:'off'},
 projects:[
  {name:'desktop-reference',use:{...devices[webkit?'Desktop Safari':'Desktop Chrome'],browserName,viewport:{width:1440,height:900}}},
  ...[320,375,390,430,768,844].map(width=>({name:'touch-'+width,use:{...devices['iPhone 13'],browserName,viewport:{width,height:width===844?390:width===768?1024:844}}})),
 ],
});
