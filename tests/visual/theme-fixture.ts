import type {Page} from '@playwright/test';
// Visual fixtures may change the theme in place to preserve the exact in-progress form or map state.
// User-facing theme persistence is tested separately through Settings.
export async function toggleFixtureTheme(page:Page){
 await page.evaluate(()=>{const root=document.documentElement,mode=root.dataset.uiEffectiveMode==='dark'?'light':'dark';const current=JSON.parse(localStorage.getItem('pn-weekly-ui-theme-v1')||'{}');localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({...current,mode}));root.dataset.uiMode=mode;root.dataset.uiEffectiveMode=mode;root.style.colorScheme=mode;});
}
