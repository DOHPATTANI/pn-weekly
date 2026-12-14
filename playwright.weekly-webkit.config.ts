import { defineConfig, devices } from '@playwright/test';
import baseline from './playwright.config';

export default defineConfig({
  ...baseline,
  use: { ...baseline.use, browserName: 'webkit', launchOptions: undefined },
  projects: [
    { name: 'webkit-desktop', use: { ...devices['Desktop Safari'], browserName: 'webkit', viewport: { width: 2048, height: 1143 }, deviceScaleFactor: 1 } },
    { name: 'webkit-mobile-390', use: { ...devices['iPhone 13'], browserName: 'webkit', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 } }
  ]
});
