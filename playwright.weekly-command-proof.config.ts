import {defineConfig} from '@playwright/test';
import base from './playwright.config';
const [desktop,mobile,tablet]=base.projects!;
export default defineConfig({...base, retries:0,
  projects:[desktop,{...mobile,use:{...mobile.use,browserName:'webkit',launchOptions:{}}},tablet]});
