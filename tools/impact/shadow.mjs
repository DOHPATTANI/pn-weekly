import {readFileSync,readdirSync,writeFileSync,mkdirSync,existsSync,appendFileSync,unlinkSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
if(process.argv[2]==='focused-pair'){
  const localDiagnostic=process.env.PN_CANARY_ISOLATION==='local-mocked'&&/^http:\/\/127\.0\.0\.1:\d{2,5}$/.test(process.env.PLAYWRIGHT_BASE_URL||'');
  if((process.env.PN_CANARY_ISOLATION!=='internal'&&!localDiagnostic)||process.env.PN_FOCUS_ENGINE!=='chromium'||
      (process.env.PLAYWRIGHT_BASE_URL&&!localDiagnostic)||process.env.PN_CANARY_MODE) throw Error('Use the pinned internal Chromium runner, or explicitly local-mocked diagnostics with an IPv4 loopback URL');
  const cases=[
    ['shared-labeled-actions','desktop-reference','shared icon and label actions center together in light'],
    ['mobile-top-actions','mobile-390','top strip uses compact legible faces at 320 light'],
  ];
  let matched=true;
  for(const [spec,project,title] of cases){
    const original=readFileSync('tests/visual/'+spec+'.spec.ts','utf8');
    const temporary='tests/visual/shadow-focused-'+spec+'.spec.ts';
    const pattern=/from\s*['"]@playwright\/test['"]/;
    if(!pattern.test(original)) throw Error('Missing Playwright fixture import: '+spec);
    writeFileSync(temporary,original.replace(pattern,"from '../../tools/impact/fixture.mjs'"),{flag:'wx'});
    try{
      const samples=[];
      for(const mode of ['plain','coverage']){
        const started=performance.now();
        const result=spawnSync(process.execPath,[
          'node_modules/@playwright/test/cli.js','test',temporary,'--project='+project,
          '--grep',title+'$','--workers=1','--retries=0','--reporter=json','--timeout=60000',
        ],{env:{...process.env,PN_SHADOW_FOCUSED:mode},encoding:'utf8',timeout:90000,maxBuffer:4*1024*1024});
        const wallMs=Math.round(performance.now()-started);
        let report;
        try{report=JSON.parse(result.stdout);}catch{throw Error('Missing Playwright JSON: '+spec+' '+mode);}
        const collect=suite=>[...(suite.specs??[]),...(suite.suites??[]).flatMap(collect)];
        const selected=(report.suites??[]).flatMap(collect);
        if(selected.length!==1||selected[0].title!==title||selected[0].tests.length!==1||
            selected[0].tests[0].projectName!==project||selected[0].tests[0].results.length!==1)
          throw Error('Unexpected inventory: '+spec+' '+mode);
        const run=selected[0].tests[0].results[0];
        const markers=(run.stdout??[]).map(line=>line.text?.trim()??'').filter(line=>line.startsWith('[shadow-focused] '));
        const hitMatch=markers.length===1&&markers[0].match(/^\[shadow-focused\] appNamedHits=(0|[1-9]\d*)$/);
        const appNamedHits=hitMatch?Number(hitMatch[1]):null;
        const usableCapture=mode==='plain'?markers.length===0:
          Number.isSafeInteger(appNamedHits)&&(spec==='shared-labeled-actions'?appNamedHits===0:appNamedHits>0);
        const measured=Number.isFinite(run.duration)&&run.duration>0&&usableCapture;
        const ok=result.status===0&&run.status==='passed'&&measured;
        const firstError=run.error?.message??run.errors?.[0]?.message??report.errors?.[0]?.message;
        console.log(JSON.stringify({isolation:process.env.PN_CANARY_ISOLATION,spec,project,title,mode,wallMs,duration:run.duration,status:run.status,
          measured,appNamedHits,coverageKind:mode==='plain'?'not-instrumented':spec==='shared-labeled-actions'?'css-only-control':'application',firstError:firstError?.replace(/\x1b\[[0-9;]*m/g,'').split('\n').slice(0,12).join('\n'),errorLocation:run.error?.location??run.errors?.[0]?.location??null}));
        samples.push({ok,status:run.status});
      }
      matched&&=samples.every(sample=>sample.ok)&&samples[0].status===samples[1].status;
    }finally{unlinkSync(temporary);}
  }
  if(!matched) process.exitCode=1;
}else if(process.argv[2]==='canary'){
const isolation = process.env.PN_CANARY_ISOLATION;
if (!['none', 'internal', 'local-mocked'].includes(isolation)) throw new Error('Expected an isolated canary container');
const source = 'tests/visual/archive-row-delete.spec.ts';
const temporary = 'tests/visual/shadow-startup-canary-archive.spec.ts';
const original = readFileSync(source, 'utf8');
const testImport = /from\s*['"]@playwright\/test['"]/;
if (!testImport.test(original)) throw new Error('Cannot instrument the archive test import');
writeFileSync(temporary, original.replace(testImport, "from '../../tools/impact/fixture.mjs'"), { flag: 'wx' });
try {
  let failed = false;
  for (const mode of ['plain', 'coverage']) {
    const result = spawnSync(process.execPath, [
      'node_modules/@playwright/test/cli.js', 'test', temporary,
      '--project=desktop-reference', '--grep', 'locked archive single row removal: supported$',
      '--retries=0', '--workers=1', '--max-failures=1', '--reporter=line', '--timeout=30000',
    ], { env: { ...process.env, PN_CANARY_MODE: mode }, stdio: 'inherit', timeout: 95000 });
    console.log(JSON.stringify({ isolation, mode, status: result.status, signal: result.signal, spawnError: result.error?.code }));
    failed ||= result.status !== 0;
  }
  // Loopback-only is a measured control, never a successful baseline.
  if (failed && isolation !== 'none') process.exitCode = 1;
} finally {
  unlinkSync(temporary);
}
}else{
const {balance,graph,assess,comparisonEvidence,coverageEvidence}=await import('./graph.mjs');
const read=p=>readFileSync(p,'utf8');
const json=p=>JSON.parse(read(p));
const save=(p,data)=>writeFileSync(p,JSON.stringify(data));
const cache=existsSync('impact-history/state.json')?json('impact-history/state.json'):null;
const old=cache?.provenance?.schema===3?cache:{rows:[],times:{},hashes:{}};
const sha=process.env.PN_SHADOW_SHA||process.env.GITHUB_SHA;
const tree=process.env.PN_SHADOW_TREE;
const lock=createHash('sha256').update(read('package-lock.json')).digest('hex');
const files=readdirSync('tests/visual').filter(f=>/^[\w.-]+\.spec\.ts$/.test(f)).sort();
const plan=balance(files,old.times,2);
if(process.argv[2]==='run'){
  const shard=plan[Number(process.argv[3])];
  if(!shard.files.length) throw Error('Empty shard');
  // Only modify the disposable shadow checkout, never the normal test jobs.
  for(const f of shard.files){
    const path='tests/visual/'+f;
    writeFileSync(path,read(path).replace(/from\s*['"]@playwright\/test['"]/g,"from '../../tools/impact/fixture.mjs'"));
  }
  mkdirSync('impact-out/rows',{recursive:true});
  const result=spawnSync('node',['node_modules/@playwright/test/cli.js','test',...shard.files.map(f=>'tests/visual/'+f.replaceAll('.','\\.')+'$'),'--reporter=line,./tools/impact/reporter.mjs','--retries=0'],{stdio:'inherit',env:{...process.env,PN_FOCUS_ENGINE:'chromium',PN_SHADOW_SHARD:process.argv[3]}});
  save('impact-out/rows/status-'+process.argv[3]+'.json',{status:result.status,files:shard.files,sha,tree,lock,image:process.env.PN_SHADOW_IMAGE});
  process.exitCode=result.status??1;
}else{
  const manifest=json('src/manifest.json'), sources={};
  for(const list of Object.values(manifest)) for(const f of list)
    if(f.startsWith('src/') && f.endsWith('.js')) sources[f]=read(f);
  const {nodes,errors}=graph(sources,manifest);
  const byHit=new Map(),hashes={},changed=[];
  for(const n of nodes){
    const key=n.file+'#'+n.name;
    hashes[key]=(hashes[key]||'')+n.hash;
    for(const [bundle,paths] of Object.entries(manifest)) if(paths.includes(n.file)){
      const hit=bundle+'#'+n.name;
      if(!byHit.has(hit)) byHit.set(hit,[]);
      byHit.get(hit).push(n.id);
    }
  }
  for(const n of nodes){
    const key=n.file+'#'+n.name;
    if(hashes[key]!==old.hashes[key]) changed.push(n.id);
  }
  const dir='impact-out/rows/';
  const paths=(existsSync(dir)?readdirSync(dir):[]).filter(f=>f.endsWith('.json')&&!/^(status|expected)-/.test(f));
  const timing=paths.filter(f=>f.startsWith('time-')).map(f=>json(dir+f));
  const captures=paths.filter(f=>!f.startsWith('time-')).map(f=>json(dir+f));
  const coverage=coverageEvidence(timing,captures);
  const rows=timing.map(r=>{
    const c=coverage.byId.get(r.id);
    return {...r,hits:c?.hits||[],complete:!!c?.complete&&!r.skipped};
  });
  const expand=r=>({...r,hits:r.hits.flatMap(k=>byHit.get(k)||[])});
  const report=assess(nodes,changed,old.rows.map(expand),rows.map(expand));
  const times={};
  for(const r of rows) times[r.file]=(times[r.file]||0)+r.ms;
  const visited=new Set(rows.map(r=>r.file));
  const missing=files.filter(f=>!visited.has(f));
  const outputs=(prefix)=>plan.map((_,i)=>existsSync(dir+prefix+i+'.json')?json(dir+prefix+i+'.json'):null);
  const expected=outputs('expected-');
  const expectedIds=expected.flatMap(x=>Array.isArray(x)?x:[]);
  const missingReceipts=expected.flatMap((x,i)=>Array.isArray(x)&&x.length?[]:['expected-'+i]);
  const proof=comparisonEvidence({statuses:outputs('status-'),plan,expected:expectedIds,
    observed:rows.map(r=>r.id),sha,tree,lock,errors:[...errors,...missingReceipts,...coverage.errors],missing});
  const provenance={schema:3,sha,tree,lock,image:proof.image};
  const summary={baseline:!old.rows.length,functions:nodes.length,changed:changed.length,observed:rows.length,
    missing,errors,coverageErrors:coverage.errors,alwaysRun:coverage.alwaysRun,completeRuns:proof.complete,provenance,expected:expectedIds.length,missingReceipts,
    skipped:rows.filter(r=>r.skipped).map(r=>r.id),
    unmeasured:rows.filter(r=>!r.skipped&&(!r.complete||!r.hits.length)).map(r=>r.id),
    removed:Object.keys(old.hashes).filter(k=>!hashes[k]),...report};
  summary.fallback=summary.baseline||proof.fallback||summary.unmeasured.length||summary.gaps.length||
    summary.missed.length||summary.missedFailures.length||summary.removed.length?'full':null;
  mkdirSync('impact-out',{recursive:true});
  save('impact-out/report.json',summary);
  save('impact-out/graph.json',{nodes,plan});
  const line=`Shadow only | baseline: ${summary.baseline} | functions: ${nodes.length} | observed cases: ${rows.length} | uncovered changes: ${report.gaps.length} | missed cases: ${report.missed.length} | missed failures: ${report.missedFailures.length} | unobserved specs: ${missing.length} | unmeasured cases: ${summary.unmeasured.length} | parse errors: ${errors.length}`;
  console.log(line);
  if(process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY,line+'\n');
  if(!proof.complete||report.missedFailures.length) throw Error('Incomplete, invalid provenance, or missed failure; see report');
  mkdirSync('impact-history',{recursive:true});
  save('impact-history/state.json',{rows,times,hashes,provenance});
}

}
