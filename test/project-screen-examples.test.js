import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { projectScreenFeedback } from '../src/application/project-screen-feedback.js';
// Reference fixtures are read only by this opt-in verification test, never runtime.
const path=process.env.ROOMWORK_PHASE1_EXAMPLES;
if (!path) test('approved nine-path feedback fixtures', {skip:'Set ROOMWORK_PHASE1_EXAMPLES to the supplied Examples.json'},()=>{});
else {
 const examples=JSON.parse(readFileSync(path,'utf8'));const captures=[];
 for(const [role,r] of Object.entries(examples)) for(const [level,e] of Object.entries(r.levels)) for(const strong of [false,true]) {
  test(`${role}/${level}/${strong?'stronger':'weaker'}: exact quote and reviewed feedback projection`,()=>{
   const answer=strong?e.alternateAttempt:e.a;
   const result=projectScreenFeedback({role:role+'-engineer',level,evidence:[{id:'u1',author:'candidate',text:answer}],observations:[{inputId:'u1',quote:answer,status:strong?'supported':'partial',topic:r.topic,demonstrated:strong?e.better:e.demonstrated,needed:strong?'You did not yet explain how you would verify the result.':e.gap,nextQuestion:strong?e.verification:e.tryit,hint:strong?'Describe a specific test and the outcome you would expect.':e.tip}]});
   assert.equal(result.quote,answer);assert.equal(result.nextQuestion,strong?e.verification:e.tryit);assert.equal(result.demonstrated,strong?e.better:e.demonstrated);
   captures.push({role,level,branch:strong?'stronger':'weaker',transcript:[{speaker:'Alex',text:e.q},{speaker:'You',text:answer}],feedback:result});
  });
 }
 test('write synthetic evidence packet when explicitly requested',()=>{if(process.env.ROOMWORK_PHASE1_CAPTURE)writeFileSync(process.env.ROOMWORK_PHASE1_CAPTURE,JSON.stringify(captures,null,2));});
}
