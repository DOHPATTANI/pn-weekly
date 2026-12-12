import fs from 'node:fs/promises';
import http from 'node:http';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { chromiumLaunchOptions } from '../tools/test-runtime.mjs';

// Isolate shared shell interactions; full app/data regression remains owned by tools.mjs qa.
const html = await fs.readFile('index.html', 'utf8');
const css = await fs.readFile('styles.css', 'utf8');
const js = await fs.readFile('src/sidebar.js', 'utf8');
const server = http.createServer((req, res) => {
  const file = req.url.split('?')[0];
  res.setHeader('Content-Type', file === '/styles.css' ? 'text/css' : file === '/app.js' ? 'text/javascript' : 'text/html');
  res.end(file === '/styles.css' ? css : file === '/app.js' ? js : html);
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch({headless:true,...chromiumLaunchOptions(chromium)});
const base = 'http://127.0.0.1:' + server.address().port;
try {
  const context = await browser.newContext({viewport:{width:1440,height:1000}});
  const page = await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base);
  const sidebar=page.locator("#app-sidebar"),toggle=page.locator("#sidebar-toggle");
  await page.waitForFunction(()=>document.querySelector("#app-sidebar").dataset.interactionMounted);
  assert.equal(await page.locator("#sidebar-search-input").count(),0);
  await toggle.click();await page.waitForFunction(()=>document.querySelector(".sidebar").classList.contains("is-collapsed"));
  await page.reload();await page.waitForFunction(()=>document.querySelector(".sidebar").classList.contains("is-collapsed"));
  await page.locator("#app").evaluate(el=>{el.dataset.screen="dashboard";el.innerHTML="<input id=search aria-label=Search>";});
  for(const key of ["Control+k","Meta+k"]){await page.keyboard.press(key);assert.equal(await page.locator("#search").evaluate(el=>document.activeElement===el),true);}
  assert.equal(await page.locator(".tour-overlay").count(),0);await page.locator("#sidebar-help").click();await page.locator(".tour-overlay").waitFor();await page.keyboard.press("Escape");assert.equal(await page.locator(".tour-overlay").count(),0);
  await page.setViewportSize({width:375,height:812});await page.waitForFunction(()=>!document.querySelector('.sidebar').classList.contains('is-collapsed'));await page.locator('#mobile-menu').click();await page.waitForFunction(()=>!document.querySelector('.sidebar').inert);assert.equal(await page.locator('#sidebar-toggle').evaluate(el=>el===document.activeElement),true);await toggle.click();assert.equal(await sidebar.evaluate(el=>el.classList.contains('open')),false);assert.equal(await sidebar.evaluate(el=>el.inert),true);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  await context.close();
  // The persistent theme button must use dock space, not a second overlay over page controls.
  const controls=await browser.newContext({viewport:{width:375,height:900},hasTouch:true,isMobile:true});
  const phone=await controls.newPage();await phone.goto(base);
  for(const width of [320,375,390,412,640,641,1440])for(const mode of ['dark','light']){
    await phone.setViewportSize({width,height:900});
    const bounds=await phone.evaluate(mode=>{
      document.documentElement.dataset.uiEffectiveMode=mode;
      const theme=document.querySelector('#executiveTheme'),dock=document.querySelector('#mobile-bottom-nav');
      const box=el=>{const {x,y,width,height,right,bottom}=el.getBoundingClientRect();return {x,y,width,height,right,bottom};};
      const themeBox=box(theme);
      const hit=(el,x,y)=>el.contains(document.elementFromPoint(x,y));
      const tabs=[...dock.children].map(el=>{
        const r=box(el),label=el.querySelector('span').getBoundingClientRect();
        return {...r,labelFits:label.left>=r.x&&label.right<=r.right,hit:hit(el,r.x+r.width/2,r.y+r.height/2)};
      });
      return {theme:themeBox,dock:box(dock),tabs,themeHit:hit(theme,themeBox.x+themeBox.width/2,themeBox.y+themeBox.height/2),overflow:document.documentElement.scrollWidth>innerWidth, viewportWidth:innerWidth};
    },mode);
    assert.equal(bounds.viewportWidth,width);
    assert(bounds.themeHit&&!bounds.overflow,JSON.stringify({width,mode,bounds}));
    if(width<=640){
      assert(bounds.theme.width>=44&&bounds.theme.height>=44);
      assert(bounds.dock.width>0&&bounds.dock.right+6<=bounds.theme.x);
      assert(bounds.theme.y>=bounds.dock.y&&bounds.theme.bottom<=bounds.dock.bottom,'theme stays within the dock band');
      assert.equal(bounds.tabs.length,5);
      assert(bounds.tabs.every(tab=>tab.width>=44&&tab.height>=44&&tab.labelFits&&tab.hit),JSON.stringify({width,mode,bounds}));
    }else{
      assert.equal(bounds.dock.width,0);
      assert.equal(bounds.theme.width,46);
      assert.equal(width-bounds.theme.right,22);
      assert.equal(900-bounds.theme.bottom,22);
    }
  }
  await controls.close();
  const restricted=await browser.newContext({viewport:{width:1200,height:850},reducedMotion:'reduce'});
  await restricted.addInitScript(()=>{Storage.prototype.setItem=()=>{throw new Error('storage unavailable')};Storage.prototype.getItem=()=>{throw new Error('storage unavailable')};});
  const reduced=await restricted.newPage();reduced.on('pageerror',e=>errors.push(e.message));await reduced.goto(base);
  await reduced.evaluate(()=>{window.sidebarResizeEvents=0;window.addEventListener('resize',()=>window.sidebarResizeEvents++);});
  await reduced.locator('#sidebar-toggle').click();
  await reduced.waitForFunction(()=>window.sidebarResizeEvents>0);
  assert.equal(await reduced.locator('.sidebar').evaluate(el=>el.classList.contains('is-collapsed')),true);
  assert.equal(await reduced.locator('.sidebar').evaluate(el=>getComputedStyle(el).transitionDuration),'0s');
  await fs.mkdir('work/sidebar',{recursive:true});
  await reduced.screenshot({path:'work/sidebar/collapsed.png'});
  await reduced.locator('#sidebar-toggle').click();await reduced.screenshot({path:'work/sidebar/expanded.png'});
  assert.deepEqual(errors,[]);
  console.log('Sidebar passed: persisted collapse, page search Ctrl/Cmd+K, manual contextual help, Escape close, mobile drawer, reduced motion, storage failure.');
  await restricted.close();
} finally {await browser.close();await new Promise(resolve=>server.close(resolve));}
