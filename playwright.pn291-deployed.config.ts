import {defineConfig,devices} from '@playwright/test';
export default defineConfig({
 testDir:'./tests/visual',testMatch:'row-fields-deployed.spec.ts',workers:1,retries:0,reporter:'list',timeout:60000,
 use:{serviceWorkers:'block',trace:'off',video:'off',screenshot:'off'},
 projects:[
  {name:'chromium-desktop',use:{...devices['Desktop Chrome'],browserName:'chromium'}},
  {name:'webkit-mobile',use:{...devices['iPhone 13'],browserName:'webkit'}}
 ]
});