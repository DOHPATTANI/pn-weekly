import { parse } from 'acorn';
import { createHash } from 'node:crypto';

// Advisory only: ambiguous names retain all candidate callers.
export function graph(files, manifest) {
  const nodes = [], names = new Map(), errors = [];
  const sets = manifest
    ? Object.entries(manifest).filter(([bundle])=>bundle.endsWith('.js'))
      .map(([bundle, paths])=>[bundle,paths.filter(p=>p.startsWith('src/')&&p.endsWith('.js'))])
      .filter(([,paths])=>paths.length)
    : Object.keys(files).map(file=>[file,[file]]);
  const owners=new Set();
  for (const [bundle, paths] of sets) {
    let code='', line=1;
    const sections=[];
    for(const file of paths){
      if(owners.has(file)||typeof files[file]!=='string'){errors.push(file);continue;}
      owners.add(file);
      const source=files[file].replace(/\r\n/g,'\n');
      sections.push({file,start:code.length,end:code.length+source.length,line});
      code+=source;line+=(source.match(/\n/g)||[]).length;
    }
    let tree;
    try { tree = parse(code, {ecmaVersion:'latest',sourceType:'module',locations:true}); }
    catch { errors.push(bundle); continue; }
    function visit(n, owner, parent) {
      if (!n?.type) return;
      if (/^(FunctionDeclaration|FunctionExpression|ArrowFunctionExpression)$/.test(n.type)) {
        const section=sections.find(s=>n.start>=s.start&&n.start<s.end);
        const tail=sections.find(s=>n.end>s.start&&n.end<=s.end);
        if(!section||!tail){errors.push(bundle+':unowned-function');return;}
        const file=section.file,start=n.start-section.start;
        const name = n.id?.name || parent?.id?.name || parent?.key?.name || '@'+start;
        const id = file+'#'+name+':'+start;
        owner = {id,file,name,start,end:n.end-tail.start,line:n.loc.start.line-section.line+1,
          ...(tail===section?{}:{endFile:tail.file,endLine:n.loc.end.line-tail.line+1}),
          hash:createHash('sha256').update(code.slice(n.start,n.end)).digest('hex'),calls:[]};
        nodes.push(owner);
        if (!names.has(name)) names.set(name, []);
        names.get(name).push(id);
      }
      if (owner && ['CallExpression','NewExpression'].includes(n.type)) {
        const name = n.callee.name || n.callee.property?.name;
        if (name) owner.calls.push(name);
      }
      for (const v of Object.values(n)) {
        if (Array.isArray(v)) v.forEach(child => visit(child,owner,n));
        else if (v?.type) visit(v,owner,n);
      }
    }
    visit(tree);
  }
  for (const file of Object.keys(files)) if(!owners.has(file)) errors.push(file);
  for (const n of nodes) n.targets = [...new Set(n.calls.flatMap(c => names.get(c) || []))];
  return {nodes,errors};
}

export function callers(nodes, changed) {
  const reverse = new Map(), result = new Set(changed);
  for (const n of nodes) for (const target of n.targets) {
    if (!reverse.has(target)) reverse.set(target,[]);
    reverse.get(target).push(n.id);
  }
  for (const id of result) for (const parent of reverse.get(id)||[]) result.add(parent);
  return result;
}

export function balance(files, history, count) {
  const bins = Array.from({length:count},()=>({ms:0,files:[]}));
  const cost = f => Number.isFinite(history[f]) && history[f]>0 ? history[f] : 10000;
  for (const f of [...new Set(files)].sort((a,b)=>cost(b)-cost(a))) {
    const bin = bins.reduce((a,b)=>a.ms<=b.ms?a:b);
    bin.files.push(f);
    bin.ms += cost(f);
  }
  return bins;
}

export function assess(nodes, changed, prior, current) {
  const affected = callers(nodes,changed);
  const known = new Set(prior.filter(r=>r.hits.length).map(r=>r.id));
  const selected = new Set(prior.filter(r=>r.hits.some(h=>affected.has(h))).map(r=>r.id));
  const covered = new Set(current.flatMap(r=>r.hits));
  const gaps = changed.filter(id=>!covered.has(id));
  const missed = [], missedFailures = [];
  for (const r of current) {
    if (!known.has(r.id)) selected.add(r.id);
    if (selected.has(r.id)) continue;
    if (r.hits.some(h=>affected.has(h))) missed.push(r.id);
    if (r.failed) missedFailures.push(r.id);
  }
  return {selected:[...selected],gaps,missed,missedFailures};
}

/** Invalid evidence never justifies narrowing the existing test gate. */
export function comparisonEvidence({statuses, plan, expected, observed, sha, tree, lock, errors, missing}) {
  const image=statuses[0]?.image;
  const exact=statuses.length===plan.length && /^[0-9a-f]{40}$/.test(sha||'') &&
    /^[0-9a-f]{40}$/.test(tree||'') && /^[0-9a-f]{64}$/.test(lock||'') &&
    /^sha256:[0-9a-f]{64}$/.test(image||'') &&
    plan.every((shard,i)=>statuses[i]?.status===0&&statuses[i].sha===sha&&statuses[i].tree===tree&&
      statuses[i].lock===lock&&statuses[i].image===image&&JSON.stringify(statuses[i].files)===JSON.stringify(shard.files));
  const ids=new Set(expected),finished=new Set(observed);
  const complete=exact&&observed.length>0&&ids.size===expected.length&&finished.size===observed.length&&
    expected.length===observed.length&&expected.every(id=>finished.has(id))&&!errors.length&&!missing.length;
  return {complete,image:image??null,fallback:complete?null:'full'};
}

/** Coverage evidence is separate from timing inventory. Zero hits remain an always-run case. */
export function coverageEvidence(timing, captures) {
  const errors=[], byId=new Map();
  const timed=new Set(timing.map(r=>r.id));
  for(const row of captures) {
    if(typeof row.id!=='string'||!timed.has(row.id)){errors.push('coverage:unexpected-id');continue;}
    if(byId.has(row.id)){errors.push('coverage:duplicate:'+row.id);continue;}
    byId.set(row.id,row);
  }
  for(const row of timing) {
    if(row.skipped) continue;
    const capture=byId.get(row.id);
    if(!capture||capture.complete!==true||!Array.isArray(capture.hits)||capture.hits.some(hit=>typeof hit!=='string'))
      errors.push('coverage:incomplete:'+row.id);
  }
  return {errors,byId,alwaysRun:timing.filter(r=>!r.skipped&&!byId.get(r.id)?.hits?.length).map(r=>r.id)};
}
