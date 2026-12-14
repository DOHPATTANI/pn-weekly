import {defineConfig} from '@playwright/test';
export default defineConfig({
 testDir:'./tests/visual',testMatch:'contract-child-live-db.qa.spec.ts',workers:1,
 timeout:120000,reporter:'line',fullyParallel:false,
 outputDir:'/tmp/pn262qa.2e5uv2/artifacts',
 use:{baseURL:'https://dohpattani.github.io',browserName:'chromium',viewport:{width:1440,height:900},
  headless:true,serviceWorkers:'block',launchOptions:{executablePath:'/usr/bin/chromium'},
  locale:'th-TH',timezoneId:'Asia/Bangkok',trace:'off',screenshot:'off',video:'off'}
});
