import test from 'node:test';
import assert from 'node:assert/strict';
import { ProjectScreenState } from '../src/application/project-screen-state.js';
const roles = ['frontend-engineer','backend-engineer','fullstack-engineer'];
function setup(role=roles[0], level='senior') {
 let now=0; const s=new ProjectScreenState({sessionId:'s',owner:'u',role,level,deadline:240000,now:()=>now});
 const proposal=(id='q1',extra={})=>({id,role,topic:'ownership',decision:'personal_contribution',constraint:'initial',target:'ownership',line:'Which decision was yours?',version:s.version,...extra});
 const speak=(id='q1',extra={})=>{const p=proposal(id,extra);assert.ok(s.authorize('u',p));assert.ok(s.delivered('u',id,s.version));}; speak();
 const turn=(text,id='u1')=>s.commit('u',{itemId:id,text,parentQuestionId:s.active.id,version:s.version});
 return {s,proposal,speak,turn,advance:ms=>now+=ms};
}
for (const role of roles) for (const level of ['early','mid','senior']) test(`${role}/${level}: owner, clock, delivery, evidence`,()=>{
 const {s,turn}=setup(role,level);assert.equal(turn('I implemented the input validation.').action,'probe');assert.equal(s.evidence('u')[0].text,'I implemented the input validation.');assert.throws(()=>s.evidence('other'));assert.equal(s.remaining(),240);
});
test('bare yes is clarification, pending yes excludes the previous topic',()=>{
 const {s,turn,proposal}=setup();assert.equal(turn('Yes.').line,'Could you explain what you mean?');s.offerSwitch('u');assert.equal(turn('Yes.','u2').action,'switch');assert.equal(s.authorize('u',proposal('q2',{decision:'other',line:'What did you test?'})),null);assert.deepEqual(s.evidence('u'),[]);
});
test('repeat does not advance task, unknown offers a switch, no requests application',()=>{
 const {s,turn}=setup();assert.equal(turn('Please repeat.').line,'Which decision was yours?');assert.equal(turn('I do not know','u2').action,'offer_switch');assert.equal(turn('No','u3').action,'application');assert.deepEqual(s.evidence('u'),[]);
});
test('canonical duplicate and changed-label duplicate cannot authorize playback',()=>{
 const {s,proposal,turn}=setup();turn('I designed it');assert.equal(s.authorize('u',proposal('q2',{topic:'different_label',line:'What was your personal decision?'})),null);
});
test('new constraint is distinct; duplicate provider item and late edit cannot trigger speech',()=>{
 const {s,proposal,turn}=setup();turn('I built it');assert.ok(s.authorize('u',proposal('q2',{constraint:'two_clients',line:'What happens with two clients?'})));assert.equal(turn('I built it').action,'ignore');assert.equal(turn('I changed my answer').action,'reconcile');assert.equal(s.evidence('u').length,0);
});
test('stale versions and concurrency cannot deliver or reserve two responses',()=>{
 const {s,turn,proposal}=setup();turn('I built it');const p=proposal('q2',{constraint:'failure',line:'What happens if it fails?'});assert.ok(s.authorize('u',p));assert.equal(s.authorize('u',{...p,id:'q3',constraint:'retry'}),null);s.interrupt('u','q2');assert.equal(s.delivered('u','q2',p.version),false);
});
test('end wins over pending offer and final command wins over repeat',()=>{
 const {s,turn}=setup();s.offerSwitch('u');assert.equal(turn('Repeat, actually end the interview').action,'end');assert.equal(s.close('u'),true);assert.equal(s.close('u'),false);
});
test('14 seconds closes; 15 seconds allows a turn; mute/thought does not extend clock',()=>{
 const {s,turn,advance}=setup();advance(225000);assert.equal(turn('Let me think').action,'wait');assert.equal(s.remaining(),15);advance(1000);assert.equal(turn('skip','u2').action,'close');
});
test('disputed and edited evidence excluded; exact confirmation restores original only',()=>{
 const {s,turn}=setup();turn('I built the form');assert.equal(s.dispute('u','u1').eligible,false);assert.deepEqual(s.evidence('u'),[]);assert.equal(s.dispute('u','u1',{confirm:true,correction:'I built the API'}).eligible,false);assert.equal(s.dispute('u','u1',{confirm:true,correction:'I built the form'}).eligible,true);
});
test('invalid role and level fail closed; unsafe lines cannot authorize playback',()=>{
 assert.throws(()=>new ProjectScreenState({sessionId:'s',owner:'u',role:'unknown',level:'senior',deadline:4}));const {s,turn,proposal}=setup();turn('I built it');for(const line of ['Excellent, correct answer.','Why? What happened?'])assert.equal(s.authorize('u',proposal('q2',{line,constraint:'new'})),null);
});
test('ambiguous answer remains pending until a clarification confirms its meaning',()=>{
 const {s,turn,speak}=setup();
 const mixed='Please repeat the question, I would persist the order first.';
 assert.equal(turn(mixed).action,'clarify_intent');
 assert.deepEqual(s.pending('u'),[{id:'u1',text:mixed}]);
 assert.deepEqual(s.evidence('u'),[]);
 speak('clarification',{decision:'intent',constraint:'ambiguous',target:'clarify_intent',line:'Was that part of your answer, or an interview request?'});
 assert.equal(turn('That was my technical answer.','u2').action,'probe');
 assert.deepEqual(s.pending('u'),[]);
 assert.equal(s.evidence('u')[0].text,mixed);
});
test('free deadline remains four minutes through pauses and expires without another question',()=>{
 const {s,turn,advance,proposal}=setup();
 advance(120000);assert.equal(turn('Give me a moment.').action,'wait');assert.equal(s.remaining(),120);
 advance(120000);assert.equal(s.remaining(),0);
 assert.equal(turn('I would persist the order.','u2').action,'close');
 assert.equal(s.authorize('u',proposal('late',{constraint:'new'})),null);
});
