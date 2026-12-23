import {mkdirSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {basename} from 'node:path';
export default class TimingReporter {
  onTestEnd(test,result) {
    const id=test.parent.project().name+':'+test.id;
    mkdirSync('impact-out/rows',{recursive:true});
    writeFileSync('impact-out/rows/time-'+randomUUID()+'.json',JSON.stringify({
      id,file:basename(test.location.file),ms:result.duration,
      skipped:result.status==='skipped',failed:result.status!==test.expectedStatus
    }));
  }
}
