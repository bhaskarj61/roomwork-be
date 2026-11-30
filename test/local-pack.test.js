import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {LocalPlanRepository} from '../src/infrastructure/local-plan-repository.js';
import {PlanService} from '../src/application/plan-service.js';
import {InterviewDirector} from '../src/application/interview-director.js';
test('local pack grant is idempotent, bounded, isolated and survives restart',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'roomwork-pack-'));t.after(()=>rm(dir,{recursive:true,force:true}));const file=join(dir,'plans.json');const repo=new LocalPlanRepository(file);const service=new PlanService(repo);
 assert.equal(await repo.grantLocalPack('owner','grant-1'),true);assert.equal(await repo.grantLocalPack('owner','grant-1'),false);
 assert.equal((await service.state('owner')).maxDurationSeconds,900);
 assert.equal((await service.state('other')).planId,'free_trial');
 for(let i=0;i<5;i++){assert.equal((await service.reserveTrial('owner','s'+i)).planId,'prep_pack');assert.equal(await service.hasActiveTrialReservation('owner','s'+i),true);assert.equal(await service.consumeTrial('owner','s'+i),true);assert.equal(await service.consumeTrial('owner','s'+i),true);}
 assert.equal(await service.reserveTrial('owner','excess'),null);assert.equal((await new LocalPlanRepository(file).getState('owner')).availableInterviews,0);
 assert.equal(service.catalog().checkoutEnabled,false);
});
test('director uses the assigned pack duration',()=>{let now=0;const d=new InterviewDirector({now:()=>now});d.start({id:'p',userId:'u',maxDurationSeconds:900,questions:[{id:'q'}]});assert.equal(d.activate('p','u').remainingSeconds,900);now=60000;assert.equal(d.state('p','u').remainingSeconds,840);});
