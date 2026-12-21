import test from 'node:test';
import assert from 'node:assert/strict';
import { makePrepTasks,skillProfile } from '../src/domain/preparation.js';
test('baseline tasks are specific, role-calibrated and do not claim weakness or mastery',()=>{
 const plans=['frontend-engineer','backend-engineer','fullstack-engineer'].map(role=>makePrepTasks([],{role,dailyMinutes:15},[],'2026-12-03'));
 for(const plan of plans){assert.equal(plan.length,7);for(const task of plan){assert.doesNotMatch(task.title,/Check .* skills/);assert.ok(task.prompt.length>80);assert.ok(task.conceptId);assert.equal(task.assessmentStatus,'not_assessed');assert.equal(task.minutes,15);assert.match(task.launchRoute,/^\/learn\?concept=/);}}
 assert.equal(new Set(plans.map(p=>p[1].prompt)).size,3);
 const completed={...plans[0][0],completed:true};
 const revised=makePrepTasks([],{role:'frontend-engineer',dailyMinutes:10},[completed],'2026-12-04');
 assert.ok(revised.some(t=>t.id===completed.id&&t.completed));assert.equal(skillProfile([],'frontend-engineer').overall,null);
});
