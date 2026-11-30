import test from 'node:test';
import assert from 'node:assert/strict';
import { QUESTION_BANK, selectRoleQuestions } from '../src/domain/question-bank.js';
import { createRound } from '../src/domain/interview.js';
import { InterviewService } from '../src/application/interview-service.js';
import { MemorySessionRepository } from '../src/infrastructure/memory-session-repository.js';
test('role banks have unique stable IDs and broad topic coverage',()=>{
 const ids=[];for(const bank of Object.values(QUESTION_BANK)){assert.ok(bank.fundamentals.length>=10);assert.ok(bank.scenarios.length>=8);assert.ok(new Set(bank.fundamentals.map(q=>q.topic)).size>=8);for(const q of [...bank.fundamentals,...bank.scenarios]){assert.ok(q.prompt.length<220);ids.push(q.questionKey);}}
 assert.equal(new Set(ids).size,ids.length);
});
test('React and Redis resumes do not lock the interview to the first match',()=>{
 for(const role of Object.keys(QUESTION_BANK)){const history=[];const seen=new Set();for(let i=0;i<6;i++){const selected=selectRoleQuestions(role,{context:'React Redux Redis SQL TypeScript API',recentQuestionIds:history,random:()=>0});assert.ok(!seen.has(selected.fundamental.questionKey));assert.ok(!seen.has(selected.scenario.questionKey));seen.add(selected.fundamental.questionKey);seen.add(selected.scenario.questionKey);history.push(selected.fundamental.questionKey,selected.scenario.questionKey);assert.notEqual(selected.fundamental.topic,selected.scenario.topic);}}
});
test('weighted selection can still sample other relevant topics',()=>{
 const a=selectRoleQuestions('frontend-engineer',{context:'React',random:()=>0});const b=selectRoleQuestions('frontend-engineer',{context:'React',random:()=>.99});assert.notEqual(a.fundamental.questionKey,b.fundamental.questionKey);
});
test('exhausted history falls back to valid questions and preserves stage IDs',()=>{
 const ids=Object.values(QUESTION_BANK).flatMap(b=>[...b.fundamentals,...b.scenarios].map(q=>q.questionKey));const round=createRound('backend-engineer','Redis',{recentQuestionIds:ids});assert.deepEqual(round.map(q=>q.id),['project','fundamentals','scenario','reflection']);assert.ok(round[1].questionKey);assert.ok(round[2].questionKey);
});
test('account rotation reduces repeats without sharing another account history',()=>{
 const service=new InterviewService(new MemorySessionRepository());const ids=[];
 for(let i=0;i<6;i++){const round=service.start({userId:'a',role:'frontend-engineer',level:'Senior',projectContext:'React',jobDescription:'TypeScript accessibility testing'});const keys=round.questions.filter(q=>q.questionKey).map(q=>q.questionKey);for(const key of keys)assert.ok(!ids.includes(key));ids.push(...keys);}
 const other=service.start({userId:'b',role:'backend-engineer',level:'Early career',projectContext:'SQL'});assert.ok(other.questions[1].questionKey.startsWith('be-'));
});
