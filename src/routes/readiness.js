import { generatePracticeReport } from '../application/report-service.js';
import { ReportCoordinator } from '../application/report-coordinator.js';
import { config } from '../config.js';
import { isEngineeringRole } from '../domain/engineering-roles.js';
const bad=message=>Object.assign(new Error(message),{statusCode:400});
const date=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
export async function readinessRoutes(app,{repository,requireAuth,adminEmails=[]}){
  const practices = new ReportCoordinator();
  app.addHook('preHandler',requireAuth);
  app.addHook('onSend',async(_req,reply,payload)=>{reply.header('Cache-Control','private, no-store');return payload;});
  const admin=async(req,reply)=>{if(!adminEmails.includes(req.user?.email?.toLowerCase()))return reply.code(403).send({error:'Administrator access required.'});};
  app.get('/readiness',req=>repository.dashboard(req.user.id));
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
  app.post('/readiness/tasks/:id',req=>{const b=req.body??{};if((b.completed!==undefined&&typeof b.completed!=='boolean')||(b.date!==undefined&&!date(b.date)))throw bad('Invalid task update.');return repository.task(req.user.id,req.params.id,b);});
  app.delete('/readiness',req=>repository.delete(req.user.id));
  app.post('/feedback',req=>{const b=req.body??{};if(!['helpful','mixed','poor'].includes(b.rating)||!['general','audio','questions','pacing','report','bug'].includes(b.category)||typeof b.message!=='string'||b.message.length>2000||typeof b.eventId!=='string'||b.eventId.length>100||!b.eventId|| (b.reportId!==undefined&&b.reportId!==null&&typeof b.reportId!=='string'))throw bad('Choose a rating and issue category; feedback must be at most 2,000 characters.');return repository.feedback(req.user.id,{rating:b.rating,category:b.category,message:b.message,eventId:b.eventId,reportId:b.reportId||null});});
  app.get('/admin/feedback',{preHandler:admin},()=>repository.admin());
  app.post('/admin/feedback/:id',{preHandler:admin},req=>{if(!['new','reviewing','resolved'].includes(req.body?.status))throw bad('Invalid issue status.');return repository.status(req.params.id,req.body.status);});
}
