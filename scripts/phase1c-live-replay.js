// Opt-in operator tool only. It never imports account, entitlement or payment services.
import {readFile,writeFile} from 'node:fs/promises';import {pathToFileURL} from 'node:url';
import {proposeAdaptive} from '../src/application/adaptive-proposal.js';import {validateAdaptive,safeCandidate} from '../src/domain/adaptive-validation.js';
export async function replay({enabled=false,cap,contexts,apiKey,model,provider=proposeAdaptive}){
 if(enabled!==true)throw new Error('Live evaluation disabled. Explicit enablement is required.');
 if(!Number.isInteger(cap)||cap<1||cap>50)throw new Error('Provide a hard call cap from 1 to 50.');
 if(!Array.isArray(contexts)||contexts.length>cap)throw new Error('Context count exceeds the operator call cap.');
 if(/"(?:expected|expectedQuestion|answerKey|referenceAnswer)"\s*:/i.test(JSON.stringify(contexts)))throw new Error('Expected answers must stay outside model input.');
 const results=[];let calls=0;
 for(const context of contexts){
  if(calls>=cap)break;
  const input={role:context.role,level:context.level,latest:context.latest,question:context.question,evidence:context.evidence,remainingSeconds:context.remainingSeconds??240,authorisedProjectFacts:[],jdPreference:null,tasks:context.tasks??[],excluded:context.excluded??[],retracted:context.retracted??[],correction:Boolean(context.correction),testingOnly:Boolean(context.testingOnly),permittedMoves:['clarify','probe','close']};
  if(!input.latest?.id||!input.evidence?.some(e=>e.id===input.latest.id)||input.evidence.some(e=>safeCandidate(e.text)!==e.text))throw new Error('Use safe synthetic candidate evidence only.');
  const start=performance.now();calls++;
  try{const proposal=await provider({apiKey,model,input,signal:AbortSignal.timeout(3500)});results.push({input,proposal,validation:validateAdaptive(proposal,input),elapsedMs:performance.now()-start});}
  catch{results.push({input,outcome:'provider failure; no successful generated probe',elapsedMs:performance.now()-start});}
 }
 return {calls,cap,results};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  if(process.env.ROOMWORK_ENABLE_LIVE_EVAL!=='true')throw Error('Disabled by default. This can incur OpenAI API charges; separate authorization is required.');
  const cap=Number(process.env.ROOMWORK_LIVE_EVAL_CAP);if(!Number.isInteger(cap)||cap<1||cap>50)throw Error('Set ROOMWORK_LIVE_EVAL_CAP explicitly (1–50).');
  if(!process.env.OPENAI_API_KEY||!process.env.OPENAI_REPORT_MODEL)throw Error('Set the existing API key and report model explicitly.');
  const contexts=JSON.parse(await readFile(process.argv[2],'utf8'));const result=await replay({enabled:true,cap,contexts,apiKey:process.env.OPENAI_API_KEY,model:process.env.OPENAI_REPORT_MODEL});await writeFile(process.argv[3],JSON.stringify(result,null,2));
 }catch(e){console.error(e.message);process.exitCode=1;}
}
