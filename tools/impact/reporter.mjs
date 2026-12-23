import {mkdirSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {basename} from 'node:path';
export default class TimingReporter {
  onBegin(_config,suite) {
    const shard=process.env.PN_SHADOW_SHARD;
    if (!/^[01]$/.test(shard||'')) throw new Error('Unknown Shadow timing shard');
    mkdirSync('impact-out/rows',{recursive:true});
    writeFileSync('impact-out/rows/expected-'+shard+'.json',
      JSON.stringify(suite.allTests().map(test=>test.parent.project().name+':'+test.id)));
  }
  onTestEnd(test,result) {
    const id=test.parent.project().name+':'+test.id;
    mkdirSync('impact-out/rows',{recursive:true});
    writeFileSync('impact-out/rows/time-'+randomUUID()+'.json',JSON.stringify({
      id,file:basename(test.location.file),ms:result.duration,
      skipped:result.status==='skipped',failed:result.status!==test.expectedStatus
    }));
  }
}
