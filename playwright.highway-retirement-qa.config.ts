import {defineConfig,devices} from '@playwright/test';
export default defineConfig({
 testDir:'./tests/visual',testMatch:'highway-retired-forms-qa.spec.ts',timeout:60000,
 reporter:'list',workers:2,
 use:{baseURL:'http://127.0.0.1:4173',locale:'th-TH',trace:'retain-on-failure'},
 projects:[
  {name:'chromium-desktop',use:{...devices['Desktop Chrome']}},
  {name:'chromium-mobile',use:{...devices['Pixel 7']}},
  {name:'webkit-desktop',use:{...devices['Desktop Safari']}},
  {name:'webkit-mobile',use:{...devices['iPhone 13']}},
 ],
 webServer:{command:'npm start',url:'http://127.0.0.1:4173',timeout:120000},
});
