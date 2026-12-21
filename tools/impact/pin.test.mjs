import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {dirname} from 'node:path';

const workflow=readFileSync(new URL('../../.github/workflows/impact-shadow.yml',import.meta.url),'utf8');
const step=workflow.split('      - name: Confirm exact checkout for pinned Shadow')[1]?.split('\n      - ')[0];
const guard=step?.split('        run: |')[1]?.trim();
const path=process.cwd().replaceAll(String.fromCharCode(92),'/');
const head=spawnSync('git',['-c','safe.directory='+path,'-C',path,'rev-parse','HEAD'],{encoding:'utf8'});
const good=head.stdout?.trim(), other='f'.repeat(40);
for(const [name,pin,runner,ok,workspace=path] of [
  ['exact pin',good,good,true], ['empty','',good,false], ['short',good?.slice(1),good,false],
  ['uppercase','A'.repeat(40),good,false], ['non-hex','x'.repeat(40),good,false],
  ['wrong runner',good,other,false], ['wrong checkout',other,other,false],
  ['wrong workspace',good,good,false,dirname(path)],
]) test('Shadow POSIX pin: '+name,()=>{
  assert.equal(head.status,0);
  assert.ok(guard);
  const result=spawnSync(process.env.PN_TEST_SH||'sh',['-ec',guard],
    {env:{...process.env,EXPECTED_SHA:pin,GITHUB_SHA:runner,GITHUB_WORKSPACE:workspace},encoding:'utf8'});
  assert.ifError(result.error);
  assert.equal(result.status,ok?0:1,result.stderr);
});
