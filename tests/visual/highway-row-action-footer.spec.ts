import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

test.use({serviceWorkers:'block'});

const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const road={id:'qa-road',route_code:'0042',official_name:'Fixture',is_active:true};
const section={id:'qa-sec',route_id:road.id,section_code:'0201',section_name:'Fixture',km_start_m:10000,km_end_m:12000,
 km_direction_status:'ascending',reference_geom:{type:'LineString',coordinates:[[101,6.8],[101.018,6.8]]},is_active:true};
const row={id:'qa-row',section_id:section.id,km_start_m:10000,km_end_m:11000,side:'both',
 row_width_left_m:20,row_width_right_m:20,legal_reference:'QA fixture',is_active:true};

for(const mode of ['light','dark'])test('ROW cards share the record actions and hide the estimate badge in '+mode,async({page},info)=>{
 const mobile=info.project.name==='mobile-390'||(page.viewportSize()?.width??1440)<640;
 await page.setViewportSize({width:mobile?360:info.project.name==='tablet-768'?768:1440,height:900});
 const unexpected:string[]=[];
 await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode})),mode);
 await page.route('**/*',req=>{
  const url=new URL(req.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return req.continue();
  if(!url.hostname.endsWith('.supabase.co'))return req.abort();
  const rpc=url.pathname.split('/').at(-1)!;
  if(rpc==='pn2_load_screen')return req.fulfill({json:workspace});
  if(rpc==='pn2_highway_pavement_distance_v1')return req.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
  if(rpc==='pn2_highway_list_registry')return req.fulfill({json:{routes:[road],sections:[section],audit:[]}});
  if(rpc==='pn2_highway_list_import_batch')return req.fulfill({json:{batch:null,rows:[]}});
  if(rpc==='pn2_highway_list_segments'&&req.request().postDataJSON().requested_kind==='row')return req.fulfill({json:{kind:'row',section_id:null,segments:[row]}});
  if(rpc==='pn2_highway_list_segments')return req.fulfill({json:{segments:[]}});
  unexpected.push(rpc);return req.abort();
 });
 await page.goto('/highways');
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
 await page.locator('[data-hw-tab="row"]').click();
 const tablePane=page.locator('[data-hw-mobile-pane=table]');
 if(await tablePane.isVisible())await tablePane.click();
 const record=page.locator('[data-hw-select-row="qa-row"]');
 const actions=record.locator('.row-actions');
 const buttons=actions.locator('[data-pn-icon-action]');
 await expect(buttons).toHaveCount(4);
 const manage=page.locator('.hw-table-management-toolbar [data-highway-table-manage]');
 await expect(manage).toHaveAttribute('aria-pressed','false');
 await manage.click();
 await expect(manage).toHaveAttribute('aria-pressed','true');
 const detail=actions.locator('[data-row-details]');
 await expect(detail).toBeVisible();
 await expect(detail).toHaveCSS('background-image',/linear-gradient/);
 await expect(detail).toHaveCSS('background-color',mode==='dark'?'rgb(32, 60, 100)':'rgb(222, 236, 255)');
 await expect(detail.locator('svg.pn-action-glyph')).toHaveAttribute('aria-hidden','true');
 expect(await buttons.evaluateAll(elements=>elements.map(e=>e.getAttribute('data-pn-icon-action')))).toEqual(['map','detail','edit','delete']);
 await expect(record.getByText('แนวทะเบียน · ช่วง กม. โดยประมาณ',{exact:true})).toHaveCount(0);
 await expect(record.getByText('ไม่มีแนวเส้น',{exact:true})).toHaveCount(0);
 await expect(record.getByText('QA fixture',{exact:true})).toBeVisible();
 if(mobile){
  const footer=record.locator('td.record-card-actions');
  await expect(footer).toBeVisible();
  const geometry=await actions.evaluate(el=>{
   const cell=el.closest('td')!.getBoundingClientRect(),row=el.closest('tr')!.getBoundingClientRect();
   const btns=[...el.querySelectorAll('button')].map(btn=>btn.getBoundingClientRect());
   return {footerGap:row.right-cell.right,actionGap:cell.right-btns.at(-1)!.right,heights:btns.map(b=>b.height),widths:btns.map(b=>b.width),tops:btns.map(b=>b.top)};
  });
  expect(geometry.footerGap).toBeLessThanOrEqual(20);
  expect(geometry.actionGap).toBeGreaterThanOrEqual(0);
  expect(geometry.actionGap).toBeLessThanOrEqual(12);
  expect(Math.max(...geometry.tops)-Math.min(...geometry.tops)).toBeLessThanOrEqual(1);
  expect(Math.min(...geometry.heights,...geometry.widths)).toBeGreaterThanOrEqual(44);
 }
 for(const attr of ['data-hw-map-row','data-hw-edit-row','data-hw-remove-row'])
  await expect(actions.locator('['+attr+']')).toHaveAttribute(attr,'qa-row');
 await actions.locator('[data-row-details]').press('Enter');
 await expect(page.getByRole('dialog')).toBeVisible();
 await page.locator('#modal .dialog-head [data-close]').click();
 await expect(page.getByRole('dialog')).not.toBeVisible();
 await expect(actions.locator('[data-hw-remove-row]')).toBeEnabled();
 expect(unexpected).toEqual([]);
});
