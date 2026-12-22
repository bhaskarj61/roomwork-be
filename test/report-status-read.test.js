import test from 'node:test';
import assert from 'node:assert/strict';
import {ReportCompletion} from '../src/application/report-completion.js';

const id='demo-session', owner='demo-owner';
const pending={status:'reserved',reportCompletion:{state:'pending',saveProgress:true}};
const done={status:'consumed',reportCompletion:{state:'completed',saveProgress:true}};
function arrange(after, report){
 let now=pending, reads=0, tx=false;
 const plans={
  savedReservations:async(u,s)=>u===owner&&s===id?[structuredClone(now)]:[],
  getState:async()=>({usedInterviews:now.status==='consumed'?1:0}),
  atomicSavedReport:async(repo,user,operation)=>{
   assert.equal(user,owner);
   assert.equal(tx,false);
   tx=true;
   // Another worker finishes just before this owner lock is acquired.
   now=after;
   try{return await operation(plans,repo);}finally{tx=false;}
  }
 };
 const ready={savedReport:async(u,s)=>{
  assert.equal(u,owner);assert.equal(s,id);reads++;
  return now===after?report:null;
 }};
 return {service:new ReportCompletion(plans,ready,{}),count:()=>reads};
}
test('saved commit before status lock returns the same report and one debit',async()=>{
 const {service}=arrange(done,{id});
 const s=await service.status(owner,id);
 assert.equal(s.state,'recovered');assert.equal(s.savedReportId,id);
 assert.equal(s.saveProgress,true);assert.equal(s.planState.usedInterviews,1);
 assert.equal(s.creditState,'consumed');
});
test('release before status lock is final and reports the actual balance',async()=>{
 const {service}=arrange({status:'released',reportCompletion:{state:'failed',saveProgress:true}},null);
 const s=await service.status(owner,id);
 assert.equal(s.state,'failed');assert.equal(s.creditState,'released');
 assert.equal(s.planState.usedInterviews,0);assert.equal(s.savedReportId,null);
});
test('save off never reads the report store',async()=>{
 const {service,count}=arrange({status:'consumed',reportCompletion:{state:'completed',saveProgress:false}},{id});
 const s=await service.status(owner,id);
 assert.equal(s.saveProgress,false);assert.equal(s.savedReportId,null);assert.equal(count(),0);
});
test('missing saved record must not imply saving was off',async()=>{
 const {service}=arrange(done,null);
 const s=await service.status(owner,id);
 assert.equal(s.saveProgress,true);assert.equal(s.savedReportId,null);
});
test('another owner cannot observe status or initiate recovery',async()=>{
 const {service,count}=arrange(done,{id});
 await assert.rejects(()=>service.status('other',id),{statusCode:404});
 assert.equal(count(),0);
});
test('a pending report stays pending',async()=>{
 const {service}=arrange(pending,null);
 const s=await service.status(owner,id);
 assert.equal(s.state,'pending');assert.equal(s.creditState,'pending');
 assert.equal(s.savedReportId,null);
});
