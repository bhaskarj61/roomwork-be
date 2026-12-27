import {validateFeedbackPatch,feedbackFilters} from '../domain/product-feedback.js';
import {projectReportForDisplay} from '../domain/report-display-policy.js';
import { generatePracticeReport } from '../application/report-service.js';
import { ReportCoordinator } from '../application/report-coordinator.js';
import { config } from '../config.js';
import { isEngineeringRole } from '../domain/engineering-roles.js';
import { LESSONS, DRILLS } from '../domain/learning-catalog.js';
const bad=message=>Object.assign(new Error(message),{statusCode:400});
const date=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
export async function readinessRoutes(app,{repository,requireAuth,adminEmails=[],feedbackContext=null,release='local'}){
  const practices = new ReportCoordinator();
  app.addHook('preHandler',requireAuth);
  app.addHook('onSend',async(_req,reply,payload)=>{reply.header('Cache-Control','private, no-store');return payload;});
  const admin=async(req,reply)=>{if(!adminEmails.includes(req.user?.email?.toLowerCase()))return reply.code(403).send({error:'Administrator access required.'});};
  app.get('/readiness/capabilities',req=>({canReviewFeedback:adminEmails.includes(req.user?.email?.toLowerCase())}));
  app.get('/learning',req=>repository.learning(req.user.id));
  app.get('/learning/lessons/:id',req=>repository.lesson(req.user.id,req.params.id));
  app.post('/learning/attempts',req=>{
    const b=req.body??{};
    if(typeof b.conceptId!=='string'||!['initial','retry','transfer','drill'].includes(b.phase)||typeof b.answer!=='string'||b.answer.trim().length<20||b.answer.length>12000||typeof b.eventId!=='string'||!b.eventId||b.eventId.length>100||(b.selfRating!=null&&(!Number.isInteger(b.selfRating)||b.selfRating<1||b.selfRating>5)))throw bad('Choose an exercise and write 20–12,000 characters.');
    return repository.submitLearning(req.user.id,{conceptId:b.conceptId,phase:b.phase,answer:b.answer.trim(),eventId:b.eventId,selfRating:b.selfRating??null});
  });
  app.post('/learning/attempts/:id/assessment',async req=>{
    if(!config.openAiApiKey)throw Object.assign(new Error('AI assessment is not configured. Your saved answer is available.'),{statusCode:503});
    return practices.run(req.user.id,`learning:${req.params.id}`,{
      authorize:async()=>{},
      generate:async()=>{
        const reservation=await repository.reserveLearningAssessment(req.user.id,req.params.id);
        if(reservation.cached)return reservation.attempt;
        const a=reservation.attempt;
        try{
          const dashboard=await repository.dashboard(req.user.id);
          const lesson=LESSONS.find(item=>item.id===a.conceptId);
          const drill=DRILLS.find(item=>item.id===a.conceptId);
          const assessmentContext={conceptId:a.conceptId,questionId:a.questionId,rubricVersion:a.rubricVersion,mode:a.kind,objective:lesson?.objective??drill?.prompt,reference:lesson?{explanation:lesson.explanation,misconception:lesson.misconception,tradeoff:lesson.tradeoff}:null};
          const role=lesson?.roles.includes(dashboard.target.role)||!lesson?dashboard.target.role:lesson.roles[0];
          const report=await generatePracticeReport({apiKey:config.openAiApiKey,model:config.reportModel,role,assessmentContext,level:`Targeted exercise; ${a.kind}; rubric ${a.rubricVersion}`,transcript:[{id:'question',speaker:'Alex',text:a.question},{id:'answer',speaker:'You',text:a.answer}]});
          return await repository.finishLearningAssessment(req.user.id,a.id,report);
        }catch(error){await repository.failLearningAssessment(req.user.id,a.id);throw error;}
      },commit:async result=>result,
    });
  });
  app.post('/learning/projects',req=>{
    const b=req.body??{};if(typeof b.title!=='string'||!b.title.trim()||b.title.length>100||typeof b.facts!=='string'||b.facts.trim().length<20||b.facts.length>8000||!['early','mid','senior'].includes(b.level)||b.approved!==true||(b.id!==undefined&&typeof b.id!=='string'))throw bad('Confirm a project title, actual facts and experience level.');
    return repository.project(req.user.id,{id:b.id,title:b.title.trim(),facts:b.facts.trim(),level:b.level});
  });
  app.delete('/learning/projects/:id',req=>repository.deleteProject(req.user.id,req.params.id));
  app.get('/readiness/bookmarks',req=>repository.bookmarks(req.user.id));
  app.post('/readiness/bookmarks',req=>{const b=req.body??{};if(Object.keys(b).some(k=>!['reportId','turnId','version','keep'].includes(k))||['reportId','turnId','version'].some(k=>typeof b[k]!=='string'||!b[k]||b[k].length>160)||typeof b.keep!=='boolean')throw bad('Choose a retained saved answer to bookmark.');return repository.bookmark(req.user.id,{reportId:b.reportId,turnId:b.turnId,version:b.version},b.keep);});
  app.get('/readiness',async req=>{await repository.reconcileSavedReports?.(req.user.id);const dashboard=await repository.dashboard(req.user.id);return {...dashboard,reports:dashboard.reports.map(({originalReport,evidenceCorrections,...r})=>({...r,report:projectReportForDisplay(r.report)}))};});
  app.post('/readiness/reports/:id/evidence',async req=>{
    const b=req.body??{};
    if(typeof b.turnId!=='string'||!b.turnId||b.turnId.length>100||typeof b.eventId!=='string'||!b.eventId||b.eventId.length>100||typeof b.correctedText!=='string'||b.correctedText.trim().length<2||b.correctedText.length>2000)throw bad('Enter the intended answer in 2–2,000 characters.');
    const {originalReport,evidenceCorrections,...record}=await repository.flagReportEvidence(req.user.id,req.params.id,{turnId:b.turnId,eventId:b.eventId,correctedText:b.correctedText.trim()});return {...record,report:projectReportForDisplay(record.report)};
  });
  app.post('/readiness/target',req=>{const {role,interviewDate='',dailyMinutes=20,timeZone='UTC'}=req.body??{};if(!isEngineeringRole(role)||!Number.isInteger(dailyMinutes)||dailyMinutes<5||dailyMinutes>120||(interviewDate&&!date(interviewDate)))throw bad('Choose a role, valid date and 5–120 daily minutes.');try{new Intl.DateTimeFormat('en',{timeZone});}catch{throw bad('Invalid timezone.');}return repository.target(req.user.id,{role,interviewDate,dailyMinutes,timeZone});});
  app.post('/readiness/tasks/:id/practice',async req=>{
    const answer=req.body?.answer;if(typeof answer!=='string'||answer.trim().length<20||answer.length>12000)throw bad('Write an answer between 20 and 12,000 characters.');
    if(!config.openAiApiKey)throw Object.assign(new Error('AI assessment is not configured.'),{statusCode:503});
    return practices.run(req.user.id,req.params.id,{
      authorize:async()=>{},
      generate:async()=>{
        const ready=await repository.practice(req.user.id,req.params.id);if(ready.existing)return {existing:ready.existing};
        let report;
        try { report=await generatePracticeReport({apiKey:config.openAiApiKey,model:config.reportModel,level:'Targeted skill exercise',role:ready.role,transcript:[{id:'turn-1',speaker:'Alex',text:ready.task.prompt},{id:'turn-2',speaker:'You',text:answer}]}); }
        catch (error) { await repository.releasePractice(req.user.id,ready.attemptId); throw error; }
        return {report,role:ready.role};
      },
      commit:async result=>{
        if(result.existing)return {savedReportId:result.existing.id};
        await repository.task(req.user.id,req.params.id,{completed:true});
        const saved=await repository.save(req.user.id,{id:`drill:${req.params.id}`,role:result.role,level:'Targeted skill exercise'},result.report,config.reportModel);
        return {savedReportId:saved.id};
      },
    });
  });
  app.post('/readiness/tasks/:id',req=>{const b=req.body??{};if((b.skipped!==undefined&&typeof b.skipped!=='boolean')||(b.completed!==undefined&&typeof b.completed!=='boolean')||(b.date!==undefined&&!date(b.date)))throw bad('Invalid task update.');return repository.task(req.user.id,req.params.id,b);});
  app.delete('/readiness',req=>repository.delete(req.user.id));
  app.get('/feedback/context',async req=>feedbackContext?feedbackContext.purchase(req.user):{pendingPayment:null,canBuy:false,canGiveReason:false});
  app.get('/feedback/response',async req=>{const key=req.query?.eventId;if(typeof key!=='string'||!key||key.length>100)throw bad('Choose a feedback response.');return {response:await repository.feedbackResponse(req.user.id,key)};});
  app.post('/feedback',async req=>{
    const b=req.body??{};
    if(b.kind){
      validateFeedbackPatch(b);
      const old=await repository.feedbackResponse(req.user.id,b.eventId);
      let context={internal:adminEmails.includes(req.user.email?.toLowerCase()),release};
      if(b.kind==='experience'&&!old){const interview=await feedbackContext?.interview(req.user.id,b.sessionId);if(!interview)throw Object.assign(new Error('Interview not found.'),{statusCode:404});context={...context,...interview};}
      if(b.kind==='purchase'&&!(await feedbackContext?.purchase(req.user))?.canGiveReason)throw Object.assign(new Error('Purchase feedback is not available for this account state.'),{statusCode:409});
      return repository.productFeedback(req.user.id,b,context);
    }
    if(!['helpful','mixed','poor'].includes(b.rating)||!['general','audio','questions','pacing','report','bug'].includes(b.category)||typeof b.message!=='string'||b.message.length>2000||typeof b.eventId!=='string'||b.eventId.length>100||!b.eventId||(b.reportId!==undefined&&b.reportId!==null&&typeof b.reportId!=='string'))throw bad('Choose a rating and issue category; feedback must be at most 2,000 characters.');
    return repository.feedback(req.user.id,{rating:b.rating,category:b.category,message:b.message,eventId:b.eventId,reportId:b.reportId||null});
  });
  app.get('/admin/accounts',{preHandler:admin},async()=>{if(!repository.accountCounts)throw Object.assign(new Error('Account totals are unavailable.'),{statusCode:503});return repository.accountCounts();});
  app.get('/admin/feedback',{preHandler:admin},req=>req.query?.version==='2'?repository.feedbackInbox(req.query):repository.admin());
  app.post('/admin/feedback/:id',{preHandler:admin},req=>{if(!['new','reviewing','resolved'].includes(req.body?.status))throw bad('Invalid issue status.');return repository.status(req.params.id,req.body.status);});
}
