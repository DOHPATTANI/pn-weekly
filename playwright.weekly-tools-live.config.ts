import {defineConfig,devices} from '@playwright/test';
export default defineConfig({testDir:'./tests/visual',retries:0,timeout:35000,reporter:'list',projects:[
 {name:'chromium',use:{...devices['Desktop Chrome'],viewport:{width:390,height:844},locale:'th-TH'}},
 {name:'webkit',use:{...devices['iPhone 13'],viewport:{width:390,height:844},locale:'th-TH'}},
]});
