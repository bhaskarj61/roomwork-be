import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
export async function recoveryMatrix(adapter,extra={}){
 const observations=[];
 for(const scenario of ['crash-save','lost-response','unknown-commit','unknown-rollback','concurrent','late-worker','dispute','dispute-during-generation','delete','private-loss','previous-history']){
  const dir=await mkdtemp(join(tmpdir(),'roomwork-recovery-'));
  const env={...process.env,...extra,RECOVERY_ADAPTER:adapter,RECOVERY_DIR:dir};
  const run=(operation,more={})=>spawnSync(process.execPath,['test/report-recovery-process.mjs'],{env:{...env,...more,RECOVERY_OPERATION:operation},encoding:'utf8',timeout:20000});
  try{
   // Each PostgreSQL scenario has an independent synthetic account but the same
   // schema; truncate only the disposable schema between scenarios.
   if(extra.reset)await extra.reset();
   const first=run(scenario),crash=['crash-save','lost-response','private-loss'].includes(scenario);
   assert.equal(first.status,crash?77:0,`${scenario}: ${first.stderr}`);
   const read=more=>{const r=run('recover',more);assert.equal(r.status,0,`${scenario}: ${r.stderr}`);return JSON.parse(r.stdout);};
   const recovered=read();assert.equal(recovered.modelCalls,0);assert.equal(recovered.otherGet,404);assert.equal(recovered.accountGet,200);
   assert.deepEqual(read(),recovered,`${scenario}: repeated fresh-process recovery`);
   const firstResult=await readFile(join(dir,'first.json'),'utf8').then(JSON.parse).catch(()=>null);
   if(scenario==='previous-history')assert.equal(recovered.priorPreserved,true);
   if(scenario==='private-loss')assert.equal(recovered.privateAnswerPersisted,false);
   if(['private-loss','delete'].includes(scenario)){
    assert.notEqual(recovered.status,200);assert.equal(recovered.reports.length,0);assert.equal(recovered.tasks.length,0);assert.equal(recovered.state.usedInterviews,1);
   }else if(['dispute','dispute-during-generation'].includes(scenario)){
    assert.equal(recovered.status,200);assert.equal(recovered.body.projectScreen.empty,true);assert.equal(recovered.reports.length,1);assert.equal(recovered.tasks.length,0);assert.equal(recovered.state.usedInterviews,1);
   }else if(['unknown-rollback','late-worker'].includes(scenario)||adapter==='postgres'&&scenario==='crash-save'){
    assert.notEqual(recovered.status,200);assert.equal(recovered.state.usedInterviews,0);assert.equal(recovered.state.reservedInterviews,0);assert.equal(recovered.state.availableInterviews,1);assert.equal(recovered.reports.length,0);assert.equal(recovered.tasks.length,0);
   }else{
    assert.equal(recovered.status,200,JSON.stringify(recovered));assert.equal(recovered.ownerGet,200);assert.equal(recovered.reports.length,1);assert.equal(recovered.state.usedInterviews,1);assert.equal(recovered.state.reservedInterviews,0);assert.equal(recovered.tasks.length,1);
    const expired=read({RECOVERY_EXPIRED:'true'});assert.equal(expired.ownerGet,200,'Committed report remains retrievable after reservation expiry');
   }
   const calls=await readFile(join(dir,'model-calls.json'),'utf8').then(JSON.parse);assert.equal(calls.modelCalls,1);observations.push({adapter,scenario,first:firstResult,initialModelCalls:calls.modelCalls,recoveryModelCalls:recovered.modelCalls,recovered});
  }finally{await rm(dir,{recursive:true,force:true});}
 }
 if(process.env.RECOVERY_CAPTURE)await writeFile(`${process.env.RECOVERY_CAPTURE}-${adapter}.json`,JSON.stringify(observations,null,2));
 return observations;
}
