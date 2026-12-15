import {defineConfig,devices} from '@playwright/test';
import config from './playwright.config';
const wk=process.env.PN_CSV_PROOF_ENGINE==='webkit';
export default defineConfig({...config,projects:[
 {name:'desktop-reference',use:{...devices[wk?'Desktop Safari':'Desktop Chrome'],browserName:wk?'webkit':'chromium',viewport:{width:1440,height:900}}},
 {name:'mobile-390',use:{...devices['iPhone 13'],browserName:wk?'webkit':'chromium',viewport:{width:390,height:844}}},
],use:{...config.use!,launchOptions:{}},workers:2});
