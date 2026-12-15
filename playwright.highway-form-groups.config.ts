import {defineConfig,devices} from '@playwright/test';
import config from './playwright.config';
const isWebKit=process.env.PN_FORM_GROUPS_ENGINE==='webkit';
export default defineConfig({...config,projects:[
 {name:'desktop-reference',use:{...devices[isWebKit?'Desktop Safari':'Desktop Chrome'],browserName:isWebKit?'webkit':'chromium',viewport:{width:1440,height:900}}},
 {name:'mobile-390',use:{...devices['iPhone 13'],browserName:isWebKit?'webkit':'chromium',viewport:{width:390,height:844}}},
],use:{...config.use!,launchOptions:{}},workers:2});
