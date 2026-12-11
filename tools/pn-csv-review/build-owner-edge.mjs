import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {dirname,relative,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const base=fileURLToPath(new URL('../../',import.meta.url));
const seen=new Map(),out=[];
const identifier='[A-Za-z_$][A-Za-z0-9_$]*';
async function collect(file){
 if(!file.startsWith(resolve(base)+sep))throw Error('Dependency outside the project');
 if(seen.has(file)){if(!seen.get(file).done)throw Error('Circular owner Edge modules'); return seen.get(file).name;}
 const m={name:'__pn_bundled_'+seen.size,done:false};seen.set(file,m);
 const source=await readFile(file,'utf8'),imports=[];
 const re=/^import\s*\{\s*([\w$\s,]+)\s*\}\s*from\s*['"](\.[^'"]+)['"];\s*$/gm;
 for(const match of source.matchAll(re)){
  const dep=await collect(resolve(dirname(file),match[2]));
  imports.push('const {'+match[1].trim()+'}='+dep+';');
 }
 const names=[];
 const body=source.replace(re,'').replace(new RegExp('^export (?:async )?(?:function|const|let|class) ('+identifier+')','gm'),
  (line,name)=>{names.push(name);return line.slice(7);});
 if(/^(?:import|export)\s/m.test(body))throw Error('Unsupported module syntax: '+relative(base,file));
 const sha=createHash('sha256').update(source).digest('hex');
 out.push('// '+relative(base,file)+' sha256:'+sha+'\nconst '+m.name+'=(()=>{\n'+imports.join('\n')+'\n'+body+'\nreturn {'+names.join(',')+'};\n})();\n');
 m.done=true;return m.name;
}
const destination=process.argv[2];
if(!destination)throw Error('Specify an output path for the sealed bundle');
await collect(resolve(base,'tools/pn-csv-review/pn-owner-csv-index.ts'));
await writeFile(destination,"'use strict';\n"+out.join('\n'));
console.log('Owner Edge bundle: '+out.length+' source modules');
