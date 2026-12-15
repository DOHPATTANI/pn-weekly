import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config';
const [desktop,mobile,tablet]=base.projects!;
export default defineConfig({...base,retries:0,projects:[desktop,tablet,{...mobile,use:{...mobile.use,...devices['iPhone 13'],browserName:'webkit',launchOptions:{}}}]});
