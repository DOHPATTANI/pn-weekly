import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import test from 'node:test';
import {parseRegistryCsv} from '../../src/highway-import.js';
import {wireOwnerRelease} from './apply-owner-release.mjs';

test('shared registry CSV dialog reviews before owner-confirm and never submits on cancel or stale file', async ()=>{
 const app=await readFile(new URL('../../app.js',import.meta.url),'utf8');
 const base=app.replace('const PN_ROADNET_READ_ONLY = false;','const PN_ROADNET_READ_ONLY = true;');
 const panel=wireOwnerRelease(base,'panel'), core=wireOwnerRelease(base,'core');
 assert.match(panel,/function pnOwnerRegistryCsvReady\(\)\{return false;\}/);
 assert.match(core,/function pnOwnerRegistryCsvReady\(\)\{return pnSiteOwnerReleaseActive\(\)&&pnSiteOwnerReleaseRuntime\?\.registryCsvReady===true;\}/);
 assert.match(core,/importRoads:\(\)=>\{if\(pnOwnerRegistryCsvScoped\(\)\|\|PN_ROADNET_READ_ONLY\)\{openOwnerHighwayRegistryCsv/);
 assert.match(core,/if\(pnOwnerRegistryCsvScoped\(\)\)return openOwnerHighwayRegistryCsv\(\)/);
 assert.match(core,/if\(registryCsv\)registryCsv\.onclick=openOwnerHighwayRegistryCsv/);
 assert.match(core,/request\('pn2_highway_review_registry_csv',\{rows\}\)/);
 const source=core.split('function pnOwnerRegistryCsvReady')[1].split('function bindHighways')[0];
 const selectors=['[data-registry-preview]','[data-registry-review]','button[type=submit]','.form-error','[data-registry-cancel]'];
 const elements=Object.fromEntries(selectors.map(key=>[key,{replaceChildren(){this.innerHTML='';}}]));
 const form={isConnected:true,elements:{file:{}},querySelector:key=>elements[key],getAttribute:()=>null};
 const dialog={open:false,close(){this.open=false;},addEventListener(){}};
 const events=[];let onSubmit, authorized=false;
 const preview={review_id:'synthetic-review-id',duplicates:0,rows:[{route_code:'0042',section_code:'0100',status:'changed',km_start_m:1000,km_end_m:2000,
    before:{section_name:'Old'},after:{section_name:'<New>'}}]};
 const open=runInNewContext('function pnOwnerRegistryCsvReady'+source+';openOwnerHighwayRegistryCsv',{
  AbortController,pnSiteOwnerReleaseActive:()=>authorized,pnSiteOwnerReleaseRuntime:{registryCsvReady:true},navigator:{onLine:true},
  modal:(title,html,cb)=>{dialog.open=true;form.isConnected=true;onSubmit=cb;},
  $:key=>key==='#modal'?dialog:form,
  parseRegistryCsv,formatKmPlusFromMetres:String,esc:s=>String(s).replaceAll('<','&lt;'),
  toast:(...xs)=>events.push(['toast',...xs]),highwayState:{},loadHighwayRegistry:async()=>{},
  cloud:{reviewHighwayRegistryCsvCloud:async rows=>{events.push(['review',rows]);return preview;},
   confirmHighwayRegistryCsvCloud:async id=>{events.push(['confirm',id]);return {added:0,changed:1,unchanged:0,duplicates:0};}},
 });
 const input=form.elements.file;
 input.files=[{name:'sample.csv',size:100,text:async()=>'road_no,section_code,section_name,km_start,km_end\n0042,0100,New,1+000,2+000'}];
 open();assert.equal(dialog.open,false);assert.equal(events[0][0],'toast');
 authorized=true;open();await assert.rejects(()=>onSubmit(),/ตรวจข้อมูล/);
 await elements['[data-registry-review]'].onclick();assert.equal(events[1][0],'review');
 assert.equal(events[1][1][0].route_code,'0042');
 assert.equal(elements['button[type=submit]'].disabled,false);
 assert.match(elements['[data-registry-preview]'].innerHTML,/Old → &lt;New>/);
 elements['[data-registry-cancel]'].onclick();assert.equal(dialog.open,false);assert.equal(events.some(e=>e[0]==='confirm'),false);
 open();await elements['[data-registry-review]'].onclick();input.onchange();
 await assert.rejects(()=>onSubmit(),/ตรวจข้อมูล/);
 await elements['[data-registry-review]'].onclick();authorized=false;
 await assert.rejects(()=>onSubmit(),/ยืนยันสิทธิ์/);
 authorized=true;await onSubmit();
 assert.deepEqual(events.filter(e=>e[0]==='confirm'),[['confirm','synthetic-review-id']]);
});
