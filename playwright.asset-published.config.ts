import {defineConfig,devices} from '@playwright/test';
export default defineConfig({testDir:'./tests/visual',retries:0,timeout:35000,reporter:'list',projects:[
 {name:'desktop-reference',use:{...devices['Desktop Chrome'],viewport:{width:1600,height:900},locale:'th-TH'}},
 {name:'mobile-390',use:{...devices['iPhone 13'],viewport:{width:390,height:844},browserName:'webkit',locale:'th-TH'}},
]});