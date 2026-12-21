// Withdraw only conclusions proven independent of the disputed source turn.
// Unreferenced legacy conclusions are conservatively withdrawn, never re-scored.
export function withdrawAnswerEvidence(report,turnId,correctedText){
 const next=structuredClone(report);
 delete next.reportDisplay;
 const independent=item=>Array.isArray(item.evidenceTurnIds)&&item.evidenceTurnIds.length>0&&!item.evidenceTurnIds.some(id=>invalid.has(id));
 const invalid=new Set((next.answerFeedback??[]).filter(f=>f.turnId===turnId||f.sourceTurnIds?.includes(turnId)).flatMap(f=>f.sourceTurnIds??[f.turnId]));invalid.add(turnId);
 next.answerFeedback=(next.answerFeedback??[]).filter(f=>!invalid.has(f.turnId));
 if(next.answerCoverage)next.answerCoverage=next.answerCoverage.map(row=>invalid.has(row.turnId)||row.sourceTurnIds?.some(id=>invalid.has(id))?{...row,status:'Not enough evidence',reason:'Source disputed; dependent assessment withdrawn.'}:row);
 if(next.coverage)next.coverage={...next.coverage,assessed:next.answerFeedback.length};
 if(next.retainedAnswerIds)next.retainedAnswerIds=next.retainedAnswerIds.filter(id=>!invalid.has(id));
 for(const skill of Object.values(next.skillAssessment??{}))if(!independent(skill)){skill.rating=null;skill.evidenceTurnIds=[];skill.evidence='Assessment withdrawn because its source answer was disputed.';skill.nextStep='Provide a fresh answer before this skill is assessed.';}
 next.strengths=(next.strengths??[]).filter(independent);
 next.focusAreas=(next.focusAreas??[]).filter(independent);
 next.topicCoverage=(next.topicCoverage??[]).map(t=>independent(t)?t:{...t,assessed:false,evidenceTurnIds:[]});
 next.evidenceLevel=next.answerFeedback.length?'limited':'insufficient';
 next.sessionSummary=next.answerFeedback.length?'The disputed answer has been excluded. Feedback below uses only the remaining independent evidence.':'The disputed assessment has been withdrawn. More confirmed evidence is needed.';
 next.nextPractice=next.focusAreas[0]?.tryNext??'Review the remaining evidence, or give a fresh answer.';
 next.transcriptionNotice='Your edit is recorded separately and remains unassessed.';
 next.evidenceEdits=[...(next.evidenceEdits??[]),{turnId,correctedText,status:'unassessed'}];
 return next;
}
