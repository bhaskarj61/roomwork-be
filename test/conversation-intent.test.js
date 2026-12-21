import test from 'node:test';import assert from 'node:assert/strict';
import {classifyConversationIntent} from '../src/domain/conversation-intent.js';
import {ProjectScreenState} from '../src/application/project-screen-state.js';
const technical=[
 'I would wait for the API response.', 'I would use async await.',
 'We wait until the transaction commits.', 'We skip invalid records.',
 'Repeat the request using exponential backoff.', 'The service should stop processing duplicate events.',
 'Wait, actually I would use Redis.',
 'I would send the same form again and wait for a successful response.',
 'We stop the interview recording when the consent token expires.',
];
for(const text of technical)for(const variant of [text,text.toUpperCase(),text.replaceAll('.','!').replaceAll(',',';')])test(`retain: ${variant}`,()=>{
 const r=classifyConversationIntent(variant);assert.ok(['technical_answer','self_correction'].includes(r.intent));assert.equal(r.hasAnswer,true);assert.notEqual(r.pending,true);
});
const controls=[['Wait, let me think.','thinking_pause'],['Give me a moment.','thinking_pause'],['Please repeat the question.','repeat'],['Can we skip this question?','skip'],["Let's change the topic.",'topic_change'],['Please end the interview.','end'],['Please repeat.','repeat'],['Could you say that again?','repeat'],['lets change topic','topic_change'],['I dont know','unknown']];
for(const [text,intent]of controls)for(const variant of [text,text.toUpperCase(),text.replace(/[.!?]/g,'...')])test(`control ${intent}: ${variant}`,()=>{assert.equal(classifyConversationIntent(variant).intent,intent);});
test('mixed content, corrections and final control requests preserve original evidence',()=>{assert.deepEqual(classifyConversationIntent('I owned the API. Please end the interview.'),{intent:'end',hasAnswer:true});assert.equal(classifyConversationIntent('I use Redis, please repeat the question.').intent,'ambiguous');assert.equal(classifyConversationIntent('Wait, actually I would use Redis.').intent,'self_correction');assert.equal(classifyConversationIntent('Repeat, actually end the interview.').intent,'end');});
test('partial transcript cannot trigger a command, mutate an item or lose a completed answer',()=>{const s=new ProjectScreenState({sessionId:'s',owner:'A',role:'fullstack-engineer',level:'senior',deadline:100000,now:()=>0});s.authorize('A',{id:'q',role:s.role,topic:'project',decision:'order',constraint:'lost_response',target:'identity',line:'How would you recognise the original request?',version:0});s.delivered('A','q',0);const input={itemId:'i',parentQuestionId:'q',version:0};for(const text of ['Wait','Please end the interview','I would send the same form'])assert.equal(s.commit('A',{...input,text,final:false}).action,'pending');assert.equal(s.version,0);assert.equal(s.evidence('A').length,0);assert.equal(s.commit('A',{...input,text:technical[7]}).action,'probe');assert.equal(s.evidence('A')[0].text,technical[7]);});
test('genuinely ambiguous intent remains pending rather than excluded or negatively assessed',()=>{const s=new ProjectScreenState({sessionId:'s',owner:'A',role:'frontend-engineer',level:'early',deadline:100000,now:()=>0});s.authorize('A',{id:'q',role:s.role,topic:'project',decision:'x',constraint:'x',target:'x',line:'What did you build?',version:0});s.delivered('A','q',0);const r=s.commit('A',{itemId:'i',parentQuestionId:'q',version:0,text:'I use Redis, please repeat the question.'});assert.equal(r.action,'clarify_intent');assert.equal(r.scoreUser,false);assert.equal(s.pending('A')[0].text,'I use Redis, please repeat the question.');assert.deepEqual(s.evidence('A'),[]);});
for(const [text,intent] of controls)test(`unpunctuated ASR control: ${text}`,()=>{
 assert.equal(classifyConversationIntent(text.replace(/[^a-zA-Z ]/g,'').replace(/\s+/g,' ').trim()).intent,intent);
});
