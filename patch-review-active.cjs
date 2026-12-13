const fs=require('node:fs');function replace(p,a,b){const s=fs.readFileSync(p,'utf8').replace(/\r\n/g,'\n');if(s.split(a).length!==2)throw Error('Unexpected anchor in '+p);fs.writeFileSync(p,s.replace(a,b));}
if(process.argv[2]==='fix'){
replace('src/master-data.js',"export function importResultCard(s,key){const result=s.settings.lastImportResult;if(result?.key!==key)return '';const rows=key==='years'?s.years.map(y=>({id:String(y),name:String(y)})):s[key]||[],pending=result.ids.filter(id=>{const r=rows.find(r=>String(r.id)===id);return r&&(key==='years'?!s.settings.dataReviews?.['years/'+id]:!recordIsReviewed(s,key,r));});return pending.length?",`/**
 * Return only surviving, unreviewed records from this import.
 * @param {object} s Workspace, including the latest import and review metadata.
 * @param {string} key Dataset shown by the current page.
 * @returns {string[]} Pending identifiers.
 */
export function pendingImportReviewIds(s,key){
 const result=s.settings.lastImportResult;
 if(result?.key!==key||!Array.isArray(result.ids))return [];
 const rows=key==='years'?s.years.map(y=>({id:String(y),name:String(y)})):s[key]||[];
 const byId=new Map(rows.map(r=>[String(r.id),r]));
 return result.ids.filter(id=>{
  const r=byId.get(id);
  return r&&!(key==='contractRegistry'&&r.deletedAt)
    &&(key==='years'?!s.settings.dataReviews?.['years/'+id]:!recordIsReviewed(s,key,r));
 });
}
export function importResultCard(s,key){const result=s.settings.lastImportResult,pending=pendingImportReviewIds(s,key);return pending.length?`);
replace('src/operations.js',"function reviewLastImport(){const result=state.settings.lastImportResult;if(!result)return;const key=result.key,rows=","function reviewLastImport(){const result=state.settings.lastImportResult;if(!result)return;const key=result.key,pending=pendingImportReviewIds(state,key);if(!pending.length)return;const rows=");
replace('src/operations.js',"${result.ids.map(id=>{const r=rows.find(x=>String(x.id)===id);","${pending.map(id=>{const r=rows.find(x=>String(x.id)===id);");
}else throw Error('Unknown patch');
