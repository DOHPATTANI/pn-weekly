import {defineConfig,devices} from '@playwright/test';

export default defineConfig({
 testDir:'./tests/visual',testMatch:'highway-row-deployed-proof.spec.ts',
 timeout:45_000,workers:1,retries:0,reporter:'list',
 use:{baseURL:'https://dohpattani.github.io/pn-weekly/',serviceWorkers:'block',trace:'off',screenshot:'off',video:'off'},
 projects:[
  {name:'chromium-mobile',use:{...devices['iPhone 13'],browserName:'chromium'}},
  {name:'webkit-mobile',use:{...devices['iPhone 13'],browserName:'webkit'}}
 ]
});
