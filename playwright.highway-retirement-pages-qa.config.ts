import {defineConfig,devices} from '@playwright/test';
export default defineConfig({
 testDir:'./tests/visual',testMatch:'highway-retired-forms-pages-qa.spec.ts',timeout:90000,
 reporter:'list',workers:2,retries:0,
 use:{locale:'th-TH',trace:'retain-on-failure'},
 projects:[
  {name:'chromium-desktop',use:{...devices['Desktop Chrome']}},
  {name:'chromium-mobile',use:{...devices['Pixel 7']}},
  {name:'webkit-desktop',use:{...devices['Desktop Safari']}},
  {name:'webkit-mobile',use:{...devices['iPhone 13']}},
 ],
});
