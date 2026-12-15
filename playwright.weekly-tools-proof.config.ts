import { defineConfig, devices } from '@playwright/test';
import config from './playwright.config';
export default defineConfig({
 ...config,
 projects: [
  {name:'mobile-390',use:{...devices['iPhone 13'],browserName:'webkit',launchOptions:{},deviceScaleFactor:1}},
  {name:'tablet-768',use:{...devices['iPad Mini'],browserName:'webkit',launchOptions:{},deviceScaleFactor:1}},
 ]
});
