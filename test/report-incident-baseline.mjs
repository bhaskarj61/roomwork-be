import {generateOrdinaryReport} from '../src/application/ordinary-report-service.js'
import {canonicalTranscript} from '../src/domain/report-sources.js'
import assert from 'node:assert/strict'
const a='I built the submission flow and tested its successful response.'
const hint='If you want to show more depth, explain what a user should see when a submission fails.'
const sample={
 transcript:[{speaker:'Alex',text:'Which part of this project did you personally work on?'},{speaker:'You',text:a}],
 rawProviderOutput:{
  summary:'Do not trust this unreferenced model summary.',headline:{first:'Submission flow ownership',second:'Next step'},
  primaryTurnId:'turn-2',suggestions:[{turnId:'turn-2',title:'Submission flow ownership',action:hint}],
  answers:[{turnId:'turn-2',status:'Supported',heading:'Submission flow ownership',skill:'Submission flow ownership',observation:a,highlight:'',keep:hint,whatWorked:a,improvement:'',why:'A clear boundary makes the result easier to reason about.',stronger:'',exercise:''}],skills:[]
 }
}
const transcript=canonicalTranscript([...sample.transcript,{speaker:"Alex",text:"How did you test the form?"},{speaker:"You",text:"I tested the success path using a stub for the API."}])
const root=sample.rawProviderOutput;
const sound=structuredClone(root);
sound.answers.push({...sound.answers[0],turnId:"turn-4",heading:"Testing",whatWorked:transcript[3].text,improvement:"Describe the expected result of a rejected request.",status:"Partly answered",skill:"Testing",observation:"The answer covers the success case.",highlight:"",keep:""});
const results=[];
for(const scenario of ['valid control','upstream http rejection','incomplete output','refusal','unparseable','duplicate answer id','unusable secondary suggestion','stale primary','wrong answer id','blank suggestion title']){
 const obj=structuredClone(sound);
 const payload={status:'completed'};
 if (scenario==='duplicate answer id') obj.answers[1].turnId='turn-2';
 if (scenario==='wrong answer id') obj.answers[1].turnId='turn-99';
 if (scenario==='incomplete output') {payload.status='incomplete';payload.incomplete_details={reason:'max_output_tokens'};}
 if (scenario==='blank suggestion title') obj.suggestions[0].title='';
 if (scenario==='unusable secondary suggestion') {obj.answers[1].status='Not enough evidence';obj.suggestions.push({turnId:'turn-4',title:'User feedback',action:'Explain what the user sees.'});}
 if (scenario==='stale primary') obj.primaryTurnId='turn-4';
 payload.output=[{content:[scenario==='refusal'?{type:'refusal'}:{type:'output_text',text:scenario==='unparseable'?'':JSON.stringify(obj)}]}];
 let calls=0;
 try{const report=await generateOrdinaryReport({model:'offline',role:'frontend-engineer',level:'Senior',transcript,fetchImpl:async()=>{calls++;return{ok:scenario!=='upstream http rejection',status:scenario==='upstream http rejection'?429:200,json:async()=>payload}}});results.push([scenario,report.coverage.assessed,calls]);}
 catch(e){results.push([scenario,e.statusCode,e.code,e.message,calls]);}
}
console.log(JSON.stringify(results,null,1));
assert.equal(results[0][1],2)
assert(results.slice(1).every(x=>x[1]===502 && x[2]==='REPORT_INVALID_SCHEMA'));
