import {defineConfig,devices} from '@playwright/test';
import base from './playwright.config';
const [desktop,mobile]=base.projects!;
export default defineConfig({...base,retries:0,projects:[desktop,{...mobile,use:{...mobile.use,...devices['iPhone 13'],browserName:'webkit',launchOptions:{}}}]});
