import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeReportResponse, reportOutputSchema, generatePracticeReport } from '../src/application/report-service.js';
const transcript=[{id:'turn-1',speaker:'Alex',text:'How did you handle retries?'},{id:'turn-2',speaker:'You',text:'I used a request ID to reject duplicate writes.'}];
function report(){return {sessionSummary:'You explained duplicate handling.',evidenceLevel:'useful',skillAssessment:Object.fromEntries(['technical','reasoning','communication'].map(id=>[id,{rating:3,evidenceTurnIds:['turn-2'],evidence:'A request ID was used.',nextStep:'Explain expiry.'}])),strengths:[],focusAreas:[],answerFeedback:[{turnId:'turn-2',excerpt:'I used a request ID',correction:'Explain how IDs expire.',improvedAnswer:'For example, I would retain IDs for a bounded retry window.',nextExercise:'Explain the retry window.'}],topicCoverage:[{topicId:'fundamentals',assessed:true,evidenceTurnIds:['turn-2']}],nextPractice:'Explain expiry.'};}
const payload=value=>({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify(value)}]}]});
test('valid report response remains grounded in actual candidate text',()=>{const r=decodeReportResponse(payload(report()),transcript);assert.equal(r.skillAssessment.technical.rating,3);assert.equal(r.answerFeedback[0].excerpt,'I used a request ID');});
test('paraphrased quotation uses original source rather than failing whole report',()=>{const r=report();r.answerFeedback[0].excerpt='I prevented duplicates with request identifiers';const result=decodeReportResponse(payload(r),transcript);assert.equal(result.answerFeedback[0].excerpt,transcript[1].text);assert.ok(result.evidenceWarnings.length);});
test('unknown source references are never fabricated or scored',()=>{const r=report();r.answerFeedback[0].turnId='turn-99';r.topicCoverage[0].evidenceTurnIds=['turn-99'];const result=decodeReportResponse(payload(r),transcript);assert.equal(result.answerFeedback.length,0);assert.equal(result.skillAssessment.technical.rating,null);assert.equal(result.topicCoverage[0].assessed,false);});
test('truncation, refusal and JSON errors produce distinguishable retry errors',()=>{assert.throws(()=>decodeReportResponse({status:'incomplete',output:[]},transcript),{code:'REPORT_INCOMPLETE'});assert.throws(()=>decodeReportResponse({status:'completed',output:[{content:[{type:'refusal'}]}]},transcript),{code:'REPORT_REFUSED'});assert.throws(()=>decodeReportResponse({output:[{content:[{type:'output_text',text:'{"x":'}]}]},transcript),{code:'REPORT_INVALID_JSON'});assert.throws(()=>decodeReportResponse(payload({}),transcript),{code:'REPORT_INVALID_SCHEMA'});});
test('provider schema matches local array limits and restricts references',()=>{const schema=reportOutputSchema(transcript);assert.equal(schema.properties.strengths.maxItems,2);assert.equal(schema.properties.focusAreas.maxItems,2);assert.equal(schema.properties.answerFeedback.items.properties.excerpt.maxLength,500);assert.deepEqual(schema.properties.answerFeedback.items.properties.turnId.enum,['turn-2']);});
test('split text output is assembled before parsing',()=>{const json=JSON.stringify(report());const result=decodeReportResponse({output:[{content:[{type:'output_text',text:json.slice(0,40)},{type:'output_text',text:json.slice(40)}]}]},transcript);assert.equal(result.evidenceLevel,'useful');});
test('request uses bounded schema and one provider call, no paid dependency',async()=>{let calls=0;await generatePracticeReport({apiKey:'mock',model:'mock',level:'Senior',transcript,fetchImpl:async(_url,options)=>{calls++;const body=JSON.parse(options.body);assert.equal(body.store,false);assert.equal(body.text.format.schema.properties.focusAreas.maxItems,2);return {ok:true,json:async()=>payload(report())};}});assert.equal(calls,1);});
test('explicit uncertain recognition is excluded; valid multilingual answers remain eligible',async()=>{
 const source=[...transcript,{id:'turn-3',speaker:'You',text:'ڈیزائن سسٹم',quality:'uncertain'},{id:'turn-4',speaker:'You',text:'I reviewed the résumé and API design.'}];
 const result=await generatePracticeReport({apiKey:'mock',model:'mock',level:'Senior',transcript:source,fetchImpl:async(_url,options)=>{
   const body=JSON.parse(options.body);const supplied=JSON.parse(body.input[0].content[0].text);
   assert.deepEqual(supplied.map(t=>t.id),['turn-1','turn-2','turn-4']);
   assert.deepEqual(body.text.format.schema.properties.answerFeedback.items.properties.turnId.enum,['turn-2','turn-4']);
   assert.match(body.instructions,/Never infer language choice/);
   return {ok:true,json:async()=>payload(report())};
 }});
 assert.match(result.transcriptionNotice,/excluded/);assert.equal(result.skillAssessment.technical.rating,3);
 assert.equal(source.length,4);
});

test('valid multilingual answers are retained regardless of script',async()=>{const source=[...transcript,{id:'hindi',speaker:'You',text:'मैंने duplicate requests के लिए unique key रखी थी।'}];await generatePracticeReport({apiKey:'mock',model:'mock',level:'Senior',transcript:source,fetchImpl:async(_u,o)=>{const body=JSON.parse(o.body);assert.equal(JSON.parse(body.input[0].content[0].text).length,3);return {ok:true,json:async()=>payload(report())};}});});
test('a category cannot borrow another category evidence to obtain a score',()=>{const r=report();r.skillAssessment.communication.evidenceTurnIds=[];r.skillAssessment.reasoning.evidenceTurnIds=['missing'];const result=decodeReportResponse(payload(r),transcript);assert.equal(result.skillAssessment.technical.rating,3);assert.equal(result.skillAssessment.communication.rating,null);assert.equal(result.skillAssessment.reasoning.rating,null);});

test('short unexpected-script fragments cannot enter provider evidence even without a quality flag',async()=>{
 const source=[...transcript,{id:'artifact',speaker:'You',text:'ڈیزائن سسٹم'}];
 const result=await generatePracticeReport({apiKey:'mock',model:'mock',level:'Senior',transcript:source,fetchImpl:async(_url,options)=>{
  const body=JSON.parse(options.body);
  assert.deepEqual(JSON.parse(body.input[0].content[0].text).map(t=>t.id),['turn-1','turn-2']);
  assert.deepEqual(body.text.format.schema.properties.answerFeedback.items.properties.turnId.enum,['turn-2']);
  return {ok:true,json:async()=>payload(report())};
 }});
 assert.match(result.transcriptionNotice,/confirmation/);
 assert.equal(source[2].text,'ڈیزائن سسٹم');
});

test('no reliable answers produces an unassessed report without a provider call',async()=>{
 const result=await generatePracticeReport({transcript:[{id:'bad',speaker:'You',text:'ڈیزائن سسٹم'}],fetchImpl:async()=>{assert.fail('No assessment request should be made');}});
 assert.equal(result.evidenceLevel,'insufficient');
 assert.ok(Object.values(result.skillAssessment).every(skill=>skill.rating===null));
 assert.ok(result.topicCoverage.every(topic=>!topic.assessed));
 assert.deepEqual(result.answerFeedback,[]);
});
