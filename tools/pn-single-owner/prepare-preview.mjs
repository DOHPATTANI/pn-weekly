import {createHash} from 'node:crypto';
import {cp,mkdir,readFile,realpath,writeFile} from 'node:fs/promises';
import {dirname,join,resolve,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

// Pin the exact self-hosted browser asset from the repository's reviewed npm
// package. Do not accept anything fetched by the browser at preview runtime.
export const sdkVersion='2.119.2';
export const sdkSha256='8816af04d9915dbba1882d6f84f0b402dc40268063a63d9c66d24f52f371c263';
const here=dirname(fileURLToPath(import.meta.url));
const files=['session-client.mjs','owner-panel.mjs','owner-transport.mjs','owner-runtime.mjs','owner-staging.html','owner-staging.mjs'];
const button='<a id="pn-owner-preview-link" href="_owner-preview/owner-staging.html">ทดสอบบัญชีเจ้าของ (ข้อมูลสมมุติ)</a>';
const marker='<main>';
const deny='<meta http-equiv="Content-Security-Policy" content="connect-src \'none\'; form-action \'none\'">';

export function injectPreviewMarkup(html){
 if(html.split(marker).length!==2||html.includes('pn-owner-preview-link'))throw Error('Unexpected PN page template');
 return html.replace('</head>',deny+'</head>').replace(marker,marker+button);
}

export async function preparePreview({buildPath,outputPath,sdkPath}){
 const base=await realpath(buildPath);
 if(!outputPath||!sdkPath)throw Error('Expected separate output directory and installed pinned SDK path');
 const target=join(await realpath(dirname(resolve(outputPath))),resolve(outputPath).split(sep).at(-1));
 if(target===base||target.startsWith(base+sep)||base.startsWith(target+sep))throw Error('Output must be outside the input build');
 const sdk=await readFile(sdkPath);
 if(createHash('sha256').update(sdk).digest('hex')!==sdkSha256)throw Error('Unreviewed Supabase SDK browser asset');
 const patchedHtml=injectPreviewMarkup(await readFile(join(base,'index.html'),'utf8'));
 await mkdir(target);
 await cp(base,target,{recursive:true,verbatimSymlinks:true});
 const privatePreview=join(target,'_owner-preview');
 await mkdir(privatePreview);
 await Promise.all(files.map(name=>cp(join(here,name),join(privatePreview,name))));
 await Promise.all([
  writeFile(join(target,'index.html'),patchedHtml),
  writeFile(join(privatePreview,'supabase-pinned.js'),sdk),
 ]);
 return target;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [buildPath,outputPath,sdkPath]=process.argv.slice(2);
 if(!buildPath||!outputPath||!sdkPath)throw Error('Usage: node prepare-preview.mjs <built site> <new folder> <pinned SDK file>');
 await preparePreview({buildPath,outputPath,sdkPath});
}
