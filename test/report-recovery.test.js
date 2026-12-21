import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
test('saved report: save failure and process exit cannot consume credit without a recoverable report',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'roomwork-report-restart-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const run=operation=>spawnSync(process.execPath,['test/report-recovery-process.mjs'],{env:{...process.env,RECOVERY_DIR:dir,RECOVERY_OPERATION:operation},encoding:'utf8'});
 const crashed=run('crash-save');assert.equal(crashed.status,77,crashed.stderr);
 const read=()=>{const r=run('recover');assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);};
 const recovered=read();assert.equal(recovered.modelCalls,0);
 const delivered=recovered.status===200&&recovered.reports.length===1&&recovered.state.usedInterviews===1&&recovered.tasks.length<=1;
 const released=recovered.state.usedInterviews===0&&recovered.state.reservedInterviews===0&&recovered.state.availableInterviews===1&&recovered.reports.length===0&&recovered.tasks.length===0;
 assert.ok(delivered||released,JSON.stringify(recovered));
 assert.deepEqual(read(),recovered,'Repeated restart recovery must be idempotent');
});
import {recoveryMatrix} from './report-recovery-matrix.mjs';
test('JSON saved-report recovery matrix uses fresh subprocesses and real temporary files',async()=>{await recoveryMatrix('json');});
