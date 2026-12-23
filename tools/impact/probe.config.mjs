import { chromium } from '@playwright/test';
import { chromiumLaunchOptions } from '../test-runtime.mjs';
export default {testDir:'.',testMatch:'probe.spec.mjs',workers:1,use:{browserName:'chromium',launchOptions:chromiumLaunchOptions(chromium)}};
