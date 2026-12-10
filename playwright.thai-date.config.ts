import { defineConfig } from '@playwright/test';
import base from './playwright.config';
const engine=process.env.PN_DATE_ENGINE==='webkit'?'webkit':'chromium';
export default defineConfig({
 ...base,
 testMatch:'**/thai-date-native-paint.spec.ts',
 projects:[{name:engine,use:{browserName:engine,launchOptions:engine==='chromium'?base.use?.launchOptions:undefined}}],
});
