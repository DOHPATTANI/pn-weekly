import { defineConfig, chromium } from '@playwright/test';
import { chromiumLaunchOptions } from './tools/test-runtime.mjs';

const engine=process.env.PN_DATE_ENGINE==='webkit'?'webkit':'chromium';
const baseURL=process.env.PLAYWRIGHT_BASE_URL??'http://127.0.0.1:4173';
export default defineConfig({
 testDir:'./tests/visual',
 testMatch:'**/thai-date-native-paint.spec.ts',
 timeout:60000,
 use:{
  baseURL,
  browserName:engine,
  launchOptions:engine==='chromium'?chromiumLaunchOptions(chromium):{},
  screenshot:'only-on-failure',
  trace:'retain-on-failure'
 },
 projects:[{name:engine}],
 webServer:process.env.PLAYWRIGHT_BASE_URL?undefined:{
  command:'PORT=4173 npm start',url:baseURL,reuseExistingServer:!process.env.CI,timeout:120000
 }
});
