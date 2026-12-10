import { chromium, webkit } from "playwright";
const base = "https://dohpattani.github.io/pn-weekly/";
const routes = ["dashboard", "weekly", "projects", "p301", "asset-history", "highways", "reports", "catalog", "audit", "quality", "settings"];
const engine = process.env.PN_AUDIT_ENGINE === "webkit" ? webkit : chromium;
const widths = engine.name()==="webkit" ? [390] : [320,390,768,1440];
const browser = await engine.launch({headless:true});
const height = w=>w===320?640:w===390?844:w<800?900:960;
const failures = [];
const results = [];
try {
  for(let i=0;i<widths.length;i+=2){
    await Promise.all(widths.slice(i,i+2).map(async width=>{
      const ctx = await browser.newContext({viewport:{width,height:height(width)},hasTouch:width<=768,isMobile:false});
      try{
        const page=await ctx.newPage();
        for(const route of routes){
          const result={route,width,height:height(width),engine:engine.name()};
          try{
            const response = await page.goto(base+route,{waitUntil:"domcontentloaded",timeout:17000});
            result.response=response?.status()??0;
            await page.waitForFunction(()=>{
              const main=document.getElementById("app");
              return main?.textContent?.trim().length>70&&!/^(กำลังโหลดข้อมูล|กำลังรอผลจากระบบ)/.test(main.textContent.trim());
            },null,{timeout:32000});
            Object.assign(result,await page.evaluate(()=>{
              const root=document.getElementById("app");
              const visible=e=>!!e&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0&&getComputedStyle(e).visibility!=="hidden";
              const tables=[...root.querySelectorAll("table")].filter(visible);
              let maxTableExtra=0,scrollTables=0,unfocusableOverflow=0;
              for(const t of tables){
                let s=t.parentElement;
                for(let cnt=0;cnt<5&&s&&s!==root;cnt++,s=s.parentElement)if(/auto|scroll/.test(getComputedStyle(s).overflowX))break;
                if(!s||s===root||!/auto|scroll/.test(getComputedStyle(s).overflowX))continue;
                const extra=Math.max(0,s.scrollWidth-s.clientWidth);
                maxTableExtra=Math.max(maxTableExtra,extra);
                if(extra>2){scrollTables++;if(s.tabIndex<0)unfocusableOverflow++;}
              }
              const dock=document.querySelector("#mobile-bottom-nav");
              const buttons=[...root.querySelectorAll("button")].filter(visible);
              const smallVisibleButtons=buttons.filter(e=>{const r=e.getBoundingClientRect();return r.height<36||r.width<36;}).length;
              const num=(e,k)=>Math.round(parseFloat(getComputedStyle(e)[k])*10)/10;
              const profile=a=>{const ar=a.filter(Number.isFinite).sort((x,y)=>x-y);return ar.length?{count:ar.length,min:ar[0],median:ar[Math.floor(ar.length/2)],max:ar.at(-1)}:null;};
              const inView=e=>visible(e)&&e.getClientRects().length>0;
              const used=buttons.filter(e=>!e.disabled&&e.getAttribute("aria-disabled")!=="true");
              const named=/^(ดู(รายละเอียด|รายงาน|บนแผนที่)?|แก้ไข|ลบ|ปิด(รายละเอียด)?|บันทึก(ค่าที่แก้ไข)?|เพิ่มรายการ|สร้างสัปดาห์รายงาน|ตัวกรองเพิ่มเติม|ส่งลิงก์ยืนยัน|นำเข้า CSV|ส่งออก CSV|ภาพรวม|รายสัปดาห์|สัญญา|ทรัพย์สิน|เพิ่มเติม)$/;
              const metrics=e=>{const r=e.getBoundingClientRect();return [Math.round(r.width),Math.round(r.height),num(e,"fontSize")];};
              const samples={};
              for(const e of used.concat(dock&&visible(dock)?[...dock.querySelectorAll("button,a")].filter(inView):[])){
                const k=(e.innerText||e.getAttribute("aria-label")||"").trim().replace(/^[+＋]\\s*/,"");
                if(named.test(k)&&!(k in samples))samples[k]=metrics(e);
              }
              const typography={body:num(root,"fontSize"),headings:profile([...root.querySelectorAll("h1,h2,h3")].filter(inView).map(e=>num(e,"fontSize"))),cells:profile([...root.querySelectorAll("td")].filter(inView).slice(0,120).map(e=>num(e,"fontSize"))),form:profile([...root.querySelectorAll("input:not([type=hidden]),select,textarea")].filter(inView).map(e=>num(e,"fontSize"))),buttonText:profile(used.filter(e=>e.innerText.trim()).map(e=>num(e,"fontSize"))),buttonHeight:profile(used.map(e=>metrics(e)[1])),compact24:used.filter(e=>Math.min(...metrics(e).slice(0,2))<24).length,compact44:used.filter(e=>Math.min(...metrics(e).slice(0,2))<44).length,samples};
              return {typography,bodyReady:true,path:location.pathname,viewWidth:innerWidth,docOverflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),
                tables:tables.length,scrollTables,maxTableExtra,unfocusableOverflow,smallVisibleButtons,mobileDock:visible(dock)};
            }));
            if(!result.path.endsWith("/"+route)&&!result.path.endsWith("/"+route+"/"))result.wrongRoute=true;
            const details=page.locator('#app [data-row-details]:visible').first();
            if(await details.count()){
              try{
                await details.click({timeout:2500});
                const modal=page.locator('#modal[open]');
                await modal.waitFor({timeout:1800});
                result.modal=await modal.evaluate(e=>{const r=e.getBoundingClientRect();return {labelled:!!(e.getAttribute('aria-label')||e.getAttribute('aria-labelledby')), clipped:r.left<0||r.right>innerWidth+1||r.top<0||r.bottom>innerHeight+1, width:Math.round(r.width),height:Math.round(r.height),textPx:parseFloat(getComputedStyle(e).fontSize),actions:[...e.querySelectorAll('button')].filter(b=>b.getBoundingClientRect().height>0).map(b=>{const q=b.getBoundingClientRect();return [Math.round(q.width),Math.round(q.height),parseFloat(getComputedStyle(b).fontSize)]}).slice(0,8)};});
                await page.keyboard.press("Escape");result.escapeClosed=(await modal.count())===0;
              }catch{result.detailsOpened=false;}
            }
          }catch{result.bodyReady=false;result.routeUnavailable=true;failures.push({route,width});}
          results.push(result);
          console.log("PN_UX "+JSON.stringify(result));
        }
      }finally{await ctx.close();}
    }));
  }
} finally {await browser.close();}
console.log("PN_UX_SUMMARY "+JSON.stringify({engine:engine.name(),observed:results.filter(x=>x.bodyReady&&!x.wrongRoute).length,probed:results.length,failed:failures.length}));
