import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {createPGliteSupabaseFixture} from './pglite-supabase-fixture.mjs';

test('main-road continuity checks the final write set and does not expand legacy gaps',async()=>{
 const db=await createPGliteSupabaseFixture();
 try{
  await db.exec(await readFile(new URL('./fixtures/pavement-chain-validation.review.sql',import.meta.url),'utf8'));
  const main=rows=>JSON.stringify(rows.filter(r=>r[2]!=='parallel').map(([a,b])=>({a,b})));
  const validate=(before,after)=>db.query('select pg_temp.validate_main_chain($1::jsonb,$2::jsonb)',[main(before),main(after)]);
  const first=[[1000,10000]], gap=[[1000,10000],[12000,13000]];
  await validate([],first);
  await validate(first,[[11000,12000],[1000,10000],[10000,11000]]);
  await validate(gap,[[12000,13000],[1000,10000],[10000,12000]]);
  await validate(gap,gap);
  await validate(gap,[[1000,10500],[12000,13000]]);
  await validate(first,[...first,[1000,10000,'parallel'],[12000,13000,'parallel']]);
  const continuity=e=>e.code==='23514'&&e.message.includes('ต่อเนื่อง');
  await assert.rejects(validate(first,[[1000,10000],[11000,12000]]),continuity);
  await assert.rejects(validate(gap,[[1000,9500],[12000,13000]]),continuity);
  await assert.rejects(validate(gap,[[1000,10000],[10700,11100],[12000,13000]]),continuity);
  await assert.rejects(validate([],[[1000,2000],[3000,4000]]),continuity);
  await assert.rejects(validate(first,[[1000,10000],[9000,11000]]),e=>e.code==='23514'&&e.message.includes('ทับกัน'));
  await assert.rejects(validate(first,[[1000,1000]]),e=>e.code==='22023');
 }finally{await db.close();}
});
