import test from 'node:test';
import assert from 'node:assert/strict';
import { InterviewDirector } from '../src/application/interview-director.js';
import { createRound } from '../src/domain/interview.js';
function setup(role = 'frontend-engineer') { let now = 0; const d = new InterviewDirector({ now: () => now }); const questions = createRound(role, 'React TypeScript project'); d.start({ id:'s', userId:'u', level:'Senior', questions }); d.activate('s','u'); let n=0; return { d, questions, advance: ms => now += ms, turn: text => d.turn('s','u',{eventId:String(++n),text}) }; }
test('bounded follow-ups cover all sections and close',()=>{const {turn}=setup(); assert.deepEqual(Array.from({length:8},()=>turn('I implemented shared state.').stage),[0,0,1,1,2,2,3,3]); assert.equal(turn('I would measure it.').complete,true);});
test('thinking and clarification preserve stage; unknown moves on',()=>{const {turn}=setup();assert.equal(turn('Let me think').wait,true);assert.equal(turn('Please repeat').stage,0);assert.equal(turn('I do not know').stage,1);assert.equal(turn('skip').stage,2);});
test('duplicates are idempotent and owner isolation enforced',()=>{const {d}=setup();const t={eventId:'a',text:'I used React.'};assert.deepEqual(d.turn('s','u',t),d.turn('s','u',t));assert.equal(d.state('s','u').revision,1);assert.throws(()=>d.state('s','other'),{statusCode:404});});
test('time forces breadth and reconnect cannot extend deadline',()=>{const {d,advance,turn}=setup();advance(145000);assert.equal(turn('I built it.').stage,2);assert.equal(d.activate('s','u').remainingSeconds,95);advance(95000);assert.equal(turn('Another answer').complete,true);});
test('each role uses its own practical scenario',()=>{for(const role of ['frontend-engineer','backend-engineer','fullstack-engineer']){const {turn,questions}=setup(role);turn('skip');assert.ok(turn('skip').instruction.includes(questions[2].prompt));}});
test('reject invalid events; trivia does not advance',()=>{const {d,turn}=setup();assert.throws(()=>d.turn('s','u',{eventId:'',text:''}),{statusCode:400});assert.equal(turn('Who is prime minister?').stage,0);});

test('trial starts with the catalog four-minute cap',()=>{const {d}=setup();assert.equal(d.state('s','u').remainingSeconds,240);});
