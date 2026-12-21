import React,{useEffect,useRef,useState} from 'react';
import '../project-preparation.css';
export default function ProjectPreparation(){
 const [view,setView]=useState(null),[plan,setPlan]=useState(null),[selected,setSelected]=useState(''),[manual,setManual]=useState(false),[note,setNote]=useState(''),[pending,setPending]=useState(false),[message,setMessage]=useState(''),[expanded,setExpanded]=useState(false),[followupConsent,setFollowupConsent]=useState(false);
 const version=useRef(0),current=useRef(null),timer=useRef(null),cancellation=useRef(Promise.resolve());
 const stop=()=>{version.current++;clearTimeout(timer.current);cancellation.current=current.current?.cancel()??Promise.resolve();setPending(false);};
 useEffect(()=>{
  const begin=e=>{if(current.current&&JSON.stringify(current.current.input)===JSON.stringify(e.detail.input)&&document.getElementById('prepare')?.classList.contains('project-review-active'))return;stop();current.current=e.detail;setView(e.detail);setFollowupConsent(false);setPlan(null);setSelected('');setNote('');setMessage('');setManual(!e.detail.input.projectContext.trim());document.getElementById('prepare')?.classList.add('project-review-active');if(e.detail.input.projectContext.trim())load(e.detail,'resume','');};
  const invalidate=()=>{stop();current.current=null;setView(null);setFollowupConsent(false);setPlan(null);document.getElementById('prepare')?.classList.remove('project-review-active');};
  window.addEventListener('roomwork:prepare-project',begin);window.addEventListener('roomwork:preparation-invalidated',invalidate);window.addEventListener('roomwork:owner-change',invalidate);
  return()=>{invalidate();window.removeEventListener('roomwork:prepare-project',begin);window.removeEventListener('roomwork:preparation-invalidated',invalidate);window.removeEventListener('roomwork:owner-change',invalidate);};
 },[]);
 async function load(v,mode,manualNote){
  const n=++version.current;setPending(true);setMessage('');
  timer.current=setTimeout(()=>{if(version.current!==n)return;stop();setManual(true);setMessage('Describe your project to continue.');},8000);
  try{await cancellation.current;if(n!==version.current)return;const result=await v.prepare({...v.input,mode,manualNote});if(n!==version.current)return;setPlan({...result,manualNote});setSelected(result.choices.find(c=>c.suggested!==false)?.id??'');setExpanded(false);setFollowupConsent(false);if(!result.choices.length){setManual(true);if(result.phase1C)setMessage('We couldn’t read the project details. Describe one project to continue.');}}
  catch(e){if(n===version.current){setMessage(e.message);setManual(true);}}
  finally{if(n===version.current){clearTimeout(timer.current);setPending(false);}}
 }
 useEffect(()=>{if(!plan?.phase1C||!Number.isFinite(plan.expiresAt))return;const expiry=setTimeout(()=>{setFollowupConsent(false);setPlan(null);setSelected('');setManual(true);setMessage('Your project preparation expired. Review your project again.');},Math.max(0,plan.expiresAt-Date.now()));return()=>clearTimeout(expiry);},[plan]);
 useEffect(()=>{if(view)window.scrollTo({top:0,behavior:'instant'});},[view]);
 if(!view)return null;
 const choice=plan?.choices.find(c=>c.id===selected);
 const main=plan?.choices.slice(0,2)??[];if(choice&&!main.includes(choice))main[1]=choice;const overflow=plan?.choices.filter(c=>!main.includes(c))??[];
 const card=c=><label className="pp-option" key={c.id}><input type="radio" name="prepared-project" value={c.id} checked={selected===c.id} onChange={()=>{setSelected(c.id);setFollowupConsent(false);}}/><span><b>{c.title}</b><small>{c.description}</small></span></label>;
 function edit(){setFollowupConsent(false);stop();setManual(true);setPlan(null);setSelected('');setMessage('');}
 function back(){stop();current.current=null;setView(null);document.getElementById('prepare')?.classList.remove('project-review-active');}
 return <div className="project-preparation"><div className="pp-crumb"><span>Technical screen › <b>Project deep dive</b></span><span>◷ Timer hasn’t started</span></div><div className="pp-layout">
  <section><button className="pp-own" onClick={back}>← Back to setup</button><div className="pp-eyebrow">{view.roleLabel} · {view.input.level}</div><h1>{manual?'Use your own project':plan?.mode==='fictional'?'Try a sample project':'Choose your project'}</h1><p className="pp-lead">{manual?'A work project, coursework or a personal project all work here.':plan?.mode==='fictional'?'Practise with a fictional scenario. It won’t be treated as your work.':'Pick a project you can talk about in detail. Alex will ask which part was yours.'}</p>
   <p role="status" aria-live="polite">{pending?(manual?'Reviewing your project…':'Finding projects in your résumé…'):message}</p>
   {manual&&<div className="pp-editor"><label htmlFor="project-note">Describe one project</label><textarea id="project-note" maxLength={420} rows={3} value={note} onChange={e=>{stop();setPlan(null);setSelected('');setNote(e.target.value);}}/><p>A sentence is enough. Leave out names and confidential details.</p><button disabled={pending||!note.trim()} onClick={()=>load(view,'manual',note)}>Review my project</button></div>}
   {!pending&&plan?.choices.length>0&&<fieldset><legend>{plan.mode==='fictional'?'Fictional scenarios':plan.mode==='manual'?'Your project':'From your résumé'}</legend>{main.map(card)}{overflow.length>0&&<><button className="pp-own" type="button" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{expanded?'Show fewer':'Choose another project'}</button>{expanded&&overflow.map(card)}</>}</fieldset>}
   <button className="pp-own" onClick={edit}>{pending?'Describe my own project':'+ Describe another project'}</button>
   {manual&&<button className="pp-own" disabled={pending} onClick={()=>{setManual(false);load(view,'fictional','');}}>Use a fictional example instead</button>}
  </section>
  <section className="pp-stage" aria-label="Interview preview"><div className="pp-id"><span className="pp-avatar">a.</span><div><b>Alex Morgan</b><small>AI interviewer</small></div><svg className="pp-wave" aria-hidden="true" viewBox="0 0 700 120" preserveAspectRatio="none">{Array.from({length:17},(_,i)=>{let d='';for(let x=0;x<=700;x+=2){const t=x-350,y=60+Math.exp(-t*t/29000)*(39*Math.sin(t*.039+i*.13)+12*Math.sin(t*.072-i*.081))*Math.cos(i*.035);d+=(x?'L':'M')+x+' '+y.toFixed(2);}return <path key={i} d={d} stroke="#b8e6ce" strokeWidth=".96" opacity={.25+i/35} fill="none"/>;})}</svg></div>
   <div role="status" aria-live="polite" aria-atomic="true"><div className="pp-eyebrow">{plan?.mode==='fictional'?'Fictional practice':'Your interview focus'}</div><h2>{choice?.headline??'Your focus will appear here'}</h2>{(choice?.focus??['Describe what the project does.','Mention the part you worked on, if you know it.']).map((s,i)=><div className="pp-focus" key={i}><span>0{i+1}</span><p>{s}</p></div>)}<div className="pp-reason"><b>Why this focus</b><p>{choice?.why??'Alex will ask about your contribution before exploring a technical decision.'}</p>{choice?.jobRequirement&&<p className="pp-requirement">Job requirement: {choice.jobRequirement}</p>}</div></div>
   {plan?.phase1C&&view.input.consent&&choice&&<label className="pp-consent"><input type="checkbox" checked={followupConsent} onChange={e=>setFollowupConsent(e.target.checked)}/><span>Use my selected project and job requirements for Alex’s follow-ups<small>Only relevant excerpts will be shared with the AI interviewer. You can continue without this.</small></span></label>}
   <button className="pp-primary" disabled={!choice||pending} onClick={()=>view.confirm({id:plan.id,revision:plan.revision,choiceId:choice.id,...(plan.phase1C?{followupConsent}:{})},plan.mode,plan.manualNote)}>Continue to mic check <span aria-hidden="true">→</span></button><p className="pp-notice">No credit used during setup.</p>
  </section></div></div>;
}
