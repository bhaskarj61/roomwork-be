import React, { useEffect, useId, useRef, useState } from 'react';
import '../project-screen.css';
// Approved Phase 1 surfaces, mounted only for the server-controlled development capability.
const roleLabels = {'frontend-engineer':'Frontend Engineer','backend-engineer':'Backend Engineer','fullstack-engineer':'Full-stack Engineer'};
const levelLabels = {early:'Early career',mid:'Mid-level',senior:'Senior'};
function Wave({ frozen }) {
 const id=useId();
 return <svg className={`ps-wave ${frozen?'ps-frozen':''}`} aria-hidden="true" viewBox="0 0 700 120" preserveAspectRatio="none"><defs><linearGradient id={id}><stop stopColor="#6eb1b4" stopOpacity="0"/><stop offset=".24" stopColor="#6eb1b4"/><stop offset=".5" stopColor="#b8e6ce"/><stop offset=".7" stopColor="#88c6cf"/><stop offset="1" stopColor="#6eb1b4" stopOpacity="0"/></linearGradient></defs>{Array.from({length:17},(_,i)=>{
 let d='';for(let x=0;x<=700;x+=2){const t=x-350,y=60+Math.exp(-t*t/29000)*(39*Math.sin(t*.039+i*.13)+12*Math.sin(t*.072-i*.081))*Math.cos(i*.035);d+=(x?'L':'M')+x+' '+y.toFixed(2);}
 return <path key={i} d={d} stroke={`url(#${id})`} strokeWidth=".96" opacity={.25+i/35} fill="none"/>;
 })}</svg>;
}
function Dialog({title,onCancel,children}) {
 const ref=useRef();
 useEffect(()=>{const trigger=document.activeElement;ref.current.showModal();return()=>{ref.current?.close();if(trigger?.isConnected)trigger.focus();};},[]);
 return <dialog className="ps-modal project-screen" ref={ref} aria-label={title} onCancel={e=>{e.preventDefault();onCancel();}}><h2>{title}</h2>{children}</dialog>;
}
function Conversation({turns,activeQuestionId}) {
 return <div className="ps-feed" tabIndex="0" aria-label="Previous turns">{turns.filter(t=>t.id!==activeQuestionId).map(t=><div className="ps-entry" key={t.id}><div className="ps-stamp">{t.speaker}<small>{t.time}</small></div><p className={t.speaker==='You'?'ps-answer':''}>{t.text}</p></div>)}</div>;
}
export function ProjectScreenRoom({role,level,question,questionId,turns,remainingSeconds,status,muted,pending,endRequested,contextSharing,onWithdrawSharing,onMute,onRepeat,onSkip,onEnd}) {
 const [dialog,setDialog]=useState(null);
 useEffect(()=>{if(endRequested)setDialog('end');},[endRequested]);
 const heading=useRef();
 useEffect(()=>{heading.current?.focus({preventScroll:true});},[]);
 const time=`${String(Math.floor(Math.max(0,remainingSeconds)/60)).padStart(2,'0')}:${String(Math.max(0,remainingSeconds)%60).padStart(2,'0')}`;
 return <section className="project-screen"><header className="ps-top"><span>Technical screen · <b>Project deep dive</b></span><time aria-label="Time remaining">{time} <small>remaining</small></time></header><div className="ps-board"><section className="ps-stage"><div className="ps-head"><div className="ps-identity"><span className="ps-avatar" aria-hidden="true">a.</span><div><b>Alex Morgan</b><small>AI interviewer</small></div></div><button className="ps-mobile-log" onClick={()=>setDialog('conversation')} aria-label="Conversation">Conversation</button><span role="status" className="ps-status">{status}</span></div><div className="ps-centre"><Wave frozen={muted}/><p className="ps-eyebrow">{roleLabels[role]} · {levelLabels[level]}</p><h1 ref={heading} tabIndex="-1" aria-live="polite">{question}</h1></div><div className="ps-dock"><button onClick={onMute} disabled={pending} aria-pressed={muted}>{muted?'Unmute':'Mute'}</button><button onClick={onRepeat} disabled={pending||!questionId}>Repeat</button><button onClick={onSkip} disabled={pending}>Skip</button>{contextSharing&&<button className="ps-sharing" onClick={()=>setDialog('sharing')}>Stop sharing project context</button>}<button className="ps-end" aria-label="End interview" onClick={()=>setDialog('end')}>End<span className="ps-desktop"> interview</span></button></div></section><aside className="ps-side"><header><h2>Conversation</h2><p>Previous questions and answers</p></header><Conversation turns={turns} activeQuestionId={questionId}/><footer>Need a moment? Take your time. You can ask Alex to repeat or skip a question.</footer></aside></div>{dialog==='conversation'&&<Dialog title="Conversation" onCancel={()=>setDialog(null)}><Conversation turns={turns} activeQuestionId={questionId}/><button onClick={()=>setDialog(null)}>Close</button></Dialog>}{dialog==='sharing'&&<Dialog title="Stop sharing project context?" onCancel={()=>setDialog(null)}><p>Alex will use only your interview answers for future follow-ups.</p><button onClick={()=>setDialog(null)}>Keep sharing</button><button onClick={()=>{setDialog(null);onWithdrawSharing();}}>Stop sharing</button></Dialog>}{dialog==='end'&&<Dialog title="End this interview?" onCancel={()=>setDialog(null)}><p>Your feedback will use the answers you’ve given so far.</p><div className="ps-buttons"><button onClick={()=>setDialog(null)}>Keep going</button><button className="ps-end" onClick={()=>{setDialog(null);onEnd();}}>End interview</button></div></Dialog>}</section>;
}
export function ProjectScreenFeedback({report,onDispute,practiceHref}) {
 const heading=useRef();useEffect(()=>{heading.current?.focus();},[]);
 return <section className="project-screen ps-report"><p className="ps-eyebrow">{roleLabels[report.role]} · {levelLabels[report.level]}</p><h1 ref={heading} tabIndex="-1">{report.empty?'No answers to review':'Your interview feedback'}</h1>{report.empty?<><p>There wasn’t enough usable speech to assess this interview. You can still practise a project question.</p><a href={practiceHref}>Practise a project question</a></>:<><p>Based on one discussion of {report.topic}.</p><div className="ps-feedback-grid"><section className="ps-sheet"><p className="ps-eyebrow">Your answer</p><blockquote>{report.quote}</blockquote><button className="ps-link" onClick={onDispute}>This isn’t what I said</button><section><h2>What you demonstrated</h2><p>{report.demonstrated}</p></section><section><h2>What Alex still needed to hear</h2><p>{report.needed}</p></section></section><div><section className="ps-action"><p className="ps-eyebrow">Try this next</p><h2>{report.nextQuestion}</h2><p>{report.hint}</p><a href={practiceHref}>Practise this answer</a></section><p className="ps-unassessed"><b>Not assessed in this round</b><br/>Coding, system design and leadership.</p></div></div></>}</section>;
}
export function ProjectScreenTranscriptCheck({original,onConfirm,onOmit}) {
 const [text,setText]=useState(original); const heading=useRef();const id=useId();useEffect(()=>{heading.current?.focus();},[]);
 return <section className="project-screen ps-check ps-sheet"><p className="ps-eyebrow">Check your answer</p><h1 ref={heading} tabIndex="-1">Did we hear you correctly?</h1><p>Alex’s notes differ from this transcript. We’ll leave this answer out of your feedback unless you confirm it.</p><label htmlFor={id}>Your transcript</label><textarea id={id} rows="4" value={text} onChange={e=>setText(e.target.value)}/><div className="ps-buttons"><button onClick={()=>text===original&&text.trim()?onConfirm():onOmit(text)}>Confirm transcript</button><button onClick={()=>onOmit(text)}>Leave it out</button></div><p>Edits are shown as corrections. They won’t count as your original answer.</p></section>;
}
