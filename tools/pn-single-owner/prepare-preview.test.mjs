import {mkdtemp,mkdir,readFile,rm,writeFile,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import test from 'node:test';
import {injectPreviewApplication,injectPreviewMarkup,preparePreview} from './prepare-preview.mjs';

test('separate preview marks its shell and blocks remote writes; original shell is unchanged',async ()=>{
 const html='<html><head></head><body><main></main></body></html>';
 const generated=injectPreviewMarkup(html);
 assert.match(generated,/connect-src 'none'/);
 assert.match(generated,/<main><section id="pn-owner-preview-link"/);
 assert.throws(()=>injectPreviewMarkup(generated),/Unexpected/);
 const preview=injectPreviewApplication("function request(name,body){} async function initializeUI(){async function pnOwnerCsvRequest(action,payload){} async function pnDeviceSaveRegistry(kind,value){} await synchronizeReport();render();if(navigator.onLine&&outbox.length)void flushOutbox();}");
 assert.match(preview,/previewOwner.route\(name,body\)/);
 assert.match(preview,/return previewOwner.ledger\(action,payload\)/);
 assert.match(preview,/cloud.saveEntryCloud/);
 assert.match(preview,/return previewOwner.registry\(kind,value\)/);
 assert.match(preview,/async function initializeUI\(\)\{[\s\S]+rerenderPreviewOwner=render;[\s\S]+previewOwner.setSampleActions[\s\S]+render\(\);if\(navigator.onLine/);
 assert.throws(()=>injectPreviewApplication("unexpected source"),/Unexpected/);
 const dir=await mkdtemp(join(tmpdir(),'pn-preview-'));
 try {
  const buildPath=join(dir,'site');await mkdir(buildPath);
  const index=join(buildPath,'index.html');await writeFile(index,html);
  const sdkPath=join(dir,'invalid.js');await writeFile(sdkPath,'not the pinned asset');
  const outputPath=join(dir,'preview');
  await assert.rejects(preparePreview({buildPath,outputPath,sdkPath}),/Unreviewed/);
  await assert.rejects(preparePreview({buildPath,outputPath:buildPath,sdkPath}),/outside/);
  await assert.rejects(access(outputPath));
  assert.equal(await readFile(index,'utf8'),html);
 } finally {await rm(dir,{recursive:true,force:true});}
});
