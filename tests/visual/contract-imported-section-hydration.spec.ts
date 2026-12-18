import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const routes=[{id:'foreign-route',route_code:'0042',is_active:true}];
const sections=[{id:'foreign-section',route_id:'foreign-route',section_code:'0203',section_name:'Synthetic - Section',km_start_m:112400,km_end_m:136000,is_active:true}];
test.use({serviceWorkers:'block'});
for(const funding of ['DOH','PROVINCE'])test('imported '+funding+' range shows the canonical section without modifying saved IDs',async({page,hasTouch})=>{
 const record={id:'qa-imported',sourceId:'000123',year:2568,funding,contract:'QA/2568',title:'Synthetic import',start:'2025-01-15',end:'2025-03-12',duration:56,
 segments:[{routeNumber:'42',controlSection:'0203',sectionName:'Synthetic – Section',kmStart:'112+400',kmEnd:'136+000'}]};
 const data=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2568],projects:[],reports:[],settings:{},
 fundingSources:[{id:'DOH',name:'Synthetic DOH'},{id:'PROVINCE',name:'Synthetic Province'}],contractRegistry:[record]}));
 const writes:string[]=[];
 await page.route('**/*',r=>{
  const url=new URL(r.request().url());if(['localhost','127.0.0.1'].includes(url.hostname))return r.continue();
  if(!url.hostname.endsWith('.supabase.co'))return r.abort();
  const rpc=url.pathname.split('/').at(-1)??'';
  if(['pn2_load_scope','pn2_load_screen'].includes(rpc))return r.fulfill({json:data});
  if(rpc==='pn2_load_branding')return r.fulfill({json:{}});
  if(rpc==='pn2_highway_list_registry')return r.fulfill({json:{routes,sections,audit:[]}});
  if(rpc==='pn2_highway_list_segments')return r.fulfill({json:{segments:[]}});
  if(rpc==='pn2_highway_list_import_batch')return r.fulfill({json:{batch:null,rows:[]}});
  if(!/^pn2_(load|highway_list)_/.test(rpc))writes.push(rpc);
  return r.abort();
 });
 await page.goto('/projects');
 const scopeTrigger=page.locator('#registry-scope-funding-trigger');
 if(hasTouch)await scopeTrigger.tap();else await scopeTrigger.click();
 const scopeOption=page.locator('#registry-scope-funding-list')
   .getByRole('option',{name:funding==='DOH'?'Synthetic DOH':'Synthetic Province',exact:true});
 if(hasTouch)await scopeOption.tap();else await scopeOption.click();
 await expect(page.locator('#funding-select')).toHaveValue(funding);
 const toolbar=page.locator('.selection-toolbar[data-selection-for^="registry:"] [data-selection-mode]');
 const edit=page.locator('[data-registry-edit="qa-imported"]');
 if(!await edit.isVisible())await toolbar.click();
 await edit.click();
 const form=page.locator('#contract-form'), segments=form.locator('[data-contract-child-table=segments]');
 await segments.locator('[data-selection-mode]').click();
 await segments.locator('[data-contract-child-edit]').first().click();
 const popup=page.locator('[data-contract-child-popup]');
 await expect(popup.locator('[data-reg-route]')).toHaveValue('foreign-route');
 await expect(popup.locator('[data-reg-section]')).toHaveValue('foreign-section');
 await expect(popup.locator('#contract-native-section-trigger')).toContainText('0203');
 await expect(popup.locator('[data-contract-section-derived]')).toBeVisible();
 await expect(popup.locator('[name=seg_0_highwaySectionId]')).toHaveValue('');
 await expect(popup.locator('[name=seg_0_highwayRouteId]')).toHaveValue('');
 await popup.locator('[name=seg_0_kmEnd]').fill('136+001');
 await expect(popup.locator('[data-reg-section]')).toHaveValue('');
 await expect(popup.locator('#contract-native-section-trigger')).toBeDisabled();
 await expect(popup.locator('[data-contract-section-derived]')).toBeHidden();
 await popup.locator('[name=seg_0_kmEnd]').fill('136+000');
 await expect(popup.locator('[data-reg-section]')).toHaveValue('foreign-section');
 await expect(popup.locator('#contract-native-section-trigger')).toContainText('0203');
 await expect(popup.locator('[name=seg_0_highwaySectionId]')).toHaveValue('');
 await popup.locator('[data-contract-child-save]').click();
 await page.locator('[data-action-confirm-submit]').click();
 await expect(popup).toHaveCount(0);
 await expect(form.locator('[name=seg_0_highwaySectionId]')).toHaveValue('');
 await expect(form.locator('[name=seg_0_highwayRouteId]')).toHaveValue('');
 expect(writes).toEqual([]);
});
