import test from 'node:test';
import assert from 'node:assert/strict';
import { InterviewDirector } from '../src/application/interview-director.js';
import { createRound } from '../src/domain/interview.js';
function setup(role = 'frontend-engineer', maxDurationSeconds = 240) { let now = 0; const d = new InterviewDirector({ now: () => now }); const questions = createRound(role, 'React TypeScript project'); d.start({ id:'s', userId:'u', level:'Senior', role, maxDurationSeconds, questions }); d.activate('s','u'); let n=0; return { d, questions, advance: ms => now += ms, turn: text => d.turn('s','u',{eventId:String(++n),text}) }; }
test('15-minute interview does not close after a short fixed question set',()=>{
 const {turn,advance,d}=setup('frontend-engineer',900);
 const prompts=new Set();
 for(let i=0;i<12;i++){advance(25000);const result=turn('I implemented shared state.');assert.equal(result.complete,false);if(result.instruction.startsWith('Move to')){assert.ok(!prompts.has(result.instruction));prompts.add(result.instruction);}}
 assert.equal(d.state('s','u').remainingSeconds,600);
 assert.ok(prompts.size>=4);
 advance(225000);assert.equal(turn('I measured it.').stage,2);
 advance(240000);assert.equal(turn('I would improve validation.').stage,3);
 assert.equal(turn('That is my answer.').complete,false);
 advance(135000);assert.equal(turn('Final answer.').complete,true);
});
test('thinking and clarification preserve stage; unknown moves on',()=>{const {turn}=setup();assert.equal(turn('Let me think').wait,true);assert.equal(turn('Please repeat').stage,0);assert.equal(turn('I do not know').stage,1);assert.equal(turn('skip').stage,1);});
test('duplicates are idempotent and owner isolation enforced',()=>{const {d}=setup();const t={eventId:'a',text:'I used React.'};assert.deepEqual(d.turn('s','u',t),d.turn('s','u',t));assert.equal(d.state('s','u').revision,1);assert.throws(()=>d.state('s','other'),{statusCode:404});});
test('time forces breadth and reconnect cannot extend deadline',()=>{const {d,advance,turn}=setup();advance(145000);assert.equal(turn('I built it.').stage,2);assert.equal(d.activate('s','u').remainingSeconds,95);advance(95000);assert.equal(turn('Another answer').complete,true);});
test('each role uses its own practical scenario',()=>{for(const role of ['frontend-engineer','backend-engineer','fullstack-engineer']){const {turn,questions,advance}=setup(role);advance(145000);assert.ok(turn('skip').instruction.includes(questions[2].prompt));}});
test('reject invalid events; trivia does not advance',()=>{const {d,turn}=setup();assert.throws(()=>d.turn('s','u',{eventId:'',text:''}),{statusCode:400});assert.equal(turn('Who is prime minister?').stage,0);});

test('trial starts with the catalog four-minute cap',()=>{const {d}=setup();assert.equal(d.state('s','u').remainingSeconds,240);});

test('unknown answers rotate topics without exhausting the session',()=>{
 const {turn}=setup('backend-engineer',900);turn('skip');
 const first=turn('I do not know');const second=turn('skip');
 assert.equal(first.complete,false);assert.equal(second.complete,false);
 assert.notEqual(first.questionId,second.questionId);
 assert.notEqual(first.instruction,second.instruction);
});
