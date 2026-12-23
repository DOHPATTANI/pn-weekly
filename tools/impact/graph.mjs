import { parse } from 'acorn';
import { createHash } from 'node:crypto';

// Advisory only: ambiguous names retain all candidate callers.
export function graph(files) {
  const nodes = [], names = new Map(), errors = [];
  for (const [file, code] of Object.entries(files)) {
    let tree;
    try { tree = parse(code, {ecmaVersion:'latest',sourceType:'module',locations:true}); }
    catch { errors.push(file); continue; }
    function visit(n, owner, parent) {
      if (!n?.type) return;
      if (/^(FunctionDeclaration|FunctionExpression|ArrowFunctionExpression)$/.test(n.type)) {
        const name = n.id?.name || parent?.id?.name || parent?.key?.name || '@'+n.start;
        const id = file+'#'+name+':'+n.start;
        owner = {id,file,name,start:n.start,end:n.end,line:n.loc.start.line,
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
