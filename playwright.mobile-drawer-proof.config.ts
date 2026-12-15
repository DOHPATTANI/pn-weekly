import {defineConfig,devices} from '@playwright/test';
import config from './playwright.config';
const webkit=process.env.PN_DRAWER_ENGINE==='webkit',browserName=webkit?'webkit':'chromium';
const phones=[320,375,390,430,768,844].map(width=>({name:'touch-'+width,use:{...devices['iPhone 13'],browserName,viewport:{width,height:width===844?390:width===768?1024:844}}}));
export default defineConfig({...config,projects:[
 {name:'desktop-reference',use:{...devices[webkit?'Desktop Safari':'Desktop Chrome'],browserName,viewport:{width:1440,height:900}}},
 ...phones,
],use:{...config.use!,launchOptions:{}},workers:2});
